"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, GraduationCap, LoaderCircle } from "lucide-react";

type Profile = {
  first_name?: string | null;
  last_name?: string | null;
  institution?: string | null;
  education_context?: "high-school" | "university" | null;
  course_name?: string | null;
};

export default function OnboardingPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>({});
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [institution, setInstitution] = useState("");
  const [educationContext, setEducationContext] = useState<"high-school" | "university">("university");
  const [course, setCourse] = useState("");
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/onboarding", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Accedi per completare il profilo.");
      return response.json();
    }).then((result) => {
      if (!active) return;
      const value = result.profile ?? {};
      setProfile(value);
      setFirstName(value.first_name ?? "");
      setLastName(value.last_name ?? "");
      setInstitution(value.institution ?? "");
      setEducationContext(value.education_context === "high-school" ? "high-school" : "university");
      setCourse(value.course_name ?? "");
      if (value.onboarding_completed_at) setCompleted(true);
    }).catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Profilo non disponibile."); });
    return () => { active = false; };
  }, []);

  async function saveProfile() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, institution, educationContext, course }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Non è stato possibile salvare il profilo.");
      setCompleted(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Errore durante il salvataggio.");
    } finally { setSaving(false); }
  }

  return (
    <main className="onboarding-shell">
      <header className="onboarding-topbar">
        <Link href="/" className="onboarding-brand" aria-label="TolcLab, dashboard">
          <span className="onboarding-brand-mark"><GraduationCap size={21} /></span>
          <span><strong>tolclab</strong><small>LEARNING ECOSYSTEM</small></span>
        </Link>
        <span className="onboarding-save-note">Profilo personale</span>
      </header>
      <div className="onboarding-layout onboarding-quick-layout">
        <aside className="onboarding-aside">
          <div className="onboarding-aside-kicker">IL TUO SPAZIO, IL TUO METODO</div>
          <h1>Un account. Tutto il tuo percorso.</h1>
          <p>Le chat, il piano di studi, la raccolta Biblioteca e i progressi saranno associati al tuo account e disponibili quando tornerai su TolcLab.</p>
          <div className="onboarding-aside-art"><div className="onboarding-art-orbit orbit-one" /><div className="onboarding-art-orbit orbit-two" /><div className="onboarding-art-core"><GraduationCap size={38} /></div><span className="art-dot dot-one" /><span className="art-dot dot-two" /><span className="art-dot dot-three" /></div>
          <div className="onboarding-aside-foot"><Check size={15} /> Potrai completare il piano di studi in seguito.</div>
        </aside>
        <section className="onboarding-card onboarding-quick-card">
          {!completed ? <>
            <div className="onboarding-step-kicker">CONFIGURAZIONE RAPIDA</div>
            <h2>Parlaci di te.</h2>
            <p className="onboarding-step-description">Bastano poche informazioni. Non devi scegliere le materie adesso: potrai aggiungerle dal tuo piano di studi.</p>
            <div className="onboarding-extra-fields onboarding-profile-fields">
              <label>Nome<input value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" required placeholder="Il tuo nome" /></label>
              <label>Cognome<input value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" required placeholder="Il tuo cognome" /></label>
              <label>Scuola o università<input value={institution} onChange={(event) => setInstitution(event.target.value)} required placeholder="Nome della scuola o dell’università" /></label>
              <label>Tipo di istituzione<select value={educationContext} onChange={(event) => setEducationContext(event.target.value as "high-school" | "university")}><option value="university">Università</option><option value="high-school">Scuola</option></select></label>
              <label className="onboarding-profile-course">Corso di studi <span className="study-plan-optional">Facoltativo</span><input value={course} onChange={(event) => setCourse(event.target.value)} placeholder="Es. Ingegneria, Liceo scientifico..." /></label>
            </div>
            {error && <p className="onboarding-save-error" role="alert">{error}</p>}
            <div className="onboarding-actions"><span /><button type="button" className="onboarding-next" onClick={saveProfile} disabled={saving || !firstName.trim() || !lastName.trim() || !institution.trim()}>{saving ? <LoaderCircle className="study-plan-spin" size={16} /> : null}{saving ? "Salvataggio..." : "Salva e continua"} {!saving && <ArrowRight size={15} />}</button></div>
          </> : <>
            <div className="onboarding-complete-icon"><Check size={27} /></div>
            <div className="onboarding-step-kicker">PROFILO COMPLETATO</div>
            <h2>Il tuo spazio è pronto.</h2>
            <p className="onboarding-step-description">Da ora puoi ritrovare le informazioni del tuo account quando accedi a TolcLab.</p>
            <div className="onboarding-summary"><div><small>NOME</small><strong>{firstName} {lastName}</strong></div><div><small>ISTITUZIONE</small><strong>{institution}</strong></div><div><small>CORSO DI STUDI</small><strong>{course || "Non specificato"}</strong></div></div>
            <Link href="/" className="onboarding-next onboarding-dashboard-link">Vai alla dashboard <ArrowRight size={15} /></Link>
          </>}
        </section>
      </div>
      <footer className="onboarding-footer">TolcLab · Learning Ecosystem <span>Le tue preferenze restano sotto il tuo controllo.</span></footer>
    </main>
  );
}
