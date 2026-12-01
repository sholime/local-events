// Tests for parseCoordinates.
import { describe, expect, it } from 'vitest';
import { parseCoordinates } from './coordinates';

describe('parseCoordinates', () => {
  it('reads the Google Maps format', () => {
    expect(parseCoordinates('45.2671, 19.8335')).toEqual({ latitude: 45.2671, longitude: 19.8335 });
    expect(parseCoordinates(' -33.86 151.2 ')).toEqual({ latitude: -33.86, longitude: 151.2 });
  });
  it('treats empty as no point', () => {
    expect(parseCoordinates('  ')).toBeNull();
  });
  it('rejects anything else', () => {
    for (const text of ['45.2671', 'Novi Sad', '95, 19', '45, 190']) expect(parseCoordinates(text)).toBe('invalid');
  });
});
