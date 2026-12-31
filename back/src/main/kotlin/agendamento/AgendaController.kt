package dev.zkros.agenda.agendamento

import dev.zkros.agenda.auth.SessaoService
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate

data class AlterarStatusInput(val status: StatusAgendamento)

@RestController
@RequestMapping("/api")
class AgendaController(private val agendamentos: AgendamentoService, private val sessao: SessaoService) {

	@GetMapping("/agenda")
	fun agendaDoDia(
		@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) data: LocalDate,
		@RequestParam(required = false) profissionalId: Long?,
		@AuthenticationPrincipal jwt: Jwt,
	) = agendamentos.agendaDoDia(data, profissionalId, sessao.atual(jwt))

	@PatchMapping("/agendamentos/{id}/status")
	fun alterarStatus(@PathVariable id: Long, @RequestBody input: AlterarStatusInput, @AuthenticationPrincipal jwt: Jwt) =
		agendamentos.alterarStatus(id, input.status, sessao.atual(jwt))
}
