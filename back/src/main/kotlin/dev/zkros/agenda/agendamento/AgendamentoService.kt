package dev.zkros.agenda.agendamento

import dev.zkros.agenda.auth.UsuarioAtual
import dev.zkros.agenda.bloqueio.BloqueioDto
import dev.zkros.agenda.bloqueio.BloqueioRepository
import dev.zkros.agenda.comum.AcessoNegadoException
import dev.zkros.agenda.comum.ConflitoException
import dev.zkros.agenda.comum.NaoEncontradoException
import dev.zkros.agenda.comum.RegraDeNegocioException
import dev.zkros.agenda.comum.Telefone
import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.Profissional
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.servico.Servico
import dev.zkros.agenda.servico.ServicoRepository
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.Duration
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

@Service
class AgendamentoService(
	private val agendamentos: AgendamentoRepository,
	private val profissionais: ProfissionalRepository,
	private val servicos: ServicoRepository,
	private val bloqueios: BloqueioRepository,
	private val props: AgendaProperties,
	private val clock: Clock,
) {
	// ---------- Disponibilidade ----------

	@Transactional(readOnly = true)
	fun horariosLivres(profissionalId: Long, servicoId: Long, data: LocalDate): List<Instant> {
		val servico = servicoAtivo(servicoId)
		val profissional = profissionais.findById(profissionalId).orElse(null)?.takeIf { it.ativo }
			?: throw NaoEncontradoException("Profissional não encontrado")
		if (!profissional.realiza(servico)) return emptyList()
		return calcularLivres(profissional, servico, data)
	}

	private fun calcularLivres(profissional: Profissional, servico: Servico, data: LocalDate): List<Instant> {
		val agora = clock.instant()
		val hoje = LocalDate.ofInstant(agora, props.zona)
		if (data.isBefore(hoje) || data.isAfter(hoje.plusDays(props.diasMaximos))) return emptyList()

		val expediente = profissional.expedienteDo(data.dayOfWeek).map { it.inicio to it.fim }
		if (expediente.isEmpty()) return emptyList()

		val inicioDoDia = data.atStartOfDay(props.zona).toInstant()
		val fimDoDia = data.plusDays(1).atStartOfDay(props.zona).toInstant()
		val ocupados =
			agendamentos.ativosDoProfissionalNoPeriodo(profissional.id!!, inicioDoDia, fimDoDia).map { Intervalo(it.inicio, it.fim) } +
				bloqueios.doProfissionalNoPeriodo(profissional.id!!, inicioDoDia, fimDoDia).map { Intervalo(it.inicio, it.fim) }

		return CalculadoraDeHorarios.horariosLivres(
			data = data,
			zona = props.zona,
			expediente = expediente,
			ocupados = ocupados,
			duracao = Duration.ofMinutes(servico.duracaoMinutos.toLong()),
			passo = props.passo,
			naoAntesDe = agora.plus(props.antecedenciaMinima),
		)
	}

	// ---------- Cliente ----------

	@Transactional
	fun agendar(input: NovoAgendamentoInput): AgendamentoPublicoDto {
		val telefone = Telefone.normalizar(input.clienteTelefone)
		val servico = servicoAtivo(input.servicoId)

		// A partir daqui, outro pedido para o mesmo profissional espera esta transação terminar.
		val profissional = profissionais.travar(input.profissionalId)?.takeIf { it.ativo }
			?: throw NaoEncontradoException("Profissional não encontrado")
		if (!profissional.realiza(servico)) throw RegraDeNegocioException("Este profissional não realiza esse serviço")

		val agora = clock.instant()
		if (agendamentos.contarFuturosDoTelefone(telefone, agora) >= props.agendamentosFuturosPorTelefone) {
			throw RegraDeNegocioException(
				"Este telefone já tem ${props.agendamentosFuturosPorTelefone} agendamentos futuros. " +
					"Cancele um deles ou fale com o estabelecimento.",
			)
		}

		// Recalcula na hora: o horário precisa estar livre agora, não quando a tela foi aberta.
		val data = LocalDate.ofInstant(input.inicio, props.zona)
		if (input.inicio !in calcularLivres(profissional, servico, data)) {
			throw ConflitoException("Esse horário não está mais disponível. Escolha outro.")
		}

		val agendamento = Agendamento(
			codigo = UUID.randomUUID(),
			profissional = profissional,
			servico = servico,
			clienteNome = input.clienteNome.trim(),
			clienteTelefone = telefone,
			clienteEmail = input.clienteEmail?.trim()?.lowercase()?.ifBlank { null },
			inicio = input.inicio,
			fim = input.inicio.plus(Duration.ofMinutes(servico.duracaoMinutos.toLong())),
			precoCentavos = servico.precoCentavos,
		)
		try {
			agendamentos.saveAndFlush(agendamento)
		} catch (e: DataIntegrityViolationException) {
			// Constraint de exclusão do banco: só acontece se algo escapou da trava acima.
			throw ConflitoException("Esse horário não está mais disponível. Escolha outro.")
		}
		return publico(agendamento)
	}

	@Transactional(readOnly = true)
	fun consultar(codigo: UUID): AgendamentoPublicoDto = publico(porCodigo(codigo))

	@Transactional
	fun cancelarPeloCliente(codigo: UUID): AgendamentoPublicoDto {
		val agendamento = porCodigo(codigo)
		if (agendamento.status != StatusAgendamento.CONFIRMADO) {
			throw RegraDeNegocioException("Este agendamento não pode mais ser cancelado")
		}
		if (!podeCancelar(agendamento)) {
			val horas = props.prazoCancelamento.toMinutes() / 60.0
			throw RegraDeNegocioException(
				"Cancelamentos pelo site só até ${"%.0f".format(horas)}h antes. " +
					"Ligue para ${props.estabelecimento.telefone}.",
			)
		}
		agendamento.status = StatusAgendamento.CANCELADO
		return publico(agendamento)
	}

	// ---------- Equipe ----------

	@Transactional(readOnly = true)
	fun agendaDoDia(data: LocalDate, profissionalId: Long?, usuario: UsuarioAtual): AgendaDoDia {
		// Profissional só vê a própria agenda, seja qual for o filtro pedido.
		val filtro = if (usuario.admin) profissionalId else usuario.profissionalId
			?: throw AcessoNegadoException("Seu usuário não está ligado a um profissional")

		val de = data.atStartOfDay(props.zona).toInstant()
		val ate = data.plusDays(1).atStartOfDay(props.zona).toInstant()
		val lista = agendamentos.noPeriodo(de, ate).filter { filtro == null || it.profissional.id == filtro }
		val blqs = bloqueios.noPeriodo(de, ate).filter { filtro == null || it.profissional.id == filtro }

		val porStatus = lista.groupingBy { it.status }.eachCount()
		val resumo = ResumoDoDia(
			total = lista.size,
			confirmados = porStatus[StatusAgendamento.CONFIRMADO] ?: 0,
			concluidos = porStatus[StatusAgendamento.CONCLUIDO] ?: 0,
			cancelados = porStatus[StatusAgendamento.CANCELADO] ?: 0,
			faltas = porStatus[StatusAgendamento.FALTOU] ?: 0,
			receitaPrevistaCentavos = lista
				.filter { it.status == StatusAgendamento.CONFIRMADO || it.status == StatusAgendamento.CONCLUIDO }
				.sumOf { it.precoCentavos.toLong() },
			receitaRealizadaCentavos = lista.filter { it.status == StatusAgendamento.CONCLUIDO }.sumOf { it.precoCentavos.toLong() },
		)
		return AgendaDoDia(data, lista.map(AgendamentoDto::de), blqs.map(BloqueioDto::de), resumo)
	}

	@Transactional
	fun alterarStatus(id: Long, novo: StatusAgendamento, usuario: UsuarioAtual): AgendamentoDto {
		val agendamento = agendamentos.findById(id).orElseThrow { NaoEncontradoException("Agendamento não encontrado") }
		if (!usuario.admin && agendamento.profissional.id != usuario.profissionalId) {
			throw AcessoNegadoException("Você só pode alterar agendamentos da sua própria agenda")
		}
		if (agendamento.status != StatusAgendamento.CONFIRMADO) {
			throw RegraDeNegocioException("Só agendamentos confirmados podem mudar de situação")
		}
		when (novo) {
			StatusAgendamento.CONFIRMADO -> throw RegraDeNegocioException("O agendamento já está confirmado")
			StatusAgendamento.CONCLUIDO, StatusAgendamento.FALTOU ->
				if (clock.instant().isBefore(agendamento.inicio)) {
					throw RegraDeNegocioException("Só dá para marcar como concluído ou falta depois do horário marcado")
				}
			StatusAgendamento.CANCELADO -> Unit
		}
		agendamento.status = novo
		return AgendamentoDto.de(agendamento)
	}

	// ---------- Auxiliares ----------

	private fun servicoAtivo(id: Long): Servico =
		servicos.findById(id).orElse(null)?.takeIf { it.ativo } ?: throw NaoEncontradoException("Serviço não encontrado")

	private fun porCodigo(codigo: UUID): Agendamento =
		agendamentos.buscarPorCodigo(codigo) ?: throw NaoEncontradoException("Agendamento não encontrado")

	private fun podeCancelar(a: Agendamento) =
		a.status == StatusAgendamento.CONFIRMADO && clock.instant().plus(props.prazoCancelamento) <= a.inicio

	private fun publico(a: Agendamento) = AgendamentoPublicoDto(
		codigo = a.codigo,
		servico = a.servico.nome,
		profissional = a.profissional.nome,
		inicio = a.inicio,
		fim = a.fim,
		precoCentavos = a.precoCentavos,
		status = a.status,
		clienteNome = a.clienteNome,
		podeCancelar = podeCancelar(a),
	)
}
