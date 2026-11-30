import { ChevronLeft, TrendingDown, TrendingUp } from 'lucide-react';
import { useLoaderData, useSearchParams } from 'react-router';
import type { purchasesLoader } from '../app/loaders';
import { CategoryIcon } from '../components/domain/CategoryIcon';
import { Amount } from '../components/ui/Amount';
import { Button } from '../components/ui/Button';
import { IconButton } from '../components/ui/IconButton';
import { TopBar } from '../components/ui/TopBar';
import { CATEGORY_LIST, categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { formatCurrency, formatMonth, formatShortMonth, formatWholeCurrency } from '../lib/format';
import {
  categoryHistory,
  categoryRing,
  categoryTotals,
  groupByMonth,
  percentChange,
  type MonthTotal,
} from '../lib/purchase';
import type { ItemCategory } from '../types';

/** One category at a time: its latest 6 months. The month is the latest one with purchases. */
export function Categories() {
  const purchases = useLoaderData<typeof purchasesLoader>();
  const [params, setParams] = useSearchParams();
  const [latest] = groupByMonth(purchases);

  const filters = categoryTotals(purchases);
  const asked = CATEGORY_LIST.find((category) => category === params.get('c'));
  // Default: the card's "Mais gasto".
  const selected: ItemCategory =
    asked ?? categoryRing(latest?.purchases ?? [])[0]?.category ?? filters[0]?.category ?? 'OUTROS';

  return (
    <main className="page-container pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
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
            {filters.map(({ category }) => (
              <button
                key={category}
                type="button"
                aria-label={categoryLabel(category)}
                title={categoryLabel(category)}
                aria-pressed={selected === category}
                onClick={() =>
                  setParams(
                    { c: category },
                    // The purchases are already here: don't run the loaders again for a filter.
                    { replace: true, preventScrollReset: true, defaultShouldRevalidate: false },
                  )
                }
                className={cn(
                  'pressable shrink-0 rounded-full',
                  selected === category && 'ring-2 ring-texto ring-offset-2 ring-offset-fundo',
                )}
              >
                <CategoryIcon category={category} size="md" />
              </button>
            ))}
          </div>

          <History category={selected} months={categoryHistory(purchases, selected, latest.key)} />
        </>
      ) : (
        // Empty state: short title + one sentence + one action.
        <section className="flex flex-col items-start gap-2 px-5 pt-16">
          <h2 className="texto-titulo-2">Nenhuma nota ainda</h2>
          <p className="texto-corpo text-texto-secundario">
            Fotografe a primeira nota do mercado ou farmácia e a gente organiza suas compras.
          </p>
          <Button to="/scan" size="medio" className="mt-4">
            Enviar nota
          </Button>
        </section>
      )}
    </main>
  );
}

function History({ category, months }: { category: ItemCategory; months: MonthTotal[] }) {
  const [previous, current] = months.slice(-2) as [MonthTotal, MonthTotal];
  const max = Math.max(...months.map((m) => m.total));

  return (
    <>
      <div className="flex flex-col gap-1 px-5 pt-6">
        <h2 className="flex items-center gap-3 texto-titulo-2">
          <CategoryIcon category={category} size="md" />
          {categoryLabel(category)}
        </h2>
        <Amount value={current.total} size="grande" />
        <p className="texto-legenda text-texto-secundario">em {formatMonth(current.date)}</p>
        <Change current={current} previous={previous} />
      </div>

      {/* Visual only: the list below says the same in text. */}
      <div aria-hidden className="grid h-48 grid-cols-6 gap-2 px-5 pt-8 box-content">
        {months.map((m) => (
          <div key={m.key} className="flex min-h-0 min-w-0 flex-col items-center gap-1.5">
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end gap-1">
              <span className="texto-micro whitespace-nowrap tabular-nums">
                {formatWholeCurrency(m.total)}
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
    </>
  );
}

/** Against the previous month: icon and words, never color alone. */
function Change({ current, previous }: { current: MonthTotal; previous: MonthTotal }) {
  const percent = percentChange(current.total, previous.total);
  const month = formatMonth(previous.date);
  if (!percent) {
    return (
      <p className="texto-legenda text-texto-secundario">
        {percent === null ? `Sem gasto em ${month}` : `Igual a ${month}`}
      </p>
    );
  }
  const Icon = percent > 0 ? TrendingUp : TrendingDown;
  return (
    <p
      className={cn(
        'flex items-center gap-1.5 texto-legenda tabular-nums',
        percent > 0 ? 'text-preco-sobe' : 'text-preco-desce',
      )}
    >
      <Icon aria-hidden size={16} className="shrink-0" />
      {Math.abs(percent)}% {percent > 0 ? 'a mais' : 'a menos'} que {month}
    </p>
  );
}
