// Guarda da frente Zu de 2026-12-20 (Lucas, G100 BUILD d382487):
//  1. QG não tranca Barburhen atrás de ?beta=1 — seletor de mundos
//     sempre tocável nesta fase, escolha persistente no aparelho.
//  2. Live action substitui a vitrine: sem resíduo do trem Roblox após
//     o vídeo (câmera não volta ao interior) e prompt de counterplay
//     legível ACIMA da cena (salto/cinto/máscara nunca escondidos).
//  3. Zu por evento: gás novo no sorteio (4 eventos) com máscara como
//     counterplay; acidente com cinto como ação na janela de aviso;
//     incêndio/bomba seguem com salto. Dano total ≤10 VL sempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ZU_RING_EVENTS, ZU_RING_EVENT_KINDS, drawZuEvent, zuEventTotalDamage,
  zuCounterplayFor, zuEventDamageFor,
} from '../src/shared/zuInterior.js';
import { convoyEventOf, convoyEventTexts } from '../src/shared/zuConvoy.js';
import { qgWorldFor, QG_WORLD_KEY } from '../src/game3d/platformEntry3d.js';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(resolve(here, p), 'utf8');

function seedForKind(kind, maxAtMs = Infinity) {
  for (let i = 0; i < 4000; i++) {
    const seed = `ZU-HOJE-${kind}-${i}`;
    const ev = drawZuEvent(seed);
    if (ev.kind === kind && ev.atMs <= maxAtMs) return seed;
  }
  throw new Error(`seed ${kind} não encontrada`);
}
function step(sim, seconds) {
  const n = Math.round(seconds * 30);
  for (let i = 0; i < n; i++) sim.step({}, 1 / 30);
}

test('qg: Barburhen entra sem ?beta=1 e a escolha persiste no aparelho', () => {
  const noBeta = new URLSearchParams('scenario=CIGKV');
  assert.equal(qgWorldFor(noBeta, null, 'Barburhen'), 'Barburhen', 'seletor não é trancado sem beta');
  assert.equal(qgWorldFor(noBeta, null, ''), 'CIGKV', 'padrão segue CIGKV');
  const store = { getItem: (k) => (k === QG_WORLD_KEY ? 'Barburhen' : null) };
  assert.equal(qgWorldFor(noBeta, store, ''), 'Barburhen', 'mundo salvo no aparelho volta no QG');
  assert.equal(qgWorldFor(new URLSearchParams('scenario=Priadus'), null, ''), 'Priadus');
  const src = read('../src/game3d/platformEntry3d.js');
  assert.doesNotMatch(src, /disabled = !beta/, 'seletor nunca desabilitado');
  assert.match(src, /QG_WORLD_KEY/, 'escolha persistida');
});

test('zu: gás entra no sorteio — 4 eventos, dano ≤10 VL, textos do comboio', () => {
  assert.deepEqual([...ZU_RING_EVENT_KINDS].sort(), ['acidente', 'bomba', 'gas', 'incendio']);
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(drawZuEvent(`ZU-HOJE-scan-${i}`).kind);
  assert.deepEqual([...seen].sort(), ['acidente', 'bomba', 'gas', 'incendio'], 'os 4 eventos ocorrem');
  for (const kind of ZU_RING_EVENT_KINDS) {
    assert.ok(zuEventTotalDamage(ZU_RING_EVENTS[kind]) <= 10, `${kind} ≤10 VL`);
    assert.ok(convoyEventTexts(kind).warnText.length > 10, `${kind} texto comboio`);
  }
  assert.equal(zuEventTotalDamage(ZU_RING_EVENTS.gas), 8, 'gás: 2 VL/s × 4 s');
  assert.equal(convoyEventOf(seedForKind('gas')).kind, 'gas');
});

test('zu: counterplay por evento — cinto no acidente/incêndio/bomba, máscara no gás, sem salto', () => {
  assert.equal(zuCounterplayFor(ZU_RING_EVENTS.acidente).action, 'belt');
  assert.match(zuCounterplayFor(ZU_RING_EVENTS.acidente).label, /CINTO/);
  assert.equal(zuCounterplayFor(ZU_RING_EVENTS.gas).action, 'mask');
  assert.match(zuCounterplayFor(ZU_RING_EVENTS.gas).label, /MÁSCARA/);
  assert.equal(zuCounterplayFor(ZU_RING_EVENTS.incendio).action, 'belt');
  assert.equal(zuCounterplayFor(ZU_RING_EVENTS.bomba).action, 'belt');
  // mitigação: proteção certa zera, errada não muda nada
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.acidente, { zuBelt: true }, 5), 0);
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.acidente, { zuGasMask: true }, 5), 5);
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.gas, { zuGasMask: true }, 2), 0);
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.gas, { zuBelt: true }, 2), 2);
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.bomba, { zuBelt: true, zuGasMask: true }, 8), 0, 'cinto zera a bomba');
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.incendio, { zuBelt: true }, 2), 0, 'cinto zera o incêndio');
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.bomba, { zuGasMask: true }, 8), 8, 'máscara não protege da bomba');
  assert.equal(zuEventDamageFor(ZU_RING_EVENTS.incendio, { zuGasMask: true }, 2), 2, 'máscara não protege do incêndio');
});

test('sim: cinto na janela de aviso zera o dano do acidente; tarde demais não', () => {
  const seed = seedForKind('acidente');
  const ev = drawZuEvent(seed);
  const sim = new KhaaosSim3D({ seed, botCount: 4 });
  sim.start('belt');
  step(sim, (ev.warnAtMs + 300) / 1000);
  assert.equal(sim.zuCounterplay('belt'), true, 'cinto aceito no aviso');
  assert.equal(sim.player.zuBelt, true);
  step(sim, 2);
  assert.ok(Math.abs(sim.player.life - 100) < 1e-9, `cinto zerou o impacto (vida ${sim.player.life})`);

  const sim2 = new KhaaosSim3D({ seed, botCount: 4 });
  sim2.start('belt');
  step(sim2, (ev.atMs + 300) / 1000);
  assert.equal(sim2.zuCounterplay('belt'), false, 'cinto depois do impacto não vale');
  assert.ok(Math.abs(sim2.player.life - 95) < 1e-9, 'sem cinto: dano cheio');
});

test('sim: máscara zera o gás (aviso ou durante); sem máscara o DoT cobra', () => {
  const seed = seedForKind('gas', 10500);
  const ev = drawZuEvent(seed);
  const sim = new KhaaosSim3D({ seed, botCount: 4 });
  sim.start('belt');
  step(sim, (ev.warnAtMs + 300) / 1000);
  assert.equal(sim.zuCounterplay('mask'), true, 'máscara vestida no aviso');
  step(sim, 6);
  assert.ok(Math.abs(sim.player.life - 100) < 1e-9, `máscara zerou o gás (vida ${sim.player.life})`);

  const sim2 = new KhaaosSim3D({ seed, botCount: 4 });
  sim2.start('belt');
  step(sim2, (ev.atMs + 1000) / 1000); // 1 s de gás sem máscara ≈ 2 VL
  assert.ok(sim2.player.life < 99 && sim2.player.life > 97, `gás cobra sem máscara (${sim2.player.life})`);
  assert.equal(sim2.zuCounterplay('mask'), true, 'máscara durante o gás ainda vale');
  const lifeAtMask = sim2.player.life;
  step(sim2, 4);
  assert.ok(Math.abs(sim2.player.life - lifeAtMask) < 1e-9, 'depois da máscara o gás para de cobrar');
});

test('live action: sem resíduo do trem e prompt de counterplay acima da cena', () => {
  const main3d = read('../src/game3d/main3d.js');
  // câmera da ride não captura enquanto a cena cobre / jogador a bordo
  // no mundo com live action — corte ao primeiro quadro, sem interior.
  assert.match(main3d, /_liveActionCover/, 'main3d registra a cobertura live action');
  assert.match(main3d, /zuCounterplayPrompt/, 'prompt de counterplay existe');
  assert.match(main3d, /z-index:95|zIndex = '95'|z-index: 95/, 'prompt acima do overlay live action (z90)');
  const net = read('../src/game3d/net3d.js');
  assert.match(net, /sendZuCounterplay/, 'online envia counterplay');
  const room = read('../server/room3d.js');
  assert.match(room, /zuCounterplay\(/, 'autoridade online valida counterplay');
  assert.match(room, /drawZuEvent\(this\.seed\)/, 'trem online também sorteia o evento');
  const doc = read('../../Docs/Zu_Eventos_Counterplay.md');
  assert.match(doc, /máscara de gás/i);
  assert.match(doc, /cinto/i);
});

test('room online: trem sorteia evento e máscara autoritativa zera o gás', async () => {
  const { MatchRoom3D } = await import('../server/room3d.js');
  const seed = seedForKind('gas');
  const room = new MatchRoom3D({ id: 'zu-gas-room', seed, capacity: 4, botFill: 2, scenarioId: 'CIGKV' });
  room.addPlayer('human');
  room.start('human', 'belt');
  assert.equal(room.zuEvent?.kind, 'gas', 'trem online sorteia o evento');
  assert.equal(room.snapshot('human').zuTrain.zuEvent.kind, 'gas', 'snapshot anuncia o evento');
  const ev = room.zuEvent;
  const realNow = Date.now;
  try {
    const FROZEN = realNow();
    Date.now = () => FROZEN;
    const human = room.humans.get('human');
    const life0 = human.life;
    room.trainStartedAtEpoch = FROZEN - (ev.warnAtMs + 100);
    assert.equal(room.zuCounterplay('human', 'belt'), false, 'cinto não é counterplay do gás');
    assert.equal(room.zuCounterplay('human', 'mask'), true, 'máscara aceita no aviso');
    room.trainStartedAtEpoch = FROZEN - (ev.atMs + 2000);
    room.tick(1 / 20);
    assert.equal(room.zuEventFired, true);
    assert.equal(human.life, life0, 'máscara zerou o gás na autoridade');
    assert.equal(room.snapshot('human').zuTrain.zuGasMask, true);
  } finally { Date.now = realNow; }
});
