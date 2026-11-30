import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CATEGORY_LIST, categoryIconUrl, categoryLabel } from './categories';

describe('categories', () => {
  it('covers the 23 enum values, each with a label and an icon file', () => {
    expect(CATEGORY_LIST).toHaveLength(23);
    expect(Object.keys(CATEGORIES).sort()).toEqual([...CATEGORY_LIST].sort());
    for (const category of CATEGORY_LIST) {
      const file = resolve(__dirname, '../../public', categoryIconUrl(category).slice(1));
      expect(existsSync(file), file).toBe(true);
    }
  });

  it('labels', () => {
    expect(categoryLabel('LATICÍNIOS')).toBe('Laticínios');
    expect(categoryLabel('PEIXES E FRUTOS DO MAR')).toBe('Peixes e frutos do mar');
    expect(categoryLabel(null)).toBe('Sem categoria');
    expect(categoryIconUrl('CARNES')).toBe('/categories/cut-of-meat.svg');
  });
});
