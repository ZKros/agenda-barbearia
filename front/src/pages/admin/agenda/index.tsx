import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, ChevronLeft, ChevronRight, CircleDollarSign, UserX, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '@/api';
import type { Agendamento } from '@/api/types';
import { useAuth } from '@/auth/auth';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useFuso, useProfissionais } from '@/lib/queries';
import { dataLonga, diaDaSemana, hojeNoFuso, moeda, somarDias } from '@/lib/tempo';
import { DetalheAgendamento } from './detalhe-agendamento';
import { Grade } from './grade';
import { Indicador } from './indicador';
import { Lista } from './lista';

export function AgendaPage() {
  const { usuario } = useAuth();
  const admin = usuario?.papel === 'ADMIN';
  const fuso = useFuso();
  const [data, setData] = useState(() => hojeNoFuso(fuso));
  const [filtro, setFiltro] = useState<number | undefined>();
  const [aberto, setAberto] = useState<Agendamento | null>(null);

  const agenda = useQuery({
    queryKey: ['agenda', data, filtro],
    queryFn: () => api.agenda.doDia(data, filtro),
    refetchInterval: 60_000, // novos agendamentos do site aparecem sozinhos
  });
  const profissionais = useProfissionais();

  // Colunas da grade: quem atende no dia (ou tem algo marcado), respeitando o filtro e o papel.
  const colunas = useMemo(() => {
    const todos = profissionais.data ?? [];
    const visiveis = admin ? todos.filter((p) => filtro == null || p.id === filtro) : todos.filter((p) => p.id === usuario?.profissionalId);
    const dia = diaDaSemana(data);
    return visiveis.filter(
      (p) =>
        (p.ativo && p.horarios.some((h) => h.diaSemana === dia)) ||
        agenda.data?.agendamentos.some((a) => a.profissionalId === p.id) ||
        agenda.data?.bloqueios.some((b) => b.profissionalId === p.id),
    );
  }, [profissionais.data, admin, filtro, usuario, data, agenda.data]);

  const resumo = agenda.data?.resumo;

  return (
    <>
      <PageHeader
        title="Agenda"
        description={dataLonga(data)}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-stone-300 bg-white shadow-sm">
              <button type="button" onClick={() => setData(somarDias(data, -1))} className="rounded-l-lg p-2 hover:bg-stone-50" aria-label="Dia anterior">
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setData(hojeNoFuso(fuso))}
                className="border-x border-stone-200 px-3 py-1.5 text-sm font-medium hover:bg-stone-50"
              >
                Hoje
              </button>
              <button type="button" onClick={() => setData(somarDias(data, 1))} className="rounded-r-lg p-2 hover:bg-stone-50" aria-label="Próximo dia">
                <ChevronRight className="size-4" />
              </button>
            </div>
            <Input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} className="w-40!" aria-label="Data" />
            {admin && (
              <Select value={filtro ?? ''} onChange={(e) => setFiltro(e.target.value ? Number(e.target.value) : undefined)} className="w-52!" aria-label="Profissional">
                <option value="">Todos os profissionais</option>
                {profissionais.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Select>
            )}
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={<CalendarCheck className="size-5" />} rotulo="Atendimentos" valor={resumo ? String(resumo.total - resumo.cancelados) : '–'} detalhe={resumo && `${resumo.confirmados} a fazer`} />
        <Indicador icone={<UserX className="size-5" />} rotulo="Faltas e cancelamentos" valor={resumo ? String(resumo.faltas + resumo.cancelados) : '–'} detalhe={resumo && `${resumo.faltas} faltas`} />
        <Indicador icone={<Wallet className="size-5" />} rotulo="Previsto no dia" valor={resumo ? moeda(resumo.receitaPrevistaCentavos) : '–'} />
        <Indicador icone={<CircleDollarSign className="size-5" />} rotulo="Já realizado" valor={resumo ? moeda(resumo.receitaRealizadaCentavos) : '–'} />
      </div>

      {agenda.isLoading || profissionais.isLoading ? (
        <Spinner />
      ) : agenda.error ? (
        <ErrorState error={agenda.error} onRetry={agenda.refetch} />
      ) : colunas.length === 0 ? (
        <Card>
          <EmptyState
            title="Ninguém atende neste dia"
            description="Nenhum profissional tem expediente nesta data."
            action={
              <Button variant="secondary" onClick={() => setData(somarDias(data, 1))}>
                Ver o dia seguinte
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="hidden md:block">
            <Grade data={data} colunas={colunas} agendamentos={agenda.data!.agendamentos} bloqueios={agenda.data!.bloqueios} onAbrir={setAberto} />
          </div>
          <div className="md:hidden">
            <Lista agendamentos={agenda.data!.agendamentos} bloqueios={agenda.data!.bloqueios} onAbrir={setAberto} />
          </div>
        </>
      )}

      <DetalheAgendamento agendamento={aberto} onClose={() => setAberto(null)} />
    </>
  );
}
