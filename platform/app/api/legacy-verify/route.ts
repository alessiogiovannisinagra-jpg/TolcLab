import { NextResponse } from "next/server";

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase non configurato.");
  return { url, key };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || email.length > 254 || !password || password.length > 256) {
      return NextResponse.json({ valid: false }, { status: 400 });
    }

    const { url, key } = config();
    const query = new URLSearchParams({
      email: `eq.${email}`,
      select: "id,email,password_hash",
      limit: "1",
    });
    const response = await fetch(`${url}/rest/v1/utenti?${query.toString()}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ valid: false }, { status: 200 });

    const rows = await response.json() as { id: number; email: string; password_hash: string }[];
    const match = rows.find((row) =>
      row.email?.toLowerCase() === email && row.password_hash === password
    );

    // Never return the legacy record, its ID, or its stored credential.
    return NextResponse.json({ valid: Boolean(match) });
  } catch {
    return NextResponse.json({ valid: false }, { status: 200 });
  }
}
