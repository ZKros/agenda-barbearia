package dev.zkros.agenda.profissional

import dev.zkros.agenda.comum.ConflitoException
import dev.zkros.agenda.comum.NaoEncontradoException
import dev.zkros.agenda.comum.RegraDeNegocioException
import dev.zkros.agenda.servico.ServicoRepository
import dev.zkros.agenda.usuario.Papel
import dev.zkros.agenda.usuario.Usuario
import dev.zkros.agenda.usuario.UsuarioRepository
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ProfissionalService(
	private val profissionais: ProfissionalRepository,
	private val servicos: ServicoRepository,
	private val usuarios: UsuarioRepository,
	private val senhas: PasswordEncoder,
) {
	@Transactional(readOnly = true)
	fun listar(): List<ProfissionalDto> = profissionais.findAllByOrderByNome().map(ProfissionalDto::de)

	@Transactional(readOnly = true)
	fun detalhe(id: Long): ProfissionalDto = ProfissionalDto.de(buscar(id))

	@Transactional
	fun criar(input: ProfissionalInput): ProfissionalDto {
		val profissional = Profissional(input.nome.trim(), ativo = input.ativo)
		aplicar(profissional, input)
		return ProfissionalDto.de(profissionais.save(profissional))
	}

	@Transactional
	fun atualizar(id: Long, input: ProfissionalInput): ProfissionalDto {
		val profissional = buscar(id)
		profissional.nome = input.nome.trim()
		profissional.ativo = input.ativo
		aplicar(profissional, input)
		return ProfissionalDto.de(profissional)
	}

	/** Desativa em vez de apagar: o histórico de agendamentos continua íntegro. */
	@Transactional
	fun desativar(id: Long) {
		val profissional = buscar(id)
		profissional.ativo = false
		profissional.usuario?.ativo = false
	}

	private fun aplicar(profissional: Profissional, input: ProfissionalInput) {
		val encontrados = servicos.findAllById(input.servicoIds)
		if (encontrados.size != input.servicoIds.size) throw NaoEncontradoException("Algum serviço informado não existe")
		profissional.servicos.clear()
		profissional.servicos.addAll(encontrados)

		validarHorarios(input.horarios)
		profissional.horarios.clear()
		profissional.horarios.addAll(input.horarios.map { HorarioTrabalho(it.diaSemana, it.inicio, it.fim) })

		aplicarAcesso(profissional, input)
	}

	private fun validarHorarios(horarios: List<HorarioDto>) {
		horarios.forEach {
			if (!it.inicio.isBefore(it.fim)) throw RegraDeNegocioException("O fim do expediente deve ser depois do início")
		}
		horarios.groupBy { it.diaSemana }.values.forEach { doDia ->
			doDia.sortedBy { it.inicio }.zipWithNext().forEach { (a, b) ->
				if (b.inicio.isBefore(a.fim)) throw RegraDeNegocioException("Há intervalos de trabalho sobrepostos no mesmo dia")
			}
		}
	}

	private fun aplicarAcesso(profissional: Profissional, input: ProfissionalInput) {
		val email = input.email?.trim()?.lowercase()?.ifBlank { null } ?: return
		val usuario = profissional.usuario
		if (usuario == null) {
			val senha = input.senha ?: throw RegraDeNegocioException("Informe uma senha para criar o acesso do profissional")
			if (usuarios.existsByEmail(email)) throw ConflitoException("Já existe um usuário com esse e-mail")
			profissional.usuario = usuarios.save(Usuario(profissional.nome, email, senhas.encode(senha)!!, Papel.PROFISSIONAL))
			return
		}
		if (usuario.email != email) {
			if (usuarios.existsByEmail(email)) throw ConflitoException("Já existe um usuário com esse e-mail")
			usuario.email = email
		}
		usuario.nome = profissional.nome
		usuario.ativo = profissional.ativo
		input.senha?.let { usuario.senhaHash = senhas.encode(it)!! }
	}

	private fun buscar(id: Long): Profissional =
		profissionais.findById(id).orElseThrow { NaoEncontradoException("Profissional não encontrado") }
}
