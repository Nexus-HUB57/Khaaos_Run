// Barburhen — presença legível da fauna (veredito Lucas 2026-12-14,
// moto g100: "a fauna não presente", após a #518 prometer "fauna perfeita").
//
// Diagnóstico medido que esta suíte trava como regressão:
//   • a fauna EXISTIA e spawnava no Low (27 âncoras), mas a vitrine era
//     ancorada no playerSpawn canônico — o slot real de desembarque fica
//     ~13 m dali e o meio-FOV horizontal em retrato (FOVy 62 do TPS,
//     aspect ~0,46) é só ~15,5°: as âncoras caíam 16–72° fora do eixo do
//     slot, só 3–5 das 11 no quadro retrato;
//   • homeR de 9–18 m deixava a vitrine derivar para fora do quadro;
//   • fora da vitrine, só 1–4 âncoras no corredor desembarque→centro.
// Correção: vitrine ancorada no slot real (platformSlotPose da rota da
// sim), cone retrato, LOS livre, homeR curto, corredor jogável povoado.
// Pós-#519 (Lucas: "fauna ainda ausente" no 1º quadro, mas vista em outro
// perímetro): o #519 ancorou no spawn com lateral/along ≤.45 — medido do
// slot, 3/11 no retrato e 0/27 no corredor. Este teste trava o critério
// certo: slot real + câmera TPS (4,4 m atrás) + retrato E paisagem + LOS.
// Cânone (PDF p.5/p.15, Bíblia P1.2, Errata p.46-47): chacal hero, cão
// raivoso, rato dedo-duro, abutre fundo; dedo-duro da dinâmica de
// inatividade = ratos/mosquitos/gafanhotos/gaivotas — todos na vitrine.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWorldLayout } from '../src/game3d/layout3d.js';
import { faunaPlacements, buildFauna } from '../src/game3d/fauna3d.js';
import { trainRoute, platformSlotPose, seedHashOf } from '../src/shared/zuTrain.js';

const SEEDS = ['CIGKV-3D-01', 'seed-1', 'seed-2', 'BARB-7', 'lucas-2026'];
// meio-FOV horizontal retrato: FOVy 62 (main3d), aspect 1080/2340 ≈ 0,462
const HALF_H = Math.atan(Math.tan(62 * Math.PI / 360) * 0.462) * 180 / Math.PI;

function slotFrame(layout) {
  const slot = platformSlotPose(trainRoute(layout.playerSpawn, seedHashOf(layout.seed)), 0, 0, 0);
  const len = Math.hypot(slot.x, slot.z);
  return { slot, ux: -slot.x / len, uz: -slot.z / len };
}
function rel(frame, p) {
  const dx = p.x - frame.slot.x, dz = p.z - frame.slot.z;
  const along = dx * frame.ux + dz * frame.uz;
  const lateral = dx * -frame.uz + dz * frame.ux;
  return { along, lateral, dist: Math.hypot(dx, dz), ang: Math.atan2(Math.abs(lateral), along) * 180 / Math.PI };
}

test('fauna Barburhen: vitrine inteira no cone retrato a partir do slot real (Low e High)', () => {
  for (const seed of SEEDS) {
    const layout = buildWorldLayout(seed, 'Barburhen');
    const frame = slotFrame(layout);
    for (const density of [0.7, 1]) {
      const plan = faunaPlacements(layout, 'Barburhen', { density });
      const showcase = plan.items.filter((i) => i.showcase);
      assert.equal(showcase.length, 11, `${seed} d${density}: 11 âncoras de vitrine`);
      for (const kind of ['rat', 'seagull', 'mosquito', 'locust', 'fly', 'vulture', 'jackal', 'dog']) {
        assert.ok(showcase.some((i) => i.kind === kind), `${seed}: ${kind} na vitrine`);
      }
      for (const item of showcase) {
        const r = rel(frame, item);
        assert.ok(r.along > 0 && r.ang <= 12,
          `${seed} ${item.kind}: ângulo ${r.ang.toFixed(1)}° ≤ 12° (meio-FOV retrato ${HALF_H.toFixed(1)}°)`);
        assert.ok(r.dist <= 80, `${seed} ${item.kind}: ${r.dist.toFixed(0)} m do slot (dentro do cull de 110 m)`);
        assert.ok(Math.hypot(item.x, item.z) <= 380, `${seed} ${item.kind}: dentro do anel inicial`);
      }
      // reconhecimento: canídeo legível perto, rato a poucos metros
      const jackal = showcase.find((i) => i.kind === 'jackal');
      assert.ok(rel(frame, jackal).dist <= 40, `${seed}: chacal a distância de reconhecimento`);
      const rat = showcase.find((i) => i.kind === 'rat');
      assert.ok(rel(frame, rat).dist <= 16, `${seed}: rato perto do pouso`);
      // aves abaixo do topo do quadro retrato (meio-FOV vertical 31°)
      for (const kind of ['seagull', 'vulture']) {
        const band = showcase.find((i) => i.kind === kind);
        const elev = Math.atan2(band.height - 2, rel(frame, band).dist) * 180 / Math.PI;
        assert.ok(elev <= 26, `${seed} ${kind}: elevação ${elev.toFixed(0)}° dentro do quadro`);
      }
    }
  }
});

test('fauna Barburhen: primeiro quadro TPS (retrato e paisagem) sem oclusão', () => {
  const HALF_LAND = Math.atan(Math.tan(62 * Math.PI / 360) * 2.167) * 180 / Math.PI;
  const segHits = (x0, z0, x1, z1, c) => {
    let t0 = 0, t1 = 1; const dx = x1 - x0, dz = z1 - z0;
    for (const [pp, d, lo, hi] of [[x0, dx, c.minX, c.maxX], [z0, dz, c.minZ, c.maxZ]]) {
      if (Math.abs(d) < 1e-9) { if (pp < lo || pp > hi) return false; }
      else {
        let a = (lo - pp) / d, b = (hi - pp) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) return false;
      }
    }
    return t1 > .02 && t0 < .98;
  };
  for (const seed of SEEDS) {
    const layout = buildWorldLayout(seed, 'Barburhen');
    const frame = slotFrame(layout);
    // câmera TPS: 4,4 m atrás do slot, olho 1,62 m (main3d camRig)
    const cam = { x: frame.slot.x - frame.ux * 4.4, z: frame.slot.z - frame.uz * 4.4 };
    const plan = faunaPlacements(layout, 'Barburhen', { density: 0.7 }); // Low
    const showcase = plan.items.filter((i) => i.showcase);
    assert.equal(showcase.length, 11, `${seed}: 11 âncoras de vitrine no Low`);
    // dedo-duro completo + núcleo canônico na vitrine
    for (const kind of ['rat', 'mosquito', 'locust', 'seagull', 'jackal', 'dog', 'vulture', 'fly']) {
      assert.ok(showcase.some((i) => i.kind === kind), `${seed}: ${kind} (cânone/dedo-duro) no 1º quadro`);
    }
    for (const item of showcase) {
      const dx = item.x - cam.x, dz = item.z - cam.z;
      const along = dx * frame.ux + dz * frame.uz;
      const lateral = dx * -frame.uz + dz * frame.ux;
      const ang = Math.atan2(Math.abs(lateral), along) * 180 / Math.PI;
      assert.ok(along > 0 && ang <= HALF_H, `${seed} ${item.kind}: retrato TPS ${ang.toFixed(1)}° ≤ ${HALF_H.toFixed(1)}°`);
      assert.ok(ang <= HALF_LAND, `${seed} ${item.kind}: paisagem TPS ${ang.toFixed(1)}°`);
      const occluded = (layout.colliders ?? []).some((c) =>
        (c.yMax ?? 99) > 1.6 && segHits(cam.x, cam.z, item.x, item.z, c));
      assert.equal(occluded, false, `${seed} ${item.kind}: LOS livre da câmera TPS`);
    }
  }
});

test('fauna Barburhen: presença no corredor jogável além do primeiro quadro', () => {
  for (const seed of SEEDS) {
    const layout = buildWorldLayout(seed, 'Barburhen');
    const frame = slotFrame(layout);
    const plan = faunaPlacements(layout, 'Barburhen', { density: 0.7 }); // Low
    const corridor = plan.items.filter((i) => {
      const r = rel(frame, i);
      return r.along >= 60 && r.along <= 280 && Math.abs(r.lateral) <= 45;
    });
    assert.ok(corridor.length >= 6,
      `${seed}: ${corridor.length} âncoras no corredor 60–280 m no Low (antes: 1–4)`);
    for (const item of plan.items) {
      assert.ok(Math.hypot(item.x, item.z) <= 380 || item.band,
        `${seed} ${item.kind}: dentro do anel jogável`);
    }
  }
});

test('fauna Barburhen: determinismo por seed e contagens por preset intactas', () => {
  const layout = buildWorldLayout('CIGKV-3D-01', 'Barburhen');
  const a = faunaPlacements(layout, 'Barburhen', { density: 0.7 });
  const b = faunaPlacements(layout, 'Barburhen', { density: 0.7 });
  assert.deepEqual(a, b, 'mesma seed → mesmos placements');
  assert.deepEqual(a.counts, { rat: 11, seagull: 1, mosquito: 2, locust: 2, fly: 3, vulture: 1, jackal: 4, dog: 3 },
    'Low: contagens da #518 preservadas (correção é posição/leitura, não densidade)');
});

test('fauna Barburhen: vitrine continua no quadro após 60 s de IA e orçamento Low leve', () => {
  const layout = buildWorldLayout('CIGKV-3D-01', 'Barburhen');
  const frame = slotFrame(layout);
  const scene = new THREE.Scene();
  const fauna = buildFauna(scene, layout, { id: 'Barburhen' }, { dressingFactor: 0.7 });
  let meshes = 0, tris = 0;
  fauna.group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  // Pin atualizado 2026-12-19 (vereditos Lucas: fauna invisível +
  // qualidade "Roblox"): piso de densidade .8 e escultura/textura por
  // espécie sobem meshes/tris da fauna; o invariante de leveza é o
  // orçamento Fase 11 do mundo inteiro (provado em fase11-perf-budgets,
  // sem re-pin), não o teto da representação lisa anterior.
  assert.ok(meshes <= 200, `Low ${meshes} meshes`);
  assert.ok(tris <= 32000, `Low ${Math.round(tris)} tris`);
  const shadows = fauna.group.children.filter((c) => c.isMesh && c.userData.contactShadow === true);
  assert.equal(shadows.length, 6, 'sombra de contato nos 6 terrestres da vitrine');
  // 60 s sem jogador (menu/trem) + jogador parado no spawn: a vitrine
  // não pode derivar para fora do retrato antes do Lucas olhar
  fauna.setContext({ playerX: layout.playerSpawn.x, playerZ: layout.playerSpawn.z, agitation: 0 });
  for (let i = 0; i < 3600; i++) for (const fn of fauna.animators) fn(1 / 60, i / 60);
  const showcase = fauna.group.children.filter((c) => c.userData.showcase);
  assert.equal(showcase.length, 11, '11 corpos de vitrine na cena');
  for (const child of showcase) {
    const r = rel(frame, child.position);
    assert.ok(r.along > 0 && r.ang <= HALF_H,
      `${child.userData.species} segue no retrato após 60 s (ângulo ${r.ang.toFixed(1)}°)`);
  }
});
