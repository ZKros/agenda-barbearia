package dev.zkros.agenda.comum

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
