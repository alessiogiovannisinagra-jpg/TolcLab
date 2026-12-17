"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, Check, CheckCircle2, Clock3, FileText, Flag, LoaderCircle, Plus, RefreshCw, Sparkles, Target, Trash2 } from "lucide-react";

type Item = { id: string; item_type: string; title: string; content: Record<string, unknown>; due_at: string | null; status: string; created_at: string };
type Tab = "agenda" | "goal" | "note" | "review" | "session";

const tabs: { id: Tab; label: string; icon: typeof CalendarDays }[] = [
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "goal", label: "Obiettivi", icon: Flag },
  { id: "note", label: "Quaderno", icon: BookOpen },
  { id: "review", label: "Da ripassare", icon: Sparkles },
  { id: "session", label: "Sessione", icon: Clock3 },
];

export default function StudyToolsWorkspace() {
  const [items, setItems] = useState<Item[]>([]);
  const [tab, setTab] = useState<Tab>("agenda");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [minutes, setMinutes] = useState("45");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/study-tools", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Accesso non disponibile.");
      setItems(result.items ?? []);
      setError("");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Non è stato possibile caricare i dati."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    if (!title.trim()) { setError("Inserisci un titolo."); return; }
    setBusy(true); setError(""); setNotice("");
    const itemType = tab === "review" ? "flashcard" : tab;
    const content: Record<string, unknown> = tab === "note" || tab === "review"
      ? { body: detail, subject: subject.trim(), needs_review: tab === "review" }
      : tab === "goal" ? { description: detail, subject: subject.trim() }
      : tab === "session" ? { minutes: Math.max(1, Math.min(600, Number(minutes) || 45)), subject: subject.trim(), reflection: detail }
      : { description: detail, subject: subject.trim() };
    try {
      const response = await fetch("/api/study-tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item_type: itemType, title: title.trim(), content, due_at: date ? new Date(date + "T12:00:00").toISOString() : null }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Salvataggio non riuscito.");
      setItems((current) => [result.item, ...current]);
      setTitle(""); setDetail(""); setSubject(""); setDate("");
      setNotice(tab === "session" ? "Sessione registrata e aggiunta alle statistiche." : "Salvato nel tuo spazio personale.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Salvataggio non riuscito."); }
    finally { setBusy(false); }
  };

  const updateStatus = async (item: Item, status: string) => {
    const response = await fetch("/api/study-tools", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, status }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error || "Aggiornamento non riuscito."); return; }
    setItems((current) => current.map((entry) => entry.id === item.id ? result.item : entry));
  };

  const remove = async (id: string) => {
    const response = await fetch("/api/study-tools", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (!response.ok) { setError("Non è stato possibile eliminare l'elemento."); return; }
    setItems((current) => current.filter((entry) => entry.id !== id));
  };

  const filtered = useMemo(() => items.filter((item) => tab === "agenda" ? item.item_type === "agenda" || item.item_type === "exam" : tab === "goal" ? item.item_type === "goal" : tab === "note" ? item.item_type === "note" : tab === "review" ? item.item_type === "flashcard" : item.item_type === "session"), [items, tab]);
  const reviewCount = items.filter((item) => item.item_type === "flashcard" && item.status !== "completed").length;
  const completedGoals = items.filter((item) => item.item_type === "goal" && item.status === "completed").length;

  return <div className="study-tools-workspace">
    <div className="page-heading"><div><div className="eyebrow">LEARNING WORKSPACE</div><h1>Area Studio</h1><p>Organizza le attività, fissa obiettivi e conserva ciò che impari.</p></div><div className="date-chip"><BookOpen size={14} /> Spazio personale</div></div>
    <div className="study-tools-overview">
      <article><span>Elementi salvati</span><strong>{items.length}</strong><small>Nel tuo spazio personale</small></article>
      <article><span>Argomenti da ripassare</span><strong>{reviewCount}</strong><small>Segnalati da te</small></article>
      <article><span>Obiettivi completati</span><strong>{completedGoals}</strong><small>Traguardi raggiunti</small></article>
    </div>
    <nav className="study-tools-tabs" aria-label="Strumenti di studio">{tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={tab === id ? "active" : ""} onClick={() => { setTab(id); setError(""); setNotice(""); }}><Icon size={15} />{label}</button>)}</nav>
    <section className="study-tools-panel panel">
      <div className="study-tools-panel-heading"><div><span className="library-empty-label">{tab === "agenda" ? "PIANIFICAZIONE" : tab === "goal" ? "TRAGUARDI PERSONALI" : tab === "note" ? "APPUNTI" : tab === "review" ? "RIPASSO MIRATO" : "TEMPO DEDICATO"}</span><h2>{tabs.find((entry) => entry.id === tab)?.label}</h2></div><button type="button" className="study-tools-refresh" onClick={() => void load()} aria-label="Aggiorna"><RefreshCw size={15} /></button></div>
      <div className="study-tools-form">
        <label>{tab === "goal" ? "Obiettivo" : tab === "session" ? "Cosa hai studiato?" : tab === "review" ? "Argomento da ripassare" : tab === "note" ? "Titolo dell'appunto" : "Attività o scadenza"}<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={tab === "goal" ? "Es. Completare il capitolo 3" : tab === "session" ? "Es. Ripasso elettrotecnica" : tab === "review" ? "Es. Integrali per parti" : tab === "note" ? "Es. Legge di Gauss" : "Es. Preparare l'esame"} maxLength={180} /></label>
        <label>Materia o contesto<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Es. Fisica 2 (facoltativo)" /></label>
        {(tab === "agenda" || tab === "goal") && <label>Data obiettivo<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}
        {tab === "session" && <label>Durata (minuti)<input type="number" min="1" max="600" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>}
        {(tab === "note" || tab === "review" || tab === "goal" || tab === "agenda" || tab === "session") && <label className="study-tools-wide">{tab === "review" ? "Cosa devi chiarire?" : tab === "note" ? "Contenuto" : tab === "session" ? "Riflessione (facoltativa)" : "Dettagli (facoltativi)"}<textarea value={detail} onChange={(event) => setDetail(event.target.value)} rows={3} placeholder="Aggiungi dettagli, formule, dubbi o note..." /></label>}
        <button type="button" className="study-plan-primary study-tools-submit" onClick={add} disabled={busy || loading}>{busy ? <LoaderCircle className="study-plan-spin" size={15} /> : <Plus size={15} />}{tab === "session" ? "Registra sessione" : "Salva"}</button>
      </div>
      {error && <div className="study-plan-alert error" role="alert">{error}</div>}
      {notice && <div className="study-plan-alert success"><CheckCircle2 size={15} />{notice}</div>}
      <div className="study-tools-list-heading"><strong>{filtered.length ? "I tuoi elementi" : "Nessun elemento ancora"}</strong><span>{filtered.length} {filtered.length === 1 ? "elemento" : "elementi"}</span></div>
      {loading ? <div className="progress-loading"><LoaderCircle className="study-plan-spin" size={18} /> Caricamento...</div> : filtered.length ? <div className="study-tools-list">{filtered.map((item) => <article className={"study-tools-item " + (item.status === "completed" ? "is-complete" : "")} key={item.id}>
        <div className="study-tools-item-icon">{item.item_type === "agenda" || item.item_type === "exam" ? <CalendarDays size={17} /> : item.item_type === "goal" ? <Target size={17} /> : item.item_type === "session" ? <Clock3 size={17} /> : item.item_type === "flashcard" ? <Sparkles size={17} /> : <FileText size={17} />}</div>
        <div className="study-tools-item-copy"><strong>{item.title}</strong><small>{String(item.content.subject || "Generale")}{item.due_at ? " · " + new Date(item.due_at).toLocaleDateString("it-IT") : ""}{item.item_type === "session" && item.content.minutes ? " · " + String(item.content.minutes) + " min" : ""}</small>{typeof item.content.body === "string" && item.content.body && <p>{item.content.body}</p>}{typeof item.content.description === "string" && item.content.description && <p>{item.content.description}</p>}</div>
        <div className="study-tools-item-actions">{item.item_type !== "session" && <button type="button" onClick={() => void updateStatus(item, item.status === "completed" ? "active" : "completed")} aria-label={item.status === "completed" ? "Riapri" : "Completa"} title={item.status === "completed" ? "Riapri" : "Completa"}><Check size={15} /></button>}<button type="button" onClick={() => void remove(item.id)} aria-label="Elimina" title="Elimina"><Trash2 size={15} /></button></div>
      </article>)}</div> : <div className="study-tools-empty"><div><BookOpen size={22} /></div><strong>Il tuo spazio è pronto</strong><p>Aggiungi il primo elemento: verrà salvato nel tuo account e ritrovato anche da altri dispositivi.</p></div>}
    </section>
    <p className="study-tools-footnote"><Sparkles size={13} /> La sezione “Da ripassare” raccoglie gli argomenti che segnali come difficili. L&apos;analisi automatica degli errori arriverà quando saranno collegati i risultati dettagliati delle esercitazioni.</p>
  </div>;
}
