// Khaaos Run — BUG 1: escudo trava em "1s" no modo portal.
// Reteste ao vivo 2026-12-09 11:49–12:00 (build 76f9331): em Barburhen e
// Ckesalth (modo portal) o HUD contava "ESCUDO ZU 15s…14s…13s" e TRAVAVA em
// "ESCUDO ZU 1s", ficando assim o resto da partida (de 09:36 até 07:31 em
// Barburhen; desde 09:38 em Ckesalth). Em CIGKV (trem) o escudo foi de 12 s
// e sumiu normalmente.
// Comboio (#472): Ckesalth SAIU do portal (agora comboio, zu_convoy_v1) — o
// segundo mundo portal deste arquivo passa a ser Priadus; o caminho do
// portal segue idêntico (trainT null, escudo de 15 s no start, sem rearme).
//
// Causa (main3d.js updateTrainHud): quando o escudo expira, shieldStatusText
// retorna null e o fluxo cai no gate `if (!info) return` — no portal não há
// trem (`sim.trainT === null` → `info` null) e nenhum outro ramo escreve
// #matchStatus, então o último texto ("ESCUDO ZU 1s", o teto do último
// segundo, Math.ceil de um valor em (0, 1]) fica congelado no HUD. A
// mecânica expira certo: #stepZuShields zera zuShieldT em 15 s de jogo e
// não há rearme no portal (todos os rearmes vivem em #stepTrainProtocol,
// gated por `trainT !== null`). No trem o mesmo fall-through é mascarado:
// `info` existe e o fluxo sobrescreve o status com "GRACE ZU" /
// "COMBATE LIVRE // RING".
//
// O fix (main3d.js + hud3d.js) resolve o status pós-escudo no portal —
// offline (`!info`) e online (phase 'portal') — com 'COMBATE LIVRE // RING'
// (no portal nunca houve trava de combate), uma única vez por partida, sem
// tocar na mecânica do trem. Cada teste ancora um fato da reprodução:
// a contagem ao vivo, a expiração mecânica, o "1s" como teto do último
// segundo, e os guards do fallback (lobby, fim, espectador, já-escrito).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Fake DOM mínimo (mesmo padrão de hud3d.test.js): a importação de hud3d.js
// puxa o grafo de módulos do HUD; nada aqui constrói HUD, só chama as
// funções puras — o stub existe para a avaliação dos módulos não tocar um
// `document` inexistente.
class FakeClassList {
  values = new Set();
  add(...names) { names.forEach((name) => this.values.add(name)); }
  remove(...names) { names.forEach((name) => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const next = force === undefined ? !this.values.has(name) : !!force;
    if (next) this.values.add(name); else this.values.delete(name);
    return next;
  }
}
class FakeElement {
  constructor() {
    this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {} };
    this.classList = new FakeClassList();
    this.listeners = new Map();
    this.textContent = '';
    this.value = '';
  }
  addEventListener(type, fn) {
    const handlers = this.listeners.get(type) ?? [];
    handlers.push(fn);
    this.listeners.set(type, handlers);
  }
  getContext() { return new Proxy({}, { get: (t, k) => (k in t ? t[k] : (() => {})), set: (t, k, v) => { t[k] = v; return true; } }); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; }
  setPointerCapture() {}
}
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    body: new FakeElement(),
    documentElement: new FakeElement(),
    querySelector: () => new FakeElement(),
    querySelectorAll: () => [],
    createElement: () => new FakeElement(),
    addEventListener() {},
  };
  globalThis.addEventListener ??= () => {};
}

const { KhaaosSim3D, DEFAULT_INPUT } = await import('../src/game3d/sim3d.js');
const { shieldStatusText, shieldExpiredStatusText } = await import('../src/game3d/hud3d.js');
const { ZU_TRAIN } = await import('../src/shared/zuTrain.js');

const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
const simSrc = readFileSync(new URL('../src/game3d/sim3d.js', import.meta.url), 'utf8');

const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...DEFAULT_INPUT, ...input }, DT);
};
// Texto do banner do escudo exatamente como updateTrainHud o compõe
// (offline: zuShieldT direto da sim; fora do anel pela posição + raio).
const shieldTxt = (sim) => {
  const p = sim.player;
  const outside = Math.hypot(p.x - sim.ring.x, p.z - sim.ring.z) > sim.ring.radius;
  return shieldStatusText({ shieldS: p.zuShieldT ?? 0, wagonOf: p.wagon ?? null, outside, wagons: ZU_TRAIN.WAGONS });
};
const portalSim = (scenarioId, seed) => new KhaaosSim3D({ seed, botCount: 0, scenarioId });

// ══════════════════════════════════════════════════════════════════════════
// 1. REPRODUÇÃO — o caminho exato do portal (sim + HUD), mundo por mundo
// ══════════════════════════════════════════════════════════════════════════

test('BUG 1 — Barburhen (portal): HUD conta 15s…1s e a sim zera o escudo em 15 s', () => {
  const sim = portalSim('Barburhen', 'BARBURHEN-ESCUDO-1S');
  sim.start('belt');
  // Portal: sem trem — é isto que deixa `info` null em updateTrainHud.
  assert.equal(sim.trainT, null, 'portal não tem trainT');
  assert.equal(sim.snapshot().train, null, 'snapshot().train é null no portal');
  assert.equal(sim.player.zuShieldT, ZU_TRAIN.GRACE_S, 'escudo nasce com 15 s no portal');
  assert.match(shieldTxt(sim), /^ESCUDO ZU 15s/, 't=0: "ESCUDO ZU 15s"');
  step(sim, 1.5);
  assert.match(shieldTxt(sim), /^ESCUDO ZU 14s/, 't=1,5 s: "ESCUDO ZU 14s" (meio do segundo)');
  step(sim, 13);
  assert.match(shieldTxt(sim), /^ESCUDO ZU 1s/, 't=14,5 s: último segundo exibe "ESCUDO ZU 1s"');
  assert.ok(sim.player.zuShieldT > 0 && sim.player.zuShieldT <= 1, 'zuShieldT em (0, 1] no último segundo');
  step(sim, 1);
  // 15,5 s: 15 − 465×(1/30) em float deixa um resíduo de ~4e-14 aos 15,0 s
  // exatos, morto no tick seguinte pelo Math.max(0, …) — o escudo expira
  // em 15 s + 1 tick, não fica preso em valor residual.
  assert.equal(sim.player.zuShieldT, 0, 't=15,5 s: mecânica expira — zuShieldT zera');
  assert.equal(shieldTxt(sim), null, 't=15,5 s: shieldStatusText retorna null (nada a exibir)');
  assert.ok(sim.player.alive, 'jogador segue vivo após o escudo expirar');
});

test('BUG 1 — Priadus (portal): mesmo caminho — escudo zera em 15 s, texto some', () => {
  const sim = portalSim('Priadus', 'PRIADUS-ESCUDO-1S');
  sim.start('belt');
  assert.equal(sim.trainT, null, 'portal não tem trainT');
  assert.match(shieldTxt(sim), /^ESCUDO ZU 15s/, 't=0: "ESCUDO ZU 15s"');
  step(sim, 16);
  assert.equal(sim.player.zuShieldT, 0, 't=16 s: zuShieldT zerado em Priadus');
  assert.equal(shieldTxt(sim), null, 'shieldStatusText null após expirar');
});

// Comboio (#472): Ckesalth NÃO é mais portal — o teste acima (portal) mudou
// para Priadus; aqui fica pinado que Ckesalth entra de comboio (trainT ativo,
// jogador a bordo, sem o escudo de 15 s do start do portal).
test('BUG 1 — Ckesalth (comboio): não é mais portal — trainT ativo, sem escudo de portal no start', () => {
  const sim = new KhaaosSim3D({ seed: 'CKESALTH-CONVOY-ESCUDO', botCount: 0, scenarioId: 'Ckesalth' });
  sim.start('belt');
  assert.notEqual(sim.trainT, null, 'comboio: relógio do transporte ativo (não é portal)');
  assert.notEqual(sim.snapshot().train, null, 'comboio: snapshot().train existe');
  assert.equal(sim.snapshot().train.mode, 'convoy', 'comboio: modo convoy');
  assert.equal(sim.player.trainOnboard, true, 'comboio: jogador a bordo');
  assert.equal(sim.player.zuShieldT, 0, 'comboio: sem escudo de portal no start (o escudo vem no pouso)');
});

test('BUG 1 — portal: escudo NÃO rearma depois de expirar (não é escudo infinito)', () => {
  const sim = portalSim('Barburhen', 'BARBURHEN-ESCUDO-SEM-REARME');
  sim.start('belt');
  step(sim, 16);
  assert.equal(sim.player.zuShieldT, 0, 'expirou aos 15 s');
  // 120 s de partida — nenhum rearme: todos os rearmes vivem em
  // #stepTrainProtocol, que só roda com trainT !== null (trem).
  for (let i = 0; i < 12; i++) {
    step(sim, 10);
    assert.equal(sim.player.zuShieldT, 0, `zuShieldT segue 0 após ${16 + (i + 1) * 10} s de partida`);
  }
});

test('BUG 1 — controle (trem): CIGKV tem trainT e snapshot().train — é por isso que lá o status some', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-ESCUDO-CONTROLE', botCount: 0, scenarioId: 'CIGKV' });
  sim.start('belt');
  assert.equal(sim.trainT, 0, 'trem: trainT nasce 0 (não null)');
  assert.notEqual(sim.snapshot().train, null, 'trem: snapshot().train existe → `info` existe em updateTrainHud');
});

// ══════════════════════════════════════════════════════════════════════════
// 2. FUNÇÕES PURAS — o "1s" é teto do último segundo; o fallback só dispara quando deve
// ══════════════════════════════════════════════════════════════════════════

test('BUG 1 — shieldStatusText: teto do último segundo é "1s" e 0 é null', () => {
  const base = { wagonOf: null, outside: false, wagons: ZU_TRAIN.WAGONS };
  assert.match(shieldStatusText({ ...base, shieldS: 15 }), /^ESCUDO ZU 15s/, '15 → 15s');
  assert.match(shieldStatusText({ ...base, shieldS: 14.2 }), /^ESCUDO ZU 15s/, 'ceil(14,2) = 15');
  assert.match(shieldStatusText({ ...base, shieldS: 0.5 }), /^ESCUDO ZU 1s/, 'ceil(0,5) = 1 — o "1s" congelado é o último segundo, não um valor preso');
  assert.match(shieldStatusText({ ...base, shieldS: 0.05 }), /^ESCUDO ZU 1s/, 'ceil(0,05) = 1');
  assert.equal(shieldStatusText({ ...base, shieldS: 0 }), null, '0 → null');
  assert.equal(shieldStatusText({ ...base, shieldS: undefined }), null, 'ausente → null');
});

test('BUG 1 — shieldExpiredStatusText: substitui o banner só quando o escudo foi exibido e a partida está viva', () => {
  const live = { shieldShown: true, ended: false, spectating: false, combatStatusSet: false };
  assert.equal(shieldExpiredStatusText(live), 'COMBATE LIVRE // RING', 'pós-escudo do portal é combate livre (nunca houve trava no portal)');
  assert.equal(shieldExpiredStatusText({ ...live, shieldShown: false }), null, 'escudo nunca exibido (lobby / late join): não toca no status');
  assert.equal(shieldExpiredStatusText({ ...live, ended: true }), null, 'partida encerrada: não sobrescreve ELIMINADO/SOBREVIVENTE');
  assert.equal(shieldExpiredStatusText({ ...live, spectating: true }), null, 'espectador: não sobrescreve ESPECTADOR');
  assert.equal(shieldExpiredStatusText({ ...live, combatStatusSet: true }), null, 'status pós-escudo já escrito: escreve uma só vez');
});

// ══════════════════════════════════════════════════════════════════════════
// 3. CONTRATO DE CÓDIGO — updateTrainHud resolve o status no portal (o fix)
// ══════════════════════════════════════════════════════════════════════════

test('BUG 1 — updateTrainHud: ramo !info resolve o pós-escudo no portal; fase portal também', () => {
  // O ramo do escudo marca que ele foi exibido; o gate `!info` (portal
  // offline — trainT null) resolve com shieldExpiredStatusText em vez de
  // retornar sem escrever nada (o retorno seco era o congelamento).
  assert.match(mainSrc, /if \(shieldTxt\) \{ this\._shieldShown = true; this\.hud\.setMatchStatus\(shieldTxt\); return; \}/, 'escudo exibido marca _shieldShown');
  assert.match(mainSrc, /if \(!info\) \{\s*\n\s*const expiredTxt = shieldExpiredStatusText\(\{ shieldShown: this\._shieldShown, ended: this\.ended, spectating: this\.spectating, combatStatusSet: this\._combatStatusSet \}\);/, '`!info` chama shieldExpiredStatusText com os guards');
  assert.match(mainSrc, /if \(info\.phase === 'portal'\) \{\s*\n\s*const expiredTxt = shieldExpiredStatusText\(/, "phase 'portal' (online) tem o mesmo fallback");
  assert.match(mainSrc, /import \{ HUD, shieldStatusText, shieldExpiredStatusText \} from '\.\/hud3d\.js';/, 'shieldExpiredStatusText importado em main3d.js');
});

test('BUG 1 — updateTrainHud: fluxo do trem intacto (grace/combate/evento/onTrainPhase)', () => {
  assert.match(mainSrc, /GRACE ZU \/\/ COMBATE EM \$\{s\}s/, 'ramo grace do trem preservado');
  assert.match(mainSrc, /info\.phase === 'combate' && !this\._combatStatusSet/, 'ramo combate do trem preservado');
  assert.match(mainSrc, /AGUARDANDO DESEMBARQUE \/\/ /, 'ramo a bordo preservado');
  assert.match(mainSrc, /#onTrainPhase\(phase\)/, 'fases embarque/em_rota/portas seguem por #onTrainPhase');
  assert.match(simSrc, /Math\.max\(0, this\.player\.zuShieldT - dt\)/, 'decaimento do escudo na sim intocado');
  assert.match(simSrc, /if \(this\.trainT !== null\) \{ this\.trainT \+= dt; this\.#stepTrainProtocol\(dt\); \}/, 'protocolo do trem segue gated por trainT !== null');
});
