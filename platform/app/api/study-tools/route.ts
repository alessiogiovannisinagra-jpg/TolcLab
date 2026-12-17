import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TYPES = new Set(["agenda", "goal", "flashcard", "note", "exam", "session"]);
const STATUSES = new Set(["active", "completed", "archived"]);

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per usare il tuo spazio Studio." }, { status: 401 });
  const { data, error } = await supabase.from("study_tools_items")
    .select("id,item_type,title,content,due_at,status,created_at,updated_at")
    .eq("user_id", user.id)
    .neq("status", "archived")
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Non è stato possibile caricare gli strumenti di studio." }, { status: 503 });
  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per salvare le attività." }, { status: 401 });
  let body: { item_type?: string; title?: string; content?: Record<string, unknown>; due_at?: string | null };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  if (!body.item_type || !TYPES.has(body.item_type) || typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 180) {
    return NextResponse.json({ error: "Inserisci un titolo valido e una categoria." }, { status: 400 });
  }
  const dueAt = body.due_at ? new Date(body.due_at) : null;
  if (body.due_at && (!dueAt || Number.isNaN(dueAt.getTime()))) return NextResponse.json({ error: "La data non è valida." }, { status: 400 });
  const content = body.content && typeof body.content === "object" && !Array.isArray(body.content) ? body.content : {};
  const { data, error } = await supabase.from("study_tools_items").insert({
    user_id: user.id, item_type: body.item_type, title: body.title.trim(),
    content, due_at: dueAt?.toISOString() ?? null, status: "active",
  }).select("id,item_type,title,content,due_at,status,created_at,updated_at").single();
  if (error || !data) return NextResponse.json({ error: "Salvataggio non riuscito. Riprova." }, { status: 503 });
  if (body.item_type === "session") {
    const minutes = Number(content.minutes);
    await supabase.from("learning_activity_events").insert({
      user_id: user.id, event_type: "study_session", title: "Sessione di studio completata",
      metadata: { item_id: data.id, minutes: Number.isFinite(minutes) ? Math.max(0, Math.min(minutes, 600)) : 0 },
    });
  }
  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per aggiornare le attività." }, { status: 401 });
  let body: { id?: string; status?: string; title?: string; content?: Record<string, unknown>; due_at?: string | null };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  if (!body.id) return NextResponse.json({ error: "Elemento non specificato." }, { status: 400 });
  const update: Record<string, unknown> = {};
  if (typeof body.title === "string") {
    if (!body.title.trim() || body.title.trim().length > 180) return NextResponse.json({ error: "Titolo non valido." }, { status: 400 });
    update.title = body.title.trim();
  }
  if (body.status) {
    if (!STATUSES.has(body.status)) return NextResponse.json({ error: "Stato non valido." }, { status: 400 });
    update.status = body.status;
  }
  if (body.content && typeof body.content === "object" && !Array.isArray(body.content)) update.content = body.content;
  if (body.due_at !== undefined) {
    const dueAt = body.due_at ? new Date(body.due_at) : null;
    if (body.due_at && Number.isNaN(dueAt!.getTime())) return NextResponse.json({ error: "La data non è valida." }, { status: 400 });
    update.due_at = dueAt?.toISOString() ?? null;
  }
  update.updated_at = new Date().toISOString();
  const { data, error } = await supabase.from("study_tools_items").update(update)
    .eq("id", body.id).eq("user_id", user.id)
    .select("id,item_type,title,content,due_at,status,created_at,updated_at").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Elemento non trovato o non aggiornabile." }, { status: 404 });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per eliminare le attività." }, { status: 401 });
  let body: { id?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  if (!body.id) return NextResponse.json({ error: "Elemento non specificato." }, { status: 400 });
  const { error } = await supabase.from("study_tools_items").delete().eq("id", body.id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Eliminazione non riuscita." }, { status: 503 });
  return NextResponse.json({ success: true });
}
