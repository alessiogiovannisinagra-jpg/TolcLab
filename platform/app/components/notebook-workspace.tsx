"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Download, FilePlus2, LoaderCircle, NotebookPen, Search, Trash2 } from "lucide-react";

type Note = { id: string; item_type: "note"; title: string; content: Record<string, unknown>; status: string; created_at: string; updated_at?: string };

export default function NotebookWorkspace() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/study-tools", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Non è stato possibile caricare il quaderno.");
      const found = (result.items ?? []).filter((item: Note) => item.item_type === "note" && item.status !== "archived") as Note[];
      setNotes(found);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Errore durante il caricamento.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const selected = notes.find((note) => note.id === selectedId) ?? null;
  const filtered = useMemo(() => notes.filter((note) => (note.title + " " + String(note.content.subject ?? "") + " " + String(note.content.body ?? "")).toLowerCase().includes(query.toLowerCase())), [notes, query]);

  const openNote = (note: Note) => {
    setSelectedId(note.id);
    setTitle(note.title);
    setBody(String(note.content.body ?? ""));
    setSubject(String(note.content.subject ?? ""));
    setMessage("");
  };

  const createNote = () => {
    setSelectedId(null);
    setTitle("Nuovo appunto");
    setBody("");
    setSubject("");
    setMessage("Nuovo appunto: scrivi e salva quando hai finito.");
  };

  const save = async () => {
    if (!title.trim()) { setMessage("Inserisci un titolo."); return; }
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/study-tools", {
        method: selectedId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selectedId
          ? { id: selectedId, title, content: { body, subject } }
          : { item_type: "note", title, content: { body, subject } }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Salvataggio non riuscito.");
      const saved = result.item as Note;
      setNotes((current) => selectedId ? current.map((note) => note.id === saved.id ? saved : note) : [saved, ...current]);
      setSelectedId(saved.id);
      setMessage("Appunto salvato.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Salvataggio non riuscito.");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!selectedId || !window.confirm("Eliminare questo appunto?")) return;
    const response = await fetch("/api/study-tools", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selectedId }) });
    if (!response.ok) { setMessage("Non è stato possibile eliminare l'appunto."); return; }
    setNotes((current) => current.filter((note) => note.id !== selectedId));
    setSelectedId(null); setTitle(""); setBody(""); setSubject(""); setMessage("Appunto eliminato.");
  };

  const exportPdf = () => {
    if (!title.trim() || !body.trim()) { setMessage("Aggiungi titolo e contenuto prima di esportare."); return; }
    window.print();
  };

  return (
    <div className="notebook-workspace">
      <div className="page-heading"><div><div className="eyebrow">PERSONAL NOTEBOOK</div><h1>Quaderno</h1><p>Appunti personali, organizzati per materia e disponibili nel tuo account.</p></div><div className="date-chip"><NotebookPen size={14} /> I tuoi appunti</div></div>
      <div className="notebook-layout">
        <aside className="notebook-sidebar">
          <div className="notebook-sidebar-head"><strong>I miei appunti</strong><button type="button" onClick={createNote} aria-label="Crea appunto"><FilePlus2 size={16}/></button></div>
          <label className="notebook-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cerca appunti"/></label>
          {loading ? <div className="progress-loading"><LoaderCircle size={17}/> Caricamento...</div> : filtered.length ? filtered.map((note) => <button type="button" key={note.id} className={"notebook-note-link " + (selectedId === note.id ? "active" : "")} onClick={() => openNote(note)}><strong>{note.title}</strong><small>{String(note.content.subject || "Generale")}</small></button>) : <p className="notebook-empty-list">Nessun appunto trovato.</p>}
        </aside>
        <section className="notebook-editor">
          {selectedId || title ? <>
            <div className="notebook-editor-toolbar"><span>{subject || "Appunto personale"}</span><div><button type="button" onClick={exportPdf} title="Esporta in PDF"><Download size={15}/> PDF</button>{selectedId && <button type="button" className="notebook-delete" onClick={() => void remove()} title="Elimina appunto"><Trash2 size={15}/></button>}</div></div>
            <label className="notebook-subject">Materia<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Es. Diritto privato, Fisica 2, Storia..."/></label>
            <input className="notebook-title-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Titolo dell'appunto"/>
            <textarea className="notebook-body-input" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Inizia a scrivere i tuoi appunti..." />
            <div className="notebook-editor-footer"><span role="status">{message || "Ricordati di salvare le modifiche."}</span><button type="button" onClick={() => void save()} disabled={saving}>{saving ? <LoaderCircle size={15}/> : null}Salva appunto</button></div>
          </> : <div className="notebook-welcome"><BookOpen size={27}/><strong>Il tuo spazio per prendere appunti</strong><p>Crea un appunto, organizzalo per materia e salvalo nel tuo account. Potrai esportarlo in PDF.</p><button type="button" onClick={createNote}><FilePlus2 size={15}/> Crea il primo appunto</button></div>}
        </section>
      </div>
    </div>
  );
}
