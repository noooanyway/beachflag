# Começar no Windows

Este é o percurso de primeira instalação para um colaborador. Cada pessoa tem uma cópia local da app e da base; clonar o Git não copia contas, reports ou imagens privadas do outro computador.

## Instalar uma vez

1. [GitHub Desktop](https://desktop.github.com/download/) para obter o código e enviar alterações.
2. [Node.js 24](https://nodejs.org/en/download) (22 também é suportado). Selecionar essa versão no site, em vez de assumir que a versão destacada é a usada no projeto. Manter a instalação do npm.
3. [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/) para a base PostgreSQL. Abrir e concluir os passos de WSL/virtualização/reinício que o instalador indicar. Usar Linux containers e aguardar que Docker fique pronto.

Não é preciso instalar PostgreSQL, pnpm, Python, CUDA ou um modelo ML à parte para abrir a aplicação por este percurso. Se já tens PostgreSQL, podes usar a [configuração manual](SETUP.md) e dispensar Docker.

## Obter e preparar

1. No GitHub Desktop, usar **File → Clone repository → URL**, com `https://github.com/noooanyway/beachflag.git`.
2. Abrir a pasta clonada e executar **Preparar-BeachFlag.cmd**.
3. Aguardar o fim. O primeiro arranque precisa de internet e pode demorar alguns minutos.

O preparador verifica os requisitos, fornece pnpm 10.13.1 através do npm sem alterar a instalação global, instala dependências, cria `.env` se não existir, inicia PostgreSQL pelo Compose numa instalação nova, aplica migrations existentes e importa praias APA/fontes de câmaras. Depois chama o iniciador, que gera o segredo local quando faltar e abre o browser. Não pede passwords administrativas nem treina ML.

Para uma base nova, a porta 5432 tem de estar disponível. Se estiver ocupada, o preparador para com instruções; não reutiliza nem apaga automaticamente outra base. Um `.env` existente é preservado e tem de apontar para uma base local disponível. Não há reset automático nem cópia dos dados privados do proprietário. Migrations e importações alteram apenas a base local configurada.

## Nas próximas vezes

Abrir Docker Desktop e executar **Iniciar-BeachFlag.cmd**. Quando a base foi criada pelo preparador, o iniciador volta a ligar o serviço PostgreSQL do projeto. Manter a janela aberta; `Ctrl+C` termina a app. O contentor da base pode continuar ligado, com os dados num volume persistente.

- Site: [localhost:3000](http://localhost:3000).
- Admin local sem login: [admin](http://localhost:3000/admin).
- Trabalho de câmaras/ML: [Preparação ML](http://localhost:3000/admin/cameras/ml-preparation) e [guia ML](ML_HANDOFF.md).

Para receber alterações de código, fazer **Fetch origin/Pull** no GitHub Desktop. Se houver alterações de dependências/migrations/catálogos, parar a app e repetir a preparação. Trabalhar numa branch própria e enviar uma PR; não partilhar o `.env`, imagens privadas ou passwords.

## Se algo falhar

| Mensagem | O que fazer |
| --- | --- |
| Node/npm em falta ou versão não suportada | Instalar Node 24 ou 22; reabrir a janela/ficheiro depois da instalação |
| Docker indisponível | Abrir Docker Desktop e concluir eventuais passos de WSL/reinício; aguardar que fique pronto |
| Porta 5432 ocupada | Usar a configuração manual para a tua base existente ou escolher outra porta no Compose e no `.env` |
| Base remota recusada | Este preparador é local; usar PostgreSQL no próprio computador |
| Importação APA falhou | Verificar internet e repetir a preparação; não foi feito reset. Para arrancar sem importar, usar a opção abaixo e depois o iniciador |
| Admin pede login | Confirmar `LOCAL_ADMIN_BYPASS=true`, `APP_URL=http://localhost:3000` e base local no `.env`, e reiniciar |

Só verificar requisitos, sem instalar ou alterar ficheiros/dados:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/preparar.ps1 -Verificar
```

Preparar sem importar catálogos (o mapa pode ficar vazio numa base nova):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/preparar.ps1 -SemCatalogos
```

Esse comando direto não abre o site; no fim usar `Iniciar-BeachFlag.cmd`. O duplo clique em `Preparar-BeachFlag.cmd` encadeia ambos automaticamente.
