package dev.zkros.agenda.usuario

import org.springframework.data.jpa.repository.JpaRepository

interface UsuarioRepository : JpaRepository<Usuario, Long> {
	fun findByEmail(email: String): Usuario?

	fun existsByEmail(email: String): Boolean

	fun existsByPapel(papel: Papel): Boolean
}
