package dev.zkros.agenda.auth

import dev.zkros.agenda.comum.CredenciaisInvalidasException
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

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
