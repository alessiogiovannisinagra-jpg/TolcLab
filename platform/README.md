# TolcLab Platform

Nuova applicazione TolcLab nella cartella `platform/`. Il progetto legacy nella root del repository rimane intatto.

## Stack
- Next.js
- React
- TypeScript
- Tailwind CSS 4
- Supabase Auth + Postgres
- lucide-react

## Avvio locale
Dalla cartella `platform/`:

```bash
npm install
npm run dev
```

Aprire http://localhost:3000.

## Aree principali
- Dashboard con panoramica del percorso e accessi rapidi.
- Il mio percorso: ricerca, verifica e gestione delle materie del corso.
- Area Studio: agenda, obiettivi, quaderno digitale, argomenti da ripassare e registrazione delle sessioni.
- Biblioteca: catalogo, raccolta personale e risorse salvate.
- Esercitazioni: accesso al workspace di pratica.
- Progressi: stato delle materie, attività recenti e tempo di studio registrato.
- ATENA: assistente didattico.

## Persistenza e sicurezza
Gli strumenti personali usano la tabella `study_tools_items`; le attività e le sessioni aggiornano `learning_activity_events`. Le API richiedono una sessione Supabase autenticata e le query sono sempre limitate all'utente corrente. Le policy RLS già presenti restano il livello di protezione del database.

La Biblioteca conserva collegamenti e risorse salvate. Il caricamento di file e l'analisi automatica degli errori delle simulazioni richiedono integrazioni dedicate: la sezione “Da ripassare” permette già allo studente di segnalare manualmente gli argomenti da consolidare, senza fingere un'analisi automatica non ancora collegata ai risultati delle prove.

Le tabelle legacy `utenti`, `user_history` e i contenuti originali TOLC non vengono modificati da questa implementazione.
