import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { usePurchases } from '../app/loaders';
import { HeaderActions } from '../components/domain/HeaderActions';
import { PurchasesOffline } from '../components/domain/PurchasesOffline';
import { PurchaseRow } from '../components/domain/PurchaseRow';
import { Button } from '../components/ui/Button';
import { SectionHeader } from '../components/ui/SectionHeader';
import { formatCurrency, formatMonthYear } from '../lib/format';
import { filterPurchases, groupByMonth } from '../lib/purchase';
import { useReceiptPicker } from '../components/domain/ReceiptPicker';

export function Purchases() {
  const openPicker = useReceiptPicker();
  const purchases = usePurchases();
  const [query, setQuery] = useState('');
  if (!purchases) return <PurchasesOffline title="Compras" />;
  const groups = groupByMonth(filterPurchases(purchases, query));

  return (
    <main className="page-container pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
      <header className="flex h-11 items-center justify-end px-5">
        <HeaderActions />
      </header>
      <div className="flex flex-col gap-4 px-5 pt-7">
        <h1 className="texto-titulo-1">Compras</h1>

        {purchases.length > 0 && (
          <label className="flex h-12 items-center gap-2.5 rounded-full bg-superficie px-4 text-texto-secundario has-focus-visible:shadow-[inset_0_0_0_2px_var(--color-texto)]">
            <Search aria-hidden size={20} strokeWidth={2} />
            <span className="sr-only">Buscar</span>
            <input
              type="search"
              placeholder="Buscar loja ou item"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="min-w-0 flex-1 bg-transparent texto-corpo text-texto outline-none placeholder:text-texto-secundario [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery('')}
                className="pressable -mr-1.5 grid size-8 place-items-center rounded-full hover:text-texto"
              >
                <X aria-hidden size={18} />
              </button>
            )}
          </label>
        )}
      </div>

      {purchases.length === 0 && (
        // Empty state: same pattern as Início and Produtos.
        <section className="flex flex-col items-start gap-2 px-5 pt-12">
          <h2 className="texto-titulo-2">Nenhuma compra ainda</h2>
          <p className="texto-corpo text-texto-secundario">
            Suas compras aparecem aqui, organizadas por mês, conforme você envia notas.
          </p>
          <Button onClick={() => openPicker()} size="medio" className="mt-4">
            Enviar nota
          </Button>
        </section>
      )}

      {purchases.length > 0 && groups.length === 0 && (
        <p role="status" className="px-5 pt-8 texto-corpo text-texto-secundario">
          Nenhuma compra com “{query.trim()}”.
        </p>
      )}

      {groups.map((group, index) => (
        <section
          key={group.key}
          aria-labelledby={`month-${group.key}`}
          className={index === 0 ? 'mt-5' : 'mt-2'}
        >
          <SectionHeader
            id={`month-${group.key}`}
            title={formatMonthYear(group.date)}
            trailing={formatCurrency(group.total)}
          />
          <ul>
            {group.purchases.map((purchase) => (
              <PurchaseRow key={purchase.id} purchase={purchase} />
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
