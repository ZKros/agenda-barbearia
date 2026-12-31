package dev.zkros.agenda.auth

import dev.zkros.agenda.comum.RegistroDeSeguranca
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.web.filter.OncePerRequestFilter
import java.time.Clock
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * Limita tentativas de login e criação de agendamentos por IP (janela fixa de 1 minuto).
 * Evita força bruta de senha e alguém lotando a agenda com reservas falsas.
 *
 * Fica em memória: basta para uma instância. Com várias instâncias, o contador iria para o Redis.
 */
class LimiteDeRequisicoesFilter(
	private val porMinuto: Int,
	private val clock: Clock,
) : OncePerRequestFilter() {

	private class Janela(val minuto: Long) {
		val contador = AtomicInteger()
	}

	private val janelas = ConcurrentHashMap<String, Janela>()

	override fun shouldNotFilter(request: HttpServletRequest): Boolean =
		request.method != "POST" || request.requestURI !in ROTAS_LIMITADAS

	override fun doFilterInternal(request: HttpServletRequest, response: HttpServletResponse, chain: FilterChain) {
		val minuto = clock.millis() / 60_000
		if (janelas.size > 10_000) janelas.values.removeIf { it.minuto != minuto }

		val chave = "${request.remoteAddr}|${request.requestURI}"
		val janela = janelas.compute(chave) { _, atual -> if (atual?.minuto == minuto) atual else Janela(minuto) }!!

		val tentativas = janela.contador.incrementAndGet()
		if (tentativas > porMinuto) {
			// Registra só a primeira recusa de cada janela, para um ataque não inundar o log.
			if (tentativas == porMinuto + 1) RegistroDeSeguranca.evento("limite-de-requisicoes", request)
			response.status = HttpStatus.TOO_MANY_REQUESTS.value()
			response.contentType = MediaType.APPLICATION_PROBLEM_JSON_VALUE
			response.characterEncoding = "UTF-8"
			response.writer.write(
				"""{"status":429,"title":"Too Many Requests","detail":"Muitas tentativas. Aguarde um minuto e tente de novo."}""",
			)
			return
		}
		chain.doFilter(request, response)
	}

	private companion object {
		val ROTAS_LIMITADAS = setOf("/api/auth/login", "/api/publico/agendamentos")
	}
}
