import { horariosLivres, type Intervalo } from '@/lib/horarios';
import { diaDaSemana, FUSO_PADRAO, hojeNoFuso, paraInstante, somarDias } from '@/lib/tempo';
import { ApiError } from '../client';
import { tokenStorage } from '../token';
import type { Agendamento, AgendamentoPublico, Bloqueio, Estabelecimento, Profissional, ProfissionalInput, Servico, ServicoInput, Usuario } from '../types';
import { type AgendamentoDemo, type Banco, type BloqueioDemo, MIN, type ProfissionalDemo, type UsuarioDemo } from './dados';

export const ESTABELECIMENTO: Estabelecimento = {
  nome: 'Studio Navalha',
  endereco: 'Rua Exemplo, 100 - Centro',
  telefone: '(27) 3000-0000',
  fuso: FUSO_PADRAO,
  antecedenciaMinimaMinutos: 60,
  diasMaximos: 60,
  cancelamentoAteMinutosAntes: 120,
};
const PASSO_MINUTOS = 15;
export const LIMITE_POR_TELEFONE = 3;

export const erro = (status: number, mensagem: string) => new ApiError(mensagem, status);

// ---------- Regras (espelho do AgendamentoService) ----------

export function sessao(banco: Banco): UsuarioDemo & { profissionalId: number | null } {
  const id = Number(tokenStorage.get()?.replace('demo:', ''));
  const u = banco.usuarios.find((x) => x.id === id && x.ativo);
  if (!u) {
    tokenStorage.clear();
    throw erro(401, 'Sessão expirada. Entre novamente.');
  }
  return { ...u, profissionalId: banco.profissionais.find((p) => p.usuarioId === u.id)?.id ?? null };
}

export function exigirAdmin(banco: Banco) {
  if (sessao(banco).papel !== 'ADMIN') throw erro(403, 'Você não tem permissão para esta ação');
}

export function servicoAtivo(banco: Banco, id: number): Servico {
  const s = banco.servicos.find((x) => x.id === id && x.ativo);
  if (!s) throw erro(404, 'Serviço não encontrado');
  return s;
}

export function profissionalAtivo(banco: Banco, id: number): ProfissionalDemo {
  const p = banco.profissionais.find((x) => x.id === id && x.ativo);
  if (!p) throw erro(404, 'Profissional não encontrado');
  return p;
}

export function livres(banco: Banco, p: ProfissionalDemo, s: Servico, data: string): string[] {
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

export const podeCancelar = (a: AgendamentoDemo) =>
  a.status === 'CONFIRMADO' && Date.now() + ESTABELECIMENTO.cancelamentoAteMinutosAntes * MIN <= Date.parse(a.inicio);

export function publico(banco: Banco, a: AgendamentoDemo): AgendamentoPublico {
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

export function completo(banco: Banco, a: AgendamentoDemo): Agendamento {
  return {
    ...a,
    profissionalNome: banco.profissionais.find((p) => p.id === a.profissionalId)!.nome,
    servicoNome: banco.servicos.find((s) => s.id === a.servicoId)!.nome,
  };
}

export function comNome(banco: Banco, b: BloqueioDemo): Bloqueio {
  return { ...b, profissionalNome: banco.profissionais.find((p) => p.id === b.profissionalId)!.nome };
}

export function porCodigo(banco: Banco, codigo: string): AgendamentoDemo {
  const a = banco.agendamentos.find((x) => x.codigo === codigo);
  if (!a) throw erro(404, 'Agendamento não encontrado');
  return a;
}

export function usuarioDto(banco: Banco, u: UsuarioDemo): Usuario {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    profissionalId: banco.profissionais.find((p) => p.usuarioId === u.id)?.id ?? null,
  };
}

export function profissionalDto(banco: Banco, p: ProfissionalDemo): Profissional {
  const { usuarioId, ...resto } = p;
  return { ...resto, email: banco.usuarios.find((u) => u.id === usuarioId)?.email ?? null };
}

export function validarServico(input: ServicoInput) {
  if (!input.nome.trim()) throw erro(400, 'nome: não deve estar em branco');
  if (input.duracaoMinutos < 5 || input.duracaoMinutos > 480) throw erro(400, 'duracaoMinutos: deve estar entre 5 e 480');
  if (input.precoCentavos < 0) throw erro(400, 'precoCentavos: não pode ser negativo');
}

export function aplicarProfissional(banco: Banco, p: ProfissionalDemo, input: ProfissionalInput) {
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
