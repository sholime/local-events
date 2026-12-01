'use client';
// The venue panel's two forms: venue details, and colour and font.
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { VENUE_FONTS, type VenueFont } from '@local-events/shared';
import { updateVenueDetails, updateVenueTheme, type Details, type DetailsState, type FormState } from './actions';

export function DetailsForm({ venueId, slug, details }: { venueId: string; slug: string; details: Details }) {
  const t = useTranslations('manage.details');
  const [state, action, pending] = useActionState<DetailsState, FormData>(updateVenueDetails.bind(null, venueId, slug), {});
  const values = state.values ?? details;
  return (
    // A new key after each submit remounts the fields with what was typed.
    <form key={JSON.stringify(values)} action={action} className="stack">
      <label className="stack"><span>{t('name')}</span><input name="name" required maxLength={120} defaultValue={values.name} /></label>
      <label className="stack"><span>{t('address')}</span><input name="address" required maxLength={200} defaultValue={values.address} /></label>
      <label className="stack"><span>{t('city')}</span><input name="city" required maxLength={100} defaultValue={values.city} /></label>
      <label className="stack">
        <span>{t('point')}</span>
        <input name="point" inputMode="decimal" placeholder="45.2671, 19.8335" defaultValue={values.point} />
      </label>
      {state.error && <p className="notice error" role="alert">{t(`errors.${state.error}`)}</p>}
      {state.saved && <p className="notice">{t('saved')}</p>}
      <button className="button" type="submit" disabled={pending}>{t('save')}</button>
    </form>
  );
}

export function ThemeForm({
  venueId,
  slug,
  theme,
  fontLabels,
}: {
  venueId: string;
  slug: string;
  theme: { accentColor: string; font: VenueFont };
  fontLabels: Record<VenueFont, string>;
}) {
  const t = useTranslations('manage.theme');
  const [state, action, pending] = useActionState<FormState, FormData>(updateVenueTheme.bind(null, venueId, slug), {});
  return (
    // Remount with the saved values, since React clears the form after each submit.
    <form key={`${theme.accentColor}-${theme.font}`} action={action} className="stack">
      <label className="row">
        <span>{t('accentColor')}</span>
        <input type="color" name="accentColor" defaultValue={theme.accentColor} className="color" />
      </label>
      <label className="stack">
        <span>{t('font')}</span>
        <select name="font" defaultValue={theme.font}>
          {VENUE_FONTS.map((font) => <option key={font} value={font}>{fontLabels[font]}</option>)}
        </select>
      </label>
      {state.error && <p className="notice error" role="alert">{t('failed')}</p>}
      {state.saved && <p className="notice">{t('saved')}</p>}
      <button className="button" type="submit" disabled={pending}>{t('save')}</button>
    </form>
  );
}
