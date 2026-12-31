package dev.zkros.agenda.bloqueio

import jakarta.validation.constraints.Size
import java.time.Instant

data class BloqueioInput(
	val profissionalId: Long,
	val inicio: Instant,
	val fim: Instant,
	@field:Size(max = 200) val motivo: String? = null,
)

data class BloqueioDto(
	val id: Long,
	val profissionalId: Long,
	val profissionalNome: String,
	val inicio: Instant,
	val fim: Instant,
	val motivo: String?,
) {
	companion object {
		fun de(b: Bloqueio) = BloqueioDto(b.id!!, b.profissional.id!!, b.profissional.nome, b.inicio, b.fim, b.motivo)
	}
}
