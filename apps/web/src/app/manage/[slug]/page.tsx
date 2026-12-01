// Venue panel: the venue's details and look. For its venue admins, platform managers and super admins.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { LABELS, type Language } from '@local-events/shared';
import { requireUser } from '@/lib/require-user';
import { canEditVenue, getVenueBySlug } from '@/lib/venues';
import { themeStyle, venueImageUrl } from '@/lib/venue-theme';
import { DetailsForm, ThemeForm } from './forms';
import { ImageField } from './image-field';

export default async function ManageVenuePage({ params }: PageProps<'/manage/[slug]'>) {
  const { slug } = await params;
  await requireUser(`/manage/${slug}`);
  const venue = await getVenueBySlug(slug);
  if (!venue || !(await canEditVenue(venue.id))) notFound();

  const t = await getTranslations('manage');
  const labels = LABELS[(await getLocale()) as Language];
  const point = venue.latitude !== null ? `${venue.latitude}, ${venue.longitude}` : '';

  return (
    <section className="stack">
      <h1>{venue.name}</h1>
      <p><Link href={`/v/${venue.slug}`}>{t('viewPage')}</Link></p>

      <h2>{t('details.title')}</h2>
      <DetailsForm venueId={venue.id} slug={venue.slug} details={{ name: venue.name, address: venue.address, city: venue.city, point }} />

      <h2>{t('theme.title')}</h2>
      <div className="theme-preview" style={themeStyle(venue.theme)}>
        <strong>{venue.name}</strong>
        <span className="button">{t('theme.previewButton')}</span>
      </div>
      <ThemeForm venueId={venue.id} slug={venue.slug} theme={venue.theme} fontLabels={labels.venueFont} />
      <ImageField venueId={venue.id} slug={venue.slug} kind="logo" url={venueImageUrl(venue.theme.logoPath)} />
      <ImageField venueId={venue.id} slug={venue.slug} kind="cover" url={venueImageUrl(venue.theme.coverPath)} />
    </section>
  );
}
