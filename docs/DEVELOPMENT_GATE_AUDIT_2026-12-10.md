# Auditoria dos gates de desenvolvimento — 10 de dezembro de 2026

## Veredito executivo

A Fase 0 está aprovada para o runtime JavaScript e para os contratos engine-less. O preflight estrutural do projeto UE5.8 também está aprovado, com dois avisos conhecidos. O build real, o cook, o servidor dedicado, o EAC operacional e a medição gráfica low-end continuam bloqueados pelo ambiente.

A sandbox não possui Unreal Engine 5.8, `UnrealEditor-Cmd`, `RunUAT.sh` ou GPU NVIDIA detectável. Por isso, nenhum resultado de CPU simulada, replay dry-run ou configuração de EAC foi promovido a aceite de hardware, engine ou segurança.

## Evidência executada

A suíte correta foi executada em `game-runtime` com `npm test`. O resultado foi 1.591 testes, 1.578 aprovados, zero falhas e 13 skips. O build web com `npm run build` passou em 5,07 segundos e gerou os artefatos Vite. O bundle principal continua acima do aviso padrão de 500 kB após minificação.

A cobertura foi executada com `npm run coverage` dentro de `game-runtime`. O resultado atual foi:

| Métrica | Cobertos | Total | Percentual |
|---|---:|---:|---:|
| Linhas | 36.761 | 43.333 | 84,83% |
| Branches | 9.958 | 11.855 | 83,99% |
| Funções | 1.629 | 1.822 | 89,40% |

A auditoria de fidelidade dos mundos passou com 94 verificações aprovadas e zero falhas. Ela confirmou os cinco mundos canônicos, hazards, schedules, paletas, perfis acústicos, âncoras e determinismo do runtime.

O preflight `node scripts/build/ue58_preflight.mjs Unreal/KhaaosRun` passou com zero erros. Ele validou EngineAssociation 5.8, três módulos, três targets, 304 headers, 310 arquivos C++ e 2.789 includes de projeto. Os dois avisos foram a ausência do mapa `.umap` de `Menu_Khaaos` e a ausência dos binários oficiais do EAC SDK.

O self-test `node scripts/build/ue58_eac_unblock_selftest.mjs` passou nos seis casos offline. Ele valida o contrato de diagnóstico, mocks de API, sonda GHCR e estados de blocker. Ele não inicializa o SDK EAC nem autentica uma sessão real.

O executor de replay fixo foi executado em dry-run. O resultado foi `skipped_no_engine`. A variante com métricas simuladas produziu Game Thread p95 de 7,1 ms, Render Thread p95 de 7,6 ms e GPU p95 sintético de 12,8 ms. Esses valores são apenas teste do parser e do contrato de aceitação.

## Resultado por gate

| Gate | Estado | Evidência | Bloqueio ou próximo passo |
|---|---|---|---|
| P0 — baseline e contratos | Aprovado localmente | Testes, build, cobertura, fidelidade e preflight | Manter evidência versionada e classificar skips |
| P1 — build UE5.8 e vertical slice | Parcial | Estrutura UE5.8, targets e includes aprovados | Runner licenciado, Editor, cook, assets binários, servidor e screenshots reais |
| P2 — low-end e frame time | Parcial | Manifesto do replay e parser aprovados; stress histórico do runtime | Dispositivos reais, GPU, VRAM, memória, bateria, Game/Render/GPU p95 |
| P3 — segurança, anti-cheat e operação | Parcial | Anti-cheat server-side do runtime e self-test EAC 6/6 | SDK EAC, build UE, sessão real, callbacks, registro e validação de clientes |
| P4 — economia e pagamentos | Parcial | Testes locais de ledger, saldo, idempotência e recompensas | Sandbox de pagamento, chargeback, reconciliação, compliance e auditoria |
| P5 — temporadas e social | Não aprovado | Há contratos e testes parciais no runtime | Moderação, privacidade, bloqueio, denúncia, consentimento e operação controlada |
| P6 — soft launch e cross-platform | Bloqueado | Nenhuma medição de coorte foi executada nesta sandbox | Ambiente staging, crash reporting, suporte, analytics, custo e matriz de plataformas |
| P7 — escala e creator economy | Bloqueado | Existem planos e workflows, sem teste de capacidade real | Isolamento de conteúdo, moderação, direitos, SLA, custo e recuperação multi-região |

## Arquitetura do servidor dedicado

O repositório contém `KhaaosRunServer.Target.cs`, configuração de produção, Dockerfile, workflow de build e um smoke test que inicia o binário cookado. O preflight confirma que o target está declarado e que a estrutura de includes é consistente.

O gate operacional não passou porque a sandbox não contém `Build.sh`, `RunUAT.sh` nem o binário `KhaaosRunServer`. Ainda não foi possível compilar, cozinhar, empacotar, iniciar ou observar o servidor dedicado em UE5.8.

Foi encontrado um defeito no workflow `.github/workflows/ue5-server-build.yml`: a variável declarada é `UE5_VERSION`, mas os passos de validação, cache e clone usam `UI5_VERSION`. A expressão vazia pode gerar uma branch de engine inválida, cache incorreto e diagnóstico enganoso. Esse defeito deve ser corrigido antes de usar esse workflow como evidência de build.

O workflow também depende de acesso ao repositório privado da Epic Games e de um runner com recursos altos. Essa dependência precisa ser demonstrada no ambiente homologado com credenciais configuradas, sem colocar tokens no repositório ou nos logs.

## Anti-cheat EAC

A camada `KhaaosEAC` possui detecção condicional de SDK, definição `KHAAOS_EAC_SDK=0/1`, caminhos de bibliotecas para Linux e Windows e integração de inicialização do cliente e servidor quando o SDK está presente. O preflight confirmou o contrato estrutural e registrou o aviso `UE1040` porque os binários oficiais não estão disponíveis.

A implementação C++ inicializa `eac_server::start` e `eac_client::start` somente no bloco compilado com `KHAAOS_EAC_SDK=1`. Entretanto, `RegisterClient`, `UnregisterClient`, `ValidateSession`, `StartAntiCheat` e `RegisterMessageHandler` ainda contêm caminhos locais e comentários de integração em vez de chamadas reais completas do SDK. `ValidateSession` depende de `bIsValidated` e da contagem local de violações. Portanto, a integração EAC não pode ser declarada operacional. O log agora identifica somente `EAC SDK: Initialized` e marca a atestação do cliente como não verificada.

O critério de saída exige pacote oficial válido, build UE com `KHAAOS_EAC_SDK=1`, inicialização real, registro de cliente, validação de sessão, callback de violação, kick, shutdown e evidência de atestação emitida somente após validação real. A linha antiga `EAC Status: Active` comprova no máximo inicialização e não passa mais no smoke estrito. O smoke exige `EAC SDK: Initialized` junto de `EAC Client Attestation: Verified`; a integração atual não emite o segundo marcador, então o resultado correto continua NO-GO até integrar o SDK/API oficial.

## Plano de desempenho low-end

O contrato do replay fixo está bem definido: cinco mundos, 60 operadores por mundo, 600 segundos, perfil Medium, Lumen, Nanite, Virtual Shadow Maps, TAAU, CSV, Insights, GPU Visualizer e limites de p95. O executor também diferencia `skipped_no_engine`, `not_configured`, execução real e métricas simuladas.

O plano low-end ainda não está validado. A medição exigida deve usar dispositivos identificados ou runners com GPU física. Cada execução precisa registrar CPU, GPU, RAM, VRAM, resolução, preset, sistema, temperatura, duração, população, seed, versão do commit e artefatos de Stat Unit, Insights e CSV.

Os alvos de 30/60 FPS, 900 MB ou 1 GB de RAM e p95 abaixo de 16,67 ms permanecem hipóteses de teste. O stress engine-less anterior mede o tick autoritativo do runtime. Ele não mede renderização, VRAM, Lumen, Nanite, shader hitch ou bateria.

## Correções necessárias antes do próximo gate

1. Corrigir `UI5_VERSION` para `UE5_VERSION` no workflow do servidor dedicado.
2. Provisionar runner UE5.8 licenciado com labels `self-hosted`, `linux`, `ue5.8` e `x64`.
3. Disponibilizar o pacote oficial EAC e validar seu layout com `scripts/build/setup_eac_sdk.sh`.
4. Completar as chamadas reais de registro e validação do EAC antes de ativar `bRequireAntiCheat=True` em produção.
5. Importar ou definir o mapa `Menu_Khaaos` para remover o aviso UE1031.
6. Compilar e cozinhar o servidor duas vezes no mesmo runner, publicando logs e hashes.
7. Executar o replay fixo em GPU física e publicar p50, p95, p99, memória, VRAM, hitch e draw calls.
8. Repetir o plano em uma matriz low-end e registrar a decisão de suporte por dispositivo.

## Conclusão de aceite

O repositório está pronto para avançar na preparação do runner e na correção dos blockers de infraestrutura. Ele ainda não está pronto para declarar build UE5.8, servidor dedicado, EAC ou desempenho gráfico low-end como aceitos em produção.
