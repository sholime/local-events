'use client';
// Venue admins of one venue: the list, adding one by exact email, and removing.
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { assignVenueAdmin, removeVenueAdmin, type AssignAdminState } from '../actions';

export type VenueAdmin = { userId: string; displayName: string; email: string };

export function VenueAdmins({ venueId, admins }: { venueId: string; admins: VenueAdmin[] }) {
  const t = useTranslations('admin.venueAdmins');
  const [state, action, pending] = useActionState<AssignAdminState, FormData>(assignVenueAdmin.bind(null, venueId), {});
  return (
    <div className="stack">
      {admins.length > 0 ? (
        <ul className="list">
          {admins.map((admin) => (
            <li key={admin.userId} className="row">
              <span>{admin.displayName} <span className="muted">({admin.email})</span></span>
              <form action={removeVenueAdmin.bind(null, venueId, admin.userId)}>
                <button className="button secondary small" type="submit">{t('remove')}</button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('none')}</p>
      )}
      <form action={action} className="stack">
        <label className="stack">
          <span>{t('email')}</span>
          <input type="email" name="email" required autoComplete="off" defaultValue={state.error ? state.email : undefined} key={state.email} />
          <small className="muted">{t('emailHint')}</small>
        </label>
        {state.error && <p className="notice error" role="alert">{t(`errors.${state.error}`)}</p>}
        {state.added && <p className="notice">{t('added', { email: state.added })}</p>}
        <button className="button" type="submit" disabled={pending}>{t('add')}</button>
      </form>
    </div>
  );
}
