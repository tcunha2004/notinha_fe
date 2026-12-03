import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Outlet } from 'react-router';
import { usePurchases } from '../app/loaders';
import { BrandMark } from '../components/domain/BrandMark';
import { HeaderActions } from '../components/domain/HeaderActions';
import { Price } from '../components/domain/Price';
import { PriceTrend } from '../components/domain/PriceTrend';
import { PurchasesOffline } from '../components/domain/PurchasesOffline';
import { Button } from '../components/ui/Button';
import { cn } from '../lib/cn';
import {
  brandName,
  foldText,
  groupProducts,
  listBrands,
  productSize,
  trendSentence,
  variantSize,
  type ProductGroup,
} from '../lib/purchase';
import type { Purchase } from '../types';
import { useReceiptPicker } from '../components/domain/ReceiptPicker';

export function Products() {
  const purchases = usePurchases();
  return purchases ? <ProductsGrid purchases={purchases} /> : <PurchasesOffline title="Produtos" />;
}

function ProductsGrid({ purchases }: { purchases: Purchase[] }) {
  const openPicker = useReceiptPicker();
  // One card per generic product: "Café torrado" holds Pilão, unbranded and any other brand.
  const groups = useMemo(() => groupProducts(purchases), [purchases]);
  const [query, setQuery] = useState('');
  const brands = useMemo(() => listBrands(groups), [groups]);
  const [brand, setBrand] = useState<string | null>(null);

  const folded = foldText(query.trim());
  // Search and brand filter combine: a card has to pass both.
  const shown = groups.filter(
    ({ name, variants }) =>
      (!folded ||
        foldText([name, ...variants.map((v) => v.product.brand ?? '')].join(' ')).includes(
          folded,
        )) &&
      (!brand || variants.some((v) => v.product.brand === brand)),
  );

  return (
    <main className="page-container pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
      <header className="flex h-11 items-center justify-end px-5">
        <HeaderActions />
      </header>
      <div className="flex flex-col gap-4 px-5 pt-7">
        <div className="flex flex-col gap-1">
          <h1 className="texto-titulo-1">Produtos</h1>
          {groups.length > 0 && (
            <p className="texto-legenda text-texto-secundario tabular-nums">
              {groups.length} {groups.length === 1 ? 'produto' : 'produtos'} · mais comprados
              primeiro
            </p>
          )}
        </div>

        {groups.length > 0 && (
          <label className="flex h-12 items-center gap-2.5 rounded-full bg-superficie px-4 text-texto-secundario has-focus-visible:shadow-[inset_0_0_0_2px_var(--color-texto)]">
            <Search aria-hidden size={20} strokeWidth={2} />
            <span className="sr-only">Buscar produto</span>
            <input
              type="search"
              placeholder="Buscar produto ou marca"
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

        {brands.length > 0 && (
          // Bleeds to the screen edges; the vertical padding keeps the selection ring uncut.
          <div
            role="group"
            aria-label="Filtrar por marca"
            className="-mx-5 -my-1 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]"
          >
            {brands.map((b) => (
              <button
                key={b.name}
                type="button"
                aria-label={b.name}
                title={b.name}
                aria-pressed={brand === b.name}
                onClick={() => setBrand(brand === b.name ? null : b.name)}
                className={cn(
                  'pressable shrink-0 rounded-full',
                  brand === b.name && 'ring-2 ring-texto ring-offset-2 ring-offset-fundo',
                )}
              >
                <BrandMark brand={b.name} logo={b.logo} size="ml" />
              </button>
            ))}
          </div>
        )}
      </div>

      {groups.length === 0 ? (
        // Empty state: short title + one sentence + one action.
        <section className="flex flex-col items-start gap-2 px-5 pt-12">
          <h2 className="texto-titulo-2">Nenhum produto ainda</h2>
          <p className="texto-corpo text-texto-secundario">
            Os produtos aparecem aqui conforme você envia notas, com o histórico de preços de cada
            um.
          </p>
          <Button onClick={() => openPicker()} size="medio" className="mt-4">
            Enviar nota
          </Button>
        </section>
      ) : shown.length === 0 ? (
        <p role="status" className="px-5 pt-8 texto-corpo text-texto-secundario">
          Nenhum produto com “{query.trim()}”{brand && ` de ${brand}`}.
        </p>
      ) : (
        <ul aria-label="Produtos" className="mt-5 grid grid-cols-2 gap-3 px-5 sm:grid-cols-3">
          {shown.map((group) => (
            <ProductCard key={group.key} group={group} />
          ))}
        </ul>
      )}

      {/* The detail sheet (products/:productKey) opens over the grid. */}
      <Outlet />
    </main>
  );
}

/** A shelf price tag: name and size on white, the last price on a green band below a tear line. */
function ProductCard({ group }: { group: ProductGroup }) {
  const { name, variants, latest } = group;
  const [only] = variants;
  // Several variants: show their size only when they all share it (the name leaves size out, so they may not).
  const sizes = new Set(variants.map(variantSize));
  const size =
    variants.length === 1 && only ? productSize(only) : sizes.size === 1 ? [...sizes][0] : '';
  const latestBrand = latest.item.product ? brandName(latest.item.product) : '';
  return (
    <li>
      <Link
        to={encodeURIComponent(group.key)}
        preventScrollReset
        className="flex h-full flex-col overflow-hidden rounded-lg border border-linha bg-superficie-elevada transition-[translate,scale,box-shadow,border-color] duration-200 ease-padrao hover:-translate-y-0.5 hover:border-transparent hover:shadow-[0_12px_28px_-16px_rgb(11_11_12/0.4)] active:translate-y-0 active:scale-[0.97]"
      >
        <span className="flex-1 px-4 pt-3.5 pb-3">
          {/* Floated, so a long name wraps under it instead of losing a column to it. */}
          {/* Decorative here: floated first, it would be read before the name. The band reads it. */}
          <PriceTrend
            item={latest.item}
            perUnit={false}
            decorative
            className="float-right mt-[3px] ml-2"
          />
          <span className="texto-corpo-forte">{name}</span>
          {size && (
            <span className="mt-1 block truncate texto-legenda text-texto-secundario">{size}</span>
          )}
        </span>
        <span
          className="border-t border-dashed border-sobre-etiqueta/25 bg-etiqueta px-4 pt-2.5 pb-3 text-sobre-etiqueta"
          title={variants.length > 1 ? `Último preço: ${latestBrand}` : undefined}
        >
          <span className="sr-only">
            Último preço{variants.length > 1 && ` (${latestBrand})`}:{' '}
          </span>
          <Price value={latest.item.unit_price} unit={latest.item.unit} />
          {trendSentence(latest.item) && (
            <span className="sr-only">, {trendSentence(latest.item)}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
