# BeachFlag

Aplicação web portuguesa para reportar, validar e apresentar a bandeira atual
das praias. A plataforma é colaborativa e não substitui a sinalização oficial,
nadadores-salvadores, autoridades locais ou instruções de segurança no local.

## Stack

- Next.js com App Router
- TypeScript
- Tailwind CSS
- PostgreSQL
- Prisma
- pnpm
- Vitest

## Requisitos

- Node.js
- pnpm
- Docker para PostgreSQL local, ou PostgreSQL remoto

## Instalar dependências

```bash
pnpm install
```

## PostgreSQL local

```bash
docker compose up -d postgres
```

O serviço local usa:

- host: `localhost`
- porta: `5432`
- user: `postgres`
- password: `postgres`
- database: `beachflag`

## Configurar ambiente

```bash
cp .env.example .env
```

Atualiza `DATABASE_URL` com a ligação PostgreSQL pretendida.

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/beachflag?schema=public"
```

## Prisma

```bash
pnpm prisma:generate
pnpm prisma:migrate
pnpm prisma:seed
```

O seed cria praias portuguesas de exemplo: Carcavelos, Costa da Caparica,
Guincho, Nazaré e Matosinhos.

## Desenvolvimento

### Catálogo oficial de praias

O catálogo APA/SNIAmb pode ser importado com códigos oficiais e coordenadas.
Primeiro aplica as migrations com `pnpm exec prisma migrate deploy`.

```powershell
pnpm beaches:import
pnpm beaches:import --apply
```

O primeiro comando simula a importação e o segundo guarda os registos.
A importação repetida usa o código APA para atualizar sem duplicar.
Históricos e os cinco exemplos de desenvolvimento são preservados.
O serviço consultado devolveu 761 praias em 8 de dezembro de 2026.
A cobertura corresponde ao catálogo publicado e pode variar com a edição.
As novas praias começam sem bandeira reportada.

O mapa usa Leaflet e OpenStreetMap, com marcadores agrupados, regiões e filtros.
O fornecedor de cartografia pode ser configurado nas variáveis opcionais de
`.env.example`. Mantém a atribuição visível e respeita os limites do fornecedor.
Consulta `docs/RELATORIO_2026-12-08.md` para a revisão completa e limitações.

### Arranque com duplo clique (Windows)

Abre `Iniciar-BeachFlag.cmd`. Verifica as dependências, gera o cliente Prisma,
confirma a ligação e o estado das migrations, inicia a aplicação e abre o browser
quando a página responder. Mantém a janela aberta; usa `Ctrl+C` para parar.
O servidor fica limitado ao computador local (`127.0.0.1:3000`).

O PostgreSQL tem de estar ligado (serviço Windows ou `docker compose up -d postgres`).
O script preserva o `.env` existente e não aplica migrations nem executa o seed.
Numa base de desenvolvimento nova, configura `DATABASE_URL` e executa uma vez:

```powershell
pnpm install --frozen-lockfile
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm prisma:seed
```

O seed cria contas de demonstração com passwords conhecidas: usa-o apenas em desenvolvimento.
Para arrancar sem abrir o browser: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/iniciar.ps1 -SemBrowser`.

### Arranque manual

```bash
pnpm dev
```

A app fica disponível em `http://localhost:3000`.

## Limites contra abuso

Os contadores ficam no PostgreSQL e são incrementados de forma atómica.
As tentativas contam mesmo quando o pedido é inválido ou a operação falha.
Quando o limite é atingido, a API responde HTTP 429 com `Retry-After` em segundos
e uma mensagem em português. Uma tentativa bloqueada não prolonga a janela.

| Operação | Por rede | Por conta ou email |
|---|---|---|
| Login | 30 tentativas / 15 minutos | 10 tentativas / 15 minutos por email |
| Registo | 5 tentativas / hora | 3 tentativas / hora por email |
| Observações | 40 tentativas / 10 minutos | 20 tentativas / hora por conta autenticada |
| Uploads | 6 tentativas / 10 minutos | 6 tentativas / 10 minutos por conta autenticada |

O limite de rede das observações é independente da chave anónima e da praia.
Uploads partilham o orçamento entre fotografias de reports e snapshots manuais.
O intervalo anti-spam de reports por fonte continua a aplicar-se.

Configura `RATE_LIMIT_SECRET` no `.env` com um segredo estável de pelo menos
32 caracteres. O arranque Windows gera-o automaticamente se estiver em falta.
Para um arranque manual, podes gerar um valor com:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Guarda esse valor apenas no `.env` ou no gestor de segredos do alojamento.
Todas as instâncias devem usar o mesmo segredo e a mesma base de dados.
Os contadores guardam hashes HMAC, sem o IP ou email em texto simples.
Se a proteção estiver indisponível, estas operações respondem HTTP 503.

O Next.js não fornece o endereço de rede diretamente nestes route handlers.
Por omissão, `RATE_LIMIT_IP_HEADER` fica vazio e todos os clientes usam um
orçamento de rede partilhado. Antes de publicar atrás de um reverse proxy,
configura o nome do cabeçalho que **esse proxy substitui por um único IP**,
por exemplo `x-real-ip`, e impede acesso direto à origem. Não confies num
cabeçalho que o visitante pode escolher. Cabeçalhos ausentes, inválidos ou com
cadeias de endereços usam o orçamento partilhado.

Pedidos JSON destas operações são limitados a 16 KiB. Formulários com fotos
aceitam até 8 MiB mais 64 KiB de overhead; o ficheiro continua limitado a 8 MiB.
O limite é verificado também nos bytes recebidos, mesmo sem `Content-Length`.
Os contadores expirados há mais de 24 horas são limpos em lotes durante o uso.

Os testes de integração PostgreSQL ficam em `tests/integration/rate-limit.test.ts`.
Para os executar, migra primeiro um esquema local descartável cujo nome comece
por `beachflag_rate_limit_test_`, define `RATE_LIMIT_TEST_DATABASE_URL` com
esse URL e executa `pnpm exec vitest run tests/integration/rate-limit.test.ts`.
A suite normal salta estes dois testes quando esse ambiente não foi indicado.

## Autenticação e roles

O seed cria utilizadores de desenvolvimento com a password:

```text
DevPassword123!
```

Contas disponíveis:

- `admin@example.com` - Administrador
- `moderator@example.com` - Moderador
- `trusted@example.com` - Utilizador confiável
- `lifeguard@example.com` - Nadador-salvador
- `user@example.com` - Utilizador normal

Páginas públicas:

- `http://localhost:3000/login`
- `http://localhost:3000/register`
- `http://localhost:3000/account`
- `http://localhost:3000/account/reports`

Roles suportadas:

- `normal_user`: pode reportar bandeiras e enviar fotos;
- `trusted_user`: reports com maior peso;
- `lifeguard`, `concessionaire`, `municipality`: fontes verificadas com peso alto;
- `moderator`: pode rever e rejeitar observações, aplicar correções temporárias e consultar evidência e snapshots;
- `admin`: acesso total, incluindo gestão de praias, câmaras, utilizadores e ajustes de reputação.

O painel admin usa sessão por cookie HTTP-only:

```text
http://localhost:3000/admin
```

Para chamar APIs admin com `curl`, faz login e guarda cookies:

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@example.com\",\"password\":\"DevPassword123!\"}"

curl -b cookies.txt http://localhost:3000/api/admin/summary
```

## Contas, fotografias e moderação

### Catálogo de câmaras — recolha antes do ML

Abre **Administração → Câmaras** (`/admin/cameras`) e escolhe **Registar câmara
candidata**. Associa a praia, dá um nome à fonte e guarda a página onde a
encontraste. Podes indicar fornecedor, notas, visibilidade da bandeira e o
estado da autorização, mesmo sem conhecer ainda o endereço direto da imagem.

O catálogo tem pesquisa por câmara/praia/fornecedor e os estados **Por analisar**,
**Em análise**, **Validada** e **Descartada**. As novas candidatas começam sem
captura pela ligação. A configuração técnica é opcional nesta fase: ligações
diretas de imagem/vídeo, modo da câmara e zona da bandeira ficam disponíveis
para revisão posterior. A página de origem pode ter um player; não é equivalente
ao endereço direto de uma imagem que o servidor consiga captar.

Para validar uma fonte, regista uma ligação direta e confirma visibilidade e
autorização. Podes carregar amostras manualmente para rever o enquadramento.
O registo e a revisão ficam auditados. Guardar câmaras não procura webcams na
internet, não inicia captura periódica, não executa ML e não cria reports de
bandeira. Os registos anteriores mantêm as configurações e começam por analisar.
As fontes em recolha não são expostas pela consulta pública da praia; só as
validadas e ativas.

A próxima etapa será selecionar fontes utilizáveis, recolher amostras e testar
um fornecedor de visão separado. A decisão pública continuará a usar o motor
de confiança.

### Pendentes funcionais concluídos em 8 de dezembro

A lista **Administração → Praias** tem pesquisa por nome/município/código APA,
filtro de visibilidade e paginação de servidor. `GET /api/admin/beaches` devolve
`beaches` e `pagination`; aceita `query`, `status`, `page` e `pageSize` (máximo 100).
O catálogo e a lista de conflitos recalculam estados em lotes de quatro.

A preparação de fotografias ocorre antes do bloqueio da praia. Uma transação
falhada desencadeia limpeza, após confirmar que o ficheiro não ficou associado.
Se essa confirmação falhar, a manutenção posterior trata o órfão.

Uma observação pode receber +2 por confirmação ou +4 por ajudar a mudar a cor,
quando uma fonte verificada independente a corrobora e a cor fica confirmada.
Exigem-se proximidade até 500 m, confiança efetiva ≥0,8 e observação até 10 minutos
antes da referência, sem discordância entre fontes verificadas recentes. Cada
report só recebe uma recompensa e há no máximo uma por conta/janela de 30 minutos,
mesmo em praias diferentes. Não há penalização automática por discordar.

```powershell
pnpm exec playwright install chromium  # uma vez, para os testes de browser
pnpm test:e2e
pnpm test:integration
pnpm backup:local                      # com a aplicação parada
pnpm backup:verify                     # ensaio da cópia mais recente numa base descartável
```

Os testes E2E usam uma base local descartável, imagens temporárias e o porto 3101.
Cobrem mapa/pesquisa/detalhe, dados antigos, envio de foto no telemóvel, rejeição
de reports e paginação administrativa. São executados também na CI.

O backup fica em `.local/backups`, com `database.dump`, imagens privadas e um
manifesto de hashes. `backup:verify` verifica os hashes, restaura o arquivo numa
base nova `beachflag_restore_test_*`, consulta os dados e elimina apenas essa
base de ensaio. Exige permissão local CREATEDB e não substitui a base de trabalho.
Usa PostgreSQL 18 local; podes definir
`PG_DUMP_PATH` e `PG_RESTORE_PATH`. O comando não apaga backups anteriores e não
inclui `.env`: conserva a configuração separadamente num local seguro. Para
produção, escolher armazenamento persistente, backups externos e agendamento;
repetir o ensaio de restauro após alterações relevantes, sempre numa base nova.

Em **Entrar → Esqueci-me da password**, é possível pedir uma ligação válida
durante 30 minutos. A nova password termina todas as sessões da conta. Em
**A minha conta → Segurança da conta**, é possível confirmar o email (ligação
de 24 horas) e terminar todas as sessões. As ligações têm utilização única,
são guardadas apenas como hashes e uma nova emissão invalida a anterior.
Confirmar email não atribui um papel de entidade verificada.

Configura `APP_URL` e as variáveis SMTP de `.env.example` para envio real.
Em produção é obrigatório usar HTTPS e SMTP com TLS. Em desenvolvimento,
sem `SMTP_HOST`, as mensagens ficam em `.local/mail/*.json`, apenas no disco
local; abre a mensagem correspondente e usa a ligação no browser. Esta pasta
contém ligações privadas de teste e nunca deve ser publicada. Não é devolvida
qualquer ligação pelas APIs públicas. Pedidos de recuperação não revelam se
um email tem conta. SMTP ainda precisa de credenciais e de um remetente teus.

As fotografias são descodificadas com Sharp e guardadas como JPEG sem EXIF/GPS.
Há limites de 8 MB, 25 milhões de píxeis na entrada e 4096 píxeis por lado na
saída. Ficheiros disfarçados, danificados e com MIME incompatível são rejeitados.
O armazenamento fica fora de `public`, em `PRIVATE_UPLOAD_DIR` (por omissão
`.local/uploads`). Apenas a conta autora e a moderação podem consultar uma
fotografia; fotos anónimas ficam acessíveis apenas à moderação. Snapshots
existentes também ficam restritos à moderação, sem acrescentar análise ML.

Por omissão, o acesso às imagens expira após 30 dias. Ajusta
`UPLOAD_RETENTION_DAYS` entre 1 e 365 conforme a política do projeto. Os
registos e a auditoria permanecem após remoção dos ficheiros. A manutenção
migra uploads públicos antigos, elimina imagens expiradas e ficheiros órfãos
com mais de 24 horas, e limpa ligações de email locais antigas.

```powershell
pnpm uploads:maintain          # simulação
pnpm uploads:maintain --apply  # migração e limpeza efetivas
```

O iniciador Windows executa a manutenção no arranque. Num servidor permanente,
configura este comando diariamente no agendador do alojamento. Usa um volume
persistente privado e backups; o disco de um alojamento efémero não é adequado.

Validar/rejeitar fotografias guarda o moderador, atualiza a reputação e recalcula
a praia na mesma transação. Repetir a decisão não duplica pontos; alternar entre
decisões ajusta o efeito líquido para +2 ou -2. Rejeitar um report retira-o do
cálculo e aplica -5 uma única vez. Ajustes concorrentes de reputação são
serializados por conta. Mudanças administrativas de conta e a respetiva
auditoria também são transacionais; suspender uma conta revoga as sessões.

O resumo administrativo e a lista de praias atualizam estados expirados antes
de apresentar resultados. O workflow `.github/workflows/checks.yml` executa
typecheck, lint, testes, integração PostgreSQL e build em pushes e pull requests.
Só será executado no GitHub depois de publicares o commit.

A auditoria de dependências de produção também corre na CI. Nesta entrega,
Next.js/ESLint passaram para 16.5.1, React para 19.3.1 e Zod para 4.6.7. Os
overrides no pnpm fixam dependências transitivas vulneráveis; rever esses
overrides ao atualizar Prisma. A configuração, migrations e testes foram
validados com Prisma 6.19.3 e os overrides atuais.

## Regras de confiança

O motor usa a observação mais recente de cada fonte por praia. Repetir reports
não acumula peso; uma mudança de cor substitui o contributo anterior dessa fonte.
As contas mantêm a mesma identidade no cálculo mesmo quando mudam de papel.
Uma observação nova sem cor identificável também substitui a anterior.

Para chegar a **Confirmado**, são necessárias observações dos últimos 30 minutos:
uma conta ativa de fonte verificada (nadador-salvador, concessionário, município
ou administrador), ou pelo menos duas contas ativas distintas. É também exigida
confiança calculada de pelo menos 55%. Reports anónimos e observações de câmaras
contribuem com o respetivo peso, mas não confirmam uma cor por si só.
Uma única conta normal ou confiável fica com confiança inferior a 50%, mesmo
com fotografia revista. Contas distintas não são prova de presença independente;
esta regra ainda precisa de calibração no piloto.

Depois dos 30 minutos, deixa de haver confirmação apenas com essas observações.
Depois dos 120 minutos, são apresentadas como históricas, com **Sem dados recentes**.
Dados antigos não aumentam o score de uma cor que tenha observações recentes.
A histerese conserva a última cor confirmada enquanto a mudança não tiver
confirmação suficiente. A confiança mostrada corresponde à cor apresentada.
Os valores percentuais são um índice heurístico, não uma probabilidade de segurança.

Fotografias novas ficam pendentes. Uma foto anexada tem peso 1,4; só a revisão
humana (`admin_validated`) dá peso 2. A antiga validação automática tem peso de
foto anexada. Fotos rejeitadas ou duplicadas não dão peso adicional.
Metadados de localização e data não dão um bónus adicional à confiança do report.

Os estados calculados guardam a versão das regras e são recalculados na próxima
consulta quando necessário. Não é preciso uma nova migration para esta alteração.

Para validar as regras e a persistência:

```powershell
pnpm test
pnpm test:integration
pnpm typecheck
pnpm lint
pnpm build
```

`test:integration` usa o PostgreSQL local de `DATABASE_URL`, aplica as migrations
em esquemas temporários separados e remove esses esquemas no fim. Não importa
o seed nem altera os dados da aplicação. As 13 verificações de integração cobrem
limites, estado, moderação, imagens privadas e segurança das contas.
Na suite normal, esses testes são ignorados por não terem uma base isolada.

## APIs base

A consulta de praias é pública. Criar uma praia por `POST /api/beaches` e
submeter uma observação por `POST /api/ml/observations` exige uma sessão de
administrador ativo. Pedidos sem sessão recebem HTTP 401; contas sem permissão
recebem HTTP 403. A integração futura de um serviço de visão precisa de
autenticação própria. Por agora, os ensaios ML usam a sessão administrativa.

```bash
curl http://localhost:3000/api/beaches
curl http://localhost:3000/api/beaches/carcavelos
curl http://localhost:3000/api/beaches/carcavelos/state
curl "http://localhost:3000/api/beaches/carcavelos/reports?limit=50"
```

Criar report de bandeira:

```bash
curl -X POST http://localhost:3000/api/beaches/carcavelos/reports \
  -H "Content-Type: application/json" \
  -d "{\"color\":\"green\",\"sourceType\":\"normal_user\",\"anonymousUserKey\":\"dev-user-1\",\"location\":{\"latitude\":38.6796,\"longitude\":-9.3376,\"distanceMeters\":100},\"confidence\":1,\"evidence\":\"none\"}"
```

Criar report com foto:

```bash
curl -X POST http://localhost:3000/api/beaches/carcavelos/reports \
  -F "color=green" \
  -F "sourceType=normal_user" \
  -F "anonymousUserKey=dev-user-1" \
  -F "confidence=1" \
  -F "evidence=photo" \
  -F "metadata={\"note\":\"Foto tirada agora\"}" \
  -F "fileLastModifiedAt=2026-06-30T12:00:00.000Z" \
  -F "photo=@./example.jpg;type=image/jpeg"
```

Receber observação ML mock:

```bash
curl -X POST http://localhost:3000/api/ml/observations \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"cameraId\":\"CAMERA_ID\",\"beachId\":\"BEACH_ID\",\"predictedColor\":\"yellow\",\"confidence\":0.72,\"frameUrl\":\"https://example.com/frame.jpg\",\"modelVersion\":\"mock-v1\"}"
```

## Admin MVP

Rotas principais:

- `/admin`
- `/admin/reports`
- `/admin/photo-evidence`
- `/admin/cameras`
- `/admin/moderation`
- `/admin/conflicts`
- `/admin/beaches`
- `/admin/users`
- `/admin/users/[id]`

Em **Conflitos → Abrir detalhe**, um moderador ou administrador pode aplicar
uma correção temporária com motivo. O prazo pode ir de 5 a 120 minutos
(60 minutos por omissão). Em **Reports** e **Conflitos** pode rejeitar uma
observação com motivo. A observação rejeitada continua no registo administrativo
e deixa de contar no cálculo. As ações ficam associadas à conta que as executou.

Aplicar uma correção temporária:

```bash
curl -X POST http://localhost:3000/api/admin/beaches/carcavelos/override \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"color\":\"red\",\"reason\":\"Indicação oficial no local\",\"durationMinutes\":30}"
```

Remover override manual:

```bash
curl -X DELETE http://localhost:3000/api/admin/beaches/carcavelos/override \
  -b cookies.txt
```

Gerar fila de moderação:

```bash
curl -X POST http://localhost:3000/api/admin/moderation/generate \
  -b cookies.txt
```

Endpoints admin novos da Fase 10:

- `GET /api/admin/moderation`
- `PATCH /api/admin/moderation/:id`
- `POST /api/admin/moderation/generate`
- `GET /api/admin/conflicts`
- `GET /api/admin/users/:id/reports`
- `GET /api/admin/users/:id/reputation`
- `POST /api/admin/users/:id/reputation-adjustment`

## Reputação e moderação avançada

A reputação é guardada por utilizador em `User.reputationScore` e auditada em
`ReputationEvent`. Pontos atuais:

- `report_confirmed`: +2
- `report_helped_change`: +4
- `report_disagreed_with_consensus`: -1
- `report_rejected`: -5
- `photo_validated`: +2
- `photo_rejected`: -2
- `abuse_penalty`: -10
- `trusted_promotion`: +5
- `moderator_adjustment`: configurável entre -50 e +50

O score final é limitado entre -100 e 1000. Reports autenticados de comunidade
recebem multiplicador por reputação aplicado a `reportConfidence`:

- reputação < 0: `0.6`
- 0 a 19: `1.0`
- 20 a 99: `1.1`
- 100 ou mais: `1.2`

O multiplicador não se aplica a reports anónimos nem a fontes oficiais
(`admin`, `lifeguard`, `concessionaire`, `municipality`).

A fila `ModerationQueueItem` agrega sinais como reports suspeitos, fotos pendentes,
conflitos, baixa confiança e praias stale/sem dados. Moderadores podem resolver ou
dispensar itens; apenas admins podem ajustar reputação manualmente.

## Photo Evidence

Uploads de evidência fotográfica são guardados localmente em:

```text
public/uploads/evidence
```

Limites atuais:

- tipos aceites: `image/jpeg`, `image/png`, `image/webp`;
- tamanho máximo: 8 MB;
- hash SHA-256 para deteção simples de duplicados;
- EXIF real ainda não é extraído.

Admin:

- `GET /api/admin/photo-evidence`
- `PATCH /api/admin/photo-evidence/:id/validate`
- `PATCH /api/admin/photo-evidence/:id/reject`

Validação/rejeição gera `ModerationEvent`, atualiza reputação do autor quando
existe utilizador autenticado e recalcula o estado da praia.

## Câmaras e snapshots

### Pré-visualização e diagnóstico (9/12/2026)

No detalhe de uma câmara, **Abrir pré-visualização** abre um leitor compacto.
São suportados vídeo direto do navegador, HLS com `hls.js` e imagem direta.
Sem ligação configurada, um adaptador consulta a página pública de MEO Beachcam
ou Surftotal e extrai a ligação do leitor. Esta operação não executa JavaScript
do fornecedor nem descarrega imagens/vídeo no servidor. As ligações temporárias
são resolvidas novamente a cada abertura e não são guardadas na base de dados.
No Beachcam, a resolução também pede a assinatura temporária pelo fluxo público
do leitor (`/api/video-token`, com o fallback `/api/livecam/access`) e acrescenta
`wmsAuthSign` à ligação IOL. Sem esta etapa, o servidor de vídeo pode responder
403 mesmo quando a emissão funciona no site do fornecedor. Não são inventadas
assinaturas, reutilizadas credenciais privadas ou contornadas recusas de acesso.
NetMadeira e outros fornecedores exigem atualmente uma ligação direta configurada.

`POST /api/admin/cameras/:id/preview` exige administrador ativo, verifica a origem,
limita a frequência e devolve resposta privada sem cache. A consulta de páginas
aceita apenas domínios/caminhos conhecidos, tem timeout e limite de tamanho e não
segue redirecionamentos. O vídeo é pedido pelo navegador diretamente ao fornecedor;
não há proxy para contornar CORS, autenticação ou restrições de acesso.

O diagnóstico distingue espera por imagem, reprodução, pausa, falta de avanço
durante mais de 15 segundos, erro e atraso superior a dois minutos quando há
`PROGRAM-DATE-TIME`. A classificação live/gravado vem do manifesto HLS quando
acessível. Sem timestamp fiável, a atualidade fica por verificar. Reprodução não
prova imagens atuais: um vídeo pode repetir imagens ou conter um relógio incorreto.
Imagem carregada também não prova uma captura recente. O teste termina ao parar
ou sair da página; não existe monitorização contínua fora do painel.

A área **Bandeira observada pela câmara** mostra a última `MLObservation` guardada,
com cor, confiança e idade, distinguindo observações antigas (mais de dois minutos)
e simulações. **Atualizar observações** volta a consultar os dados guardados sem
executar ML; o estado de antiguidade expira mesmo deixando o painel aberto.
Ainda não há fornecedor real configurado. A interface
`FlagVisionProvider` e `MockFlagVisionProvider` preparam essa integração; o mock
devolve `unknown`, confiança zero e `simulated: true`, sem publicar reports.
Abrir o leitor não executa análise nem muda o estado público da praia.

O catálogo em `/admin/cameras` permite rever as fontes por praia. A página
`/admin/cameras/discovery` mostra fontes encontradas, cobertura, sugestões de
associação e ligações para registar uma fonte com os dados preenchidos.

```bash
pnpm cameras:discover
pnpm cameras:import
pnpm cameras:import --apply
```

`cameras:discover` consulta os índices públicos de MEO Beachcam, Surftotal e
NetMadeira e atualiza `src/data/camera-sources.json`. Não executa scripts dos
fornecedores nem descarrega vídeo/imagens. Requer as dependências de desenvolvimento
(`jsdom`). A consulta falha sem substituir o manifesto se um fornecedor não devolver
fontes. A lista inclui panoramas e locais que podem não corresponder a praias.

`cameras:import` simula o cruzamento com praias ativas; `--apply` guarda apenas
correspondências únicas por nome e localização. Cada criação tem auditoria, fica
inativa, com visibilidade e autorização por confirmar. Importações repetidas não
duplicam a mesma página nem alteram revisões existentes. As fontes ambíguas ficam
na página de descoberta e no relatório `.local/cameras/import-report.json`.
As sugestões não comprovam que a câmara enquadre a praia.

A pesquisa inicial de 8/12/2026 encontrou 276 páginas: 186 MEO Beachcam, 61
Surftotal e 29 NetMadeira. Isto não significa 276 emissões disponíveis ou bandeiras
visíveis. As verificações pontuais estão em `src/data/camera-source-reviews.json`.
Não foram guardadas amostras de terceiros: Carcavelos não apresentou imagem útil
confirmável e o Vigário estava indisponível. Matosinhos/Surftotal apresentou
vídeo 1280×720, sem bandeira identificada na observação; a ligação HLS usa token
temporário. O passo seguinte é confirmar o enquadramento e a utilização das
imagens, obter ligações técnicas autorizadas e
recolher amostras em horários diurnos. A partilha de um iframe não equivale a uma
autorização para recolha automática ou ML. Ainda não há captura periódica ou ML real.

Snapshots de câmaras são guardados localmente em:

```text
public/uploads/camera-snapshots
```

Endpoints admin:

- `GET /api/admin/cameras`
- `POST /api/admin/cameras`
- `GET /api/admin/cameras/:id`
- `PATCH /api/admin/cameras/:id`
- `POST /api/admin/cameras/:id/capture-snapshot`
- `POST /api/admin/cameras/:id/upload-snapshot`
- `GET /api/admin/cameras/:id/snapshots`
- `PATCH /api/admin/camera-snapshots/:id`

## Mapa, geolocalização e favoritos

A homepage pública inclui pesquisa, filtros, ordenação, favoritos locais, praias
perto de mim e mapa simplificado por coordenadas. A localização fica no browser
e só é enviada ao servidor quando o utilizador submete explicitamente um report.

## Verificações

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Estado atual

Inclui:

- bootstrap técnico Next.js/TypeScript/Tailwind/Prisma/Vitest;
- APIs públicas de praias, reports, estado e ML mock;
- motor de scoring isolado em TypeScript;
- UI pública MVP;
- admin MVP com reports, praias, overrides, fotos, câmaras e utilizadores;
- autenticação real por email/password com sessões HTTP-only;
- evidência fotográfica com storage local e validação admin;
- câmaras e snapshots locais para preparação de análise futura;
- geolocalização no browser, favoritos locais e mapa simplificado;
- reputação, histórico de utilizador, fila de moderação e ajustes admin.

Ainda não inclui reset de password, verificação real de email, 2FA, login social,
mapa visual completo, PWA, ML real, OpenCV/HSV, deteção automática de bandeiras,
EXIF real, storage cloud ou processamento real de vídeo/live stream.
