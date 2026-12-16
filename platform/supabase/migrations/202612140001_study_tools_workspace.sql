create table public.study_tools_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('agenda','goal','flashcard','note','exam','session')),
  title text not null check (char_length(title) between 1 and 180),
  content jsonb not null default '{}'::jsonb,
  due_at timestamptz,
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_tools_items_user_type_due_idx on public.study_tools_items (user_id, item_type, due_at);
create index study_tools_items_user_created_idx on public.study_tools_items (user_id, created_at desc);
alter table public.study_tools_items enable row level security;
grant select, insert, update, delete on public.study_tools_items to authenticated;
grant all on public.study_tools_items to service_role;
create policy "Users can read their own study tools" on public.study_tools_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own study tools" on public.study_tools_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own study tools" on public.study_tools_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own study tools" on public.study_tools_items for delete to authenticated using ((select auth.uid()) = user_id);
create or replace function public.set_study_tools_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end; $$;
create trigger study_tools_items_updated_at before update on public.study_tools_items for each row execute function public.set_study_tools_updated_at();