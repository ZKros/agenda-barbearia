import { clsx } from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import type { Agendamento, Bloqueio, Profissional } from '@/api/types';
import { BLOCO_STATUS } from '@/components/status';
import { Card } from '@/components/ui/card';
import { useFuso } from '@/lib/queries';
import { diaDaSemana, hojeNoFuso, horaNoFuso, minutosNoDia } from '@/lib/tempo';
import { Cancelados } from './cancelados';

const PX_POR_MINUTO = 1.1;

/** Minuto atual do dia, atualizado a cada minuto (linha do "agora"). */
function useAgora(fuso: string) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return { data: hojeNoFuso(fuso, agora), minuto: minutosNoDia(agora, fuso) };
}

const paraMinutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

interface GradeProps {
  data: string;
  colunas: Profissional[];
  agendamentos: Agendamento[];
  bloqueios: Bloqueio[];
  onAbrir: (a: Agendamento) => void;
}

export function Grade({ data, colunas, agendamentos, bloqueios, onAbrir }: GradeProps) {
  const fuso = useFuso();
  const agora = useAgora(fuso);
  const dia = diaDaSemana(data);

  // Faixa de horas exibida: do primeiro expediente/agendamento ao último, arredondada à hora cheia.
  const { inicio, fim } = useMemo(() => {
    const minutos = [
      ...colunas.flatMap((p) => p.horarios.filter((h) => h.diaSemana === dia).flatMap((h) => [paraMinutos(h.inicio), paraMinutos(h.fim)])),
      ...agendamentos.flatMap((a) => [minutosNoDia(a.inicio, fuso), minutosNoDia(a.fim, fuso) || 24 * 60]),
    ];
    if (minutos.length === 0) return { inicio: 8 * 60, fim: 20 * 60 };
    return { inicio: Math.floor(Math.min(...minutos) / 60) * 60, fim: Math.ceil(Math.max(...minutos) / 60) * 60 };
  }, [colunas, agendamentos, dia, fuso]);

  const altura = (fim - inicio) * PX_POR_MINUTO;
  const y = (minuto: number) => (minuto - inicio) * PX_POR_MINUTO;
  const horas = Array.from({ length: (fim - inicio) / 60 + 1 }, (_, i) => inicio + i * 60);
  const recorte = (iso: string, padrao: number) => {
    // Bloqueios de vários dias: corta no início/fim deste dia.
    const d = hojeNoFuso(fuso, Date.parse(iso));
    return d < data ? 0 : d > data ? padrao : minutosNoDia(iso, fuso);
  };

  return (
    <Card className="overflow-x-auto">
      <div className="flex min-w-fit pb-4">
        {/* Régua de horas */}
        <div className="w-14 shrink-0 border-r border-stone-200">
          <div className="h-11 border-b border-stone-200" />
          <div className="relative" style={{ height: altura }}>
            {horas.map((m) => (
              <span key={m} className="absolute right-2 -translate-y-1/2 text-xs text-stone-400 tabular-nums" style={{ top: y(m) }}>
                {String(m / 60).padStart(2, '0')}:00
              </span>
            ))}
          </div>
        </div>

        {colunas.map((p) => {
          const expediente = p.horarios.filter((h) => h.diaSemana === dia).map((h) => [paraMinutos(h.inicio), paraMinutos(h.fim)] as const);
          return (
            <div key={p.id} className="min-w-48 flex-1 border-r border-stone-100 last:border-r-0">
              <div className="flex h-11 items-center justify-center border-b border-stone-200 px-2 text-sm font-semibold text-stone-800">{p.nome}</div>
              <div className="relative bg-stone-100/70" style={{ height: altura }}>
                {/* Horário de trabalho em branco; fora dele, cinza. */}
                {expediente.map(([a, b]) => (
                  <div key={a} className="absolute inset-x-0 bg-white" style={{ top: y(a), height: (b - a) * PX_POR_MINUTO }} />
                ))}
                {horas.map((m) => (
                  <div key={m} className="absolute inset-x-0 border-t border-stone-100" style={{ top: y(m) }} />
                ))}

                {bloqueios
                  .filter((b) => b.profissionalId === p.id)
                  .map((b) => {
                    const a = Math.max(recorte(b.inicio, inicio), inicio);
                    const z = Math.min(recorte(b.fim, fim), fim);
                    return (
                      <div
                        key={b.id}
                        className="listras absolute inset-x-1 overflow-hidden rounded-md border border-stone-300 px-2 py-1 text-xs text-stone-600"
                        style={{ top: y(a), height: Math.max((z - a) * PX_POR_MINUTO, 18) }}
                        title={b.motivo ?? 'Bloqueado'}
                      >
                        <span className="rounded bg-white/80 px-1 font-medium">{b.motivo ?? 'Bloqueado'}</span>
                      </div>
                    );
                  })}

                {agendamentos
                  .filter((a) => a.profissionalId === p.id && a.status !== 'CANCELADO')
                  .map((a) => {
                    const ini = minutosNoDia(a.inicio, fuso);
                    const dur = (Date.parse(a.fim) - Date.parse(a.inicio)) / 60_000;
                    // Quanto menor o bloco, menos linhas: 1 (hora e cliente), 2 (+ serviço) ou 3 (uma por linha).
                    const altura = dur * PX_POR_MINUTO;
                    const linhas = altura < 40 ? 1 : altura < 58 ? 2 : 3;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => onAbrir(a)}
                        className={clsx(
                          'absolute inset-x-1 overflow-hidden rounded-md border-l-4 px-2 text-left text-xs shadow-sm transition',
                          linhas === 1 ? 'flex items-center' : 'py-1',
                          BLOCO_STATUS[a.status],
                        )}
                        style={{ top: y(ini) + 1, height: altura - 2 }}
                      >
                        <span className={clsx('flex min-w-0', linhas === 3 ? 'flex-col' : 'gap-1.5')}>
                          <span className="font-semibold tabular-nums">{horaNoFuso(a.inicio, fuso)}</span>
                          <span className="truncate font-medium">{a.clienteNome}</span>
                        </span>
                        {linhas > 1 && <span className="block truncate opacity-75">{a.servicoNome}</span>}
                      </button>
                    );
                  })}

                {agora.data === data && agora.minuto >= inicio && agora.minuto <= fim && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500" style={{ top: y(agora.minuto) }}>
                    <span className="absolute -top-1.5 -left-1 size-3 rounded-full bg-red-500" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Cancelados agendamentos={agendamentos} onAbrir={onAbrir} />
    </Card>
  );
}
