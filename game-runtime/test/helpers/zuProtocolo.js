// Task 53 — fixture canônica de teste: desembarque do TREM OFICIAL do ZU.
//
// A entrada canônica dos Rings agora é a viagem a bordo (protocolo: embarque →
// rota → portas → chegada → grace de 15 s). Testes que exercitam mecânicas de
// combate/loot/habilidade usam estes helpers para CUMPRIR o protocolo antes:
// saltam pela porta (janela oficial 8–16 s) e chegam ao estado pós-protocolo
// canônico: jogador no spawn íntegro, bots nos spawns com IA calma, combate livre.
// Idempotente e seguro: com protocolo inativo (airdrop legado/portal) é no-op.
import { DEFAULT_INPUT } from '../../src/game3d/sim3d.js';
import { ZU_TRAIN } from '../../src/shared/zuTrain.js';

const DT_SIM = 1 / 30;

// estado calmo dos bots (posição de spawn + patrulha) — os testes assumem a
// arena recém-nascida; o protocolo não pode deixá-los em queda/engajados.
function acalmaBots(bots, posições, integridade) {
  for (const b of bots) {
    if (!b.alive) continue;
    const p0 = posições.get(b.id);
    if (p0) { b.x = p0.x; b.z = p0.z; }
    b.y = 0; b.vy = 0; b.onGround = true; b.dropPhase = null;
    b.trainOnboard = false;
    b.zuShieldT = 0; // Task 68 — fixture = pós-protocolo SEM proteções transitórias
    const hp = integridade?.get(b.id);
    if (hp) { b.life = hp.life; b.armor = hp.armor; } // íntegro como nasceu
    if (b.ai) { b.ai.state = 'patrol'; b.ai.think = Math.max(b.ai.think ?? 0, 0.6); b.ai.lostT = 0; b.ai.stunTicks = 0; b.ai.stunT = 0; }
    b.moving = false;
  }
}

export function disembarcarSim(sim, { keepEvents = false } = {}) {
  if (!sim) return false;
  if (sim.trainT === null || sim.trainT === undefined) {
    // Reteste 08-12 — modo portal: sem protocolo de trem, mas o start concede
    // escudo de pouso (15 s) + proteção de spawn (30 s); o fixture promete
    // "pós-protocolo SEM proteções transitórias" — zera as duas (o retorno
    // segue false: nenhum protocolo de trem para cumprir).
    sim.player.zuShieldT = 0;
    for (const b of sim.bots) b.zuShieldT = 0;
    sim.spawnProtectT = 0;
    return false;
  }
  if (!sim.player?.trainOnboard) return false;
  const savedReplay = [...sim.replay]; // fixture não grava input do jogador (record() muta a array)
  const idle = { ...DEFAULT_INPUT };
  const orig = { x: sim.player.x, z: sim.player.z }; // spawn original do ator (pré-embarque)
  const posições = new Map(sim.bots.map((b) => [b.id, { x: b.x, z: b.z }])); // spawns de origem
  const integridade = new Map(sim.bots.map((b) => [b.id, { life: b.life, armor: b.armor }]));
  // Lucas, 2026-12-29: sem salto controlado — desembarque só na parada do
  // próprio veículo, pela porta/rampa.
  let jumped = false;
  for (let i = 0; i < 30 * 90 && !jumped; i++) {
    sim.step(idle, DT_SIM);
    jumped = !sim.player.trainOnboard;
  }
  if (!jumped) { sim.replay = savedReplay; return false; }
  // jogador de volta ao SEU spawn original (o salto é na borda do Ring — fora
  // da zona segura; os testes assumem o ator íntegro onde nasceu)
  sim.player.x = orig.x; sim.player.z = orig.z; sim.player.y = 0;
  sim.player.vy = 0; sim.player.onGround = true; sim.player.dropPhase = null;
  sim.player.zuShieldT = 0; // Task 68 — fixture = pós-protocolo SEM proteções transitórias
  const life0 = sim.player.life, armor0 = sim.player.armor;
  // CHEGADA do protocolo: elapsed além de ARRIVAL desembarca todos no próximo
  // passo e encerra o grace (combate liberado p/ o teste)
  sim.trainT = Math.max(sim.trainT, ZU_TRAIN.ARRIVAL_MS / 1000 + 8);
  sim.combatLockedUntil = sim.trainT;
  sim.step(idle, DT_SIM);
  acalmaBots(sim.bots, posições, integridade);
  // Reteste 08-12 — o passo acima dispara o ramo de desbloqueio, que RENOVA
  // o escudo de pouso (15 s) e liga a proteção de spawn (30 s): o fixture
  // promete "pós-protocolo SEM proteções transitórias", então zera as duas.
  sim.player.zuShieldT = 0;
  sim.spawnProtectT = 0;
  // o helper devolve o ator ÍNTEGO (bots podem ter disparado no 1º tick livre)
  sim.player.life = life0; sim.player.armor = armor0;
  sim.replay = savedReplay;
  // Trem nos 4 mundos (decisão 09-12) — o pulso da fase 0 é emitido no passo
  // de desbloqueio acima; por padrão ele é consumido (arena limpa), mas um
  // teste pode pedi-lo com keepEvents para observar o evento de desbloqueio
  // (antes, no portal, o fixture era no-op e o pulso vinha nos passos do teste).
  if (!keepEvents) sim.consumeEvents();
  return true;
}

export function disembarcarSala(room, id = 'p1') {
  if (!room) return false;
  if (!room.trainStartedAtEpoch) {
    // Reteste 08-12 — modo portal: sem protocolo de trem, mas o start concede
    // escudo de pouso (15 s) + proteção de spawn (30 s); o fixture promete
    // "pós-protocolo SEM proteções transitórias" — zera as duas (o retorno
    // segue false: nenhum protocolo de trem para cumprir).
    for (const a of [...room.humans.values(), ...room.bots]) a.zuShieldT = 0;
    room.spawnProtectUntil = 0;
    return false;
  }
  const actor = room.humans.get(id);
  if (!actor?.trainOnboard) return false;
  const orig = { x: actor.x, z: actor.z }; // spawn original do ator (pré-embarque)
  const posições = new Map(room.bots.map((b) => [b.id, { x: b.x, z: b.z }])); // spawns de origem
  const posiçõesHumanos = new Map([...room.humans.entries()].map(([hid, h]) => [hid, { x: h.x, z: h.z }])); // Task 68
  const integridade = new Map(room.bots.map((b) => [b.id, { life: b.life, armor: b.armor }]));
  const integridadeHumanos = new Map([...room.humans.entries()].map(([hid, h]) => [hid, { life: h.life, armor: h.armor }])); // Task 68
  room.trainStartedAtEpoch = Date.now() - 70000; // todos os veículos pararam
  room.tick(1 / 20);
  const jumped = !actor.trainOnboard; // desembarque na parada, sem salto
  // jogador de volta ao SEU spawn original imediatamente (sem tick fora do anel
  // → sem dano ambiental nem enchurrada de eventos 'hurt' na fila)
  actor.x = orig.x; actor.z = orig.z; actor.y = 0;
  actor.vy = 0; actor.onGround = true; actor.dropPhase = null;
  actor.zuShieldT = 0; // Task 68 — fixture = pós-protocolo SEM proteções transitórias
  const life0 = actor.life, armor0 = actor.armor;
  // CHEGADA do protocolo + fim do grace: desembarca todos no próximo tick
  room.trainStartedAtEpoch = Date.now() - 32100;
  room.combatLockedUntil = Date.now() - 1;
  room.tick(1 / 20);
  // Task 68 — TODOS os humanos ficam livres do trem e SEM proteções transitórias
  // (a chegada escalonada dos vagões desembarca com escudo de 15 s — o fixture
  // devolve a arena recém-nascida: posições de origem, íntegros, desprotegidos)
  // Reteste 08-12 — o tick acima dispara o ramo de desbloqueio, que liga a
  // proteção de spawn (30 s): zerada aqui, como os escudos acima.
  room.spawnProtectUntil = 0;
  for (const [hid, h] of room.humans) {
    const p0 = posiçõesHumanos.get(hid);
    if (p0) { h.x = p0.x; h.z = p0.z; }
    h.y = 0; h.vy = 0; h.onGround = true; h.dropPhase = null;
    h.trainOnboard = false; h.zuShieldT = 0;
    const hp = integridadeHumanos.get(hid);
    if (hp) { h.life = hp.life; h.armor = hp.armor; }
  }
  acalmaBots(room.bots, posições, integridade);
  room._dmgLogAt?.clear(); // fixture não envenena a janela anti-spam de DAMAGE
  // o helper devolve o ator ÍNTEGO (bots podem ter disparado no 1º tick livre)
  actor.life = life0; actor.armor = armor0;
  return jumped;
}
