import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type ExamInput = {
  subject_id?: number;
  exam_date?: string;
  outcome?: "passed" | "failed" | "withdrawn";
  grade?: number | null;
  honors?: boolean;
  cfu_earned?: number;
  notes?: string;
};

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per consultare la carriera." }, { status: 401 });

  const { data, error } = await supabase.from("academic_exam_attempts")
    .select("id,subject_id,exam_date,outcome,grade,honors,cfu_earned,notes,created_at")
    .eq("user_id", user.id)
    .order("exam_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Non è stato possibile caricare gli esami." }, { status: 503 });

  const subjectIds = [...new Set((data ?? []).map((item) => item.subject_id))];
  const { data: subjects } = subjectIds.length
    ? await supabase.from("learning_profile_subjects").select("id,subject_name,cfu").in("id", subjectIds).eq("user_id", user.id)
    : { data: [] as { id: number; subject_name: string; cfu: number | null }[] };
  const subjectMap = new Map((subjects ?? []).map((subject) => [subject.id, subject]));

  return NextResponse.json({
    attempts: (data ?? []).map((item) => ({
      ...item,
      subject_name: subjectMap.get(item.subject_id)?.subject_name ?? "Materia non disponibile",
      subject_cfu: subjectMap.get(item.subject_id)?.cfu ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per registrare un esame." }, { status: 401 });

  let body: ExamInput;
  try { body = await request.json() as ExamInput; }
  catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }

  const subjectId = Number(body.subject_id);
  const outcome = body.outcome ?? "passed";
  const examDate = typeof body.exam_date === "string" ? body.exam_date : "";
  const grade = body.grade === null || body.grade === undefined || body.grade === ("" as unknown as number) ? null : Number(body.grade);
  const honors = Boolean(body.honors);
  const cfuEarned = body.cfu_earned === undefined ? null : Number(body.cfu_earned);

  if (!Number.isInteger(subjectId) || subjectId <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(examDate) ||
      !["passed", "failed", "withdrawn"].includes(outcome)) {
    return NextResponse.json({ error: "Controlla materia, data ed esito." }, { status: 400 });
  }
  if (outcome === "passed" && (!Number.isInteger(grade) || grade! < 18 || grade! > 30)) {
    return NextResponse.json({ error: "Per un esame superato inserisci un voto da 18 a 30." }, { status: 400 });
  }
  if (outcome !== "passed" && grade !== null) {
    return NextResponse.json({ error: "Gli esiti non superati non prevedono un voto registrato." }, { status: 400 });
  }
  if (honors && (outcome !== "passed" || grade !== 30)) {
    return NextResponse.json({ error: "La lode è disponibile soltanto con un voto di 30." }, { status: 400 });
  }
  if (cfuEarned !== null && (!Number.isFinite(cfuEarned) || cfuEarned < 0 || cfuEarned > 60)) {
    return NextResponse.json({ error: "I CFU acquisiti non sono validi." }, { status: 400 });
  }

  const { data: subject, error: subjectError } = await supabase.from("learning_profile_subjects")
    .select("id,cfu").eq("id", subjectId).eq("user_id", user.id).maybeSingle();
  if (subjectError || !subject) return NextResponse.json({ error: "La materia selezionata non appartiene al tuo percorso." }, { status: 404 });

  const { data, error } = await supabase.from("academic_exam_attempts").insert({
    user_id: user.id,
    subject_id: subjectId,
    exam_date: examDate,
    outcome,
    grade,
    honors,
    cfu_earned: cfuEarned ?? (outcome === "passed" ? subject.cfu ?? 0 : 0),
    notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : null,
  }).select("id,subject_id,exam_date,outcome,grade,honors,cfu_earned,notes,created_at").single();

  if (error || !data) return NextResponse.json({ error: "Non è stato possibile registrare l'esame." }, { status: 503 });
  return NextResponse.json({ attempt: data }, { status: 201 });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per modificare la carriera." }, { status: 401 });

  let body: { id?: string };
  try { body = await request.json() as { id?: string }; }
  catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  if (!body.id) return NextResponse.json({ error: "Esame non specificato." }, { status: 400 });

  const { error } = await supabase.from("academic_exam_attempts").delete()
    .eq("id", body.id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Non è stato possibile eliminare la registrazione." }, { status: 503 });
  return NextResponse.json({ success: true });
}
