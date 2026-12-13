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
