'use server';
// Server actions of the venue panel. Row level security makes sure only the venue's staff
// change anything; an update that touches no row means the person was not allowed.
import { revalidatePath } from 'next/cache';
import { VenueDetailsInput, VenueThemeInput } from '@local-events/shared';
import { parseCoordinates } from '@/lib/coordinates';
import { createClient } from '@/lib/supabase/server';

export type FormState = { error?: 'invalid' | 'invalidPoint' | 'failed'; saved?: boolean };
export type Details = { name: string; address: string; city: string; point: string };
/** Details form state: keeps what was typed, since React clears the form after each submit. */
export type DetailsState = FormState & { values?: Details };
export type ImageKind = 'logo' | 'cover';

function refresh(slug: string) {
  revalidatePath(`/manage/${slug}`);
  revalidatePath(`/v/${slug}`);
}

export async function updateVenueDetails(
  venueId: string,
  slug: string,
  _previous: DetailsState,
  formData: FormData,
): Promise<DetailsState> {
  const values: Details = {
    name: String(formData.get('name') ?? ''),
    address: String(formData.get('address') ?? ''),
    city: String(formData.get('city') ?? ''),
    point: String(formData.get('point') ?? ''),
  };
  const point = parseCoordinates(values.point);
  if (point === 'invalid') return { error: 'invalidPoint', values };
  const parsed = VenueDetailsInput.safeParse({
    name: formData.get('name'),
    address: formData.get('address'),
    city: formData.get('city'),
    latitude: point?.latitude ?? null,
    longitude: point?.longitude ?? null,
  });
  if (!parsed.success) return { error: 'invalid', values };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('venues')
    .update({
      name: parsed.data.name,
      address: parsed.data.address,
      city: parsed.data.city,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
    })
    .eq('id', venueId)
    .select('id');
  if (error || !data?.length) return { error: 'failed', values };
  refresh(slug);
  return { saved: true, values };
}

export async function updateVenueTheme(
  venueId: string,
  slug: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = VenueThemeInput.safeParse({ accentColor: formData.get('accentColor'), font: formData.get('font') });
  if (!parsed.success) return { error: 'invalid' };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('venue_themes')
    .update({ accent_color: parsed.data.accentColor, font: parsed.data.font })
    .eq('venue_id', venueId)
    .select('venue_id');
  if (error || !data?.length) return { error: 'failed' };
  refresh(slug);
  return { saved: true };
}

const COLUMN: Record<ImageKind, 'logo_path' | 'cover_path'> = { logo: 'logo_path', cover: 'cover_path' };

/** Points the theme at a newly uploaded image (or none) and deletes the image it replaces. */
async function setImage(venueId: string, slug: string, kind: ImageKind, path: string | null): Promise<boolean> {
  if (path !== null && !new RegExp(`^${venueId}/${kind}-[A-Za-z0-9._-]+$`).test(path)) return false;
  const supabase = await createClient();
  const { data: before } = await supabase.from('venue_themes').select(COLUMN[kind]).eq('venue_id', venueId).maybeSingle();
  const { data, error } = await supabase
    .from('venue_themes')
    .update({ [COLUMN[kind]]: path })
    .eq('venue_id', venueId)
    .select('venue_id');
  if (error || !data?.length) return false;
  const oldPath = (before as Record<string, string | null> | null)?.[COLUMN[kind]];
  if (oldPath && oldPath !== path) await supabase.storage.from('venue-images').remove([oldPath]);
  refresh(slug);
  return true;
}

export async function saveVenueImage(venueId: string, slug: string, kind: ImageKind, path: string): Promise<boolean> {
  return setImage(venueId, slug, kind, path);
}

export async function removeVenueImage(venueId: string, slug: string, kind: ImageKind): Promise<void> {
  await setImage(venueId, slug, kind, null);
}
