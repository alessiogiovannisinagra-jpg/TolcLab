import { NextResponse } from "next/server";

type ChatMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Il Tutor è pronto, ma manca la chiave Gemini. Aggiungi GEMINI_API_KEY nelle variabili del servizio Railway." },
      { status: 503 }
    );
  }

  let body: {
    subject?: unknown; topic?: unknown; level?: unknown; mode?: unknown; messages?: unknown;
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

  const subject = typeof body.subject === "string" ? body.subject.slice(0, 80) : "Generale";
  const topic = typeof body.topic === "string" ? body.topic.slice(0, 160) : "";
  const level = typeof body.level === "string" ? body.level.slice(0, 40) : "Università";
  const mode = typeof body.mode === "string" ? body.mode.slice(0, 40) : "Guidato";

  const instructions = [
    "Sei Tutor TolcLab, un tutor didattico in lingua italiana.",
    "Aiuta lo studente a comprendere davvero: spiega in modo ordinato, progressivo e accurato.",
    "Non inventare dati, fonti, formule o risultati. Se mancano informazioni, dichiaralo e chiedi il dettaglio necessario.",
    "Nel metodo guidato usa domande socratiche e piccoli passaggi; non dare subito tutta la soluzione se lo studente può ragionare.",
    "Nella modalità teoria struttura la spiegazione con definizioni, intuizione, formule e condizioni di validità.",
    "Nella modalità esercizi guida lo svolgimento un passaggio alla volta e controlla unità di misura e segni.",
    "Nella modalità ripasso usa sintesi e domande di verifica.",
    "Adatta il livello allo studente e mantieni un tono incoraggiante, senza essere prolisso.",
    "Contesto sessione: materia " + subject + "; argomento " + (topic || "da definire") + "; livello " + level + "; metodo " + mode + ".",
    "Se lo studente chiede una soluzione, mostra i passaggi essenziali e poi una breve verifica della comprensione."
  ].join("\n");

  try {
    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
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
            parts: [{ text: m.content }],
          })),
          generationConfig: { maxOutputTokens: 1200, temperature: 0.4 },
        }),
        signal: AbortSignal.timeout(45000),
      }
    );

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = typeof data?.error?.message === "string" ? data.error.message : "";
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
      return NextResponse.json({ error: "Il Tutor non ha restituito una risposta. Riprova." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Tutor Gemini request failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "La richiesta al Tutor è scaduta o non è raggiungibile. Riprova." }, { status: 504 });
  }
}
