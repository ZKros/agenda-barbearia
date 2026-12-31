# Agenda online para barbearias e salões

O cliente escolhe o serviço, o profissional e um horário livre, sem precisar de conta. A equipe acompanha a agenda do dia, marca atendimentos e faltas, cadastra folgas e gerencia serviços e profissionais.

**API em Kotlin + Spring Boot 4 · PostgreSQL · front em React 19 + TypeScript + Tailwind 4**

> **Demo: https://zkros.github.io/agenda-barbearia/**: roda inteira no navegador, com dados fictícios.
> Para a área da equipe, use `admin@demo.dev` / `admin123` ou `carlos@demo.dev` / `carlos123` (profissional).

| Agenda da equipe | Agendamento pelo cliente |
| --- | --- |
| ![Agenda do dia em grade, uma coluna por profissional](docs/agenda.png) | ![Escolha de dia e horário no agendamento](docs/agendamento.png) |

## O que dá para fazer

**Cliente (sem login)**
- Escolher serviço → profissional → dia → horário, vendo só os horários que de fato cabem
- Receber um link do agendamento para consultar, adicionar ao Google Agenda ou cancelar (até 2h antes)
- Ver os próximos agendamentos feitos naquele navegador

**Equipe**
- Agenda do dia em grade, com uma coluna por profissional, almoço e folgas destacados, linha do "agora" e resumo do faturamento
- Marcar atendimento como concluído, falta ou cancelado; chamar o cliente no WhatsApp
- Folgas e bloqueios (férias, consulta médica), que somem do site na hora
- Serviços (duração e preço) e profissionais (serviços que fazem e expediente semanal com intervalos)
- Dois papéis: **administrador** vê tudo; **profissional** vê e altera só a própria agenda

## Decisões técnicas

| Problema | Solução |
| --- | --- |
| Dois clientes clicando no mesmo horário ao mesmo tempo | `SELECT ... FOR UPDATE` na linha do profissional serializa os agendamentos dele. Por trás, uma **constraint de exclusão** do PostgreSQL (`EXCLUDE USING gist` com `tstzrange`) impede sobreposição mesmo se algo escapar da aplicação. As duas coisas são testadas: 8 threads disputando o mesmo horário resultam em exatamente 1 agendamento. |
| Horário que estava livre quando a tela abriu e não está mais | A API recalcula os horários livres no momento de gravar; o front recebe 409, avisa e recarrega a lista. |
| Fuso horário | Tudo gravado como `timestamptz` (UTC). O expediente é definido em hora local do estabelecimento (`America/Sao_Paulo`, configurável), e o front exibe sempre nesse fuso, não no do navegador. |
| Regra central testável | `CalculadoraDeHorarios` é uma função pura (expediente, ocupados, duração, passo, antecedência → horários livres), sem Spring nem banco, coberta por testes de unidade. |
| Preço que muda depois | O agendamento guarda o preço do momento em que foi feito. |
| Abuso | Limite de requisições por IP no login e na criação de agendamentos, e no máximo 3 agendamentos futuros por telefone. |
| Senhas e tokens | BCrypt; JWT HS256 com emissor validado e segredo obrigatório de 32+ caracteres (a API não sobe sem ele). O login leva o mesmo tempo com e-mail existente ou não. Usuário desativado perde o acesso na hora, mesmo com token válido. |
| Erros | Todas as respostas de erro seguem o Problem Details (RFC 9457), com a mensagem em português no campo `detail`. |

O checklist completo de segurança (27 itens, com o que é testado) está em [SECURITY.md](SECURITY.md).

## Estrutura

```
back/    Spring Boot 4 + Kotlin, Gradle, Flyway, Spring Security (JWT), springdoc
front/   React 19 + Vite + Tailwind 4 + TanStack Query
docs/    imagens do README
compose.yaml   PostgreSQL + API
```

A API é organizada por assunto (`agendamento`, `profissional`, `servico`, `bloqueio`, `auth`), cada um com entidade, repositório, serviço, DTOs e controller em arquivos próprios. As pastas começam no assunto: a [convenção do Kotlin](https://kotlinlang.org/docs/coding-conventions.html#directory-structure) recomenda omitir a parte comum do pacote (`dev.zkros.agenda`).

## Rodando localmente

Requisitos: **JDK 25** e **Node 22+**. Docker é opcional.

```bash
# API com PostgreSQL embutido (sem Docker) e dados de demonstração, em http://localhost:8090
cd back
./gradlew bootTestRun

# Em outro terminal: front ligado nessa API, em http://127.0.0.1:5173
npm install
npm run dev:web:api
```

- Documentação interativa da API (Swagger, ligada só em desenvolvimento): http://localhost:8090/swagger-ui.html
- Só o front, sem API (modo demonstração): `npm run dev:web`
- Com Docker: `docker compose up --build` sobe PostgreSQL + API (veja as variáveis no `compose.yaml`)

## Testes

```bash
cd back && ./gradlew test   # unidade + integração com PostgreSQL real (embutido)
npm test                        # regras de horário e fuso do front
npm run typecheck
```

Os testes de integração sobem um PostgreSQL de verdade dentro do processo, então cobrem a constraint de exclusão, as migrations do Flyway e o `FOR UPDATE`, coisas que um H2 não reproduziria.

## Configuração (variáveis de ambiente da API)

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD` | Conexão JDBC com o PostgreSQL |
| `JWT_SECRET` | Obrigatória, 32+ caracteres (`openssl rand -base64 48`) |
| `ADMIN_EMAIL`, `ADMIN_SENHA` | Cria o primeiro administrador se ainda não houver um |
| `CORS_ORIGINS` | Endereços do front, separados por vírgula |
| `ESTABELECIMENTO_NOME`, `ESTABELECIMENTO_ENDERECO`, `ESTABELECIMENTO_TELEFONE` | Dados exibidos para o cliente |
| `PORT` | Porta HTTP (padrão 8090) |
| `SWAGGER_ENABLED` | `true` liga a documentação interativa (desligada por padrão) |

Antecedência mínima, prazo de cancelamento, intervalo entre horários e limite por telefone ficam em `back/src/main/resources/application.yml`.
