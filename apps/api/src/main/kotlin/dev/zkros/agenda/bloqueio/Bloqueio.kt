package dev.zkros.agenda.bloqueio

import dev.zkros.agenda.agendamento.AgendamentoRepository
import dev.zkros.agenda.auth.SessaoService
import dev.zkros.agenda.auth.UsuarioAtual
import dev.zkros.agenda.comum.AcessoNegadoException
import dev.zkros.agenda.comum.ConflitoException
import dev.zkros.agenda.comum.NaoEncontradoException
import dev.zkros.agenda.comum.RegraDeNegocioException
import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.Profissional
import dev.zkros.agenda.profissional.ProfissionalRepository
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.validation.Valid
import jakarta.validation.constraints.Size
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Duration
import java.time.Instant
import java.time.LocalDate

/** Período em que o profissional não atende (folga, férias, compromisso). */
@Entity
@Table(name = "bloqueio")
class Bloqueio(
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "profissional_id")
	val profissional: Profissional,
	val inicio: Instant,
	val fim: Instant,
	val motivo: String?,
) {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	var id: Long? = null
}

interface BloqueioRepository : JpaRepository<Bloqueio, Long> {
	@Query("select b from Bloqueio b where b.profissional.id = :profissionalId and b.inicio < :ate and b.fim > :de")
	fun doProfissionalNoPeriodo(profissionalId: Long, de: Instant, ate: Instant): List<Bloqueio>

	@Query("select b from Bloqueio b join fetch b.profissional where b.inicio < :ate and b.fim > :de order by b.inicio")
	fun noPeriodo(de: Instant, ate: Instant): List<Bloqueio>
}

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

@RestController
@RequestMapping("/api/bloqueios")
class BloqueioController(private val service: BloqueioService, private val sessao: SessaoService) {

	@GetMapping
	fun listar(
		@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) de: LocalDate,
		@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) ate: LocalDate,
		@RequestParam(required = false) profissionalId: Long?,
		@AuthenticationPrincipal jwt: Jwt,
	) = service.listar(de, ate, profissionalId, sessao.atual(jwt))

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	fun criar(@Valid @RequestBody input: BloqueioInput, @AuthenticationPrincipal jwt: Jwt) =
		service.criar(input, sessao.atual(jwt))

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	fun remover(@PathVariable id: Long, @AuthenticationPrincipal jwt: Jwt) = service.remover(id, sessao.atual(jwt))
}
