// Tests that Serbian dates come out in Latin script.
import { describe, expect, it } from 'vitest';
import { intlLocale } from './intl-locale';

describe('intlLocale', () => {
  it('formats Serbian dates in Latin script', () => {
    const date = new Intl.DateTimeFormat(intlLocale('sr'), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-12-01T12:00:00Z'));
    expect(date).toBe('1. decembar 2026.');
  });
});
