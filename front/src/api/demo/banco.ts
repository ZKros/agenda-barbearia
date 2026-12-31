import { type Banco, semear } from './dados';

const CHAVE = 'agenda.demo.v1';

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
export async function responder<T>(fn: (banco: Banco) => T, salvar = false): Promise<T> {
  await new Promise((r) => setTimeout(r, 120));
  const banco = ler();
  const resultado = fn(banco);
  if (salvar) gravar(banco);
  return structuredClone(resultado);
}
