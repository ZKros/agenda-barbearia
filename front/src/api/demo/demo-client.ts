// Modo demonstração: a mesma API, só que no navegador (localStorage).
// Replica as regras do backend para a demo do GitHub Pages funcionar sem servidor.

import { dataNoFuso, paraInstante, somarDias } from '@/lib/tempo';
import type { ApiClient } from '../client';
import type { Servico } from '../types';
import { responder } from './banco';
import { type AgendamentoDemo, type BloqueioDemo, MIN, type ProfissionalDemo } from './dados';
import { ESTABELECIMENTO, LIMITE_POR_TELEFONE, aplicarProfissional, comNome, completo, erro, exigirAdmin, livres, podeCancelar, porCodigo, profissionalAtivo, profissionalDto, publico, servicoAtivo, sessao, usuarioDto, validarServico } from './regras';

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
