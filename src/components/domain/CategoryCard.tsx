import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { categoryIconUrl, categoryLabel } from '../../lib/categories';
import { cn } from '../../lib/cn';
import { formatCurrency, formatMonth } from '../../lib/format';
import { categoryRing, spreadAngles, type MonthGroup } from '../../lib/purchase';

// Ring geometry, in px (the SVG is drawn 1:1).
const SIZE = 200;
const CENTER = SIZE / 2;
const RADIUS = 92;
const STROKE = 14;
/** Degrees between slices, and the least a slice is drawn with. */
const GAP = 2;
const MIN_SLICE = 2;
const ICON_RADIUS = 62;
/** Degrees between icon centers: 40° at ICON_RADIUS is 42px, wider than the 34px icon. */
const ICON_GAP = 40;

/** The month's spending by category as a ring; opens the history. Nothing to show (so no card)
 *  until some item of the month has a real category. */
export function CategoryCard({ month, className }: { month: MonthGroup; className?: string }) {
  const ring = categoryRing(month.purchases);
  const [top] = ring;
  if (!top || top.category === 'OUTROS') return null;

  const sum = ring.reduce((total, s) => total + s.total, 0);
  const slices = ring.map((slice, i) => {
    const degrees = (slice.total / sum) * 360;
    // Degrees clockwise from 12h: everything before this slice.
    const start = (ring.slice(0, i).reduce((total, s) => total + s.total, 0) / sum) * 360;
    return {
      ...slice,
      start,
      middle: start + degrees / 2,
      length: Math.max(degrees - GAP, MIN_SLICE),
      // By rank, never by category; OUTROS (always last) stays neutral.
      color: slice.category === 'OUTROS' ? 'var(--color-linha)' : `var(--color-categoria-${i + 1})`,
    };
  });
  const named = slices.filter((s) => s.category !== 'OUTROS');
  const iconAngles = spreadAngles(
    named.map((s) => s.middle),
    ICON_GAP,
  );
  const monthName = formatMonth(month.date);

  return (
    <Link
      to="/categories"
      aria-label={`Categorias em ${monthName}: ${ring
        .map((s) => `${categoryLabel(s.category)} ${formatCurrency(s.total)}`)
        .join(', ')}`}
      className={cn(
        'mx-5 flex flex-col rounded-lg border border-linha bg-superficie-elevada p-4 transition-[translate,scale,box-shadow,border-color] duration-200 ease-padrao hover:-translate-y-0.5 hover:border-transparent hover:shadow-[0_12px_28px_-16px_rgb(11_11_12/0.4)] active:translate-y-0 active:scale-[0.97]',
        className,
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="texto-corpo-forte">Categorias em {monthName}</span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-texto-secundario" />
      </span>

      <span className="relative mx-auto my-3 block size-[200px]">
        <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE}>
          {slices.map((s) => (
            <circle
              key={s.category}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke={s.color}
              strokeWidth={STROKE}
              pathLength={360}
              strokeDasharray={`${s.length} 360`}
              strokeDashoffset={-s.start}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
          ))}
        </svg>
        {named.map((s, i) => {
          const radians = ((iconAngles[i] ?? s.middle) * Math.PI) / 180;
          return (
            <img
              key={s.category}
              src={categoryIconUrl(s.category)}
              alt=""
              className="absolute size-[34px] -translate-x-1/2 -translate-y-1/2"
              style={{
                left: CENTER + ICON_RADIUS * Math.sin(radians),
                top: CENTER - ICON_RADIUS * Math.cos(radians),
              }}
            />
          );
        })}
      </span>

      <span className="texto-legenda text-texto-secundario tabular-nums">
        Mais gasto: {categoryLabel(top.category)} · {formatCurrency(top.total)}
      </span>
    </Link>
  );
}
