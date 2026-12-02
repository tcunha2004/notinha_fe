import { useId } from 'react';
import { useFetcher } from 'react-router';
import { categoryPhotoUrl } from '../../lib/categories';
import { formatCurrency } from '../../lib/format';
import { bestStore, daysAgo, itemCount, warningText, warningTitle } from '../../lib/smartList';
import type { SmartList } from '../../types';
import { BlurCard, BlurCardStore } from '../ui/BlurCard';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { ProgressBar } from '../ui/ProgressBar';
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
        {/* <span className="grid size-8 place-items-center rounded-full bg-marca text-branco">
          <SmartListIcon aria-hidden size={18} />
        </span> */}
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

export const NOTHING_NOW = 'Sua lista está sendo gerada, aguarde';

const PREVIEW = 3;
const andList = new Intl.ListFormat('pt-BR', { type: 'conjunction' });

/** Home preview: a photo of the most urgent item's category, what's left, and the cheapest store
 *  with its logo. The whole card opens the list. */
export function SmartListCard({ list, className }: { list: SmartList; className?: string }) {
  // The API sends them by urgency.
  const left = list.items.filter((i) => !i.checked);
  const [first] = left;
  const shown = left.slice(0, PREVIEW);
  const more = left.length - shown.length;
  const best = bestStore(list);
  const storeName = best?.name ?? 'Loja sem nome';

  return (
    <BlurCard
      to="/smart-list"
      photo={categoryPhotoUrl(first?.category ?? 'OUTROS')}
      chip={first && `${first.name} · ${daysAgo(first.last_bought_at)}`}
      title="Lista Inteligente"
      subtitle={
        left.length === 0
          ? list.items.length
            ? 'Tudo no carrinho'
            : NOTHING_NOW
          : andList.format([
              ...shown.map((i) => i.name),
              ...(more > 0 ? [`mais ${itemCount(more)}`] : []),
            ])
      }
      className={className}
    >
      {best && list.items.length > 0 && (
        // Store names are often long legal names: the name gets the whole first line.
        <BlurCardStore name={storeName} logo={best.logo}>
          <span className="truncate texto-corpo-forte">{storeName}</span>
          <span className="truncate texto-legenda text-branco/75 tabular-nums">
            <span className="font-semibold text-branco">{formatCurrency(best.total)}</span>
            {list.saving
              ? ` · mais barato · economia de ${formatCurrency(list.saving)}`
              : ' · mais barato para a sua lista'}
          </span>
        </BlurCardStore>
      )}
    </BlurCard>
  );
}
