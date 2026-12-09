# BeachFlag

Aplicação web em português de Portugal para reportar, validar e consultar bandeiras de praia. As observações têm validade temporal e são agregadas por um motor de confiança; não há votação por maioria simples.

**A plataforma é colaborativa e não substitui a sinalização oficial, os nadadores-salvadores, autoridades ou instruções de segurança no local.**

## Começar

**Primeira instalação no Windows:** segue [este guia curto](docs/COMECAR_WINDOWS.md). Depois de instalar Node.js 24, Docker Desktop e GitHub Desktop, clona o projeto e abre **[Preparar-BeachFlag.cmd](Preparar-BeachFlag.cmd)**. O ficheiro prepara dependências, base e catálogos e chama o iniciador. Nos arranques seguintes, usa `Iniciar-BeachFlag.cmd`.

Requisitos: Node.js 22 ou 24, pnpm 10.13.1 e PostgreSQL (16 ou 18). Docker é uma alternativa ao serviço PostgreSQL instalado.

Numa cópia nova, segue o [guia de instalação](docs/SETUP.md). Num ambiente Windows já configurado, abre **[Iniciar-BeachFlag.cmd](Iniciar-BeachFlag.cmd)**. O iniciador preserva o `.env`, verifica migrations, prepara armazenamento privado e abre o site em [localhost:3000](http://localhost:3000).

```powershell
pnpm install --frozen-lockfile
# Copiar .env.example para .env e preencher DATABASE_URL e RATE_LIMIT_SECRET.
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm prisma:seed  # apenas numa base de desenvolvimento
pnpm dev
```

O seed cria contas de demonstração quando não existem. A conta `admin@example.com` usa a password de demonstração `DevPassword123!`. Repetir o seed preserva contas e praias existentes; não recupera passwords nem altera permissões. Nunca o uses para preparar produção ou para substituir a conta de outra pessoa.

## O que já funciona

Em desenvolvimento local, `LOCAL_ADMIN_BYPASS="true"` permite abrir [o painel administrativo](http://localhost:3000/admin) sem login. A opção vem no `.env.example`; em instalações existentes acrescenta-a ao `.env` e reinicia. Consulta as condições no [guia de instalação](docs/SETUP.md#administração-local-sem-login). Produção mantém a autenticação.

| Área | Comportamento implementado |
| --- | --- |
| Bandeiras | Scores ponderados, histerese, conflitos, expiração e distinção entre cor atual e última observação |
| Praias e mapa | Importação APA, pesquisa/filtros, Leaflet/OpenStreetMap, agrupamento de marcadores e regiões |
| Reports e moderação | Confirmar/reportar no telemóvel, fotografias privadas, rejeição com motivo e correções temporárias auditadas |
| Contas | Sessões HTTP-only, papéis, recuperação de password, confirmação de email e revogação de sessões; SMTP por configurar no alojamento |
| Câmaras | [Mapa administrativo](http://localhost:3000/admin/cameras/map) com filtros, origem das coordenadas e localização auditada; descoberta, revisão, pré-visualização e amostras |
| Preparação ML | [Cinco candidatas para revisão](docs/ML_CAMERAS.md), diagnóstico de playlists, ROI normalizada validada, interface/mock e publicação protegida; sem modelo real |
| Qualidade | Testes unitários/API, PostgreSQL isolado, Playwright, CI e backup/restauro locais |

Referência da recolha local de 8/12/2026: 766 praias (761 APA + cinco exemplos), 276 páginas de câmaras, 89 candidatas associadas a 73 praias e 187 fontes por associar. **Estes números descrevem a recolha local, não uma instalação nova nem emissões verificadas em permanência.**

## Documentação por tarefa

| Quero… | Guia |
| --- | --- |
| Instalar, arrancar ou resolver acesso ao admin | [Instalação e contas locais](docs/SETUP.md) |
| Compreender o motor, os dados e os módulos | [Arquitetura](docs/ARCHITECTURE.md) |
| Importar câmaras e testar uma transmissão | [Câmaras e diagnóstico](docs/CAMERAS.md) |
| Começar a trabalhar na visão computacional | [Guia ML](docs/ML_HANDOFF.md) |
| Consultar endpoints e contratos | [API](docs/API.md) |
| Executar testes, backups e manutenção | [Operação e validação](docs/OPERATIONS.md) |
| Contribuir em equipa e preparar uma PR | [Contribuir](CONTRIBUTING.md) |
| Saber o que está incompleto ou arriscado | [Revisão atual](docs/PROJECT_AUDIT.md), [pendentes](docs/OPEN_ISSUES.md), [roadmap](docs/ROADMAP_REMAINING.md) |
| Demonstrar os fluxos no browser | [Roteiro de demonstração](docs/MANUAL_TEST_PLAN.md) |
| Consultar decisões e relatórios antigos | [Índice e histórico](docs/README.md) |

## Comandos frequentes

```powershell
pnpm test
pnpm typecheck
pnpm lint
pnpm test:integration
pnpm exec playwright install chromium  # uma vez
pnpm test:e2e
pnpm build

pnpm beaches:import          # simulação; --apply para guardar
pnpm cameras:discover        # atualiza o manifesto versionado de fontes
pnpm cameras:import          # simulação; --apply para guardar
pnpm uploads:maintain        # simulação; --apply para executar
pnpm backup:local            # aplicação parada
pnpm backup:verify           # restauro numa base descartável
```

Os testes de integração e E2E criam esquemas temporários numa base **local**. Não usam o seed da aplicação nem alteram as praias/contas de trabalho. Executa a suite de navegação com o servidor normal parado para evitar concorrência de compilação. O build também deve ser feito com o servidor de desenvolvimento parado.

## Limites atuais

- Não há deteção real da bandeira, treino, dataset autorizado, captura periódica ou autenticação própria para um serviço ML.
- A pré-visualização verifica reprodução enquanto a página está aberta; não comprova a hora de captação nem monitoriza todas as câmaras.
- O piloto no terreno, verificação de entidades, alojamento, políticas de dados e operação de produção continuam pendentes.
- Favoritos são locais ao browser. PWA, notificações e integração com FLAG AI não estão implementados.

## Estrutura

```text
src/domain/       regras puras: bandeiras, confiança, câmaras, ML, reputação
src/lib/db/       persistência e transações Prisma
src/lib/cameras/  resolução de feeds e armazenamento de amostras
src/app/          páginas e API Next.js
src/components/   interface pública e administrativa
src/data/         manifesto de fontes públicas e verificações pontuais
prisma/           schema, migrations e seed de desenvolvimento
scripts/          importação, testes isolados, manutenção e backups
tests/           testes unitários, API, integração e navegação
docs/             documentação atual e relatórios históricos
.local/           dados privados/temporários ignorados pelo Git
```

Não publiques `.env`, cookies, backups, mensagens de recuperação, fotografias privadas ou ligações temporárias assinadas. O acesso ao repositório GitHub e o papel de administrador na aplicação são permissões independentes.
