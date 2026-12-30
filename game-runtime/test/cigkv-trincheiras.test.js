// Khaaos Run — Frente B (2026-12-17): TRINCHEIRAS do CIGKV (cânone RTF:
// Campo de Instrução de Guerra, enclave fortificado; Proving Grounds com
// emboscadas/zonas seguras de ataque; perímetro povoado — refino Lucas).
//
// 6 linhas em zigzag (travessas) com parapeito de sacos de areia 1,18 m,
// parados traseiro 0,92 m, revestimento de tábuas, degrau de tiro,
// duckboards, spoil e acesso traseiro com rampa/escada — flanco da
// aproximação ao Proving, perímetro N/O/L e acesso sul do desembarque.
// Colliders derivados do MESMO plano puro do visual (trenchPlan.js):
// cobertura real (movimento + LOS), interior livre, vão de acesso,
// extremidades abertas e vault sobre o parapeito — entrar/sair sem
// travar, sem fechar via/rota de bot/spawn.
//
// Orçamento low medido (seed CIGKV-3D-01, frame real do chunking E1,
// por pose com chegada fresca + sequencial spawn→centro): família
// fundida 3 draws/linha cullável a 80 m (linhas >196 m entre centros ⇒
// ≤3 draws de família visíveis em qualquer pose), 540 tris; draws spawn
// 371→371, centro sequencial 447→447 (família cullada), proving +3,
// pátio/parque/vila/perímetro N/L/O/S sem delta; tris da cena (contagem
// sceneStats) seed 555 181.774→178.154 ≤182k — família +540 financiada
// pelos anéis torus do toco (segmentos menores, −4,16k; vegetation3d);
// zero PointLight novo e zero textura nova (materiais reusados).
// Poses interiores já acima de 450 na main (arco sul ~471, acesso
// sul ~465) ganham +3 só dentro de 80 m da linha — pré-existente,
// declarado no PR.
//
// Correção 2026-12-18 (Lucas: "não achei as trincheiras"): a linha do
// acesso sul saiu de (64,246) — ~110 m do spawn, 36° fora do eixo,
// cullada na chegada (0 draws da família no spawn, medido) — para
// (30,260): centro a ~81 m do spawn, ponta oeste a ~12 m da rota
// norte, 3 draws da família visíveis já no desembarque (spawn Low
// 333→336 draws na main 530bc31d, teto 450; tris inalterados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout, stepActorMovement, rayAabb, PLAYER_R } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { deriveSolidColliders } from '../src/game3d/colliders3d.js';
import { districtDressing } from '../src/game3d/districtsPlan.js';
import { naturePlacements } from '../src/game3d/naturePlan.js';
import { roadSegments } from '../src/game3d/detail3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';
import {
  CIGKV_TRENCH_PLAN, trenchSegments, trenchSegPoint, trenchAxisDistance,
} from '../src/game3d/trenchPlan.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}
const SEED = 'CIGKV-3D-01';
const plan = CIGKV_TRENCH_PLAN;
const P = plan.profile;

// réplica do frame real (main3d), mesmo método do teste de chunking E1;
// por pose a visibilidade volta à base (chegada fresca — teleporte
// sequencial entre poses distantes inflaria pela histerese do cull)
function frameMeasure(scene, cam, fresh = true) {
  if (fresh) scene.traverse((o) => {
    if (o.isMesh && o.userData._v0 !== undefined) o.visible = o.userData._v0;
  });
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const u = o.userData;
    if (u.noCull) return;
    if (u._v0 === undefined) u._v0 = o.visible;
    if (!u._v0) return;
    if (!o.geometry?.boundingSphere) o.geometry?.computeBoundingSphere?.();
    const bs = (u.cloudCull && o.boundingSphere) ? o.boundingSphere : o.geometry?.boundingSphere;
    if (!bs) return;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const e = o.matrixWorld.elements;
    const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    let cullName = o.parent?.name || o.name || '';
    if (u.shellDetail && !String(cullName).startsWith('shell:')) {
      let p = o.parent;
      while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
    }
    const radius = cullRadiusFor({
      name: cullName, worldY: c.y,
      shellM: Math.round(CULL.shellM * linearScaleFor('CIGKV')),
      shellDetail: !!u.shellDetail, shellDetailM: CULL.shellDetailM,
      overrideM: u.cullRadiusM ?? null,
    });
    if (radius == null) { o.visible = true; return; }
    const dist = cullEffectiveDist({ camX: cam.x, camY: cam.y, camZ: cam.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale });
    o.visible = cullDecide({ dist, radius, baseVisible: true, hidden: !o.visible });
  });
  scene.userData.grassLOD?.update(cam.x, cam.z);
  let draws = 0, visTris = 0, totalTris = 0, trenchDraws = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.count === 0) return;
    const tris = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
    totalTris += tris;
    let anc = o, vis = true;
    while (anc) { if (anc.visible === false) { vis = false; break; } anc = anc.parent; }
    if (!vis) return;
    draws++; visTris += tris;
    if (o.userData?.trench) trenchDraws++;
  });
  return { draws, visTris: Math.round(visTris), totalTris: Math.round(totalTris), trenchDraws };
}

test('Frente B plano puro: 6 linhas táticas, perímetro povoado, sem fechar rota', () => {
  assert.equal(plan.lines.length, 6, '6 linhas de trincheira');
  assert.ok(P.frontH >= 1.1 && P.frontH <= 1.25,
    `parapeito ${P.frontH} m: cobertura de verdade e vaultável (≤1,25)`);
  assert.ok(P.rearH < P.frontH, 'parados traseiro mais baixo que o parapeito');
  assert.ok(P.halfInterior * 2 >= 2, 'interior ≥2 m livres p/ circular/agachar');
  // espaçamento entre centros: com cull de 80 m + esfera ~20 m, no
  // máximo UMA linha visível por pose (família visível ≤3 draws)
  for (let i = 0; i < plan.lines.length; i++) {
    for (let j = i + 1; j < plan.lines.length; j++) {
      const a = plan.lines[i].center, b = plan.lines[j].center;
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 196,
        `${plan.lines[i].id} × ${plan.lines[j].id} espaçadas p/ cull`);
    }
  }
  // perímetro povoado: linhas nos 4 lados, fora do miolo central
  const cs = plan.lines.map((l) => l.center);
  assert.ok(cs.some((c) => c.z < -280), 'linha no perímetro norte');
  assert.ok(cs.some((c) => c.x < -280), 'linha no perímetro oeste');
  assert.ok(cs.some((c) => c.x > 280), 'linha no perímetro leste');
  assert.ok(cs.some((c) => c.z > 220), 'linha no acesso sul');
  // encontrável no desembarque (Lucas, 2026-12-18: "não achei as
  // trincheiras" — a posição anterior estava a ~110 m do spawn, 36°
  // fora do eixo e cullada na chegada): centro do acesso sul a ≤85 m
  // do spawn (0,335), dentro do cull de 80 m + esfera da linha, e a
  // ponta oeste a ≤16 m da rota norte (x=0) sem fechar o corredor
  const sul = plan.lines.find((l) => l.id === 'acesso-sul');
  assert.ok(Math.hypot(sul.center.x - 0, sul.center.z - 335) <= 85,
    'acesso sul a ≤85 m do spawn (visível na chegada)');
  const sulPts = trenchSegments(sul).flatMap((s) => [
    trenchSegPoint(s, 0, 0), trenchSegPoint(s, s.len, 0)]);
  assert.ok(Math.min(...sulPts.map((p) => Math.abs(p.x))) <= 16,
    'ponta do acesso sul junto à rota norte');
  assert.ok(Math.min(...sulPts.map((p) => Math.abs(p.x))) >= 10,
    'acesso sul não fecha o corredor spawn→centro');
  for (const l of plan.lines) {
    assert.ok(Math.hypot(l.center.x, l.center.z) > 150, `${l.id} fora da praça central`);
    assert.ok(Math.abs(l.center.x) < 400 && Math.abs(l.center.z) < 400, `${l.id} dentro do bound`);
    const segs = trenchSegments(l);
    assert.equal(segs.length, 3, `${l.id}: zigzag de 3 trechos (travessas)`);
    for (const s of segs) assert.ok(s.len > 11 && s.len < 14, `${l.id}: trecho ~12,4 m`);
  }
  // distâncias de segurança nas duas seeds pinadas: vias, ZEX, spawns
  for (const seed of [SEED, 555]) {
    const layout = getWorldLayout(seed, 'CIGKV');
    const roads = roadSegments(layout);
    for (const l of plan.lines) {
      for (const seg of trenchSegments(l)) {
        for (const s of [0, seg.len / 2, seg.len]) {
          const p = trenchSegPoint(seg, s, 0);
          for (const r of roads) {
            const dx = r.x2 - r.x1, dz = r.z2 - r.z1;
            const t = Math.max(0, Math.min(1, ((p.x - r.x1) * dx + (p.z - r.z1) * dz) / (dx * dx + dz * dz)));
            assert.ok(Math.hypot(p.x - (r.x1 + dx * t), p.z - (r.z1 + dz * t)) >= 11,
              `${l.id} fora da via (seed ${seed})`);
          }
          for (const t of layout.terminals) {
            assert.ok(Math.hypot(p.x - t.x, p.z - t.z) >= 28, `${l.id} longe de ZEX`);
          }
          for (const b of layout.botSpawns) {
            assert.ok(Math.hypot(p.x - b.x, p.z - b.z) >= 45, `${l.id} longe de spawn de bot`);
          }
          assert.ok(Math.hypot(p.x - layout.playerSpawn.x, p.z - layout.playerSpawn.z) >= 60,
            `${l.id} longe do desembarque`);
        }
      }
    }
  }
});

test('Frente B colliders: cobertura real, interior livre, acesso e saída sem travar', () => {
  const layout = getWorldLayout(SEED, 'CIGKV');
  const { colliders, floors, excluded } = deriveSolidColliders(layout, resolveScenario('CIGKV'));
  const kinds = (list, kind) => list.filter((b) => b.kind === kind);
  assert.ok(kinds(colliders, 'hero:trenchFront').length >= 18, 'parapeitos frontais sólidos');
  assert.ok(kinds(colliders, 'hero:trenchRear').length >= 18, 'parados traseiros sólidos');
  assert.ok(kinds(colliders, 'hero:trenchBag').length >= 12, 'pilhas de sacos sólidas');
  assert.ok(kinds(floors, 'hero:trenchFireStep').length >= 18, 'degraus de tiro pisáveis');
  assert.ok(kinds(floors, 'hero:trenchAccess').length >= 6, 'rampas de acesso pisáveis');
  assert.ok(kinds(floors, 'hero:trenchLadder').length >= 18, 'degraus de escada pisáveis');
  assert.equal(excluded.filter((e) => String(e.kind).startsWith('trench')).length, 0,
    'nenhum collider de trincheira excluído por proteção (sem parede fantasma)');
  for (const b of kinds(colliders, 'hero:trenchFront')) {
    assert.ok(Math.abs(b.yMax - P.frontH) < 0.01, 'parapeito na altura do plano');
  }
  // interior livre + vão de acesso livre em todas as linhas
  const inside = (x, z) => colliders.some((b) => b.yMin < 1 && b.yMax > 0.55 &&
    x > b.minX - PLAYER_R * 0.6 && x < b.maxX + PLAYER_R * 0.6 &&
    z > b.minZ - PLAYER_R * 0.6 && z < b.maxZ + PLAYER_R * 0.6);
  for (const l of plan.lines) {
    const mid = trenchSegments(l)[1];
    const center = trenchSegPoint(mid, mid.len / 2, 0);
    assert.equal(inside(center.x, center.z), false, `${l.id}: interior livre`);
    const access = trenchSegPoint(mid, mid.len / 2, -1.7);
    assert.equal(inside(access.x, access.z), false, `${l.id}: vão de acesso livre`);
    const parapet = trenchSegPoint(mid, mid.len / 2, 1.8);
    assert.equal(inside(parapet.x, parapet.z), true, `${l.id}: parapeito sólido`);
  }
  // LOS/tiro: raio horizontal a 0,9 m (agachado atrás do parapeito) é
  // bloqueado; a 1,5 m (em pé no degrau de tiro) passa por cima
  const flank = plan.lines[0];
  const seg = trenchSegments(flank)[1];
  const from = trenchSegPoint(seg, seg.len / 2, 14);
  const to = trenchSegPoint(seg, seg.len / 2, -2);
  const dir = { x: to.x - from.x, z: to.z - from.z };
  const dl = Math.hypot(dir.x, dir.z);
  const frontBoxes = kinds(colliders, 'hero:trenchFront');
  const blockedAt = (y) => frontBoxes.some((b) =>
    rayAabb(from.x, y, from.z, dir.x / dl, 0, dir.z / dl, b, dl) !== null);
  assert.equal(blockedAt(0.9), true, 'tiro a 0,9 m bate no parapeito (cobertura)');
  assert.equal(blockedAt(1.5), false, 'tiro a 1,5 m passa sobre a crista');
  // movimento real: entra pelo acesso traseiro, atravessa o interior e
  // sai pela extremidade sem travar (simulação do stepActorMovement)
  const world = { colliders: layout.colliders, floors: layout.floors, size: layout.size };
  const actor = (x, z) => ({
    x, y: 0, z, vy: 0, yaw: 0, speed: 5, weapon: 'g19', stamina: 100,
    onGround: true, knocked: false, dropPhase: null,
  });
  const walkTo = (a, tx, tz, ticks = 600) => {
    for (let i = 0; i < ticks; i++) {
      const dx = tx - a.x, dz = tz - a.z;
      if (Math.hypot(dx, dz) < 0.6) return true;
      a.yaw = Math.atan2(-dx, -dz);
      stepActorMovement(a, { dx: 0, dy: -1, sprint: false, ads: false, crouch: false, jump: false }, 1 / 30, world);
    }
    return Math.hypot(tx - a.x, tz - a.z) < 0.6;
  };
  for (const l of plan.lines) {
    const mid = trenchSegments(l)[1];
    const outside = trenchSegPoint(mid, mid.len / 2, -7);
    const insidePt = trenchSegPoint(mid, mid.len / 2, 0);
    const a = actor(outside.x, outside.z);
    assert.ok(walkTo(a, insidePt.x, insidePt.z), `${l.id}: entra pelo acesso traseiro`);
    // atravessa seguindo o zigzag (waypoints nas juntas, como um jogador)
    // e sai pela extremidade aberta
    const endSeg = trenchSegments(l)[2];
    const joint = trenchSegPoint(endSeg, 0, 0);
    assert.ok(walkTo(a, joint.x, joint.z, 600), `${l.id}: atravessa até a junta`);
    const endPt = trenchSegPoint(endSeg, endSeg.len + 5, 0);
    assert.ok(walkTo(a, endPt.x, endPt.z, 600), `${l.id}: sai pela extremidade`);
  }
});

test('Frente B reserva: scatter/natureza nunca nascem dentro da trincheira', () => {
  for (const seed of [SEED, 555, 'abc', 42]) {
    const layout = getWorldLayout(seed, 'CIGKV');
    const scenario = resolveScenario('CIGKV');
    const dress = districtDressing(layout, scenario, { density: 1 });
    for (const it of dress.items) {
      assert.ok(trenchAxisDistance(it.x, it.z) >= P.reserveM,
        `dressing ${it.type} fora da trincheira (seed ${seed})`);
    }
    const nat = naturePlacements(layout, scenario);
    for (const p of [...nat.treeSpots, ...nat.bushSpots, ...nat.rockSpots]) {
      assert.ok(trenchAxisDistance(p.x, p.z) >= P.reserveM,
        `natureza fora da trincheira (seed ${seed})`);
    }
  }
});

test('Frente B cena low: família ≤3 draws visíveis/pose, orçamento, sem luz nova', () => {
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  let famDraws = 0, famTris = 0, pointLights = 0;
  scene.traverse((o) => {
    if (o.isPointLight) pointLights++;
    if (o.userData?.trench && o.isMesh) {
      famDraws++;
      famTris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      assert.ok(!o.userData.noCull, 'família das trincheiras é cullável');
      assert.equal(o.userData.cullRadiusM, P.cullRadiusM, 'raio de cull por linha');
    }
  });
  assert.equal(famDraws, 18, '6 linhas × 3 materiais fundidos');
  // EVA 2026-12-30: crista de sacos gordos segmentados + duckboards com
  // vãos + spoil em montes trocam fita plana por volume legível; draws
  // seguem 18 (3/linha) e o teto de cena Low 182k abaixo é o gate real
  assert.ok(famTris > 1500, `família ${Math.round(famTris)} tris: sacos segmentados presentes, não fita plana`);
  assert.ok(famTris <= 3400, `família ${Math.round(famTris)} tris ≤ 3400 (sacos/duckboards/spoil segmentados)`);
  assert.equal(pointLights, 0, 'zero PointLight (nenhum novo)');

  const poses = [
    ['spawn', { x: spawn.x, y: 2, z: spawn.z }, 450],
    ['centro', { x: 0, y: 2, z: 0 }, 450],
    ['proving', { x: 212, y: 2, z: -212 }, 450],
    ['parque', { x: -224, y: 2, z: 212 }, 450],
    ['vila', { x: 330, y: 2, z: 330 }, 450],
    ['perimetro-N', { x: 0, y: 2, z: -380 }, 450],
    ['perimetro-L', { x: 380, y: 2, z: 0 }, 450],
    ['perimetro-O', { x: -380, y: 2, z: 0 }, 450],
    ['perimetro-S', { x: 0, y: 2, z: 380 }, 450],
    ['trincheira-proving-flank', { x: 155, y: 2, z: -133 }, 450],
    // corredor sul já nasce >450 na main (~465 sem a família): pino é a
    // família ≤3 e o teto declarado, não fingir 450 onde a main não dá
    ['trincheira-acesso-sul', { x: 30, y: 2, z: 260 }, 475],
    ['trincheira-perimetro-norte', { x: 236, y: 2, z: -330 }, 450],
    ['trincheira-patio-perim', { x: -306, y: 2, z: -144 }, 450],
    ['trincheira-parque-perim', { x: -330, y: 2, z: 134 }, 450],
    ['trincheira-urbano-perim', { x: 300, y: 2, z: 120 }, 450],
  ];
  for (const [name, cam, cap] of poses) {
    const m = frameMeasure(scene, cam);
    assert.ok(m.trenchDraws <= 3, `${name}: família visível ${m.trenchDraws} ≤ 3 draws`);
    assert.ok(m.draws <= cap, `${name}: draws ${m.draws} ≤ ${cap}`);
    assert.ok(m.totalTris <= 182000, `${name}: tris totais ${m.totalTris} ≤ 182k`);
  }
  // encontrável: do spawn, a linha do acesso sul já está DENTRO do cull
  // (3 draws da família visíveis na chegada, não cullada como antes)
  const atSpawn = frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  assert.equal(atSpawn.trenchDraws, 3,
    'spawn: trincheira do acesso sul visível (não cullada)');
  // centro não paga pela família (cullada) — gate apertado da integração,
  // também no sequencial spawn→centro do frame real
  const center = frameMeasure(scene, { x: 0, y: 2, z: 0 });
  assert.equal(center.trenchDraws, 0, 'centro: família cullada, 0 draws');
  frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  const centerSeq = frameMeasure(scene, { x: 0, y: 2, z: 0 }, false);
  assert.equal(centerSeq.trenchDraws, 0, 'centro sequencial: família cullada');
  assert.ok(centerSeq.draws <= 450, `centro sequencial draws ${centerSeq.draws} ≤ 450`);
});
