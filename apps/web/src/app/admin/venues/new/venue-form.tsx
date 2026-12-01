'use client';
// Form for a new venue. The address part (slug) follows the name until edited by hand.
import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { slugify } from '@local-events/shared';
import { createVenue, type CreateVenueState } from '../actions';

export function VenueForm() {
  const t = useTranslations('admin.venueForm');
  const [state, action, pending] = useActionState<CreateVenueState, FormData>(createVenue, {});
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  // React clears a form after each submit; after an error, show what was typed again.
  const values = state.values;
  return (
    <form action={action} className="stack" key={JSON.stringify(values ?? {})}>
      <label className="stack">
        <span>{t('name')}</span>
        <input name="name" required maxLength={120} defaultValue={values?.name} onChange={(e) => !slugEdited && setSlug(slugify(e.target.value))} />
      </label>
      <label className="stack">
        <span>{t('slug')}</span>
        <input
          name="slug"
          required
          value={slug}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          minLength={3}
          maxLength={60}
          onChange={(e) => { setSlugEdited(true); setSlug(e.target.value); }}
        />
        <small className="muted">{t('slugHint')}</small>
      </label>
      <label className="stack">
        <span>{t('address')}</span>
        <input name="address" required maxLength={200} defaultValue={values?.address} autoComplete="street-address" />
      </label>
      <label className="stack">
        <span>{t('city')}</span>
        <input name="city" required maxLength={100} defaultValue={values?.city} autoComplete="address-level2" />
      </label>
      <label className="stack">
        <span>{t('point')}</span>
        <input name="point" inputMode="decimal" defaultValue={values?.point} placeholder="45.2671, 19.8335" />
        <small className="muted">{t('pointHint')}</small>
      </label>
      {state.error && <p className="notice error" role="alert">{t(`errors.${state.error}`)}</p>}
      <button className="button" type="submit" disabled={pending}>{pending ? t('saving') : t('create')}</button>
    </form>
  );
}
