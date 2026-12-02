import { Image, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cn } from '../../lib/cn';
import { formatPurchaseDate } from '../../lib/format';
import { storeName } from '../../lib/purchase';
import { photoUrl } from '../../services/purchases';
import type { Purchase, Reread } from '../../types';
import { Button } from '../ui/Button';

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
  const navigate = useNavigate();

  // The new read replaces this purchase (keeping its id), so the camera takes its place in the history:
  // Back must not land on the screen from before the resend, nor on the camera.
  const resend = () => {
    const reread: Reread = {
      id: purchase.id,
      label: `${storeName(purchase)} · ${formatPurchaseDate(purchase.purchased_at, { withTime: true })}`,
    };
    void navigate('/scan', { replace: true, state: { reread } });
  };

  return (
    <div className={cn('flex justify-center flex-wrap gap-2', className)}>
      <Button variant={variant} size="medio" href={photoUrl(purchase.id)}>
        <Image aria-hidden size={18} />
        Ver foto da nota
        <span className="sr-only">(abre em nova aba)</span>
      </Button>
      <Button variant={variant} size="medio" onClick={resend}>
        <RefreshCw aria-hidden size={18} />
        Reenviar nota
      </Button>
    </div>
  );
}
