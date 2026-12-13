"use client";

import { useMemo, useState } from "react";
import {
  BookOpen, Bookmark, BrainCircuit, FileText, FolderOpen, Search,
  Sparkles, Upload, SlidersHorizontal, ArrowRight, Library
} from "lucide-react";

type LibraryTab = "catalogo" | "raccolta" | "ai";
type ResourceType = "Tutte" | "Lezioni" | "Dispense" | "Esercizi" | "Video";

const tabs: { id: LibraryTab; label: string; icon: typeof BookOpen }[] = [
  { id: "catalogo", label: "Catalogo", icon: Library },
  { id: "raccolta", label: "La mia raccolta", icon: Bookmark },
  { id: "ai", label: "Esplora con AI", icon: BrainCircuit },
];

export default function LibraryWorkspace() {
  const [tab, setTab] = useState<LibraryTab>("catalogo");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ResourceType>("Tutte");

  const tabCopy = useMemo(() => ({
    catalogo: {
      eyebrow: "KNOWLEDGE LIBRARY",
      title: "La tua Biblioteca",
      description: "Un unico spazio per trovare, organizzare e approfondire le risorse per il tuo apprendimento.",
    },
    raccolta: {
      eyebrow: "PERSONAL COLLECTION",
      title: "La mia raccolta",
      description: "Tieni a portata di mano le risorse che vuoi ritrovare e consultare.",
    },
    ai: {
      eyebrow: "AI DISCOVERY",
      title: "Esplora con AI",
      description: "Parti da una domanda o da un argomento per orientare la tua ricerca.",
    },
  }), []);

  const copy = tabCopy[tab];

  return (
    <div className="library-workspace">
      <div className="page-heading library-heading">
        <div>
          <div className="eyebrow">{copy.eyebrow}</div>
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>
        <div className="library-status"><span /> Biblioteca in allestimento</div>
      </div>

      <nav className="library-tabs" aria-label="Sezioni della Biblioteca">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} className={tab === id ? "library-tab active" : "library-tab"} onClick={() => setTab(id)}>
            <Icon size={16} />{label}
          </button>
        ))}
      </nav>

      {tab === "catalogo" && (
        <>
          <section className="library-welcome">
            <div className="library-welcome-copy">
              <span className="library-kicker"><Sparkles size={13} /> LEARNING, ORGANIZED</span>
              <h2>Conoscenza, senza dispersione.</h2>
              <p>La Biblioteca riunirà lezioni, dispense, appunti, esercizi e contenuti multimediali in un catalogo organizzato per percorsi, materie e argomenti.</p>
            </div>
            <div className="library-welcome-art"><Library size={42} /></div>
          </section>

          <div className="library-toolbar">
            <div className="library-search">
              <Search size={16} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cerca nel catalogo..." aria-label="Cerca nel catalogo" />
            </div>
            <label className="library-filter">
              <SlidersHorizontal size={15} />
              <select value={type} onChange={(event) => setType(event.target.value as ResourceType)} aria-label="Filtra per tipologia">
                <option>Tutte</option><option>Lezioni</option><option>Dispense</option><option>Esercizi</option><option>Video</option>
              </select>
            </label>
          </div>

          <div className="library-section-title"><div><h3>Esplora il catalogo</h3><p>Una struttura pensata per accompagnarti dalla materia al singolo argomento.</p></div></div>
          <section className="library-empty-panel">
            <div className="library-empty-icon"><FolderOpen size={24} /></div>
            <span className="library-empty-label">CATALOGO DIDATTICO</span>
            <h3>{query || type !== "Tutte" ? "Nessun risultato disponibile" : "Stiamo preparando la Biblioteca"}</h3>
            <p>{query || type !== "Tutte"
              ? "La ricerca è pronta. I risultati compariranno quando il catalogo verrà popolato con le risorse didattiche."
              : "La struttura dell'ambiente è pronta. Il prossimo passaggio sarà organizzare i contenuti reali per percorso, materia e argomento."}</p>
            <div className="library-empty-meta"><span><BookOpen size={14} /> Lezioni</span><span><FileText size={14} /> Dispense</span><span><Bookmark size={14} /> Raccolte</span></div>
          </section>
        </>
      )}

      {tab === "raccolta" && (
        <section className="library-empty-panel collection-empty">
          <div className="library-empty-icon"><Bookmark size={24} /></div>
          <span className="library-empty-label">PERSONAL COLLECTION</span>
          <h3>La tua raccolta, tutta in un posto.</h3>
          <p>Le risorse che salverai dal catalogo saranno disponibili qui, organizzate e facili da ritrovare.</p>
          <button className="library-secondary-button" onClick={() => setTab("catalogo")}>Vai al catalogo <ArrowRight size={14} /></button>
        </section>
      )}

      {tab === "ai" && (
        <section className="library-ai-card">
          <div className="library-ai-symbol"><BrainCircuit size={25} /></div>
          <div className="library-ai-content">
            <span className="library-empty-label">AI RESOURCE DISCOVERY</span>
            <h3>Che cosa vuoi imparare?</h3>
            <p>Descrivi un argomento, un dubbio o un obiettivo. L&apos;esplorazione assistita ti aiuterà a individuare le risorse più pertinenti quando il motore AI sarà collegato.</p>
            <div className="library-ai-input"><Search size={16} /><input placeholder="Es. Voglio capire le basi dell'elettromagnetismo..." disabled /><button disabled><Sparkles size={14} /> Esplora</button></div>
            <span className="library-ai-note">Anteprima dell&apos;interfaccia · AI non ancora collegata</span>
          </div>
        </section>
      )}

      <div className="library-footer-note"><Upload size={14} /> Upload personali e gestione dei documenti saranno introdotti nel workspace dedicato.</div>
    </div>
  );
}
