# Auditoria do agente — 11 de dezembro de 2026

## Escopo e método

- Acesso: API GitHub sobre o repositório público; sem secrets, sem banco de produto, sem infraestrutura Epic/Stripe.
- Snapshot: `main` `4d1c340a9459e2ba846d5d57803833703bc5def6` (merge do PR #474, 10/12/2026 16:43 UTC).
- Base documental: `DEVELOPMENT_GATE_AUDIT_2026-12-10.md`, `ROADMAP_KHAAOS_RUN_DEVS_PHD_2026-12.md`, `ANALISE_EXECUTIVA_2910`, `FASE72_VIAGEM_HABITADA.md`, `FASE73_ROTA_TREM_ESTRUTURAS_ALTAS.md`.
- Verificação local: clone shallow + execução real das ferramentas afetadas pela contribuição (Node v24.23.0; guards e suítes com zero dependências externas).

## Estado observado no snapshot

- 53 workflows `.yml`/`.yaml` em `.github/workflows`, além de 1 arquivo sem extensão (`Auto Merge PR 48`) — o mesmo arquivo avultado na contagem histórica de 39/54 workflows.
- PRs abertos: #479 (realtime · resume replay e client chunking), #473 (trem do Zu nos 4 mundos), #480 (docs · colaboradores).
- Atividade recente concentra-se na rota do trem (F73), comboio (#472) e música por mundo (#474) — convergindo com a FASE72/73.

## Correção nº 1 do gate 2026-12-10 — verificada RESOLVIDA

O gate de 10/12 exigia corrigir `UI5_VERSION` → `UE5_VERSION` no workflow do servidor dedicado. Verificação desta auditoria:

- O arquivo `.github/workflows/ue5-server-build.yml` em `main` usa `UE5_VERSION` consistentemente nos passos de validação `.uproject`, cache da engine, clone do source e build.
- A busca por `UI5_VERSION` no repositório retorna apenas menções documentais (o próprio documento do gate).
- Commit da correção: `9abfbe5ca3759730c39e412c7f41794d7ea26d9b` — "ci: fix UE5 server version variable and add gate audit" (10/12/2026 12:51 UTC).

## Defesa contra regressão da classe do defeito (contribuição desta auditoria)

A classe do defeito — referência `${{ env.X }}` que não resolve no escopo — era detectável apenas por revisão manual. Foi adicionado um guard determinístico:

- `scripts/ci/validate-workflow-env.mjs`: varre os workflows e exige que toda referência `${{ env.NOME }}` resolva na hierarquia de escopo do GitHub Actions (env de workflow → env do job → env do step). Cobre YAML por indentação e workflows escritos como JSON (JSON é YAML válido — caso de `01-ci-cpp.yml`). Zero dependências, apenas builtins de node. Auto-teste embutido (`--selftest`).
- `npm run verify:workflows` e integração ao `verify:all` (check "Workflows · referências env resolvíveis").
- `tests/official/workflow-env-refs.test.js`: 6 testes `node:test` oficializando o contrato (typo detectado com linha/escopo, vazamento de job/step bloqueado, JSON com escopo estrutural, integridade do diretório real).

### Evidência executada nesta sessão

| Verificação | Resultado |
|---|---|
| `node scripts/ci/validate-workflow-env.mjs --selftest` | 12/12 fixtures |
| Varredura real `.github/workflows` | 53 workflows, 50 refs, 0 não resolvidas (main íntegro) |
| Controle negativo (reintroduzindo `UI5_VERSION` via sed) | 7 refs detectadas (linhas 74, 75, 92, 94, 101, 119, 121 de `ue5-server-build.yml`), exit 1, escopo correto "step em job build-server" |
| `node scripts/guard-test-runner.mjs` | manifesto íntegro com o novo teste |
| `node --test tests/official/workflow-env-refs.test.js` | 6/6 aprovados |

## Pendências do gate 2026-12-10 — estado inalterado

Os demais itens permanecem bloqueados por ambiente e não foram promovidos por esta auditoria: runner UE5.8 licenciado (labels `self-hosted`, `linux`, `ue5.8`, `x64`), pacote oficial do EAC e `setup_eac_sdk.sh`, chamadas reais de registro/validação do EAC, mapa `Menu_Khaaos` (aviso UE1031), cook duplicado do servidor no mesmo runner, replay fixo em GPU física e matriz low-end. Nenhum desses gates tem evidência nova nesta sessão e nenhum deve ser declarado aceito.

## Limites

- `npm ci` completo, suítes PostgreSQL/Redis, build UE5, Automation, cook e medições gráficas não foram executados nesta sessão — os números de teste citados na documentação do projeto não foram re-executados aqui além das ferramentas do guard.
- O parser YAML do guard é por indentação e não suporta âncoras/aliases; nenhum dos 53 workflows analisados os utiliza em 11/12/2026. Workflows em formato JSON são analisados por varredura estrutural.
