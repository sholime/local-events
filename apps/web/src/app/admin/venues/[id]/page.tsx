// App admin panel: one venue, its status and its venue admins.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { LABELS, type Language, type VenueStatus } from '@local-events/shared';
import { requireAdmin } from '@/lib/require-admin';
import { isSuperAdmin, managedVenueIds } from '@/lib/roles';
import { createClient } from '@/lib/supabase/server';
import { setVenueStatus } from '../actions';
import { VenueAdmins, type VenueAdmin } from './venue-admins';

export default async function AdminVenuePage({ params }: PageProps<'/admin/venues/[id]'>) {
  const { id } = await params;
  const { roles } = await requireAdmin(`/admin/venues/${id}`);
  const superAdmin = isSuperAdmin(roles);
  if (!superAdmin && !managedVenueIds(roles).includes(id)) notFound();

  const supabase = await createClient();
  const { data: venue } = await supabase
    .from('venues')
    .select('id, name, slug, address, city, latitude, longitude, status')
    .eq('id', id)
    .maybeSingle();
  if (!venue) notFound();
  const { data: adminRows } = await supabase.rpc('list_venue_admins', { target_venue_id: id });
  const admins: VenueAdmin[] = ((adminRows ?? []) as { user_id: string; display_name: string; email: string }[]).map(
    (row) => ({ userId: row.user_id, displayName: row.display_name, email: row.email }),
  );

  const t = await getTranslations('admin.venue');
  const labels = LABELS[(await getLocale()) as Language];
  const status = venue.status as VenueStatus;
  const canApprove = superAdmin && status === 'pending_approval';
  const canToggle = status !== 'pending_approval';

  return (
    <section className="stack">
      <h1>{venue.name}</h1>
      <dl className="stack">
        <div><dt className="muted">{t('status')}</dt><dd>{labels.venueStatus[status]}</dd></div>
        <div><dt className="muted">{t('address')}</dt><dd>{venue.address}, {venue.city}</dd></div>
        <div><dt className="muted">{t('slug')}</dt><dd>/v/{venue.slug}</dd></div>
        <div>
          <dt className="muted">{t('point')}</dt>
          <dd>
            {venue.latitude !== null ? (
              <a href={`https://www.google.com/maps?q=${venue.latitude},${venue.longitude}`} target="_blank" rel="noreferrer">
                {venue.latitude}, {venue.longitude}
              </a>
            ) : (
              <span className="muted">{t('noPoint')}</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="row">
        <Link href={`/manage/${venue.slug}`}>{t('openPanel')}</Link>
        <Link href={`/v/${venue.slug}`}>{t('viewPage')}</Link>
      </p>
      {canApprove && (
        <form action={setVenueStatus.bind(null, id, 'active')}>
          <button className="button" type="submit">{t('approve')}</button>
        </form>
      )}
      {canToggle && (
        <form action={setVenueStatus.bind(null, id, status === 'active' ? 'disabled' : 'active')}>
          <button className="button secondary" type="submit">{status === 'active' ? t('disable') : t('enable')}</button>
        </form>
      )}
      <h2>{t('admins')}</h2>
      <VenueAdmins venueId={id} admins={admins} />
    </section>
  );
}
