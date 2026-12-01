'use client';
// Uploads a logo or cover image straight to Supabase Storage (the storage rules check that
// the person works for this venue), then saves its path in the venue's theme.
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { removeVenueImage, saveVenueImage, type ImageKind } from './actions';

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

type Props = { venueId: string; slug: string; kind: ImageKind; url: string | null };

export function ImageField({ venueId, slug, kind, url }: Props) {
  const t = useTranslations('manage.images');
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function upload(file: File) {
    setError(null);
    const extension = TYPES[file.type];
    if (!extension) return setError(t('wrongType'));
    if (file.size > MAX_BYTES) return setError(t('tooBig'));
    const path = `${venueId}/${kind}-${Date.now()}.${extension}`;
    const { error: uploadError } = await createClient()
      .storage.from('venue-images')
      .upload(path, file, { contentType: file.type, cacheControl: '31536000' });
    if (uploadError) return setError(t('failed'));
    if (!(await saveVenueImage(venueId, slug, kind, path))) return setError(t('failed'));
    router.refresh();
  }

  return (
    <div className="stack">
      <span>{t(kind)}</span>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className={kind === 'logo' ? 'venue-logo' : 'venue-cover'} />
      ) : (
        <span className="muted">{t('none')}</span>
      )}
      <div className="row">
        <label className="button secondary small">
          {pending ? t('uploading') : url ? t('replace') : t('choose')}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            disabled={pending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) startTransition(() => upload(file));
            }}
          />
        </label>
        {url && (
          <button
            type="button"
            className="button secondary small"
            disabled={pending}
            onClick={() => startTransition(async () => { await removeVenueImage(venueId, slug, kind); router.refresh(); })}
          >
            {t('remove')}
          </button>
        )}
      </div>
      <small className="muted">{t('hint')}</small>
      {error && <p className="notice error" role="alert">{error}</p>}
    </div>
  );
}
