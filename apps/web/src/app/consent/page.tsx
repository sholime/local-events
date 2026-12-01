// Asks a signed-in person to accept the privacy notice; shown after the first sign-in.
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/lib/current-user';
import { safeRedirectPath } from '@/lib/safe-redirect';
import { ConsentForm } from './consent-form';

export default async function ConsentPage({ searchParams }: PageProps<'/consent'>) {
  const { next } = await searchParams;
  const nextPath = safeRedirectPath(typeof next === 'string' ? next : null);
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(nextPath)}` as never);
  if (user.privacyAcceptedAt) redirect(nextPath as never);

  const t = await getTranslations('consent');
  return (
    <section className="stack">
      <h1>{t('title')}</h1>
      <p>{t('intro')}</p>
      <p><Link href="/privacy" target="_blank">{t('read')}</Link></p>
      <ConsentForm next={nextPath} />
    </section>
  );
}
