# P0 — 13 achados confirmados de mundos e harnesses

**Data:** 2026-12-11
**Escopo:** auditoria end-to-end do contrato `KhaaosVille—Ref.Mundos.docx`, runtime web, harnesses de percentil e stubs UE5 versionados.
**Método:** inspeção de código/documentação e testes locais. Quando a prova exige Editor UE5, GPU, arte final ou decisão humana, o status permanece explicitamente bloqueado.

## Achados e correções

| ID | Evidência | Sev. | Correção/status | Aceite |
|---|---|---:|---|---|
| W-01 | `DefaultBarburhen.ini:11-17` descrevia mapa 12 km, Ring 5400 s e bloqueio 180 s. | P0 | Corrigido para extensão 50.000 cm, Ring 600 s e bloqueio 60 s. | Guard INI e revisão manual devem mostrar `MapSizeX/Y=50000`, `RingDuration=600`, `EntryBlockTime=60`. |
| W-02 | `DefaultBarburhen.ini` usava fases `Clear/Overcast/Storm/Blizzard`; `KhaaosBarburhenLevel.cpp` repetia o clima legado. | P0 | Corrigido para `AcidRain` nas quatro fases; o teste runtime de chuva ácida já existia em `test/barburhen.test.js`. | `npm test -- --test-name-pattern='acid rain'` e revisão dos quatro valores. |
| W-03 | INI declarava cinco setores legados (Industrial, Residential, Military, Wasteland, Port), enquanto DOCX/SSOT exigem Urbana 2/8, Industrial 3/8, Parque 3/8 e Extração. | P0 | INI e `KhaaosBarburhenMapData.cpp` alinhados aos quatro setores e frações canônicas. | `SectorCount=4`; nenhum setor legado residual no bloco default. |
| W-04 | INI declarava 100 spawns distribuídos em cinco setores. | P0 | Reduzido para 8 spawns, todos no Industrial; C++ removeu os loops dos setores legados. | `TotalSpawnPoints=8`, `IndustrialSpawns=8`, e `GetSpawnsInSector` não encontra spawn fora de Industrial. |
| W-05 | INI e C++ declaravam 30 ZEX com distribuição 6/6/9/6/3. | P0 | Corrigido para 15 ZEX no Industrial em INI, MapData e Level. | `TotalZEX=15`; `ZEXPoints.Num()==15`; `SectorName == Industrial` para todos. |
| W-06 | Fases C++ tinham tempos 0/1200/2400/4200 s e raios 6000/4500/2500/1000, incompatíveis com a partida de 600 s e o Parque como centro. | P0 | Corrigido para fases em 0/120/300/480 s, centro no Parque/origem e raios 25000/16000/9000/4000. | Teste/guard C++ futuro deve validar tempos monotônicos, último tempo < 600 e centro zero. |
| W-07 | `KhaaosBarburhenMapData.cpp` ainda amostrava pontos em uma caixa 12 km; o DOCX exige origem no Parque e extensão ±25.000 cm. | P0 | Bounds de quatro setores, spawns e ZEX passaram para a escala ±25.000 cm. | Coordenadas geradas devem ficar dentro de `[-25000,25000]` nos eixos do mapa. |
| H-01 | `game-runtime/scripts/loadgen.mjs:29-40` usava nearest-rank; com `[10,30]`, p50 era 10. | P0 | Percentil inclusivo com interpolação linear; novo teste cobre vazio, singleton, p0/p100, p50, p95 e p99. | `percentile([10,30],50) === 20`. |
| H-02 | `scripts/performance/ue58_fixed_replay.mjs:20-24` repetia nearest-rank para p50/p95. | P1 | Corrigido com interpolação inclusiva na escala 0–1. | Duas amostras não podem fazer p50 escolher sempre o menor valor. |
| H-03 | `scripts/performance/ue58_all_world_stress.mjs:26-31` repetia nearest-rank no proxy dos cinco mundos. | P1 | Corrigido com interpolação inclusiva na escala 0–1. | p50/p95/p99 preservam monotonicidade e interpolam n=2. |
| H-04 | `game-runtime/scripts/gear-batching-benchmark.js:13-17` usava nearest-rank no benchmark WebGL. | P1 | Corrigido com interpolação inclusiva na escala 0–1. | Medianas A/B não são enviesadas para o menor ensaio quando o conjunto é pequeno. |
| W-08 | `docs/WORLDS_AUDIT_2026-11-02.md:22-38` registra gerações conflitantes de cânone; sem uma referência explícita, o editor podia seguir lore legado. | P1 | Criado `docs/KhaaosVille_Ref_Mundos.md`, apontando DOCX + SSOT e marcando regras anti-invenção. | Revisão de mundo deve citar a nova referência e `worldFaunaFlora.js`. |
| W-09 | A paridade de Editor UE5, cook, colisão, materiais, Niagara, iluminação, draw calls e FPS não é comprovável no sandbox sem runner UE5.8/GPU. | P0 bloqueio | Não mascarado como resolvido; checklist e critério de aceite foram adicionados à referência. | Executar AutomationTest/cook em runner UE5.8 e anexar evidência real. |

## F-01 e F-09 — correções parciais e limite de escopo

Os IDs F-01 e F-09 encontrados no repositório são proofs de personagens, não findings de mundo:

- `components_dev/avatars/proofs/PROOF_F-01.json` define F-01/SKW-01/Nyra Vex como Skeetw, feminina, Barburhen, 170 cm, com afro e pontas azuis, traços de penas e demais marcadores canônicos.
- `components_dev/avatars/proofs/PROOF_F-09.json` define F-09/HUR-02 como Huran, feminina, Barburhen, 168 cm, com traços anfíbios e identidade Visayan.
- `docs/REVISAO_PERSONAGENS_3D_END_TO_END.md:61-88` confirma os gaps gerais dos assets 3D: identidade não ancorada, numeração ambígua, rig Mixamo diferente do ADR, escala, pose, parser, peso e licença.

A correção parcial implementada nesta entrega é documental: os proofs são explicitamente separados da correção de mundos e a ambiguidade é registrada. Não foi inventado um “fix” artístico para F-01/F-09: retarget, regeração, normalização de escala, mapeamento de asset e decisão de licença exigem arte/Editor/decisão humana. Critério de aceite: mapear cada asset para o proof, normalizar altura/pose, retargetar para SK_Gwen/SK_Manny e obter aprovação de procedência antes da integração UE5.

## Validações planejadas/executadas

- Novo teste unitário: `game-runtime/test/loadgen-percentile.test.js`.
- Suíte runtime: `cd game-runtime && npm test`.
- Build e fidelidade: `npm run build` e `npm run audit:fidelity` em `game-runtime`.
- Higiene: `git diff --check`.
- UE5: validação estática dos INI/C++ aplicada; cook/Editor/GPU permanece bloqueado por ausência de runner UE5.8.

O relatório não declara os itens de Editor como concluídos e não atribui correções de mundo aos proofs de personagens sem evidência adicional.
