package dev.zkros.agenda.usuario

import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table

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
