"use client";

import { useState } from "react";
import { BookOpen, Bookmark, BrainCircuit, CalendarDays, Calculator, ChevronRight, ClipboardCheck, NotebookPen, Sparkles } from "lucide-react";
import StudyToolsWorkspace from "./study-tools-workspace";
import NotebookWorkspace from "./notebook-workspace";
import LibraryWorkspace from "./library-workspace";
import PracticeWorkspace from "./practice-workspace";

type WorkspaceTab = "overview" | "notebook" | "materials" | "practice" | "tools";

const tabs: { id: WorkspaceTab; label: string; icon: typeof BookOpen; description: string }[] = [
  { id: "overview", label: "Organizzazione", icon: BookOpen, description: "Le tue attività e gli strumenti di studio." },
  { id: "notebook", label: "Quaderno", icon: NotebookPen, description: "Appunti personali e PDF." },
  { id: "materials", label: "Materiali", icon: Bookmark, description: "Risorse personali e materiali didattici." },
  { id: "practice", label: "Esercizi e simulazioni", icon: ClipboardCheck, description: "La pratica integrata nel percorso di apprendimento." },
  { id: "tools", label: "Strumenti", icon: Calculator, description: "Strumenti utili per diverse discipline universitarie." },
];

const tools = [
  { icon: NotebookPen, title: "Quaderno digitale", description: "Appunti personali organizzati per materia, con esportazione PDF in una fase dedicata.", status: "Da sviluppare" },
  { icon: Calculator, title: "Calcolatrice scientifica", description: "Calcoli, parentesi, potenze e funzioni scientifiche.", status: "Da sviluppare" },
  { icon: CalendarDays, title: "Timer di studio", description: "Sessioni concentrate e pause configurabili.", status: "Da sviluppare" },
  { icon: BrainCircuit, title: "Flashcard", description: "Schede di ripasso e memorizzazione attiva.", status: "Da sviluppare" },
  { icon: Sparkles, title: "Mappe e formulari", description: "Organizza concetti, formule e collegamenti tra argomenti.", status: "Da sviluppare" },
];

export default function AreaStudioWorkspace() {
  const [tab, setTab] = useState<WorkspaceTab>("overview");

  return (
    <div className="area-studio-workspace">
      <nav className="area-studio-nav" aria-label="Aree dell'ambiente di studio">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
            <Icon size={16} /><span>{label}</span><ChevronRight size={13} className="area-studio-nav-arrow" />
          </button>
        ))}
      </nav>
      {tab === "overview" && <StudyToolsWorkspace />}
      {tab === "notebook" && <NotebookWorkspace />}
      {tab === "materials" && <LibraryWorkspace />}
      {tab === "practice" && <PracticeWorkspace />}
      {tab === "tools" && (
        <section className="area-studio-tools">
          <div className="page-heading"><div><div className="eyebrow">STUDY TOOLKIT</div><h1>Strumenti</h1><p>Un insieme di strumenti universali e specialistici, da attivare con funzionalità reali.</p></div></div>
          <div className="section-head"><h3>Strumenti per lo studio</h3><span className="subtle-note">Catalogo modulare</span></div>
          <p className="area-studio-tools-intro">Gli strumenti saranno universali quando utili a tutti e specialistici quando richiesti dalla disciplina. Mostreremo come disponibili soltanto le funzioni realmente operative.</p>
          <div className="area-studio-tool-grid">
            {tools.map(({ icon: Icon, title, description, status }) => (
              <article className="area-studio-tool-card" key={title}>
                <div className="quick-icon"><Icon size={19} /></div><div><strong>{title}</strong><p>{description}</p></div><span>{status}</span>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
