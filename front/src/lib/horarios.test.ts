import assert from 'node:assert/strict';
import { test } from 'node:test';
import { horariosLivres } from './horarios.ts';
import { dataNoFuso, diaDaSemana, horaNoFuso, paraInstante, somarDias } from './tempo.ts';

const dia = '2027-03-10';
const t = (hora: string) => paraInstante(dia, hora);
const MIN = 60_000;

test('converte hora local de São Paulo para UTC e volta', () => {
  assert.equal(new Date(t('09:00')).toISOString(), '2027-03-10T12:00:00.000Z');
  assert.equal(horaNoFuso(t('09:00')), '09:00');
  assert.equal(dataNoFuso('2027-03-11T02:30:00Z'), '2027-03-10');
});

test('aritmética de datas e dia da semana ISO', () => {
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(diaDaSemana('2027-03-10'), 3);
  assert.equal(diaDaSemana('2027-03-14'), 7);
});

test('oferece horários enquanto o serviço cabe no turno', () => {
  const livres = horariosLivres([[t('09:00'), t('10:00')]], [], 30 * MIN, 15 * MIN, 0);
  assert.deepEqual(livres, [t('09:00'), t('09:15'), t('09:30')]);
});

test('pula horários que cruzam um agendamento, com intervalo semiaberto', () => {
  const livres = horariosLivres([[t('09:00'), t('11:00')]], [[t('09:30'), t('10:00')]], 30 * MIN, 15 * MIN, 0);
  assert.deepEqual(livres, [t('09:00'), t('10:00'), t('10:15'), t('10:30')]);
});

test('respeita a antecedência mínima', () => {
  const livres = horariosLivres([[t('09:00'), t('10:00')]], [], 30 * MIN, 15 * MIN, t('09:10'));
  assert.deepEqual(livres, [t('09:15'), t('09:30')]);
});
