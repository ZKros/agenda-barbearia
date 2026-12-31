package dev.zkros.agenda.auth

import dev.zkros.agenda.config.AgendaProperties
import dev.zkros.agenda.usuario.Usuario
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import org.springframework.stereotype.Service
import java.time.Clock
import java.time.Duration

@Service
class TokenService(
	private val encoder: JwtEncoder,
	private val props: AgendaProperties,
	private val clock: Clock,
) {
	fun gerar(usuario: Usuario): String {
		val agora = clock.instant()
		val claims = JwtClaimsSet.builder()
			.issuer(EMISSOR)
			.subject(usuario.id.toString())
			.issuedAt(agora)
			.expiresAt(agora.plus(Duration.ofHours(props.jwt.validadeHoras)))
			.claim(CLAIM_PAPEL, usuario.papel.name)
			.build()
		val cabecalho = JwsHeader.with(MacAlgorithm.HS256).build()
		return encoder.encode(JwtEncoderParameters.from(cabecalho, claims)).tokenValue
	}

	companion object {
		const val EMISSOR = "agenda-api"
		const val CLAIM_PAPEL = "papel"
	}
}
