import { ChevronLeft, Image, RefreshCw, Trash2 } from 'lucide-react';
import { Outlet, useNavigate } from 'react-router';
import { usePurchase } from '../app/loaders';
import { ItemsSection } from '../components/domain/ItemsSection';
import { StickyFooter } from '../components/domain/PurchaseHero';
import { TotalsCard } from '../components/domain/TotalsCard';
import { Amount } from '../components/ui/Amount';
import { BlurCard, BlurCardStore } from '../components/ui/BlurCard';
import { Button } from '../components/ui/Button';
import { IconButton } from '../components/ui/IconButton';
import { Notice } from '../components/ui/Notice';
import { TopBar } from '../components/ui/TopBar';
import { categoryLabel, categoryPhotoUrl } from '../lib/categories';
import { formatCurrency, formatPurchaseDate } from '../lib/format';
import { categoryRing, getTotals, purchaseSubtitle, storeName } from '../lib/purchase';
import type { Purchase, Reread } from '../types';
import { photoUrl } from '../services/purchases';

/** The notice's title says what; its text says what to do. */
function reviewMessage(purchase: Purchase) {
  const flagged = purchase.items.filter((item) => item.flagged).length;
  const { itemsTotal, difference } = getTotals(purchase);
  const title = flagged
    ? `Confira ${flagged} ${flagged === 1 ? 'item' : 'itens'}`
    : 'Confira o total da nota';
  const text =
    difference !== 0
      ? `Os itens somam ${formatCurrency(itemsTotal)}, mas a nota diz ${formatCurrency(purchase.total_amount)}. Compare com a foto ou toque no total para corrigir.`
      : 'Parte da nota não foi lida direito. Compare os itens marcados com a foto.';
  return { title, text };
}

export function PurchaseDetail() {
  const purchase = usePurchase();
  const navigate = useNavigate();
  const needsReview = purchase.status === 'needs_review';
  const [top] = categoryRing([purchase]);
  const photoLink = (
    <Button
      variant={needsReview ? 'claro' : 'secundario'}
      size="medio"
      href={photoUrl(purchase.id)}
      className="self-start"
    >
      <Image aria-hidden size={18} />
      Ver foto da nota
      <span className="sr-only">(abre em nova aba)</span>
    </Button>
  );

  // The new read replaces this purchase, so the camera takes its place in the history: Back must not
  // land on a purchase that no longer exists.
  const readAgain = () => {
    const reread: Reread = {
      id: purchase.id,
      label: `${storeName(purchase)} · ${formatPurchaseDate(purchase.purchased_at, { withTime: true })}`,
    };
    void navigate('/scan', { replace: true, state: { reread } });
  };

  return (
    <main className="page-container flex min-h-dvh flex-col pt-[max(12px,env(safe-area-inset-top))] animate-tela">
      <TopBar
        leading={<IconButton to="/purchases" icon={ChevronLeft} label="Voltar" />}
        trailing={<IconButton to="delete" icon={Trash2} label="Excluir compra" />}
      />

      {/* Over a photo of where most of the money went. */}
      <div className="px-5 pt-1">
        <BlurCard
          photo={categoryPhotoUrl(top?.category ?? 'OUTROS')}
          chip={
            top &&
            top.category !== 'OUTROS' && (
              <>
                Mais gasto: {categoryLabel(top.category)} ·{' '}
                <span className="tabular-nums">{formatCurrency(top.total)}</span>
              </>
            )
          }
          title={<Amount value={purchase.total_amount} size="grande" />}
          subtitle={purchaseSubtitle(purchase)}
          className="[--proporcao:6/5] sm:[--proporcao:2/1]"
        >
          <BlurCardStore name={storeName(purchase)} logo={purchase.store?.logo}>
            <h1 className="line-clamp-2 texto-corpo-forte">{storeName(purchase)}</h1>
          </BlurCardStore>
        </BlurCard>
      </div>

      <div className="px-5 pt-6">
        {needsReview ? (
          <Notice titleId="review-title" title={reviewMessage(purchase).title} action={photoLink}>
            {reviewMessage(purchase).text}
          </Notice>
        ) : (
          <div className="flex justify-center">{photoLink}</div>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <ItemsSection purchase={purchase} />
        <TotalsCard purchase={purchase} />
      </div>

      <div className="flex-1" />
      {needsReview ? (
        <StickyFooter>
          <Button onClick={readAgain}>
            <RefreshCw aria-hidden size={20} />
            Ler a nota de novo
          </Button>
        </StickyFooter>
      ) : (
        <div className="h-[max(24px,env(safe-area-inset-bottom))]" />
      )}

      <Outlet />
    </main>
  );
}
