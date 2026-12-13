import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ linked: false }, { status: 401 });

  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (email !== user.email.toLowerCase() || !password || password.length > 256) {
      return NextResponse.json({ linked: false }, { status: 400 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return NextResponse.json({ linked: false }, { status: 503 });

    const query = new URLSearchParams({
      email: `eq.${email}`,
      select: "id,email,password_hash",
      limit: "1",
    });
    const legacyResponse = await fetch(`${url}/rest/v1/utenti?${query.toString()}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!legacyResponse.ok) return NextResponse.json({ linked: false });
    const rows = await legacyResponse.json() as { id: number; email: string; password_hash: string }[];
    const legacyUser = rows.find((row) =>
      row.email?.toLowerCase() === email && row.password_hash === password
    );
    if (!legacyUser) return NextResponse.json({ linked: false });

    const { data: existing } = await supabase
      .from("legacy_account_links")
      .select("legacy_user_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ linked: existing.legacy_user_id === legacyUser.id });
    }

    const { error } = await supabase.from("legacy_account_links").insert({
      auth_user_id: user.id,
      legacy_user_id: legacyUser.id,
      legacy_email: email,
    });

    if (error) {
      console.error("Legacy account link failed:", error.message);
      return NextResponse.json({ linked: false, error: "Il collegamento dell'account storico non è riuscito." }, { status: 409 });
    }

    return NextResponse.json({ linked: true });
  } catch {
    return NextResponse.json({ linked: false }, { status: 400 });
  }
}
