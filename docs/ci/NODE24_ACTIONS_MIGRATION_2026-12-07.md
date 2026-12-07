# Migração das GitHub Actions para Node 24

- **Data:** 7 de dezembro de 2026.
- **Repositório:** `Nexus-HUB57/Khaaos_Run`.
- **Branch de trabalho:** `chore/heap-profile-node24-actions`.

## Alteração

Foram atualizadas as referências `actions/checkout@v4` → `actions/checkout@v7` e `actions/setup-node@v4` → `actions/setup-node@v7` em **47 arquivos** sob `.github`, totalizando **91** referências de checkout e **30** de setup-node. A contagem inclui workflows escritos como YAML e arquivos JSON válidos como YAML; ambos executam ações. A busca final não encontrou referências antigas.

As releases oficiais consultadas apontam `checkout` **v7.0.1** e `setup-node` **v7.2.0** como releases mais recentes das respectivas séries v7. Os manifests dessas duas versões declaram `runs.using: node24`.[2] [3] [4] [5] O runtime Node da action é separado da versão do Node instalada para o projeto: valores existentes como `node-version: 20` permanecem intencionais e não foram alterados.

O GitHub informa que os runners passaram a usar Node 24 por padrão em **16 de junho de 2026** e que Node 20 foi removido em **23 de setembro de 2026**.[1] Isso torna a atualização necessária para versões de action que já declaram Node 24, não uma troca da versão de Node do jogo/aplicação.

## Compatibilidade e segurança

`checkout@v7` bloqueia por padrão o checkout de código de PR de fork quando a execução usa `pull_request_target` ou `workflow_run`; a opção `allow-unsafe-pr-checkout` é explicitamente necessária para remover esse bloqueio e tem risco de segurança documentado.[4] A auditoria do repositório encontrou um workflow `workflow_run` (`.github/workflows/deploy-feature-staging.yml`), mas ele não executa checkout nem baixa artefatos do run de origem. Não foi encontrado `pull_request_target`. Portanto, a migração não exige habilitar checkout inseguro.

A busca em `.github/workflows` também não encontrou `registry-url`, `NODE_AUTH_TOKEN`, `mirror-token` ou configuração `mirror` a revisar para setup-node v7. A versão instalada para compilar/testar continua sendo a definida em cada job.

A API de runners deste repositório retornou `total_count: 0`; não há runner self-hosted listado no escopo do repositório para inspecionar. Isso não prova ausência de runners organizacionais ou externos não visíveis pela credencial. O aviso oficial indica incompatibilidade do Node 24 com macOS 13.4 e versões anteriores e ausência de suporte oficial a ARM32; o runner v2.328.0 documentado pelo GitHub suporta Node 24.[1] Se houver runners compartilhados, validar versão do runner, sistema operacional e arquitetura antes de usá-los com essas actions.

## Verificações

- Referências antigas de checkout/setup-node em `.github`: **0**.
- Referências novas em `.github`: **91** `checkout@v7` e **30** `setup-node@v7`.
- Fluxos de checkout de fork sob `pull_request_target`/`workflow_run`: nenhum encontrado; o único `workflow_run` não faz checkout.
- O CI do Pull Request é a validação final de execução; os checks remotos devem ser revisados antes de merge. Esta branch não foi mesclada.

## Referências

[1]: https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/ "Deprecation of Node 20 on GitHub Actions runners"
[2]: https://github.com/actions/checkout/releases/tag/v7.0.1 "actions/checkout v7.0.1"
[3]: https://github.com/actions/setup-node/releases/tag/v7.2.0 "actions/setup-node v7.2.0"
[4]: https://raw.githubusercontent.com/actions/checkout/v7/action.yml "Manifesto oficial de actions/checkout v7"
[5]: https://raw.githubusercontent.com/actions/setup-node/v7/action.yml "Manifesto oficial de actions/setup-node v7"
