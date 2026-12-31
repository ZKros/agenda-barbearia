package dev.zkros.agenda.agendamento

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/** Intervalo semiaberto [inicio, fim): um corte que termina às 10:00 não conflita com outro que começa às 10:00. */
data class Intervalo(val inicio: Instant, val fim: Instant) {
	fun cruza(outro: Intervalo) = inicio < outro.fim && outro.inicio < fim
}

/**
 * Regra central do sistema, sem banco nem Spring: dado o expediente do dia, o que já está
 * ocupado e a duração do serviço, quais horários de início ainda cabem.
 */
object CalculadoraDeHorarios {

	/**
	 * @param expediente intervalos de trabalho do dia, em hora local do estabelecimento
	 * @param ocupados agendamentos e bloqueios que já ocupam a agenda
	 * @param passo de quanto em quanto tempo os horários são oferecidos (ex.: 15 min)
	 * @param naoAntesDe horários antes disso não são oferecidos (agora + antecedência mínima)
	 * @return inícios possíveis, em ordem
	 */
	fun horariosLivres(
		data: LocalDate,
		zona: ZoneId,
		expediente: List<Pair<LocalTime, LocalTime>>,
		ocupados: List<Intervalo>,
		duracao: Duration,
		passo: Duration,
		naoAntesDe: Instant,
	): List<Instant> {
		require(!duracao.isNegative && !duracao.isZero) { "duração deve ser positiva" }
		require(!passo.isNegative && !passo.isZero) { "passo deve ser positivo" }

		val livres = sortedSetOf<Instant>()
		for ((abre, fecha) in expediente) {
			val fimDoTurno = data.atTime(fecha).atZone(zona).toInstant()
			var inicio = data.atTime(abre).atZone(zona).toInstant()
			while (!inicio.plus(duracao).isAfter(fimDoTurno)) {
				val candidato = Intervalo(inicio, inicio.plus(duracao))
				if (!inicio.isBefore(naoAntesDe) && ocupados.none { it.cruza(candidato) }) {
					livres += inicio
				}
				inicio = inicio.plus(passo)
			}
		}
		return livres.toList()
	}
}
