-- TolcLab personal workspace persistence. Additive only.
alter table public.learning_profiles
  add column if not exists first_name text,
  add column if not exists last_name text;

create table if not exists public.tutor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Nuova conversazione',
  mode text not null default 'learn' check (mode in ('learn','practice','check','review')),
  messages jsonb not null default '[]'::jsonb check (jsonb_typeof(messages) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tutor_conversations_user_updated_idx
  on public.tutor_conversations(user_id, updated_at desc);
alter table public.tutor_conversations enable row level security;
create policy "Users manage their tutor conversations"
  on public.tutor_conversations for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.tutor_conversations to authenticated;

create table if not exists public.library_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 180),
  url text not null check (length(trim(url)) between 8 and 2048),
  resource_type text not null default 'Link' check (resource_type in ('Link','Lezione','Dispensa','Video','Esercizio','Altro')),
  notes text,
  created_at timestamptz not null default now(),
  unique(user_id, url)
);
create index if not exists library_bookmarks_user_created_idx
  on public.library_bookmarks(user_id, created_at desc);
alter table public.library_bookmarks enable row level security;
create policy "Users manage their library bookmarks"
  on public.library_bookmarks for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.library_bookmarks to authenticated;

create table if not exists public.learning_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('tutor_message','study_session','resource_saved','subject_status')),
  title text not null check (length(trim(title)) between 1 and 180),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists learning_activity_user_created_idx
  on public.learning_activity_events(user_id, created_at desc);
alter table public.learning_activity_events enable row level security;
create policy "Users read and write their learning activity"
  on public.learning_activity_events for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.learning_activity_events to authenticated;
