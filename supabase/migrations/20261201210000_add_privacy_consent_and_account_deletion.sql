-- Privacy: accepting the privacy notice and deleting one's own account.
--
-- Accepting goes through accept_privacy_notice() so the time is always the server's
-- and cannot be back-dated or cleared from the app.
-- Deleting goes through delete_own_account(): it removes the login (auth.users), which
-- removes the profile and roles with it. The audit log keeps that it happened, with
-- the person's id but no name or email.

revoke update (privacy_accepted_at) on table public.users from authenticated;

create function public.accept_privacy_notice()
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  update public.users
  set privacy_accepted_at = coalesce(privacy_accepted_at, now())
  where id = (select auth.uid())
  returning privacy_accepted_at;
$$;

comment on function public.accept_privacy_notice() is
  'Records that the signed-in person accepted the privacy notice (first time only); returns when.';

create function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  -- Someone must always be able to run the platform.
  if exists (
    select 1 from public.role_assignments where user_id = me and role = 'super_admin'
  ) and not exists (
    select 1 from public.role_assignments where role = 'super_admin' and user_id <> me
  ) then
    raise exception 'The last super admin cannot delete their account; make someone else super admin first'
      using errcode = 'P0001';
  end if;

  perform public.write_audit_log('user.delete', 'user', me, null, null);
  -- Remove the roles first, while the profile still exists: their removal is logged with
  -- this person as the actor, which a cascade from auth.users could not do.
  delete from public.role_assignments where user_id = me;
  delete from auth.users where id = me;
end;
$$;

comment on function public.delete_own_account() is
  'Deletes the signed-in person''s account and everything that belongs only to them.';

revoke execute on function public.accept_privacy_notice(), public.delete_own_account()
  from public, anon, authenticated;
grant execute on function public.accept_privacy_notice(), public.delete_own_account()
  to authenticated;
