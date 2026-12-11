# Documentação BeachFlag

Referência atual: revisão de **11 de dezembro de 2026**. Os guias descrevem o código; os relatórios datados documentam o que foi observado numa ocasião e não são inventários atuais de funcionalidades.

Consultar o [âmbito público: litoral e estuários](PUBLIC_BEACH_SCOPE.md) para perceber quais praias aparecem no site e quais ficam apenas na administração.

A [página pública da praia](PUBLIC_BEACH_DETAIL.md) reúne bandeira, câmaras e previsões do tempo e do mar; inclui o guia para autorizar um leitor público e as limitações dos dados.

A [informação oficial e ponte FLAG AI](OFFICIAL_BEACH_INFORMATION.md) explica os dados APA/IPMA/IH, a cobertura, a validade e a configuração opcional do outro projeto.

## Percursos

- **Novo colaborador:** [primeiro arranque Windows](COMECAR_WINDOWS.md) ou [instalação manual](SETUP.md) → [arquitetura](ARCHITECTURE.md) → [colaborar com JotaFan](COLABORAR_COM_JOTAFAN.md) → [contribuir](../CONTRIBUTING.md) → [demonstrar](MANUAL_TEST_PLAN.md).
- **Câmaras/ML:** [fontes e leitor](CAMERAS.md) → [rever associações, passo a passo](REVER_ASSOCIACOES.md) → [auditoria dos feeds e associações](CAMERA_AUDIT.md) → [cinco candidatas e revisão](ML_CAMERAS.md) → [contrato ML e tarefas](ML_HANDOFF.md) → [API](API.md).
- **Responsável pelo projeto:** [revisão](PROJECT_AUDIT.md) → [problemas abertos](OPEN_ISSUES.md) → [prioridades](ROADMAP_REMAINING.md) → [operação](OPERATIONS.md).

## Histórico

- [Auditoria de julho](archive/2026-07-14-project-audit.md).
- [Revisão de novembro](REVISAO_2026-11-16.md).
- [Relatório de 8 de dezembro](RELATORIO_2026-12-08.md).

As primeiras migrations têm nomes genéricos (`test`, `test2`). São parte do histórico aplicado: não renomear, apagar ou reescrever para fins de limpeza.

## Manter os guias

Uma alteração de configuração deve atualizar `SETUP.md`/`.env.example`; uma alteração de publicação ML deve atualizar `ML_HANDOFF.md` e `API.md`; uma limitação resolvida deve sair de `OPEN_ISSUES.md`. Mantém resultados de uma execução na revisão datada, evitando contagens de testes dispersas nos guias.
