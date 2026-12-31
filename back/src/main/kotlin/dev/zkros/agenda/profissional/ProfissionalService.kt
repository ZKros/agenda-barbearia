package dev.zkros.agenda.profissional

import com.fasterxml.jackson.annotation.JsonFormat
import dev.zkros.agenda.comum.ConflitoException
import dev.zkros.agenda.comum.NaoEncontradoException
import dev.zkros.agenda.comum.RegraDeNegocioException
import dev.zkros.agenda.servico.ServicoRepository
import dev.zkros.agenda.usuario.Papel
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.crypto.password.PasswordEncoder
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

@Service
class ProfissionalService(
	private val profissionais: ProfissionalRepository,
	private val servicos: ServicoRepository,
	private val usuarios: UsuarioRepository,
	private val senhas: PasswordEncoder,
) {
	@Transactional(readOnly = true)
	fun listar(): List<ProfissionalDto> = profissionais.findAllByOrderByNome().map(ProfissionalDto::de)

	@Transactional(readOnly = true)
	fun detalhe(id: Long): ProfissionalDto = ProfissionalDto.de(buscar(id))

	@Transactional
	fun criar(input: ProfissionalInput): ProfissionalDto {
		val profissional = Profissional(input.nome.trim(), ativo = input.ativo)
		aplicar(profissional, input)
		return ProfissionalDto.de(profissionais.save(profissional))
	}

	@Transactional
	fun atualizar(id: Long, input: ProfissionalInput): ProfissionalDto {
		val profissional = buscar(id)
		profissional.nome = input.nome.trim()
		profissional.ativo = input.ativo
		aplicar(profissional, input)
		return ProfissionalDto.de(profissional)
	}

	/** Desativa em vez de apagar: o histórico de agendamentos continua íntegro. */
	@Transactional
	fun desativar(id: Long) {
		val profissional = buscar(id)
		profissional.ativo = false
		profissional.usuario?.ativo = false
	}

	private fun aplicar(profissional: Profissional, input: ProfissionalInput) {
		val encontrados = servicos.findAllById(input.servicoIds)
		if (encontrados.size != input.servicoIds.size) throw NaoEncontradoException("Algum serviço informado não existe")
		profissional.servicos.clear()
		profissional.servicos.addAll(encontrados)

		validarHorarios(input.horarios)
		profissional.horarios.clear()
		profissional.horarios.addAll(input.horarios.map { HorarioTrabalho(it.diaSemana, it.inicio, it.fim) })

		aplicarAcesso(profissional, input)
	}

	private fun validarHorarios(horarios: List<HorarioDto>) {
		horarios.forEach {
			if (!it.inicio.isBefore(it.fim)) throw RegraDeNegocioException("O fim do expediente deve ser depois do início")
		}
		horarios.groupBy { it.diaSemana }.values.forEach { doDia ->
			doDia.sortedBy { it.inicio }.zipWithNext().forEach { (a, b) ->
				if (b.inicio.isBefore(a.fim)) throw RegraDeNegocioException("Há intervalos de trabalho sobrepostos no mesmo dia")
			}
		}
	}

	private fun aplicarAcesso(profissional: Profissional, input: ProfissionalInput) {
		val email = input.email?.trim()?.lowercase()?.ifBlank { null } ?: return
		val usuario = profissional.usuario
		if (usuario == null) {
			val senha = input.senha ?: throw RegraDeNegocioException("Informe uma senha para criar o acesso do profissional")
			if (usuarios.existsByEmail(email)) throw ConflitoException("Já existe um usuário com esse e-mail")
			profissional.usuario = usuarios.save(Usuario(profissional.nome, email, senhas.encode(senha)!!, Papel.PROFISSIONAL))
			return
		}
		if (usuario.email != email) {
			if (usuarios.existsByEmail(email)) throw ConflitoException("Já existe um usuário com esse e-mail")
			usuario.email = email
		}
		usuario.nome = profissional.nome
		usuario.ativo = profissional.ativo
		input.senha?.let { usuario.senhaHash = senhas.encode(it)!! }
	}

	private fun buscar(id: Long): Profissional =
		profissionais.findById(id).orElseThrow { NaoEncontradoException("Profissional não encontrado") }
}

@RestController
@RequestMapping("/api/profissionais")
class ProfissionalController(private val service: ProfissionalService) {

	@GetMapping
	fun listar() = service.listar()

	@GetMapping("/{id}")
	fun detalhe(@PathVariable id: Long) = service.detalhe(id)

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasRole('ADMIN')")
	fun criar(@Valid @RequestBody input: ProfissionalInput) = service.criar(input)

	@PutMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	fun atualizar(@PathVariable id: Long, @Valid @RequestBody input: ProfissionalInput) = service.atualizar(id, input)

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	fun desativar(@PathVariable id: Long) = service.desativar(id)
}
