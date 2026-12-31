package dev.zkros.agenda.servico

import org.springframework.data.jpa.repository.JpaRepository

interface ServicoRepository : JpaRepository<Servico, Long> {
	fun findAllByOrderByNome(): List<Servico>

	fun findAllByAtivoTrueOrderByNome(): List<Servico>
}
