package dev.zkros.agenda

import org.springframework.boot.fromApplication
import org.springframework.boot.with

/**
 * Sobe a API para desenvolvimento com PostgreSQL embutido e dados de demonstração:
 *
 *     ./gradlew bootTestRun
 */
fun main(args: Array<String>) {
	fromApplication<AgendaApiApplication>()
		.with(BancoEmbutidoDev::class)
		.withAdditionalProfiles("dev", "demo")
		.run(*args)
}
