import { useQueries } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { api } from '@/api';
import { Card } from '@/components/ui/card';
import { meusAgendamentos, useEstabelecimento, useFuso } from '@/lib/queries';
import { dataCurta, dataNoFuso, horaNoFuso } from '@/lib/tempo';

/** Agendamentos futuros feitos neste navegador. */
export function MeusAgendamentos() {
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
