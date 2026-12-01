// App admin panel: the venues this person looks after.
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { LABELS, type Language, type VenueStatus } from '@local-events/shared';
import { requireAdmin } from '@/lib/require-admin';
import { isSuperAdmin, managedVenueIds } from '@/lib/roles';
import { createClient } from '@/lib/supabase/server';

export default async function AdminVenuesPage() {
  const { roles } = await requireAdmin('/admin/venues');
  const t = await getTranslations('admin.venues');
  const labels = LABELS[(await getLocale()) as Language];
  const supabase = await createClient();
  let query = supabase.from('venues').select('id, name, city, status').order('name');
  if (!isSuperAdmin(roles)) query = query.in('id', managedVenueIds(roles));
  const { data: venues } = await query;

  return (
    <section className="stack">
      <h1>{t('title')}</h1>
      <p><Link href="/admin/venues/new" className="button">{t('new')}</Link></p>
      {venues && venues.length > 0 ? (
        <ul className="list">
          {venues.map((venue) => (
            <li key={venue.id}>
              <Link href={`/admin/venues/${venue.id}`}>{venue.name}</Link>
              <span className="muted"> · {venue.city} · {labels.venueStatus[venue.status as VenueStatus]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('empty')}</p>
      )}
    </section>
  );
}
