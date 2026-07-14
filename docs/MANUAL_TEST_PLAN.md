# BeachFlag Manual Test Plan

Objetivo: validar localmente os fluxos principais antes de qualquer beta.

## 1. Setup PostgreSQL

- [ ] Confirmar que Docker está disponível.
- [ ] Arrancar PostgreSQL:

```bash
docker compose up -d postgres
```

- [ ] Confirmar que a porta `5432` está disponível.

## 2. Configurar `.env`

- [ ] Criar `.env` a partir de `.env.example`.
- [ ] Confirmar `DATABASE_URL`.
- [ ] Não usar credenciais de produção em local.

## 3. Instalar dependências

```bash
pnpm install
```

- [ ] Confirmar que não há erros de instalação.

## 4. Migrations

```bash
pnpm prisma:migrate
```

- [ ] Confirmar que as 3 migrations são aplicadas ou já estão aplicadas.
- [ ] Confirmar que não houve pedido de reset.
- [ ] Se houver pedido de reset, parar e investigar antes de continuar.

Validar estado:

```bash
pnpm prisma migrate status
```

- [ ] Confirmar "Database schema is up to date".

## 5. Seed

```bash
pnpm prisma:seed
```

- [ ] Confirmar praias seed: Carcavelos, Costa da Caparica, Guincho, Nazaré,
  Matosinhos.
- [ ] Confirmar utilizadores seed:
  - `admin@example.com`
  - `moderator@example.com`
  - `trusted@example.com`
  - `lifeguard@example.com`
  - `user@example.com`

## 6. Dev Server

```bash
pnpm dev
```

- [ ] Abrir `http://localhost:3000`.
- [ ] Confirmar que a homepage carrega sem erro.
- [ ] Confirmar disclaimer visível.

## 7. Fluxo Anónimo

- [ ] Abrir homepage sem login.
- [ ] Ver lista de praias.
- [ ] Abrir detalhe de uma praia.
- [ ] Confirmar bandeira atual, confiança, estado e histórico.
- [ ] Submeter report anónimo sem foto.
- [ ] Confirmar mensagem de sucesso.
- [ ] Repetir report igual rapidamente.
- [ ] Confirmar erro amigável de anti-spam.
- [ ] Submeter report com cor diferente.
- [ ] Confirmar que o sistema aceita como possível mudança.

## 8. Fluxo Autenticado

- [ ] Abrir `/login`.
- [ ] Entrar com `user@example.com` / `DevPassword123!`.
- [ ] Abrir `/account`.
- [ ] Confirmar dados de conta, total de reports e reputação.
- [ ] Abrir `/account/reports`.
- [ ] Submeter report autenticado numa praia.
- [ ] Confirmar que aparece no histórico da conta.
- [ ] Fazer logout.

## 9. Admin

- [ ] Entrar com `admin@example.com` / `DevPassword123!`.
- [ ] Abrir `/admin`.
- [ ] Confirmar cards do dashboard.
- [ ] Confirmar secção "Praias que precisam de atenção".
- [ ] Abrir `/admin/reports`.
- [ ] Filtrar reports por praia/cor/sourceType/últimas 24h.
- [ ] Abrir `/admin/beaches`.
- [ ] Editar dados básicos de uma praia.
- [ ] Confirmar `ModerationEvent` no detalhe da praia.
- [ ] Abrir detalhe admin de uma praia.
- [ ] Recalcular estado.
- [ ] Aplicar override manual.
- [ ] Confirmar estado público com override.
- [ ] Remover override.
- [ ] Confirmar recálculo.

## 10. Moderator

- [ ] Entrar com `moderator@example.com` / `DevPassword123!`.
- [ ] Abrir `/admin`.
- [ ] Confirmar acesso ao dashboard.
- [ ] Abrir `/admin/moderation`.
- [ ] Gerar fila de moderação.
- [ ] Marcar item como "em revisão".
- [ ] Resolver ou dispensar item.
- [ ] Tentar abrir `/admin/users`.
- [ ] Confirmar bloqueio para ações admin-only.

## 11. Fonte Verificada

- [ ] Entrar com `lifeguard@example.com` / `DevPassword123!`.
- [ ] Submeter report numa praia.
- [ ] Confirmar sourceType de fonte verificada nos reports/admin.
- [ ] Confirmar que o report tem peso superior no cálculo.

## 12. Report com Foto

- [ ] Abrir detalhe de praia.
- [ ] Submeter report com foto JPEG/PNG/WebP válida.
- [ ] Confirmar que o upload termina com sucesso.
- [ ] Confirmar ficheiro em `public/uploads/evidence`.
- [ ] Confirmar evidência no histórico/admin.
- [ ] Tentar ficheiro inválido ou vazio.
- [ ] Confirmar erro amigável.

## 13. Validação/Rejeição de Foto

- [ ] Entrar como admin ou moderator.
- [ ] Abrir `/admin/photo-evidence`.
- [ ] Validar uma foto pendente.
- [ ] Confirmar `ModerationEvent`.
- [ ] Confirmar `ReputationEvent` no utilizador autenticado, se existir.
- [ ] Confirmar recálculo do estado.
- [ ] Rejeitar outra foto com motivo.
- [ ] Confirmar reputação negativa correspondente.

## 14. Câmaras e Snapshots

- [ ] Entrar como admin.
- [ ] Abrir `/admin/cameras`.
- [ ] Criar câmara associada a uma praia.
- [ ] Preencher `snapshotUrl`, `streamUrl`, modo e ROI JSON.
- [ ] Guardar.
- [ ] Abrir detalhe da câmara.
- [ ] Capturar snapshot por URL, se houver URL válida.
- [ ] Fazer upload manual de snapshot.
- [ ] Confirmar ficheiro em `public/uploads/camera-snapshots`.
- [ ] Marcar snapshot como usable/unusable.

## 15. Geolocalização e Favoritos

- [ ] Abrir homepage em browser com permissões limpas.
- [ ] Clicar em "Usar a minha localização".
- [ ] Autorizar permissão.
- [ ] Confirmar praias próximas e distâncias.
- [ ] Negar permissão noutro perfil/janela.
- [ ] Confirmar fallback sem erro fatal.
- [ ] Marcar praia como favorita.
- [ ] Recarregar página.
- [ ] Confirmar favorito persistido localmente.

## 16. Reputação e Moderação

- [ ] Entrar como admin.
- [ ] Abrir `/admin/users`.
- [ ] Abrir detalhe de um utilizador.
- [ ] Confirmar histórico de reports.
- [ ] Confirmar eventos de reputação.
- [ ] Aplicar ajuste manual de reputação.
- [ ] Confirmar alteração no score e evento de auditoria.
- [ ] Abrir `/admin/moderation`.
- [ ] Gerar fila.
- [ ] Confirmar dedupe: gerar fila duas vezes não deve criar duplicados óbvios.
- [ ] Abrir `/admin/conflicts`.
- [ ] Confirmar praias em conflito/stale/low confidence/no data.

## 17. Casos de Erro

- [ ] Login com password errada.
- [ ] Registo com email inválido.
- [ ] Acesso admin sem login.
- [ ] Acesso admin com utilizador normal.
- [ ] Conta suspensa a tentar reportar.
- [ ] Upload demasiado grande.
- [ ] Upload com MIME inválido.
- [ ] Snapshot URL inválida.
- [ ] API admin sem cookie.
- [ ] API admin com role insuficiente.

## 18. Verificações Técnicas

```bash
pnpm prisma validate
pnpm prisma:generate
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

- [ ] Todos os comandos passam.
- [ ] Se algum comando falhar, registar output, causa provável e severidade em
  `docs/OPEN_ISSUES.md`.
