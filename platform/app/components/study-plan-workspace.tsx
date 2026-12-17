"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  BookOpen, Check, CheckCircle2, ExternalLink, GraduationCap,
  LoaderCircle, Plus, RefreshCw, Search, Trash2
} from "lucide-react";\nimport AcademicCareerPanel from "./academic-career-panel";

type Subject = { id?: number; name: string; semester?: string | null; cfu?: number | null; code?: string | null; status?: string };
type Source = { title: string; url: string };
type Plan = {
  institution: string;
  course: string;
  year: string;
  curriculum: string;
  subjects: Subject[];
  sources: Source[];
  searchQueries: string[];
  verified: boolean;
};

const STORAGE_KEY = "tolclab-study-plan-v1";

export default function StudyPlanWorkspace() {
  const [institution, setInstitution] = useState("");
  const [course, setCourse] = useState("");
  const [year, setYear] = useState("2026/2027");
  const [curriculum, setCurriculum] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [cloudReady, setCloudReady] = useState(false);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [customSubject, setCustomSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [subjectQuery, setSubjectQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("all");

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Plan & { selectedSubjects?: string[] };
          if (!active) return;
          setPlan(saved);
          setInstitution(saved.institution ?? "");
          setCourse(saved.course ?? "");
          setYear(saved.year ?? "2026/2027");
          setCurriculum(saved.curriculum ?? "");
          setSelected(saved.selectedSubjects ?? saved.subjects.map((subject) => subject.name));
        }
      } catch { window.localStorage.removeItem(STORAGE_KEY); }
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user || !active) return;
        const response = await fetch("/api/study-plan/profile", { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        if (!result.profile?.institution || !result.subjects?.length || !active) return;
        const restored: Plan = {
          institution: result.profile.institution,
          course: result.profile.course_name,
          year: result.profile.academic_year || "2026/2027",
          curriculum: result.profile.curriculum || "",
          subjects: (result.subjects as Array<{ subject_name: string; semester: string | null; cfu: number | null; subject_code: string | null; status: string | null }>).map((subject) => ({ name: subject.subject_name, semester: subject.semester, cfu: subject.cfu, code: subject.subject_code, status: subject.status ?? "da_iniziare" })),
          sources: result.profile.plan_sources || [],
          searchQueries: [],
          verified: Boolean(result.profile.plan_verified),
        };
        setPlan(restored);
        setInstitution(restored.institution);
        setCourse(restored.course);
        setYear(restored.year);
        setCurriculum(restored.curriculum);
        setSelected(restored.subjects.map((s) => s.name));
        setStatuses(Object.fromEntries(restored.subjects.map((s) => [s.name, s.status || "da_iniziare"])));
        setCloudReady(true);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...restored, selectedSubjects: restored.subjects.map((s) => s.name) }));
      } catch (error) {
        console.info("Profilo cloud non inizializzato:", error instanceof Error ? error.message : "non disponibile");
      }
    };
    void restore();
    return () => { active = false; };
  }, []);

  const subjectGroups = useMemo(() => {
    const query = subjectQuery.trim().toLocaleLowerCase("it");
    const filtered = (plan?.subjects ?? []).filter((subject) => {
      const matchesQuery = !query || [subject.name, subject.code ?? "", subject.semester ?? ""].some((value) => value.toLocaleLowerCase("it").includes(query));
      const semester = subject.semester?.trim() || "Semestre non specificato";
      const matchesSemester = semesterFilter === "all" || semester === semesterFilter;
      return matchesQuery && matchesSemester;
    });
    const groups = new Map<string, Subject[]>();
    for (const subject of filtered) {
      const key = subject.semester?.trim() || "Semestre non specificato";
      groups.set(key, [...(groups.get(key) ?? []), subject]);
    }
    return [...groups.entries()].sort(([a], [b]) => {
      if (a === "Semestre non specificato") return 1;
      if (b === "Semestre non specificato") return -1;
      return a.localeCompare(b, "it", { numeric: true });
    });
  }, [plan, subjectQuery, semesterFilter]);

  const semesterOptions = useMemo(() => [...new Set((plan?.subjects ?? []).map((subject) => subject.semester?.trim() || "Semestre non specificato"))].sort((a, b) => a.localeCompare(b, "it", { numeric: true })), [plan]);
  const visibleSubjectNames = subjectGroups.flatMap(([, subjects]) => subjects.map((subject) => subject.name));
  const allVisibleSelected = visibleSubjectNames.length > 0 && visibleSubjectNames.every((name) => selected.includes(name));
  const toggleVisibleSubjects = () => setSelected((current) => allVisibleSelected
    ? current.filter((name) => !visibleSubjectNames.includes(name))
    : [...new Set([...current, ...visibleSubjectNames])]);

  const findPlan = async () => {
    setError("");
    setNotice("");
    if (!institution.trim() || !course.trim()) {
      setError("Inserisci almeno l'università o l'istituto e il corso di studi.");
      return;
    }
    setLoading(true);
    setHasSearched(true);
    try {
      const response = await fetch("/api/study-plan/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ institution, course, year, curriculum }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Ricerca non disponibile.");
      if (!result.plan?.subjects?.length) throw new Error("Non è stato trovato un piano con materie verificabili. Prova a specificare il curriculum.");
      const nextPlan: Plan = {
        institution: result.plan.institution || institution.trim(),
        course: result.plan.course || course.trim(),
        year,
        curriculum: curriculum.trim(),
        subjects: result.plan.subjects,
        sources: result.sources ?? [],
        searchQueries: result.searchQueries ?? [],
        verified: Boolean(result.verified),
      };
      setPlan(nextPlan);
      setSelected(nextPlan.subjects.map((subject) => subject.name));
      setStatuses(Object.fromEntries(nextPlan.subjects.map((subject) => [subject.name, "da_iniziare"])));
      setNotice("Piano individuato. Controlla le fonti e seleziona le materie da aggiungere.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Errore durante la ricerca.");
      setPlan(null);
    } finally {
      setLoading(false);
    }
  };

  const toggleSubject = (name: string) => {
    setSelected((current) => current.includes(name)
      ? current.filter((item) => item !== name)
      : [...current, name]);
  };

  const addCustomSubject = () => {
    const name = customSubject.trim();
    if (!name || !plan || plan.subjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())) return;
    setPlan({ ...plan, subjects: [...plan.subjects, { name, semester: null, cfu: null, code: null }] });
    setSelected((current) => [...current, name]);
    setCustomSubject("");
  };

  const savePlan = async () => {
    if (!plan || selected.length === 0) {
      setError("Seleziona almeno una materia prima di salvare.");
      return;
    }
    setLoading(true);
    setError("");
    const chosen = plan.subjects.filter((subject) => selected.includes(subject.name)).map((subject) => ({ ...subject, status: statuses[subject.name] || "da_iniziare" }));
    const saved = { ...plan, subjects: chosen, selectedSubjects: selected };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        setCloudReady(false);
        setNeedsAccount(true);
        setNotice("Percorso salvato su questo dispositivo. Accedi o crea un account per sincronizzarlo e ritrovare i progressi su altri dispositivi.");
        return;
      }
      const response = await fetch("/api/study-plan/profile", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, subjects: chosen })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Salvataggio cloud non riuscito.");
      setCloudReady(true);
      setNeedsAccount(false);
      setNotice("Profilo didattico salvato su TolcLab e sincronizzato con il cloud.");
      window.dispatchEvent(new CustomEvent("tolclab-study-plan-updated"));
    } catch (caught) {
      setNotice("La copia locale è aggiornata su questo dispositivo.");
      setError(caught instanceof Error ? caught.message : "Il salvataggio cloud non è riuscito. Riprova.");
    } finally { setLoading(false); }
  };

  const clearPlan = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setPlan(null);
    setSelected([]);
    setInstitution("");
    setCourse("");
    setCurriculum("");
    setYear("2026/2027");
    setNotice("Percorso rimosso da questo dispositivo.");
    setError("");
  };

  return (
    <div className="study-plan-workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">LEARNING PATH</div>
          <h1>Il mio percorso</h1>
          <p>Collega il tuo corso di studi a TolcLab e organizza le materie in un unico spazio.</p>
        </div>
        <div className="date-chip"><GraduationCap size={14} /> Percorso formativo</div>
      </div>

      {cloudReady && <AcademicCareerPanel />}\n\n      <section className="study-plan-hero">
        <div className="study-plan-hero-icon"><GraduationCap size={25} /></div>
        <div>
          <span className="library-empty-label">IL TUO PERCORSO, ORGANIZZATO</span>
          <h2>Parti dal tuo piano di studi.</h2>
          <p>Indica l&apos;ateneo e il corso: TolcLab cercherà le informazioni pubblicate online e ti mostrerà le materie da verificare prima dell&apos;importazione.</p>
        </div>
      </section>

      <section className="study-plan-form panel">
        <div className="study-plan-section-heading">
          <div><h3>Trova il tuo piano di studi</h3><p>Usa il nome ufficiale dell&apos;istituzione e del corso.</p></div>
          <span className="study-plan-step">01 · RICERCA</span>
        </div>
        <div className="study-plan-fields">
          <label>Università o istituto<input value={institution} onChange={(event) => setInstitution(event.target.value)} placeholder="Es. Università degli Studi di Palermo" /></label>
          <label>Corso di studi<input value={course} onChange={(event) => setCourse(event.target.value)} placeholder="Es. Ingegneria dell'Automazione e dei Sistemi" /></label>
          <label>Anno accademico<select value={year} onChange={(event) => setYear(event.target.value)}>{["2026/2027", "2025/2026", "2024/2025", "2023/2024"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Curriculum o indirizzo <span className="study-plan-optional">Facoltativo</span><input value={curriculum} onChange={(event) => setCurriculum(event.target.value)} placeholder="Es. Automazione, curriculum standard..." /></label>
        </div>
        <div className="study-plan-search-footer">
          <p>La ricerca usa fonti web. I risultati vanno sempre controllati: i piani possono cambiare tra anni e curricula.</p>
          <button type="button" className="study-plan-primary" onClick={findPlan} disabled={loading}>
            {loading ? <LoaderCircle className="study-plan-spin" size={16} /> : <Search size={16} />}
            {loading ? "Ricerca in corso..." : "Cerca piano di studi"}
          </button>
        </div>
        <div className="study-plan-cost-note">La ricerca web tramite Gemini può consumare la quota API disponibile. Verifica i limiti del tuo account prima di effettuare molte ricerche.</div>
      </section>

      {error && <div className="study-plan-alert error" role="alert">{error}</div>}
      {notice && <div className="study-plan-alert success"><CheckCircle2 size={16} />{notice}</div>}
      {needsAccount && <div className="study-plan-alert"><a href="/login">Accedi o crea un account</a> per salvare il percorso nel tuo profilo.</div>}

      {plan && (
        <section className="study-plan-results panel">
          <div className="study-plan-section-heading">
            <div><span className="library-empty-label">02 · VERIFICA E IMPORTA</span><h3>{plan.course}</h3><p>{plan.institution} · {plan.year}{plan.curriculum ? " · " + plan.curriculum : ""}</p></div>
            <button type="button" className="study-plan-text-button" onClick={findPlan}><RefreshCw size={14} /> Nuova ricerca</button>
          </div>
          <div className="study-plan-verification">
            <span className={plan.verified ? "study-plan-status verified" : "study-plan-status"}>{plan.verified ? <CheckCircle2 size={13} /> : <Search size={13} />}{plan.verified ? "Fonti web individuate · da verificare" : "Verifica manuale necessaria"}</span>
            <span>{selected.length} di {plan.subjects.length} materie selezionate</span>
          </div>
          <div className="study-plan-subject-toolbar">
            <label className="study-plan-subject-search"><Search size={15} /><input value={subjectQuery} onChange={(event) => setSubjectQuery(event.target.value)} placeholder="Cerca una materia..." aria-label="Cerca una materia" /></label>
            <select value={semesterFilter} onChange={(event) => setSemesterFilter(event.target.value)} aria-label="Filtra per semestre">
              <option value="all">Tutti i semestri</option>
              {semesterOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="study-plan-subject-actions">
            <span>{visibleSubjectNames.length} materie visualizzate</span>
            <button type="button" onClick={toggleVisibleSubjects}>{allVisibleSelected ? "Deseleziona visibili" : "Seleziona visibili"}</button>
          </div>
          {subjectGroups.length ? <div className="study-plan-subject-groups">{subjectGroups.map(([semester, subjects]) => (
            <section className="study-plan-semester-group" key={semester}>
              <div className="study-plan-semester-heading"><strong>{semester}</strong><span>{subjects.length} {subjects.length === 1 ? "materia" : "materie"}</span></div>
              <div className="study-plan-subject-list">
                {subjects.map((subject) => (
                  <label className="study-plan-subject" key={subject.name}>
                    <input type="checkbox" checked={selected.includes(subject.name)} onChange={() => toggleSubject(subject.name)} />
                    <span className="study-plan-check"><Check size={13} /></span>
                    <span className="study-plan-subject-copy"><strong>{subject.name}</strong><small>{[subject.code, subject.cfu ? subject.cfu + " CFU" : null].filter(Boolean).join(" · ") || "Materia del piano"}</small></span>
                    {selected.includes(subject.name) && <select aria-label={"Stato di " + subject.name} value={statuses[subject.name] || "da_iniziare"} onChange={(event) => setStatuses((current) => ({ ...current, [subject.name]: event.target.value }))}><option value="da_iniziare">Da iniziare</option><option value="in_preparazione">In preparazione</option><option value="completata">Completata</option></select>}
                  </label>
                ))}
              </div>
            </section>
          ))}</div> : <p className="study-plan-no-subjects">Nessuna materia corrisponde ai filtri selezionati.</p>}
          <div className="study-plan-add-subject">
            <input value={customSubject} onChange={(event) => setCustomSubject(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addCustomSubject(); }} placeholder="Aggiungi una materia manualmente..." />
            <button type="button" onClick={addCustomSubject} disabled={!customSubject.trim()}><Plus size={15} /> Aggiungi</button>
          </div>
          {plan.sources.length > 0 && <div className="study-plan-sources"><h4>Fonti consultate</h4>{plan.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer"><span>{source.title}</span><ExternalLink size={13} /></a>)}</div>}
          {plan.searchQueries.length > 0 && <div className="study-plan-suggestions"><span>Ricerche effettuate</span>{plan.searchQueries.slice(0, 4).map((query) => <span className="study-plan-query" key={query}>{query}</span>)}</div>}
          <div className="study-plan-save-row">
            <span><CheckCircle2 size={15} /> Importerai solo le materie selezionate.</span>
            <button type="button" className="study-plan-primary" onClick={savePlan} disabled={selected.length === 0}><Check size={16} /> Salva il percorso</button>
          </div>
        </section>
      )}

      {!plan && !loading && (
        <section className="study-plan-empty panel">
          <div className="study-plan-empty-icon"><BookOpen size={22} /></div>
          <h3>{hasSearched ? "Nessun piano da mostrare" : "Il tuo percorso apparirà qui"}</h3>
          <p>{hasSearched ? "Modifica i dati inseriti e prova una nuova ricerca. Puoi anche inserire manualmente le materie quando avrai un piano ufficiale a disposizione." : "Dopo la ricerca potrai controllare le fonti, scegliere le materie e salvarle nel tuo spazio."}</p>
        </section>
      )}

      {plan && (
        <div className="study-plan-foot-actions">
          <button type="button" className="study-plan-danger-button" onClick={clearPlan}><Trash2 size={14} /> Rimuovi percorso salvato</button>
          <span>{cloudReady ? "Profilo collegato al cloud TolcLab." : "Salvataggio locale disponibile; sincronizzazione cloud in attivazione."}</span>
        </div>
      )}
    </div>
  );
}
