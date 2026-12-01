// Maps an app language to the locale used for formatting dates and numbers.
// Plain "sr" would format in Cyrillic; the app is in Latin script.
import type { Language } from '@local-events/shared';

const INTL_LOCALES: Record<Language, string> = { sr: 'sr-Latn-RS', en: 'en-GB' };

export function intlLocale(language: Language): string {
  return INTL_LOCALES[language];
}
