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

Criar report com foto:

```bash
curl -X POST http://localhost:3000/api/beaches/carcavelos/reports \
  -F "color=green" \
  -F "sourceType=normal_user" \
  -F "anonymousUserKey=dev-user-1" \
  -F "confidence=1" \
  -F "evidence=photo" \
  -F "metadata={\"note\":\"Foto tirada agora\"}" \
  -F "fileLastModifiedAt=2026-06-30T12:00:00.000Z" \
  -F "photo=@./example.jpg;type=image/jpeg"
```

As fotos são opcionais. Uma foto recente, válida e próxima da praia pode
aumentar a confiança da observação; fotos antigas, duplicadas ou rejeitadas não
devem aumentar o peso do report.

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

## Photo Evidence

No MVP, uploads de evidência fotográfica são guardados localmente em:

```text
public/uploads/evidence
```

Esta pasta é servida pela aplicação, mas os ficheiros enviados são ignorados
pelo Git. O código gera nomes únicos e não confia no nome original do ficheiro.

Limites atuais:

- tipos aceites: `image/jpeg`, `image/png`, `image/webp`;
- tamanho máximo: 8 MB;
- ficheiros vazios são rejeitados;
- é calculado um hash SHA-256 para deteção simples de duplicados;
- duplicados não são bloqueados no MVP, mas recebem menor confiança;
- EXIF real ainda não é extraído.

Metadados guardados quando disponíveis:

- hora de submissão no servidor;
- `File.lastModified` enviado pelo browser;
- `capturedAtClient`, quando enviado;
- latitude/longitude e precisão, se o utilizador permitir geolocalização;
- distância aproximada à praia;
- `evidenceTrustScore`;
- estado de validação: `pending`, `auto_validated`, `admin_validated` ou
  `rejected`.

Admin:

- `GET /api/admin/photo-evidence`
- `PATCH /api/admin/photo-evidence/:id/validate`
- `PATCH /api/admin/photo-evidence/:id/reject`

O painel `/admin/photo-evidence` permite ver fotos recentes, score de evidência,
duplicados e validar/rejeitar evidências. Validação/rejeição gera
`ModerationEvent` e recalcula o estado da praia.

Para produção, substituir storage local por S3/R2/Supabase Storage ou
equivalente, adicionar antivírus/content scanning, retenção/remoção de ficheiros,
políticas de privacidade, consentimento explícito e extração EXIF controlada.
Computer vision/OpenCV deve entrar depois como provider isolado.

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
- evidência fotográfica opcional em reports, com storage local, trust score e
  validação/rejeição no admin.

Ainda não inclui autenticação real, UI completa de praias, painel admin
completo com permissões avançadas, ML real, EXIF real, storage cloud ou
processamento real de beach cams.
