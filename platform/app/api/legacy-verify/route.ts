import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || email.length > 254 || !password || password.length > 256) {
      return NextResponse.json({ valid: false }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("verify_legacy_account", {
      p_email: email,
      p_password: password,
    });

    if (error) {
      console.error("Legacy account verification unavailable:", error.message);
      return NextResponse.json({ valid: false, setupRequired: true }, { status: 503 });
    }

    return NextResponse.json({ valid: data === true });
  } catch {
    return NextResponse.json({ valid: false }, { status: 400 });
  }
}
