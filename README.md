# 💰 SaveUp

**SaveUp** é o backend de um aplicativo mobile focado em ajudar pessoas a tomarem decisões financeiras mais inteligentes — e a de fato guardar dinheiro, usando gamificação e gatilhos de dopamina a favor do usuário, em vez de contra ele.

Este repositório contém **apenas a API**. O app mobile (frontend) ainda será desenvolvido em uma etapa posterior.

> 📌 Este README é um documento vivo — ele cresce junto com o projeto. Cada fase concluída é registrada aqui.

---

## 🧭 Índice

- [Sobre o projeto](#-sobre-o-projeto)
- [Stack tecnológica](#-stack-tecnológica)
- [Segurança](#-segurança)
- [Modelo de dados](#-modelo-de-dados)
- [Endpoints disponíveis](#-endpoints-disponíveis)
- [Agente de IA e MCP](#-agente-de-ia-e-mcp)
- [Estrutura do projeto](#-estrutura-do-projeto)
- [Como rodar localmente](#-como-rodar-localmente)
- [Roadmap](#-roadmap)

---

## 📖 Sobre o projeto

A ideia por trás do SaveUp é simples: guardar dinheiro é difícil porque a recompensa é distante e abstrata. O app ataca esse problema tornando o progresso **visível e recompensador** — cada meta de economia tem um valor-alvo e um valor atual, calculado a partir dos aportes que o usuário registra ao longo do caminho.

Por cima dessa base há um **assistente financeiro de IA**, que consulta os dados reais do usuário por ferramentas [MCP](https://modelcontextprotocol.io) para responder perguntas, simular metas e registrar lançamentos.

---

## 🛠 Stack tecnológica

| Camada | Tecnologia |
|---|---|
| Runtime | Node.js + TypeScript (strict mode) |
| Framework web | Express 5 |
| Banco de dados | PostgreSQL |
| ORM | Prisma 7 (driver adapter `@prisma/adapter-pg`) |
| Autenticação | JWT (`jsonwebtoken`) + `bcrypt` |
| Validação | Zod |
| IA | Claude (`@anthropic-ai/sdk`) + MCP (`@modelcontextprotocol/*` v2) |
| Rate limiting | `express-rate-limit` |
| Lint/format | ESLint (flat config) + Prettier |
| Dev runtime | `tsx watch` |

---

## 🔐 Segurança

Segurança foi tratada como requisito desde o início, não como reboco:

- **Senhas** nunca armazenadas em texto puro — hash com `bcrypt` (12 salt rounds)
- **Senhas comuns ou vazadas** recusadas no cadastro com a API [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords). Só os 5 primeiros caracteres do hash SHA-1 são enviados; se o serviço não responder em 2 s, o cadastro segue sem essa checagem
- **Confirmação de e-mail**: a conta só é criada quando a pessoa abre o link recebido (1 hora, uso único, só o hash fica no banco) e digita a senha do cadastro. Até lá o pedido fica em `PendingRegistration`, sem reservar o e-mail
- **Nova senha por e-mail**: link de 1 hora e uso único. A troca encerra as sessões abertas e é avisada por e-mail
- **Exclusão de conta**: apaga todos os dados da pessoa em uma única transação. Um teste confere todas as tabelas do banco, inclusive as que forem criadas depois
- **Sem enumeração de contas**: cadastro, reenvio do link e pedido de nova senha respondem igual, exista ou não a conta; quem já tem conta é avisado por e-mail
- **JWT** assinado com segredo forte, expiração de 1h, payload mínimo (`{ sub: userId }`)
- **Validação de entrada** via Zod em todo endpoint que recebe body — bloqueia mass assignment por padrão
- **Proteção contra IDOR**: todo recurso (`SavingsGoal`, `Contribution`) valida posse do usuário antes de qualquer leitura/escrita. Tentar acessar um recurso de outro usuário retorna `404` genérico — nunca revela que o recurso existe
- **Rate limiting** em duas camadas: limite generoso global (600 req/15min) e limite restrito nas rotas de autenticação (10 req/15min), mitigando brute-force e credential stuffing
- **Auditoria manual de autorização** já realizada e documentada, cobrindo todos os endpoints existentes

- **Cabeçalhos de segurança** via `helmet`, com uma CSP que só aceita código, estilos e fontes do próprio site

---

## 🗂 Modelo de dados

Todos os models do domínio financeiro têm endpoints expostos:

| Model | Status da API | Descrição |
|---|---|---|
| `User` | ✅ Exposto | Conta do usuário |
| `PendingRegistration` | Interno | Cadastro à espera da confirmação do e-mail |
| `SavingsGoal` | ✅ Exposto | Meta de economia (valor-alvo, prazo, status) |
| `Contribution` | ✅ Exposto | Aporte feito em direção a uma meta |
| `Category` | ✅ Exposto | Categoria de transação (receita/despesa) |
| `Transaction` | ✅ Exposto | Lançamento financeiro |
| `Budget` | ✅ Exposto | Limite mensal de gastos por categoria (o schema também prevê semanal e anual) |

Valores monetários são sempre `Decimal`, nunca `Float` — evitando erros de arredondamento em dinheiro. O valor atual guardado numa meta (`currentAmount`) não é uma coluna armazenada: é calculado dinamicamente somando os aportes (`Contribution`) daquela meta.

---

## 🔌 Endpoints disponíveis

> 📘 Documentação interativa (Swagger UI) disponível em [`/docs`](http://localhost:3000/docs) com o servidor rodando — dá pra testar os endpoints direto pelo navegador.

### Autenticação (públicos)

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/auth/register` | Inicia o cadastro e envia o link de confirmação |
| `POST` | `/auth/confirm` | Confirma o e-mail, cria a conta e abre a sessão |
| `POST` | `/auth/confirm/resend` | Envia um novo link |
| `POST` | `/auth/login` | Autentica e abre a sessão em um cookie httpOnly |
| `POST` | `/auth/password/forgot` | Envia um link para criar uma nova senha |
| `POST` | `/auth/password/reset` | Troca a senha pelo link e encerra as outras sessões |
| `GET` | `/auth/google` | Inicia o login com Google (abrir no navegador) |
| `POST` | `/auth/logout` | Encerra a sessão do navegador |

### Usuário (autenticado)

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/me` | Retorna os dados do usuário logado |
| `PATCH` | `/me` | Atualiza o nome (`name`) e liga ou desliga o resumo semanal (`weeklySummary`) |
| `POST` | `/me/delete` | Exclui a conta e todos os dados dela (pede a senha ou, em contas só do Google, o e-mail) |
| `POST` | `/summary/unsubscribe` | Cancela o resumo pelo link do e-mail (público) |

### Metas de economia — `SavingsGoal` (autenticado)

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/goals` | Cria uma meta |
| `GET` | `/goals` | Lista as metas do usuário (com `currentAmount`) |
| `GET` | `/goals/:id` | Detalha uma meta (com `currentAmount`) |
| `PATCH` | `/goals/:id` | Atualiza parcialmente uma meta |
| `DELETE` | `/goals/:id` | Remove uma meta |

### Aportes — `Contribution` (autenticado, aninhado em uma meta)

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/goals/:id/contributions` | Registra um aporte na meta |
| `GET` | `/goals/:id/contributions` | Lista os aportes da meta |
| `DELETE` | `/goals/:id/contributions/:contributionId` | Remove um aporte |
| `GET` | `/streak` | Meses seguidos guardando, recorde e meses com aporte (aceita `?timeZone=`) |

### Categorias e transações (autenticado)

| Método | Rota | Descrição |
|---|---|---|
| `POST` `GET` | `/categories` | Cria / lista categorias |
| `POST` | `/categories/defaults` | Cria as categorias iniciais de quem ainda não tem nenhuma |
| `GET` `PATCH` `DELETE` | `/categories/:id` | Detalha / atualiza / remove uma categoria |
| `POST` `GET` | `/transactions` | Registra / lista transações (aceita `?month=AAAA-MM`) |
| `GET` `PATCH` `DELETE` | `/transactions/:id` | Detalha / atualiza / remove uma transação |

### Orçamentos — `Budget` (autenticado)

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/budgets` | Lista os limites mensais |
| `PUT` `DELETE` | `/budgets/:categoryId` | Define / remove o limite mensal de uma categoria de despesa |

### IA (autenticado)

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/agent/chat` | Conversa com o assistente financeiro |
| `POST` | `/mcp` | Servidor MCP (Streamable HTTP) para clientes externos |

Todas as rotas autenticadas aceitam o cookie de sessão (usado pelo site) ou o header `Authorization: Bearer <token>`, para clientes externos. O token é o valor do cookie `saveup_session`, criado pelo `/auth/login`; ele não vem no corpo da resposta.


### Resumo semanal por e-mail

Quem ativa recebe os lembretes às segundas-feiras, a partir das 8h de Brasília, só quando há algo a lembrar. O próprio servidor verifica a cada 15 minutos; se estava desligado, envia ao voltar. O e-mail não traz valores em dinheiro.

---

## 🤖 Agente de IA e MCP

```
App ── POST /agent/chat ──> agente (Claude) ──┐
                                              ├──> servidor MCP ──> services ──> Postgres
Cliente MCP externo ── POST /mcp ─────────────┘
```

O agente e os clientes externos usam o mesmo servidor MCP (`src/mcp/server.ts`), então uma ferramenta nova aparece nos dois lugares.

| Ferramenta | Tipo | O que faz |
|---|---|---|
| `get_financial_summary` | leitura | Receitas, despesas, saldo, taxa de poupança e total por categoria |
| `list_transactions` | leitura | Transações com filtro de período, tipo e categoria |
| `list_categories` | leitura | Categorias |
| `list_goals` | leitura | Metas com progresso e quanto falta |
| `simulate_savings` | leitura | Prazo de um aporte mensal, ou aporte necessário até uma data |
| `create_category`, `create_transaction`, `create_goal`, `add_contribution` | escrita | Registram dados |

**Segurança:** o servidor MCP é criado por requisição e amarrado ao usuário do JWT. Nenhuma ferramenta recebe `userId`, e não existe ferramenta de edição ou exclusão. O chat tem limite próprio de 20 mensagens a cada 15 minutos por usuário.

**Conversa:** o servidor não guarda o histórico. O app reenvia as mensagens anteriores em `history`:

```bash
curl -c cookies.txt -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" -d '{"email": "voce@exemplo.com", "password": "sua-senha"}'

curl -b cookies.txt -X POST http://localhost:3000/agent/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Onde estou gastando mais este mês?", "history": []}'
```

**Privacidade:** as mensagens e os dados financeiros que o agente consulta são enviados à API da Anthropic. O modelo padrão (`claude-opus-5-6`) exige retenção de dados por 30 dias do lado dela. Isso precisa constar na política de privacidade do app.

---

## 📁 Estrutura do projeto

```
src/
  config/env.ts           # variáveis de ambiente tipadas
  controllers/             # recebem req/res, validam com zod, chamam services
  services/                 # lógica de negócio + acesso ao banco (Prisma)
  mcp/server.ts             # servidor MCP e suas ferramentas
  agent/prompt.ts           # instruções do assistente financeiro
  routes/                   # definição das rotas por domínio
  schemas/                  # validação de input (zod)
  middlewares/             # autenticação, rate limiting, tratamento de erros
  errors/                    # classe de erro customizada (AppError)
  lib/prisma.ts             # instância única do Prisma Client
  utils/                     # jwt, hash de senha
prisma/
  schema.prisma            # modelo de dados
```

---

## 🚀 Como rodar localmente

**Pré-requisitos:** Node.js, Docker (para o banco Postgres)

```bash
# 1. Instale as dependências
npm install

# 2. Suba o banco de dados
docker compose up -d

# 3. Configure as variáveis de ambiente (cada uma está explicada no arquivo)
cp .env.example .env

# 4. Gere o Prisma Client e rode as migrations
npx prisma generate
npx prisma migrate dev

# 5. Suba o servidor em modo desenvolvimento
npm run dev
```

O servidor sobe em `http://localhost:3000`. `GET /health` confirma que está no ar.

Sem `SMTP_HOST`, nenhum e-mail é enviado em desenvolvimento: o link de confirmação aparece no terminal da API.

### Testes

```bash
cp .env.test.example .env.test   # só na primeira vez
npm test
```

Os testes **apagam todas as tabelas** do banco que usam. Por isso rodam em um banco próprio (`saveup_test`, criado sozinho se não existir) e são cancelados se o nome do banco não terminar em `_test`.

---

## 🚢 Produção

Em produção, um único servidor entrega o site e a API (em `/api`), no mesmo endereço. O Swagger não é publicado.

```bash
docker build -t saveup .
```

A imagem aplica as migrations pendentes ao iniciar. Variáveis da hospedagem:

| Variável | Valor |
|---|---|
| `DATABASE_URL` | Conexão com o Postgres de produção |
| `JWT_SECRET` | Valor aleatório, com pelo menos 32 caracteres e diferente do de desenvolvimento |
| `WEB_URL` | Endereço público do site, como `https://saveup.exemplo.com` |
| `TRUST_PROXY` | Quantos proxies ficam na frente do servidor (em geral, `1`) |
| `PORT` | Porta HTTP (padrão `3000`); muitas hospedagens definem sozinhas |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | Envio dos e-mails de cadastro. No Gmail: `smtp.gmail.com`, o endereço e uma [senha de app](https://myaccount.google.com/apppasswords) |
| `SMTP_PORT`, `EMAIL_FROM` | Opcionais: porta (padrão `465`) e remetente (padrão `SMTP_USER`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcionais. Cadastre no Google o redirecionamento `<WEB_URL>/api/auth/google/callback` |
| `ANTHROPIC_API_KEY` | Opcional, para o assistente de IA |

`GET /health` serve para a hospedagem verificar se o servidor está no ar.

---

## 🗺 Roadmap

- [x] **Fase 0** — Setup do projeto (Express, Prisma, Postgres, TypeScript)
- [x] **Fase 1** — Autenticação (registro, login, JWT, rota protegida)
- [x] **Fase 2** — CRUD do domínio principal (`SavingsGoal` e `Contribution`), com auditoria de segurança e testes manuais completos
- [x] **Fase 3** — CRUD de `Transaction` e `Category`, e limites mensais (`Budget`)
- [ ] **Fase 4** — Camada de gamificação (a peça central da proposta do app): sequência de meses e marcos das metas prontos
- [x] **Fase 5** — Testes automatizados (Vitest + Supertest, banco de teste isolado, cobrindo auth, autorização/IDOR e CRUD completo)
- [x] **Fase 6a** — Documentação de API formal (Swagger/OpenAPI, disponível em `/docs`)
- [ ] **Fase 6b** — Deploy: Dockerfile e CI prontos, falta a hospedagem
- [x] **Fase 7** — Agente de IA e servidor MCP
- [ ] **Futuro** — Login OAuth no servidor MCP, para conectar clientes externos sem colar o JWT
- [ ] **Futuro** — Aplicativo mobile (frontend)

---

<p align="center">Construído com atenção a segurança e boas práticas, um bloco de cada vez.</p>