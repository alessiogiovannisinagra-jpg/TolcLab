"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  BookOpen, Bookmark, BrainCircuit, FileText, FolderOpen, Search,
  Sparkles, Upload, SlidersHorizontal, ArrowRight, Library, Plus, Trash2, ExternalLink, LoaderCircle
} from "lucide-react";

type LibraryTab = "catalogo" | "raccolta" | "ai";
type ResourceType = "Tutte" | "Lezioni" | "Dispense" | "Esercizi" | "Video";
type SavedResource = { id: string; title: string; url: string; resource_type: string; notes: string | null; created_at: string };

const tabs: { id: LibraryTab; label: string; icon: typeof BookOpen }[] = [
  { id: "catalogo", label: "Catalogo", icon: Library },
  { id: "raccolta", label: "La mia raccolta", icon: Bookmark },
  { id: "ai", label: "Esplora con AI", icon: BrainCircuit },
];

export default function LibraryWorkspace() {
  const [tab, setTab] = useState<LibraryTab>("catalogo");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ResourceType>("Tutte");
  const [savedItems, setSavedItems] = useState<SavedResource[]>([]);
  const [saveTitle, setSaveTitle] = useState("");
  const [saveUrl, setSaveUrl] = useState("");
  const [saveType, setSaveType] = useState("Link");
  const [saveNotes, setSaveNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [collectionError, setCollectionError] = useState("");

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

  useEffect(() => {
    if (tab !== "raccolta") return;
    let active = true;
    fetch("/api/library/bookmarks", { cache: "no-store" }).then(async (response) => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Accedi per visualizzare la raccolta.");
      if (active) setSavedItems((result.items ?? []) as SavedResource[]);
    }).catch((error) => { if (active) setCollectionError(error instanceof Error ? error.message : "Raccolta non disponibile."); });
    return () => { active = false; };
  }, [tab]);

  async function saveResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setCollectionError("");
    try {
      const response = await fetch("/api/library/bookmarks", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: saveTitle, url: saveUrl, resourceType: saveType, notes: saveNotes }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Non è stato possibile salvare la risorsa.");
      setSavedItems((items) => [result.item as SavedResource, ...items]);
      setSaveTitle(""); setSaveUrl(""); setSaveNotes(""); setSaveType("Link");
    } catch (error) {
      setCollectionError(error instanceof Error ? error.message : "Errore durante il salvataggio.");
    } finally { setSaving(false); }
  }

  async function removeResource(id: string) {
    const response = await fetch("/api/library/bookmarks?id=" + encodeURIComponent(id), { method: "DELETE" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      setCollectionError(result.error || "Non è stato possibile rimuovere la risorsa.");
      return;
    }
    setSavedItems((items) => items.filter((item) => item.id !== id));
  }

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
        <section className="library-collection">
          <form className="library-save-form" onSubmit={saveResource}>
            <div><span className="library-empty-label">AGGIUNGI ALLA RACCOLTA</span><h3>Salva una risorsa personale</h3><p>Inserisci un link a una lezione, una dispensa o un materiale che vuoi ritrovare in seguito.</p></div>
            <label>Titolo<input value={saveTitle} onChange={(event) => setSaveTitle(event.target.value)} required maxLength={180} placeholder="Es. Appunti di analisi matematica" /></label>
            <label>Indirizzo web<input type="url" value={saveUrl} onChange={(event) => setSaveUrl(event.target.value)} required placeholder="https://..." /></label>
            <div className="library-save-bottom"><label>Tipologia<select value={saveType} onChange={(event) => setSaveType(event.target.value)}><option>Link</option><option>Lezione</option><option>Dispensa</option><option>Video</option><option>Esercizio</option><option>Altro</option></select></label><label>Nota <span className="study-plan-optional">Facoltativa</span><input value={saveNotes} onChange={(event) => setSaveNotes(event.target.value)} maxLength={1000} placeholder="A cosa ti serve questa risorsa?" /></label><button type="submit" disabled={saving || !saveTitle.trim() || !saveUrl.trim()}>{saving ? <LoaderCircle size={15} /> : <Plus size={15} />} {saving ? "Salvataggio..." : "Salva risorsa"}</button></div>
            {collectionError && <p className="library-collection-error" role="alert">{collectionError}</p>}
          </form>
          <div className="library-section-title"><div><h3>Le tue risorse salvate</h3><p>{savedItems.length} {savedItems.length === 1 ? "elemento" : "elementi"} nella raccolta personale.</p></div></div>
          {savedItems.length ? <div className="library-saved-list">{savedItems.map((item) => <article className="library-saved-item" key={item.id}><div className="library-saved-icon"><Bookmark size={17} /></div><div className="library-saved-copy"><strong>{item.title}</strong><span>{item.resource_type}{item.notes ? " · " + item.notes : ""}</span><a href={item.url} target="_blank" rel="noreferrer">{item.url} <ExternalLink size={12} /></a></div><button type="button" aria-label={"Rimuovi " + item.title} onClick={() => void removeResource(item.id)}><Trash2 size={15} /></button></article>)}</div> : <section className="library-empty-panel collection-empty"><div className="library-empty-icon"><Bookmark size={24} /></div><h3>La tua raccolta inizia da qui.</h3><p>Le risorse che salvi saranno disponibili nel tuo account anche quando accedi da un altro dispositivo.</p></section>}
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
