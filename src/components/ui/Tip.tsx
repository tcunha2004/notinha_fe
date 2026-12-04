import { Lightbulb, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

/**
 * One-time hint on a screen the first time it's used: says what to tap. Quiet and inline (never
 * blocks the screen); closed once, it never comes back on this device.
 */
export function Tip({
  id,
  title,
  children,
  className,
}: {
  /** Names the localStorage flag: `notinha:dica-<id>`. */
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const key = `notinha:dica-${id}`;
  const [closed, setClosed] = useState(() => Boolean(localStorage.getItem(key)));
  if (closed) return null;
  return (
    <aside
      aria-label="Dica"
      className={cn(
        'flex items-start gap-3 rounded-lg bg-superficie p-4 animate-surgir',
        className,
      )}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-marca text-sobre-marca">
        <Lightbulb aria-hidden size={18} strokeWidth={2.25} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="texto-corpo-forte">{title}</p>
        <p className="texto-legenda text-pretty text-texto-secundario">{children}</p>
      </div>
      <button
        type="button"
        aria-label="Fechar dica"
        onClick={() => {
          localStorage.setItem(key, '1');
          setClosed(true);
        }}
        className="pressable -mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:text-texto"
      >
        <X aria-hidden size={20} />
      </button>
    </aside>
  );
}
