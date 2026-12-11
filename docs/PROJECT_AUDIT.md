# Revisão atual do BeachFlag

Atualização de 11/12/2026: a [página pública da praia](PUBLIC_BEACH_DETAIL.md) reúne câmaras, previsão meteorológica e marítima, evolução horária e [informação oficial APA/IPMA/IH](OFFICIAL_BEACH_INFORMATION.md). Inclui época/equipamentos do catálogo, classificação anual, última análise publicada com data, avisos regionais e observação recente de marégrafo. A visualização pública de câmaras tem autorização própria e auditoria, sem depender de bandeira visível ou ativar ML. Faltam horários automáticos de preia-mar/baixa-mar, confirmação de serviços no dia e validação real da ponte FLAG AI com esse serviço ligado.

Validação da entrega inicial da página: lint, typecheck e build aprovados; 374 testes unitários e 22 testes PostgreSQL aprovados em esquemas isolados. Os 12 cenários E2E foram verificados: nove passaram na execução inicial e três passaram na repetição após corrigir seletores, colisão de fixtures e prazo de compilação. A vista móvel foi inspecionada por captura de ecrã. Na base local principal, Murtinheira respondeu HTTP 200, com uma ligação de câmara, previsões meteorológica e marítima disponíveis e 25 pontos horários. O leitor incorporado permanece desativado até revisão explícita; nenhuma autorização foi presumida.

Complemento de fontes oficiais: 21 testes direcionados aprovados, três cenários E2E aprovados e captura móvel inspecionada; typecheck/build aprovados. Auditoria apenas de leitura às 11:22 UTC: 607 praias públicas, 602 com código e informação APA correspondentes, cinco registos de demonstração sem código, zero códigos oficiais sem correspondência, 607 com região IPMA identificada/disponível e 470 com marégrafo recente até 30 km. Estas contagens são uma observação desse momento, não disponibilidade garantida. A página HTML da última análise não foi testada nas 602 praias: foi validado o parser e o caso real da Murtinheira, que devolveu análise de 07/09/2026, histórica. A API FLAG AI local estava desligada; a ponte foi validada com respostas controladas, sem presumir dados reais disponíveis. Não foram alterados registos históricos nem feitas novas associações de câmaras nesta entrega.

Data: **9 de dezembro de 2026**. Âmbito: código e guias do repositório, instalação local, confiança/moderação, câmaras, fronteira ML e preparação de colaboração. Esta revisão não substitui uma auditoria independente, um piloto no terreno ou testes em produção.

## Conclusão

Há uma aplicação funcional para desenvolvimento e demonstração local. O motor de confiança, mapa/catálogo, moderação, imagens privadas e câmaras têm testes e percursos utilizáveis. A parte ML está preparada como integração opcional; não existe um modelo real a identificar bandeiras.

O projeto pode ser partilhado para desenvolvimento em equipa, com bases locais independentes. Ainda não deve ser apresentado como serviço oficial, detector de bandeiras em funcionamento ou sistema pronto para operação pública sem preparação adicional.

## O que está a funcionar

| Área | Estado e limites práticos |
| --- | --- |
| Motor de confiança | Pesos por fonte/tempo/distância/evidência, identidade por fonte, histerese, conflitos, confiança persistida e expiração |
| UI pública | Mapa Leaflet, pesquisa/filtros, detalhe, histórico e fluxo de report com disclaimer |
| Catálogo | Importação APA com código oficial e preservação do histórico; instalação nova começa apenas com o que for semeado/importado |
| Moderação | Rejeição com motivo, retirada do cálculo, correções temporárias, auditoria e reputação com deduplicação de recompensas |
| Contas | Sessões HTTP-only, papéis, revogação, recuperação e verificação por ligações únicas; SMTP/2FA de operação por preparar |
| Imagens | Descoding real, limites, JPEG sem EXIF/GPS, armazenamento privado, controlo de acesso e retenção técnica |
| Câmaras | Manifesto de fontes, correspondência geográfica conservadora, revisão administrativa e pré-visualização |
| Beachcam | Assinatura temporária obtida pelo fluxo público do leitor; Buarcos foi confirmado a 1920×1080 em 9/12 |
| ML | Interface/mock, visualização de observações antigas/simuladas e publicação administrativa protegida; sem inferência real |
| Engenharia | Migrations incrementais, CI, testes unitários/API/PostgreSQL/Playwright e backup/restauro locais |

Referência da recolha em 8/12: 766 praias locais, 276 páginas de fontes, 89 candidatas associadas a 73 praias e 187 fontes por associar. Não são contagens de emissões em direto nem dados transportados automaticamente para um clone novo.

## Correções e limpeza desta revisão

1. O README de mais de 600 linhas misturava estado atual, histórico e afirmações contraditórias. Foi reduzido a ponto de entrada com guias por tarefa.
2. A auditoria de julho foi conservada no arquivo; os relatórios datados têm indicação histórica. Roadmap, problemas abertos e demonstração foram reescritos para o código atual.
3. O seed redefinia passwords, papéis e estado de contas existentes. Agora só cria exemplos em falta, preserva edições e recusa produção. Validado numa base descartável.
4. A publicação ML aceitava simulações/câmaras não aprovadas e fazia várias escritas fora de uma transação única. Agora exige fonte revista, versão, data recente, recusa mocks e guarda observação/report/recálculo atomicamente. Uma falha real de constraint foi usada para verificar rollback.
5. A API ML passou a usar leitura JSON limitada e rate limiting por administrador. Não foi aberta uma credencial de serviço nem implementado treino.
6. Foram reforçadas exclusões de ficheiros de ambiente/cookies e acrescentados convenções de edição, template de PR e guia de contribuição.
7. `pnpm ml:demo` demonstra uma imagem sintética e o contrato do mock sem rede, base ou publicação.
8. Nove ficheiros temporários de investigação/recuperação foram arquivados em `.local/research-archive-2026-12-09`, fora do Git. A remoção foi recusada pela revisão automática; o arquivo preserva-os. `.env`, contas, praias, imagens privadas, backups e migrations foram preservados.

## O que continua em falta

As prioridades detalhadas estão em [OPEN_ISSUES.md](OPEN_ISSUES.md). Em particular:

- Configurar os hosts autorizados para captura remota: o download já está protegido por HTTPS, allowlist, DNS público fixado, timeout, limite de bytes e recusa de redirects.
- Dataset autorizado, medição/revisão das ROIs, avaliação offline, modelo real e abstenção por qualidade. Já existe formato normalizado validado pelo servidor.
- Autenticação própria, idempotência e validação de origem de frames antes de um worker ML autónomo.
- Monitorização contínua de câmaras, deteção de congelamento e extração controlada de frames HLS.
- Piloto fechado, verificação de entidades e processo operacional no terreno.
- Alojamento/volume persistente, políticas de dados, SMTP/HTTPS e operação externa.
- Integração FLAG AI, PWA, notificações e favoritos sincronizados.

## Demonstração e validação

O roteiro humano está em [MANUAL_TEST_PLAN.md](MANUAL_TEST_PLAN.md). O mock pode ser demonstrado com `pnpm ml:demo`; a imagem e JSON ficam em `.local/ml-demo` e não são publicados.

Nesta revisão foram executados os comandos abaixo. Nenhum ensaio autoriza afirmar que todas as câmaras ou todos os browsers foram verificados.

| Verificação | Resultado local |
| --- | --- |
| `pnpm test` | 251 testes unitários/API passaram; 20 de integração são saltados nesta suite e executados separadamente |
| `pnpm test:integration` | 20 testes PostgreSQL passaram, incluindo preservação do seed e rollback ML |
| `pnpm test:e2e` | Oito testes de navegação passaram |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Passaram |
| `pnpm audit --prod --audit-level high` | Sem vulnerabilidades conhecidas devolvidas pela consulta |
| `pnpm ml:demo` | Imagem sintética e JSON mock gerados sem publicação |
| Ligações locais na documentação | 13 documentos verificados, sem destinos em falta |
| Pesquisa de padrões de segredos | Sem correspondências nos ficheiros versionados e no histórico local ainda não publicado; não equivale a uma auditoria exaustiva |

## Atualização: navegação, captura e preparação ML (9/12, 19:36–19:40 UTC)

- Corrigidos dois fluxos de navegação: abrir praia usa navegação de documento; criar câmara deixou de competir com `router.refresh()` e abre o detalhe por navegação de documento. Editar continua a atualizar a página. Os oito testes gerais de navegação passaram.
- Proteção de captura remota cobre lista explícita de hosts HTTPS, validação de todos os IPs DNS, ligação fixada aos IPs públicos, TLS obrigatório, rejeição de redirects/compressão/tipos inválidos, prazo total de 10 segundos e 8 MiB durante a leitura. A configuração vazia recusa captura remota.
- Cinco candidatas para revisão em `/admin/cameras/ml-preparation`, comando `pnpm cameras:check-ml`, contrato de ROI normalizado com validação e guia de recolha/labels. Quatro playlists reconhecidas HTTP 200; Buarcos Estática inconclusiva. Não foram confirmadas visibilidade, hora real da imagem ou autorização; não há dataset real, treino, frames recolhidos ou observações publicadas.
- Validação desta atualização: 321 testes unitários/API, 20 testes PostgreSQL, oito E2E gerais e dois E2E de administração local passaram. Tipos, lint sem avisos e build de produção também passaram. A página de preparação foi coberta pelo E2E local.

## Atualização: mapa administrativo de câmaras (9/12)

- Nova área `/admin/cameras/map`, acessível pelo catálogo: 276 fontes no conjunto local, 206 com referência geográfica (186 do fornecedor e 20 da praia), 70 sem coordenadas e nenhuma posição física confirmada automaticamente.
- Pesquisa/filtros, agrupamento e separação de pontos coincidentes, zoom até 19, escala, coordenadas do cursor, ecrã inteiro, lista acessível sem cartografia e painel de detalhe com leitor sob pedido. As cores indicam revisão e não bandeira/disponibilidade.
- Campos opcionais de posição própria WGS84, confirmação e notas; validação de pares/limites no domínio e na base; edição auditada com localização anterior/nova. A migration acrescenta campos sem substituir dados existentes e já foi aplicada à instalação local. A resposta pública da praia não divulga os novos campos.
- Validação: 338 testes unitários/API, 20 testes PostgreSQL, oito E2E gerais e quatro E2E locais passaram. Tipos, lint e build de produção passaram. Navegação e formulário foram verificados; um problema de nome acessível dos filtros foi corrigido e os testes repetidos com sucesso.
- Inspeção visual em 1440 px e 390 px, sem overflow horizontal; cartografia OSM respondeu HTTP 200 e carregou, e o modo de ecrã inteiro foi verificado no Chromium. Capturas ficam apenas em `.local/cameras/admin-camera-map-*.png`. Não foram modificadas posições reais para a demonstração.
- Pendente relevante: confirmar instalação física e direção/campo de visão das câmaras (`CAM-04`), sem inventar setores de cobertura ou posições para fontes sem dados. Não foi acrescentada camada de satélite ou monitorização contínua.

## Atualização: vídeo sob o mapa (9/12)

O leitor da câmara selecionada passou a estar diretamente sob a cartografia, com arranque automático sem som nas fontes registadas. Mudar de seleção/filtrar a fonte para fora desmonta o leitor e para a reprodução anterior. Fontes por associar mantêm ações de associação/fornecedor; utilização recusada impede o arranque. A identificação de live/atualidade continua dependente dos sinais reais do fornecedor.

O teste E2E de vídeo sintético verifica arranque sem botão intermédio, posição do leitor sob o mapa, apresentação de ML simulado e paragem ao remover a seleção. Os oito E2E gerais passaram na repetição; a primeira execução teve uma falha intermitente no formulário de revisão de câmaras (sem emissão do PATCH), fora do percurso novo de reprodução. Tipos, lint e build passaram. Nenhuma observação pública ou amostra foi criada pelo leitor.

## Correção: fontes por associar também abrem vídeo (9/12)

O bloqueio observado na Praia da Galé era da aplicação: o mapa mostrava a fonte descoberta, mas exigia um registo de câmara associado a uma praia antes de montar o leitor. O leitor aceita agora fontes do catálogo versionado através de um endpoint administrativo, sem criar associações, amostras ou observações. As configurações e recusas de utilização existentes continuam a ser respeitadas. A resolução continua limitada aos fornecedores compatíveis; erros técnicos não significam câmara offline.

Verificação real local: Praia da Galé reproduziu a 1920×1080, com avanço do vídeo, ainda sem associação. Captura de diagnóstico privada em `.local/cameras/gale-preview-fixed.png`. Isto comprova reprodução nesse teste, não a atualidade real da captação nem a visibilidade de uma bandeira. Cinco novos testes API cobrem catálogo, acesso/origem, pedidos inválidos, configurações/permissões e limite de pedidos; o E2E inclui seleção e reprodução de uma fonte por associar sem criar um registo. Passaram 343 testes unitários/API e o E2E do leitor. A execução geral ficou com 7/8 E2E: persiste a falha já observada no formulário de revisão (estado continua `candidate` em vez de `reviewing`). Na primeira execução, o teste de vídeo excedeu 60 segundos ao acrescentar a segunda sessão; com o prazo adequado a este percurso, passou em 28,8 segundos na repetição. Tipos, lint e build passaram.

## Primeiro arranque e colaboração

Primeiro arranque Windows simplificado: `Preparar-BeachFlag.cmd` verifica Node 22/24 e Docker quando necessário, usa pnpm fixado pelo npm sem alterar a instalação global, preserva `.env`, recusa bases remotas, prepara PostgreSQL numa instalação Docker nova, aplica migrations existentes e importa catálogos. Depois chama o iniciador; nos arranques seguintes, o iniciador religa apenas o Compose marcado no `.env` pelo preparador. O Compose publica PostgreSQL só em loopback e tem healthcheck.

Verificação do preparador: sintaxe PowerShell validada, modo `-Verificar` executado sem alterações na instalação existente, pnpm 10.13.1 fornecido via npm confirmado, YAML do Compose validado e seis casos do bloqueio de base remota passaram. **A instalação completa do zero com Docker não foi ensaiada nesta máquina, que usa PostgreSQL instalado e não tem Docker.** Este limite é independente dos testes da aplicação listados acima. Percurso e requisitos: [COMECAR_WINDOWS.md](COMECAR_WINDOWS.md).

O repositório é público. A participação de JotaFan é para desenvolvimento; não concede acesso à base local, fotografias, emails privados ou conta administrativa do proprietário. O estado do convite e da publicação no GitHub deve ser confirmado pela resposta do GitHub, sem confundir convite pendente com aceitação.

Começar por [CONTRIBUTING.md](../CONTRIBUTING.md) e [ML_HANDOFF.md](ML_HANDOFF.md). Recomenda-se branches próprias, PRs pequenas e validação antes de merge. As regras de proteção de branches não foram configuradas automaticamente nesta revisão.

## Revisão e auditoria completa de câmaras (10/12)

Corrigida a interação prematura no formulário: o HTML da página de detalhe aparecia antes de os handlers React estarem prontos. Os campos e a submissão ficam agora desativados até à hidratação e durante a gravação. O E2E verifica explicitamente o PATCH, o estado `reviewing` na base e a persistência após reload; outro teste verifica o formulário sem JavaScript. A falha de revisão registada em 9/12 ficou resolvida na execução de nove E2E de 10/12.

O leitor HLS prefere `hls.js` quando MediaSource é suportado, com alternativa nativa quando necessário. O anúncio nativo de suporte não bastava: Alvor e os dois feeds do Farol do Bugio reproduziram no ensaio HLS.js depois de falharem no leitor nativo. O painel também explica a mensagem explícita de indisponibilidade da Surftotal.

Criado `pnpm cameras:audit --playback`, com consulta da base sem escritas, diagnóstico de vídeo em memória, limite de concorrência/prazo, retoma e repetição de inconclusivos. Resultados por fonte, fornecedor e associação estão em [CAMERA_AUDIT.md](CAMERA_AUDIT.md); o JSON local com IDs não entra no Git. Não foram associadas fontes por proximidade nem alterados estados ou autorizações. A ausência de bandeiras na época atual não foi usada como indicador de falha.

Documentação reorganizada com ligações à auditoria e ao [guia de colaboração com JotaFan](COLABORAR_COM_JOTAFAN.md), incluindo mensagem pronta a enviar e fluxo de branches/PRs. Sem migrações novas, instalação de modelos ou limpeza destrutiva de dados/imagens.

A auditoria final de 10/12 encontrou 176 vídeos reproduzidos, 28 páginas MEO sem ligação extraível, 28 páginas Surftotal a declarar indisponibilidade, 14 manifestos MEO com HTTP 404, uma incompatibilidade de codecs e 29 fontes NetMadeira sem adaptador (páginas HTTP 200). São observações pontuais; houve fontes intermitentes nas repetições. As 89 associações locais são coerentes pelo teste de nome/geografia; 187 fontes continuam sem associação. Isso não certifica o enquadramento real. As sugestões agora recusam nomes iguais geograficamente incompatíveis, incluindo regiões sem coordenadas, com dois testes de regressão.

Validação funcional: 60 testes relevantes de câmaras/descoberta/API passaram e nove E2E passaram, incluindo a revisão que antes falhava e o bloqueio antes de a interface estar pronta. Lint completo, verificação de tipos e build passaram na versão final. O relatório por fonte inclui as ações necessárias. Os ficheiros gerados pelo Next e os diagnósticos privados não fazem parte das alterações funcionais.

Ensaio final na interface local: Alvor abriu no mapa e reproduziu a 1280×720, com avanço confirmado; demonstração privada em `.local/cameras/alvor-hls-fixed.png`. A app voltou a ficar ligada na porta 3000.

## Associações documentais e integração NetMadeira (11/12)

Aplicadas cinco novas associações candidatas: Luz (Lagos), Odeceixe - Mar, Areão (Vagos), Carvalhal (Odemira) e Cabril (Pedrógão Grande). A evidência combina nomes/qualificadores e pontos do fornecedor até 300 m da praia APA, com regras versionadas por fonte e concelho. A simulação identificou exatamente cinco casos; a aplicação criou cinco candidatas inativas com notas/auditoria e uma nova simulação confirmou zero duplicações. São agora 94 fontes associadas a 78 praias e 182 por associar. Visibilidade/autorização continuam por confirmar; nenhuma cor pública foi alterada.

NetMadeira deixou de ser tratada apenas como integração em falta: o resolvedor consulta a página pública atual e extrai o leitor principal YouTube (10 fontes) ou a imagem principal assinada (19 carregadas no ensaio). A imagem não atualiza automaticamente; o iframe não permite medir progresso ou extrair frames pela app. A incorporação não comprova disponibilidade do vídeo, atualidade ou permissão para ML. As respostas e tokens de imagem não são persistidos no catálogo.

O painel recebeu instruções de associação e ligações que abrem a fonte já selecionada no mapa. [REVER_ASSOCIACOES.md](REVER_ASSOCIACOES.md) descreve a Galé, zonas ambíguas, notas, estados e o que fazer sem bandeiras nesta época. A repetição dos resultados inconclusivos recuperou Franquia e Nazaré / Porto de Abrigo: o relatório contém 178 vídeos reproduzidos, 19 imagens carregadas, 10 leitores oficiais por confirmar e 69 pendências técnicas (56 sem ligação e 13 falhas de reprodução). Os resultados reutilizados continuam datados de 10/12, com intervalo explicitado no relatório.

Verificação: 64 testes unitários/API relevantes passaram; dez E2E passaram, incluindo deep link de revisão, iframe, imagem, renovação/paragem e ausência de criação automática de câmara. No painel local, Boaventura carregou a 2560×1440; Ponta do Sol montou o iframe sem afirmar reprodução confirmada. Sem treino, serviço ML ou migração de schema.

Na inspeção visual apareceu um erro antigo que o critério amplo «mesmo nome na Madeira» não detetava: NetMadeira Boaventura refere São Vicente, enquanto a praia associada era Boaventura, em Santa Cruz. Confirmado na [descrição do fornecedor](https://www.netmadeira.com/webcams-madeira/boaventura) e no [catálogo municipal de Santa Cruz](https://cm-santacruz.pt/index.php/conhecer/visitar/praias). O registo foi descartado/inativado pela API administrativa, com motivo e auditoria, preservando a relação histórica. Uma exclusão versionada impede a associação/sugestão automática tanto no URL antigo como no atual; o mapa deixa de usar o ponto dessa praia. O relatório separa agora 93 associações documentais coerentes, uma inadequada/descartada e 182 fontes por associar. Os testes incluem a homonímia e a ausência do marcador na praia errada.

Controlos finais desta alteração: 64 testes relevantes, dez E2E, lint completo, tipos e build passaram. A app foi reiniciada em localhost:3000.

## Correção de âmbito: apenas litoral (11/12)

O proprietário esclareceu que esta fase só inclui praias do litoral. Cabril, praia fluvial de Pedrógão Grande, foi descartado/inativado pela API com motivo e auditoria, retirado das regras positivas e acrescentado às exclusões documentadas. A importação e sugestões recusam fontes explicitamente fluviais, mesmo com nome/coordenadas compatíveis. Ficam quatro novas candidatas costeiras (Luz, Odeceixe - Mar, Areão e Carvalhal de Odemira), 92 associações coerentes e dois registos descartados. O catálogo APA histórico não foi apagado em massa.

## Filtro público de litoral e estuários (11/12)

Acrescentado `Beach.waterCategory` (costeira, transição/estuário, interior, desconhecida), com migração de metadados baseada nos 761 códigos APA consultados em 11/12 e reconhecimento restrito dos cinco registos costeiros de demonstração. O proprietário confirmou a inclusão dos estuários. A base conserva 766 praias: 575 costeiras, 32 de transição e 159 interiores; ficam 607 elegíveis publicamente. Não houve apagamento de praias/dados relacionados nem alterações ao estado ativo das interiores.

O filtro é aplicado na base de dados à lista que alimenta pesquisa/mapa e aos resolvers públicos por ID/slug, incluindo estado e reports. O detalhe web de uma praia oculta apresenta uma página de indisponibilidade em português. A administração mantém acesso completo, etiqueta a categoria e permite editá-la. Novas praias sem classificação ficam ocultas; importações futuras APA guardam a categoria oficial. As resoluções internas de moderação preservam acesso a registos ocultos. Ver [guia de âmbito](PUBLIC_BEACH_SCOPE.md).

Validação do filtro: 14 testes unitários de catálogo/validação, 21 testes PostgreSQL e 11 E2E passaram. O teste de persistência confirma que ocultar a praia preserva reports, câmaras e o estado ativo; o E2E confirma pesquisa/lista/API/404 e acesso administrativo ao registo interior. Um fixture antigo de importação precisou de classificação costeira explícita para refletir a nova política de não publicar registos por classificar.

Lint completo, verificação de tipos e build passaram na versão final do filtro. A migração foi aplicada à instalação local e a app reiniciada na porta 3000.
