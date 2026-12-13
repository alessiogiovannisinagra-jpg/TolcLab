import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type MessageInput = { role?: unknown; content?: unknown; attachments?: unknown[] };
type Body = { id?: unknown; mode?: unknown; messages?: MessageInput[] };

function safeMessages(input: MessageInput[]) {
  return input.slice(-40).map((message) => ({
    role: message.role === "assistant" ? "assistant" : "user",
    content: typeof message.content === "string" ? message.content.slice(0, 20000) : "",
    attachments: Array.isArray(message.attachments) ? message.attachments.slice(0, 4).map((file) => ({
      name: typeof (file as {name?:unknown}).name === "string" ? String((file as {name:string}).name).slice(0,180) : "Allegato",
      mimeType: typeof (file as {mimeType?:unknown}).mimeType === "string" ? String((file as {mimeType:string}).mimeType).slice(0,100) : "application/octet-stream",
    })) : [],
  })).filter((message) => message.content || message.attachments.length);
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per visualizzare le chat salvate." }, { status: 401 });
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (id) {
    const { data, error } = await supabase.from("tutor_conversations").select("id,title,mode,messages,created_at,updated_at").eq("id", id).maybeSingle();
    if (error) return NextResponse.json({ error: "Cronologia non disponibile." }, { status: 503 });
    if (!data) return NextResponse.json({ error: "Conversazione non trovata." }, { status: 404 });
    return NextResponse.json({ conversation: data });
  }
  const { data, error } = await supabase.from("tutor_conversations")
    .select("id,title,mode,created_at,updated_at").order("updated_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ error: "Cronologia non disponibile." }, { status: 503 });
  return NextResponse.json({ conversations: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per salvare le conversazioni." }, { status: 401 });
  let body: Body;
  try { body = await request.json() as Body; }
  catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  if (!Array.isArray(body.messages) || body.messages.length > 100) return NextResponse.json({ error: "Messaggi non validi." }, { status: 400 });
  const messages = safeMessages(body.messages);
  if (!messages.length) return NextResponse.json({ error: "La conversazione è vuota." }, { status: 400 });
  const firstUser = messages.find((item) => item.role === "user")?.content ?? "Nuova conversazione";
  const title = firstUser.replace(/\s+/g, " ").trim().slice(0, 72) || "Nuova conversazione";
  const mode = ["learn","practice","check","review"].includes(String(body.mode)) ? String(body.mode) : "learn";
  const payload = { title, mode, messages, updated_at: new Date().toISOString() };
  const id = typeof body.id === "string" ? body.id : null;
  const query = id
    ? supabase.from("tutor_conversations").update(payload).eq("id", id).select("id").single()
    : supabase.from("tutor_conversations").insert({ ...payload, user_id: user.id }).select("id").single();
  const { data, error } = await query;
  if (error || !data) return NextResponse.json({ error: "Non è stato possibile salvare la conversazione." }, { status: 503 });
  if (!id) {
    await supabase.from("learning_activity_events").insert({
      user_id: user.id, event_type: "tutor_message", title: "Conversazione ATENA avviata",
      metadata: { conversation_id: data.id },
    });
  }
  return NextResponse.json({ success: true, id: data.id });
}
