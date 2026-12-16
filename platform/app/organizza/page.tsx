"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, CalendarDays, Check, CheckCircle2, Clock3, FileText, Flag,
  GraduationCap, Layers3, LoaderCircle, Plus, RotateCcw, Sparkles, Target,
  Trash2, Trophy, BookOpen, Play, Pause, Square, TrendingUp
} from "lucide-react";

type ItemType = "agenda" | "goal" | "flashcard" | "note" | "exam" | "session";
type StudyItem = {
  id: string;
  item_type: ItemType;
  title: string;
  content: Record<string, unknown>;
  due_at: string | null;
  status: "active" | "completed" | "archived";
  created_at: string;
};
type Tab = "overview" | ItemType | "focus";
const tabs: { id: Tab; label: string; icon: typeof CalendarDays }[] = [
  { id: "overview", label: "Panoramica", icon: Layers3 },
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "goal", label: "Obiettivi", icon: Flag },
  { id: "flashcard", label: "Flashcard", icon: RotateCcw },
  { id: "note", label: "Quaderni", icon: FileText },
  { id: "exam", label: "Esami", icon: GraduationCap },
  { id: "focus", label: "Concentrazione", icon: Clock3 },
];

const fieldStyle: React.CSSProperties = {
  width: "100%", border: "1px solid var(--hub-border)", background: "var(--hub-input)",
  color: "var(--hub-text)", borderRadius: 12, padding: "12px 13px", outline: "none", font: "inherit"
};
const buttonStyle: React.CSSProperties = {
  border: 0, borderRadius: 12, padding: "11px 15px", background: "#263fdb",
  color: "white", fontWeight: 650, cursor: "pointer", display: "inline-flex",
  alignItems: "center", justifyContent: "center", gap: 8
};

function formatDate(value: string | null) {
  if (!value) return "Senza data";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("it-IT", { dateStyle: "medium", timeStyle: value.includes("T") ? "short" : undefined });
}
function localDateTime() {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export default function StudyHubPage() {
  const [items, setItems] = useState<StudyItem[]>([]);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState(localDateTime());
  const [detail, setDetail] = useState("");
  const [extra, setExtra] = useState("");
  const [grade, setGrade] = useState("");
  const [cfu, setCfu] = useState("");
  const [reviewDate, setReviewDate] = useState("");
  const [duration, setDuration] = useState("25");
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusStarted, setFocusStarted] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/study-tools", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Accesso richiesto.");
      setItems(result.items ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impossibile caricare i dati.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!focusRunning) return;
    const timer = window.setInterval(() => {
      setFocusSeconds((current) => {
        if (current <= 1) { window.clearInterval(timer); setFocusRunning(false); setNotice("Sessione completata. Registra il tempo nello storico."); return 0; }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusRunning]);

  const counts = useMemo(() => ({
    agenda: items.filter((item) => item.item_type === "agenda" && item.status !== "completed").length,
    goals: items.filter((item) => item.item_type === "goal").length,
    completedGoals: items.filter((item) => item.item_type === "goal" && item.status === "completed").length,
    cards: items.filter((item) => item.item_type === "flashcard").length,
    notes: items.filter((item) => item.item_type === "note").length,
    exams: items.filter((item) => item.item_type === "exam").length,
    sessions: items.filter((item) => item.item_type === "session").length,
    minutes: items.filter((item) => item.item_type === "session").reduce((sum, item) => sum + Number(item.content.durationMinutes ?? 0), 0),
  }), [items]);

  const createItem = async (itemType: ItemType, itemTitle: string, content: Record<string, unknown>, dueAt: string | null = null) => {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/study-tools", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_type: itemType, title: itemTitle, content, due_at: dueAt }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Salvataggio non riuscito.");
      setItems((current) => [result.item, ...current]);
      setTitle(""); setSubject(""); setDetail(""); setExtra(""); setGrade(""); setCfu("");
      setDate(localDateTime()); setReviewDate(""); setNotice("Salvato correttamente.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Errore durante il salvataggio."); }
    finally { setSaving(false); }
  };

  const updateItem = async (item: StudyItem, patch: Record<string, unknown>) => {
    const response = await fetch("/api/study-tools", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, ...patch }) });
    const result = await response.json();
    if (!response.ok) { setError(result.error ?? "Modifica non riuscita."); return; }
    setItems((current) => current.map((entry) => entry.id === item.id ? result.item : entry));
  };

  const deleteItem = async (item: StudyItem) => {
    const response = await fetch("/api/study-tools?id=" + encodeURIComponent(item.id), { method: "DELETE" });
    if (!response.ok) { setError("Non è stato possibile eliminare l'elemento."); return; }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
  };

  const saveForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (tab === "agenda") return createItem("agenda", title, { subject, notes: detail }, date ? new Date(date).toISOString() : null);
    if (tab === "goal") return createItem("goal", title, { target: detail, subject }, date ? new Date(date).toISOString() : null);
    if (tab === "flashcard") return createItem("flashcard", title || detail.slice(0, 80), { front: detail, back: extra, subject }, reviewDate ? new Date(`${reviewDate}T12:00:00`).toISOString() : null);
    if (tab === "note") return createItem("note", title, { body: detail, subject });
    if (tab === "exam") return createItem("exam", title, { subject: subject || title, grade: grade ? Number(grade) : null, cfu: cfu ? Number(cfu) : null, notes: detail, examDate: date }, date ? new Date(date).toISOString() : null);
  };

  const logFocus = async () => {
    const minutes = Math.max(1, Math.round((25 * 60 - focusSeconds) / 60));
    await createItem("session", "Sessione di concentrazione", { durationMinutes: minutes, subject, startedAt: new Date().toISOString() });
    setFocusSeconds(25 * 60); setFocusStarted(false);
  };

  const subjectStats = useMemo(() => {
    const grouped = new Map<string, { count: number; minutes: number }>();
    items.forEach((item) => {
      const name = typeof item.content.subject === "string" ? item.content.subject.trim() : "";
      if (!name) return;
      const current = grouped.get(name) ?? { count: 0, minutes: 0 };
      current.count += 1;
      if (item.item_type === "session") current.minutes += Number(item.content.durationMinutes ?? 0);
      grouped.set(name, current);
    });
    return [...grouped.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [items]);

  const exportData = () => {
    const rows = [["tipo", "titolo", "data", "stato", "dettagli"], ...items.map((item) => [item.item_type, item.title, item.due_at ?? "", item.status, JSON.stringify(item.content)])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "tolclab-studio.csv"; anchor.click();
    URL.revokeObjectURL(url);
  };

  const activeItems = useMemo(() => {
    if (tab === "overview") return [...items].sort((a, b) => new Date(a.due_at ?? a.created_at).getTime() - new Date(b.due_at ?? b.created_at).getTime()).slice(0, 8);
    return items.filter((item) => item.item_type === tab);
  }, [items, tab]);

  const titleForTab: Record<Tab, string> = {
    overview: "Il tuo spazio di studio", agenda: "Agenda dello studio", goal: "Obiettivi", flashcard: "Flashcard", note: "Quaderni digitali", exam: "Registro esami", session: "Sessioni", focus: "Modalità concentrazione"
  };
  const timeLabel = `${String(Math.floor(focusSeconds / 60)).padStart(2, "0")}:${String(focusSeconds % 60).padStart(2, "0")}`;

  return (
    <main className="study-hub">
      <aside className="hub-sidebar">
        <Link href="/" className="hub-brand"><span className="hub-brand-mark"><GraduationCap size={21}/></span><span><b>tolclab</b><small>LEARNING ECOSYSTEM</small></span></Link>
        <div className="hub-nav-label">IL TUO WORKSPACE</div>
        <nav className="hub-nav">
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setTab(id); setNotice(""); setError(""); }} className={tab === id ? "active" : ""}><Icon size={18}/>{label}</button>)}
        </nav>
        <div className="hub-sidebar-bottom"><span>Il tuo percorso, in un unico spazio.</span><Link href="/">← Torna alla dashboard</Link></div>
      </aside>

      <section className="hub-main">
        <header className="hub-topbar"><Link href="/" className="hub-back"><ArrowLeft size={17}/> Dashboard</Link><span className="hub-top-tag"><Sparkles size={15}/> STUDY WORKSPACE</span></header>
        <div className="hub-content">
          <div className="hub-heading"><div><p className="hub-eyebrow">PERSONAL LEARNING SPACE</p><h1>{titleForTab[tab]}</h1><p className="hub-subtitle">Pianifica, studia, ripassa e monitora i tuoi risultati.</p></div><div className="hub-heading-actions"><div className="hub-date">{new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</div><button className="hub-export-button" onClick={exportData}>Esporta dati CSV</button></div></div>
          {error && <div className="hub-alert error">{error}</div>}
          {notice && <div className="hub-alert success">{notice}</div>}
          {loading ? <div className="hub-loading"><LoaderCircle className="spin"/> Caricamento dei tuoi dati...</div> : (
            <>
              {tab === "overview" && <>
                <div className="hub-stats">
                  <div className="hub-stat"><span>Impegni attivi</span><b>{counts.agenda}</b><CalendarDays size={19}/></div>
                  <div className="hub-stat"><span>Obiettivi completati</span><b>{counts.completedGoals}/{counts.goals}</b><Target size={19}/></div>
                  <div className="hub-stat"><span>Flashcard</span><b>{counts.cards}</b><RotateCcw size={19}/></div>
                  <div className="hub-stat"><span>Tempo di studio</span><b>{Math.floor(counts.minutes / 60)}h {counts.minutes % 60}m</b><Clock3 size={19}/></div>
                </div>
                <div className="hub-grid">
                  <section className="hub-panel hub-wide"><div className="hub-panel-head"><div><h2>Attività recenti</h2><p>Le prossime attività e gli elementi aggiornati.</p></div><button className="hub-text-button" onClick={() => setTab("agenda")}>Apri agenda →</button></div>
                    {activeItems.length ? <div className="hub-item-list">{activeItems.map((item) => <ItemRow key={item.id} item={item} onDelete={deleteItem} onComplete={updateItem}/>)}</div> : <EmptyState text="Il tuo spazio è pronto. Aggiungi un impegno, un obiettivo o una nota per iniziare."/>}
                  </section>
                  <section className="hub-panel"><div className="hub-panel-head"><div><h2>Accesso rapido</h2><p>Vai direttamente agli strumenti.</p></div></div><div className="hub-shortcuts">{tabs.slice(1).map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)}><Icon size={18}/><span>{label}</span><b>→</b></button>)}</div></section>
                  <section className="hub-panel hub-wide"><div className="hub-panel-head"><div><h2>Attività per materia</h2><p>Elementi e tempo di studio registrati.</p></div><BookOpen size={19}/></div>{subjectStats.length ? subjectStats.map(([name, stats]) => <div className="hub-subject-row" key={name}><b>{name}</b><span>{stats.count} attività · {stats.minutes} min di studio</span></div>) : <EmptyState text="Quando colleghi le attività a una materia, qui vedrai il riepilogo del tuo lavoro."/>}</section>
                  <section className="hub-panel"><div className="hub-panel-head"><div><h2>Il tuo andamento</h2><p>Attività registrate nel tuo account.</p></div><TrendingUp size={19}/></div><div className="hub-progress-line"><span>Esami registrati</span><b>{counts.exams}</b></div><div className="hub-progress-line"><span>Sessioni completate</span><b>{counts.sessions}</b></div><div className="hub-progress-line"><span>Appunti salvati</span><b>{counts.notes}</b></div><div className="hub-progress-line"><span>Obiettivi</span><b>{counts.completedGoals} completati</b></div></section>
                </div>
              </>}

              {tab === "focus" && <section className="hub-panel focus-panel"><div className="focus-copy"><p className="hub-eyebrow">FOCUS TIMER</p><h2>Una sessione alla volta.</h2><p>Usa il timer per dedicare un intervallo alla materia che stai studiando. Puoi registrare la sessione nello storico quando hai finito.</p><input style={{...fieldStyle,maxWidth:360}} placeholder="Materia (facoltativa)" value={subject} onChange={(e) => setSubject(e.target.value)}/></div><div className="focus-clock"><div className="focus-ring"><span>{timeLabel}</span><small>{focusRunning ? "CONCENTRAZIONE" : "PRONTO"}</small></div><div className="focus-actions"><button style={buttonStyle} onClick={() => { setFocusRunning(!focusRunning); setFocusStarted(true); }}>{focusRunning ? <Pause size={17}/> : <Play size={17}/>} {focusRunning ? "Pausa" : "Avvia"}</button><button className="hub-secondary-button" onClick={() => { setFocusRunning(false); setFocusSeconds(25*60); setFocusStarted(false); }}><Square size={15}/> Reset</button><button className="hub-secondary-button" disabled={!focusStarted && focusSeconds === 25*60} onClick={logFocus}><Check size={16}/> Registra sessione</button></div></div></section>}

              {tab !== "overview" && tab !== "focus" && <div className="hub-grid">
                <section className="hub-panel hub-form-panel"><div className="hub-panel-head"><div><h2>{tab === "agenda" ? "Nuovo impegno" : tab === "goal" ? "Nuovo obiettivo" : tab === "flashcard" ? "Crea flashcard" : tab === "note" ? "Nuovo appunto" : "Registra un esame"}</h2><p>I dati vengono salvati nel tuo account.</p></div><Plus size={19}/></div>
                  <form className="hub-form" onSubmit={saveForm}>
                    {(tab === "agenda" || tab === "goal" || tab === "note" || tab === "exam") && <input style={fieldStyle} required placeholder={tab === "agenda" ? "Titolo dell'impegno" : tab === "goal" ? "Es. Completare il capitolo 3" : tab === "note" ? "Titolo dell'appunto" : "Nome dell'esame"} value={title} onChange={(e) => setTitle(e.target.value)}/>}
                    {(tab === "agenda" || tab === "goal" || tab === "flashcard" || tab === "note" || tab === "exam") && <input style={fieldStyle} placeholder="Materia (facoltativa)" value={subject} onChange={(e) => setSubject(e.target.value)}/>}
                    {(tab === "agenda" || tab === "goal" || tab === "exam") && <label className="hub-field-label">{tab === "agenda" ? "Data e ora" : tab === "goal" ? "Scadenza" : "Data dell'esame"}<input style={fieldStyle} type={tab === "goal" ? "date" : "datetime-local"} value={tab === "goal" ? date.slice(0, 10) : date} onChange={(e) => setDate(tab === "goal" ? (e.target.value ? `${e.target.value}T12:00` : "") : e.target.value)}/></label>}
                    {tab === "agenda" && <textarea style={{...fieldStyle,minHeight:100,resize:"vertical"}} placeholder="Dettagli o promemoria" value={detail} onChange={(e) => setDetail(e.target.value)}/>}
                    {tab === "goal" && <textarea style={{...fieldStyle,minHeight:100,resize:"vertical"}} placeholder="Come misurerai il completamento?" value={detail} onChange={(e) => setDetail(e.target.value)}/>}
                    {tab === "flashcard" && <label className="hub-field-label">Primo ripasso (facoltativo)<input style={fieldStyle} type="date" value={reviewDate} onChange={(e) => setReviewDate(e.target.value)}/></label>}
                    {tab === "flashcard" && <><textarea style={{...fieldStyle,minHeight:90,resize:"vertical"}} required placeholder="Fronte: domanda o concetto" value={detail} onChange={(e) => setDetail(e.target.value)}/><textarea style={{...fieldStyle,minHeight:90,resize:"vertical"}} required placeholder="Retro: risposta o spiegazione" value={extra} onChange={(e) => setExtra(e.target.value)}/></>}
                    {tab === "note" && <textarea style={{...fieldStyle,minHeight:180,resize:"vertical"}} required placeholder="Scrivi qui i tuoi appunti..." value={detail} onChange={(e) => setDetail(e.target.value)}/>}
                    {tab === "exam" && <div className="hub-form-row"><input style={fieldStyle} type="number" min="0" max="30" placeholder="Voto / 30" value={grade} onChange={(e) => setGrade(e.target.value)}/><input style={fieldStyle} type="number" min="0" max="60" placeholder="CFU" value={cfu} onChange={(e) => setCfu(e.target.value)}/></div>}
                    <button type="submit" style={buttonStyle} disabled={saving}>{saving ? <LoaderCircle className="spin" size={16}/> : <Plus size={17}/>} Salva</button>
                  </form>
                </section>
                <section className="hub-panel"><div className="hub-panel-head"><div><h2>{tab === "agenda" ? "I tuoi impegni" : tab === "goal" ? "I tuoi obiettivi" : tab === "flashcard" ? "Le tue schede" : tab === "note" ? "I tuoi appunti" : "Storico esami"}</h2><p>{activeItems.length} elementi salvati</p></div></div>
                  {activeItems.length ? <div className="hub-item-list">{activeItems.map((item) => tab === "flashcard" ? <Flashcard key={item.id} item={item} flipped={Boolean(flipped[item.id])} onFlip={() => setFlipped((current) => ({...current,[item.id]:!current[item.id]}))} onDelete={deleteItem} onReview={(card, days) => updateItem(card, { due_at: new Date(Date.now() + days * 86400000).toISOString() })}/> : <ItemRow key={item.id} item={item} onDelete={deleteItem} onComplete={updateItem}/>)}</div> : <EmptyState text="Non hai ancora aggiunto elementi in questa sezione."/>}
                </section>
              </div>}
            </>
          )}
        </div>
      </section>
      <style jsx global>{`
        .study-hub{--hub-bg:#f5f7fb;--hub-panel:#fff;--hub-text:#172033;--hub-muted:#778197;--hub-border:#e6eaf1;--hub-input:#fff;min-height:100vh;display:flex;background:var(--hub-bg);color:var(--hub-text);font-family:inherit}
        .dark-theme .study-hub{--hub-bg:#101522;--hub-panel:#171f30;--hub-text:#edf1fa;--hub-muted:#9ba8bd;--hub-border:#2b3549;--hub-input:#111a2a}
        .hub-sidebar{width:248px;flex:0 0 248px;min-height:100vh;background:var(--hub-panel);border-right:1px solid var(--hub-border);padding:25px 17px;display:flex;flex-direction:column}
        .hub-brand{display:flex;align-items:center;gap:11px;color:var(--hub-text);text-decoration:none;padding:2px 8px 32px}.hub-brand-mark{width:39px;height:39px;border-radius:12px;background:#263fdb;color:white;display:grid;place-items:center}.hub-brand b{display:block;font-size:19px;letter-spacing:-.7px}.hub-brand small{display:block;font-size:9px;letter-spacing:1.2px;color:var(--hub-muted);margin-top:2px}
        .hub-nav-label{font-size:10px;font-weight:750;letter-spacing:1.3px;color:var(--hub-muted);padding:0 11px 11px}.hub-nav{display:grid;gap:5px}.hub-nav button{display:flex;align-items:center;gap:12px;border:0;background:transparent;color:var(--hub-muted);border-radius:11px;padding:12px 11px;text-align:left;font-size:13px;font-weight:600;cursor:pointer}.hub-nav button.active{background:#edf0ff;color:#263fdb}.dark-theme .hub-nav button.active{background:#26345a;color:#cbd5ff}.hub-sidebar-bottom{margin-top:auto;padding:20px 10px 0;color:var(--hub-muted);font-size:12px;line-height:1.5}.hub-sidebar-bottom a{display:block;color:#354bd0;text-decoration:none;font-weight:650;margin-top:12px}
        .hub-main{min-width:0;flex:1}.hub-topbar{height:66px;background:var(--hub-panel);border-bottom:1px solid var(--hub-border);display:flex;align-items:center;justify-content:space-between;padding:0 34px}.hub-back{display:flex;align-items:center;gap:8px;color:var(--hub-muted);text-decoration:none;font-size:13px}.hub-top-tag{display:flex;align-items:center;gap:7px;color:var(--hub-muted);font-size:10px;font-weight:750;letter-spacing:1px}.hub-content{max-width:1320px;margin:0 auto;padding:34px 38px 60px}.hub-heading{display:flex;align-items:end;justify-content:space-between;gap:20px;margin-bottom:26px}.hub-eyebrow{font-size:10px;letter-spacing:1.4px;font-weight:750;color:#5266d7;margin:0 0 9px}.hub-heading h1{font-size:clamp(25px,3vw,34px);letter-spacing:-1.1px;margin:0;font-weight:750}.hub-subtitle{color:var(--hub-muted);font-size:13px;margin:8px 0 0}.hub-date{color:var(--hub-muted);font-size:12px;text-transform:capitalize}.hub-heading-actions{display:flex;align-items:center;gap:12px}.hub-export-button{border:1px solid var(--hub-border);background:var(--hub-panel);color:var(--hub-text);border-radius:10px;padding:9px 12px;font-size:11px;font-weight:650;cursor:pointer}.hub-subject-row{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--hub-border);font-size:12px}.hub-subject-row:first-of-type{border-top:0}
        .hub-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:18px}.hub-stat{position:relative;background:var(--hub-panel);border:1px solid var(--hub-border);border-radius:16px;padding:17px 18px;min-height:104px}.hub-stat span{display:block;font-size:11px;color:var(--hub-muted);margin-bottom:13px}.hub-stat b{font-size:25px;letter-spacing:-.6px}.hub-stat svg{position:absolute;right:17px;top:17px;color:#6678d9}
        .hub-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.hub-panel{background:var(--hub-panel);border:1px solid var(--hub-border);border-radius:17px;padding:21px;min-width:0}.hub-wide{grid-column:span 2}.hub-panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:17px}.hub-panel-head h2{font-size:15px;margin:0;font-weight:720;letter-spacing:-.2px}.hub-panel-head p{font-size:11px;color:var(--hub-muted);margin:5px 0 0}.hub-panel-head>svg{color:#6678d9}.hub-text-button{border:0;background:transparent;color:#4056d4;font-weight:650;font-size:12px;cursor:pointer}.hub-item-list{display:grid}.hub-item{display:flex;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--hub-border)}.hub-item:first-child{border-top:0}.hub-item-icon{width:35px;height:35px;flex:0 0 35px;border-radius:10px;background:#f0f2ff;color:#5266d7;display:grid;place-items:center}.dark-theme .hub-item-icon{background:#273250}.hub-item-main{min-width:0;flex:1}.hub-item-main b{display:block;font-size:12px;overflow-wrap:anywhere}.hub-item-main span{display:block;font-size:10px;color:var(--hub-muted);margin-top:4px}.hub-item-actions{display:flex;align-items:center;gap:6px}.hub-icon-button{border:1px solid var(--hub-border);background:transparent;color:var(--hub-muted);border-radius:9px;padding:7px;cursor:pointer}.hub-icon-button:hover{color:#4056d4}.hub-empty{padding:25px 12px;text-align:center;color:var(--hub-muted);font-size:12px;line-height:1.6}.hub-shortcuts{display:grid;gap:5px}.hub-shortcuts button{display:flex;align-items:center;gap:11px;border:0;background:transparent;color:var(--hub-text);padding:11px 8px;border-radius:10px;text-align:left;cursor:pointer;font-size:12px}.hub-shortcuts button:hover{background:var(--hub-bg)}.hub-shortcuts svg{color:#6678d9}.hub-shortcuts span{flex:1}.hub-shortcuts b{color:var(--hub-muted)}.hub-progress-line{display:flex;justify-content:space-between;padding:13px 0;border-top:1px solid var(--hub-border);font-size:12px}.hub-progress-line span{color:var(--hub-muted)}.hub-progress-line b{font-weight:700}
        .hub-review-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.hub-review-actions button{border:1px solid var(--hub-border);background:var(--hub-panel);color:var(--hub-muted);border-radius:8px;padding:6px 8px;font-size:10px;cursor:pointer}.hub-form{display:grid;gap:12px}.hub-form-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.hub-field-label{display:grid;gap:7px;color:var(--hub-muted);font-size:11px}.hub-alert{padding:11px 14px;border-radius:11px;margin-bottom:15px;font-size:12px}.hub-alert.error{background:#fff0f0;color:#a52d35}.hub-alert.success{background:#eef8f1;color:#267348}.hub-loading{padding:45px;text-align:center;color:var(--hub-muted);font-size:13px}.spin{animation:hub-spin 1s linear infinite}@keyframes hub-spin{to{transform:rotate(360deg)}}
        .focus-panel{display:grid;grid-template-columns:1fr 1fr;gap:30px;align-items:center;padding:35px}.focus-copy h2{font-size:25px;letter-spacing:-.8px;margin:0 0 10px}.focus-copy>p:not(.hub-eyebrow){color:var(--hub-muted);font-size:13px;line-height:1.7;max-width:450px;margin-bottom:20px}.focus-clock{text-align:center}.focus-ring{width:210px;height:210px;border-radius:50%;border:8px solid #e8ebfb;outline:1px solid #cdd4fa;display:flex;flex-direction:column;justify-content:center;align-items:center;margin:0 auto 22px}.dark-theme .focus-ring{border-color:#303b59}.focus-ring span{font-size:43px;letter-spacing:-1.8px;font-weight:750}.focus-ring small{font-size:9px;letter-spacing:1.5px;color:var(--hub-muted);margin-top:7px}.focus-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}.hub-secondary-button{border:1px solid var(--hub-border);background:var(--hub-panel);color:var(--hub-text);border-radius:12px;padding:10px 13px;display:inline-flex;align-items:center;gap:7px;font-size:12px;cursor:pointer}.hub-secondary-button:disabled{opacity:.45;cursor:not-allowed}
        @media(max-width:900px){.hub-sidebar{width:210px;flex-basis:210px}.hub-content{padding:27px 22px}.hub-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:650px){.study-hub{display:block}.hub-sidebar{width:100%;min-height:0;padding:13px 14px;border-right:0;border-bottom:1px solid var(--hub-border)}.hub-brand{padding:0 4px 13px}.hub-nav-label{display:none}.hub-nav{display:flex;overflow-x:auto;gap:4px;padding-bottom:2px}.hub-nav button{white-space:nowrap;padding:9px 10px;font-size:11px}.hub-sidebar-bottom{display:none}.hub-topbar{height:49px;padding:0 17px}.hub-top-tag{font-size:9px}.hub-content{padding:24px 15px 40px}.hub-heading{display:block}.hub-heading-actions{align-items:flex-start;flex-direction:column;gap:8px;margin-top:12px}.hub-date{margin-top:0}.hub-subject-row{display:grid;gap:5px}.hub-stats{gap:9px}.hub-stat{padding:14px;min-height:93px}.hub-stat b{font-size:22px}.hub-stat svg{right:12px;top:13px;width:16px}.hub-grid{grid-template-columns:1fr}.hub-wide{grid-column:span 1}.hub-panel{padding:16px}.focus-panel{grid-template-columns:1fr;padding:22px 16px}.focus-ring{width:185px;height:185px}.hub-form-row{grid-template-columns:1fr 1fr}}
      `}</style>
    </main>
  );
}

function EmptyState({ text }: { text: string }) { return <div className="hub-empty">{text}</div>; }

function ItemRow({ item, onDelete, onComplete }: { item: StudyItem; onDelete: (item: StudyItem) => void; onComplete: (item: StudyItem, patch: Record<string, unknown>) => void }) {
  const icon = item.item_type === "agenda" ? CalendarDays : item.item_type === "goal" ? Target : item.item_type === "note" ? FileText : item.item_type === "exam" ? GraduationCap : item.item_type === "session" ? Clock3 : BookOpen;
  const Icon = icon;
  const meta = [typeof item.content.subject === "string" ? item.content.subject : "", item.due_at ? formatDate(item.due_at) : "", item.item_type === "exam" && item.content.grade ? `Voto ${item.content.grade}/30` : "", item.item_type === "session" ? `${item.content.durationMinutes ?? 0} min` : ""].filter(Boolean).join(" · ");
  return <div className="hub-item"><div className="hub-item-icon"><Icon size={17}/></div><div className="hub-item-main"><b>{item.title}</b><span>{meta || (item.status === "completed" ? "Completato" : "Salvato")}</span></div><div className="hub-item-actions">{item.item_type === "goal" && <button className="hub-icon-button" title={item.status === "completed" ? "Segna come attivo" : "Completa"} onClick={() => onComplete(item,{status:item.status === "completed" ? "active" : "completed"})}><CheckCircle2 size={16}/></button>}<button className="hub-icon-button" title="Elimina" onClick={() => onDelete(item)}><Trash2 size={16}/></button></div></div>;
}

function Flashcard({ item, flipped, onFlip, onDelete, onReview }: { item: StudyItem; flipped: boolean; onFlip: () => void; onDelete: (item: StudyItem) => void; onReview: (item: StudyItem, days: number) => void }) {
  return <div className="hub-item"><div className="hub-item-icon"><BookOpen size={17}/></div><div className="hub-item-main"><b>{item.title}</b><span>{(typeof item.content.subject === "string" ? item.content.subject : "Flashcard") + (item.due_at ? " · Ripasso: " + formatDate(item.due_at) : "")}</span><p style={{fontSize:12,lineHeight:1.5,margin:"8px 0 0",color:"var(--hub-text)"}}>{String(flipped ? item.content.back ?? "" : item.content.front ?? "")}</p><button className="hub-text-button" style={{padding:"7px 0 0"}} onClick={onFlip}>{flipped ? "Mostra domanda" : "Mostra risposta"}</button><div className="hub-review-actions"><button onClick={() => onReview(item, 1)}>Difficile · 1g</button><button onClick={() => onReview(item, 3)}>Ok · 3g</button><button onClick={() => onReview(item, 7)}>Facile · 7g</button></div></div><button className="hub-icon-button" title="Elimina" onClick={() => onDelete(item)}><Trash2 size={16}/></button></div>;
}
