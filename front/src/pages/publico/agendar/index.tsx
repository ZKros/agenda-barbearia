import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api, ApiError } from '@/api';
import type { ProfissionalPublico, Servico } from '@/api/types';
import { meusAgendamentos, useFuso } from '@/lib/queries';
import { dataCurta, dataLonga, dataNoFuso, duracao, hojeNoFuso, horaNoFuso, moeda } from '@/lib/tempo';
import { Confirmacao } from './confirmacao';
import { EscolhaHorario } from './escolha-horario';
import { EscolhaProfissional } from './escolha-profissional';
import { EscolhaServico } from './escolha-servico';
import { Etapa } from './etapa';
import { MeusAgendamentos } from './meus-agendamentos';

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
