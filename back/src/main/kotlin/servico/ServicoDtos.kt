package dev.zkros.agenda.servico

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class ServicoInput(
	@field:NotBlank @field:Size(max = 100) val nome: String,
	@field:Size(max = 300) val descricao: String? = null,
	@field:Min(5) @field:Max(480) val duracaoMinutos: Int,
	@field:Min(0) @field:Max(10_000_00) val precoCentavos: Int,
	val ativo: Boolean = true,
)

data class ServicoDto(
	val id: Long,
	val nome: String,
	val descricao: String?,
	val duracaoMinutos: Int,
	val precoCentavos: Int,
	val ativo: Boolean,
) {
	companion object {
		fun de(s: Servico) = ServicoDto(s.id!!, s.nome, s.descricao, s.duracaoMinutos, s.precoCentavos, s.ativo)
	}
}
