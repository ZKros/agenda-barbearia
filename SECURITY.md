# Segurança

Encontrou uma vulnerabilidade? Não abra uma issue pública: use a aba **Security → Report a vulnerability** deste repositório.

## Checklist antes de publicar

Os itens seguem o [checklist comum aos meus projetos](https://github.com/ZKros/.github/blob/main/CHECKLIST-SEGURANCA.md). A cada push, o workflow `Segurança` confere se esta tabela responde a todos eles, procura segredos no histórico do git (gitleaks) e roda o `npm audit`.

Cada item abaixo foi conferido no código. Os marcados com 🧪 têm teste automatizado que falha se a proteção quebrar (`ProtecoesDeSegurancaTest` e `FluxoDeAgendamentoTest`).

| # | Item | Como está atendido |
| --- | --- | --- |
| 1 | Autenticação de verdade | JWT HS256 assinado pelo servidor, com emissor e expiração validados; usuário desativado perde o acesso na hora, mesmo com token válido. 🧪 |
| 2 | Chaves de API escondidas | Nenhuma chave no código nem no front. O segredo do JWT vem de `JWT_SECRET`. |
| 3 | Banco protegido | No `docker-compose`, o PostgreSQL só escuta em `127.0.0.1`. A API acessa só pelo usuário da aplicação. |
| 4 | HTTPS obrigatório | HSTS enviado pelo Spring Security em conexões HTTPS. Em produção, a API fica atrás de um proxy com TLS. A demo no GitHub Pages já é HTTPS. |
| 5 | Senhas com hash | BCrypt. O login leva o mesmo tempo com e-mail existente ou não, para não revelar quem tem conta. |
| 6 | Formulários validados no servidor | Bean Validation em todos os corpos (`@NotBlank`, `@Size`, `@Email`, limites de duração e preço). O telefone é normalizado e conferido no servidor. 🧪 |
| 7 | Proteção contra XSS | O React escapa todo conteúdo e o projeto não usa `dangerouslySetInnerHTML`. CSP no front (`script-src 'self'`) e na API (`default-src 'none'`). 🧪 |
| 8 | Monitoramento de atividade suspeita | Log `seguranca` com IP e rota para login recusado, token inválido, acesso negado e excesso de requisições, sem e-mail, senha nem token. 🧪 |
| 9 | Rotas de admin travadas | `@PreAuthorize("hasRole('ADMIN')")` em serviços e profissionais. O profissional só vê e altera a própria agenda, seja qual for o filtro enviado. 🧪 |
| 10 | Consultas parametrizadas | Só JPA/JPQL com parâmetros nomeados. Não há SQL montado com texto. |
| 11 | Variáveis de ambiente conferidas | A API não sobe sem `JWT_SECRET` com 32+ caracteres. `ADMIN_SENHA` precisa de 8+. |
| 12 | Rate limiting | Login e criação de agendamento limitados por IP por minuto. No máximo 3 agendamentos futuros por telefone. 🧪 |
| 13 | CORS restrito | Só as origens de `CORS_ORIGINS`, só nas rotas `/api/**`, com métodos e cabeçalhos explícitos. |
| 14 | Cabeçalhos de segurança | `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` e `Cache-Control: no-store`. 🧪 |
| 15 | Cookies de sessão protegidos | Não se aplica: não há cookie nem sessão. A API é stateless com token no cabeçalho. |
| 16 | Proteção CSRF | Não se aplica pelo mesmo motivo. Sem cookie, um site de terceiros não consegue agir em nome do usuário. |
| 17 | Link de redefinição de senha que expira | Não há redefinição por e-mail. Senhas de profissionais são trocadas pelo administrador. |
| 18 | Uploads com tipo e tamanho limitados | Não há upload. |
| 19 | Preços conferidos no servidor | O preço vem do banco, não do cliente, e fica gravado no agendamento. O cliente não consegue mudar o valor. |
| 20 | Debug desligado em produção | Respostas de erro sem mensagem interna nem stack trace (Problem Details). Swagger desligado por padrão (`SWAGGER_ENABLED`). Actuator expõe só `health`, sem detalhes. 🧪 |
| 21 | Dependências vulneráveis atualizadas | `npm audit` no CI. Dependabot com alertas e PRs automáticos de correção (npm, Gradle e Actions). As do Gradle chegam ao GitHub pelo workflow `dependencias.yml`. |
| 22 | Pacotes sem uso removidos | O front tem só 7 dependências de produção, todas em uso. |
| 23 | Busca por arquivos expostos | `.gitignore` cobre `.env`, `build/`, `dist/` e o banco local. Nenhum arquivo sensível no repositório. |
| 24 | Histórico do git sem segredos vazados | Histórico varrido por chaves privadas, tokens (GitHub, AWS, Stripe, Slack, Google, OpenAI) e JWTs: nada encontrado. Secret scanning com push protection ativo no GitHub. |
| 25 | Chaves comprometidas revogadas | Nenhuma chave real foi exposta. Os valores do `docker-compose.yml` e do perfil `dev` são de exemplo e precisam ser trocados num deploy de verdade. |
| 26 | Revisão de segurança | CodeQL (Kotlin, TypeScript e Actions) em todo push, mais esta revisão manual. |
| 27 | Testes das proteções | `ProtecoesDeSegurancaTest` testa cabeçalhos, token adulterado, expirado ou de outro emissor, usuário desativado, rate limit e Swagger desligado. `FluxoDeAgendamentoTest` testa papéis, agendamento duplo (inclusive concorrente) e a constraint do banco. |

## Limites conhecidos

- O token fica no `localStorage`, o que é comum em SPAs, mas depende de o front não ter XSS (daí a CSP). Num sistema com dados sensíveis, um cookie `HttpOnly` seria mais seguro.
- O rate limit fica em memória: vale para uma instância. Com várias, o contador iria para o Redis.
- Atrás de um proxy, configure `server.forward-headers-strategy` para que o IP real do cliente chegue ao rate limit e ao log.
