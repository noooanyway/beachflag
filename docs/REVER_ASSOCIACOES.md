# Rever a associação de uma câmara a uma praia

## O que já foi resolvido em 11/12/2026

Ficam quatro novas associações candidatas no litoral: Praia da Luz → Luz (Lagos); Odeceixe → Odeceixe - Mar; Vagueira / Areão → Areão (Vagos); Carvalhal → Carvalhal (Odemira). As regras em `src/data/camera-association-rules.json` exigem concelho compatível, correspondência única e distância até 300 m.

Cabril foi inicialmente associado, mas posteriormente descartado por ser uma praia fluvial no interior de Pedrógão Grande. O proprietário definiu o âmbito atual como praias do litoral. Fontes explicitamente fluviais deixam de receber sugestões ou associações automáticas. O registo histórico de Cabril continua inativo; não foi apagado.

A base local tem 94 registos associados: 92 coerentes documentalmente e dois descartados (Boaventura, por associação inadequada, e Cabril, fora do âmbito litoral). Restam 182 fontes por associar. As quatro candidatas do litoral mantêm visibilidade/autorização por confirmar e captura desativada. `pnpm cameras:import` simula; `--apply` guarda correspondências seguras sem duplicar. O catálogo APA continua completo na administração; o site público passou a filtrar praias costeiras e de estuário, ocultando interiores e por classificar. Ver [âmbito público](PUBLIC_BEACH_SCOPE.md).

## Exemplo: Praia da Galé

1. Abrir [Administração → Câmaras → Fontes encontradas](http://localhost:3000/admin/cameras/discovery).
2. Abrir **Como rever uma associação, passo a passo**. Pesquisar **Galé** e manter **Por associar**.
3. Na fonte **Praia da Galé**, escolher **Ver no mapa e abrir leitor**. A fonte fica selecionada e o leitor aparece por baixo do mapa.
4. Comparar imagem e localização: reconhecer acessos, edifícios e direção do enquadramento. Neste caso, as sugestões incluem **Galé - Leste** e **Galé - Oeste**, ambas em Albufeira. O ponto do fornecedor não prova qual delas aparece. Se não conseguires distinguir, manter por associar.
5. Se a praia estiver identificada, escolher **associa a fonte à praia correta** junto ao leitor, ou voltar à lista e usar **Associar praia e rever fonte**.
6. No formulário, escolher a **Praia** e confirmar o concelho indicado na opção. Mudar **Estado da recolha** para **Em análise**. Escrever nas **Notas da recolha e revisão** o que foi identificado, a data e o que falta confirmar.
7. Durante a época sem bandeiras, manter **Visibilidade da bandeira → Por verificar** se não houver evidência. Manter a autorização **Por confirmar** até confirmação própria. Deixar **Permitir captura a partir da ligação** desmarcado. Não preencher coordenadas físicas copiando automaticamente o ponto da praia.
8. Carregar em **Guardar câmara**. Recarregar o detalhe e confirmar a praia e o estado. A fonte deixa de aparecer em **Por associar** e passa a ser acessível através de **Todas as fontes → Rever câmara registada**.

As etiquetas exatas de visibilidade/autorização aparecem no formulário. «Em análise» é a revisão da fonte, não o estado da bandeira pública. Guardar a associação não executa ML nem publica uma cor.

Exemplo de nota, a adaptar ao que observaste:

> Associação revista em DATA. O enquadramento mostra REFERÊNCIAS VISUAIS, compatíveis com PRAIA e CONCELHO. Falta confirmar OUTROS ASPETOS. Fora da época balnear, sem avaliação da bandeira. Autorização de recolha/análise por confirmar.

## Onde a escolha continua ambígua

| Fonte | Opções a distinguir | O que fazer |
| --- | --- | --- |
| Praia da Galé | Galé - Leste / Galé - Oeste | Comparar acessos e direção da imagem |
| Alvor | Alvor - Poente / Alvor - Nascente / Três Irmãos | Identificar o troço efetivamente mostrado |
| Almograve | Almograve Norte / Almograve Sul | Reconhecer acessos e promontórios |
| Apúlia | Couve Norte / Centro / Sul | Confirmar a zona balnear, sem escolher só a mais próxima |
| Panorâmicas com várias praias | Mais de uma praia na imagem | Manter por associar até definir uma zona útil; não tratar a mesma observação como válida para todas |

Se a praia não existir na lista, procurar o nome oficial e o concelho em **Praias**. Não criar uma praia duplicada para contornar uma diferença de nome. Registar o caso para rever o catálogo. Fontes de golfe, parques ou montanha podem não ter utilidade neste produto; não as associar à praia mais próxima só para eliminar pendências.

## Como rever o feed

- **Vídeo direto:** confirmar imagem e avanço no painel. Renovar a ligação se expirar; falha não prova câmara offline.
- **NetMadeira / YouTube:** aparece o leitor oficial. Confirmar nele se reproduz; a app não consegue inspecionar frames ou medir progresso através do iframe. Não é uma ligação direta para ML.
- **NetMadeira / imagem:** é uma imagem pontual, sem atualização automática. **Renovar ligação e testar** obtém outra ligação; imagem carregada não prova atualidade.
- **Fornecedor indisponível / HTTP 404 / codec incompatível:** comparar com a página do fornecedor e manter a pendência técnica. Não alterar a praia para tentar corrigir o feed.

Os resultados completos e as fontes pendentes estão em [CAMERA_AUDIT.md](CAMERA_AUDIT.md). O relatório inclui resultados de momentos diferentes, identificados no intervalo de datas; não é uma monitorização contínua.

## Erro antigo encontrado: Boaventura

A [página NetMadeira](https://www.netmadeira.com/webcams-madeira/boaventura) situa a câmara em Boaventura, **São Vicente**, na costa norte. A praia Boaventura do catálogo é em **Santa Cruz**, outro local; o [município de Santa Cruz](https://cm-santacruz.pt/index.php/conhecer/visitar/praias) identifica a praia junto à Ribeira da Boaventura. A igualdade de nome dentro da Madeira não comprova correspondência.

O registo antigo foi marcado **Descartada** e mantido inativo, com motivo e auditoria. A relação antiga permanece apenas para preservar o histórico; não é uma associação utilizável. O mapa deixou de usar a praia errada para posicionar a câmara, e a importação/sugestões bloqueiam essa correspondência. Para o consultar, escolher **Todas as fontes**, pesquisar Boaventura e abrir **Rever câmara registada**. Não escolher outra praia apenas pela proximidade.
