// Khaaos Run — TRINCHEIRAS DO CIGKV (Frente B, 2026-12-17): builder visual
// próprio (game-pack-02), chamado pelo hook de marksCigkv em
// worldmarks3d.js DEPOIS do propagateNoCull dos marcos — como a rua da
// vila (F5), a família vive DENTRO da arena e é cullável por linha, não
// marco de horizonte. Plano puro e justificativa tática/orçamento em
// trenchPlan.js; colliders derivados do MESMO plano em colliders3d.js.
//
// Gramática militar legível no tier low, fundida por material (3 draws
// por linha: terra escavada / sacos de areia / tábuas): fosso escuro com
// duckboards, revestimento de tábuas nas paredes internas, parapeito
// frontal com crista de sacos de areia, parados traseiro mais baixo,
// degrau de tiro interno, monte de terra escavada (spoil) à frente,
// acesso traseiro com rampa de tábuas, escada encostada no parapeito e
// pilhas de sacos fechando as extremidades. Planos texturizados com UV
// em escala métrica (precedente F5), zero PointLight novo.
//
// Otimização EVA (2026-12-30, designação de Lucas, critério Ben57 AI):
// a crista era uma faixa plana com textura de saco — lia como fita, não
// como sacos gordos empilhados (cânone da Packbag: saco grande/gordo,
// nunca tijolinho). Agora a crista frontal e a do parados são sacos
// segmentados determinísticos (topo abaulado + face externa, alturas
// alternadas sem aleatoriedade), os duckboards são tábuas com vãos onde
// a lama do fosso aparece (CIGKV fim de tarde dourado, poças e lama) e o spoil
// é uma fileira de montes de altura alternada, não uma rampa lisa.
// Mesmos 3 materiais fundidos = mesmos 3 draws/linha culláveis; o custo
// é só tris (~2,0k família, teto de cena Low 182k segue guardado por
// teste), nenhum collider/plano novo, altura da crista ≤ frontH+0,13
// sem bloquear vista/mira de quem está no degrau de tiro.
import * as THREE from 'three';
import { mudMaterial, sandbagMaterial, palletMaterial } from './textures3d.js';
import {
  CIGKV_TRENCH_PLAN, trenchSegments, trenchSegPoint,
} from './trenchPlan.js';

/** Constrói as 6 linhas de trincheira do CIGKV dentro de `group`. */
export function buildCigkvTrenches(group) {
  const P = CIGKV_TRENCH_PLAN.profile;
  // tints CLAROS: o canvas já nasce marrom — tint escuro multiplicava
  // por cima e a trincheira lia como calha vermelha/preta na captura
  // low sob a luz dourada (ajuste por evidência, 2026-12-17)
  // mudMaterial(2): mesma instância/texturas já na cena CIGKV (vitrine)
  // — variante nova estourava o orçamento de texturas do low (48 MB)
  const earth = mudMaterial(2).clone();
  earth.color = new THREE.Color('#e2d0ac'); // terra escavada legível
  earth.side = THREE.DoubleSide;
  const sand = sandbagMaterial().clone();
  sand.color = new THREE.Color('#ffedcb'); // crista de sacos em destaque
  sand.side = THREE.DoubleSide;
  const wood = palletMaterial().clone();
  wood.color = new THREE.Color('#f4e8d2'); // tábuas do revestimento/duckboards
  wood.side = THREE.DoubleSide;
  // lift de leitura nas faces em sombra do contraluz dourado (captura
  // low: talude traseiro lia quase preto) — env + emissive mínimo, sem
  // luz nova e sem brilho noturno perceptível
  for (const m of [earth, sand, wood]) {
    m.envMapIntensity = 1.5;
    m.emissive = new THREE.Color('#241a10');
    m.emissiveIntensity = 0.32;
  }
  const mats = { earth, sand, wood };

  let draws = 0, tris = 0;
  for (const lineDef of CIGKV_TRENCH_PLAN.lines) {
    const soup = { earth: [], sand: [], wood: [] }; // {pos:[], uv:[]}
    for (const k of Object.keys(soup)) soup[k] = { pos: [], uv: [] };
    const c = lineDef.center;
    // quad p1..p4 (mundo -> local da linha), UV métrica ~1 tile/2,2 m
    const quad = (mat, p1, p2, p3, p4) => {
      const pts = [p1, p2, p3, p1, p3, p4];
      const uLen = Math.hypot(p2.x - p1.x, p2.z - p1.z, (p2.y ?? 0) - (p1.y ?? 0)) / 2.2;
      const vLen = Math.hypot(p4.x - p1.x, p4.z - p1.z, (p4.y ?? 0) - (p1.y ?? 0)) / 2.2;
      const uvs = [[0, 0], [uLen, 0], [uLen, vLen], [0, 0], [uLen, vLen], [0, vLen]];
      pts.forEach((p, i) => {
        soup[mat].pos.push(p.x - c.x, p.y ?? 0, p.z - c.z);
        soup[mat].uv.push(uvs[i][0], uvs[i][1]);
      });
    };
    // faixa ao longo de um trecho: perfil (v,y) de A até B, s em [s0,s1]
    const strip = (mat, seg, s0, s1, vA, yA, vB, yB) => {
      const a = trenchSegPoint(seg, s0, vA), b = trenchSegPoint(seg, s1, vA);
      const d = trenchSegPoint(seg, s1, vB), e = trenchSegPoint(seg, s0, vB);
      quad(mat, { ...a, y: yA }, { ...b, y: yA }, { ...d, y: yB }, { ...e, y: yB });
    };

    // crista de sacos gordos segmentados: pitch ~2,07 m, topo abaulado
    // (centro do saco mais alto que as juntas) + face externa descendo
    // 0,18 m sobre o talude; alturas alternadas determinísticas por
    // índice (sem random — mesma linha, mesmo desenho em todo cliente)
    const crestSacks = (seg, s0, s1, vOut, vIn, yBase) => {
      const pitch = 2.07; // saco longo e gordo, não tijolinho
      const n = Math.max(1, Math.round((s1 - s0) / pitch));
      const step = (s1 - s0) / n;
      for (let i = 0; i < n; i++) {
        const a = s0 + i * step, b = a + step, m = (a + b) / 2;
        const lift = (i % 2 === 0 ? 0.13 : 0.09);
        const seam = 0.03; // junta entre sacos lê como sombra, não fita
        const pt = (s, v, y) => ({ ...trenchSegPoint(seg, s, v), y });
        // topo abaulado ao longo do saco: junta baixa, centro alto
        quad('sand', pt(a, vOut, yBase + seam), pt(m, vOut, yBase + lift),
          pt(m, vIn, yBase + lift), pt(a, vIn, yBase + seam));
        quad('sand', pt(m, vOut, yBase + lift), pt(b, vOut, yBase + seam),
          pt(b, vIn, yBase + seam), pt(m, vIn, yBase + lift));
        // face externa do saco sobre o talude
        quad('sand', pt(a, vOut, yBase - 0.18), pt(b, vOut, yBase - 0.18),
          pt(b, vOut, yBase + seam), pt(a, vOut, yBase + seam));
      }
    };
    // duckboards: tábuas transversais com vão de lama entre elas
    const duckboards = (seg, s0, s1) => {
      const pitch = 1.55, gap = 0.14;
      for (let s = s0; s < s1 - 0.2; s += pitch) {
        strip('wood', seg, s, Math.min(s + pitch - gap, s1), -0.45, 0.09, 0.45, 0.09);
      }
    };
    // spoil: montes de terra escavada de altura alternada
    const spoilMounds = (seg) => {
      const pitch = 4.14;
      const n = Math.max(1, Math.round(seg.len / pitch));
      const step = seg.len / n;
      for (let i = 0; i < n; i++) {
        const h = P.spoilH * (i % 2 === 0 ? 1 : 0.72);
        strip('earth', seg, i * step, (i + 1) * step, P.spoilOut, 0.02, P.frontBase, h);
      }
    };

    const segs = trenchSegments(lineDef);
    for (const seg of segs) {
      const L = seg.len;
      const isMid = seg.index === 1; // acesso traseiro no trecho do meio
      const gap0 = L / 2 - P.accessHalf, gap1 = L / 2 + P.accessHalf;
      // fosso + duckboards
      strip('earth', seg, 0, L, -P.halfInterior, 0.04, P.halfInterior, 0.04);
      duckboards(seg, 0, L);
      // parapeito frontal: talude externo de terra, crista de sacos,
      // revestimento interno de tábuas, degrau de tiro, spoil à frente
      strip('earth', seg, 0, L, P.frontBase, 0, P.frontCrestOut, P.frontH);
      crestSacks(seg, 0, L, P.frontCrestOut, P.frontCrestIn, P.frontH);
      strip('wood', seg, 0, L, P.frontCrestIn, P.frontH, P.halfInterior, 0.04);
      // degrau de tiro recuado das juntas: canto do zigzag com largura
      // cheia p/ virar sem prender no parapeito (ver teste de movimento)
      strip('wood', seg, 1.3, L - 1.3, P.fireStepIn, P.fireStepH, P.halfInterior, P.fireStepH);
      spoilMounds(seg);
      // parados traseiro (com vão de acesso no trecho do meio)
      const rear = (s0, s1) => {
        if (s1 - s0 < 0.1) return;
        strip('earth', seg, s0, s1, P.rearBase, 0, P.rearCrestOut, P.rearH);
        crestSacks(seg, s0, s1, P.rearCrestOut, P.rearCrestIn, P.rearH);
        strip('wood', seg, s0, s1, P.rearCrestIn, P.rearH, -P.halfInterior, 0.04);
      };
      if (isMid) { rear(0, gap0); rear(gap1, L); } else rear(0, L);
      if (isMid) {
        // rampa de duckboards pelo vão + bochechas de terra do acesso
        strip('wood', seg, gap0, gap1, P.rearBase - 0.6, 0.03, -P.halfInterior, 0.07);
        for (const sEdge of [gap0, gap1]) {
          const a = trenchSegPoint(seg, sEdge, P.rearBase);
          const b = trenchSegPoint(seg, sEdge, -P.halfInterior);
          quad('earth',
            { ...a, y: 0 }, { ...b, y: 0.04 },
            { ...b, y: P.rearH }, { ...a, y: P.rearH * 0.55 });
        }
        // escada de tábuas encostada no parapeito frontal (subir p/ tiro/
        // vault): 2 longarinas inclinadas + 3 degraus, ao lado do acesso
        const sL = L / 2 + 2.9;
        for (const ds of [-0.3, 0.3]) {
          const a = trenchSegPoint(seg, sL + ds, 0.15);
          const b = trenchSegPoint(seg, sL + ds, P.frontCrestIn + 0.15);
          const a2 = trenchSegPoint(seg, sL + ds + 0.09, 0.15);
          const b2 = trenchSegPoint(seg, sL + ds + 0.09, P.frontCrestIn + 0.15);
          quad('wood', { ...a, y: 0.05 }, { ...a2, y: 0.05 },
            { ...b2, y: P.frontH + 0.22 }, { ...b, y: P.frontH + 0.22 });
        }
        for (const [ry, rv] of [[0.38, 0.62], [0.72, 1.02], [1.06, 1.42]]) {
          strip('wood', seg, sL - 0.34, sL + 0.43, rv - 0.11, ry, rv + 0.11, ry);
        }
      }
    }
    // pilhas de sacos fechando as extremidades do parapeito frontal
    for (const seg of [segs[0], segs[segs.length - 1]]) {
      const atStart = seg === segs[0];
      const sC = atStart ? -0.7 : seg.len + 0.7;
      const a = trenchSegPoint(seg, sC - 0.8, P.frontCrestIn - 0.15);
      const b = trenchSegPoint(seg, sC + 0.8, P.frontCrestIn - 0.15);
      const d = trenchSegPoint(seg, sC + 0.8, P.frontCrestOut + 0.25);
      const e = trenchSegPoint(seg, sC - 0.8, P.frontCrestOut + 0.25);
      quad('sand', { ...a, y: P.frontH - 0.12 }, { ...b, y: P.frontH - 0.12 },
        { ...d, y: P.frontH - 0.12 }, { ...e, y: P.frontH - 0.12 }); // topo
      quad('sand', { ...e, y: 0 }, { ...d, y: 0 },
        { ...d, y: P.frontH - 0.12 }, { ...e, y: P.frontH - 0.12 }); // face externa
    }

    const family = new THREE.Group();
    family.name = `cigkv-trench-${lineDef.id}`;
    family.position.set(c.x, 0, c.z);
    for (const [matName, data] of Object.entries(soup)) {
      if (!data.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mats[matName]);
      mesh.name = `cigkv-trench-${lineDef.id}-${matName}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // cull por linha (chunking): raio próprio de perfil baixo; a esfera
      // local à linha faz o passe esconder a linha inteira além dele
      mesh.userData.trench = true;
      mesh.userData.cullRadiusM = P.cullRadiusM;
      family.add(mesh);
      draws++;
      tris += data.pos.length / 9;
    }
    group.add(family);
  }
  return { trenchLines: CIGKV_TRENCH_PLAN.lines.length, trenchDraws: draws, trenchTris: tris };
}
