package dev.zkros.agenda.inicializacao

import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.usuario.Papel
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import org.slf4j.LoggerFactory
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.core.annotation.Order
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional

/** Em produção: cria o primeiro administrador a partir de ADMIN_EMAIL e ADMIN_SENHA, se ainda não houver um. */
@Component
@Order(1)
class AdminInicial(
	private val usuarios: UsuarioRepository,
	private val senhas: PasswordEncoder,
	private val props: AgendaProperties,
) : ApplicationRunner {
	private val log = LoggerFactory.getLogger(javaClass)

	@Transactional
	override fun run(args: ApplicationArguments) {
		if (usuarios.existsByPapel(Papel.ADMIN)) return
		val email = props.adminInicial.email?.trim()?.lowercase()
		val senha = props.adminInicial.senha
		if (email.isNullOrBlank() || senha.isNullOrBlank()) {
			log.warn("Nenhum administrador cadastrado. Defina ADMIN_EMAIL e ADMIN_SENHA para criar o primeiro.")
			return
		}
		require(senha.length >= 8) { "ADMIN_SENHA precisa ter pelo menos 8 caracteres" }
		usuarios.save(Usuario(props.adminInicial.nome, email, senhas.encode(senha)!!, Papel.ADMIN))
		log.info("Administrador inicial criado: {}", email)
	}
}
