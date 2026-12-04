import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { useFetcher, useFetchers, useLoaderData } from 'react-router';
import type { smartListLoader } from '../app/loaders';
import { CategoryIcon } from '../components/domain/CategoryIcon';
import { HeaderActions } from '../components/domain/HeaderActions';
import { SmartListEmpty, SmartListWarning } from '../components/domain/SmartListCard';
import { Amount } from '../components/ui/Amount';
import { Avatar } from '../components/ui/Avatar';
import { BlurCard, BlurCardStore } from '../components/ui/BlurCard';
import { Tip } from '../components/ui/Tip';
import { categoryLabel, categoryPhotoUrl } from '../lib/categories';
import { cn } from '../lib/cn';
import { formatCurrency } from '../lib/format';
import {
  bestStore,
  countText,
  daysAgo,
  emptyText,
  groupByCategory,
  itemCount,
  rhythmText,
  typicalText,
} from '../lib/smartList';
import { useRefreshWhenListReady } from '../lib/useRefreshWhenListReady';
import type { SmartListItem, SmartListStore } from '../types';

/** The loader's items with the taps still on their way: the screen changes at the touch. */
function useTappedItems(items: SmartListItem[]) {
  const taps = new Map<string, boolean>();
  for (const { formData } of useFetchers()) {
    const intent = formData?.get('intent');
    if (intent === 'check' || intent === 'uncheck') {
      taps.set(String(formData?.get('id')), intent === 'check');
    }
  }
  return items.map((i) => ({ ...i, checked: taps.get(i.id) ?? i.checked }));
}

export function SmartList() {
  const list = useLoaderData<typeof smartListLoader>();
  useRefreshWhenListReady(Boolean(list.refreshing && !list.offline));
  const items = useTappedItems(list.items);
  const checked = items.filter((i) => i.checked);

  return (
    <main className="page-container pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
      <header className="flex h-11 items-center justify-end px-5">
        <HeaderActions />
      </header>
      <div className="flex flex-col gap-4 px-5 pt-7">
        <div className="flex flex-col gap-1">
          <h1 className="texto-titulo-1">Lista Inteligente</h1>
          {items.length > 0 && (
            <p className="texto-legenda text-texto-secundario tabular-nums">
              {countText(list, checked.length)}
            </p>
          )}
          {list.offline && (
            <p role="status" className="texto-legenda text-texto-secundario">
              Última versão salva no aparelho
            </p>
          )}
        </div>

        {list.warning && <SmartListWarning warning={list.warning} />}

        {items.length === 0 ? (
          list.progress < 3 ? (
            <SmartListEmpty progress={list.progress} />
          ) : (
            <p className="texto-corpo text-texto-secundario">{emptyText(list)}</p>
          )
        ) : (
          <Stores
            lead={items[0]}
            best={bestStore(list)}
            others={list.stores.slice(1)}
            saving={list.saving}
            total={items.length}
          />
        )}
      </div>

      {items.length > 0 && (
        <Tip id="lista" title="Leve a lista ao mercado" className="mx-5 mt-4">
          Toque no círculo para riscar o que já foi para o carrinho. Quando você enviar a nota da
          compra, a lista se atualiza sozinha.
        </Tip>
      )}

      {groupByCategory(items).map((group) => (
        <Group
          key={group.category}
          title={categoryLabel(group.category)}
          icon={<CategoryIcon category={group.category} size="sm" />}
          items={group.items}
        />
      ))}
      {checked.length > 0 && <Group title="No carrinho" items={checked} />}
    </main>
  );
}

const storeLabel = (store: SmartListStore) => store.name ?? 'Loja sem nome';

const coverage = (covered: number, total: number) =>
  covered < total || total === 1
    ? `${covered} de ${itemCount(total)}`
    : `todos os ${itemCount(total)}`;

/** The cheapest store up front, the same before and during the shopping, over a photo of the
 *  most urgent item (the first: the API sends them by urgency). */
function Stores({
  lead,
  best,
  others,
  saving,
  total,
}: {
  lead: SmartListItem | undefined;
  best: SmartListStore | null;
  others: SmartListStore[];
  saving: number | null;
  total: number;
}) {
  if (!best) return null;
  const [second] = others;
  return (
    <>
      <BlurCard
        photo={categoryPhotoUrl(lead?.category ?? 'OUTROS')}
        chip={lead && `${lead.name} · ${daysAgo(lead.last_bought_at)}`}
        title={<Amount value={best.total} size="grande" />}
        subtitle={
          <span className="tabular-nums">
            {saving !== null && second && (
              <>
                <span>{`${formatCurrency(saving)} a menos que no ${storeLabel(second)}`}</span>
                {' · '}
              </>
            )}
            <span>{coverage(best.covered, total)}</span>
          </span>
        }
        className="animate-surgir sm:[--proporcao:16/9]"
      >
        <BlurCardStore name={storeLabel(best)} logo={best.logo}>
          {/* Store names are often long legal names: the name gets both lines to itself. */}
          <h2>
            <span className="block texto-legenda text-branco/75">Mais barato no</span>{' '}
            <span className="line-clamp-2 texto-corpo-forte">{storeLabel(best)}</span>
          </h2>
        </BlurCardStore>
      </BlurCard>

      {others.length > 0 && (
        <ul aria-label="Outras lojas" className="rounded-md bg-superficie px-3">
          {others.map((store) => (
            <li
              key={store.id}
              className="flex min-h-12 items-center gap-3 border-t border-linha py-2 first:border-t-0"
            >
              <Avatar name={storeLabel(store)} logo={store.logo} size="xs" />
              <span className="min-w-0 flex-1 truncate texto-legenda">
                {storeLabel(store)}
                {store.covered < total && (
                  <span className="text-texto-secundario"> · {coverage(store.covered, total)}</span>
                )}
              </span>
              <span className="texto-legenda font-semibold tabular-nums">
                {formatCurrency(store.total)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Group({
  title,
  icon,
  items,
}: {
  title: string;
  icon?: ReactNode;
  items: SmartListItem[];
}) {
  return (
    <section className="mt-6">
      <div className="flex items-center gap-2 px-5">
        {icon}
        <h2 className="texto-titulo-3">{title}</h2>
      </div>
      <ul className="pt-1">
        {items.map((item) => (
          <Row key={item.id} item={item} />
        ))}
      </ul>
    </section>
  );
}

function Row({ item }: { item: SmartListItem }) {
  // Keyed: the row moves to another group on tap and keeps following the same request.
  const fetcher = useFetcher({ key: `check-${item.id}` });
  return (
    <li className="flex min-h-16 items-center gap-2 py-2 pr-5 pl-3.5 animate-surgir">
      <fetcher.Form method="post" action="/smart-list">
        <input type="hidden" name="intent" value={item.checked ? 'uncheck' : 'check'} />
        <input type="hidden" name="id" value={item.id} />
        <button
          type="submit"
          aria-pressed={item.checked}
          aria-label={`${item.checked ? 'Desmarcar' : 'Riscar'} ${item.name}`}
          className="pressable grid size-11 place-items-center rounded-full"
        >
          <span
            className={cn(
              'grid size-[26px] place-items-center rounded-full border-2',
              item.checked ? 'border-marca bg-marca text-sobre-marca' : 'border-texto-secundario',
            )}
          >
            {item.checked && (
              <Check aria-hidden size={16} strokeWidth={3} className="animate-mola" />
            )}
          </span>
        </button>
      </fetcher.Form>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            'truncate texto-corpo-forte',
            item.checked && 'text-texto-secundario line-through',
          )}
        >
          {item.name}
        </span>
        <span className="texto-legenda text-texto-secundario tabular-nums">
          {item.checked ? 'no carrinho' : rhythmText(item)}
        </span>
      </div>
      <span className="texto-legenda whitespace-nowrap text-texto-secundario tabular-nums">
        {typicalText(item)}
      </span>
    </li>
  );
}
