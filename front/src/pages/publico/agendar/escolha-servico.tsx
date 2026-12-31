import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Clock } from 'lucide-react';
import { api } from '@/api';
import type { Servico } from '@/api/types';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Spinner } from '@/components/ui/spinner';
import { duracao, moeda } from '@/lib/tempo';

export function EscolhaServico({ selecionado, onEscolher }: { selecionado: Servico | null; onEscolher: (s: Servico) => void }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['publico', 'servicos'], queryFn: api.publico.servicos });
  if (isLoading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data?.length) return <EmptyState title="Nenhum serviço disponível no momento" />;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {data.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            onClick={() => onEscolher(s)}
            className={clsx(
              'flex h-full w-full items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition',
              'hover:border-brand-500 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500',
              selecionado?.id === s.id ? 'border-brand-500 bg-brand-50' : 'border-stone-200',
            )}
          >
            <div className="min-w-0">
              <p className="font-medium text-stone-900">{s.nome}</p>
              {s.descricao && <p className="mt-0.5 text-sm text-stone-500">{s.descricao}</p>}
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-stone-500">
                <Clock className="size-3.5" aria-hidden />
                {duracao(s.duracaoMinutos)}
              </p>
            </div>
            <span className="shrink-0 font-semibold text-stone-900">{moeda(s.precoCentavos)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
