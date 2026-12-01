// For app admin pages: only super admins and platform managers; everyone else gets "not found".
import { notFound } from 'next/navigation';
import { canUseAdminPanel, getMyRoles, type MyRole } from './roles';
import { requireUser } from './require-user';
import type { CurrentUser } from './current-user';

export async function requireAdmin(currentPath: string): Promise<{ user: CurrentUser; roles: MyRole[] }> {
  const user = await requireUser(currentPath);
  const roles = await getMyRoles(user.id);
  if (!canUseAdminPanel(roles)) notFound();
  return { user, roles };
}
