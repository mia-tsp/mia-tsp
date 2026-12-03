// Upstash REST is optional. Keep database operations available before credentials are configured.
async function command<T = string | number>(args: (string | number)[]): Promise<T | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(1800),
    });
    if (!response.ok) return null;
    const data = await response.json() as { result?: T };
    return data.result ?? null;
  } catch {
    return null;
  }
}

export async function allowAuthAttempt(identifier: string) {
  const key = `mia:auth:${identifier}`;
  const count = await command<number>(["INCR", key]);
  if (count === 1) await command(["EXPIRE", key, 900]);
  return count === null || count <= 12;
}

export async function announceSetChange(setId: string) {
  const key = `mia:set:${setId}:version`;
  const count = await command<number>(["INCR", key]);
  if (count === 1) await command(["EXPIRE", key, 86400]);
}
