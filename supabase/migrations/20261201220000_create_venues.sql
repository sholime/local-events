-- Venues: the places (bars, clubs) that hold events, each with its own location.
--
-- Who may do what:
--   super admin       creates venues (active at once), approves, disables, edits any venue
--   platform manager  creates venues that wait for a super admin's approval (and becomes
--                     their platform manager); for their venues: edits, disables or enables,
--                     gives and takes away the venue admin role
--   venue admin       edits their own venue's details
--   everyone          sees active venues (public pages, no sign-in needed)
-- Creating, status changes and venue admins go through the functions below, so every
-- such change is checked and logged in one place.

create table public.venues (
  id uuid primary key default public.uuid_v7(),
  -- Used in addresses, e.g. /v/pikado-i-pivo-bar. Lowercase letters, digits and dashes.
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  name text not null check (char_length(trim(name)) between 1 and 120),
  address text not null check (char_length(trim(address)) between 1 and 200),
  city text not null check (char_length(trim(city)) between 1 and 100),
  country_code text not null default 'RS' check (country_code ~ '^[A-Z]{2}$'),
  -- The point on the map; both or neither.
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  constraint location_complete check ((latitude is null) = (longitude is null)),
  time_zone text not null default 'Europe/Belgrade',
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'active', 'disabled')),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.venues is 'Places that hold events. Every venue-owned row elsewhere has a venue_id.';

-- ---------------------------------------------------------------------------
-- Access checks
-- ---------------------------------------------------------------------------

-- Super admin, or platform manager of this venue.
create function public.can_manage_venue(check_venue_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin() or public.has_role('platform_manager', check_venue_id);
$$;

-- Anyone who may change the venue's details: managers above, or its venue admin.
create function public.can_edit_venue(check_venue_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_manage_venue(check_venue_id) or public.has_role('venue_admin', check_venue_id);
$$;

-- ---------------------------------------------------------------------------
-- Changes, each checked and logged
-- ---------------------------------------------------------------------------

create function public.create_venue(
  venue_name text,
  venue_slug text,
  venue_address text,
  venue_city text,
  venue_latitude double precision default null,
  venue_longitude double precision default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
  new_status text;
begin
  if public.is_super_admin() then
    new_status := 'active';
  elsif public.is_platform_manager() then
    new_status := 'pending_approval';
  else
    raise exception 'Only super admins and platform managers can create venues' using errcode = '42501';
  end if;

  insert into public.venues (name, slug, address, city, latitude, longitude, status, created_by)
  values (trim(venue_name), venue_slug, trim(venue_address), trim(venue_city),
          venue_latitude, venue_longitude, new_status, me)
  returning id into new_id;

  -- A platform manager looks after the venues they create.
  if new_status = 'pending_approval' then
    insert into public.role_assignments (user_id, role, scope_type, scope_id, assigned_by)
    values (me, 'platform_manager', 'venue', new_id, me);
  end if;

  perform public.write_audit_log('venue.create', 'venue', new_id, null,
    jsonb_build_object('name', trim(venue_name), 'slug', venue_slug, 'status', new_status));
  return new_id;
end;
$$;

create function public.set_venue_status(target_venue_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_status text;
begin
  select status into old_status from public.venues where id = target_venue_id for update;
  if not found then
    raise exception 'No such venue' using errcode = 'P0002';
  end if;
  if new_status not in ('active', 'disabled') then
    raise exception 'A venue can only be made active or disabled' using errcode = '22023';
  end if;
  -- Approving a new venue is for super admins only; after that its platform manager may
  -- disable and enable it.
  if not (public.is_super_admin()
          or (old_status <> 'pending_approval' and public.has_role('platform_manager', target_venue_id))) then
    raise exception 'Not allowed to change this venue''s status' using errcode = '42501';
  end if;

  update public.venues set status = new_status, updated_at = now() where id = target_venue_id;
  perform public.write_audit_log(
    case when old_status = 'pending_approval' and new_status = 'active' then 'venue.approve'
         when new_status = 'disabled' then 'venue.disable'
         else 'venue.enable' end,
    'venue', target_venue_id,
    jsonb_build_object('status', old_status), jsonb_build_object('status', new_status));
end;
$$;

-- Gives the venue admin role to the person with exactly this email. They must have
-- signed up first. Only an exact match works, so nobody can browse for accounts.
create function public.assign_venue_admin(target_venue_id uuid, admin_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_id uuid;
begin
  if not public.can_manage_venue(target_venue_id) then
    raise exception 'Not allowed to manage this venue' using errcode = '42501';
  end if;
  if not exists (select 1 from public.venues where id = target_venue_id) then
    raise exception 'No such venue' using errcode = 'P0002';
  end if;

  select id into admin_id from public.users where lower(email) = lower(trim(admin_email));
  if admin_id is null then
    raise exception 'No account with this email' using errcode = 'P0002';
  end if;

  insert into public.role_assignments (user_id, role, scope_type, scope_id, assigned_by)
  values (admin_id, 'venue_admin', 'venue', target_venue_id, (select auth.uid()))
  on conflict on constraint one_role_per_scope do nothing;
  return admin_id;
end;
$$;

create function public.remove_venue_admin(target_venue_id uuid, admin_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_venue(target_venue_id) then
    raise exception 'Not allowed to manage this venue' using errcode = '42501';
  end if;
  delete from public.role_assignments
  where user_id = admin_user_id and role = 'venue_admin' and scope_id = target_venue_id;
end;
$$;

-- The venue admins of a venue, for the people who manage it. Names and emails only of
-- the admins, never of other users.
create function public.list_venue_admins(target_venue_id uuid)
returns table (user_id uuid, display_name text, email text, assigned_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.display_name, u.email, r.assigned_at
  from public.role_assignments r
  join public.users u on u.id = r.user_id
  where r.role = 'venue_admin' and r.scope_id = target_venue_id
    and public.can_manage_venue(target_venue_id)
  order by r.assigned_at;
$$;

-- Keeps updated_at current on ordinary edits.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger venues_touch_updated_at
  before update on public.venues
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- API access
-- ---------------------------------------------------------------------------

revoke execute on function
  public.can_manage_venue(uuid),
  public.can_edit_venue(uuid),
  public.create_venue(text, text, text, text, double precision, double precision),
  public.set_venue_status(uuid, text),
  public.assign_venue_admin(uuid, text),
  public.remove_venue_admin(uuid, uuid),
  public.list_venue_admins(uuid),
  public.touch_updated_at()
from public, anon, authenticated;

grant execute on function
  public.can_manage_venue(uuid),
  public.can_edit_venue(uuid),
  public.create_venue(text, text, text, text, double precision, double precision),
  public.set_venue_status(uuid, text),
  public.assign_venue_admin(uuid, text),
  public.remove_venue_admin(uuid, uuid),
  public.list_venue_admins(uuid)
to authenticated;

revoke all on table public.venues from anon, authenticated;
grant select on table public.venues to anon, authenticated;
-- Details only; slug, status and owner change through the functions above.
grant update (name, address, city, country_code, latitude, longitude, time_zone) on table public.venues to authenticated;

alter table public.venues enable row level security;

create policy "Guests see active venues"
  on public.venues for select to anon
  using (status = 'active');

create policy "Signed-in people see active venues; staff also see their own"
  on public.venues for select to authenticated
  using (status = 'active' or public.can_edit_venue(id));

create policy "Staff edit their venue's details"
  on public.venues for update to authenticated
  using (public.can_edit_venue(id))
  with check (public.can_edit_venue(id));

-- Platform managers also see who has roles at their venues.
drop policy "Users read their own roles, super admins read all" on public.role_assignments;
create policy "Users read their own roles; managers read their venues' roles"
  on public.role_assignments for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_super_admin())
    or (scope_type = 'venue' and public.has_role('platform_manager', scope_id))
  );
