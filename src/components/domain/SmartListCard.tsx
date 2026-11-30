import { Sparkles } from 'lucide-react';
import { useId } from 'react';
import { useFetcher } from 'react-router';
import { warningText, warningTitle } from '../../lib/smartList';
import type { SmartList } from '../../types';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { ProgressBar } from '../ui/ProgressBar';

const NEEDED = 3;

/** "Falta a nota": items checked off by hand and no receipt since. */
export function SmartListWarning({ warning }: { warning: NonNullable<SmartList['warning']> }) {
  const fetcher = useFetcher();
  const titleId = useId();
  return (
    <Notice
      title={warningTitle(warning.since)}
      titleId={titleId}
      action={
        <div className="flex flex-wrap gap-2">
          <Button to="/scan" variant="neutro" size="medio">
            Enviar nota
          </Button>
          <fetcher.Form method="post" action="/smart-list">
            <input type="hidden" name="intent" value="dismiss" />
            <Button type="submit" variant="claro" size="medio">
              Não tenho a nota
            </Button>
          </fetcher.Form>
        </div>
      }
    >
      {warningText(warning.count)}
    </Notice>
  );
}

/** Not enough history yet: what the list does and how far from starting. */
export function SmartListEmpty({ progress }: { progress: number }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border-[1.5px] border-dashed border-linha p-4">
      <h2 className="flex items-center gap-2 texto-corpo-forte">
        <Sparkles aria-hidden size={20} />
        Lista Inteligente
      </h2>
      <p className="texto-legenda text-pretty text-texto-secundario">
        Ela aprende o ritmo das suas compras e avisa o que está acabando. Precisa de pelo menos 3
        notas com os mesmos produtos.
      </p>
      <ProgressBar
        value={progress}
        max={NEEDED}
        label="Progresso da Lista Inteligente"
        tone="marca"
      />
      <p className="texto-legenda tabular-nums">
        {progress} de {NEEDED} notas · envie mais {NEEDED - progress} para começar
      </p>
    </section>
  );
}

export const NOTHING_NOW = 'Nada por agora · a gente avisa quando algo estiver acabando';
