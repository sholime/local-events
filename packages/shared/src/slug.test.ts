// Tests for slugify.
import { describe, expect, it } from 'vitest';
import { Slug } from './schemas.ts';
import { slugify } from './slug.ts';

describe('slugify', () => {
  it('makes a valid slug from a Serbian name', () => {
    expect(slugify('Pikado & Pivo Bar Čačak')).toBe('pikado-pivo-bar-cacak');
    expect(slugify('Đurin Šank, Žabalj')).toBe('djurin-sank-zabalj');
    expect(Slug.safeParse(slugify('  --Jazz   Klub!! ')).success).toBe(true);
  });
});
