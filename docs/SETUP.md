# Instalação e contas locais

Informação pública de praias: APA, IPMA e Instituto Hidrográfico são consultados sem chaves nesta integração. A ponte opcional `FLAG_AI_URL` fica vazia por omissão; se quiseres usar o teu FLAG AI local, inicia esse serviço, configura `http://127.0.0.1:8000` e reinicia o BeachFlag. Ver [fontes, validade e ligação ao FLAG AI](OFFICIAL_BEACH_INFORMATION.md). Não é necessário iniciar esse serviço para usar a aplicação.

No Windows, o percurso guiado está em [COMECAR_WINDOWS.md](COMECAR_WINDOWS.md): instalar Node 24/22, Docker Desktop e GitHub Desktop; clonar e executar `Preparar-BeachFlag.cmd`. O pnpm é fornecido automaticamente pelo npm. Os passos abaixo são a alternativa manual ou para instalações existentes com PostgreSQL próprio.

## 1. Obter o projeto

```powershell
git clone https://github.com/noooanyway/beachflag.git
cd beachflag
pnpm install --frozen-lockfile
```

Usa Node.js 22 ou 24 e pnpm 10.13.1 (`npm install -g pnpm@10.13.1` se necessário). A CI usa Node 22. Cada colaborador deve ter a sua própria base local e o seu `.env`.

## 2. PostgreSQL

Podes usar o serviço PostgreSQL do Windows ou o Docker Compose do projeto:

```powershell
docker compose up -d postgres
```

O Compose usa PostgreSQL 16 em `localhost:5432`, base `beachflag`, utilizador/password de desenvolvimento `postgres`/`postgres` e um volume persistente. A CI e o ambiente original também foram usados com PostgreSQL 18. Não arranques o contentor na mesma porta de um serviço já instalado. Se necessário muda a porta do Compose e a ligação no `.env`.

## 3. Ambiente

```powershell
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No macOS/Linux, usa `cp .env.example .env`. Copia o segredo gerado para `RATE_LIMIT_SECRET`. Não substituas um `.env` que já esteja configurado.

| Variável | Utilização |
| --- | --- |
| `DATABASE_URL` | Ligação à tua base PostgreSQL, por exemplo o valor de desenvolvimento de `.env.example` |
| `RATE_LIMIT_SECRET` | Segredo persistente de pelo menos 32 caracteres para os contadores HMAC |
| `APP_URL` | `http://localhost:3000` localmente; origem HTTPS real em produção |
| `LOCAL_ADMIN_BYPASS` | `true` permite administração sem login apenas em desenvolvimento local; `false` exige autenticação |
| `CAMERA_SNAPSHOT_ALLOWED_HOSTS` | Hostnames HTTPS exatos autorizados para download de imagens; vazio recusa captura remota. Ver [câmaras](CAMERAS.md) |
| `PRIVATE_UPLOAD_DIR` | Diretório privado persistente; omissão `.local/uploads` |
| `UPLOAD_RETENTION_DAYS` | Acesso às imagens entre 1 e 365 dias; omissão 30 |
| `SMTP_*`, `MAIL_FROM` | Envio de emails; pode ficar vazio no desenvolvimento |
| `RATE_LIMIT_IP_HEADER` | Apenas atrás de proxy confiável que substitua o cabeçalho; vazio localmente |
| `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_ATTRIBUTION` | Fornecedor de cartografia e atribuição visível opcionais |

Sem SMTP, emails de desenvolvimento são guardados em `.local/mail`. Contêm ligações privadas de recuperação/verificação; não partilhar essa pasta.

## 4. Preparar dados

```powershell
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm exec prisma migrate status
pnpm prisma:seed
```

`migrate deploy` aplica migrations existentes, sem criar outras. Reserva `pnpm prisma:migrate` para desenvolver uma alteração deliberada do schema. Se aparecer um pedido de reset numa base com dados, para e investiga.

O seed só cria exemplos em falta, preserva contas/praias existentes e recusa `NODE_ENV=production`. Cria cinco praias e estas contas de demonstração, com `DevPassword123!`:

| Conta | Papel |
| --- | --- |
| `admin@example.com` | Administrador |
| `moderator@example.com` | Moderador |
| `trusted@example.com` | Utilizador confiável |
| `lifeguard@example.com` | Nadador-salvador de demonstração |
| `user@example.com` | Utilizador normal |

Estas credenciais são públicas e só servem uma base de desenvolvimento. Contas já existentes mantêm a sua password/papel; repetir o seed não é recuperação de acesso. Não partilhar a conta administrativa do proprietário com colaboradores.

## 5. Arrancar

No Windows, abre `Iniciar-BeachFlag.cmd`; para não abrir o browser:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/iniciar.ps1 -SemBrowser
```

O iniciador gera o segredo de rate limiting se faltar, gera Prisma, verifica migrations e executa manutenção de uploads. Fornece pnpm via npm se não estiver instalado e inicia o Compose quando `.env` tem `BEACHFLAG_MANAGED_POSTGRES="docker-compose"`, marca criada pelo preparador. Não aplica migrations nem corre o seed. Mantém a janela aberta; `Ctrl+C` termina o servidor. `Preparar-BeachFlag.cmd` é que aplica migrations/importa catálogos antes de o chamar.

Arranque manual:

```powershell
pnpm dev --hostname 127.0.0.1 --port 3000
```

Abre [localhost:3000](http://localhost:3000). A área administrativa fica em `/admin`. Com autenticação normal, o catálogo de câmaras exige **administrador**, mesmo que outras páginas admitam moderação.

### Administração local sem login

O `.env.example` ativa `LOCAL_ADMIN_BYPASS="true"`. Num `.env` existente, acrescenta essa linha e reinicia a aplicação. `pnpm dev` escuta por omissão apenas em `127.0.0.1`. Abre diretamente [o painel](http://localhost:3000/admin) ou [as câmaras](http://localhost:3000/admin/cameras). O painel mostra um aviso e regista alterações como **Administrador local (desenvolvimento)**, sem criar password ou cookie de sessão. As contas e os reports públicos mantêm a autenticação normal.

A opção exige `NODE_ENV=development`, endereços da aplicação e pedido em loopback (`localhost`, `127.0.0.1` ou `::1`), a porta de `APP_URL` e base de dados local. É ignorada em produção e testes. Cada colaborador usa a sua instalação e base; não exponhas este modo através de túneis ou proxies. Para testar o login real, define `LOCAL_ADMIN_BYPASS="false"` e reinicia.

## 6. Catálogos opcionais

```powershell
pnpm beaches:import
pnpm beaches:import --apply
pnpm cameras:import
pnpm cameras:import --apply
```

O primeiro comando de cada par simula; o segundo guarda. O manifesto de câmaras já está versionado, pelo que não precisas de pesquisar a internet para o importar. `pnpm cameras:discover` atualiza esse manifesto a partir dos fornecedores e deve ter o diff revisto antes de commit.

## Problemas frequentes

| Sintoma | Verificação |
| --- | --- |
| `Sem permissão` nas câmaras | No modo local, confirmar `LOCAL_ADMIN_BYPASS=true`, `APP_URL`, base local e reiniciar `pnpm dev`; com autenticação normal, entrar com uma conta admin desta base |
| Porta 3000 ocupada | Usar o servidor existente ou fechar a janela anterior; não arrancar várias instâncias sem necessidade |
| Falha PostgreSQL | Confirmar serviço/contentor, porta e `DATABASE_URL` |
| HTTP 503 nas escritas | Confirmar `RATE_LIMIT_SECRET` e ligação à base |
| Origens recusadas | Usar consistentemente a origem de `APP_URL`, especialmente ao alternar localhost/127.0.0.1 |
| Só aparecem cinco praias | Executar a importação APA; clonar o Git não copia a base do proprietário |
| Feed Beachcam dá erro | Renovar a ligação; assinatura temporária, rede, codecs e fornecedor podem falhar; ver [câmaras](CAMERAS.md) |

`localhost` aponta para o computador de quem abre a página. O JotaFan não acede ao teu servidor local através desse endereço: deve arrancar uma cópia própria ou usar um ambiente de colaboração publicado e preparado para isso.

## Visibilidade do catálogo

O site público inclui apenas praias costeiras e de estuário ativas. As interiores e por classificar mantêm-se na administração. Instalações existentes devem aplicar a migração de categorias antes de iniciar esta versão; ver [PUBLIC_BEACH_SCOPE.md](PUBLIC_BEACH_SCOPE.md).
