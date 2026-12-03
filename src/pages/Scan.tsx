import { CameraOff, Image, ScanLine, X } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PROCESSING, useReceiptPicker } from '../components/domain/ReceiptPicker';
import { Button } from '../components/ui/Button';
import { IconButton } from '../components/ui/IconButton';
import { TopBar } from '../components/ui/TopBar';
import { cn } from '../lib/cn';
import type { Reread } from '../types';

/** Back camera at the most detail it gives. Safari has no takePhoto(): the photo is a frame of this
 *  video, so its size is the stream's (about 4K on recent iPhones). */
const CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 3840 },
    height: { ideal: 2160 },
  },
};

type CameraState = 'starting' | 'live' | 'denied' | 'unavailable';

/** The camera's stream in `video`; stopped when the screen goes away. */
function useCamera(video: RefObject<HTMLVideoElement | null>) {
  const [state, setState] = useState<CameraState>('starting');
  useEffect(() => {
    let stream: MediaStream | undefined;
    let gone = false; // StrictMode and fast exits: a stream that arrives late must still be stopped
    // Inside a promise so a browser without mediaDevices lands in the same "unavailable" branch.
    Promise.resolve()
      .then(() => navigator.mediaDevices.getUserMedia(CONSTRAINTS))
      .then(
        (granted) => {
          if (gone) return granted.getTracks().forEach((track) => track.stop());
          stream = granted;
          if (video.current) video.current.srcObject = granted;
          setState('live');
        },
        (error: unknown) => {
          if (gone) return;
          const denied = error instanceof DOMException && error.name === 'NotAllowedError';
          setState(denied ? 'denied' : 'unavailable');
        },
      );
    return () => {
      gone = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [video]);
  return state;
}

/** The current frame as a JPEG file. */
function grab(video: HTMLVideoElement): Promise<File | null> {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')?.drawImage(video, 0, 0);
  return new Promise((resolve) =>
    canvas.toBlob(
      (blob) => resolve(blob && new File([blob], 'nota.jpg', { type: 'image/jpeg' })),
      'image/jpeg',
      0.92,
    ),
  );
}

const corner = 'absolute size-11 border-marca';

/** Green corner brackets: where the receipt goes. */
function Viewfinder() {
  return (
    <div aria-hidden className="relative mx-7 my-5 flex-1">
      <span className={cn(corner, 'top-0 left-0 rounded-tl-[18px] border-t-4 border-l-4')} />
      <span className={cn(corner, 'top-0 right-0 rounded-tr-[18px] border-t-4 border-r-4')} />
      <span className={cn(corner, 'bottom-0 left-0 rounded-bl-[18px] border-b-4 border-l-4')} />
      <span className={cn(corner, 'right-0 bottom-0 rounded-br-[18px] border-r-4 border-b-4')} />
    </div>
  );
}

/** No camera: why, how to allow it, and the library instead. */
function NoCamera({ denied, onLibrary }: { denied: boolean; onLibrary: () => void }) {
  return (
    <div role="alert" className="flex flex-1 flex-col justify-center gap-3 px-6 animate-surgir">
      <span className="mb-2 grid size-14 place-items-center rounded-full bg-cinza-800">
        <CameraOff aria-hidden size={26} />
      </span>
      <h2 className="texto-titulo-1">
        {denied ? 'Sem acesso à câmera' : 'Não deu pra abrir a câmera'}
      </h2>
      <p className="texto-corpo text-cinza-400">
        {denied
          ? 'Para fotografar a nota aqui, permita a câmera em aA › Ajustes do Site › Câmera e toque em Tentar de novo.'
          : 'Ela pode estar em uso por outro app. Tente de novo, ou envie uma foto que já está no celular.'}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Button onClick={onLibrary}>
          <Image aria-hidden size={20} />
          Escolher da biblioteca
        </Button>
        {/* Safari won't ask again for a denied camera until the page reloads. */}
        <Button variant="camera" onClick={() => window.location.reload()}>
          Tentar de novo
        </Button>
      </div>
    </div>
  );
}

/** Our own camera (the browser's can't hold a "Biblioteca" button): live view, shutter, library. */
export function Scan() {
  const navigate = useNavigate();
  const location = useLocation();
  const reread = (location.state as { reread?: Reread } | null)?.reread;
  const openPicker = useReceiptPicker();
  const video = useRef<HTMLVideoElement>(null);
  const camera = useCamera(video);
  const [shooting, setShooting] = useState(false);

  const close = () => {
    // A re-read replaced the purchase's entry with this screen: go back to it the same way.
    if (reread) void navigate(`/purchases/${reread.id}`, { replace: true });
    else if (location.key === 'default')
      void navigate('/', { replace: true }); // opened by URL
    else void navigate(-1);
  };
  const library = () => openPicker(reread, 'library');
  const shoot = async () => {
    const frame = video.current;
    if (!frame?.videoWidth || shooting) return;
    setShooting(true);
    const file = await grab(frame);
    if (!file) return setShooting(false);
    // Replaces the camera: Back from the reading goes where "Enviar nota" was tapped.
    void navigate(PROCESSING, { state: { file, reread }, replace: true });
  };

  const noCamera = camera === 'denied' || camera === 'unavailable';
  return (
    <main className="fixed inset-0 overflow-hidden bg-[#000] text-branco animate-tela">
      {!noCamera && (
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          aria-hidden
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-300',
            camera === 'live' ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
      {/* Keeps the bar and the buttons legible over a bright receipt. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-linear-to-b from-[rgb(0_0_0/0.6)] to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-[rgb(0_0_0/0.7)] to-transparent"
      />

      <div className="page-container relative flex h-full flex-col pt-[max(12px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
        <header>
          <TopBar
            leading={<IconButton icon={X} label="Fechar" tone="camera" onClick={close} />}
            title={<h1>Enviar nota</h1>}
          />
        </header>

        {noCamera ? (
          <NoCamera denied={camera === 'denied'} onLibrary={library} />
        ) : (
          <>
            <p className="mx-auto mt-3 flex h-9 items-center gap-2 rounded-full bg-[rgb(0_0_0/0.55)] px-4 text-sm leading-[18px] font-medium backdrop-blur-sm">
              <ScanLine aria-hidden size={18} className="shrink-0 text-marca" />
              {reread ? 'A nova leitura substitui a compra' : 'Enquadre a nota inteira'}
            </p>

            <Viewfinder />

            <div className="grid grid-cols-3 items-center px-8">
              <button
                type="button"
                onClick={library}
                className="pressable flex flex-col items-center gap-1.5 justify-self-start"
              >
                <span className="grid size-13 place-items-center rounded-full bg-cinza-800">
                  <Image aria-hidden size={22} />
                </span>
                <span className="texto-micro font-normal text-cinza-400">Biblioteca</span>
              </button>
              <button
                type="button"
                aria-label="Tirar foto"
                disabled={camera !== 'live' || shooting}
                onClick={() => void shoot()}
                className="pressable mx-auto grid size-20 place-items-center rounded-full border-4 border-branco disabled:opacity-40"
              >
                <span className="size-15.5 rounded-full bg-branco" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Shutter feedback while the frame is encoded. */}
      {shooting && <div aria-hidden className="absolute inset-0 bg-branco/60 animate-surgir" />}
    </main>
  );
}
