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
  // Platô da base militar existente (Armory Hub, r=28): y=0 exato até
  // r=36; a função analítica segura o plano até r=44 p/ a triangulação
  // do patch (célula ~5,5 m) não mergulhar a borda do Hub.
  hubPlateau: Object.freeze({ x: 0, z: 0, radius: 44, y: 0 }),
  // Mirante no ombro norte: platô +7 m (14 m acima do fundo do vale).
  mirante: Object.freeze({ x: 0, z: -88, radius: 16, y: 7 }),
  // Placa-bandeira KR no ponto mais alto, face p/ o sul (spawn).
  flag: Object.freeze({ x: 0, z: -96, baseY: 7, topY: 15 }),
  // Rotas: Sul larga/militar, Leste estreita/arriscada. Sem terceira rota.
  routes: Object.freeze({
    south: Object.freeze({ halfWidth: 7, fromZ: 150, toZ: -72 }),
    east: Object.freeze({ halfWidth: 4, fromX: 140, toX: 14, z: -88 }),
  }),
  // Penhasco honesto Norte/Oeste: face contínua de ~47° (queda em 12 m);
  // a gramática de inclinação da sim (≤0,55) barra a subida em qualquer
  // velocidade — sem parede invisível e sem descontinuidade de altura.
  cliffRun: 12,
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
  h = Math.max(h, lerp(P.hubPlateau.y, P.vale.floorY, smooth(P.hubPlateau.radius, P.hubPlateau.radius + 26, dh)));
  // Mirante: platô alto; ombros angulares CONTÍNUOS p/ Sul/Leste e
  // face íngreme Norte/Oeste. Correção areia-movediça (veredito G100
  // 2026-12-18): a F1 ligava/desligava a rampa na borda retangular do
  // corredor — salto de 10,45 m em (7,-59)→(7,1,-59) — e a malha
  // visual triangulava por cima do suporte, engolindo o jogador.
  // Agora a largura da rampa mistura por ÂNGULO ao redor do mirante
  // (cunha Sul ~14°→37°, cunha Leste ~8°→29°): altura contínua em
  // toda direção, ombro de montanha em vez de causa elevada.
  const dx = x - P.mirante.x, dz = z - P.mirante.z;
  const dm = Math.hypot(dx, dz);
  const ang = Math.atan2(dz, dx);
  const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const routeBand = Math.max(
    1 - smooth(0.24, 0.65, angDist(ang, Math.PI / 2)), // cunha Sul (+Z)
    1 - smooth(0.14, 0.50, angDist(ang, 0)),           // cunha Leste (+X)
  );
  const run = lerp(P.cliffRun, 60, routeBand); // rampa ≤22° (pico smoothstep)
  h = Math.max(h, lerp(P.mirante.y, P.vale.floorY, smooth(P.mirante.radius, P.mirante.radius + run, dm)));
  // Rota Sul: rampa militar do platô sul (z=150, y=0) ao fundo e ao Hub,
  // misturada lateralmente (ombro de 12 m) — nunca degrau vertical.
  if (z > P.hubPlateau.z) {
    const band = 1 - smooth(P.routes.south.halfWidth, P.routes.south.halfWidth + 12, Math.abs(x));
    if (band > 0) {
      const ramp = lerp(P.vale.floorY, 0, smooth(55, P.routes.south.fromZ, z));
      h = lerp(h, Math.max(h, Math.min(ramp, h + 7)), band);
    }
  }
  // Rota Leste: trilha estreita do platô leste ao ombro do mirante,
  // idem ombro lateral contínuo.
  if (x > P.mirante.x) {
    const band = 1 - smooth(P.routes.east.halfWidth, P.routes.east.halfWidth + 12, Math.abs(z - P.routes.east.z));
    if (band > 0) {
      const ramp = lerp(P.mirante.y, 0, smooth(P.routes.east.toX, P.routes.east.fromX, x));
      h = lerp(h, Math.max(h, Math.min(ramp, h + 7)), band);
    }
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
  // Grade ÚNICA em todos os tiers: o suporte da sim é a triangulação
  // desta grade (valeSurfaceHeightAt) — tier gráfico nunca muda a física.
  patchSegments: Object.freeze({ low: [48, 52], medium: [48, 52], high: [48, 52] }),
  // Parapeito: arco NW (160°→290°; 0°=leste, 90°=sul, 180°=oeste,
  // 270°=norte), r=13,5 m do centro do mirante, crista 1,05 m sobre o
  // platô (cobertura agachado; vault de dentro, nunca parede de fortaleza).
  parapet: Object.freeze({ radius: 13.5, height: 1.05, depth: 0.55, fromDeg: 160, toDeg: 290, stepDeg: 13 }),
  // Placa-bandeira: mastro do platô ao topo canônico; placa 6×3,4 m com
  // o logo oficial (krLogoFlag3d), face sul p/ o spawn.
  flagBoard: Object.freeze({ w: 6, h: 3.4, centerY: 13.2, poleR: 0.16 }),
  // Financiamento declarado (medido na main 9eb0de6, seed 555, Low com
  // ocultos): cena 178.219 + GLBs 2.440 = 180.659 ≤ 182.000, margem
  // 1.341. Patch + estrutura fundida (290 tris medidos) + vias
  // drapeadas no relevo (~1.800 tris) estouram a margem; financia por
  // técnica, sem remover marco: segmentos de horizonte do CIGKV
  // Medium/High 96→84 e Low 58→34 na F1; correção areia-movediça
  // (2026-12-18) sobe o patch p/ 48×52 em todos os tiers (+1.552 tris
  // no Low) e paga com horizonte Low 34→22 (−1.680 tris) + faces da
  // malha global removidas sob o patch — relevo só fora da área
  // jogável, precedente Barburhen 44.
  financing: Object.freeze({
    baselineLowHiddenTris: 178219, glbTris: 2440, ceiling: 182000,
    horizonLowFrom: 58, horizonLowTo: 22,
    horizonHighFrom: 96, horizonHighTo: 84,
    patchLowTris: 48 * 52 * 2, structureMaxTris: 800, maxNewDraws: 6,
  }),
});

/**
 * Altura da SUPERFÍCIE jogável do vale: dentro do patch, a
 * triangulação exata da malha visual (mesma grade 48×52 e mesma
 * diagonal do PlaneGeometry: faces a-b-d e b-c-d); fora, a função
 * analítica. Suporte da sim, ancoragem e olho leem a MESMA superfície
 * — a classe "areia movediça" (visual metros acima dos pés) morre
 * por construção, em qualquer tier gráfico.
 */
export function valeSurfaceHeightAt(x, z) {
  const R = VALE_F1_PLAN.patch;
  if (x < R.minX || x > R.maxX || z < R.minZ || z > R.maxZ) return valeHeightAt(x, z);
  const [segX, segZ] = VALE_F1_PLAN.patchSegments.low;
  const gx = (x - R.minX) / (R.maxX - R.minX) * segX;
  const gz = (z - R.minZ) / (R.maxZ - R.minZ) * segZ;
  const ix = Math.min(segX - 1, Math.floor(gx));
  const iz = Math.min(segZ - 1, Math.floor(gz));
  const u = gx - ix, v = gz - iz;
  const x0 = R.minX + (R.maxX - R.minX) * ix / segX;
  const x1 = R.minX + (R.maxX - R.minX) * (ix + 1) / segX;
  const z0 = R.minZ + (R.maxZ - R.minZ) * iz / segZ;
  const z1 = R.minZ + (R.maxZ - R.minZ) * (iz + 1) / segZ;
  const a = valeHeightAt(x0, z0), b = valeHeightAt(x0, z1);
  const c = valeHeightAt(x1, z1), d = valeHeightAt(x1, z0);
  const h = u + v <= 1
    ? a + (d - a) * u + (b - a) * v
    : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  return h === 0 ? 0 : h;
}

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
