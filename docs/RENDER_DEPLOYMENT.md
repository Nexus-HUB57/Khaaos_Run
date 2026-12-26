# Deploy do Render: automático após CI e manual

Este runbook descreve os workflows versionados. Ele não confirma o estado atual de um serviço ou de credenciais; não coloque valores de secrets neste documento.

## Staging automático após CI

O workflow [`deploy-feature-staging.yml`](../.github/workflows/deploy-feature-staging.yml) escuta a conclusão do workflow [`ci.yml`](../.github/workflows/ci.yml). Ele só tenta deploy quando a execução de CI terminou com sucesso, foi um `push` do próprio repositório para `main` ou `feat/**`, o workflow de origem é o `ci.yml` canônico e a variável `RENDER_DEPLOY_ENABLED` vale `true`. O workflow valida o SHA completo testado e, para `feat/**`, exige que o `ci.yml` da branch corresponda ao workflow confiável do branch padrão.

O deploy usa o Deploy Hook do Render com `ref=<SHA testado>`; não usa artifacts nem faz checkout do commit da execução CI. Aguarda até 10 minutos por `GET /healthz.json` retornar HTTP 200 com `status: "ok"` e o SHA exato. Esse gate identifica a versão, mas **não** testa PostgreSQL ou Redis. A resposta 2xx do hook indica apenas que o Render aceitou o pedido.

O Blueprint [`render.yaml`](../render.yaml) mantém o Auto-Deploy do Render desligado. Assim, o hook controlado pelo workflow é a autoridade para esse caminho; não habilite um segundo mecanismo de deploy automático sem rever a concorrência.

## Deploy manual

O workflow [`deploy.yml`](../.github/workflows/deploy.yml), chamado **Deploy**, é acionado somente por `workflow_dispatch` e oferece `environment=staging|production`, região e opção rolling. Ele faz seu próprio build/publicação de imagens e **não depende do resultado de uma execução CI**. Antes de despachar, confirme manualmente que o CI do mesmo SHA está verde e que o ref selecionado é o pretendido.

- **Staging:** após publicar a imagem, o workflow chama a API do Render para o serviço configurado nele usando o secret `API_KEY_RENDER`. Em seguida, consulta `/readyz` por até 10 tentativas e exige `ready: true`, PostgreSQL `ok` e Redis `ok`. A API do Render aceitar o deploy não substitui essa verificação.
- **Production:** exige os arquivos de configuração verificados no próprio workflow e usa os secrets do ambiente `production` para os hosts regionais. O health gate atual consulta `/healthz` e exige HTTP 200 por região; não é o mesmo teste detalhado de dependências executado em staging.

Não interprete o fluxo manual como uma continuação automática do CI. Em caso de health gate malsucedido, pare novas promoções, consulte logs/estado do provedor e siga o procedimento de rollback aprovado para o serviço; estes workflows não executam rollback automático.

## Health checks: o que cada um prova

- `GET /healthz.json`: resposta estática gerada no build, com estado e fingerprint de commit. O caminho automático exige que o commit observado corresponda ao SHA que passou no CI. Não verifica dependências.
- `GET /readyz`: readiness dinâmica. O deploy manual de staging exige Postgres e Redis saudáveis. O Blueprint também configura `/readyz` como health check do serviço Render.
- `GET /healthz`: probe usada pelo workflow manual de production; no workflow atual, o gate é apenas HTTP 200.

Portanto, aceitação do hook/API, fingerprint de versão e readiness são sinais distintos. Confirme todos os sinais exigidos pelo caminho utilizado; não use o sucesso de um deles como substituto dos demais.

## Preparação de staging e migrations

Para configurar a conexão do banco/key-value, o workflow **Configure Render Staging Database** (`configure-staging-database.yml`) é manual e exige `confirm_staging=true`, os IDs permitidos nos inputs e uma das branches aceitas pelo próprio workflow. Ele usa o secret `API_KEY_RENDER`; não imprima conexões ou valores de secrets. Use-o somente em uma operação deliberada de staging. Se a operação habilitar `RUN_DB_MIGRATIONS`, acompanhe o deploy/migration resultante, confirme a conclusão nos logs e depois restaure `RUN_DB_MIGRATIONS=false` conforme o procedimento operacional. Evite iniciar um segundo deploy enquanto houver um em andamento e não use `db:push`.

Mantenha segredos de runtime, como `DATABASE_URL`, `SESSION_SECRET`, `WS_TOKEN_SECRET`, `REPL_ID`, `PUBLIC_ORIGIN` e `REDIS_URL`, no ambiente do serviço Render, não no repositório ou nos logs. `SESSION_SECRET` e `WS_TOKEN_SECRET` devem ser fortes, independentes e ter pelo menos 32 bytes. Confirme a presença e validade das variáveis diretamente no ambiente protegido antes de deploy.

## Secrets e variáveis do GitHub Actions

Configure nomes e valores nas áreas de **Settings → Secrets and variables → Actions** ou no ambiente protegido correspondente. Nunca registre os valores no runbook, em logs ou em mensagens.

| Caminho | Configuração necessária |
| --- | --- |
| Staging automático após CI | Repository variable `RENDER_DEPLOY_ENABLED=true`; repository variable `RENDER_SERVICE_URL` com a origem HTTPS pública; secret do ambiente `staging` `RENDER_DEPLOY_HOOK_URL` (preferido). O workflow também aceita o secret legado `RENDER_DEPLOY_HOOK`. |
| Staging manual / configuração do banco | Secret `API_KEY_RENDER` para chamadas à API do Render. O workflow manual de deploy usa o ambiente `staging`; o workflow de configuração do banco também requer esse secret. |
| Production manual | No ambiente `production`: `DOCKER_HOST_sa1`, `DOCKER_HOST_na1`, `DOCKER_HOST_eu1`, `DATABASE_URL_sa1`, `DATABASE_URL_na1`, `DATABASE_URL_eu1`, `EOS_PRODUCT_ID`, `EOS_SANDBOX_ID`, `EOS_DEPLOYMENT_ID` e `JWT_SECRET`, conforme os nomes lidos pelo workflow. |

`RENDER_SERVICE_URL` é usado para consultar `/healthz.json`; o Deploy Hook é um segredo e não deve ser compartilhado. O `GITHUB_TOKEN` usado para operações internas do GitHub é fornecido pelo Actions. O `API_KEY_RENDER` não é necessário para o caminho automático via Deploy Hook.

## Gate de login antes de produção

Não presuma que o login Replit/OIDC é suportado em um domínio Render. Antes de liberar tráfego real, valide com o provedor o callback `https://<host-render>/api/callback` e o post-logout URI, e teste login, callback, logout e cookie Secure atrás do proxy. Se o issuer recusar o domínio, não contorne a validação de redirect; planeje uma migração explícita para um provedor compatível. Consulte também [análise de compatibilidade e plano de verificação](REPLIT_AUTH_RENDER_COMPATIBILITY.md).

## Referências

- [Render Postgres: criar e conectar](https://render.com/docs/postgresql-creating-connecting)
- [Render API: recuperar conexão do Postgres](https://api-docs.render.com/reference/retrieve-postgres-connection-info)
- [Render API: recuperar conexão do Key Value](https://api-docs.render.com/reference/retrieve-key-value-connection-info)
- [Render API: adicionar ou atualizar variável de ambiente](https://api-docs.render.com/reference/update-env-var)
- [Render Deploy Hooks](https://render.com/docs/deploy-hooks)
- [Blueprint YAML Reference](https://render.com/docs/blueprint-spec)
- [Replit Auth](https://docs.replit.com/features/auth-and-identity/authentication) e [Custom Domains](https://docs.replit.com/features/publishing/custom-domains) do Replit
