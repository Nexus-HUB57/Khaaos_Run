# Zu AI — Pipeline de ferramentas (RAG + MCP + LLM) para gráficos e cenários

Fase 68 — ferramentas de desenvolvimento que aprimoram e otimizam os gráficos
e cenários do jogo com IA generativa 3D **sem inventar nada fora do documento
canônico**. Três camadas:

```
 pedido de gráfico/cenário
        │
        ▼
 ┌──────────────────────────────┐   ┌─────────────────────────────────────┐
 │ LLM-DIRECTOR (zu_asset_plan) │   │ RAG canônico (rag.mjs)              │
 │ domínio → cadeia VAST-AI     │◄──│ TF-IDF sobre SSOTs (zuTrain/        │
 │ comandos reais do manifest   │   │ zuArmory/estação/loot/README) —     │
 └──────────────┬───────────────┘   │ "o que o canônico diz sobre X"      │
                │                   └─────────────────────────────────────┘
                ▼                     ▲
 ┌──────────────────────────────┐     │
 │ MCP SERVER (mcp-server.mjs)  │─────┘  JSON-RPC 2.0 / stdio — o agente de
 │ zu_canon_search · zu_protocol│        código consome como ferramentas
 │ facts · zu_armory_preview ·  │
 │ zu_asset_plan · GUARDA (F69) │───► zu_asset_validate: o plano de geometria
 └──────────────┬───────────────┘      confere contra as ZONAS da SSOT
                ▼                      (grade de desembarque, corredor do
 ┌──────────────────────────────┐      salto, doca de resgate, contagens)
 │ VAST-AI-Research (9 repos)   │  TripoSR · TripoSG · TripoSplat · TripoSF
 │ vast.manifest.json           │  UniRig · HoloPart · SkinTokens · AniGen
 │ (comandos reais dos READMEs) │  DetailGen3D — inferência em runner GPU
 └──────────────────────────────┘
```

## Por quê assim

- **Anti-invenção**: todo plano começa pelo `zu_canon_search` — o RAG devolve
  trechos das SSOTs (`src/shared/zuTrain.js`, `src/shared/zuArmory.js`,
  catálogo de loot, README) em vez de deixar o modelo de linguagem imaginar
  protocolos.
- **Comandos reais**: o manifest registra os entrypoints copiados dos READMEs
  upstream (verificados em 2026-12) — nada de comandos imaginados.
- **Offline primeiro**: o director é determinístico (regras de domínio do
  jogo). Um LLM externo pode ser plugado DEPOIS do RAG, nunca antes.
- **Runner GPU**: a inferência pesada (PyTorch/CUDA) roda em máquina própria;
  este pipeline integra e orquestra — o sandbox de dev não roda os modelos.

## Clonar as ferramentas

```bash
mkdir -p ../ai-tools && cd ../ai-tools
for r in TripoSR TripoSG TripoSplat TripoSF UniRig HoloPart SkinTokens AniGen DetailGen3D; do
  git clone --depth 1 "https://github.com/VAST-AI-Research/$r.git"
done
# ou aponte via ZU_AI_TOOLS_DIR=/caminho/dos/clones
```

## CLI (dev rápido)

```bash
node tools/zu-ai/zu-ai.mjs status                                   # 9/9 presentes?
node tools/zu-ai/zu-ai.mjs search "vagões chegam a cada 5 segundos" # RAG
node tools/zu-ai/zu-ai.mjs plan "interior do vagão com assentos"    # director
node tools/zu-ai/zu-ai.mjs armory <seed>                            # loot REAL dos caixotes
node tools/zu-ai/zu-ai.mjs facts                                    # SSOT do protocolo
node tools/zu-ai/zu-ai.mjs ridefx [len]                             # F70 — FX de realismo da viagem
node tools/zu-ai/zu-ai.mjs validate '<plan.json>'                   # GUARDA-CANÔNICO (F69)
```

## MCP (agente de código)

```bash
node tools/zu-ai/mcp-server.mjs          # stdio: JSON-RPC 2.0 / MCP 2024-11-05
# registrar no cliente MCP: command=node, args=[<repo>/game-runtime/tools/zu-ai/mcp-server.mjs]
```

Tools: `zu_canon_search` · `zu_protocol_facts` · `zu_ride_fx_facts` (F70 —
realismo da viagem) · `zu_armory_preview` · `zu_asset_plan` ·
`zu_asset_validate` (F69 — guarda-canônico) · `zu_pipeline_status`.

## Guarda-canônico (F69)

Todo plano de geometria/cenário passa pelo `zu_asset_validate` ANTES de virar
código — violações voltam com a regra e a REFERÊNCIA do canônico:

- `R-ST-01` grade-livre — props FORA da grade de desembarque (`platformSlotPose`);
- `R-ST-02` corredor — nada obstrui o salto controlado (`safeJumpPose`, lat ≤ 7.85);
- `R-ST-03` pé-direito — cobertura ACIMA do envelope do trem (base ≥ 8.9 m);
- `R-ST-04` doca — pads sobre as poses REAIS de `armorySlotPose`;
- `R-ST-05` orçamento — draw calls do cenário ≤ 12;
- `R-CT-01/02` contagens e tempos do protocolo 10×10 (10 vagões · 10 lugares ·
  6 caixotes · chegada 16 s · passo 5 s · grace 15 s).

## Testes

`test/zu-ai-tools.test.js` (14) — RAG (fontes/ranking/deaccento + estação),
manifest (9 tools, stages, comandos), MCP in-process (handshake/list/call/
erros + `zu_asset_validate`), zonas do validador e handshake de PROCESSO REAL
via stdio.

## F70 — Domínio dos MUNDOS: fauna, flora e cenário

O pipeline estende-se ao domínio dos 5 mundos com a SSOT
`src/shared/worldFaunaFlora.js` (títulos/setores/frações DOCX, as 7 espécies
de "Animais do Jogo", flora canônica por mundo, proibições) e o DOCX de
referência indexado no RAG (`corpus/worlds-ref.txt`).

Tools MCP novas (10 no total): `world_canon_search` · `world_facts` ·
`world_asset_brief` · `world_asset_validate`.

Guarda-canônico dos mundos (F70) — violações voltam com a regra e a citação:

- `R-F-01` espécie ∈ FAUNA_PLAN do mundo / DOCX — zero espécie inventada;
- `R-F-02` fauna exige cadeia de animação (UniRig + SkinTokens + AniGen);
- `R-FL-01` flora builder canônico ou item novo com citação DOCX verbatim;
- `R-FL-02` flora de realismo exige TripoSG + DetailGen3D;
- `R-SC-01/03/07` skyline W3 sem montanhas/mar · zero quantum (W4) ·
  prisão sem painéis solares/horta (W4);
- `R-BD-01` orçamento ≤ 12 draw calls/districto.

```bash
node tools/zu-ai/zu-ai.mjs world W3                                  # folha canônica
node tools/zu-ai/zu-ai.mjs brief W3 fauna "abutre realista"          # brief + cadeia VAST-AI
node tools/zu-ai/zu-ai.mjs world-validate --file plan.json           # guarda dos mundos
```

Testes: `test/world-ai-tools.test.js` (20) — paridade flora (canon ⊆
districtDressing REAL por mundo) e fauna (DOCX ⊆ FAUNA_PLAN), RAG dos mundos,
briefs e 9 cenários de violação do guarda. Doc: `docs/FASE70_MUNDOS_FLORA_FAUNA_AI.md`.
