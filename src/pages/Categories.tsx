import { ChevronLeft } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { usePurchases } from '../app/loaders';
import { MonthChange } from '../components/domain/MonthChange';
import { PurchasesOffline } from '../components/domain/PurchasesOffline';
import { Amount } from '../components/ui/Amount';
import { BlurCard } from '../components/ui/BlurCard';
import { Button } from '../components/ui/Button';
import { FilterChip } from '../components/ui/FilterChip';
import { IconButton } from '../components/ui/IconButton';
import { ListRow } from '../components/ui/ListRow';
import { TopBar } from '../components/ui/TopBar';
import { CATEGORIES, CATEGORY_LIST, categoryLabel, categoryPhotoUrl } from '../lib/categories';
import { cn } from '../lib/cn';
import {
  formatCurrency,
  formatMonth,
  formatPurchaseDate,
  formatQuantity,
  formatShortMonth,
  formatUnit,
  formatWholeCurrency,
} from '../lib/format';
import {
  categoryHistory,
  categoryItems,
  categoryRing,
  categoryTotals,
  groupByMonth,
  groupEntries,
  itemTitle,
  storeName,
  type MonthTotal,
  type ProductEntry,
} from '../lib/purchase';
import type { ItemCategory, Purchase } from '../types';
import { useReceiptPicker } from '../components/domain/ReceiptPicker';

/** One category at a time: its latest 6 months. The month is the latest one with purchases. */
export function Categories() {
  const purchases = usePurchases();
  return purchases ? (
    <CategoriesScreen purchases={purchases} />
  ) : (
    <PurchasesOffline title="Categorias" />
  );
}

function CategoriesScreen({ purchases }: { purchases: Purchase[] }) {
  const openPicker = useReceiptPicker();
  const [params, setParams] = useSearchParams();
  const [latest] = groupByMonth(purchases);

  const filters = categoryTotals(purchases);
  const asked = CATEGORY_LIST.find((category) => category === params.get('c'));
  // Default: the card's "Mais gasto".
  const selected: ItemCategory =
    asked ?? categoryRing(latest?.purchases ?? [])[0]?.category ?? filters[0]?.category ?? 'OUTROS';

  return (
    <main className="page-container flex min-h-dvh flex-col pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
      <TopBar
        leading={<IconButton to="/" icon={ChevronLeft} label="Voltar" />}
        title={<h1>Categorias</h1>}
      />

      {latest ? (
        <>
          {/* Bleeds to the screen edges; the vertical padding keeps the selection ring uncut. */}
          <div
            role="group"
            aria-label="Filtrar por categoria"
            className="mt-3 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]"
          >
            {filters.map(({ category }) => {
              const Glyph = CATEGORIES[category].glyph;
              return (
                <FilterChip
                  key={category}
                  pressed={selected === category}
                  onClick={() =>
                    setParams(
                      { c: category },
                      // The purchases are already here: don't run the loaders again for a filter.
                      { replace: true, preventScrollReset: true, defaultShouldRevalidate: false },
                    )
                  }
                  leading={
                    <span aria-hidden className="grid size-8 place-items-center">
                      <Glyph size={18} strokeWidth={2} />
                    </span>
                  }
                >
                  {categoryLabel(category)}
                </FilterChip>
              );
            })}
          </div>

          <History
            category={selected}
            months={categoryHistory(purchases, selected, latest.key)}
            items={categoryItems(purchases, selected, latest.key)}
          />
        </>
      ) : (
        // Empty state: short title + one sentence + one action.
        <section className="flex flex-col items-start gap-2 px-5 pt-16">
          <h2 className="texto-titulo-2">Nenhuma nota ainda</h2>
          <p className="texto-corpo text-texto-secundario">
            Fotografe a primeira nota do mercado ou farmácia e a gente organiza suas compras.
          </p>
          <Button onClick={() => openPicker()} size="medio" className="mt-4">
            Enviar nota
          </Button>
        </section>
      )}
    </main>
  );
}

/** "3 compras · Super Vale Verde" or "5 compras · 2 lojas". */
function groupSubtitle(entries: ProductEntry[]) {
  const stores = new Set(entries.map((e) => storeName(e.purchase)));
  const [only] = stores;
  return `${entries.length} compras · ${stores.size === 1 ? only : `${stores.size} lojas`}`;
}

function History({
  category,
  months,
  items,
}: {
  category: ItemCategory;
  months: MonthTotal[];
  items: ProductEntry[];
}) {
  const [previous, current] = months.slice(-2) as [MonthTotal, MonthTotal];
  const max = Math.max(...months.map((m) => m.total));

  return (
    <>
      <div className="flex flex-col gap-3 px-5 pt-6">
        <BlurCard
          photo={categoryPhotoUrl(category)}
          title={
            <>
              <h2>{categoryLabel(category)}</h2>
              <Amount value={current.total} size="grande" />
            </>
          }
          subtitle={`em ${formatMonth(current.date)}`}
          className="[--proporcao:4/3] sm:[--proporcao:16/9]"
        />
        <MonthChange current={current} previous={previous} />
      </div>

      {/* Visual only: the list below says the same in text. Grows into the free screen height. */}
      <div aria-hidden className="grid min-h-60 max-h-[24rem] flex-1 grid-cols-6 gap-2 px-5 pt-10">
        {months.map((m) => (
          <div key={m.key} className="flex min-h-0 min-w-0 flex-col items-center gap-1.5">
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end gap-1">
              <span
                className={cn(
                  'texto-micro whitespace-nowrap tabular-nums',
                  !m.total && 'text-texto-secundario',
                )}
              >
                {m.total ? formatWholeCurrency(m.total) : '—'}
              </span>
              <span
                className={cn(
                  'w-full shrink-0 rounded-t-sm',
                  m === current ? 'bg-marca' : 'bg-linha',
                )}
                // 1.25rem: the value above the bar (line + gap). Empty months keep a 2px base.
                style={{ height: `max(2px, calc((100% - 1.25rem) * ${max ? m.total / max : 0}))` }}
              />
            </div>
            <span className="texto-micro text-texto-secundario">{formatShortMonth(m.date)}</span>
          </div>
        ))}
      </div>

      <ul className="sr-only">
        {months.map((m) => (
          <li key={m.key}>
            {formatMonth(m.date)}: {formatCurrency(m.total)}
          </li>
        ))}
      </ul>

      {/* No items in the month: the R$ 0,00 above already says it. */}
      <ul
        aria-label={`Itens em ${formatMonth(current.date)}`}
        className="mt-6 pb-[max(24px,env(safe-area-inset-bottom))]"
      >
        {groupEntries(items).map(({ key, entries, total }) => {
          const [{ item, purchase }] = entries;
          return (
            <ListRow
              key={key}
              title={
                <>
                  {itemTitle(item)}
                  {item.product?.brand && ' '}
                  {item.product?.brand && (
                    <span className="texto-legenda font-normal text-texto-secundario">
                      · {item.product.brand}
                    </span>
                  )}
                </>
              }
              subtitle={
                entries.length === 1
                  ? `${storeName(purchase)} · ${formatPurchaseDate(purchase.purchased_at)} · ${formatQuantity(item.quantity, item.unit)} ${formatUnit(item.unit)}`
                  : groupSubtitle(entries)
              }
              trailing={
                <span className="texto-corpo-forte whitespace-nowrap tabular-nums">
                  {formatCurrency(total)}
                </span>
              }
            />
          );
        })}
      </ul>
    </>
  );
}
