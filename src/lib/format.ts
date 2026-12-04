import type { PaymentMethod } from '../types';

const LOCALE = 'pt-BR';
const currency = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'BRL' });
const wholeCurrency = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});
const decimal = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });
const shortMonth = new Intl.DateTimeFormat(LOCALE, { month: 'short' });
const month = new Intl.DateTimeFormat(LOCALE, { month: 'long' });
const monthYear = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });

const PAYMENT: Record<PaymentMethod, string> = {
  DÉBITO: 'Débito',
  CRÉDITO: 'Crédito',
  PIX: 'Pix',
  DINHEIRO: 'Dinheiro',
};

/** "Crédito", "Pix": the API's enum, never shouted in caps. */
export const formatPayment = (method: PaymentMethod) => PAYMENT[method];

/** R$ 1.248,90 (Intl puts a no-break space after "R$") */
export const formatCurrency = (value: number) => currency.format(value);

/** R$ 1.249: no cents, for tight spots like chart columns. */
export const formatWholeCurrency = (value: number) => wholeCurrency.format(value);

/** 15,90 (no currency symbol, as printed on receipts) */
export const formatDecimal = (value: number) => decimal.format(value);

/** 0,412 for KG; 2 for UN. `grouping: false` for an input field: "1.000" would read back as 1 (see
 *  parseDecimal), so 1000 is written "1000". */
export function formatQuantity(quantity: number, unit: string, grouping = true) {
  const digits = unit === 'KG' ? 3 : 0;
  return quantity.toLocaleString(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: 3,
    useGrouping: grouping,
  });
}

/**
 * Parses "1.234,56" → 1234.56; empty/invalid → 0.
 * With a comma, dots are thousands separators. Without one, a single dot is the
 * decimal point ("12.90", "0.535": English keyboards) and several are thousands ("1.234.567").
 */
export function parseDecimal(text: string) {
  const clean = text.replace(/[^\d.,-]/g, '');
  const normalized = clean.includes(',')
    ? clean.replace(/\./g, '').replace(',', '.')
    : clean.split('.').length > 2
      ? clean.replace(/\./g, '')
      : clean;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : 0;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * "Hoje, 18:42" · "Ontem, 10:15" · "19 nov".
 * Older dates show the time only with `withTime` ("19 nov, 17:20").
 */
export function formatPurchaseDate(iso: string, { withTime = false } = {}, now = new Date()) {
  const date = new Date(iso);
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  const hhmm = time.format(date);
  if (daysAgo === 0) return `Hoje, ${hhmm}`;
  if (daysAgo === 1) return `Ontem, ${hhmm}`;
  const day = `${date.getDate()} ${shortMonth.format(date).replace('.', '')}`;
  return withTime ? `${day}, ${hhmm}` : day;
}

/** "nov" (no trailing dot) */
export const formatShortMonth = (date: Date) => shortMonth.format(date).replace('.', '');

/** "novembro" */
export const formatMonth = (date: Date) => month.format(date);

/** "Novembro de 2026" (group headers: capitalized, never all caps) */
export function formatMonthYear(date: Date) {
  const text = monthYear.format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "un", "kg", "L" (others lowercased: "pct") */
export const formatUnit = (unit: string) => (unit === 'L' ? 'L' : unit.toLowerCase());

/** "−R$ 0,20": a real minus sign, not a hyphen. */
export const formatDiscount = (value: number) => `−${formatCurrency(value)}`;

/** "500 g", "1,5 kg", "2 L", "12 un": packages from 1000 g / 1000 ml up read in kg / L. */
export function formatPackage(size: number, unit: 'g' | 'ml' | 'un') {
  const big = unit !== 'un' && size >= 1000;
  const label = big ? (unit === 'g' ? 'kg' : 'L') : unit;
  const value = big ? size / 1000 : size;
  return `${value.toLocaleString(LOCALE, { maximumFractionDigits: 3 })} ${label}`;
}
