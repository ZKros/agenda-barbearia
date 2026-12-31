package dev.zkros.agenda.agendamento

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CalculadoraDeHorariosTest {
	private val zona = ZoneId.of("America/Sao_Paulo")
	private val dia = LocalDate.of(2027, 3, 10)
	private val muitoAntes = Instant.EPOCH

	private fun t(hora: Int, minuto: Int = 0) = dia.atTime(hora, minuto).atZone(zona).toInstant()

	private fun h(hora: Int, minuto: Int = 0) = LocalTime.of(hora, minuto)

	private fun calcular(
		expediente: List<Pair<LocalTime, LocalTime>> = listOf(h(9) to h(11)),
		ocupados: List<Intervalo> = emptyList(),
		duracaoMin: Long = 30,
		passoMin: Long = 15,
		naoAntesDe: Instant = muitoAntes,
	) = CalculadoraDeHorarios.horariosLivres(
		dia, zona, expediente, ocupados, Duration.ofMinutes(duracaoMin), Duration.ofMinutes(passoMin), naoAntesDe,
	)

	@Test
	fun `oferece horarios de passo em passo enquanto o servico cabe no expediente`() {
		val livres = calcular()
		// 9:00 até 10:30; 10:45 não cabe porque o corte de 30 min passaria das 11:00.
		assertEquals(listOf(t(9), t(9, 15), t(9, 30), t(9, 45), t(10), t(10, 15), t(10, 30)), livres)
	}

	@Test
	fun `nao oferece horario que cruza um agendamento existente`() {
		val livres = calcular(ocupados = listOf(Intervalo(t(9, 30), t(10))))
		// 9:15 terminaria 9:45 (cruza); 10:00 pode, pois o intervalo é semiaberto.
		assertEquals(listOf(t(9), t(10), t(10, 15), t(10, 30)), livres)
	}

	@Test
	fun `respeita o intervalo de almoco entre dois turnos`() {
		val livres = calcular(expediente = listOf(h(9) to h(10), h(13) to h(14)), duracaoMin = 60)
		assertEquals(listOf(t(9), t(13)), livres)
	}

	@Test
	fun `nao oferece horarios antes da antecedencia minima`() {
		val livres = calcular(naoAntesDe = t(10, 5))
		assertEquals(listOf(t(10, 15), t(10, 30)), livres)
	}

	@Test
	fun `servico maior que o turno nao tem horario`() {
		assertTrue(calcular(duracaoMin = 180).isEmpty())
	}

	@Test
	fun `bloqueio do dia inteiro zera a agenda`() {
		assertTrue(calcular(ocupados = listOf(Intervalo(t(0), t(23, 59)))).isEmpty())
	}
}
