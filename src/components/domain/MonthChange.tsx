import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatMonth } from '../../lib/format';
import { percentChange, type MonthTotal } from '../../lib/purchase';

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
  /** Only the arrow and "82%"; the full sentence goes to screen readers and the tooltip. */
  compact?: boolean;
  className?: string;
}) {
  const percent = percentChange(current.total, previous.total);
  const month = formatMonth(previous.date);
  if (!percent) {
    return (
      <p className={cn('texto-legenda text-texto-secundario', className)}>
        {percent === null ? `Sem gasto em ${month}` : `Igual a ${month}`}
      </p>
    );
  }
  const Icon = percent > 0 ? TrendingUp : TrendingDown;
  const sentence = `${Math.abs(percent)}% ${percent > 0 ? 'a mais' : 'a menos'} que ${month}`;
  return (
    <p
      title={compact ? sentence : undefined}
      className={cn(
        'flex items-center gap-1.5 texto-legenda tabular-nums',
        percent > 0 ? 'text-preco-sobe' : 'text-preco-desce',
        className,
      )}
    >
      <Icon aria-hidden size={16} strokeWidth={2.5} className="shrink-0" />
      {compact ? (
        <>
          {/* Just "82%" on screen; screen readers still get which way and against which month. */}
          <span aria-hidden>{Math.abs(percent)}%</span>
          <span className="sr-only">{sentence}</span>
        </>
      ) : (
        sentence
      )}
    </p>
  );
}
