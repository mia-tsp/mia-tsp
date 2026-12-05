"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Download, Eye, EyeOff } from "lucide-react";
import logo from "../../img/logo/Logo brillante Mia TSP con órbita violeta.png";

export default function AuthPage({ invitationNotice, androidApp, pinSetupDone }: { invitationNotice: boolean; androidApp: boolean; pinSetupDone: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!androidApp || !pinSetupDone) return;
    window.localStorage.setItem("mia-tsp-android-pin-enabled", "1");
    const url = new URL(window.location.href);
    url.searchParams.delete("pinSetupDone");
    window.history.replaceState({}, "", url);
  }, [androidApp, pinSetupDone]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, name, email, password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "No se pudo acceder a la cuenta.");
        return;
      }
      if (invitationNotice) window.history.replaceState({}, "", window.location.pathname);
      router.refresh();
    } catch {
      setError("No hay conexión. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-page-card">
        <div className="auth-page-brand">
          <Image className="brand-logo" src={logo} alt="Mia TSP" priority />
        </div>
        <header className="auth-page-header">
          <span className="eyebrow">TU ESPACIO PERSONAL</span>
          <h1>{mode === "register" ? "Crea tu cuenta" : "Bienvenido de nuevo"}</h1>
          <p>{mode === "register" ? "Guarda tus tareas en tu propio espacio y comparte proyectos." : "Inicia sesión para continuar con tus proyectos y tareas."}</p>
        </header>
        <div className="auth-tabs">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Iniciar sesión</button>
          <button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError(""); }}>Crear cuenta</button>
        </div>
        {invitationNotice && <div className="invite-auth-note">Inicia sesión o crea una cuenta con el correo al que te invitaron para aceptar el proyecto.</div>}
        <form onSubmit={submit}>
          {mode === "register" && <label className="field-label">Tu nombre<input autoFocus type="text" placeholder="¿Cómo te llamas?" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required /></label>}
          <label className="field-label">Correo electrónico<input autoFocus={mode === "login"} type="email" placeholder="tu@correo.com" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label className="field-label">Contraseña<div className="password-field"><input type={showPassword ? "text" : "password"} placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === "register" ? 8 : undefined} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="primary-button auth-submit" disabled={saving}>{saving ? "Un momento..." : mode === "register" ? "Crear mi cuenta" : "Entrar a mi espacio"}<ArrowRight size={17} /></button>
        </form>
        <a className="secondary-button auth-download" href="/mia-tsp.apk" download="Mia-TSP.apk"><Download size={16} /> Descargar app para Android</a>
        <p className="auth-footer-note">Tu sesión permanece al cerrar y volver a abrir la app. Puedes cerrarla desde tu cuenta.</p>
      </section>
    </main>
  );
}
