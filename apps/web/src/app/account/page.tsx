// The signed-in person's account: who they are, and deleting the account.
import { getLocale, getTranslations } from 'next-intl/server';
import type { Language } from '@local-events/shared';
import { intlLocale } from '@/i18n/intl-locale';
import { requireUser } from '@/lib/require-user';
import { DeleteAccountForm } from './delete-account-form';

export default async function AccountPage() {
  const user = await requireUser('/account');
  const t = await getTranslations('account');
  const dateFormat = new Intl.DateTimeFormat(intlLocale((await getLocale()) as Language), { dateStyle: 'long' });
  return (
    <section className="stack">
      <h1>{t('title')}</h1>
      <dl className="stack">
        <div><dt className="muted">{t('name')}</dt><dd>{user.displayName}</dd></div>
        <div><dt className="muted">{t('email')}</dt><dd>{user.email}</dd></div>
      </dl>
      {user.privacyAcceptedAt && (
        <p className="muted">
          {t('privacyAccepted', { date: dateFormat.format(new Date(user.privacyAcceptedAt)) })}
        </p>
      )}
      <h2>{t('deleteTitle')}</h2>
      <p>{t('deleteIntro')}</p>
      <DeleteAccountForm />
    </section>
  );
}
