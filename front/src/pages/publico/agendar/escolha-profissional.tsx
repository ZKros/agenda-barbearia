import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { api } from '@/api';
import type { ProfissionalPublico } from '@/api/types';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Spinner } from '@/components/ui/spinner';

function iniciais(nome: string) {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function EscolhaProfissional({
  servicoId,
  selecionado,
  onEscolher,
}: {
  servicoId: number;
  selecionado: ProfissionalPublico | null;
  onEscolher: (p: ProfissionalPublico) => void;
}) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['publico', 'profissionais', servicoId],
    queryFn: () => api.publico.profissionais(servicoId),
  });
  if (isLoading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data?.length) return <EmptyState title="Nenhum profissional atende esse serviço" description="Escolha outro serviço." />;
  return (
    <ul className="grid gap-2 sm:grid-cols-3">
      {data.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onEscolher(p)}
            className={clsx(
              'flex w-full items-center gap-3 rounded-lg border p-3 text-left transition',
              'hover:border-brand-500 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500',
              selecionado?.id === p.id ? 'border-brand-500 bg-brand-50' : 'border-stone-200',
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-stone-900 text-sm font-semibold text-brand-500">
              {iniciais(p.nome)}
            </span>
            <span className="font-medium text-stone-900">{p.nome}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
