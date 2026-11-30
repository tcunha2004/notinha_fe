import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatCurrency, formatMonth } from '../../lib/format';
import type { MonthTotal } from '../../lib/purchase';

/** Spending against the previous month: icon and words, never color alone.
 *  Up is red and down is green, like prices: spending more is the bad news. */
export function MonthChange({
  current,
  previous,
  compact = false,
  className,
}: {
  current: MonthTotal;
  previous: MonthTotal;
  /** Only the arrow and "+R$ 564,13"; the full sentence goes to screen readers and the tooltip. */
  compact?: boolean;
  className?: string;
}) {
  const month = formatMonth(previous.date);
  const change = Math.round((current.total - previous.total) * 100) / 100; // cents, no float noise
  if (previous.total === 0 || change === 0) {
    return (
      <p className={cn('texto-legenda text-texto-secundario', className)}>
        {previous.total === 0 ? `Sem gasto em ${month}` : `Igual a ${month}`}
      </p>
    );
  }
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  const amount = formatCurrency(Math.abs(change));
  const sentence = `${amount} ${up ? 'a mais' : 'a menos'} que ${month}`;
  return (
    <p
      title={compact ? sentence : undefined}
      className={cn(
        'flex items-center gap-1.5 texto-legenda tabular-nums',
        up ? 'text-preco-sobe' : 'text-preco-desce',
        className,
      )}
    >
      <Icon aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
      {compact ? (
        <>
          {/* Just "+R$ 564,13" on screen; screen readers still get which way and against which month. */}
          <span aria-hidden>{`${up ? '+' : '−'}${amount}`}</span>
          <span className="sr-only">{sentence}</span>
        </>
      ) : (
        sentence
      )}
    </p>
  );
}
