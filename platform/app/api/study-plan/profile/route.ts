import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type SubjectInput = {
  name: string;
  semester?: string | null;
  cfu?: number | null;
  code?: string | null;
  status?: "da_iniziare" | "in_preparazione" | "completata";
};
type PlanInput = {
  institution: string;
  course: string;
  year: string;
  curriculum?: string;
  verified?: boolean;
  sources?: unknown[];
};
type RequestBody = { plan?: PlanInput; subjects?: SubjectInput[] };

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sessione didattica non disponibile." }, { status: 401 });
  const { data: profile, error } = await supabase.from("learning_profiles")
    .select("primary_goal, education_context, course_name, course_year, institution, academic_year, curriculum, plan_verified, plan_sources, updated_at")
    .eq("user_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Profilo non disponibile. Applica la migrazione del Profilo Didattico." }, { status: 503 });
  const { data: subjects, error: subjectsError } = await supabase.from("learning_profile_subjects")
    .select("id, subject_slug, subject_name, subject_category, semester, cfu, subject_code, status, notes")
    .eq("user_id", user.id).order("subject_name");
  if (subjectsError) return NextResponse.json({ error: "Materie non disponibili." }, { status: 503 });
  return NextResponse.json({ profile, subjects: subjects ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sessione didattica non disponibile. Ricarica la pagina." }, { status: 401 });

  let body: RequestBody;
  try { body = await request.json() as RequestBody; }
  catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }

  const plan = body.plan;
  const subjects = body.subjects;
  if (!plan || typeof plan.institution !== "string" || typeof plan.course !== "string" ||
      typeof plan.year !== "string" || !Array.isArray(subjects) || subjects.length < 1 || subjects.length > 100 ||
      !subjects.every((subject) => subject && typeof subject.name === "string" && subject.name.trim().length > 0 && subject.name.length <= 160)) {
    return NextResponse.json({ error: "Il percorso contiene dati non validi." }, { status: 400 });
  }

  const normalized = subjects.map((subject) => ({
    subject_slug: subject.name.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100),
    subject_name: subject.name.trim().slice(0, 160),
    subject_category: "Piano di studi",
    semester: typeof subject.semester === "string" ? subject.semester.slice(0, 40) : null,
    cfu: typeof subject.cfu === "number" && Number.isFinite(subject.cfu) ? subject.cfu : null,
    subject_code: typeof subject.code === "string" ? subject.code.slice(0, 60) : null,
    status: subject.status === "in_preparazione" || subject.status === "completata" ? subject.status : "da_iniziare",
  }));

  const { error } = await supabase.rpc("save_course_learning_plan", {
    p_institution: plan.institution.slice(0, 180), p_course: plan.course.slice(0, 180),
    p_academic_year: plan.year.slice(0, 20),
    p_curriculum: typeof plan.curriculum === "string" ? plan.curriculum.slice(0, 180) : "",
    p_verified: Boolean(plan.verified), p_sources: Array.isArray(plan.sources) ? plan.sources.slice(0, 20) : [],
    p_subjects: normalized
  });
  if (error) {
    console.error("Course plan save failed:", error.message);
    return NextResponse.json({ error: "Salvataggio cloud non disponibile. Verifica la migrazione Profilo Didattico su Supabase." }, { status: 503 });
  }
  await supabase.from("learning_activity_events").insert({
    user_id: user.id,
    event_type: "subject_status",
    title: "Piano di studi aggiornato",
    metadata: { institution: plan.institution.slice(0, 180), course: plan.course.slice(0, 180), subjects: normalized.length },
  });
  return NextResponse.json({ success: true, subjects: normalized.length, updatedAt: new Date().toISOString() });
}
