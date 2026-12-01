// Top bar: app name, language picker and sign-in or sign-out.
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/lib/current-user';
import { adminVenueIds, canUseAdminPanel, getMyRoles } from '@/lib/roles';
import { firstVenueSlug } from '@/lib/venues';
import { LanguagePicker } from './language-picker';

export async function Header() {
  const t = await getTranslations();
  const user = await getCurrentUser();
  const roles = user ? await getMyRoles(user.id) : [];
  const showAdmin = canUseAdminPanel(roles);
  // Admin panel users reach their venues from there; venue admins get a direct link.
  const venueSlug = showAdmin ? null : await firstVenueSlug(adminVenueIds(roles));
  return (
    <header className="container header">
      <Link href="/" className="brand">{t('app.name')}</Link>
      <nav>
        <LanguagePicker />
        {user ? (
          <>
            {showAdmin && <Link href="/admin/venues" className="button secondary">{t('header.admin')}</Link>}
            {venueSlug && <Link href={`/manage/${venueSlug}`} className="button secondary">{t('header.myVenue')}</Link>}
            <Link href="/account" className="button secondary">{t('header.account')}</Link>
            <form action="/auth/sign-out" method="post">
              <button className="button secondary" type="submit">{t('header.signOut')}</button>
            </form>
          </>
        ) : (
          <Link href="/sign-in" className="button secondary">{t('header.signIn')}</Link>
        )}
      </nav>
    </header>
  );
}
