-- How a venue's pages look, and where its images are stored.
--
-- The simplest level of theming agreed for the MVP: one accent colour, a choice of three
-- font styles, a logo and a cover image. Every venue has exactly one theme row, made
-- together with the venue, so pages never have to handle a missing theme.
-- Images live in the public Storage bucket "venue-images", one folder per venue
-- (<venue id>/logo-....png); only that venue's staff may add or remove files there.

create table public.venue_themes (
  venue_id uuid primary key references public.venues (id) on delete cascade,
  accent_color text not null default '#b4442c' check (accent_color ~ '^#[0-9a-f]{6}$'),
  font text not null default 'system' check (font in ('system', 'serif', 'rounded')),
  -- Paths inside the venue-images bucket, or null for none.
  logo_path text check (logo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]+$'),
  cover_path text check (cover_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]+$'),
  updated_at timestamptz not null default now(),
  -- A venue's images must be in its own folder.
  constraint images_in_own_folder check (
    (logo_path is null or split_part(logo_path, '/', 1) = venue_id::text)
    and (cover_path is null or split_part(cover_path, '/', 1) = venue_id::text)
  )
);

comment on table public.venue_themes is 'Accent colour, font, logo and cover image of a venue''s pages.';

create trigger venue_themes_touch_updated_at
  before update on public.venue_themes
  for each row execute function public.touch_updated_at();

-- Every venue gets its theme row, including the ones made before this migration.
create function public.create_venue_theme()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.venue_themes (venue_id) values (new.id);
  return new;
end;
$$;

create trigger venues_create_theme
  after insert on public.venues
  for each row execute function public.create_venue_theme();

insert into public.venue_themes (venue_id) select id from public.venues
on conflict (venue_id) do nothing;

revoke execute on function public.create_venue_theme() from public, anon, authenticated;

-- Seen by whoever can see the venue; changed by the venue's staff.
revoke all on table public.venue_themes from anon, authenticated;
grant select on table public.venue_themes to anon, authenticated;
grant update (accent_color, font, logo_path, cover_path) on table public.venue_themes to authenticated;

alter table public.venue_themes enable row level security;

create policy "Themes are visible with their venue"
  on public.venue_themes for select to anon, authenticated
  using (exists (select 1 from public.venues v where v.id = venue_id));

create policy "Venue staff change the theme"
  on public.venue_themes for update to authenticated
  using (public.can_edit_venue(venue_id))
  with check (public.can_edit_venue(venue_id));

-- ---------------------------------------------------------------------------
-- Images
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-images', 'venue-images', true, 2 * 1024 * 1024, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The folder name of a path as a venue id, or null if it is not one.
create function public.venue_id_from_path(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;

grant execute on function public.venue_id_from_path(text) to authenticated;

-- The bucket is public, so reading needs no rule. Writing is for the venue's staff only.
create policy "Venue staff add images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'venue-images' and public.can_edit_venue(public.venue_id_from_path(name)));

create policy "Venue staff replace images"
  on storage.objects for update to authenticated
  using (bucket_id = 'venue-images' and public.can_edit_venue(public.venue_id_from_path(name)))
  with check (bucket_id = 'venue-images' and public.can_edit_venue(public.venue_id_from_path(name)));

-- Storage needs to see an object before it deletes or replaces it; the public reads it by URL.
create policy "Venue staff see their images"
  on storage.objects for select to authenticated
  using (bucket_id = 'venue-images' and public.can_edit_venue(public.venue_id_from_path(name)));

create policy "Venue staff remove images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'venue-images' and public.can_edit_venue(public.venue_id_from_path(name)));
