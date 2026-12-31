package dev.zkros.agenda.auth

import dev.zkros.agenda.usuario.Papel
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class LoginInput(
	@field:NotBlank @field:Size(max = 160) val email: String,
	@field:NotBlank @field:Size(max = 100) val senha: String,
)

data class UsuarioDto(
	val id: Long,
	val nome: String,
	val email: String,
	val papel: Papel,
	/** Preenchido quando o usuário é um profissional: é a agenda que ele vê. */
	val profissionalId: Long?,
)

data class LoginResposta(val token: String, val usuario: UsuarioDto)
