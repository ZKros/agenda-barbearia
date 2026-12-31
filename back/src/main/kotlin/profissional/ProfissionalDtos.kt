package dev.zkros.agenda.profissional

import com.fasterxml.jackson.annotation.JsonFormat
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.time.LocalTime

data class HorarioDto(
	@field:Min(1) @field:Max(7) val diaSemana: Int,
	@field:JsonFormat(pattern = "HH:mm") val inicio: LocalTime,
	@field:JsonFormat(pattern = "HH:mm") val fim: LocalTime,
)

data class ProfissionalInput(
	@field:NotBlank @field:Size(max = 100) val nome: String,
	val ativo: Boolean = true,
	val servicoIds: Set<Long> = emptySet(),
	@field:Valid @field:Size(max = 30) val horarios: List<HorarioDto> = emptyList(),
	/** Opcional: dá ao profissional um login para ver a própria agenda. */
	@field:Email @field:Size(max = 160) val email: String? = null,
	/** Obrigatória ao criar o acesso; ao editar, só se for trocar a senha. */
	@field:Size(min = 8, max = 100) val senha: String? = null,
)

data class ProfissionalDto(
	val id: Long,
	val nome: String,
	val ativo: Boolean,
	val servicoIds: List<Long>,
	val horarios: List<HorarioDto>,
	val email: String?,
) {
	companion object {
		fun de(p: Profissional) = ProfissionalDto(
			id = p.id!!,
			nome = p.nome,
			ativo = p.ativo,
			servicoIds = p.servicos.mapNotNull { it.id }.sorted(),
			horarios = p.horarios.sortedWith(compareBy({ it.diaSemana }, { it.inicio })).map { HorarioDto(it.diaSemana, it.inicio, it.fim) },
			email = p.usuario?.email,
		)
	}
}
