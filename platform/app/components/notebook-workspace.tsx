"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Download, Eraser, FilePlus2, LoaderCircle, NotebookPen, Search, Trash2, Undo2 } from "lucide-react";
import styles from "./notebook-paper.module.css";

type Point = { x: number; y: number };
type Stroke = { color: string; width: number; points: Point[] };
type Note = { id: string; item_type: "note"; title: string; content: Record<string, unknown>; status: string; created_at: string; updated_at?: string };
const PAPER = { width: 794, height: 1123 };
const decodeDrawing = (value: unknown): Stroke[] => {
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return parsed?.format === "tolclab-drawing-v1" && Array.isArray(parsed.strokes) ? parsed.strokes : [];
  } catch { return []; }
};
const strokePath = (points: Point[]) => points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");

export default function NotebookWorkspace() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
  const [color, setColor] = useState("#20243a");
  const [penWidth, setPenWidth] = useState(2.6);
  const [eraser, setEraser] = useState(false);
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
  const filtered = useMemo(() => notes.filter((note) => (note.title + " " + String(note.content.subject ?? "")).toLowerCase().includes(query.toLowerCase())), [notes, query]);

  const openNote = (note: Note) => {
    setIsEditing(true);
    setSelectedId(note.id);
    setTitle(note.title);
    setSubject(String(note.content.subject ?? ""));
    setStrokes(decodeDrawing(note.content.body));
    setMessage("");
  };

  const createNote = () => {
    setIsEditing(true);
    setSelectedId(null);
    setTitle("Nuovo foglio");
    setSubject("");
    setStrokes([]);
    setActiveStroke(null);
    setMessage("Foglio pronto. Scrivi direttamente con il pennino.");
  };

  const pointFromEvent = (event: React.PointerEvent<SVGSVGElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(PAPER.width, ((event.clientX - rect.left) / rect.width) * PAPER.width)),
      y: Math.max(0, Math.min(PAPER.height, ((event.clientY - rect.top) / rect.height) * PAPER.height)),
    };
  };
  const startStroke = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setActiveStroke({ color: eraser ? "#fffefa" : color, width: eraser ? 22 : penWidth, points: [pointFromEvent(event)] });
  };
  const moveStroke = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke) return;
    event.preventDefault();
    const point = pointFromEvent(event);
    setActiveStroke((current) => current ? { ...current, points: [...current.points, point] } : null);
  };
  const finishStroke = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke) return;
    event.preventDefault();
    setStrokes((current) => [...current, activeStroke]);
    setActiveStroke(null);
  };

  const save = async () => {
    if (!title.trim()) { setMessage("Inserisci un titolo per il foglio."); return; }
    setSaving(true); setMessage("");
    const body = JSON.stringify({ format: "tolclab-drawing-v1", strokes });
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
      setMessage("Foglio salvato.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Salvataggio non riuscito.");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!selectedId || !window.confirm("Eliminare questo foglio?")) return;
    const response = await fetch("/api/study-tools", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selectedId }) });
    if (!response.ok) { setMessage("Non è stato possibile eliminare il foglio."); return; }
    setNotes((current) => current.filter((note) => note.id !== selectedId));
    setSelectedId(null); setTitle(""); setStrokes([]); setSubject(""); setMessage("Foglio eliminato.");
  };

  const exportPdf = () => {
    if (!strokes.length) { setMessage("Scrivi qualcosa sul foglio prima di esportare."); return; }
    window.print();
  };

  return (
    <div className={styles.workspace + " notebook-workspace"}>
      {!isEditing && <div className="page-heading"><div><div className="eyebrow">PERSONAL NOTEBOOK</div><h1>Quaderno</h1><p>Scrivi a mano libera con il pennino e conserva i tuoi fogli in PDF.</p></div><div className="date-chip"><NotebookPen size={14} /> I tuoi appunti</div></div>}
      <div className={isEditing ? styles.editorLayout : "notebook-layout"}>
        {!isEditing && <aside className={"notebook-sidebar " + styles.sidebar}>
          <div className="notebook-sidebar-head"><strong>I miei fogli</strong><button type="button" onClick={createNote} aria-label="Crea foglio"><FilePlus2 size={16}/></button></div>
          <label className="notebook-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cerca fogli"/></label>
          {loading ? <div className="progress-loading"><LoaderCircle size={17}/> Caricamento...</div> : filtered.length ? filtered.map((note) => <button type="button" key={note.id} className={"notebook-note-link " + (selectedId === note.id ? "active" : "")} onClick={() => openNote(note)}><strong>{note.title}</strong><small>{String(note.content.subject || "Generale")}</small></button>) : <p className="notebook-empty-list">Nessun foglio trovato.</p>}
        </aside>}
        <section className={"notebook-editor " + styles.editor + (isEditing ? " " + styles.editorScreen : "")}>
          {isEditing ? <>
            <div className={styles.screenHeader + " " + styles.noPrint}><button type="button" onClick={() => setIsEditing(false)}>← Tutti i fogli</button><strong>{selectedId ? "Modifica foglio" : "Nuovo foglio"}</strong><span>A4 · Quadretti</span></div>
            <div className={"notebook-editor-toolbar " + styles.noPrint}><span>{subject || "Appunto personale"}</span><div><button type="button" onClick={exportPdf} title="Esporta in PDF"><Download size={15}/> Esporta PDF</button>{selectedId && <button type="button" className="notebook-delete" onClick={() => void remove()} title="Elimina foglio"><Trash2 size={15}/></button>}</div></div>
            <div className={styles.meta + " " + styles.noPrint}>
              <label>Materia<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Es. Fisica 2"/></label>
              <label>Titolo<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Titolo del foglio"/></label>
            </div>
            <div className={styles.tools + " " + styles.noPrint}>
              <button type="button" className={!eraser ? styles.toolActive : ""} onClick={() => setEraser(false)}><NotebookPen size={16}/> Penna</button>
              <button type="button" className={eraser ? styles.toolActive : ""} onClick={() => setEraser(true)}><Eraser size={16}/> Gomma</button>
              <label className={styles.colorPicker}>Colore<input type="color" value={color} onChange={(event) => { setColor(event.target.value); setEraser(false); }}/></label>
              <label className={styles.widthPicker}>Tratto<input type="range" min="1" max="7" step=".4" value={penWidth} onChange={(event) => setPenWidth(Number(event.target.value))}/></label>
              <button type="button" onClick={() => setStrokes((current) => current.slice(0, -1))} disabled={!strokes.length}><Undo2 size={16}/> Annulla</button>
              <button type="button" onClick={() => { if (window.confirm("Cancellare tutto il foglio?")) setStrokes([]); }} disabled={!strokes.length}><Trash2 size={15}/> Svuota</button>
              <span className={styles.penHint}>Usa il pennino direttamente sul foglio</span>
            </div>
            <div className={styles.paperFrame}>
              <div className={styles.printHeading}><strong>{title}</strong>{subject && <span>{subject}</span>}</div>
              <svg className={styles.paper} viewBox={`0 0 ${PAPER.width} ${PAPER.height}`} role="img" aria-label="Foglio a quadretti per scrivere a mano" onPointerDown={startStroke} onPointerMove={moveStroke} onPointerUp={finishStroke} onPointerCancel={finishStroke}>
                {strokes.map((stroke, index) => <path key={index} d={strokePath(stroke.points)} fill="none" stroke={stroke.color} strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round" />)}
                {activeStroke && <path d={strokePath(activeStroke.points)} fill="none" stroke={activeStroke.color} strokeWidth={activeStroke.width} strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
            </div>
            <div className={styles.footer + " " + styles.noPrint}><span role="status">{message || "Salva il foglio per ritrovarlo nel tuo quaderno."}</span><button type="button" onClick={() => void save()} disabled={saving}>{saving ? <LoaderCircle size={15}/> : null}Salva foglio</button></div>
          </> : <div className="notebook-welcome"><BookOpen size={27}/><strong>Il tuo quaderno digitale</strong><p>Crea un foglio a quadretti, scrivi a mano libera con il pennino e poi esportalo in PDF.</p><button type="button" onClick={createNote}><FilePlus2 size={15}/> Crea un foglio</button></div>}
        </section>
      </div>
    </div>
  );
}
