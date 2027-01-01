// Khaaos Run — Fase 11: orçamentos estruturais de performance por mundo/preset.
//
// Gate engine-less: mede a composição submetida à cena (draws visíveis no
// estado montado, triângulos instanciados, memória estimada de texturas) e o
// tamanho do mundo físico que os cérebros varrem por tick. NÃO mede FPS de
// GPU — isso exige renderer.info no aparelho (veredito do Lucas no moto g100)
// ou runner UE5.8. O orçamento aqui é teto de regressão: se um mundo estourar,
// a correção é instancing/LOD/cull na causa, nunca remover marco, colisor ou
// fauna para caber no número.
//
// Baseline medido em 2026-12-18 na main 9f92d66b, seed 555 (a mesma dos
// testes de realismo), via collect3dMetrics(buildScene(555, mundo, null, tier)).
// Margens: draws +~5%, tris até o teto Low já embarcado quando ele existe
// (CIGKV 182k, Barburhen 258k, Ckesalth 135k, Arukheea 145k) e +~6% nos demais,
// texturas +~10%. Priadus Low fecha em 260k — mais apertado que os tetos
// antigos divergentes (300k/340k), porque o medido atual é ~245k.
//
// Corte de draws Barburhen (2026-12-18, main f825ff6b): fusão de geometria
// estática por célula (staticMerge3d) mediu 2.931→2.349 draws Low,
// 3.057→2.473 Medium, 3.120→2.534 High, tris idênticos. O teto de draws de
// Barburhen APERTA na mesma régua (+~5% sobre o novo medido) — catraca
// explícita para o corte não regredir em silêncio, não folga nova.
// Otimização dos mundos (2026-12-19, main a714d1a5): a mesma fusão ganhou
// os outros quatro mundos, medido seed 555 — CIGKV Low 1.798→1.697,
// Priadus 1.659→1.341, Ckesalth 1.626→1.089, Arukheea 1.669→1.216 draws,
// tris idênticos nos três presets. Tetos de draws desses mundos apertam
// na mesma régua (+~5% sobre o novo medido).

const MB = 1024 * 1024;

export const PERF_BUDGET_SEED = 555;

export const PERF_BUDGETS = Object.freeze({
  CIGKV: Object.freeze({
    low: Object.freeze({ drawCalls: 1790, triangles: 182000, textureBytes: 40 * MB }),
    medium: Object.freeze({ drawCalls: 1860, triangles: 215000, textureBytes: 55 * MB }),
    high: Object.freeze({ drawCalls: 1900, triangles: 232000, textureBytes: 102 * MB }),
    maxColliders: 2560,
  }),
  Barburhen: Object.freeze({
    low: Object.freeze({ drawCalls: 2470, triangles: 258000, textureBytes: 31 * MB }),
    medium: Object.freeze({ drawCalls: 2600, triangles: 285000, textureBytes: 39 * MB }),
    high: Object.freeze({ drawCalls: 2670, triangles: 320000, textureBytes: 64 * MB }),
    maxColliders: 2330,
  }),
  Priadus: Object.freeze({
    // Missão Priadus Onda 2 (2026-12-29): família D1+C2 (1 cobertura de
    // setor instanciada + 2 kit de silhueta fundido = 3 draws, +~2,3/2,8/3,0k
    // tris) — NN do chão cai de 25–28 m para ~8 m (gate Onda 2 ≤16 m) e as
    // ruínas deixam de ler maquete. A folga do teto de 2026-12-18 (~245k
    // medido → 260k) já tinha sido consumida por frentes anteriores (#632
    // fauna, névoa); a catraca sobe na régua do arquivo (+~5% sobre o
    // medido com a família: 260,6k→274k, 348,4k→366k, 414,9k→436k). Draws
    // intactos (1326/1437/1498 ≤ 1410/1550/1630, folga ≥6%). Tris
    // medidos antes/depois no test/priadus-onda2-cobertura.test.js e no
    // Docs/PRIADUS_ONDA2_COBERTURA_SILHUETA.md; nenhum marco saiu.
    // G6 famílias envelhecidas (2027-01-01, Docs/PRIADUS_G6_FAMILIAS_
    // ENVELHECIDAS_2027-01-01.md): o pântano entra na gramática weathered
    // (22/26/26 materiais, 256²→320²→512² por tier, seed 'priadus' própria).
    // Texturas re-medidas com o método Δ=0 no MESMO main: 17,78 MB flat →
    // 21,92/25,53/38,94 MB (medidas idênticas nos seeds 555 e PRIADUS-3D-01;
    // a régua de bytes desliza entre runners — o gate é o orçamento).
    // Catraca sobe na régua do arquivo (+~10%): 19→24/28/43 MB. Tris
    // bit-exatos (258.708 seed solo, 0 tri novo); draws +11/+11/+21 pela
    // rotação de variante por âncora das cascas (mecanismo canônico
    // Barburhen/CIGKV — vizinhas não repetem mancha), ainda ≤ 1410/1550/1630.
    low: Object.freeze({ drawCalls: 1410, triangles: 274000, textureBytes: 24 * MB }),
    medium: Object.freeze({ drawCalls: 1550, triangles: 366000, textureBytes: 28 * MB }),
    high: Object.freeze({ drawCalls: 1630, triangles: 436000, textureBytes: 43 * MB }),
    maxColliders: 1820,
  }),
  Ckesalth: Object.freeze({
    low: Object.freeze({ drawCalls: 1150, triangles: 135000, textureBytes: 25 * MB }),
    medium: Object.freeze({ drawCalls: 1230, triangles: 151000, textureBytes: 33 * MB }),
    high: Object.freeze({ drawCalls: 1260, triangles: 165000, textureBytes: 61 * MB }),
    maxColliders: 1340,
  }),
  Arukheea: Object.freeze({
    low: Object.freeze({ drawCalls: 1280, triangles: 145000, textureBytes: 27 * MB }),
    medium: Object.freeze({ drawCalls: 1410, triangles: 180000, textureBytes: 37 * MB }),
    high: Object.freeze({ drawCalls: 1470, triangles: 207000, textureBytes: 71 * MB }),
    maxColliders: 1450,
  }),
});

export const PERF_BUDGET_WORLDS = Object.freeze(Object.keys(PERF_BUDGETS));
export const PERF_BUDGET_TIERS = Object.freeze(['low', 'medium', 'high']);

// Avalia métricas de collect3dMetrics contra o orçamento do mundo/tier.
// Retorna lista de violações legíveis (vazia = dentro do orçamento).
export function perfBudgetViolations(world, tier, metrics) {
  const budget = PERF_BUDGETS[world]?.[tier];
  if (!budget) return [`${world}/${tier}: sem orçamento definido`];
  const checks = [
    ['drawCalls', metrics?.drawCalls, budget.drawCalls],
    ['triangles', metrics?.triangles, budget.triangles],
    ['estimatedTextureBytes', metrics?.estimatedTextureBytes, budget.textureBytes],
  ];
  const violations = [];
  for (const [name, value, limit] of checks) {
    if (!Number.isFinite(value)) {
      violations.push(`${world}/${tier}: ${name} não medido`);
    } else if (value > limit) {
      violations.push(`${world}/${tier}: ${name} ${value} > orçamento ${limit}`);
    }
  }
  return violations;
}

// Orçamento estrutural de CPU: o mundo físico (colisores) é o que movimento,
// balas, LOS e cérebros varrem por tick. Contagem determinística — tempo de
// parede em CI é ruidoso e não entra no gate (medição local no relatório).
export function colliderBudgetViolations(world, colliderCount) {
  const limit = PERF_BUDGETS[world]?.maxColliders;
  if (!limit) return [`${world}: sem orçamento de colisores`];
  if (!Number.isFinite(colliderCount)) return [`${world}: colisores não medidos`];
  return colliderCount > limit
    ? [`${world}: colliders ${colliderCount} > orçamento ${limit}`]
    : [];
}
