"use client";

import { useState } from "react";
import {
  Activity, ArrowRight, Bell, BookMarked, BookOpen, BrainCircuit, CalendarDays,
  CheckCircle2, ChevronDown, CircleHelp, Clock3, FileText, GraduationCap,
  LayoutDashboard, Library, Menu, MessageCircle, MoreHorizontal, Search,
  Settings2, Sparkles, Target, TrendingUp, X
} from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Biblioteca", icon: Library },
  { label: "Studia", icon: BookOpen },
  { label: "Esercitati", icon: Target },
  { label: "Progressi", icon: TrendingUp },
];

const quickLinks = [
  { title: "Biblioteca", description: "Esplora le risorse didattiche", icon: Library, section: "Biblioteca" },
  { title: "Area Studio", description: "Riprendi da dove hai lasciato", icon: BookOpen, section: "Studia" },
  { title: "Esercitazioni", description: "Mettiti alla prova", icon: Target, section: "Esercitati" },
  { title: "I tuoi progressi", description: "Monitora il tuo percorso", icon: Activity, section: "Progressi" },
];

export default function DashboardPage() {
  const [active, setActive] = useState("Overview");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const changeSection = (section: string) => {
    setActive(section);
    setMobileNavOpen(false);
  };

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><GraduationCap size={21} strokeWidth={2.4} /></div>
          <div><div className="brand-name">tolclab</div><div className="brand-caption">LEARNING ECOSYSTEM</div></div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Navigazione principale">
          {navigation.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? "active" : ""}`} onClick={() => changeSection(label)}>
              <Icon />{label}
            </button>
          ))}
        </nav>

        <div className="nav-label" style={{ marginTop: 27 }}>PERSONALE</div>
        <nav className="nav-list">
          <button className={`nav-item ${active === "Impostazioni" ? "active" : ""}`} onClick={() => changeSection("Impostazioni")}><Settings2 />Impostazioni</button>
          <button className="nav-item" onClick={() => setAssistantOpen(true)}><CircleHelp />Centro assistenza</button>
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <p>Il tuo spazio di apprendimento</p>
            <span>Organizza lo studio, raccogli le risorse e costruisci il tuo percorso.</span>
            <button className="plan-link" onClick={() => changeSection("Biblioteca")}>Esplora TolcLab <ArrowRight size={12} style={{ display: "inline", marginLeft: 5 }} /></button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Apri navigazione" onClick={() => setMobileNavOpen(!mobileNavOpen)}><Menu /></button>
          <div className="search-box"><Search /><input aria-label="Cerca" placeholder="Cerca risorse, argomenti, attività..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Apri AI Tutor" onClick={() => setAssistantOpen(true)}><BrainCircuit /></button>
            <button className="icon-button" aria-label="Notifiche"><Bell /></button>
            <div className="avatar" title="Profilo">TL</div>
          </div>
        </header>

        {mobileNavOpen && (
          <div style={{ background: "#fff", borderBottom: "1px solid var(--line)", padding: "10px 16px", display: "grid", gap: 4 }}>
            {navigation.map(({ label, icon: Icon }) => <button key={label} className={`nav-item ${active === label ? "active" : ""}`} onClick={() => changeSection(label)}><Icon />{label}</button>)}
          </div>
        )}

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">IL TUO LEARNING SPACE</div>
              <h1>{active === "Overview" ? "Bentornato su TolcLab" : active}</h1>
              <p>{active === "Overview" ? "Il tuo spazio per imparare, organizzare e migliorare." : `Il tuo ambiente ${active.toLowerCase()} è pronto per essere esplorato.`}</p>
            </div>
            <div className="date-chip"><CalendarDays size={13} style={{ display: "inline", marginRight: 7, verticalAlign: "middle" }} />Il tuo percorso</div>
          </div>

          <section className="hero">
            <div className="hero-copy">
              <div className="hero-kicker">Il tuo AI learning companion</div>
              <h2>Studiare meglio inizia da qui.</h2>
              <p>Un unico spazio per comprendere gli argomenti, organizzare le risorse e trasformare lo studio in un percorso concreto.</p>
              <button className="hero-button" onClick={() => setAssistantOpen(true)}><Sparkles size={14} /> Apri AI Tutor <ArrowRight size={13} /></button>
            </div>
            <div className="hero-orb"><BrainCircuit /></div>
          </section>

          <div className="section-head"><h3>Il tuo overview</h3><span style={{ color: "#aaa6b6", fontSize: 10 }}>Dati in attesa di collegamento</span></div>
          <section className="metrics-grid">
            {[
              { label: "Percorsi attivi", icon: BookMarked },
              { label: "Tempo di studio", icon: Clock3 },
              { label: "Attività completate", icon: CheckCircle2 },
              { label: "Progressi", icon: TrendingUp },
            ].map(({ label, icon: Icon }) => (
              <article className="metric-card" key={label}>
                <div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon /></div></div>
                <div className="metric-value">—</div>
                <div className="metric-note">Nessun dato ancora disponibile</div>
              </article>
            ))}
          </section>

          <div className="two-columns">
            <section>
              <div className="section-head"><h3>I miei percorsi</h3><button onClick={() => changeSection("Biblioteca")}>Vai alla Biblioteca <ArrowRight size={12} style={{ display: "inline", marginLeft: 3 }} /></button></div>
              <div className="panel">
                <div className="empty-state"><div className="empty-icon"><BookMarked /></div><strong>Il tuo percorso inizia qui</strong><p>Quando aggiungerai un percorso, lo troverai in questa sezione.</p></div>
              </div>
            </section>
            <section>
              <div className="section-head"><h3>Continua ad apprendere</h3><button onClick={() => changeSection("Studia")}>Apri Studio <ArrowRight size={12} style={{ display: "inline", marginLeft: 3 }} /></button></div>
              <div className="panel">
                <div className="empty-state"><div className="empty-icon"><FileText /></div><strong>Nessuna attività recente</strong><p>Le risorse aperte compariranno qui.</p></div>
              </div>
            </section>
          </div>

          <div className="section-head"><h3>Accesso rapido</h3><span style={{ color: "#aaa6b6", fontSize: 10 }}>I tuoi strumenti</span></div>
          <section className="quick-grid">
            {quickLinks.map(({ title, description, icon: Icon, section }) => (
              <button className="quick-card" key={title} onClick={() => changeSection(section)}>
                <div className="quick-icon"><Icon /></div><strong>{title}</strong><span>{description}</span>
              </button>
            ))}
          </section>

          <div className="section-head"><h3>Attività recenti</h3><button onClick={() => changeSection("Progressi")}>Visualizza progressi <ArrowRight size={12} style={{ display: "inline", marginLeft: 3 }} /></button></div>
          <section className="panel">
            <div className="empty-state"><div className="empty-icon"><Activity /></div><strong>Ancora nessuna attività</strong><p>Le tue sessioni e i tuoi risultati appariranno qui.</p></div>
          </section>
        </div>
      </section>

      {assistantOpen && (
        <aside className="ai-panel" aria-label="AI Tutor">
          <div className="ai-panel-head"><div style={{ display: "flex", alignItems: "center", gap: 9 }}><div className="metric-icon"><BrainCircuit /></div><strong>AI Tutor</strong></div><button className="icon-button" aria-label="Chiudi AI Tutor" onClick={() => setAssistantOpen(false)}><X /></button></div>
          <p>Il tuo assistente per comprendere concetti, organizzare lo studio e lavorare sulle risorse.</p>
          <input className="ai-input" placeholder="Scrivi la tua domanda..." disabled />
          <p className="ai-disclaimer">Anteprima interfaccia: l'assistente AI non è ancora collegato a un modello. L'integrazione verrà sviluppata in una fase successiva.</p>
        </aside>
      )}
    </main>
  );
}
