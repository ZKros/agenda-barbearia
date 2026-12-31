package dev.zkros.agenda.agendamento

import dev.zkros.agenda.profissional.Profissional
import dev.zkros.agenda.servico.Servico
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "agendamento")
class Agendamento(
	val codigo: UUID,
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "profissional_id")
	val profissional: Profissional,
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "servico_id")
	val servico: Servico,
	val clienteNome: String,
	val clienteTelefone: String,
	val clienteEmail: String?,
	val inicio: Instant,
	val fim: Instant,
	val precoCentavos: Int,
	@Enumerated(EnumType.STRING)
	var status: StatusAgendamento = StatusAgendamento.CONFIRMADO,
) {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	var id: Long? = null

	@Column(insertable = false, updatable = false)
	var criadoEm: Instant? = null
}
