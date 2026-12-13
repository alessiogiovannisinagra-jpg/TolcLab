"use client";

import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { BrainCircuit, BookOpen, Send, X, Sparkles, RotateCcw, LoaderCircle, Paperclip, FileText } from "lucide-react";

type Attachment = { name: string; mimeType: string; data: string };
type Message = { role: "user" | "assistant"; content: string; attachments?: Attachment[] };

const MAX_FILES = 4;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];

export default function TutorWorkspace({ onClose }: { onClose: () => void }) {
  const [level, setLevel] = useState("Università");
  const [mode, setMode] = useState("Guidato");
  const [topic, setTopic] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Ciao! Sono il Tutor TolcLab. Possiamo studiare un argomento partendo dalle basi, chiarire un passaggio teorico oppure svolgere un esercizio insieme. Puoi anche allegare foto di esercizi, pagine di libri o PDF. Da dove vuoi iniziare?" }
  ]);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachmentBytes, setAttachmentBytes] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const starters = useMemo(() => [
    "Spiegami l'argomento partendo dalle basi",
    "Fammi una domanda per verificare se ho capito",
    "Proponimi un esercizio guidato",
  ], []);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length) return;
    if (attachments.length + selected.length > MAX_FILES) {
      setError("Puoi allegare al massimo 4 file per messaggio.");
      return;
    }
    const total = selected.reduce((sum, file) => sum + file.size, attachmentBytes);
    if (total > MAX_TOTAL_BYTES) {
      setError("Gli allegati non possono superare 10 MB complessivi.");
      return;
    }
    const invalid = selected.find((file) => !ACCEPTED_TYPES.includes(file.type));
    if (invalid) {
      setError("Formato non supportato. Allega immagini JPG, PNG, WEBP, GIF oppure PDF.");
      return;
    }
    try {
      const converted = await Promise.all(selected.map((file) => new Promise<Attachment>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          const data = result.split(",")[1];
          if (!data) reject(new Error("Non è stato possibile leggere un allegato."));
          else resolve({ name: file.name, mimeType: file.type, data });
        };
        reader.onerror = () => reject(new Error("Errore durante la lettura di un allegato."));
        reader.readAsDataURL(file);
      })));
      setAttachments((current) => [...current, ...converted]);
      setAttachmentBytes(total);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore durante la lettura degli allegati.");
    }
  }

  function removeAttachment(index: number) {
    const removed = attachments[index];
    if (!removed) return;
    const bytes = Math.floor(removed.data.length * 3 / 4);
    setAttachments((current) => current.filter((_, i) => i !== index));
    setAttachmentBytes((current) => Math.max(0, current - bytes));
  }

  async function sendMessage(text: string) {
    const clean = text.trim();
    if ((!clean && attachments.length === 0) || loading) return;
    const userMessage: Message = { role: "user", content: clean || "Analizza gli allegati e aiutami a comprenderli.", ...(attachments.length ? { attachments } : {}) };
    const next = [...messages, userMessage];
    setMessages(next);
    setDraft("");
    setAttachments([]);
    setAttachmentBytes(0);
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, level, mode, messages: next.slice(-16) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Non riesco a contattare il Tutor. Riprova tra poco.");
      setMessages((current) => [...current, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Si è verificato un errore.");
    } finally {
      setLoading(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage(draft);
  }

  function reset() {
    setMessages([{ role: "assistant", content: "Nuova sessione avviata. Quale argomento vuoi affrontare? Puoi allegare anche immagini o PDF." }]);
    setAttachments([]);
    setAttachmentBytes(0);
    setError("");
  }

  return (
    <aside className="tutor-overlay" aria-label="Tutor TolcLab">
      <div className="tutor-window">
        <header className="tutor-header">
          <div className="tutor-brand-icon"><BrainCircuit size={20} /></div>
          <div className="tutor-heading"><strong>Tutor TolcLab</strong><span><i /> Tutor di studio · sessione di prova</span></div>
          <button className="icon-button" aria-label="Nuova sessione" onClick={reset}><RotateCcw size={16} /></button>
          <button className="icon-button" aria-label="Chiudi Tutor" onClick={onClose}><X size={17} /></button>
        </header>

        <div className="tutor-settings">
          <label>Livello<select value={level} onChange={(e) => setLevel(e.target.value)}><option>Scuola</option><option>Università</option><option>Autodidatta</option><option>Professionale</option></select></label>
          <label>Metodo<select value={mode} onChange={(e) => setMode(e.target.value)}><option>Guidato</option><option>Teoria</option><option>Esercizi</option><option>Ripasso</option></select></label>
          <label className="tutor-topic">Argomento<input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Es. campo elettrico, integrali..." /></label>
        </div>

        <div className="tutor-chat" aria-live="polite">
          {messages.map((message, index) => (
            <div className={`tutor-message ${message.role}`} key={index}>
              {message.role === "assistant" && <span className="tutor-message-icon"><Sparkles size={13} /></span>}
              <div>
                {message.content}
                {message.attachments?.length ? <div className="tutor-message-files">{message.attachments.map((file, i) => <span className="tutor-file-chip" key={i}><FileText size={13} />{file.name}</span>)}</div> : null}
              </div>
            </div>
          ))}
          {loading && <div className="tutor-thinking"><LoaderCircle size={15} /> Il Tutor sta preparando la spiegazione…</div>}
          {messages.length === 1 && <div className="tutor-starters">{starters.map((item) => <button key={item} onClick={() => void sendMessage(item)}>{item}</button>)}</div>}
          {error && <div className="tutor-error">{error}</div>}
        </div>

        <form className="tutor-composer" onSubmit={submit}>
          {attachments.length > 0 && <div className="tutor-pending-files">{attachments.map((file, index) => <span className="tutor-file-chip" key={index}><FileText size={13} />{file.name}<button type="button" aria-label={`Rimuovi ${file.name}`} onClick={() => removeAttachment(index)}><X size={12} /></button></span>)}</div>}
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Scrivi una domanda o allega un esercizio..." rows={2} disabled={loading} />
          <div className="tutor-composer-actions">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" multiple hidden onChange={handleFiles} />
            <button type="button" className="tutor-attach-button" aria-label="Allega file o foto" title="Allega file o foto" disabled={loading || attachments.length >= MAX_FILES} onClick={() => fileInput.current?.click()}><Paperclip size={17} /><span>Allega</span></button>
            <span className="tutor-attach-hint">Foto o PDF · max 10 MB</span>
            <button type="submit" disabled={loading || (!draft.trim() && attachments.length === 0)} aria-label="Invia messaggio"><Send size={17} /></button>
          </div>
        </form>
        <footer className="tutor-footer"><BookOpen size={13} /> Il Tutor ti accompagna nel ragionamento: verifica sempre formule, passaggi e risultati.</footer>
      </div>
    </aside>
  );
}
