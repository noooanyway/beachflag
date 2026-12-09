> Relatório histórico. Para o estado atual, consultar [a revisão de 9/12/2026](PROJECT_AUDIT.md) e [os problemas abertos](OPEN_ISSUES.md). As contagens e pendentes abaixo referem-se à data do relatório.

# BeachFlag — relatório de revisão

Data da revisão: 8 de dezembro de 2026.

## Atualização: catálogo de câmaras

### Pesquisa de fontes existentes

Foram consultados os índices públicos de MEO Beachcam, Surftotal e NetMadeira:
276 páginas de câmaras (186/61/29). O manifesto versionado guarda fornecedor,
nome, página, região e coordenadas quando publicadas. A pesquisa é repetível com
`pnpm cameras:discover`; a importação tem simulação e `--apply`, auditoria e
deduplicação da mesma página sem substituir revisões.

A importação local criou 89 candidatas associadas a 73 das 766 praias ativas;
187 fontes ficaram por associar. Uma segunda simulação encontrou as 89 já
existentes e nenhuma criação adicional. Estes números medem fontes registadas,
sem confirmar disponibilidade em direto ou cobertura visual da bandeira.

`/admin/cameras/discovery` apresenta cobertura por praia, fontes por associar,
pesquisa, sugestões e formulário preenchido para associação manual. Nomes iguais
em regiões distintas e panoramas ambíguos ficam por rever. A correspondência
automática exige nome completo e evidência geográfica compatível; proximidade
isolada nunca determina uma associação.

Validação desta entrega: 216 testes unitários/API, 18 testes PostgreSQL e sete
testes de navegação passaram. Foram verificados lint, tipos e build de produção.
Os testes incluem importações concorrentes, simulação sem escrita, preservação
de revisões e o fluxo de associação manual de uma fonte encontrada.

As páginas encontradas não foram marcadas como câmaras operacionais ou bandeiras
visíveis. Na verificação pontual de Carcavelos não foi confirmada imagem útil;
o leitor do Vigário apresentou indisponibilidade. Não foram guardadas imagens de
terceiros ou iniciada captura/ML. Falta confirmar enquadramento, condições de uso,
ligações técnicas e amostras diurnas. NetMadeira disponibiliza incorporação por
iframe, o que não comprova autorização de recolha para ML.

A Surftotal/Matosinhos apresentou vídeo em reprodução a 1280×720, sem bandeira
identificada no enquadramento observado. A ligação HLS do leitor usa token
temporário; foi preservada apenas a página de origem, sem guardar o token.

Por indicação posterior, foi retomada apenas a organização das fontes, antes de
avançar para ML. `/admin/cameras` é agora um catálogo de candidatas: praia,
fornecedor, página de origem, notas, estado de revisão, visibilidade da bandeira
e autorização registada pelo operador. Há pesquisa e filtros de revisão.
É possível registar só a página de origem, sem conhecer a ligação direta.
As novas candidatas ficam sem captura ativa; os registos anteriores são preservados.

A validação exige ligação direta, bandeira visível e autorização confirmada.
Alterações parciais também são verificadas contra os dados persistidos. Registo,
atualização e auditoria com autor são transacionais. A nona migration acrescenta
estes dados sem remover fontes existentes. Não há deteção, treino ML, pesquisa
automática de webcams ou recolha periódica nesta entrega. A etapa seguinte é
rever fontes reais e recolher amostras adequadas, antes de ligar um fornecedor de visão.
Na validação desta passagem passaram 205 testes unitários/API, 17 de integração
PostgreSQL e seis E2E Chromium, incluindo o registo e a revisão de uma candidata.
Typecheck, lint e build de produção também foram verificados.

## Balanço do trabalho de hoje

O catálogo passou a incluir 761 praias APA e os cinco registos locais (766).
O importador usa códigos oficiais e pode ser repetido sem duplicar praias.
O mapa passou a ter agrupamento de marcadores, pesquisa, filtros e navegação
entre continente, Açores e Madeira. A lista pública carrega cartões por etapas.

O motor de confiança passou a expirar estados sem novos reports, preservar a
histerese e guardar a confiança real. Só conta a observação mais recente por
fonte; mudar de papel não cria uma identidade adicional. Confirmar exige uma
fonte verificada recente ou duas contas distintas com pontuação suficiente.
A última cor observada fica separada de uma bandeira atual. O aviso público
explicita que a plataforma não substitui a sinalização e os profissionais.

Foram protegidas as APIs privilegiadas, acrescentados limites persistentes por
rede/conta/email e limites de tamanho antes do processamento de pedidos.
As dependências de produção foram atualizadas para versões sem vulnerabilidades
conhecidas na auditoria executada. A moderação ganhou rejeição de reports,
correções temporárias, auditoria com autor e transações consistentes com reputação.

As imagens passaram para armazenamento privado, com descodificação real,
remoção de metadados, retenção e manutenção. A preparação do ficheiro fica agora
fora do bloqueio da praia; se a transação falhar, a limpeza consulta a base antes
de remover o ficheiro, protegendo commits de resultado incerto.

Nesta última passagem foram também acrescentados:

- Recompensas +2/+4 por observações corroboradas por fonte verificada independente,
  sem duplicação por recálculos, repetição do report ou nova janela de recompensa.
  Existe um limite global por conta/janela de 30 minutos. Não se atribuem pontos
  só por concordância entre contas comuns, nem se penaliza discordância automaticamente.
- Paginação e pesquisa no servidor para a lista administrativa e a respetiva API.
  Seletores carregam apenas id, nome e município, sem recalcular o catálogo inteiro.
- Recálculo em lotes de quatro no catálogo/conflitos, evitando saturar as ligações
  quando muitas praias ainda não têm estado persistido.
- Cinco testes E2E Chromium: mapa/pesquisa/detalhe, observações antigas, report com
  foto a 390 px, rejeição de report e paginação/pesquisa administrativa. Usam
  base e ficheiros descartáveis; cartografia externa simulada para estabilidade.
- CI com testes unitários, integração PostgreSQL, E2E, auditoria de dependências e build.
- Backup local da base e imagens privadas, manifesto de hashes e comando de
  ensaio de restauro. Foi criada uma cópia e restaurada numa base local descartável:
  766 praias, 21 reports e três registos de fotografia. Os hashes foram verificados;
  a base de ensaio foi eliminada, sem substituir a base de trabalho. Falta escolher
  cópia externa e agendamento no alojamento.

As contas já tinham recebido recuperação de password, confirmação de email e
revogação de sessões na passagem anterior de hoje. Por indicação do utilizador,
esta última passagem não avançou com emails, login ou MFA. Câmaras/ML e piloto
permanecem adiados.

## Avaliação geral

O projeto tem um MVP funcional para desenvolvimento local e ensaios controlados.
O domínio está separado da interface e da persistência. A plataforma permite
consultar praias, submeter observações, calcular estados e executar ações de
moderação. A publicação para utilizadores externos exige trabalho adicional de
segurança, validação do motor e operação.

Este relatório resulta da leitura do código, das verificações automáticas e dos
ensaios indicados abaixo. Os resultados de testes não equivalem a uma auditoria
de segurança completa ou a um piloto com utilizadores.

## Funcionalidades implementadas

| Área | Funcionalidade | Avaliação |
|---|---|---|
| Praias | Lista, detalhe, pesquisa e filtros | Implementação funcional |
| Localização | Distância e praias próximas com consentimento no browser | Implementação funcional, presença física não comprovada |
| Favoritos | Guardados no dispositivo | Funcional, sem sincronização entre dispositivos |
| Observações | Cor, nota, fotografia e confirmação rápida | Implementação funcional |
| Scoring | Pesos, expiração, contribuição única por fonte e confirmação mínima | Implementado e testado; calibração de terreno pendente |
| Histerese | Preserva a última cor confirmada entre recálculos | Corrigido o caso de perda de proteção após candidato |
| Validade | Recálculo nas leituras quando o estado expira | Implementado nas consultas públicas |
| Confiança | Persistência do resultado numérico real | Implementado |
| Apresentação | Dados antigos separados da bandeira atual | Implementado |
| Contas | Registo, login, recuperação e confirmação de email | Implementadas; configuração/operação adiada |
| Papéis | Administração, moderação e fontes verificadas | Permissões técnicas implementadas, verificação operacional em falta |
| Reports | Rejeição com motivo, exclusão do cálculo e autor da ação | Implementado |
| Correções | Prazo de 5 a 120 minutos, motivo e responsável | Implementado |
| Fotografias | Upload privado, validação real, retenção e revisão | Implementado; alojamento persistente por configurar |
| Reputação | Moderação e recompensas por confirmação verificada | Implementado com deduplicação; calibração no terreno pendente |
| Câmaras | Catálogo de candidatas, revisão, fontes e amostras manuais | Recolha organizada implementada; ML posterior |
| ML | Ingestão e armazenamento de observações | Integração parcial, análise automática e painel ML em falta |
| Arranque | Ficheiro Windows com duplo clique | Preparado para desenvolvimento com PostgreSQL disponível |

## Alterações deste pedido — catálogo e mapa

### Registo de praias

A aplicação tinha apenas cinco registos de exemplo. Foi identificado o serviço
oficial **APA/SNIAmb — Praias**, camada Praia, que devolveu **761 registos** na
consulta desta revisão, com nomes, municípios, códigos e coordenadas.
Na base local ficaram 613 registos oficiais do Continente, 88 dos Açores e
60 da Madeira. Com os cinco registos anteriores, a aplicação apresenta 766.

- Fonte: https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0
- Serviço: https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer
- Contexto da época balnear: https://apambiente.pt/apa/epoca-balnear-2026

O importador usa o código oficial de praia, valida campos e coordenadas e
descarrega lotes pequenos para respeitar os limites do serviço. As escritas são
efetuadas numa transação. Cada registo recebe a origem e a data da importação.
Uma nova execução atualiza os códigos existentes e mantém identificadores,
endereços locais, histórico, câmaras e definições manuais.

O catálogo APA pode representar várias zonas de uma água balnear. Por exemplo,
há registos distintos para zonas de Matosinhos e Carcavelos. Os cinco exemplos
anteriores foram preservados para manter ligações e observações existentes.
Podem sobrepor-se geograficamente às zonas importadas. Uma futura consolidação
deve decidir a granularidade e transferir históricos com revisão explícita.

A cobertura é a do serviço consultado. Os 761 registos não demonstram que todas
as praias geográficas, acessos ou enseadas de Portugal estejam incluídos.
Praias e águas balneares também não são unidades equivalentes.

Importar o catálogo não atribui uma bandeira, nem prova vigilância atual.
Os novos registos começam sem observações. A bandeira colaborativa depende
de reports recentes.

Comandos:

```powershell
pnpm beaches:import
pnpm beaches:import --apply
```

O primeiro comando simula e guarda uma cópia local em
`.local/catalogue/apa-beaches.json`. O segundo guarda na base de dados.
Nenhum destes comandos remove praias que desapareçam de uma edição posterior.
Essa decisão exige revisão para preservar históricos.

### Mapa

O desenho anterior posicionava pontos sobre um fundo abstrato. Foi substituído
por Leaflet com cartografia OpenStreetMap.

- Zoom, deslocação, controlos por toque e escala.
- Atalhos para Continente, Açores e Madeira.
- Agrupamento de praias próximas, com contagem de registos.
- Marcadores pela cor atual; cinzento para ausência de dados recentes e roxo
  para conflito ou estado a confirmar.
- Nome, município, estado, idade e ligação ao detalhe no marcador.
- Favoritos assinalados e localização do utilizador após autorização.
- Pesquisa e filtros acima do mapa, partilhados com a lista.
- Lista apresentada por lotes de 24 para evitar centenas de cartões de uma vez.
- Atualização periódica das páginas abertas e ao regressar à janela.

O mapa requer Internet para carregar cartografia. A lista continua disponível
se as imagens do mapa falharem. Os servidores públicos OpenStreetMap têm regras
de utilização e disponibilidade sem garantia. Para maior tráfego, configurar
um fornecedor adequado através de `NEXT_PUBLIC_MAP_TILE_URL` e
`NEXT_PUBLIC_MAP_ATTRIBUTION`, mantendo a atribuição exigida pelo fornecedor.

Referências:
https://leafletjs.com/reference-1.9.4.html
https://operations.osmfoundation.org/policies/tiles/

## Problemas prioritários que continuam em aberto

Atualização após a revisão: a criação pública de praias e a ingestão ML foram
protegidas com a sessão de administrador ativo. Foram acrescentados testes
das duas rotas que usam o guard real e substituem as escritas na base por mocks.
Os restantes pontos abaixo continuam em aberto.

Esta correção passou nos 25 testes novos de permissões e na suite completa
de 134 testes. O build de produção, com verificação TypeScript, passou.
No servidor local, ambos os POST sem sessão devolveram HTTP 401 e a consulta
pública manteve HTTP 200 com as 766 praias.

### Alta prioridade

1. **APIs com escrita privilegiada — corrigido nesta entrega.**
   `POST /api/beaches` e `POST /api/ml/observations` exigem agora uma conta
   de administrador ativa. O serviço ML futuro ainda precisa de credencial
   própria antes de funcionar de forma autónoma.
2. **Anti-abuso — limites persistentes implementados.** Login, registo,
   reports e uploads têm agora contadores atómicos no PostgreSQL, por rede
   e conta/email. Trocar a chave anónima não altera o orçamento de rede.
   Há respostas HTTP 429 com espera e limites de tamanho antes de processar
   os pedidos. Antes de publicar, configurar o cabeçalho de IP de um proxy
   de confiança; sem configuração, os clientes partilham o orçamento de rede.
   Permanecem possíveis ataques distribuídos por várias redes/contas.
   Nesta entrega passaram 156 testes da suite normal e, separadamente, os
   dois testes PostgreSQL de concorrência/persistência num esquema descartável.
   O build de produção, typecheck e lint passaram. O servidor foi ensaiado
   com login inválido (401), JSON inválido (400), upload excessivo (413)
   e consulta pública das 766 praias (200).
3. **Confirmação permissiva — corrigido nesta entrega.** Só contribui a última
   observação por fonte; contas mantêm a identidade mesmo entre papéis diferentes.
   Confirmar exige uma conta ativa verificada recente ou duas contas ativas
   distintas e confiança mínima de 55%. Uma conta comum isolada fica abaixo de
   50%. Anónimos/câmaras contribuem, mas não confirmam sozinhos. A confirmação
   expira aos 30 minutos sem observações suficientes; após 120 minutos os dados
   são históricos. Permanecem pendentes a calibração no terreno e o controlo de
   múltiplas contas da mesma pessoa. Percentagens são um índice heurístico.
4. **Peso de fotografia validada — corrigido nesta entrega.** Fotos novas ficam
   pendentes. `auto_validated` e fotos anexadas têm peso 1,4; só a revisão humana
   dá peso 2. Fotos rejeitadas/duplicadas não dão bónus. Metadados do browser
   deixam de dar um multiplicador adicional à confiança do report.
5. **Armazenamento de ficheiros — reforçado nesta entrega.** As imagens são
   descodificadas, limitadas em tamanho/dimensões, reencodificadas sem EXIF/GPS e
   guardadas fora de `public`. O acesso exige a conta autora ou moderação.
   Há retenção configurável (30 dias por omissão), limpeza de órfãos e migração
   de ficheiros antigos. Na base local foram migrados três ficheiros antigos;
   por estarem fora do prazo, as três imagens e as respetivas cópias antigas
   foram removidas pela retenção, preservando os registos e a auditoria.
   Antes de alojar, configurar disco privado persistente, backups e manutenção
   diária. A retenção é uma decisão operacional a rever para o piloto.
6. **Gestão de conta — recuperação e email implementados.** Há ligações de
   utilização única para recuperação de password (30 minutos) e confirmação de
   email (24 horas), guardadas como hashes. A recuperação termina sessões; há
   também uma ação para terminar todas. Envio SMTP preparado, mas precisa de
   credenciais/remetente e `APP_URL` HTTPS antes da publicação. Localmente os
   emails ficam apenas em `.local/mail`. A confirmação de email não verifica
   identidade profissional. MFA de administradores continua pendente; contas
   de exemplo com passwords conhecidas são apenas para desenvolvimento.

### Prioridade média

1. **Painel administrativo — corrigido.** Resumo e lista de praias atualizam os
   estados expirados antes de os consultar/contar. Detalhe e conflitos já usam
   a verificação temporal pública.
2. **Reputação da moderação — corrigida.** Rejeitar um report aplica
   `report_rejected` uma única vez. Decisões fotográficas têm efeito líquido
   +2/-2 sem prémios acumulados por alternância. Recompensas `report_confirmed`
   (+2) e `report_helped_change` (+4) exigem cor confirmada e corroborada por
   fonte verificada independente, sem fontes verificadas em desacordo.
   Só são elegíveis observações a até 500 m, com confiança efetiva de pelo menos
   0,8, até 10 minutos anteriores à referência. Um report é recompensado uma vez
   e uma conta tem no máximo uma recompensa por janela global de 30 minutos.
   `report_disagreed_with_consensus` não é atribuído automaticamente: discordância
   não demonstra falsidade. As penalizações continuam a depender de revisão humana.
3. **Auditoria de fotos — corrigida.** Decisão, autor, motivo, estado anterior,
   pontos e recálculo ficam na mesma transação. Itens de revisão de fotos são
   resolvidos. Mudanças administrativas de conta também são transacionais.
4. **Concorrência na reputação — corrigida.** A conta é bloqueada antes da
   leitura e ajuste da pontuação. Os testes cobrem ajustes concorrentes,
   decisões repetidas, alternância e rollback quando a auditoria falha.
5. **Uploads e transações — melhorado.** Descodificação, normalização e escrita
   acontecem antes do bloqueio da praia. Em caso de erro, a base é consultada
   antes de apagar uma imagem não associada. Se a base estiver indisponível,
   a manutenção elimina órfãos com mais de 24 horas. Ficheiros e PostgreSQL
   continuam a ser sistemas distintos; não se promete atomicidade entre ambos.
6. **Cobertura E2E acrescentada.** Há agora 16 testes PostgreSQL repetíveis em
   `pnpm test:integration`, com esquemas descartáveis e migrations completas.
   Cobrem limites, estado, moderação, media privados, contas, consenso e paginação.
   `pnpm test:e2e` acrescenta cinco fluxos completos no Chromium, incluindo o
   ecrã a 390 px. Não equivale a uma matriz de dispositivos e browsers reais.
7. **CI configurada.** O workflow GitHub Actions executa typecheck, lint, testes,
   integração com PostgreSQL e build. Falta publicar o commit e observar a
   primeira execução no GitHub; as verificações locais não provam essa execução.
8. **Escala do catálogo — melhorada.** Administração com pesquisa e páginas de
   50 (máximo 100 na API), ordenação estável, totais e limites de parâmetros.
   Seletores usam projeção de campos, e recálculos públicos/conflitos são
   processados em lotes limitados. O mapa público ainda recebe as 766 praias;
   volumes muito superiores e tráfego elevado precisam de medições de carga.

## Trabalho adiado por decisão do produto

- Piloto numa ou duas praias com observadores locais.
- Procedimento de confirmação de entidades verificadas.
- Deteção de bandeiras em vídeos e imagens, treino ou adaptação de modelos.
- Recolha automática periódica de câmaras; o catálogo e a revisão manual já foram retomados.
- Interface `FlagVisionProvider`, fornecedor mock e painel de análise ML.
- Configuração de emails e trabalho adicional de login/MFA, por indicação mais recente.

Estes trabalhos permanecem planeados. A configuração atual de câmaras e a
ingestão de observações não constituem análise automática de vídeo.

## Ordem recomendada

1. Consolidar catálogo, granularidade e experiência do mapa.
2. APIs públicas e limites contra abuso implementados; configurar o proxy
   de confiança antes da publicação.
3. Confirmação mínima e contribuição única implementadas; calibrar no piloto.
4. Separação de evidência automática e revisão humana implementada.
5. Auditoria, reputação por consenso verificado, integração e cinco fluxos E2E
   implementados; calibrar no terreno e alargar a matriz de dispositivos no piloto.
6. Configurar SMTP, alojamento privado persistente, backups, manutenção diária,
   privacidade e MFA administrativo antes de preparar o piloto.
7. Retomar câmaras e ML quando houver imagens adequadas e validação humana.

## Validação

Na última passagem passaram 198 testes unitários/API, 16 testes PostgreSQL e
cinco testes E2E Chromium. Typecheck, lint e build de produção passaram; a auditoria
de dependências de produção não encontrou vulnerabilidades conhecidas. A oitava
migration (deduplicação da reputação) foi aplicada à base local. Foi executado
`backup:local` e `backup:verify`, com restauro numa base descartável confirmado.

Na entrega de contas, uploads e moderação, a auditoria de dependências identificou
vulnerabilidades no Next.js antigo, incluindo a
[falha em servidores Windows](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36).
O Next.js e o respetivo ESLint passaram para 16.5.1, React para 19.3.1 e Zod para
4.6.7. Foram aplicadas versões corrigidas de dependências transitivas através de
overrides explícitos no pnpm, mantendo Prisma 6.19.3. A configuração Prisma e as
sete migrations foram ensaiadas com esses overrides. `pnpm audit --prod` passou
sem vulnerabilidades conhecidas. Isto não substitui revisões futuras da aplicação.

Há agora 13 testes PostgreSQL repetíveis, incluindo auditoria, rollback,
concorrência/idempotência da reputação, imagens privadas, expiração de ligações,
recuperação de password e revogação de sessões. Não foram enviados emails reais
durante os testes; o transporte foi simulado.
Na validação final passaram 190 testes da suite normal, os 13 de integração,
typecheck, lint e build de produção com as dependências atualizadas.

Na afinação do motor de confiança passaram **175 testes** da suite normal e,
separadamente, **cinco testes PostgreSQL** em esquemas descartáveis. Os casos
incluem repetição por fonte, mudança de cor, papéis diferentes da mesma conta,
ausência de identidade, datas futuras, fotografias pendentes/automáticas/revistas,
expiração aos 30/120 minutos, versão das regras e histerese em recálculos persistidos.
O comando `pnpm test:integration` automatiza a preparação e limpeza desses esquemas.
Typecheck, lint e build de produção também passaram nesta entrega.

Validação anterior do catálogo e do mapa:

- A migration do catálogo foi aplicada à base local, que passou a ter cinco.
- O importador validou 761 códigos únicos e guardou os registos.
- A segunda importação criou zero praias e atualizou os mesmos 761 códigos.
- A API pública respondeu HTTP 200 com 766 registos.
- A suite completa passou com 108 testes em 31 ficheiros.
- Após acrescentar a normalização de municípios, passaram os 10 testes
  específicos de catálogo, mapa e filtros, incluindo a regressão nova.
- Typecheck e lint passaram; o build final de produção também passou, incluindo
  compilação TypeScript e geração das páginas.
- No browser foram confirmados cartografia e marcadores, pesquisa Carcavelos,
  abertura de marcador com ligação ao detalhe, navegação para Açores e Madeira,
  pesquisa sem resultados, limpeza de filtros e carregamento de 24 para 48 cartões.
- O primeiro ensaio visual encontrou uma incompatibilidade de importação entre
  Leaflet e o plugin de agrupamento. A integração foi corrigida e o mapa
  voltou a ser validado no browser.
- Esta passagem não ensaiou um pedido real de geolocalização nem todos os
  tamanhos de ecrã e dispositivos.

## Git

As alterações do trabalho anterior ainda estavam por commitar no início deste
pedido. O ramo local tinha três commits à frente da referência local
`origin/main`; essa comparação não incluiu um fetch remoto.
O commit pedido anteriormente foi interrompido pelo utilizador durante
o controlo do GitHub Desktop.
