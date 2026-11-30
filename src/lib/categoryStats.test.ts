import { describe, expect, it } from 'vitest';
import type { ItemCategory, Purchase, PurchaseItem } from '../types';
import { formatShortMonth, formatWholeCurrency } from './format';
import {
  categoryHistory,
  categoryItems,
  categoryRing,
  categoryTotals,
  percentChange,
  spreadAngles,
} from './purchase';

const item = (category: ItemCategory | null, total_amount: number) =>
  ({ category, total_amount }) as PurchaseItem;
const purchase = (purchased_at: string, items: PurchaseItem[]) =>
  ({ purchased_at, items }) as Purchase;

describe('categoryTotals', () => {
  it('sums per category, folds null into OUTROS and puts OUTROS last', () => {
    const list = [
      purchase('2026-11-10T10:00:00', [item('CARNES', 10.1), item(null, 50), item('DOCES', 0.2)]),
      purchase('2026-11-02T10:00:00', [item('CARNES', 20.2), item('OUTROS', 1), item('PET', 0)]),
    ];
    expect(categoryTotals(list)).toEqual([
      { category: 'CARNES', total: 30.3 },
      { category: 'DOCES', total: 0.2 },
      { category: 'OUTROS', total: 51 },
    ]);
  });
});

describe('categoryRing', () => {
  it('keeps the 7 biggest and groups the rest into OUTROS, adding up to every item', () => {
    const cats: ItemCategory[] = [
      'CARNES',
      'HORTIFRUTI',
      'LATICÍNIOS',
      'MERCEARIA',
      'BEBIDAS',
      'PADARIA',
      'DOCES',
      'PET',
      'BAZAR',
    ];
    const items = cats.map((c, i) => item(c, 90 - i * 10)); // 90, 80, …, 10
    const ring = categoryRing([purchase('2026-11-10T10:00:00', [...items, item(null, 5)])]);
    expect(ring.map((s) => s.category)).toEqual([...cats.slice(0, 7), 'OUTROS']);
    expect(ring.at(-1)).toEqual({ category: 'OUTROS', total: 20 + 10 + 5 });
    expect(ring.reduce((sum, s) => sum + s.total, 0)).toBe(455);
  });

  it('has no OUTROS entry when nothing goes there', () => {
    expect(categoryRing([purchase('2026-11-10T10:00:00', [item('CARNES', 5)])])).toEqual([
      { category: 'CARNES', total: 5 },
    ]);
  });

  it('is only OUTROS when no item has a real category', () => {
    const ring = categoryRing([
      purchase('2026-11-10T10:00:00', [item(null, 5), item('OUTROS', 2)]),
    ]);
    expect(ring).toEqual([{ category: 'OUTROS', total: 7 }]);
  });
});

describe('categoryItems', () => {
  it("lists only the month's lines of the category (null as OUTROS), biggest first", () => {
    const list = [
      purchase('2026-02-03T10:00:00', [item('CARNES', 10), item(null, 3), item('CARNES', 25)]),
      purchase('2026-02-01T10:00:00', [item('OUTROS', 7), item('CARNES', 0)]),
      purchase('2026-01-20T10:00:00', [item('CARNES', 99)]),
    ];
    const totals = (category: ItemCategory) =>
      categoryItems(list, category, '2026-02').map((e) => e.item.total_amount);
    expect(totals('CARNES')).toEqual([25, 10]);
    expect(totals('OUTROS')).toEqual([7, 3]);
  });
});

describe('categoryHistory', () => {
  const list = [
    purchase('2026-02-03T10:00:00', [item('CARNES', 40), item(null, 3)]),
    purchase('2025-12-20T10:00:00', [item('CARNES', 30), item('OUTROS', 2)]),
    purchase('2025-08-01T10:00:00', [item('CARNES', 99)]), // outside the 6 months
  ];

  it('returns 6 consecutive months across the year, zeros included', () => {
    expect(categoryHistory(list, 'CARNES', '2026-02').map((m) => [m.key, m.total])).toEqual([
      ['2025-09', 0],
      ['2025-10', 0],
      ['2025-11', 0],
      ['2025-12', 30],
      ['2026-01', 0],
      ['2026-02', 40],
    ]);
  });

  it('OUTROS also holds uncategorized items', () => {
    expect(categoryHistory(list, 'OUTROS', '2026-02').map((m) => m.total)).toEqual([
      0, 0, 0, 2, 0, 3,
    ]);
  });
});

describe('percentChange', () => {
  it('rounds, and is null when there is nothing to compare to', () => {
    expect(percentChange(118, 100)).toBe(18);
    expect(percentChange(50, 200)).toBe(-75);
    expect(percentChange(10, 0)).toBeNull();
  });
});

describe('spreadAngles', () => {
  it('leaves well-spaced angles alone', () => {
    expect(spreadAngles([0, 90, 180, 270], 40)).toEqual([0, 90, 180, 270]);
  });

  it('pushes crowded neighbours apart, including across 360°', () => {
    const out = spreadAngles([100, 104, 108, 300, 350, 355], 40);
    const sorted = [...out].sort((a, b) => a - b);
    const wrapped = [...sorted.slice(1), (sorted[0] as number) + 360];
    wrapped.forEach((next, i) =>
      expect(next - (sorted[i] as number)).toBeGreaterThanOrEqual(40 - 1e-9),
    );
  });
});

it('formatShortMonth', () => {
  expect(formatShortMonth(new Date('2026-11-01T00:00:00'))).toBe('nov');
});

it('formatWholeCurrency drops the cents (chart labels)', () => {
  expect(formatWholeCurrency(0)).toBe('R$\u00a00');
  expect(formatWholeCurrency(1234.56)).toBe('R$\u00a01.235');
});
