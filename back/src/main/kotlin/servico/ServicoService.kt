package dev.zkros.agenda.servico

import dev.zkros.agenda.comum.NaoEncontradoException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ServicoService(private val servicos: ServicoRepository) {

	@Transactional(readOnly = true)
	fun listar(somenteAtivos: Boolean): List<ServicoDto> =
		(if (somenteAtivos) servicos.findAllByAtivoTrueOrderByNome() else servicos.findAllByOrderByNome()).map(ServicoDto::de)

	@Transactional
	fun criar(input: ServicoInput): ServicoDto =
		ServicoDto.de(
			servicos.save(
				Servico(input.nome.trim(), input.descricao?.trim()?.ifBlank { null }, input.duracaoMinutos, input.precoCentavos, input.ativo),
			),
		)

	@Transactional
	fun atualizar(id: Long, input: ServicoInput): ServicoDto {
		val servico = buscar(id)
		servico.nome = input.nome.trim()
		servico.descricao = input.descricao?.trim()?.ifBlank { null }
		servico.duracaoMinutos = input.duracaoMinutos
		servico.precoCentavos = input.precoCentavos
		servico.ativo = input.ativo
		return ServicoDto.de(servico)
	}

	/** Não apaga de verdade: agendamentos antigos continuam apontando para o serviço. */
	@Transactional
	fun desativar(id: Long) {
		buscar(id).ativo = false
	}

	fun buscar(id: Long): Servico = servicos.findById(id).orElseThrow { NaoEncontradoException("Serviço não encontrado") }
}
