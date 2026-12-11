# Praias visíveis no site público

Desde 11/12/2026, a consulta pública mostra apenas praias **ativas** classificadas como **costeiras** ou **de transição/estuário**. A inclusão de estuários foi confirmada pelo proprietário. Praias interiores/fluviais e por classificar continuam na base e na administração.

## Classificação e dados existentes

A classificação vem de `categoria_agua_balnear` da [camada oficial de praias APA/SNIAmb](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0). As categorias são costeira (1), interior (2) e transição (3), coerentes com a [classificação publicada pela APA](https://apambiente.pt/sites/default/files/_SNIAMB_Agua/DRH/MonitorizacaoAvaliacao/AguasBalneares/Class_AB_2011_2023_Continente.pdf).

Na base local do proprietário:

| Categoria | Registos | Consulta pública |
| --- | ---: | --- |
| Costeira | 575 | Visível, se ativa |
| Estuário / transição | 32 | Visível, se ativa |
| Interior / fluvial | 159 | Oculta |
| Por classificar | 0 | Oculta |
| Total | 766 | 607 visíveis |

As 575 costeiras incluem os cinco registos de demonstração já existentes, identificados pelos respetivos slugs e coordenadas locais documentadas. A migração cruza os restantes 761 códigos oficiais com a consulta APA de 11/12. Códigos não reconhecidos ficam por classificar, sem inferência pelo nome ou distância ao mar.

Nenhuma praia, report, fotografia, câmara ou histórico foi apagado para aplicar o filtro. O campo `isActive` das praias interiores não foi alterado: a categoria controla a publicação independentemente do estado administrativo. Cabril, por exemplo, permanece guardada como interior.

## Onde se aplica

- Lista, pesquisa e mapa públicos usam o mesmo conjunto filtrado por `PUBLIC_BEACH_WHERE`.
- Detalhe público e API de detalhe/estado/reports não permitem contornar o filtro por ID ou slug. Uma praia fora do âmbito retorna 404.
- Administração mantém todas as categorias e pode gerir histórico, reports e correções internas.
- Importação e sugestões automáticas de câmaras usam apenas praias elegíveis para a consulta pública. Os registos históricos de câmaras continuam guardados.

## Rever uma categoria

Abrir **Administração → Praias**, pesquisar a praia e escolher **Abrir**. O campo **Categoria da praia** permite selecionar Costeira, Estuário / transição, Interior / fluvial ou Por classificar. Guardar mantém o registo da alteração na auditoria administrativa. Só escolher uma categoria após verificar a fonte oficial; uma praia interior não se torna costeira por mudar o nome.

Uma praia nova começa **Por classificar** e não aparece publicamente até ser classificada como costeira/estuário e estar ativa. A importação APA passa a guardar a categoria em novas importações e atualiza os dados oficiais nas repetições; uma correção manual dessa categoria pode ser substituída numa nova importação, tal como os restantes dados de catálogo.

## Aplicar noutra instalação existente

Parar a app e executar:

```powershell
pnpm prisma:generate
pnpm exec prisma migrate deploy
```

A migração `20261211110000_beach_water_category` acrescenta a categoria, classifica os códigos conhecidos e preserva os registos. Para atualizar o catálogo a partir da APA, usar `pnpm beaches:import` para simular e `pnpm beaches:import --apply` para guardar. Reiniciar depois a app.
