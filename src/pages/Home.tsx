import { Link, useLoaderData } from 'react-router';
import { usePurchases, type homeLoader } from '../app/loaders';
import { CategoryCard } from '../components/domain/CategoryCard';
import { HeaderActions } from '../components/domain/HeaderActions';
import { Logo } from '../components/domain/Logo';
import { MonthChange } from '../components/domain/MonthChange';
import { PurchasesOffline } from '../components/domain/PurchasesOffline';
import { PurchaseRow } from '../components/domain/PurchaseRow';
import {
  SmartListCard,
  SmartListEmpty,
  SmartListWarning,
} from '../components/domain/SmartListCard';
import { Amount } from '../components/ui/Amount';
import { Button } from '../components/ui/Button';
import { SectionHeader } from '../components/ui/SectionHeader';
import { formatMonth } from '../lib/format';
import { groupByMonth } from '../lib/purchase';
import { useRefreshWhenListReady } from '../lib/useRefreshWhenListReady';
import { useReceiptPicker } from '../components/domain/ReceiptPicker';

const RECENT_COUNT = 4;

export function Home() {
  const openPicker = useReceiptPicker();
  const smartList = useLoaderData<typeof homeLoader>();
  const purchases = usePurchases();
  useRefreshWhenListReady(Boolean(smartList?.refreshing && !smartList.offline));
  const smartListCard =
    smartList &&
    (smartList.items.length === 0 && smartList.progress < 3 ? (
      <SmartListEmpty progress={smartList.progress} />
    ) : (
      <SmartListCard list={smartList} />
    ));
  if (!purchases) {
    return (
      <PurchasesOffline title="Início">
        {smartListCard && (
          <div className="grid gap-4 sm:grid-cols-2 sm:[--proporcao:4/5]">{smartListCard}</div>
        )}
      </PurchasesOffline>
    );
  }
  // Summary covers the latest month with data (purchases come newest first).
  const months = groupByMonth(purchases);
  const [month] = months;
  // The calendar month right before it; none when the user had no purchases then.
  const previous = month
    ? months.find(
        (m) =>
          m.date.getTime() ===
          new Date(month.date.getFullYear(), month.date.getMonth() - 1, 1).getTime(),
      )
    : undefined;

  return (
    <main className="page-container pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
      <h1 className="sr-only">Início</h1>
      <header className="flex h-11 items-center justify-between px-5">
        <Logo className="text-[24px] lg:invisible" />
        <HeaderActions />
      </header>

      {month ? (
        <>
          <section aria-labelledby="summary-title" className="flex flex-col gap-2 px-5 pt-7">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2
                id="summary-title"
                className="text-[15px] leading-5 font-semibold text-texto-secundario"
              >
                Gasto em {formatMonth(month.date)}
              </h2>
              {previous && <MonthChange current={month} previous={previous} compact />}
            </div>
            <Amount value={month.total} size="hero" />
          </section>

          <div className="mt-7 flex flex-col gap-3 px-5">
            {smartList?.warning && <SmartListWarning warning={smartList.warning} />}
            {/* Phone: stacked squares. Wider: side by side, a little taller than wide. */}
            <div className="grid gap-4 sm:grid-cols-2 sm:[--proporcao:4/5]">
              {smartListCard}
              <CategoryCard month={month} />
            </div>
          </div>

          <section aria-labelledby="recent-title" className="mt-9">
            <SectionHeader
              id="recent-title"
              title="Compras recentes"
              trailing={
                <Link
                  to="/purchases"
                  className="flex min-h-11 items-center texto-corpo-forte text-marca-texto hover:underline"
                >
                  Ver todas
                </Link>
              }
            />
            <ul className="pt-1">
              {purchases.slice(0, RECENT_COUNT).map((purchase) => (
                <PurchaseRow key={purchase.id} purchase={purchase} />
              ))}
            </ul>
          </section>
        </>
      ) : (
        // Empty state: short title + one sentence + one action.
        <section className="flex flex-col items-start gap-2 px-5 pt-16">
          <h2 className="texto-titulo-2">Nenhuma nota ainda</h2>
          <p className="texto-corpo text-texto-secundario">
            Fotografe a primeira nota do mercado ou farmácia e a gente organiza suas compras.
          </p>
          <Button onClick={() => openPicker()} size="medio" className="mt-4">
            Enviar nota
          </Button>
        </section>
      )}
    </main>
  );
}
