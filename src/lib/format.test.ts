import { describe, expect, it } from 'vitest';
import { formatPayment, formatQuantity, parseDecimal } from './format';

describe('parseDecimal', () => {
  it.each([
    ['12,90', 12.9],
    ['12.90', 12.9],
    ['0.535', 0.535],
    ['0,535', 0.535],
    ['1.234,56', 1234.56],
    ['1.234.567', 1234567],
    ['1.234.567,8', 1234567.8],
    ['R$ 12,90', 12.9],
    ['R$ 12.90', 12.9],
    ['  7 ', 7],
    ['-12,90', -12.9],
    ['-12.90', -12.9],
  ])('parses %j as %d', (text, expected) => {
    expect(parseDecimal(text)).toBe(expected);
  });

  it.each(['', '   ', 'abc', '.', ',', '-', '1-2'])('returns 0 for %j', (text) => {
    expect(parseDecimal(text)).toBe(0);
  });
});

describe('quantity round trip in the edit sheet', () => {
  it.each([
    [1000, 'UN'],
    [12345, 'UN'],
    [1234.5, 'KG'],
    [0.535, 'KG'],
  ])('%s %s reads back unchanged', (quantity, unit) => {
    expect(parseDecimal(formatQuantity(quantity, unit, false))).toBe(quantity);
  });
});

it('payment methods read as words, not shouted enum values', () => {
  expect(['CRÉDITO', 'DÉBITO', 'PIX', 'DINHEIRO'].map((m) => formatPayment(m as never))).toEqual([
    'Crédito',
    'Débito',
    'Pix',
    'Dinheiro',
  ]);
});
