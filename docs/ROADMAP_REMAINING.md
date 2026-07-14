# BeachFlag Roadmap Remaining

## Obrigatório Antes de Teste Manual Sério

1. Confirmar ambiente local limpo:
   - `pnpm prisma:migrate`;
   - `pnpm prisma:seed`;
   - `pnpm typecheck`;
   - `pnpm lint`;
   - `pnpm test`;
   - `pnpm build`.
2. Executar `docs/MANUAL_TEST_PLAN.md` do início ao fim.
3. Corrigir qualquer erro critical/high encontrado no teste manual.
4. Confirmar que uploads locais não ficam committed no Git.
5. Confirmar que a migration `20260714215403_stabilize_schema_baseline` aplica
   numa base local vazia e numa base local já populada.

## Obrigatório Antes de Beta Fechado

1. Storage real para fotos e snapshots:
   - S3, Cloudflare R2, Supabase Storage ou equivalente;
   - URLs assinadas;
   - limites;
   - retenção.
2. Segurança de conta:
   - reset password;
   - verificação de email;
   - rotação/invalidação de sessões;
   - 2FA para admin.
3. Rate limiting:
   - login;
   - register;
   - reports;
   - uploads;
   - admin APIs.
4. CSRF/hardening de mutações com cookie.
5. Política de privacidade, termos e consentimento de localização.
6. Ensaiar migrations em clone/staging com backup.
7. Smoke tests E2E para:
   - login;
   - report;
   - report com foto;
   - admin override;
   - validação/rejeição de foto;
   - ajuste de reputação.
8. Logs estruturados para ações críticas.

## Importante Antes de Beta Público

1. Moderation workflow completo para reports:
   - aprovar;
   - rejeitar;
   - penalizar abuso;
   - recalcular estado.
2. Job automático de geração de fila de moderação.
3. Explicabilidade pública melhorada:
   - porque a bandeira está nesse estado;
   - que fontes contribuíram;
   - idade dos dados.
4. UX mobile refinada para report rápido.
5. Mapa visual completo com praias próximas.
6. Notificações/favoritos sincronizados.
7. Backups automáticos e restore testado.
8. Observabilidade:
   - métricas;
   - tracing/logs;
   - alertas.

## Produção

1. Deploy com pipeline CI/CD.
2. Ambientes separados:
   - dev;
   - staging;
   - production.
3. Gestão de secrets.
4. Backups e disaster recovery.
5. Migrações com aprovação manual em produção.
6. Monitorização de custos de storage/bandwidth.
7. Proteção contra SSRF nas URLs de câmaras.
8. Content Security Policy revista.
9. Data retention e direito de remoção.
10. Auditoria legal/RGPD.

## Futuro / ML / Computer Vision

1. Dataset e validação humana:
   - labels;
   - crops;
   - origem;
   - split treino/validação/teste.
2. OpenCV/HSV simples em ROI:
   - fotos;
   - snapshots;
   - confidence;
   - needsHumanReview.
3. Classificador real de cor da bandeira.
4. Deteção automática da bandeira em imagem inteira.
5. Pipeline de observações ML como fonte ponderada, nunca verdade absoluta.
6. Avaliação contínua do modelo:
   - precisão por praia/câmara;
   - drift;
   - revisão humana.
7. Painel para comparar ML vs reports humanos.
