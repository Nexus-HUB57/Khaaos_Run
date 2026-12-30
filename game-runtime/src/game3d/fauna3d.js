// Khaaos Run — Task 65 (P1) + F48 FAUNA CANÔNICA POR MUNDO (os 5 cenários ganham vida).
// ==============================================================================
// O usuário cobrou os "características, animais, etc" de cada mundo conforme as
// descrições oficiais. O cânon (README "Mundos" + shared/worlds.ts):
//
//   • "Dinâmica de inatividade" — o "dedo-duro" (RATOS, MOSQUITOS, GAFANHOTOS e
//     GAIVOTAS) acompanha o jogador que evita combate — fauna geral dos Rings;
//   • W1 Barburhen — README W1: "tornam-se alimentos dos ABUTRES e CHACAIS
//     famintos" — F48: abutres em voo circular térmico sobre as zonas de
//     carniça + matilhas de chacais nas ruínas (corredores do urbano);
//   • W2 Priadus — "selva hostil, pântanos, flora carnívora, JACARÉS"
//     (README W2; crocs patrulham a Área Pantanosa);
//   • W3 Ckesalth — README W3: "tornam-se alimentos dos ABUTRES e sendo
//     consumidos pela areia movediça" — F48: abutres circulando o Cemitério
//     de Areia (o vultureScreech do profile de áudio agora tem corpo);
//   • W4 Arukheea — "tsunami iminente, TUBARÕES" (README W4) e shared/worlds.ts:
//     "Costão rochoso com esqueletos de baleia ... TUBARÕES patrulhando o mar"
//     + README W4: "tornam-se alimentos dos tubarões e AVES CARNICENTAS" —
//     F48: aves carnicentas (gaivota-do-morto de plumagem ardósia) em círculo
//     baixo sobre o Cemitério das Baleias e a Marina Fantasma;
//
// Contrato (idêntico ao districts3d/worldmarks3d):
//  - placements PUROS e determinísticos (SeededRng por seed+cenário);
//  - builder THREE headless-safe, geometria procedural; jacarés carregam mapas
//    PBR compartilhados no browser, com fallback sem textura nos testes Node;
//  - Fauna/Flora IA (2026-12-17): a fauna TEM função de jogo — dedo-duro
//    denuncia (sinal), predador telegrafa e morde, caça dropa carne. A
//    autoridade é a sim (gameAnimals); o visual espelha via bind/sync e os
//    cérebros visuais cuidam do resto (vitrine/ambiente/bandas).
//  - ANIMATORS em scene.userData.fauna.animators (main3d tick 1×/frame);
//  - AGITAÇÃO "dedo-duro": setAgitation(0..1) — pressão do Ring normalizada
//    pelo raio inicial do mundo (ringAgitation; 380 m nos mundos 5×).
//  - IA de comportamento (faunaAI3d): idle/wander/flee/investigate/stalk/
//    strike/swarm/flock + percepção (postura/ruído/cobertura), estímulos
//    (tiro/explosão/ferimento), fuga do anel/hazard via setContext.
//
// Espécies por mundo (ÂNCORAS nos distritos canônicos de layout3d):
//   CIGKV     — ratos + gafanhotos dedo-duro (mínimo coerente: a Bíblia não
//               explicita fauna hero no campo de instrução e a errata atribui
//               gaivota ao fundo costeiro de Arukheea — sem gaivota aqui);
//   Barburhen — ratos (urbano+industrial), gaivotas, mosquitos (poças ácidas),
//               MOSCAS (cadáveres / dedo-duro urbano);
//   Priadus   — JACARÉS (Área Pantanosa), mosquitos (pântano/bosque);
//               + flora carnívora em vegetation3d (pitcher / snap-trap);
//   Ckesalth  — GAFANHOTOS (vilarejo/refinaria/areia), mosquitos (lagoas de óleo),
//               ESCORPIÕES (areia / refinaria);
//   Arukheea  — TUBARÕES (mar, anel 458–599 m FORA da arena 5×), gaivotas,
//               esqueletos de baleia (Cemitério das Baleias), CARANGUEJOS (costão).
// F66 (DOCX de referência "Animais do Jogo": abutre, CACHORRO, chacal, rato,
// crocodilo, tubarão, gaivota):
//   Barburhen — CÃES RAIVOSOS (DOCX W1 "Plus −: cães raivosos"), territoriais
//               e ousados no urbano/extração;
//   Priadus   — ABUTRES + CHACAIS (DOCX W2: "Abutres, Chacais e Corpos
//               Apodrecendo" no lago da Área Pantanosa) + corpos no dressing.
import * as THREE from 'three';
import { priadusPbrMaterial } from './textures3d.js';
import { buildMicroDetailMaps } from './materials3d.js';
import { SeededRng } from '../shared/rng.js';
import { terrainHeightAt } from './terrain3d.js';
import { createBrain, createFaunaContext } from './faunaAI3d.js';
import { trainRoute, platformSlotPose, seedHashOf } from '../shared/zuTrain.js';
import { convoySlotPose } from '../shared/zuConvoy.js'; // Ckesalth/Arukheea desembarcam de COMBOIO (slot ≠ trem)

// distância ponto→AABB expandida (mesma matemática dos placements do dressing)
function insideCollider(x, z, c, margin) {
  return x > c.minX - margin && x < c.maxX + margin && z > c.minZ - margin && z < c.maxZ + margin;
}

// Segmento XZ × AABB (slab): linha de visada da vitrine livre de estruturas.
function segmentHitsBox(x0, z0, x1, z1, c) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  for (const [p, d, lo, hi] of [[x0, dx, c.minX, c.maxX], [z0, dz, c.minZ, c.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; }
    else {
      let a = (lo - p) / d, b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
  }
  return t1 > .02 && t0 < .98;
}

/**
 * Configuração canônica por mundo: quantidade de cada espécie (× density),
 * distrito(s)-casa de cada espécie (índice em layout.districts — layout3d.js)
 * e raios de vagância. shark usa ANEL marítimo fora da arena (205–268 m, mesmo
 * vocabulário dos marcos F16); whaleSkeleton é CENÁRIO fixo.
 */
// REALISMO 3D (veredito Lucas 2026-12-14): "Moscas gigantes, animais
// quadriculados — tá parecendo Roblox e não FreeFire." A sonda mediu a
// causa: mosca de 47 cm, mosquito de 51 cm, chacal de 2,19 m, cão de
// 2,30 m — frentes anteriores compraram reconhecimento com ESCALA
// exagerada (vitrine ×1,55–1,8 sobre builders já grandes) e flatShading
// em esferas de 5×3 segmentos lia bloco quadriculado. Agora cada espécie
// tem o tamanho natural da referência (metros, dimensão dominante) e o
// reconhecimento vem de proximidade no corredor, silhueta, cor, movimento
// e contexto — nunca de tamanho. Aprendizado: reconhecimento por escala
// exagerada destrói o realismo que ele devia provar.
export const FAUNA_REAL_SIZE = Object.freeze({
  rat: .58,        // corpo+cauda (rato grande de cidade fantasma)        // comprimento com cauda
  jackal: 1.1,     // comprimento com cauda (ombro ~.46)
  dog: 1.4,        // pastor-alemão, comprimento com cauda (ombro ~.64)
  seagull: 1.3,    // envergadura
  vulture: 2.7,   // envergadura (condor/abutre)
  carrionbird: 1.5,
  fly: .02, mosquito: .02, locust: .07,
  scorpion: .14, crab: .3, croc: 2.2, shark: 3.2,
});

export const FAUNA_PLAN = Object.freeze({
  // CIGKV REALISMO — auditoria canônica: Bíblia P1.1 "nenhuma fauna
  // canônica explicitada no PDF para o CIGKV. Não inventar fauna hero
  // aqui. A vida é humana"; errata: gaivota é fundo costeiro de Arukheea.
  // O mínimo coerente é o dedo-duro terrestre já caçável no mundo
  // (hunger3d: rat/locust) em tamanho natural e PRESENTE no desembarque —
  // antes os ratos nasciam a 558–597 m do slot e o gafanhoto a 258 m:
  // fauna existia no plano e era invisível no jogo. Gaivota removida do
  // CIGKV (correção de cânone). Contagens também fecham o bind
  // caça↔visual: a sim spawna 6 ratos + 3 enxames caçáveis e a vitrine
  // (showcase) não é bindável — no Low (density .7) sobram 9-3=6 ratos e
  // 4-1=3 enxames bindáveis, sem animal de caça invisível.
  CIGKV: Object.freeze({
    rat: { count: 13, districts: [0, 1], roam: 26 },
    locust: { swarms: 6, districts: [2], roam: 30 },
  }),
  // IDENTIDADE 2026-12-13 (veredito Lucas: "sem vida, sem fauna e flora"):
  // a fauna canônica existia em contagem 1× — na arena 5× era invisível.
  // Contagens ×~2, vagância maior e um segundo termal de abutres sobre o
  // Parque/Industrial: desembarcar e ver vida (abutre girando, gaivota,
  // chacal/cão vasculhando, rato fugindo, mosca nos corpos).
  Barburhen: Object.freeze({
    rat: { count: 16, districts: [0, 1, 3], roam: 44 },
    seagull: { bands: 2, birdsPerBand: 5, orbit: 150, height: 40 },
    mosquito: { count: 3, districts: [2, 3], roam: 18 },
    // Cadáveres / poças ácidas — enxames de moscas (dedo-duro urbano)
    fly: { swarms: 4, districts: [0, 1, 2, 3], roam: 24 },
    // F48 — README W1: "alimentos dos ABUTRES e CHACAIS famintos": os
    // termais dos abutres giram sobre os setores de esqueletos/desabamento
    // e sobre o Parque/Industrial; a matilha de chacais vasculha a cidade.
    vulture: { bands: 2, birdsPerBand: 4, districts: [0, 1, 2, 3], roam: 34, orbit: 17, height: 26 },
    jackal: { count: 6, districts: [0, 1, 3], roam: 34 },
    // F66 — DOCX W1 (Plus−): "Cães raivosos" — territorial e ousado, late e
    // INVESTIGA o jogador de longe (boldness acima do chacal).
    dog: { count: 4, districts: [0, 3], roam: 32 },
    // Cidade fantasma (2026-12-13): gafanhoto é dedo-duro geral dos Rings
    // e faltava em Barburhen — entra no Parque/Urbano/Industrial. Visual
    // apenas: a tabela de caça (hunger3d) não muda nesta frente.
    locust: { swarms: 3, districts: [2, 0, 3], roam: 30 },
  }),
  // Fase 12.2 — Priadus 5×: contagens sobem com a área (densidade não cai
  // 5×; lição da #515) sem multiplicador de tamanho — reconhecimento por
  // proximidade no slot real (vitrine abaixo), silhueta e movimento.
  Priadus: Object.freeze({
    // count 7 fecha o bind no Low: round(7×.7)=5 visuais − 2 vitrine = 3
    // bindáveis = os 3 jacarés de caça da sim (antes: 2 < 3, 1 invisível).
    croc: { count: 7, districts: [0, 2], roam: 26 },
    mosquito: { count: 5, districts: [0, 2], roam: 14 },
    // F66 — DOCX W2: "Abutres, Chacais e Corpos Apodrecendo" (lago da Área
    // Pantanosa) — térmico sobre a água/lago e matilha no Bosque/Caça; os
    // corpos/esqueletos são meshes de lore no districts3d.
    vulture: { bands: 2, birdsPerBand: 3, districts: [0, 2], roam: 30, orbit: 15, height: 22 },
    jackal: { count: 5, districts: [1, 2], roam: 26 },
  }),
  // Fase 12.3 — Ckesalth 5×: contagens sobem com a área (densidade não cai
  // 5×; lição da #515) sem multiplicador de tamanho. As contagens também
  // fecham o bind caça↔visual no Low (density .7, vitrine não é bindável):
  // a sim spawna 4 escorpiões + 3 enxames de gafanhoto caçáveis
  // (hunger3d/sim3d) e sobram 6−2=4 escorpiões e 4−1=3 enxames bindáveis —
  // sem caça invisível no celular fraco. Abutre 3 bandas: no Low restam 2
  // (vitrine do corredor + térmico do Cemitério de Areia, cânone F48).
  Ckesalth: Object.freeze({
    locust: { swarms: 6, districts: [1, 2, 3], roam: 34 },
    mosquito: { count: 3, districts: [2], roam: 12 },
    // Areia / refinaria — escorpiões de deserto
    scorpion: { count: 9, districts: [0, 1, 3], roam: 16 },
    // F48 — README W3: "alimentos dos ABUTRES" — térmico sobre o Cemitério de
    // Areia (distrito dos bones/quicksand), o corpo do vultureScreech.
    vulture: { bands: 3, birdsPerBand: 3, districts: [3], roam: 24, orbit: 17, height: 28 },
  }),
  // Fase 12.4 — Arukheea 5×: contagens sobem com a área (densidade não cai
  // 5×; lição da #515) sem multiplicador de tamanho. Anel dos tubarões e
  // órbita das gaivotas escalam ×√5 com o mar (205–268 → 458–599 m, fora
  // do anel inicial de 380 m; órbita 130 → 290 m). As contagens também
  // fecham o bind caça↔visual no Low (density .7, vitrine não é
  // bindável): a sim spawna 4 caranguejos caçáveis (hunger3d/sim3d) e
  // sobram 7−2=5 bindáveis — sem caça invisível no celular fraco.
  // Gaivota 3 bandas: no Low restam 2 (vitrine do corredor + fundo
  // costeiro canônico em órbita alta). Carnicenta 2 bandas sobre o
  // Cemitério das Baleias (no Low, 1 — o círculo baixo canônico F48).
  Arukheea: Object.freeze({
    shark: { count: 6, ringMin: 458, ringMax: 599 },
    seagull: { bands: 3, birdsPerBand: 5, orbit: 290, height: 46 },
    whaleSkeleton: { count: 3, districts: [2], roam: 30 },
    // Costão / enseadas / marina — caranguejos na linha d'água
    crab: { count: 10, districts: [0, 1, 3], roam: 18 },
    // F48 — README W4: "alimentos dos tubarões e AVES CARNICENTAS" — círculo
    // BAIXO e nervoso sobre o Cemitério das Baleias (diferente das gaivotas
    // altas: a carnicenta espera a carcaça, não o peixe).
    carrionbird: { bands: 2, birdsPerBand: 4, districts: [2], roam: 26, orbit: 12, height: 17 },
  }),
});

/**
 * Placements PUROS (sem THREE): mesma seed+cenário → mesmos âncoras.
 * Âncoras evitam colliders de estruturas (margem 2.5 m) e a praça central
 * (r < 50) — fauna não nasce dentro de prédio nem no terminal ZEX.
 */
export function faunaPlacements(layout, scenarioId, { density = 1 } = {}) {
  const plan = FAUNA_PLAN[scenarioId] ?? FAUNA_PLAN.CIGKV;
  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:fauna`);
  const items = [];
  const counts = {};
  const districts = layout.districts ?? [];

  const anchor = (districtsIdx, roam) => {
    // candidato determinístico: centro do distrito + dispersão, filtrado por
    // colliders/praça (até 9 tentativas; fallback = centro do distrito)
    for (let i = 0; i < 9; i++) {
      const d = districts[districtsIdx] ?? { cx: 0, cz: 0 };
      const a = rng.next() * Math.PI * 2;
      const r = Math.sqrt(rng.next()) * roam;
      const x = d.cx + Math.cos(a) * r;
      const z = d.cz + Math.sin(a) * r;
      if (Math.hypot(x, z) < 50) continue;                       // praça central
      if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(x, z, c, 2.5))) continue;
      return { x, z };
    }
    const d = districts[districtsIdx] ?? { cx: 0, cz: 0 };
    return { x: d.cx, z: d.cz };
  };

  const seaRingAnchor = (ringMin, ringMax) => {
    const a = rng.next() * Math.PI * 2;
    const r = ringMin + rng.next() * (ringMax - ringMin);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  };

  const push = (kind, n, fn, extra = {}) => {
    const total = Math.max(n > 0 ? 1 : 0, Math.round(n * density));
    for (let i = 0; i < total; i++) items.push({ kind, ...fn(i), ...extra });
    counts[kind] = (counts[kind] ?? 0) + total;
  };

  if (plan.rat) push('rat', plan.rat.count, () => {
    const dIdx = plan.rat.districts[Math.floor(rng.next() * plan.rat.districts.length)];
    return { ...anchor(dIdx, plan.rat.roam), homeR: plan.rat.roam, district: dIdx };
  });
  if (plan.seagull) push('seagull', plan.seagull.bands, () => ({
    x: 0, z: 0, orbit: plan.seagull.orbit + rng.next() * 40,
    height: plan.seagull.height + rng.next() * 10,
    birds: plan.seagull.birdsPerBand, dir: rng.next() < .5 ? 1 : -1,
  }), { band: true });
  if (plan.mosquito) push('mosquito', plan.mosquito.count, () => {
    const dIdx = plan.mosquito.districts[Math.floor(rng.next() * plan.mosquito.districts.length)];
    return { ...anchor(dIdx, plan.mosquito.roam), homeR: plan.mosquito.roam, district: dIdx };
  });
  if (plan.locust) push('locust', plan.locust.swarms, () => {
    const dIdx = plan.locust.districts[Math.floor(rng.next() * plan.locust.districts.length)];
    return { ...anchor(dIdx, plan.locust.roam), homeR: plan.locust.roam, district: dIdx };
  });
  if (plan.croc) push('croc', plan.croc.count, () => {
    const dIdx = plan.croc.districts[0];
    return { ...anchor(dIdx, plan.croc.roam), homeR: plan.croc.roam, district: dIdx };
  });
  if (plan.shark) push('shark', plan.shark.count, () => {
    const p = seaRingAnchor(plan.shark.ringMin, plan.shark.ringMax);
    return { ...p, dir: rng.next() < .5 ? 1 : -1, dive: 1 + rng.next() * 1.4,
      ringMin: plan.shark.ringMin, ringMax: plan.shark.ringMax };
  });
  if (plan.whaleSkeleton) push('whaleSkeleton', plan.whaleSkeleton.count, () => {
    const dIdx = plan.whaleSkeleton.districts[0];
    return { ...anchor(dIdx, plan.whaleSkeleton.roam), rot: rng.next() * Math.PI * 2 };
  });
  if (plan.fly) push('fly', plan.fly.swarms, () => {
    const dIdx = plan.fly.districts[Math.floor(rng.next() * plan.fly.districts.length)];
    return { ...anchor(dIdx, plan.fly.roam), homeR: plan.fly.roam, district: dIdx };
  });
  // F48 — bandas de abutre/ave carnicenta: banda ancorada NA ZONA DE CARNIÇA
  // (esqueletos/bones/desabamento do distrito), não no centro do mapa.
  const pushRaptorBand = (key) => {
    const spec = plan[key];
    push(key, spec.bands, () => {
      const dIdx = spec.districts[Math.floor(rng.next() * spec.districts.length)];
      const c = anchor(dIdx, spec.roam);
      return {
        ...c,
        orbit: spec.orbit + rng.next() * spec.orbit * .35,
        height: spec.height + rng.next() * spec.height * .18,
        birds: spec.birdsPerBand, dir: rng.next() < .5 ? 1 : -1,
      };
    }, { band: true });
  };
  if (plan.vulture) pushRaptorBand('vulture');
  if (plan.carrionbird) pushRaptorBand('carrionbird');
  if (plan.jackal) push('jackal', plan.jackal.count, () => {
    const dIdx = plan.jackal.districts[Math.floor(rng.next() * plan.jackal.districts.length)];
    return { ...anchor(dIdx, plan.jackal.roam), homeR: plan.jackal.roam, district: dIdx };
  });
  // F66 — cão raivoso (W1): quadrúpede territorial, mesma passada do canídeo
  // com cabeça erguida (late/alerta em vez de farejar).
  if (plan.dog) push('dog', plan.dog.count, () => {
    const dIdx = plan.dog.districts[Math.floor(rng.next() * plan.dog.districts.length)];
    return { ...anchor(dIdx, plan.dog.roam), homeR: plan.dog.roam, district: dIdx };
  });
  if (plan.scorpion) push('scorpion', plan.scorpion.count, () => {
    const dIdx = plan.scorpion.districts[Math.floor(rng.next() * plan.scorpion.districts.length)];
    return { ...anchor(dIdx, plan.scorpion.roam), homeR: plan.scorpion.roam, district: dIdx };
  });
  if (plan.crab) push('crab', plan.crab.count, () => {
    const dIdx = plan.crab.districts[Math.floor(rng.next() * plan.crab.districts.length)];
    return { ...anchor(dIdx, plan.crab.roam), homeR: plan.crab.roam, district: dIdx };
  });

  // CIDADE FANTASMA + VEREDITO 2026-12-14 ("a fauna não presente", moto
  // g100) — vitrine do primeiro quadro ancorada no SLOT REAL de
  // desembarque, não no playerSpawn canônico. Diagnóstico medido: o slot
  // do jogador (platformSlotPose da rota da sim) fica ~13 m do spawn e o
  // meio-FOV horizontal em retrato (FOVy 62, aspect ~0,46) é só ~15,5° —
  // as âncoras antigas, laterais de 7–30 m a partir do spawn, caíam
  // 16–72° fora do eixo do slot: só 3–5 das 11 no quadro retrato, e as
  // restantes vagavam para fora (homeR 9–18 m). Correção: origem = slot,
  // cone retrato |ângulo| ≤ ~10° (margem dentro dos 15,5°), distância de
  // reconhecimento por espécie, linha de visada livre de colliders altos,
  // homeR curto p/ a vitrine não derivar para fora do quadro e alvo de
  // travessia lateral (movimento perpendicular = velocidade de tela).
  if ((scenarioId === 'Barburhen' || scenarioId === 'Priadus') && layout.playerSpawn) {
    const slot = platformSlotPose(trainRoute(layout.playerSpawn, seedHashOf(layout.seed)), 0, 0, 0);
    const len = Math.hypot(slot.x, slot.z) || 1;
    const ux = -slot.x / len, uz = -slot.z / len, vx = -uz, vz = ux;
    const at = (along, lateral) => ({
      x: +(slot.x + ux * along + vx * lateral).toFixed(2),
      z: +(slot.z + uz * along + vz * lateral).toFixed(2),
    });
    const losClear = (x, z) => !(layout.colliders ?? []).some((c) =>
      (c.yMax ?? 99) > 1.6 && segmentHitsBox(slot.x, slot.z, x, z, c));
    // [espécie, along, lateral, homeR] — ângulo máx. ~10°, tamanho natural
    // Reconciliação #528×#522: tamanho natural (sem multiplicador de
    // vitrine — "moscas gigantes" reprovadas no G100) com proximidade
    // de reconhecimento dentro do cone retrato do slot real (≤ ~10°).
    // homeR ~0,28×along: a vitrine não deriva para fora do retrato.
    // Fase 12.2: Priadus entra na mesma gramática com as espécies do
    // cânone W2 (mosquito do pântano, chacal, jacaré junto ao lago da
    // vitrine, abutre em térmico baixo sobre o corredor).
    const showcase = scenarioId === 'Priadus' ? [
      ['mosquito', 10, 1.7, 2.8], ['mosquito', 14, -2.4, 3.9],
      ['jackal', 20, -3.4, 5.6], ['croc', 30, -5.2, 8.4],
      ['jackal', 32, 5.5, 9.0], ['croc', 40, 6.5, 11.2],
    ] : [
      ['rat', 8, -1.4, 2.2], ['rat', 12, 2, 3.4], ['rat', 16, -2.8, 4.5],
      ['fly', 10, 1.7, 2.8], ['mosquito', 13, -2.2, 3.6], ['locust', 12, 2, 3.4],
      ['jackal', 22, -3.8, 6.2], ['dog', 27, 4.7, 7.6], ['jackal', 34, 5.9, 9.5],
    ];
    const used = {};
    for (const [kind, along, lateral, homeR] of showcase) {
      const idx = used[kind] ?? 0;
      used[kind] = idx + 1;
      const item = items.filter((i) => i.kind === kind)[idx];
      if (!item) continue;
      let placed = null;
      for (const dAlong of [0, 3, -3, 6, -5]) {
        for (const dLat of [0, 1.5, -1.5, 3, -3]) {
          const a = along + dAlong, l = lateral + dLat;
          if (a < 8 || Math.abs(Math.atan2(l, a)) > 12 * Math.PI / 180) continue;
          const p = at(a, l);
          if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
          if (!losClear(p.x, p.z)) continue;
          placed = { ...p, along: a, lateral: l };
          break;
        }
        if (placed) break;
      }
      const p = placed ?? { ...at(along, lateral), along, lateral };
      item.x = p.x; item.z = p.z;
      item.homeR = homeR; item.showcase = true; item.corridor = p.along;
      // travessia lateral inicial: cruza o quadro em vez de fugir pelo eixo
      item.cross = at(p.along, -Math.sign(p.lateral || 1) * Math.max(2.5, homeR * .8));
    }
    // Aves dentro do cone retrato e abaixo do topo do quadro (meio-FOV
    // vertical 31°), em envergadura natural (#528): proximidade faz o
    // reconhecimento — gaivota elevação ~21°, abutre ~19° sobre o corredor.
    const bandShowcase = scenarioId === 'Priadus'
      ? [['vulture', 40, 5, 17, 13]]
      : [['seagull', 34, -5, 13, 11], ['vulture', 40, 5, 17, 13]];
    for (const [kind, along, lateral, height, orbit] of bandShowcase) {
      const item = items.find((i) => i.kind === kind);
      if (!item) continue;
      const p = at(along, lateral);
      item.x = p.x; item.z = p.z;
      item.height = height; item.orbit = orbit;
      item.showcase = true; item.corridor = along;
    }
    // Presença na área jogável além do primeiro quadro: ~60% da fauna
    // terrestre fora da vitrine sai dos centros de distrito (300–600 m do
    // pouso, mediana medida 68–120 m no Low) para o corredor
    // desembarque→centro que o jogador atravessa (85–260 m do slot,
    // lateral ±38 m, dentro do anel inicial de 380 m, fora da praça).
    // Contagens/meshes inalterados; determinístico pela mesma seed.
    for (const item of items) {
      if (item.showcase || item.band) continue;
      if (!['rat', 'jackal', 'dog', 'fly', 'mosquito', 'locust', 'croc'].includes(item.kind)) continue;
      if (rng.next() >= .6) continue;
      for (let tries = 0; tries < 6; tries++) {
        const p = at(85 + rng.next() * 175, (rng.next() * 2 - 1) * 38);
        if (Math.hypot(p.x, p.z) > 365 || Math.hypot(p.x, p.z) < 55) continue;
        if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
        item.x = p.x; item.z = p.z;
        item.homeR = Math.min(item.homeR ?? 16, 16);
        item.corridor = Math.hypot(p.x - slot.x, p.z - slot.z);
        break;
      }
    }
  }

  // CIGKV REALISMO — vitrine do primeiro quadro ancorada no SLOT REAL de
  // desembarque (mesma gramática provada em Barburhen): cone retrato
  // |ângulo| ≤ ~12°, tamanho natural, linha de visada livre, homeR curto
  // e travessia lateral. Ratos junto às casas/barreiras do corredor e
  // gafanhotos sobre o capim — dedo-duro legível sem inventar fauna hero.
  // O restante sai dos centros de distrito (centenas de metros) para o
  // corredor desembarque→centro que o jogador atravessa.
  if (scenarioId === 'CIGKV' && layout.playerSpawn) {
    const slot = platformSlotPose(trainRoute(layout.playerSpawn, seedHashOf(layout.seed)), 0, 0, 0);
    const len = Math.hypot(slot.x, slot.z) || 1;
    const ux = -slot.x / len, uz = -slot.z / len, vx = -uz, vz = ux;
    const at = (along, lateral) => ({
      x: +(slot.x + ux * along + vx * lateral).toFixed(2),
      z: +(slot.z + uz * along + vz * lateral).toFixed(2),
    });
    const losClear = (x, z) => !(layout.colliders ?? []).some((c) =>
      (c.yMax ?? 99) > 1.6 && segmentHitsBox(slot.x, slot.z, x, z, c));
    const showcase = [
      ['rat', 9, -1.6, 2.4], ['rat', 13, 2.1, 3.6], ['rat', 18, -3.0, 5.0],
      ['locust', 14, 2.4, 3.8],
    ];
    const used = {};
    for (const [kind, along, lateral, homeR] of showcase) {
      const idx = used[kind] ?? 0;
      used[kind] = idx + 1;
      const item = items.filter((i) => i.kind === kind)[idx];
      if (!item) continue;
      let placed = null;
      for (const dAlong of [0, 3, -3, 6, -5]) {
        for (const dLat of [0, 1.5, -1.5, 3, -3]) {
          const a = along + dAlong, l = lateral + dLat;
          if (a < 8 || Math.abs(Math.atan2(l, a)) > 12 * Math.PI / 180) continue;
          const p = at(a, l);
          if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
          if (!losClear(p.x, p.z)) continue;
          placed = { ...p, along: a, lateral: l };
          break;
        }
        if (placed) break;
      }
      const p = placed ?? { ...at(along, lateral), along, lateral };
      item.x = p.x; item.z = p.z;
      item.homeR = homeR; item.showcase = true; item.corridor = p.along;
      item.cross = at(p.along, -Math.sign(p.lateral || 1) * Math.max(2.5, homeR * .8));
    }
    // Presença além do primeiro quadro (CIGKV VIVO, veredito G100
    // 2026-12-18 noite: "fauna ausente" na montanha): a fauna restante
    // vivia só no corredor 55–205 m do desembarque — vale/mirante e
    // setores nasciam sem vida. Mesmas contagens/espécies (bind
    // caça↔visual intacto), âncoras determinísticas nas rotas do vale
    // e nos setores; fallback = corredor histórico se o ponto cair
    // dentro de collider.
    // Por espécie: 1 rato na rota Sul do vale (5 meshes) + gafanhotos
    // nas rotas Leste/Oeste (1 mesh o enxame) — três ratos no vale
    // estouravam o teto de draws do centro (470 > 450). Mesma vida,
    // orçamento honesto.
    const vivoSpots = {
      rat: [[38, -118], [12, 240], [-14, 190], [190, 180], [-210, 150], [265, -245]],
      locust: [[105, -82], [-55, -115], [-230, -170]],
    };
    const vivoIdx = { rat: 0, locust: 0 };
    for (const item of items) {
      if (item.showcase || item.band) continue;
      if (!['rat', 'locust'].includes(item.kind)) continue;
      const spots = vivoSpots[item.kind];
      const [vx, vz] = spots[vivoIdx[item.kind]++ % spots.length];
      const jitter = () => (rng.next() * 2 - 1) * 6;
      let placedVivo = false;
      for (let tries = 0; tries < 8 && !placedVivo; tries++) {
        const px = vx + jitter(), pz = vz + jitter();
        if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(px, pz, c, 2.5))) continue;
        item.x = +px.toFixed(2); item.z = +pz.toFixed(2);
        item.homeR = Math.min(item.homeR ?? 16, 16);
        item.corridor = Math.hypot(px - slot.x, pz - slot.z);
        item.cross = { x: +(px + 8).toFixed(2), z: pz };
        placedVivo = true;
      }
      if (placedVivo) continue;
      for (let tries = 0; tries < 8; tries++) {
        const p = at(55 + rng.next() * 150, (rng.next() * 2 - 1) * 34);
        if (Math.hypot(p.x, p.z) > 365 || Math.hypot(p.x, p.z) < 55) continue;
        if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
        item.x = p.x; item.z = p.z;
        item.homeR = Math.min(item.homeR ?? 16, 16);
        item.corridor = Math.hypot(p.x - slot.x, p.z - slot.z);
        break;
      }
    }
  }

  // Fase 12.3 — CKESALTH: vitrine do primeiro quadro ancorada no SLOT REAL
  // do COMBOIO (convoySlotPose da rota da sim, caminhão 0/lugar 0 do
  // jogador — grade 20×5: along −17,1 m × lateral −4,8 m a partir do
  // spawn, NÃO o slot do trem). Medido antes: 0 fauna no cone retrato e 0
  // no corredor desembarque→centro (1× e 5×). Mesma gramática provada em
  // Barburhen/Priadus/CIGKV: cone retrato |ângulo| ≤ ~12° (meio-FOV
  // retrato ~15,5°), tamanho natural sem multiplicador (#528), linha de
  // visada livre de colliders altos, homeR curto anti-deriva e travessia
  // lateral. O olhar assume faceCenterYaw (centro do mapa) — eixo
  // derivado do slot, nunca coordenada absoluta: vale em 1× e em 5×
  // (spawn (125,−80) → (280,−179)) sem tocar em safeZone/layout.
  // Espécies só do cânone W3: escorpião perto (silhueta/cauda), enxame de
  // gafanhotos cruzando, nuvem de mosquitos legível como nuvem (membro de
  // 2 cm, sem "mosca gigante") e abutre em térmico baixo sobre o corredor
  // — as demais bandas seguem sobre o Cemitério de Areia (distrito 3).
  if (scenarioId === 'Ckesalth' && layout.playerSpawn) {
    const slot = convoySlotPose(trainRoute(layout.playerSpawn, seedHashOf(layout.seed)), 0, 0, 0);
    const len = Math.hypot(slot.x, slot.z) || 1;
    const ux = -slot.x / len, uz = -slot.z / len, vx = -uz, vz = ux;
    const at = (along, lateral) => ({
      x: +(slot.x + ux * along + vx * lateral).toFixed(2),
      z: +(slot.z + uz * along + vz * lateral).toFixed(2),
    });
    const losClear = (x, z) => !(layout.colliders ?? []).some((c) =>
      (c.yMax ?? 99) > 1.6 && segmentHitsBox(slot.x, slot.z, x, z, c));
    // [espécie, along, lateral, homeR] — escorpião de 14 cm pede
    // proximidade (7/10,5 m); enxames reconhecem por movimento/nuvem.
    const showcase = [
      ['scorpion', 7, -1.2, 2.0], ['scorpion', 10.5, 1.8, 3.0],
      ['locust', 11, 1.9, 3.1], ['mosquito', 16, -2.7, 4.5],
    ];
    const used = {};
    for (const [kind, along, lateral, homeR] of showcase) {
      const idx = used[kind] ?? 0;
      used[kind] = idx + 1;
      const item = items.filter((i) => i.kind === kind)[idx];
      if (!item) continue;
      let placed = null;
      for (const dAlong of [0, 3, -3, 6, -5]) {
        for (const dLat of [0, 1.5, -1.5, 3, -3]) {
          const a = along + dAlong, l = lateral + dLat;
          if (a < 6.5 || Math.abs(Math.atan2(l, a)) > 12 * Math.PI / 180) continue;
          const p = at(a, l);
          if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
          if (!losClear(p.x, p.z)) continue;
          placed = { ...p, along: a, lateral: l };
          break;
        }
        if (placed) break;
      }
      const p = placed ?? { ...at(along, lateral), along, lateral };
      item.x = p.x; item.z = p.z;
      item.homeR = homeR; item.showcase = true; item.corridor = p.along;
      // travessia lateral inicial: cruza o quadro em vez de fugir pelo eixo
      item.cross = at(p.along, -Math.sign(p.lateral || 1) * Math.max(2.5, homeR * .8));
    }
    // Abutre em térmico baixo sobre o corredor (elevação ~20°, dentro do
    // meio-FOV vertical de 31°), envergadura natural — só a 1ª banda;
    // as restantes ficam sobre o Cemitério de Areia.
    const band = items.find((i) => i.kind === 'vulture');
    if (band) {
      const p = at(42, 5);
      band.x = p.x; band.z = p.z;
      band.height = 17; band.orbit = 13;
      band.showcase = true; band.corridor = 42;
    }
    // Presença no corredor desembarque→centro: ~60% da fauna terrestre
    // fora da vitrine sai dos centros de distrito distantes para o eixo
    // que o jogador atravessa (padrão Barburhen). Faixa derivada da
    // distância do slot ao centro — mesma fração em 1× e 5×, dentro do
    // anel inicial e fora da praça. Contagens/meshes inalterados.
    for (const item of items) {
      if (item.showcase || item.band) continue;
      if (!['scorpion', 'locust', 'mosquito'].includes(item.kind)) continue;
      if (rng.next() >= .6) continue;
      for (let tries = 0; tries < 6; tries++) {
        const p = at(70 + rng.next() * len * .55, (rng.next() * 2 - 1) * 38);
        if (Math.hypot(p.x, p.z) > len * 1.1 || Math.hypot(p.x, p.z) < 55) continue;
        if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
        item.x = p.x; item.z = p.z;
        item.homeR = Math.min(item.homeR ?? 16, 16);
        item.corridor = Math.hypot(p.x - slot.x, p.z - slot.z);
        break;
      }
    }
  }

  // Fase 12.4 — ARUKHEEA: vitrine do primeiro quadro ancorada no SLOT
  // REAL do COMBOIO (convoySlotPose, caminhão 0/lugar 0 — mesma gramática
  // provada em Ckesalth 12.3). Medido antes (1× e 5×): 0 fauna no cone
  // retrato — gaivotas em órbita alta sobre o centro, caranguejos a
  // ~440 m nos distritos, carnicentas sobre o Cemitério distante.
  // Espécies só do cânone W4: caranguejos do costão perto (pinça/silhueta
  // lateral, travessia de lado é a assinatura do caranguejo) e gaivota —
  // fundo costeiro canônico de Arukheea (errata) — em voo baixo sobre o
  // corredor, rumo à prisão. Tubarões seguem no mar (anel 458–599 m) e
  // as carnicentas sobre o Cemitério das Baleias (F48): a vitrine soma,
  // não rouba o cânone. Tamanho natural, sem multiplicador (#528).
  if (scenarioId === 'Arukheea' && layout.playerSpawn) {
    const slot = convoySlotPose(trainRoute(layout.playerSpawn, seedHashOf(layout.seed)), 0, 0, 0);
    const len = Math.hypot(slot.x, slot.z) || 1;
    const ux = -slot.x / len, uz = -slot.z / len, vx = -uz, vz = ux;
    const at = (along, lateral) => ({
      x: +(slot.x + ux * along + vx * lateral).toFixed(2),
      z: +(slot.z + uz * along + vz * lateral).toFixed(2),
    });
    const losClear = (x, z) => !(layout.colliders ?? []).some((c) =>
      (c.yMax ?? 99) > 1.6 && segmentHitsBox(slot.x, slot.z, x, z, c));
    // [espécie, along, lateral, homeR] — caranguejo de 30 cm pede
    // proximidade (7/10,5 m); cone retrato |ângulo| ≤ ~12°.
    const showcase = [
      ['crab', 7, -1.2, 2.0], ['crab', 10.5, 1.8, 3.0],
    ];
    const used = {};
    for (const [kind, along, lateral, homeR] of showcase) {
      const idx = used[kind] ?? 0;
      used[kind] = idx + 1;
      const item = items.filter((i) => i.kind === kind)[idx];
      if (!item) continue;
      let placed = null;
      for (const dAlong of [0, 3, -3, 6, -5]) {
        for (const dLat of [0, 1.5, -1.5, 3, -3]) {
          const a = along + dAlong, l = lateral + dLat;
          if (a < 6.5 || Math.abs(Math.atan2(l, a)) > 12 * Math.PI / 180) continue;
          const p = at(a, l);
          if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
          if (!losClear(p.x, p.z)) continue;
          placed = { ...p, along: a, lateral: l };
          break;
        }
        if (placed) break;
      }
      const p = placed ?? { ...at(along, lateral), along, lateral };
      item.x = p.x; item.z = p.z;
      item.homeR = homeR; item.showcase = true; item.corridor = p.along;
      // travessia lateral inicial: caranguejo cruza de lado pelo quadro
      item.cross = at(p.along, -Math.sign(p.lateral || 1) * Math.max(2.5, homeR * .8));
    }
    // Gaivota em voo baixo sobre o corredor (elevação ~21°, dentro do
    // meio-FOV vertical de 31°), envergadura natural — só a 1ª banda;
    // as restantes seguem o fundo costeiro em órbita alta.
    const band = items.find((i) => i.kind === 'seagull');
    if (band) {
      const p = at(34, -5);
      band.x = p.x; band.z = p.z;
      band.height = 13; band.orbit = 11;
      band.showcase = true; band.corridor = 34;
    }
    // Presença no corredor desembarque→centro: ~60% dos caranguejos fora
    // da vitrine sai dos centros de distrito distantes para o eixo que o
    // jogador atravessa rumo à prisão (padrão Ckesalth/Barburhen).
    for (const item of items) {
      if (item.showcase || item.band) continue;
      if (item.kind !== 'crab') continue;
      if (rng.next() >= .6) continue;
      for (let tries = 0; tries < 6; tries++) {
        const p = at(70 + rng.next() * len * .55, (rng.next() * 2 - 1) * 38);
        if (Math.hypot(p.x, p.z) > len * 1.1 || Math.hypot(p.x, p.z) < 55) continue;
        if (((layout.placementColliders ?? layout.colliders) ?? []).some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
        item.x = p.x; item.z = p.z;
        item.homeR = Math.min(item.homeR ?? 16, 16);
        item.corridor = Math.hypot(p.x - slot.x, p.z - slot.z);
        break;
      }
    }
  }

  return { items, counts, species: Object.keys(counts).filter((k) => counts[k] > 0) };
}

// ------------------------------------------------- fábricas de malhas ----
// CIDADE FANTASMA (2026-12-13) — "preciso de todos os animais e aves
// perfeitos" (Lucas). Cada espécie canônica de Barburhen ganha modelagem
// reconhecível (proporção, cor da espécie, cabeça/orelha/bico/cauda/pata),
// movimento próprio e fusão de geometria com cor por vértice: o corpo
// vira 1 mesh, só as partes animadas (asa/perna/cabeça/cauda) são meshes
// separadas. Enxames viram 1 InstancedMesh por grupo. Resultado: mais
// detalhe com MENOS draw calls que os builders antigos (335 meshes no Low).
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({
  color, roughness: o.rough ?? .85, metalness: o.metal ?? .05,
  ...(o.emissive ? { emissive: o.emissive, emissiveIntensity: o.ei ?? 1 } : {}),
});

const noShadow = (m) => { m.castShadow = false; m.receiveShadow = false; return m; };

// Smooth shading: flatShading em esfera de poucos segmentos era o
// "quadriculado" do veredito — corpo de animal é superfície contínua.
// QUALIDADE 2026-12-19 (veredito Lucas: "qualidade dos animais
// vergonhosa, tipo Roblox"): a causa medida era superfície lisa de cor
// chapada — esfera 6x3 facetada, sem textura, perna/pata de papel.
// Agora: textura procedural própria (pelo/pena/escama, canvas 256,
// compartilhada, multiplica a cor por vértice), segmentos suaves e
// escultura por espécie. Fauna inteira custava 5-12k tris/mundo no Low
// (orçamentos 115-260k): havia folga, faltava acabamento.
function faunaDetailTexture(kind) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); if (!x) return null;
  x.fillStyle = '#d9d9d9'; x.fillRect(0, 0, 256, 256);
  let seed = kind === 'fur' ? 7 : kind === 'feather' ? 13 : 29;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (kind === 'fur') {
    for (let i = 0; i < 9000; i++) {
      const v = 105 + Math.floor(rnd() * 150);
      x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 1;
      const px = rnd() * 256, py = rnd() * 256, len = 5 + rnd() * 11, a = .5 + rnd() * .5;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(a) * 2, py + len); x.stroke();
    }
  } else if (kind === 'feather') {
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const v = 165 + Math.floor(rnd() * 80), cx = col * 32 + (row % 2) * 16, cy = row * 32;
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.beginPath(); x.ellipse(cx, cy + 20, 17, 24, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(70,70,70,.55)'; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy + 42); x.stroke();
    }
  } else {
    for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
      const v = 150 + Math.floor(rnd() * 95), cx = col * 26 + (row % 2) * 13, cy = row * 26;
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.beginPath(); x.arc(cx, cy, 15, 0, Math.PI); x.fill();
      x.strokeStyle = 'rgba(60,60,60,.6)'; x.lineWidth = 1.6;
      x.beginPath(); x.arc(cx, cy, 15, 0, Math.PI); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function faunaMaterialDetail(preset, seed, map) {
  const micro = buildMicroDetailMaps(preset, seed, 96);
  return { map, roughnessMap: micro.roughnessMap, normalMap: micro.normalMap,
    normalScale: new THREE.Vector2(.12, .12), userData: { microPreset: preset, microDetail: 'subtle-shared' } };
}
const _furTex = faunaDetailTexture('fur');
const FAUNA_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: .96, metalness: .0, ...faunaMaterialDetail('fur', 0xfa11, _furTex),
  bumpMap: _furTex, bumpScale: .25,
});
const FAUNA_WING_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: .82, metalness: .0, ...faunaMaterialDetail('feather', 0xfea7, faunaDetailTexture('feather')),
  side: THREE.DoubleSide,
});
const _shellMicro = buildMicroDetailMaps('amphibian', 0x5e11, 96);
const FAUNA_SHELL_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: .74, metalness: .0,
  normalMap: _shellMicro.normalMap, roughnessMap: _shellMicro.roughnessMap,
  normalScale: new THREE.Vector2(.14, .14),
  userData: { microPreset: 'amphibian', microDetail: 'subtle-shared' },
});
// O mapa de escamas dedicado nunca é aplicado aos materiais compartilhados.
const CROCODILE_PBR_MAT = priadusPbrMaterial('crocodile-scales');
CROCODILE_PBR_MAT.vertexColors = true;
CROCODILE_PBR_MAT.userData.exclusiveSpecies = 'croc';

function mergeFaunaParts(parts) {
  let vCount = 0;
  const prepared = parts.map(({ geo, color }) => {
    const ng = geo.index ? geo.toNonIndexed() : geo;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    vCount += ng.attributes.position.count;
    return { geo: ng, color: new THREE.Color(color) };
  });
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  let vo = 0;
  for (const { geo, color } of prepared) {
    const n = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, vo * 3);
    nor.set(geo.attributes.normal.array, vo * 3);
    if (geo.attributes.uv) uv.set(geo.attributes.uv.array, vo * 2);
    for (let i = 0; i < n; i++) {
      // forma por vertice: dorso recebe luz, ventre/baixo escurece (AO
      // barato embutido) — sem isso a esfera lia massa chapada sem volume
      const ny = geo.attributes.normal.array[i * 3 + 1];
      const form = .78 + .3 * Math.max(0, ny) - .1 * Math.max(0, -ny);
      const jitter = form * (.965 + (((Math.sin((vo + i) * 12.9898) * 43758.5453) % 1 + 1) % 1) * .06);
      col[(vo + i) * 3] = color.r * jitter;
      col[(vo + i) * 3 + 1] = color.g * jitter;
      col[(vo + i) * 3 + 2] = color.b * jitter;
    }
    vo += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
const fp = (geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uv = 2 } = {}) => {
  if (geo.attributes.uv) { const a = geo.attributes.uv.array; for (let i = 0; i < a.length; i++) a[i] *= uv; }
  const m = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
    .scale(new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  geo.translate(x, y, z);
  return { geo, color };
};
const fMesh = (parts, material = FAUNA_MAT) => noShadow(new THREE.Mesh(mergeFaunaParts(parts), material));
// segmentos por raio: olho/orelha minúsculos não pagam esfera cheia;
// corpo grande ganha superfície contínua (smooth shading faz o resto)
const sph = (r, w, h) => new THREE.SphereGeometry(r,
  w ?? (r < .04 ? 6 : r < .1 ? 8 : r < .2 ? 10 : 10),
  h ?? (r < .04 ? 4 : r < .1 ? 6 : r < .2 ? 7 : 7));
const coneF = (r, h, seg = 7) => new THREE.ConeGeometry(r, h, seg);
const cylF = (r0, r1, h, seg = 7) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, true);
const boxF = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Painel plano (asa/pena/perna fina): 2 tris contra 12 da caixa — a técnica
// que paga o detalhe da espécie sem estourar o Low.
const flatF = (w, d) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); return g; };


// TUBO ESCULTURADO (qualidade real 2026-12-21, veredito Lucas: animais
// "sem forma, bem Roblox amadores"): corpo de animal nao e esfera
// esticada — e perfil anatomico ao longo da coluna (peito profundo,
// cintura recolhida, anca musculosa, pescoco, focinho afinando).
// Aneis elipticos [z, y, raioX, raioY] com tampas; 12 lados radiais
// dao silhueta continua com MENOS tris que esferas sobrepostas.
function tubeF(rings, radial = 12) {
  const pos = [], uv = [], idx = [];
  rings.forEach(([z, y, rx, ry], ri) => {
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      // secao nao-circular: dorso mais plano, ventre mais redondo
      const cy = Math.sin(a), cx = Math.cos(a);
      const flat = cy > 0 ? .88 : 1.05;
      pos.push(cx * rx, y + cy * ry * flat, z);
      uv.push(i / radial * 3, ri * .8);
    }
  });
  const stride = radial + 1;
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let i = 0; i < radial; i++) {
      const a = ri * stride + i, b = a + stride;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // tampas (leque ao centro do anel extremo)
  const cap = (ri, flip) => {
    const [z, y] = rings[ri];
    const c = pos.length / 3;
    pos.push(0, y, z); uv.push(.5, ri * .8);
    for (let i = 0; i < radial; i++) {
      const a = ri * stride + i;
      if (flip) idx.push(c, a + 1, a); else idx.push(c, a, a + 1);
    }
  };
  cap(0, true); cap(rings.length - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// perna articulada esculturada: coxa grossa -> joelho -> canela fina ->
// pata com dedos, num tubo so (pivo no quadril/ombro p/ a marcha)
function legF({ thigh = .09, len = .62, color, dark, hind = false, claws = true }) {
  const bend = hind ? .1 : -.04; // jarrete traseiro dobra p/ tras
  const parts = [
    // aneis ao longo de -z; rx=-90deg deita o eixo p/ vertical (y=-profundidade)
    fp(tubeF([
      [0, 0, thigh, thigh * 1.25],
      [-len * .34, -bend * .3, thigh * .78, thigh],
      [-len * .58, -bend, thigh * .42, thigh * .55],
      [-len * .86, -bend * .55, thigh * .34, thigh * .42],
      [-len * .97, -bend * .4, thigh * .36, thigh * .4],
    ], 5), color, { rx: -Math.PI / 2 }),
  ];
  // pata alongada + 3 dedos com garra
  parts.push(fp(sph(thigh * .52, 5, 4), dark,
    { y: -len, z: bend * .4 + thigh * .55, sx: .95, sy: .42, sz: 1.9 }));
  for (const dx of (claws ? [-.55, 0, .55] : [])) {
    parts.push(fp(coneF(thigh * .16, thigh * .55, 5), '#e8e0cc',
      { x: dx * thigh, y: -len - thigh * .08, z: bend * .4 + thigh * 1.55, rx: -Math.PI / 2 + .35 }));
  }
  return parts;
}

// RATO dedo-duro: marrom, orelhas redondas rosadas, focinho pontudo com
// bigodes, olhos negros, patas rosadas e cauda longa segmentada rosada.
// Corpo ~42 cm com cauda (legível a 8–15 m sem virar monstro).


function buildRat(rng) {
  const g = new THREE.Group();
  const fur = '#7a5638', dark = '#3d2817', belly = '#c9ab84', pink = '#c98a7d';
  const body = fMesh([
    fp(tubeF([
      [-.3, .13, .035, .045], [-.22, .145, .105, .115], [-.08, .15, .125, .13],
      [.08, .145, .11, .12], [.2, .15, .085, .095], [.27, .155, .05, .06],
    ], 6), fur),
  ]);
  g.add(body);
  const head = new THREE.Group();
  const hp = [
    fp(tubeF([
      [-.06, .01, .055, .06], [0, .025, .075, .08], [.07, .01, .06, .062],
      [.14, -.01, .038, .042], [.2, -.025, .018, .022],
    ], 6), fur),
    fp(sph(.02, 5, 4), pink, { y: -.02, z: .205, sx: .9, sy: .75, sz: .8 }),
  ];
  for (const sd of [-1, 1]) {
    hp.push(
      fp(coneF(.038, .075, 5), fur, { x: sd * .058, y: .085, z: -.02, rz: sd * .25, sx: .45 }),
      fp(sph(.021, 5, 4), '#c46a1b', { x: sd * .052, y: .04, z: .055 }),
    );
    for (let i = 0; i < 2; i++) {
      hp.push(fp(new THREE.PlaneGeometry(.16, .004), '#d8cbb2',
        { x: sd * .1, y: -.015 + i * .014, z: .17, ry: sd * (.5 + i * .22), rz: sd * -.08 }));
    }
  }
  head.add(fMesh(hp));
  head.position.set(0, .17, .26);
  g.add(head);
  const legs = [];
  for (const [z, front] of [[.16, true], [-.18, false]]) {
    const pair = new THREE.Group();
    const parts = [];
    for (const sd of [-1, 1]) {
      parts.push(
        fp(tubeF([[0, 0, .034, .045], [-.07, front ? .01 : -.02, .026, .034], [-.125, 0, .02, .026]], 5),
          fur, { x: sd * .07, rx: -Math.PI / 2 }),
        fp(flatF(.035, .09), pink, { x: sd * .07, y: -.128, z: .035 }),
      );
    }
    pair.add(fMesh(parts));
    pair.position.set(0, .13, z);
    pair.userData.front = front;
    g.add(pair);
    legs.push(pair);
  }
  const tail = new THREE.Group();
  tail.add(fMesh([
    fp(tubeF([[0, 0, .02, .02], [-.16, -.015, .015, .015], [-.3, -.03, .009, .009], [-.4, -.035, .004, .004]], 4), pink),
  ], FAUNA_SHELL_MAT));
  tail.position.set(0, .12, -.28);
  g.add(tail);
  g.userData.tail = tail;
  g.userData.head = head;
  g.userData.legs = legs;
  g.userData.body = body;
  g.scale.setScalar(.5 + rng.next() * .05);
  return g;
}

// GAIVOTA: branca/cinza, cabeça branca, bico amarelo com ponta vermelha,
// asa longa angular com pontas pretas, cauda em leque e patas recolhidas.
function buildSeagull() {
  const g = new THREE.Group();
  const body = fMesh([
    fp(tubeF([
      [-.34, .01, .03, .035], [-.24, .015, .1, .095], [-.05, .01, .135, .125],
      [.14, .02, .12, .115], [.26, .05, .08, .085], [.33, .075, .055, .06],
    ], 9), '#e9e7df'),
    fp(sph(.085, 7, 5), '#f4f2ec', { y: .085, z: .34 }),
    fp(coneF(.03, .19, 7), '#e2a13c', { y: .065, z: .48, rx: -Math.PI / 2 }),
    fp(coneF(.016, .06, 6), '#c23b2a', { y: .055, z: .56, rx: -Math.PI / 2 }),
    fp(sph(.017, 7, 5), '#14161a', { x: -.06, y: .11, z: .39 }),
    fp(sph(.017, 7, 5), '#14161a', { x: .06, y: .11, z: .39 }),
    fp(flatF(.24, .24), '#dfe1da', { y: .025, z: -.36, rx: .08 }),
    fp(new THREE.PlaneGeometry(.05, .03), '#d98a3c', { x: -.055, y: -.105, z: -.08 }),
    fp(new THREE.PlaneGeometry(.05, .03), '#d98a3c', { x: .055, y: -.105, z: -.08 }),
  ]);
  g.add(body);
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.add(fMesh([
      fp(flatF(.52, .3), '#d7dad4', { x: s * .28, z: -.02, ry: s * .08 }),
      fp(flatF(.5, .22), '#bfc4c0', { x: s * .72, z: -.1, ry: s * .3 }),
      fp(flatF(.34, .13), '#2c2f33', { x: s * 1.08, z: -.2, ry: s * .48 }),
      fp(flatF(.2, .07), '#17191c', { x: s * 1.3, z: -.28, ry: s * .62 }),
    ], FAUNA_WING_MAT));
    wing.position.set(s * .08, .075, .02);
    g.add(wing);
    wings.push({ wing, s });
  }
  g.userData.wings = wings;
  g.userData.body = body;
  return g;
}

// Enxame instanciado: 1 draw call por grupo, matrizes animadas por membro.
function buildSwarm(geometry, count, rng, spread = 1) {
  const mesh = new THREE.InstancedMesh(geometry, FAUNA_WING_MAT, count);
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const members = [];
  for (let i = 0; i < count; i++) {
    members.push({
      radius: (.35 + rng.next() * 1.15) * spread,
      phase: rng.next() * Math.PI * 2,
      speed: 2.2 + rng.next() * 2.6,
      yPhase: rng.next() * Math.PI * 2,
      offset: rng.next() * Math.PI * 2,
      orbitR: 1.2 + rng.next() * 2.8,
      hopPhase: rng.next(),
      hopSpeed: .5 + rng.next() * .55,
      dir: rng.next() * Math.PI * 2,
    });
  }
  const g = new THREE.Group();
  g.add(mesh);
  g.userData.members = members;
  g.userData.swarmMesh = mesh;
  return g;
}
const _swarmDummy = new THREE.Object3D();
function setSwarmMember(swarm, i, x, y, z, yaw = 0, pitch = 0, roll = 0, scale = 1) {
  _swarmDummy.position.set(x, y, z);
  _swarmDummy.rotation.set(pitch, yaw, roll);
  _swarmDummy.scale.setScalar(scale);
  _swarmDummy.updateMatrix();
  swarm.userData.swarmMesh.setMatrixAt(i, _swarmDummy.matrix);
}
function finishSwarm(swarm) {
  swarm.userData.swarmMesh.instanceMatrix.needsUpdate = true;
}

// MOSQUITO: corpo esguio, cabeça com probóscide, pernas longas penduradas
// e asas translúcidas — nuvem errática sobre poça/cabeça do jogador.
function mosquitoGeometry() {
  return mergeFaunaParts([
    fp(coneF(.028, .16, 5), '#3a3428', { rx: -Math.PI / 2, z: -.02 }),
    fp(coneF(.034, .07, 5), '#241f18', { z: .075, rx: -Math.PI / 2 }),
    fp(coneF(.006, .11, 4), '#171310', { z: .16, rx: -Math.PI / 2 }),
    fp(coneF(.016, .03, 4), '#5d1f18', { x: -.024, y: .012, z: .09 }),
    fp(coneF(.016, .03, 4), '#5d1f18', { x: .024, y: .012, z: .09 }),
    fp(flatF(.15, .045), '#cfd4cc', { x: -.085, y: .035, z: -.01, ry: .45, rz: .25 }),
    fp(flatF(.15, .045), '#cfd4cc', { x: .085, y: .035, z: -.01, ry: -.45, rz: -.25 }),
  ]);
}
function buildMosquitoSwarm(rng) {
  return buildSwarm(mosquitoGeometry(), 12, rng, .8);
}

// GAFANHOTO: corpo alongado, cabeça com olhos grandes e antenas, asas
// dobradas sobre o dorso e fêmur traseiro enorme — salto em arco legível.
function locustGeometry() {
  return mergeFaunaParts([
    fp(coneF(.055, .34, 5), '#8a7a3e', { rx: -Math.PI / 2, z: -.03, sx: .85, sy: 1 }),
    fp(coneF(.064, .13, 5), '#6e6234', { y: .025, z: .16, rx: -Math.PI / 2 }),
    fp(coneF(.028, .05, 4), '#2e2a16', { x: -.045, y: .055, z: .19 }),
    fp(coneF(.028, .05, 4), '#2e2a16', { x: .045, y: .055, z: .19 }),
    fp(new THREE.PlaneGeometry(.006, .006), '#4a4024', { x: -.045, y: .1, z: .3, ry: .35, rx: -.5 }),
    fp(new THREE.PlaneGeometry(.006, .006), '#4a4024', { x: .045, y: .1, z: .3, ry: -.35, rx: -.5 }),
    fp(flatF(.085, .34), '#c9bd8a', { x: -.035, y: .055, z: -.06, ry: .08 }),
    fp(flatF(.085, .34), '#bfb27e', { x: .035, y: .055, z: -.06, ry: -.08 }),
    // fêmur traseiro (a assinatura do gafanhoto) + tíbia/tarso em duas
    // peças anguladas e tonalmente distintas. Quatro quads mantêm o mesmo
    // número de tris das placas antigas, sem custo extra por instância.
    fp(coneF(.045, .3, 4), '#7a6c36', { x: -.095, y: .015, z: -.04, rx: Math.PI / 2 - .35, rz: .25 }),
    fp(coneF(.045, .3, 4), '#7a6c36', { x: .095, y: .015, z: -.04, rx: Math.PI / 2 - .35, rz: -.25 }),
    fp(new THREE.PlaneGeometry(.012, .13), '#5d5228', { x: -.12, y: -.055, z: -.105, rx: -.45, ry: -.18, rz: .3 }),
    fp(new THREE.PlaneGeometry(.012, .13), '#5d5228', { x: .12, y: -.055, z: -.105, rx: -.45, ry: .18, rz: -.3 }),
    fp(new THREE.PlaneGeometry(.008, .07), '#463e22', { x: -.13, y: -.11, z: -.19, rx: -.55, ry: -.1, rz: .2 }),
    fp(new THREE.PlaneGeometry(.008, .07), '#463e22', { x: .13, y: -.11, z: -.19, rx: -.55, ry: .1, rz: -.2 }),
  ]);
}
function buildLocustSwarm(rng) {
  return buildSwarm(locustGeometry(), 5, rng, 1);
}


function buildCroc() {
  const g = new THREE.Group();
  const hide = '#4d5a38', dark = '#333d24', pale = '#8a9168', tooth = '#e8e2cc';
  const parts = [
    // tronco achatado e largo -> pescoco -> focinho largo de jacare
    fp(tubeF([
      [-.62, .16, .1, .09], [-.45, .17, .26, .16], [-.15, .18, .32, .185],
      [.18, .18, .3, .175], [.42, .17, .24, .15], [.58, .155, .19, .115],
      [.78, .14, .155, .09], [.95, .13, .12, .07], [1.02, .125, .07, .05],
    ], 10), hide),
    // mandibula clara
    fp(tubeF([[.3, .07, .2, .06], [.6, .065, .16, .05], [.9, .06, .11, .04], [1.0, .06, .06, .03]], 9), pale),
    // dorso escuro em relevo
    fp(tubeF([[-.5, .27, .18, .07], [-.1, .3, .22, .08], [.3, .28, .18, .07], [.55, .24, .12, .055]], 9), dark),
    fp(sph(.05, 7, 5), dark, { x: -.055, y: .2, z: .9, sx: .8, sy: .6, sz: 1 }),
    fp(sph(.05, 7, 5), dark, { x: .055, y: .2, z: .9, sx: .8, sy: .6, sz: 1 }),
    fp(sph(.055, 6, 4), dark, { x: -.09, y: .27, z: .55, sx: 1, sy: .7, sz: 1.2 }),
    fp(sph(.055, 6, 4), dark, { x: .09, y: .27, z: .55, sx: 1, sy: .7, sz: 1.2 }),
    fp(sph(.034, 7, 5), '#c99a3f', { x: -.09, y: .295, z: .58 }),
    fp(sph(.034, 7, 5), '#c99a3f', { x: .09, y: .295, z: .58 }),
    fp(sph(.015, 6, 4), '#141008', { x: -.09, y: .31, z: .605, sx: .45, sy: 1.15, sz: .6 }),
    fp(sph(.015, 6, 4), '#141008', { x: .09, y: .31, z: .605, sx: .45, sy: 1.15, sz: .6 }),
  ];
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) {
    parts.push(fp(coneF(.013, .055, 5), tooth,
      { x: sd * (.13 - i * .012), y: .1, z: .52 + i * .11, rx: Math.PI }));
  }
  // escamas dorsais em duas fileiras (osteodermos)
  for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) {
    parts.push(fp(coneF(.032, .075, 5), dark,
      { x: sd * .09, y: .34 - Math.abs(i - 2.5) * .012, z: -.48 + i * .2, rx: -.25 }));
  }
  // pernas curtas musculosas articuladas + pes com dedos
  for (const [sx, sz] of [[-1, .38], [1, .38], [-1, -.42], [1, -.42]]) {
    parts.push(
      fp(sph(.11, 7, 5), hide, { x: sx * .28, y: .13, z: sz, sx: .75, sy: .8, sz: 1.25 }),
      fp(cylF(.05, .04, .2, 7), dark, { x: sx * .35, y: .07, z: sz + .02, rz: sx * .5 }),
      fp(sph(.06, 7, 5), dark, { x: sx * .4, y: .03, z: sz + .08, sx: .9, sy: .4, sz: 1.6 }),
    );
  }
  g.add(fMesh(parts, CROCODILE_PBR_MAT));
  const tailParts = [];
  let z = -.58;
  for (let i = 0; i < 3; i++) {
    const r0 = .17 - i * .045;
    const seg = fMesh([
      fp(tubeF([[.06, 0, r0, r0 * .82], [-.14, -.01, r0 * .82, r0 * .68], [-.3, -.02, r0 * .6, r0 * .5]], 9), hide),
      fp(coneF(.04, .1, 5), dark, { y: r0 * .85, z: -.12, rx: -.3 }),
    ], CROCODILE_PBR_MAT);
    seg.position.set(0, .15, z);
    g.add(seg); tailParts.push(seg); z -= .3;
  }
  g.userData.tailParts = tailParts;
  return g;
}


function buildShark() {
  const g = new THREE.Group();
  const skin = '#54646d', belly = '#d3dde0', dark = '#39464e';
  const parts = [
    fp(tubeF([
      [-1.25, 0, .06, .09], [-.95, 0, .2, .27], [-.45, 0, .34, .42],
      [.1, 0, .38, .46], [.6, .01, .33, .4], [1.0, .02, .24, .3],
      [1.35, .02, .13, .17], [1.55, .02, .04, .06],
    ], 11), skin),
    fp(tubeF([[-.8, -.2, .16, .14], [-.2, -.27, .26, .2], [.45, -.24, .24, .18], [1.0, -.15, .14, .11]], 9), belly),
    fp(sph(.035, 7, 5), '#0e1418', { x: -.26, y: .06, z: 1.12 }),
    fp(sph(.035, 7, 5), '#0e1418', { x: .26, y: .06, z: 1.12 }),
    fp(coneF(.17, .52, 7), dark, { y: .48, z: .05, rx: -.35, sx: .3 }),
    fp(coneF(.1, .38, 7), dark, { x: -.42, y: -.16, z: .3, rz: 1.15, sx: .32 }),
    fp(coneF(.1, .38, 7), dark, { x: .42, y: -.16, z: .3, rz: -1.15, sx: .32 }),
  ];
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
    parts.push(fp(flatF(.02, .3), dark, { x: sd * .34, y: -.02, z: .8 - i * .09, ry: sd * .25, rz: sd * .2 }));
  }
  for (let i = 0; i < 7; i++) {
    parts.push(fp(coneF(.02, .07, 4), '#eef0e6',
      { x: (i - 3) * .055, y: -.2, z: 1.42 - Math.abs(i - 3) * .035, rx: Math.PI }));
  }
  g.add(fMesh(parts, FAUNA_SHELL_MAT));
  const tail = fMesh([
    fp(coneF(.3, .62, 7), dark, { y: .16, rx: .5, sx: .28 }),
    fp(coneF(.2, .44, 7), dark, { y: -.18, rx: Math.PI - .6, sx: .28 }),
  ], FAUNA_SHELL_MAT);
  tail.position.set(0, .02, -1.32);
  g.add(tail);
  g.userData.tail = tail;
  return g;
}

// MOSCA de carniça: corpo compacto, olhos vermelhos enormes, asas claras
// e pernas — nuvem baixa pousando/levantando sobre corpo e poça.
function flyGeometry() {
  return mergeFaunaParts([
    fp(coneF(.05, .13, 6), '#241c16', { rx: -Math.PI / 2 }),
    fp(coneF(.042, .08, 5), '#33261c', { y: .012, z: .075, rx: -Math.PI / 2 }),
    fp(coneF(.03, .055, 4), '#8a2418', { x: -.028, y: .025, z: .095 }),
    fp(coneF(.03, .055, 4), '#8a2418', { x: .028, y: .025, z: .095 }),
    fp(flatF(.13, .055), '#d8dcd2', { x: -.08, y: .045, z: -.015, ry: .5, rz: .3 }),
    fp(flatF(.13, .055), '#d8dcd2', { x: .08, y: .045, z: -.015, ry: -.5, rz: -.3 }),
    fp(new THREE.PlaneGeometry(.006, .09), '#171310', { x: -.04, y: -.05, z: .04, rz: .5 }),
    fp(new THREE.PlaneGeometry(.006, .09), '#171310', { x: .04, y: -.05, z: .04, rz: -.5 }),
    fp(new THREE.PlaneGeometry(.006, .1), '#171310', { x: -.045, y: -.055, z: -.045, rz: .65, rx: -.35 }),
    fp(new THREE.PlaneGeometry(.006, .1), '#171310', { x: .045, y: -.055, z: -.045, rz: -.65, rx: -.35 }),
  ]);
}
function buildFlySwarm(rng) {
  return buildSwarm(flyGeometry(), 10, rng, .5);
}

// ABUTRE (condor da errata): asas largas em diedro com primárias em
// "dedos", branco sob a asa, cabeça careca rosada baixa, colar de penas
// e cauda em leque. Envergadura ~3 m — silhueta legível a 60–100 m.
function buildVulture(rng) {
  const g = new THREE.Group();
  const body = fMesh([
    fp(tubeF([
      [-.52, .02, .05, .06], [-.38, .03, .17, .16], [-.1, .02, .26, .23],
      [.18, .03, .24, .21], [.38, .06, .15, .14], [.48, .08, .08, .09],
    ], 9), '#2e2a28'),
    fp(new THREE.TorusGeometry(.13, .055, 4, 7), '#e8e2d2', { y: .07, z: .36, rx: Math.PI / 2 - .35 }),
    fp(sph(.095), '#c47a68', { y: .09, z: .5, sx: .82, sy: 1.02, sz: .9 }),
    fp(coneF(.045, .18, 6), '#d8c9a8', { y: .055, z: .64, rx: -Math.PI / 2 - .28 }),
    fp(coneF(.026, .09, 5), '#3a2f28', { y: .015, z: .71, rx: -Math.PI / 2 - .7 }),
    fp(sph(.02), '#120d0a', { x: -.062, y: .13, z: .54 }),
    fp(sph(.02), '#120d0a', { x: .062, y: .13, z: .54 }),
    fp(flatF(.42, .42), '#211e1c', { y: .06, z: -.58, rx: .1 }),
    fp(new THREE.PlaneGeometry(.07, .05), '#8a6a4a', { x: -.11, y: -.2, z: -.18 }),
    fp(new THREE.PlaneGeometry(.07, .05), '#8a6a4a', { x: .11, y: -.2, z: -.18 }),
  ]);
  g.add(body);
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    const parts = [
      fp(flatF(.72, .52), '#332e2b', { x: s * .4, z: -.03, ry: s * .06 }),
      fp(flatF(.66, .44), '#e9e3d3', { x: s * .44, y: -.035, z: -.05, ry: s * .06 }),
      fp(flatF(.62, .42), '#2a2624', { x: s * 1.02, z: -.13, ry: s * .2 }),
      fp(flatF(.5, .32), '#ded5c2', { x: s * 1.04, y: -.032, z: -.15, ry: s * .2 }),
    ];
    for (let i = 0; i < 5; i++) {
      parts.push(fp(new THREE.PlaneGeometry(.46, .028), '#171514', {
        x: s * (1.42 + i * .13), z: -.3 + i * .11, ry: s * (.34 + i * .11),
      }));
    }
    wing.add(fMesh(parts, FAUNA_WING_MAT));
    wing.position.set(s * .12, .17, .02);
    g.add(wing);
    wings.push({ wing, s });
  }
  g.userData.wings = wings;
  g.userData.body = body;
  g.scale.setScalar(.60 + rng.next() * .07); // envergadura ~2,7 m
  return g;
}

// AVE CARNICENTA (Arukheea): ardósia suja, bico adunco, olho vermelho,
// asas angulosas e círculo baixo — mesma gramática fundida do abutre.
function buildCarrionBird(rng) {
  const g = new THREE.Group();
  const body = fMesh([
    fp(tubeF([
      [-.4, .01, .04, .05], [-.26, .02, .13, .12], [0, .01, .18, .16],
      [.22, .03, .15, .14], [.36, .07, .09, .1],
    ], 10), '#4a4d52'),
    fp(sph(.1, 8, 6), '#33363b', { y: .1, z: .4 }),
    fp(sph(.024, 6, 4), '#c02414', { x: -.07, y: .13, z: .47 }),
    fp(sph(.024, 6, 4), '#c02414', { x: .07, y: .13, z: .47 }),
    fp(coneF(.04, .19, 6), '#6b4a34', { y: .08, z: .56, rx: -Math.PI / 2 - .32 }),
    fp(flatF(.28, .3), '#26282c', { y: .05, z: -.44, rx: .08 }),
  ]);
  g.add(body);
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    const parts = [
      fp(flatF(.56, .36), '#3a3d42', { x: s * .32, z: -.03, ry: s * .1 }),
      fp(flatF(.5, .27), '#2f3237', { x: s * .78, z: -.14, ry: s * .32 }),
    ];
    for (let i = 0; i < 4; i++) {
      parts.push(fp(new THREE.PlaneGeometry(.36, .024), '#1e2023', {
        x: s * (1.1 + i * .11), z: -.26 + i * .09, ry: s * (.42 + i * .12),
      }));
    }
    wing.add(fMesh(parts, FAUNA_WING_MAT));
    wing.position.set(s * .09, .12, .01);
    g.add(wing);
    wings.push({ wing, s });
  }
  g.userData.wings = wings;
  g.userData.body = body;
  g.scale.setScalar(.50 + rng.next() * .06); // envergadura ~1,5 m
  return g;
}

// CANIDEO ESCULTURADO (2026-12-21): unidade = altura de ombro ~1.
// Antes: esferas sobrepostas, largura .22 m, ombro .38 m no chacal e
// .48 m no cao (40% abaixo do natural) — lia filhote sem forma na tela.
// Agora: tubo anatomico (peito profundo, cintura, anca), pernas
// articuladas com coxa/canela/pata/dedos, pescoco, cranio->focinho em
// tubo, orelhas com pavilhao, olhos com pupila+brilho, cauda em tubo
// curvo. Chacal ombro ~.46 m, cao (pastor) ombro ~.64 m.
function buildCanid({ fur, saddle, belly, dark, scale, muzzle, ear, eye, teeth = false, ruff = 0, tailLen = .55, tailThick = .09 }) {
  const g = new THREE.Group();
  const body = fMesh([
    // tronco: anca -> cintura recolhida -> peito profundo -> ombro
    fp(tubeF([
      [-.66, .8, .05, .07],
      [-.58, .82, .17, .21],
      [-.42, .84, .205, .245],
      [-.18, .83, .175, .225],
      [.08, .82, .19, .25],
      [.34, .84, .205, .27],
      [.52, .88, .175, .24],
      [.64, .94, .12, .17],
    ], 10), fur),
    // sela dorsal (pelagem escura sobre o dorso, acompanha o perfil)
    fp(tubeF([
      [-.6, .88, .12, .1], [-.4, .92, .155, .12], [-.1, .91, .135, .115],
      [.2, .92, .145, .125], [.45, .95, .13, .11], [.6, .98, .085, .085],
    ], 6), saddle),
    // ventre claro recolhido
    fp(tubeF([
      [-.45, .66, .13, .1], [-.1, .63, .145, .11], [.25, .64, .15, .12], [.5, .72, .11, .1],
    ], 9), belly),
    // coxas traseiras musculosas (volume fora do tronco)
    fp(sph(.17, 6, 4), fur, { x: -.15, y: .72, z: -.44, sx: .62, sy: 1.25, sz: 1.5 }),
    fp(sph(.17, 6, 4), fur, { x: .15, y: .72, z: -.44, sx: .62, sy: 1.25, sz: 1.5 }),
    // ombros dianteiros
    fp(sph(.14, 6, 4), fur, { x: -.14, y: .76, z: .42, sx: .6, sy: 1.2, sz: 1.15 }),
    fp(sph(.14, 6, 4), fur, { x: .14, y: .76, z: .42, sx: .6, sy: 1.2, sz: 1.15 }),
    ...(ruff ? [fp(tubeF([[.44, .9, .185, .22], [.56, .96, .19, .23], [.66, 1.0, .14, .18]], 7), saddle)] : []),
  ]);
  g.add(body);
  // cabeca: cranio -> stop -> focinho afinando, mandibula, nariz umido
  const head = new THREE.Group();
  const hp = [
    fp(tubeF([
      [-.14, .02, .085, .1],
      [-.05, .05, .125, .14],
      [.06, .045, .115, .125],
      [.14, .02, .085, .095],
      [.14 + muzzle * .55, -.005, .062, .072],
      [.14 + muzzle, -.02, .042, .05],
    ], 9), fur),
    // mandibula inferior
    fp(tubeF([
      [.02, -.09, .075, .05], [.16, -.1, .055, .04],
      [.14 + muzzle * .8, -.085, .038, .032],
    ], 6), belly),
    // nariz
    fp(sph(.045, 6, 4), '#14100d', { y: -.005, z: .155 + muzzle, sx: .95, sy: .8, sz: .8 }),
    // sobrancelhas claras (leitura de predador a distancia)
      ];
  for (const sd of [-1, 1]) {
    // orelha ereta com pavilhao interno rosado
    hp.push(
      fp(coneF(.062, ear, 7), saddle, { x: sd * .082, y: .16 + ear * .32, z: -.045, rz: sd * .13, sx: .72 }),
      fp(coneF(.04, ear * .72, 6), '#c98a7d', { x: sd * .082, y: .15 + ear * .3, z: -.018, rz: sd * .13, sx: .6 }),
      // olho ambar + pupila + brilho (o olhar que assombra)
      fp(sph(.03, 6, 4), eye, { x: sd * .082, y: .055, z: .105 }),
      fp(sph(.016, 6, 4), '#0d0906', { x: sd * .088, y: .058, z: .128, sx: .55, sy: 1.1, sz: .55 }),
    );
    if (teeth) {
      hp.push(
        fp(coneF(.016, .075, 6), '#f0ead8', { x: sd * .045, y: -.1, z: .14 + muzzle * .82, rx: Math.PI }),
        fp(coneF(.012, .05, 6), '#f0ead8', { x: sd * .05, y: -.115, z: .14 + muzzle * .45, rx: Math.PI }),
      );
    }
  }
  if (teeth) { // lingua/espuma do cao raivoso
    hp.push(
      fp(sph(.05, 7, 5), '#b85a62', { y: -.115, z: .16 + muzzle * .55, sx: .8, sy: .35, sz: 1.5 }),
      fp(sph(.03, 6, 4), '#eef0e6', { x: -.06, y: -.09, z: .15 + muzzle * .85 }),
      fp(sph(.026, 6, 4), '#eef0e6', { x: .062, y: -.1, z: .15 + muzzle * .8 }),
    );
  }
  head.add(fMesh(hp));
  head.position.set(0, 1.02, .6);
  g.add(head);
  const legs = [];
  for (const [sx, sz, hind] of [[-1, .42, false], [1, .42, false], [-1, -.46, true], [1, -.46, true]]) {
    const leg = new THREE.Group();
    leg.add(fMesh(legF({ thigh: hind ? .105 : .085, len: .8, color: fur, dark, hind, claws: false })));
    leg.position.set(sx * .145, .8, sz);
    g.add(leg);
    legs.push(leg);
  }
  // cauda em tubo curvo descendente, ponta escura
  const tail = new THREE.Group();
  tail.add(fMesh([
    fp(tubeF([
      [0, 0, tailThick, tailThick], [-tailLen * .4, -.14, tailThick * .92, tailThick * .92],
      [-tailLen * .75, -.3, tailThick * .72, tailThick * .72],
    ], 7), fur),
    fp(tubeF([
      [-tailLen * .72, -.29, tailThick * .74, tailThick * .74],
      [-tailLen, -.42, tailThick * .4, tailThick * .4],
    ], 7), dark),
  ]));
  tail.position.set(0, .88, -.62);
  g.add(tail);
  g.userData.tail = tail;
  g.userData.legs = legs;
  g.userData.head = head;
  g.userData.body = body;
  g.scale.setScalar(scale);
  return g;
}

// CHACAL: areia/cinza com sela escura, focinho fino, orelhas grandes,
// pernas longas, cauda espessa baixa de ponta preta. Ombro ~46 cm.
function buildJackal(rng) {
  return buildCanid({
    fur: '#a5825a', saddle: '#5e4630', belly: '#d9c39a', dark: '#3a2a1c',
    scale: .45 + rng.next() * .04, muzzle: .3, ear: .3, eye: '#d98a2b',
    tailLen: .62, tailThick: .085,
  });
}

// CAO RAIVOSO = pastor-alemao: sela preta, juba, focinho longo, dentes
// e espuma. Ombro ~64 cm — presenca de cao grande, nao filhote.
function buildDog(rng) {
  return buildCanid({
    fur: '#9a6c42', saddle: '#241c16', belly: '#c49a68', dark: '#171310',
    scale: .61 + rng.next() * .05, muzzle: .29, ear: .27, eye: '#e08a1e',
    teeth: true, ruff: 1, tailLen: .58, tailThick: .095,
  });
}

/** Escorpião de deserto (Ckesalth): abdômen segmentado, pinças de
 * pedipalpo, 4 pares de pernas e cauda (metassoma) arqueada sobre o
 * dorso com ferrão — silhueta legível a 8–12 m em tamanho natural
 * (~14 cm), na mesma gramática fundida/suave das demais espécies
 * (caixa quadriculada lia "Roblox" no veredito de realismo). */
function buildScorpion(rng) {
  const g = new THREE.Group();
  const shell = '#8a5a30', dark = '#4a2f18', pale = '#c49a68';
  const parts = [
    // cefalotórax + abdômen segmentado (mesossoma)
    fp(sph(.085, 6, 4), shell, { y: .075, z: .1, sx: 1.05, sy: .62, sz: 1.25 }),
    fp(sph(.082, 6, 4), dark, { y: .082, z: -.01, sx: 1.02, sy: .6, sz: 1.1 }),
    fp(sph(.078, 6, 4), shell, { y: .08, z: -.11, sx: .98, sy: .58, sz: 1.05 }),
    fp(sph(.07, 6, 4), pale, { y: .075, z: -.2, sx: .92, sy: .55, sz: 1 }),
    // olhos medianos
    fp(sph(.016), '#171310', { x: -.03, y: .125, z: .17 }),
    fp(sph(.016), '#171310', { x: .03, y: .125, z: .17 }),
    // quelíceras (boca)
    fp(coneF(.022, .07, 5), dark, { x: -.028, y: .055, z: .23, rx: -Math.PI / 2 }),
    fp(coneF(.022, .07, 5), dark, { x: .028, y: .055, z: .23, rx: -Math.PI / 2 }),
  ];
  for (const s of [-1, 1]) {
    // pedipalpo: braço + pinça (mão + dedo fixo/móvel)
    parts.push(
      fp(cylF(.026, .032, .16, 5), shell, { x: s * .115, y: .06, z: .17, rx: Math.PI / 2 - .3, rz: s * .5 }),
      fp(sph(.052, 6, 4), dark, { x: s * .16, y: .065, z: .27, sx: .72, sy: .66, sz: 1.35 }),
      fp(coneF(.02, .11, 5), pale, { x: s * .145, y: .06, z: .38, rx: -Math.PI / 2, ry: s * .16 }),
      fp(coneF(.017, .1, 5), shell, { x: s * .185, y: .07, z: .37, rx: -Math.PI / 2, ry: -s * .3 }),
    );
    // 4 pares de pernas articuladas (fêmur sobe, tíbia desce ao chão)
    for (let i = 0; i < 4; i++) {
      const z = .12 - i * .085, spread = .16 + (i === 0 || i === 3 ? .03 : .055);
      parts.push(
        fp(new THREE.PlaneGeometry(.012, .17), dark, { x: s * spread * .62, y: .075, z, rz: s * 1.05, ry: s * (i - 1.5) * .22 }),
        fp(new THREE.PlaneGeometry(.01, .15), shell, { x: s * spread, y: .035, z: z + (i - 1.5) * .03, rz: s * .35, ry: s * (i - 1.5) * .3 }),
      );
    }
  }
  g.add(fMesh(parts, FAUNA_SHELL_MAT));
  // cauda articulada arqueada sobre o dorso + ferrão (télson) — pivô na
  // base p/ o animator erguer no alerta sem descolar do abdômen
  const tail = new THREE.Group();
  const tailParts = [];
  const arc = [[0, .01, -.05], [0, .07, -.11], [0, .15, -.14], [0, .23, -.13], [0, .3, -.08]];
  arc.forEach(([x, y, z], i) => {
    tailParts.push(fp(sph(.042 - i * .004, 5, 4), i % 2 ? dark : shell,
      { x, y, z, sx: .9, sy: .85, sz: 1.25 }));
  });
  tailParts.push(
    fp(sph(.045, 6, 4), pale, { y: .355, z: -.015, sx: .85, sy: 1.05, sz: 1.2 }), // télson
    fp(coneF(.016, .1, 5), '#2a1a0e', { y: .42, z: .035, rx: .85 }),              // ferrão curvo p/ frente
  );
  tail.add(fMesh(tailParts));
  tail.position.set(0, .07, -.24);
  g.add(tail);
  g.userData.tail = tail;
  g.scale.setScalar(.21 + rng.next() * .03); // ~19-21 cm pinças→cauda (escorpiao grande de deserto, legivel)
  return g;
}

/** Caranguejo de costão (Arukheea): carapaça segmentada, olhos em
 * pedúnculo, pinças com dedo móvel e 4 pares de pernas articuladas —
 * fundido num mesh só (antes: caixas soltas, 7 draws e leitura Roblox). */
function buildCrab(rng) {
  const g = new THREE.Group();
  const shell = '#c45c3a', dark = '#8a3a22', pale = '#e0a878';
  const parts = [
    fp(sph(.17, 6, 4), shell, { y: .085, sx: 1.25, sy: .5, sz: .95, uv: 3 }),
    fp(sph(.145, 8, 5), dark, { y: .11, z: -.02, sx: 1.15, sy: .42, sz: .85, uv: 3 }),
    fp(sph(.1, 7, 4), pale, { y: .05, z: .05, sx: 1.1, sy: .4, sz: .8, uv: 3 }),
  ];
  for (const sd of [-1, 1]) {
    parts.push(
      fp(cylF(.012, .016, .09, 6), dark, { x: sd * .05, y: .16, z: .13, rx: -.3 }),
      fp(sph(.026, 7, 5), '#171310', { x: sd * .055, y: .21, z: .155 }),
      // braço + pinça (palma + dedo fixo/móvel)
      fp(cylF(.03, .04, .17, 7), shell, { x: sd * .2, y: .07, z: .1, rz: sd * 1.05, ry: sd * -.35, uv: 3 }),
      fp(sph(.075, 7, 5), dark, { x: sd * .3, y: .075, z: .17, sx: .72, sy: .68, sz: 1.3, uv: 3 }),
      fp(coneF(.028, .13, 6), pale, { x: sd * .315, y: .07, z: .3, rx: -Math.PI / 2, ry: sd * .14 }),
      fp(coneF(.024, .115, 6), shell, { x: sd * .275, y: .085, z: .29, rx: -Math.PI / 2, ry: -sd * .32 }),
    );
    for (let i = 0; i < 4; i++) {
      const z = .07 - i * .065;
      parts.push(
        fp(cylF(.016, .013, .19, 5), dark, { x: sd * .24, y: .075, z, rz: sd * 1.12, ry: sd * (i - 1.5) * .24, uv: 3 }),
        fp(cylF(.012, .007, .17, 5), shell, { x: sd * .35, y: .035, z: z + (i - 1.5) * .035, rz: sd * .5, ry: sd * (i - 1.5) * .3, uv: 3 }),
      );
    }
  }
  g.add(fMesh(parts, FAUNA_SHELL_MAT));
  g.scale.setScalar(.42 + rng.next() * .08); // ~36-42 cm de largura com pernas
  return g;
}

function buildWhaleSkeleton(rng) {
  const g = new THREE.Group();
  const bone = mat('#c9c0ac', { rough: .92 });
  // crânio alongado do cetáceo
  const skull = noShadow(new THREE.Mesh(new THREE.SphereGeometry(.62, 12, 9), bone));
  skull.scale.set(.78, .62, 1.85);
  skull.position.y = .5; g.add(skull);
  const snout = noShadow(new THREE.Mesh(new THREE.ConeGeometry(.42, 1.4, 6), bone));
  snout.rotation.x = -Math.PI / 2; snout.position.set(0, .42, 1.7); g.add(snout);
  // arco de costelas (torus fatiado) — a "catedral de ossos" do costão
  const ribs = [];
  for (let i = 0; i < 7; i++) {
    const rib = noShadow(new THREE.Mesh(
      new THREE.TorusGeometry(1.5 - i * .05, .07, 5, 11, Math.PI), bone));
    rib.rotation.z = Math.PI / 2;                     // arco vertical
    rib.rotation.y = Math.PI / 2;                     // planos transversais
    rib.position.set(0, .2, .6 - i * .78);            // cauda a partir do crânio
    g.add(rib); ribs.push(rib);
  }
  const spine = noShadow(new THREE.Mesh(new THREE.CylinderGeometry(.09, .06, 6.2, 6), bone));
  spine.rotation.x = Math.PI / 2; spine.position.set(0, 1.55, -1.2); g.add(spine);
  g.rotation.y = rng.next() * Math.PI * 2;
  g.userData.ribs = ribs;
  return g;
}

// ------------------------------------------------- builder da cena ----
/**
 * Constrói a fauna do mundo e registra `scene.userData.fauna`
 * { group, animators, setAgitation, counts, species, placements }.
 * Idempotente (mesmo contrato do dressing F22).
 */
// Sombra de contato da vitrine: disco suave sob o animal ancora a
// silhueta no chão. Em tamanho natural (o disco antigo tinha 3,5 m sob
// um rato) e opacidade de sombra, não de mancha.
const _shadowMat = new THREE.MeshBasicMaterial({ color: '#101408', transparent: true, opacity: .34, depthWrite: false });
function addContactShadow(body, r = .8) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 10), _shadowMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = .03;
  disc.name = 'fauna-contact-shadow';
  body.add(disc);
  return disc;
}

// ASSOMBRAÇÃO (direção Lucas 2026-12-19: "jogadores assombrados com os
// animais"): medo sem jump-scare — o animal PARA, encara o jogador com
// olhos âmbar, congela o micro-movimento (quietude errada) e só então
// denuncia/foge/ataca. Custo zero: só rotações já existentes, nenhum
// draw/tri novo, nenhuma luz nova. Funções puras p/ teste.
/** Yaw relativo da cabeça p/ encarar o jogador (clamp anatômico). */
export function hauntedStareYaw(brain, ctx = {}, max = .65) {
  const px = ctx.player?.x ?? ctx.playerX;
  const pz = ctx.player?.z ?? ctx.playerZ;
  if (px == null || pz == null || !brain) return 0;
  const target = Math.atan2(px - brain.x, pz - brain.z);
  let rel = target - (brain.yaw ?? 0);
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return Math.max(-max, Math.min(max, rel));
}
/** Quietude assombrada 0..1: alerta alto + parado/investigando/espreitando. */
export function hauntedStillness(brain) {
  if (!brain) return 0;
  const watching = ['idle', 'investigate', 'stalk'].includes(brain.state);
  const speedCap = brain.state === 'idle' ? .45 : 1.8; // investigar/espreitar é olhar andando devagar
  if (!watching || (brain.speed ?? 0) > speedCap) return 0;
  return Math.max(0, Math.min(1, ((brain.alert ?? 0) - .2) / .55));
}

export function buildFauna(scene, layout, scenario, q = {}) {
  if (scene.userData.fauna) return scene.userData.fauna;
  // PRESENÇA 2026-12-19 (veredito Lucas: fauna não aparece jogando):
  // fauna é vida do mundo, não dressing — piso de densidade .9 mesmo
  // no Low (dressing .7 cortava 30% dos animais no celular fraco).
  const density = Math.max(q.dressingFactor ?? 1, .75);
  const plan = faunaPlacements(layout, scenario.id, { density });
  const rng = new SeededRng(`${layout.seed}:${layout.scenarioId}:fauna-build`);
  const group = new THREE.Group();
  group.name = 'fauna';
  const animators = [];
  // Contexto compartilhado de IA: main3d alimenta player + agitation a cada frame.
  const ctx = createFaunaContext();
  const agit = ctx; // alias: setAgitation escreve ctx.agitation
  const groundY = (x, z) => terrainHeightAt(x, z, scenario.id);
  const brains = [];

  // Sombra de contato da vitrine: disco escuro barato (1 mesh, ~12 tris)
  // que assenta a silhueta no barro — sem ela o animal "flutua" e some
  // contra o chão modelado (veredito 2026-12-14). Só showcase terrestre.
  const shadowGeo = new THREE.CircleGeometry(1, 10);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x14100c, transparent: true, opacity: .58, depthWrite: false, // presença #521
  });
  const attachContactShadow = (body, radius) => {
    const disc = new THREE.Mesh(shadowGeo, shadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.scale.set(radius, radius * .72, 1);
    disc.position.set(body.position.x, groundY(body.position.x, body.position.z) + .02, body.position.z);
    disc.renderOrder = 1;
    disc.name = 'fauna-contact-shadow';
    disc.userData.contactShadow = true;
    group.add(disc);
    body.userData.contactShadow = disc;
  };

  /** Aplica pose do brain no mesh (solo). */
  const applyGroundBrain = (body, brain, t, tailWag = 9) => {
    if (!body.userData.simDriven) {
      body.position.x = brain.x;
      body.position.z = brain.z;
      body.position.y = groundY(brain.x, brain.z) + (brain.yOffset || 0);
    }
    if (body.userData.contactShadow) {
      body.userData.contactShadow.position.set(brain.x, body.position.y + .02, brain.z);
    }
    if (!body.userData.simDriven) body.rotation.y = brain.yaw;
    if (body.userData.tail) body.userData.tail.rotation.z = Math.sin(t * tailWag) * (0.25 + brain.alert * 0.2);
  };

  // Bind caça↔visual HONESTO: mesh amarrado à sim NÃO posa pelo cérebro
  // visual (era o bug da ordem do frame: sync escrevia a pose da sim e o
  // animator sobrescrevia — atirar no animal visível não acertava nada).
  // O animator só anima a marcha com speed/alert vindos do sync.
  const stepVisual = (mesh, brain, dt, t) => {
    if (mesh.userData.simDriven) {
      brain.speed = mesh.userData.simSpeed ?? 0;
      brain.alert = mesh.userData.simAlert ?? 0;
      brain.state = mesh.userData.simState ?? brain.state;
      brain.x = mesh.position.x;
      brain.z = mesh.position.z;
      brain.yaw = mesh.rotation.y;
      return;
    }
    brain.step(dt, t, ctx);
  };

  for (const item of plan.items) {
    if (item.kind === 'rat') {
      const body = buildRat(rng);
      body.userData.species = 'rat';
      body.userData.showcase = !!item.showcase;
      body.position.set(item.x, groundY(item.x, item.z), item.z);
      group.add(body);
      if (item.showcase) attachContactShadow(body, .5);
      const brain = createBrain('rat', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      let gaitT = rng.next() * 10;
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        applyGroundBrain(body, brain, t, 11);
        // marcha de rato: arranque–parada–farejar–erguer-se
        gaitT += dt * (5 + brain.speed * 5.5);
        const moving = brain.speed > .25;
        body.position.y += moving ? Math.abs(Math.sin(gaitT)) * .022 : 0;
        const still = hauntedStillness(brain);
        body.rotation.x = moving ? Math.sin(gaitT * 2) * .045 : (brain.alert > .25 ? -.3 : -.06); // ergue-se e encara
        for (const pair of body.userData.legs ?? []) {
          pair.rotation.x = moving
            ? Math.sin(gaitT + (pair.userData.front ? 0 : Math.PI)) * .62
            : Math.sin(t * 2.2 + brain.seed) * .05;
        }
        if (body.userData.head) {
          body.userData.head.rotation.x = moving
            ? Math.sin(gaitT * 2) * .08
            : (.34 + Math.sin(t * 7.5 + brain.seed) * .09 - brain.alert * .5) * (1 - still)
              + still * -.16; // para de farejar: olhar travado no jogador
          body.userData.head.rotation.y = Math.sin(t * 3.1 + brain.seed) * (moving ? .05 : .22) * (1 - still)
            + still * hauntedStareYaw(brain, ctx);
        }
        if (body.userData.tail) {
          // cauda congela no olhar; só um espasmo raro quebra a quietude
          const twitch = Math.sin(t * 1.27 + brain.seed) > .84 ? 1 : .04;
          body.userData.tail.rotation.y = Math.sin(t * (moving ? 9 : 4.5) + brain.seed) * .34
            * (moving ? 1 : (1 - still) + still * twitch);
        }
      });
    } else if (item.kind === 'seagull') {
      const band = new THREE.Group();
      band.position.set(item.x, item.height, item.z);
      band.userData.species = 'seagull';
      band.userData.showcase = !!item.showcase;
      // tamanho natural também na banda (#528): sem escala de vitrine
      band.userData.band = true;
      const birds = [];
      for (let b = 0; b < item.birds; b++) {
        const bird = buildSeagull();
        bird.scale.setScalar(.44 + rng.next() * .06); // envergadura ~1,3 m
        bird.userData.species = 'seagull';
        band.add(bird);
        birds.push({ bird, phase: (b / item.birds) * Math.PI * 2, r: 6 + rng.next() * 6 });
      }
      group.add(band);
      let angle = rng.next() * Math.PI * 2;
      let burst = 0; // espanto da banda por tiro/explosão próximo
      animators.push((dt, t) => {
        for (const st of ctx.stimuli ?? []) {
          if (Math.hypot(st.x - item.x, st.z - item.z) < (item.orbit ?? 60) + 130) burst = 1;
        }
        burst = Math.max(0, burst - dt * .5);
        band.position.y = item.height + burst * 9;
        angle += dt * (.14 + .18 * ctx.agitation + burst * .3) * item.dir;
        for (const { bird, phase, r } of birds) {
          const a = angle + phase;
          bird.position.set(Math.cos(a) * r, Math.sin(t * 1.7 + phase) * 1.4, Math.sin(a) * r);
          bird.rotation.y = a + (item.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          bird.rotation.z = (item.dir > 0 ? 1 : -1) * .18;
          // bater forte → planio de asa travada (voo de gaivota, não metrônomo)
          const cycle = .5 + .5 * Math.sin(t * .62 + phase * 2.4);
          const flapAmp = cycle > .58 ? .72 : .07;
          for (const { wing, s } of bird.userData.wings) {
            wing.rotation.z = s * (Math.sin(t * 8.2 + phase) * flapAmp + .1);
          }
          bird.rotation.x = Math.sin(t * 8.2 + phase) * flapAmp * .08;
        }
      });
    } else if (item.kind === 'mosquito') {
      const swarm = buildMosquitoSwarm(rng);
      swarm.userData.species = 'mosquito';
      swarm.userData.showcase = !!item.showcase;
      swarm.position.set(item.x, 1.15, item.z);
      group.add(swarm);
      const brain = createBrain('mosquito', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR ?? 12,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      animators.push((dt, t) => {
        stepVisual(swarm, brain, dt, t);
        if (!swarm.userData.simDriven) swarm.position.set(brain.x, 1.05 + Math.sin(t * .5 + brain.seed) * .25, brain.z);
        const spread = 1 + ctx.agitation * .9 + brain.alert * .4;
        swarm.userData.members.forEach((m, i) => {
          const a = t * m.speed + m.phase;
          setSwarmMember(swarm, i,
            Math.cos(a) * m.radius * spread,
            Math.sin(a * 1.7 + m.yPhase) * .38,
            Math.sin(a) * m.radius * spread,
            -a, Math.sin(a * 2.3) * .35, Math.cos(a * 1.9) * .3, .07); // mosquito ~2 cm
        });
        finishSwarm(swarm);
      });
    } else if (item.kind === 'locust') {
      const swarm = buildLocustSwarm(rng);
      swarm.userData.species = 'locust';
      swarm.userData.showcase = !!item.showcase;
      swarm.position.set(item.x, groundY(item.x, item.z), item.z);
      group.add(swarm);
      const brain = createBrain('locust', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR ?? 30,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      animators.push((dt, t) => {
        stepVisual(swarm, brain, dt, t);
        const gx = swarm.userData.simDriven ? swarm.position.x : brain.x;
        const gz = swarm.userData.simDriven ? swarm.position.z : brain.z;
        if (!swarm.userData.simDriven) swarm.position.set(gx, groundY(gx, gz), gz);
        swarm.userData.members.forEach((m, i) => {
          m.hopPhase += dt * m.hopSpeed * (1 + .8 * ctx.agitation + brain.alert);
          if (m.hopPhase >= 1) { m.hopPhase = 0; m.dir += (Math.sin(t + m.offset) * .5 + .5) * 1.6; }
          const d = m.hopPhase * 2.6;
          const hop = Math.sin(Math.PI * m.hopPhase);
          setSwarmMember(swarm, i,
            Math.cos(m.dir + m.offset) * m.orbitR + d * Math.cos(m.dir),
            .07 + hop * .55,
            Math.sin(m.dir + m.offset) * m.orbitR + d * Math.sin(m.dir),
            Math.atan2(Math.cos(m.dir), Math.sin(m.dir)),
            -hop * .5 + m.hopPhase * .35, Math.sin(t * 9 + m.offset) * hop * .12, .15); // gafanhoto ~7 cm
        });
        finishSwarm(swarm);
      });
    } else if (item.kind === 'croc') {
      const body = buildCroc();
      body.userData.species = 'croc';
      body.userData.showcase = !!item.showcase; // vitrine não vira caça da sim
      body.position.set(item.x, groundY(item.x, item.z) + .05, item.z);
      group.add(body);
      const brain = createBrain('croc', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR,
        seed: rng.next() * 1000, dir: 1,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        if (!body.userData.simDriven) {
          body.position.x = brain.x;
          body.position.z = brain.z;
          body.rotation.y = brain.yaw;
        }
        const stalking = brain.state === 'stalk';
        const targetY = groundY(brain.x, brain.z) + (brain.yOffset || 0.05)
          - (stalking ? .045 : 0); // afunda: só olhos e dorso fora da lama
        body.position.y += (targetY - body.position.y) * Math.min(1, dt * 2.2);
        body.userData.tailParts?.forEach((seg, i) => {
          // cauda quase parada na espreita (o silêncio antes do bote);
          // no strike ela chicoteia
          const freq = brain.state === 'strike' ? 6.5 : stalking ? 1.15 : 2.6 + brain.alert * 2;
          const amp = stalking ? .3 : .22 + brain.alert * .12;
          seg.rotation.y = Math.sin(t * freq + i * .7) * amp;
        });
      });
    } else if (item.kind === 'shark') {
      const body = buildShark();
      body.userData.species = 'shark';
      const ang0 = Math.atan2(item.z, item.x);
      const r0 = Math.hypot(item.x, item.z);
      group.add(body);
      const brain = createBrain('shark', {
        x: item.x, z: item.z, angle: ang0, r: r0, dir: item.dir,
        ringMin: item.ringMin ?? 458, ringMax: item.ringMax ?? 599, seed: item.dive ?? rng.next() * 10,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      let roll = 0;
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        body.position.set(brain.x, brain.yOffset || 0.1, brain.z);
        body.rotation.y = brain.yaw;
        roll += (Math.sin(t * .8 + brain.seed) * .12 - roll) * Math.min(1, dt * 2);
        body.rotation.z = roll;
        if (body.userData.tail) body.userData.tail.rotation.y = Math.sin(t * (3.4 + brain.alert * 2)) * .3;
      });
    } else if (item.kind === 'whaleSkeleton') {
      const skeleton = buildWhaleSkeleton(rng);
      skeleton.position.set(item.x, groundY(item.x, item.z), item.z);
      skeleton.rotation.y = item.rot;
      group.add(skeleton);
    } else if (item.kind === 'fly') {
      const swarm = buildFlySwarm(rng);
      swarm.userData.species = 'fly';
      swarm.userData.showcase = !!item.showcase;
      swarm.position.set(item.x, groundY(item.x, item.z) + .4, item.z);
      group.add(swarm);
      const brain = createBrain('fly', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR ?? 18,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      animators.push((dt, t) => {
        stepVisual(swarm, brain, dt, t);
        if (!swarm.userData.simDriven) {
          swarm.position.x = brain.x;
          swarm.position.z = brain.z;
          swarm.position.y = groundY(brain.x, brain.z) + .35 + Math.sin(t * 3.1) * .08;
        }
        // nuvem baixa nervosa: órbitas curtas, mergulhos e explosão no alerta
        const spread = .75 + brain.alert * 1.1 + ctx.agitation * .5;
        swarm.userData.members.forEach((m, i) => {
          const a = t * (m.speed + 2.6) + m.phase;
          setSwarmMember(swarm, i,
            Math.cos(a) * m.radius * spread,
            Math.abs(Math.sin(a * 1.9 + m.yPhase)) * .42,
            Math.sin(a) * m.radius * spread,
            -a + Math.PI / 2, Math.sin(a * 2.7) * .45, Math.cos(a * 2.1) * .35, .075); // mosca ~2 cm
        });
        finishSwarm(swarm);
      });
    } else if (item.kind === 'vulture' || item.kind === 'carrionbird') {
      // F48 — térmico de carniça: banda orbita a ZONA (item.x/z do distrito),
      // banking para dentro da curva + ciclo planio (sem batida) → batidas
      // curtas. Agitação dedo-duro = círculo mais rápido e mais baixo.
      const band = new THREE.Group();
      band.position.set(item.x, item.height, item.z);
      band.userData.species = item.kind;
      band.userData.showcase = !!item.showcase;
      // tamanho natural também na banda (#528): sem escala de vitrine
      band.userData.band = true;
      const birds = [];
      for (let b = 0; b < item.birds; b++) {
        const bird = item.kind === 'vulture' ? buildVulture(rng) : buildCarrionBird(rng);
        // tamanho natural também na vitrine — proximidade, não escala
        bird.userData.species = item.kind;
        band.add(bird);
        birds.push({ bird, phase: (b / item.birds) * Math.PI * 2, r: item.orbit * (.72 + rng.next() * .5) });
      }
      group.add(band);
      let angle = rng.next() * Math.PI * 2;
      let burst = 0;
      animators.push((dt, t) => {
        for (const st of ctx.stimuli ?? []) {
          if (Math.hypot(st.x - item.x, st.z - item.z) < (item.orbit ?? 20) + 110) burst = 1;
        }
        burst = Math.max(0, burst - dt * .45);
        band.position.y = item.height + burst * 12;
        angle += dt * (.11 + .14 * ctx.agitation + burst * .35) * item.dir;
        const sink = Math.sin(t * .21 + angle) * (1.4 + ctx.agitation * 2.6) * (1 - burst) - ctx.agitation * 1.6; // desce p/ a carcaça — o círculo aperta
        for (const { bird, phase, r } of birds) {
          const a = angle + phase;
          bird.position.set(Math.cos(a) * r, sink + Math.sin(t * 1.3 + phase) * .8, Math.sin(a) * r);
          bird.rotation.y = a + (item.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          bird.rotation.z = (item.dir > 0 ? 1 : -1) * (.26 + Math.sin(a * 2 + phase) * .05); // banking
          const flap = .5 + .5 * Math.sin(t * .5 + phase * 2);   // 0=planio 1=batida
          for (const { wing, s } of bird.userData.wings) {
            wing.rotation.z = s * (flap > .78
              ? Math.sin(t * 5.6 + phase) * .38
              : .22 + Math.sin(t * .9 + phase) * .07);          // diedro térmico
          }
          bird.rotation.x = Math.sin(t * 1.3 + phase) * .05;
        }
      });
    } else if (item.kind === 'jackal') {
      // F48 — matilha com passada real (pernas) + farejador (cabeça baixa em
      // idle) + wag da cauda pelo applyGroundBrain (alerta eleva a frenquência).
      const body = buildJackal(rng);
      body.userData.species = 'jackal';
      body.userData.showcase = !!item.showcase;
      body.position.set(item.x, groundY(item.x, item.z), item.z);
      group.add(body);
      if (item.showcase) attachContactShadow(body, 1.05);
      const brain = createBrain('jackal', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      let gaitT = rng.next() * 10;
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        applyGroundBrain(body, brain, t, 7);
        gaitT += dt * (3.4 + brain.speed * 2.7);
        const legs = body.userData.legs;
        const moving = brain.speed > .2;
        // trote diagonal: frente-esq + trás-dir juntos (marcha quadrúpede)
        if (legs) for (let i = 0; i < legs.length; i++) {
          const ph = gaitT + ((i === 0 || i === 3) ? 0 : Math.PI);
          legs[i].rotation.x = Math.sin(ph) * (moving ? .58 : .05);
        }
        body.position.y += moving ? Math.abs(Math.sin(gaitT)) * .035 : 0;
        body.rotation.z = moving ? Math.sin(gaitT) * .035 : 0;
        // coluna viva: galope no strike/flee, respiracao no idle, mancar ferido
        const strike = brain.state === 'strike';
        body.rotation.x = strike ? -.16 : moving
          ? Math.sin(gaitT * 2) * .045 : Math.sin(t * 1.8 + brain.seed) * .012;
        if (body.userData.body) {
          const breathe = 1 + Math.sin(t * (moving ? 6 : 1.8) + brain.seed) * (moving ? .012 : .02);
          body.userData.body.scale.set(breathe, breathe, 1);
        }
        if (body.userData.wounded) body.rotation.z += Math.sin(gaitT) * .07;
        const still = hauntedStillness(brain);
        if (body.userData.tail) body.userData.tail.rotation.y = Math.sin(t * 4.2 + brain.seed) * .18 * (1 - still * .9);
        if (body.userData.head) {
          // farejando o chão em idle; alerta = cabeça erguida ENCARA o
          // jogador, inclinando devagar (curiosidade de predador)
          body.userData.head.rotation.x = (brain.speed > .2 ? -.08 : .3)
            - brain.alert * .35 + Math.sin(t * 1.9 + brain.seed) * .05 * (1 - still);
          body.userData.head.rotation.y = still * hauntedStareYaw(brain, ctx);
          body.userData.head.rotation.z = still * Math.sin(t * .9 + brain.seed) * .09;
        }
      });
    } else if (item.kind === 'dog') {
      // F66 — cão raivoso (W1): passada de canídeo + cabeça ERGUIDA rastreado
      // (não fareja: late) + alerta sobe o humor do gancho de agressão.
      const body = buildDog(rng);
      body.userData.species = 'dog';
      body.userData.showcase = !!item.showcase;
      body.position.set(item.x, groundY(item.x, item.z), item.z);
      group.add(body);
      if (item.showcase) attachContactShadow(body, 1.05);
      const brain = createBrain('dog', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      let gaitT = rng.next() * 10;
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        applyGroundBrain(body, brain, t, 7);
        gaitT += dt * (3.7 + brain.speed * 2.9);
        const legs = body.userData.legs;
        const moving = brain.speed > .2;
        if (legs) for (let i = 0; i < legs.length; i++) {
          const ph = gaitT + ((i === 0 || i === 3) ? 0 : Math.PI);
          legs[i].rotation.x = Math.sin(ph) * (moving ? .62 : .05);
        }
        body.position.y += moving ? Math.abs(Math.sin(gaitT)) * .04 : 0;
        body.rotation.z = moving ? Math.sin(gaitT) * .04 : Math.sin(t * 6.5 + brain.seed) * brain.alert * .025;
        const strike = brain.state === 'strike';
        body.rotation.x = strike ? -.18 : moving
          ? Math.sin(gaitT * 2) * .05 : Math.sin(t * 2.1 + brain.seed) * .012;
        if (body.userData.body) {
          const breathe = 1 + Math.sin(t * (moving ? 6.5 : 2.1) + brain.seed) * (moving ? .012 : .02);
          body.userData.body.scale.set(breathe, breathe, 1);
        }
        if (body.userData.wounded) body.rotation.z += Math.sin(gaitT) * .08;
        if (body.userData.head) {
          // cabeça ERGUIDA o tempo todo (rastreado) — abaixa só no flee
          body.userData.head.rotation.x = (brain.speed > .2 ? -.05 : -.02)
            + brain.alert * -.18 + Math.sin(t * 2.3 + brain.seed) * .07;
          body.userData.head.rotation.y = hauntedStillness(brain) * hauntedStareYaw(brain, ctx);
          body.userData.head.rotation.z = Math.sin(t * 5.1 + brain.seed) * (.02 + brain.alert * .06);
          body.userData.head.position.y = 1.02 + Math.sin(t * 9 + brain.seed) * brain.alert * .018; // rosnado
        }
        if (body.userData.tail) body.userData.tail.rotation.z = Math.sin(t * 3.2) * .08;
      });
    } else if (item.kind === 'scorpion') {
      const body = buildScorpion(rng);
      body.userData.species = 'scorpion';
      // vitrine marcada: bindGameAnimals exclui showcase — sem a flag o
      // escorpião do primeiro quadro viraria caça da sim e teleportaria
      body.userData.showcase = !!item.showcase;
      body.position.set(item.x, groundY(item.x, item.z), item.z);
      group.add(body);
      if (item.showcase) attachContactShadow(body, .3);
      const brain = createBrain('scorpion', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        applyGroundBrain(body, brain, t, 0);
        if (body.userData.tail) {
          body.userData.tail.rotation.x = Math.sin(t * 2.4) * .12 + brain.alert * .25;
        }
      });
    } else if (item.kind === 'crab') {
      const body = buildCrab(rng);
      body.userData.species = 'crab';
      // vitrine marcada (Fase 12.4): bindGameAnimals exclui showcase — sem
      // a flag o caranguejo do primeiro quadro viraria caça da sim
      body.userData.showcase = !!item.showcase;
      body.position.set(item.x, groundY(item.x, item.z), item.z);
      group.add(body);
      if (item.showcase) attachContactShadow(body, .55);
      const brain = createBrain('crab', {
        x: item.x, z: item.z, homeX: item.x, homeZ: item.z, homeR: item.homeR,
        seed: rng.next() * 1000,
      });
      if (item.cross) { brain.tx = item.cross.x; brain.tz = item.cross.z; }
      brains.push(brain);
      animators.push((dt, t) => {
        stepVisual(body, brain, dt, t);
        if (!body.userData.simDriven) {
          body.position.x = brain.x;
          body.position.z = brain.z;
          body.position.y = groundY(brain.x, brain.z) + (brain.yOffset || 0);
          body.rotation.y = brain.yaw;
        }
      });
    }
  }

  scene.add(group);
  const meshById = new Map();
  const handle = {
    group,
    animators,
    brains,
    counts: plan.counts,
    species: plan.species,
    placements: plan.items,
    meshById,
    setAgitation(v) { ctx.agitation = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)); },
    setContext({ player = null, playerX = null, playerZ = null, agitation, camX, camZ,
      attractors, microBoids, ring = null, dangers = null, stimuli = null } = {}) {
      if (player) { ctx.player = player; ctx.playerX = player.x; ctx.playerZ = player.z; }
      if (playerX != null) ctx.playerX = playerX;
      if (playerZ != null) ctx.playerZ = playerZ;
      if (agitation != null) ctx.agitation = Math.max(0, Math.min(1, agitation));
      if (camX != null) ctx.camX = camX;
      if (camZ != null) ctx.camZ = camZ;
      if (attractors) ctx.attractors = attractors;
      if (microBoids != null) ctx.microBoids = !!microBoids;
      if (ring) ctx.ring = ring;
      if (dangers) ctx.dangers = dangers;
      if (stimuli) ctx.stimuli = stimuli;
    },
    /** Estímulo avulso p/ os cérebros visuais (tiro/explosão do frame). */
    queueStimulus(stimulus) {
      if (!stimulus) return;
      ctx.stimuli = [...(ctx.stimuli ?? []), stimulus].slice(-16);
    },
    /** Drena sinais dedo-duro dos cérebros visuais (HUD/áudio). */
    drainSignals() {
      const out = [];
      for (const b of brains) {
        if (b.signal) { out.push({ ...b.signal }); b.signal = null; }
      }
      return out;
    },
    getContext: () => ({ ...ctx }),
    /** P0: amarra meshes aos gameAnimals da sim. */
    bindGameAnimals(gameAnimals = []) {
      meshById.clear();
      const bySpecies = new Map();
      // VITRINE ATINGIVEL (Lucas 2026-12-21): o animal terrestre do
      // primeiro quadro e de gameplay — amarra PRIMEIRO, senao o jogador
      // atira no cachorro que ve e nada acontece (era fake visual).
      const ordered = [...group.children].sort((a, b) =>
        (b.userData?.showcase ? 1 : 0) - (a.userData?.showcase ? 1 : 0));
      for (const child of ordered) {
        const sp = child.userData?.species;
        if (!sp || child.userData?.band) continue; // banda (aves) nao e caca terrestre
        if (!bySpecies.has(sp)) bySpecies.set(sp, []);
        bySpecies.get(sp).push(child);
      }
      for (const ga of gameAnimals) {
        const list = bySpecies.get(ga.species) || [];
        const mesh = list.shift();
        if (mesh) {
          mesh.userData.gameId = ga.id;
          mesh.userData.simDriven = true; // pose é da sim; animator só marcha
          meshById.set(ga.id, mesh);
        }
      }
    },
    /** Sync pose/visibilidade da sim (após sim.step). */
    syncFromSim(gameAnimals = []) {
      for (const ga of gameAnimals) {
        const mesh = meshById.get(ga.id);
        if (!mesh) continue;
        if (!ga.alive) { mesh.visible = false; continue; }
        mesh.visible = true;
        mesh.position.x = ga.x;
        mesh.position.z = ga.z;
        mesh.position.y = groundY(ga.x, ga.z) + (ga.yOffset || 0);
        if (ga.yaw != null) mesh.rotation.y = ga.yaw;
        mesh.userData.simSpeed = ga.speed ?? ga.brain?.speed ?? 0; // speed viaja no snapshot online
        mesh.userData.simAlert = ga.alert ?? ga.brain?.alert ?? 0;
        mesh.userData.simState = ga.state ?? ga.brain?.state ?? null;
        mesh.userData.wounded = ga.wounded ?? (ga.life != null && ga.maxLife
          ? ga.life < ga.maxLife : false);
        if (mesh.userData.contactShadow) {
          mesh.userData.contactShadow.position.set(ga.x, mesh.position.y + .02, ga.z);
        }
        if (ga.species === 'locust' && mesh.userData.swarmMesh) {
          mesh.userData.swarmMesh.count = Math.max(0, Math.min(
            mesh.userData.members.length, ga.swarmMembers ?? mesh.userData.members.length));
        }
      }
    },
  };
  scene.userData.fauna = handle;
  return handle;
}
