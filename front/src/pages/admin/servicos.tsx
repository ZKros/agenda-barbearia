import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import type { Servico, ServicoInput } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td, Th } from '@/components/ui/misc';
import { Modal } from '@/components/ui/modal';
import { useServicos } from '@/lib/queries';
import { duracao, moeda } from '@/lib/tempo';

export function ServicosPage() {
  const { data, isLoading, error, refetch } = useServicos();
  const [editando, setEditando] = useState<Servico | 'novo' | null>(null);

  return (
    <>
      <PageHeader
        title="Serviços"
        description="O que aparece para o cliente escolher, com duração e preço."
        actions={
          <Button onClick={() => setEditando('novo')}>
            <Plus className="size-4" aria-hidden />
            Novo serviço
          </Button>
        }
      />
      <Card>
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data?.length ? (
          <EmptyState title="Nenhum serviço cadastrado" action={<Button onClick={() => setEditando('novo')}>Cadastrar o primeiro</Button>} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Serviço</Th>
                <Th>Duração</Th>
                <Th className="text-right">Preço</Th>
                <Th>Situação</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id} className={s.ativo ? '' : 'text-stone-400'}>
                  <Td>
                    <p className="font-medium">{s.nome}</p>
                    {s.descricao && <p className="text-xs text-stone-500">{s.descricao}</p>}
                  </Td>
                  <Td>{duracao(s.duracaoMinutos)}</Td>
                  <Td className="text-right tabular-nums">{moeda(s.precoCentavos)}</Td>
                  <Td>{s.ativo ? <Badge tone="green">Ativo</Badge> : <Badge>Inativo</Badge>}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setEditando(s)} aria-label={`Editar ${s.nome}`}>
                      <Pencil className="size-4" />
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      {editando && <FormServico servico={editando === 'novo' ? null : editando} onClose={() => setEditando(null)} />}
    </>
  );
}

function FormServico({ servico, onClose }: { servico: Servico | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [nome, setNome] = useState(servico?.nome ?? '');
  const [descricao, setDescricao] = useState(servico?.descricao ?? '');
  const [minutos, setMinutos] = useState(String(servico?.duracaoMinutos ?? 30));
  const [preco, setPreco] = useState(servico ? (servico.precoCentavos / 100).toFixed(2).replace('.', ',') : '');
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);
  const [erro, setErro] = useState<string | null>(null);

  const salvar = useMutation({
    mutationFn: (input: ServicoInput) => (servico ? api.servicos.atualizar(servico.id, input) : api.servicos.criar(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['servicos'] });
      queryClient.invalidateQueries({ queryKey: ['publico'] });
      toast.success(servico ? 'Serviço atualizado' : 'Serviço criado');
      onClose();
    },
    onError: (e) => setErro(e.message),
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const centavos = Math.round(Number(preco.replace(/\./g, '').replace(',', '.')) * 100);
    const duracaoMinutos = Number(minutos);
    if (!nome.trim()) return setErro('Informe o nome do serviço');
    if (!Number.isInteger(duracaoMinutos) || duracaoMinutos < 5 || duracaoMinutos > 480) return setErro('A duração deve ficar entre 5 e 480 minutos');
    if (!Number.isFinite(centavos) || centavos < 0) return setErro('Preço inválido');
    salvar.mutate({ nome: nome.trim(), descricao: descricao.trim() || null, duracaoMinutos, precoCentavos: centavos, ativo });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={servico ? 'Editar serviço' : 'Novo serviço'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button type="submit" form="form-servico" loading={salvar.isPending}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="form-servico" onSubmit={enviar} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" className="sm:col-span-2">
          {(id) => <Input id={id} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={100} autoFocus />}
        </Field>
        <Field label="Descrição (opcional)" className="sm:col-span-2">
          {(id) => <Textarea id={id} value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={300} rows={2} />}
        </Field>
        <Field label="Duração (minutos)">
          {(id) => <Input id={id} type="number" min={5} max={480} step={5} value={minutos} onChange={(e) => setMinutos(e.target.value)} />}
        </Field>
        <Field label="Preço (R$)">
          {(id) => <Input id={id} inputMode="decimal" placeholder="45,00" value={preco} onChange={(e) => setPreco(e.target.value)} />}
        </Field>
        <label className="flex items-center gap-2 text-sm text-stone-700 sm:col-span-2">
          <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} className="size-4 accent-brand-600" />
          Disponível para agendamento
        </label>
        {erro && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2" role="alert">
            {erro}
          </p>
        )}
      </form>
    </Modal>
  );
}
