# BeachFlag

Aplicação web portuguesa para reportar, validar e apresentar a bandeira atual
das praias. A plataforma é colaborativa e não substitui a sinalização oficial,
nadadores-salvadores, autoridades locais ou instruções de segurança no local.

## Stack

- Next.js com App Router
- TypeScript
- Tailwind CSS
- PostgreSQL
- Prisma
- pnpm
- Vitest

## Requisitos

- Node.js
- pnpm
- Docker, para PostgreSQL local, ou PostgreSQL remoto

## Instalar dependências

```bash
pnpm install
```

## PostgreSQL local

Arrancar a base de dados de desenvolvimento:

```bash
docker compose up -d postgres
```

O serviço local usa:

- host: `localhost`
- porta: `5432`
- user: `postgres`
- password: `postgres`
- database: `beachflag`

## Configurar ambiente

Cria um ficheiro `.env` a partir do exemplo:

```bash
cp .env.example .env
```

Atualiza `DATABASE_URL` com a ligação PostgreSQL pretendida.

Exemplo de desenvolvimento:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/beachflag?schema=public"
```

## Prisma

Gerar o Prisma Client:

```bash
pnpm prisma:generate
```

Correr migrations em desenvolvimento:

```bash
pnpm prisma:migrate
```

Correr seed com praias portuguesas de exemplo:

```bash
pnpm prisma:seed
```

O seed cria:

- Carcavelos
- Costa da Caparica
- Guincho
- Nazaré
- Matosinhos

## Desenvolvimento

Arrancar a aplicação:

```bash
pnpm dev
```

A app fica disponível em `http://localhost:3000`.

## Admin MVP

Define um token de desenvolvimento no `.env`:

```env
ADMIN_ACCESS_TOKEN="dev-admin-token"
```

Depois abre:

```text
http://localhost:3000/admin
```

O painel pede o token e guarda-o num cookie HTTP-only simples. Esta proteção é
apenas para MVP/desenvolvimento e não substitui autenticação real, gestão de
sessões, RBAC ou auditoria completa.

Também podes chamar as APIs admin com header:

```bash
curl http://localhost:3000/api/admin/summary \
  -H "x-admin-token: dev-admin-token"
```

Aplicar override manual:

```bash
curl -X POST http://localhost:3000/api/admin/beaches/carcavelos/override \
  -H "Content-Type: application/json" \
  -H "x-admin-token: dev-admin-token" \
  -d "{\"color\":\"red\",\"reason\":\"Indicação oficial no local\"}"
```

Remover override manual:

```bash
curl -X DELETE http://localhost:3000/api/admin/beaches/carcavelos/override \
  -H "x-admin-token: dev-admin-token"
```

## APIs base

Listar praias:

```bash
curl http://localhost:3000/api/beaches
```

Criar praia:

```bash
curl -X POST http://localhost:3000/api/beaches \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Praia Teste\",\"municipality\":\"Cascais\",\"country\":\"Portugal\",\"latitude\":38.7,\"longitude\":-9.4}"
```

Obter detalhe de praia por `id` ou `slug`:

```bash
curl http://localhost:3000/api/beaches/carcavelos
```

Obter estado atual:

```bash
curl http://localhost:3000/api/beaches/carcavelos/state
```

Criar report de bandeira:

```bash
curl -X POST http://localhost:3000/api/beaches/carcavelos/reports \
  -H "Content-Type: application/json" \
  -d "{\"color\":\"green\",\"sourceType\":\"normal_user\",\"anonymousUserKey\":\"dev-user-1\",\"location\":{\"latitude\":38.6796,\"longitude\":-9.3376,\"distanceMeters\":100},\"confidence\":1,\"evidence\":\"none\"}"
```

Listar reports recentes:

```bash
curl "http://localhost:3000/api/beaches/carcavelos/reports?limit=50"
```

Recalcular estado:

```bash
curl -X POST http://localhost:3000/api/beaches/carcavelos/recalculate
```

Receber observação ML:

```bash
curl -X POST http://localhost:3000/api/ml/observations \
  -H "Content-Type: application/json" \
  -d "{\"cameraId\":\"CAMERA_ID\",\"beachId\":\"BEACH_ID\",\"predictedColor\":\"yellow\",\"confidence\":0.72,\"frameUrl\":\"https://example.com/frame.jpg\",\"modelVersion\":\"mock-v1\"}"
```

## Verificações

Typecheck:

```bash
pnpm typecheck
```

Lint:

```bash
pnpm lint
```

Testes:

```bash
pnpm test
```

Build:

```bash
pnpm build
```

## Estado atual

Esta fase contém apenas o bootstrap técnico:

- página inicial simples em português de Portugal;
- configuração base de Next.js, TypeScript, Tailwind CSS, ESLint e Vitest;
- configuração inicial de Prisma para PostgreSQL;
- modelos iniciais para praias, reports, fontes, estado de bandeira, câmaras,
  observações ML, overrides administrativos e eventos de moderação;
- seed inicial com praias portuguesas;
- APIs base para praias, reports, recálculo de estado e observações ML;
- integração do Prisma com o motor de scoring puro em `src/domain/flags`;
- regras anti-spam iniciais para reports;
- painel admin/moderação MVP com token simples de desenvolvimento.

Ainda não inclui autenticação real, UI completa de praias, painel admin
completo com permissões avançadas, ML real ou processamento real de beach cams.
