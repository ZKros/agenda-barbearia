// Modo demonstração: a mesma API, só que no navegador (localStorage).
// Replica as regras do backend para a demo do GitHub Pages funcionar sem servidor.

import { horariosLivres, type Intervalo } from '@/lib/horarios';
import { dataNoFuso, diaDaSemana, FUSO_PADRAO, hojeNoFuso, paraInstante, somarDias } from '@/lib/tempo';
import { ApiError, type ApiClient } from '../client';
import { tokenStorage } from '../token';
import type {
  Agendamento,
  AgendamentoPublico,
  Bloqueio,
  Estabelecimento,
  Horario,
  Papel,
  Profissional,
  ProfissionalInput,
  Servico,
  ServicoInput,
  Usuario,
} from '../types';

const CHAVE = 'agenda.demo.v1';
const MIN = 60_000;

const ESTABELECIMENTO: Estabelecimento = {
  nome: 'Studio Navalha',
  endereco: 'Rua Exemplo, 100 - Centro',
  telefone: '(27) 3000-0000',
  fuso: FUSO_PADRAO,
  antecedenciaMinimaMinutos: 60,
  diasMaximos: 60,
  cancelamentoAteMinutosAntes: 120,
};
const PASSO_MINUTOS = 15;
const LIMITE_POR_TELEFONE = 3;

interface UsuarioDemo {
  id: number;
  nome: string;
  email: string;
  senha: string;
  papel: Papel;
  ativo: boolean;
}
type ProfissionalDemo = Omit<Profissional, 'email'> & { usuarioId: number | null };
type BloqueioDemo = Omit<Bloqueio, 'profissionalNome'>;
type AgendamentoDemo = Omit<Agendamento, 'profissionalNome' | 'servicoNome'>;

interface Banco {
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

function semear(): Banco {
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

// ---------- Persistência ----------

function ler(): Banco {
  const salvo = localStorage.getItem(CHAVE);
  if (salvo) {
    try {
      return JSON.parse(salvo) as Banco;
    } catch {
      /* dado corrompido: recomeça */
    }
  }
  const novo = semear();
  gravar(novo);
  return novo;
}

function gravar(banco: Banco) {
  localStorage.setItem(CHAVE, JSON.stringify(banco));
}

export function resetDemoData() {
  localStorage.removeItem(CHAVE);
  ler();
}

/** Simula a latência da rede e devolve cópias, como uma API de verdade. */
async function responder<T>(fn: (banco: Banco) => T, salvar = false): Promise<T> {
  await new Promise((r) => setTimeout(r, 120));
  const banco = ler();
  const resultado = fn(banco);
  if (salvar) gravar(banco);
  return structuredClone(resultado);
}

const erro = (status: number, mensagem: string) => new ApiError(mensagem, status);

// ---------- Regras (espelho do AgendamentoService) ----------

function sessao(banco: Banco): UsuarioDemo & { profissionalId: number | null } {
  const id = Number(tokenStorage.get()?.replace('demo:', ''));
  const u = banco.usuarios.find((x) => x.id === id && x.ativo);
  if (!u) {
    tokenStorage.clear();
    throw erro(401, 'Sessão expirada. Entre novamente.');
  }
  return { ...u, profissionalId: banco.profissionais.find((p) => p.usuarioId === u.id)?.id ?? null };
}

function exigirAdmin(banco: Banco) {
  if (sessao(banco).papel !== 'ADMIN') throw erro(403, 'Você não tem permissão para esta ação');
}

function servicoAtivo(banco: Banco, id: number): Servico {
  const s = banco.servicos.find((x) => x.id === id && x.ativo);
  if (!s) throw erro(404, 'Serviço não encontrado');
  return s;
}

function profissionalAtivo(banco: Banco, id: number): ProfissionalDemo {
  const p = banco.profissionais.find((x) => x.id === id && x.ativo);
  if (!p) throw erro(404, 'Profissional não encontrado');
  return p;
}

function livres(banco: Banco, p: ProfissionalDemo, s: Servico, data: string): string[] {
  const hoje = hojeNoFuso();
  if (data < hoje || data > somarDias(hoje, ESTABELECIMENTO.diasMaximos)) return [];
  const expediente: Intervalo[] = p.horarios
    .filter((h) => h.diaSemana === diaDaSemana(data))
    .map((h) => [paraInstante(data, h.inicio), paraInstante(data, h.fim)]);
  const de = paraInstante(data, '00:00');
  const ate = paraInstante(somarDias(data, 1), '00:00');
  const noDia = (x: { inicio: string; fim: string }) => Date.parse(x.inicio) < ate && Date.parse(x.fim) > de;
  const ocupados: Intervalo[] = [
    ...banco.agendamentos.filter((a) => a.profissionalId === p.id && a.status !== 'CANCELADO' && noDia(a)),
    ...banco.bloqueios.filter((b) => b.profissionalId === p.id && noDia(b)),
  ].map((x) => [Date.parse(x.inicio), Date.parse(x.fim)]);
  return horariosLivres(expediente, ocupados, s.duracaoMinutos * MIN, PASSO_MINUTOS * MIN, Date.now() + ESTABELECIMENTO.antecedenciaMinimaMinutos * MIN).map(
    (t) => new Date(t).toISOString(),
  );
}

const podeCancelar = (a: AgendamentoDemo) =>
  a.status === 'CONFIRMADO' && Date.now() + ESTABELECIMENTO.cancelamentoAteMinutosAntes * MIN <= Date.parse(a.inicio);

function publico(banco: Banco, a: AgendamentoDemo): AgendamentoPublico {
  return {
    codigo: a.codigo,
    servico: banco.servicos.find((s) => s.id === a.servicoId)!.nome,
    profissional: banco.profissionais.find((p) => p.id === a.profissionalId)!.nome,
    inicio: a.inicio,
    fim: a.fim,
    precoCentavos: a.precoCentavos,
    status: a.status,
    clienteNome: a.clienteNome,
    podeCancelar: podeCancelar(a),
  };
}

function completo(banco: Banco, a: AgendamentoDemo): Agendamento {
  return {
    ...a,
    profissionalNome: banco.profissionais.find((p) => p.id === a.profissionalId)!.nome,
    servicoNome: banco.servicos.find((s) => s.id === a.servicoId)!.nome,
  };
}

function comNome(banco: Banco, b: BloqueioDemo): Bloqueio {
  return { ...b, profissionalNome: banco.profissionais.find((p) => p.id === b.profissionalId)!.nome };
}

function porCodigo(banco: Banco, codigo: string): AgendamentoDemo {
  const a = banco.agendamentos.find((x) => x.codigo === codigo);
  if (!a) throw erro(404, 'Agendamento não encontrado');
  return a;
}

function usuarioDto(banco: Banco, u: UsuarioDemo): Usuario {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    profissionalId: banco.profissionais.find((p) => p.usuarioId === u.id)?.id ?? null,
  };
}

function profissionalDto(banco: Banco, p: ProfissionalDemo): Profissional {
  const { usuarioId, ...resto } = p;
  return { ...resto, email: banco.usuarios.find((u) => u.id === usuarioId)?.email ?? null };
}

function validarServico(input: ServicoInput) {
  if (!input.nome.trim()) throw erro(400, 'nome: não deve estar em branco');
  if (input.duracaoMinutos < 5 || input.duracaoMinutos > 480) throw erro(400, 'duracaoMinutos: deve estar entre 5 e 480');
  if (input.precoCentavos < 0) throw erro(400, 'precoCentavos: não pode ser negativo');
}

function aplicarProfissional(banco: Banco, p: ProfissionalDemo, input: ProfissionalInput) {
  if (!input.nome.trim()) throw erro(400, 'nome: não deve estar em branco');
  for (const h of input.horarios) {
    if (h.inicio >= h.fim) throw erro(422, 'O fim do expediente deve ser depois do início');
  }
  for (let d = 1; d <= 7; d++) {
    const doDia = input.horarios.filter((h) => h.diaSemana === d).sort((a, b) => a.inicio.localeCompare(b.inicio));
    for (let i = 1; i < doDia.length; i++) {
      if (doDia[i]!.inicio < doDia[i - 1]!.fim) throw erro(422, 'Há intervalos de trabalho sobrepostos no mesmo dia');
    }
  }
  p.nome = input.nome.trim();
  p.ativo = input.ativo;
  p.servicoIds = [...input.servicoIds].sort((a, b) => a - b);
  p.horarios = input.horarios;

  const email = input.email?.trim().toLowerCase();
  if (!email) return;
  const usuario = banco.usuarios.find((u) => u.id === p.usuarioId);
  const emUso = banco.usuarios.some((u) => u.email === email && u.id !== usuario?.id);
  if (emUso) throw erro(409, 'Já existe um usuário com esse e-mail');
  if (!usuario) {
    if (!input.senha) throw erro(422, 'Informe uma senha para criar o acesso do profissional');
    const novo: UsuarioDemo = { id: ++banco.seq, nome: p.nome, email, senha: input.senha, papel: 'PROFISSIONAL', ativo: p.ativo };
    banco.usuarios.push(novo);
    p.usuarioId = novo.id;
    return;
  }
  usuario.email = email;
  usuario.nome = p.nome;
  usuario.ativo = p.ativo;
  if (input.senha) usuario.senha = input.senha;
}

// ---------- Cliente ----------

export const demoClient: ApiClient = {
  publico: {
    estabelecimento: () => responder(() => ESTABELECIMENTO),
    servicos: () => responder((b) => b.servicos.filter((s) => s.ativo).sort((x, y) => x.nome.localeCompare(y.nome))),
    profissionais: (servicoId) =>
      responder((b) =>
        b.profissionais
          .filter((p) => p.ativo && p.servicoIds.includes(servicoId))
          .sort((x, y) => x.nome.localeCompare(y.nome))
          .map((p) => ({ id: p.id, nome: p.nome })),
      ),
    horarios: (profissionalId, servicoId, data) =>
      responder((b) => {
        const s = servicoAtivo(b, servicoId);
        const p = profissionalAtivo(b, profissionalId);
        return { data, horarios: p.servicoIds.includes(s.id) ? livres(b, p, s, data) : [] };
      }),
    agendar: (input) =>
      responder((b) => {
        const telefone = input.clienteTelefone.replace(/\D/g, '');
        if (telefone.length < 10 || telefone.length > 11) throw erro(422, 'Informe o telefone com DDD, ex.: (27) 99999-0000');
        if (!input.clienteNome.trim()) throw erro(400, 'clienteNome: não deve estar em branco');
        const s = servicoAtivo(b, input.servicoId);
        const p = profissionalAtivo(b, input.profissionalId);
        if (!p.servicoIds.includes(s.id)) throw erro(422, 'Este profissional não realiza esse serviço');
        const futuros = b.agendamentos.filter((a) => a.clienteTelefone === telefone && a.status === 'CONFIRMADO' && Date.parse(a.inicio) > Date.now());
        if (futuros.length >= LIMITE_POR_TELEFONE) {
          throw erro(422, `Este telefone já tem ${LIMITE_POR_TELEFONE} agendamentos futuros. Cancele um deles ou fale com o estabelecimento.`);
        }
        const inicio = new Date(input.inicio).toISOString();
        const data = dataNoFuso(inicio);
        if (!livres(b, p, s, data).includes(inicio)) throw erro(409, 'Esse horário não está mais disponível. Escolha outro.');
        const novo: AgendamentoDemo = {
          id: ++b.seq,
          codigo: crypto.randomUUID(),
          profissionalId: p.id,
          servicoId: s.id,
          clienteNome: input.clienteNome.trim(),
          clienteTelefone: telefone,
          clienteEmail: input.clienteEmail?.trim() || null,
          inicio,
          fim: new Date(Date.parse(inicio) + s.duracaoMinutos * MIN).toISOString(),
          precoCentavos: s.precoCentavos,
          status: 'CONFIRMADO',
        };
        b.agendamentos.push(novo);
        return publico(b, novo);
      }, true),
    consultar: (codigo) => responder((b) => publico(b, porCodigo(b, codigo))),
    cancelar: (codigo) =>
      responder((b) => {
        const a = porCodigo(b, codigo);
        if (a.status !== 'CONFIRMADO') throw erro(422, 'Este agendamento não pode mais ser cancelado');
        if (!podeCancelar(a)) {
          throw erro(422, `Cancelamentos pelo site só até ${ESTABELECIMENTO.cancelamentoAteMinutosAntes / 60}h antes. Ligue para ${ESTABELECIMENTO.telefone}.`);
        }
        a.status = 'CANCELADO';
        return publico(b, a);
      }, true),
  },

  auth: {
    login: ({ email, senha }) =>
      responder((b) => {
        const u = b.usuarios.find((x) => x.email === email.trim().toLowerCase() && x.ativo);
        if (!u || u.senha !== senha) throw erro(401, 'E-mail ou senha inválidos');
        return { token: `demo:${u.id}`, usuario: usuarioDto(b, u) };
      }),
    me: () => responder((b) => usuarioDto(b, sessao(b))),
  },

  agenda: {
    doDia: (data, profissionalId) =>
      responder((b) => {
        const u = sessao(b);
        const filtro = u.papel === 'ADMIN' ? profissionalId : u.profissionalId;
        if (u.papel !== 'ADMIN' && filtro == null) throw erro(403, 'Seu usuário não está ligado a um profissional');
        const de = paraInstante(data, '00:00');
        const ate = paraInstante(somarDias(data, 1), '00:00');
        const noDia = (x: { inicio: string; fim: string; profissionalId: number }) =>
          Date.parse(x.inicio) < ate && Date.parse(x.fim) > de && (filtro == null || x.profissionalId === filtro);
        const lista = b.agendamentos.filter(noDia).sort((x, y) => x.inicio.localeCompare(y.inicio));
        const conta = (st: string) => lista.filter((a) => a.status === st).length;
        return {
          data,
          agendamentos: lista.map((a) => completo(b, a)),
          bloqueios: b.bloqueios.filter(noDia).map((x) => comNome(b, x)),
          resumo: {
            total: lista.length,
            confirmados: conta('CONFIRMADO'),
            concluidos: conta('CONCLUIDO'),
            cancelados: conta('CANCELADO'),
            faltas: conta('FALTOU'),
            receitaPrevistaCentavos: lista.filter((a) => a.status === 'CONFIRMADO' || a.status === 'CONCLUIDO').reduce((s, a) => s + a.precoCentavos, 0),
            receitaRealizadaCentavos: lista.filter((a) => a.status === 'CONCLUIDO').reduce((s, a) => s + a.precoCentavos, 0),
          },
        };
      }),
    alterarStatus: (id, status) =>
      responder((b) => {
        const u = sessao(b);
        const a = b.agendamentos.find((x) => x.id === id);
        if (!a) throw erro(404, 'Agendamento não encontrado');
        if (u.papel !== 'ADMIN' && a.profissionalId !== u.profissionalId) throw erro(403, 'Você só pode alterar agendamentos da sua própria agenda');
        if (a.status !== 'CONFIRMADO') throw erro(422, 'Só agendamentos confirmados podem mudar de situação');
        if (status === 'CONFIRMADO') throw erro(422, 'O agendamento já está confirmado');
        if ((status === 'CONCLUIDO' || status === 'FALTOU') && Date.now() < Date.parse(a.inicio)) {
          throw erro(422, 'Só dá para marcar como concluído ou falta depois do horário marcado');
        }
        a.status = status;
        return completo(b, a);
      }, true),
  },

  servicos: {
    listar: () =>
      responder((b) => {
        sessao(b);
        return [...b.servicos].sort((x, y) => x.nome.localeCompare(y.nome));
      }),
    criar: (input) =>
      responder((b) => {
        exigirAdmin(b);
        validarServico(input);
        const s: Servico = { ...input, nome: input.nome.trim(), descricao: input.descricao?.trim() || null, id: ++b.seq };
        b.servicos.push(s);
        return s;
      }, true),
    atualizar: (id, input) =>
      responder((b) => {
        exigirAdmin(b);
        validarServico(input);
        const s = b.servicos.find((x) => x.id === id);
        if (!s) throw erro(404, 'Serviço não encontrado');
        Object.assign(s, input, { nome: input.nome.trim(), descricao: input.descricao?.trim() || null });
        return s;
      }, true),
    desativar: (id) =>
      responder((b) => {
        exigirAdmin(b);
        const s = b.servicos.find((x) => x.id === id);
        if (!s) throw erro(404, 'Serviço não encontrado');
        s.ativo = false;
      }, true),
  },

  profissionais: {
    listar: () =>
      responder((b) => {
        sessao(b);
        return [...b.profissionais].sort((x, y) => x.nome.localeCompare(y.nome)).map((p) => profissionalDto(b, p));
      }),
    criar: (input) =>
      responder((b) => {
        exigirAdmin(b);
        const p: ProfissionalDemo = { id: ++b.seq, nome: '', ativo: true, servicoIds: [], horarios: [], usuarioId: null };
        aplicarProfissional(b, p, input);
        b.profissionais.push(p);
        return profissionalDto(b, p);
      }, true),
    atualizar: (id, input) =>
      responder((b) => {
        exigirAdmin(b);
        const p = b.profissionais.find((x) => x.id === id);
        if (!p) throw erro(404, 'Profissional não encontrado');
        aplicarProfissional(b, p, input);
        return profissionalDto(b, p);
      }, true),
    desativar: (id) =>
      responder((b) => {
        exigirAdmin(b);
        const p = b.profissionais.find((x) => x.id === id);
        if (!p) throw erro(404, 'Profissional não encontrado');
        p.ativo = false;
        const u = b.usuarios.find((x) => x.id === p.usuarioId);
        if (u) u.ativo = false;
      }, true),
  },

  bloqueios: {
    listar: (de, ate, profissionalId) =>
      responder((b) => {
        const u = sessao(b);
        const filtro = u.papel === 'ADMIN' ? profissionalId : u.profissionalId;
        const inicio = paraInstante(de, '00:00');
        const fim = paraInstante(somarDias(ate, 1), '00:00');
        return b.bloqueios
          .filter((x) => Date.parse(x.inicio) < fim && Date.parse(x.fim) > inicio && (filtro == null || x.profissionalId === filtro))
          .sort((x, y) => x.inicio.localeCompare(y.inicio))
          .map((x) => comNome(b, x));
      }),
    criar: (input) =>
      responder((b) => {
        const u = sessao(b);
        if (u.papel !== 'ADMIN' && u.profissionalId !== input.profissionalId) {
          throw erro(403, 'Você só pode gerenciar os bloqueios da sua própria agenda');
        }
        const inicio = Date.parse(input.inicio);
        const fim = Date.parse(input.fim);
        if (!(inicio < fim)) throw erro(422, 'O fim do bloqueio deve ser depois do início');
        if (fim - inicio > 90 * 24 * 60 * MIN) throw erro(422, 'Um bloqueio pode durar no máximo 90 dias');
        if (!b.profissionais.some((p) => p.id === input.profissionalId)) throw erro(404, 'Profissional não encontrado');
        const conflitos = b.agendamentos.filter(
          (a) => a.profissionalId === input.profissionalId && a.status !== 'CANCELADO' && Date.parse(a.inicio) < fim && Date.parse(a.fim) > inicio,
        );
        if (conflitos.length) {
          throw erro(409, `Há ${conflitos.length} agendamento(s) confirmado(s) nesse período. Cancele ou remarque antes de bloquear.`);
        }
        const novo: BloqueioDemo = {
          id: ++b.seq,
          profissionalId: input.profissionalId,
          inicio: new Date(inicio).toISOString(),
          fim: new Date(fim).toISOString(),
          motivo: input.motivo?.trim() || null,
        };
        b.bloqueios.push(novo);
        return comNome(b, novo);
      }, true),
    remover: (id) =>
      responder((b) => {
        const u = sessao(b);
        const x = b.bloqueios.find((y) => y.id === id);
        if (!x) throw erro(404, 'Bloqueio não encontrado');
        if (u.papel !== 'ADMIN' && u.profissionalId !== x.profissionalId) {
          throw erro(403, 'Você só pode gerenciar os bloqueios da sua própria agenda');
        }
        b.bloqueios = b.bloqueios.filter((y) => y.id !== id);
      }, true),
  },
};
