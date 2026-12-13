"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowRight, GraduationCap, LoaderCircle, LockKeyhole, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [setupError, setSetupError] = useState(false);
  const [callbackError, setCallbackError] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSetupError(params.get("setup") === "supabase");
    setCallbackError(params.get("error") === "confirmation");
  }, []);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding` },
        });
        if (authError) throw authError;
        if (!data.session) {
          setMessage("Account creato. Controlla la tua email per confermare la registrazione, poi accedi.");
        } else {
          router.push("/onboarding");
          router.refresh();
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) {
          const legacyResponse = await fetch("/api/legacy-verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const legacyResult = await legacyResponse.json();
          if (!legacyResult.valid) {
            throw new Error(legacyResult.setupRequired
              ? "La migrazione degli account storici non è ancora stata attivata."
              : "Email o password non corrette.");
          }

          const { data: migrated, error: migrationError } = await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
              data: { legacy_migration_pending: true },
            },
          });
          if (migrationError) throw migrationError;
          if (!migrated.session) {
            setMessage("Abbiamo riconosciuto il tuo account TolcLab esistente. Conferma l'email dal messaggio che ti abbiamo inviato; poi accedi con la stessa password.");
            return;
          }
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (user?.user_metadata?.legacy_migration_pending) {
          const linkResponse = await fetch("/api/legacy-link", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const linkResult = await linkResponse.json();
          if (linkResult.linked) {
            await supabase.auth.updateUser({ data: { legacy_migration_pending: false } });
          }
        }

        const response = await fetch("/api/onboarding");
        if (response.ok) {
          const result = await response.json();
          router.push(result.profile?.onboarding_completed_at ? "/" : "/onboarding");
        } else {
          router.push("/onboarding");
        }
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Si è verificato un errore. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link href="/" className="auth-brand"><span className="auth-brand-mark"><GraduationCap size={22} /></span><span><strong>tolclab</strong><small>LEARNING ECOSYSTEM</small></span></Link>
        <div className="auth-kicker">IL TUO SPAZIO DI APPRENDIMENTO</div>
        <h1>{mode === "login" ? "Bentornato." : "Inizia da qui."}</h1>
        <p className="auth-description">{mode === "login" ? "Accedi per continuare il tuo percorso su TolcLab." : "Crea il tuo account e configura il tuo spazio di studio."}</p>

        {setupError && <div className="auth-message error">Configurazione Supabase mancante sul server.</div>}
        {callbackError && <div className="auth-message error">Il link di conferma non è valido o è scaduto. Richiedi una nuova registrazione.</div>}
        {message && <div className="auth-message success">{message}</div>}
        {error && <div className="auth-message error">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Email <span><Mail size={15} /><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@email.com" /></span></label>
          <label>Password <span><LockKeyhole size={15} /><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Almeno 8 caratteri" /></span></label>
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle className="auth-spinner" size={17} /> : null}{mode === "login" ? "Accedi" : "Crea account"}{!busy && <ArrowRight size={16} />}</button>
        </form>
        <div className="auth-switch">{mode === "login" ? "Non hai ancora un account?" : "Hai già un account?"} <button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setMessage(""); }}>{mode === "login" ? "Registrati" : "Accedi"}</button></div>
        <p className="auth-privacy">Le tue credenziali sono gestite in modo sicuro da Supabase Authentication.</p>
      </section>
    </main>
  );
}
