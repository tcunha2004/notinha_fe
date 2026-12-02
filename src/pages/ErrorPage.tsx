import { isRouteErrorResponse, Navigate, useRouteError } from 'react-router';
import { Button } from '../components/ui/Button';
import { NetworkError } from '../services/api';
import { ApiError } from '../services/purchases';

/** Short title + one sentence + one action. */
export function ErrorPage() {
  const error = useRouteError();
  // Root boundary: any screen's request that finds the session expired ends up here, so one check
  // covers every loader (the session guard doesn't re-run between tabs).
  if (error instanceof ApiError && error.status === 401) return <Navigate to="/login" replace />;
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const offline = error instanceof NetworkError;
  return (
    <main className="page-container flex min-h-dvh flex-col justify-center gap-2 px-5">
      <h1 className="texto-titulo-1">
        {notFound ? 'Página não encontrada' : offline ? 'Sem conexão' : 'Algo deu errado'}
      </h1>
      <p className="texto-corpo text-texto-secundario">
        {notFound
          ? 'Esse endereço não existe ou a compra foi excluída.'
          : offline
            ? 'Esta tela precisa de internet. Sem sinal, a Lista Inteligente continua disponível.'
            : 'Confira sua conexão e tente de novo daqui a pouco.'}
      </p>
      <Button to="/" size="medio" className="mt-4 self-start">
        Voltar para o início
      </Button>
    </main>
  );
}
