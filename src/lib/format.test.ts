import { describe, expect, it } from 'vitest';
import { parseDecimal } from './format';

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
