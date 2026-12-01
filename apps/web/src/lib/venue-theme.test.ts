// Tests for the theme helpers.
import { describe, expect, it } from 'vitest';
import { textColorOn } from './venue-theme';

describe('textColorOn', () => {
  it('picks white on dark colours and black on light ones', () => {
    expect(textColorOn('#b4442c')).toBe('#ffffff');
    expect(textColorOn('#1d4ed8')).toBe('#ffffff');
    expect(textColorOn('#facc15')).toBe('#000000');
    expect(textColorOn('#ffffff')).toBe('#000000');
  });
});
