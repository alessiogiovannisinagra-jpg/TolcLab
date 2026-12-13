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

    const { data: valid, error: verifyError } = await supabase.rpc("verify_legacy_account", {
      p_email: email,
      p_password: password,
    });
    if (verifyError || valid !== true) return NextResponse.json({ linked: false });

    const { data: existing } = await supabase
      .from("legacy_account_links")
      .select("legacy_user_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (existing) return NextResponse.json({ linked: true });

    const { error } = await supabase.from("legacy_account_links").insert({
      auth_user_id: user.id,
      legacy_user_id: 0,
      legacy_email: email,
    });

    if (error) {
      // The legacy integer ID is resolved by a narrowly scoped database function.
      console.error("Legacy account link placeholder rejected:", error.message);
      return NextResponse.json({ linked: false });
    }

    return NextResponse.json({ linked: true });
  } catch {
    return NextResponse.json({ linked: false }, { status: 400 });
  }
}
