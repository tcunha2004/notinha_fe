import type { ReactNode } from 'react';
import { useRevalidator } from 'react-router';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { HeaderActions } from './HeaderActions';

/** A tab whose purchases could not be loaded (no network, or the API is down): says so, offers to try again.
 *  `children` is whatever still works on its own (the home keeps the Lista Inteligente card). */
export function PurchasesOffline({ title, children }: { title: string; children?: ReactNode }) {
  const { revalidate, state } = useRevalidator();
  return (
    <main className="page-container pt-[max(12px,env(safe-area-inset-top))] animate-surgir">
      <header className="flex h-11 items-center justify-end px-5">
        <HeaderActions />
      </header>
      <div className="flex flex-col gap-4 px-5 pt-7">
        <h1 className="texto-titulo-1">{title}</h1>
        <Notice
          title="Sem conexão com as compras"
          action={
            <Button
              variant="tinta"
              size="medio"
              className="self-start"
              disabled={state === 'loading'}
              onClick={() => void revalidate()}
            >
              Tentar de novo
            </Button>
          }
        >
          Confira o sinal e tente de novo. Suas compras salvas continuam guardadas.
        </Notice>
        {children}
      </div>
    </main>
  );
}
