import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
    mode?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const allowedRoles = new Set(["user", "assistant"]);
  const allowedModes = new Set(["learn", "practice", "check", "review"]);
  const mode = typeof body.mode === "string" && allowedModes.has(body.mode) ? body.mode : "learn";
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 16 ||
      !body.messages.every((m): m is ChatMessage =>
        !!m && typeof m === "object" && allowedRoles.has((m as ChatMessage).role) &&
        typeof (m as ChatMessage).content === "string" && (m as ChatMessage).content.length <= 5000
      )) {
    return NextResponse.json({ error: "La conversazione non è valida o è troppo lunga." }, { status: 400 });
  }

  let totalAttachmentBytes = 0;
  const validMessages = (body.messages as ChatMessage[]).map((message) => {
    const rawAttachments = Array.isArray(message.attachments) ? message.attachments : [];
    const validAttachments = rawAttachments.filter((file) =>
      !!file &&
      typeof file.name === "string" &&
      file.name.length <= 180 &&
      typeof file.mimeType === "string" &&
      allowedMimeTypes.has(file.mimeType) &&
      typeof file.data === "string" &&
      file.data.length > 0 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(file.data)
    );
    return { ...message, attachments: validAttachments };
  });

  for (const message of validMessages) {
    for (const file of message.attachments || []) {
      totalAttachmentBytes += Math.floor(file.data.length * 3 / 4);
      if (totalAttachmentBytes > maxAttachmentBytes) {
        return NextResponse.json({ error: "Gli allegati della richiesta superano il limite di 10 MB. Avvia una nuova sessione o rimuovi alcuni allegati." }, { status: 413 });
      }
    }
  }

  let learningContext = "";
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase.from("learning_profiles")
        .select("education_context, course_name, institution, academic_year, curriculum")
        .eq("user_id", user.id).maybeSingle();
      const { data: subjects } = await supabase.from("learning_profile_subjects")
        .select("subject_name, semester, cfu, status")
        .eq("user_id", user.id).order("subject_name").limit(80);
      const { data: studyItems } = await supabase.from("study_tools_items")
        .select("item_type,title,content,due_at,status,created_at")
        .eq("user_id", user.id).neq("status", "archived")
        .order("created_at", { ascending: false }).limit(40);
      if (profile || subjects?.length || studyItems?.length) {
        learningContext = [
          "PROFILO DIDATTICO PERSISTENTE DELLO STUDENTE (usa queste informazioni solo quando pertinenti):",
          profile?.institution ? "Istituzione: " + profile.institution : "",
          profile?.course_name ? "Corso: " + profile.course_name : "",
          profile?.academic_year ? "Anno accademico: " + profile.academic_year : "",
          profile?.curriculum ? "Curriculum: " + profile.curriculum : "",
          subjects?.length ? "Materie nel percorso: " + subjects.map((s) => s.subject_name + (s.status ? " [" + s.status + "]" : "") + (s.cfu ? " (" + s.cfu + " CFU)" : "")).join("; ") : "",
          studyItems?.some((item) => item.item_type === "agenda") ? "Impegni in agenda: " + studyItems.filter((item) => item.item_type === "agenda").slice(0, 8).map((item) => item.title + (item.due_at ? " (" + new Date(item.due_at).toLocaleString("it-IT") + ")" : "")).join("; ") : "",
          studyItems?.some((item) => item.item_type === "goal") ? "Obiettivi di studio: " + studyItems.filter((item) => item.item_type === "goal").slice(0, 8).map((item) => item.title + (item.status === "completed" ? " [completato]" : " [in corso]")).join("; ") : "",
          studyItems?.some((item) => item.item_type === "exam") ? "Esami registrati: " + studyItems.filter((item) => item.item_type === "exam").slice(0, 8).map((item) => item.title + (item.content?.grade ? " [voto " + item.content.grade + "/30]" : "")).join("; ") : "",
          studyItems?.some((item) => item.item_type === "note") ? "Quaderni/appunti disponibili: " + studyItems.filter((item) => item.item_type === "note").slice(0, 8).map((item) => item.title).join("; ") : "",
          studyItems?.some((item) => item.item_type === "session") ? "Sessioni di studio registrate: " + studyItems.filter((item) => item.item_type === "session").length : "",
          "Usa questi dati personali solo quando sono pertinenti alla richiesta. Non inventare progressi, voti o scadenze e non presumere che una materia sia stata studiata solo perché compare nel piano."
        ].filter(Boolean).join("\\n");
      }
    }
  } catch (error) {
    console.info("ATENA: profilo didattico non disponibile", error instanceof Error ? error.message : "unknown");
  }

  const modeInstructions: Record<string, string> = {
    learn: "MODALITÀ SPIEGAZIONE GUIDATA: parti dal livello effettivo dello studente, costruisci la spiegazione per passaggi, usa esempi e verifica periodicamente la comprensione. Non dare per scontati i prerequisiti.",
    practice: "MODALITÀ ESERCIZIO: guida lo studente un passaggio alla volta. Prima chiarisci dati e obiettivo, poi chiedi allo studente di proporre il passaggio successivo. Non anticipare tutta la soluzione, a meno che venga richiesta.",
    check: "MODALITÀ VERIFICA: proponi una domanda o un esercizio alla volta senza mostrare subito la soluzione. Dopo la risposta, valuta con precisione, spiega gli errori e individua il concetto da ripassare.",
    review: "MODALITÀ RIPASSO: organizza un ripasso attivo dei concetti affrontati, alterna domande brevi e collegamenti, concentrati sui punti che nella conversazione risultano meno chiari."
  };

  const instructions = [
    learningContext,
    modeInstructions[mode],
    "MEMORIA DELLA SESSIONE: considera l’intera cronologia disponibile, inclusi gli esercizi già affrontati e gli allegati presenti nei messaggi precedenti. Non chiedere di nuovo un documento già caricato se è ancora nel contesto. Richiama gli errori e i concetti poco chiari già emersi, collega le nuove spiegazioni a ciò che è stato studiato e adatta progressivamente il livello. Se la conversazione non contiene una difficoltà verificata, non inventarla.",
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
          contents: validMessages.map((m) => ({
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
