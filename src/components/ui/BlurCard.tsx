import { ArrowRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn';
import { getInitials } from '../../lib/purchase';

const FRAME =
  'relative block aspect-[var(--proporcao,1)] rounded-xl bg-superficie-elevada p-2 text-branco shadow-[0_8px_28px_-12px_rgb(11_11_12/0.35)]';

/** A photo card: frame of the surface color around the photo, the photo's foot frosted bit by bit,
 *  title, caption and extra content under a hairline. Square by default; set `[--proporcao:4/5]`
 *  to change. With `to` the whole card is a link with a round arrow (hover: lifts, photo zooms,
 *  arrow turns green); without it, it's a screen's top. */
export function BlurCard({
  to,
  photo,
  photoPosition = 'center',
  chip,
  title,
  subtitle,
  children,
  label,
  className,
}: {
  to?: string;
  photo: string;
  photoPosition?: string;
  chip?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  const card = (
    <span className="desfoque-raiz relative isolate block size-full overflow-hidden rounded-lg bg-tinta">
      <img
        src={photo}
        alt=""
        decoding="async"
        draggable={false}
        className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-padrao select-none group-hover:scale-[1.06]"
        style={{ objectPosition: photoPosition }}
      />
      {chip && (
        <span className="absolute top-3 left-3 max-w-[calc(100%-24px)] truncate rounded-full bg-tinta/50 px-2.5 py-1 texto-micro ring-1 ring-branco/15 backdrop-blur-md">
          {chip}
        </span>
      )}
      <span
        aria-hidden
        className="desfoque-progressivo pointer-events-none absolute inset-x-[-1px] bottom-[-1px] h-[calc(60%+1px)]"
      />
      <span className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-linear-to-t from-tinta/85 via-tinta/55 to-transparent p-4 pt-14">
        <span className="flex items-end gap-4">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="texto-titulo-3 text-balance">{title}</span>
            {subtitle && (
              <span className="texto-legenda text-pretty text-branco/80">{subtitle}</span>
            )}
          </span>
          {to && (
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-full bg-branco text-tinta transition-[rotate,background-color] duration-300 ease-padrao group-hover:-rotate-45 group-hover:bg-marca"
            >
              <ArrowRight size={20} strokeWidth={2.25} />
            </span>
          )}
        </span>
        {children && <span className="border-t border-branco/15 pt-3">{children}</span>}
      </span>
    </span>
  );

  return to ? (
    <Link
      to={to}
      aria-label={label}
      className={cn(
        FRAME,
        'group transition-[scale,box-shadow] duration-500 ease-padrao hover:scale-[1.015] hover:shadow-[0_20px_44px_-16px_rgb(11_11_12/0.45)] active:scale-[0.98] active:duration-150',
        className,
      )}
    >
      {card}
    </Link>
  ) : (
    <div className={cn(FRAME, className)}>{card}</div>
  );
}

/** A store on a photo card: its logo on a white tile (logos are drawn for white), or its initials,
 *  beside the lines given. */
export function BlurCardStore({
  name,
  logo,
  children,
}: {
  name: string;
  logo: string | null | undefined;
  children: ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="flex items-center gap-3">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-branco text-tinta shadow-[0_6px_14px_-6px_rgb(11_11_12/0.6)]">
        {logo && !broken ? (
          <img
            src={logo}
            alt=""
            // Logos are hotlinked from other sites, which may refuse requests that carry our Referer.
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="size-full object-contain p-1.5"
          />
        ) : (
          <span
            aria-hidden
            className="text-[15px] font-bold tracking-[-0.01em] [font-stretch:112%]"
          >
            {getInitials(name)}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">{children}</span>
    </span>
  );
}
