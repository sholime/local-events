'use server';
// Server actions of the app admin panel for venues. The database functions check who may
// do what; these only validate input and turn errors into messages.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { VenueInput } from '@local-events/shared';
import { parseCoordinates } from '@/lib/coordinates';
import { createClient } from '@/lib/supabase/server';

type VenueFormValues = { name: string; slug: string; address: string; city: string; point: string };

export type CreateVenueState = {
  error?: 'invalid' | 'invalidPoint' | 'slugTaken' | 'notAllowed' | 'failed';
  /** What was typed, so the form can show it again after an error. */
  values?: VenueFormValues;
};

export async function createVenue(_previous: CreateVenueState, formData: FormData): Promise<CreateVenueState> {
  const values: VenueFormValues = {
    name: String(formData.get('name') ?? ''),
    slug: String(formData.get('slug') ?? ''),
    address: String(formData.get('address') ?? ''),
    city: String(formData.get('city') ?? ''),
    point: String(formData.get('point') ?? ''),
  };
  const point = parseCoordinates(values.point);
  if (point === 'invalid') return { error: 'invalidPoint', values };
  const parsed = VenueInput.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug'),
    address: formData.get('address'),
    city: formData.get('city'),
    latitude: point?.latitude ?? null,
    longitude: point?.longitude ?? null,
  });
  if (!parsed.success) return { error: 'invalid', values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_venue', {
    venue_name: parsed.data.name,
    venue_slug: parsed.data.slug,
    venue_address: parsed.data.address,
    venue_city: parsed.data.city,
    venue_latitude: parsed.data.latitude ?? undefined,
    venue_longitude: parsed.data.longitude ?? undefined,
  });
  if (error) {
    if (error.code === '23505') return { error: 'slugTaken', values };
    if (error.code === '42501') return { error: 'notAllowed', values };
    return { error: 'failed', values };
  }
  revalidatePath('/admin/venues');
  redirect(`/admin/venues/${data as string}` as never);
}

export async function setVenueStatus(venueId: string, status: 'active' | 'disabled'): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc('set_venue_status', { target_venue_id: venueId, new_status: status });
  revalidatePath(`/admin/venues/${venueId}`);
  revalidatePath('/admin/venues');
}

export type AssignAdminState = { error?: 'noAccount' | 'invalidEmail' | 'failed'; added?: string; email?: string };

export async function assignVenueAdmin(
  venueId: string,
  _previous: AssignAdminState,
  formData: FormData,
): Promise<AssignAdminState> {
  const email = String(formData.get('email') ?? '').trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: 'invalidEmail', email };
  const supabase = await createClient();
  const { error } = await supabase.rpc('assign_venue_admin', { target_venue_id: venueId, admin_email: email });
  if (error) return { error: error.code === 'P0002' ? 'noAccount' : 'failed', email };
  revalidatePath(`/admin/venues/${venueId}`);
  return { added: email };
}

export async function removeVenueAdmin(venueId: string, userId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc('remove_venue_admin', { target_venue_id: venueId, admin_user_id: userId });
  revalidatePath(`/admin/venues/${venueId}`);
}
