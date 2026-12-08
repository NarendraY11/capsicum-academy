-- V5.3.0 dedicated Capsicum Academy project ONLY. Do not apply to Heading380.
-- Apply once after explicit free-project authorization. Review grants and run two-account tests before enabling client.
begin;
create table public.cap530_snapshots (
 user_id uuid not null references auth.users(id) on delete cascade,
 revision integer not null check(revision between 1 and 60),
 payload jsonb not null check((jsonb_typeof(payload)='object' and payload->>'format'='capsicum-backup-v5' and jsonb_typeof(payload->'legacyState')='object' and payload->'structuredRecords'->>'version'='1' and jsonb_typeof(payload->'structuredRecords'->'records')='array' and octet_length(payload::text)<=1048576) is true),
 created_at timestamptz not null default now(),
 primary key(user_id,revision)
);
alter table public.cap530_snapshots enable row level security;
revoke all on public.cap530_snapshots from public,anon,authenticated;
grant select on public.cap530_snapshots to authenticated;
grant insert(user_id,revision,payload) on public.cap530_snapshots to authenticated;
create policy cap530_read on public.cap530_snapshots for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy cap530_insert on public.cap530_snapshots for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create function public.cap530_guard_revision() returns trigger language plpgsql security invoker set search_path='' as $$
declare latest integer;
begin
 if (select auth.uid()) is distinct from new.user_id then raise exception 'Owner required' using errcode='42501'; end if;
 select coalesce(max(revision),0) into latest from public.cap530_snapshots where user_id=new.user_id;
 if new.revision<>latest+1 then raise exception 'Cloud revision changed' using errcode='23505'; end if;
 return new;
end; $$;
revoke all on function public.cap530_guard_revision() from public,anon,authenticated;
create trigger cap530_guard before insert on public.cap530_snapshots for each row execute function public.cap530_guard_revision();
commit;
