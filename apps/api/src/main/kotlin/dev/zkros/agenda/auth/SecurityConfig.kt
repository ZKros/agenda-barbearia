package dev.zkros.agenda.auth

import com.nimbusds.jose.jwk.source.ImmutableSecret
import com.nimbusds.jose.proc.SecurityContext
import dev.zkros.agenda.config.AgendaProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.annotation.web.invoke
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.crypto.factory.PasswordEncoderFactories
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtValidators
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter
import org.springframework.security.web.SecurityFilterChain
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource
import java.time.Clock
import javax.crypto.SecretKey
import javax.crypto.spec.SecretKeySpec

@Configuration
@EnableMethodSecurity
class SecurityConfig(private val props: AgendaProperties) {

	@Bean
	fun filtros(http: HttpSecurity, clock: Clock): SecurityFilterChain {
		http {
			cors { }
			// API sem sessão nem cookie: o token vai no cabeçalho Authorization, então CSRF não se aplica.
			csrf { disable() }
			sessionManagement { sessionCreationPolicy = SessionCreationPolicy.STATELESS }
			authorizeHttpRequests {
				authorize("/api/publico/**", permitAll)
				authorize(HttpMethod.POST, "/api/auth/login", permitAll)
				authorize("/actuator/health", permitAll)
				authorize("/swagger-ui.html", permitAll)
				authorize("/swagger-ui/**", permitAll)
				authorize("/v3/api-docs/**", permitAll)
				authorize("/error", permitAll)
				authorize("/api/**", authenticated)
				authorize(anyRequest, denyAll)
			}
			oauth2ResourceServer {
				jwt { jwtAuthenticationConverter = conversorDePapel() }
			}
			addFilterBefore<BearerTokenAuthenticationFilter>(
				LimiteDeRequisicoesFilter(props.limiteRequisicoes.porMinuto, clock),
			)
		}
		return http.build()
	}

	/** O claim `papel` do token vira a autoridade ROLE_ADMIN ou ROLE_PROFISSIONAL. */
	private fun conversorDePapel() = JwtAuthenticationConverter().apply {
		setJwtGrantedAuthoritiesConverter(
			JwtGrantedAuthoritiesConverter().apply {
				setAuthoritiesClaimName(TokenService.CLAIM_PAPEL)
				setAuthorityPrefix("ROLE_")
			},
		)
	}

	@Bean
	fun chaveJwt(): SecretKey = SecretKeySpec(props.jwt.segredo.toByteArray(), "HmacSHA256")

	@Bean
	fun jwtDecoder(chave: SecretKey): JwtDecoder =
		NimbusJwtDecoder.withSecretKey(chave).macAlgorithm(MacAlgorithm.HS256).build().apply {
			setJwtValidator(JwtValidators.createDefaultWithIssuer(TokenService.EMISSOR))
		}

	@Bean
	fun jwtEncoder(chave: SecretKey): JwtEncoder = NimbusJwtEncoder(ImmutableSecret<SecurityContext>(chave))

	@Bean
	fun passwordEncoder(): PasswordEncoder = PasswordEncoderFactories.createDelegatingPasswordEncoder()

	@Bean
	fun corsConfigurationSource(): CorsConfigurationSource {
		val config = CorsConfiguration().apply {
			allowedOrigins = props.cors.origens
			allowedMethods = listOf("GET", "POST", "PUT", "PATCH", "DELETE")
			allowedHeaders = listOf("Authorization", "Content-Type")
			maxAge = 3600
		}
		return UrlBasedCorsConfigurationSource().apply { registerCorsConfiguration("/api/**", config) }
	}
}
