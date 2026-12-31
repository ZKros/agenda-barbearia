package dev.zkros.agenda.bloqueio

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.time.Instant

interface BloqueioRepository : JpaRepository<Bloqueio, Long> {
	@Query("select b from Bloqueio b where b.profissional.id = :profissionalId and b.inicio < :ate and b.fim > :de")
	fun doProfissionalNoPeriodo(profissionalId: Long, de: Instant, ate: Instant): List<Bloqueio>

	@Query("select b from Bloqueio b join fetch b.profissional where b.inicio < :ate and b.fim > :de order by b.inicio")
	fun noPeriodo(de: Instant, ate: Instant): List<Bloqueio>
}
