// Espelho dos DTOs da API (Kotlin). Datas-hora são ISO 8601 em UTC; datas são "YYYY-MM-DD".

export type Papel = 'ADMIN' | 'PROFISSIONAL';
export type StatusAgendamento = 'CONFIRMADO' | 'CONCLUIDO' | 'CANCELADO' | 'FALTOU';

export interface Estabelecimento {
  nome: string;
  endereco: string;
  telefone: string;
  fuso: string;
  antecedenciaMinimaMinutos: number;
  diasMaximos: number;
  cancelamentoAteMinutosAntes: number;
}

export interface Servico {
  id: number;
  nome: string;
  descricao: string | null;
  duracaoMinutos: number;
  precoCentavos: number;
  ativo: boolean;
}

export type ServicoInput = Omit<Servico, 'id'>;

export interface ProfissionalPublico {
  id: number;
  nome: string;
}

export interface Horario {
  /** ISO-8601: 1 = segunda ... 7 = domingo */
  diaSemana: number;
  /** "HH:mm" */
  inicio: string;
  fim: string;
}

export interface Profissional {
  id: number;
  nome: string;
  ativo: boolean;
  servicoIds: number[];
  horarios: Horario[];
  email: string | null;
}

export interface ProfissionalInput {
  nome: string;
  ativo: boolean;
  servicoIds: number[];
  horarios: Horario[];
  email?: string | null;
  senha?: string | null;
}

export interface Horarios {
  data: string;
  horarios: string[];
}

export interface NovoAgendamento {
  profissionalId: number;
  servicoId: number;
  inicio: string;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail?: string | null;
}

export interface AgendamentoPublico {
  codigo: string;
  servico: string;
  profissional: string;
  inicio: string;
  fim: string;
  precoCentavos: number;
  status: StatusAgendamento;
  clienteNome: string;
  podeCancelar: boolean;
}

export interface Agendamento {
  id: number;
  codigo: string;
  profissionalId: number;
  profissionalNome: string;
  servicoId: number;
  servicoNome: string;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string | null;
  inicio: string;
  fim: string;
  precoCentavos: number;
  status: StatusAgendamento;
}

export interface Bloqueio {
  id: number;
  profissionalId: number;
  profissionalNome: string;
  inicio: string;
  fim: string;
  motivo: string | null;
}

export interface BloqueioInput {
  profissionalId: number;
  inicio: string;
  fim: string;
  motivo?: string | null;
}

export interface ResumoDoDia {
  total: number;
  confirmados: number;
  concluidos: number;
  cancelados: number;
  faltas: number;
  receitaPrevistaCentavos: number;
  receitaRealizadaCentavos: number;
}

export interface AgendaDoDia {
  data: string;
  agendamentos: Agendamento[];
  bloqueios: Bloqueio[];
  resumo: ResumoDoDia;
}

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  papel: Papel;
  profissionalId: number | null;
}

export interface LoginInput {
  email: string;
  senha: string;
}

export interface LoginResposta {
  token: string;
  usuario: Usuario;
}
