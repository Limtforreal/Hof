-- HOF cloud save: one private row per player.
-- Run once in Supabase: SQL Editor > New query > paste > Run.

create table if not exists public.player_saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint player_saves_size check (pg_column_size(data) <= 65536)
);

alter table public.player_saves enable row level security;

-- Each signed-in player (guest or email) can read and write only their own row.
drop policy if exists "read own save"   on public.player_saves;
drop policy if exists "insert own save" on public.player_saves;
drop policy if exists "update own save" on public.player_saves;

create policy "read own save" on public.player_saves
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own save" on public.player_saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own save" on public.player_saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- No delete policy: players cannot wipe rows; deleting the auth user removes the row.
revoke all on public.player_saves from anon;
grant select, insert, update on public.player_saves to authenticated;

-- Optional housekeeping, run now and then: remove guest accounts idle for 90 days
-- that never linked an email (their saves go with them).
-- delete from auth.users where is_anonymous and coalesce(last_sign_in_at, created_at) < now() - interval '90 days';
