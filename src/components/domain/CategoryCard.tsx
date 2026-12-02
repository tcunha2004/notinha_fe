import { categoryLabel, categoryPhotoUrl } from '../../lib/categories';
import { formatCurrency, formatMonth } from '../../lib/format';
import { categoryRing, type MonthGroup } from '../../lib/purchase';
import { BlurCard } from '../ui/BlurCard';

/** Categories named under the bar. */
const TOP = 3;

/** The month's spending by category: a photo of the biggest, a bar split by share and the top 3;
 *  opens the history. Nothing to show (so no card) until some item of the month has a real category. */
export function CategoryCard({ month, className }: { month: MonthGroup; className?: string }) {
  const ring = categoryRing(month.purchases);
  const [top] = ring;
  if (!top || top.category === 'OUTROS') return null;

  const sum = ring.reduce((total, s) => total + s.total, 0);
  const slices = ring.map((slice, i) => ({
    ...slice,
    share: Math.round((slice.total / sum) * 100),
    // By rank, never by category; OUTROS (always last) stays neutral.
    color:
      slice.category === 'OUTROS'
        ? 'color-mix(in oklab, var(--color-branco) 35%, transparent)'
        : `var(--color-categoria-${i + 1})`,
  }));
  const monthName = formatMonth(month.date);

  return (
    <BlurCard
      to="/categories"
      label={`Categorias em ${monthName}: ${ring
        .map((s) => `${categoryLabel(s.category)} ${formatCurrency(s.total)}`)
        .join(', ')}`}
      photo={categoryPhotoUrl(top.category)}
      chip={
        <>
          Mais gasto: {categoryLabel(top.category)} ·{' '}
          <span className="tabular-nums">{formatCurrency(top.total)}</span>
        </>
      }
      title={`Categorias em ${monthName}`}
      className={className}
    >
      <span className="flex flex-col gap-2.5">
        {/* Each segment as wide as its share; a 2px gap between. */}
        <span className="flex h-2 gap-0.5">
          {slices.map((s) => (
            <span
              key={s.category}
              className="rounded-[3px]"
              style={{ flex: `${s.total} 1 0`, background: s.color }}
            />
          ))}
        </span>
        <span className="flex flex-col gap-1 texto-micro">
          {slices
            .filter((s) => s.category !== 'OUTROS')
            .slice(0, TOP)
            .map((s) => (
              <span key={s.category} className="flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 truncate text-branco/80">
                  {categoryLabel(s.category)}
                </span>
                <span className="tabular-nums">{s.share}%</span>
              </span>
            ))}
        </span>
      </span>
    </BlurCard>
  );
}
