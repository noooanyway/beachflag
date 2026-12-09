# Problemas abertos

Revisão: 9 de dezembro de 2026. Apenas limitações ainda relevantes; itens resolvidos constam da [revisão](PROJECT_AUDIT.md). Isto não constitui uma certificação de segurança.

## Prioridade alta antes de serviços externos/produção

| ID | Problema e evidência | Próxima ação | Bloqueia |
| --- | --- | --- | --- |
| CAM-01 | A captura de snapshot em `src/lib/db/cameras.ts` ainda faz `fetch(snapshotUrl)` com redirecionamentos normais e lê o corpo completo antes da validação de imagem. É admin-only, mas falta um limite de rede/endereço e bytes durante a transferência. A proteção dos adaptadores de preview não cobre este caminho. | Política de destinos permitidos, bloqueio de IPs internos/redirects não aprovados, timeout e leitura limitada; testes de SSRF e resposta grande. | Captura remota em produção |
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
| ML-02 | Não há modelo/dataset real, unidades/validação da ROI ou métricas de avaliação | Entregas do [guia ML](ML_HANDOFF.md), com abstenção e testes por câmara/dia |
| UI-01 | Câmaras/fontes não têm paginação de servidor; o catálogo cresce | Paginação/filtros consistentes e medição antes de escalar |
| UI-02 | Favoritos só no browser; sem PWA, notificações ou sincronização | Definir necessidade com o piloto antes de implementar |
| INT-01 | FLAG AI ainda não foi inspecionado/integrado | Contrato de dados do mar, origem/validade e falhas independentes; nunca inferir bandeira apenas da previsão |

## Itens que deixaram de estar em falta

Já existem mapa Leaflet, armazenamento privado, validação real de imagens/remoção de EXIF, retenção técnica, limites persistentes, proteção de origem nas mutações, recuperação/verificação de conta, moderação com rejeição, recompensas limitadas por consenso, testes E2E e preview de câmaras. Há limites e preparação operacional pendentes; não voltar a listar estas funcionalidades como totalmente inexistentes.
