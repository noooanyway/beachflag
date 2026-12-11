# Câmaras: catálogo, transmissão e amostras

Para mostrar câmaras aos utilizadores, consultar [página pública e autorização de visualização](PUBLIC_BEACH_DETAIL.md). O leitor público é independente da validação para ML e começa desativado até revisão explícita.

## Três coisas diferentes

| Elemento | O que demonstra |
| --- | --- |
| Página de origem | Encontrámos uma referência à câmara |
| Vídeo a reproduzir | O navegador conseguiu receber e descodificar vídeo nesse momento |
| Bandeira identificada | Existe uma observação humana ou ML sobre uma imagem concreta e datada |

Nenhum destes elementos substitui automaticamente o seguinte. Uma câmara pode apontar para o mar, alternar de enquadramento, estar sem bandeira ou repetir imagens antigas.

## Descoberta e associação

```powershell
pnpm cameras:discover
pnpm cameras:import
pnpm cameras:import --apply
```

O primeiro comando consulta os índices públicos de MEO Beachcam, Surftotal e NetMadeira, sem executar scripts ou descarregar vídeos, e atualiza `src/data/camera-sources.json`. O manifesto inclui fornecedor, nome, página, região e coordenadas publicadas. Nem todas as entradas são praias balneares.

A importação associa automaticamente apenas correspondências únicas por nome e evidência geográfica. Proximidade isolada não basta. Preserva revisões, evita duplicar a mesma página, cria candidatas inativas e regista auditoria. As restantes fontes ficam em `/admin/cameras/discovery` e `.local/cameras/import-report.json`.

Em **Administração → Câmaras → Consultar fontes encontradas**, pesquisa a fonte e usa **Associar praia e rever fonte**. Confirma a praia e o enquadramento; sugestões não comprovam que a câmara a mostre. As sugestões usam distância ou região compatível e recusam praias homónimas noutras regiões; continuam a exigir escolha e revisão humana.

## Mapa administrativo

Em **Administração → Câmaras → Mapa de câmaras** (`/admin/cameras/map`), o mapa reúne câmaras registadas e páginas descobertas ainda por associar. Pesquisa por nome, praia, concelho ou fornecedor; filtra por revisão, fornecedor, região, registo e origem das coordenadas. As fontes sem coordenadas aparecem na lista e no contador, sem um ponto inventado no mapa.

Referência local de 9/12: 276 fontes no conjunto, 89 registadas, 186 com ponto do fornecedor, 20 aproximadas pela praia e 70 sem coordenadas. São pontos de referência, não 206 instalações físicas confirmadas nem emissões verificadas. Uma instalação nova depende dos catálogos importados.

Há zoom até 19 (conforme a cartografia disponível), escala métrica, coordenadas do cursor, enquadramento dos resultados, ecrã inteiro e agrupamento de pontos. Ao aproximar, fontes na mesma posição separam-se através do agrupamento do Leaflet, sem alterar as coordenadas guardadas. As cores representam **revisão da fonte**, não bandeiras nem disponibilidade em direto. O contorno duplo identifica uma posição assinalada como confirmada por administração.

Prioridade da localização: coordenadas próprias da câmara → coordenadas do fornecedor por confirmar → ponto aproximado da praia associada. O centro da imagem ou da praia não é necessariamente o local da instalação física. Coordenadas com seis casas decimais são um formato de apresentação, não uma garantia de precisão.

No detalhe da câmara, o campo **Localização física da câmara** guarda latitude/longitude WGS84 em graus decimais, confirmação e notas sobre método/fonte/data. Latitude e longitude são obrigatoriamente um par; para remover, limpar ambos e desmarcar confirmação. Guardar regista o administrador e a posição anterior/nova na auditoria. As coordenadas iniciais de todas as câmaras existentes continuam vazias; nenhuma migração declarou uma posição como confirmada.

Selecionar um ponto mostra praia/concelho, fornecedor, coordenadas e origem, revisão, enquadramento, visibilidade, utilização, ligações configuradas, amostras e notas. O leitor da fonte selecionada aparece **diretamente por baixo do mapa** e tenta iniciar sem som ao selecionar, sem um botão intermédio para mostrar o leitor. Em HLS, prefere `hls.js` quando MediaSource é suportado e usa HLS nativo como alternativa; o anúncio nativo de suporte não garante reprodução. O navegador pode exigir carregar em play. Podes parar ou renovar a ligação. Mudar de câmara ou filtrar a seleção para fora desmonta o leitor e termina o vídeo anterior; só existe um leitor ativo. As fontes ainda por associar também abrem o leitor, através de uma consulta administrativa à página exata do catálogo versionado. A associação só é necessária para guardar amostras e observações; testar vídeo não cria registos de câmara nem altera bandeiras. Nem todos os fornecedores têm uma ligação compatível: nesse caso o leitor explica a limitação e mantém a ligação ao fornecedor. Utilização marcada como não autorizada impede iniciar a pré-visualização.

O endpoint `POST /api/admin/cameras/discovery/preview` aceita apenas `sourcePageUrl` igual a uma entrada do catálogo. Exige administrador, origem válida e o mesmo limite de pedidos do leitor registado. Consulta configurações existentes e recusa a fonte se algum registo dessa página tiver utilização não autorizada. A resolução e autorização temporária do fornecedor são as mesmas do leitor registado; a resposta é privada e sem cache. Não permite fornecer URLs arbitrárias.

O leitor usa a observação ML mais recente quando existe, mas só verifica reprodução durante a sessão. Reprodução não garante imagem live/recente nem bandeira visível. Não há deteção automática de avarias ou monitorização em segundo plano.

Por confirmar no terreno/fornecedor: posição física, direção e campo de visão, zoom/rotação e visibilidade real do mastro. O mapa não apresenta um cone de cobertura inventado. Imagens de satélite não foram acrescentadas; a cartografia usa o fornecedor/configuração já existente, com atribuição OpenStreetMap por omissão.

Instalações existentes devem parar a app, executar `pnpm prisma:generate` e `pnpm exec prisma migrate deploy`, e voltar a iniciar. A migration `20261209203000_camera_location` só acrescenta campos e uma restrição de coordenadas válidas; preserva os registos existentes.

## Revisão das fontes

A área [Preparação ML](http://localhost:3000/admin/cameras/ml-preparation) reúne cinco candidatas versionadas em `src/data/ml-camera-shortlist.json`, com ligação à revisão, estado real de utilização/visibilidade e número de amostras nesta base. Não ativa câmaras nem atribui permissões automaticamente. Para repetir o diagnóstico técnico: `pnpm cameras:check-ml`. O relatório fica em `.local/cameras/ml-shortlist-check.json`, sem tokens temporários, frames ou alterações na base.

Diagnóstico pontual de 9/12/2026 às 19:36 UTC: playlists HLS HTTP 200 para Buarcos/Tamargueira, Matosinhos HD, Carcavelos e Nazaré HD. Buarcos Estática ficou inconclusiva. Playlist sem `ENDLIST` não comprova imagem atual, movimento ou bandeira visível. Todas continuam candidatas, com visibilidade e utilização por confirmar. Ver fontes e critérios em [ML_CAMERAS.md](ML_CAMERAS.md).

Estados: **Por analisar → Em análise → Validada**, ou **Descartada**. Guarda separadamente visibilidade da bandeira e autorização de utilização. A validação exige ligação direta, bandeira visível e utilização autorizada. Só fontes ativas e validadas são apresentadas na consulta pública da praia.

O acesso ao GitHub não atribui papel administrativo na aplicação. Cada instalação tem as suas contas.

## Leitor no admin

### Captura de uma imagem direta

O download de `snapshotUrl` pelo servidor é independente do leitor de vídeo. Exige HTTPS, certificado válido, porta 443 e hostname **exato** em `CAMERA_SNAPSHOT_ALLOWED_HOSTS` no `.env`, separado por vírgulas. A lista vazia desativa downloads remotos; não impede upload manual nem a pré-visualização do fornecedor.

Exemplo de formato, a substituir pelo hostname autorizado real: `CAMERA_SNAPSHOT_ALLOWED_HOSTS="imagens.fornecedor.example,outro.fornecedor.example"`. Não escrever URLs completas, curingas ou IPs. Depois, reiniciar a aplicação. Acrescentar um hostname não concede direitos sobre as imagens.

Todos os IPs devolvidos pelo DNS têm de ser públicos; a ligação usa apenas os IPs previamente validados, conservando o hostname para TLS. São recusados redirects (incluindo entre hosts autorizados), redes privadas/reservadas, conteúdo comprimido, tipos fora de JPEG/PNG/WebP e respostas maiores que 8 MiB. O prazo de 10 segundos inclui DNS e corpo; a imagem ainda passa por descodificação/normalização e armazenamento privado. Para um redirect legítimo, rever e configurar diretamente o destino final autorizado.

No detalhe da câmara, usa **Abrir pré-visualização**:

1. Se existir `streamUrl`, é usado o vídeo configurado; senão, `snapshotUrl` permite consultar uma imagem.
2. Sem ligação técnica, MEO Beachcam e Surftotal têm adaptadores que leem a página pública e obtêm a ligação do leitor.
3. O Beachcam exige uma assinatura temporária pelo fluxo público (`/api/video-token`, fallback `/api/livecam/access`). O resolver acrescenta `wmsAuthSign` à ligação IOL. Sem ela, pode ocorrer HTTP 403 com a câmara funcional no fornecedor.
4. A ligação é devolvida apenas a um admin ativo, sem cache e sem guardar tokens na base. O navegador obtém o vídeo diretamente do fornecedor.

Há timeout, limites de tamanho, frequência e uma lista restrita de páginas/hosts nos adaptadores. Não há proxy de vídeo, assinatura inventada ou tentativa de contornar recusas do fornecedor. NetMadeira e outros fornecedores ainda exigem ligação direta configurada.

Verificação pontual de 9/12/2026: **Figueira da Foz | Buarcos** reproduziu no painel a **1920×1080** após a correção da assinatura. É evidência de funcionamento nesse teste, não uma garantia permanente para todas as câmaras ou browsers.

## Diagnóstico

| Estado | Significado |
| --- | --- |
| A aguardar imagem | Ainda não existe imagem descodificada |
| Vídeo/transmissão em reprodução | O tempo de reprodução avança |
| Reprodução em pausa | O leitor está pausado ou terminou |
| Sem avanço do vídeo | Não foi detetado avanço durante mais de 15 segundos |
| Transmissão com atraso | A data HLS indicada está atrasada mais de dois minutos |
| Atualidade não verificada | Não existe timestamp de transmissão fiável disponível |

A indicação live/gravado e `PROGRAM-DATE-TIME` só é obtida quando o leitor HLS disponibiliza esses dados. A reprodução nativa pode não os expor. Relógios do fornecedor podem estar errados; imagens congeladas podem continuar a ser codificadas como novos frames.

O teste só funciona enquanto a pré-visualização está aberta. **Renovar ligação e testar** obtém novos acessos temporários; **Parar pré-visualização** liberta o leitor. Um erro de acesso, CORS ou codec não deve marcar automaticamente a câmara como offline.

## Amostras e ML

O upload manual e a captura de imagem direta guardam `CameraSnapshot` em armazenamento privado. Não transformam automaticamente uma imagem em report ou análise ML. Não confundas uma URL `.m3u8` com uma imagem JPEG: a captura atual não extrai frames de vídeo.

Cada amostra útil deve ter fonte, hora de captação, ROI, cor revista ou `no_flag_visible/unknown`, e uma avaliação de qualidade. Confirma condições de utilização antes de recolher um dataset. A disponibilização de um iframe não comprova autorização para treino ou recolha automática.

Faltam monitorização periódica, extração controlada de frames HLS, deteção de congelamento, retentativas e gestão de quotas. O limite de captura remota de snapshots está identificado na [lista de problemas](OPEN_ISSUES.md).

## Auditoria pontual de todos os feeds

O [relatório por fonte](CAMERA_AUDIT.md) inclui reprodução no Chromium, associações atuais e sugestões sem as aplicar. A ausência de bandeira fora da época balnear não é classificada como avaria.

```powershell
pnpm exec playwright install chromium  # uma vez, para este diagnóstico
pnpm cameras:audit --playback
# Retomar uma execução interrompida:
pnpm cameras:audit --playback --resume
# Repetir apenas falhas/inconclusivos e fontes sem adaptador:
pnpm cameras:audit --playback --resume --retry-failed
# Repetir apenas ligações resolvidas que falharam na reprodução:
pnpm cameras:audit --playback --resume --retry-playback
```

Sem `--playback`, apenas resolve as ligações; não confirma reprodução. O comando consulta a base local sem a alterar, testa até três fontes em paralelo, mantém resultados em `.local/cameras/catalogue-audit.json` e gera `docs/CAMERA_AUDIT.md`. Não guarda frames, vídeos, credenciais ou ligações assinadas. O relatório pode ser versionado depois de revisão; o JSON com IDs locais fica fora do Git. `--resume` reutiliza os testes anteriores e não é uma nova verificação completa; para medir novamente todas as fontes, omitir essa opção.

O painel explica quando a Surftotal declara uma câmara temporariamente indisponível. Isso é diferente de página sem ligação compatível, erro de manifesto/segmentos ou leitor incorporado/imagem pontual da NetMadeira. Comparar sempre com a fonte antes de atribuir a causa ao fornecedor. Esta auditoria é pontual, não uma monitorização contínua.

## Gravar revisões

O formulário fica desativado enquanto o JavaScript inicializa e durante a gravação. Isso evita alterações perdidas ou submissões nativas antes de React ligar os handlers na página de detalhe. Uma revisão bem-sucedida mantém o estado ao recarregar e fica registada na auditoria administrativa; não ativa captura ou ML por si só.

## Revisão assistida e NetMadeira (11/12)

[Passo a passo para rever associações](REVER_ASSOCIACOES.md), também disponível em **Fontes encontradas → Como rever uma associação, passo a passo**. A ação **Ver no mapa e abrir leitor** seleciona a fonte através de `?source=...`; só aceita fontes presentes nos itens do mapa, sem resolver endereços arbitrários. A associação pode ser aberta diretamente a partir do mapa.

Cinco correspondências documentais foram acrescentadas ao catálogo de regras (`src/data/camera-association-rules.json`), com nome da praia, concelho, data/motivo e limite de 300 m. A importação recusa coordenadas em falta, mudança de concelho ou resultado ambíguo. Foram aplicadas como candidatas inativas e auditadas, sem alterar associações anteriores nem confirmar enquadramento, visibilidade ou autorização. `pnpm cameras:import` continua a simular antes de `--apply`.

As páginas antigas NetMadeira `/webcams/show/netmadeira/...` são resolvidas pela página pública atual `/webcams-madeira/...`. Os botões de abrir fornecedor apontam para essa página. Quando existe, o leitor principal YouTube é incorporado com URL de domínio/formato fixos; não se extrai nem contorna o stream do YouTube. O painel identifica que a reprodução é por confirmar e que não consegue obter frames desse iframe para ML. Caso a página apresente a imagem principal `webcam_image`, só se aceita HTTPS no hostname exato NetMadeira e caminho assinado da mesma câmara, nunca miniaturas laterais ou a imagem `disable.jpg`. Essa ligação fica apenas na resposta de pré-visualização, sem ser guardada como `snapshotUrl` ou usada para captura.

A imagem é pontual: não há atualização automática nem garantia de atualidade. Renovar a ligação volta a consultar o fornecedor. Na verificação de 11/12, 19 imagens carregaram e 10 páginas forneceram iframe oficial; isso não corresponde a 29 vídeos live confirmados. O resolvedor mantém os limites de resposta/prazo, não segue redirects nem faz download servidor de vídeos/imagens.

Uma exclusão documental (`src/data/camera-association-exclusions.json`) bloqueia a homonímia NetMadeira Boaventura / praia Boaventura em Santa Cruz. O registo histórico foi descartado/inativado e o mapa não usa o ponto da praia inadequada. A câmara do fornecedor está em São Vicente. Este caso fica separado das 93 associações documentais coerentes e das 182 fontes sem associação; não se escolheu outra praia por proximidade.
