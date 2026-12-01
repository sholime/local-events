// The signed-in person's roles, read from role_assignments (each person sees their own rows).
import type { Role } from '@local-events/shared';
import { createClient } from './supabase/server';

export type MyRole = { role: Role; scopeId: string | null };

export async function getMyRoles(userId: string): Promise<MyRole[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('role_assignments').select('role, scope_id').eq('user_id', userId);
  return (data ?? []).map((row) => ({ role: row.role as Role, scopeId: row.scope_id }));
}

export function isSuperAdmin(roles: MyRole[]): boolean {
  return roles.some((r) => r.role === 'super_admin');
}

/** Venues this person manages as platform manager. */
export function managedVenueIds(roles: MyRole[]): string[] {
  return roles.filter((r) => r.role === 'platform_manager' && r.scopeId).map((r) => r.scopeId as string);
}

/** Super admins and platform managers use the app admin panel. */
export function canUseAdminPanel(roles: MyRole[]): boolean {
  return isSuperAdmin(roles) || managedVenueIds(roles).length > 0;
}

/** Venues this person runs as venue admin. */
export function adminVenueIds(roles: MyRole[]): string[] {
  return roles.filter((r) => r.role === 'venue_admin' && r.scopeId).map((r) => r.scopeId as string);
}
