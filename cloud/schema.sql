-- Separate Capsicum project ONLY. Never apply to Headline.
create table public.farm_snapshots (user_id uuid primary key references auth.users(id) on delete cascade, payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=1048576), revision bigint not null check (revision>0));
alter table public.farm_snapshots enable row level security;
revoke all on public.farm_snapshots from anon, public;
grant select,insert,update,delete on public.farm_snapshots to authenticated;
create policy "Read own" on public.farm_snapshots for select to authenticated using ((select auth.uid())=user_id);
create policy "Insert own" on public.farm_snapshots for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Update own" on public.farm_snapshots for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy "Delete own" on public.farm_snapshots for delete to authenticated using ((select auth.uid())=user_id);