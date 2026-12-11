# Informação oficial e ligação ao FLAG AI

Entrega de 11/12/2026. A página pública mantém uma vista única: bandeira, câmaras, previsão ambiental e informação oficial. Nenhum destes adaptadores cria reports, altera a bandeira ou executa ML.

## Fontes e significado dos dados

| Fonte | Informação apresentada | Limite |
| --- | --- | --- |
| [APA/SNIAmb](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0) | Época, equipamentos, classificação anual, risco de arribas, obras e motivo de desaconselhamento/interdição, quando assinalado | Catálogo divulgado; não garante serviços a funcionar hoje |
| [InfoÁgua](https://infoagua.apambiente.pt/pt/praias) | Resultado e data da última análise publicada na página da praia | Uma análise não confirma o estado da água hoje; registos com mais de 30 dias são marcados como históricos |
| [IPMA](https://api.ipma.pt/) | Avisos regionais, nível e período de validade | Avisos da região, não específicos da praia; não são a bandeira balnear |
| [Instituto Hidrográfico](https://faq.hidrografico.pt/books/hidrografico/page/ogc-api-edr-rede-de-estacoes-maregraficas-ativas-observacoes) | Último nível observado numa estação até 30 km, com hora e distância | Produto L1 provisório sem controlo de qualidade; não é profundidade na praia nem previsão astronómica |
| FLAG AI / IPMA, opcional | Temperatura/pressão observadas numa estação, com hora, distância e origem | Serviço local independente; só aceita observações recentes e correspondência documental exata |

O catálogo APA distingue «não assinalado» de informação desconhecida. Booleanos diferentes de 0/1 ficam por confirmar. A classificação anual foi confrontada com o InfoÁgua para os seis códigos: Excelente, Boa, Aceitável, Má, Sem classificação, Identificada apenas nesta época balnear. Não é tratada como uma análise de hoje.

A última análise é extraída apenas da respetiva secção HTML da página oficial, com validação da data e rejeição de datas futuras. Uma alteração de estrutura deixa esse campo indisponível, mantendo o acesso à fonte; não tenta aproveitar texto de outras secções. O resultado não se transforma numa autorização para banho. Se a APA assinalar motivo de desaconselhamento/interdição, este é mostrado separadamente.

As épocas têm ano explícito. Um calendário de 2026 não é repetido automaticamente em 2027. As datas são tratadas como dias civis, incluindo a diferença horária dos Açores. A vigilância prevista na época não confirma a presença de um nadador-salvador neste momento.

## Avisos e marégrafos

No continente, a região de aviso é associada pelo concelho exato, sem escolher a cidade mais próxima. Nos Açores usa-se o grupo de ilhas. Na Madeira não se adivinha a divisão norte/sul/montanha: mostram-se os avisos dessas três regiões, devidamente identificados; Porto Santo é separado. Se faltarem linhas para uma região, a resposta for antiga ou inválida, a interface diz «por confirmar», nunca «sem avisos». Os tempos sem offset do IPMA são interpretados como UTC, como documentado pelo fornecedor.

O nível do mar só aparece se uma estação do IH estiver até 30 km e a leitura tiver até 30 minutos. Valores futuros, inválidos ou fora do intervalo admitido são recusados. A estação, a distância, a hora e a referência ao Zero Hidrográfico aparecem ao lado do valor. Não se calcula a fase da maré nem se deduzem horários de preia-mar/baixa-mar. A ligação às [previsões oficiais](https://www.hidrografico.pt/paginas-genericas/dt/doc/previsao-oceanografica/) permanece disponível. Não usar estes valores provisórios para navegação.

## Ligar o FLAG AI

O projeto inspecionado está em `FLAG AI/FLAG AI/BeachFlag_Dataset_Kit_v01/BeachFlag_Dataset_Kit`, fora deste repositório. Não foi modificado, copiado nem iniciado automaticamente.

1. Iniciar o FLAG AI segundo o seu próprio guia, com API em `http://127.0.0.1:8000`.
2. Confirmar que `http://127.0.0.1:8000/api/v1/praias` responde e que as recolhas estão recentes.
3. No `.env` do BeachFlag, definir `FLAG_AI_URL="http://127.0.0.1:8000"`.
4. Reiniciar o BeachFlag. Abrir uma praia abrangida, como Carcavelos, e consultar a informação oficial.
5. Se existir uma observação IPMA válida, aparece um bloco separado «Observação meteorológica · FLAG AI / IPMA». Se não existir, as outras fontes continuam disponíveis.

Deixar `FLAG_AI_URL` vazio desativa a ponte. Só são aceites destinos HTTP em `localhost`/`127.0.0.1`, sem credenciais, caminhos adicionais, query ou redirecionamentos. O navegador nunca escolhe o destino do servidor.

A ponte consulta `/api/v1/ambiente?praias=pt-<codigo_apa_em_minusculas>`. O código vem da APA, não do nome da praia. Exige o mesmo código, concelho igual e coordenadas até 1 km do ponto conhecido pelo FLAG AI. Isso também permite reconhecer segmentos da mesma água balnear sem recorrer a nomes aproximados.

Aceita apenas `observacao_meteorologica` declarada como observação, com fonte HTTPS IPMA e estado «Dados disponíveis». Limites: observação até duas horas, recolha até três horas e consulta do serviço até dez minutos. Conserva estação, distância e hora; recusa estimativas de bandeira e simulações. A primeira entrega reutiliza apenas observações meteorológicas; as previsões ambientais continuam no adaptador Open-Meteo.

O serviço na porta 8000 estava desligado na verificação desta entrega. O contrato foi testado com respostas controladas, mas a integração com recolhas reais recentes deve ser confirmada quando esse projeto estiver ligado. Não se apresenta esta situação como uma fonte real ativa.

## Operação e auditoria

`GET /api/beaches/<id-ou-slug>/information` obtém código, concelho e coordenadas exclusivamente do catálogo público, com a mesma exclusão de praias interiores. Não aceita URLs nem identificadores externos indicados pelo visitante.

APA, IPMA e IH são consultados em paralelo. Cada pedido tem prazo de seis segundos, limite de 2 MB, recusa de redirects e falha independente. APA/IPMA/IH são reutilizados até cinco minutos; a página da análise, até uma hora; o FLAG AI, até um minuto. O painel atualiza de cinco em cinco minutos e ao voltar ao separador. Após dez minutos sem consulta válida, oculta os dados anteriores; falhas explícitas também os ocultam. As horas de consulta não são as horas das observações nem as de emissão das previsões.

Os adaptadores ficam em `src/lib/conditions`; as regras de validação, datas, regiões e distância ficam em `src/domain/conditions`. Não há nova migration nem importação destrutiva.

Para verificar a cobertura sem alterar dados:

```powershell
pnpm beaches:check-info
```

O relatório fica em `.local/reports/public-information-audit.json`. Cruza o catálogo público com uma consulta APA limitada, verifica a correspondência dos avisos e as estações recentes. Não descarrega a página HTML de todas as praias, não certifica o funcionamento físico dos equipamentos e não presume permissões de câmaras. Não substitui inspeção no terreno.

Pendentes: previsões astronómicas automáticas com fonte adequada, serviço FLAG AI ligado e atualizado para validação real, confirmação da operação diária dos serviços e autorizações de visualização pública das câmaras. O ML real, alojamento permanente e piloto continuam separados desta entrega.
