// Lista Inteligente grouping and copy. Facts only: never "acabou" or "acaba em X dias".
import type { ItemCategory, SmartList, SmartListItem, SmartListStore } from '../types';
import { CATEGORY_LIST } from './categories';
import { formatQuantity, formatUnit } from './format';

/** Unchecked items by category, in the picker order; the API's urgency order inside each. */
export function groupByCategory(items: SmartListItem[]) {
  return CATEGORY_LIST.map((category: ItemCategory) => ({
    category,
    items: items.filter((i) => !i.checked && (i.category ?? 'OUTROS') === category),
  })).filter((group) => group.items.length > 0);
}

/** `lastBought` is a local date (YYYY-MM-DD): new Date(string) would read it as UTC. */
export function daysAgo(lastBought: string, today = new Date()) {
  const [year = 0, month = 1, day = 1] = lastBought.split('-').map(Number);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round(
    (start.getTime() - new Date(year, month - 1, day).getTime()) / 86_400_000,
  );
  if (days <= 0) return 'hoje';
  return days === 1 ? 'ontem' : `há ${days} dias`;
}

export const rhythmText = (item: SmartListItem, today = new Date()) =>
  `comprado ${daysAgo(item.last_bought_at, today)} · costuma ser a cada ~${days(item.interval_days)}`;

const days = (n: number) => {
  const rounded = Math.round(n);
  return `${rounded} ${rounded === 1 ? 'dia' : 'dias'}`;
};

export const typicalText = ({ typical_quantity, typical_unit }: SmartListItem) =>
  `${formatQuantity(typical_quantity, typical_unit)} ${formatUnit(typical_unit)}`;

const weekday = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  timeZone: 'America/Sao_Paulo',
});

/** "Falta a nota de sábado" */
export const warningTitle = (since: string) => `Falta a nota de ${weekday.format(new Date(since))}`;

export const itemCount = (count: number) => `${count} ${count === 1 ? 'item' : 'itens'}`;

export const warningText = (count: number) =>
  `Você riscou ${itemCount(count)} da Lista Inteligente e ainda não enviou a nota. Envie para registrar os preços e as quantidades reais.`;

export function bestStore(list: SmartList): SmartListStore | null {
  const [best] = list.stores;
  return best && best.covered > 0 ? best : null;
}

export const countText = (list: SmartList, checked: number) =>
  itemCount(list.items.length) + (checked ? ` · ${checked} no carrinho` : '');

export const GENERATING = 'Sua lista está sendo gerada, aguarde';
export const NOTHING_NOW = 'Nada por agora · a gente avisa quando algo estiver acabando';

/** What an empty list says: "being generated" only while the API is really refreshing it (after a receipt).
 *  A copy saved on the device can't know that, so it never says it. */
export const emptyText = (list: SmartList) =>
  list.refreshing && !list.offline ? GENERATING : NOTHING_NOW;
