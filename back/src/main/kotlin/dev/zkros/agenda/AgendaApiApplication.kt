package dev.zkros.agenda

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.context.properties.ConfigurationPropertiesScan
import org.springframework.boot.runApplication
import org.springframework.context.annotation.Bean
import java.time.Clock

@SpringBootApplication
@ConfigurationPropertiesScan
class AgendaApiApplication {
	/** Relógio injetável: as regras de horário não chamam `Instant.now()` direto, o que facilita testar. */
	@Bean
	fun clock(): Clock = Clock.systemUTC()
}

fun main(args: Array<String>) {
	runApplication<AgendaApiApplication>(*args)
}
