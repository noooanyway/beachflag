# BeachFlag Open Issues

## Critical

Nenhum bug critical confirmado nesta auditoria depois da correção das migrations.

## High

### Migration estabilizada precisa de validação em clone/staging

- **Severidade:** high
- **Área:** migrations, DB
- **Descrição:** A migration `20260714215403_stabilize_schema_baseline` alinha o
  schema atual com a base local, mas ainda não foi validada contra uma cópia de
  uma base com dados reais.
- **Ficheiros prováveis:** `prisma/schema.prisma`,
  `prisma/migrations/20260714215403_stabilize_schema_baseline/migration.sql`
- **Sugestão de correção:** aplicar primeiro num clone/staging com backup; correr
  `pnpm prisma migrate status`, `pnpm prisma migrate diff` e smoke tests.
- **Bloqueia beta fechado:** sim, se existir qualquer dado a preservar fora de dev.

### Uploads locais não são seguros para beta real

- **Severidade:** high
- **Área:** uploads, security, data
- **Descrição:** Fotos e snapshots são guardados em `public/uploads`, servidos
  publicamente pela app e sem antivírus/content scanning.
- **Ficheiros prováveis:** `src/lib/evidence/storage.ts`,
  `src/lib/cameras/snapshot-storage.ts`, `public/uploads/*`
- **Sugestão de correção:** migrar para S3/R2/Supabase Storage, usar URLs
  assinadas, content scanning, limites e política de retenção.
- **Bloqueia beta fechado:** sim.

### Rate limiting e anti-abuso ainda são MVP

- **Severidade:** high
- **Área:** security, auth, admin
- **Descrição:** Anti-spam de reports existe, mas falta rate limiting robusto em
  login, register, uploads, reports e APIs admin.
- **Ficheiros prováveis:** `src/app/api/auth/*`, `src/app/api/beaches/[id]/reports`,
  `src/lib/db/reports.ts`
- **Sugestão de correção:** adicionar rate limiting persistente por IP/conta,
  backoff em login e limites por upload.
- **Bloqueia beta fechado:** sim.

### Gestão de conta incompleta

- **Severidade:** high
- **Área:** auth, security
- **Descrição:** Não há reset de password, verificação real de email, 2FA ou fluxo
  de recuperação de conta.
- **Ficheiros prováveis:** `src/lib/auth/*`, `src/app/api/auth/*`,
  `src/app/login`, `src/app/register`
- **Sugestão de correção:** implementar email verification, reset token com
  expiração, rotação/invalidação de sessões e 2FA para admin.
- **Bloqueia beta fechado:** sim, para utilizadores externos reais.

### Falta auditoria CSRF em ações sensíveis

- **Severidade:** high
- **Área:** security, admin
- **Descrição:** A app usa cookies HTTP-only. É necessário confirmar proteção CSRF
  para mutações via browser, especialmente admin.
- **Ficheiros prováveis:** `src/app/api/admin/*`, `src/lib/admin/guard.ts`,
  `src/lib/auth/session.ts`
- **Sugestão de correção:** adicionar CSRF token ou SameSite rigoroso auditado,
  validar origin/referer para mutações e cobrir com testes.
- **Bloqueia beta fechado:** sim.

## Medium

### Reputação não fecha ciclo completo de consenso

- **Severidade:** medium
- **Área:** scoring, admin
- **Descrição:** A reputação já afeta `reportConfidence`, mas nem todos os reports
  recebem eventos automáticos quando o consenso muda ou rejeita uma observação.
- **Ficheiros prováveis:** `src/domain/reputation/*`, `src/lib/db/reputation.ts`,
  `src/lib/db/flag-state.ts`
- **Sugestão de correção:** criar job de adjudicação pós-consenso e critérios de
  independência de reports.
- **Bloqueia beta fechado:** não, se houver moderação manual.

### Moderação de reports ainda não tem workflow completo

- **Severidade:** medium
- **Área:** admin, moderation
- **Descrição:** A fila permite resolver/dispensar sinais, mas não há ação rica de
  aprovar/rejeitar report individual com impacto completo no scoring.
- **Ficheiros prováveis:** `src/lib/db/moderation-queue.ts`,
  `src/app/admin/moderation`, `src/app/admin/reports`
- **Sugestão de correção:** adicionar estados de review de report e ligação clara
  ao recálculo/reputação.
- **Bloqueia beta fechado:** não, mas reduz qualidade operacional.

### Câmaras não têm scheduler robusto

- **Severidade:** medium
- **Área:** admin, uploads
- **Descrição:** Snapshots podem ser capturados manualmente, mas falta job
  automático, retries e limites por origem.
- **Ficheiros prováveis:** `src/lib/db/cameras.ts`, `src/app/api/admin/cameras/*`
- **Sugestão de correção:** adicionar worker/job separado e filas controladas.
- **Bloqueia beta fechado:** não, se câmaras forem usadas manualmente.

### Falta testes E2E

- **Severidade:** medium
- **Área:** tests, UI
- **Descrição:** Há boa cobertura unitária, mas não há Playwright/Cypress para
  login, report, admin e uploads.
- **Ficheiros prováveis:** `tests/*`, nova pasta `e2e/*`
- **Sugestão de correção:** adicionar Playwright com DB seed isolado.
- **Bloqueia beta fechado:** recomendado bloquear até existir smoke E2E mínimo.

### Localização e privacidade precisam de política explícita

- **Severidade:** medium
- **Área:** data, security, docs
- **Descrição:** A localização só é enviada ao report, mas falta política formal
  de consentimento, retenção e remoção.
- **Ficheiros prováveis:** `README.md`, futura página legal, `src/lib/geo/*`
- **Sugestão de correção:** adicionar política de privacidade e controls de
  minimização.
- **Bloqueia beta fechado:** sim, se houver utilizadores externos.

## Low

### Nomes das primeiras migrations são genéricos

- **Severidade:** low
- **Área:** migrations
- **Descrição:** `20260630210911_test` e `20260630215147_test2` não descrevem bem
  o conteúdo.
- **Ficheiros prováveis:** `prisma/migrations/*`
- **Sugestão de correção:** manter para não quebrar histórico; documentar em vez
  de renomear.
- **Bloqueia beta fechado:** não.

### Mapa é simplificado

- **Severidade:** low
- **Área:** UI
- **Descrição:** A vista atual usa coordenadas de forma simplificada e não um mapa
  com tiles.
- **Ficheiros prováveis:** `src/components/beach-explorer.tsx`,
  `src/lib/geo/*`
- **Sugestão de correção:** integrar MapLibre/Leaflet numa fase futura.
- **Bloqueia beta fechado:** não.

### EXIF real ainda não é extraído

- **Severidade:** low
- **Área:** uploads, data
- **Descrição:** O sistema aceita metadados de ficheiro/browser, mas não extrai
  EXIF real.
- **Ficheiros prováveis:** `src/lib/evidence/storage.ts`,
  `src/lib/db/photo-evidence.ts`
- **Sugestão de correção:** adicionar parser EXIF seguro e controlado.
- **Bloqueia beta fechado:** não.
