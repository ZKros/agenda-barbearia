-- Necessária para a constraint de exclusão que impede dois agendamentos no mesmo horário.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE usuario (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome       VARCHAR(100) NOT NULL,
    email      VARCHAR(160) NOT NULL UNIQUE,
    senha_hash VARCHAR(100) NOT NULL,
    papel      VARCHAR(20)  NOT NULL CHECK (papel IN ('ADMIN', 'PROFISSIONAL')),
    ativo      BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE servico (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome            VARCHAR(100) NOT NULL,
    descricao       VARCHAR(300),
    duracao_minutos INT          NOT NULL CHECK (duracao_minutos BETWEEN 5 AND 480),
    preco_centavos  INT          NOT NULL CHECK (preco_centavos >= 0),
    ativo           BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE profissional (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome       VARCHAR(100) NOT NULL,
    usuario_id BIGINT UNIQUE REFERENCES usuario (id),
    ativo      BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE profissional_servico (
    profissional_id BIGINT NOT NULL REFERENCES profissional (id) ON DELETE CASCADE,
    servico_id      BIGINT NOT NULL REFERENCES servico (id) ON DELETE CASCADE,
    PRIMARY KEY (profissional_id, servico_id)
);

-- Expediente semanal. Um dia pode ter mais de um intervalo (ex.: manhã e tarde, com almoço no meio).
-- dia_semana segue a ISO-8601: 1 = segunda ... 7 = domingo. Horários no fuso do estabelecimento.
CREATE TABLE horario_trabalho (
    profissional_id BIGINT   NOT NULL REFERENCES profissional (id) ON DELETE CASCADE,
    dia_semana      INT      NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
    inicio          TIME     NOT NULL,
    fim             TIME     NOT NULL,
    CHECK (inicio < fim)
);
CREATE INDEX horario_trabalho_profissional_idx ON horario_trabalho (profissional_id);

-- Folgas, férias, consultas médicas: períodos em que o profissional não atende.
CREATE TABLE bloqueio (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    profissional_id BIGINT      NOT NULL REFERENCES profissional (id) ON DELETE CASCADE,
    inicio          TIMESTAMPTZ NOT NULL,
    fim             TIMESTAMPTZ NOT NULL,
    motivo          VARCHAR(200),
    CHECK (inicio < fim)
);
CREATE INDEX bloqueio_profissional_periodo_idx ON bloqueio (profissional_id, inicio);

CREATE TABLE agendamento (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- Identificador público (link de consulta/cancelamento do cliente). Não dá para adivinhar.
    codigo           UUID         NOT NULL UNIQUE,
    profissional_id  BIGINT       NOT NULL REFERENCES profissional (id),
    servico_id       BIGINT       NOT NULL REFERENCES servico (id),
    cliente_nome     VARCHAR(100) NOT NULL,
    cliente_telefone VARCHAR(11)  NOT NULL,
    cliente_email    VARCHAR(160),
    inicio           TIMESTAMPTZ  NOT NULL,
    fim              TIMESTAMPTZ  NOT NULL,
    -- Preço no momento do agendamento: mudar o preço do serviço depois não altera o que foi combinado.
    preco_centavos   INT          NOT NULL CHECK (preco_centavos >= 0),
    status           VARCHAR(20)  NOT NULL CHECK (status IN ('CONFIRMADO', 'CONCLUIDO', 'CANCELADO', 'FALTOU')),
    criado_em        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (inicio < fim),
    -- Última linha de defesa contra agendamento duplo: mesmo que duas requisições passem
    -- pela aplicação ao mesmo tempo, o banco recusa horários sobrepostos do mesmo profissional.
    CONSTRAINT agendamento_sem_sobreposicao
        EXCLUDE USING gist (profissional_id WITH =, tstzrange(inicio, fim) WITH &&)
        WHERE (status <> 'CANCELADO')
);
CREATE INDEX agendamento_inicio_idx ON agendamento (inicio);
CREATE INDEX agendamento_telefone_idx ON agendamento (cliente_telefone, inicio);
