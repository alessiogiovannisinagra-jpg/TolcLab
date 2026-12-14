"use client";

import { memo, useEffect, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { BrainCircuit, Send, X, Sparkles, RotateCcw, LoaderCircle, Paperclip, FileText, Image as ImageIcon, Copy, Check, Plus, ArrowDown, BookOpen, GraduationCap, Calculator, Lightbulb, ArrowLeftRight, Sigma } from "lucide-react";

type Attachment = { name: string; mimeType: string; data: string };
type Message = { role: "user" | "assistant"; content: string; attachments?: Attachment[] };
type TutorMode = "learn" | "practice" | "check" | "review";
const tutorModes: { id: TutorMode; label: string }[] = [
  { id: "learn", label: "Spiega" },
  { id: "practice", label: "Esercizi" },
  { id: "check", label: "Verifica" },
  { id: "review", label: "Ripasso" },
];


type TutorTool = "calculator" | "converter" | "formulas" | null;

function calculateExpression(source: string): number {
  const compact = source.toLowerCase().replace(/\\s+/g, "");
  const tokens = compact.match(/(?:\\d+(?:\\.\\d*)?|\\.\\d+)|(?:[a-z]+)|[()+\\-*/^]/g) ?? [];
  if (!compact || tokens.join("") !== compact) throw new Error("Controlla l'espressione inserita.");
  let index = 0;
  const peek = () => tokens[index];
  const take = () => tokens[index++];
  const primary = (): number => {
    const token = take();
    if (token === undefined) throw new Error("Espressione incompleta.");
    if (token === "(") {
      const value = expression();
      if (take() !== ")") throw new Error("Manca una parentesi di chiusura.");
      return value;
    }
    if (/^(?:\\d|\\.)/.test(token)) return Number(token);
    if (token === "pi") return Math.PI;
    if (token === "e") return Math.E;
    const functions: Record<string, (n: number) => number> = {
      sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan,
      asin: Math.asin, acos: Math.acos, atan: Math.atan,
      log: Math.log10, ln: Math.log, abs: Math.abs,
    };
    const fn = functions[token];
    if (!fn) throw new Error(`Funzione o simbolo non riconosciuto: ${token}`);
    if (take() !== "(") throw new Error(`Inserisci le parentesi dopo ${token}.`);
    const value = expression();
    if (take() !== ")") throw new Error("Manca una parentesi di chiusura.");
    return fn(value);
  };
  const power = (): number => {
    const left = primary();
    if (peek() === "^") { take(); return left ** unary(); }
    return left;
  };
  const unary = (): number => {
    if (peek() === "+") { take(); return unary(); }
    if (peek() === "-") { take(); return -unary(); }
    return power();
  };
  const term = (): number => {
    let value = unary();
    while (peek() === "*" || peek() === "/") {
      const op = take();
      const right = unary();
      value = op === "*" ? value * right : value / right;
    }
    return value;
  };
  const expression = (): number => {
    let value = term();
    while (peek() === "+" || peek() === "-") {
      const op = take();
      const right = term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  };
  const result = expression();
  if (index !== tokens.length) throw new Error("Controlla gli operatori e le parentesi.");
  if (!Number.isFinite(result)) throw new Error("Il risultato non è un numero finito.");
  return result;
}

const unitGroups: Record<string, { units: string[]; factor?: Record<string, number> }> = {
  Lunghezza: { units: ["m", "km", "cm", "mm"], factor: { m: 1, km: 1000, cm: .01, mm: .001 } },
  Massa: { units: ["kg", "g", "mg", "lb"], factor: { kg: 1, g: .001, mg: .000001, lb: .45359237 } },
  Tempo: { units: ["s", "min", "h"], factor: { s: 1, min: 60, h: 3600 } },
  Energia: { units: ["J", "kJ", "cal", "kcal", "eV"], factor: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, eV: 1.602176634e-19 } },
  Pressione: { units: ["Pa", "kPa", "bar", "atm"], factor: { Pa: 1, kPa: 1000, bar: 100000, atm: 101325 } },
  Temperatura: { units: ["°C", "°F", "K"] },
};

function convertUnits(value: number, category: string, from: string, to: string): number {
  if (category === "Temperatura") {
    const kelvin = from === "°C" ? value + 273.15 : from === "°F" ? (value - 32) * 5 / 9 + 273.15 : value;
    return to === "°C" ? kelvin - 273.15 : to === "°F" ? (kelvin - 273.15) * 9 / 5 + 32 : kelvin;
  }
  const factors = unitGroups[category]?.factor;
  if (!factors) throw new Error("Conversione non disponibile.");
  return value * factors[from] / factors[to];
}

const formulaGroups = [
  { title: "Matematica", items: [{ name: "Equazione di secondo grado", formula: "x = (-b ± √(b² − 4ac)) / 2a" }, { name: "Teorema di Pitagora", formula: "a² + b² = c²" }, { name: "Derivata di una potenza", formula: "d(xⁿ)/dx = n·xⁿ⁻¹" }] },
  { title: "Fisica", items: [{ name: "Seconda legge di Newton", formula: "F = m·a" }, { name: "Energia cinetica", formula: "Eₖ = ½·m·v²" }, { name: "Legge di Ohm", formula: "V = R·I" }, { name: "Potenza elettrica", formula: "P = V·I" }] },
  { title: "Geometria", items: [{ name: "Area del cerchio", formula: "A = π·r²" }, { name: "Circonferenza", formula: "C = 2·π·r" }, { name: "Volume del cilindro", formula: "V = π·r²·h" }] },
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

export default function TutorWorkspace({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Ciao! Sono ATENA, l’assistente intelligente di TolcLab. Ti aiuto a comprendere, studiare e approfondire qualsiasi argomento. Possiamo partire da una domanda, un esercizio o un documento: dimmi di cosa hai bisogno." }
  ]);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachmentBytes, setAttachmentBytes] = useState(0);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<TutorMode>("learn");
  const [activeTool, setActiveTool] = useState<TutorTool>(null);
  const [calcInput, setCalcInput] = useState("2*(3+4)^2");
  const [calcResult, setCalcResult] = useState<number | null>(null);
  const [calcError, setCalcError] = useState("");
  const [unitCategory, setUnitCategory] = useState("Lunghezza");
  const [unitValue, setUnitValue] = useState("1");
  const [unitFrom, setUnitFrom] = useState("m");
  const [unitTo, setUnitTo] = useState("cm");
  const [error, setError] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, loading]);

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
    const bytes = Math.floor(removed.data.length * 3 / 4);
    setAttachments((current) => current.filter((_, i) => i !== index));
    setAttachmentBytes((current) => Math.max(0, current - bytes));
  }

  async function sendMessage(text: string) {
    const clean = text.trim();
    if ((!clean && attachments.length === 0) || loading) return;
    const userMessage: Message = { role: "user", content: clean || "Analizza gli allegati e aiutami a comprenderli.", ...(attachments.length ? { attachments } : {}) };
    const next = [...messages, userMessage];
    setMessages(next); setDraft(""); setAttachments([]); setAttachmentBytes(0); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-16), mode }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Non riesco a contattare il Tutor. Riprova tra poco.");
      setMessages((current) => [...current, { role: "assistant", content: data.reply }]);
    } catch (e) { setError(e instanceof Error ? e.message : "Si è verificato un errore."); }
    finally { setLoading(false); }
  }

  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); void sendMessage(draft); }
  function reset() {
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
    <aside className="tutor-overlay" aria-label="ATENA, assistente didattico di TolcLab">
      <section className="tutor-window">
        <header className="tutor-header">
          <div className="tutor-brand-icon"><BrainCircuit size={21} /></div>
          <div className="tutor-heading"><strong>ATENA</strong><span><i /> Assistente intelligente · TolcLab</span></div>
          <button className="tutor-new-session" onClick={reset}><Plus size={15} /><span>Nuova sessione</span></button>
          <button className="icon-button" aria-label="Chiudi Tutor" onClick={onClose}><X size={18} /></button>
        </header>

        <div className="tutor-mode-bar" aria-label="Modalità di ATENA">
          <span>Modalità</span>
          {tutorModes.map((item) => <button key={item.id} type="button" className={mode === item.id ? "active" : ""} onClick={() => setMode(item.id)} disabled={loading}>{item.label}</button>)}
        </div>

        {activeTool && (
          <section className="tutor-tool-panel" aria-label="Strumenti di studio">
            <div className="tutor-tool-panel-head">
              <strong>{activeTool === "calculator" ? "Calcolatrice scientifica" : activeTool === "converter" ? "Convertitore di unità" : "Formulario rapido"}</strong>
              <button type="button" aria-label="Chiudi strumenti" onClick={() => setActiveTool(null)}><X size={16} /></button>
            </div>
            {activeTool === "calculator" && (
              <div className="tutor-tool-content">
                <label className="tutor-tool-label" htmlFor="tutor-calc-input">Espressione · angoli in radianti</label>
                <input id="tutor-calc-input" className="tutor-tool-input tutor-calc-input" value={calcInput} onChange={(event) => { setCalcInput(event.target.value); setCalcError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { try { setCalcResult(calculateExpression(calcInput)); setCalcError(""); } catch (error) { setCalcError(error instanceof Error ? error.message : "Espressione non valida."); } } }} />
                <div className="tutor-calc-keys">
                  {["7","8","9","/","4","5","6","*","1","2","3","-","0",".","(",")","+","^","π","√","C","⌫","="].map((key) => (
                    <button type="button" key={key} className={key === "=" ? "accent" : ""} onClick={() => {
                      if (key === "C") { setCalcInput(""); setCalcResult(null); setCalcError(""); }
                      else if (key === "⌫") setCalcInput((value) => value.slice(0, -1));
                      else if (key === "=") { try { setCalcResult(calculateExpression(calcInput)); setCalcError(""); } catch (error) { setCalcError(error instanceof Error ? error.message : "Espressione non valida."); } }
                      else setCalcInput((value) => value + (key === "π" ? "pi" : key === "√" ? "sqrt(" : key));
                    }}>{key}</button>
                  ))}
                </div>
                {calcError && <p className="tutor-tool-error">{calcError}</p>}
                {calcResult !== null && <div className="tutor-tool-result"><span>Risultato</span><strong>{Number(calcResult.toPrecision(12)).toLocaleString("it-IT", { maximumFractionDigits: 10 })}</strong><button type="button" onClick={() => setDraft((value) => value ? value + "\\nRisultato calcolatrice: " + calcResult : "Risultato calcolatrice: " + calcResult)}>Inserisci nella chat</button></div>}
                <p className="tutor-tool-hint">Funzioni: sin(), cos(), tan(), sqrt(), log(), ln(), abs() · Costanti: pi, e</p>
              </div>
            )}
            {activeTool === "converter" && (
              <div className="tutor-tool-content">
                <label className="tutor-tool-label">Grandezza</label>
                <select className="tutor-tool-input" value={unitCategory} onChange={(event) => { const next = event.target.value; setUnitCategory(next); const units = unitGroups[next].units; setUnitFrom(units[0]); setUnitTo(units[1] ?? units[0]); }}>
                  {Object.keys(unitGroups).map((category) => <option key={category}>{category}</option>)}
                </select>
                <div className="tutor-converter-row">
                  <label><span>Valore</span><input className="tutor-tool-input" inputMode="decimal" value={unitValue} onChange={(event) => setUnitValue(event.target.value)} /></label>
                  <label><span>Da</span><select className="tutor-tool-input" value={unitFrom} onChange={(event) => setUnitFrom(event.target.value)}>{unitGroups[unitCategory].units.map((unit) => <option key={unit}>{unit}</option>)}</select></label>
                  <label><span>A</span><select className="tutor-tool-input" value={unitTo} onChange={(event) => setUnitTo(event.target.value)}>{unitGroups[unitCategory].units.map((unit) => <option key={unit}>{unit}</option>)}</select></label>
                </div>
                <div className="tutor-tool-result"><span>Risultato</span><strong>{unitValue.trim() !== "" && Number.isFinite(Number(unitValue)) ? convertUnits(Number(unitValue), unitCategory, unitFrom, unitTo).toLocaleString("it-IT", { maximumFractionDigits: 10 }) + " " + unitTo : "Inserisci un valore valido"}</strong><button type="button" onClick={() => setDraft((value) => value ? value + "\\nConversione: " + unitValue + " " + unitFrom + " = " + convertUnits(Number(unitValue), unitCategory, unitFrom, unitTo) + " " + unitTo : "Converti " + unitValue + " " + unitFrom + " in " + unitTo)}>Inserisci nella chat</button></div>
              </div>
            )}
            {activeTool === "formulas" && (
              <div className="tutor-tool-content tutor-formula-library">
                {formulaGroups.map((group) => <div key={group.title}><h4>{group.title}</h4>{group.items.map((item) => <button type="button" key={item.name} onClick={() => setDraft((value) => value ? value + "\\n" + item.name + ": " + item.formula : item.name + ": " + item.formula)}><span><strong>{item.name}</strong><small>{item.formula}</small></span><Plus size={15} /></button>)}</div>)}
              </div>
            )}
          </section>
        )}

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
                {message.attachments?.length ? <div className="tutor-message-files">{message.attachments.map((file, i) => file.mimeType.startsWith("image/") ? <div className="tutor-sent-image" key={i}><img src={`data:${file.mimeType};base64,${file.data}`} alt={file.name} /><span>{file.name}</span></div> : <span className="tutor-file-chip" key={i}><FileText size={13} />{file.name}</span>)}</div> : null}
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
            <button type="button" className={`tutor-tool-toggle ${activeTool === "calculator" ? "active" : ""}`} title="Calcolatrice scientifica" aria-label="Apri calcolatrice scientifica" onClick={() => setActiveTool(activeTool === "calculator" ? null : "calculator")}><Calculator size={16} /><span>Calcolatrice</span></button>
            <button type="button" className={`tutor-tool-toggle ${activeTool === "converter" ? "active" : ""}`} title="Convertitore di unità" aria-label="Apri convertitore di unità" onClick={() => setActiveTool(activeTool === "converter" ? null : "converter")}><ArrowLeftRight size={16} /><span>Unità</span></button>
            <button type="button" className={`tutor-tool-toggle ${activeTool === "formulas" ? "active" : ""}`} title="Formulario" aria-label="Apri formulario" onClick={() => setActiveTool(activeTool === "formulas" ? null : "formulas")}><Sigma size={16} /><span>Formule</span></button>
            <button type="button" className="tutor-attach-button" aria-label="Allega file o foto" title="Allega file o foto" disabled={loading || attachments.length >= MAX_FILES} onClick={() => fileInput.current?.click()}><Paperclip size={17} /><span>Allega file</span></button>
            <span className="tutor-attach-hint"><ImageIcon size={13} /> Foto o PDF · max 10 MB</span>
            <span className="tutor-enter-hint">Invio per spedire · ⇧ Invio per andare a capo</span>
            <button className="tutor-send-button" type="submit" disabled={loading || (!draft.trim() && attachments.length === 0)} aria-label="Invia messaggio">{loading ? <LoaderCircle size={17} /> : <Send size={17} />}</button>
          </div>
        </form>
        <footer className="tutor-footer"><BookOpen size={13} /> Usa il Tutor per ragionare e imparare: controlla sempre formule, passaggi e risultati.</footer>
      </section>
    </aside>
  );
}
