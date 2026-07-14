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

Roles suportadas:

- `normal_user`: pode reportar bandeiras e enviar fotos;
- `trusted_user`: reports com maior peso;
- `lifeguard`, `concessionaire`, `municipality`: fontes verificadas com peso alto;
- `moderator`: pode consultar moderação, reports, evidência fotográfica e snapshots;
- `admin`: acesso total, incluindo praias, câmaras, overrides e utilizadores.

O painel admin usa sessão por cookie HTTP-only. Para aceder:

```text
http://localhost:3000/admin
```

Inicia sessão com `admin@example.com` ou `moderator@example.com`.

Para chamar APIs admin com `curl`, faz login e guarda cookies:

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@example.com\",\"password\":\"DevPassword123!\"}"

curl -b cookies.txt http://localhost:3000/api/admin/summary
```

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

Gestão de utilizadores:

- abre `http://localhost:3000/admin/users`;
- altera role, estado, trusted e verifiedType;
- alterações críticas criam `ModerationEvent`.

Limitações MVP:

- passwords são protegidas com `scrypt`, mas ainda não há reset de password;
- não há verificação real de email;
- não há 2FA;
- sessões vivem em base de dados e cookie HTTP-only;
- `ADMIN_ACCESS_TOKEN` deixou de ser o mecanismo principal.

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

## Câmaras e snapshots

No MVP/dev, snapshots de câmaras são guardados localmente em:

```text
public/uploads/camera-snapshots
```

Esta pasta é servida pela aplicação, mas os ficheiros enviados são ignorados pelo
Git. O código gera nomes únicos, calcula SHA-256 e marca duplicados por hash.

Criar uma câmara:

1. Entra como admin.
2. Abre `http://localhost:3000/admin/cameras`.
3. Escolhe **Criar câmara**.
4. Associa a câmara a uma praia.
5. Configura `snapshotUrl`, `streamUrl`, modo e ROI metadata em JSON.

Capturar snapshot a partir da URL:

```bash
curl -X POST http://localhost:3000/api/admin/cameras/CAMERA_ID/capture-snapshot \
  -b cookies.txt
```

Fazer upload manual:

```bash
curl -X POST http://localhost:3000/api/admin/cameras/CAMERA_ID/upload-snapshot \
  -b cookies.txt \
  -F "snapshot=@./snapshot.jpg;type=image/jpeg"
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

Limites atuais:

- tipos aceites: `image/jpeg`, `image/png`, `image/webp`;
- tamanho máximo: 8 MB;
- snapshotUrl tem de devolver uma imagem;
- câmaras inativas não capturam snapshots por URL;
- snapshots podem ser marcados como `pending`, `usable` ou `unusable`;
- a cor observada é manual e não cria `FlagReport` nem `MLObservation`;
- ROI metadata é apenas JSON manual, sem editor visual.

Para produção, substituir storage local por S3, Cloudflare R2, Supabase Storage
ou equivalente, adicionar jobs de captura, limites por origem, logs estruturados
e retenção de ficheiros. OpenCV/HSV e ML devem entrar depois como providers
isolados que consomem snapshots já guardados.

## Mapa, geolocalização e favoritos

A homepage pública inclui uma experiência mobile-first para consultar praias:

- pesquisa por nome da praia ou município;
- filtro por município;
- filtro por estado da bandeira;
- ordenação por nome, distância ou atualização recente;
- secção "Praias perto de mim", quando a localização é autorizada;
- favoritos locais guardados no browser;
- mapa simplificado por coordenadas, sem biblioteca externa pesada nesta fase.

Para testar geolocalização localmente:

1. Arranca a app com `pnpm dev`.
2. Abre `http://localhost:3000`.
3. Clica em **Usar a minha localização**.
4. Autoriza ou nega a permissão no browser para testar ambos os fluxos.

A Geolocation API funciona melhor em `localhost` ou HTTPS. Em alguns browsers,
iframes, políticas de privacidade, permissões do sistema operativo ou modo
incógnito podem bloquear a localização. Se a permissão for negada, a app continua
funcional sem distância.

Privacidade:

- a localização é mantida apenas em memória/local state;
- não é enviada ao servidor só por abrir a homepage ou a página da praia;
- só é enviada quando o utilizador submete explicitamente um report;
- favoritos usam `localStorage` e não requerem login.

O mapa desta fase é uma vista simplificada baseada nas coordenadas das praias.
Próximos passos possíveis: mapa visual completo com Leaflet/MapLibre, PWA,
notificações/favoritos sincronizados e UX offline.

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
- autenticação com email/password, sessões HTTP-only, roles e gestão de
  utilizadores;
- evidência fotográfica opcional em reports, com storage local, trust score e
  validação/rejeição no admin.
- gestão admin de câmaras, snapshotUrl/streamUrl, ROI JSON e snapshots locais
  para validação manual futura.
- homepage pública com pesquisa, filtros, geolocalização no browser, praias
  próximas, favoritos locais e mapa simplificado.

Ainda não inclui reset de password, verificação real de email, 2FA, login
social, mapa visual completo, PWA, ML real, OpenCV/HSV, deteção automática de
bandeiras, EXIF real, storage cloud ou processamento real de vídeo/live stream.
