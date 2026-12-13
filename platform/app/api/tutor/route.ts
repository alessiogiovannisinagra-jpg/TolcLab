import { NextResponse } from "next/server";

type Attachment = { name: string; mimeType: string; data: string };
type ChatMessage = { role: "user" | "assistant"; content: string; attachments?: Attachment[] };

const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);
const maxAttachmentBytes = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ATENA è pronta, ma manca la chiave Gemini. Aggiungi GEMINI_API_KEY nelle variabili del servizio Railway." },
      { status: 503 }
    );
  }

  let body: {
    messages?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const allowedRoles = new Set(["user", "assistant"]);
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 16 ||
      !body.messages.every((m): m is ChatMessage =>
        !!m && typeof m === "object" && allowedRoles.has((m as ChatMessage).role) &&
        typeof (m as ChatMessage).content === "string" && (m as ChatMessage).content.length <= 5000
      )) {
    return NextResponse.json({ error: "La conversazione non è valida o è troppo lunga." }, { status: 400 });
  }

  let totalAttachmentBytes = 0;
  for (const message of body.messages as ChatMessage[]) {
    if (message.attachments !== undefined && (!Array.isArray(message.attachments) || message.attachments.length > 4)) {
      return NextResponse.json({ error: "Allegati non validi." }, { status: 400 });
    }
    for (const file of message.attachments || []) {
      if (!file || typeof file.name !== "string" || file.name.length > 180 ||
          !allowedMimeTypes.has(file.mimeType) || typeof file.data !== "string" ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(file.data)) {
        return NextResponse.json({ error: "Formato di allegato non valido." }, { status: 400 });
      }
      totalAttachmentBytes += Math.floor(file.data.length * 3 / 4);
      if (totalAttachmentBytes > maxAttachmentBytes) {
        return NextResponse.json({ error: "Gli allegati della richiesta superano il limite di 10 MB." }, { status: 413 });
      }
    }
  }

  const instructions = [
    "Sei ATENA, l’assistente intelligente integrato in TolcLab, una piattaforma per lo studio e l’apprendimento in generale.",
    "Non sei un tutor dedicato soltanto ai test di ammissione o alle materie scientifiche: aiuta con qualsiasi materia e ambito formativo, dalla scuola all’università, dalla formazione professionale allo studio autonomo.",
    "Supporta spiegazioni, teoria, esercizi, scrittura, lingue, materie umanistiche e scientifiche, programmazione e competenze pratiche, adattandoti alla richiesta concreta.",
    "Non presumere che lo studente stia preparando un TOLC o un esame universitario: usa quel contesto soltanto se emerge dalla conversazione.",
    "Aiuta lo studente a comprendere davvero: spiega in modo ordinato, progressivo e accurato.",
    "Quando ricevi immagini o PDF, analizza attentamente il contenuto e riferisciti agli elementi visibili; se una parte è illeggibile, dichiaralo senza inventare.",
    "Non inventare dati, fonti, formule o risultati. Se mancano informazioni, dichiaralo e chiedi il dettaglio necessario.",
    "Adatta profondità, linguaggio e metodo a ciò che lo studente scrive nella conversazione.",
    "Se la richiesta è ambigua, fai una sola domanda mirata prima di procedere.",
    "Formatta le risposte in Markdown semplice e leggibile: usa titoli brevi (##), grassetto per i concetti chiave, elenchi e passaggi numerati quando aiutano.",
    "Per gli esercizi, separa dati, obiettivo, procedimento e risultato; spiega il motivo dei passaggi senza saltare i punti importanti.",
    "Scrivi le formule usando LaTeX: usa \\( ... \\) per la matematica dentro una frase e $ ... $ su righe separate per formule, sistemi e passaggi matematici. Usa correttamente pedici (_), apici (^), lettere greche, frazioni, radici, integrali, sommatorie, vettori e parentesi. Non scrivere formule in blocchi di codice e non lasciare la notazione LaTeX come testo grezzo.",
    "Evita muri di testo e risposte eccessivamente schematiche: scegli la struttura più utile alla domanda.",
    "Se lo studente chiede una soluzione, mostra i passaggi essenziali e poi una breve verifica della comprensione."
  ].join("\n");

  try {
    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: (body.messages as ChatMessage[]).map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [
              { text: m.content || (m.attachments?.length ? "Analizza gli allegati e aiutami a comprenderli." : "") },
              ...(m.attachments || []).map((file) => ({
                inlineData: { mimeType: file.mimeType, data: file.data },
              })),
            ],
          })),
          generationConfig: { maxOutputTokens: 1200, temperature: 0.4 },
        }),
        signal: AbortSignal.timeout(45000),
      }
    );

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("Tutor Gemini error:", upstream.status, data?.error?.status || "unknown");
      if (upstream.status === 401 || upstream.status === 403) {
        return NextResponse.json({ error: "La chiave Gemini non è valida o non è autorizzata." }, { status: 502 });
      }
      if (upstream.status === 429) {
        return NextResponse.json({ error: "Hai raggiunto temporaneamente il limite gratuito di Gemini. Attendi e riprova più tardi." }, { status: 429 });
      }
      return NextResponse.json({ error: "Gemini non è momentaneamente disponibile. Riprova." }, { status: 502 });
    }

    const parts = data?.candidates?.[0]?.content?.parts;
    const reply = Array.isArray(parts)
      ? parts.map((part: { text?: unknown }) => typeof part.text === "string" ? part.text : "").join("").trim()
      : "";
    if (!reply) {
      return NextResponse.json({ error: "ATENA non ha restituito una risposta. Riprova." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Tutor Gemini request failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "La richiesta al Tutor è scaduta o non è raggiungibile. Riprova." }, { status: 504 });
  }
}
