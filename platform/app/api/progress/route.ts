import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Accedi per visualizzare i progressi." }, { status: 401 });
  const [{ data: profile, error: profileError }, { data: subjects, error: subjectsError }, { data: activity, error: activityError }] = await Promise.all([
    supabase.from("learning_profiles").select("institution,course_name,academic_year").eq("user_id", user.id).maybeSingle(),
    supabase.from("learning_profile_subjects").select("subject_name,semester,cfu,status").eq("user_id", user.id).order("subject_name"),
    supabase.from("learning_activity_events").select("id,event_type,title,created_at,metadata").eq("user_id", user.id).order("created_at", { ascending: false }).limit(25),
  ]);
  if (profileError || subjectsError || activityError) return NextResponse.json({ error: "I progressi non sono al momento disponibili." }, { status: 503 });
  return NextResponse.json({ profile, subjects: subjects ?? [], activity: activity ?? [] });
}
