import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Servico } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useServicos } from '@/lib/queries';
import { duracao, moeda } from '@/lib/tempo';
import { FormServico } from './form-servico';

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
