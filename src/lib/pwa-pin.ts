export const PWA_PIN_STORAGE_KEY = "mia-tsp-pwa-pin-v1";
export const PWA_PIN_DISMISSED_KEY = "mia-tsp-pwa-pin-dismissed";

type StoredPin = {
  version: 1;
  salt: string;
  hash: string;
  iterations: number;
};

type FailedAttempts = {
  count: number;
  blockedUntil: number;
};

const HASH_ITERATIONS = 210_000;
const FAILURE_STORAGE_KEY = "mia-tsp-pwa-pin-failures";

export function readPwaPin(): StoredPin | null {
  const saved = window.localStorage.getItem(PWA_PIN_STORAGE_KEY);
  if (saved === null) return null;

  const parsed: unknown = JSON.parse(saved);
  if (!isRecord(parsed)
    || parsed.version !== 1
    || typeof parsed.salt !== "string"
    || typeof parsed.hash !== "string"
    || parsed.iterations !== HASH_ITERATIONS) {
    throw new Error("El PIN guardado para esta PWA no tiene un formato válido.");
  }
  const salt = decodeBytes(parsed.salt);
  const hash = decodeBytes(parsed.hash);
  if (salt.length !== 16 || hash.length !== 32) {
    throw new Error("El PIN guardado para esta PWA no tiene un formato válido.");
  }
  return {
    version: 1,
    salt: parsed.salt,
    hash: parsed.hash,
    iterations: HASH_ITERATIONS,
  };
}

export async function savePwaPin(pin: string): Promise<void> {
  const salt = new Uint8Array(16);
  window.crypto.getRandomValues(salt);
  const record: StoredPin = {
    version: 1,
    salt: encodeBytes(salt),
    hash: await derivePinHash(pin, salt, HASH_ITERATIONS),
    iterations: HASH_ITERATIONS,
  };
  window.localStorage.setItem(PWA_PIN_STORAGE_KEY, JSON.stringify(record));
  window.localStorage.removeItem(FAILURE_STORAGE_KEY);
  window.localStorage.removeItem(PWA_PIN_DISMISSED_KEY);
}

export async function verifyPwaPin(pin: string, record: StoredPin): Promise<boolean> {
  const actual = decodeBytes(await derivePinHash(pin, decodeBytes(record.salt), record.iterations));
  const expected = decodeBytes(record.hash);
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index++) difference |= actual[index] ^ expected[index];
  return difference === 0;
}

export function clearPwaPinFailures(): void {
  window.localStorage.removeItem(FAILURE_STORAGE_KEY);
}

export function getPwaPinLockoutMs(): number {
  const record = readFailedAttempts();
  return Math.max(0, record.blockedUntil - Date.now());
}

export function recordPwaPinFailure(): number {
  const previous = readFailedAttempts();
  const count = previous.count + 1;
  const delay = Math.min(5 * 60_000, 1000 * 2 ** Math.min(count, 9));
  window.localStorage.setItem(FAILURE_STORAGE_KEY, JSON.stringify({
    count,
    blockedUntil: Date.now() + delay,
  } satisfies FailedAttempts));
  return delay;
}

function readFailedAttempts(): FailedAttempts {
  const saved = window.localStorage.getItem(FAILURE_STORAGE_KEY);
  if (saved === null) return { count: 0, blockedUntil: 0 };
  const parsed: unknown = JSON.parse(saved);
  const count = isRecord(parsed) ? parsed.count : undefined;
  const blockedUntil = isRecord(parsed) ? parsed.blockedUntil : undefined;
  if (!isRecord(parsed)
    || typeof count !== "number"
    || !Number.isSafeInteger(count)
    || count < 0
    || typeof blockedUntil !== "number"
    || !Number.isFinite(blockedUntil)) {
    throw new Error("El estado de intentos del PIN no tiene un formato válido.");
  }
  return { count, blockedUntil };
}

async function derivePinHash(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const saltBuffer = new ArrayBuffer(salt.byteLength);
  new Uint8Array(saltBuffer).set(salt);
  const hash = await window.crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBuffer, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return encodeBytes(new Uint8Array(hash));
}

function encodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return window.btoa(binary);
}

function decodeBytes(encoded: string): Uint8Array {
  return Uint8Array.from(window.atob(encoded), (character) => character.charCodeAt(0));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
