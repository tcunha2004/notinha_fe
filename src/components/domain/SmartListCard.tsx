import { ChevronRight } from 'lucide-react';
import { useId } from 'react';
import { Link, useFetcher } from 'react-router';
import { formatCurrency } from '../../lib/format';
import { bestStore, daysAgo, itemCount, warningText, warningTitle } from '../../lib/smartList';
import type { SmartList } from '../../types';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { ProgressBar } from '../ui/ProgressBar';
import { CategoryIcon } from './CategoryIcon';
import { SmartListIcon } from './SmartListIcon';

const NEEDED = 3;

/** "Falta a nota": items checked off by hand and no receipt since. */
export function SmartListWarning({ warning }: { warning: NonNullable<SmartList['warning']> }) {
  const fetcher = useFetcher();
  const titleId = useId();
  return (
    <Notice
      title={warningTitle(warning.since)}
      titleId={titleId}
      action={
        <div className="flex flex-wrap gap-2">
          <Button to="/scan" variant="tinta" size="medio">
            Enviar nota
          </Button>
          <fetcher.Form method="post" action="/smart-list">
            <input type="hidden" name="intent" value="dismiss" />
            <Button type="submit" variant="claro" size="medio">
              Não tenho a nota
            </Button>
          </fetcher.Form>
        </div>
      }
    >
      {warningText(warning.count)}
    </Notice>
  );
}

/** Not enough history yet: what the list does and how far from starting. */
export function SmartListEmpty({ progress }: { progress: number }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border-[1.5px] border-dashed border-linha p-4">
      <h2 className="flex items-center gap-2 texto-corpo-forte">
        <span className="grid size-8 place-items-center rounded-full bg-marca text-branco">
          <SmartListIcon aria-hidden size={18} />
        </span>
        Lista Inteligente
      </h2>
      <p className="texto-legenda text-pretty text-texto-secundario">
        Ela aprende o ritmo das suas compras e avisa o que está acabando. Precisa de pelo menos 3
        notas com os mesmos produtos.
      </p>
      <ProgressBar
        value={progress}
        max={NEEDED}
        label="Progresso da Lista Inteligente"
        tone="marca"
      />
      <p className="texto-legenda tabular-nums">
        {progress} de {NEEDED} notas · envie mais {NEEDED - progress} para começar
      </p>
    </section>
  );
}

export const NOTHING_NOW = 'Nada por agora · a gente avisa quando algo estiver acabando';

const PREVIEW = 3;

/** Home preview: the most urgent items and the cheapest store. The whole card opens the list. */
export function SmartListCard({ list }: { list: SmartList }) {
  // The API sends them by urgency.
  const left = list.items.filter((i) => !i.checked);
  const best = bestStore(list);
  const more = left.length - PREVIEW;
  return (
    <Link to="/smart-list" className="pressable flex flex-col gap-3 rounded-lg bg-superficie p-4">
      <span className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-full bg-marca text-branco">
          <SmartListIcon aria-hidden size={18} />
        </span>
        <span className="flex-1 texto-corpo-forte">Lista Inteligente</span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-texto-secundario" />
      </span>

      {left.length === 0 ? (
        <span className="texto-legenda text-texto-secundario">
          {list.items.length ? 'Tudo no carrinho' : NOTHING_NOW}
        </span>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {left.slice(0, PREVIEW).map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                {/* On the gray card, the icon's own gray circle needs the page color behind it. */}
                <span className="rounded-full bg-fundo">
                  <CategoryIcon category={item.category} size="sm" />
                </span>
                <span className="min-w-0 flex-1 truncate texto-corpo">{item.name}</span>
                <span className="texto-legenda whitespace-nowrap text-texto-secundario tabular-nums">
                  {daysAgo(item.last_bought_at)}
                </span>
              </li>
            ))}
          </ul>
          {more > 0 && (
            <span className="texto-legenda text-texto-secundario">+ {itemCount(more)}</span>
          )}
        </>
      )}

      {best && list.items.length > 0 && (
        <span className="flex items-center gap-2 border-t border-linha pt-3">
          <Avatar name={best.name ?? 'Loja sem nome'} logo={best.logo} size="xs" />
          <span className="min-w-0 flex-1 truncate texto-legenda">
            {`Mais barato no ${best.name ?? 'Loja sem nome'}`}
          </span>
          <span className="texto-corpo-forte tabular-nums">{formatCurrency(best.total)}</span>
        </span>
      )}
    </Link>
  );
}
