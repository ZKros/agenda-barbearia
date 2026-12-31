package dev.zkros.agenda.servico

import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table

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
