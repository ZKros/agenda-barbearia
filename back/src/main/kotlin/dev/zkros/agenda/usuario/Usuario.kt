package dev.zkros.agenda.usuario

import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.springframework.data.jpa.repository.JpaRepository

enum class Papel {
	/** Dono ou gerente: cadastra serviços e profissionais e vê a agenda de todos. */
	ADMIN,

	/** Barbeiro ou cabeleireiro: vê e atualiza só a própria agenda. */
	PROFISSIONAL,
}

@Entity
@Table(name = "usuario")
class Usuario(
	var nome: String,
	var email: String,
	var senhaHash: String,
	@Enumerated(EnumType.STRING)
	var papel: Papel,
	var ativo: Boolean = true,
) {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	var id: Long? = null
}

interface UsuarioRepository : JpaRepository<Usuario, Long> {
	fun findByEmail(email: String): Usuario?

	fun existsByEmail(email: String): Boolean

	fun existsByPapel(papel: Papel): Boolean
}
