import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TYPES = new Set(["agenda", "goal", "flashcard", "note", "exam", "session"]);
const STATUSES = new Set(["active", "completed", "archived"]);

async function authenticatedClient() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null };
  return { supabase, user };
}

export async function GET() {
  const { supabase, user } = await authenticatedClient();
  if (!user) return NextResponse.json({ error: "Accedi per salvare e consultare i tuoi dati." }, { status: 401 });
  const { data, error } = await supabase.from("study_tools_items")
    .select("id,item_type,title,content,due_at,status,created_at,updated_at")
    .eq("user_id", user.id)
    .neq("status", "archived")
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Impossibile caricare lo spazio Studio." }, { status: 503 });
  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await authenticatedClient();
  if (!user) return NextResponse.json({ error: "Accedi per salvare i tuoi dati." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || !TYPES.has(body.item_type) || typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "Dati non validi." }, { status: 400 });
  }
  const { data, error } = await supabase.from("study_tools_items").insert({
    user_id: user.id,
    item_type: body.item_type,
    title: body.title.trim().slice(0, 180),
    content: body.content && typeof body.content === "object" && !Array.isArray(body.content) ? body.content : {},
    due_at: body.due_at || null,
    status: body.status && STATUSES.has(body.status) ? body.status : "active",
  }).select("id,item_type,title,content,due_at,status,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "Non è stato possibile salvare l'elemento." }, { status: 503 });
  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await authenticatedClient();
  if (!user) return NextResponse.json({ error: "Accedi per modificare i tuoi dati." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body?.id || typeof body.id !== "string") return NextResponse.json({ error: "Elemento non valido." }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 180);
  if (body.content && typeof body.content === "object" && !Array.isArray(body.content)) patch.content = body.content;
  if (body.due_at === null || typeof body.due_at === "string") patch.due_at = body.due_at;
  if (typeof body.status === "string" && STATUSES.has(body.status)) patch.status = body.status;
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Nessuna modifica valida." }, { status: 400 });
  const { data, error } = await supabase.from("study_tools_items").update(patch).eq("id", body.id).eq("user_id", user.id)
    .select("id,item_type,title,content,due_at,status,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "Impossibile aggiornare l'elemento." }, { status: 503 });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: NextRequest) {
  const { supabase, user } = await authenticatedClient();
  if (!user) return NextResponse.json({ error: "Accedi per modificare i tuoi dati." }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Elemento non valido." }, { status: 400 });
  const { error } = await supabase.from("study_tools_items").delete().eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Impossibile eliminare l'elemento." }, { status: 503 });
  return NextResponse.json({ success: true });
}