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
- Docker para PostgreSQL local, ou PostgreSQL remoto

## Instalar dependências

```bash
pnpm install
```

## PostgreSQL local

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

```bash
cp .env.example .env
```

Atualiza `DATABASE_URL` com a ligação PostgreSQL pretendida.

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/beachflag?schema=public"
```

## Prisma

```bash
pnpm prisma:generate
pnpm prisma:migrate
pnpm prisma:seed
```

O seed cria praias portuguesas de exemplo: Carcavelos, Costa da Caparica,
Guincho, Nazaré e Matosinhos.

## Desenvolvimento

```bash
pnpm dev
```

A app fica disponível em `http://localhost:3000`.

## Autenticação e roles

O seed cria utilizadores de desenvolvimento com a password:

```text
DevPassword123!
```

Contas disponíveis:

- `admin@example.com` - Administrador
- `moderator@example.com` - Moderador
- `trusted@example.com` - Utilizador confiável
- `lifeguard@example.com` - Nadador-salvador
- `user@example.com` - Utilizador normal

Páginas públicas:

- `http://localhost:3000/login`
- `http://localhost:3000/register`
- `http://localhost:3000/account`
- `http://localhost:3000/account/reports`

Roles suportadas:

- `normal_user`: pode reportar bandeiras e enviar fotos;
- `trusted_user`: reports com maior peso;
- `lifeguard`, `concessionaire`, `municipality`: fontes verificadas com peso alto;
- `moderator`: pode consultar moderação, reports, evidência fotográfica e snapshots;
- `admin`: acesso total, incluindo praias, câmaras, overrides, utilizadores e ajustes de reputação.

O painel admin usa sessão por cookie HTTP-only:

```text
http://localhost:3000/admin
```

Para chamar APIs admin com `curl`, faz login e guarda cookies:

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@example.com\",\"password\":\"DevPassword123!\"}"

curl -b cookies.txt http://localhost:3000/api/admin/summary
```

## APIs base

```bash
curl http://localhost:3000/api/beaches
curl http://localhost:3000/api/beaches/carcavelos
curl http://localhost:3000/api/beaches/carcavelos/state
curl "http://localhost:3000/api/beaches/carcavelos/reports?limit=50"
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

Receber observação ML mock:

```bash
curl -X POST http://localhost:3000/api/ml/observations \
  -H "Content-Type: application/json" \
  -d "{\"cameraId\":\"CAMERA_ID\",\"beachId\":\"BEACH_ID\",\"predictedColor\":\"yellow\",\"confidence\":0.72,\"frameUrl\":\"https://example.com/frame.jpg\",\"modelVersion\":\"mock-v1\"}"
```

## Admin MVP

Rotas principais:

- `/admin`
- `/admin/reports`
- `/admin/photo-evidence`
- `/admin/cameras`
- `/admin/moderation`
- `/admin/conflicts`
- `/admin/beaches`
- `/admin/users`
- `/admin/users/[id]`

Aplicar override manual:

```bash
curl -X POST http://localhost:3000/api/admin/beaches/carcavelos/override \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"color\":\"red\",\"reason\":\"Indicação oficial no local\"}"
```

Remover override manual:

```bash
curl -X DELETE http://localhost:3000/api/admin/beaches/carcavelos/override \
  -b cookies.txt
```

Gerar fila de moderação:

```bash
curl -X POST http://localhost:3000/api/admin/moderation/generate \
  -b cookies.txt
```

Endpoints admin novos da Fase 10:

- `GET /api/admin/moderation`
- `PATCH /api/admin/moderation/:id`
- `POST /api/admin/moderation/generate`
- `GET /api/admin/conflicts`
- `GET /api/admin/users/:id/reports`
- `GET /api/admin/users/:id/reputation`
- `POST /api/admin/users/:id/reputation-adjustment`

## Reputação e moderação avançada

A reputação é guardada por utilizador em `User.reputationScore` e auditada em
`ReputationEvent`. Pontos atuais:

- `report_confirmed`: +2
- `report_helped_change`: +4
- `report_disagreed_with_consensus`: -1
- `report_rejected`: -5
- `photo_validated`: +2
- `photo_rejected`: -2
- `abuse_penalty`: -10
- `trusted_promotion`: +5
- `moderator_adjustment`: configurável entre -50 e +50

O score final é limitado entre -100 e 1000. Reports autenticados de comunidade
recebem multiplicador por reputação aplicado a `reportConfidence`:

- reputação < 0: `0.6`
- 0 a 19: `1.0`
- 20 a 99: `1.1`
- 100 ou mais: `1.2`

O multiplicador não se aplica a reports anónimos nem a fontes oficiais
(`admin`, `lifeguard`, `concessionaire`, `municipality`).

A fila `ModerationQueueItem` agrega sinais como reports suspeitos, fotos pendentes,
conflitos, baixa confiança e praias stale/sem dados. Moderadores podem resolver ou
dispensar itens; apenas admins podem ajustar reputação manualmente.

## Photo Evidence

Uploads de evidência fotográfica são guardados localmente em:

```text
public/uploads/evidence
```

Limites atuais:

- tipos aceites: `image/jpeg`, `image/png`, `image/webp`;
- tamanho máximo: 8 MB;
- hash SHA-256 para deteção simples de duplicados;
- EXIF real ainda não é extraído.

Admin:

- `GET /api/admin/photo-evidence`
- `PATCH /api/admin/photo-evidence/:id/validate`
- `PATCH /api/admin/photo-evidence/:id/reject`

Validação/rejeição gera `ModerationEvent`, atualiza reputação do autor quando
existe utilizador autenticado e recalcula o estado da praia.

## Câmaras e snapshots

Snapshots de câmaras são guardados localmente em:

```text
public/uploads/camera-snapshots
```

Endpoints admin:

- `GET /api/admin/cameras`
- `POST /api/admin/cameras`
- `GET /api/admin/cameras/:id`
- `PATCH /api/admin/cameras/:id`
- `POST /api/admin/cameras/:id/capture-snapshot`
- `POST /api/admin/cameras/:id/upload-snapshot`
- `GET /api/admin/cameras/:id/snapshots`
- `PATCH /api/admin/camera-snapshots/:id`

## Mapa, geolocalização e favoritos

A homepage pública inclui pesquisa, filtros, ordenação, favoritos locais, praias
perto de mim e mapa simplificado por coordenadas. A localização fica no browser
e só é enviada ao servidor quando o utilizador submete explicitamente um report.

## Verificações

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Estado atual

Inclui:

- bootstrap técnico Next.js/TypeScript/Tailwind/Prisma/Vitest;
- APIs públicas de praias, reports, estado e ML mock;
- motor de scoring isolado em TypeScript;
- UI pública MVP;
- admin MVP com reports, praias, overrides, fotos, câmaras e utilizadores;
- autenticação real por email/password com sessões HTTP-only;
- evidência fotográfica com storage local e validação admin;
- câmaras e snapshots locais para preparação de análise futura;
- geolocalização no browser, favoritos locais e mapa simplificado;
- reputação, histórico de utilizador, fila de moderação e ajustes admin.

Ainda não inclui reset de password, verificação real de email, 2FA, login social,
mapa visual completo, PWA, ML real, OpenCV/HSV, deteção automática de bandeiras,
EXIF real, storage cloud ou processamento real de vídeo/live stream.
