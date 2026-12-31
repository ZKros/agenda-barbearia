import type {
  AgendaDoDia,
  Agendamento,
  AgendamentoPublico,
  Bloqueio,
  BloqueioInput,
  Estabelecimento,
  Horarios,
  LoginInput,
  LoginResposta,
  NovoAgendamento,
  Profissional,
  ProfissionalInput,
  ProfissionalPublico,
  Servico,
  ServicoInput,
  StatusAgendamento,
  Usuario,
} from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Contrato único do front: a implementação HTTP fala com a API Spring Boot,
 * a de demonstração roda tudo no navegador (GitHub Pages).
 */
export interface ApiClient {
  publico: {
    estabelecimento(): Promise<Estabelecimento>;
    servicos(): Promise<Servico[]>;
    profissionais(servicoId: number): Promise<ProfissionalPublico[]>;
    horarios(profissionalId: number, servicoId: number, data: string): Promise<Horarios>;
    agendar(input: NovoAgendamento): Promise<AgendamentoPublico>;
    consultar(codigo: string): Promise<AgendamentoPublico>;
    cancelar(codigo: string): Promise<AgendamentoPublico>;
  };
  auth: {
    login(input: LoginInput): Promise<LoginResposta>;
    me(): Promise<Usuario>;
  };
  agenda: {
    doDia(data: string, profissionalId?: number): Promise<AgendaDoDia>;
    alterarStatus(id: number, status: StatusAgendamento): Promise<Agendamento>;
  };
  servicos: {
    listar(): Promise<Servico[]>;
    criar(input: ServicoInput): Promise<Servico>;
    atualizar(id: number, input: ServicoInput): Promise<Servico>;
    desativar(id: number): Promise<void>;
  };
  profissionais: {
    listar(): Promise<Profissional[]>;
    criar(input: ProfissionalInput): Promise<Profissional>;
    atualizar(id: number, input: ProfissionalInput): Promise<Profissional>;
    desativar(id: number): Promise<void>;
  };
  bloqueios: {
    listar(de: string, ate: string, profissionalId?: number): Promise<Bloqueio[]>;
    criar(input: BloqueioInput): Promise<Bloqueio>;
    remover(id: number): Promise<void>;
  };
}
