import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { CalendarCheck, ChevronLeft, ChevronRight, CircleDollarSign, MessageCircle, UserX, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import type { Agendamento, Bloqueio, Profissional, StatusAgendamento } from '@/api/types';
import { useAuth } from '@/auth/auth';
import { BLOCO_STATUS, STATUS_LABEL, StatusBadge } from '@/components/status';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from '@/components/ui/misc';
import { ConfirmDialog, Modal } from '@/components/ui/modal';
import { useFuso, useProfissionais } from '@/lib/queries';
import { formatarTelefone, linkWhatsApp } from '@/lib/telefone';
import { dataLonga, diaDaSemana, hojeNoFuso, horaNoFuso, minutosNoDia, moeda, somarDias } from '@/lib/tempo';

const PX_POR_MINUTO = 1.1;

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

function Indicador({ icone, rotulo, valor, detalhe }: { icone: ReactNode; rotulo: string; valor: string; detalhe?: string | null }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">{icone}</div>
      <div className="min-w-0">
        <p className="truncate text-xs text-stone-500">{rotulo}</p>
        <p className="text-lg font-semibold text-stone-900 tabular-nums">{valor}</p>
        {detalhe && <p className="text-xs text-stone-500">{detalhe}</p>}
      </div>
    </Card>
  );
}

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

function Grade({ data, colunas, agendamentos, bloqueios, onAbrir }: GradeProps) {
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

function Cancelados({ agendamentos, onAbrir }: { agendamentos: Agendamento[]; onAbrir: (a: Agendamento) => void }) {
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

function Lista({ agendamentos, bloqueios, onAbrir }: { agendamentos: Agendamento[]; bloqueios: Bloqueio[]; onAbrir: (a: Agendamento) => void }) {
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

function DetalheAgendamento({ agendamento, onClose }: { agendamento: Agendamento | null; onClose: () => void }) {
  const fuso = useFuso();
  const queryClient = useQueryClient();
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);

  const alterar = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StatusAgendamento }) => api.agenda.alterarStatus(id, status),
    onSuccess: (a) => {
      queryClient.invalidateQueries({ queryKey: ['agenda'] });
      queryClient.invalidateQueries({ queryKey: ['horarios'] });
      toast.success(`Marcado como ${STATUS_LABEL[a.status].toLowerCase()}`);
      setConfirmarCancelamento(false);
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const a = agendamento;
  const jaComecou = a ? Date.now() >= Date.parse(a.inicio) : false;
  const mensagem = a && `Olá, ${a.clienteNome.split(' ')[0]}! Passando para lembrar do seu horário de ${a.servicoNome} às ${horaNoFuso(a.inicio, fuso)}.`;

  return (
    <>
      <Modal
        open={!!a && !confirmarCancelamento}
        onClose={onClose}
        title="Agendamento"
        footer={
          a?.status === 'CONFIRMADO' && (
            <div className="flex w-full flex-wrap justify-between gap-2">
              <Button variant="ghost" className="text-red-600! hover:bg-red-50" onClick={() => setConfirmarCancelamento(true)}>
                Cancelar
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={!jaComecou}
                  title={jaComecou ? undefined : 'Disponível a partir do horário marcado'}
                  loading={alterar.isPending && alterar.variables?.status === 'FALTOU'}
                  onClick={() => alterar.mutate({ id: a.id, status: 'FALTOU' })}
                >
                  Faltou
                </Button>
                <Button
                  disabled={!jaComecou}
                  title={jaComecou ? undefined : 'Disponível a partir do horário marcado'}
                  loading={alterar.isPending && alterar.variables?.status === 'CONCLUIDO'}
                  onClick={() => alterar.mutate({ id: a.id, status: 'CONCLUIDO' })}
                >
                  Concluído
                </Button>
              </div>
            </div>
          )
        }
      >
        {a && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-stone-900">{a.clienteNome}</p>
                <p className="text-stone-600">{formatarTelefone(a.clienteTelefone)}</p>
                {a.clienteEmail && <p className="text-stone-500">{a.clienteEmail}</p>}
              </div>
              <StatusBadge status={a.status} />
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-3">
              <Item rotulo="Serviço" valor={a.servicoNome} />
              <Item rotulo="Profissional" valor={a.profissionalNome} />
              <Item rotulo="Horário" valor={`${horaNoFuso(a.inicio, fuso)} – ${horaNoFuso(a.fim, fuso)}`} />
              <Item rotulo="Valor" valor={moeda(a.precoCentavos)} />
            </dl>
            <a
              href={linkWhatsApp(a.clienteTelefone, mensagem ?? undefined)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 font-medium text-emerald-700 hover:underline"
            >
              <MessageCircle className="size-4" aria-hidden />
              Chamar no WhatsApp
            </a>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmarCancelamento}
        title="Cancelar este agendamento?"
        message="O horário volta a ficar livre no site. Avise o cliente, se for o caso."
        confirmLabel="Cancelar agendamento"
        danger
        loading={alterar.isPending}
        onConfirm={() => a && alterar.mutate({ id: a.id, status: 'CANCELADO' })}
        onClose={() => setConfirmarCancelamento(false)}
      />
    </>
  );
}

function Item({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-stone-500">{rotulo}</dt>
      <dd className="font-medium text-stone-900">{valor}</dd>
    </div>
  );
}
