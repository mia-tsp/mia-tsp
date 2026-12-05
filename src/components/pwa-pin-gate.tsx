"use client";

import { useEffect, useState } from "react";
import { Check, LockKeyhole, X } from "lucide-react";
import {
  clearPwaPinFailures,
  getPwaPinLockoutMs,
  readPwaPin,
  recordPwaPinFailure,
  savePwaPin,
  verifyPwaPin,
} from "@/lib/pwa-pin";

type Mode = "unlock" | "setup" | "change";
type Step = "unlock" | "current" | "new" | "confirm";

export default function PwaPinGate({ mode, onSuccess, onCancel }: {
  mode: Mode;
  onSuccess: () => void;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState<Step>(mode === "unlock" ? "unlock" : mode === "change" ? "current" : "new");
  const [code, setCode] = useState("");
  const [firstCode, setFirstCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const disabled = busy || remainingSeconds > 0;

  useEffect(() => {
    if (blockedUntil <= 0) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining === 0) setBlockedUntil(0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [blockedUntil]);

  const title = step === "unlock" ? "Desbloquea la app"
    : step === "current" ? "Confirma tu PIN actual"
      : step === "new" ? "Crea tu código"
        : "Confirma tu código";
  const description = step === "unlock" ? "Ingresa tu código de 4 dígitos para continuar."
    : step === "current" ? "Para cambiar el código, primero verifica el actual."
      : step === "new" ? "Elige un PIN de 4 dígitos para esta app."
        : "Vuelve a ingresar el PIN que elegiste.";
  const hint = remainingSeconds > 0
    ? `Espera ${remainingSeconds} s para volver a intentar.`
    : error || "Tu sesión permanece abierta.";

  async function submitCode() {
    if (code.length !== 4 || disabled) return;
    const submitted = code;
    setCode("");
    setError("");
    setBusy(true);
    try {
      if (step === "unlock" || step === "current") {
        const remaining = getPwaPinLockoutMs();
        if (remaining > 0) {
          setBlockedUntil(Date.now() + remaining);
          setRemainingSeconds(Math.ceil(remaining / 1000));
          return;
        }
        const record = readPwaPin();
        if (!record) throw new Error("No se encontró el PIN de esta app.");
        if (!(await verifyPwaPin(submitted, record))) {
          const delay = recordPwaPinFailure();
          setBlockedUntil(Date.now() + delay);
          setRemainingSeconds(Math.ceil(delay / 1000));
          setError("El código no coincide.");
          return;
        }
        clearPwaPinFailures();
        if (step === "unlock") {
          onSuccess();
          return;
        }
        setStep("new");
        return;
      }

      if (step === "new") {
        setFirstCode(submitted);
        setStep("confirm");
        return;
      }
      if (submitted !== firstCode) {
        setFirstCode("");
        setStep("new");
        setError("Los códigos no coinciden. Elige uno nuevo.");
        return;
      }
      await savePwaPin(submitted);
      onSuccess();
    } catch (caught) {
      console.error("No se pudo procesar el PIN de la PWA.", caught);
      setError(caught instanceof Error ? caught.message : "No se pudo guardar el PIN.");
    } finally {
      setBusy(false);
    }
  }

  function appendDigit(digit: string) {
    if (disabled || code.length >= 4) return;
    setCode((current) => current.length < 4 ? current + digit : current);
    setError("");
  }

  return (
    <div className="pwa-pin-backdrop">
      <section className="pwa-pin-card" role="dialog" aria-modal="true" aria-labelledby="pwa-pin-title">
        {onCancel && <button type="button" className="pwa-pin-close" onClick={onCancel} aria-label="Cerrar"><X size={18} /></button>}
        <div className="pwa-pin-badge"><LockKeyhole size={23} /></div>
        <h2 id="pwa-pin-title">{title}</h2>
        <p className="pwa-pin-description">{description}</p>
        <div className="pwa-pin-dots" aria-label={`${code.length} de 4 dígitos ingresados`}>
          {Array.from({ length: 4 }, (_, index) => <span key={index} className={index < code.length ? "filled" : ""} />)}
        </div>
        <p className={`pwa-pin-hint ${error || remainingSeconds > 0 ? "error" : ""}`} role="status">{busy ? "Verificando…" : hint}</p>
        <div className="pwa-pin-keypad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "backspace", "0", "submit"].map((key) => {
            if (key === "backspace") {
              return <button key={key} type="button" className="pwa-pin-key" disabled={disabled} onClick={() => { setCode((current) => current.slice(0, -1)); setError(""); }} aria-label="Borrar último dígito">⌫</button>;
            }
            if (key === "submit") {
              return <button key={key} type="button" className="pwa-pin-key submit" disabled={disabled || code.length !== 4} onClick={() => void submitCode()} aria-label="Confirmar código"><Check size={21} /></button>;
            }
            return <button key={key} type="button" className="pwa-pin-key" disabled={disabled} onClick={() => appendDigit(key)}>{key}</button>;
          })}
        </div>
        {onCancel && <button type="button" className="pwa-pin-cancel" onClick={onCancel}>Ahora no</button>}
      </section>
    </div>
  );
}
