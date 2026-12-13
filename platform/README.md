# TolcLab Platform — Dashboard v1

Nuova applicazione TolcLab isolata nella cartella `platform/`. Il progetto legacy nella root del repository rimane intatto.

## Stack
- Next.js
- React
- TypeScript
- Tailwind CSS 4
- lucide-react

## Avvio locale
Dalla cartella `platform/`:

```bash
npm install
npm run dev
```

Aprire http://localhost:3000.

## Stato della versione
La Dashboard v1 contiene:
- navigazione responsive;
- overview con metriche vuote (nessun dato inventato);
- workspace Biblioteca dedicato con Catalogo, La mia raccolta ed Esplora con AI;
- ricerca e filtro per tipologia predisposti per il catalogo;
- accesso rapido a Studio, Esercitazioni e Progressi;
- pannello AI Tutor dimostrativo;
- stati vuoti per percorsi, attività e progressi.

## Non ancora integrato
Autenticazione, database, API, contenuti didattici reali, motore AI, upload e persistenza delle preferenze. La Biblioteca contiene al momento stati di preparazione e non presenta risorse fittizie. Le metriche mostrano un placeholder fino all'integrazione delle API.

La UI è una base di prodotto da validare e iterare: non rappresenta ancora una piattaforma pronta per la produzione.
