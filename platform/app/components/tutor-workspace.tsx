"use client";

import { memo, useEffect, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { BrainCircuit, Send, X, Sparkles, LoaderCircle, Paperclip, FileText, Image as ImageIcon, Copy, Check, Plus, BookOpen, Calculator, Lightbulb, PanelLeftClose, PanelLeftOpen } from "lucide-react";

type Attachment = { name: string; mimeType: string; data?: string };
type ConversationSummary = { id: string; title: string; mode: TutorMode; updated_at: string };
type Message = { role: "user" | "assistant"; content: string; attachments?: Attachment[] };
type TutorMode = "learn" | "practice" | "check" | "review";
const tutorModes: { id: TutorMode; label: string }[] = [
  { id: "learn", label: "Spiega" },
  { id: "practice", label: "Esercizi" },
  { id: "check", label: "Verifica" },
  { id: "review", label: "Ripasso" },
];

const MAX_FILES = 4;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];

function mathHtml(source: string, displayMode = false) {
  return katex.renderToString(source, { displayMode, throwOnError: false, strict: "ignore" });
}

function inlineFormat(text: string): ReactNode[] {
  const tokenPattern = /(\\\([\s\S]+?\\\)|\$[^$\n]+\$|\*\*.*?\*\*|\`[^\`]+\`)/g;
  return text.split(tokenPattern).filter(Boolean).map((part, index) => {
    if ((part.startsWith("$") && part.endsWith("$")) || (part.startsWith("\\(") && part.endsWith("\\)"))) {
      const formula = part.startsWith("$") ? part.slice(1, -1) : part.slice(2, -2);
      return <span className="tutor-inline-math" key={index} dangerouslySetInnerHTML={{ __html: mathHtml(formula) }} />;
    }
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("\`") && part.endsWith("\`")) return <code key={index}>{part.slice(1, -1)}</code>;
    return <span key={index}>{part}</span>;
  });
}

const FormattedAnswer = memo(function FormattedAnswer({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: string[] | null = null;
  let displayMath: string[] | null = null;
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(<Tag className="tutor-answer-list" key={blocks.length}>{list.items.map((item, i) => <li key={i}>{inlineFormat(item)}</li>)}</Tag>);
    list = null;
  };
  const pushMath = (source: string, key: number | string) => {
    flushList();
    blocks.push(<div className="tutor-formula" key={key} dangerouslySetInnerHTML={{ __html: mathHtml(source, true) }} />);
  };
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (displayMath !== null) {
      if (trimmed === "$$" || trimmed === "\\]") {
        pushMath(displayMath.join("\n"), index);
        displayMath = null;
      } else displayMath.push(line);
      return;
    }
    if (trimmed === "$$" || trimmed === "\\[") {
      flushList();
      displayMath = [];
      return;
    }
    const oneLineMath = trimmed.match(/^\$\$([\s\S]+?)\$\$$/) || trimmed.match(/^\\\[([\s\S]+?)\\\]$/);
    if (oneLineMath) { pushMath(oneLineMath[1], index); return; }
    if (trimmed.startsWith("\`\`\`")) {
      flushList();
      if (code) {
        blocks.push(<pre className="tutor-code-block" key={blocks.length}><code>{(code as string[]).join("\n")}</code></pre>);
        code = null;
      } else code = [];
      return;
    }
    if (code) { code.push(line); return; }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.+)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (heading) {
      flushList();
      const level = heading[1].length;
      blocks.push(level === 1 ? <h3 key={index}>{inlineFormat(heading[2])}</h3> : <h4 key={index}>{inlineFormat(heading[2])}</h4>);
    } else if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet || numbered)![1]);
    } else {
      flushList();
      if (!trimmed) return;
      if (/^[-_]{3,}$/.test(trimmed)) blocks.push(<hr key={index} />);
      else blocks.push(<p key={index}>{inlineFormat(trimmed)}</p>);
    }
  });
  flushList();
  if (displayMath !== null) pushMath((displayMath as string[]).join("\n"), "unfinished-math");
  if (code !== null) blocks.push(<pre className="tutor-code-block" key="unfinished-code"><code>{(code as string[]).join("\n")}</code></pre>);
  return <div className="tutor-formatted">{blocks}</div>;
});

export default function TutorWorkspace({ onClose, fullPage = false }: { onClose: () => void; fullPage?: boolean }) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Ciao! Sono ATENA, l’assistente intelligente di TolcLab. Ti aiuto a comprendere, studiare e approfondire qualsiasi argomento. Possiamo partire da una domanda, un esercizio o un documento: dimmi di cosa hai bisogno." }
  ]);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachmentBytes, setAttachmentBytes] = useState(0);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<TutorMode>("learn");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<ConversationSummary[]>([]);
  const [showSidebar, setShowSidebar] = useState(true);
  const [error, setError] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, loading]);

  useEffect(() => {
    let active = true;
    async function restoreLatest() {
      try {
        const listResponse = await fetch("/api/tutor/conversations", { cache: "no-store" });
        if (!listResponse.ok) return;
        const listData = await listResponse.json();
        const conversations = (listData.conversations ?? []) as ConversationSummary[];
        if (!active) return;
        setHistory(conversations);
        if (!conversations.length) return;
        const response = await fetch("/api/tutor/conversations?id=" + encodeURIComponent(conversations[0].id), { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        if (!active || !result.conversation) return;
        setConversationId(result.conversation.id);
        setMode(result.conversation.mode ?? "learn");
        if (Array.isArray(result.conversation.messages) && result.conversation.messages.length) {
          setMessages(result.conversation.messages as Message[]);
        }
      } catch { /* La cronologia resta opzionale se non c'è connessione. */ }
    }
    void restoreLatest();
    return () => { active = false; };
  }, []);

  async function persistMessages(nextMessages: Message[], id: string | null = conversationId): Promise<string | null> {
    const response = await fetch("/api/tutor/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        mode,
        messages: nextMessages.map((message) => ({
          role: message.role,
          content: message.content,
          attachments: message.attachments?.map(({ name, mimeType }) => ({ name, mimeType })),
        })),
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.id) {
      setError(result.error || "Conversazione non salvata. Verifica di aver effettuato l'accesso.");
      return null;
    }
    setConversationId(result.id);
    const historyResponse = await fetch("/api/tutor/conversations", { cache: "no-store" });
    if (historyResponse.ok) {
      const historyData = await historyResponse.json();
      setHistory((historyData.conversations ?? []) as ConversationSummary[]);
    }
    return result.id as string;
  }

  async function openConversation(id: string) {
    try {
      const response = await fetch("/api/tutor/conversations?id=" + encodeURIComponent(id), { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.conversation) throw new Error(result.error || "Conversazione non disponibile.");
      setConversationId(result.conversation.id);
      setMode(result.conversation.mode ?? "learn");
      setMessages(result.conversation.messages as Message[]);

      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impossibile aprire la conversazione.");
    }
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length) return;
    if (attachments.length + selected.length > MAX_FILES) { setError("Puoi allegare al massimo 4 file per messaggio."); return; }
    const total = selected.reduce((sum, file) => sum + file.size, attachmentBytes);
    if (total > MAX_TOTAL_BYTES) { setError("Gli allegati non possono superare 10 MB complessivi."); return; }
    const invalid = selected.find((file) => !ACCEPTED_TYPES.includes(file.type));
    if (invalid) { setError("Formato non supportato. Allega immagini JPG, PNG, WEBP, GIF oppure PDF."); return; }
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
    } catch (e) { setError(e instanceof Error ? e.message : "Errore durante la lettura degli allegati."); }
  }

  function removeAttachment(index: number) {
    const removed = attachments[index];
    if (!removed) return;
    const bytes = Math.floor((removed.data?.length ?? 0) * 3 / 4);
    setAttachments((current) => current.filter((_, i) => i !== index));
    setAttachmentBytes((current) => Math.max(0, current - bytes));
  }

  async function sendMessage(text: string) {
    const clean = text.trim();
    if ((!clean && attachments.length === 0) || loading) return;
    const userMessage: Message = { role: "user", content: clean || "Analizza gli allegati e aiutami a comprenderli.", ...(attachments.length ? { attachments } : {}) };
    const next = [...messages, userMessage];
    setMessages(next); setDraft(""); setAttachments([]); setAttachmentBytes(0); setError(""); setLoading(true);
    let savedId = conversationId;
    try {
      try { savedId = await persistMessages(next, savedId) ?? savedId; } catch { setError("Cronologia non sincronizzata; la risposta continuerà comunque."); }
      const response = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-16), mode }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Non riesco a contattare il Tutor. Riprova tra poco.");
      const completedMessages = [...next, { role: "assistant" as const, content: data.reply }];
      setMessages(completedMessages);
      if (savedId) { try { await persistMessages(completedMessages, savedId); } catch { setError("Risposta ricevuta, ma non è stato possibile aggiornare la cronologia."); } }
    } catch (e) { setError(e instanceof Error ? e.message : "Si è verificato un errore."); }
    finally { setLoading(false); }
  }

  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); void sendMessage(draft); }
  function reset() {
    setConversationId(null);

    setMessages([{ role: "assistant", content: "Nuova sessione avviata. ATENA è pronta: su cosa lavoriamo? Scrivi la tua richiesta o allega del materiale." }]);
    setAttachments([]); setAttachmentBytes(0); setError("");
  }
  async function copyMessage(content: string, index: number) {
    try { await navigator.clipboard.writeText(content); setCopiedIndex(index); window.setTimeout(() => setCopiedIndex(null), 1600); } catch { setError("Non è stato possibile copiare il testo."); }
  }

  const starters = [
    { icon: <BookOpen size={16} />, title: "Spiegami un argomento", prompt: "Spiegami un argomento partendo dalle basi, con esempi." },
    { icon: <Calculator size={16} />, title: "Risolviamo un esercizio", prompt: "Guidami nella risoluzione di un esercizio, un passaggio alla volta." },
    { icon: <Lightbulb size={16} />, title: "Verifica se ho capito", prompt: "Fammi una domanda per verificare se ho capito e correggi la mia risposta." },
  ];

  return (
    <aside className={`tutor-overlay ${fullPage ? "tutor-page" : ""}`} aria-label="ATENA, assistente didattico di TolcLab">
      <section className="tutor-window">
        <aside className={`tutor-sidebar ${showSidebar ? "open" : "collapsed"}`} aria-label="Cronologia conversazioni">
          <div className="tutor-sidebar-top">
            <div className="tutor-sidebar-brand"><BrainCircuit size={18} /><strong>TolcLab</strong></div>
            <button type="button" className="tutor-sidebar-toggle" aria-label="Nascondi barra laterale" onClick={() => setShowSidebar(false)}><PanelLeftClose size={17} /></button>
          </div>
          <button type="button" className="tutor-sidebar-new" onClick={reset}><Plus size={16} /><span>Nuova chat</span></button>
          <div className="tutor-sidebar-section"><span>Recenti</span><span>{history.length}</span></div>
          <div className="tutor-sidebar-list">
            {history.length ? history.map((item) => <button type="button" key={item.id} className={`tutor-sidebar-item ${conversationId === item.id ? "active" : ""}`} onClick={() => void openConversation(item.id)} title={item.title}><span>{item.title || "Nuova conversazione"}</span><small>{new Date(item.updated_at).toLocaleDateString("it-IT", { day: "2-digit", month: "short" })}</small></button>) : <p className="tutor-sidebar-empty">Le conversazioni salvate appariranno qui.</p>}
          </div>
          <div className="tutor-sidebar-bottom">Le tue conversazioni sono salvate nel tuo account.</div>
        </aside>
        <div className="tutor-main">
        <header className="tutor-header">
          <button type="button" className={`tutor-sidebar-toggle tutor-sidebar-show ${showSidebar ? "is-hidden" : ""}`} aria-label="Mostra barra laterale" onClick={() => setShowSidebar(true)}><PanelLeftOpen size={18} /></button>
          <div className="tutor-brand-icon"><BrainCircuit size={21} /></div>
          <div className="tutor-heading"><strong>ATENA</strong><span><i /> Assistente intelligente · TolcLab</span></div>
          <button className="tutor-new-session" onClick={reset}><Plus size={15} /><span>Nuova chat</span></button>
          <button className="icon-button" aria-label="Chiudi Tutor" onClick={onClose}><X size={18} /></button>
        </header>

        <div className="tutor-mode-bar" aria-label="Modalità di ATENA">
          <span>Modalità</span>
          {tutorModes.map((item) => <button key={item.id} type="button" className={mode === item.id ? "active" : ""} onClick={() => setMode(item.id)} disabled={loading}>{item.label}</button>)}
        </div>
        <div className="tutor-chat" aria-live="polite">
          {messages.length === 1 && (
            <div className="tutor-welcome">
              <div className="tutor-welcome-icon"><BrainCircuit size={22} /></div>
              <span className="tutor-eyebrow">ATENA · INTELLIGENZA PER L’APPRENDIMENTO</span>
              <h2>Studiamo con metodo.</h2>
              <p>ATENA tiene conto del tuo percorso didattico e del lavoro svolto in questa sessione. Scegli una modalità oppure carica i tuoi materiali.</p>
              <div className="tutor-starters">{starters.map((item) => <button key={item.title} onClick={() => void sendMessage(item.prompt)}><span>{item.icon}</span><strong>{item.title}</strong><span className="tutor-starter-arrow">↗</span></button>)}</div>
            </div>
          )}
          {messages.map((message, index) => (
            <article className={`tutor-message ${message.role}`} key={index}>
              {message.role === "assistant" && <span className="tutor-message-icon"><Sparkles size={14} /></span>}
              <div className="tutor-message-body">
                {message.role === "assistant" ? <FormattedAnswer content={message.content} /> : <p>{message.content}</p>}
                {message.attachments?.length ? <div className="tutor-message-files">{message.attachments.map((file, i) => file.mimeType.startsWith("image/") && file.data ? <div className="tutor-sent-image" key={i}><img src={`data:${file.mimeType};base64,${file.data}`} alt={file.name} /><span>{file.name}</span></div> : <span className="tutor-file-chip" key={i}><FileText size={13} />{file.name}</span>)}</div> : null}
                {message.role === "assistant" && <button className="tutor-copy" onClick={() => void copyMessage(message.content, index)} aria-label="Copia risposta">{copiedIndex === index ? <Check size={13} /> : <Copy size={13} />}{copiedIndex === index ? "Copiato" : "Copia"}</button>}
              </div>
            </article>
          ))}
          {loading && <div className="tutor-thinking"><LoaderCircle size={16} /> Sto preparando la risposta…</div>}
          {error && <div className="tutor-error">{error}</div>}
          <div ref={chatEnd} />
        </div>

        <form className="tutor-composer" onSubmit={submit}>
          {attachments.length > 0 && <div className="tutor-pending-files">{attachments.map((file, index) => <div className="tutor-pending-file" key={index}>{file.mimeType.startsWith("image/") ? <img src={`data:${file.mimeType};base64,${file.data}`} alt="" /> : <FileText size={18} />}<span title={file.name}>{file.name}</span><button type="button" aria-label={`Rimuovi ${file.name}`} onClick={() => removeAttachment(index)}><X size={13} /></button></div>)}</div>}
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Scrivi qui la tua domanda…" rows={2} disabled={loading} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(draft); } }} />
          <div className="tutor-composer-actions">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" multiple hidden onChange={handleFiles} />
            <button type="button" className="tutor-attach-button" aria-label="Allega file o foto" title="Allega file o foto" disabled={loading || attachments.length >= MAX_FILES} onClick={() => fileInput.current?.click()}><Paperclip size={17} /><span>Allega file</span></button>
            <span className="tutor-attach-hint"><ImageIcon size={13} /> Foto o PDF · max 10 MB</span>
            <span className="tutor-enter-hint">Invio per spedire · ⇧ Invio per andare a capo</span>
            <button className="tutor-send-button" type="submit" disabled={loading || (!draft.trim() && attachments.length === 0)} aria-label="Invia messaggio">{loading ? <LoaderCircle size={17} /> : <Send size={17} />}</button>
          </div>
        </form>
        <footer className="tutor-footer"><BookOpen size={13} /> Usa il Tutor per ragionare e imparare: controlla sempre formule, passaggi e risultati.</footer>
        </div>
      </section>
    </aside>
  );
}
