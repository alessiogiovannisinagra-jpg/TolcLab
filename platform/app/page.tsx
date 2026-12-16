"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import LibraryWorkspace from "./components/library-workspace";
import PracticeWorkspace from "./components/practice-workspace";
import ProgressWorkspace from "./components/progress-workspace";
import StudyPlanWorkspace from "./components/study-plan-workspace";
import {
  Activity, ArrowRight, Bell, BookMarked, BookOpen, BrainCircuit, CalendarDays,
  CheckCircle2, Clock3, FileText, GraduationCap, LayoutDashboard, Library,
  Menu, Moon, Search, Settings2, Sparkles, Sun, Target, TrendingUp, X, Route, UserRound
} from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Il mio percorso", icon: Route },
  { label: "Biblioteca", icon: Library },
  { label: "Studia", icon: BookOpen },
  { label: "Esercitati", icon: Target },
  { label: "Progressi", icon: TrendingUp },
];

const sectionContent: Record<string, { eyebrow: string; title: string; description: string; cards: { title: string; description: string; icon: typeof Library }[] }> = {
  Biblioteca: {
    eyebrow: "KNOWLEDGE LIBRARY",
    title: "La tua Biblioteca",
    description: "Raccogli, organizza ed esplora le risorse che accompagnano il tuo apprendimento.",
    cards: [
      { title: "Catalogo", description: "Esplora materie, argomenti e risorse didattiche.", icon: Library },
      { title: "La mia raccolta", description: "Ritrova i materiali che hai salvato.", icon: BookMarked },
      { title: "Esplora con AI", description: "Scopri risorse e approfondimenti con l'assistente.", icon: BrainCircuit },
    ],
  },
  Studia: {
    eyebrow: "LEARNING WORKSPACE",
    title: "Il tuo spazio Studio",
    description: "Un ambiente per leggere, prendere appunti e approfondire i concetti.",
    cards: [
      { title: "Le mie sessioni", description: "Le sessioni di studio appariranno qui.", icon: Clock3 },
      { title: "Appunti", description: "Organizza le tue note e i tuoi materiali.", icon: FileText },
      { title: "AI contestuale", description: "Approfondisci gli argomenti mentre studi.", icon: BrainCircuit },
    ],
  },
  Esercitati: {
    eyebrow: "PRACTICE CENTER",
    title: "Allenati e verifica",
    description: "Metti alla prova la comprensione con esercizi, quiz e simulazioni.",
    cards: [
      { title: "Esercizi", description: "Esercitazioni per argomento e materia.", icon: Target },
      { title: "Quiz", description: "Verifica quello che hai imparato.", icon: CheckCircle2 },
      { title: "Simulazioni", description: "Sessioni complete e risultati riepilogativi.", icon: Activity },
    ],
  },
  Progressi: {
    eyebrow: "LEARNING INSIGHTS",
    title: "I tuoi progressi",
    description: "Osserva il tuo percorso nel tempo e individua le aree su cui concentrarti.",
    cards: [
      { title: "Attività", description: "Riepilogo delle attività completate.", icon: Activity },
      { title: "Tempo di studio", description: "Andamento delle sessioni di apprendimento.", icon: Clock3 },
      { title: "Competenze", description: "Evoluzione della preparazione per argomento.", icon: TrendingUp },
    ],
  },
  Impostazioni: {
    eyebrow: "PREFERENCES",
    title: "Impostazioni",
    description: "Personalizza l'esperienza TolcLab. Le preferenze account saranno disponibili con l'autenticazione.",
    cards: [
      { title: "Aspetto", description: "Scegli tra tema chiaro e tema scuro usando il selettore in alto.", icon: Sun },
      { title: "Account", description: "Gestione del profilo in attesa dell'integrazione auth.", icon: Settings2 },
      { title: "Notifiche", description: "Preferenze di notifica in una prossima versione.", icon: Bell },
    ],
  },
};

const learningGoalDescriptions: Record<string, string> = {
  admission: "preparare un test di ammissione",
  university: "preparare esami universitari",
  school: "studiare materie scolastiche",
  skills: "imparare nuove competenze",
  personal: "approfondire i tuoi interessi",
  organize: "organizzare il tuo studio",
};

const quickLinks = [
  { title: "Il mio percorso", description: "Collega il tuo piano di studi", icon: Route, section: "Il mio percorso" },
  { title: "Biblioteca", description: "Esplora le risorse didattiche", icon: Library, section: "Biblioteca" },
  { title: "Area Studio", description: "Organizza il tuo apprendimento", icon: BookOpen, section: "Studia" },
  { title: "Esercitazioni", description: "Mettiti alla prova", icon: Target, section: "Esercitati" },
  { title: "I tuoi progressi", description: "Monitora il tuo percorso", icon: Activity, section: "Progressi" },
];

export default function DashboardPage() {
  const [active, setActive] = useState("Overview");
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [learningGoal, setLearningGoal] = useState<string | null>(null);
  const [learningSubjects, setLearningSubjects] = useState<string[]>([]);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setAccountEmail(data.user?.email ?? null)).catch(() => setAccountEmail(null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccountEmail(session?.user?.email ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    fetch("/api/onboarding").then(async (response) => response.ok ? response.json() : null)
      .then((result) => {
        if (!result?.profile) return;
        setLearningGoal(result.profile.primary_goal ?? null);
        setLearningSubjects((result.subjects ?? []).map((item: { subject_name: string }) => item.subject_name));
      }).catch(() => undefined);
  }, []);

  const changeSection = (section: string) => {
    setActive(section);
    setMobileNavOpen(false);
  };

  const section = sectionContent[active];

  return (
    <main className={`dashboard-shell ${darkMode ? "dark-theme" : ""}`}>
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
          <button className="nav-item" onClick={() => router.push("/organizza")}><CalendarDays />Organizza studio</button>
          <button className={`nav-item ${active === "Impostazioni" ? "active" : ""}`} onClick={() => changeSection("Impostazioni")}><Settings2 />Impostazioni</button>
          <button className="nav-item" onClick={() => router.push("/atena")}><BrainCircuit />ATENA</button>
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
            <button className="icon-button" aria-label="Apri ATENA" onClick={() => router.push("/atena")}><BrainCircuit /></button>
            <button className="icon-button" aria-label={darkMode ? "Attiva tema chiaro" : "Attiva tema scuro"} onClick={() => setDarkMode(!darkMode)}>{darkMode ? <Sun /> : <Moon />}</button>
            <button className="icon-button" aria-label="Notifiche"><Bell /></button>
            {accountEmail ? (
              <button
                type="button"
                className="avatar"
                aria-label="Esci dall'account"
                title={accountEmail}
                disabled={authBusy}
                onClick={async () => {
                  setAuthBusy(true);
                  try {
                    const supabase = createClient();
                    await supabase.auth.signOut();
                    setAccountEmail(null);
                  } finally {
                    setAuthBusy(false);
                  }
                }}
              ><UserRound size={19} /></button>
            ) : (
              <Link className="avatar" href="/login" aria-label="Accedi o registrati" title="Accedi o registrati"><UserRound size={19} /></Link>
            )}
          </div>
        </header>

        {mobileNavOpen && (
          <div className="mobile-nav">
            {navigation.map(({ label, icon: Icon }) => <button key={label} className={`nav-item ${active === label ? "active" : ""}`} onClick={() => changeSection(label)}><Icon />{label}</button>)}
            <button className="nav-item" onClick={() => router.push("/organizza")}><CalendarDays />Organizza studio</button>
            <button className={`nav-item ${active === "Impostazioni" ? "active" : ""}`} onClick={() => changeSection("Impostazioni")}><Settings2 />Impostazioni</button>
          </div>
        )}

        <div className="content">
          {active === "Il mio percorso" ? (
            <StudyPlanWorkspace />
          ) : active === "Biblioteca" ? (
            <LibraryWorkspace />
          ) : active === "Overview" ? (
            <>
              <div className="page-heading">
                <div><div className="eyebrow">IL TUO LEARNING SPACE</div><h1>Bentornato su TolcLab</h1><p>{learningGoal ? `Il tuo obiettivo: ${learningGoalDescriptions[learningGoal] ?? "continuare il tuo percorso"}.` : "Il tuo spazio per imparare, organizzare e migliorare."}</p>{learningSubjects.length > 0 && <div className="dashboard-subject-tags">{learningSubjects.slice(0,5).map((subject) => <span key={subject}>{subject}</span>)}{learningSubjects.length > 5 && <span>+{learningSubjects.length - 5}</span>}</div>}</div>
                <div className="date-chip"><CalendarDays size={13} style={{ display: "inline", marginRight: 7, verticalAlign: "middle" }} />Il tuo percorso</div>
              </div>
              <section className="hero">
                <div className="hero-copy">
                  <div className="hero-kicker">Il tuo assistente intelligente · ATENA</div>
                  <h2>Studiare meglio inizia da qui.</h2>
                  <p>Un unico spazio per comprendere gli argomenti, organizzare le risorse e trasformare lo studio in un percorso concreto.</p>
                  <button className="hero-button" onClick={() => router.push("/atena")}><Sparkles size={14} /> Apri ATENA <ArrowRight size={13} /></button>
                </div>
                <div className="hero-orb"><BrainCircuit /></div>
              </section>
              <div className="two-columns">
                <section><div className="section-head"><h3>I miei percorsi</h3><button onClick={() => changeSection("Il mio percorso")}>Gestisci percorso <ArrowRight size={12} style={{ display: "inline", marginLeft: 3 }} /></button></div><div className="panel"><div className="empty-state"><div className="empty-icon"><BookMarked /></div><strong>Il tuo percorso inizia qui</strong><p>Importa il tuo piano di studi e organizza le materie da qui.</p></div></div></section>
                <section><div className="section-head"><h3>Continua ad apprendere</h3><button onClick={() => changeSection("Studia")}>Apri Studio <ArrowRight size={12} style={{ display: "inline", marginLeft: 3 }} /></button></div><div className="panel"><div className="empty-state"><div className="empty-icon"><FileText /></div><strong>Nessuna attività recente</strong><p>Le risorse aperte compariranno qui.</p></div></div></section>
              </div>
              <div className="section-head"><h3>Accesso rapido</h3><span className="subtle-note">I tuoi strumenti</span></div>
              <section className="quick-grid">{quickLinks.map(({ title, description, icon: Icon, section }) => <button className="quick-card" key={title} onClick={() => changeSection(section)}><div className="quick-icon"><Icon /></div><strong>{title}</strong><span>{description}</span></button>)}</section>
              <div className="section-head"><h3>Attività recenti</h3><button onClick={() => changeSection("Progressi")}>Visualizza progressi <ArrowRight size={12} style={{ display: "inline", marginLeft: 3 }} /></button></div>
              <section className="panel"><div className="empty-state"><div className="empty-icon"><Activity /></div><strong>Ancora nessuna attività</strong><p>Le tue sessioni e i tuoi risultati appariranno qui.</p></div></section>
            </>
          ) : active === "Esercitati" ? (
            <PracticeWorkspace />
          ) : active === "Progressi" ? (
            <ProgressWorkspace />
          ) : section ? (
            <>
              <div className="page-heading"><div><div className="eyebrow">{section.eyebrow}</div><h1>{section.title}</h1><p>{section.description}</p></div><div className="date-chip">TolcLab Workspace</div></div>
              <section className="section-intro">
                <div className="section-intro-icon"><Sparkles /></div>
                <div><strong>Un ambiente costruito intorno al tuo apprendimento</strong><p>Questa sezione è impostata nella nuova architettura. I contenuti e i dati verranno collegati progressivamente.</p></div>
              </section>
              <section className="feature-grid">
                {section.cards.map(({ title, description, icon: Icon }) => <article className="feature-card" key={title}><div className="quick-icon"><Icon /></div><h3>{title}</h3><p>{description}</p><span className="coming-soon">Struttura in preparazione</span></article>)}
              </section>
              <section className="panel section-empty"><div className="empty-state"><div className="empty-icon"><BookOpen /></div><strong>Qui troverai il tuo spazio {active.toLowerCase()}</strong><p>Non ci sono ancora contenuti collegati. La struttura è pronta per il prossimo sviluppo.</p></div></section>
            </>
          ) : null}
        </div>
      </section>

    </main>
  );
}
