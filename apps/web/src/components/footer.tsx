// Bottom of every page: link to the privacy notice.
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export async function Footer() {
  const t = await getTranslations('footer');
  return (
    <footer className="container footer">
      <Link href="/privacy">{t('privacy')}</Link>
    </footer>
  );
}
