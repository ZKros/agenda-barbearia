import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import type { Agendamento, StatusAgendamento } from '@/api/types';
import { STATUS_LABEL, StatusBadge } from '@/components/status';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Modal } from '@/components/ui/modal';
import { useFuso } from '@/lib/queries';
import { formatarTelefone, linkWhatsApp } from '@/lib/telefone';
import { horaNoFuso, moeda } from '@/lib/tempo';

export function DetalheAgendamento({ agendamento, onClose }: { agendamento: Agendamento | null; onClose: () => void }) {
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
