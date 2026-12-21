// Task 68 — CAMADA HUMANA DE LOCOMOÇÃO (passos/corrida com aspecto natural):
// validação da matemática PURA (humanGaitPose) e da integração no
// animateHumanoid (bones fake + mixer fiel — mesma base do t64/t65).
// Contratos: contra-rotação exata, gates de locomoção/arma, postura de
// corrida, elevação sem enterrar pés, determinismo, e aplicação real nos bones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const {
  humanGaitPose, poseHumanGait, HUMAN_GAIT, animateHumanoid,
  locomotionWeights, idleHeadMotion, HUMAN_HEAD,
} = await import('../src/game3d/humanoid3d.js');

const TAU = 2 * Math.PI;
const EPS = 1e-9;

// ---- fábricas (padrão t64: THREE puro headless) ------------------------------
function node(name, parent = null) {
  const n = new THREE.Object3D();
  n.name = name;
  if (parent) parent.add(n);
  return n;
}
function fakeBody() {
  const root = node('root');
  const bones = {};
  for (const k of ['hips', 'spine1', 'spine2', 'neck', 'head', 'leftarm', 'rightarm', 'leftforearm', 'rightforearm', 'lefthand', 'righthand', 'leftleg', 'rightleg']) {
    bones[k] = node(k, root);
  }
  return { root, bones };
}
function fakeAnimatedEntry() {
  const body = fakeBody();
  const rest = {};
  for (const [k, b] of Object.entries(body.bones)) {
    rest[k] = { q: b.quaternion.clone(), p: b.position.clone() };
  }
  const mixer = {                       // clips reescrevem a pose absoluta por frame
    update() {
      for (const [k, b] of Object.entries(body.bones)) {
        b.quaternion.copy(rest[k].q);
        b.position.copy(rest[k].p);
        b.rotation.set(0, 0, 0);
      }
    },
  };
  const clip = { duration: 1 };
  const mkAction = () => ({
    clip, enabled: true, paused: true, weight: 0, time: 0,
    setEffectiveWeight(w) { this.weight = w; },
    getClip() { return clip; },
    play() {},
  });
  return {
    kind: 'humanoid', root: body.root, bones: body.bones, mixer,
    actions: { idle: mkAction(), walk: mkAction(), run: mkAction() },
    w: { idle: 1, walk: 0, run: 0 }, deadPose: false, host: null, weaponRig: null,
  };
}
// rotação Y de um bone (identity base + premultiply canônico → Euler exato)
const yawOf = (bone) => new THREE.Euler().setFromQuaternion(bone.quaternion, 'YXZ').y;

// ---- matemática PURA ----------------------------------------------------------
test('T68 · contra-rotação: ombros em oposição EXATA (1.4× a pelve)', () => {
  for (const ph of [0, .7, 1.6, 2.4, 3.1, 4.8, 5.9]) {
    const p = humanGaitPose({ phase: ph, sn: .6, t: 1, locomotion: 1 });
    assert.ok(Math.abs(p.spineYaw - (-HUMAN_GAIT.counterGain * p.hipsYaw)) < EPS,
      `fase ${ph}: spine=${p.spineYaw.toFixed(4)} hips=${p.hipsYaw.toFixed(4)}`);
  }
});
test('T68 · gates: parado (locomotion 0) zera TODOS os termos de marcha e mantém sway de idle', () => {
  const t = 2.85;                                  // sin(.55·t) ≈ 1
  const p = humanGaitPose({ phase: 1.3, sn: .6, t, locomotion: 0 });
  for (const k of ['hipsYaw', 'hipsRoll', 'hipsLift', 'spineYaw', 'runLean', 'armSwingL', 'armSwingR']) {
    assert.equal(p[k], 0, `${k} deve ser 0 parado`);
  }
  assert.ok(Math.abs(p.idleSway) > 0, `idleSway vivo (${p.idleSway.toFixed(4)})`);
  assert.ok(Math.abs(p.idleSway) <= HUMAN_GAIT.idleSwayAmp + EPS, 'sway dentro do teto');
});
test('T68 · arma soldada → balanço reduzido sincronizado (Lucas 2026-12-21, nunca zero)', () => {
  for (const ph of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
    const p = humanGaitPose({ phase: ph, sn: .6, t: 0, locomotion: 1, armed: true });
    const u = humanGaitPose({ phase: ph, sn: .6, t: 0, locomotion: 1, armed: false });
    assert.ok(Math.abs(p.armSwingL) <= Math.abs(u.armSwingL) + EPS, `armado ≤ desarmado fase ${ph}`);
    assert.ok(Math.abs(p.elbowFlexL) <= Math.abs(u.elbowFlexL) + EPS, `cotovelo armado reduzido fase ${ph}`);
  }
  const pu = humanGaitPose({ phase: Math.PI / 2, sn: .6, t: 0, locomotion: 1, armed: false });
  assert.ok(Math.abs(pu.armSwingL) > 0, 'desarmado balança');
  assert.ok(Math.abs(pu.armSwingL) <= HUMAN_GAIT.armSwingAmp * (1 + HUMAN_GAIT.varyAmp * 0) + EPS,
    'swing dentro do teto (swing não tem vary)');
});
test('T68 · braços desarmados ganham flexão/atraso sutil nas mãos; repouso e arma ficam estáveis', () => {
  const moving = humanGaitPose({ phase: .9, sn: .8, t: 0, locomotion: 1, armed: false });
  const idle = humanGaitPose({ phase: .9, sn: 0, t: 0, locomotion: 0, armed: false });
  assert.ok(moving.elbowFlexL > 0 && moving.elbowFlexR > 0);
  assert.ok(Math.abs(moving.wristLagL) > 0 && Math.abs(moving.wristLagR) > 0);
  assert.equal(idle.elbowFlexL, 0);
  assert.equal(idle.wristLagR, 0);
});
test('T68 · postura de corrida: só no regime de corrida (sn>.75) e com locomoção real', () => {
  const walk = humanGaitPose({ phase: 1, sn: .6, t: 0, locomotion: 1 });
  assert.equal(walk.runLean, 0, 'andar não inclina de cruzeiro');
  const run = humanGaitPose({ phase: 1, sn: 1.2, t: 0, locomotion: 1 });
  assert.ok(run.runLean > 0, `corrida inclina (${run.runLean.toFixed(3)})`);
  assert.ok(run.runLean <= HUMAN_GAIT.runLeanAmp + EPS, 'dentro do teto');
  assert.ok(run.runHeadComp < 0, 'cabeça compensa (olhar nível)');
  const parado = humanGaitPose({ phase: 1, sn: 1.2, t: 0, locomotion: 0 });
  assert.equal(parado.runLean, 0, 'sem locomoção não há postura de corrida');
});
test('T68 · elevação da pelve NUNCA desce abaixo do bind (pés não enterram)', () => {
  let max = -1, atZero = -1, atStrike = 1;
  for (let i = 0; i < 48; i++) {
    const p = humanGaitPose({ phase: (i / 48) * TAU, sn: 1.2, t: 0, locomotion: 1 });
    assert.ok(p.hipsLift >= -EPS, `fase ${(i / 48) * TAU .toFixed(2)}: lift=${p.hipsLift.toFixed(4)} ≥ 0`);
    max = Math.max(max, p.hipsLift);
    atZero = Math.max(atZero, i === 0 ? p.hipsLift : -1);
    atStrike = Math.min(atStrike, Math.abs(i === 12 ? p.hipsLift : 1));   // fase π/4·... π/2 = 12/48·TAU
  }
  assert.ok(atZero > 0, 'máximo no meio-de-apoio (fase 0)');
  assert.equal(atStrike, 0, 'zero no contato de calcanhar (fase π/2)');
  assert.ok(max <= HUMAN_GAIT.hipsLiftAmp + HUMAN_GAIT.hipsLiftRun + EPS, 'dentro do teto');
});
test('T68 · determinismo: mesmas entradas → mesma pose (zero Math.random)', () => {
  const a = humanGaitPose({ phase: 2.3, sn: .8, t: 4.2, locomotion: .7 });
  const b = humanGaitPose({ phase: 2.3, sn: .8, t: 4.2, locomotion: .7 });
  assert.deepEqual(b, a);
});
test('T68 · amplitude escala linearmente com o peso de locomoção (blend suave)', () => {
  const p1 = humanGaitPose({ phase: .9, sn: .6, t: 0, locomotion: 1 });
  const p5 = humanGaitPose({ phase: .9, sn: .6, t: 0, locomotion: .5 });
  assert.ok(Math.abs(p5.hipsYaw - p1.hipsYaw * .5) < EPS, 'hips ∝ loc');
  assert.ok(Math.abs(p5.spineYaw - p1.spineYaw * .5) < EPS, 'ombros ∝ loc');
});

test('blend idle→movimento converge igual após o mesmo tempo a 30, 60 e 120 FPS', () => {
  const duration = .2;
  const weightsAtFps = (fps) => {
    const e = fakeAnimatedEntry();
    const frames = Math.round(duration * fps);
    for (let i = 0; i < frames; i++) {
      animateHumanoid(e, { t: i / fps, speedNorm: .6, phase: .9, dt: 1 / fps });
    }
    return e.w;
  };
  const w30 = weightsAtFps(30);
  const w60 = weightsAtFps(60);
  const w120 = weightsAtFps(120);
  for (const key of ['idle', 'walk', 'run']) {
    assert.ok(Math.abs(w30[key] - w60[key]) < 1e-12, `${key}: 30 FPS ≈ 60 FPS`);
    assert.ok(Math.abs(w120[key] - w60[key]) < 1e-12, `${key}: 120 FPS ≈ 60 FPS`);
  }
  assert.ok(w60.walk > .98, 'transição mantém resposta suave e converge ao andar');
});
test('aceleração/frenagem e pesos de locomoção são suaves e equivalentes em 30/60/120 FPS', () => {
  const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  const trace = (fps, duration) => {
    const e = fakeAnimatedEntry();
    const frames = Math.round(duration * fps);
    for (let i = 0; i < frames; i++) {
      const t = (i + 1) / fps;
      const sn = t <= .5 ? 1.2 * smooth(t / .5) : 1.2 * (1 - smooth((t - .5) / .5));
      animateHumanoid(e, { t, speedNorm: sn, dt: 1 / fps });
    }
    return { ...e.w };
  };
  for (const duration of [.5, 1]) {
    const a = trace(30, duration), b = trace(60, duration), c = trace(120, duration);
    for (const key of ['idle', 'walk', 'run']) {
      // O alvo smoothstep é avaliado uma vez por frame; tolera-se até 2 p.p.
      // de erro de amostragem sob curva variável (alvo constante segue exato).
      assert.ok(Math.abs(a[key] - b[key]) < .02, `${key}: acel/freio 30≈60 FPS`);
      assert.ok(Math.abs(c[key] - b[key]) < .02, `${key}: acel/freio 120≈60 FPS`);
    }
  }
  const before = locomotionWeights(.3 - 1e-4);
  const at = locomotionWeights(.3);
  const after = locomotionWeights(.3 + 1e-4);
  assert.ok(Math.abs(before.idle - after.idle) < .001, 'idle sem quina no limiar');
  assert.ok(Math.abs(at.walk - 1) < EPS, 'walk cobre a saída do idle');
});
test('micro-look é determinístico, limitado e suave entre amostras próximas', () => {
  const a = idleHeadMotion(4.2, 'bot-07');
  assert.deepEqual(idleHeadMotion(4.2, 'bot-07'), a);
  assert.notDeepEqual(idleHeadMotion(4.2, 'bot-08'), a, 'fase varia por ator');
  const b = idleHeadMotion(4.2 + 1 / 120, 'bot-07');
  assert.ok(Math.abs(a.yaw) <= HUMAN_HEAD.idleYawAmp + EPS);
  assert.ok(Math.abs(a.pitch) <= HUMAN_HEAD.idlePitchAmp + EPS);
  assert.ok(Math.abs(a.roll) <= HUMAN_HEAD.idleRollAmp + EPS);
  assert.ok(Math.abs(a.yaw - b.yaw) < .003, 'sem salto no micro-look');
});
test('idle corporal ganha fase estável por ator sem alterar os sinais de marcha', () => {
  const input = { phase: 1.7, sn: .7, t: 2.85, locomotion: 0 };
  const a = humanGaitPose({ ...input, idlePhase: 0 });
  const b = humanGaitPose({ ...input, idlePhase: Math.PI / 2 });
  assert.notEqual(a.idleSway, b.idleSway, 'o sway do tronco varia por ator');
  assert.notEqual(a.idleHips, b.idleHips, 'o quadril também recebe fase individual');
  assert.ok(Math.abs(a.idleSway) <= HUMAN_GAIT.idleSwayAmp + EPS);
  assert.ok(Math.abs(b.idleHips) <= HUMAN_GAIT.idleHipsAmp + EPS);

  const walkA = humanGaitPose({ ...input, locomotion: .8, idlePhase: 0 });
  const walkB = humanGaitPose({ ...input, locomotion: .8, idlePhase: Math.PI / 2 });
  for (const key of Object.keys(walkA).filter((name) => name !== 'idleSway' && name !== 'idleHips')) {
    assert.equal(walkA[key], walkB[key], `${key}: fase de idle não altera a passada`);
  }
  assert.ok(Math.abs(walkA.idleSway) <= HUMAN_GAIT.idleSwayAmp * .2 + EPS, 'sway residual segue o fade de idle');
  assert.ok(Math.abs(walkA.idleHips) <= HUMAN_GAIT.idleHipsAmp * .2 + EPS, 'quadril residual segue o fade de idle');
});
test('animateHumanoid diferencia corpos em idle por actorSeed e reutiliza a fase enquanto o seed não muda', () => {
  const poseAt = (seed) => {
    const e = fakeAnimatedEntry();
    animateHumanoid(e, { t: 2.85, actorSeed: seed, dt: 0 });
    return {
      entry: e,
      sway: new THREE.Euler().setFromQuaternion(e.bones.spine2.quaternion, 'YXZ').z,
      hips: new THREE.Euler().setFromQuaternion(e.bones.hips.quaternion, 'YXZ').z,
      phase: e.extras.idlePhase,
    };
  };
  const a = poseAt('bot-07');
  const repeat = poseAt('bot-07');
  const b = poseAt('bot-08');
  assert.equal(a.sway, repeat.sway, 'mesmo seed/timestamp → mesma pose');
  assert.equal(a.hips, repeat.hips);
  assert.equal(a.phase, repeat.phase);
  assert.notEqual(a.phase, b.phase, 'IDs diferentes recebem fases estáveis diferentes');
  assert.notEqual(a.sway, b.sway, 'troncos não balançam em sincronia');
  assert.notEqual(a.hips, b.hips, 'quadris não transferem peso em sincronia');

  const phase = a.entry.extras.idlePhase;
  animateHumanoid(a.entry, { t: 2.85 + 1 / 60, actorSeed: 'bot-07', dt: 1 / 60 });
  assert.equal(a.entry.extras.idlePhase, phase, 'não recalcula o hash a cada frame');
  animateHumanoid(a.entry, { t: 2.9, actorSeed: 'bot-09', dt: 1 / 60 });
  assert.notEqual(a.entry.extras.idlePhase, phase, 'troca de identidade atualiza a fase');
});
test('rotação de cabeça acompanha yaw com a mesma resposta temporal em 30/60/120 FPS', () => {
  const yawAfter = (fps) => {
    const e = fakeAnimatedEntry();
    for (let i = 0; i < .2 * fps; i++) {
      animateHumanoid(e, { t: (i + 1) / fps, yaw: .65, actorSeed: 'player', dt: 1 / fps });
    }
    return yawOf(e.bones.neck) + yawOf(e.bones.head);
  };
  const y30 = yawAfter(30), y60 = yawAfter(60), y120 = yawAfter(120);
  assert.ok(Math.abs(y30 - y60) < 1e-10);
  assert.ok(Math.abs(y120 - y60) < 1e-10);
  assert.ok(y60 > 0 && y60 < .65, 'seguimento suavizado, sem snap');
});

// ---- integração no animateHumanoid (bones fake) -------------------------------
test('T68 · integração: andando, pelve gira e OMBROS CONTRA-RODAM nos bones reais', () => {
  const e = fakeAnimatedEntry();
  animateHumanoid(e, { t: 0, speedNorm: .6, phase: .9, dt: 1 / 60 });  // w.walk ≈ 1
  const hips = yawOf(e.bones.hips);
  const spine = yawOf(e.bones.spine1);
  assert.ok(Math.abs(hips) > 0, `pelve girou (y=${hips.toFixed(4)})`);
  assert.ok(Math.abs(spine) > 0, `ombros giraram (y=${spine.toFixed(4)})`);
  assert.ok(hips * spine < 0, `sinais OPOSTOS (hips=${hips.toFixed(4)} spine=${spine.toFixed(4)})`);
  const exp = humanGaitPose({ phase: .9, sn: .6, t: 0,
    locomotion: e.w.walk + e.w.run, armed: false });  // pesos BLENDED pós-chamada (EWMA α=.3)
  // referência: MESMA composição do aplicador (premultiply y depois z)
  const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), exp.hipsYaw);
  const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), exp.hipsRoll);
  const qRef = qZ.multiply(qY);
  assert.ok(qRef.angleTo(e.bones.hips.quaternion) < 1e-6, 'pelve = composição exata da matemática pura');
});
test('T68 · integração: parado, sem rotação de pelve mas COM transferência de peso', () => {
  const e = fakeAnimatedEntry();
  const t = 2.85;
  animateHumanoid(e, { t, speedNorm: 0, dt: 1 / 60 });
  assert.equal(yawOf(e.bones.hips), 0, 'pelve sem yaw no idle');
  const spine2 = new THREE.Euler().setFromQuaternion(e.bones.spine2.quaternion, 'YXZ').z;
  assert.ok(Math.abs(spine2 - humanGaitPose({ phase: 0, sn: 0, t, locomotion: 0 }).idleSway) < 1e-6,
    `sway de idle aplicado (z=${spine2.toFixed(4)})`);
});
test('T68 · integração: agachado a camada pula (poseCrouch comanda o quadril)', () => {
  const e = fakeAnimatedEntry();
  animateHumanoid(e, { t: 0, speedNorm: .6, phase: .9, crouch: true, dt: 1 / 60 });
  assert.equal(yawOf(e.bones.hips), 0, 'sem yaw de camada humana agachado');
  assert.ok(e.bones.hips.position.y < 0, 'crouch desce o quadril (contrato próprio)');
});
test('T68 · integração: arma soldada recebe swing reduzido nos braços', () => {
  const e = fakeAnimatedEntry();
  const q0 = e.bones.leftarm.quaternion.clone();
  animateHumanoid(e, { t: 0, speedNorm: .6, phase: .9, armed: true, dt: 1 / 60 });
  assert.ok(q0.angleTo(e.bones.leftarm.quaternion) > 1e-4, 'braço esquerdo balança armado (Lucas 2026-12-21)');
});
