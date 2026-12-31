package dev.zkros.agenda.agendamento

import dev.zkros.agenda.bloqueio.BloqueioDto
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

data class NovoAgendamentoInput(
	val profissionalId: Long,
	val servicoId: Long,
	val inicio: Instant,
	@field:NotBlank @field:Size(max = 100) val clienteNome: String,
	@field:NotBlank @field:Size(max = 20) val clienteTelefone: String,
	@field:Email @field:Size(max = 160) val clienteEmail: String? = null,
)

/** O que o cliente vê pelo link do agendamento. */
data class AgendamentoPublicoDto(
	val codigo: UUID,
	val servico: String,
	val profissional: String,
	val inicio: Instant,
	val fim: Instant,
	val precoCentavos: Int,
	val status: StatusAgendamento,
	val clienteNome: String,
	val podeCancelar: Boolean,
)

/** O que a equipe vê na agenda. */
data class AgendamentoDto(
	val id: Long,
	val codigo: UUID,
	val profissionalId: Long,
	val profissionalNome: String,
	val servicoId: Long,
	val servicoNome: String,
	val clienteNome: String,
	val clienteTelefone: String,
	val clienteEmail: String?,
	val inicio: Instant,
	val fim: Instant,
	val precoCentavos: Int,
	val status: StatusAgendamento,
) {
	companion object {
		fun de(a: Agendamento) = AgendamentoDto(
			a.id!!, a.codigo, a.profissional.id!!, a.profissional.nome, a.servico.id!!, a.servico.nome,
			a.clienteNome, a.clienteTelefone, a.clienteEmail, a.inicio, a.fim, a.precoCentavos, a.status,
		)
	}
}

data class ResumoDoDia(
	val total: Int,
	val confirmados: Int,
	val concluidos: Int,
	val cancelados: Int,
	val faltas: Int,
	/** Soma do que está confirmado ou concluído. */
	val receitaPrevistaCentavos: Long,
	/** Soma só do que foi concluído. */
	val receitaRealizadaCentavos: Long,
)

data class AgendaDoDia(
	val data: LocalDate,
	val agendamentos: List<AgendamentoDto>,
	val bloqueios: List<BloqueioDto>,
	val resumo: ResumoDoDia,
)
