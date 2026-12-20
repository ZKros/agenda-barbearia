package dev.zkros.agenda.comum

object Telefone {
	/** Guarda só os dígitos: "(27) 99999-0000" e "27999990000" viram o mesmo telefone. */
	fun normalizar(texto: String): String {
		val digitos = texto.filter(Char::isDigit)
		if (digitos.length !in 10..11) {
			throw RegraDeNegocioException("Informe o telefone com DDD, ex.: (27) 99999-0000")
		}
		return digitos
	}
}
