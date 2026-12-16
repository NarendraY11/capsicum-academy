create table public.cap_public_deletion_requests (
 user_id uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now()
);
alter table public.cap_public_deletion_requests enable row level security;
revoke all on public.cap_public_deletion_requests from public, anon, authenticated;
grant select on public.cap_public_deletion_requests to authenticated;
grant insert(user_id) on public.cap_public_deletion_requests to authenticated;
create policy cap_public_deletion_read on public.cap_public_deletion_requests for select to authenticated
 using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy cap_public_deletion_insert on public.cap_public_deletion_requests for insert to authenticated
 with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
