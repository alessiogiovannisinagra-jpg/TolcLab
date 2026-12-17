"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Award, BookOpen, CheckCircle2, GraduationCap, LoaderCircle, Plus, Trash2, TrendingUp } from "lucide-react";

type Subject = { id: number; subject_name: string; cfu: number | null; status: string };
type Attempt = {
  id: string;
  subject_id: number;
  subject_name: string;
  exam_date: string;
  outcome: "passed" | "failed" | "withdrawn";
  grade: number | null;
  honors: boolean;
  cfu_earned: number;
  notes: string | null;
};

export default function AcademicCareerPanel() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [outcome, setOutcome] = useState<"passed" | "failed" | "withdrawn">("passed");
  const [grade, setGrade] = useState("30");
  const [honors, setHonors] = useState(false);
  const [cfuEarned, setCfuEarned] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profileResponse, examsResponse] = await Promise.all([
        fetch("/api/study-plan/profile", { cache: "no-store" }),
        fetch("/api/academic-exams", { cache: "no-store" }),
      ]);
      const [profile, exams] = await Promise.all([profileResponse.json(), examsResponse.json()]);
      if (!profileResponse.ok || !examsResponse.ok) throw new Error(profile.error || exams.error || "Carriera non disponibile.");
      const nextSubjects = (profile.subjects ?? []) as Subject[];
      setSubjects(nextSubjects);
      setAttempts((exams.attempts ?? []) as Attempt[]);
      if (!subjectId && nextSubjects.length) {
        setSubjectId(String(nextSubjects[0].id));
        setCfuEarned(nextSubjects[0].cfu == null ? "" : String(nextSubjects[0].cfu));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Non è stato possibile caricare la carriera.");
    } finally { setLoading(false); }
  }, [subjectId]);

  useEffect(() => { void load(); }, [load]);

  const selectedSubject = subjects.find((subject) => String(subject.id) === subjectId);
  const passedBySubject = useMemo(() => {
    const map = new Map<number, Attempt>();
    for (const attempt of [...attempts].sort((a, b) => b.exam_date.localeCompare(a.exam_date))) {
      if (attempt.outcome === "passed" && !map.has(attempt.subject_id)) map.set(attempt.subject_id, attempt);
    }
    return [...map.values()];
  }, [attempts]);
  const weightedAverage = useMemo(() => {
    const graded = passedBySubject.filter((attempt) => typeof attempt.grade === "number" && attempt.cfu_earned > 0);
    const credits = graded.reduce((sum, attempt) => sum + attempt.cfu_earned, 0);
    return credits ? graded.reduce((sum, attempt) => sum + (attempt.grade ?? 0) * attempt.cfu_earned, 0) / credits : null;
  }, [passedBySubject]);
  const arithmeticAverage = useMemo(() => {
    const grades = passedBySubject.filter((attempt) => typeof attempt.grade === "number");
    return grades.length ? grades.reduce((sum, attempt) => sum + (attempt.grade ?? 0), 0) / grades.length : null;
  }, [passedBySubject]);
  const earnedCfu = passedBySubject.reduce((sum, attempt) => sum + Number(attempt.cfu_earned || 0), 0);
  const plannedCfu = subjects.reduce((sum, subject) => sum + Number(subject.cfu || 0), 0);

  const handleSubjectChange = (value: string) => {
    setSubjectId(value);
    const subject = subjects.find((entry) => String(entry.id) === value);
    setCfuEarned(subject?.cfu == null ? "" : String(subject.cfu));
  };

  const save = async () => {
    if (!subjectId || !examDate) { setError("Seleziona materia e data dell'esame."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/academic-exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: Number(subjectId), exam_date: examDate, outcome,
          grade: outcome === "passed" ? Number(grade) : null,
          honors: outcome === "passed" && Number(grade) === 30 && honors,
          cfu_earned: outcome === "passed" ? (cfuEarned === "" ? undefined : Number(cfuEarned)) : 0,
          notes,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Registrazione non riuscita.");
      setNotes(""); setNotice("Esame registrato nella tua carriera.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Registrazione non riuscita.");
    } finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Eliminare questa registrazione?")) return;
    const response = await fetch("/api/academic-exams", {
      method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
    });
    if (!response.ok) { setError("Non è stato possibile eliminare la registrazione."); return; }
    await load();
  };

  return (
    <section className="academic-career-panel panel">
      <div className="academic-career-heading">
        <div><span className="library-empty-label">PANORAMICA UNIVERSITARIA</span><h2>La tua carriera</h2><p>Voti, medie ed esami registrati, calcolati sui dati del tuo percorso.</p></div>
        <div className="academic-career-icon"><GraduationCap size={21}/></div>
      </div>
      {loading ? <div className="progress-loading"><LoaderCircle size={17}/> Caricamento carriera...</div> : subjects.length === 0 ? (
        <div className="study-tools-empty"><BookOpen size={22}/><strong>Prima importa il tuo piano di studi</strong><p>Le materie saranno disponibili qui per registrare gli esami e calcolare le medie.</p></div>
      ) : <>
        <div className="academic-career-stats">
          <article><span>Media ponderata</span><strong>{weightedAverage === null ? "—" : weightedAverage.toFixed(2).replace(".", ",")}</strong><small>Pesata sui CFU acquisiti</small></article>
          <article><span>Media aritmetica</span><strong>{arithmeticAverage === null ? "—" : arithmeticAverage.toFixed(2).replace(".", ",")}</strong><small>Sugli esami superati</small></article>
          <article><span>CFU acquisiti</span><strong>{earnedCfu.toLocaleString("it-IT")}</strong><small>{plannedCfu ? "Su " + plannedCfu.toLocaleString("it-IT") + " CFU del piano" : "CFU previsti non indicati"}</small></article>
          <article><span>Esami superati</span><strong>{passedBySubject.length}</strong><small>Materie con almeno un esito positivo</small></article>
        </div>
        <div className="academic-career-form">
          <div className="academic-career-form-heading"><div><Plus size={16}/><strong>Registra un esame</strong></div><span>I dati restano nel tuo account</span></div>
          <label>Materia<select value={subjectId} onChange={(event) => handleSubjectChange(event.target.value)}>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.subject_name}{subject.cfu ? " · " + subject.cfu + " CFU" : ""}</option>)}</select></label>
          <label>Data<input type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)}/></label>
          <label>Esito<select value={outcome} onChange={(event) => setOutcome(event.target.value as typeof outcome)}><option value="passed">Superato</option><option value="failed">Non superato</option><option value="withdrawn">Ritirato</option></select></label>
          {outcome === "passed" && <>
            <label>Voto<select value={grade} onChange={(event) => { setGrade(event.target.value); if (event.target.value !== "30") setHonors(false); }}>{Array.from({length:13},(_,i)=>18+i).map((value)=><option key={value} value={value}>{value}</option>)}</select></label>
            <label>CFU acquisiti<input type="number" min="0" max="60" step="0.5" value={cfuEarned} onChange={(event)=>setCfuEarned(event.target.value)} placeholder={selectedSubject?.cfu == null ? "Inserisci i CFU" : String(selectedSubject.cfu)}/></label>
            {Number(grade) === 30 && <label className="academic-career-honors"><input type="checkbox" checked={honors} onChange={(event)=>setHonors(event.target.checked)}/> Con lode</label>}
          </>}
          <label className="academic-career-notes">Note (facoltative)<input value={notes} onChange={(event)=>setNotes(event.target.value)} placeholder="Es. verbalizzato, commissione..."/></label>
          <button type="button" className="study-plan-primary" onClick={()=>void save()} disabled={saving}>{saving ? <LoaderCircle size={15}/> : <CheckCircle2 size={15}/>} Registra esame</button>
        </div>
        {error && <div className="study-plan-alert error" role="alert">{error}</div>}
        {notice && <div className="study-plan-alert success"><CheckCircle2 size={15}/>{notice}</div>}
        <div className="academic-career-history-heading"><strong>Storico esami</strong><span>{attempts.length} registrazioni</span></div>
        {attempts.length ? <div className="academic-career-history">{attempts.map((attempt)=>(
          <article key={attempt.id}>
            <div className="academic-career-result-icon">{attempt.outcome === "passed" ? <Award size={17}/> : <TrendingUp size={17}/>}</div>
            <div className="academic-career-result-copy"><strong>{attempt.subject_name}</strong><small>{new Date(attempt.exam_date + "T12:00:00").toLocaleDateString("it-IT")} · {attempt.outcome === "passed" ? "Superato" : attempt.outcome === "failed" ? "Non superato" : "Ritirato"}{attempt.cfu_earned ? " · " + attempt.cfu_earned + " CFU" : ""}</small></div>
            <strong className="academic-career-grade">{attempt.outcome === "passed" ? String(attempt.grade) + (attempt.honors ? " e lode" : "") : "—"}</strong>
            <button type="button" onClick={()=>void remove(attempt.id)} aria-label="Elimina registrazione"><Trash2 size={14}/></button>
          </article>
        ))}</div> : <p className="academic-career-empty">Non hai ancora registrato esami. Le medie si aggiorneranno automaticamente.</p>}
      </>}
    </section>
  );
}
