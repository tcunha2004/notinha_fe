import { Focus, Scan, StretchHorizontal, Sun, type LucideIcon } from 'lucide-react';
import {
  createContext,
  use,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import { cn } from '../../lib/cn';
import type { Reread } from '../../types';
import { Button } from '../ui/Button';
import { Sheet, SheetHeader } from '../ui/Sheet';
import { MockReceipt } from './MockReceipt';

export const CAMERA = '/scan';
export const PROCESSING = '/scan/processing';
/** Set once the photo tips were confirmed with "Entendi": from then on the picker opens straight away. */
const TIPS_SEEN = 'notinha:dicas-foto';
// Same limits as the API: checking here saves a slow upload that would be refused.
const ACCEPT = 'image/jpeg,image/png';
const MAX_SIZE = 10 * 1024 * 1024;

/** Why this file can't be sent (a Processing problem), or null when it's fine. */
export function checkImage(file: File): 'format' | 'toobig' | null {
  if (!ACCEPT.split(',').includes(file.type)) return 'format';
  if (file.size > MAX_SIZE) return 'toobig';
  return null;
}

/** Opens our camera screen on a phone, a file dialog on desktop. `'library'` skips the camera: the
 *  phone's own "Fototeca / Escolher Arquivo" menu (iOS offers no way to open the library itself).
 *  With `reread`, the photo replaces that purchase. */
type OpenPicker = (reread?: Reread, source?: 'library') => void;

/** A phone that can stream its camera into the page. A desktop gets the file dialog: a webcam is no
 *  way to photograph a receipt. */
const wantsCamera = () =>
  typeof navigator.mediaDevices?.getUserMedia === 'function' &&
  window.matchMedia?.('(pointer: coarse)').matches === true;

const PickerContext = createContext<OpenPicker>(() => {});

export const useReceiptPicker = () => use(PickerContext);

const tips: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Scan, title: 'A nota inteira no quadro', text: 'Do cabeçalho até o total' },
  { icon: Sun, title: 'Um lugar bem iluminado', text: 'Sem sombras nem reflexos' },
  { icon: StretchHorizontal, title: 'A nota esticada', text: 'Sem dobras nem amassados' },
  { icon: Focus, title: 'O texto nítido', text: 'Sem tremor nem desfoque' },
];

const corner = 'absolute size-6 border-marca';

/** The camera's green brackets around a sample receipt: what a good photo looks like. */
export function ReceiptExample() {
  return (
    <div
      aria-hidden
      className="mx-5 mt-4 grid h-44 place-items-center overflow-hidden rounded-lg bg-tinta"
    >
      <div className="relative px-4 py-3">
        <span className={cn(corner, 'top-0 left-0 rounded-tl-[10px] border-t-3 border-l-3')} />
        <span className={cn(corner, 'top-0 right-0 rounded-tr-[10px] border-t-3 border-r-3')} />
        <span className={cn(corner, 'bottom-0 left-0 rounded-bl-[10px] border-b-3 border-l-3')} />
        <span className={cn(corner, 'right-0 bottom-0 rounded-br-[10px] border-r-3 border-b-3')} />
        {/* zoom (not scale) so the receipt takes only the room it shows. */}
        <MockReceipt className="w-58 -rotate-2 [zoom:0.42]" />
      </div>
    </div>
  );
}

function PhotoTips({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: (event: MouseEvent) => void;
}) {
  const titleId = useId();
  return (
    <Sheet labelledBy={titleId} onClose={onClose}>
      <div className="pt-2 pb-[max(24px,env(safe-area-inset-bottom))] lg:pt-5 lg:pb-6">
        <SheetHeader titleId={titleId} title="Como fotografar a nota" onClose={onClose} />
        <ReceiptExample />
        <ol className="mt-5 flex flex-col gap-4 px-5">
          {tips.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-superficie">
                <Icon aria-hidden size={20} strokeWidth={2} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="texto-corpo-forte">{title}</span>
                <span className="texto-legenda text-texto-secundario">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 px-5">
          <Button onClick={onConfirm}>Entendi</Button>
        </div>
      </div>
    </Sheet>
  );
}

/** Every "Enviar nota" goes through here: one hidden file input for the whole app, and the photo tips
 *  shown until they are confirmed once. */
export function ReceiptPicker({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const input = useRef<HTMLInputElement>(null);
  const reread = useRef<Reread>(undefined);
  const [showTips, setShowTips] = useState(false);

  // Leaving the camera or Processing for a new photo replaces them: Back never returns to either.
  const replaces = () => Boolean(reread.current) || pathname === CAMERA || pathname === PROCESSING;

  // input.click() must run inside the tap itself: browsers only open a picker from a user gesture.
  const go = () => {
    if (wantsCamera()) {
      void navigate(CAMERA, { state: { reread: reread.current }, replace: replaces() });
    } else input.current?.click();
  };

  const open: OpenPicker = (target, source) => {
    reread.current = target;
    if (source === 'library') input.current?.click();
    else if (localStorage.getItem(TIPS_SEEN)) go();
    else setShowTips(true);
  };

  const confirm = (event: MouseEvent) => {
    localStorage.setItem(TIPS_SEEN, '1');
    // The modal makes the rest of the page inert, input included: close it before clicking.
    (event.currentTarget as HTMLElement).closest('dialog')?.close();
    setShowTips(false);
    go();
  };

  return (
    <PickerContext value={open}>
      {children}
      <input
        ref={input}
        type="file"
        // No `capture`: the phone then offers both the camera and the gallery.
        accept={ACCEPT}
        aria-label="Foto da nota"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // picking the same file again must fire onChange
          if (!file) return;
          // A re-read replaces the purchase's entry (Back never reaches the old one), and a new photo
          // from Processing replaces that screen (Back would upload the old photo again).
          void navigate(PROCESSING, {
            state: { file, reread: reread.current },
            replace: replaces(),
          });
        }}
      />
      {showTips && <PhotoTips onClose={() => setShowTips(false)} onConfirm={confirm} />}
    </PickerContext>
  );
}
