package dev.zkros.agenda.agendamento

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.time.Instant
import java.util.UUID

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
