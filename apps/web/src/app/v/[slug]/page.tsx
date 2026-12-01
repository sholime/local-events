// A venue's public page, in the venue's own colours and font. Upcoming events come in a later step.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { canEditVenue, getVenueBySlug } from '@/lib/venues';
import { themeStyle, venueImageUrl } from '@/lib/venue-theme';

export async function generateMetadata({ params }: PageProps<'/v/[slug]'>): Promise<Metadata> {
  const venue = await getVenueBySlug((await params).slug);
  if (!venue) return {};
  const cover = venueImageUrl(venue.theme.coverPath);
  return {
    title: venue.name,
    description: `${venue.address}, ${venue.city}`,
    openGraph: { title: venue.name, images: cover ? [cover] : undefined },
  };
}

export default async function VenuePage({ params }: PageProps<'/v/[slug]'>) {
  const venue = await getVenueBySlug((await params).slug);
  if (!venue) notFound();
  const t = await getTranslations('venuePage');
  const staff = await canEditVenue(venue.id);
  const logo = venueImageUrl(venue.theme.logoPath);
  const cover = venueImageUrl(venue.theme.coverPath);
  const mapUrl =
    venue.latitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${venue.latitude},${venue.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.address}, ${venue.city}`)}`;

  return (
    <article className="venue stack" style={themeStyle(venue.theme)}>
      {venue.status !== 'active' && <p className="notice">{t('notPublic')}</p>}
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element -- images come from Supabase Storage as they are
        <img className="venue-cover" src={cover} alt="" />
      )}
      <header className="venue-head">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="venue-logo" src={logo} alt={t('logoAlt', { name: venue.name })} />
        )}
        <div>
          <h1>{venue.name}</h1>
          <p className="muted">{venue.address}, {venue.city}</p>
        </div>
      </header>
      <p><a className="button" href={mapUrl} target="_blank" rel="noreferrer">{t('directions')}</a></p>
      <section className="stack">
        <h2>{t('upcoming')}</h2>
        <p className="muted">{t('noEvents')}</p>
      </section>
      {staff && <p><Link href={`/manage/${venue.slug}`}>{t('edit')}</Link></p>}
    </article>
  );
}
