package dev.zkros.agenda.bloqueio

import dev.zkros.agenda.auth.SessaoService
import jakarta.validation.Valid
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate

@RestController
@RequestMapping("/api/bloqueios")
class BloqueioController(private val service: BloqueioService, private val sessao: SessaoService) {

	@GetMapping
	fun listar(
		@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) de: LocalDate,
		@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) ate: LocalDate,
		@RequestParam(required = false) profissionalId: Long?,
		@AuthenticationPrincipal jwt: Jwt,
	) = service.listar(de, ate, profissionalId, sessao.atual(jwt))

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	fun criar(@Valid @RequestBody input: BloqueioInput, @AuthenticationPrincipal jwt: Jwt) =
		service.criar(input, sessao.atual(jwt))

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	fun remover(@PathVariable id: Long, @AuthenticationPrincipal jwt: Jwt) = service.remover(id, sessao.atual(jwt))
}
