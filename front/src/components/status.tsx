import { clsx } from 'clsx';
import type { StatusAgendamento } from '@/api/types';

export const STATUS_LABEL: Record<StatusAgendamento, string> = {
  CONFIRMADO: 'Confirmado',
  CONCLUIDO: 'Concluído',
  CANCELADO: 'Cancelado',
  FALTOU: 'Faltou',
};

const estilos: Record<StatusAgendamento, string> = {
  CONFIRMADO: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  CONCLUIDO: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  CANCELADO: 'bg-stone-100 text-stone-500 ring-stone-500/20',
  FALTOU: 'bg-red-50 text-red-700 ring-red-600/20',
};

/** Cor do bloco na grade da agenda. */
export const BLOCO_STATUS: Record<StatusAgendamento, string> = {
  CONFIRMADO: 'border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100',
  CONCLUIDO: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
  CANCELADO: 'border-stone-200 bg-stone-50 text-stone-400 line-through hover:bg-stone-100',
  FALTOU: 'border-red-300 bg-red-50 text-red-900 hover:bg-red-100',
};

export function StatusBadge({ status }: { status: StatusAgendamento }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', estilos[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}
