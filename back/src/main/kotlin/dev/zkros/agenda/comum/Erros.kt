package dev.zkros.agenda.comum

import jakarta.servlet.http.HttpServletRequest
import org.slf4j.LoggerFactory
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.security.access.AccessDeniedException
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.HttpStatusCode
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.context.request.WebRequest
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler

/** 404: o recurso não existe (ou não está ativo). */
class NaoEncontradoException(mensagem: String) : RuntimeException(mensagem)

/** 409: o pedido conflita com o estado atual, como um horário que acabou de ser ocupado. */
class ConflitoException(mensagem: String) : RuntimeException(mensagem)

/** 422: o pedido é válido no formato, mas fere uma regra do negócio. */
class RegraDeNegocioException(mensagem: String) : RuntimeException(mensagem)

/** 401: e-mail ou senha errados. */
class CredenciaisInvalidasException : RuntimeException("E-mail ou senha inválidos")

/** 403: o usuário está logado, mas não pode mexer nesse recurso. */
class AcessoNegadoException(mensagem: String = "Você não tem permissão para esta ação") : RuntimeException(mensagem)

/**
 * Todas as respostas de erro seguem o formato Problem Details (RFC 9457),
 * com a mensagem para o usuário no campo `detail`.
 */
@RestControllerAdvice
class ManipuladorDeErros : ResponseEntityExceptionHandler() {
	private val log = LoggerFactory.getLogger(javaClass)

	@ExceptionHandler
	fun naoEncontrado(e: NaoEncontradoException) = problema(HttpStatus.NOT_FOUND, e.message)

	@ExceptionHandler
	fun conflito(e: ConflitoException) = problema(HttpStatus.CONFLICT, e.message)

	@ExceptionHandler
	fun regra(e: RegraDeNegocioException) = problema(HttpStatus.UNPROCESSABLE_CONTENT, e.message)

	@ExceptionHandler
	fun credenciais(e: CredenciaisInvalidasException, request: HttpServletRequest): ResponseEntity<ProblemDetail> {
		RegistroDeSeguranca.evento("credenciais-invalidas", request)
		return problema(HttpStatus.UNAUTHORIZED, e.message)
	}

	@ExceptionHandler
	fun acessoNegado(e: AcessoNegadoException, request: HttpServletRequest): ResponseEntity<ProblemDetail> {
		RegistroDeSeguranca.evento("acesso-negado", request)
		return problema(HttpStatus.FORBIDDEN, e.message)
	}

	/** Vem do `@PreAuthorize`: sem este handler, o handler genérico abaixo transformaria em 500. */
	@ExceptionHandler
	fun acessoNegadoSpring(e: AccessDeniedException, request: HttpServletRequest): ResponseEntity<ProblemDetail> {
		RegistroDeSeguranca.evento("acesso-negado", request)
		return problema(HttpStatus.FORBIDDEN, "Você não tem permissão para esta ação")
	}

	@ExceptionHandler
	fun integridade(e: DataIntegrityViolationException) =
		problema(HttpStatus.CONFLICT, "A operação conflita com dados já cadastrados")

	@ExceptionHandler
	fun inesperado(e: Exception): ResponseEntity<ProblemDetail> {
		// Detalhes internos ficam só no log, nunca na resposta.
		log.error("Erro não tratado", e)
		return problema(HttpStatus.INTERNAL_SERVER_ERROR, "Erro inesperado. Tente novamente em instantes.")
	}

	override fun handleMethodArgumentNotValid(
		ex: MethodArgumentNotValidException,
		headers: HttpHeaders,
		status: HttpStatusCode,
		request: WebRequest,
	): ResponseEntity<Any>? {
		val erros = ex.bindingResult.fieldErrors.associate { it.field to (it.defaultMessage ?: "inválido") }
		val corpo = ProblemDetail.forStatusAndDetail(
			HttpStatus.BAD_REQUEST,
			erros.entries.joinToString("; ") { "${it.key}: ${it.value}" },
		)
		corpo.title = "Dados inválidos"
		corpo.setProperty("erros", erros)
		return ResponseEntity.badRequest().body(corpo)
	}

	private fun problema(status: HttpStatus, mensagem: String?): ResponseEntity<ProblemDetail> =
		ResponseEntity.status(status).body(ProblemDetail.forStatusAndDetail(status, mensagem ?: status.reasonPhrase))
}
