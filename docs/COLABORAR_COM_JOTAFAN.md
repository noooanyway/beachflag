# Colaborar com o JotaFan

## Acesso ao repositório

O código está em [noooanyway/beachflag](https://github.com/noooanyway/beachflag). O convite ao utilizador **JotaFan** foi enviado anteriormente; confirmar o estado atual em **Settings → Collaborators**. Se estiver pendente, ele precisa de o aceitar na conta JotaFan. Se já não existir, o proprietário pode usar **Add people**, procurar JotaFan e enviar um novo convite. Não partilhar contas GitHub.

O procedimento de convites está na [documentação oficial](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository). Este guia não afirma que o convite já foi aceite ou que a branch principal está protegida.

## Primeiro arranque no Windows

Seguir [COMECAR_WINDOWS.md](COMECAR_WINDOWS.md): instalar **GitHub Desktop, Node 24/22 e Docker Desktop**, abrir Docker, clonar o repositório e executar **Preparar-BeachFlag.cmd**. A preparação instala as dependências do projeto, prepara a base local e importa os catálogos. Depois, usar **Iniciar-BeachFlag.cmd** nos arranques seguintes.

Cada computador tem a sua base e `.env`. Git partilha código e ficheiros versionados; não sincroniza as praias revistas, reports ou amostras guardados na base do outro. O admin local está preparado para desenvolvimento sem login; não é necessário usar a conta do proprietário. `localhost:3000` abre sempre a instalação do próprio computador.

Não é necessário Python, CUDA ou um modelo para arrancar a app. Se a implementação ML precisar de Python, o JotaFan deve fornecer a versão e dependências próprias desse serviço num ficheiro reproduzível, mantendo o site independente dele.

## Rotina no GitHub Desktop

1. Antes de começar: selecionar `main`, fazer **Fetch origin** e **Pull origin**, quando disponível.
2. Criar uma branch para a tarefa, por exemplo `feat/jotafan-vision-provider` ou `feat/jotafan-ml-evaluation`. Para alterações feitas por Codex, usar `codex/`.
3. Implementar uma entrega pequena e rever **Changes**. Evitar alterar ao mesmo tempo o mesmo ficheiro que o outro colaborador está a editar.
4. Fazer **Commit**, depois **Publish branch** ou **Push origin**.
5. Abrir **Create Pull Request**, inicialmente em rascunho. Explicar o que mudou, como testar e os limites; pedir revisão ao proprietário.
6. Depois da revisão e dos testes, o proprietário integra a PR. Ambos voltam a `main` e fazem Fetch/Pull antes da tarefa seguinte.

É possível [criar uma PR a partir do GitHub Desktop](https://docs.github.com/en/desktop/working-with-your-remote-repository-on-github-or-github-enterprise/creating-an-issue-or-pull-request-from-github-desktop) depois de publicar a branch. Não é necessário criar outro repositório para esta colaboração.

Se houver conflito, parar a integração e comparar as duas alterações no ficheiro; não escolher «ficar com a minha versão» sem compreender o que se perde. Confirmar o resultado com quem fez a outra alteração antes de concluir.

## Primeira tarefa ML recomendada

Ler [ML_HANDOFF.md](ML_HANDOFF.md), executar `pnpm ml:demo` e implementar uma experiência offline que respeite `FlagVisionProvider`, inicialmente com imagens sintéticas ou exemplos autorizados. Documentar dependências, métricas e abstenção (`unknown`). Na época atual, o vídeo pode funcionar sem haver bandeiras hasteadas: isso não justifica inventar labels ou publicar observações públicas.

Consultar [CAMERA_AUDIT.md](CAMERA_AUDIT.md) para reprodução e associações pendentes. Não confundir uma sugestão automática de praia com associação confirmada. Não incluir `.env`, vídeos/frames privados, tokens de transmissão ou pesos grandes no Git. Os contratos/testes podem ser partilhados no repositório; conjuntos de dados devem ter armazenamento e condições de utilização definidos.

## Mensagem pronta a enviar

> O projeto está em https://github.com/noooanyway/beachflag. Confirma que aceitaste o convite na conta JotaFan. No Windows, instala GitHub Desktop, Node 24/22 e Docker Desktop; abre o Docker, clona o projeto e executa Preparar-BeachFlag.cmd. Depois abre http://localhost:3000/admin. O guia está em docs/COMECAR_WINDOWS.md. Para ML, começa por docs/ML_HANDOFF.md e pnpm ml:demo. Cria uma branch própria, faz commit/push e abre uma PR em rascunho para eu rever. Cada um tem a sua base local; não precisamos de partilhar passwords nem o .env. Nesta época, vamos preparar e testar offline, porque pode não haver bandeiras nas câmaras.
