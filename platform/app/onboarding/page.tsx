"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, BookOpen, Check, GraduationCap, Laptop,
  Languages, Lightbulb, Microscope, School, Sparkles, Target
} from "lucide-react";

type Goal = "admission" | "university" | "school" | "skills" | "personal" | "organize";
type Context = "high-school" | "university" | "independent" | "professional" | "other";

const goals: { id: Goal; title: string; description: string; icon: typeof Target }[] = [
  { id: "admission", title: "Prepararmi a un test di ammissione", description: "Organizzare la preparazione e allenarmi per una selezione.", icon: Target },
  { id: "university", title: "Preparare esami universitari", description: "Studiare le materie del mio corso e preparare gli esami.", icon: GraduationCap },
  { id: "school", title: "Studiare materie scolastiche", description: "Consolidare gli argomenti e prepararmi alle verifiche.", icon: School },
  { id: "skills", title: "Imparare nuove competenze", description: "Acquisire conoscenze pratiche e nuove abilità.", icon: Laptop },
  { id: "personal", title: "Approfondire ciò che mi interessa", description: "Esplorare argomenti e imparare con i miei tempi.", icon: Lightbulb },
  { id: "organize", title: "Organizzare il mio studio", description: "Raccogliere materiali e dare struttura al mio apprendimento.", icon: BookOpen },
];

const subjectGroups = [
  { title: "STEM", icon: Microscope, items: ["Matematica", "Fisica", "Chimica", "Biologia"] },
  { title: "Tecnologia e ingegneria", icon: Laptop, items: ["Informatica", "Programmazione", "Intelligenza artificiale", "Ingegneria", "Elettronica"] },
  { title: "Economia e società", icon: GraduationCap, items: ["Economia", "Finanza", "Diritto", "Psicologia"] },
  { title: "Lingue e discipline umanistiche", icon: Languages, items: ["Inglese", "Altre lingue", "Storia", "Filosofia", "Letteratura"] },
  { title: "Salute", icon: Sparkles, items: ["Medicina", "Anatomia", "Professioni sanitarie"] },
];

const goalLabels: Record<Goal, string> = {
  admission: "Preparazione a un test di ammissione",
  university: "Preparazione esami universitari",
  school: "Studio di materie scolastiche",
  skills: "Apprendimento di nuove competenze",
  personal: "Approfondimento personale",
  organize: "Organizzazione dello studio",
};
const contextLabels: Record<Context, string> = {
  "high-school": "Scuola superiore",
  university: "Università",
  independent: "Studio autonomo",
  professional: "Formazione professionale",
  other: "Altro",
};

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [context, setContext] = useState<Context | null>(null);
  const [course, setCourse] = useState("");
  const [year, setYear] = useState("");
  const [institution, setInstitution] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [other, setOther] = useState("");
  const [completed, setCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/onboarding").then(async (response) => {
      if (!response.ok) return null;
      return response.json();
    }).then((result) => {
      if (!active || !result?.profile) return;
      const profile = result.profile;
      setGoal(profile.primary_goal ?? null);
      setContext(profile.education_context ?? null);
      setCourse(profile.course_name ?? "");
      setYear(profile.course_year ?? "");
      setInstitution(profile.institution ?? "");
      setCurriculum(profile.curriculum ?? "");
      setOther(profile.other_context ?? "");
      setSubjects((result.subjects ?? []).map((item: { subject_name: string }) => item.subject_name));
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const completeOnboarding = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, subjects, context, course, year, institution, curriculum, other }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Non è stato possibile salvare le preferenze.");
      setCompleted(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Errore durante il salvataggio.");
    } finally {
      setSaving(false);
    }
  };

  const totalSteps = 3;
  const progress = (step / totalSteps) * 100;
  const selectedSubjects = useMemo(() => subjects, [subjects]);

  const toggleSubject = (subject: string) => {
    setSubjects((current) => current.includes(subject)
      ? current.filter((item) => item !== subject)
      : [...current, subject]);
  };

  const canContinue = step === 1 ? Boolean(goal) : step === 2 ? subjects.length > 0 : true;

  return (
    <main className="onboarding-shell">
      <header className="onboarding-topbar">
        <Link href="/" className="onboarding-brand" aria-label="TolcLab, torna alla dashboard">
          <span className="onboarding-brand-mark"><GraduationCap size={21} /></span>
          <span><strong>tolclab</strong><small>LEARNING ECOSYSTEM</small></span>
        </Link>
        <span className="onboarding-save-note">Configurazione iniziale</span>
      </header>

      <div className="onboarding-layout">
        <aside className="onboarding-aside">
          <div className="onboarding-aside-kicker">IL TUO SPAZIO, IL TUO METODO</div>
          <h1>Costruiamo il tuo percorso di apprendimento.</h1>
          <p>Raccontaci cosa vuoi studiare. Useremo queste preferenze per rendere TolcLab più pertinente ai tuoi interessi.</p>
          <div className="onboarding-aside-art"><div className="onboarding-art-orbit orbit-one" /><div className="onboarding-art-orbit orbit-two" /><div className="onboarding-art-core"><GraduationCap size={38} /></div><span className="art-dot dot-one" /><span className="art-dot dot-two" /><span className="art-dot dot-three" /></div>
          <div className="onboarding-aside-foot"><Check size={15} /> Potrai modificare le preferenze quando vuoi.</div>
        </aside>

        <section className="onboarding-card">
          {!completed ? <>
            <div className="onboarding-progress-head"><span>CONFIGURAZIONE PROFILO</span><span>Passaggio {step} di {totalSteps}</span></div>
            <div className="onboarding-progress"><span style={{ width: progress + "%" }} /></div>

            {step === 1 && <>
              <div className="onboarding-step-kicker">01 / OBIETTIVO</div>
              <h2>Cosa vuoi ottenere con TolcLab?</h2>
              <p className="onboarding-step-description">Scegli l&apos;obiettivo che descrive meglio ciò che vuoi fare. Potrai cambiarlo in seguito.</p>
              <div className="onboarding-goal-list">
                {goals.map(({ id, title, description, icon: Icon }) => <button type="button" key={id} onClick={() => setGoal(id)} className={goal === id ? "onboarding-goal selected" : "onboarding-goal"} aria-pressed={goal === id}>
                  <span className="onboarding-choice-icon"><Icon size={19} /></span><span className="onboarding-choice-copy"><strong>{title}</strong><small>{description}</small></span><span className="onboarding-radio">{goal === id && <span />}</span>
                </button>)}
              </div>
            </>}

            {step === 2 && <>
              <div className="onboarding-step-kicker">02 / AREE DI STUDIO</div>
              <h2>Quali materie ti interessano?</h2>
              <p className="onboarding-step-description">Seleziona tutte le aree che vuoi esplorare. Non sono vincolanti: potrai aggiungerne altre dalla piattaforma.</p>
              <div className="onboarding-subject-groups">
                {subjectGroups.map(({ title, icon: Icon, items }) => <section className="onboarding-subject-group" key={title}>
                  <div className="onboarding-group-title"><Icon size={16} /><strong>{title}</strong></div>
                  <div className="onboarding-chips">{items.map((item) => <button type="button" key={item} onClick={() => toggleSubject(item)} className={subjects.includes(item) ? "onboarding-chip selected" : "onboarding-chip"} aria-pressed={subjects.includes(item)}>{subjects.includes(item) && <Check size={13} />}{item}</button>)}</div>
                </section>)}
              </div>
              <p className="onboarding-selection-count">{subjects.length} {subjects.length === 1 ? "materia selezionata" : "materie selezionate"}</p>
            </>}

            {step === 3 && <>
              <div className="onboarding-step-kicker">03 / CONTESTO FORMATIVO · FACOLTATIVO</div>
              <h2>In quale contesto studi?</h2>
              <p className="onboarding-step-description">Queste informazioni ci aiutano a comprendere meglio le tue esigenze. Puoi anche saltare questo passaggio.</p>
              <div className="onboarding-context-grid">
                {(["high-school", "university", "independent", "professional", "other"] as Context[]).map((item) => <button type="button" key={item} onClick={() => setContext(item)} className={context === item ? "onboarding-context selected" : "onboarding-context"} aria-pressed={context === item}><span className="onboarding-radio">{context === item && <span />}</span>{contextLabels[item]}</button>)}
              </div>
              {context === "university" && <div className="onboarding-extra-fields"><label>Università o istituto <input value={institution} onChange={(event) => setInstitution(event.target.value)} placeholder="Es. Università degli Studi di Palermo" /></label><label>Corso di laurea <input value={course} onChange={(event) => setCourse(event.target.value)} placeholder="Es. Ingegneria, Economia..." /></label><label>Anno di corso <select value={year} onChange={(event) => setYear(event.target.value)}><option value="">Seleziona (facoltativo)</option>{["1° anno", "2° anno", "3° anno", "4° anno", "5° anno", "Fuori corso"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Curriculum o indirizzo <input value={curriculum} onChange={(event) => setCurriculum(event.target.value)} placeholder="Facoltativo" /></label></div>}
              <div className="onboarding-extra-fields"><label>Aggiungi una materia non presente nell’elenco <input value={customSubject} onChange={(event) => setCustomSubject(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && customSubject.trim()) { event.preventDefault(); toggleSubject(customSubject.trim()); setCustomSubject(""); } }} placeholder="Es. Elettrotecnica" /></label><button type="button" className="onboarding-chip" disabled={!customSubject.trim()} onClick={() => { toggleSubject(customSubject.trim()); setCustomSubject(""); }}>Aggiungi materia</button></div>
              {context === "other" && <div className="onboarding-extra-fields"><label>Vuoi specificare? <input value={other} onChange={(event) => setOther(event.target.value)} placeholder="Descrivi il tuo contesto (facoltativo)" /></label></div>}
            </>}

            <div className="onboarding-actions">
              {step > 1 ? <button type="button" className="onboarding-back" onClick={() => setStep((value) => value - 1)}><ArrowLeft size={15} /> Indietro</button> : <span />}
              {step < totalSteps ? <button type="button" className="onboarding-next" onClick={() => setStep((value) => value + 1)} disabled={!canContinue}>Continua <ArrowRight size={15} /></button> : <button type="button" className="onboarding-next" onClick={completeOnboarding} disabled={saving || !goal || subjects.length === 0}>{saving ? "Salvataggio..." : "Completa configurazione"} {!saving && <ArrowRight size={15} />}</button>}
            </div>
            {saveError && <p className="onboarding-save-error" role="alert">{saveError}</p>}
            {step === 3 && <button type="button" className="onboarding-skip" onClick={completeOnboarding} disabled={saving}>{saving ? "Salvataggio..." : "Salta il contesto e vai alla dashboard"}</button>}
          </> : <>
            <div className="onboarding-complete-icon"><Check size={27} /></div>
            <div className="onboarding-step-kicker">CONFIGURAZIONE COMPLETATA</div>
            <h2>Il tuo spazio è pronto.</h2>
            <p className="onboarding-step-description">Le tue preferenze sono state salvate nel tuo account. Potrai modificarle in seguito.</p>
            <div className="onboarding-summary"><div><small>OBIETTIVO</small><strong>{goal ? goalLabels[goal] : "Non specificato"}</strong></div><div><small>AREE DI STUDIO</small><div className="onboarding-summary-chips">{selectedSubjects.length ? selectedSubjects.map((item) => <span key={item}>{item}</span>) : <strong>Nessuna selezione</strong>}</div></div><div><small>CONTESTO</small><strong>{context ? contextLabels[context] : "Non specificato"}</strong>{context === "university" && (course || year) && <small>{[course, year].filter(Boolean).join(" · ")}</small>}{context === "other" && other && <small>{other}</small>}</div></div>
            <Link href="/" className="onboarding-next onboarding-dashboard-link">Vai alla dashboard <ArrowRight size={15} /></Link>
          </>}
        </section>
      </div>
      <footer className="onboarding-footer">TolcLab · Learning Ecosystem <span>Le tue preferenze restano sotto il tuo controllo.</span></footer>
    </main>
  );
}
