import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type ProfileInput = {
  firstName?: unknown;
  lastName?: unknown;
  institution?: unknown;
  educationContext?: unknown;
  course?: unknown;
};

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });

  const { data: profile, error } = await supabase.from("learning_profiles")
    .select("first_name, last_name, institution, education_context, course_name, curriculum, onboarding_completed_at")
    .eq("user_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Profilo non disponibile. Verifica la migrazione Supabase." }, { status: 503 });

  const metadata = user.user_metadata ?? {};
  return NextResponse.json({
    profile: {
      first_name: profile?.first_name ?? metadata.first_name ?? "",
      last_name: profile?.last_name ?? metadata.last_name ?? "",
      institution: profile?.institution ?? metadata.institution ?? "",
      education_context: profile?.education_context ?? metadata.education_context ?? "university",
      course_name: profile?.course_name ?? metadata.course_name ?? "",
      curriculum: profile?.curriculum ?? "",
      onboarding_completed_at: profile?.onboarding_completed_at ?? null,
    },
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });

  let body: ProfileInput;
  try { body = await request.json() as ProfileInput; }
  catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }

  const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
  const institution = typeof body.institution === "string" ? body.institution.trim() : "";
  const educationContext = body.educationContext === "high-school" ? "high-school" : body.educationContext === "university" ? "university" : null;
  const course = typeof body.course === "string" ? body.course.trim() : "";

  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80 ||
      !institution || institution.length > 180 || !educationContext || course.length > 180) {
    return NextResponse.json({ error: "Controlla nome, cognome, istituzione e corso di studi." }, { status: 400 });
  }

  const { data: existing, error: existingError } = await supabase.from("learning_profiles")
    .select("primary_goal").eq("user_id", user.id).maybeSingle();
  if (existingError) return NextResponse.json({ error: "Non è stato possibile leggere il profilo esistente." }, { status: 503 });

  const { error } = await supabase.from("learning_profiles").upsert({
    user_id: user.id,
    primary_goal: existing?.primary_goal ?? "organize",
    education_context: educationContext,
    first_name: firstName,
    last_name: lastName,
    institution,
    course_name: course || null,
    onboarding_completed_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  if (error) {
    console.error("Unable to save personal profile:", error.message);
    return NextResponse.json({ error: "Salvataggio del profilo non disponibile. Riprova tra poco." }, { status: 503 });
  }
  return NextResponse.json({ success: true });
}
