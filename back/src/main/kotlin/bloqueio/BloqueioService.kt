package dev.zkros.agenda.bloqueio

import dev.zkros.agenda.agendamento.AgendamentoRepository
import dev.zkros.agenda.auth.UsuarioAtual
import dev.zkros.agenda.comum.AcessoNegadoException
import dev.zkros.agenda.comum.ConflitoException
import dev.zkros.agenda.comum.NaoEncontradoException
import dev.zkros.agenda.comum.RegraDeNegocioException
import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.Profissional
import dev.zkros.agenda.profissional.ProfissionalRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Duration
import java.time.LocalDate

@Service
class BloqueioService(
	private val bloqueios: BloqueioRepository,
	private val profissionais: ProfissionalRepository,
	private val agendamentos: AgendamentoRepository,
	private val props: AgendaProperties,
) {
	/** Bloqueios entre as datas (inclusive), no fuso do estabelecimento. Profissional só vê os seus. */
	@Transactional(readOnly = true)
	fun listar(de: LocalDate, ate: LocalDate, profissionalId: Long?, usuario: UsuarioAtual): List<BloqueioDto> {
		if (ate.isBefore(de)) throw RegraDeNegocioException("A data final deve ser igual ou posterior à inicial")
		val filtro = if (usuario.admin) profissionalId else usuario.profissionalId
		val inicio = de.atStartOfDay(props.zona).toInstant()
		val fim = ate.plusDays(1).atStartOfDay(props.zona).toInstant()
		return bloqueios.noPeriodo(inicio, fim)
			.filter { filtro == null || it.profissional.id == filtro }
			.map(BloqueioDto::de)
	}

	@Transactional
	fun criar(input: BloqueioInput, usuario: UsuarioAtual): BloqueioDto {
		exigirAcesso(input.profissionalId, usuario)
		if (!input.inicio.isBefore(input.fim)) throw RegraDeNegocioException("O fim do bloqueio deve ser depois do início")
		if (Duration.between(input.inicio, input.fim) > Duration.ofDays(90)) {
			throw RegraDeNegocioException("Um bloqueio pode durar no máximo 90 dias")
		}
		// Trava o profissional: ninguém agenda nesse intervalo enquanto o bloqueio é criado.
		val profissional = profissionais.travar(input.profissionalId)
			?: throw NaoEncontradoException("Profissional não encontrado")
		val conflitos = agendamentos.ativosDoProfissionalNoPeriodo(profissional.id!!, input.inicio, input.fim)
		if (conflitos.isNotEmpty()) {
			throw ConflitoException(
				"Há ${conflitos.size} agendamento(s) confirmado(s) nesse período. Cancele ou remarque antes de bloquear.",
			)
		}
		val bloqueio = bloqueios.save(Bloqueio(profissional, input.inicio, input.fim, input.motivo?.trim()?.ifBlank { null }))
		return BloqueioDto.de(bloqueio)
	}

	@Transactional
	fun remover(id: Long, usuario: UsuarioAtual) {
		val bloqueio = bloqueios.findById(id).orElseThrow { NaoEncontradoException("Bloqueio não encontrado") }
		exigirAcesso(bloqueio.profissional.id!!, usuario)
		bloqueios.delete(bloqueio)
	}

	private fun exigirAcesso(profissionalId: Long, usuario: UsuarioAtual) {
		if (!usuario.admin && usuario.profissionalId != profissionalId) {
			throw AcessoNegadoException("Você só pode gerenciar os bloqueios da sua própria agenda")
		}
	}
}
