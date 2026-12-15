// Khaaos Run — Fase 16 (P0) — Veículos do ZU no padrão do jogo.
//
// A Fase 8 construía carros/vans como CAIXAS com rodas-caixa: silhueta robótica
// que destoava do padrão Khaaos Run (Live Action, referência FreeFire). Aqui a
// silhueta ganha anatomia automotiva REAL, ainda 100% instanciada (custo de
// draw calls constante, sem GLTF externo):
//   • casco baixo + capô/tampa-malas (degraus de silhueta, não um bloco);
//   • greenhouse em PRISMA com pilares inclinados (para-brisa/vidro traseiro
//     declinados como em um sedan de verdade) + teto fino na cor do corpo;
//   • rodas CILÍNDRICAS com aro (eixo no lugar, raio coerente com o perfil);
//   • faixas de farol (quente) e lanternas (vermelho) emissivas + para-choques;
//   • van com cabine + baú alto e linha de portas traseiras.
// Determinístico (sem Math.random) e puramente visual: nada de colisores —
// a sim continua autoritativa (mesmo contrato da Fase 8).
//
// IDENTIDADE 2026-12-13 (veredito Lucas: "veículos quadrados não realistas"):
// o casco era UMA caixa de arestas retas. Agora o casco é um perfil lateral
// extrudado (nariz inclinado, traseira afilada, linha de cintura), com
// caixas de roda escuras atrás das rodas, saia lateral, espelhos, linhas de
// porta e variação determinística de escala/ferrugem por instância — mesma
// placement, mesmo instancing, +4 draw calls por tipo.
import * as THREE from 'three';
import { frustumPrism } from './prisms3d.js';
import { wreckPaintMaterial, crackedGlassMaterial } from './textures3d.js';

/**
 * Perfis por tipo — fonte única de verdade da silhueta (testável em node puro).
 * Eixos locais: comprimento no Z (frente = -z), largura no X, yaw na instância.
 */
export const VEHICLE_PROFILES = Object.freeze({
  car: Object.freeze({
    hull: { w: 1.86, h: .5, l: 4.3, y: .42 },                       // casco (mono-box baixo)
    hoodLid: { w: 1.68, h: .07, l: 1.28, y: .64, z: -1.36 },        // capô (degrau à frente)
    trunkLid: { w: 1.68, h: .07, l: .96, y: .64, z: 1.56 },         // tampa do mala (degrau atrás)
    cabin: { wB: 1.62, wT: 1.3, lB: 2.1, lT: 1.42, h: .5, y: .68, z: .06 }, // greenhouse em prisma
    roof: { w: 1.3, h: .06, l: 1.5, y: 1.21, z: .1 },               // teto fino sobre o prisma
    wheel: { r: .34, w: .24, track: 1.72, base: 2.66 },              // eixo/entre-eixos reais
    light: { headW: .34, headH: .11, headY: .52, tailW: .26, tailH: .1, tailY: .54 },
    bumper: { w: 1.8, h: .16, d: .16, y: .3 },
  }),
  van: Object.freeze({
    hull: { w: 2.0, h: .74, l: 5.3, y: .58 },                       // chassi-cabine
    cargo: { w: 1.98, h: 1.62, l: 3.5, y: 1.76, z: 1.05 },          // baú alto (furgão)
    cabin: { wB: 1.9, wT: 1.62, lB: 1.5, lT: 1.05, h: .58, y: .95, z: -1.78 }, // cabine dianteira
    roof: { w: 1.62, h: .06, l: 1.12, y: 1.56, z: -1.78 },
    doorsLine: { w: 1.5, h: 1.3, d: .04, y: 1.76, z: 2.82 },        // linha das portas traseiras
    wheel: { r: .4, w: .28, track: 1.84, base: 3.2 },
    light: { headW: .3, headH: .13, headY: .62, tailW: .14, tailH: .5, tailY: 1.5 },
    bumper: { w: 1.94, h: .18, d: .18, y: .38 },
  }),
});

/** Ângulo do para-brisa a partir do prisma da cabine (rad) — sanity de silhueta. */
export function windshieldSlope(profile) {
  const c = profile.cabin;
  return Math.atan2(c.h, (c.lB - c.lT) / 2);
}


/**
 * Casco afilado (identidade 2026-12-13): perfil lateral extrudado na largura
 * do casco — nariz inclinado p/ baixo, cintura alta no meio, traseira
 * afilada. Substitui a caixa única que lia "quadrada" de qualquer ângulo.
 * Origem no centro do casco (mesma âncora da caixa: y = hull.y no placement).
 */
export function hullGeometry(profile) {
  const { w, h, l } = profile.hull;
  const hl = l / 2, hh = h / 2;
  // perfil (z, y) horário a partir do nariz inferior; frente = -z
  const prof = [
    [-hl, -hh + h * .18],            // nariz baixo recuado
    [-hl + l * .06, hh - h * .34],   // frente inclinada
    [-hl + l * .3, hh],              // base do para-brisa / cintura
    [hl - l * .24, hh],              // cintura até a traseira
    [hl - l * .03, hh - h * .3],     // traseira afilada
    [hl, -hh + h * .22],             // para-choque traseiro recuado
    [hl - l * .08, -hh],             // fundo traseiro
    [-hl + l * .1, -hh],             // fundo dianteiro
  ];
  const hw = w / 2, taper = .92;     // largura afila nas pontas (planta)
  const pos = [], idx = [];
  // dois anéis: x=-hw (esq) e x=+hw (dir); pontas com taper via escala z->x
  for (const sx of [-1, 1]) {
    for (const [z, y] of prof) {
      const endK = Math.abs(z) / hl;              // 0 centro → 1 ponta
      pos.push(sx * hw * (1 - (1 - taper) * endK * endK), y, z);
    }
  }
  const n = prof.length;
  for (let i = 0; i < n; i++) {
    const a = i, b = (i + 1) % n, c = n + i, d = n + ((i + 1) % n);
    idx.push(a, c, b, b, c, d);                   // laterais
  }
  // tampas laterais (leque a partir do vértice 0)
  for (let i = 1; i < n - 1; i++) idx.push(0, i + 1, i);
  for (let i = 1; i < n - 1; i++) idx.push(n, n + i, n + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // UV pelo perfil: u ao longo do comprimento, v pela altura — a textura
  // de ferrugem/musgo assenta na lateral como numa lataria real.
  const uv = [];
  for (let ring = 0; ring < 2; ring++) {
    for (const [z, y] of prof) uv.push((z + hl) / l, (y + hh) / h);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Roda cilíndrica (eixo ao longo do X local) — geometria compartilhada. */
function wheelGeometry(r, w) {
  const g = new THREE.CylinderGeometry(r, r, w, 9);
  g.rotateZ(Math.PI / 2);      // eixo Y → X (rola no plano XY do veículo)
  return g;
}

const CAR_COLORS = ['#7a3a34', '#3c4c5c', '#6a6a66', '#77683f', '#4a5c48', '#3a3c40']; // cores mortas de frota abandonada

/**
 * Constrói o tráfego REALISTA a partir das placements da Fase 8 (mesmas
 * posições/yaw/cor — zero mudança de gameplay). Todos os meshes são
 * InstancedMesh com sombra; retorna contagens p/ inspeção e2e.
 */
export function buildTrafficVehicles(scene, placements) {
  const stats = { car: 0, van: 0, drawCalls: 0 };
  // contrato de carcaça p/ teste: fosco, vidro trincado, luz apagada
  stats.wreck = { paintRough: .88, glassRough: .58, lightsEmissive: 0 };
  const dummy = new THREE.Object3D();
  // Carcaça apodrecida (veredito Lucas 2026-12-14): nada de pintura
  // brilhante, vidro preto espelhado ou farol aceso em carro abandonado.
  const glassMat = crackedGlassMaterial();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .98 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#5d4a38', roughness: .82, metalness: .25 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: '#2a2724', roughness: .85, metalness: .12 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#9a8f74', roughness: .7, metalness: .05 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#4a161a', roughness: .75, metalness: .05 });
  const archMat = new THREE.MeshStandardMaterial({ color: '#0a0b0c', roughness: .95 }); // caixa de roda
  const trimMat = new THREE.MeshStandardMaterial({ color: '#14161a', roughness: .55, metalness: .35 }); // saia/espelho/linha

  for (const type of ['car', 'van']) {
    const list = placements.filter((t) => t.type === type);
    if (!list.length) continue;
    stats[type] = list.length;
    const p = VEHICLE_PROFILES[type];
    const n = list.length;
    const paintedMat = wreckPaintMaterial();
    const paint = new THREE.InstancedMesh(hullGeometry(p), paintedMat, n);
    // capô/tampa (car) ou baú (van) também pintados na cor da instância
    const lidSpec = type === 'car'
      ? { a: p.hoodLid, b: p.trunkLid }
      : { a: p.cargo, b: null };
    const lidA = new THREE.InstancedMesh(
      new THREE.BoxGeometry(lidSpec.a.w, lidSpec.a.h, lidSpec.a.l), paintedMat, n,
    );
    const lidB = lidSpec.b
      ? new THREE.InstancedMesh(new THREE.BoxGeometry(lidSpec.b.w, lidSpec.b.h, lidSpec.b.l), paintedMat, n)
      : null;
    const cabin = new THREE.InstancedMesh(frustumPrism(p.cabin), glassMat, n);
    const roof = new THREE.InstancedMesh(new THREE.BoxGeometry(p.roof.w, p.roof.h, p.roof.l), paintedMat, n);
    const wheels = new THREE.InstancedMesh(wheelGeometry(p.wheel.r, p.wheel.w), tireMat, n * 4);
    const rims = new THREE.InstancedMesh(wheelGeometry(p.wheel.r * .55, p.wheel.w + .02), rimMat, n * 4);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(p.light.headW, p.light.headH, .06), headMat, n * 2);
    const tails = new THREE.InstancedMesh(new THREE.BoxGeometry(p.light.tailW, p.light.tailH, .06), tailMat, n * 2);
    const bumpers = new THREE.InstancedMesh(new THREE.BoxGeometry(p.bumper.w, p.bumper.h, p.bumper.d), bumperMat, n * 2);
    let doors = null;
    if (type === 'van' && p.doorsLine) {
      doors = new THREE.InstancedMesh(new THREE.BoxGeometry(p.doorsLine.w, p.doorsLine.h, p.doorsLine.d), bumperMat, n);
    }
    // identidade: caixas de roda (disco escuro atrás de cada roda), saia
    // lateral, espelhos e linhas de porta — leitura automotiva à distância
    const arches = new THREE.InstancedMesh(wheelGeometry(p.wheel.r * 1.18, .04), archMat, n * 4);
    const skirts = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .14, p.hull.l * .62), trimMat, n * 2);
    const mirrors = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, .11, .16), trimMat, n * 2);
    const doorLines = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, p.hull.h * .72, .035), trimMat, n * 4);

    list.forEach((t, i) => {
      const cos = Math.cos(t.rot), sin = Math.sin(t.rot);
      // variação anti-cópia determinística: escala ±4% e ferrugem (mistura
      // p/ marrom de óxido) — frota abandonada, não clones de fábrica
      const hash = ((i + 1) * 2654435761 >>> 0) / 4294967296;
      const vs = .96 + hash * .08;
      const at = (lx, ly, lz) => {
        dummy.position.set(t.x + cos * lx * vs + sin * lz * vs, (ly - sag) * vs, t.z - sin * lx * vs + cos * lz * vs);
      };
      const place = (mesh, li, lx, ly, lz, extraRotX = 0, sy = 1) => {
        at(lx, ly, lz);
        dummy.rotation.set(extraRotX + pitch, t.rot, roll);
        dummy.scale.set(vs, vs * sy, vs);
        dummy.updateMatrix();
        if (li >= 0) mesh.setMatrixAt(li, dummy.matrix);
      };
      const rust = ((i + 7) * 40503 >>> 0) / 65536 % 1;
      const decay = .45 + rust * .5; // apodrecimento dominante, não tempero
      const color = new THREE.Color(CAR_COLORS[t.color % CAR_COLORS.length])
        .lerp(new THREE.Color('#6e4526'), decay * .62)
        .lerp(new THREE.Color('#445c36'), rust * .22)
        .multiplyScalar(.66 + hash * .26);
      const roofColor = color.clone().lerp(new THREE.Color('#3e5c30'), .38 + rust * .3); // musgo no teto
      // caimento de carcaça: suspensão morta, carroceria inclinada e baixa
      const sag = .03 + rust * .09;
      const roll = (hash - .5) * .055;
      const pitch = (rust - .5) * .04;
      const flatWheel = Math.floor(hash * 4) % 4;       // pneu murcho determinístico
      const missingWheel = rust > .78 ? (Math.floor(rust * 10) % 4) : -1;
      const missingHead = hash > .72 ? (i % 2) : -1;
      if (missingWheel >= 0) stats.wreckWheels = (stats.wreckWheels ?? 0) + 1;
      place(paint, i, 0, p.hull.y, 0);
      paint.setColorAt(i, color);
      // capô/tampa-malas/baú: o z do spec é deslocamento local ao veículo
      place(lidA, i, 0, lidSpec.a.y, lidSpec.a.z ?? 0);
      lidA.setColorAt(i, color);
      if (lidB) {
        place(lidB, i, 0, lidSpec.b.y, lidSpec.b.z ?? 0);
        lidB.setColorAt(i, color);
      }
      place(cabin, i, 0, p.cabin.y, p.cabin.z);
      place(roof, i, 0, p.roof.y, p.roof.z);
      roof.setColorAt(i, roofColor); // teto tomado pelo musgo
      let wi = i * 4;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], wIdx) => {
        const flat = wIdx === flatWheel;
        const gone = wIdx === missingWheel;
        // pneu murcho achata e afunda; roda faltando deixa só o cubo/aro
        place(wheels, wi, sx * (p.wheel.track / 2), flat ? p.wheel.r * .74 : p.wheel.r,
          sz * (p.wheel.base / 2), 0, gone ? .001 : flat ? .72 : 1);
        place(rims, wi, sx * (p.wheel.track / 2 + .01), gone ? p.wheel.r * .8 : p.wheel.r,
          sz * (p.wheel.base / 2), 0, gone ? .8 : 1);
        place(arches, wi, sx * (p.hull.w / 2 - .03), p.wheel.r, sz * (p.wheel.base / 2));
        wi++;
      });
      let ti2 = i * 2;
      for (const sx of [-1, 1]) {
        place(skirts, ti2, sx * (p.hull.w / 2 - .01), .2, 0);
        place(mirrors, ti2, sx * (p.cabin.wB / 2 + .09), p.cabin.y + p.cabin.h * .62, p.cabin.z - p.cabin.lB / 2 + .18);
        ti2++;
      }
      let di2 = i * 4;
      for (const sx of [-1, 1]) {
        for (const dz of [-.52, .48]) {
          place(doorLines, di2++, sx * (p.hull.w / 2 + .005), p.hull.y, p.cabin.z + dz * (type === 'van' ? .7 : 1));
        }
      }
      // faróis no nariz do casco; lanternas na traseira real (baú na van)
      const tailZ = (type === 'van' && p.cargo)
        ? p.cargo.z + p.cargo.l / 2 + .01
        : p.hull.l / 2 + .01;
      let li = i * 2;
      for (const sx of [-1, 1]) {
        const headGone = (sx < 0 ? 0 : 1) === missingHead;
        place(heads, li, sx * (p.hull.w / 2 - p.light.headW / 2 - .06), p.light.headY, -p.hull.l / 2 - .01, 0, headGone ? .001 : 1);
        place(tails, li, sx * (p.hull.w / 2 - p.light.tailW / 2 - .06), p.light.tailY, tailZ);
        place(bumpers, li, 0, p.bumper.y, sx === -1 ? -p.hull.l / 2 - .02 : p.hull.l / 2 + .02);
        li++;
      }
      if (doors) place(doors, i, 0, p.doorsLine.y, p.doorsLine.z);
    });

    const meshes = [paint, lidA, lidB, cabin, roof, wheels, rims, heads, tails, bumpers, doors, arches, skirts, mirrors, doorLines].filter(Boolean);
    for (const m of meshes) {
      m.castShadow = true; m.receiveShadow = true;
      m.instanceMatrix.needsUpdate = true;
      scene.add(m);
      stats.drawCalls++;
    }
    paint.instanceColor.needsUpdate = true;
    if (lidA.instanceColor) lidA.instanceColor.needsUpdate = true;
    if (lidB?.instanceColor) lidB.instanceColor.needsUpdate = true;
    if (roof.instanceColor) roof.instanceColor.needsUpdate = true;
  }
  return stats;
}
