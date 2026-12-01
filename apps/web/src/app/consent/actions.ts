'use server';
// Records that the signed-in person accepted the privacy notice.
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/safe-redirect';

export type ConsentState = { error?: 'mustAccept' | 'failed' };

export async function acceptPrivacy(_previous: ConsentState, formData: FormData): Promise<ConsentState> {
  if (formData.get('accept') !== 'on') return { error: 'mustAccept' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('accept_privacy_notice');
  if (error) return { error: 'failed' };
  const next = formData.get('next');
  redirect(safeRedirectPath(typeof next === 'string' ? next : null) as never);
}
