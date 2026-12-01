# Fase 70 — Fauna & Flora dos Mundos no Pipeline de IA (RAG + MCP + LLM)

Fecho do laço iniciado na F68 (pipeline de IA) e F69 (guarda-canônico da
estação): o **domínio dos 5 MUNDOS** (CIGKV · Barburhen/W1 · Priadus/W2 ·
Ckesalth/W3 · Arukheea/W4) entra no pipeline RAG + MCP + LLM com foco em
**cenários, FAUNA e FLORA com máximo realismo**, fiel ao DOCX de referência
("Khaaos Ville — Ref. Mundos").

## O que foi entregue

### 1. SSOT canônica dos mundos — `src/shared/worldFaunaFlora.js` (NOVO, puro)
- Título DOCX, bioma e **setores com as frações oficiais** por mundo
  (W2: Área Pantanosa ²⁄₈ · Bosque ⅜ · Caça+Templo ⅜; W3: Resort ⅜ ·
  Vilarejo ²⁄₈ · Refinaria ⅜; W1: Urbano 2/8 · Industrial 3/8 desembarque ·
  Parque 3/8 centro — lidas do DOCX);
- `DOCX_ANIMALS` — as 7 espécies do bloco "Animais do Jogo" (Abutre, Cachorro,
  Chacal, Rato, Crocodilo, Tubarão, Gaivota) mapeadas aos ids do FAUNA_PLAN;
- `REGIONAL_FAUNA` — fauna regional (gafanhotos, escorpiões, caranguejos,
  aves carnicentas…);
- flora canônica por mundo (builders do districts3d) + citações verbatim;
- **proibições anti-invenção** (R-SC-*): zero "quantum" e prisão sem
  solar/horta (W4), skyline sem montanhas/mar (W3), lago canônico no setor
  pantanoso (W2), chuva ácida como clima (W1), pátio neutro limpo (CIGKV).

### 2. DOCX indexado no RAG — `tools/zu-ai/corpus/worlds-ref.txt` (NOVO)
Texto do DOCX de referência extraído e atribuído por mundo (parágrafos
separados por linha em branco = chunks de alta concentração no TF-IDF).
Fontes novas no índice: `ssot-mundos` (shared/worlds.ts), `ssot-fauna-flora`,
`fauna-3d` (FAUNA_PLAN), `districts-3d` (KITS/PATCH_TYPES), `docx-mundos`,
`fase42-mundos`, `fase66-cenario-docx`, `fase69-estacao`.

### 3. LLM-director dos mundos — `tools/zu-ai/worlds.mjs` (NOVO)
- `worldFacts(world)` — folha canônica (setores, fauna DOCX+runtime,
  flora, proibições, citação verbatim);
- `worldAssetBrief({world, kind ∈ flora|fauna|cenario})` — brief de realismo:
  refs DOCX verbatim + **cadeia VAST-AI real** (flora: TripoSG → DetailGen3D →
  import no KITS; fauna: TripoSG → HoloPart → UniRig → SkinTokens → AniGen →
  FAUNA_PLAN; cenário: TripoSplat/TripoSF → worldMarks) + checklist de
  realismo (5 itens por kind) + integração no runtime;
- `validateWorldAsset(plan)` — **GUARDA-CANÔNICO dos mundos**:
  - `R-W-01/02` mundo e kind válidos;
  - `R-F-01` espécie ∈ FAUNA_PLAN do mundo / DOCX (zero espécie inventada);
  - `R-F-02` fauna exige cadeia de animação (UniRig + SkinTokens + AniGen);
  - `R-FL-01` flora builder canônico do mundo ou item novo **com citação
    DOCX verbatim** (R-DX-01);
  - `R-FL-02` flora de realismo exige TripoSG + DetailGen3D;
  - `R-SC-01` skyline W3 sem montanhas/mar; `R-SC-03` zero quantum;
    `R-SC-07` prisão sem solar/horta;
  - `R-BD-01` orçamento ≤ 12 draw calls/districto (contrato F22).

### 4. MCP 1.1.0 — 4 tools novas (`tools/zu-ai/mcp-server.mjs`)
`world_canon_search` · `world_facts` · `world_asset_brief` ·
`world_asset_validate` (10 tools no total; as 6 zu_* intactas).

### 5. CLI (`tools/zu-ai/zu-ai.mjs`)
`worlds` · `world <mundo>` · `brief <mundo> <flora|fauna|cenario> [pedido]` ·
`world-validate <plan.json|--file|stdin>`.

### 6. Manifest 1.1.0 — cadeias por domínio
`flora_estatica` (image-to-3d → detailing → import), `fauna_animal`
(image-to-3d → segmentation → rigging → skinning → animation → import),
`mundo_cenario` (gaussians → reconstruction → detailing → import).

## Paridade canon ↔ runtime (pinada por teste)

`test/world-ai-tools.test.js` (20 testes):
- **flora**: 100% dos builders canônicos de cada mundo aparecem no OUTPUT
  REAL de `districtDressing` (getWorldLayout → districtDressing por mundo);
- **fauna**: as 7 espécies DOCX ⊆ FAUNA_PLAN; distribuição canônica
  (cão W1, jacaré W2, abutre W3, tubarão W4);
- RAG: perguntas de flora/fauna acertam o DOCX/cânon (deaccento PT-BR);
- briefs e guarda: 9 cenários de violação rejeitados com regra+referência.

Atualização do pino da F68 (`test/zu-ai-tools.test.js`): lista de tools passa
a incluir as 4 world_* (aditiva; zu_* intactas).

## Validação

- Suíte FULL game-runtime: **1423 testes — 1410 pass / 0 fail / 13 skip (DB)**;
- `audit:fidelity`: **FIEL (94 OK / 0 falhas)**;
- MCP selftest: 10 tools; CLI `status`: **9/9 ferramentas VAST-AI presentes**
  (clonadas em `ZU_AI_TOOLS_DIR`/`/home/z/my-project/ai-tools`).

## Como usar

```bash
# folha canônica do mundo
node tools/zu-ai/zu-ai.mjs world W3
# brief de realismo para fauna do abutre em Ckesalth
node tools/zu-ai/zu-ai.mjs brief W3 fauna "abutre realista"
# guarda-canônico (rejeita invenção)
echo '{"world":"W4","kind":"flora","items":[{"builder":"quantumpillar"}],"steps":["triposg","detailgen3d"]}' \
  | node tools/zu-ai/zu-ai.mjs world-validate
# agente de código via MCP
node tools/zu-ai/mcp-server.mjs
```
