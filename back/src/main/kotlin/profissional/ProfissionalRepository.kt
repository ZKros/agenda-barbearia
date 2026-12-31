package dev.zkros.agenda.profissional

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query

interface ProfissionalRepository : JpaRepository<Profissional, Long> {
	fun findByUsuarioId(usuarioId: Long): Profissional?

	fun findAllByOrderByNome(): List<Profissional>

	/**
	 * Trava a linha do profissional até o fim da transação (SELECT ... FOR UPDATE).
	 * Dois clientes tentando o mesmo profissional são atendidos um depois do outro,
	 * e o segundo já enxerga o horário ocupado pelo primeiro.
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select p from Profissional p where p.id = :id")
	fun travar(id: Long): Profissional?
}
