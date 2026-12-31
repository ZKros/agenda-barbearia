import { clsx } from 'clsx';
import type { Agendamento, Bloqueio } from '@/api/types';
import { StatusBadge } from '@/components/status';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useFuso } from '@/lib/queries';
import { horaNoFuso } from '@/lib/tempo';

export function Lista({ agendamentos, bloqueios, onAbrir }: { agendamentos: Agendamento[]; bloqueios: Bloqueio[]; onAbrir: (a: Agendamento) => void }) {
  const fuso = useFuso();
  if (!agendamentos.length && !bloqueios.length) {
    return (
      <Card>
        <EmptyState title="Nenhum agendamento neste dia" />
      </Card>
    );
  }
  return (
    <Card>
      <ul className="divide-y divide-stone-100">
        {bloqueios.map((b) => (
          <li key={`b${b.id}`} className="listras flex items-center justify-between px-4 py-3 text-sm">
            <span className="rounded bg-white/80 px-1 font-medium text-stone-700">
              {b.profissionalNome}: {b.motivo ?? 'Bloqueado'}
            </span>
            <span className="rounded bg-white/80 px-1 text-xs text-stone-500 tabular-nums">
              {horaNoFuso(b.inicio, fuso)}–{horaNoFuso(b.fim, fuso)}
            </span>
          </li>
        ))}
        {agendamentos.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => onAbrir(a)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-50">
              <span className="w-12 shrink-0 font-semibold text-stone-900 tabular-nums">{horaNoFuso(a.inicio, fuso)}</span>
              <span className="min-w-0 flex-1">
                <span className={clsx('block truncate font-medium', a.status === 'CANCELADO' && 'text-stone-400 line-through')}>{a.clienteNome}</span>
                <span className="block truncate text-xs text-stone-500">
                  {a.servicoNome} · {a.profissionalNome}
                </span>
              </span>
              <StatusBadge status={a.status} />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
