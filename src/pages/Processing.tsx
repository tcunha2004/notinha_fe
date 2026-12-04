import { CalendarClock, RefreshCw, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { checkImage, useReceiptPicker } from '../components/domain/ReceiptPicker';
import { StepList, type Step } from '../components/domain/StepList';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { NetworkError } from '../services/api';
import { ApiError, cancelUpload, UploadError, watchUpload } from '../services/purchases';
import type { Reread } from '../types';

/** After this long, reassure the user it hasn't frozen (the agent may retry up to 3x). */
const SLOW_MS = 10_000;

/** What went wrong, each with its own message (Voz board, "Vazio e erro"). Only `network` blames the connection.
 *  'unreadable' = nothing on the photo is legible: a new photo is needed.
 *  'invalid' = it's not a supermarket/pharmacy receipt.
 *  'duplicate' = this receipt was already saved: we point to the existing purchase.
 *  'unavailable' = the AI or search service is busy, slow or down (temporary).
 *  'unexpected' = a bug or an error we don't know: not the user's connection.
 *  'lost' = the API forgot the job (it restarted, or it expired). 'timeout' = it took too long.
 *  'toobig' = the photo is over 10 MB (checked here, or refused by the host).
 *  'format' = the file picked is not a JPG/PNG photo (checked here, nothing was sent).
 *  'network' = the request never got an answer: the photo is fine, so we offer to resend the same one.
 *  'limit' = the daily upload limit is reached (429). Not a failure: a pause until tomorrow, so it says
 *  no count, offers no retry (it would hit the limit again) and drops the warning look. */
type Problem = keyof typeof problems;
type Phase = 'reading' | Problem;

const problems = {
  unreadable: {
    title: 'Não deu pra ler a nota',
    text: 'Tente com mais luz e com a nota inteira dentro do quadro. Nada foi salvo.',
  },
  invalid: {
    title: 'Essa nota não é de mercado',
    text: 'Por enquanto, o Notinha só lê notas de supermercado e farmácia',
  },
  duplicate: {
    title: 'Esta nota já foi salva',
    text: 'Você já tem uma compra desta loja no mesmo dia e horário. Nada foi salvo de novo.',
  },
  unavailable: {
    title: 'A leitura está instável',
    text: 'O serviço que lê as notas está lento ou fora do ar agora. Tente de novo em instantes. Nada foi salvo.',
  },
  unexpected: {
    title: 'Algo deu errado do nosso lado',
    text: 'Foi um erro do nosso lado, não da sua internet. Tente de novo em instantes. Nada foi salvo.',
  },
  lost: {
    title: 'Perdemos o andamento do envio',
    text: 'O envio foi interrompido. Confira em Compras se a nota foi salva e, se não estiver, envie de novo.',
  },
  timeout: {
    title: 'A leitura está demorando demais',
    text: 'Passou do tempo esperado. Confira em Compras se a nota foi salva e, se não estiver, tente de novo.',
  },
  toobig: {
    title: 'A foto é grande demais',
    text: 'O limite é de 10 MB. Tire outra foto, ou escolha uma menor. Nada foi enviado.',
  },
  format: {
    title: 'Esse arquivo não é uma foto',
    text: 'Escolha uma foto da nota em JPG ou PNG. Nada foi enviado.',
  },
  network: {
    title: 'Não deu pra enviar agora',
    text: 'Confira sua conexão. Sua foto não foi perdida.',
  },
  limit: {
    title: 'Você chegou ao seu limite diário',
    text: 'Guarde a nota e envie amanhã. Nada foi salvo.',
  },
};

/** The problem to show for whatever `watchUpload` rejected with; undefined = the session ended. */
function problemOf(error: unknown): Problem | undefined {
  if (error instanceof UploadError) return error.reason;
  if (error instanceof NetworkError) return 'network';
  if (error instanceof ApiError) {
    if (error.status === 401) return undefined;
    if (error.status === 413) return 'toobig';
    if (error.status === 429) return 'limit';
    return error.status === 503 ? 'unavailable' : 'unexpected';
  }
  return 'unexpected';
}

/** Reasons with which a job failed on its own, leaving the purchase being read again untouched (`lost` and
 *  `timeout` may have replaced it: those texts send the user to check Compras). */
const ORIGINAL_STAYS: string[] = [
  'unreadable',
  'invalid',
  'duplicate',
  'unavailable',
  'unexpected',
];

const lineWidths = ['w-[70%]', 'w-[92%]', 'w-[56%]', null, 'w-[84%]', 'w-[60%]', 'w-[78%]'];

/** Receipt thumbnail: ink lines for what was read, gray for what's still coming. */
function ReceiptThumb() {
  return (
    <div
      aria-hidden
      className="flex h-35 w-28 flex-col gap-2.25 rounded-[14px] bg-branco px-3.5 py-4.5"
    >
      {lineWidths.map((width, i) =>
        width ? (
          <span
            key={i}
            className={`block h-1.5 rounded-[3px] ${i < 3 ? 'bg-tinta' : 'bg-linha'} ${width}`}
          />
        ) : (
          <span key={i} className="-mx-3.5 block h-0.75 bg-tinta" />
        ),
      )}
    </div>
  );
}

/** The API's pipeline nodes that store the purchase; the ones before them (reading, the store's
 *  logo search) come first. */
const SAVING_STEPS = ['save', 'smart_list_check'];

/** The steps follow the job's real step: "Salvando a compra" only starts once the pipeline got there. */
function readingSteps(step: string, slow: boolean): Step[] {
  const saving = SAVING_STEPS.includes(step);
  return [
    { title: 'Foto recebida', subtitle: 'Enviada para leitura', status: 'done' },
    {
      title: 'Lendo a nota',
      subtitle: saving
        ? 'Loja, data e itens lidos'
        : slow
          ? 'Quase lá, conferindo os detalhes…'
          : 'Loja, data e cada item',
      status: saving ? 'done' : 'active',
    },
    {
      title: 'Salvando a compra',
      subtitle: saving ? 'Guardando os dados e a foto' : 'Itens e foto da nota',
      status: saving ? 'active' : 'pending',
    },
  ];
}

/** Cancels the job; no answer (offline, API down) is not worth stopping the user over. */
async function tryCancel(jobId: string) {
  try {
    return await cancelUpload(jobId);
  } catch {
    return undefined;
  }
}

/** A new photo picked on this screen (after an error) opens it again: start over, from a clean state. */
export function Processing() {
  return <Reading key={useLocation().key} />;
}

function Reading() {
  const navigate = useNavigate();
  const openPicker = useReceiptPicker();
  const { file, reread } = (useLocation().state as { file?: File; reread?: Reread } | null) ?? {};
  const replaceId = reread?.id; // "Reenviar nota": this purchase is replaced if the read succeeds
  // A file we already know the API refuses is never uploaded: straight to its error.
  const [phase, setPhase] = useState<Phase>(() => (file && checkImage(file)) || 'reading');
  const [step, setStep] = useState('queued');
  const [slow, setSlow] = useState(false);
  const [existingId, setExistingId] = useState<string>();
  const [originalStays, setOriginalStays] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [attempt, setAttempt] = useState(0); // "Tentar de novo" bumps it to upload again
  const controller = useRef<AbortController>(undefined);
  const jobId = useRef<string>(undefined);
  const settled = useRef(false); // the job ended (or was cancelled): nothing left to cancel

  // One upload per attempt: the API reads it as a job and we follow its steps. Leaving the screen any
  // way other than finishing cancels the job, so the API saves nothing. StrictMode mounts twice in dev:
  // the first attempt is cancelled, the second goes on.
  useEffect(() => {
    if (!file || checkImage(file)) return;
    const abort = new AbortController();
    const { signal } = abort;
    controller.current = abort;
    jobId.current = undefined;
    settled.current = false;
    watchUpload(file, {
      signal,
      onJob: (id) => (jobId.current = id),
      onStep: setStep,
      replacePurchaseId: replaceId,
    }).then(
      (purchaseId) => {
        // An aborted attempt (StrictMode, Cancelar) must not touch the state of the current one.
        if (signal.aborted) return;
        settled.current = true;
        // Straight to "Nota lida": it shows what was read and whether it needs a review.
        navigate(`/purchases/${purchaseId}/review`, { replace: true });
      },
      async (error: unknown) => {
        if (signal.aborted) return;
        settled.current = true;
        const problem = problemOf(error);
        if (!problem) return navigate('/login', { replace: true });
        if (problem === 'duplicate') setExistingId((error as UploadError).purchaseId);
        // Only when the job certainly did not replace anything: it failed on its own, or never started.
        // An error while following a job that may still run (polling 5xx) promises nothing.
        setOriginalStays(
          error instanceof UploadError
            ? ORIGINAL_STAYS.includes(error.reason)
            : error instanceof ApiError && !jobId.current,
        );
        // We stop waiting, so the job must stop too; if it had just finished, the purchase stands.
        if (problem === 'timeout' && jobId.current) {
          const job = await tryCancel(jobId.current);
          if (signal.aborted) return;
          if (job?.status === 'done' && job.purchase_id) {
            return navigate(`/purchases/${job.purchase_id}/review`, { replace: true });
          }
        }
        setPhase(problem);
      },
    );
    return () => {
      abort.abort();
      // ponytail: leaving before the API answered the POST has no job id to cancel; the receipt may
      // still be saved (it then shows in Compras). Close that window with a client token if it bites.
      if (jobId.current && !settled.current) void tryCancel(jobId.current);
    };
  }, [file, replaceId, attempt, navigate]);

  useEffect(() => {
    if (phase !== 'reading') {
      headingRef.current?.focus();
      return;
    }
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // Opened by URL or after a refresh lost the photo: nothing to read, back to where it started.
  if (!file) return <Navigate to={reread ? `/purchases/${reread.id}` : '/'} replace />;

  const retry = () => {
    setSlow(false);
    setStep('queued');
    setPhase('reading');
    setAttempt((n) => n + 1);
  };
  const newPhoto = () => openPicker(reread);
  const original = reread ? `/purchases/${reread.id}` : '/';
  // Cancelar: the API answers what became of the job. A purchase that was already saved stays saved,
  // so we show it instead of pretending it was cancelled.
  const cancel = async () => {
    settled.current = true; // the cleanup must not cancel a second time
    controller.current?.abort();
    const job = jobId.current ? await tryCancel(jobId.current) : undefined;
    if (job?.status === 'done' && job.purchase_id) {
      navigate(`/purchases/${job.purchase_id}/review`, { replace: true });
    } else navigate(original, { replace: Boolean(reread) });
  };
  const shell =
    'flex min-h-dvh flex-col pt-[max(24px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))]';

  if (phase === 'reading') {
    const saving = SAVING_STEPS.includes(step);
    // Key moment: the green fills the screen.
    return (
      <main className={`${shell} bg-marca text-sobre-marca animate-surgir`}>
        <div className="page-container flex flex-1 flex-col px-5">
          <div className="pt-6">
            <ReceiptThumb />
          </div>
          <p className="mt-8 texto-rotulo text-sobre-marca-secundario">
            Etapa {saving ? 3 : 2} de 3
          </p>
          <h1 className="mt-2 texto-display">Lendo sua nota…</h1>
          <p className="mt-2 max-w-[320px] text-[17px] leading-6 text-sobre-marca-secundario">
            {saving
              ? 'Guardando a compra e a foto da nota.'
              : 'A IA está lendo a loja, a data e cada item.'}
          </p>
          {reread && (
            <p className="mt-6 flex max-w-[400px] gap-3 rounded-md bg-sobre-marca-suave p-4 texto-legenda">
              <RefreshCw aria-hidden size={18} className="mt-px shrink-0" />
              <span>
                <span className="font-semibold">Reenviando a nota de {reread.label}.</span> Se a
                leitura der certo, ela substitui a compra atual, inclusive suas correções.
              </span>
            </p>
          )}
          <div className="mt-8" aria-live="polite">
            <StepList steps={readingSteps(step, slow)} />
          </div>
          <div className="mt-6">
            <ProgressBar value={saving ? 3 : 2} max={3} label="Progresso da leitura" />
          </div>
          <div className="mt-auto pt-8">
            <Button variant="translucido" onClick={() => void cancel()}>
              Cancelar
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const problem = problems[phase];
  const limit = phase === 'limit';
  return (
    <main className={`${shell} animate-surgir`}>
      <div className="page-container flex flex-1 flex-col px-5">
        <div role="alert" className="flex flex-1 flex-col justify-center gap-2 py-10">
          {limit ? (
            <span className="mb-4 grid size-14 place-items-center rounded-full bg-superficie text-marca-texto">
              <CalendarClock aria-hidden size={28} />
            </span>
          ) : (
            <span className="mb-4 grid size-14 place-items-center rounded-full bg-atencao-fundo text-atencao-texto">
              <TriangleAlert aria-hidden size={28} />
            </span>
          )}
          <h1 ref={headingRef} tabIndex={-1} className="texto-titulo-1 outline-none">
            {problem.title}
          </h1>
          <p className="texto-corpo text-texto-secundario">{problem.text}</p>
          {reread && originalStays && (
            <p className="texto-corpo text-texto-secundario">
              A compra original continua como estava.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {limit ? null : phase === 'unreadable' || phase === 'toobig' || phase === 'format' ? (
            <Button onClick={newPhoto}>Tirar outra foto</Button>
          ) : phase === 'invalid' ? (
            <Button onClick={newPhoto}>Enviar outra nota</Button>
          ) : phase === 'duplicate' ? (
            <Button to={`/purchases/${existingId}`}>Ver compra salva</Button>
          ) : (
            <Button onClick={retry}>Tentar de novo</Button>
          )}
          {/* With nothing to try again, going back becomes the screen's action. */}
          {reread ? (
            // Replaces this screen: Back would run the replacing upload again.
            <Button
              variant={limit ? 'principal' : 'secundario'}
              onClick={() => void navigate(original, { replace: true })}
            >
              Voltar para a compra
            </Button>
          ) : (
            <Button variant={limit ? 'principal' : 'secundario'} to="/">
              Voltar para o início
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
