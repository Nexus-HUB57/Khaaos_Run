// Khaaos Run — Reteste 09-12, achado 2: LETALIDADE DOS BOTS NO SPAWN
//
// Reteste ao vivo 2026-12-09 08:50–09:02 (build 857630a): jogador
// nocauteado em 39–46 s em CIGKV e Barburhen, muitas vezes sem atirador
// visível; bots se eliminando 13 → 2 em <1 min. A investigação provou
// que o dano é tiro de bot (assinatura armadura:vida 1,5:1, 95% balas;
// ring 0, anomalia só aos 151 s) e achou 3 bugs reais de geometria:
//
// (1) Desembarque colado: o jogador e 8 bots desembarcavam na mesma
// grade da plataforma (vagão 0), o bot mais próximo a 3 m — com
// P(acerto) 0,86 a 3 m, a proteção de 30 s só adiava o KO em segundos.
// Fix: `PLATFORM_BOT_CLEARANCE_M = 35` — os bots desembarcam 35 m
// além do jogador ao longo da rota (medido: 24,6–25,9 m no desbloqueio,
// os bots caminham ~10 m durante o escudo).
// (2) Spawns do portal dentro do spawn do jogador: em Barburhen os
// `botSpawns` ficam num anel 60–144 m do centro e o `playerSpawn`
// (80,125) cai DENTRO desse anel — bot mais próximo a 28–37 m. Fix:
// `layout3d.js` gira os spots <60 m do jogador até ≥60 m (medido:
// 70,3–75,5 m).
// (3) Frag furava a proteção: `SPAWN_PROTECTION` só era consultada no
// ramo de bala; a explosão passava por `#hurtPlayer` sem o multiplicador
// ×0,5. Fix: `#hurtPlayer` (sim) e `#damage` (sala) aplicam o
// multiplicador à explosão.
//
// O QUE ESTE TESTE NÃO PROVA (medido honestamente, sem tuning):
// - P(acerto) a 85 m NÃO mudou (0,31 → 0,31): o erro de mira antigo já
//   era efetivamente 1D (a componente longitudinal era erro morto), então
//   aplicar o erro no plano perpendicular não muda a distribuição —
//   Monte Carlo abaixo caracteriza o valor, não uma melhora.
// - TTK caminhando em Barburhen NÃO mudou (36,5–43,1 s → 35,3–38,8 s):
//   o encontro acontece no CENTRO (o jogador caminha para dentro do
//   enxame), não no spawn; Barburhen ainda é 1x (Fase 12.1 pendente).
// - TTK parado em CIGKV melhorou pouco (65,8–69,3 s → 68,6–70,9 s):
//   os bots fecham a distância durante o escudo. Parado no aberto por
//   70 s, o jogador morre — isso é o jogo funcionando, não bug.
// Os pisos abaixo são os valores MEDIDOS pós-fix, com margem — não a
// meta idealizada de 60 s, que exigiria decisão de dificuldade (não bug).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D, DEFAULT_INPUT, botAimError, rayCharacter } from '../src/game3d/sim3d.js';
import { SeededRng } from '../src/shared/rng.js';

const DT = 1 / 30;
const idle = () => ({ ...DEFAULT_INPUT });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// (1) Desembarque: nenhum bot a menos de 20 m do jogador no desbloqueio
// (antes: 3 m). Piso 20 m — medido 24,6–25,9 m nas 3 seeds (os bots
// caminham ~10 m entre o pouso e o desbloqueio).
test('letalidade-spawn: bots desembarcam longe do jogador (≥20 m no desbloqueio)', () => {
  for (const seed of ['CIGKV-3D-01', 'CIGKV-3D-02', 'CIGKV-3D-03']) {
    const sim = new KhaaosSim3D({ seed, botCount: 12 });
    sim.start('belt');
    let minDist = null;
    for (let i = 0; i < 30 * 120 && !sim.combatUnlockedAnnounced; i++) {
      sim.step(idle(), DT);
      sim.consumeEvents();
    }
    assert.ok(sim.combatUnlockedAnnounced, `${seed}: desbloqueio anunciado`);
    const landed = sim.bots.filter((b) => b.alive && !b.trainOnboard);
    assert.equal(landed.length, 12, `${seed}: os 12 bots desembarcaram até o desbloqueio`);
    minDist = Math.min(...landed.map((b) => dist(sim.player, b)));
    assert.ok(minDist >= 20, `${seed}: bot mais próximo a ${minDist.toFixed(1)} m no desbloqueio (antes: 3 m)`);
  }
});

// Piso de caracterização: jogador parado no CIGKV sobrevive >60 s do
// início da partida (medido 68,6–70,9 s). Não é a prova do fix — o fix
// se prova pela distância acima — é um piso contra regressões.
test('letalidade-spawn: jogador parado no CIGKV sobrevive >60 s', () => {
  for (const seed of ['CIGKV-3D-01', 'CIGKV-3D-02', 'CIGKV-3D-03']) {
    const sim = new KhaaosSim3D({ seed, botCount: 12 });
    sim.start('belt');
    let koTick = null;
    for (let i = 0; i < 30 * 120 && !sim.over; i++) {
      sim.step(idle(), DT);
      sim.consumeEvents();
      if (sim.player.knocked && koTick === null) koTick = i;
    }
    const koS = koTick === null ? null : koTick / 30;
    assert.ok(koS === null || koS > 60, `${seed}: KO parado aos ${koS?.toFixed(1) ?? '—'} s (medido 68,6–70,9 s)`);
  }
});

// (2) Spawns do bot: nenhum bot nasce a menos de 60 m do jogador (antes:
// 28–37 m em Barburhen). Piso 60 m — medido 70,3–75,5 m nas 3 seeds.
// Decisão 09-12: Barburhen embarca no trem — o teste continua válido
// porque mede as posições INICIAIS (botSpawns do layout, girados ≥60 m),
// não o modo de entrada; a bordo, os bots desembarcam com a folga de 35 m.
test('letalidade-spawn: nenhum bot nasce a <60 m do jogador', () => {
  for (const seed of ['BARBURHEN-3D-01', 'BARBURHEN-3D-02', 'BARBURHEN-3D-03']) {
    const sim = new KhaaosSim3D({ seed, scenarioId: 'Barburhen', botCount: 12 });
    sim.start('belt');
    const minSpawn = Math.min(...sim.bots.map((b) => dist(sim.player, b)));
    assert.ok(minSpawn >= 60, `${seed}: bot mais próximo no spawn a ${minSpawn.toFixed(1)} m (antes: 28–37 m)`);
  }
});

// Piso de caracterização: caminhando ao centro em Barburhen, o KO vem
// depois dos 30 s de proteção (medido 35,3–38,8 s). O fix do spawn NÃO
// move este número — o encontro é no centro — e este teste não finge
// que sim; ele só trava o piso contra regressões.
test('letalidade-spawn: caminhando ao centro em Barburhen, o KO vem após os 30 s de proteção', () => {
  for (const seed of ['BARBURHEN-3D-01', 'BARBURHEN-3D-02', 'BARBURHEN-3D-03']) {
    const sim = new KhaaosSim3D({ seed, scenarioId: 'Barburhen', botCount: 12 });
    sim.start('belt');
    let koTick = null;
    for (let i = 0; i < 30 * 150 && !sim.over; i++) {
      const p = sim.player;
      const dx = -p.x, dz = -p.z, l = Math.hypot(dx, dz) || 1;
      sim.step({ ...DEFAULT_INPUT, dy: 1, yaw: Math.atan2(dx / l, dz / l) }, DT);
      sim.consumeEvents();
      if (p.knocked && koTick === null) koTick = i;
    }
    const koS = koTick === null ? null : koTick / 30;
    assert.ok(koS === null || koS > 30, `${seed}: KO caminhando aos ${koS?.toFixed(1) ?? '—'} s (medido 35,3–38,8 s)`);
  }
});

// (3) Frag respeita a proteção: detonação no pé do jogador, sem escudo
// (isola a SPAWN_PROTECTION), com e sem proteção. Antes do fix a
// explosão ignorava a proteção (dano cheio nos dois casos).
test('letalidade-spawn: explosão de frag respeita a proteção de spawn (×0,5)', () => {
  function detonateAtFeet({ protect }) {
    const sim = new KhaaosSim3D({ seed: 'BARBURHEN-3D-01', scenarioId: 'Barburhen', botCount: 1 });
    sim.start('belt');
    sim.world.colliders.length = 0;
    sim.doors.length = 0;
    sim.physicsWorld.colliders = sim.world.colliders;
    // Decisão 09-12 (trem nos 4 mundos): o jogador nasce A BORDO e a bordo
    // não toma dano, e o combate está travado até os 31 s (#hurtPlayer
    // recusa todo dano com autor antes do desbloqueio). O teste isola a
    // explosão × proteção, então primeiro roda até o desbloqueio real
    // (desembarque + combate livre) e SÓ ENTÃO aplica o fixture no solo —
    // como o portal fazia no start, mas no estado pós-desbloqueio do trem.
    // (Zerar combatLockedUntil NÃO funciona: o 1º step dispara o ramo do
    // desbloqueio e renova o escudo do jogador para 15 s, blindando-o da
    // explosão — foi o que o 1º ajuste tentou e o teste continuou vácuo.)
    for (let i = 0; i < 30 * 40 && !sim.combatUnlockedAnnounced; i++) { sim.step(idle(), DT); sim.consumeEvents(); }
    const p = sim.player, bot = sim.bots[0];
    p.x = 0; p.z = 100; p.y = 0; p.onGround = true; p.dropPhase = null;
    p.trainOnboard = false;
    p.armor = 0; p.life = 100; p.zuShieldT = 0; p.gear.vest = 0; // sem escudo/colete: isola a proteção
    sim.spawnProtectT = protect ? 30 : 0;
    bot.x = 0; bot.z = 88; bot.y = 0; bot.onGround = true; bot.dropPhase = null;
    bot.trainOnboard = false; bot.zuShieldT = 0;
    bot.cooldown = 999; // sem tiros — isola a explosão (senão as balas contaminam a perda medida)
    // Granada plantada no pé do jogador, pavio quase zerado: detona no próximo passo.
    sim.grenades.push({ id: 999, owner: bot.id, x: p.x, y: 0.12, z: p.z, vx: 0, vy: 0, vz: 0, fuse: 0.01, dead: false });
    for (let i = 0; i < 30; i++) { sim.step(idle(), DT); sim.consumeEvents(); }
    return { loss: 100 - p.life, knocked: p.knocked };
  }
  const sem = detonateAtFeet({ protect: false });
  const com = detonateAtFeet({ protect: true });
  assert.ok(sem.loss >= 50, `sem proteção a explosão no pé tira ≥50 VL (medido: ${sem.loss.toFixed(1)}) — senão o teste é vácuo`);
  assert.ok(com.loss <= 0.6 * sem.loss, `com proteção a explosão tira ≤60% do controle (com: ${com.loss.toFixed(1)} vs sem: ${sem.loss.toFixed(1)})`);
  assert.equal(com.knocked, false, 'com proteção a explosão no pé não nocauteia (vida 100, ~50 de dano)');
});

// (4) Monte Carlo da mira — CARACTERIZAÇÃO, não melhora: o erro no plano
// perpendicular tem a mesma distribuição efetiva do erro antigo (a
// componente longitudinal era erro morto), então P(hit) a 85 m segue
// ~0,31 (medido 0,314 com N=20000). O teste trava o valor contra
// regressões (bot mais preciso a longa distância) e contra over-nerf
// de perto (P(hit) a 2 m segue ≥0,80).
function pHit(d, n = 5000) {
  const rng = new SeededRng('mc-09-12');
  const err = botAimError(d);
  const ox = 0, oy = 1.42, oz = 0;
  const tx = 0, ty = 1.2, tz = d;
  let dx = tx - ox, dy = ty - oy, dz = tz - oz;
  const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
  let rx = -dz, rz = dx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  const ux = -rz * dy, uy = rz * dx - rx * dz, uz = rx * dy;
  let hits = 0;
  const ch = { x: 0, y: 0, z: d };
  for (let i = 0; i < n; i++) {
    const eR = (rng.next() - 0.5) * err * 2;
    const eU = (rng.next() - 0.5) * err;
    rng.next(); // descartado (stream do jogo)
    const ax = tx + rx * eR + ux * eU, ay = ty + uy * eU, az = tz + rz * eR + uz * eU;
    let bx = ax - ox, by = ay - oy, bz = az - oz;
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    if (rayCharacter(ox, oy, oz, bx, by, bz, ch, d + 5)) hits++;
  }
  return hits / n;
}

test('letalidade-spawn: P(acerto) do bot a 85 m segue ~0,31 (sem mudança de dificuldade)', () => {
  const p85 = pHit(85);
  assert.ok(p85 <= 0.35, `P(hit) a 85 m = ${p85.toFixed(3)} (medido 0,314) — não pode subir sem decisão de dificuldade`);
  assert.ok(p85 >= 0.25, `P(hit) a 85 m = ${p85.toFixed(3)} — não pode cair sem decisão de dificuldade`);
  const p2 = pHit(2);
  assert.ok(p2 >= 0.8, `P(hit) a 2 m = ${p2.toFixed(3)} (medido 0,873) — letalidade de perto preservada`);
});
