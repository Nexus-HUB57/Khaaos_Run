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
// tocar na mecânica do trem.
//
// Decisão do Lucas (2026-12-09, PR #473): trem em Barburhen e Priadus
// (Ckesalth/Arukheea ficam no comboio da #472) — o modo portal sai.
// Barburhen e Priadus embarcam no Zu como o CIGKV, então a
// seção 1 abaixo virou o equivalente de TREM: o escudo nasce zerado no
// embarque, entra em vigor no pouso (15 s), conta 15s…1s, RENOVA por 15 s
// no desbloqueio de combate (31 s, #465) e só então expira de vez — o
// "1s" nunca congela, porque no trem `info` existe e o fluxo sobrescreve
// o status. As seções 2 e 3 seguem fixando o fix da #470 em hud3d.js e
// main3d.js (os ramos de fallback do portal continuam no código como
// default defensivo).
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
const trainSim = (scenarioId, seed) => new KhaaosSim3D({ seed, botCount: 0, scenarioId });

// ══════════════════════════════════════════════════════════════════════════
// 1. REPRODUÇÃO (trem) — o caminho exato do trem (sim + HUD), mundo por mundo
// ══════════════════════════════════════════════════════════════════════════

test('BUG 1 — Barburhen (trem): embarque sem escudo, pouso com 15 s, contagem 15s…1s, renovação no desbloqueio', () => {
  const sim = trainSim('Barburhen', 'BARBURHEN-ESCUDO-1S');
  sim.start('belt');
  // Trem (decisão 09-12): há trem desde o start — é isto que deixa `info`
  // não-nulo em updateTrainHud (o fall-through do portal não existe aqui).
  assert.equal(sim.trainT, 0, 'trem: trainT nasce 0 (não null)');
  assert.notEqual(sim.snapshot().train, null, 'trem: snapshot().train existe → `info` existe em updateTrainHud');
  assert.equal(sim.player.zuShieldT, 0, 't=0: escudo zerado no embarque (só entra em vigor no pouso)');
  assert.equal(shieldTxt(sim), null, 't=0: nada a exibir a bordo');
  // Desembarque do vagão 0 (chegada aos 16 s — passo com 0,1 s de margem:
  // 480 ticks de 1/30 somam 15,999999999999954 < 16 em float, e o
  // desembarque só dispara com trainT ≥ 16): o jogador pousa com o
  // escudo de pouso de 15 s — a mesma mecânica que o portal tinha no start.
  step(sim, 16.1);
  assert.equal(sim.player.trainOnboard, false, 't=16,1 s: jogador desembarcou do vagão 0');
  assert.ok(sim.player.zuShieldT > 14 && sim.player.zuShieldT <= 15, 't=16,1 s: escudo de pouso de 15 s');
  assert.match(shieldTxt(sim), /^ESCUDO ZU 15s/, 't=16,1 s: "ESCUDO ZU 15s"');
  // Contagem regressiva do pouso: aos 30,1 s o último segundo exibe "1s".
  step(sim, 14);
  assert.match(shieldTxt(sim), /^ESCUDO ZU 1s/, 't=30,1 s: último segundo exibe "ESCUDO ZU 1s"');
  assert.ok(sim.player.zuShieldT > 0 && sim.player.zuShieldT <= 1, 'zuShieldT em (0, 1] no último segundo');
  assert.ok(sim.player.alive, 'jogador segue vivo no fim do escudo de pouso');
  // Desbloqueio de combate (31,1 s): o escudo RENOVA por 15 s (#465) — o
  // "1s" nunca congela: a contagem recomeça em 15 s em vez de travar.
  step(sim, 1);
  assert.ok(sim.player.zuShieldT > 14, 't=31,1 s: escudo renovado no desbloqueio');
  assert.match(shieldTxt(sim), /^ESCUDO ZU 15s/, 't=31,1 s: contagem recomeça em "ESCUDO ZU 15s"');
  // Expiração definitiva: 15,5 s depois do desbloqueio o escudo zera e o
  // texto some (shieldStatusText retorna null — nada a exibir).
  step(sim, 15.5);
  assert.equal(sim.player.zuShieldT, 0, 't=46,6 s: escudo expira — zuShieldT zera');
  assert.equal(shieldTxt(sim), null, 't=46,6 s: shieldStatusText retorna null (nada a exibir)');
});

test('BUG 1 — Priadus (trem): mesmo caminho — pouso com 15 s, renovação e expiração', () => {
  const sim = trainSim('Priadus', 'PRIADUS-ESCUDO-1S');
  sim.start('belt');
  assert.equal(sim.trainT, 0, 'trem: trainT nasce 0 (não null)');
  assert.equal(shieldTxt(sim), null, 't=0: nada a exibir a bordo');
  step(sim, 16.1);
  assert.equal(sim.player.trainOnboard, false, 't=16,1 s: jogador desembarcou do vagão 0');
  assert.match(shieldTxt(sim), /^ESCUDO ZU 15s/, 't=16,1 s: "ESCUDO ZU 15s" no pouso');
  step(sim, 30.5); // t=46,6 s: renovação aos 31 s + 15,5 s de decaimento
  assert.equal(sim.player.zuShieldT, 0, 't=46,6 s: zuShieldT zerado em Priadus');
  assert.equal(shieldTxt(sim), null, 'shieldStatusText null após expirar');
});

test('BUG 1 — trem: escudo NÃO rearma depois da expiração definitiva (não é escudo infinito)', () => {
  const sim = trainSim('Barburhen', 'BARBURHEN-ESCUDO-SEM-REARME');
  sim.start('belt');
  step(sim, 46.5);
  assert.equal(sim.player.zuShieldT, 0, 'expirou aos 46,5 s (pouso + renovação do desbloqueio)');
  // 120 s de partida — nenhum rearme: o único rearme do trem vive no
  // desbloqueio de combate (31 s); depois dele, nada rearma o escudo.
  for (let i = 0; i < 12; i++) {
    step(sim, 10);
    assert.equal(sim.player.zuShieldT, 0, `zuShieldT segue 0 após ${46.5 + (i + 1) * 10} s de partida`);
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
  // Lucas 2026-12-26: protocolo 15 s em todos os mundos renomeia o
  // ramo grace (era "GRACE ZU // COMBATE EM ${s}s") — contagem do
  // Ring preservada, sem ataque nem ser atacado.
  assert.match(mainSrc, /PROTOCOLO 15S SEM ATAQUE \/\/ RING EM \$\{s\}s/, 'ramo grace do trem preservado (protocolo 15 s)');
  assert.match(mainSrc, /info\.phase === 'combate' && !this\._combatStatusSet/, 'ramo combate do trem preservado');
  assert.match(mainSrc, /AGUARDANDO DESEMBARQUE \/\/ /, 'ramo a bordo preservado');
  assert.match(mainSrc, /#onTrainPhase\(phase\)/, 'fases embarque/em_rota/portas seguem por #onTrainPhase');
  assert.match(simSrc, /Math\.max\(0, this\.player\.zuShieldT - dt\)/, 'decaimento do escudo na sim intocado');
  assert.match(simSrc, /if \(this\.trainT !== null\) \{ this\.trainT \+= dt; this\.#stepTrainProtocol\(dt\); \}/, 'protocolo do trem segue gated por trainT !== null');
});
