import { describe, expect, it } from 'vitest';
import { uniqueCategories } from './CategoryTiles';
import type { Category } from '@/data/music/types';

const category = (title: string, browseId: string, params: string | null = null): Category => ({
  title, color: 'rgb(10, 20, 30)', link: { browseId, params },
});

describe('Explore categories', () => {
  it('keeps the service order and removes duplicate destinations', () => {
    const first = category('Chill', 'FEchill');
    const second = category('Focus', 'FEfocus');
    const variant = category('Focus mix', 'FEfocus', 'mix');
    expect(uniqueCategories([
      { title: 'Moods', categories: [first, second] },
      { title: 'Genres', categories: [first, variant] },
    ])).toEqual([first, second, variant]);
  });
});
