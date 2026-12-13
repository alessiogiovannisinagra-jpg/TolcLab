import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per visualizzare la tua raccolta." }, { status: 401 });
  const { data, error } = await supabase.from("library_bookmarks")
    .select("id,title,url,resource_type,notes,created_at").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Raccolta non disponibile." }, { status: 503 });
  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per salvare risorse personali." }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : null;
  const type = ["Link","Lezione","Dispensa","Video","Esercizio","Altro"].includes(String(body.resourceType)) ? String(body.resourceType) : "Link";
  let url: URL;
  try { url = new URL(rawUrl); } catch { return NextResponse.json({ error: "Inserisci un indirizzo web valido." }, { status: 400 }); }
  if (!["http:","https:"].includes(url.protocol) || !title || title.length > 180) {
    return NextResponse.json({ error: "Controlla titolo e indirizzo della risorsa." }, { status: 400 });
  }
  const { data, error } = await supabase.from("library_bookmarks")
    .insert({ user_id: user.id, title, url: url.toString(), resource_type: type, notes })
    .select("id,title,url,resource_type,notes,created_at").single();
  if (error?.code === "23505") return NextResponse.json({ error: "Questa risorsa è già presente nella tua raccolta." }, { status: 409 });
  if (error || !data) return NextResponse.json({ error: "Non è stato possibile salvare la risorsa." }, { status: 503 });
  await supabase.from("learning_activity_events").insert({
    user_id: user.id, event_type: "resource_saved", title: "Risorsa aggiunta alla Biblioteca",
    metadata: { bookmark_id: data.id, resource_type: type },
  });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per modificare la raccolta." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Risorsa non specificata." }, { status: 400 });
  const { error } = await supabase.from("library_bookmarks").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Non è stato possibile rimuovere la risorsa." }, { status: 503 });
  return NextResponse.json({ success: true });
}
