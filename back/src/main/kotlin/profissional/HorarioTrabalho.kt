package dev.zkros.agenda.profissional

import jakarta.persistence.Embeddable
import java.time.LocalTime

/** Um intervalo de trabalho num dia da semana, no fuso do estabelecimento. */
@Embeddable
class HorarioTrabalho(
	var diaSemana: Int,
	var inicio: LocalTime,
	var fim: LocalTime,
)
