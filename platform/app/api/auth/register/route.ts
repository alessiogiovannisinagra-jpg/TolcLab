import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return NextResponse.json({ error: "Formato della richiesta non valido." }, { status: 415 });
    }
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      return NextResponse.json({ error: "Richiesta non autorizzata." }, { status: 403 });
    }

    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Inserisci un indirizzo email valido." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "La password deve contenere almeno 8 caratteri." }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Auth registration configuration missing:", {
        url: Boolean(supabaseUrl), anonKey: Boolean(anonKey), serviceRoleKey: Boolean(serviceRoleKey),
      });
      return NextResponse.json({ error: "Registrazione non configurata. Contatta l'assistenza." }, { status: 503 });
    }

    const admin = createSupabaseClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
    });

    if (createError || !created.user) {
      const message = createError?.message ?? "No user returned";
      const code = createError?.code ?? "unknown";
      console.error("Supabase admin.createUser failed:", { code, message });
      const normalized = message.toLowerCase();
      const alreadyExists = normalized.includes("already") || normalized.includes("registered") || code === "email_exists";
      const rateLimited = createError?.status === 429 || normalized.includes("rate limit") || normalized.includes("too many requests");
      const unauthorized = createError?.status === 401 || createError?.status === 403 || normalized.includes("invalid api key") || normalized.includes("unauthorized");
      return NextResponse.json(
        { error: alreadyExists ? "Questo indirizzo email risulta già registrato. Prova ad accedere." :
          rateLimited ? "Supabase sta limitando temporaneamente le registrazioni. Riprova più tardi." :
          unauthorized ? "Configurazione Supabase non autorizzata: verifica la chiave server del progetto." :
          "Supabase non ha accettato la creazione dell'account. Il motivo è stato registrato per la diagnosi." },
        { status: alreadyExists ? 409 : rateLimited ? 429 : unauthorized ? 503 : 502 },
      );
    }

    const response = NextResponse.json({ success: true });
    const supabase = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet: {
          name: string;
          value: string;
          options?: Parameters<typeof response.cookies.set>[2];
        }[]) {
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      console.error("Auth registration session creation failed:", signInError.message);
      return NextResponse.json({ error: "Account creato, ma accesso automatico non riuscito. Prova ad accedere." }, { status: 503 });
    }
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Auth registration failed:", error);
    return NextResponse.json({ error: "Richiesta non valida. Riprova." }, { status: 400 });
  }
}
