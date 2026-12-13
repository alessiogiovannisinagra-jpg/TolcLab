-- TolcLab database setup: execute once in the existing TolcLab Supabase project's SQL Editor.
-- Creates only new TolcLab platform tables/functions. Does not alter legacy utenti or user_history.



-- ============================================================
-- 202612130001_create_learning_profile.sql
-- ============================================================

-- TolcLab Learning Profile
-- Migration staged in the repository; apply only after reviewing the target Supabase project.
-- Legacy tables (including utenti and user_history) are intentionally untouched.

create table if not exists public.learning_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  primary_goal text not null check (primary_goal in (
    'admission',
    'university',
    'school',
    'skills',
    'personal',
    'organize'
  )),
  education_context text check (education_context in (
    'high-school',
    'university',
    'independent',
    'professional',
    'other'
  )),
  course_name text,
  course_year text check (
    course_year is null or course_year in (
      '1° anno', '2° anno', '3° anno', '4° anno', '5° anno', 'Fuori corso'
    )
  ),
  other_context text,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_profiles_course_requires_university
    check (
      education_context = 'university'
      or (course_name is null and course_year is null)
    ),
  constraint learning_profiles_other_context_only
    check (education_context = 'other' or other_context is null)
);

create table if not exists public.learning_profile_subjects (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.learning_profiles(user_id) on delete cascade,
  subject_slug text not null check (length(trim(subject_slug)) > 0),
  subject_name text not null check (length(trim(subject_name)) > 0),
  subject_category text not null check (length(trim(subject_category)) > 0),
  created_at timestamptz not null default now(),
  constraint learning_profile_subjects_unique unique (user_id, subject_slug)
);

create index if not exists learning_profile_subjects_user_id_idx
  on public.learning_profile_subjects(user_id);

alter table public.learning_profiles enable row level security;
alter table public.learning_profile_subjects enable row level security;

drop policy if exists "Users can read their own learning profile"
  on public.learning_profiles;
create policy "Users can read their own learning profile"
  on public.learning_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own learning profile"
  on public.learning_profiles;
create policy "Users can create their own learning profile"
  on public.learning_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own learning profile"
  on public.learning_profiles;
create policy "Users can update their own learning profile"
  on public.learning_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own learning profile"
  on public.learning_profiles;
create policy "Users can delete their own learning profile"
  on public.learning_profiles for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can read their own learning subjects"
  on public.learning_profile_subjects;
create policy "Users can read their own learning subjects"
  on public.learning_profile_subjects for select
  using (auth.uid() = user_id);

drop policy if exists "Users can add their own learning subjects"
  on public.learning_profile_subjects;
create policy "Users can add their own learning subjects"
  on public.learning_profile_subjects for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own learning subjects"
  on public.learning_profile_subjects;
create policy "Users can update their own learning subjects"
  on public.learning_profile_subjects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove their own learning subjects"
  on public.learning_profile_subjects;
create policy "Users can remove their own learning subjects"
  on public.learning_profile_subjects for delete
  using (auth.uid() = user_id);

create or replace function public.set_learning_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists learning_profiles_updated_at
  on public.learning_profiles;
create trigger learning_profiles_updated_at
before update on public.learning_profiles
for each row execute function public.set_learning_profile_updated_at();


-- ============================================================
-- 202612130002_save_learning_profile_rpc.sql
-- ============================================================

-- Atomic onboarding persistence. Runs with the caller's permissions and RLS.
create or replace function public.save_learning_profile(
  p_primary_goal text,
  p_education_context text,
  p_course_name text,
  p_course_year text,
  p_other_context text,
  p_subjects jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_subject jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_primary_goal not in ('admission', 'university', 'school', 'skills', 'personal', 'organize') then
    raise exception 'Invalid learning goal';
  end if;

  if p_education_context is not null and p_education_context not in (
    'high-school', 'university', 'independent', 'professional', 'other'
  ) then
    raise exception 'Invalid education context';
  end if;

  if jsonb_typeof(p_subjects) <> 'array' or jsonb_array_length(p_subjects) = 0 then
    raise exception 'At least one subject is required';
  end if;

  insert into public.learning_profiles (
    user_id, primary_goal, education_context, course_name, course_year,
    other_context, onboarding_completed_at
  ) values (
    v_user_id, p_primary_goal, p_education_context,
    case when p_education_context = 'university' then nullif(trim(p_course_name), '') else null end,
    case when p_education_context = 'university' then nullif(trim(p_course_year), '') else null end,
    case when p_education_context = 'other' then nullif(trim(p_other_context), '') else null end,
    now()
  )
  on conflict (user_id) do update set
    primary_goal = excluded.primary_goal,
    education_context = excluded.education_context,
    course_name = excluded.course_name,
    course_year = excluded.course_year,
    other_context = excluded.other_context,
    onboarding_completed_at = now();

  delete from public.learning_profile_subjects where user_id = v_user_id;

  for v_subject in select value from jsonb_array_elements(p_subjects)
  loop
    if coalesce(v_subject->>'subject_slug', '') = ''
      or coalesce(v_subject->>'subject_name', '') = ''
      or coalesce(v_subject->>'subject_category', '') = '' then
      raise exception 'Invalid subject';
    end if;

    insert into public.learning_profile_subjects (
      user_id, subject_slug, subject_name, subject_category
    ) values (
      v_user_id,
      left(v_subject->>'subject_slug', 100),
      left(v_subject->>'subject_name', 80),
      left(v_subject->>'subject_category', 80)
    );
  end loop;
end;
$$;

grant execute on function public.save_learning_profile(text, text, text, text, text, jsonb) to authenticated;

-- Authentication is handled exclusively by Supabase Auth.
-- No legacy-account migration or linking is part of the new platform.
