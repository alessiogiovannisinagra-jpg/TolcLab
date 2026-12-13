"use client";

import { useState } from "react";
import {
  ArrowRight, BookOpen, BrainCircuit, CheckCircle2, ClipboardList,
  GraduationCap, Layers3, ListChecks, Sparkles, Target
} from "lucide-react";

const modes = [
  { id: "guided", title: "Esercizi guidati", description: "Affronta un problema con un percorso di soluzione e spiegazioni progressive.", detail: "Risoluzione passo dopo passo", icon: ListChecks },
  { id: "quiz", title: "Quiz", description: "Verifica la comprensione di una materia o di un argomento specifico.", detail: "Verifica delle conoscenze", icon: ClipboardList },
  { id: "simulation", title: "Simulazioni", description: "Organizza una prova strutturata con durata e argomenti selezionati.", detail: "Prove personalizzabili", icon: Layers3 },
  { id: "ai", title: "Allenamento AI", description: "In prospettiva, crea esercizi a partire dagli argomenti e dalle risorse che stai studiando.", detail: "Esercizi generati dal tuo materiale", icon: BrainCircuit },
] as const;

type ModeId = typeof modes[number]["id"];

export default function PracticeWorkspace() {
  const [mode, setMode] = useState<ModeId | null>(null);
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");

  const selectedMode = modes.find((item) => item.id === mode);

  return (
    <div className="practice-workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">LEARNING PRACTICE</div>
          <h1>Esercitati</h1>
          <p>Un ambiente di allenamento trasversale alle materie, costruito intorno a ciò che stai studiando.</p>
        </div>
        <div className="date-chip"><Target size={13} style={{ display: "inline", marginRight: 7, verticalAlign: "middle" }} />Il tuo allenamento</div>
      </div>

      <section className="practice-welcome">
        <div className="practice-welcome-icon"><GraduationCap size={25} /></div>
        <div><span className="library-empty-label">IMPARARE FACENDO</span><h2>Dalla comprensione alla pratica.</h2><p>Scegli come vuoi allenarti. Potrai partire da una materia, un argomento o una risorsa della tua Biblioteca.</p></div>
      </section>

      <div className="section-head"><h3>Scegli una modalità</h3><span className="subtle-note">Quattro modi per esercitarti</span></div>
      <section className="practice-mode-grid">
        {modes.map(({ id, title, description, detail, icon: Icon }) => (
          <button type="button" key={id} className={mode === id ? "practice-mode-card selected" : "practice-mode-card"} onClick={() => setMode(id)} aria-pressed={mode === id}>
            <span className="practice-mode-icon"><Icon size={20} /></span>
            <strong>{title}</strong>
            <p>{description}</p>
            <span className="practice-mode-detail">{detail}<ArrowRight size={13} /></span>
          </button>
        ))}
      </section>

      {selectedMode ? (
        <section className="practice-setup">
          <div className="practice-setup-heading"><div><span className="library-empty-label">CONFIGURA ATTIVITÀ</span><h2>{selectedMode.title}</h2><p>Definisci il contesto su cui vorresti lavorare.</p></div><button type="button" className="practice-reset" onClick={() => setMode(null)}>Cambia modalità</button></div>
          <div className="practice-setup-fields">
            <label>Materia o disciplina<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Es. Matematica, Storia, Programmazione..." /></label>
            <label>Argomento specifico <span className="practice-optional">Facoltativo</span><input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Es. Equazioni, Rivoluzione francese..." /></label>
          </div>
          <div className="practice-unavailable">
            <div className="practice-unavailable-icon"><Sparkles size={17} /></div>
            <div><strong>La modalità è in preparazione</strong><p>Questa configurazione definisce il contesto dell&apos;attività. Il motore degli esercizi e il collegamento alle risorse didattiche non sono ancora attivi.</p></div>
          </div>
          <button type="button" className="practice-primary-button" disabled><Sparkles size={15} /> Attività non ancora disponibile</button>
        </section>
      ) : (
        <section className="practice-empty-resource">
          <div className="practice-empty-resource-icon"><BookOpen size={20} /></div>
          <div><strong>Puoi partire anche da una risorsa</strong><p>Quando la Biblioteca sarà collegata a Esercitati, potrai creare attività direttamente dalle lezioni, dagli appunti e dai materiali che stai studiando.</p></div>
        </section>
      )}

      <div className="practice-footnote"><CheckCircle2 size={14} /> Le attività saranno organizzate per disciplina e argomento, non legate a un singolo test di ammissione.</div>
    </div>
  );
}
