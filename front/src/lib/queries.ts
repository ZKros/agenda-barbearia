import { useQuery } from '@tanstack/react-query';
import { api } from '@/api';
import { FUSO_PADRAO } from './tempo';

export function useEstabelecimento() {
  return useQuery({ queryKey: ['estabelecimento'], queryFn: api.publico.estabelecimento, staleTime: Infinity });
}

/** Fuso do estabelecimento (enquanto carrega, o padrão de São Paulo). */
export function useFuso(): string {
  return useEstabelecimento().data?.fuso ?? FUSO_PADRAO;
}

export function useProfissionais(habilitado = true) {
  return useQuery({ queryKey: ['profissionais'], queryFn: api.profissionais.listar, enabled: habilitado });
}

export function useServicos() {
  return useQuery({ queryKey: ['servicos'], queryFn: api.servicos.listar });
}

/** Códigos dos agendamentos feitos neste navegador, para o cliente achá-los depois. */
const CHAVE_MEUS = 'agenda.meus-agendamentos';

export const meusAgendamentos = {
  listar(): string[] {
    try {
      const lista = JSON.parse(localStorage.getItem(CHAVE_MEUS) ?? '[]') as unknown;
      return Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  },
  adicionar(codigo: string) {
    const lista = [codigo, ...this.listar().filter((c) => c !== codigo)].slice(0, 10);
    localStorage.setItem(CHAVE_MEUS, JSON.stringify(lista));
  },
};
