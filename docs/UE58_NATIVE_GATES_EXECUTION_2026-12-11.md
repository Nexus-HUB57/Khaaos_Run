# UE5.8/GPU — execução dos gates nativos (2026-12-11)

## Resultado executivo

A branch implementa gates fail-closed para diferenciar proxy de execução nativa. Os checks engine-less e de runtime foram executados neste sandbox; o Editor UE5.8 licenciado e a GPU NVIDIA não foram executados porque não estão disponíveis neste ambiente.

| Gate | Resultado | Evidência |
|---|---|---|
| Preflight estrutural UE5.8 | PASS | `0 errors`, 2 warnings esperados (`UE1031`, `UE1040`) |
| Testes Python | PASS | `60/60` |
| Selftests EAC | PASS | resolver, smoke e unblock |
| Runtime game-runtime | PASS | `1778 testes`, `1765 pass`, `13 skipped`, `0 fail` |
| Build web | PASS | `npm run build` |
| Auditoria de fidelidade | PASS | `94 OK / 0 falhas` |
| Stress proxy cinco mundos | PASS | executado sem `--run-engine` |
| Stress nativo UE5.8 | BLOCKED_NO_ENGINE | `UnrealEditor-Cmd` ausente; modo explícito retorna exit não-zero |
| GPU NVIDIA nativa | BLOCKED_NO_GPU | `nvidia-smi` ausente; Vulkan disponível somente via `llvmpipe` |

## Alterações implementadas

- `ue58_gpu_diagnostic.py` agora emite o schema `khaaos.ue58.gpu-runner-diagnostic/v2`, com `status`, blockers, VRAM mínima configurável, Vulkan, memória disponível e marcação explícita de que segredos não foram inspecionados.
- `ue58_all_world_stress.mjs` não trata mais uma execução nativa solicitada sem Editor/comando como sucesso. O modo `--run-engine` retorna `BLOCKED_NO_ENGINE` ou `BLOCKED_NOT_CONFIGURED` e falha o processo.
- O job hospedado de stress em `ue58-release-cd.yml` executa somente o proxy; cook, AutomationTest e captura real permanecem nos jobs self-hosted com labels UE5.8/GPU.
- `bootstrap_ue58_runner.sh` deixou de colocar o PAT Epic na URL do `git clone`; usa `GIT_ASKPASS` temporário.
- `finish_ue58_runner.sh` valida os labels configurados em `RUNNER_LABELS_REQUIRED`, em vez de apenas imprimir essa configuração.
- Foram adicionados testes determinísticos para `BLOCKED_NO_ENGINE`, `BLOCKED_NO_GPU` e `PASS` usando probes simuladas, sem depender de hardware.
- `ue58_native_smoke.mjs` agora é executado depois do `BuildCookRun`: exige artefato cookado, `EngineAssociation=5.8`, `UnrealEditor-Cmd` e o marcador de conclusão do AutomationTest; ausência de engine retorna `BLOCKED_NO_ENGINE` com exit 2.
- `ue58_fixed_replay.mjs` agora falha com `FAILED_ACCEPTANCE` quando o processo UE5 termina zero, mas as métricas Lumen/Nanite/Game/Render/GPU não satisfazem os limites reais.

## O que ainda exige ação externa

Para obter um `PASS` nativo é necessário executar o diagnóstico em host x86_64 autorizado com UE5.8 licenciado, `UnrealEditor-Cmd`, driver NVIDIA funcional, pelo menos 8192 MiB de VRAM, Vulkan real e Blender 4.x. Em seguida, o workflow GPU deve executar cook, validação de materiais no Editor, AutomationTest dos cinco mundos e replay com métricas Game/Render/GPU. Nenhuma dessas etapas foi falsamente marcada como concluída neste sandbox.
