'use server';
// Deletes the signed-in person's account.
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type DeleteAccountState = { error?: 'mustConfirm' | 'lastSuperAdmin' | 'failed' };

export async function deleteAccount(_previous: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  if (formData.get('confirm') !== 'on') return { error: 'mustConfirm' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_own_account');
  if (error) return { error: error.code === 'P0001' ? 'lastSuperAdmin' : 'failed' };
  // The login no longer exists; clear the cookies in this browser too.
  await supabase.auth.signOut({ scope: 'local' });
  redirect('/?deleted=1' as never);
}
