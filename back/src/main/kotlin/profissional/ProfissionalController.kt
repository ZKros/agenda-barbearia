package dev.zkros.agenda.profissional

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/profissionais")
class ProfissionalController(private val service: ProfissionalService) {

	@GetMapping
	fun listar() = service.listar()

	@GetMapping("/{id}")
	fun detalhe(@PathVariable id: Long) = service.detalhe(id)

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasRole('ADMIN')")
	fun criar(@Valid @RequestBody input: ProfissionalInput) = service.criar(input)

	@PutMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	fun atualizar(@PathVariable id: Long, @Valid @RequestBody input: ProfissionalInput) = service.atualizar(id, input)

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	fun desativar(@PathVariable id: Long) = service.desativar(id)
}
