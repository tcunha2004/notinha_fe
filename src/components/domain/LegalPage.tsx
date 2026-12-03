import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '../ui/IconButton';
import { TopBar } from '../ui/TopBar';

export const CONTACT_EMAIL = 'notinhawebapp@gmail.com';
export const LINK = 'font-semibold text-marca-texto underline';

export function MailLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
      {CONTACT_EMAIL}
    </a>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="texto-titulo-3">{title}</h2>
      {children}
    </section>
  );
}

export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-texto-secundario">{children}</ul>
  );
}

/** Public text page (Privacidade, Termos): back button, title, date, then the sections. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <main className="page-container min-h-dvh pt-[max(12px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))]">
      <TopBar leading={<IconButton to="/" icon={ChevronLeft} label="Voltar" />} />
      <article className="flex flex-col gap-8 px-5 pt-4 texto-corpo">
        <header className="flex flex-col gap-2">
          <h1 className="texto-titulo-1">{title}</h1>
          <p className="texto-legenda text-texto-secundario">Última atualização: {updated}</p>
        </header>
        {children}
      </article>
    </main>
  );
}
