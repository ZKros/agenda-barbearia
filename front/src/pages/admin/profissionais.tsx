import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import type { Horario, Profissional, ProfissionalInput } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner } from '@/components/ui/misc';
import { Modal } from '@/components/ui/modal';
import { useProfissionais, useServicos } from '@/lib/queries';
import { NOMES_DIAS, NOMES_DIAS_CURTOS } from '@/lib/tempo';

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

const EXPEDIENTE_PADRAO: Horario[] = [2, 3, 4, 5, 6].flatMap((d) => [
  { diaSemana: d, inicio: '09:00', fim: '12:00' },
  { diaSemana: d, inicio: '13:00', fim: '19:00' },
]);

function FormProfissional({ profissional, onClose }: { profissional: Profissional | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const servicos = useServicos();
  const [nome, setNome] = useState(profissional?.nome ?? '');
  const [ativo, setAtivo] = useState(profissional?.ativo ?? true);
  const [servicoIds, setServicoIds] = useState<number[]>(profissional?.servicoIds ?? []);
  const [horarios, setHorarios] = useState<Horario[]>(profissional?.horarios ?? EXPEDIENTE_PADRAO);
  const [email, setEmail] = useState(profissional?.email ?? '');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const salvar = useMutation({
    mutationFn: (input: ProfissionalInput) => (profissional ? api.profissionais.atualizar(profissional.id, input) : api.profissionais.criar(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profissionais'] });
      queryClient.invalidateQueries({ queryKey: ['publico'] });
      queryClient.invalidateQueries({ queryKey: ['horarios'] });
      toast.success(profissional ? 'Profissional atualizado' : 'Profissional cadastrado');
      onClose();
    },
    onError: (e) => setErro(e.message),
  });

  const alternarServico = (id: number) => setServicoIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const atualizarTurno = (indice: number, campo: 'inicio' | 'fim', valor: string) =>
    setHorarios((hs) => hs.map((h, i) => (i === indice ? { ...h, [campo]: valor } : h)));

  const alternarDia = (dia: number) =>
    setHorarios((hs) =>
      hs.some((h) => h.diaSemana === dia) ? hs.filter((h) => h.diaSemana !== dia) : [...hs, { diaSemana: dia, inicio: '09:00', fim: '18:00' }],
    );

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!nome.trim()) return setErro('Informe o nome');
    if (horarios.some((h) => !h.inicio || !h.fim || h.inicio >= h.fim)) return setErro('Confira os horários: o fim deve ser depois do início');
    if (email.trim() && !profissional?.email && senha.length < 8) return setErro('Para criar o acesso, defina uma senha com pelo menos 8 caracteres');
    if (senha && senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres');
    salvar.mutate({ nome: nome.trim(), ativo, servicoIds, horarios, email: email.trim() || null, senha: senha || null });
  };

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={profissional ? 'Editar profissional' : 'Novo profissional'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button type="submit" form="form-profissional" loading={salvar.isPending}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="form-profissional" onSubmit={enviar} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Nome">{(id) => <Input id={id} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={100} autoFocus />}</Field>
          <label className="flex h-10 items-center gap-2 text-sm text-stone-700">
            <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} className="size-4 accent-brand-600" />
            Atendendo
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">Serviços que realiza</legend>
          <div className="flex flex-wrap gap-2">
            {servicos.data
              ?.filter((s) => s.ativo || servicoIds.includes(s.id))
              .map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => alternarServico(s.id)}
                  aria-pressed={servicoIds.includes(s.id)}
                  className={clsx(
                    'rounded-full border px-3 py-1 text-sm transition',
                    servicoIds.includes(s.id) ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-stone-300 text-stone-600 hover:bg-stone-50',
                  )}
                >
                  {s.nome}
                </button>
              ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">Horário de trabalho</legend>
          <div className="divide-y divide-stone-100 rounded-lg border border-stone-200">
            {[1, 2, 3, 4, 5, 6, 7].map((dia) => {
              const turnos = horarios.map((h, i) => ({ ...h, i })).filter((h) => h.diaSemana === dia);
              const trabalha = turnos.length > 0;
              return (
                <div key={dia} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
                  <label className="flex w-32 shrink-0 items-center gap-2 text-sm">
                    <input type="checkbox" checked={trabalha} onChange={() => alternarDia(dia)} className="size-4 accent-brand-600" />
                    <span className={trabalha ? 'font-medium text-stone-800' : 'text-stone-400'}>{NOMES_DIAS[dia]}</span>
                  </label>
                  {trabalha ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {turnos.map((t) => (
                        <div key={t.i} className="flex items-center gap-1">
                          <Input type="time" value={t.inicio} onChange={(e) => atualizarTurno(t.i, 'inicio', e.target.value)} className="h-8 w-28!" aria-label={`Início, ${NOMES_DIAS[dia]}`} />
                          <span className="text-stone-400">–</span>
                          <Input type="time" value={t.fim} onChange={(e) => atualizarTurno(t.i, 'fim', e.target.value)} className="h-8 w-28!" aria-label={`Fim, ${NOMES_DIAS[dia]}`} />
                          {turnos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setHorarios((hs) => hs.filter((_, i) => i !== t.i))}
                              className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-red-600"
                              aria-label="Remover intervalo"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      {turnos.length < 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            const ultimo = turnos.at(-1)!;
                            setHorarios((hs) => [...hs, { diaSemana: dia, inicio: ultimo.fim, fim: ultimo.fim < '22:00' ? '22:00' : '23:59' }]);
                          }}
                          className="text-xs font-medium text-brand-700 hover:underline"
                        >
                          + intervalo
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm text-stone-400">Folga</span>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-stone-500">Para o horário de almoço, use dois intervalos no mesmo dia.</p>
        </fieldset>

        <fieldset className="rounded-lg bg-stone-50 p-4">
          <legend className="sr-only">Acesso ao sistema</legend>
          <p className="text-sm font-medium text-stone-700">Acesso à própria agenda (opcional)</p>
          <p className="mb-3 text-xs text-stone-500">Com login, o profissional vê só os próprios horários e marca atendimentos e folgas.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="E-mail">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />}</Field>
            <Field label={profissional?.email ? 'Nova senha (deixe em branco para manter)' : 'Senha'}>
              {(id) => <Input id={id} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" />}
            </Field>
          </div>
        </fieldset>

        {erro && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {erro}
          </p>
        )}
      </form>
    </Modal>
  );
}
