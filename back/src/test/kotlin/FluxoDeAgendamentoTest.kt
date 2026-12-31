package dev.zkros.agenda

import dev.zkros.agenda.agendamento.AgendamentoService
import dev.zkros.agenda.agendamento.NovoAgendamentoInput
import dev.zkros.agenda.comum.ConflitoException
import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.profissional.HorarioTrabalho
import dev.zkros.agenda.profissional.Profissional
import dev.zkros.agenda.profissional.ProfissionalRepository
import dev.zkros.agenda.servico.Servico
import dev.zkros.agenda.servico.ServicoRepository
import dev.zkros.agenda.usuario.Papel
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.patch
import org.springframework.test.web.servlet.post
import tools.jackson.databind.JsonNode
import tools.jackson.databind.ObjectMapper
import org.springframework.dao.DataIntegrityViolationException
import java.sql.Timestamp
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(BancoEmbutidoTeste::class)
class FluxoDeAgendamentoTest {
	@Autowired lateinit var mvc: MockMvc
	@Autowired lateinit var json: ObjectMapper
	@Autowired lateinit var jdbc: JdbcTemplate
	@Autowired lateinit var usuarios: UsuarioRepository
	@Autowired lateinit var servicos: ServicoRepository
	@Autowired lateinit var profissionais: ProfissionalRepository
	@Autowired lateinit var senhas: PasswordEncoder
	@Autowired lateinit var agendamentoService: AgendamentoService
	@Autowired lateinit var props: AgendaProperties
	@Autowired lateinit var clock: Clock

	private var servicoId = 0L
	private var profissionalId = 0L
	private var outroProfissionalId = 0L
	private lateinit var dia: LocalDate

	@BeforeEach
	fun preparar() {
		jdbc.execute("TRUNCATE agendamento, bloqueio, horario_trabalho, profissional_servico, profissional, servico, usuario RESTART IDENTITY CASCADE")
		usuarios.save(Usuario("Admin", "admin@teste.dev", senhas.encode("admin1234")!!, Papel.ADMIN))
		val usuarioCarlos = usuarios.save(Usuario("Carlos", "carlos@teste.dev", senhas.encode("carlos1234")!!, Papel.PROFISSIONAL))

		val corte = servicos.save(Servico("Corte", null, 30, 45_00))
		servicoId = corte.id!!
		profissionalId = profissionais.save(profissionalQueAtendeSempre("Carlos", usuarioCarlos, corte)).id!!
		outroProfissionalId = profissionais.save(profissionalQueAtendeSempre("Rafael", null, corte)).id!!

		// Uma semana à frente: longe da antecedência mínima e dentro do limite de dias.
		dia = LocalDate.ofInstant(clock.instant(), props.zona).plusDays(7)
	}

	private fun profissionalQueAtendeSempre(nome: String, usuario: Usuario?, servico: Servico) =
		Profissional(nome, usuario).apply {
			servicos += servico
			(1..7).forEach { horarios += HorarioTrabalho(it, LocalTime.of(8, 0), LocalTime.of(18, 0)) }
		}

	private fun horario(hora: Int, minuto: Int = 0): Instant = dia.atTime(hora, minuto).atZone(props.zona).toInstant()

	private fun ResultActionsDsl.corpo(): JsonNode = json.readTree(andReturn().response.contentAsString)

	private fun agendar(inicio: Instant, telefone: String = "27999990000", profissional: Long = profissionalId) =
		mvc.post("/api/publico/agendamentos") {
			contentType = MediaType.APPLICATION_JSON
			content = json.writeValueAsString(
				mapOf(
					"profissionalId" to profissional,
					"servicoId" to servicoId,
					"inicio" to inicio.toString(),
					"clienteNome" to "Cliente Teste",
					"clienteTelefone" to telefone,
				),
			)
		}

	private fun horariosLivres(): List<String> =
		mvc.get("/api/publico/horarios?profissionalId=$profissionalId&servicoId=$servicoId&data=$dia")
			.andExpect { status { isOk() } }
			.corpo()["horarios"].iterator().asSequence().map { it.asString() }.toList()

	private fun login(email: String, senha: String): String =
		mvc.post("/api/auth/login") {
			contentType = MediaType.APPLICATION_JSON
			content = """{"email":"$email","senha":"$senha"}"""
		}.andExpect { status { isOk() } }.corpo()["token"].asString()

	@Test
	fun `cliente agenda, o horario some da lista e nao pode ser agendado de novo`() {
		assertTrue(horario(8).toString() in horariosLivres())

		val codigo = agendar(horario(8)).andExpect { status { isCreated() } }.corpo()["codigo"].asString()

		assertFalse(horario(8).toString() in horariosLivres())
		// 8:15 cruzaria o corte das 8:00 às 8:30.
		assertFalse(horario(8, 15).toString() in horariosLivres())
		assertTrue(horario(8, 30).toString() in horariosLivres())

		agendar(horario(8), telefone = "27988880000").andExpect { status { isConflict() } }

		mvc.get("/api/publico/agendamentos/$codigo").andExpect {
			status { isOk() }
			jsonPath("$.status") { value("CONFIRMADO") }
			jsonPath("$.podeCancelar") { value(true) }
		}
	}

	@Test
	fun `cliente cancela pelo link e o horario volta a ficar livre`() {
		val codigo = agendar(horario(9)).andExpect { status { isCreated() } }.corpo()["codigo"].asString()

		mvc.post("/api/publico/agendamentos/$codigo/cancelamento").andExpect {
			status { isOk() }
			jsonPath("$.status") { value("CANCELADO") }
		}
		assertTrue(horario(9).toString() in horariosLivres())
		mvc.post("/api/publico/agendamentos/$codigo/cancelamento").andExpect { status { isUnprocessableContent() } }
	}

	@Test
	fun `recusa horario fora do expediente, fora do passo e telefone invalido`() {
		agendar(horario(7)).andExpect { status { isConflict() } }
		agendar(horario(8, 7)).andExpect { status { isConflict() } }
		agendar(horario(10), telefone = "123").andExpect {
			status { isUnprocessableContent() }
			jsonPath("$.detail") { exists() }
		}
	}

	@Test
	fun `limita agendamentos futuros por telefone`() {
		repeat(props.agendamentosFuturosPorTelefone) { agendar(horario(10 + it)).andExpect { status { isCreated() } } }
		agendar(horario(15)).andExpect { status { isUnprocessableContent() } }
	}

	@Test
	fun `pedidos simultaneos para o mesmo horario resultam em um unico agendamento`() {
		val tentativas = 8
		val inicio = horario(11)
		val resultados = Executors.newFixedThreadPool(tentativas).use { pool ->
			(1..tentativas).map { n ->
				pool.submit(
					Callable {
						runCatching {
							agendamentoService.agendar(
								NovoAgendamentoInput(profissionalId, servicoId, inicio, "Cliente $n", "2799999%04d".format(n)),
							)
						}
					},
				)
			}.map { it.get() }
		}
		assertEquals(1, resultados.count { it.isSuccess })
		assertTrue(resultados.filter { it.isFailure }.all { it.exceptionOrNull() is ConflitoException })
	}

	@Test
	fun `o banco recusa horarios sobrepostos mesmo sem passar pela aplicacao`() {
		agendar(horario(10)).andExpect { status { isCreated() } }
		assertFailsWith<DataIntegrityViolationException> {
			jdbc.update(
				"""insert into agendamento (codigo, profissional_id, servico_id, cliente_nome, cliente_telefone,
				   inicio, fim, preco_centavos, status)
				   values (gen_random_uuid(), ?, ?, 'Intruso', '27900000000', ?, ?, 0, 'CONFIRMADO')""",
				profissionalId, servicoId, Timestamp.from(horario(10, 15)), Timestamp.from(horario(10, 45)),
			)
		}
	}

	@Test
	fun `agenda interna exige login e profissional so ve a propria agenda`() {
		mvc.get("/api/agenda?data=$dia").andExpect { status { isUnauthorized() } }
		mvc.post("/api/auth/login") {
			contentType = MediaType.APPLICATION_JSON
			content = """{"email":"admin@teste.dev","senha":"errada123"}"""
		}.andExpect { status { isUnauthorized() } }

		agendar(horario(10)).andExpect { status { isCreated() } }
		agendar(horario(10), telefone = "27977770000", profissional = outroProfissionalId).andExpect { status { isCreated() } }

		val admin = login("admin@teste.dev", "admin1234")
		mvc.get("/api/agenda?data=$dia") { header("Authorization", "Bearer $admin") }.andExpect {
			status { isOk() }
			jsonPath("$.agendamentos.length()") { value(2) }
			jsonPath("$.resumo.receitaPrevistaCentavos") { value(90_00) }
		}

		val carlos = login("carlos@teste.dev", "carlos1234")
		// Mesmo pedindo a agenda do outro profissional, recebe só a própria.
		val agenda = mvc.get("/api/agenda?data=$dia&profissionalId=$outroProfissionalId") {
			header("Authorization", "Bearer $carlos")
		}.andExpect { status { isOk() } }.corpo()
		assertEquals(1, agenda["agendamentos"].size())
		assertEquals(profissionalId, agenda["agendamentos"][0]["profissionalId"].asLong())
	}

	@Test
	fun `so admin cadastra servicos e profissional nao altera agendamento de outro`() {
		val carlos = login("carlos@teste.dev", "carlos1234")
		val novoServico = """{"nome":"Barba","duracaoMinutos":30,"precoCentavos":3500}"""

		mvc.post("/api/servicos") {
			header("Authorization", "Bearer $carlos")
			contentType = MediaType.APPLICATION_JSON
			content = novoServico
		}.andExpect { status { isForbidden() } }

		mvc.post("/api/servicos") {
			header("Authorization", "Bearer ${login("admin@teste.dev", "admin1234")}")
			contentType = MediaType.APPLICATION_JSON
			content = novoServico
		}.andExpect { status { isCreated() } }

		agendar(horario(10), profissional = outroProfissionalId).andExpect { status { isCreated() } }
		val idDoOutro = jdbc.queryForObject("select id from agendamento", Long::class.java)
		mvc.patch("/api/agendamentos/$idDoOutro/status") {
			header("Authorization", "Bearer $carlos")
			contentType = MediaType.APPLICATION_JSON
			content = """{"status":"CANCELADO"}"""
		}.andExpect { status { isForbidden() } }
	}

	@Test
	fun `bloqueio tira os horarios e nao pode cobrir agendamento confirmado`() {
		val admin = login("admin@teste.dev", "admin1234")
		fun bloquear(de: Instant, ate: Instant) = mvc.post("/api/bloqueios") {
			header("Authorization", "Bearer $admin")
			contentType = MediaType.APPLICATION_JSON
			content = """{"profissionalId":$profissionalId,"inicio":"$de","fim":"$ate","motivo":"Dentista"}"""
		}

		bloquear(horario(13), horario(15)).andExpect { status { isCreated() } }
		val livres = horariosLivres()
		assertFalse(horario(13).toString() in livres)
		assertFalse(horario(14, 30).toString() in livres)
		assertTrue(horario(15).toString() in livres)

		agendar(horario(16)).andExpect { status { isCreated() } }
		bloquear(horario(16), horario(17)).andExpect { status { isConflict() } }
	}
}
