import { Image, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatPurchaseDate } from '../../lib/format';
import { storeName } from '../../lib/purchase';
import { photoUrl } from '../../services/purchases';
import type { Purchase } from '../../types';
import { Button } from '../ui/Button';
import { useReceiptPicker } from './ReceiptPicker';

/** The receipt's photo and a new read of it: same pair on the detail and on "Nota lida". */
export function ReceiptActions({
  purchase,
  variant,
  className,
}: {
  purchase: Purchase;
  variant: 'secundario' | 'claro';
  className?: string;
}) {
  const openPicker = useReceiptPicker();

  // The new read replaces this purchase (keeping its id), and the reading screen takes its place in
  // the history: Back must not land on the screen from before the resend.
  const resend = () =>
    openPicker({
      id: purchase.id,
      label: `${storeName(purchase)} · ${formatPurchaseDate(purchase.purchased_at, { withTime: true })}`,
    });

  return (
    <div className={cn('flex justify-center flex-wrap gap-2', className)}>
      <Button variant={variant} size="medio" href={photoUrl(purchase.id)}>
        <Image aria-hidden size={18} />
        Ver foto{' '}
        {/* The space sits outside: a leading space inside it can be dropped from the name. */}
        <span className="sr-only">da nota (abre em nova aba)</span>
      </Button>
      <Button variant={variant} size="medio" onClick={resend}>
        <RefreshCw aria-hidden size={18} />
        Reenviar nota
      </Button>
    </div>
  );
}
