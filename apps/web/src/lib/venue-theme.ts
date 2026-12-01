// Turns a venue's theme into CSS variables and image addresses for its pages.
import type { CSSProperties } from 'react';
import type { VenueFont } from '@local-events/shared';

export type VenueTheme = {
  accentColor: string;
  font: VenueFont;
  logoPath: string | null;
  coverPath: string | null;
};

// Only fonts phones already have, so pages load fast and need no font files.
const FONT_STACKS: Record<VenueFont, string> = {
  system: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  serif: "Georgia, 'Times New Roman', 'Noto Serif', serif",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif",
};

/** Black or white, whichever reads better on the given #rrggbb background. */
export function textColorOn(hex: string): '#000000' | '#ffffff' {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Compare contrast with black (L + 0.05) / 0.05 against white 1.05 / (L + 0.05).
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff';
}

export function themeStyle(theme: Pick<VenueTheme, 'accentColor' | 'font'>): CSSProperties {
  return {
    '--accent': theme.accentColor,
    '--accent-fg': textColorOn(theme.accentColor),
    fontFamily: FONT_STACKS[theme.font],
  } as CSSProperties;
}

/** Public address of a file in the venue-images bucket. */
export function venueImageUrl(path: string | null): string | null {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${path}`;
}

export function themeFromRow(row: {
  accent_color: string;
  font: string;
  logo_path: string | null;
  cover_path: string | null;
} | null): VenueTheme {
  return {
    accentColor: row?.accent_color ?? '#b4442c',
    font: (row?.font ?? 'system') as VenueFont,
    logoPath: row?.logo_path ?? null,
    coverPath: row?.cover_path ?? null,
  };
}
