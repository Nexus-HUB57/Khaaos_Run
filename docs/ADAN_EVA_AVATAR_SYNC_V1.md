# Adan/Eva — agentes AI de produção 3D e consumo UE5.8

O manifesto [`ADAN_EVA_AVATAR_SYNC_V1.json`](../Unreal/KhaaosRun/Content/Characters/ADAN_EVA_AVATAR_SYNC_V1.json) registra a ponte entre os agentes de produção do `KR_In-Gamers-3D` e o runtime `Khaaos_Run`.

## Modelo correto

**Adan e Eva não são avatares jogáveis.** São Agentes AI de desenvolvimento:

- **Adan** produz modelagens, retopologia, rigging, animações, LODs e otimização.
- **Eva** produz texturas PBR, materiais, shaders, catalogação, QA visual e proveniência.

O runtime apenas consome os artefatos aprovados. A Agente Eva de nomeação/catálogo também não é um personagem; seu papel é registrar identidade, origem e fingerprint.

## Estado atual

A sincronização está em `agent_contract_ready_source_jobs_pending`. A auditoria não encontrou jobs ou outputs finais Adan/Eva versionados, portanto `source_asset`, `source_sha256` e `release_ready` permanecem pendentes. Não há aprovação visual nem compilação UE5.8 declarada.

## Consumidor de movimento

Quando um output de personagem for entregue e aprovado, ele deverá consumir `KhaaosLocomotionCore`, sem política duplicada nos agentes. O contrato downstream inclui suavização, lean por aceleração, passada, recuperação de aterrissagem, turn-in-place, respiração, head look, foot IK, distance matching e network smoothing.

Estados mínimos: `idle`, `walk`, `run`, `sprint`, `crouch`, `slide`, `jump`, `land`, `turn_in_place`, `ads`, `reload` e `hit_react`.

## Intake dos outputs

Cada output deve trazer caminho relativo, SHA-256, licença, versão do gerador, parâmetros reproduzíveis e relatório de QA. Para personagens, o alvo é UE5.8, `SK_Manny`/retarget explícito, pose T, escala uniforme, máximo de oito influências de skin e LODs 20.000 / 11.000 / 6.000 / 2.500 triângulos.

A promoção exige rebuild determinístico, validação estrutural, intake UE5.8, Automation Tests, aceite visual e métricas reais de performance. Até que isso ocorra, o contrato permanece pendente.
