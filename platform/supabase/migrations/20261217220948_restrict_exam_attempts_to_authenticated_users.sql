revoke all privileges on table public.academic_exam_attempts from anon;
grant select, insert, update, delete on table public.academic_exam_attempts to authenticated;
