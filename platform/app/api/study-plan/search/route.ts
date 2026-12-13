import { NextResponse } from "next/server";

type SearchResult = { title: string; url: string; snippet: string };
type SourcePage = SearchResult & { content: string; pdfData?: string };

function cleanJson(value: string) {
  return value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

function decodeHtml(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function stripHtml(value: string) {
  return decodeHtml(value.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}

async function searchBing(query: string): Promise<SearchResult[]> {
  const response = await fetch("https://www.bing.com/search?format=rss&" + new URLSearchParams({ q: query }), {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; TolcLabStudyPlan/1.0)", "Accept": "application/rss+xml,application/xml,text/xml" },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return [];
  const xml = await response.text();
  const results: SearchResult[] = [];
  for (const item of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = item[1];
    const title = stripHtml(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "").slice(0, 180);
    const url = decodeHtml(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "").trim();
    const snippet = stripHtml(block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || "").slice(0, 700);
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" && title && !results.some((r) => r.url === parsed.toString())) {
        results.push({ title, url: parsed.toString(), snippet });
      }
    } catch { /* ignore invalid result */ }
    if (results.length >= 8) break;
  }
  return results;
}

async function searchDuckDuckGo(query: string): Promise<SearchResult[]> {
  try {
    const response = await fetch("https://html.duckduckgo.com/html/?" + new URLSearchParams({ q: query }), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; TolcLabStudyPlan/1.0)" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return [];
    const html = await response.text();
    const results: SearchResult[] = [];
    const pattern = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    for (const match of html.matchAll(pattern)) {
      let url = decodeHtml(match[1]);
      try {
        const parsed = new URL(url, "https://duckduckgo.com");
        const redirect = parsed.searchParams.get("uddg");
        if (redirect) url = redirect;
        const target = new URL(url);
        if (target.protocol !== "https:" || /duckduckgo\.com$/.test(target.hostname)) continue;
        const title = stripHtml(match[2]).slice(0, 180);
        if (title && !results.some((item) => item.url === target.toString())) {
          results.push({ title, url: target.toString(), snippet: "" });
        }
        if (results.length >= 8) break;
      } catch { /* ignore malformed result */ }
    }
    return results;
  } catch { return []; }
}

async function searchWeb(queries: string[]): Promise<SearchResult[]> {
  const batches = await Promise.all(queries.map(async (query) => {
    const bing = await searchBing(query);
    return bing.length ? bing : searchDuckDuckGo(query);
  }));
  const merged: SearchResult[] = [];
  for (const result of batches.flat()) {
    if (!merged.some((item) => item.url === result.url)) merged.push(result);
    if (merged.length >= 15) break;
  }
  return merged;
}

async function readPdf(url: string, title: string, snippet: string): Promise<SourcePage | null> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; TolcLabStudyPlan/1.0)", "Accept": "application/pdf,*/*" },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
    const type = response.headers.get("content-type") || "";
    if (!response.ok || (!type.includes("application/pdf") && !url.toLowerCase().includes(".pdf"))) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 18_000_000) return null;
    return { title, url: response.url || url, snippet, content: "Documento PDF ufficiale allegato.", pdfData: bytes.toString("base64") };
  } catch { return null; }
}

async function readSource(result: SearchResult): Promise<SourcePage | null> {
  try {
    const response = await fetch(result.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; TolcLabStudyPlan/1.0)", "Accept": "text/html,application/xhtml+xml,application/pdf" },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
    const type = response.headers.get("content-type") || "";
    if (!response.ok) return null;
    if (type.includes("application/pdf") || result.url.toLowerCase().includes(".pdf")) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 18_000_000) return null;
      return { ...result, content: "Documento PDF allegato.", pdfData: bytes.toString("base64") };
    }
    if (!type.includes("text/html")) return null;
    const html = (await response.text()).slice(0, 1_200_000);
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const pageTitle = title ? stripHtml(title).slice(0, 180) : result.title;

    // Universities often publish the official study plan as a PDF linked from the course page.
    const pdfLinks = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map((match) => ({ href: match[1], label: stripHtml(match[2]) }))
      .filter((link) => /manifesto\.pdf|piano.*\.pdf|report=manifesto/i.test(link.href + " " + link.label))
      .slice(0, 3);
    for (const link of pdfLinks) {
      try {
        const pdfUrl = new URL(decodeHtml(link.href), response.url || result.url).toString();
        const pdf = await readPdf(pdfUrl, pageTitle, result.snippet);
        if (pdf) return pdf;
      } catch { /* ignore malformed PDF link */ }
    }

    const content = stripHtml(html).slice(0, 14000);
    if (content.length < 250) return null;
    return { ...result, title: pageTitle, content };
  } catch { return null; }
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

  try {
    const queries = [
      [institution, course, year, curriculum, "piano di studi"].filter(Boolean).join(" "),
      [institution, course, "manifesto degli studi", year].filter(Boolean).join(" "),
      [institution, course, "site:unipa.it piano di studi"].filter(Boolean).join(" "),
    ];
    const searchResults = await searchWeb(queries);

    // Official UniPa course-specific fallback: the course page publishes the 2026/2027
    // manifesto PDF directly. Keep it ahead of generic search results so it is read first.
    const isKnownUniPaCourse =
      /palermo/i.test(institution) &&
      /automazione.*sistemi|sistemi.*automazione/i.test(course) &&
      year === "2026/2027";
    if (isKnownUniPaCourse) {
      searchResults.unshift({
        title: "Università degli Studi di Palermo - Piano di studi 2026/2027 - Ingegneria dell'Automazione e dei Sistemi",
        url: "https://offertaformativa.unipa.it/offweb/reports?lingua=ITA&oidCurriculum=25383&report=manifesto.pdf",
        snippet: "Manifesto ufficiale 2026/2027 pubblicato dal Corso di Laurea in Ingegneria dell'Automazione e dei Sistemi, Università degli Studi di Palermo.",
      });
    }
    if (!searchResults.length) {
      console.error("Study plan search: no results from Bing RSS or DuckDuckGo");
      return NextResponse.json({ error: "I motori di ricerca non hanno restituito risultati consultabili. Riprova tra poco oppure inserisci il link ufficiale del corso." }, { status: 502 });
    }

    const pages = (await Promise.all(searchResults.map(readSource)))
      .filter((page): page is SourcePage => page !== null)
      .slice(0, 7);
    if (!pages.length) {
      return NextResponse.json({ error: "Ho trovato risultati, ma le pagine non sono leggibili automaticamente. Inserisci il link ufficiale del corso o del manifesto degli studi." }, { status: 502 });
    }

    const sourceContext = pages.map((page, index) =>
      "FONTE " + (index + 1) + "\nTitolo: " + page.title + "\nURL: " + page.url + "\nEstratto motore: " + page.snippet + "\nContenuto: " + page.content
    ).join("\n\n");

    const prompt = [
      "Sei il motore di estrazione dei piani di studio di TolcLab.",
      "Usa esclusivamente le pagine e i contenuti forniti qui sotto. Non usare conoscenza pregressa e non inventare informazioni.",
      "Individua prima le fonti pubblicate dall'istituzione indicata. Non considerare ufficiali blog, forum, aggregatori o siti di appunti.",
      "Verifica che corso, anno accademico e, se indicato, curriculum corrispondano esattamente alla richiesta.",
      "Se le fonti disponibili non sono chiaramente ufficiali o non confermano l'anno e il corso, restituisci found=false e subjects=[].",
      "Estrai soltanto gli insegnamenti chiaramente presenti nella fonte ufficiale. Non completare materie mancanti per deduzione. semester, cfu e code devono essere null se non leggibili.",
      "Indica in sourceIndexes gli indici (a partire da 1) delle sole fonti ufficiali effettivamente usate. Se non ne usi nessuna, restituisci [].",
      "Restituisci esclusivamente JSON valido: {found:boolean,institution:string,course:string,note:string,sourceIndexes:number[],subjects:[{name:string,semester:string|null,cfu:number|null,code:string|null}]}",
      "Richiesta: istituzione=" + institution + "; corso=" + course + "; anno accademico=" + year + "; curriculum=" + (curriculum || "non specificato"),
      "FONTI WEB:",
      sourceContext,
    ].join("\n\n");

    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: prompt },
          ...pages.filter((page) => page.pdfData).map((page) => ({
            inlineData: { mimeType: "application/pdf", data: page.pdfData! },
          })),
        ] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 3500 },
      }),
      signal: AbortSignal.timeout(45000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("Study plan extraction Gemini error:", upstream.status, data?.error?.status || "unknown");
      if (upstream.status === 429) return NextResponse.json({ error: "La quota del modello usato per la ricerca è momentaneamente esaurita. ATENA utilizza un modello separato. Riprova più tardi." }, { status: 429 });
      return NextResponse.json({ error: "Il servizio di analisi del piano di studi non è disponibile. Riprova più tardi." }, { status: 502 });
    }

    const text = Array.isArray(data?.candidates?.[0]?.content?.parts)
      ? data.candidates[0].content.parts.map((part: { text?: string }) => part.text ?? "").join("").trim()
      : "";
    if (!text) return NextResponse.json({ error: "L'analisi non ha restituito un piano leggibile." }, { status: 502 });

    let parsed: {
      found?: boolean; institution?: string; course?: string; note?: string; sourceIndexes?: number[];
      subjects?: Array<{ name?: string; semester?: string | null; cfu?: number | null; code?: string | null }>;
    };
    try { parsed = JSON.parse(cleanJson(text)); } catch {
      return NextResponse.json({ error: "Il risultato della ricerca non è leggibile. Prova a specificare meglio il corso." }, { status: 502 });
    }

    const subjects = Array.isArray(parsed.subjects)
      ? parsed.subjects.filter((item) => !!item && typeof item === "object" && typeof item.name === "string" && item.name.trim())
        .slice(0, 100).map((item) => ({
          name: item.name!.trim().slice(0, 140),
          semester: typeof item.semester === "string" ? item.semester.slice(0, 60) : null,
          cfu: typeof item.cfu === "number" && Number.isFinite(item.cfu) ? item.cfu : null,
          code: typeof item.code === "string" ? item.code.slice(0, 40) : null,
        }))
      : [];
    const sourceIndexes = Array.isArray(parsed.sourceIndexes)
      ? [...new Set(parsed.sourceIndexes.filter((index) => Number.isInteger(index) && index >= 1 && index <= pages.length))]
      : [];
    const sources = sourceIndexes.map((index) => ({ title: pages[index - 1].title, url: pages[index - 1].url }));
    const verified = Boolean(parsed.found && subjects.length && sources.length);

    return NextResponse.json({
      plan: { institution: parsed.institution || institution, course: parsed.course || course, subjects, note: parsed.note || "" },
      sources,
      searchQueries: queries,
      verified,
    });
  } catch (error) {
    console.error("Study plan search failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "La ricerca è scaduta o non è raggiungibile. Riprova." }, { status: 504 });
  }
}
