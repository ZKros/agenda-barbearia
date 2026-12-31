package dev.zkros.agenda.usuario

enum class Papel {
	/** Dono ou gerente: cadastra serviços e profissionais e vê a agenda de todos. */
	ADMIN,

	/** Barbeiro ou cabeleireiro: vê e atualiza só a própria agenda. */
	PROFISSIONAL,
}
