package dev.zkros.agenda.auth

import dev.zkros.agenda.usuario.Papel

/** Quem está fazendo a requisição, já conferido no banco (usuário desativado perde o acesso na hora). */
data class UsuarioAtual(val id: Long, val papel: Papel, val profissionalId: Long?) {
	val admin get() = papel == Papel.ADMIN
}
