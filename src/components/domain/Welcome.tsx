import { useId, useState, type MouseEvent, type ReactNode } from 'react';
import { categoryPhotoUrl } from '../../lib/categories';
import { cn } from '../../lib/cn';
import { BlurCard } from '../ui/BlurCard';
import { Button } from '../ui/Button';
import { Sheet, SheetHeader } from '../ui/Sheet';
import { ReceiptExample, useReceiptPicker } from './ReceiptPicker';

/** Set once the tour was closed, skipped or finished: it never opens by itself again.
 *  ponytail: per device; a user with purchases never sees it anyway (see Home). Move it to the API
 *  user if it should follow the account. */
const WELCOME_SEEN = 'notinha:boas-vindas';

export const welcomeSeen = () => Boolean(localStorage.getItem(WELCOME_SEEN));

const photo = 'mx-5 mt-4 h-44 [--proporcao:auto]';

type Step = { title: string; text: string; visual: ReactNode };

const steps: [Step, ...Step[]] = [
  {
    title: 'Uma foto da nota basta',
    text: 'Do mercado, da farmácia ou da padaria. Sem digitar nada: a gente lê cada item e cada preço.',
    visual: <ReceiptExample />,
  },
  {
    title: 'A gente organiza tudo',
    text: 'Cada item ganha categoria e preço. Você vê quanto gastou no mês e quando um preço subiu.',
    visual: (
      <BlurCard
        photo={categoryPhotoUrl('HORTIFRUTI')}
        chip="Lido da nota"
        title="Hortifruti"
        subtitle="6 itens · R$ 42,18"
        className={photo}
      />
    ),
  },
  {
    title: 'A lista que se monta sozinha',
    text: 'Com 3 notas, o Notinha aprende o ritmo das suas compras, avisa o que está acabando e mostra onde sai mais barato.',
    visual: (
      <BlurCard
        photo={categoryPhotoUrl('LATICÍNIOS')}
        chip="Leite integral · há 9 dias"
        title="Lista Inteligente"
        subtitle="Leite, café e arroz estão acabando"
        className={photo}
      />
    ),
  },
];

/** First-visit tour: three short steps to the first receipt. Skippable at every step. */
export function Welcome({ onClose }: { onClose: () => void }) {
  const openPicker = useReceiptPicker();
  const titleId = useId();
  const [index, setIndex] = useState(0);
  const last = index === steps.length - 1;
  const { title, text, visual } = steps[index] ?? steps[0];

  const close = () => {
    localStorage.setItem(WELCOME_SEEN, '1');
    onClose();
  };

  const send = (event: MouseEvent) => {
    // The modal makes the rest of the page inert, the picker's input included: close it first.
    (event.currentTarget as HTMLElement).closest('dialog')?.close();
    close();
    openPicker();
  };

  return (
    <Sheet labelledBy={titleId} onClose={close}>
      <div className="pt-2 pb-[max(24px,env(safe-area-inset-bottom))] lg:pt-5 lg:pb-6">
        <SheetHeader
          titleId={titleId}
          title="Boas-vindas"
          onClose={close}
          onBack={index > 0 ? () => setIndex(index - 1) : undefined}
        />
        {/* Keyed: each step fades in, and is read out when it changes. */}
        <div key={index} aria-live="polite" className="animate-surgir">
          {visual}
          {/* Room for the longest text: the sheet keeps its height from step to step. */}
          <div className="mt-5 flex min-h-25 flex-col gap-1.5 px-5">
            <h3 className="texto-titulo-2 text-balance">{title}</h3>
            <p className="texto-corpo text-pretty text-texto-secundario">{text}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center gap-1.5 px-5">
          <span className="sr-only">
            Passo {index + 1} de {steps.length}
          </span>
          {steps.map((step, i) => (
            <span
              key={step.title}
              aria-hidden
              className={cn(
                'h-1.5 rounded-full transition-[width,background-color] duration-300 ease-padrao',
                i === index ? 'w-6 bg-marca' : 'w-1.5 bg-linha',
              )}
            />
          ))}
        </div>
        <div className="mt-6 grid grid-cols-[auto_1fr] gap-3 px-5">
          <Button variant="secundario" onClick={close}>
            {last ? 'Depois' : 'Pular'}
          </Button>
          {last ? (
            <Button onClick={send}>Enviar primeira nota</Button>
          ) : (
            <Button onClick={() => setIndex(index + 1)}>Próximo</Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
