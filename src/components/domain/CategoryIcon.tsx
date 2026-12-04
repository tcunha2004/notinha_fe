import { CircleDashed } from 'lucide-react';
import { CATEGORIES } from '../../lib/categories';
import { cn } from '../../lib/cn';
import type { ItemCategory } from '../../types';

const sizes = {
  sm: { circle: 'size-10', icon: 19 },
  md: { circle: 'size-13', icon: 23 },
};

/** The category's line icon in a circle; a dashed, quieter one when uncategorized. Decorative. */
export function CategoryIcon({
  category,
  size,
}: {
  category: ItemCategory | null;
  size: keyof typeof sizes;
}) {
  const { circle, icon } = sizes[size];
  const Glyph = category ? CATEGORIES[category].glyph : CircleDashed;
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-superficie',
        category ? 'text-texto' : 'text-texto-secundario',
        circle,
      )}
    >
      <Glyph size={icon} strokeWidth={category ? 1.9 : 1.75} />
    </span>
  );
}
