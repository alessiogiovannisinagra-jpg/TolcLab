"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, BookOpen, CheckCircle2, Clock3, GraduationCap, LoaderCircle, TrendingUp } from "lucide-react";

type Subject = { subject_name: string; semester: string | null; cfu: number | null; status: string };
type EventItem = { id: string; event_type: string; title: string; created_at: string; metadata?: { minutes?: number } };

export default function ProgressWorkspace() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activity, setActivity] = useState<EventItem[]>([]);\n  const [studyMinutes, setStudyMinutes] = useState(0);
  const [institution, setInstitution] = useState("");
  const [course, setCourse] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/progress", { cache: "no-store" }).then(async (response) => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Non è stato possibile caricare i progressi.");
      if (!active) return;
      setSubjects((result.subjects ?? []) as Subject[]);
      setActivity((result.activity ?? []) as EventItem[]);\n      setStudyMinutes(Number(result.studyMinutes) || 0);
      setInstitution(result.profile?.institution ?? "");
      setCourse(result.profile?.course_name ?? "");
    }).catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Progressi non disponibili."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const counts = useMemo(() => ({
    completed: subjects.filter((item) => item.status === "completata").length,
    active: subjects.filter((item) => item.status === "in_preparazione").length,
    todo: subjects.filter((item) => item.status !== "completata" && item.status !== "in_preparazione").length,
  }), [subjects]);
  const percent = subjects.length ? Math.round((counts.completed / subjects.length) * 100) : 0;
  const studyMinutes = activity.filter((item) => item.event_type === "study_session").reduce((total, item) => total + (Number(item.metadata?.minutes) || 0), 0);
  const studyHours = Math.floor(studyMinutes / 60);
  const remainingMinutes = studyMinutes % 60;

  return (
    <div className="progress-workspace">
      <div className="page-heading"><div><div className="eyebrow">LEARNING INSIGHTS</div><h1>I tuoi progressi</h1><p>Un riepilogo aggiornato dal piano di studi e dalle attività salvate nel tuo account.</p></div><div className="date-chip"><TrendingUp size={14} /> Percorso personale</div></div>
      {error && <div className="study-plan-alert error" role="alert">{error}</div>}
      {loading ? <div className="progress-loading"><LoaderCircle className="study-plan-spin" size={20} /> Caricamento dei progressi...</div> : <>
        {institution && <section className="progress-course panel"><GraduationCap size={19} /><div><strong>{course || "Percorso formativo"}</strong><span>{institution}</span></div></section>}
        <section className="progress-summary-grid">
          <article className="progress-summary-card"><span>Materie completate</span><strong>{counts.completed}</strong><small>Su {subjects.length} materie salvate</small></article>
          <article className="progress-summary-card"><span>In preparazione</span><strong>{counts.active}</strong><small>Attività di studio in corso</small></article>
          <article className="progress-summary-card"><span>Da iniziare</span><strong>{counts.todo}</strong><small>Materie nel tuo percorso</small></article>
          <article className="progress-summary-card"><span>Tempo di studio</span><strong>{studyHours > 0 ? studyHours + "h" : studyMinutes + "m"}</strong><small>{studyHours > 0 ? remainingMinutes + " min registrati" : "Tempo registrato"}</small></article>
        </section>
        <section className="progress-main-card panel">
          <div className="progress-card-heading"><div><span className="library-empty-label">AVANZAMENTO DEL PIANO</span><h2>Il tuo percorso</h2></div><strong>{percent}%</strong></div>
          <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
          {subjects.length ? <div className="progress-subject-list">{subjects.map((subject) => <div className="progress-subject-row" key={subject.subject_name}><div><strong>{subject.subject_name}</strong><small>{subject.semester || "Semestre non specificato"}{subject.cfu ? " · " + subject.cfu + " CFU" : ""}</small></div><span className={"progress-subject-status " + (subject.status || "da_iniziare")}>{subject.status === "completata" ? "Completata" : subject.status === "in_preparazione" ? "In preparazione" : "Da iniziare"}</span></div>)}</div> : <div className="progress-empty"><BookOpen size={22} /><strong>Il tuo piano di studi non è ancora collegato</strong><p>Importa il piano e aggiorna lo stato delle materie per iniziare a monitorare i progressi.</p></div>}
        </section>
        <section className="progress-main-card panel">
          <div className="progress-card-heading"><div><span className="library-empty-label">ATTIVITÀ RECENTI</span><h2>La tua attività su TolcLab</h2></div><Activity size={18} /></div>
          {activity.length ? <div className="progress-activity-list">{activity.map((item) => <div className="progress-activity-row" key={item.id}><span className="progress-activity-icon">{item.event_type === "resource_saved" ? <BookOpen size={15} /> : item.event_type === "tutor_message" ? <Activity size={15} /> : <CheckCircle2 size={15} />}</span><div><strong>{item.title}</strong><small><Clock3 size={12} /> {new Date(item.created_at).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" })}</small></div></div>)}</div> : <div className="progress-empty"><Activity size={22} /><strong>Le tue attività appariranno qui</strong><p>Le conversazioni ATENA e le risorse salvate verranno registrate nel tuo account.</p></div>}
        </section>
      </>}
    </div>
  );
}
