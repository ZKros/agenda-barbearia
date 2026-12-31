import { diaDaSemana, hojeNoFuso, paraInstante, somarDias } from '@/lib/tempo';
import type { Agendamento, Bloqueio, Horario, Papel, Profissional, Servico } from '../types';

export const MIN = 60_000;

export interface UsuarioDemo {
  id: number;
  nome: string;
  email: string;
  senha: string;
  papel: Papel;
  ativo: boolean;
}
export type ProfissionalDemo = Omit<Profissional, 'email'> & { usuarioId: number | null };
export type BloqueioDemo = Omit<Bloqueio, 'profissionalNome'>;
export type AgendamentoDemo = Omit<Agendamento, 'profissionalNome' | 'servicoNome'>;

export interface Banco {
  seq: number;
  usuarios: UsuarioDemo[];
  servicos: Servico[];
  profissionais: ProfissionalDemo[];
  agendamentos: AgendamentoDemo[];
  bloqueios: BloqueioDemo[];
}

// ---------- Dados iniciais ----------

function turnos(dias: number[], sabadoAte = '17:00'): Horario[] {
  return dias.flatMap((d) => [
    { diaSemana: d, inicio: '09:00', fim: '12:00' },
    { diaSemana: d, inicio: '13:00', fim: d === 6 ? sabadoAte : '19:00' },
  ]);
}

export function semear(): Banco {
  const servicos: Servico[] = [
    { id: 1, nome: 'Corte masculino', descricao: 'Tesoura e máquina, com acabamento', duracaoMinutos: 30, precoCentavos: 4500, ativo: true },
    { id: 2, nome: 'Barba', descricao: 'Toalha quente e navalha', duracaoMinutos: 30, precoCentavos: 3500, ativo: true },
    { id: 3, nome: 'Corte + barba', descricao: 'O combo completo', duracaoMinutos: 60, precoCentavos: 7000, ativo: true },
    { id: 4, nome: 'Sobrancelha', descricao: null, duracaoMinutos: 15, precoCentavos: 2000, ativo: true },
    { id: 5, nome: 'Corte feminino', descricao: 'Lavagem, corte e finalização', duracaoMinutos: 60, precoCentavos: 9000, ativo: true },
    { id: 6, nome: 'Escova', descricao: null, duracaoMinutos: 45, precoCentavos: 6000, ativo: true },
  ];
  const profissionais: ProfissionalDemo[] = [
    { id: 1, nome: 'Carlos Mendes', ativo: true, servicoIds: [1, 2, 3, 4], horarios: turnos([2, 3, 4, 5, 6]), usuarioId: 2 },
    { id: 2, nome: 'Rafael Lima', ativo: true, servicoIds: [1, 2, 3], horarios: turnos([1, 2, 3, 4, 5]), usuarioId: null },
    { id: 3, nome: 'Ana Souza', ativo: true, servicoIds: [4, 5, 6], horarios: turnos([2, 3, 4, 5, 6]), usuarioId: null },
  ];
  const banco: Banco = {
    seq: 100,
    usuarios: [
      { id: 1, nome: 'Administrador', email: 'admin@demo.dev', senha: 'admin123', papel: 'ADMIN', ativo: true },
      { id: 2, nome: 'Carlos Mendes', email: 'carlos@demo.dev', senha: 'carlos123', papel: 'PROFISSIONAL', ativo: true },
    ],
    servicos,
    profissionais,
    agendamentos: [],
    bloqueios: [],
  };

  const clientes = [
    ['João Pereira', '27999990001'],
    ['Marcos Alves', '27999990002'],
    ['Lucas Rocha', '27999990003'],
    ['Beatriz Costa', '27999990004'],
    ['Pedro Santos', '27999990005'],
    ['Fernanda Dias', '27999990006'],
    ['Gabriel Nunes', '27999990007'],
    ['Juliana Melo', '27999990008'],
  ] as const;
  const modelo: [profissionalId: number, servicoId: number, hora: string][] = [
    [1, 3, '10:00'],
    [1, 1, '14:00'],
    [1, 2, '16:30'],
    [2, 1, '09:30'],
    [2, 3, '14:30'],
    [3, 5, '10:00'],
    [3, 6, '15:00'],
  ];
  const hoje = hojeNoFuso();
  let n = 0;
  for (let dias = -2; dias <= 6; dias++) {
    const data = somarDias(hoje, dias);
    for (const [pid, sid, hora] of modelo) {
      const p = profissionais.find((x) => x.id === pid)!;
      const s = servicos.find((x) => x.id === sid)!;
      if (!cabeNoExpediente(p, data, hora, s.duracaoMinutos)) continue;
      if ((n + dias) % 4 === 0) {
        n++;
        continue; // deixa buracos para a agenda parecer real
      }
      const [nome, telefone] = clientes[n++ % clientes.length]!;
      const inicio = paraInstante(data, hora);
      const passado = inicio < Date.now();
      banco.agendamentos.push({
        id: ++banco.seq,
        codigo: crypto.randomUUID(),
        profissionalId: pid,
        servicoId: sid,
        clienteNome: nome,
        clienteTelefone: telefone,
        clienteEmail: null,
        inicio: new Date(inicio).toISOString(),
        fim: new Date(inicio + s.duracaoMinutos * MIN).toISOString(),
        precoCentavos: s.precoCentavos,
        status: passado ? (n % 7 === 0 ? 'FALTOU' : 'CONCLUIDO') : 'CONFIRMADO',
      });
    }
  }
  // Uma folga da Ana daqui a três dias, à tarde.
  const folga = somarDias(hoje, 3);
  banco.bloqueios.push({
    id: ++banco.seq,
    profissionalId: 3,
    inicio: new Date(paraInstante(folga, '13:00')).toISOString(),
    fim: new Date(paraInstante(folga, '19:00')).toISOString(),
    motivo: 'Curso de coloração',
  });
  banco.agendamentos = banco.agendamentos.filter(
    (a) => !banco.bloqueios.some((b) => b.profissionalId === a.profissionalId && a.inicio < b.fim && b.inicio < a.fim),
  );
  return banco;
}

function cabeNoExpediente(p: ProfissionalDemo, data: string, hora: string, duracaoMin: number): boolean {
  const inicio = paraInstante(data, hora);
  return p.horarios.some(
    (h) =>
      h.diaSemana === diaDaSemana(data) && inicio >= paraInstante(data, h.inicio) && inicio + duracaoMin * MIN <= paraInstante(data, h.fim),
  );
}
