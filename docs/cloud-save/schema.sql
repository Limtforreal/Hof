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

-- Redeem codes only ONE player in the whole game may use. Run this part once (it is safe to run again).
-- The table keeps who took a code; players cannot read or write it, they can only ask claim_code().
create table if not exists public.code_claims (
  code    text primary key,
  user_id uuid not null,
  at      timestamptz not null default now()
);
alter table public.code_claims enable row level security;
revoke all on public.code_claims from anon, authenticated;

create or replace function public.claim_code(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); holder uuid;
begin
  -- Hashes of the one-player codes (the `once` lines in src/hof-redeem-1.0.js).
  if me is null or p_code is null or p_code not in ('cdb52a48e5d1185ecd2fa2b52068f07f870c844a82778caa90de23be73202e53') then return false; end if;
  insert into public.code_claims (code, user_id) values (p_code, me) on conflict (code) do nothing;
  select c.user_id into holder from public.code_claims c where c.code = p_code;
  return holder = me;  -- the same player may ask again after a lost connection; the account itself keeps the coins from coming twice
end $$;
revoke all on function public.claim_code(text) from public, anon;
grant execute on function public.claim_code(text) to authenticated;
