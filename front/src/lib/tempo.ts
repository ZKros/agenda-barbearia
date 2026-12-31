// Datas e horas sempre no fuso do estabelecimento, não no do navegador:
// um cliente em outro estado vê "10:00" como o horário da barbearia.
// Sem dependências, para rodar também nos testes do Node.

export const FUSO_PADRAO = 'America/Sao_Paulo';

const formatadores = new Map<string, Intl.DateTimeFormat>();

function partes(instante: number, fuso: string) {
  let f = formatadores.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: fuso,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatadores.set(fuso, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(instante)).map((x) => [x.type, x.value]));
  return { ano: +p.year!, mes: +p.month!, dia: +p.day!, hora: +p.hour!, minuto: +p.minute!, segundo: +p.second! };
}

/** Diferença (ms) entre o relógio do fuso e o UTC naquele instante. */
function deslocamento(instante: number, fuso: string): number {
  const p = partes(instante, fuso);
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - Math.floor(instante / 1000) * 1000;
}

/** "2027-03-10" + "09:30" no fuso → instante UTC (ms). */
export function paraInstante(data: string, hora: string, fuso = FUSO_PADRAO): number {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  const [h, min] = hora.split(':').map(Number) as [number, number];
  const comoUtc = Date.UTC(a, m - 1, d, h, min);
  const palpite = comoUtc - deslocamento(comoUtc, fuso);
  // Segunda passada corrige a virada de horário de verão, se o fuso tiver.
  return comoUtc - deslocamento(palpite, fuso);
}

const dois = (n: number) => String(n).padStart(2, '0');

/** Instante → "YYYY-MM-DD" no fuso. */
export function dataNoFuso(instante: number | string, fuso = FUSO_PADRAO): string {
  const p = partes(typeof instante === 'string' ? Date.parse(instante) : instante, fuso);
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}`;
}

/** Instante → "HH:mm" no fuso. */
export function horaNoFuso(instante: number | string, fuso = FUSO_PADRAO): string {
  const p = partes(typeof instante === 'string' ? Date.parse(instante) : instante, fuso);
  return `${dois(p.hora)}:${dois(p.minuto)}`;
}

/** Minutos desde a meia-noite, no fuso. */
export function minutosNoDia(instante: number | string, fuso = FUSO_PADRAO): number {
  const p = partes(typeof instante === 'string' ? Date.parse(instante) : instante, fuso);
  return p.hora * 60 + p.minuto;
}

export function hojeNoFuso(fuso = FUSO_PADRAO, agora = Date.now()): string {
  return dataNoFuso(agora, fuso);
}

/** Soma dias a uma data "YYYY-MM-DD" (aritmética de calendário, sem fuso). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  const r = new Date(Date.UTC(a, m - 1, d + dias));
  return `${r.getUTCFullYear()}-${dois(r.getUTCMonth() + 1)}-${dois(r.getUTCDate())}`;
}

/** Dia da semana ISO de uma data: 1 = segunda ... 7 = domingo. */
export function diaDaSemana(data: string): number {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay() || 7;
}

export const NOMES_DIAS = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const NOMES_DIAS_CURTOS = ['', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2027-03-10" → "qua, 10 mar" */
export function dataCurta(data: string): string {
  const [, m, d] = data.split('-').map(Number) as [number, number, number];
  return `${NOMES_DIAS_CURTOS[diaDaSemana(data)]}, ${d} ${MESES[m - 1]}`;
}

/** "2027-03-10" → "Quarta, 10 de março" */
export function dataLonga(data: string): string {
  const [, m, d] = data.split('-').map(Number) as [number, number, number];
  return `${NOMES_DIAS[diaDaSemana(data)]}, ${d} de ${MESES_LONGOS[m - 1]}`;
}

export function moeda(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function duracao(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h}h${dois(m)}` : `${h}h`;
}
