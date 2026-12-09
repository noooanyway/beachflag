> Auditoria histórica de julho de 2026. Não descreve o estado atual. Ver [revisão atual](../PROJECT_AUDIT.md).

# BeachFlag Project Audit

Data da auditoria: 2026-07-14

## Resumo Executivo

BeachFlag tem uma base funcional para teste local: Next.js, TypeScript, Tailwind,
Prisma, PostgreSQL, motor de scoring isolado, UI pública, admin MVP,
autenticação própria, fotos, câmaras/snapshots, geolocalização local e reputação.

O principal bloqueio técnico identificado era o desalinhamento entre
`prisma/schema.prisma` e `prisma/migrations`. Esse bloqueio foi estabilizado com
a migration incremental `20260714215403_stabilize_schema_baseline`, criada e
aplicada localmente sem reset destrutivo. Depois da aplicação local, `prisma
migrate status` indicou que a base está atualizada e `prisma migrate diff` entre
DB local e schema devolveu uma migration vazia.

O projeto está razoavelmente pronto para teste manual local. Ainda não está
pronto para beta fechado sem endurecimento de segurança, storage real para
uploads, política de dados, revisão de migrations em ambiente limpo e teste manual
end-to-end.

## Estado das Fases 1-10

| Fase | Estado | Observações |
| --- | --- | --- |
| 1 - Bootstrap técnico | Feito | Next.js App Router, TypeScript, Tailwind, ESLint, Vitest, Prisma, scripts e seed. |
| 2 - Scoring e confiança | Feito | Motor isolado em TypeScript, sem maioria simples, com pesos e hysteresis inicial. |
| 3 - Prisma + APIs base | Feito | APIs públicas para praias, reports, estado e ML mock. |
| 4 - UI pública MVP | Feito | Homepage, detalhe de praia, report form, histórico e disclaimer. |
| 5 - Admin/moderação MVP | Feito | Dashboard, reports, praias, detalhe admin, overrides e eventos de moderação. |
| 6 - Photo Evidence | Feito parcial | Upload local, metadados, hash, score, validação/rejeição; sem EXIF real, antivírus ou storage cloud. |
| 7 - Câmaras e snapshots | Feito parcial | Admin de câmaras, snapshots locais, ROI JSON; sem jobs automáticos robustos. |
| 8 - Mapa/geolocalização/UX mobile | Feito parcial | Geolocalização browser, favoritos locais e mapa simplificado; sem mapa visual completo. |
| 9 - Auth, roles e fontes verificadas | Feito parcial | Email/password, sessões HTTP-only, roles; sem reset password, email verification, 2FA ou OAuth. |
| 10 - Reputação e moderação avançada | Feito parcial | Reputação, histórico, fila de moderação e ajustes admin; consenso automático de reputação ainda limitado. |

## Prisma e Migrations

### Estado anterior

Antes desta fase existiam apenas duas migrations:

- `20260630210911_test`
- `20260630215147_test2`

Essas migrations cobriam o bootstrap inicial e `PhotoEvidence`, mas não cobriam
várias alterações já presentes no schema.

### Lacunas encontradas

| Área | Migration correspondente antes da estabilização |
| --- | --- |
| `AuthSession`, `UserRole`, `UserStatus`, `VerifiedType` | Em falta |
| `User.passwordHash`, `User.role`, `User.status`, `User.verifiedType`, `User.reputationScore` | Em falta |
| `FlagReport.userId` e índice | Em falta |
| `PhotoEvidence` | Presente |
| `CameraSnapshot` | Em falta |
| `Camera.mode`, `snapshotUrl`, `roiMetadata`, `lastSnapshotAt`, `notes` | Em falta |
| `ReputationEvent` | Em falta |
| `ModerationQueueItem` | Em falta |
| Novos valores de `ModerationAction` para câmaras/auth/reputação | Em falta |

### Correção aplicada

Foi criada e aplicada localmente a migration:

```text
prisma/migrations/20260714215403_stabilize_schema_baseline/migration.sql
```

Esta migration adiciona:

- enums de auth, reputação, moderação e snapshots;
- colunas novas em `User`, `FlagReport` e `Camera`;
- tabelas `AuthSession`, `ReputationEvent`, `ModerationQueueItem` e `CameraSnapshot`;
- índices e foreign keys correspondentes;
- novos valores de `ModerationAction`.

A migration não contém `DROP TABLE`, `DROP COLUMN` nem reset de dados.

### Validação local

Comandos executados:

```bash
pnpm prisma validate
pnpm prisma:generate
pnpm prisma migrate status
pnpm prisma migrate diff --from-url <DATABASE_URL> --to-schema-datamodel prisma/schema.prisma --script
pnpm prisma migrate dev --create-only --name stabilize_schema_baseline
pnpm prisma:migrate
pnpm prisma migrate status
pnpm prisma migrate diff --from-url <DATABASE_URL> --to-schema-datamodel prisma/schema.prisma --script
```

Resultado final local:

- `prisma validate`: passou.
- `prisma:generate`: passou.
- `migrate status`: 3 migrations encontradas, DB atualizada.
- `migrate diff`: devolveu `-- This is an empty migration.`

## O Que Está Feito

- Base técnica moderna e testável.
- Motor de scoring separado da UI.
- APIs públicas e admin.
- UI pública mínima em PT-PT.
- Auth própria com roles.
- Admin com praias, reports, overrides, fotos, câmaras e utilizadores.
- Upload local de fotos e snapshots.
- Reputação, histórico e fila de moderação.
- Testes unitários para scoring, validações, auth helpers, geo, favoritos,
  câmaras, photo evidence e reputação.
- Migration incremental para alinhar schema atual com a DB local.

## O Que Está Parcial

- Reputação ainda não avalia automaticamente todos os reports contra consenso
  futuro; há eventos para fotos e ajustes manuais.
- Moderação cria fila por sinais, mas não tem workflow completo de aprovação ou
  rejeição de reports.
- Câmaras têm snapshots e ROI manual, mas não têm agendamento robusto.
- Geolocalização é útil para UX, mas ainda não há mapa real com tiles.
- Auth é funcional, mas falta gestão de ciclo de vida de conta.
- Uploads locais são bons para dev, não para produção.

## O Que Está Incompleto

- Reset de password.
- Verificação real de email.
- 2FA/OAuth.
- CSRF explícito em ações sensíveis.
- Rate limiting persistente por IP/conta.
- Storage cloud e content scanning para uploads.
- Política de privacidade, consentimento e retenção de dados.
- Observabilidade, logs estruturados e alertas.
- Testes E2E.
- Pipeline real de CV/ML.

## Riscos Técnicos

- **Migrations**: estabilizadas localmente, mas precisam de revisão antes de
  produção/staging com dados reais.
- **Scoring**: lógica isolada, mas reputação e consensus adjudication ainda são
  incompletos para abuso sofisticado.
- **Uploads**: storage local não escala e não deve receber dados reais sem
  validação adicional.
- **Admin APIs**: dependem de auth própria; falta hardening de sessão e proteção
  contra CSRF.
- **Câmaras**: URLs externas podem causar problemas de timeout, SSRF ou abuso se
  não forem filtradas em produção.

## Riscos de Produto

- Utilizadores podem interpretar a app como fonte oficial se o disclaimer não
  for reforçado em todos os fluxos.
- Reports recentes e conflitantes podem confundir sem linguagem clara.
- Confiança/reputação pode ser difícil de explicar ao público.
- Sem entidades verificadas reais, a qualidade inicial depende de seed e teste
  manual.

## Riscos de Segurança

- Sem reset de password e verificação de email.
- Sem 2FA para admin.
- Sem rate limiting robusto em login/reports/uploads.
- Sem malware scanning em uploads.
- Sem storage privado para fotos.
- Sem headers/política CSP revista.
- Sem auditoria completa de CSRF.

## Riscos de Dados

- Fotos podem conter pessoas, localização ou metadados sensíveis.
- Localização do utilizador é enviada em reports quando o utilizador submete.
- Falta política de retenção e remoção de uploads.
- Reputação pode ter efeitos injustos se não houver processo de recurso/manual
  review.
- Migrations devem ser testadas em clone antes de qualquer ambiente com dados.

## Local vs Produção

Seguro em ambiente local/dev:

- `pnpm prisma:migrate` para aplicar a migration incremental.
- `pnpm prisma:seed` se não houver dados importantes.
- `pnpm dev`, `pnpm test`, `pnpm build`.
- Uploads locais em `public/uploads`.

Perigoso em produção sem plano:

- `prisma migrate reset`.
- `prisma db push --force-reset`.
- Apagar migrations antigas.
- Squash de migrations sem baseline registada.
- Aplicar migration sem backup e ensaio em clone.
- Usar storage local para uploads reais.

## Prontidão Para Teste Manual

Recomendação: **sim, pronto para teste manual local controlado**.

Condições:

- PostgreSQL local a correr.
- `.env` configurado.
- `pnpm prisma:migrate` aplicado.
- `pnpm prisma:seed` executado.
- Testes automatizados verdes.

## Prontidão Para Beta Fechado

Recomendação: **não ainda**.

Bloqueios principais:

- storage local de fotos/snapshots;
- falta de rate limiting robusto;
- falta de reset/verificação de email;
- falta de privacidade/termos/retenção;
- falta de teste manual end-to-end documentado e executado;
- falta de revisão das migrations em base clone/staging.
