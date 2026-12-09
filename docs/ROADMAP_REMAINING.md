# Roadmap restante

Atualizado em 9/12/2026. O código e os guias atuais prevalecem sobre relatórios antigos.

## Agora: colaboração e visão offline

1. Cada colaborador instala uma cópia e executa `pnpm ml:demo`.
2. Escolher três a cinco câmaras úteis e confirmar utilização, hora e visibilidade do mastro.
3. Medir a ROI normalizada já validada pelo servidor, rever labels e reunir um conjunto pequeno e autorizado. As cinco candidatas estão em `/admin/cameras/ml-preparation` e [ML_CAMERAS.md](ML_CAMERAS.md).
4. Comparar uma abordagem simples por cor numa ROI antes de optar por um modelo mais pesado.
5. Implementar o fornecedor isolado e avaliar erros/abstenções por câmara e dia.

Resultado: capacidade demonstrada offline, sem criar bandeiras públicas a partir de ensaios.

## A seguir: integração controlada

1. Configurar a allowlist de captura remota com os hosts autorizados; `CAM-01` foi corrigido (DNS público fixado, HTTPS, limites e redirects recusados).
2. Definir credencial de serviço ML, frame ID, deduplicação e limites (`ML-01`).
3. Implementar extração controlada de frames e monitorização de transmissões.
4. Comparar previsões com observações humanas em staging; decidir limiares com evidência.
5. Inspecionar FLAG AI e, se útil, integrá-lo como contexto marítimo separado.

## Antes do piloto externo

- Retomar o piloto fechado quando houver disponibilidade no terreno.
- Formalizar identidade de nadadores-salvadores/entidades, moderação e cobertura diária.
- Preparar privacidade/remoção e condições de utilização de imagens.
- Configurar alojamento persistente, HTTPS, envio de emails e proteção administrativa conforme a utilização prevista.
- Ensaiar migrations/restauro numa cópia, sem reset da base existente.

## Depois de evidência do piloto

Medir qualidade, conflitos, idade e abstenção; ajustar confiança e operação. Só depois priorizar notificações, PWA, favoritos sincronizados ou cobertura nacional automática.

Os critérios técnicos e bloqueios concretos estão em [OPEN_ISSUES.md](OPEN_ISSUES.md). Emails/logins adicionais e treino real não foram retomados nesta revisão.
