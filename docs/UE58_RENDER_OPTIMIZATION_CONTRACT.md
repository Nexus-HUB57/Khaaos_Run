# Contrato de otimização de renderização UE5.8

**Versão:** `UE58_RENDER_CONTRACT-v1`  
**Projeto:** Khaaos Run  
**Estado:** configurado e auditado engine-less; aceite gráfico nativo ainda depende de runner UE5.8 + NVIDIA.

## Objetivo

Fixar um ponto de comparação reproduzível para Lumen, Nanite e Virtual Shadow Maps (VSM), sem modificar assets ou declarar FPS/GPU sem execução do Editor. O contrato é aplicado por `Config/DefaultEngine.ini` e pelo perfil desktop `KhaaosWindowsMedium` em `Config/DefaultDeviceProfiles.ini`.

O perfil mantém resolução de tela em 100% e qualidade de escalabilidade 3. O orçamento de Lumen é qualidade 2 para iluminação indireta e reflexos, com screen traces habilitado. O VSM usa cache habilitado e pool explícito de 4096 páginas físicas. Nanite permanece habilitado no projeto com limite explícito de 1 pixel por aresta para o replay.

## Auditoria determinística

Executar:

```bash
python3 scripts/build/audit_ue58_render_config.py --self-test
python3 scripts/build/audit_ue58_render_config.py Unreal/KhaaosRun
```

A auditoria verifica a presença e os valores do renderer, de `[SystemSettings]` e do perfil `KhaaosWindowsMedium`. Ela falha fechado para perfil ausente, CVar ausente ou orçamento VSM/Lumen fora da faixa contratada. Não verifica se uma versão licenciada do Unreal aceitou cada CVar em runtime.

## Medição antes/depois

O replay `scripts/performance/ue58-fixed-replay.json` permanece fixo: cinco mundos, seed fixa, 600 segundos e 60 operadores por mundo. A comparação nativa deve ser executada com o mesmo cook, resolução, seed, driver e hardware, primeiro com o baseline (`pre-UE58_RENDER_CONTRACT-v1`) e depois com o contrato aplicado (`UE58_RENDER_CONTRACT-v1`).

O sucesso exige todos os limites existentes do replay: Server Tick p95 ≤ 33,33 ms, Game Thread p95 ≤ 8,33 ms, Render Thread p95 ≤ 8,33 ms, Client Render p95 ≤ 16,67 ms, GPU p95 ≤ 16,67 ms, Lumen GPU p95 ≤ 8,33 ms, crescimento máximo de memória ≤ 512 MB, hitch persistente ≤ 100 ms e Nanite fallback ≤ 5%. Além disso, média, p50, p95 e máximo de cada métrica devem ficar no máximo 5% acima do baseline. CSV, GPU Visualizer e Unreal Insights são obrigatórios para o veredito.

## Limitação atual

No momento da implementação, a API do repositório reportou zero runners self-hosted disponíveis. Portanto, nenhum replay nativo UE5.8/GPU foi disparado e este documento não converte a auditoria engine-less em `PASS` gráfico. O gate nativo em `.github/workflows/ue58-release-cd.yml` continua exigindo os labels `self-hosted,linux,gpu,ue5.8,x64` e as métricas de aceitação.
