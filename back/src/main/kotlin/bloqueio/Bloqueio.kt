package dev.zkros.agenda.bloqueio

import dev.zkros.agenda.profissional.Profissional
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.time.Instant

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
