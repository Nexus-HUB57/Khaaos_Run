# O modo portal foi APOSENTADO (pós-#473/#524) — marcador para os registros históricos

Data: 2026-12-15 · Decisão: Lucas (09-12) · Limpeza: PR #524

Os três registros históricos abaixo descrevem o **modo portal** como
comportamento da época. Eles permanecem INTACTOS de propósito (são registros
datados de retestes/correções, não documentação de comportamento atual):

- `Docs/Fase2_1_Correcoes_Ao_Vivo.md` (2026-12-06) — "Entrada pelo portal —
  em solo..." (`zu_portal_v1` como fallback dos 4 mundos fora do CIGKV).
- `Docs/Fase3_Barburhen.md` (2026-12-07) — achados de rádio do modo portal.
- `Docs/Fase4a_Priadas.md` (2026-12-07) — aviso "MODO PORTAL — EM SOLO,
  SEM SALTO DO TREM" no celular.

Estado ATUAL (pino por `game-runtime/test/zu-ingress-contract.test.js`):

- Os 5 mundos entram de TREM/COMBOIO: CIGKV/Barburhen/Priadus = trem
  (`zu_train_v1`), Ckesalth/Arukheea = comboio (`zu_convoy_v1`).
- O fallback `zu_portal_v1` foi REMOVIDO do runtime (PR #524) e nenhum
  cenário define modo portal.
- O rádio de embarque não diz mais "portal": os labels do
  `zuTrainTheme.js` foram reescritos (reteste ao vivo 15-12 mostrou
  "Transporte: Comboio de expedição no deserto — portal laranja-chama da
  expedição" no rádio do comboio).
- O campo `portal` no tema é nome legado do acento do holowall/estação
  (consumido em `main3d.js`), sem relação com o modo aposentado.

Qualquer doc novo NÃO deve descrever portal como modo de entrada. Se um
registro histórico precisar de leitura contextual, referencie este arquivo.
