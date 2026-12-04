import { describe, expect, it } from 'vitest';
import { smartList } from '../mocks/smartList';
import type { SmartListItem, SmartListStore } from '../types';
import {
  bestStore,
  countText,
  daysAgo,
  emptyText,
  GENERATING,
  groupByCategory,
  NOTHING_NOW,
  rhythmText,
  typicalText,
  warningText,
  warningTitle,
} from './smartList';

const TODAY = new Date(2026, 10, 17); // 17/11/2026, local
const base = smartList.items[0] as SmartListItem;

describe('smart list helpers', () => {
  it('groups unchecked items by category in the picker order, uncategorized as Outros', () => {
    const items = [
      { ...base, id: 'a', category: 'MATINAIS' as const },
      { ...base, id: 'b', category: null },
      { ...base, id: 'c', category: 'HORTIFRUTI' as const },
      { ...base, id: 'd', category: 'HORTIFRUTI' as const, checked: true },
    ];
    expect(groupByCategory(items).map((g) => [g.category, g.items.map((i) => i.id)])).toEqual([
      ['HORTIFRUTI', ['c']],
      ['MATINAIS', ['a']],
      ['OUTROS', ['b']],
    ]);
  });

  it('says facts, never predictions', () => {
    const item = { ...base, last_bought_at: '2026-11-08', interval_days: 6.6 };
    expect(daysAgo('2026-11-17', TODAY)).toBe('hoje');
    expect(daysAgo('2026-11-16', TODAY)).toBe('ontem');
    expect(rhythmText(item, TODAY)).toBe('comprado há 9 dias · costuma ser a cada ~7 dias');
    expect(rhythmText(item, TODAY)).not.toMatch(/acab/);
    expect(typicalText({ ...item, typical_quantity: 6, typical_unit: 'UN' })).toBe('6 un');
  });

  it('writes the warning', () => {
    expect(warningTitle('2026-11-14T21:00:00-03:00')).toBe('Falta a nota de sábado');
    // Saturday night in Brasília, already Sunday in UTC.
    expect(warningTitle('2026-11-15T01:00:00+00:00')).toBe('Falta a nota de sábado');
    expect(warningText(1)).toMatch(/^Você riscou 1 item da Lista Inteligente/);
    expect(warningText(5)).toMatch(/^Você riscou 5 itens/);
  });

  it('picks the best store only when it covers something', () => {
    expect(bestStore(smartList)?.name).toBe('Assaí');
    expect(
      bestStore({
        ...smartList,
        stores: [{ ...(smartList.stores[0] as SmartListStore), covered: 0 }],
      }),
    ).toBeNull();
    expect(countText(smartList, 1)).toBe('4 itens · 1 no carrinho');
    expect(countText({ ...smartList, items: smartList.items.slice(0, 1) }, 0)).toBe('1 item');
  });
});

describe('emptyText', () => {
  it('says "being generated" only while a refresh is running', () => {
    const empty = { ...smartList, items: [] };
    expect(emptyText({ ...empty, refreshing: true })).toBe(GENERATING);
    expect(emptyText(empty)).toBe(NOTHING_NOW);
    expect(emptyText({ ...empty, refreshing: false })).toBe(NOTHING_NOW);
  });

  it('does not trust the flag of a copy saved on the device', () => {
    expect(emptyText({ ...smartList, items: [], refreshing: true, offline: true })).toBe(
      NOTHING_NOW,
    );
  });
});
