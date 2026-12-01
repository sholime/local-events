-- Tests venue themes and who may store venue images.
-- Everything happens inside one transaction that is rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-7000-8000-00000000000b', 'boss@example.com', '{}'),
  ('00000000-0000-7000-8000-00000000000d', 'vera@example.com', '{}'),
  ('00000000-0000-7000-8000-00000000000a', 'ana@example.com', '{}');
insert into public.role_assignments (user_id, role, scope_type, scope_id) values
  ('00000000-0000-7000-8000-00000000000b', 'super_admin', 'platform', null);

-- Two venues made directly, as the functions would, plus Vera as venue admin of the first.
insert into public.venues (id, name, slug, address, city, status) values
  ('00000000-0000-7000-8000-0000000000f1', 'Pikado', 'pikado', 'A 1', 'Novi Sad', 'active'),
  ('00000000-0000-7000-8000-0000000000f2', 'Jazz', 'jazz', 'B 2', 'Beograd', 'active');
insert into public.role_assignments (user_id, role, scope_type, scope_id) values
  ('00000000-0000-7000-8000-00000000000d', 'venue_admin', 'venue', '00000000-0000-7000-8000-0000000000f1');

select is((select count(*)::int from public.venue_themes), 2, 'every new venue gets a theme');
select is((select accent_color from public.venue_themes where venue_id = '00000000-0000-7000-8000-0000000000f1'), '#b4442c', 'with the default colour');

set local role anon;
select is((select font from public.venue_themes where venue_id = '00000000-0000-7000-8000-0000000000f1'), 'system', 'guests read the theme of an active venue');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000d", "role": "authenticated"}';
select lives_ok(
  $$ update public.venue_themes set accent_color = '#1d4ed8', font = 'serif',
       logo_path = '00000000-0000-7000-8000-0000000000f1/logo-1.png'
     where venue_id = '00000000-0000-7000-8000-0000000000f1' $$,
  'the venue admin changes their venue''s theme'
);
select throws_ok(
  $$ update public.venue_themes set logo_path = '00000000-0000-7000-8000-0000000000f2/logo.png'
     where venue_id = '00000000-0000-7000-8000-0000000000f1' $$,
  '23514', null, 'a logo must be in the venue''s own folder'
);
select throws_ok(
  $$ update public.venue_themes set accent_color = 'red' where venue_id = '00000000-0000-7000-8000-0000000000f1' $$,
  '23514', null, 'colours are #rrggbb'
);
update public.venue_themes set accent_color = '#000000' where venue_id = '00000000-0000-7000-8000-0000000000f2';

reset role;
select is((select accent_color from public.venue_themes where venue_id = '00000000-0000-7000-8000-0000000000f2'), '#b4442c', 'she cannot change another venue''s theme');

-- Storage: files go into storage.objects; the API checks these same rules.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000d", "role": "authenticated"}';
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('venue-images', '00000000-0000-7000-8000-0000000000f1/logo-1.png', '00000000-0000-7000-8000-00000000000d') $$,
  'the venue admin uploads into their venue''s folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('venue-images', '00000000-0000-7000-8000-0000000000f2/logo.png', '00000000-0000-7000-8000-00000000000d') $$,
  '42501', null, 'but not into another venue''s folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('venue-images', 'random/logo.png', '00000000-0000-7000-8000-00000000000d') $$,
  '42501', null, 'nor outside any venue folder'
);

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000a", "role": "authenticated"}';
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('venue-images', '00000000-0000-7000-8000-0000000000f1/x.png', '00000000-0000-7000-8000-00000000000a') $$,
  '42501', null, 'a plain user cannot upload venue images'
);

select is(
  (select count(*)::int from storage.objects where bucket_id = 'venue-images'), 0,
  'nor see them through the API (which it needs to replace or delete them)'
);

set local request.jwt.claims = '{"sub": "00000000-0000-7000-8000-00000000000d", "role": "authenticated"}';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'venue-images'), 1,
  'the venue admin sees their venue''s images, so the API can replace or delete them'
);

select * from finish();
rollback;
