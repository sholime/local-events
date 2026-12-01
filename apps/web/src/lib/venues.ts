// Loads a venue and its theme by slug. Row level security decides whether the person may see it:
// guests see active venues, staff also see their own in any status.
import { createClient } from './supabase/server';
import { themeFromRow, type VenueTheme } from './venue-theme';

export type Venue = {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  status: 'pending_approval' | 'active' | 'disabled';
  theme: VenueTheme;
};

export async function getVenueBySlug(slug: string): Promise<Venue | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('venues')
    .select('id, slug, name, address, city, latitude, longitude, status, venue_themes (accent_color, font, logo_path, cover_path)')
    .eq('slug', slug)
    .maybeSingle();
  if (!data) return null;
  const themeRow = Array.isArray(data.venue_themes) ? data.venue_themes[0] : data.venue_themes;
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    address: data.address,
    city: data.city,
    latitude: data.latitude,
    longitude: data.longitude,
    status: data.status,
    theme: themeFromRow(themeRow ?? null),
  };
}

export async function canEditVenue(venueId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('can_edit_venue', { check_venue_id: venueId });
  return data === true;
}

/** Slug of the first of these venues, for the header's "My venue" link. */
export async function firstVenueSlug(venueIds: string[]): Promise<string | null> {
  if (!venueIds.length) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('venues').select('slug').in('id', venueIds).order('name').limit(1);
  return data?.[0]?.slug ?? null;
}
