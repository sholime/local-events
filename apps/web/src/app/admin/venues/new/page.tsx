// App admin panel: create a venue.
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/require-admin';
import { isSuperAdmin } from '@/lib/roles';
import { VenueForm } from './venue-form';

export default async function NewVenuePage() {
  const { roles } = await requireAdmin('/admin/venues/new');
  const t = await getTranslations('admin.venueForm');
  return (
    <section className="stack">
      <h1>{t('title')}</h1>
      {!isSuperAdmin(roles) && <p className="notice">{t('needsApproval')}</p>}
      <VenueForm />
    </section>
  );
}
