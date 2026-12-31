import type { Agendamento } from '@/api/types';
import { useFuso } from '@/lib/queries';
import { horaNoFuso } from '@/lib/tempo';

export function Cancelados({ agendamentos, onAbrir }: { agendamentos: Agendamento[]; onAbrir: (a: Agendamento) => void }) {
  const fuso = useFuso();
  const cancelados = agendamentos.filter((a) => a.status === 'CANCELADO');
  if (!cancelados.length) return null;
  return (
    <div className="border-t border-stone-200 px-4 py-3 text-sm">
      <span className="mr-2 text-stone-500">Cancelados:</span>
      {cancelados.map((a) => (
        <button key={a.id} type="button" onClick={() => onAbrir(a)} className="mr-3 text-stone-500 line-through hover:text-stone-800">
          {horaNoFuso(a.inicio, fuso)} {a.clienteNome}
        </button>
      ))}
    </div>
  );
}
