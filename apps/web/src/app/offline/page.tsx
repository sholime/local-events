// Shown by the service worker when there is no connection.
import { getTranslations } from 'next-intl/server';

export default async function OfflinePage() {
  const t = await getTranslations('offline');
  return (
    <section className="stack">
      <h1>{t('title')}</h1>
      <p>{t('body')}</p>
    </section>
  );
}
