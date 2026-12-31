package dev.zkros.agenda.auth

import jakarta.validation.Valid
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/auth")
class AuthController(private val sessao: SessaoService) {

	@PostMapping("/login")
	fun login(@Valid @RequestBody input: LoginInput) = sessao.login(input)

	@GetMapping("/me")
	fun me(@AuthenticationPrincipal jwt: Jwt) = sessao.eu(jwt)
}
