# Adan/Eva — agentes AI de sistemas 3D e consumo UE5.8

O manifesto [`ADAN_EVA_AVATAR_SYNC_V1.json`](../Unreal/KhaaosRun/Content/Characters/ADAN_EVA_AVATAR_SYNC_V1.json) registra a ponte entre os Agentes AI Adan/Eva e o runtime `Khaaos_Run`.

## Modelo correto

Adan e Eva não são personagens. São agentes de engenharia responsáveis por criar **sistemas, pipelines e núcleos de processamento de desenvolvimento 3D em nível Devs Ph.D**, além dos assets derivados.

- **Adan**: núcleos de geometria/animação, modelagem, rigging, retopologia, LOD, otimização e pipelines determinísticos.
- **Eva**: núcleos de texturas/materiais/shaders, processamento PBR, catalogação, QA visual e proveniência.

## Contrato de engenharia

Cada sistema deve entregar arquitetura, contrato público, implementação, testes, gate E2E ou smoke, benchmark/orçamento, replay determinístico e manifesto de proveniência. O núcleo deve ser puro quando possível, ter memória limitada, unidades explícitas, seed/input estável e nenhuma dependência de rede oculta.

## Orquestração conjunta

Adan e Eva orquestram o desenvolvimento no Sandbox Ubuntu da plataforma `gcodegames.top/forge3d`. O runtime não coordena a criação: ele consome apenas o resultado do gate conjunto produzido por `agent_core::JointOrchestration`.

O gate exige `workspace_id` compartilhado, seed comum, replay determinístico, rede desabilitada, proveniência e orçamento válidos. O fluxo cooperativo é geometria/animação de Adan, materiais/texturas/shaders de Eva, QA de Eva, revisão de Adan e emissão de um pacote conjunto para intake UE5.8.

A URL é uma referência de plataforma no contrato. A conectividade externa não foi verificada neste sandbox e não é declarada como deploy ou integração live.

A sincronização está em `agent_contract_ready_source_jobs_pending`: o contrato foi formalizado, mas não há jobs ou outputs finais versionados para declarar execução ou release.

## Consumo pelo runtime

O runtime consome os núcleos e artefatos aprovados. Quando houver um personagem, `KhaaosLocomotionCore` continua sendo a política única de locomoção, cobrindo suavização, lean, passada, aterrissagem, turn-in-place, respiração, head look, foot IK, distance matching e network smoothing.

O intake de assets e sistemas exige SHA-256, licença, versão do gerador, parâmetros, testes e relatório. Para outputs de personagem, também exige UE5.8, `SK_Manny`/retarget explícito, LOD, skinning e aceite visual/performance.

## Gates

A promoção requer contrato e arquitetura presentes, implementação executável, testes/replay determinístico, benchmark, proveniência, validação estrutural, intake UE5.8 quando aplicável e aceite visual/performance em runner licenciado. Até todos os gates passarem, `release_ready=false`.
