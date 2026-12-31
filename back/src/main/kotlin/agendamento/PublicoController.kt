package dev.zkros.agenda.agendamento

import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.servico.ServicoDto
import dev.zkros.agenda.servico.ServicoService
import jakarta.validation.Valid
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate
import java.util.UUID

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
