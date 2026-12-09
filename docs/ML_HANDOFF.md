# Guia de integração ML

Este guia permite a um novo colaborador começar sem alterar o motor de confiança nem depender das contas/dados locais do proprietário.

## Estado real

| Existe | Ainda não existe |
| --- | --- |
| Catálogo de fontes e leitor administrativo | Dataset de bandeiras com utilização confirmada e revisão humana |
| Upload/captura limitada de imagem e ROI JSON manual normalizada/validada | Extração automática de frames HLS e seletor visual de ROI |
| `FlagVisionProvider`, tipos e `MockFlagVisionProvider` | Deteção real, classificador de cores ou treino |
| `MLObservation` e apresentação de cor/confiança/idade | Worker de inferência e autenticação própria de serviço |
| Publicação administrativa protegida e transacional | Deduplicação por frame/modelo e avaliação contínua |

**Uma ligação de vídeo funcional não garante bandeira visível.** Abrir uma câmara não chama um modelo. O mock devolve sempre `unknown`, confiança zero e `simulated: true`.

## Começar em cerca de uma sessão de trabalho

1. Seguir [SETUP.md](SETUP.md) com uma base local própria.
2. Executar `pnpm ml:demo`: gera uma imagem sintética e demonstra o contrato mock, sem base de dados, rede ou publicação.
3. Ler `src/domain/ml/vision.ts`, `publication.ts`, `sourceType.ts` e respetivos testes.
4. Abrir o admin pelo modo local sem login (ou conta administrativa) e importar as fontes depois de importar as praias.
5. Abrir `/admin/cameras/ml-preparation` e seguir [ML_CAMERAS.md](ML_CAMERAS.md): rever as cinco candidatas, confirmar utilização e recolher amostras adequadas. `pnpm cameras:check-ml` repete o diagnóstico técnico sem descarregar frames.
6. Desenvolver um fornecedor que implemente a interface, inicialmente apenas em testes/offline.

## Contrato de fornecedor

Fonte de verdade: `src/domain/ml/vision.ts`.

```ts
interface FlagVisionProvider {
  analyze(input: FlagVisionInput): Promise<FlagVisionResult>;
}
```

Entrada: `cameraId`, `imageUrl`, `capturedAt` e ROI opcional (`x`, `y`, `width`, `height`). Coordenadas são frações da imagem completa, já orientada, entre 0 e 1, origem no canto superior esquerdo. Largura/altura positivas e retângulo inteiramente dentro da imagem. Em metadata administrativa, identificar `coordinateSystem: "normalized"`; o servidor valida esse formato com `normalizedFlagRoiSchema`. Metadata antiga sem unidade continua legível, mas exige revisão/conversão explícita antes de uso pelo fornecedor. Falta editor visual.

Exemplo **de formato**, não uma ROI medida em qualquer câmara:

```json
{ "coordinateSystem": "normalized", "x": 0.3, "y": 0.2, "width": 0.1, "height": 0.2 }
```

Para medir: `x = esquerda / larguraImagem`, `y = topo / alturaImagem`, `width = larguraZona / larguraImagem`, `height = alturaZona / alturaImagem`. Guardar no campo ROI JSON do detalhe da câmara, com referência à amostra nas notas. Rever após mudança de zoom/enquadramento; numa câmara rotativa, uma ROI fixa pode ser inadequada. O fornecedor deve validar a metadata e passar apenas as quatro coordenadas ao contrato, sem presumir que um objeto antigo usa estas unidades.

Saída: `flagColor`, `confidence` entre 0 e 1, `observedAt`, `modelVersion` e `simulated`. O fornecedor não deve escrever em Prisma nem publicar reports; deve poder ser substituído por mock.

```ts
const provider = new MockFlagVisionProvider();
const result = await provider.analyze({
  cameraId: "synthetic-camera",
  imageUrl: "/caminho/local/para/amostra.png",
  capturedAt: new Date(),
});
// result.flagColor === "unknown"; simulated === true; nenhuma publicação.
```

Cores: `green`, `yellow`, `red`, `checkered`, `blue`, `no_flag_visible`, `unknown`. A bandeira azul não deve ser confundida com a sinalização balnear principal. `unknown` é falta de identificação; `no_flag_visible` exige uma imagem em que a ausência tenha sido avaliada. Um fotograma escuro/desfocado não justifica afirmar ausência.

## Publicação controlada

`POST /api/ml/observations` é uma entrada **administrativa**, não um endpoint anónimo de um worker. Exige sessão de administrador ativo, mesma origem, JSON até 16 KiB e limite de 30 pedidos/minuto por conta.

Além dos tipos básicos, a publicação exige:

- Câmara associada à praia, ativa, validada, com bandeira visível e utilização autorizada.
- Versão do modelo identificada.
- Hora de captação obrigatória, até dois minutos de idade; datas futuras são recusadas.
- Ausência de `rawPayload.simulated: true` e de versões começadas por `mock`, `demo` ou `simulat`.

Formato de uma observação **real**, numa base de ensaio aprovada:

```json
{
  "cameraId": "ID_DA_CAMARA_VALIDADA",
  "beachId": "ID_DA_PRAIA",
  "predictedColor": "yellow",
  "confidence": 0.83,
  "modelVersion": "flag-color-v1",
  "observedAt": "DATA_ISO_RECENTE_DA_IMAGEM",
  "rawPayload": { "simulated": false }
}
```

Isto **cria um report e recalcula a praia**. Não uses esta API para enviar labels de treino, exemplos históricos ou resultados inventados. Uma eventual confiança alta não autoriza publicar uma simulação como real. A validação de origem/qualidade do frame continua a ser responsabilidade da integração; a API não prova que o fornecedor disse a verdade.

A escrita de fonte/report/observação/estado é atómica e serializada com a praia e a revisão da câmara. Uma falha reverte a publicação inteira. A mesma câmara mantém uma identidade de fonte; observações repetidas não criam fontes independentes.

Pesos ML: baixa confiança `<0,5` → 0,4; média `0,5–<0,8` → 0,8; alta `≥0,8` → 1,2. Depois aplicam-se os restantes pesos do motor. Câmaras sozinhas não fornecem o quórum de confirmação humana.

## Primeiras entregas recomendadas

| Entrega | Resultado verificável |
| --- | --- |
| 1. Dados e ROI | Pequeno conjunto autorizado, labels revistas, hora de captação, câmara e ROI bem definida |
| 2. Baseline offline | Comparação simples por cor numa ROI, rejeitando noite, reflexos, céu/mar e imagem sem qualidade |
| 3. Avaliação | Matriz de confusão, erros por cor e taxa de abstenção; separar teste por câmara/dia para evitar fuga de dados |
| 4. Fornecedor substituível | Implementação da interface, testes com fixtures e modelo/versão reproduzíveis |
| 5. Integração em staging | Autenticação de serviço, idempotência por frame, limites e revisão humana antes de publicação |

Preferir PRs pequenas. Não treinar um modelo grande como primeiro passo, nem afirmar que uma previsão de mar permite deduzir a bandeira hasteada. FLAG AI pode fornecer contexto num módulo separado; essa integração ainda não existe.

## Critérios de aceitação de uma PR ML

- Um resultado simulado nunca é publicado no motor público.
- Imagens antigas, futuras, vazias, desfocadas ou sem ROI adequada produzem abstenção/revisão.
- Erro de rede/modelo não reutiliza silenciosamente uma cor antiga como atual.
- Não são guardados tokens de vídeo, segredos ou dados privados no Git.
- Testes e comandos de reprodução são documentados; limites e exemplos de falha são apresentados.
- O site continua a funcionar sem o serviço/modelo de visão.
