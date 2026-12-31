import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useMemo } from 'react';
import { api } from '@/api';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Spinner } from '@/components/ui/spinner';
import { useFuso } from '@/lib/queries';
import { dataCurta, hojeNoFuso, horaNoFuso, somarDias } from '@/lib/tempo';

const DIAS_VISIVEIS = 14;

interface EscolhaHorarioProps {
  servicoId: number;
  profissionalId: number;
  data: string;
  onData: (d: string) => void;
  selecionado: string | null;
  onEscolher: (h: string) => void;
}

export function EscolhaHorario({ servicoId, profissionalId, data, onData, selecionado, onEscolher }: EscolhaHorarioProps) {
  const fuso = useFuso();
  const hoje = hojeNoFuso(fuso);
  const dias = useMemo(() => Array.from({ length: DIAS_VISIVEIS }, (_, i) => somarDias(hoje, i)), [hoje]);
  const { data: resp, isLoading, error, refetch } = useQuery({
    queryKey: ['horarios', profissionalId, servicoId, data],
    queryFn: () => api.publico.horarios(profissionalId, servicoId, data),
    staleTime: 10_000,
  });

  // Agrupa por período do dia, como as pessoas pensam: manhã, tarde, noite.
  const grupos = useMemo(() => {
    const g: Record<'Manhã' | 'Tarde' | 'Noite', string[]> = { Manhã: [], Tarde: [], Noite: [] };
    for (const h of resp?.horarios ?? []) {
      const hora = Number(horaNoFuso(h, fuso).slice(0, 2));
      g[hora < 12 ? 'Manhã' : hora < 18 ? 'Tarde' : 'Noite'].push(h);
    }
    return Object.entries(g).filter(([, lista]) => lista.length > 0);
  }, [resp, fuso]);

  return (
    <div className="space-y-4">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="listbox" aria-label="Dia">
        {dias.map((d, i) => {
          const [semana, resto] = dataCurta(d).split(', ') as [string, string];
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={d === data}
              onClick={() => onData(d)}
              className={clsx(
                'flex w-16 shrink-0 flex-col items-center rounded-lg border px-2 py-2 text-sm transition',
                d === data ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 hover:border-stone-400',
              )}
            >
              <span className={clsx('text-xs capitalize', d === data ? 'text-stone-300' : 'text-stone-500')}>{i === 0 ? 'hoje' : semana}</span>
              <span className="font-semibold">{resto}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <Spinner label="Buscando horários…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : grupos.length === 0 ? (
        <EmptyState title="Sem horários livres neste dia" description="Tente outro dia ou outro profissional." />
      ) : (
        <div className="space-y-4">
          {grupos.map(([periodo, lista]) => (
            <div key={periodo}>
              <p className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">{periodo}</p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {lista.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onEscolher(h)}
                    className={clsx(
                      'rounded-lg border py-2 text-sm font-medium tabular-nums transition',
                      'hover:border-brand-500 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500',
                      selecionado === h ? 'border-brand-500 bg-brand-500 text-stone-900' : 'border-stone-200 text-stone-800',
                    )}
                  >
                    {horaNoFuso(h, fuso)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
