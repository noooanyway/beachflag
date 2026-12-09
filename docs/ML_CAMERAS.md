# Câmaras candidatas para o primeiro ensaio de visão

Seleção de trabalho de 9/12/2026, acessível em `/admin/cameras/ml-preparation`. Não é um dataset autorizado nem uma lista de bandeiras detetáveis. A instalação local tem estas fontes associadas; um clone novo precisa de importar praias/fontes ou fazer a associação manual.

| Candidata e fonte | Diagnóstico às 19:36 UTC | Próxima revisão humana |
| --- | --- | --- |
| [Buarcos — Tamargueira](https://beachcam.meo.pt/livecams/figueira-da-foz-tamargueira/) | Playlist HLS reconhecida, HTTP 200, sem ENDLIST | Localizar mastro e confirmar se o enquadramento varia |
| [Buarcos — Estática](https://beachcam.meo.pt/livecams/figueiradafozbuarcosestatica/) | Inconclusivo no adaptador | Abrir fornecedor de dia; confirmar acesso e se é fixa; substituir se não for útil |
| [Matosinhos HD](https://www.surftotal.com/camaras-report/grande-porto-douro-litoral/matosinhos-hd) | Playlist HLS reconhecida, HTTP 200, sem ENDLIST | Confirmar praia/mastro e tamanho útil da bandeira |
| [Carcavelos](https://beachcam.meo.pt/livecams/praia-de-carcavelos/) | Playlist HLS reconhecida, HTTP 200, sem ENDLIST | Confirmar se a distância permite distinguir cores |
| [Nazaré HD](https://www.surftotal.com/camaras-report/nazare/nazare-hd) | Playlist HLS reconhecida, HTTP 200, sem ENDLIST | Confirmar praia central e não confundir com Praia Norte |

A consulta foi feita a páginas e playlists, sem guardar vídeo ou frames. Nenhum destes resultados comprova hora real de captação, imagem a mudar, visibilidade de bandeira ou autorização de análise. Visibilidade e utilização mantêm-se `unknown`. A verificação de dia e a confirmação de autorização ficam pendentes; não há evidência suficiente para preencher uma ROI real ou aprovar recolha automática.

## Sessão de revisão com o colega

1. Abrir cada câmara no painel e no fornecedor, de dia. Registar data, operador e se é fixa/rotativa.
2. Confirmar praia e mastro. Se a bandeira for demasiado pequena, ficar fora da imagem ou não existir na época, registar isso; não inventar uma cor. Trocar a fonte se necessário.
3. Obter/confirmar autorização para recolha, análise e partilha com o colaborador. Registar responsável, referência e limites nas notas; só então atualizar o estado de utilização.
4. Carregar uma amostra autorizada. Marcar utilidade e cor humana no histórico. Não publicar labels de treino na API de observações ML.
5. Medir a ROI normalizada conforme [ML_HANDOFF.md](ML_HANDOFF.md), referenciar a amostra e guardar a metadata. Rever por zoom/enquadramento.
6. Repetir em diferentes horas, luminosidades e dias. Separar teste por câmara/dia; manter casos difíceis e abstenções.

## Registo mínimo por amostra

Guardar um manifesto **privado**, junto das imagens autorizadas: `sampleId`, origem/identificador da câmara, hash da imagem, hora de captação (ou explicitamente desconhecida), hora de recolha, autorização/referência, dimensões, ROI e sua unidade, cor humana, utilidade, anotador e divisão treino/validação/teste. Não colocar imagens, tokens ou contactos privados no Git. Não usar hora de upload como prova de hora de captação.

Critério para passar ao ensaio offline: pelo menos três fontes úteis com autorização registada, amostras legíveis e revistas, ROI medida e uma divisão de avaliação independente. Até lá, usar `pnpm ml:demo` e fixtures sintéticas. Nenhum modelo real foi treinado ou ligado neste trabalho.
