-- Tests venues: who creates, approves, edits and sees them, and venue admin assignment.
-- Everything happens inside one transaction that is rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- Boss is super admin, Petra platform manager (of a venue made below), Vera and Ana plain users.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-7000-8000-00000000000b', 'boss@example.com', '{}'),
  ('00000000-0000-7000-8000-00000000000c', 'petra@example.com', '{}'),
  ('00000000-0000-7000-8000-00000000000d', 'Vera@Example.com', '{}'),
  ('00000000-0000-7000-8000-00000000000a', 'ana@example.com', '{}');
insert into public.role_assignments (user_id, role, scope_type, scope_id) values
  ('00000000-0000-7000-8000-00000000000b', 'super_admin', 'platform', null),
  -- Petra already manages some other venue, so she counts as a platform manager.
  ('00000000-0000-7000-8000-00000000000c', 'platform_manager', 'venue', '00000000-0000-7000-8000-0000000000f9');

create temporary table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

-- ---------------------------------------------------------------------------
-- Creating
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000a", "role": "authenticated"}';
select throws_ok(
  $$ select public.create_venue('Ana bar', 'ana-bar', 'Ulica 1', 'Novi Sad') $$,
  '42501', null, 'a plain user cannot create a venue'
);
select throws_ok(
  $$ insert into public.venues (name, slug, address, city) values ('X', 'xxx', 'Y', 'Z') $$,
  '42501', null, 'venues cannot be inserted directly'
);

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000b", "role": "authenticated"}';
insert into ids values ('pikado', public.create_venue('Pikado i pivo bar', 'pikado-i-pivo', 'Bulevar 5', 'Novi Sad', 45.2671, 19.8335));
select is((select status from public.venues where slug = 'pikado-i-pivo'), 'active', 'a super admin''s venue is active at once');
select throws_ok(
  $$ select public.create_venue('Dupli', 'pikado-i-pivo', 'A', 'B') $$,
  '23505', null, 'slugs are unique'
);
select throws_ok(
  $$ select public.create_venue('Lat only', 'lat-only', 'A', 'B', 45.0, null) $$,
  '23514', null, 'a map point needs both coordinates'
);

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000c", "role": "authenticated"}';
insert into ids values ('jazz', public.create_venue('Jazz klub', 'jazz-klub', 'Trg 2', 'Beograd'));
select is((select status from public.venues where slug = 'jazz-klub'), 'pending_approval', 'a platform manager''s venue waits for approval');
select ok(public.has_role('platform_manager', (select id from ids where name = 'jazz')), 'and she manages it');
select throws_ok(
  $$ select public.set_venue_status((select id from ids where name = 'jazz'), 'active') $$,
  '42501', null, 'she cannot approve it herself'
);
select throws_ok(
  $$ select public.set_venue_status((select id from ids where name = 'pikado'), 'disabled') $$,
  '42501', null, 'she cannot disable a venue she does not manage'
);

-- ---------------------------------------------------------------------------
-- Who sees what
-- ---------------------------------------------------------------------------

set local role anon;
select results_eq($$ select slug from public.venues order by slug $$, array['pikado-i-pivo'], 'guests see only active venues');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000a", "role": "authenticated"}';
select results_eq($$ select slug from public.venues order by slug $$, array['pikado-i-pivo'], 'plain users see only active venues');

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000c", "role": "authenticated"}';
select results_eq($$ select slug from public.venues order by slug $$, array['jazz-klub', 'pikado-i-pivo'], 'a platform manager also sees her pending venue');

-- ---------------------------------------------------------------------------
-- Approving and status
-- ---------------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000b", "role": "authenticated"}';
select lives_ok($$ select public.set_venue_status((select id from ids where name = 'jazz'), 'active') $$, 'a super admin approves');

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000c", "role": "authenticated"}';
select lives_ok($$ select public.set_venue_status((select id from ids where name = 'jazz'), 'disabled') $$, 'her platform manager disables it after approval');

reset role;
select results_eq(
  $$ select action from public.audit_log where object_type = 'venue' order by created_at, id $$,
  array['venue.create', 'venue.create', 'venue.approve', 'venue.disable'],
  'creating, approving and disabling are logged'
);

-- ---------------------------------------------------------------------------
-- Venue admins
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000a", "role": "authenticated"}';
select throws_ok(
  $$ select public.assign_venue_admin((select id from ids where name = 'pikado'), 'ana@example.com') $$,
  '42501', null, 'a plain user cannot make venue admins'
);

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000b", "role": "authenticated"}';
select is(
  public.assign_venue_admin((select id from ids where name = 'pikado'), '  vera@example.COM '),
  '00000000-0000-7000-8000-00000000000d'::uuid,
  'the email match ignores case and spaces'
);
select throws_ok(
  $$ select public.assign_venue_admin((select id from ids where name = 'pikado'), 'nobody@example.com') $$,
  'P0002', null, 'an unknown email is refused'
);
select is((select count(*)::int from public.list_venue_admins((select id from ids where name = 'pikado'))), 1, 'the super admin lists the venue admins');

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000c", "role": "authenticated"}';
select is((select count(*)::int from public.list_venue_admins((select id from ids where name = 'pikado'))), 0, 'other venues'' admins stay hidden from a platform manager');
select lives_ok(
  $$ select public.assign_venue_admin((select id from ids where name = 'jazz'), 'ana@example.com') $$,
  'a platform manager makes a venue admin for her venue'
);

-- Vera, venue admin of Pikado.
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000d", "role": "authenticated"}';
select lives_ok(
  $$ update public.venues set address = 'Bulevar 7' where slug = 'pikado-i-pivo' $$,
  'a venue admin edits her venue''s details'
);
update public.venues set address = 'Hack 1' where slug = 'jazz-klub';
select throws_ok(
  $$ update public.venues set status = 'active' where slug = 'pikado-i-pivo' $$,
  '42501', null, 'a venue admin cannot change the status directly'
);

reset role;
select is((select address from public.venues where slug = 'jazz-klub'), 'Trg 2', 'and cannot edit another venue');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$ select public.remove_venue_admin((select id from ids where name = 'pikado'), '00000000-0000-7000-8000-00000000000d') $$,
  'a super admin removes a venue admin'
);

select * from finish();
rollback;
