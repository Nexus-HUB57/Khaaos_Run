# Adan/Eva — sincronização de avatares UE5.8

O manifesto [`ADAN_EVA_AVATAR_SYNC_V1.json`](../Unreal/KhaaosRun/Content/Characters/ADAN_EVA_AVATAR_SYNC_V1.json) registra a ponte entre `KR_In-Gamers-3D` e o runtime `Khaaos_Run`.

## Estado atual

A sincronização inicial é **contract-only**. A auditoria do repositório 3D não encontrou meshes, rigs ou animações Adan/Eva versionados. Por isso `source_asset`, `source_sha256` e todos os gates de compilação/aceite permanecem pendentes. Não é permitido preencher esses campos com placeholders que pareçam evidência.

`Agente Eva` é o catalogador determinístico do ecossistema; isso não constitui um avatar visual. O manifesto mantém essa distinção para impedir colisão semântica entre identidade de agente e asset de personagem.

## Runtime compartilhado

Adan e Eva deverão consumir o `KhaaosLocomotionCore`, sem duplicação de política em Blueprint ou no catálogo 3D. O contrato inclui suavização de velocidade/direção, lean por aceleração, passada e pisadas, aterrissagem elástica, turn-in-place, respiração, head look, foot IK, distance matching, pose aérea e network smoothing.

Estados mínimos: `idle`, `walk`, `run`, `sprint`, `crouch`, `slide`, `jump`, `land`, `turn_in_place`, `ads`, `reload` e `hit_react`.

## Intake futuro

A fonte deverá ser compatível com UE5.8, centímetros, frente `+X`, chão `Z`, pose T, escala uniforme, origem nos pés, skinning com no máximo oito influências e esqueleto `SK_Manny` ou retarget explícito. A promoção exige hash SHA-256, licença, importação, UHT/UBT, retarget, Automation Tests e aceite visual/performance.

O orçamento de gameplay é LOD0–LOD3 em 20.000 / 11.000 / 6.000 / 2.500 triângulos, até quatro slots de material no LOD0, streaming de textura e KTX2/meshopt. O aceite hero continua condicionado ao runner UE5.8 licenciado e às métricas reais de GPU, VRAM, draw calls, shader hitches, LOD pop e clipping.

Até o fechamento desses gates, o estado oficial é `contract_only_source_pending` e `release_ready=false`.
