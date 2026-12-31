package dev.zkros.agenda.comum

import jakarta.servlet.http.HttpServletRequest
import org.slf4j.LoggerFactory

/**
 * Eventos suspeitos num log próprio ("seguranca"), fácil de filtrar ou mandar para um alerta.
 * Registra IP, método e rota; nunca e-mail, senha ou token.
 */
object RegistroDeSeguranca {
	private val log = LoggerFactory.getLogger("seguranca")

	fun evento(tipo: String, request: HttpServletRequest) {
		log.warn("{} ip={} {} {}", tipo, request.remoteAddr, request.method, request.requestURI)
	}
}
