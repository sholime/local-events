// Public privacy notice. The text lives in the translation files under "privacy".
import { getTranslations } from 'next-intl/server';

const SECTIONS = ['controller', 'data', 'purpose', 'basis', 'processors', 'retention', 'rights'] as const;

export default async function PrivacyPage() {
  const t = await getTranslations('privacy');
  return (
    <article className="stack">
      <h1>{t('title')}</h1>
      <p className="muted">{t('updated')}</p>
      <p className="notice">{t('draft')}</p>
      {SECTIONS.map((section) => (
        <section key={section} className="stack">
          <h2>{t(`sections.${section}.title`)}</h2>
          <p>{t(`sections.${section}.body`)}</p>
        </section>
      ))}
    </article>
  );
}
