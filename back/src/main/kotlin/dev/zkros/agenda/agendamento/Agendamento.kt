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
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.time.Instant
import java.util.UUID

enum class StatusAgendamento {
	CONFIRMADO,
	CONCLUIDO,
	CANCELADO,
	FALTOU,
}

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

interface AgendamentoRepository : JpaRepository<Agendamento, Long> {

	@Query("select a from Agendamento a join fetch a.profissional join fetch a.servico where a.codigo = :codigo")
	fun buscarPorCodigo(codigo: UUID): Agendamento?

	@Query(
		"""select a from Agendamento a join fetch a.profissional join fetch a.servico
		   where a.inicio < :ate and a.fim > :de order by a.inicio""",
	)
	fun noPeriodo(de: Instant, ate: Instant): List<Agendamento>

	/** Agendamentos que ocupam a agenda (tudo menos cancelados) e cruzam o período. */
	@Query(
		"""select a from Agendamento a
		   where a.profissional.id = :profissionalId
		     and a.status <> dev.zkros.agenda.agendamento.StatusAgendamento.CANCELADO
		     and a.inicio < :ate and a.fim > :de""",
	)
	fun ativosDoProfissionalNoPeriodo(profissionalId: Long, de: Instant, ate: Instant): List<Agendamento>

	@Query(
		"""select count(a) from Agendamento a
		   where a.clienteTelefone = :telefone
		     and a.status = dev.zkros.agenda.agendamento.StatusAgendamento.CONFIRMADO
		     and a.inicio > :agora""",
	)
	fun contarFuturosDoTelefone(telefone: String, agora: Instant): Long
}
