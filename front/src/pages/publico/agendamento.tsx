import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, CheckCircle2, Copy, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/api';
import type { AgendamentoPublico, Estabelecimento } from '@/api/types';
import { StatusBadge } from '@/components/status';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/components/ui/modal';
import { useEstabelecimento, useFuso } from '@/lib/queries';
import { dataLonga, dataNoFuso, horaNoFuso, moeda } from '@/lib/tempo';

/** Link "adicionar ao Google Agenda", sem precisar de integração nenhuma. */
function linkGoogleAgenda(a: AgendamentoPublico, estab: Estabelecimento) {
  const fmt = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${a.servico} - ${estab.nome}`,
    dates: `${fmt(new Date(a.inicio).toISOString())}/${fmt(new Date(a.fim).toISOString())}`,
    details: `Com ${a.profissional}. Para cancelar ou consultar: ${window.location.href}`,
    location: estab.endereco,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function AgendamentoPage() {
  const { codigo = '' } = useParams();
  const location = useLocation();
  const novo = (location.state as { novo?: boolean } | null)?.novo;
  const fuso = useFuso();
  const { data: estab } = useEstabelecimento();
  const queryClient = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);

  const { data: ag, isLoading, error, refetch } = useQuery({
    queryKey: ['agendamento', codigo],
    queryFn: () => api.publico.consultar(codigo),
  });

  const cancelar = useMutation({
    mutationFn: () => api.publico.cancelar(codigo),
    onSuccess: (atualizado) => {
      queryClient.setQueryData(['agendamento', codigo], atualizado);
      queryClient.invalidateQueries({ queryKey: ['horarios'] });
      setConfirmando(false);
      toast.success('Agendamento cancelado');
    },
    onError: (e) => {
      setConfirmando(false);
      toast.error(e.message);
    },
  });

  if (isLoading) return <Spinner />;
  if (error || !ag) return <ErrorState error={error} onRetry={refetch} />;

  const copiarLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast.success('Link copiado');
  };

  return (
    <div className="space-y-4">
      {novo && ag.status === 'CONFIRMADO' && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <p className="font-semibold">Agendamento confirmado!</p>
            <p className="text-sm text-emerald-800">Guarde este link: é por ele que você consulta ou cancela o horário.</p>
          </div>
        </div>
      )}

      <Card>
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 p-5">
          <div>
            <p className="text-sm text-stone-500">Olá, {ag.clienteNome.split(' ')[0]}</p>
            <h1 className="mt-0.5 text-xl font-semibold text-stone-900">{ag.servico}</h1>
            <p className="text-stone-600">com {ag.profissional}</p>
          </div>
          <StatusBadge status={ag.status} />
        </div>

        <dl className="grid gap-4 p-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">Dia</dt>
            <dd className="mt-1 font-medium text-stone-900">{dataLonga(dataNoFuso(ag.inicio, fuso))}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">Horário</dt>
            <dd className="mt-1 font-medium text-stone-900 tabular-nums">
              {horaNoFuso(ag.inicio, fuso)} – {horaNoFuso(ag.fim, fuso)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">Valor</dt>
            <dd className="mt-1 font-medium text-stone-900">{moeda(ag.precoCentavos)}</dd>
          </div>
        </dl>

        {estab && (
          <div className="flex flex-col gap-1.5 border-t border-stone-100 px-5 py-4 text-sm text-stone-600">
            <span className="inline-flex items-center gap-2">
              <MapPin className="size-4 text-stone-400" aria-hidden />
              {estab.nome} · {estab.endereco}
            </span>
            <span className="inline-flex items-center gap-2">
              <Phone className="size-4 text-stone-400" aria-hidden />
              {estab.telefone}
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-4">
          {ag.status === 'CONFIRMADO' && estab && (
            <a
              href={linkGoogleAgenda(ag, estab)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
            >
              <CalendarPlus className="size-4" aria-hidden />
              Adicionar à agenda
            </a>
          )}
          <Button variant="secondary" onClick={copiarLink}>
            <Copy className="size-4" aria-hidden />
            Copiar link
          </Button>
          {ag.podeCancelar && (
            <Button variant="ghost" className="text-red-600! hover:bg-red-50 sm:ml-auto" onClick={() => setConfirmando(true)}>
              Cancelar agendamento
            </Button>
          )}
        </div>
      </Card>

      {ag.status === 'CONFIRMADO' && !ag.podeCancelar && estab && (
        <p className="text-sm text-stone-500">
          O prazo para cancelar pelo site já passou ({estab.cancelamentoAteMinutosAntes / 60}h antes). Se precisar, ligue para {estab.telefone}.
        </p>
      )}

      <Link to="/" className="inline-block text-sm font-medium text-brand-700 hover:underline">
        Fazer outro agendamento
      </Link>

      <ConfirmDialog
        open={confirmando}
        title="Cancelar agendamento?"
        message="O horário fica livre para outra pessoa. Se mudar de ideia, será preciso agendar de novo."
        confirmLabel="Sim, cancelar"
        danger
        loading={cancelar.isPending}
        onConfirm={() => cancelar.mutate()}
        onClose={() => setConfirmando(false)}
      />
    </div>
  );
}
