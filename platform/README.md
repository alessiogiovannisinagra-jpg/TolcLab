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
- accesso rapido a Biblioteca, Studio, Esercitazioni e Progressi;
- pannello AI Tutor dimostrativo;
- stati vuoti per percorsi, attività e progressi.

## Non ancora integrato
Autenticazione, database, API, contenuti didattici, dati reali, motore AI e persistenza delle preferenze. Le metriche mostrano un placeholder fino all'integrazione delle API.

La UI è una base di prodotto da validare e iterare: non rappresenta ancora una piattaforma pronta per la produzione.
