import { ApiError, type ApiClient } from './client';
import { tokenStorage } from './token';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8090/api';

function toQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStorage.get();
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor', 0);
  }

  if (res.status === 401) tokenStorage.clear();

  if (!res.ok) {
    // A API responde no formato Problem Details (RFC 9457): a mensagem vem em `detail`.
    const body = (await res.json().catch(() => null)) as { detail?: string } | null;
    throw new ApiError(body?.detail ?? `Erro ${res.status} ao acessar o servidor`, res.status);
  }

  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const get = <T>(path: string) => request<T>(path);
const send = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export const httpClient: ApiClient = {
  publico: {
    estabelecimento: () => get('/publico/estabelecimento'),
    servicos: () => get('/publico/servicos'),
    profissionais: (servicoId) => get(`/publico/profissionais${toQuery({ servicoId })}`),
    horarios: (profissionalId, servicoId, data) => get(`/publico/horarios${toQuery({ profissionalId, servicoId, data })}`),
    agendar: (input) => send('POST', '/publico/agendamentos', input),
    consultar: (codigo) => get(`/publico/agendamentos/${encodeURIComponent(codigo)}`),
    cancelar: (codigo) => send('POST', `/publico/agendamentos/${encodeURIComponent(codigo)}/cancelamento`),
  },
  auth: {
    login: (input) => send('POST', '/auth/login', input),
    me: () => get('/auth/me'),
  },
  agenda: {
    doDia: (data, profissionalId) => get(`/agenda${toQuery({ data, profissionalId })}`),
    alterarStatus: (id, status) => send('PATCH', `/agendamentos/${id}/status`, { status }),
  },
  servicos: {
    listar: () => get('/servicos'),
    criar: (input) => send('POST', '/servicos', input),
    atualizar: (id, input) => send('PUT', `/servicos/${id}`, input),
    desativar: (id) => send('DELETE', `/servicos/${id}`),
  },
  profissionais: {
    listar: () => get('/profissionais'),
    criar: (input) => send('POST', '/profissionais', input),
    atualizar: (id, input) => send('PUT', `/profissionais/${id}`, input),
    desativar: (id) => send('DELETE', `/profissionais/${id}`),
  },
  bloqueios: {
    listar: (de, ate, profissionalId) => get(`/bloqueios${toQuery({ de, ate, profissionalId })}`),
    criar: (input) => send('POST', '/bloqueios', input),
    remover: (id) => send('DELETE', `/bloqueios/${id}`),
  },
};
