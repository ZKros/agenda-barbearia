package dev.zkros.agenda.agendamento

import java.time.Instant
import java.time.LocalDate

data class EstabelecimentoDto(
	val nome: String,
	val endereco: String,
	val telefone: String,
	val fuso: String,
	val antecedenciaMinimaMinutos: Long,
	val diasMaximos: Long,
	val cancelamentoAteMinutosAntes: Long,
)

data class ProfissionalPublicoDto(val id: Long, val nome: String)

data class HorariosDto(val data: LocalDate, val horarios: List<Instant>)
