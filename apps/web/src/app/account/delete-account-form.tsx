'use client';
// Confirmation checkbox and button for deleting the account.
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { deleteAccount, type DeleteAccountState } from './actions';

export function DeleteAccountForm() {
  const t = useTranslations('account');
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccount, {});
  return (
    <form action={action} className="stack">
      <label className="check">
        <input type="checkbox" name="confirm" required />
        <span>{t('deleteConfirm')}</span>
      </label>
      {state.error && <p className="notice error" role="alert">{t(state.error)}</p>}
      <button className="button danger" type="submit" disabled={pending}>{pending ? t('deleting') : t('delete')}</button>
    </form>
  );
}
