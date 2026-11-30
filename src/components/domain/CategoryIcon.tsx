import { Shapes } from 'lucide-react';
import { categoryIconUrl } from '../../lib/categories';
import { cn } from '../../lib/cn';
import type { ItemCategory } from '../../types';

const sizes = {
  sm: { circle: 'size-10', image: 24, icon: 18 },
  md: { circle: 'size-13', image: 30, icon: 22 },
};

/** The category's illustration in a circle; a generic icon when uncategorized. Decorative. */
export function CategoryIcon({
  category,
  size,
}: {
  category: ItemCategory | null;
  size: keyof typeof sizes;
}) {
  const { circle, image, icon } = sizes[size];
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full bg-superficie', circle)}
    >
      {category ? (
        <img src={categoryIconUrl(category)} alt="" width={image} height={image} />
      ) : (
        <Shapes size={icon} strokeWidth={2.25} className="text-texto-secundario" />
      )}
    </span>
  );
}
