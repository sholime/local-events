// For pages only signed-in people may see: sends others to sign in, and people who have
// not accepted the privacy notice yet to the consent page first.
import { redirect } from 'next/navigation';
import { getCurrentUser, type CurrentUser } from './current-user';

export async function requireUser(currentPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  const next = encodeURIComponent(currentPath);
  if (!user) redirect(`/sign-in?next=${next}` as never);
  if (!user.privacyAcceptedAt) redirect(`/consent?next=${next}` as never);
  return user;
}
