package dev.zkros.agenda

import com.nimbusds.jose.jwk.source.ImmutableSecret
import com.nimbusds.jose.proc.SecurityContext
import dev.zkros.agenda.auth.TokenService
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
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.time.Duration
import java.time.Instant
import javax.crypto.spec.SecretKeySpec
import kotlin.test.Test

/** Testa as proteções em si: um teste que falha aqui é uma brecha, não um detalhe. */
@SpringBootTest(properties = ["agenda.limite-requisicoes.por-minuto=3"])
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(BancoEmbutidoTeste::class)
class ProtecoesDeSegurancaTest {
	@Autowired lateinit var mvc: MockMvc
	@Autowired lateinit var jdbc: JdbcTemplate
	@Autowired lateinit var usuarios: UsuarioRepository
	@Autowired lateinit var senhas: PasswordEncoder
	@Autowired lateinit var encoder: JwtEncoder

	private lateinit var admin: Usuario

	@BeforeEach
	fun preparar() {
		jdbc.execute("TRUNCATE agendamento, bloqueio, horario_trabalho, profissional_servico, profissional, servico, usuario RESTART IDENTITY CASCADE")
		admin = usuarios.save(Usuario("Admin", "admin@teste.dev", senhas.encode("admin1234")!!, Papel.ADMIN))
	}

	private fun token(
		chave: JwtEncoder = encoder,
		emissor: String = TokenService.EMISSOR,
		expiraEm: Instant = Instant.now().plus(Duration.ofHours(1)),
	): String {
		val claims = JwtClaimsSet.builder()
			.issuer(emissor)
			.subject(admin.id.toString())
			.issuedAt(expiraEm.minus(Duration.ofHours(2)))
			.expiresAt(expiraEm)
			.claim(TokenService.CLAIM_PAPEL, "ADMIN")
			.build()
		return chave.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).tokenValue
	}

	@Test
	fun `respostas da API trazem os cabecalhos de seguranca`() {
		mvc.get("/api/publico/servicos").andExpect {
			status { isOk() }
			header { string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'") }
			header { string("X-Content-Type-Options", "nosniff") }
			header { string("X-Frame-Options", "DENY") }
			header { string("Referrer-Policy", "no-referrer") }
		}
	}

	@Test
	fun `token valido entra, mas adulterado, expirado ou de outro emissor nao`() {
		mvc.get("/api/servicos") { header("Authorization", "Bearer ${token()}") }.andExpect { status { isOk() } }

		val outraChave = NimbusJwtEncoder(
			ImmutableSecret<SecurityContext>(SecretKeySpec("uma-chave-que-o-servidor-nao-conhece-1234".toByteArray(), "HmacSHA256")),
		)
		listOf(
			token(chave = outraChave),
			token(expiraEm = Instant.now().minusSeconds(60)),
			token(emissor = "outro-sistema"),
			token().dropLast(3) + "abc",
		).forEach { invalido ->
			mvc.get("/api/servicos") { header("Authorization", "Bearer $invalido") }.andExpect { status { isUnauthorized() } }
		}
	}

	@Test
	fun `usuario desativado perde o acesso mesmo com token ainda valido`() {
		val valido = token()
		mvc.get("/api/auth/me") { header("Authorization", "Bearer $valido") }.andExpect { status { isOk() } }

		admin.ativo = false
		usuarios.save(admin)

		mvc.get("/api/auth/me") { header("Authorization", "Bearer $valido") }.andExpect { status { isUnauthorized() } }
	}

	@Test
	fun `limite de requisicoes por IP barra rajadas na criacao de agendamentos`() {
		repeat(3) {
			mvc.post("/api/publico/agendamentos") {
				contentType = MediaType.APPLICATION_JSON
				content = "{}"
			}.andExpect { status { isBadRequest() } }
		}
		mvc.post("/api/publico/agendamentos") {
			contentType = MediaType.APPLICATION_JSON
			content = "{}"
		}.andExpect {
			status { isTooManyRequests() }
			jsonPath("$.detail") { exists() }
		}
	}

	@Test
	fun `documentacao Swagger fica desligada fora do ambiente de desenvolvimento`() {
		mvc.get("/v3/api-docs").andExpect { status { isNotFound() } }
	}
}
