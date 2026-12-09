# Câmaras: catálogo, transmissão e amostras

## Três coisas diferentes

| Elemento | O que demonstra |
| --- | --- |
| Página de origem | Encontrámos uma referência à câmara |
| Vídeo a reproduzir | O navegador conseguiu receber e descodificar vídeo nesse momento |
| Bandeira identificada | Existe uma observação humana ou ML sobre uma imagem concreta e datada |

Nenhum destes elementos substitui automaticamente o seguinte. Uma câmara pode apontar para o mar, alternar de enquadramento, estar sem bandeira ou repetir imagens antigas.

## Descoberta e associação

```powershell
pnpm cameras:discover
pnpm cameras:import
pnpm cameras:import --apply
```

O primeiro comando consulta os índices públicos de MEO Beachcam, Surftotal e NetMadeira, sem executar scripts ou descarregar vídeos, e atualiza `src/data/camera-sources.json`. O manifesto inclui fornecedor, nome, página, região e coordenadas publicadas. Nem todas as entradas são praias balneares.

A importação associa automaticamente apenas correspondências únicas por nome e evidência geográfica. Proximidade isolada não basta. Preserva revisões, evita duplicar a mesma página, cria candidatas inativas e regista auditoria. As restantes fontes ficam em `/admin/cameras/discovery` e `.local/cameras/import-report.json`.

Em **Administração → Câmaras → Consultar fontes encontradas**, pesquisa a fonte e usa **Associar praia e rever fonte**. Confirma a praia e o enquadramento; sugestões não comprovam que a câmara a mostre.

## Revisão

Estados: **Por analisar → Em análise → Validada**, ou **Descartada**. Guarda separadamente visibilidade da bandeira e autorização de utilização. A validação exige ligação direta, bandeira visível e utilização autorizada. Só fontes ativas e validadas são apresentadas na consulta pública da praia.

O acesso ao GitHub não atribui papel administrativo na aplicação. Cada instalação tem as suas contas.

## Leitor no admin

No detalhe da câmara, usa **Abrir pré-visualização**:

1. Se existir `streamUrl`, é usado o vídeo configurado; senão, `snapshotUrl` permite consultar uma imagem.
2. Sem ligação técnica, MEO Beachcam e Surftotal têm adaptadores que leem a página pública e obtêm a ligação do leitor.
3. O Beachcam exige uma assinatura temporária pelo fluxo público (`/api/video-token`, fallback `/api/livecam/access`). O resolver acrescenta `wmsAuthSign` à ligação IOL. Sem ela, pode ocorrer HTTP 403 com a câmara funcional no fornecedor.
4. A ligação é devolvida apenas a um admin ativo, sem cache e sem guardar tokens na base. O navegador obtém o vídeo diretamente do fornecedor.

Há timeout, limites de tamanho, frequência e uma lista restrita de páginas/hosts nos adaptadores. Não há proxy de vídeo, assinatura inventada ou tentativa de contornar recusas do fornecedor. NetMadeira e outros fornecedores ainda exigem ligação direta configurada.

Verificação pontual de 9/12/2026: **Figueira da Foz | Buarcos** reproduziu no painel a **1920×1080** após a correção da assinatura. É evidência de funcionamento nesse teste, não uma garantia permanente para todas as câmaras ou browsers.

## Diagnóstico

| Estado | Significado |
| --- | --- |
| A aguardar imagem | Ainda não existe imagem descodificada |
| Vídeo/transmissão em reprodução | O tempo de reprodução avança |
| Reprodução em pausa | O leitor está pausado ou terminou |
| Sem avanço do vídeo | Não foi detetado avanço durante mais de 15 segundos |
| Transmissão com atraso | A data HLS indicada está atrasada mais de dois minutos |
| Atualidade não verificada | Não existe timestamp de transmissão fiável disponível |

A indicação live/gravado e `PROGRAM-DATE-TIME` só é obtida quando o leitor HLS disponibiliza esses dados. A reprodução nativa pode não os expor. Relógios do fornecedor podem estar errados; imagens congeladas podem continuar a ser codificadas como novos frames.

O teste só funciona enquanto a pré-visualização está aberta. **Renovar ligação e testar** obtém novos acessos temporários; **Parar pré-visualização** liberta o leitor. Um erro de acesso, CORS ou codec não deve marcar automaticamente a câmara como offline.

## Amostras e ML

O upload manual e a captura de imagem direta guardam `CameraSnapshot` em armazenamento privado. Não transformam automaticamente uma imagem em report ou análise ML. Não confundas uma URL `.m3u8` com uma imagem JPEG: a captura atual não extrai frames de vídeo.

Cada amostra útil deve ter fonte, hora de captação, ROI, cor revista ou `no_flag_visible/unknown`, e uma avaliação de qualidade. Confirma condições de utilização antes de recolher um dataset. A disponibilização de um iframe não comprova autorização para treino ou recolha automática.

Faltam monitorização periódica, extração controlada de frames HLS, deteção de congelamento, retentativas e gestão de quotas. O limite de captura remota de snapshots está identificado na [lista de problemas](OPEN_ISSUES.md).
