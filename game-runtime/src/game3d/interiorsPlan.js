// Khaaos Run — Fase 24: PLANO DE INTERIORES ACESSÍVEIS (lógica PURA, sem THREE).
//
// Até a Fase 23 os interiores eram VISUAIS: a porta era um vão pintado na casca
// e o sim continuava tratando cada estrutura como um AABB sólido — entrar era
// impossível. A Fase 24 torna os interiores ACESSÍVEIS de verdade:
//   1. COLLIDERS OCOS — o collider sólido das estruturas-habitação é trocado
//      pelas PAREDES da casca (segmentos com o vão da porta REAL e faixas de
//      janela onde balas e explosões passam);
//   2. FLOORS — degraus de escada e mezaninos viram superfícies pisáveis
//      (stepActorMovement ganha suporte vertical: subir degrau, descer grudado
//      e cair da borda do mezanino);
//   3. JANELAS — aberturas reais (peitoril 1,55 m > alcance de salto 1,24 m)
//      que deixam PASSAR BALAS/LOS mas não o jogador.
//
// Este módulo é a FONTE DA VERDADE compartilhada por sim3d (física), room3d
// (servidor autoritativo), predict3d (predição) e interiors3d (visual) — a
// casca desenhada e o collider oco saem do MESMO plano determinístico.
//
// Filosofia do repo: LÓGICA PURA (sem THREE, headless-safe p/ servidor),
// DETERMINISMO (mesma seed => mesmos placements), ZERO assets externos.
import { SeededRng } from '../shared/rng.js';

// tipos de estrutura que viram casca habitável (visual) — as demais continuam caixa
export const SHELL_KINDS = new Set(['barrack', 'hangar', 'warehouse', 'depot', 'building', 'ruin', 'pavilion']);

// estruturas com escada + mezanino (piso superior pisável)
export const MEZZ_KINDS = new Set(['hangar', 'warehouse', 'building']);
// estruturas com faixas de janela (aberturas reais acima do salto)
export const WINDOW_KINDS = new Set(['barrack', 'hangar', 'warehouse', 'depot', 'building']);

// mobília por tipo de estrutura (kit do distrito)
const KITS = {
  barrack:  { bunk: 2, locker: 3, weaponsrack: 1, cratestack: 1 },
  hangar:   { workbench: 2, tirestack: 2, toolcart: 1, targetboard: 2, cratestack: 1 },
  warehouse:{ shelfrack: 3, palletstack: 2, barrelrow: 1, cratestack: 1 },
  depot:    { shelfrack: 1, cratestack: 2, barrelrow: 1 },
  building: { table: 2, shelf: 1, planter: 1, counter: 1, stool: 2 },
  ruin:     { rubble: 2, rebar: 2, brokenbench: 1, lanternpost: 1 },
  pavilion: { counter: 1, stool: 2, menuboard: 1, fridge: 1 },
};

// acento POR CENÁRIO: prop extra + cor do tecido do interior (consumido pelo builder visual)
export const ACCENTS = {
  CIGKV:     { prop: 'weaponsrack', cloth: '#5d6b4a' },                     // oliva crepuscular
  Barburhen: { prop: 'heater',         cloth: '#55663c' },                     // musgo/ferrugem (identidade 2026-12-13; era 'frio gélido')
  Priadus:   { prop: 'hammock',        cloth: '#3f6b52' },                     // umidade de mangue
  Ckesalth:  { prop: 'waterdrum',      cloth: '#8a6f42' },                     // poeira do deserto
  Arukheea:  { prop: 'astralconsole',  cloth: '#5a648a' },                     // cinza-astral
};

// porta maior em galpões/hangares (leitura de hangar de verdade)
const DOOR_SPEC = {
  barrack:   { w: 2.6, h: 3.0 },
  hangar:    { w: 6.0, h: 4.2 },
  warehouse: { w: 3.2, h: 3.6 },
  depot:     { w: 2.4, h: 2.8 },
  building:  { w: 2.2, h: 2.5 },
  ruin:      { w: 2.6, h: 2.5 },
  pavilion:  { w: 2.0, h: 2.4 },
};

// janelas: peitoril acima do alcance do salto (apex 7,4²/(2·22) ≈ 1,24 m),
// verga em 2,75 m — banda 1,55→2,75 deixa PASSAR balas/LOS, segura o jogador.
export const WINDOW_SPEC = { sill: 1.55, head: 2.75, w: 1.5, margin: 1.3, maxPerWall: 3 };
// segunda faixa (acima do mezanino) em estruturas altas — ilumina o piso de cima
export const WINDOW_SPEC_UPPER = { sill: 3.35, head: 4.45, w: 1.7, margin: 1.6, maxPerWall: 2 };

// mezanino: geometria da escada (10 degraus de 24 cm / 34 cm de corrida)
export const MEZZ = { height: 2.4, rise: 0.24, run: 0.34, width: 1.5, steps: 10, front: 0.14 };

const T = 0.26; // espessura das paredes — MESMA do buildShellHost (interiors3d)

// teto de mobília por área útil (evitaEmpilhar em depósitos pequenos)
const maxItemsFor = (s) => Math.max(2, Math.min(7, Math.floor((s.w * s.d) / 16)));

// ---- geometria: retângulo local → AABB mundo (MESMA matemática do Three) ----
// host.rotation.y = θ mapeia local (lx, lz) → mundo:
//   x' = s.x + lx·cosθ + lz·sinθ ;  z' = s.z − lx·sinθ + lz·cosθ
export function localPointToWorld(s, lx, lz) {
  const c = Math.cos(s.rot ?? 0), sn = Math.sin(s.rot ?? 0);
  return { x: s.x + lx * c + lz * sn, z: s.z - lx * sn + lz * c };
}

/**
 * AABB mundo de um retângulo da parede. `axis` = eixo ao longo do qual `u`
 * corre (paredes front/back correm em lx; left/right correm em lz); `v` é a
 * espessura. y0/y1 fecham a caixa vertical.
 */
export function localRectToWorldAabb(s, axis, u0, u1, v0, v1, y0, y1, kind) {
  const corners = axis === 'x'
    ? [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]
    : [[v0, u0], [v1, u0], [v0, u1], [v1, u1]];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [lx, lz] of corners) {
    const p = localPointToWorld(s, lx, lz);
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
  }
  return { minX, maxX, minZ, maxZ, yMin: y0, yMax: y1, kind: kind ?? s.kind };
}

// retângulo LOCAL da parede por face (mesmas faixas do buildShellHost)
const wallBand = (s, face, u0, u1) => {
  if (face === 'front') return { axis: 'x', v0: -s.d / 2, v1: -s.d / 2 + T };
  if (face === 'back') return { axis: 'x', v0: s.d / 2 - T, v1: s.d / 2 };
  if (face === 'right') return { axis: 'z', v0: s.w / 2 - T, v1: s.w / 2 };
  return { axis: 'z', v0: -s.w / 2, v1: -s.w / 2 + T }; // left
};

// espelha a parede no eixo u (segmentos da esquerda ficam à esquerda no mundo)
const wallAxis = (s, face) => (face === 'front' || face === 'back') ? 'x' : 'z';

/**
 * Aberturas de janela de UMA face — fórmula PURA (sem rng): faixas espalhadas
 * simetricamente ao longo da parede, dentro das margens.
 * @returns {Array<{face,u0,u1,y0,y1}>} vãos (coordenadas locais)
 */
export function windowOpeningsForFace(s, face, isUpper = false) {
  const spec = isUpper ? WINDOW_SPEC_UPPER : WINDOW_SPEC;
  if (s.h < spec.head + 0.8) return [];                  // parede baixa demais
  const len = (face === 'front' || face === 'back') ? s.w : s.d;
  const usable = len - 2 * spec.margin;
  const count = Math.min(spec.maxPerWall, Math.floor(usable / (spec.w + 1.0)));
  if (count < 1 || usable < spec.w) return [];
  const step = usable / count;
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = -len / 2 + spec.margin + step * (i + 0.5);
    out.push({ face, u0: +(c - spec.w / 2).toFixed(2), u1: +(c + spec.w / 2).toFixed(2), y0: spec.sill, y1: spec.head });
  }
  return out;
}

/**
 * Placements determinísticos dos interiores (Fase 23 estendida):
 * MESMA saída da Fase 23 (door/items) + janelas por estrutura + escada/
 * mezanino nas estruturas grandes. A porta continua saindo do rng na MESMA
 * ordem (1 next por estrutura) — densidade só afeta a mobília.
 * @returns {{ scenarioId, structures: Array<{index, kind, door, windows, stairs?, items}>, counts }}
 */
export function interiorDressing(layout, scenario, { seed = 'interiors', density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:${seed}`);
  const accent = ACCENTS[scenario.id] ?? ACCENTS.CIGKV;
  const out = [];
  const counts = {};
  const bump = (k) => { counts[k] = (counts[k] ?? 0) + 1; };

  layout.structures.forEach((s, index) => {
    // IDENTIDADE 2026-12-13 — posto de sniper canônico vira casca acessível.
    // Spec FIXA (zero rng): a mobília das demais estruturas não se desloca.
    if (isSniperTower(s)) {
      const items = [
        { type: 'cratestack', u: 2.35, v: -2.35, rot: .4, s: 1 },
        { type: 'weaponsrack', u: .3, v: 2.55, rot: Math.PI, s: 1 },
      ];
      items.forEach((it) => bump(it.type));
      out.push({
        index, kind: s.kind, tower: true,
        door: { face: 'front', w: TOWER.doorW, h: TOWER.doorH, u: TOWER.doorU },
        windows: [
          { face: 'back', u0: -1.7, u1: 1.7, y0: TOWER.slitY0, y1: TOWER.slitY1 },
          { face: 'left', u0: -1.7, u1: 1.7, y0: TOWER.slitY0, y1: TOWER.slitY1 },
          { face: 'right', u0: -1.7, u1: 1.7, y0: TOWER.slitY0, y1: TOWER.slitY1 },
        ],
        towerStairs: towerStairsPlan(s),
        items,
      });
      return;
    }
    if (!SHELL_KINDS.has(s.kind)) return;
    const frontZ = s.d >= s.w;                      // MESMA regra do facadeDetails
    const spec = DOOR_SPEC[s.kind];
    const wallLen0 = frontZ ? s.w : s.d;            // comprimento da parede da porta
    const dw0 = Math.min(spec.w, wallLen0 * .5);
    const du = (rng.next() - .5) * Math.max(0, wallLen0 - dw0 - 2.4); // desloca a porta na parede
    // ACESSO REAL (auditoria Barburhen 2026-12-20): porta que abre num beco
    // selado contra a estrutura vizinha = interior inacessível (medido: prédio
    // urbano de Barburhen, porta a 1 m da torre, beco fechado nas pontas em
    // 3/6 seeds). O corredor da porta (3,6 m à frente do vão, largura do vão
    // + corpo) precisa estar livre de outra estrutura alta; se não estiver,
    // a porta muda de face (oposta primeiro) — mesmo rng, zero deslocamento
    // da mobília das demais estruturas. Visual/física leem spec.door (SSOT).
    const doorBlocked = (face, u, dw) => {
      const n = face === 'front' ? [0, -1] : face === 'back' ? [0, 1] : face === 'right' ? [1, 0] : [-1, 0];
      const c = face === 'front' ? [u, -s.d / 2] : face === 'back' ? [u, s.d / 2]
        : face === 'right' ? [s.w / 2, u] : [-s.w / 2, u];
      for (let t = 0.6; t <= 3.6; t += 0.6) {
        for (const off of [-(dw / 2 + 0.2), 0, dw / 2 + 0.2]) {
          const lx = c[0] + n[0] * t + (n[1] !== 0 ? off : 0);
          const lz = c[1] + n[1] * t + (n[0] !== 0 ? off : 0);
          const p = localPointToWorld(s, lx, lz);
          for (const o of layout.structures) {
            if (o === s || (o.h ?? 0) <= 1.25 || (o.yMin ?? 0) > 0.01) continue;
            const fw = o.rot ? o.d : o.w, fd = o.rot ? o.w : o.d;
            if (p.x > o.x - fw / 2 - 0.45 && p.x < o.x + fw / 2 + 0.45
              && p.z > o.z - fd / 2 - 0.45 && p.z < o.z + fd / 2 + 0.45) return true;
          }
        }
      }
      return false;
    };
    // escada/mezanino (geometria pura da casca): a porta nunca pode abrir
    // DENTRO da zona da escada — face esquerda com u na faixa da escada
    // selava a circulação do plano e zerava a mobília (medido 2026-12-20)
    let stairs = null;
    if (MEZZ_KINDS.has(s.kind) && Math.min(s.w, s.d) >= 11 && s.h >= 6) {
      const z1 = +(s.d * MEZZ.front).toFixed(3);
      const z0 = +(z1 - MEZZ.steps * MEZZ.run).toFixed(3);
      stairs = {
        x0: +(-s.w / 2 + T).toFixed(3),
        x1: +(-s.w / 2 + T + MEZZ.width).toFixed(3),
        z0, z1,
        mezzZ0: z1, mezzZ1: +(s.d / 2 - T).toFixed(3),
        height: MEZZ.height, rise: MEZZ.rise, steps: MEZZ.steps, run: MEZZ.run,
      };
    }
    const doorIntoStairs = (face, u, dw) => {
      if (!stairs) return false;
      // corredor interno da porta (3,1 m) × retângulo da escada+átrio
      const c = face === 'front' ? [u - dw / 2, -s.d / 2, u + dw / 2, -s.d / 2 + 3.1]
        : face === 'back' ? [u - dw / 2, s.d / 2 - 3.1, u + dw / 2, s.d / 2]
        : face === 'left' ? [-s.w / 2, u - dw / 2, -s.w / 2 + 3.1, u + dw / 2]
        : [s.w / 2 - 3.1, u - dw / 2, s.w / 2, u + dw / 2];
      return c[0] < stairs.x1 + 0.6 && c[2] > stairs.x0 - 0.6
        && c[1] < stairs.z1 + 0.6 && c[3] > stairs.z0 - 1.2;
    };
    const preferred = frontZ ? 'front' : 'right';
    const faceOrder = [preferred, preferred === 'front' ? 'back' : 'left',
      ...(frontZ ? ['right', 'left'] : ['front', 'back'])];
    let face = preferred, dw = dw0, doorU = du;
    for (const f of faceOrder) {
      const len = (f === 'front' || f === 'back') ? s.w : s.d;
      const w = Math.min(spec.w, len * .5);
      const u = Math.max(-(len - w) / 2 + 0.6, Math.min((len - w) / 2 - 0.6, du * (len / wallLen0)));
      if (!doorBlocked(f, u, w) && !doorIntoStairs(f, u, w)) { face = f; dw = w; doorU = u; break; }
    }
    const door = { face, w: +dw.toFixed(2), h: spec.h, u: +doorU.toFixed(2) };

    // janelas: faces que NÃO são a da porta (ruína/pavilhão ficam como eram)
    const windows = [];
    if (WINDOW_KINDS.has(s.kind)) {
      for (const f of ['front', 'back', 'left', 'right']) {
        if (f === door.face) continue;
        windows.push(...windowOpeningsForFace(s, f, false));
        if (MEZZ_KINDS.has(s.kind)) windows.push(...windowOpeningsForFace(s, f, true));
      }
    }

    // escada + mezanino: plano calculado acima (antes da escolha da porta)

    // limites internos (folga das paredes)
    const limU = s.w / 2 - 1.0, limV = s.d / 2 - 1.0;
    // corredor da porta (nada de mobília bloqueando a leitura da entrada)
    // margem cobre o RAIO da mobília (centro fora do corredor mas caixa
    // dentro dele travava a entrada — depot da estação, auditoria 2026-12-20)
    const inCorridor = (u, v, m = 2.05) => {
      if (face === 'front') return v < -(s.d / 2 - 3.1) && Math.abs(u - door.u) < dw / 2 + m;
      if (face === 'back') return v > (s.d / 2 - 3.1) && Math.abs(u - door.u) < dw / 2 + m;
      if (face === 'left') return u < -(s.w / 2 - 3.1) && Math.abs(v - door.u) < dw / 2 + m;
      return u > (s.w / 2 - 3.1) && Math.abs(v - door.u) < dw / 2 + m;
    };
    // Fase 24 — nada de mobília na escada nem no ÁTRIO de entrada dela
    // (balcão encostado na base selava a subida ao mezanino — D1 seed 99)
    const inStairs = (u, v) => stairs
      && u > stairs.x0 - 1.2 && u < stairs.x1 + 1.2 && v > stairs.z0 - 2.4 && v < stairs.z1 + 1.0;

    const items = [];
    // CIRCULAÇÃO GARANTIDA (auditoria de acesso 2026-12-20): cadeia de
    // mobília atravessada selava o interior (depot seed 314). BFS local
    // porta→centro (+ base da escada) com raio de pegada por item; item que
    // fecha o caminho é rejeitado. Determinístico, zero rng novo.
    const doorInner = face === 'front' ? [door.u, -s.d / 2 + 1]
      : face === 'back' ? [door.u, s.d / 2 - 1]
      : face === 'left' ? [-s.w / 2 + 1, door.u] : [s.w / 2 - 1, door.u];
    const circulationOk = (cand) => {
      const all = [...items, cand];
      const cs = 0.4, nx = Math.max(2, Math.floor((limU * 2) / cs)), nz = Math.max(2, Math.floor((limV * 2) / cs));
      const blocked = (ix, iz) => {
        const u = -limU + (ix + 0.5) * cs, v = -limV + (iz + 0.5) * cs;
        if (stairs && u > stairs.x0 - 0.3 && u < stairs.x1 + 0.3 && v > stairs.z0 && v < stairs.z1) return true;
        // raio cobre a maior pegada rotacionada (cratestack) + corpo do jogador
        return all.some((p) => Math.hypot(p.u - u, p.v - v) < 1.75);
      };
      const seen = new Set(), q = [];
      const six = Math.min(nx - 1, Math.max(0, Math.floor((doorInner[0] + limU) / cs)));
      const siz = Math.min(nz - 1, Math.max(0, Math.floor((doorInner[1] + limV) / cs)));
      q.push([six, siz]); seen.add(six + ',' + siz);
      // alvos: centro, base da escada E âncoras de loot dos 2 primeiros itens
      // (lootSpotsForStructure) — cadeia de mobília selava o loot num bolso
      // sem fechar o centro (depot Priadus seed 99, auditoria 2026-12-20)
      const lootAnchors = all.slice(0, 2).map((p) => [p.u + .55, p.v + .3]);
      let center = false, stairBase = !stairs;
      const lootOk = lootAnchors.map(() => false);
      while (q.length) {
        const [ix, iz] = q.pop();
        const u = -limU + (ix + 0.5) * cs, v = -limV + (iz + 0.5) * cs;
        if (Math.hypot(u, v) < 1.7) center = true;
        if (stairs && Math.hypot(u - (stairs.x0 + stairs.x1) / 2, v - (stairs.z0 - 1)) < 1.7) stairBase = true;
        lootAnchors.forEach(([lu, lv], li) => {
          if (Math.hypot(u - lu, v - lv) < 2.0) lootOk[li] = true; // raio de coleta 2,6 m
        });
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const jx = ix + dx, jz = iz + dz, k = jx + ',' + jz;
          if (jx < 0 || jz < 0 || jx >= nx || jz >= nz || seen.has(k) || blocked(jx, jz)) continue;
          seen.add(k); q.push([jx, jz]);
        }
      }
      return center && stairBase && lootOk.every(Boolean);
    };
    const fits = (u, v) => {
      if (Math.abs(u) > limU || Math.abs(v) > limV) return false;
      if (inCorridor(u, v)) return false;
      if (inStairs(u, v)) return false;
      // espaçamento pela PEGADA: centros a 1,5 m com caixas de 2,5 m selavam
      // o interior estreito (depot 10×5, auditoria de acesso 2026-12-20)
      if (items.some((p) => Math.hypot(p.u - u, p.v - v) < 2.4)) return false;
      return circulationOk({ u, v });
    };

    const recipe = { ...(KITS[s.kind] ?? {}) };
    recipe[accent.prop] = (recipe[accent.prop] ?? 0) + 1;   // acento do mundo entra sempre
    let budget = Math.max(2, maxItemsFor(s)); // mobília sólida invariante por preset (e a porta da próxima estrutura não desloca com o tier)
    if (Math.min(s.w, s.d) <= 5.5) budget = Math.min(budget, 2); // casca estreita: circular > encher
    for (const [type, count] of Object.entries(recipe)) {
      if (budget <= 0) break;
      const n = Math.max(1, Math.min(budget, count));
      for (let i = 0; i < n && budget > 0; i++) {
        let placed = false;
        for (let t = 0; t < 14 && !placed; t++) {
          const u = (rng.next() * 2 - 1) * limU;
          const v = (rng.next() * 2 - 1) * limV;
          if (!fits(u, v)) continue;
          items.push({ type, u: +u.toFixed(2), v: +v.toFixed(2), rot: +(rng.next() * Math.PI * 2).toFixed(3), s: +(0.9 + rng.next() * 0.25).toFixed(2) });
          bump(type);
          budget--; placed = true;
        }
        if (!placed) break;
      }
    }
    out.push({ index, kind: s.kind, door, windows, stairs: stairs ?? undefined, items });
  });

  return { scenarioId: scenario.id, structures: out, counts };
}


// ============================================================================
// IDENTIDADE BARBURHEN 2026-12-13 — TORRE DE SNIPER ACESSÍVEL.
// Veredito do Lucas: "torre inacessível". Causa: os 10 postos de sniper
// canônicos (kind 'tower', 7×7×11) não estavam em SHELL_KINDS — caixa sólida
// sem porta/escada. Agora a torre canônica vira casca habitável: porta real
// (folha metálica destrutível), escada interna em caracol quadrado (4 lances
// encostados nas paredes + patamares de canto), plataforma de telhado
// pisável com parapeto e fendas de sniper no topo. Gate estrito por
// canonicalType==='sniper': torres genéricas de outros mundos não mudam.
// O plano é PURO e determinístico (zero rng — não desloca mobília alheia);
// física (hollowAccess), visual (interiors3d) e loot leem o MESMO plano.
export function isSniperTower(s) {
  return s?.kind === 'tower' && s?.canonicalType === 'sniper';
}

export const TOWER = Object.freeze({
  doorW: 1.3, doorH: 2.4, doorU: -2.59,     // porta na face front, alinhada ao lance 1
  flightW: 1.3, stepsPerFlight: 12, run: .36,
  slitY0: 9.85, slitY1: 10.65,              // fendas de sniper no topo
  parapetH: 1.05,
});

/**
 * Geometria local da escada/telhado da torre (retângulos em coords locais,
 * origem no centro da pegada, y a partir da base). 4 lances sobem em
 * caracol quadrado: esquerda (+z) → fundo (+x) → direita (−z) → frente (−x),
 * chegando ao telhado pelo alçapão do canto frontal-esquerdo.
 * @returns {{ flights, floors, colliders, roofY }} floors/colliders locais
 *          {x0,x1,z0,z1,y} / {x0,x1,z0,z1,y0,y1,kind}
 */
export function towerStairsPlan(s) {
  const hw = s.w / 2, hd = s.d / 2;
  const ix = hw - T, iz = hd - T;                    // meia-extensão interna (3,24)
  const fw = TOWER.flightW, steps = TOWER.stepsPerFlight, run = TOWER.run;
  const rise = (s.h / 4) / steps;                    // 11 m / 48 degraus ≈ .229
  const flightLen = steps * run;                     // 4,32 m
  const a1 = iz - fw;                                // fim do lance (1,94)
  const a0 = a1 - flightLen;                         // início do lance (−2,38)
  const floors = [], colliders = [], flights = [];
  // lance genérico: faixa encostada numa parede, subindo ao longo do eixo.
  // rect: { b0,b1 faixa transversal, a0,a1 faixa longitudinal, inner borda interna }
  const flight = (rect, axis, dir, baseY) => {
    const stepRects = [];
    for (let k = 0; k < steps; k++) {
      const lo = dir > 0 ? rect.a0 + k * run : rect.a1 - (k + 1) * run;
      const top = +(baseY + rise * (k + 1)).toFixed(3);
      const r = axis === 'z'
        ? { x0: rect.b0, x1: rect.b1, z0: +lo.toFixed(3), z1: +(lo + run).toFixed(3), y: top }
        : { x0: +lo.toFixed(3), x1: +(lo + run).toFixed(3), z0: rect.b0, z1: rect.b1, y: top };
      stepRects.push(r);
      floors.push(r);
    }
    flights.push({ axis, dir, baseY, topY: +(baseY + rise * steps).toFixed(3), steps: stepRects, ...rect });
    // guarda-corpo interno (cintura): impede cair no vão central e entrar
    // por dentro dos degraus; tiro por cima continua livre. ENCURTADO na
    // chegada (−0,9 m): o guarda-corpo inteiro bloqueava a CURVA do patamar
    // seguinte (círculo do jogador r=0,45 contra a ponta do berço — provado
    // na simulação de subida, travava no L2).
    const inner = rect.inner;
    const g0 = dir > 0 ? rect.a0 : rect.a0 + 1.1;
    const g1 = dir > 0 ? rect.a1 - 1.1 : rect.a1;
    colliders.push(axis === 'z'
      ? { x0: inner - .09, x1: inner + .09, z0: g0, z1: g1, y0: baseY, y1: +(baseY + rise * steps + .55).toFixed(3), kind: 'stringer' }
      : { x0: g0, x1: g1, z0: inner - .09, z1: inner + .09, y0: baseY, y1: +(baseY + rise * steps + .55).toFixed(3), kind: 'stringer' });
  };
  const q = s.h / 4;
  flight({ b0: -ix, b1: -ix + fw, a0, a1, inner: -ix + fw }, 'z', 1, 0);          // F1 esquerda, sobe +z
  floors.push({ x0: -ix, x1: -ix + fw, z0: iz - fw, z1: iz, y: q });              // patamar L1
  flight({ b0: iz - fw, b1: iz, a0: -ix + fw, a1: -ix + fw + flightLen, inner: iz - fw }, 'x', 1, q); // F2 fundo, sobe +x
  floors.push({ x0: ix - fw, x1: ix, z0: iz - fw, z1: iz, y: 2 * q });            // patamar L2
  flight({ b0: ix - fw, b1: ix, a0, a1, inner: ix - fw }, 'z', -1, 2 * q);         // F3 direita, sobe −z
  floors.push({ x0: ix - fw, x1: ix, z0: -iz, z1: -iz + fw, y: 3 * q });          // patamar L3
  flight({ b0: -iz, b1: -iz + fw, a0, a1, inner: -iz + fw }, 'x', -1, 3 * q);      // F4 frente, sobe −x
  // telhado pisável (alçapão aberto no canto frontal-esquerdo, chegada do F4)
  floors.push({ x0: -hw, x1: hw, z0: -iz + fw, z1: hd, y: s.h, roof: true });
  floors.push({ x0: -ix + fw, x1: hw, z0: -hd, z1: -iz + fw, y: s.h, roof: true });
  // parapeto (collider) nas 4 bordas do telhado
  const py0 = s.h, py1 = +(s.h + TOWER.parapetH).toFixed(3);
  colliders.push(
    { x0: -hw, x1: hw, z0: -hd, z1: -iz, y0: py0, y1: py1, kind: 'parapet' },
    { x0: -hw, x1: hw, z0: iz, z1: hd, y0: py0, y1: py1, kind: 'parapet' },
    { x0: -hw, x1: -ix, z0: -iz, z1: iz, y0: py0, y1: py1, kind: 'parapet' },
    { x0: ix, x1: hw, z0: -iz, z1: iz, y0: py0, y1: py1, kind: 'parapet' },
  );
  return { flights, floors, colliders, roofY: s.h, rise: +rise.toFixed(4), flightLen };
}

// ============================================================================
// Fase 24 — COLLIDERS OCOS + FLOORS (pura, consumida por getWorldLayout)
// ============================================================================

// ============================================================================
// Fase 25 — PORTAS DESTRUTÍVEIS + LOOT INTERIOR (puro, consumido por
// getWorldLayout → sim3d/room3d e pelo visual interiors3d)
// ============================================================================

// estruturas COM porta destrutível (painel físico no vão): ruína não tem porta
// (abertura livre temática) e pavilhão não tem paredes — ambos ficam abertos.
export const DOOR_KINDS = new Set(['barrack', 'hangar', 'warehouse', 'depot', 'building', 'tower']); // tower: só postos de sniper têm spec (gate canonicalType)

/**
 * Painel de porta de UMA estrutura: AABB do VÃO da porta (mesma matemática
 * das paredes ocas) + centro/rotação para o visual. O sim materializa o painel
 * como collider DINÂMICO (sim3d.DOOR / room3d) enquanto hp > 0.
 * @returns {{ id, index, kind, x, z, rot, w, h, hw, hd, yMin, yMax } | null}
 */
export function doorPanelFor(s, spec) {
  if (!DOOR_KINDS.has(s.kind)) return null;
  const face = spec.door.face;
  const axis = wallAxis(s, face);
  const band = wallBand(s, face);
  const dw = spec.door.w, dh = spec.door.h, doorC = spec.door.u;
  const aabb = localRectToWorldAabb(s, axis, doorC - dw / 2, doorC + dw / 2, band.v0, band.v1, s.yMin ?? 0, (s.yMin ?? 0) + dh, 'door');
  // centro do painel: axis 'x' → u corre em lx; axis 'z' → u corre em lz
  const bandMid = (band.v0 + band.v1) / 2;
  const c = axis === 'x' ? localPointToWorld(s, doorC, bandMid) : localPointToWorld(s, bandMid, doorC);
  return {
    id: `door-${spec.index}`, index: spec.index, kind: s.kind,
    x: c.x, z: c.z, rot: s.rot ?? 0, w: dw, h: dh,
    hw: (aabb.maxX - aabb.minX) / 2, hd: (aabb.maxZ - aabb.minZ) / 2,
    yMin: aabb.yMin, yMax: aabb.yMax,
  };
}

// zona de loot por distrito — MESMA regra do layout3d (distrito mais próximo)
const ZONE_BY_KIND = { armory: 'armory', proving: 'extraction', park: 'park', industrial: 'industrial', terminal: 'extraction' };
function lootZoneForPoint(layout, x, z) {
  const districts = layout.districts ?? [];
  let best = districts[0], bestD = Infinity;
  for (const d of districts) {
    const dist = Math.hypot(x - d.cx, z - d.cz);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return { sectorId: best?.kind ?? 'armory', sectorName: best?.name ?? '—', lootZone: ZONE_BY_KIND[best?.kind] ?? 'extraction' };
}

/**
 * Spots de loot INTERIOR de UMA estrutura (deriva do dressing — ZERO rng novo:
 * offsets fixos ao lado da mobília + centro da laje no mezanino).
 * - chão: até 2 spots junto aos 2 primeiros móveis (y = piso + 0,55);
 * - mezanino: 1 spot no CENTRO da laje (longe da chegada da escada, do
 *   guarda-corpo e das bordas) — y = 2,4 + 0,55 (só pegável em cima).
 */
export function lootSpotsForStructure(layout, s, spec) {
  const spots = [];
  const push = (x, z, y, mezzanine) => {
    spots.push({ x: +x.toFixed(2), z: +z.toFixed(2), y, interior: true, mezzanine, index: spec.index, ...lootZoneForPoint(layout, x, z) });
  };
  for (const item of (spec.items ?? []).slice(0, 2)) {
    const p = localPointToWorld(s, item.u + .55, item.v + .3);
    push(p.x, p.z, (s.yMin ?? 0) + .55, false);
  }
  if (spec.stairs) {
    const st = spec.stairs;
    const mz = st.mezzZ0 + (st.mezzZ1 - st.mezzZ0) * .45;
    const p = localPointToWorld(s, 0, mz);
    push(p.x, p.z, +(st.height + .55).toFixed(3), true);
  }
  if (spec.towerStairs) {
    // recompensa do topo: loot no centro do telhado (só pegável lá em cima)
    const p = localPointToWorld(s, .6, .6);
    push(p.x, p.z, +(spec.towerStairs.roofY + .55).toFixed(3), true);
  }
  return spots;
}

const EPS = 1e-4;

// ============================================================================
// Fase 25 — PORTAS FUNCIONAIS (pura): abrir/fechar com E, destrutíveis.
// A Fase 24 deixou o vão da porta LIVRE (dá pra entrar); a Fase 25 coloca uma
// FOLHA no vão: fechada ela colide (movimento/balas/LOS), aberta ela balança
// para dentro (só visual — não colide, como no Free Fire) e destruída some
// para sempre. Estado autoritativo vive em sim3d/room3d; ESTE módulo fornece
// a GEOMETRIA determinística do vão (fonte única p/ física e visual).
// ============================================================================

// mecânica da porta — MESMOS números em sim offline, MatchRoom3D e visual
export const DOOR_MECH = {
  hp: 200,            // vida da folha DE MADEIRA (pistola ~10 balas; granada no epicentro derruba)
  interactRange: 2.3, // alcance do E (m, centro do vão → ator)
  toggleCooldown: .6, // s entre toggles (anti-thrash de tecla/bot)
  leafGap: .12,       // folha um pouco menor que o vão (não raspa no batente)
  openAngle: 1.92,    // rad (~110°) — abertura para DENTRO do interior
  openSpeed: 8.5,     // ganho do animator visual (exponencial) — ~0,35 s p/ 95% do curso
};

// Fase 25.1/26 — MATERIAL da folha por tipo de estrutura: hangar e DEPOT
// recebem porta METÁLICA (hp/melee específicos vivem no sim3d.DOOR —
// convenção do repo); os demais interiores seguem com madeira.
// Fase 26 (depot): o depósito guarda material sensível — folha metálica de
// rolete tem a MESMA leitura industrial do hangar e cobra munição de entrada.
export function doorMaterialOf(kind) { return (kind === 'hangar' || kind === 'depot' || kind === 'tower') ? 'metal' : 'wood'; }

/**
 * Vãos de porta em COORDENADAS DE MUNDO — um por estrutura-casca. Consumido por:
 *  - sim3d/room3d: folha DINÂMICA (doorBoxCollider quando fechada) + interação
 *    contextual (E) + pathing de bots por portas;
 *  - interiors3d: folha visual com dobradiça (MESMO vão).
 * Campos: id, structIndex, kind, x/z (centro do vão no plano da parede),
 * yMin (base), w/h (folha), nx/nz (normal EXTERIOR unitária), hx/hz (dobradiça,
 * visual), horizontal (vão corre em X local), rot + pegada (fx/fz/fw/fd)
 * p/ footprintHas (pathing de bots).
 */
export function doorwaysOf(layout, dressing) {
  const out = [];
  for (const spec of dressing.structures) {
    const s = layout.structures[spec.index];
    // quiosque: só 4 postes + telhado — sem parede, sem vão, sem folha
    if (s.kind === 'pavilion') continue;
    const { face, w: dw, h: dh, u } = spec.door;
    const horizontal = face === 'front' || face === 'back';
    // centro do vão NO MEIO da espessura da parede (espaço local) — folha e
    // collider centram no mesmo plano (T/2 da face externa para dentro)
    const plane = face === 'front' ? -s.d / 2 + T / 2 : face === 'back' ? s.d / 2 - T / 2 : face === 'right' ? s.w / 2 - T / 2 : -s.w / 2 + T / 2;
    const cxl = horizontal ? u : plane;
    const czl = horizontal ? plane : u;
    const c = localPointToWorld(s, cxl, czl);
    // normal EXTERIOR: rotaciona o deslocamento normal (local) p/ mundo
    const nxl = face === 'right' ? 1 : face === 'left' ? -1 : 0;
    const nzl = face === 'front' ? -1 : face === 'back' ? 1 : 0;
    const n = localPointToWorld(s, cxl + nxl, czl + nzl);
    let nx = n.x - c.x, nz = n.z - c.z;
    const nl = Math.hypot(nx, nz) || 1; nx = +(nx / nl).toFixed(4); nz = +(nz / nl).toFixed(4);
    // dobradiça no batente u0 (visual; lado determinístico do vão)
    const hL = horizontal ? [u - dw / 2, plane] : [plane, u - dw / 2];
    const hw = localPointToWorld(s, hL[0], hL[1]);
    out.push({
      id: `door-${spec.index}`,
      structIndex: spec.index,
      index: spec.index, // FIX Fase 25/29 — alias de compatibilidade (testes e
                         // consumidores legados leem .index; canônico é structIndex)
      kind: s.kind,
      x: +c.x.toFixed(3), z: +c.z.toFixed(3),
      yMin: s.yMin,
      // FIX Fase 25/29 — campos legados que o refactor deixou de emitir:
      // yMax (mira/pitch de tiro no painel), hw/hd (meia-extensão do vão p/
      // doorCollider legado e HUD). doorBoxCollider continua canônico.
      yMax: +(s.yMin + dh).toFixed(3),
      hw: +(dw / 2).toFixed(3),
      hd: +(T / 2).toFixed(3),
      w: dw, h: dh,
      nx, nz,
      hx: +hw.x.toFixed(3), hz: +hw.z.toFixed(3),
      horizontal,
      rot: s.rot ?? 0,
      fx: s.x, fz: s.z, fw: s.w, fd: s.d,   // pegada da estrutura (pathing)
    });
  }
  return out;
}

// ============================================================================
// Fase 26 — JANELAS DESTRUTÍVEIS (pura): o vidro vira PAINEL com HP.
// A Fase 24 deixou a faixa de janela como VÃO aberto (balas/LOS passavam);
// a Fase 26 coloca VIDRO nela: intacto ele RACHA com bala (para o projétil)
// e ESTILHAÇA no segundo impacto (a bala então SEGUE com dano cheio) —
// corpo-a-corpo e granada estilhaçam na hora. LOS NUNCA é bloqueada pelo
// vidro (transparente — bots enxergam e atiram pelas janelas como antes);
// o bloqueio é só BALÍSTICO enquanto o vidro está íntegro.
// Estado autoritativo vive em sim3d/room3d (como as folhas de porta);
// ESTE módulo fornece a geometria determinística do painel (fonte única).
// ============================================================================

// mecânica do vidro — MESMOS números em sim offline, MatchRoom3D e visual
export const WINDOW_MECH = {
  hp: 30,             // vida do vidro (g19 22 dmg racha; m4/ak estilhaçam no 1º tiro)
  interactRange: 2.3, // alcance do E (consistente com a porta)
};

/**
 * Painéis de VIDRO em COORDENADAS DE MUNDO — um por abertura de spec.windows
 * (determinístico: id `win-<estrutura>-<k>` na ordem do dressing). MESMO
 * plano de parede do doorwaysOf (centro da espessura T/2).
 * Campos: id, structIndex/index, kind, x/z (centro do painel), y0/y1 (banda
 * vertical MUNDIAL), w/h (vão), nx/nz (normal EXTERIOR), horizontal, rot e
 * pegada da estrutura (fx/fz/fw/fd) p/ HUD/consultas.
 */
export function windowPanelsOf(layout, dressing) {
  const out = [];
  for (const spec of dressing.structures) {
    const s = layout.structures[spec.index];
    const wins = spec.windows ?? [];
    if (!wins.length) continue;
    const yBase = s.yMin ?? 0;
    wins.forEach((win, k) => {
      const face = win.face;
      const horizontal = face === 'front' || face === 'back';
      // centro do painel NO MEIO da espessura da parede — MESMO plano das folhas
      const plane = face === 'front' ? -s.d / 2 + T / 2 : face === 'back' ? s.d / 2 - T / 2 : face === 'right' ? s.w / 2 - T / 2 : -s.w / 2 + T / 2;
      const uc = (win.u0 + win.u1) / 2;
      const cxl = horizontal ? uc : plane;
      const czl = horizontal ? plane : uc;
      const c = localPointToWorld(s, cxl, czl);
      // normal EXTERIOR (mesma rotação das folhas de porta)
      const nxl = face === 'right' ? 1 : face === 'left' ? -1 : 0;
      const nzl = face === 'front' ? -1 : face === 'back' ? 1 : 0;
      const n = localPointToWorld(s, cxl + nxl, czl + nzl);
      let nx = n.x - c.x, nz = n.z - c.z;
      const nl = Math.hypot(nx, nz) || 1; nx = +(nx / nl).toFixed(4); nz = +(nz / nl).toFixed(4);
      out.push({
        id: `win-${spec.index}-${k}`,
        structIndex: spec.index,
        index: spec.index, // alias de compatibilidade (mesmo contrato das folhas)
        kind: s.kind,
        x: +c.x.toFixed(3), z: +c.z.toFixed(3),
        y0: +(yBase + win.y0).toFixed(3), y1: +(yBase + win.y1).toFixed(3),
        yMin: +(yBase + win.y0).toFixed(3), yMax: +(yBase + win.y1).toFixed(3),
        w: +(win.u1 - win.u0).toFixed(3), h: +(win.y1 - win.y0).toFixed(3),
        nx, nz, horizontal,
        rot: s.rot ?? 0,
        fx: s.x, fz: s.z, fw: s.w, fd: s.d,
      });
    });
  }
  return out;
}

/**
 * Collider do vidro ÍNTEGRO (AABB de mundo, marcado com windowId p/ dano de
 * bala/explosão). Destruído => null (balas/LOS/movimento passam livres).
 * Vidro NUNCA entra no caminho da LOS — os consumidores (sim3d/room3d
 * #hasLos) pulam colliders kind === 'window' explicitamente.
 */
export function windowBoxCollider(win, ignoreDestroyed = false) {
  if (!win || (win.destroyed && !ignoreDestroyed)) return null;
  const c = Math.abs(Math.cos(win.rot ?? 0)), s = Math.abs(Math.sin(win.rot ?? 0));
  const ax = win.horizontal ? c : s;
  const az = win.horizontal ? s : c;
  const hx = (ax * win.w) / 2 + Math.abs(win.nx) * (T / 2);
  const hz = (az * win.w) / 2 + Math.abs(win.nz) * (T / 2);
  return {
    minX: win.x - hx, maxX: win.x + hx,
    minZ: win.z - hz, maxZ: win.z + hz,
    yMin: win.y0, yMax: win.y1,
    kind: 'window', windowId: win.id,
  };
}

/**
 * Collider da folha FECHADA (AABB de mundo, marcado com doorId p/ dano de
 * bala/explosão). Aberta/destruída => null (não colide — o movimento atravessa,
 * balas passam, LOS enxerga). Rotação axis-aligned (0/90°) => AABB exato.
 */
export function doorBoxCollider(door) {
  if (!door || door.open || door.destroyed) return null;
  const c = Math.abs(Math.cos(door.rot ?? 0)), s = Math.abs(Math.sin(door.rot ?? 0));
  // extensão do vão no mundo: horizontal corre em X local; senão em Z local.
  // A ESPESSURA corre na direção da normal (parede) — T/2 para cada lado.
  const ax = door.horizontal ? c : s;
  const az = door.horizontal ? s : c;
  const hx = (ax * door.w) / 2 + Math.abs(door.nx) * (T / 2);
  const hz = (az * door.w) / 2 + Math.abs(door.nz) * (T / 2);
  return {
    minX: door.x - hx, maxX: door.x + hx,
    minZ: door.z - hz, maxZ: door.z + hz,
    yMin: door.yMin, yMax: door.yMin + door.h,
    kind: 'door', doorId: door.id,
  };
}

/**
 * Ponto dentro da PEGADA da estrutura dona da porta (espaço local por inversa
 * da rotação Y — usada pela IA p/ saber quem está "de dentro" vs "de fora").
 */
export function footprintHas(door, x, z, margin = 0) {
  const dx = x - door.fx, dz = z - door.fz;
  const c = Math.cos(door.rot ?? 0), s = Math.sin(door.rot ?? 0);
  const lx = c * dx - s * dz, lz = s * dx + c * dz;
  return Math.abs(lx) <= door.fw / 2 + margin && Math.abs(lz) <= door.fd / 2 + margin;
}

/**
 * Decompõe as estruturas-casca em paredes (com vão de porta REAL e faixas de
 * janela), postes de pavilhão, escada/mezanino e guarda-corpo — tudo em AABBs
 * de mundo. Estruturas SEM casca preservam o collider sólido original.
 *
 * @param {object} layout getWorldLayout (mutações: nenhuma — retorna novo array)
 * @param {object} scenario resolveScenario(id)
 * @param {{ dressing?: object }} opts plano de interiores pré-computado (testes)
 * @returns {{ colliders, floors, dressing, replaced, windows, mezzanines, shells }}
 */
export function hollowAccess(layout, scenario, opts = {}) {
  const dressing = opts.dressing ?? interiorDressing(layout, scenario, { density: 1 });
  const shellByIndex = new Map(dressing.structures.map((sp) => [sp.index, sp]));
  const colliders = [];
  const floors = [];
  let windows = 0, mezzanines = 0;
  // Fase 24 — IDEMPOTENTE: layout já oco (cache) traz os sólidos originais em
  // baseColliders; hollowAccess sempre parte dos sólidos, nunca dos segmentos.
  const legacyColliders = layout.baseColliders ?? layout.colliders;
  const doors = [];
  const lootSpots = [];

  layout.structures.forEach((s, i) => {
    const spec = shellByIndex.get(i);
    const legacy = legacyColliders[i];
    if (!spec) {
      if (legacy) colliders.push(legacy);                 // estrutura sólida: intocada
      return;
    }
    // Fase 25 — porta destrutível (painel no vão) + loot interior (chão/mezanino)
    const panel = doorPanelFor(s, spec);
    if (panel) doors.push(panel);
    lootSpots.push(...lootSpotsForStructure(layout, s, spec));
    // fail-safe: o collider legado DEVE ser a pegada da estrutura (lockstep
    // addBox). Se não for (layout futuro), mantém sólido — nunca "mundo furado".
    if (legacy) {
      // pegada no mundo troca w↔d com rot 90° (collider do layout idem)
      const fw = Math.abs(Math.sin(s.rot ?? 0)) > .5 ? s.d : s.w;
      const fd = Math.abs(Math.sin(s.rot ?? 0)) > .5 ? s.w : s.d;
      const match = Math.abs(legacy.minX - (s.x - fw / 2)) < EPS
        && Math.abs(legacy.maxX - (s.x + fw / 2)) < EPS
        && Math.abs(legacy.minZ - (s.z - fd / 2)) < EPS
        && Math.abs(legacy.maxZ - (s.z + fd / 2)) < EPS;
      if (!match) { colliders.push(legacy); return; }
    }

    const ruin = s.kind === 'ruin';
    const pavilion = s.kind === 'pavilion';

    if (pavilion) {
      // quiosque: 4 postes no lugar da caixa sólida (a cobertura é visual) —
      // centros NO ESPAÇO LOCAL e rotacionados p/ mundo (rot 0/90°)
      const p = .3;
      for (const [px, pz] of [[-s.w / 2 + p, -s.d / 2 + p], [s.w / 2 - p, -s.d / 2 + p], [-s.w / 2 + p, s.d / 2 - p], [s.w / 2 - p, s.d / 2 - p]]) {
        const c = localPointToWorld(s, px, pz);
        colliders.push({ minX: c.x - p, maxX: c.x + p, minZ: c.z - p, maxZ: c.z + p, yMin: s.yMin, yMax: s.yMin + s.h, kind: s.kind });
      }
      return;
    }

    const doorFace = spec.door.face;
    const dw = spec.door.w, dh = spec.door.h;
    for (const face of ['front', 'back', 'left', 'right']) {
      const axis = wallAxis(s, face);
      const band = wallBand(s, face);
      const len = (face === 'front' || face === 'back') ? s.w : s.d;

      if (face === doorFace) {
        // porta: 2 segmentos de altura total + verga (colidível p/ balas)
        const doorC = spec.door.u;
        const leftW = (len / 2 + doorC) - dw / 2;
        const rightW = (len / 2 - doorC) - dw / 2;
        if (leftW > .05) colliders.push(localRectToWorldAabb(s, axis, -len / 2, -len / 2 + leftW, band.v0, band.v1, 0, s.h));
        if (rightW > .05) colliders.push(localRectToWorldAabb(s, axis, len / 2 - rightW, len / 2, band.v0, band.v1, 0, s.h));
        if (!ruin && s.h - dh > .4) {
          colliders.push(localRectToWorldAabb(s, axis, doorC - dw / 2, doorC + dw / 2, band.v0, band.v1, dh, s.h));
        }
        continue;
      }

      if (ruin) {
        // ruína: face inteira sólida (paredes quebradas continuam decorativas —
        // a ENTRADA real fica na porta; comportamento Fase 23 preservado)
        colliders.push(localRectToWorldAabb(s, axis, -len / 2, len / 2, band.v0, band.v1, 0, s.h));
        continue;
      }

      const open = spec.windows.filter((w) => w.face === face);
      if (!open.length) {
        colliders.push(localRectToWorldAabb(s, axis, -len / 2, len / 2, band.v0, band.v1, 0, s.h));
        continue;
      }
      // face com janelas: decomposição por FAIXAS VERTICAIS — peitoril (0→sill),
      // montantes ENTRE vãos (banda aberta p/ balas/LOS), espelho entre bandas
      // (lower→upper) e parapeito acima da última. Cada faixa ganha TODOS os
      // sólidos entre seus vãos — lower e upper nunca se sobrepõem.
      const sorted = [...open].sort((a, b) => a.u0 - b.u0);
      const cuts = [...new Set([0, ...sorted.flatMap((w) => [w.y0, w.y1]).filter((y) => y > 0 && y < s.h), s.h])].sort((a, b) => a - b);
      for (let ci = 0; ci < cuts.length - 1; ci++) {
        const ya = cuts[ci], yb = cuts[ci + 1];
        if (yb - ya < .05) continue;
        // vãos que CUBREM esta faixa vertical (exact match — mesmas specs)
        const covering = sorted.filter((w) => Math.abs(w.y0 - ya) < EPS || (w.y0 <= ya + EPS && w.y1 >= yb - EPS));
        if (!covering.length) {
          colliders.push(localRectToWorldAabb(s, axis, -len / 2, len / 2, band.v0, band.v1, ya, yb));
          continue;
        }
        let cursor = -len / 2;
        for (const w of covering.sort((a, b) => a.u0 - b.u0)) {
          if (w.u0 - cursor > .05) colliders.push(localRectToWorldAabb(s, axis, cursor, w.u0, band.v0, band.v1, ya, yb));
          cursor = Math.max(cursor, w.u1);
        }
        if (len / 2 - cursor > .05) colliders.push(localRectToWorldAabb(s, axis, cursor, len / 2, band.v0, band.v1, ya, yb));
      }
      windows += sorted.length;
    }

    // escada + mezanino: degraus = FLOORS (pisáveis); laje = collider + floor;
    // guarda-corpo = collider alto na borda frontal (exceto a chegada da escada)
    const st = spec.stairs;
    if (st) {
      mezzanines++;
      // (u corre em lx → axis 'x': primeiro par = faixa em X, segundo = faixa em Z)
      for (let k = 0; k < st.steps; k++) {
        const zA = st.z0 + k * st.run, zB = zA + st.run;
        const top = +(st.rise * (k + 1)).toFixed(3);
        const f = localRectToWorldAabb(s, 'x', st.x0, st.x1, zA, zB, top - st.rise, top, 'step');
        floors.push({ minX: f.minX, maxX: f.maxX, minZ: f.minZ, maxZ: f.maxZ, yMax: top });
      }
      const slab = localRectToWorldAabb(s, 'x', -s.w / 2 + T, s.w / 2 - T, st.mezzZ0, st.mezzZ1, st.height - .25, st.height, 'mezz');
      colliders.push(slab);
      floors.push({ minX: slab.minX, maxX: slab.maxX, minZ: slab.minZ, maxZ: slab.maxZ, yMax: st.height });
      // guarda-corpo: borda frontal da laje, da chegada da escada até a parede direita
      const rail = localRectToWorldAabb(s, 'x', st.x1, s.w / 2 - T, st.mezzZ0 - .09, st.mezzZ0 + .09, st.height, st.height + 1.02, 'railing');
      colliders.push(rail);
      // berço lateral da escada: impede entrar POR DENTRO dos degraus
      const stringer = localRectToWorldAabb(s, 'x', st.x1, st.x1 + .24, st.z0, st.z1, 0, st.height, 'stringer');
      colliders.push(stringer);
    }

    // IDENTIDADE 2026-12-13 — escada/telhado da torre de sniper: degraus,
    // patamares e plataforma viram FLOORS; guarda-corpos e parapeto viram
    // colliders. Mesmos retângulos locais do visual (towerStairsPlan).
    const ts = spec.towerStairs;
    if (ts) {
      mezzanines++;
      for (const f of ts.floors) {
        const w = localRectToWorldAabb(s, 'x', f.x0, f.x1, f.z0, f.z1, f.y - .25, f.y, f.roof ? 'roof' : 'step');
        floors.push({ minX: w.minX, maxX: w.maxX, minZ: w.minZ, maxZ: w.maxZ, yMax: f.y });
      }
      for (const c of ts.colliders) {
        colliders.push(localRectToWorldAabb(s, 'x', c.x0, c.x1, c.z0, c.z1, c.y0, c.y1, c.kind));
      }
    }
  });

  // Fase 25 — spots de loot no chão NUNCA dentro de collider (ex.: postes do
  // pavilhão, props sobrepostos pelo layout): nudge determinístico em direção
  // ao centro da estrutura e, se ainda bloqueado, o spot é DESCARTADO — um
  // loot dentro de sólido é inalcançável (polui o mapa sem gameplay).
  const lootSpotsFree = [];
  for (const spot of lootSpots) {
    const s = layout.structures[spot.index];
    if (!spot.mezzanine) {
      for (let nudge = 0; nudge < 3; nudge++) {
        const blocked = colliders.some((c) => c.yMin < spot.y + .4 && c.yMax > spot.y - .2
          && spot.x >= c.minX && spot.x <= c.maxX && spot.z >= c.minZ && spot.z <= c.maxZ);
        if (!blocked) break;
        spot.x = +(spot.x + (s.x - spot.x) * .35).toFixed(2);
        spot.z = +(spot.z + (s.z - spot.z) * .35).toFixed(2);
      }
    }
    const blocked = colliders.some((c) => c.yMin < spot.y + .4 && c.yMax > spot.y - .2
      && spot.x >= c.minX && spot.x <= c.maxX && spot.z >= c.minZ && spot.z <= c.maxZ);
    if (!blocked) lootSpotsFree.push(spot);
  }
  // MEZANINO PRIMEIRO: o loot do piso alto é a recompensa-assinatura dos
  // interiores — o cap do consumidor (sim/room3d) nunca o deixa de fora.
  // sort é STABLE em V8: a ordem original dos spots de chão se preserva.
  lootSpotsFree.sort((a, b) => (b.mezzanine ? 1 : 0) - (a.mezzanine ? 1 : 0));

  return { colliders, floors, dressing, replaced: shellByIndex.size, windows, mezzanines, shells: shellByIndex.size, doors, lootSpots: lootSpotsFree };
}
