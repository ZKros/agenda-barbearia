package dev.zkros.agenda.agendamento

import dev.zkros.agenda.auth.SessaoService
import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.servico.ServicoDto
import dev.zkros.agenda.servico.ServicoService
import jakarta.validation.Valid
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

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

/** Tudo que o cliente usa para agendar, sem login. */
@RestController
@RequestMapping("/api/publico")
class PublicoController(
	private val agendamentos: AgendamentoService,
	private val servicos: ServicoService,
	private val profissionais: ProfissionalRepository,
	private val props: AgendaProperties,
) {
	@GetMapping("/estabelecimento")
	fun estabelecimento() = with(props) {
		EstabelecimentoDto(
			estabelecimento.nome, estabelecimento.endereco, estabelecimento.telefone, fuso,
			antecedenciaMinimaMinutos, diasMaximos, cancelamentoAteMinutosAntes,
		)
	}

	@GetMapping("/servicos")
	fun servicos(): List<ServicoDto> = servicos.listar(somenteAtivos = true)

	@GetMapping("/profissionais")
	@Transactional(readOnly = true)
	fun profissionais(@RequestParam servicoId: Long): List<ProfissionalPublicoDto> =
		profissionais.findAllByOrderByNome()
			.filter { p -> p.ativo && p.servicos.any { it.id == servicoId && it.ativo } }
			.map { ProfissionalPublicoDto(it.id!!, it.nome) }

	@GetMapping("/horarios")
	fun horarios(
		@RequestParam profissionalId: Long,
		@RequestParam servicoId: Long,
		@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) data: LocalDate,
	) = HorariosDto(data, agendamentos.horariosLivres(profissionalId, servicoId, data))

	@PostMapping("/agendamentos")
	@ResponseStatus(HttpStatus.CREATED)
	fun agendar(@Valid @RequestBody input: NovoAgendamentoInput) = agendamentos.agendar(input)

	@GetMapping("/agendamentos/{codigo}")
	fun consultar(@PathVariable codigo: UUID) = agendamentos.consultar(codigo)

	@PostMapping("/agendamentos/{codigo}/cancelamento")
	fun cancelar(@PathVariable codigo: UUID) = agendamentos.cancelarPeloCliente(codigo)
}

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
