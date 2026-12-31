// Mesma regra da CalculadoraDeHorarios da API (Kotlin), usada pelo modo demonstração.
// Instantes em milissegundos; intervalos semiabertos [inicio, fim).

export type Intervalo = readonly [inicio: number, fim: number];

export function cruza(a: Intervalo, b: Intervalo): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

/**
 * Inícios possíveis para um serviço de `duracao` ms, de `passo` em `passo` ms,
 * dentro dos turnos do expediente e fora dos períodos ocupados.
 */
export function horariosLivres(
  expediente: readonly Intervalo[],
  ocupados: readonly Intervalo[],
  duracao: number,
  passo: number,
  naoAntesDe: number,
): number[] {
  if (duracao <= 0 || passo <= 0) throw new Error('duração e passo devem ser positivos');
  const livres = new Set<number>();
  for (const [abre, fecha] of expediente) {
    for (let inicio = abre; inicio + duracao <= fecha; inicio += passo) {
      const candidato: Intervalo = [inicio, inicio + duracao];
      if (inicio >= naoAntesDe && !ocupados.some((o) => cruza(o, candidato))) livres.add(inicio);
    }
  }
  return [...livres].sort((a, b) => a - b);
}
