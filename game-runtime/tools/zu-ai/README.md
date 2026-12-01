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
 │ comandos reais do manifest   │   │ zuArmory/loot/README) — "o que o    │
 └──────────────┬───────────────┘   │ canônico diz sobre X"               │
                │                   └─────────────────────────────────────┘
                ▼                     ▲
 ┌──────────────────────────────┐     │
 │ MCP SERVER (mcp-server.mjs)  │─────┘  JSON-RPC 2.0 / stdio — o agente de
 │ zu_canon_search · zu_protocol│        código consome como ferramentas
 │ facts · zu_armory_preview ·  │
 │ zu_asset_plan · pipeline     │
 └──────────────┬───────────────┘
                ▼
 ┌──────────────────────────────┐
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
```

## MCP (agente de código)

```bash
node tools/zu-ai/mcp-server.mjs          # stdio: JSON-RPC 2.0 / MCP 2024-11-05
# registrar no cliente MCP: command=node, args=[<repo>/game-runtime/tools/zu-ai/mcp-server.mjs]
```

Tools: `zu_canon_search` · `zu_protocol_facts` · `zu_armory_preview` ·
`zu_asset_plan` · `zu_pipeline_status`.

## Testes

`test/zu-ai-tools.test.js` (10) — RAG (fontes/ranking/deaccento), manifest
(9 tools, stages, comandos), MCP in-process (handshake/list/call/erros) e
handshake de PROCESSO REAL via stdio.
