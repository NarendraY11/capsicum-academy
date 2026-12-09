
begin;
create schema cap_sync_internal;
revoke all on schema cap_sync_internal from public,anon,authenticated;
create table public.cap_sync_head(
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check(revision between 1 and 9007199254740991),
 payload jsonb not null check((jsonb_typeof(payload)='object' and payload->>'format'='capsicum-backup-v5' and jsonb_typeof(payload->'legacyState')='object' and payload->'structuredRecords'->>'version'='1' and jsonb_typeof(payload->'structuredRecords'->'records')='array' and octet_length(payload::text)<=1048576) is true),
 created_at timestamptz not null default now()
);
create table public.cap_sync_history(
 user_id uuid not null references auth.users(id) on delete cascade,
 revision bigint not null,
 payload jsonb not null,
 created_at timestamptz not null,
 primary key(user_id,revision)
);
alter table public.cap_sync_head enable row level security;
alter table public.cap_sync_history enable row level security;
revoke all on public.cap_sync_head,public.cap_sync_history from public,anon,authenticated;
grant select on public.cap_sync_head,public.cap_sync_history to authenticated;
grant insert(user_id,revision,payload),update(revision,payload) on public.cap_sync_head to authenticated;
create policy cap_sync_read on public.cap_sync_head for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy cap_sync_insert on public.cap_sync_head for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy cap_sync_update on public.cap_sync_head for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy cap_sync_history_read on public.cap_sync_history for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
-- Preserve legacy snapshots; initialize the new current row from their latest revision.
insert into public.cap_sync_head(user_id,revision,payload,created_at)
select distinct on(user_id) user_id,revision,payload,created_at from public.cap530_snapshots order by user_id,revision desc;
create function cap_sync_internal.guard_head() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if (select auth.uid()) is distinct from new.user_id or coalesce((select auth.jwt()->>'is_anonymous'),'false')<>'false' then raise exception 'Owner required' using errcode='42501'; end if;
 if tg_op='INSERT' then
   if new.revision<>1 then raise exception 'Initial revision must be one' using errcode='23514'; end if;
 else
   if new.user_id<>old.user_id or new.revision<>old.revision+1 then raise exception 'Stale sync revision' using errcode='23505'; end if;
 end if;
 new.created_at=clock_timestamp();return new;
end; $$;
revoke all on function cap_sync_internal.guard_head() from public,anon,authenticated;
create trigger cap_sync_guard before insert or update on public.cap_sync_head for each row execute function cap_sync_internal.guard_head();
-- Privileged trigger can only archive the authenticated owner's own previous row.
-- Private schema, no client EXECUTE, explicit owner check, fixed search path.
create function cap_sync_internal.archive_head() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is distinct from old.user_id or old.user_id<>new.user_id then raise exception 'Owner required' using errcode='42501'; end if;
 insert into public.cap_sync_history(user_id,revision,payload,created_at) values(old.user_id,old.revision,old.payload,old.created_at);
 delete from public.cap_sync_history where user_id=old.user_id and revision<=new.revision-11;
 return new;
end; $$;
revoke all on function cap_sync_internal.archive_head() from public,anon,authenticated;
create trigger cap_sync_archive after update on public.cap_sync_head for each row execute function cap_sync_internal.archive_head();
-- Prevent old previews writing a divergent history after the migration.
create function cap_sync_internal.guard_legacy() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.cap_sync_head where user_id=new.user_id) then raise exception 'Use current-state sync preview' using errcode='23514'; end if;
 return new;
end; $$;
revoke all on function cap_sync_internal.guard_legacy() from public,anon,authenticated;
create trigger cap_sync_legacy_guard before insert on public.cap530_snapshots for each row execute function cap_sync_internal.guard_legacy();
commit;
