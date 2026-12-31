package dev.zkros.agenda.auth

import dev.zkros.agenda.comum.CredenciaisInvalidasException
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.usuario.Papel
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

data class LoginInput(
	@field:NotBlank @field:Size(max = 160) val email: String,
	@field:NotBlank @field:Size(max = 100) val senha: String,
)

data class UsuarioDto(
	val id: Long,
	val nome: String,
	val email: String,
	val papel: Papel,
	/** Preenchido quando o usuário é um profissional: é a agenda que ele vê. */
	val profissionalId: Long?,
)

data class LoginResposta(val token: String, val usuario: UsuarioDto)

/** Quem está fazendo a requisição, já conferido no banco (usuário desativado perde o acesso na hora). */
data class UsuarioAtual(val id: Long, val papel: Papel, val profissionalId: Long?) {
	val admin get() = papel == Papel.ADMIN
}

@Service
class SessaoService(
	private val usuarios: UsuarioRepository,
	private val profissionais: ProfissionalRepository,
	private val senhas: PasswordEncoder,
	private val tokens: TokenService,
) {
	// Hash qualquer, usado quando o e-mail não existe: a resposta leva o mesmo tempo
	// e não revela quais e-mails estão cadastrados.
	private val hashFalso = senhas.encode("senha-que-ninguem-usa")

	@Transactional(readOnly = true)
	fun login(input: LoginInput): LoginResposta {
		val usuario = usuarios.findByEmail(input.email.trim().lowercase())
		val senhaConfere = senhas.matches(input.senha, usuario?.senhaHash ?: hashFalso)
		if (usuario == null || !senhaConfere || !usuario.ativo) throw CredenciaisInvalidasException()
		return LoginResposta(tokens.gerar(usuario), dto(usuario))
	}

	@Transactional(readOnly = true)
	fun atual(jwt: Jwt): UsuarioAtual {
		val usuario = carregar(jwt)
		return UsuarioAtual(usuario.id!!, usuario.papel, profissionais.findByUsuarioId(usuario.id!!)?.id)
	}

	@Transactional(readOnly = true)
	fun eu(jwt: Jwt): UsuarioDto = dto(carregar(jwt))

	private fun carregar(jwt: Jwt): Usuario =
		jwt.subject?.toLongOrNull()?.let { usuarios.findById(it).orElse(null) }?.takeIf { it.ativo }
			?: throw CredenciaisInvalidasException()

	private fun dto(u: Usuario) = UsuarioDto(u.id!!, u.nome, u.email, u.papel, profissionais.findByUsuarioId(u.id!!)?.id)
}

@RestController
@RequestMapping("/api/auth")
class AuthController(private val sessao: SessaoService) {

	@PostMapping("/login")
	fun login(@Valid @RequestBody input: LoginInput) = sessao.login(input)

	@GetMapping("/me")
	fun me(@AuthenticationPrincipal jwt: Jwt) = sessao.eu(jwt)
}
