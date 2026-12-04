import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Named filter pill in a scrolling row (brands, categories): ink when on. Always shows its name:
 *  a bare logo or initial says nothing on its own. */
export function FilterChip({
  pressed,
  onClick,
  leading,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  /** Logo or line icon before the name. */
  leading?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'pressable flex h-11 shrink-0 items-center gap-2 rounded-full pr-4 whitespace-nowrap texto-corpo-forte transition-colors',
        leading ? 'pl-1.5' : 'pl-4',
        pressed ? 'bg-botao-neutro text-sobre-botao-neutro' : 'bg-superficie text-texto',
      )}
    >
      {leading}
      {children}
    </button>
  );
}
