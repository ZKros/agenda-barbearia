package dev.zkros.agenda.servico

import dev.zkros.agenda.comum.NaoEncontradoException
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@Entity
@Table(name = "servico")
class Servico(
	var nome: String,
	var descricao: String?,
	var duracaoMinutos: Int,
	var precoCentavos: Int,
	var ativo: Boolean = true,
) {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	var id: Long? = null
}

interface ServicoRepository : JpaRepository<Servico, Long> {
	fun findAllByOrderByNome(): List<Servico>

	fun findAllByAtivoTrueOrderByNome(): List<Servico>
}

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

@Service
class ServicoService(private val servicos: ServicoRepository) {

	@Transactional(readOnly = true)
	fun listar(somenteAtivos: Boolean): List<ServicoDto> =
		(if (somenteAtivos) servicos.findAllByAtivoTrueOrderByNome() else servicos.findAllByOrderByNome()).map(ServicoDto::de)

	@Transactional
	fun criar(input: ServicoInput): ServicoDto =
		ServicoDto.de(
			servicos.save(
				Servico(input.nome.trim(), input.descricao?.trim()?.ifBlank { null }, input.duracaoMinutos, input.precoCentavos, input.ativo),
			),
		)

	@Transactional
	fun atualizar(id: Long, input: ServicoInput): ServicoDto {
		val servico = buscar(id)
		servico.nome = input.nome.trim()
		servico.descricao = input.descricao?.trim()?.ifBlank { null }
		servico.duracaoMinutos = input.duracaoMinutos
		servico.precoCentavos = input.precoCentavos
		servico.ativo = input.ativo
		return ServicoDto.de(servico)
	}

	/** Não apaga de verdade: agendamentos antigos continuam apontando para o serviço. */
	@Transactional
	fun desativar(id: Long) {
		buscar(id).ativo = false
	}

	fun buscar(id: Long): Servico = servicos.findById(id).orElseThrow { NaoEncontradoException("Serviço não encontrado") }
}

@RestController
@RequestMapping("/api/servicos")
class ServicoController(private val service: ServicoService) {

	@GetMapping
	fun listar() = service.listar(somenteAtivos = false)

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasRole('ADMIN')")
	fun criar(@Valid @RequestBody input: ServicoInput) = service.criar(input)

	@PutMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	fun atualizar(@PathVariable id: Long, @Valid @RequestBody input: ServicoInput) = service.atualizar(id, input)

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	fun desativar(@PathVariable id: Long) = service.desativar(id)
}
