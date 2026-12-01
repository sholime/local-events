-- Tests accepting the privacy notice and deleting one's own account.
-- Everything happens inside one transaction that is rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-7000-8000-00000000000a', 'ana@example.com', '{}'),
  ('00000000-0000-7000-8000-00000000000b', 'boss@example.com', '{}');
insert into public.role_assignments (user_id, role, scope_type, scope_id) values
  ('00000000-0000-7000-8000-00000000000a', 'venue_admin', 'venue', '00000000-0000-7000-8000-0000000000f1'),
  ('00000000-0000-7000-8000-00000000000b', 'super_admin', 'platform', null);

-- ---------------------------------------------------------------------------
-- Accepting the privacy notice
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000a", "role": "authenticated"}';

select throws_ok(
  $$ update public.users set privacy_accepted_at = '2000-01-01' where id = '00000000-0000-7000-8000-00000000000a' $$,
  '42501', null,
  'the acceptance time cannot be written directly'
);
select isnt(public.accept_privacy_notice(), null, 'accepting returns the time');

reset role;
create temporary table first_acceptance as
  select privacy_accepted_at from public.users where id = '00000000-0000-7000-8000-00000000000a';
grant select on first_acceptance to authenticated;
set local role authenticated;

select is(
  public.accept_privacy_notice(), (select privacy_accepted_at from first_acceptance),
  'accepting again keeps the first time'
);
select is(
  (select privacy_accepted_at from public.users where id = '00000000-0000-7000-8000-00000000000b'), null,
  'accepting changes only one''s own profile'
);

-- ---------------------------------------------------------------------------
-- Deleting one's own account
-- ---------------------------------------------------------------------------

select lives_ok($$ select public.delete_own_account() $$, 'Ana deletes her account');

reset role;
select is((select count(*)::int from auth.users where email = 'ana@example.com'), 0, 'the login is gone');
select is((select count(*)::int from public.users where email = 'ana@example.com'), 0, 'the profile is gone');
select is(
  (select count(*)::int from public.role_assignments where user_id = '00000000-0000-7000-8000-00000000000a'), 0,
  'her roles are gone'
);
select is(
  (select count(*)::int from public.audit_log where action = 'user.delete' and object_id = '00000000-0000-7000-8000-00000000000a'), 1,
  'the deletion is logged by id'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000b", "role": "authenticated"}';
select throws_ok(
  $$ select public.delete_own_account() $$,
  'P0001', null,
  'the last super admin cannot delete their account'
);

set local role anon;
select throws_ok($$ select public.delete_own_account() $$, '42501', null, 'guests cannot call it');

select * from finish();
rollback;
