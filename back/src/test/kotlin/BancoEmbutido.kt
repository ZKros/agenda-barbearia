package dev.zkros.agenda

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.context.annotation.Bean
import java.nio.file.Path
import javax.sql.DataSource

/**
 * PostgreSQL real rodando dentro do processo (binários baixados pelo Gradle), sem Docker.
 * Nos testes, um banco limpo e temporário por execução.
 */
@TestConfiguration(proxyBeanMethods = false)
class BancoEmbutidoTeste {
	@Bean
	fun dataSource(): DataSource = postgres.postgresDatabase

	private companion object {
		// Um servidor só para todos os testes da execução.
		val postgres: EmbeddedPostgres by lazy { EmbeddedPostgres.builder().start() }
	}
}

/** Para desenvolvimento (`./gradlew bootTestRun`): os dados ficam em build/pg-dev e sobrevivem a reinícios. */
@TestConfiguration(proxyBeanMethods = false)
class BancoEmbutidoDev {
	@Bean(destroyMethod = "close")
	fun postgres(): EmbeddedPostgres =
		EmbeddedPostgres.builder()
			.setDataDirectory(Path.of("build", "pg-dev"))
			.setCleanDataDirectory(false)
			.setPort(54329)
			.start()

	@Bean
	fun dataSource(postgres: EmbeddedPostgres): DataSource = postgres.postgresDatabase
}
