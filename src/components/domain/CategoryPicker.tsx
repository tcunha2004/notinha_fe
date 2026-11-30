import { ChevronRight } from 'lucide-react';
import { useId, type Ref } from 'react';
import { CATEGORY_LIST, categoryLabel } from '../../lib/categories';
import { cn } from '../../lib/cn';
import type { ItemCategory } from '../../types';
import { SheetHeader } from '../ui/Sheet';
import { CategoryIcon } from './CategoryIcon';

/** The edit form's "Categoria" field: tapping it opens the picker. */
export function CategoryField({
  category,
  onOpen,
  ref,
}: {
  category: ItemCategory | null;
  onOpen: () => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  const labelId = useId();
  const valueId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className="texto-rotulo text-texto-secundario">
        Categoria
      </span>
      <button
        ref={ref}
        type="button"
        onClick={onOpen}
        aria-labelledby={`${labelId} ${valueId}`}
        className="flex min-h-13 w-full items-center gap-3 rounded-md bg-superficie px-4 py-1.5 text-left transition-colors duration-[120ms] focus-visible:shadow-[inset_0_0_0_2px_var(--color-texto)] focus-visible:outline-none active:bg-linha"
      >
        <CategoryIcon category={category} size="sm" />
        <span id={valueId} className="min-w-0 flex-1 truncate text-[17px] leading-[22px]">
          {categoryLabel(category)}
        </span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-texto-secundario" />
      </button>
    </div>
  );
}

/** A step inside the edit sheet: every category in a grid. Escape goes back a step. */
export function CategoryPicker({
  titleId,
  current,
  onPick,
  onBack,
  onClose,
}: {
  titleId: string;
  current: ItemCategory | null;
  onPick: (category: ItemCategory) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const focused = current ?? CATEGORY_LIST[0];
  return (
    <div
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault(); // keeps the <dialog> from closing
        onBack();
      }}
      className="pt-2 pb-[max(34px,env(safe-area-inset-bottom))] animate-tela lg:pt-5"
    >
      <SheetHeader titleId={titleId} title="Categoria" onClose={onClose} onBack={onBack} />
      <div className="grid grid-cols-3 gap-2 px-5 pt-4">
        {CATEGORY_LIST.map((category) => (
          <button
            key={category}
            type="button"
            // The step replaced the focused field: focus has to land inside it (Escape, keyboard).
            autoFocus={category === focused}
            aria-pressed={category === current}
            onClick={() => onPick(category)}
            className={cn(
              'pressable flex min-w-0 flex-col items-center gap-1.5 rounded-md px-1 py-2.5 text-center hover:bg-superficie',
              category === current && 'ring-2 ring-texto ring-inset',
            )}
          >
            <CategoryIcon category={category} size="md" />
            <span className="texto-legenda">{categoryLabel(category)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
