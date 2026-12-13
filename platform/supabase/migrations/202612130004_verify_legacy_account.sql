-- Restrict legacy credential checks to a server-side function and rate-limit attempts.
-- The old public utenti table is not modified by this migration.
create table if not exists public.legacy_login_attempts (
  email_hash bigint primary key,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0
);

alter table public.legacy_login_attempts enable row level security;
revoke all on public.legacy_login_attempts from anon, authenticated;

create or replace function public.verify_legacy_account(
  p_email text,
  p_password text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_email_hash bigint;
  v_attempts integer;
  v_valid boolean := false;
begin
  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' or length(v_email) > 254
    or p_password is null or length(p_password) = 0 or length(p_password) > 256 then
    return false;
  end if;

  v_email_hash := hashtextextended(v_email, 0);

  insert into public.legacy_login_attempts (email_hash, window_started_at, attempts)
  values (v_email_hash, now(), 1)
  on conflict (email_hash) do update set
    window_started_at = case
      when public.legacy_login_attempts.window_started_at < now() - interval '15 minutes'
      then now()
      else public.legacy_login_attempts.window_started_at
    end,
    attempts = case
      when public.legacy_login_attempts.window_started_at < now() - interval '15 minutes'
      then 1
      else public.legacy_login_attempts.attempts + 1
    end
  returning attempts into v_attempts;

  if v_attempts > 10 then
    return false;
  end if;

  select exists (
    select 1
    from public.utenti
    where lower(email) = v_email
      and password_hash = p_password
  ) into v_valid;

  return coalesce(v_valid, false);
end;
$$;

revoke all on function public.verify_legacy_account(text, text) from public;
grant execute on function public.verify_legacy_account(text, text) to anon, authenticated;

-- Complete the account link only for the currently authenticated email.
create or replace function public.link_legacy_account(
  p_email text,
  p_password text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(trim(coalesce(p_email, '')));
  v_legacy_user_id bigint;
begin
  if v_user_id is null
    or lower(coalesce(auth.jwt()->>'email', '')) <> v_email then
    return false;
  end if;

  if not public.verify_legacy_account(v_email, p_password) then
    return false;
  end if;

  select id into v_legacy_user_id
  from public.utenti
  where lower(email) = v_email
    and password_hash = p_password
  limit 1;

  if v_legacy_user_id is null then
    return false;
  end if;

  insert into public.legacy_account_links (auth_user_id, legacy_user_id, legacy_email)
  values (v_user_id, v_legacy_user_id, v_email)
  on conflict (auth_user_id) do update set
    legacy_user_id = excluded.legacy_user_id,
    legacy_email = excluded.legacy_email
  where public.legacy_account_links.legacy_user_id = excluded.legacy_user_id;

  return found;
exception
  when unique_violation then return false;
end;
$$;

revoke all on function public.link_legacy_account(text, text) from public;
grant execute on function public.link_legacy_account(text, text) to authenticated;
