import { TriangleAlert } from 'lucide-react';
import { categoryLabel } from '../../lib/categories';
import { formatCurrency, formatDiscount, formatQuantity, formatUnit } from '../../lib/format';
import { itemTitle } from '../../lib/purchase';
import type { PurchaseItem } from '../../types';
import { cn } from '../../lib/cn';
import { ListRow } from '../ui/ListRow';
import { CategoryIcon } from './CategoryIcon';
import { PriceTrend } from './PriceTrend';
import { SmartListIcon } from './SmartListIcon';

/** "Padaria · 2 un × R$ 8,49 · −R$ 0,20 · confira o valor" */
function itemDetail(item: PurchaseItem) {
  const parts = [
    categoryLabel(item.category),
    `${formatQuantity(item.quantity, item.unit)} ${formatUnit(item.unit)} × ${formatCurrency(item.unit_price)}`,
  ];
  if (item.discount) parts.push(formatDiscount(item.discount));
  if (item.flagged) parts.push('confira o valor');
  return parts.join(' · ');
}

/** The star on the category icon: tapping it explains why this item is marked. */
function SmartListStar({ itemId }: { itemId: string }) {
  const id = `smart-list-${itemId}`;
  return (
    <>
      {/* On the icon's top right corner: it starts 20px in on both row kinds. */}
      <button
        type="button"
        popoverTarget={id}
        aria-label="Item da Lista Inteligente"
        className="absolute top-1/2 left-[46px] grid size-6 -translate-y-[26px] place-items-center rounded-full bg-marca text-branco"
      >
        <SmartListIcon aria-hidden size={13} />
      </button>
      {/* Native popover: closes on a tap outside and on Esc. */}
      <div
        id={id}
        popover="auto"
        className="m-auto max-w-64 rounded-md bg-botao-neutro p-3 texto-legenda text-sobre-botao-neutro"
      >
        Estava na sua Lista Inteligente e foi riscado com esta nota.
      </div>
    </>
  );
}

export function ItemRow({ item, to }: { item: PurchaseItem; to?: string }) {
  return (
    <ListRow
      to={to}
      preventScrollReset
      alert={item.flagged}
      badge={item.smart_list_hit && <SmartListStar itemId={item.id} />}
      leading={<CategoryIcon category={item.category} size="sm" />}
      title={
        <>
          {itemTitle(item)}
          {/* The brand tells "Café torrado" from "Café torrado · Pilão": quieter, so the name still leads. */}
          {/* The space sits outside the span: a leading space inside it can be dropped from the accessible name. */}
          {item.product?.brand && ' '}
          {item.product?.brand && (
            <span
              className={cn(
                'texto-legenda font-normal',
                // A flagged row is light yellow in both themes: keep its own ink.
                item.flagged ? 'text-atencao-700' : 'text-texto-secundario',
              )}
            >
              · {item.product.brand}
            </span>
          )}
        </>
      }
      subtitle={itemDetail(item)}
      trailing={
        <>
          {item.flagged && (
            <TriangleAlert aria-hidden size={18} className="shrink-0 text-atencao-700" />
          )}
          <span className="flex flex-col items-end gap-0.5">
            <span className="texto-corpo-forte whitespace-nowrap tabular-nums">
              {formatCurrency(item.total_amount)}
            </span>
            {/* A flagged line's price may be misread: comparing it would mislead. */}
            {!item.flagged && <PriceTrend item={item} />}
          </span>
        </>
      }
    />
  );
}
