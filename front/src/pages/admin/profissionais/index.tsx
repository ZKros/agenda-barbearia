import { clsx } from 'clsx';
import { KeyRound, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Horario, Profissional } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useProfissionais, useServicos } from '@/lib/queries';
import { NOMES_DIAS_CURTOS } from '@/lib/tempo';
import { FormProfissional } from './form-profissional';

/** "ter a sáb, 09:00–12:00 e 13:00–19:00" (agrupa dias com o mesmo expediente). */
function resumoHorarios(horarios: Horario[]): string[] {
  const porDia = new Map<number, string>();
  for (let d = 1; d <= 7; d++) {
    const turnos = horarios
      .filter((h) => h.diaSemana === d)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((h) => `${h.inicio}–${h.fim}`);
    if (turnos.length) porDia.set(d, turnos.join(' e '));
  }
  const linhas: string[] = [];
  let inicio: number | null = null;
  for (let d = 1; d <= 8; d++) {
    const atual = porDia.get(d);
    const anterior = d > 1 ? porDia.get(d - 1) : undefined;
    if (inicio !== null && (atual !== anterior || d === 8)) {
      const fim = d - 1;
      linhas.push(`${NOMES_DIAS_CURTOS[inicio]}${fim > inicio ? ` a ${NOMES_DIAS_CURTOS[fim]}` : ''}: ${anterior}`);
      inicio = null;
    }
    if (atual && inicio === null) inicio = d;
  }
  return linhas;
}

export function ProfissionaisPage() {
  const { data, isLoading, error, refetch } = useProfissionais();
  const servicos = useServicos();
  const [editando, setEditando] = useState<Profissional | 'novo' | null>(null);
  const nomeServico = (id: number) => servicos.data?.find((s) => s.id === id)?.nome;

  return (
    <>
      <PageHeader
        title="Profissionais"
        description="Quem atende, quais serviços faz e em que horários."
        actions={
          <Button onClick={() => setEditando('novo')}>
            <Plus className="size-4" aria-hidden />
            Novo profissional
          </Button>
        }
      />
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <Card>
          <EmptyState title="Nenhum profissional cadastrado" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <Card key={p.id} className={clsx('flex flex-col p-5', !p.ativo && 'opacity-60')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-stone-900">{p.nome}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {p.ativo ? <Badge tone="green">Ativo</Badge> : <Badge>Inativo</Badge>}
                    {p.email && (
                      <Badge tone="amber">
                        <KeyRound className="size-3" aria-hidden /> Tem acesso
                      </Badge>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setEditando(p)} aria-label={`Editar ${p.nome}`}>
                  <Pencil className="size-4" />
                </Button>
              </div>
              <div className="mt-4 space-y-1 text-sm text-stone-600">
                {resumoHorarios(p.horarios).map((l) => (
                  <p key={l}>{l}</p>
                ))}
                {!p.horarios.length && <p className="text-stone-400">Sem horários definidos</p>}
              </div>
              <p className="mt-3 text-xs text-stone-500">{p.servicoIds.map(nomeServico).filter(Boolean).join(' · ') || 'Nenhum serviço'}</p>
            </Card>
          ))}
        </div>
      )}
      {editando && <FormProfissional profissional={editando === 'novo' ? null : editando} onClose={() => setEditando(null)} />}
    </>
  );
}
