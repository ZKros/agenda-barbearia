import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import type { Bloqueio } from '@/api/types';
import { useAuth } from '@/auth/auth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/components/ui/modal';
import { useFuso } from '@/lib/queries';
import { dataCurta, dataNoFuso, hojeNoFuso, horaNoFuso, somarDias } from '@/lib/tempo';
import { FormBloqueio } from './form-bloqueio';

const DIAS_A_FRENTE = 90;

export function BloqueiosPage() {
  const { usuario } = useAuth();
  const fuso = useFuso();
  const hoje = hojeNoFuso(fuso);
  const [criando, setCriando] = useState(false);
  const [removendo, setRemovendo] = useState<Bloqueio | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['bloqueios', hoje],
    queryFn: () => api.bloqueios.listar(hoje, somarDias(hoje, DIAS_A_FRENTE)),
  });

  const remover = useMutation({
    mutationFn: (id: number) => api.bloqueios.remover(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bloqueios'] });
      queryClient.invalidateQueries({ queryKey: ['agenda'] });
      queryClient.invalidateQueries({ queryKey: ['horarios'] });
      toast.success('Bloqueio removido');
      setRemovendo(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const periodo = (b: Bloqueio) => {
    const [di, df] = [dataNoFuso(b.inicio, fuso), dataNoFuso(b.fim, fuso)];
    const [hi, hf] = [horaNoFuso(b.inicio, fuso), horaNoFuso(b.fim, fuso)];
    if (di === df) return `${dataCurta(di)}, ${hi}–${hf}`;
    return `${dataCurta(di)} ${hi} até ${dataCurta(df)} ${hf}`;
  };

  return (
    <>
      <PageHeader
        title="Folgas e bloqueios"
        description={`Períodos sem atendimento nos próximos ${DIAS_A_FRENTE} dias. Esses horários somem do site.`}
        actions={
          <Button onClick={() => setCriando(true)}>
            <Plus className="size-4" aria-hidden />
            Novo bloqueio
          </Button>
        }
      />
      <Card>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data?.length ? (
          <EmptyState title="Nenhum bloqueio programado" description="Cadastre folgas, férias ou compromissos para tirar esses horários do site." />
        ) : (
          <ul className="divide-y divide-stone-100">
            {data.map((b) => (
              <li key={b.id} className="flex items-center gap-3 px-4 py-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-500">
                  <CalendarOff className="size-4.5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-stone-900">
                    {b.profissionalNome}
                    {b.motivo && <span className="font-normal text-stone-500"> · {b.motivo}</span>}
                  </p>
                  <p className="text-sm text-stone-500">{periodo(b)}</p>
                </div>
                {(usuario?.papel === 'ADMIN' || usuario?.profissionalId === b.profissionalId) && (
                  <Button variant="ghost" size="sm" onClick={() => setRemovendo(b)} aria-label="Remover bloqueio">
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {criando && <FormBloqueio onClose={() => setCriando(false)} />}
      <ConfirmDialog
        open={!!removendo}
        title="Remover bloqueio?"
        message="Os horários desse período voltam a aparecer no site."
        confirmLabel="Remover"
        danger
        loading={remover.isPending}
        onConfirm={() => removendo && remover.mutate(removendo.id)}
        onClose={() => setRemovendo(null)}
      />
    </>
  );
}
