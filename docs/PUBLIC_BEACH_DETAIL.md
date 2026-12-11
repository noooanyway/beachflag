# Página pública da praia: câmaras, tempo e mar

Implementação de 11/12/2026. A página `/beaches/<slug>` reúne toda a informação numa única vista, sem separar banhistas de praticantes de desportos aquáticos.

## O que está disponível

- Bandeira e reports: mantém o motor de confiança, expiração e histórico existentes.
- Câmaras associadas: ligação à página oficial do fornecedor; leitor incorporado quando expressamente autorizado no admin.
- Tempo: temperatura do ar, sensação térmica, vento em km/h, rajadas, direção de origem, UV e probabilidade de precipitação.
- Mar: temperatura superficial, altura/período/direção de origem das ondas, altura e período da ondulação de largo.
- Evolução nas próximas 24 horas, apresentada de três em três horas, na hora local da praia (incluindo Açores).
- Informação oficial: época e equipamentos APA, classificação anual, última análise publicada com data, avisos regionais IPMA e observação recente de marégrafo. A vigilância atual continua por confirmar no local. Ver [fontes oficiais e ponte FLAG AI](OFFICIAL_BEACH_INFORMATION.md).

Os dados ambientais são **previsões de modelos**, não leituras de sensores na praia. Não são usados para calcular a bandeira, nem para declarar condições seguras. A temperatura superficial do modelo não é necessariamente a temperatura da água no areal; as ondas modeladas não descrevem a rebentação ou as correntes de retorno. O mar exterior pode diferir do interior de um estuário.

## Como experimentar

1. Iniciar normalmente com `Iniciar-BeachFlag.cmd` ou `pnpm dev --port 3000`.
2. Abrir `http://localhost:3000`, escolher uma praia e consultar «Câmaras» e «Tempo e mar».
3. Abrir «Evolução nas próximas 24 horas» para consultar a previsão.
4. Se uma câmara ainda não tiver leitor público, usar «Ver câmara no fornecedor».

Não é necessária chave API para o fornecedor ambiental configurado nesta fase local. Num checkout novo executar também `pnpm exec prisma migrate deploy` e `pnpm prisma:generate`, com o servidor parado antes de gerar o cliente no Windows.

## Revisão e publicação de uma câmara

A preparação para ML e a visualização pública são decisões distintas. Uma panorâmica sem bandeira pode ser útil ao público. A validação para análise de bandeiras mantém os critérios anteriores.

1. Em `/admin/cameras`, abrir a câmara e confirmar a associação à praia pela imagem e localização.
2. Confirmar que a autorização do fornecedor abrange **a visualização pública**. Registar o fundamento nas notas.
3. Selecionar «Utilização autorizada», ativar a câmara e marcar «Disponibilizar leitor na página pública da praia».
4. Guardar e testar na página pública. A bandeira pode permanecer «Não visível» ou «Por verificar» e o estado de recolha não precisa de ser «Validada».
5. Se o fornecedor impedir a reprodução, permanece disponível a ligação à sua página. Não declarar a câmara offline apenas por esse erro.

`Camera.publicPlaybackEnabled` começa desativado em todos os registos existentes: não presume autorizações. A alteração é auditada com o autor e valor anterior. Desativar a câmara, descartar ou revogar a autorização também desliga o leitor público.

As fontes não descartadas com páginas de fornecedores reconhecidos podem apresentar uma ligação externa, mesmo enquanto a associação está em revisão; essa situação aparece explicitamente. Fontes excluídas (como as associações erradas já documentadas) ou com utilização negada não aparecem. Não são criadas associações por proximidade nesta página.

O endpoint público de preview verifica a praia pública, pertença da câmara, opção de publicação, atividade, exclusões e autorização em cada pedido; aplica limites de frequência e devolve ligações temporárias sem cache. Não permite escolher um URL arbitrário. O detalhe/API público não expõe ligações diretas privadas, notas, amostras ou observações ML. Não reutiliza autenticação de admin no navegador público.

O leitor partilhado com a administração suporta HLS, imagem pontual e iframe oficial. Só inicia após interação. Parar ou mudar de câmara aborta pedidos e destrói a reprodução anterior. Uma imagem carregada não prova atualidade; um iframe carregado não prova reprodução. Não recolhe imagens para ML.

## Fontes ambientais e funcionamento

- [Open-Meteo Weather API](https://open-meteo.com/en/docs).
- [Open-Meteo Marine API](https://open-meteo.com/en/docs/marine-weather-api).
- [Condições de utilização](https://open-meteo.com/en/terms) e [licença dos dados](https://open-meteo.com/en/licence).
- Avisos regionais do [IPMA](https://www.ipma.pt/pt/otempo/prev-sam/), dados de praia e análises publicadas pela APA/InfoÁgua e observações de estações do Instituto Hidrográfico. Ver [contratos e limites](OFFICIAL_BEACH_INFORMATION.md).

`GET /api/beaches/<id-ou-slug>/conditions` obtém coordenadas exclusivamente do catálogo público. Consulta tempo e mar em paralelo, com prazo de 10 segundos por consulta e cache Next de 15 minutos. O navegador atualiza de cinco em cinco minutos quando a página está visível. Não existe tarefa de recolha em segundo plano.

`src/lib/conditions/open-meteo.ts` concentra o adaptador. `src/domain/conditions/forecast.ts` define o contrato, direções, seleção da hora e expiração. As séries são validadas e unidas pela hora, preservando valores nulos e zero. Falhas de um fornecedor não inventam dados nem impedem o outro. A hora de consulta não é a hora de emissão do modelo; a interface identifica separadamente a hora prevista.

Os valores da hora corrente deixam de aparecer sem uma hora válida ou após 30 minutos sem consulta bem-sucedida; uma falha de atualização também oculta os valores anteriores. Os dados não são guardados no motor de confiança nem na base de reports. A previsão funciona sem o FLAG AI.

O serviço gratuito Open-Meteo destina-se a utilização não comercial, dentro dos limites publicados; antes de exploração comercial escolher um plano/endpoint compatível e confirmar atribuições/licenças. A configuração atual usa os endpoints públicos gratuitos.

## FLAG AI e pendentes

Foi inspecionado, apenas em leitura, o projeto local `FLAG AI/FLAG AI/BeachFlag_Dataset_Kit_v01/BeachFlag_Dataset_Kit`. Tem FastAPI e endpoints `/api/v1/praias` e `/api/v1/ambiente`. A ponte opcional está implementada para observações IPMA recentes, com associação por código oficial de água balnear, concelho e coordenadas. O serviço não é iniciado pelo BeachFlag; ver [como ligar](OFFICIAL_BEACH_INFORMATION.md).

As observações do FLAG AI são apresentadas separadamente das previsões Open-Meteo, com estação, distância e data. Estimativas de bandeira, simulações e dados antigos não são importados para o motor de confiança.

Ainda faltam: horários automáticos de preia-mar/baixa-mar de uma fonte adequada, confirmação de equipamentos/vigilância no dia, revisão das autorizações das câmaras e validação da ponte com o FLAG AI efetivamente ligado e com recolhas recentes. O ML e a recolha permanente continuam fora desta entrega.

## Validação

Testes específicos cobrem alinhamento temporal, falhas parciais, expiração, direções, autorização pública independente da visibilidade da bandeira, acesso a praias ocultas, limites de frequência, auditoria e ausência de dados privados no detalhe público. O cenário E2E cobre a vista móvel, tabela horária, leitor público, paragem e falha da previsão com respostas de fornecedores simuladas.

Para repetir apenas cenários específicos, o runner mantém o isolamento da base: `pnpm test:e2e --grep "detalhe público|o público mostra litoral"`.
