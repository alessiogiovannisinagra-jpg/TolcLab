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
