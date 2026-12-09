# Arquitetura e regras de confiança

## Fluxo principal

```mermaid
flowchart LR
  Human[Observação humana] --> API[API validada e autenticada quando aplicável]
  Vision[Serviço de visão futuro] --> Gate[Limite de publicação ML]
  Gate --> DB[(PostgreSQL / Prisma)]
  API --> DB
  DB --> Engine[Motor de confiança TypeScript]
  Engine --> State[FlagState com validade e explicação]
  State --> UI[Mapa e detalhe público]
  Admin[Moderação] --> DB
```

A pré-visualização de vídeo é um percurso separado: navegador → ligação temporária do fornecedor. Não publica observações, não grava imagens automaticamente e não executa ML.

## Responsabilidades

| Local | Responsabilidade |
| --- | --- |
| `src/domain/flags` | Pesos, seleção de fontes, score, conflito, confirmação, histerese e estados |
| `src/lib/db/flag-state.ts` | Bloqueio por praia, recálculo, validade e persistência |
| `src/lib/db/reports.ts` | Publicação humana, identidade de fonte e evidência |
| `src/lib/db/ml-observations.ts` | Publicação ML e recálculo na mesma transação |
| `src/domain/ml` | Interface de fornecedor, mock, classificação de confiança e limites de publicação |
| `src/domain/cameras` | Correspondência geográfica, revisão e diagnóstico puro de reprodução |
| `src/lib/cameras` | Resolução de ligações e armazenamento privado de amostras |
| `src/app/api` | Autorização, origem, limites, validação e respostas HTTP |

Mantém lógica de domínio fora de componentes React. A base usa `camera_ml`; os níveis `camera_ml_low/medium/high` ficam no domínio e nos metadados do report, preservando o peso escolhido.

## Modelos principais

- `Beach`: identidade, código APA opcional, município, coordenadas e visibilidade.
- `User`, `AuthSession`, `AccountToken`: conta, papel, sessões e ligações de utilização única.
- `Source`, `FlagReport`: origem e observação temporal. Uma fonte não é um voto acumulável.
- `FlagState`: resultado calculado, confiança efetiva, última confirmação/observação e validade.
- `PhotoEvidence`, `CameraSnapshot`: imagens privadas e revisão humana.
- `Camera`, `MLObservation`: catálogo técnico e resultado de visão; são coisas diferentes.
- `ModerationEvent`, `AdminOverride`, `ReputationEvent`: auditoria, correção temporária e efeitos na reputação.

## Cálculo

`score = sourceWeight × timeWeight × distanceWeight × evidenceWeight × reportConfidence`

Os valores de referência estão em [AGENTS.md](../AGENTS.md); a implementação atual está em `src/domain/flags/weights.ts`. O multiplicador de reputação modifica a confiança efetiva, não a identidade da conta.

1. Selecionar a observação mais recente por fonte/praia; uma conta mantém uma única identidade mesmo mudando de papel.
2. Descartar reports rejeitados e datas futuras. `unknown` substitui a observação anterior sem somar uma cor.
3. Aplicar pesos e agregar por cor. Só a fotografia revista por uma pessoa recebe o peso de evidência validada.
4. Exigir confirmação recente: uma conta ativa verificada/admin ou pelo menos duas contas ativas distintas, com confiança calculada mínima de 55%.
5. Aplicar histerese e conflitos. Uma mudança fraca não passa apenas por recalcular duas vezes.
6. Persistir a confiança da cor apresentada e a próxima data de recálculo.

Uma conta normal/confiável isolada fica abaixo de 50%. Anónimos e câmaras contribuem, mas não fornecem quórum de confirmação sozinhos. Contas distintas não garantem independência física: o piloto continua necessário.

## Tempo e explicação

- Confirmação humana usa observações dos últimos 30 minutos.
- Após 120 minutos, a cor é histórica e aparece **Sem dados recentes**.
- `validUntil` e consultas/atualizações do cliente provocam recálculo sem exigir um novo report. Não há um job de atualização de todas as praias em segundo plano.
- A confiança é um índice heurístico, não uma probabilidade de que entrar na água seja seguro.
- Uma correção administrativa exige motivo e prazo, normalmente entre 5 e 120 minutos, e fica auditada.

O limite de dois minutos para uma nova publicação ML é mais conservador e independente dos pesos históricos do motor. Dados de treino antigos não devem ser publicados como observações atuais.

## Transações e limites

As escritas de reports e estados são serializadas por praia. A publicação ML guarda `Source`, `FlagReport`, `MLObservation` e o recálculo na mesma transação; falhar uma etapa reverte as anteriores. A revisão da câmara é bloqueada durante essa publicação.

As fontes externas não são autoridades absolutas. Sem dados recentes ou suficientes, a interface deve mostrar essa ausência em vez de preencher com uma previsão meteorológica, uma simulação ou a última cor conhecida.
