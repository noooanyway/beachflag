# Contribuir no BeachFlag

Começa por [instalar uma cópia local](docs/SETUP.md), ler [AGENTS.md](AGENTS.md) e a [arquitetura](docs/ARCHITECTURE.md). Para visão computacional, segue o [guia ML](docs/ML_HANDOFF.md).

No Windows, o percurso curto para novos colaboradores está em [COMECAR_WINDOWS.md](docs/COMECAR_WINDOWS.md): instalar Node 24/22, Docker Desktop e GitHub Desktop, clonar e abrir `Preparar-BeachFlag.cmd`. O resto da preparação é guiado; nos arranques seguintes usar `Iniciar-BeachFlag.cmd`.

Guia prático com mensagem pronta a enviar: [Colaborar com o JotaFan](docs/COLABORAR_COM_JOTAFAN.md).

## Acesso e trabalho em equipa

O repositório é `noooanyway/beachflag`. Um colaborador GitHub pode trabalhar no código depois de aceitar o convite; isso não cria uma conta nem concede permissões na aplicação. Cada pessoa usa o seu `.env`, PostgreSQL e contas locais.

Para trabalhar no painel sem criar uma conta, usa `LOCAL_ADMIN_BYPASS="true"` no `.env` e reinicia `pnpm dev`. Este modo só funciona com aplicação e base locais em desenvolvimento; as alterações ficam registadas como Administrador local. Define `false` para testar permissões e login reais. Ver [configuração](docs/SETUP.md#administração-local-sem-login).

Fluxo recomendado:

```powershell
git switch main
git pull --ff-only
git switch -c feat/ml-provider
# Implementar, testar e rever o diff.
git add CAMINHOS_DOS_FICHEIROS
git commit -m "Descrever a alteração concreta"
git push -u origin feat/ml-provider
```

No GitHub Desktop: **Fetch origin/Pull → New branch → rever Changes → Commit → Publish branch**. Abre uma PR em rascunho enquanto a implementação está em curso. Agentes Codex usam por omissão o prefixo `codex/` para branches novas.

Evita trabalhar diretamente em `main`. Não é uma afirmação de que existam regras de proteção configuradas: a política da equipa e a configuração do GitHub são coisas diferentes.

## Alterações pequenas e explicáveis

- Inspecionar o código, resumir o estado e definir um plano curto antes de uma alteração grande.
- Separar regras puras de UI, transporte HTTP e persistência.
- Escrever texto público em português de Portugal.
- Não transformar confiança numa votação por maioria simples.
- Não alterar migrations já aplicadas; acrescentar uma migration quando o schema muda.
- Não introduzir dependência obrigatória de ML na aplicação principal.
- Não guardar frames privados, tokens temporários, cookies ou credenciais no repositório.

## Verificação da PR

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm test:integration  # persistência/transações, quando aplicável
pnpm test:e2e         # fluxos de interface, quando aplicável
pnpm build
```

Para E2E, instalar Chromium uma vez (`pnpm exec playwright install chromium`), parar o servidor normal e usar a base local. Os testes usam esquemas descartáveis e a porta 3101. O build também exige o servidor de desenvolvimento parado.

Na descrição da PR, explicar problema, comportamento final, verificação, configuração/migrations necessárias e limites. Para UI, incluir demonstração; para ML, incluir dados/condições de utilização, erros, abstenções e identificação de simulação. O template de PR ajuda a não omitir estes pontos.

## CI e revisão

`.github/workflows/checks.yml` executa verificação de tipos, lint, auditoria de dependências de produção, testes unitários, PostgreSQL, Playwright e build. A existência do workflow não significa que todas as versões já tenham uma execução remota verde; consultar a execução da PR/commit.

Uma falha de fornecedor externo não deve tornar os testes básicos dependentes da internet. Usar fixtures sintéticas e mocks nos testes automáticos; as verificações de câmaras reais são pontuais e devem ser identificadas como tal.

## Documentação e pendentes

Atualizar o guia da funcionalidade e [OPEN_ISSUES.md](docs/OPEN_ISSUES.md) quando resolver uma limitação. Os relatórios datados permanecem históricos. Não reformatar todo o projeto para uma pequena alteração; `.editorconfig` define as convenções para os ficheiros editados.
