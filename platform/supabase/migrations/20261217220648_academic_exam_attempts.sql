create table if not exists public.academic_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id bigint not null references public.learning_profile_subjects(id) on delete cascade,
  exam_date date not null default current_date,
  outcome text not null default 'passed' check (outcome in ('passed','failed','withdrawn')),
  grade smallint,
  honors boolean not null default false,
  cfu_earned numeric(5,2) not null default 0 check (cfu_earned >= 0 and cfu_earned <= 60),
  notes text,
  created_at timestamptz not null default now(),
  constraint academic_exam_attempts_grade_check check (
    (outcome = 'passed' and grade between 18 and 30)
    or (outcome in ('failed','withdrawn') and grade is null)
  ),
  constraint academic_exam_attempts_honors_check check (not honors or (outcome = 'passed' and grade = 30)),
  constraint academic_exam_attempts_unique_attempt unique (id, user_id)
);

create index if not exists academic_exam_attempts_user_date_idx
  on public.academic_exam_attempts (user_id, exam_date desc);
create index if not exists academic_exam_attempts_subject_idx
  on public.academic_exam_attempts (subject_id, exam_date desc);

alter table public.academic_exam_attempts enable row level security;

create policy "Users can view their own academic exam attempts"
  on public.academic_exam_attempts for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own academic exam attempts"
  on public.academic_exam_attempts for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.learning_profile_subjects s
      where s.id = subject_id and s.user_id = (select auth.uid())
    )
  );

create policy "Users can update their own academic exam attempts"
  on public.academic_exam_attempts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.learning_profile_subjects s
      where s.id = subject_id and s.user_id = (select auth.uid())
    )
  );

create policy "Users can delete their own academic exam attempts"
  on public.academic_exam_attempts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.academic_exam_attempts to authenticated;
