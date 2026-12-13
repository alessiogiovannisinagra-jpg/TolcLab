"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { BrainCircuit, BookOpen, Send, X, Sparkles, RotateCcw, LoaderCircle } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };

const subjects = ["Matematica", "Fisica", "Chimica", "Biologia", "Informatica", "Programmazione", "Ingegneria", "Elettrotecnica", "Meccanica", "Altro"];

export default function TutorWorkspace({ onClose }: { onClose: () => void }) {
  const [subject, setSubject] = useState("Fisica");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("Università");
  const [mode, setMode] = useState("Guidato");
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Ciao! Sono il Tutor TolcLab. Possiamo studiare un argomento partendo dalle basi, chiarire un passaggio teorico oppure svolgere un esercizio insieme. Ti guiderò passo passo e verificherò la comprensione con domande mirate. Da dove vuoi iniziare?" }
  ]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const starters = useMemo(() => [
    "Spiegami l'argomento partendo dalle basi",
    "Fammi una domanda per verificare se ho capito",
    "Proponimi un esercizio guidato",
  ], []);

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;
    const next = [...messages, { role: "user" as const, content: clean }];
    setMessages(next);
    setDraft("");
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, topic, level, mode, messages: next.slice(-16) }),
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
    setMessages([{ role: "assistant", content: "Nuova sessione avviata. Quale argomento vuoi affrontare?" }]);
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
          <label>Materia<select value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Livello<select value={level} onChange={(e) => setLevel(e.target.value)}><option>Scuola</option><option>Università</option><option>Autodidatta</option><option>Professionale</option></select></label>
          <label>Metodo<select value={mode} onChange={(e) => setMode(e.target.value)}><option>Guidato</option><option>Teoria</option><option>Esercizi</option><option>Ripasso</option></select></label>
          <label className="tutor-topic">Argomento<input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Es. campo elettrico, integrali..." /></label>
        </div>

        <div className="tutor-chat" aria-live="polite">
          {messages.map((message, index) => (
            <div className={`tutor-message ${message.role}`} key={index}>
              {message.role === "assistant" && <span className="tutor-message-icon"><Sparkles size={13} /></span>}
              <div>{message.content}</div>
            </div>
          ))}
          {loading && <div className="tutor-thinking"><LoaderCircle size={15} /> Il Tutor sta preparando la spiegazione…</div>}
          {messages.length === 1 && <div className="tutor-starters">{starters.map((item) => <button key={item} onClick={() => void sendMessage(item)}>{item}</button>)}</div>}
          {error && <div className="tutor-error">{error}</div>}
        </div>

        <form className="tutor-composer" onSubmit={submit}>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Scrivi una domanda o descrivi cosa vuoi studiare..." rows={2} disabled={loading} />
          <button type="submit" disabled={loading || !draft.trim()} aria-label="Invia messaggio"><Send size={17} /></button>
        </form>
        <footer className="tutor-footer"><BookOpen size={13} /> Il Tutor ti accompagna nel ragionamento: verifica sempre formule, passaggi e risultati.</footer>
      </div>
    </aside>
  );
}
