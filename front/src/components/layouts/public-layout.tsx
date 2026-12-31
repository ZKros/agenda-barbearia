import { MapPin, Phone } from 'lucide-react';
import { Link, Outlet } from 'react-router';
import { useEstabelecimento } from '@/lib/queries';
import { AvisoDemo } from './aviso-demo';
import { Logo } from './logo';

/** Área do cliente: agendar e consultar o agendamento. */
export function PublicLayout() {
  const { data: estab } = useEstabelecimento();
  return (
    <div className="flex min-h-screen flex-col">
      <AvisoDemo />
      <header className="bg-stone-900 text-stone-100">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-5">
          <Link to="/" className="flex items-center gap-3">
            <Logo />
            <div className="leading-tight">
              <p className="text-lg font-semibold text-white">{estab?.nome ?? ' '}</p>
              <p className="text-xs text-stone-400">Agendamento online</p>
            </div>
          </Link>
          <Link to="/admin" className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-300 ring-1 ring-stone-700 hover:bg-stone-800 hover:text-white">
            Área da equipe
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">
        <Outlet />
      </main>

      {estab && (
        <footer className="border-t border-stone-200 bg-white">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-5 text-sm text-stone-500 sm:flex-row sm:gap-6">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {estab.endereco}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="size-4" aria-hidden />
              {estab.telefone}
            </span>
          </div>
        </footer>
      )}
    </div>
  );
}
