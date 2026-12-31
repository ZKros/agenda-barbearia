import { useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { CalendarDays, CalendarOff, LogOut, Menu, RotateCcw, Scissors, Tags, Users, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { toast } from 'sonner';
import { isDemo } from '@/api';
import { resetDemoData } from '@/api/demo/banco';
import { useAuth } from '@/auth/auth';
import { useEstabelecimento } from '@/lib/queries';
import { AvisoDemo } from './aviso-demo';
import { Logo } from './logo';

const NAV = [
  { to: '/admin', label: 'Agenda', icon: CalendarDays, end: true, soAdmin: false },
  { to: '/admin/bloqueios', label: 'Folgas e bloqueios', icon: CalendarOff, soAdmin: false },
  { to: '/admin/servicos', label: 'Serviços', icon: Tags, soAdmin: true },
  { to: '/admin/profissionais', label: 'Profissionais', icon: Users, soAdmin: true },
];

/** Área da equipe, com menu lateral. */
export function AdminLayout() {
  const { usuario, sair } = useAuth();
  const { data: estab } = useEstabelecimento();
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);

  const restaurarDemo = () => {
    resetDemoData();
    queryClient.invalidateQueries();
    toast.success('Dados da demonstração restaurados');
  };

  const menu = (
    <nav className="flex h-full flex-col bg-stone-900 text-stone-300">
      <div className="flex h-16 items-center gap-2.5 px-5 text-white">
        <Logo className="size-8" />
        <div className="leading-tight">
          <p className="text-sm font-semibold">{estab?.nome}</p>
          <p className="text-xs text-stone-400">Área da equipe</p>
        </div>
      </div>

      <ul className="mt-2 flex-1 space-y-1 px-3">
        {NAV.filter((n) => !n.soAdmin || usuario?.papel === 'ADMIN').map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              onClick={() => setAberto(false)}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-stone-800 text-white' : 'hover:bg-stone-800/60 hover:text-white',
                )
              }
            >
              <Icon className="size-4.5" aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
        <li>
          <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-stone-800/60 hover:text-white">
            <Scissors className="size-4.5" aria-hidden />
            Página de agendamento
          </Link>
        </li>
      </ul>

      <div className="space-y-1 border-t border-stone-800 p-3">
        {isDemo && (
          <button
            type="button"
            onClick={restaurarDemo}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-stone-800/60 hover:text-white"
          >
            <RotateCcw className="size-4.5" aria-hidden />
            Restaurar dados da demo
          </button>
        )}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{usuario?.nome}</p>
            <p className="truncate text-xs text-stone-400">{usuario?.papel === 'ADMIN' ? 'Administrador' : 'Profissional'}</p>
          </div>
          <button type="button" onClick={sair} className="rounded-md p-1.5 hover:bg-stone-800 hover:text-white" aria-label="Sair" title="Sair">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{menu}</aside>

      {aberto && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-stone-900/50" onClick={() => setAberto(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-xl">{menu}</aside>
          <button type="button" onClick={() => setAberto(false)} className="absolute top-4 left-66 rounded-md p-1 text-white" aria-label="Fechar menu">
            <X className="size-6" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-stone-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setAberto(true)} className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100" aria-label="Abrir menu">
          <Menu className="size-5" />
        </button>
        <span className="font-semibold text-stone-900">{estab?.nome}</span>
      </header>

      <AvisoDemo />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
