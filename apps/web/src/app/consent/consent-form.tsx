'use client';
// Checkbox and button for accepting the privacy notice.
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { acceptPrivacy, type ConsentState } from './actions';

export function ConsentForm({ next }: { next: string }) {
  const t = useTranslations('consent');
  const [state, action, pending] = useActionState<ConsentState, FormData>(acceptPrivacy, {});
  return (
    <form action={action} className="stack">
      <input type="hidden" name="next" value={next} />
      <label className="check">
        <input type="checkbox" name="accept" required />
        <span>{t('accept')}</span>
      </label>
      {state.error && <p className="notice error" role="alert">{t(state.error)}</p>}
      <button className="button" type="submit" disabled={pending}>{t('continue')}</button>
    </form>
  );
}
