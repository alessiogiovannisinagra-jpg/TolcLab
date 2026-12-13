-- TolcLab: permanent learning path and course-plan persistence.
-- Safe additive migration: does not modify legacy utenti or user_history.
alter table public.learning_profiles
  add column if not exists institution text,
  add column if not exists academic_year text,
  add column if not exists curriculum text,
  add column if not exists plan_verified boolean not null default false,
  add column if not exists plan_sources jsonb not null default '[]'::jsonb;

alter table public.learning_profile_subjects
  add column if not exists semester text,
  add column if not exists cfu numeric(5,1),
  add column if not exists subject_code text,
  add column if not exists status text not null default 'da_iniziare'
    check (status in ('da_iniziare','in_preparazione','completata')),
  add column if not exists notes text;

create or replace function public.save_course_learning_plan(
  p_institution text, p_course text, p_academic_year text, p_curriculum text,
  p_verified boolean, p_sources jsonb, p_subjects jsonb
) returns void language plpgsql security invoker set search_path = public as $$
declare v_user_id uuid := auth.uid(); v_subject jsonb;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if coalesce(trim(p_institution),'') = '' or coalesce(trim(p_course),'') = '' then raise exception 'Institution and course are required'; end if;
  if jsonb_typeof(p_subjects) <> 'array' or jsonb_array_length(p_subjects) < 1 or jsonb_array_length(p_subjects) > 100 then raise exception 'Invalid subjects'; end if;
  insert into public.learning_profiles (user_id,primary_goal,education_context,course_name,institution,academic_year,curriculum,plan_verified,plan_sources,onboarding_completed_at)
  values (v_user_id,'university','university',left(trim(p_course),180),left(trim(p_institution),180),left(trim(p_academic_year),20),nullif(left(trim(coalesce(p_curriculum,'')),180),''),coalesce(p_verified,false),coalesce(p_sources,'[]'::jsonb),now())
  on conflict (user_id) do update set primary_goal='university',education_context='university',course_name=excluded.course_name,institution=excluded.institution,academic_year=excluded.academic_year,curriculum=excluded.curriculum,plan_verified=excluded.plan_verified,plan_sources=excluded.plan_sources,onboarding_completed_at=now();
  delete from public.learning_profile_subjects where user_id=v_user_id;
  for v_subject in select value from jsonb_array_elements(p_subjects) loop
    if coalesce(v_subject->>'subject_slug','')='' or coalesce(v_subject->>'subject_name','')='' then raise exception 'Invalid subject'; end if;
    insert into public.learning_profile_subjects (user_id,subject_slug,subject_name,subject_category,semester,cfu,subject_code,status)
    values (v_user_id,left(v_subject->>'subject_slug',100),left(v_subject->>'subject_name',160),'Piano di studi',nullif(left(v_subject->>'semester',40),''),case when (v_subject->>'cfu') ~ '^[0-9]+(\.[0-9]+)?$' then (v_subject->>'cfu')::numeric else null end,nullif(left(v_subject->>'subject_code',60),''),case when v_subject->>'status' in ('in_preparazione','completata') then v_subject->>'status' else 'da_iniziare' end);
  end loop;
end; $$;
grant execute on function public.save_course_learning_plan(text,text,text,text,boolean,jsonb,jsonb) to authenticated;
