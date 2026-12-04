import { Camera, House, Package, ReceiptText, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { cn } from '../../lib/cn';
import { useReceiptPicker } from './ReceiptPicker';
import { SmartListIcon } from './SmartListIcon';

function Tab({ to, label, icon: Icon }: { to: string; label: string; icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cn(
          'pressable flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full transition-colors',
          isActive ? 'bg-superficie text-texto' : 'text-texto-secundario',
        )
      }
    >
      <Icon aria-hidden size={21} strokeWidth={2} />
      {/* Named, not icon-only: a sparkle or a box says nothing to a first-timer. */}
      <span className="texto-micro">{label}</span>
    </NavLink>
  );
}

/** Floating bar: a white pill with the named tabs on the left, the green camera shortcut on the right. */
export function TabBar({ className }: { className?: string }) {
  const openPicker = useReceiptPicker();
  return (
    <nav
      aria-label="Principal"
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(12px,env(safe-area-inset-bottom))]',
        className,
      )}
    >
      <div className="mx-auto flex max-w-[640px] items-center gap-3">
        <div className="flex h-16 flex-1 items-center gap-1 rounded-full bg-superficie-elevada p-2 shadow-[0_8px_24px_-8px_rgb(11_11_12/0.25)]">
          <Tab to="/" label="Início" icon={House} />
          <Tab to="/smart-list" label="Lista" icon={SmartListIcon} />
          <Tab to="/products" label="Produtos" icon={Package} />
          <Tab to="/purchases" label="Compras" icon={ReceiptText} />
        </div>
        <button
          type="button"
          onClick={() => openPicker()}
          aria-label="Enviar nota"
          className="pressable grid size-16 shrink-0 place-items-center rounded-full bg-marca text-sobre-marca shadow-[0_8px_24px_-8px_rgb(11_11_12/0.25)] active:bg-marca-pressionada"
        >
          <Camera aria-hidden size={26} strokeWidth={2} />
        </button>
      </div>
    </nav>
  );
}
