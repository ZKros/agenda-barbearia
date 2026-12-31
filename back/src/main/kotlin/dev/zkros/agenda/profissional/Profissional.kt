package dev.zkros.agenda.profissional

import dev.zkros.agenda.servico.Servico
import dev.zkros.agenda.usuario.Usuario
import jakarta.persistence.CollectionTable
import jakarta.persistence.ElementCollection
import jakarta.persistence.Embeddable
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.LockModeType
import jakarta.persistence.ManyToMany
import jakarta.persistence.OneToOne
import jakarta.persistence.Table
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import java.time.DayOfWeek
import java.time.LocalTime

@Entity
@Table(name = "profissional")
class Profissional(
	var nome: String,
	@OneToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "usuario_id")
	var usuario: Usuario? = null,
	var ativo: Boolean = true,
) {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	var id: Long? = null

	@ManyToMany
	@JoinTable(
		name = "profissional_servico",
		joinColumns = [JoinColumn(name = "profissional_id")],
		inverseJoinColumns = [JoinColumn(name = "servico_id")],
	)
	var servicos: MutableSet<Servico> = mutableSetOf()

	@ElementCollection
	@CollectionTable(name = "horario_trabalho", joinColumns = [JoinColumn(name = "profissional_id")])
	var horarios: MutableList<HorarioTrabalho> = mutableListOf()

	fun realiza(servico: Servico) = servicos.any { it.id == servico.id }

	fun expedienteDo(dia: DayOfWeek): List<HorarioTrabalho> =
		horarios.filter { it.diaSemana == dia.value }.sortedBy { it.inicio }
}

/** Um intervalo de trabalho num dia da semana, no fuso do estabelecimento. */
@Embeddable
class HorarioTrabalho(
	var diaSemana: Int,
	var inicio: LocalTime,
	var fim: LocalTime,
)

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
