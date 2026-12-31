import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { CalendarCheck, Check, ChevronRight, Clock } from 'lucide-react';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api, ApiError } from '@/api';
import type { ProfissionalPublico, Servico } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Card, EmptyState, ErrorState, Spinner } from '@/components/ui/misc';
import { meusAgendamentos, useEstabelecimento, useFuso } from '@/lib/queries';
import { dataCurta, dataLonga, dataNoFuso, duracao, hojeNoFuso, horaNoFuso, moeda, somarDias } from '@/lib/tempo';

const DIAS_VISIVEIS = 14;

export function AgendarPage() {
  const fuso = useFuso();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [servico, setServico] = useState<Servico | null>(null);
  const [profissional, setProfissional] = useState<ProfissionalPublico | null>(null);
  const [data, setData] = useState(() => hojeNoFuso(fuso));
  const [horario, setHorario] = useState<string | null>(null);
  const [editando, setEditando] = useState<number | null>(null);

  // Etapa aberta: a que o cliente pediu para alterar, ou a primeira ainda não preenchida.
  const etapa = editando ?? (!servico ? 1 : !profissional ? 2 : !horario ? 3 : 4);

  const escolherServico = (s: Servico) => {
    setServico(s);
    setProfissional(null);
    setHorario(null);
    setEditando(null);
  };
  const escolherProfissional = (p: ProfissionalPublico) => {
    setProfissional(p);
    setHorario(null);
    setEditando(null);
  };
  const escolherHorario = (h: string) => {
    setHorario(h);
    setEditando(null);
  };

  const agendar = useMutation({
    mutationFn: api.publico.agendar,
    onSuccess: (ag) => {
      meusAgendamentos.adicionar(ag.codigo);
      navigate(`/agendamento/${ag.codigo}`, { state: { novo: true } });
    },
    onError: (e) => {
      toast.error(e.message);
      if (e instanceof ApiError && e.status === 409) {
        // Alguém pegou o horário antes: atualiza a lista e volta para a escolha.
        setHorario(null);
        queryClient.invalidateQueries({ queryKey: ['horarios'] });
      }
    },
  });

  return (
    <div className="space-y-4">
      <div className="mb-2">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">Agende seu horário</h1>
        <p className="mt-1 text-stone-500">Escolha o serviço, o profissional e o melhor horário. Leva menos de um minuto.</p>
      </div>

      <MeusAgendamentos />

      <Etapa
        numero={1}
        titulo="Serviço"
        aberta={etapa === 1}
        resumo={servico && `${servico.nome} · ${duracao(servico.duracaoMinutos)} · ${moeda(servico.precoCentavos)}`}
        onAlterar={() => setEditando(1)}
      >
        <EscolhaServico selecionado={servico} onEscolher={escolherServico} />
      </Etapa>

      <Etapa numero={2} titulo="Profissional" aberta={etapa === 2} bloqueada={!servico} resumo={profissional?.nome} onAlterar={() => setEditando(2)}>
        {servico && <EscolhaProfissional servicoId={servico.id} selecionado={profissional} onEscolher={escolherProfissional} />}
      </Etapa>

      <Etapa
        numero={3}
        titulo="Dia e horário"
        aberta={etapa === 3}
        bloqueada={!profissional}
        resumo={horario && `${dataLonga(dataNoFuso(horario, fuso))}, às ${horaNoFuso(horario, fuso)}`}
        onAlterar={() => setEditando(3)}
      >
        {servico && profissional && (
          <EscolhaHorario
            servicoId={servico.id}
            profissionalId={profissional.id}
            data={data}
            onData={setData}
            selecionado={horario}
            onEscolher={escolherHorario}
          />
        )}
      </Etapa>

      <Etapa numero={4} titulo="Seus dados" aberta={etapa === 4} bloqueada={!horario}>
        {servico && profissional && horario && (
          <Confirmacao
            enviando={agendar.isPending}
            onConfirmar={(cliente) => agendar.mutate({ servicoId: servico.id, profissionalId: profissional.id, inicio: horario, ...cliente })}
          >
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <Linha rotulo="Serviço" valor={servico.nome} />
              <Linha rotulo="Profissional" valor={profissional.nome} />
              <Linha rotulo="Quando" valor={`${dataCurta(dataNoFuso(horario, fuso))}, ${horaNoFuso(horario, fuso)}`} />
              <Linha rotulo="Valor" valor={moeda(servico.precoCentavos)} />
            </dl>
          </Confirmacao>
        )}
      </Etapa>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-stone-200/70 py-1.5 sm:block sm:border-0">
      <dt className="text-stone-500">{rotulo}</dt>
      <dd className="font-medium text-stone-900">{valor}</dd>
    </div>
  );
}

interface EtapaProps {
  numero: number;
  titulo: string;
  aberta: boolean;
  bloqueada?: boolean;
  resumo?: string | null;
  onAlterar?: () => void;
  children: ReactNode;
}

function Etapa({ numero, titulo, aberta, bloqueada, resumo, onAlterar, children }: EtapaProps) {
  const feita = !!resumo && !aberta;
  return (
    <Card className={clsx('overflow-hidden transition', bloqueada && 'opacity-50')}>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span
          className={clsx(
            'grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
            feita ? 'bg-emerald-600 text-white' : aberta ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-500',
          )}
        >
          {feita ? <Check className="size-4" aria-hidden /> : numero}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-stone-900">{titulo}</h2>
          {feita && <p className="truncate text-sm text-stone-500">{resumo}</p>}
        </div>
        {feita && onAlterar && (
          <Button variant="ghost" size="sm" onClick={onAlterar}>
            Alterar
          </Button>
        )}
      </div>
      {aberta && !bloqueada && <div className="border-t border-stone-100 px-4 py-4 sm:px-5">{children}</div>}
    </Card>
  );
}

function EscolhaServico({ selecionado, onEscolher }: { selecionado: Servico | null; onEscolher: (s: Servico) => void }) {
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

function iniciais(nome: string) {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

function EscolhaProfissional({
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

interface EscolhaHorarioProps {
  servicoId: number;
  profissionalId: number;
  data: string;
  onData: (d: string) => void;
  selecionado: string | null;
  onEscolher: (h: string) => void;
}

function EscolhaHorario({ servicoId, profissionalId, data, onData, selecionado, onEscolher }: EscolhaHorarioProps) {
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

/** (27) 99999-0000 enquanto digita. */
function mascararTelefone(valor: string) {
  const d = valor.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

interface DadosCliente {
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string | null;
}

function Confirmacao({ children, enviando, onConfirmar }: { children: ReactNode; enviando: boolean; onConfirmar: (c: DadosCliente) => void }) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [erros, setErros] = useState<Partial<Record<'nome' | 'telefone' | 'email', string>>>({});

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const novos: typeof erros = {};
    if (nome.trim().length < 2) novos.nome = 'Informe seu nome';
    const digitos = telefone.replace(/\D/g, '').length;
    if (digitos < 10 || digitos > 11) novos.telefone = 'Informe o telefone com DDD';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) novos.email = 'E-mail inválido';
    setErros(novos);
    if (Object.keys(novos).length) return;
    onConfirmar({ clienteNome: nome.trim(), clienteTelefone: telefone, clienteEmail: email.trim() || null });
  };

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" error={erros.nome}>
          {(id) => <Input id={id} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={100} error={erros.nome} />}
        </Field>
        <Field label="Celular (WhatsApp)" error={erros.telefone}>
          {(id) => (
            <Input
              id={id}
              value={telefone}
              onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(27) 99999-0000"
              error={erros.telefone}
            />
          )}
        </Field>
        <Field label="E-mail (opcional)" error={erros.email} className="sm:col-span-2">
          {(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={160} error={erros.email} />}
        </Field>
      </div>

      <div className="rounded-lg bg-stone-50 p-4">{children}</div>

      <Button type="submit" loading={enviando} className="h-12 w-full text-base">
        <CalendarCheck className="size-5" aria-hidden />
        Confirmar agendamento
      </Button>
    </form>
  );
}

/** Agendamentos futuros feitos neste navegador. */
function MeusAgendamentos() {
  const fuso = useFuso();
  const { data: estab } = useEstabelecimento();
  const codigos = useMemo(() => meusAgendamentos.listar(), []);
  const consultas = useQueries({
    queries: codigos.map((codigo) => ({
      queryKey: ['agendamento', codigo],
      queryFn: () => api.publico.consultar(codigo),
      retry: false,
    })),
  });
  const proximos = consultas
    .map((q) => q.data)
    .filter((a) => a && a.status === 'CONFIRMADO' && Date.parse(a.fim) > Date.now())
    .sort((a, b) => a!.inicio.localeCompare(b!.inicio));

  if (!estab || proximos.length === 0) return null;
  return (
    <Card className="border-brand-200 bg-brand-50/60 p-4">
      <p className="mb-2 text-sm font-semibold text-stone-900">Seus próximos horários</p>
      <ul className="divide-y divide-brand-100">
        {proximos.map((a) => (
          <li key={a!.codigo}>
            <Link to={`/agendamento/${a!.codigo}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-brand-700">
              <span>
                <span className="font-medium">{a!.servico}</span> com {a!.profissional} · {dataCurta(dataNoFuso(a!.inicio, fuso))}, {horaNoFuso(a!.inicio, fuso)}
              </span>
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
