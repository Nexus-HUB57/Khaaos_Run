// Khaaos Run — Vale + Mirante do CIGKV, F0 (medição e encaixe).
//
// Desenho aprovado por Lucas em 2026-12-18: vale no meio do CIGKV,
// base militar com mirante de franco-atirador, subidas exclusivas pelo
// Sul e pelo Leste, Norte/Oeste em penhascos e abismos, placa-bandeira
// com o logo oficial do KR no alto. CIGKV = cartão de visita.
//
// F0 é plano puro (sem cena): coordenadas reais do mundo, função de
// altura analítica do relevo proposto e orçamento medido da main.
// F1 integra esta altura como fonte única (render/colisão/bots);
// nenhuma geometria entra antes da prova de rota/colisão/orçamento.
//
// Convenção de bússola do mundo: norte = -Z, sul = +Z, leste = +X,
// oeste = -X. Spawn canônico (0, 335) fica ao sul, olhando p/ o centro;
// o mirante no ombro norte lê como silhueta de destino no primeiro
// quadro, sem ocluir tanque/Hummer/barris/Torre do pouso.

export const VALE_MIRANTE_PLAN = Object.freeze({
  // Vale: elipse central assimétrica (pegada 190 × 160 m), fundo −7 m.
  vale: Object.freeze({ x: 0, z: 10, radiusX: 95, radiusZ: 80, floorY: -7 }),
  // Platô da base militar existente (Armory Hub, r=28 + margem): y=0.
  hubPlateau: Object.freeze({ x: 0, z: 0, radius: 36, y: 0 }),
  // Mirante no ombro norte: platô +7 m (14 m acima do fundo do vale).
  mirante: Object.freeze({ x: 0, z: -88, radius: 16, y: 7 }),
  // Placa-bandeira KR no ponto mais alto, face p/ o sul (spawn).
  flag: Object.freeze({ x: 0, z: -96, baseY: 7, topY: 15 }),
  // Rotas: Sul larga/militar, Leste estreita/arriscada. Sem terceira rota.
  routes: Object.freeze({
    south: Object.freeze({ halfWidth: 7, fromZ: 150, toZ: -72 }),
    east: Object.freeze({ halfWidth: 4, fromX: 140, toX: 14, z: -88 }),
  }),
  // Penhasco honesto: queda do platô em ≤5 m horizontais (Norte/Oeste).
  cliffRun: 5,
  // Orçamento medido na main 21d98a9 + correção 2026-12-18 (seed 555,
  // Low, cena inteira): 179.105 tris + 2.440 dos GLBs = 181.545 ≤ 182k.
  // Margem real = 455 tris. F1/F2 NÃO cabem sem financiamento declarado
  // (segmentos de horizonte e/ou instancing) — nunca remoção de marco.
  budget: Object.freeze({
    lowSceneTris: 179105, glbTris: 2440, ceiling: 182000, margin: 455,
    structureTargetTris: 6000, maxNewDraws: 6, maxNewPointLights: 0,
  }),
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Altura analítica do relevo proposto (F0). Fonte única candidata p/ F1:
 * render, colisão, bots e previsão leem a mesma função.
 */
export function valeHeightAt(x, z) {
  const P = VALE_MIRANTE_PLAN;
  // Depressão do vale: fundo plano, borda suave assimétrica.
  const d = Math.hypot((x - P.vale.x) / P.vale.radiusX, (z - P.vale.z) / P.vale.radiusZ);
  let h = P.vale.floorY * (1 - smooth(0.72, 1.18, d));
  // Platô do Hub (base militar) emerge do fundo.
  const dh = Math.hypot(x - P.hubPlateau.x, z - P.hubPlateau.z);
  h = Math.max(h, lerp(P.hubPlateau.y, P.vale.floorY, smooth(P.hubPlateau.radius, P.hubPlateau.radius + 34, dh)));
  // Mirante: platô alto; queda íngreme fora dos corredores Sul/Leste.
  const dm = Math.hypot(x - P.mirante.x, z - P.mirante.z);
  const inSouth = Math.abs(x) <= P.routes.south.halfWidth && z >= P.mirante.z;
  const inEast = Math.abs(z - P.routes.east.z) <= P.routes.east.halfWidth && x >= P.mirante.x;
  const run = inSouth || inEast ? 60 : P.cliffRun; // rampa ≤22° (pico smoothstep)
  h = Math.max(h, lerp(P.mirante.y, P.vale.floorY, smooth(P.mirante.radius, P.mirante.radius + run, dm)));
  // Rota Sul: rampa militar do platô sul (z=150, y=0) ao fundo e ao Hub.
  if (Math.abs(x) <= P.routes.south.halfWidth && z > P.hubPlateau.z) {
    const ramp = lerp(P.vale.floorY, 0, smooth(55, P.routes.south.fromZ, z));
    h = Math.max(h, Math.min(ramp, h + 7 * (1 - Math.abs(x) / P.routes.south.halfWidth)));
  }
  // Rota Leste: trilha estreita do platô leste ao ombro do mirante.
  if (Math.abs(z - P.routes.east.z) <= P.routes.east.halfWidth && x > P.mirante.x) {
    const ramp = lerp(P.mirante.y, 0, smooth(P.routes.east.toX, P.routes.east.fromX, x));
    h = Math.max(h, Math.min(ramp, h + 7 * (1 - Math.abs(z - P.routes.east.z) / P.routes.east.halfWidth)));
  }
  return h === 0 ? 0 : h; // nunca -0 (contrato y=0 do plano)
}

// ---- F1 (2026-12-18, autorização específica de Lucas) ----
// Relevo jogável: valeHeightAt vira a altura ÚNICA do CIGKV — malha do
// terreno (terrain3d), suporte/pouso da sim (sim3d: jogador, bots,
// predição e sala autoritativa chamam o mesmo stepActorMovement) e
// ancoragem de natureza/props (terrainHeightAt) leem a mesma função.
// Estrutura mínima do mirante: parapeito baixo de sacos no arco
// Norte/Oeste (cobertura parcial, vaultável de dentro), entradas Sul e
// Leste abertas, mastro + placa-bandeira KR no topo (+15 m). Dressing
// final, loot e balanceamento são F3/F4 do desenho — não entram aqui.
export const VALE_F1_PLAN = Object.freeze({
  // Patch local de terreno (densificação só onde o relevo existe; a
  // malha global segue grossa e rebaixada sob o patch p/ não furá-lo).
  patch: Object.freeze({ minX: -115, maxX: 150, minZ: -125, maxZ: 155 }),
  patchSegments: Object.freeze({ low: [40, 43], medium: [56, 59], high: [68, 72] }),
  // Parapeito: arco NW (160°→290°; 0°=leste, 90°=sul, 180°=oeste,
  // 270°=norte), r=13,5 m do centro do mirante, crista 1,05 m sobre o
  // platô (cobertura agachado; vault de dentro, nunca parede de fortaleza).
  parapet: Object.freeze({ radius: 13.5, height: 1.05, depth: 0.55, fromDeg: 160, toDeg: 290, stepDeg: 13 }),
  // Placa-bandeira: mastro do platô ao topo canônico; placa 6×3,4 m com
  // o logo oficial (krLogoFlag3d), face sul p/ o spawn.
  flagBoard: Object.freeze({ w: 6, h: 3.4, centerY: 13.2, poleR: 0.16 }),
  // Financiamento declarado (medido na main 9eb0de6, seed 555, Low com
  // ocultos): cena 178.219 + GLBs 2.440 = 180.659 ≤ 182.000, margem
  // 1.341. Patch Low 40×43 = 3.440 tris + estrutura fundida (290 tris
  // medidos) + vias drapeadas no relevo (~1.800 tris) estouram a
  // margem; financia por técnica, sem remover marco:
  // segmentos de horizonte do CIGKV Low 58→34 (−4.416 tris; relevo só
  // fora da área jogável, precedente Barburhen 44) e Medium/High
  // 96→84 (−4.608 tris) p/ o patch maior desses tiers.
  financing: Object.freeze({
    baselineLowHiddenTris: 178219, glbTris: 2440, ceiling: 182000,
    horizonLowFrom: 58, horizonLowTo: 34,
    horizonHighFrom: 96, horizonHighTo: 84,
    patchLowTris: 40 * 43 * 2, structureMaxTris: 800, maxNewDraws: 6,
  }),
});

/** Segmentos do parapeito (SSOT visual + collider): centro, rotação Y. */
export function valeParapetSegments() {
  const P = VALE_MIRANTE_PLAN, F = VALE_F1_PLAN.parapet;
  const segs = [];
  for (let deg = F.fromDeg; deg < F.toDeg; deg += F.stepDeg) {
    const mid = (deg + F.stepDeg / 2) * Math.PI / 180;
    segs.push(Object.freeze({
      x: P.mirante.x + Math.cos(mid) * F.radius,
      z: P.mirante.z + Math.sin(mid) * F.radius,
      // caixa tangente ao arco: eixo longo perpendicular ao raio
      rot: -mid - Math.PI / 2,
      len: 2 * Math.PI * F.radius * (F.stepDeg / 360) + 0.25,
    }));
  }
  return segs;
}

/** Inclinação máxima (graus) ao longo de um segmento amostrado. */
export function maxSlopeDeg(x0, z0, x1, z1, steps = 200) {
  let max = 0;
  let prev = valeHeightAt(x0, z0);
  const segLen = Math.hypot(x1 - x0, z1 - z0) / steps;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const h = valeHeightAt(lerp(x0, x1, t), lerp(z0, z1, t));
    max = Math.max(max, Math.atan2(Math.abs(h - prev), segLen) * 180 / Math.PI);
    prev = h;
  }
  return max;
}
