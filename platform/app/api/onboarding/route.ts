import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const goals = new Set(["admission", "university", "school", "skills", "personal", "organize"]);
const contexts = new Set(["high-school", "university", "independent", "professional", "other"]);
const subjectCategories: Record<string, string> = {
  Matematica: "STEM", Fisica: "STEM", Chimica: "STEM", Biologia: "STEM",
  Informatica: "Tecnologia e ingegneria", Programmazione: "Tecnologia e ingegneria",
  "Intelligenza artificiale": "Tecnologia e ingegneria", Ingegneria: "Tecnologia e ingegneria",
  Elettronica: "Tecnologia e ingegneria", Economia: "Economia e società", Finanza: "Economia e società",
  Diritto: "Economia e società", Psicologia: "Economia e società", Inglese: "Lingue e discipline umanistiche",
  "Altre lingue": "Lingue e discipline umanistiche", Storia: "Lingue e discipline umanistiche",
  Filosofia: "Lingue e discipline umanistiche", Letteratura: "Lingue e discipline umanistiche",
  Medicina: "Salute", Anatomia: "Salute", "Professioni sanitarie": "Salute",
};

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });

  const { data: profile, error } = await supabase
    .from("learning_profiles")
    .select("primary_goal, education_context, course_name, course_year, other_context, onboarding_completed_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: "Profilo non disponibile. Verifica la migrazione Supabase." }, { status: 503 });

  const { data: subjects, error: subjectsError } = await supabase
    .from("learning_profile_subjects")
    .select("subject_slug, subject_name, subject_category")
    .eq("user_id", user.id)
    .order("subject_name");

  if (subjectsError) return NextResponse.json({ error: "Materie non disponibili. Verifica la migrazione Supabase." }, { status: 503 });

  return NextResponse.json({ profile, subjects: subjects ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const goal = typeof body.goal === "string" ? body.goal : "";
  const context = typeof body.context === "string" ? body.context : null;
  const subjects = Array.isArray(body.subjects) ? body.subjects : [];

  if (!goals.has(goal) || subjects.length === 0 || subjects.length > 40 ||
      !subjects.every((item) => typeof item === "string" && item.length <= 80) ||
      (context !== null && !contexts.has(context))) {
    return NextResponse.json({ error: "Completa l'obiettivo e seleziona almeno una materia." }, { status: 400 });
  }

  const course = context === "university" && typeof body.course === "string" ? body.course.trim().slice(0, 160) : null;
  const year = context === "university" && typeof body.year === "string" ? body.year : null;
  const institution = context === "university" && typeof body.institution === "string" ? body.institution.trim().slice(0, 180) : null;
  const curriculum = context === "university" && typeof body.curriculum === "string" ? body.curriculum.trim().slice(0, 180) : null;
  const other = context === "other" && typeof body.other === "string" ? body.other.trim().slice(0, 160) : null;
  const uniqueSubjects = [...new Set(subjects as string[])];

  const { error } = await supabase.rpc("save_learning_profile", {
    p_primary_goal: goal,
    p_education_context: context,
    p_course_name: course || null,
    p_course_year: year || null,
    p_other_context: other || null,
    p_subjects: uniqueSubjects.map((name) => ({
      subject_slug: slugify(name),
      subject_name: name,
      subject_category: subjectCategories[name] ?? "Altro",
    })),
  });

  if (error) {
    console.error("Unable to save learning profile:", error.message);
    return NextResponse.json({ error: "Salvataggio non disponibile. Verifica che le migrazioni TolcLab siano state applicate a Supabase." }, { status: 503 });
  }

  if (context === "university" && (institution || curriculum)) {
    const { error: detailsError } = await supabase.from("learning_profiles").update({ institution, curriculum }).eq("user_id", user.id);
    if (detailsError) {
      console.error("Unable to save university profile details:", detailsError.message);
      return NextResponse.json({ error: "Il profilo è stato creato, ma i dettagli del corso non sono ancora disponibili. Applica la migrazione Profilo Didattico e riprova." }, { status: 503 });
    }
  }

  return NextResponse.json({ success: true });
}
