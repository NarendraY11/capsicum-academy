create table public.cap_public_head (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check (revision between 1 and 9007199254740991),
 request_id uuid not null,
 payload jsonb not null check ((jsonb_typeof(payload)='object' and payload->>'format'='capsicum-backup-v5' and jsonb_typeof(payload->'legacyState')='object' and payload->'structuredRecords'->>'version'='1' and jsonb_typeof(payload->'structuredRecords'->'records')='array' and octet_length(payload::text)<=1048576) is true),
 updated_at timestamptz not null default now()
);
alter table public.cap_public_head enable row level security;
revoke all on public.cap_public_head from public,anon,authenticated;
grant select on public.cap_public_head to authenticated;
grant insert(user_id,revision,request_id,payload),update(revision,request_id,payload) on public.cap_public_head to authenticated;
create policy public_head_read on public.cap_public_head for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy public_head_insert on public.cap_public_head for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy public_head_update on public.cap_public_head for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create function cap_sync_internal.guard_public_head() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if (select auth.uid()) is distinct from new.user_id or coalesce((select auth.jwt()->>'is_anonymous'),'false')<>'false' then raise exception 'Owner required' using errcode='42501'; end if;
 if tg_op='INSERT' then
  if new.revision<>1 then raise exception 'Initial revision required' using errcode='23514'; end if;
 else
  if new.user_id<>old.user_id or new.revision<>old.revision+1 or new.request_id=old.request_id then raise exception 'Stale revision or repeated request' using errcode='23505'; end if;
 end if;
 new.updated_at=clock_timestamp();return new;
end; $$;
revoke all on function cap_sync_internal.guard_public_head() from public,anon,authenticated;
create trigger cap_public_guard before insert or update on public.cap_public_head for each row execute function cap_sync_internal.guard_public_head();