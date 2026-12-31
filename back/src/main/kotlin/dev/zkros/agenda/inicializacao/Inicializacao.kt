package dev.zkros.agenda.inicializacao

import dev.zkros.agenda.agendamento.Agendamento
import dev.zkros.agenda.agendamento.AgendamentoRepository
import dev.zkros.agenda.agendamento.StatusAgendamento
import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.HorarioTrabalho
import dev.zkros.agenda.profissional.Profissional
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.servico.Servico
import dev.zkros.agenda.servico.ServicoRepository
import dev.zkros.agenda.usuario.Papel
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import org.slf4j.LoggerFactory
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.context.annotation.Profile
import org.springframework.core.annotation.Order
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.util.UUID

/** Em produção: cria o primeiro administrador a partir de ADMIN_EMAIL e ADMIN_SENHA, se ainda não houver um. */
@Component
@Order(1)
class AdminInicial(
	private val usuarios: UsuarioRepository,
	private val senhas: PasswordEncoder,
	private val props: AgendaProperties,
) : ApplicationRunner {
	private val log = LoggerFactory.getLogger(javaClass)

	@Transactional
	override fun run(args: ApplicationArguments) {
		if (usuarios.existsByPapel(Papel.ADMIN)) return
		val email = props.adminInicial.email?.trim()?.lowercase()
		val senha = props.adminInicial.senha
		if (email.isNullOrBlank() || senha.isNullOrBlank()) {
			log.warn("Nenhum administrador cadastrado. Defina ADMIN_EMAIL e ADMIN_SENHA para criar o primeiro.")
			return
		}
		require(senha.length >= 8) { "ADMIN_SENHA precisa ter pelo menos 8 caracteres" }
		usuarios.save(Usuario(props.adminInicial.nome, email, senhas.encode(senha)!!, Papel.ADMIN))
		log.info("Administrador inicial criado: {}", email)
	}
}

/**
 * Perfil `demo`: popula uma barbearia de exemplo para explorar o sistema.
 * Só roda com o banco vazio, então reiniciar não duplica nada.
 */
@Component
@Profile("demo")
@Order(0)
class DadosDemo(
	private val usuarios: UsuarioRepository,
	private val servicos: ServicoRepository,
	private val profissionais: ProfissionalRepository,
	private val agendamentos: AgendamentoRepository,
	private val senhas: PasswordEncoder,
	private val props: AgendaProperties,
	private val clock: Clock,
) : ApplicationRunner {
	private val log = LoggerFactory.getLogger(javaClass)

	@Transactional
	override fun run(args: ApplicationArguments) {
		if (usuarios.count() > 0) return

		usuarios.save(Usuario("Administrador", "admin@demo.dev", senhas.encode("admin123")!!, Papel.ADMIN))

		val corte = servicos.save(Servico("Corte masculino", "Tesoura e máquina, com acabamento", 30, 45_00))
		val barba = servicos.save(Servico("Barba", "Toalha quente e navalha", 30, 35_00))
		val combo = servicos.save(Servico("Corte + barba", "O combo completo", 60, 70_00))
		val sobrancelha = servicos.save(Servico("Sobrancelha", null, 15, 20_00))
		val feminino = servicos.save(Servico("Corte feminino", "Lavagem, corte e finalização", 60, 90_00))
		val escova = servicos.save(Servico("Escova", null, 45, 60_00))

		val terAteSab = listOf(DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY)
		val segAteSex = listOf(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY)

		val carlosUsuario = usuarios.save(Usuario("Carlos Mendes", "carlos@demo.dev", senhas.encode("carlos123")!!, Papel.PROFISSIONAL))
		val carlos = profissional("Carlos Mendes", carlosUsuario, setOf(corte, barba, combo, sobrancelha), terAteSab)
		val rafael = profissional("Rafael Lima", null, setOf(corte, barba, combo), segAteSex)
		val ana = profissional("Ana Souza", null, setOf(feminino, escova, sobrancelha), terAteSab)

		// Alguns horários já ocupados nos próximos dias, para a agenda não começar vazia.
		val hoje = LocalDate.ofInstant(clock.instant(), props.zona)
		val clientes = listOf(
			"João Pereira" to "27999990001", "Marcos Alves" to "27999990002", "Lucas Rocha" to "27999990003",
			"Beatriz Costa" to "27999990004", "Pedro Santos" to "27999990005", "Fernanda Dias" to "27999990006",
		)
		var i = 0
		for (dias in 0L..5L) {
			val data = hoje.plusDays(dias)
			listOf(
				Triple(carlos, combo, LocalTime.of(10, 0)),
				Triple(rafael, corte, LocalTime.of(14, 30)),
				Triple(ana, feminino, LocalTime.of(15, 0)),
			).forEach { (p, s, hora) ->
				if (p.expedienteDo(data.dayOfWeek).none { !hora.isBefore(it.inicio) && !hora.plusMinutes(s.duracaoMinutos.toLong()).isAfter(it.fim) }) return@forEach
				val (nome, telefone) = clientes[i++ % clientes.size]
				val inicio = data.atTime(hora).atZone(props.zona).toInstant()
				val status = if (inicio.isBefore(clock.instant())) StatusAgendamento.CONCLUIDO else StatusAgendamento.CONFIRMADO
				agendamentos.save(
					Agendamento(
						UUID.randomUUID(), p, s, nome, telefone, null,
						inicio, inicio.plusSeconds(s.duracaoMinutos * 60L), s.precoCentavos, status,
					),
				)
			}
		}
		log.info("Dados de demonstração criados. Login: admin@demo.dev / admin123 (ou carlos@demo.dev / carlos123)")
	}

	private fun profissional(nome: String, usuario: Usuario?, servicosQueFaz: Set<Servico>, dias: List<DayOfWeek>): Profissional {
		val p = Profissional(nome, usuario)
		p.servicos.addAll(servicosQueFaz)
		dias.forEach { dia ->
			p.horarios += HorarioTrabalho(dia.value, LocalTime.of(9, 0), LocalTime.of(12, 0))
			p.horarios += HorarioTrabalho(dia.value, LocalTime.of(13, 0), if (dia == DayOfWeek.SATURDAY) LocalTime.of(17, 0) else LocalTime.of(19, 0))
		}
		return profissionais.save(p)
	}
}
