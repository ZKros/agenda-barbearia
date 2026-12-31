package dev.zkros.agenda.config

import org.springframework.boot.context.properties.ConfigurationProperties
import java.time.Duration
import java.time.ZoneId

@ConfigurationProperties("agenda")
data class AgendaProperties(
	val estabelecimento: Estabelecimento,
	val fuso: String,
	val passoMinutos: Long,
	val antecedenciaMinimaMinutos: Long,
	val diasMaximos: Long,
	val cancelamentoAteMinutosAntes: Long,
	val agendamentosFuturosPorTelefone: Int,
	val jwt: Jwt,
	val cors: Cors,
	val adminInicial: AdminInicial,
	val limiteRequisicoes: LimiteRequisicoes,
) {
	val zona: ZoneId = ZoneId.of(fuso)
	val passo: Duration = Duration.ofMinutes(passoMinutos)
	val antecedenciaMinima: Duration = Duration.ofMinutes(antecedenciaMinimaMinutos)
	val prazoCancelamento: Duration = Duration.ofMinutes(cancelamentoAteMinutosAntes)

	init {
		require(passoMinutos in 5..60) { "agenda.passo-minutos deve estar entre 5 e 60" }
	}

	data class Estabelecimento(val nome: String, val endereco: String, val telefone: String)

	data class Jwt(val segredo: String, val validadeHoras: Long) {
		init {
			// Falha ao subir em vez de rodar com uma chave fraca ou vazia.
			require(segredo.length >= 32) {
				"Defina JWT_SECRET com pelo menos 32 caracteres (ex.: openssl rand -base64 48)"
			}
		}
	}

	data class Cors(val origens: List<String>)

	data class AdminInicial(val nome: String, val email: String?, val senha: String?)

	data class LimiteRequisicoes(val porMinuto: Int)
}
