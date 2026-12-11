# API: referência operacional

Fonte de verdade: handlers em `src/app/api` e schemas em `src/domain`. As rotas abaixo são relativas à origem da aplicação.

## Acesso e limites

- Consulta pública: praias, estado e histórico. A criação de praia exige administrador.
- Reports humanos admitem anonimato controlado ou sessão; o servidor determina o papel efetivo.
- Administração usa cookie HTTP-only; câmaras, utilizadores e publicação ML exigem admin ativo nas escritas críticas.
- Mutações verificam a origem; usar a origem de `APP_URL`.
- JSON de reports/auth/ML tem limite de 16 KiB; uploads têm limites próprios e validação real da imagem.
- HTTP 401: sem sessão; 403: papel/origem recusados; 400: dados inválidos; 404: recurso em falta; 413: pedido demasiado grande; 429: limite atingido (`Retry-After`); 503: proteção/configuração indisponível.

| Operação | Limite principal |
| --- | --- |
| Login | 30/rede e 10/email em 15 min |
| Registo | 5/rede e 3/email por hora |
| Report | 40/rede em 10 min; 20/conta por hora; cooldown por fonte |
| Upload | 6/rede e 6/conta em 10 min |
| Pré-visualização | 20/admin por minuto; leitor público: 20/rede por minuto |
| Publicação ML | 30/admin por minuto |

Os contadores são persistentes e atómicos. Sem proxy confiável configurado, o orçamento de rede é partilhado; não confundir isto com identificação individual por IP.

## Rotas principais

| Método e rota | Finalidade |
| --- | --- |
| `GET /api/beaches` | Lista/mapa de praias |
| `GET /api/beaches/:id` | Detalhe por identificador/slug |
| `GET /api/beaches/:id/state` | Estado com recálculo quando expira |
| `GET /api/beaches/:id/reports` | Histórico recente |
| `GET /api/beaches/:id/conditions` | Previsões do tempo e do mar para as coordenadas do catálogo público; falhas parciais explícitas |
| `GET /api/beaches/:id/information` | Informação APA, análise publicada com data, avisos regionais IPMA, observação de marégrafo e ponte opcional FLAG AI; campos em falta explícitos |
| `GET /api/beaches/:id/cameras/:cameraId/preview` | Leitor público apenas após revisão e autorização; verifica pertença/atividade, sem cache e com limite de frequência |
| `POST /api/beaches/:id/reports` | Observação humana JSON ou multipart com foto |
| `POST /api/beaches` | Criar praia, admin |
| `POST /api/auth/login`, `/register`, `/logout` | Sessões |
| `POST /api/auth/:action` | Recuperação, verificação de email e gestão de sessões |
| `GET /api/account/reports`, `/reputation` | Histórico da conta |
| `GET /api/admin/summary`, `/reports`, `/conflicts` | Consulta administrativa |
| `PATCH /api/admin/reports/:id/reject` | Rejeitar com motivo e recalcular |
| `POST /api/admin/beaches/:id/override` | Correção com motivo e prazo |
| `GET/POST /api/admin/cameras` | Listar/registar câmaras |
| `GET/PATCH /api/admin/cameras/:id` | Consultar/editar fonte |
| `POST /api/admin/cameras/:id/preview` | Resolver acesso temporário ao leitor, resposta privada sem cache |
| `POST /api/admin/cameras/:id/capture-snapshot` | Capturar uma imagem direta, não extrair frame HLS |
| `POST /api/admin/cameras/:id/upload-snapshot` | Amostra manual |
| `GET /api/admin/cameras/:id/snapshots` | Histórico de amostras |
| `PATCH /api/admin/camera-snapshots/:id` | Revisão da amostra e cor observada |
| `GET /api/media/:kind/:file` | Imagem privada, só autor/moderação conforme o tipo |
| `POST /api/ml/observations` | Publicação ML real controlada; ver [contrato ML](ML_HANDOFF.md) |

O detalhe público devolve apenas metadados das câmaras, ligação oficial e disponibilidade do leitor. As ligações diretas não fazem parte do catálogo público. A opção administrativa `publicPlaybackEnabled` é independente da validação para ML; ver [condições ambientais e revisão pública](PUBLIC_BEACH_DETAIL.md).

`GET /api/admin/beaches` aceita `query`, `status`, `page`, `pageSize` (máximo 100) e devolve `beaches` e `pagination`. A listagem de câmaras aceita pesquisa e estado de recolha; não tem paginação própria nesta versão.

## Localização administrativa das câmaras

Os objetos administrativos de câmara incluem `latitude`, `longitude`, `locationVerified` e `locationNotes`. `POST/PATCH` permitem editar estes campos: latitude entre -90 e 90, longitude entre -180 e 180, ambas em graus decimais WGS84. Um par incompleto ou confirmação sem coordenadas é recusado; para limpar, enviar ambas como `null` e `locationVerified: false`. O PATCH valida a combinação com os valores existentes. A auditoria da edição regista posição anterior/nova e o ator. Estes campos não são acrescentados à resposta pública de praia.

O mapa em `/admin/cameras/map` combina no servidor os registos e o catálogo de fontes e identifica a origem de cada ponto. Coordenadas do fornecedor ou da praia nunca são promovidas a confirmação física automaticamente.

## Exemplo público sem escrita

```powershell
Invoke-RestMethod http://localhost:3000/api/beaches/carcavelos/state
```

`carcavelos` existe depois do seed; numa base diferente, obter primeiro um slug da listagem.

## Report humano de desenvolvimento

```json
{
  "color": "yellow",
  "anonymousUserKey": "CHAVE_LOCAL_DE_ENSAIO",
  "confidence": 1,
  "evidence": "none",
  "location": { "latitude": 38.6796, "longitude": -9.3376 }
}
```

Enviar para `POST /api/beaches/carcavelos/reports` com `Content-Type: application/json` numa base de ensaio. Isto publica uma observação e modifica o estado. O servidor não deve aceitar do cliente a escolha de um papel privilegiado; distância é calculada a partir das coordenadas e o anonimato não confirma uma cor sozinho.

Para fotos, o formulário da aplicação demonstra o contrato multipart correto e respetivos limites. Nunca usar uma ligação assinada de vídeo como `frameUrl` de uma imagem permanente.
