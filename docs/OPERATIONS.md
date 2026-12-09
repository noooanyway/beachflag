# Operação, validação e limpeza

## Verificação de alterações

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm test:integration
pnpm exec playwright install chromium  # uma vez
pnpm test:e2e
pnpm test:e2e:local-admin
pnpm build
```

`pnpm test` ignora intencionalmente a integração PostgreSQL sem uma base de teste. Os runners `test:integration`/`test:e2e` criam esquemas `beachflag_*_test_*`, aplicam migrations e removem apenas esses esquemas. Exigem PostgreSQL em localhost/127.0.0.1 e permissão para criar esquemas.

Executar E2E e build com o servidor normal parado. Evitar várias compilações Next e suites pesadas simultâneas na mesma máquina; os testes de navegação têm limites de tempo reais. O runner restaura `next-env.d.ts` e `tsconfig.json` após E2E.

## Imagens privadas

O E2E normal força `LOCAL_ADMIN_BYPASS=false` para verificar autenticação real. A suite `test:e2e:local-admin` usa outra base isolada e verifica o acesso administrativo sem cookie, a auditoria e a proteção contra origens externas. Em desenvolvimento local, o atalho também permite ao administrador consultar imagens privadas; em produção aplica-se a sessão normal.

Imagens são descodificadas por Sharp, normalizadas para JPEG sem EXIF/GPS e guardadas fora de `public`, em `PRIVATE_UPLOAD_DIR`. Limites: 8 MiB, 25 milhões de píxeis na entrada e 4096 píxeis por lado na saída. Acesso depende de sessão e autorização, incluindo fotografias anónimas só para moderação.

```powershell
pnpm uploads:maintain
pnpm uploads:maintain --apply
```

A manutenção simula por omissão. Com `--apply`, migra uploads públicos antigos, limpa imagens fora da retenção, órfãos com mais de 24 horas e mensagens de email locais antigas. A auditoria e os registos permanecem, mesmo quando o ficheiro expira. O iniciador Windows executa manutenção no arranque; um alojamento permanente precisa de agendamento próprio.

As pastas legadas `public/uploads/*` só mantêm `.gitkeep` para compatibilidade da migração; não são o destino de novos uploads.

## Backup e ensaio de restauro

Parar a aplicação para manter coerência entre base e imagens:

```powershell
pnpm backup:local
pnpm backup:verify
```

O backup contém dump PostgreSQL, imagens privadas e manifesto de hashes em `.local/backups`. Não contém `.env`: conservar a configuração separadamente. `backup:verify` verifica hashes e restaura numa base nova `beachflag_restore_test_*`, sem substituir a base de trabalho. Exige permissão `CREATEDB` e clientes PostgreSQL compatíveis.

No Windows, a localização por omissão dos clientes é PostgreSQL 18. Noutra instalação, definir `PG_DUMP_PATH`/`PG_RESTORE_PATH`. O Compose usa PostgreSQL 16; não mudar a versão de um volume existente sem plano de migração.

## O que pode ser limpo

| Conteúdo | Tratamento |
| --- | --- |
| `.next`, `.next-e2e`, `*.tsbuildinfo` | Cache regenerável; limpar apenas com o respetivo servidor parado |
| `test-results`, `playwright-report`, `coverage` | Resultados regeneráveis; conservar enquanto ajudam a investigar uma falha |
| `.local/cameras/*.html`, `*.js` | Cópias locais de investigação; não são configuração da app |
| `.local/ml-demo` | Demonstração sintética regenerável com `pnpm ml:demo` |
| `.local/uploads`, `.local/backups`, `.local/mail`, `.env` | Dados privados; não tratar como cache nem publicar |
| `prisma/migrations` | Histórico aplicado; não apagar/renomear para limpar |

A revisão de documentação não exige apagar imagens, contas, praias ou backups. Preferir manutenção com simulação e alvos explícitos a comandos genéricos de limpeza recursiva.

## Antes de produção

Ainda é necessário preparar alojamento persistente, HTTPS, SMTP, proxy/IP confiável, políticas de privacidade/remoção, autenticação forte de administração, backups externos, logs/alertas e ensaio das migrations numa cópia com dados. Ver [pendentes](OPEN_ISSUES.md). Ter CI e testes locais não equivale a uma auditoria de segurança completa ou a um piloto real.
