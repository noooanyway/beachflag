# Problemas abertos

Revisão: 11 de dezembro de 2026. Apenas limitações ainda relevantes; itens resolvidos constam da [revisão](PROJECT_AUDIT.md). Isto não constitui uma certificação de segurança.

## Prioridade alta antes de serviços externos/produção

| ID | Problema e evidência | Próxima ação | Bloqueia |
| --- | --- | --- | --- |
| ML-01 | Não há credencial própria, idempotência por frame/modelo nem prova de qualidade/origem da imagem para um worker ML. A API atual usa sessão administrativa. | Definir credencial restrita, deduplicação e protocolo de frame/ROI; publicar primeiro em staging. | Serviço ML autónomo |
| OPS-01 | Dados/imagens são locais e não há alojamento, backups externos agendados, alertas ou ensaio de produção. | Separar dev/staging/prod, volume privado persistente, backups com restauro e monitorização. | Produção |
| DATA-01 | Não existe um processo publicado de privacidade/remoção e base de utilização para cada câmara/dataset. A remoção de EXIF e retenção técnica não substituem esse processo. | Formalizar políticas, permissões e rastreabilidade dos dados com os responsáveis. | Utilizadores externos e dataset |
| AUTH-01 | SMTP, remetente e HTTPS de produção ainda não estão configurados; não há 2FA administrativo. | Configurar e testar entrega/recuperação, proteção de administração e origem/proxy. Emails/logins adicionais continuam fora da prioridade imediata definida pelo proprietário. | Operação externa |

## Funcional e produto

| ID | Limitação | Critério de conclusão |
| --- | --- | --- |
| PILOT-01 | Falta piloto fechado e verificação de entidades no terreno | Uma ou duas praias, responsáveis, horários, mudanças e cobertura medidos |
| CAM-02 | Diagnóstico só enquanto o painel está aberto; não deteta imagem congelada com vídeo a avançar | Worker com quotas, retentativas, data/qualidade e deteção de repetição sem falsos alertas |
| CAM-03 | Parte das fontes não está associada/revista; não há disponibilidade garantida | Revisão humana de praia/enquadramento e fontes úteis priorizadas |
| CAM-05 | Parte dos feeds falha ou não expõe ligação compatível. NetMadeira já tem pré-visualização por imagem/iframe, mas o iframe não fornece frames diretos para ML. O relatório distingue reprodução de preview. | Rever [auditoria](CAMERA_AUDIT.md), integração do fornecedor e disponibilidade, sem inferir bandeiras na época sem sinalização |
| CAM-04 | O mapa distingue coordenadas próprias, fornecedor e aproximação pela praia, mas as posições físicas existentes continuam por confirmar; direção/campo de visão não estão medidos | Confirmar posição, fonte/data/método, direção e variações de zoom/rotação; não desenhar cobertura sem dados |
| ML-02 | Não há modelo/dataset real, editor visual da ROI ou métricas de avaliação; já existe contrato normalizado validado para ROI | Entregas do [guia ML](ML_HANDOFF.md), com abstenção e testes por câmara/dia |
| UI-01 | Câmaras/fontes não têm paginação de servidor; o catálogo cresce | Paginação/filtros consistentes e medição antes de escalar |
| UI-02 | Favoritos só no browser; sem PWA, notificações ou sincronização | Definir necessidade com o piloto antes de implementar |
| INT-01 | Ponte opcional FLAG AI implementada para observações IPMA, mas o serviço local estava desligado | Iniciar FLAG AI com recolhas recentes, configurar `FLAG_AI_URL` e validar os casos reais; código APA + concelho + coordenadas, sem estimativas de bandeira |
| ENV-01 | APA, última análise publicada, avisos IPMA e observações maregráficas integrados; falta previsão automática de preia-mar/baixa-mar | Integrar fonte adequada para previsões astronómicas, sem converter uma observação de nível em previsão; [estado atual](OFFICIAL_BEACH_INFORMATION.md) |
| ENV-02 | Equipamentos e época vêm do catálogo oficial, mas não confirmam serviço disponível no dia | Verificação local e processo de atualização; manter explícita a distinção entre catálogo/época e vigilância atual |
| CAM-06 | Leitor público implementado, mas a autorização e a associação de cada fonte requerem confirmação | Rever autorização, ativar a opção de visualização pública e testar; sem bandeira visível continua elegível para visualização, não para validar ML |

## Itens que deixaram de estar em falta

`CAM-01` corrigido em 9/12: captura HTTPS com allowlist exata, DNS público validado e fixado à ligação, recusa de redirects, timeout de 10 segundos e limite de 8 MiB durante transferência. A allowlist vazia recusa captura remota; upload manual continua disponível. Há testes de destinos privados, DNS misto, redirecionamentos, tipos e tamanho.

Já existem mapa Leaflet, armazenamento privado, validação real de imagens/remoção de EXIF, retenção técnica, limites persistentes, proteção de origem nas mutações, recuperação/verificação de conta, moderação com rejeição, recompensas limitadas por consenso, testes E2E e preview de câmaras. Há limites e preparação operacional pendentes; não voltar a listar estas funcionalidades como totalmente inexistentes.
