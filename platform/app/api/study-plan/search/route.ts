import { NextResponse } from "next/server";

type GeminiPart = { text?: string };
type GroundingChunk = { web?: { uri?: string; title?: string } };

function cleanJson(value: string) {
  return value.trim().replace(/^\u0060\u0060\u0060(?:json)?\s*/i, "").replace(/\s*\u0060\u0060\u0060$/, "");
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Il servizio di ricerca non è configurato." }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }

  const institution = typeof body.institution === "string" ? body.institution.trim().slice(0, 160) : "";
  const course = typeof body.course === "string" ? body.course.trim().slice(0, 160) : "";
  const year = typeof body.year === "string" ? body.year.trim().slice(0, 20) : "";
  const curriculum = typeof body.curriculum === "string" ? body.curriculum.trim().slice(0, 120) : "";

  if (!institution || !course || !year) {
    return NextResponse.json({ error: "Indica istituzione, corso e anno accademico." }, { status: 400 });
  }

  const prompt = [
    "Sei il motore di ricerca dei piani di studio di TolcLab.",
    "Cerca sul web il piano di studi ufficiale dell'istituzione e del corso indicati, per l'anno accademico richiesto.",
    "Dai priorità assoluta a pagine e PDF pubblicati dall'istituzione stessa. Non usare blog, forum o aggregatori come prova del piano ufficiale.",
    "Non dedurre le materie da piani di altri anni, corsi simili o conoscenza generale. Se non trovi una fonte ufficiale sufficientemente precisa, restituisci found=false e subjects=[] e spiega il motivo in note.",
    "Se trovi più curricula, usa quello richiesto; se non è specificato e la scelta cambia le materie, restituisci found=false e chiedi di precisarlo.",
    "Estrai soltanto gli insegnamenti chiaramente presenti nel piano. Per ogni insegnamento restituisci name, semester, cfu e code quando disponibili; usa null quando il dato non compare.",
    "Restituisci esclusivamente JSON valido con questa forma: {found:boolean,institution:string,course:string,note:string,subjects:[{name:string,semester:string|null,cfu:number|null,code:string|null}]}",
    "Dati richiesti:",
    "Istituzione: " + institution,
    "Corso: " + course,
    "Anno accademico: " + year,
    "Curriculum: " + (curriculum || "non specificato"),
  ].join("\n");

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 3500, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(60000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("Study plan search Gemini error:", upstream.status, data?.error?.status || "unknown");
      if (upstream.status === 429) return NextResponse.json({ error: "La quota Gemini è momentaneamente esaurita. Attendi prima di riprovare." }, { status: 429 });
      return NextResponse.json({ error: "La ricerca web Gemini non è disponibile. Riprova più tardi." }, { status: 502 });
    }

    const candidate = data?.candidates?.[0];
    const text = Array.isArray(candidate?.content?.parts)
      ? (candidate.content.parts as GeminiPart[]).map((part) => part.text ?? "").join("").trim()
      : "";
    if (!text) return NextResponse.json({ error: "La ricerca non ha restituito un piano leggibile." }, { status: 502 });

    let parsed: { found?: boolean; institution?: string; course?: string; note?: string; subjects?: Array<{ name?: string; semester?: string | null; cfu?: number | null; code?: string | null }> };
    try { parsed = JSON.parse(cleanJson(text)); } catch {
      return NextResponse.json({ error: "Il risultato della ricerca non è leggibile. Prova a specificare meglio il corso." }, { status: 502 });
    }

    const subjects = Array.isArray(parsed.subjects)
      ? parsed.subjects.filter((item) => typeof item.name === "string" && item.name.trim())
        .slice(0, 100).map((item) => ({
          name: item.name!.trim().slice(0, 140),
          semester: typeof item.semester === "string" ? item.semester.slice(0, 60) : null,
          cfu: typeof item.cfu === "number" && Number.isFinite(item.cfu) ? item.cfu : null,
          code: typeof item.code === "string" ? item.code.slice(0, 40) : null,
        }))
      : [];

    const chunks = candidate?.groundingMetadata?.groundingChunks;
    const sources: { title: string; url: string }[] = Array.isArray(chunks)
      ? (chunks as GroundingChunk[]).flatMap((chunk) => {
          const uri = chunk.web?.uri;
          if (!uri || !/^https:\/\//i.test(uri)) return [];
          return [{ title: (chunk.web?.title || new URL(uri).hostname).slice(0, 180), url: uri }];
        }).filter((source, index, list) => list.findIndex((item) => item.url === source.url) === index).slice(0, 8)
      : [];
    const searchQueries = candidate?.groundingMetadata?.webSearchQueries;
    const verified = Boolean(parsed.found && subjects.length && sources.length);
    return NextResponse.json({
      plan: { institution: parsed.institution || institution, course: parsed.course || course, subjects, note: parsed.note || "" },
      sources,
      searchQueries: Array.isArray(searchQueries) ? searchQueries.filter((item: unknown) => typeof item === "string").slice(0, 6) : [],
      verified,
    });
  } catch (error) {
    console.error("Study plan search failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "La ricerca è scaduta o non è raggiungibile. Riprova." }, { status: 504 });
  }
}
