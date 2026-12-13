-- Link new Supabase Auth identities to existing TolcLab legacy accounts.
-- Legacy credentials are checked server-side only during first migration login.
create table if not exists public.legacy_account_links (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  legacy_user_id bigint not null unique,
  legacy_email text not null,
  linked_at timestamptz not null default now()
);

alter table public.legacy_account_links enable row level security;

drop policy if exists "Users can read their own legacy account link"
  on public.legacy_account_links;
create policy "Users can read their own legacy account link"
  on public.legacy_account_links for select
  using (auth.uid() = auth_user_id);

drop policy if exists "Users can create their own legacy account link"
  on public.legacy_account_links;
create policy "Users can create their own legacy account link"
  on public.legacy_account_links for insert
  with check (auth.uid() = auth_user_id);
