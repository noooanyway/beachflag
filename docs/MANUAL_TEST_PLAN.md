# Roteiro de demonstração e teste manual

Usar uma base local de desenvolvimento. As ações de report, moderação, revisão e upload escrevem nessa base. Não usar dados pessoais ou condições reais como fixtures inventadas.

## Preparação

- [ ] Instalar segundo [SETUP.md](SETUP.md); migrations atualizadas, sem reset.
- [ ] Criar exemplos com seed apenas no desenvolvimento. Entrar com a conta admin de demonstração desta instalação.
- [ ] Se quiseres o catálogo alargado, importar praias e depois câmaras, revendo as simulações antes de `--apply`.
- [ ] Confirmar que o disclaimer é visível.

## 1. Consulta pública e mapa

- [ ] Pesquisar uma praia, filtrar município/estado, aproximar o mapa e alternar Continente/Açores/Madeira.
- [ ] Abrir o detalhe; identificar cor, confiança, idade e histórico.
- [ ] Numa praia sem observações, confirmar ausência de bandeira atual inventada.
- [ ] Usar as fixtures E2E para demonstrar observação antiga: **Sem dados recentes** e última cor histórica.

## 2. Report e moderação

- [ ] No telemóvel ou viewport estreito, confirmar/reportar uma cor de ensaio.
- [ ] Anexar imagem sintética; verificar mensagem de privacidade e anti-spam.
- [ ] Como admin, rejeitar um report errado com motivo e confirmar recálculo/auditoria.
- [ ] Aplicar correção temporária com motivo/prazo; não confundir com uma observação independente.
- [ ] Tentar obter uma imagem privada sem sessão; acesso deve ser recusado.

## 3. Câmaras

- [ ] Abrir **Mapa de câmaras**; confirmar contadores de pontos localizáveis/sem coordenadas e a distinção fornecedor/praia/posição confirmada.
- [ ] Pesquisar uma praia, filtrar fornecedor/região/revisão; selecionar fontes por associar e verificar que continuam acessíveis pela lista mesmo sem ponto.
- [ ] Aproximar fontes coincidentes até se separarem, consultar detalhes, escala, coordenadas do cursor e ecrã inteiro. Verificar cartografia em desktop e telemóvel.
- [ ] Só com uma localização conhecida, guardar o par WGS84, método/fonte/data e confirmação; verificar alteração no mapa e posição anterior/nova na auditoria. Para ensaios, usar a base E2E e coordenadas sintéticas.

- [ ] Em fontes encontradas, procurar uma fonte e confirmar a associação geográfica.
- [ ] Abrir o detalhe de uma câmara; a captura automática começa desativada numa candidata.
- [ ] Usar **Abrir pré-visualização** numa fonte compatível. O vídeo pode falhar por rede, codec, token ou fornecedor sem que a câmara esteja offline.
- [ ] Em Beachcam/Buarcos, renovar a ligação e verificar imagem/resolução quando a fonte estiver disponível. A verificação real anterior foi 1920×1080; não tornar esse fornecedor obrigatório nos testes automáticos.
- [ ] Pausar e retomar; confirmar diagnóstico. Parar a pré-visualização e verificar que termina a reprodução.
- [ ] Sem timestamp, manter **Atualidade da imagem não verificada**; não mostrar uma garantia de live.

## 4. ML sem modelo real

- [ ] Executar `pnpm ml:demo`; abrir `.local/ml-demo/synthetic-frame.png` e `result.json`.
- [ ] Confirmar `unknown`, confiança zero e `simulated: true`, apesar da imagem sintética conter cor.
- [ ] No painel, **Sem análise ML** não deve ser substituído por uma cor fictícia.
- [ ] Os testes E2E demonstram observação antiga e simulação sem as apresentar como deteção atual.
- [ ] Os testes PostgreSQL demonstram recusa de simulações/câmaras não aprovadas e rollback de uma publicação falhada.

## 5. Nova pessoa na equipa

- [ ] Aceitar convite GitHub e clonar o repositório, com `.env` e base próprios.
- [ ] Demonstrar que acesso GitHub e papel admin da aplicação são independentes.
- [ ] Criar uma branch e PR em rascunho com uma alteração pequena e testes.
- [ ] Não copiar a base, fotos, emails ou password administrativa do proprietário.

## Evidência automatizada

Executar os comandos de [OPERATIONS.md](OPERATIONS.md). Uma checklist só fica concluída depois de observada; a existência deste documento não significa que todos os cenários tenham sido ensaiados manualmente em todos os browsers.
