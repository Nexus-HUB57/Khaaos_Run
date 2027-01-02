// Khaaos Run — guarda da entrada live action (Lucas, 2026-12-19).
//
// Decisão: bonecos amadores do Zu fora da vitrine de entrada; cena
// padrão em live action por mundo, sem o jogador em cena, repetida a
// cada ingresso. Primeira cena: CIGKV (cartão de visita). Evento do Zu
// e transporte por mundo não mudam; a cena nunca bloqueia a partida.
//
// Contrato guardado aqui:
//  1. Manifesto das 5 cenas existe; CIGKV e Arukheea (filme 15 s
//     aprovado por Lucas em 2026-12-27) estão habilitados; os demais
//     mundos nascem um a um, sem placeholder amador.
//  2. Vídeo do CIGKV aprovado por Lucas (2026-12-19) pousa no repo com
//     poster e teto de tamanho G100; mundo sem asset aprovado NÃO
//     carrega vídeo — fallback é cartão + Voz do Caos, nunca boneco.
//  3. Primeira entrada assiste inteira; repetida pode pular após 2 s.
//  4. Módulo registrado no chunk leve game-bootstrap e ligado no
//     startMatch do main3d (sem ciclo de packs novo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LIVE_ACTION_SCENES, LIVE_ACTION_SEEN_KEY,
  liveActionSceneFor, liveActionSkipAfterMs, shouldShowLiveAction, showLiveActionEntry,
} from '../src/game3d/liveActionEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const main3d = readFileSync(resolve(here, '../src/game3d/main3d.js'), 'utf8');
const chunks = JSON.parse(readFileSync(resolve(here, '../vite.game-chunks.json'), 'utf8'));
const doc = readFileSync(resolve(here, '../../Docs/Entrada_Live_Action_CIGKV.md'), 'utf8');

function fakeElement(tag = 'div') {
  return {
    tag, children: [], listeners: {}, dataset: {}, textContent: '', className: '', id: '', hidden: false,
    appendChild(kid) { this.children.push(kid); return kid; },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    dispatch(type) { for (const fn of [...(this.listeners[type] ?? [])]) fn({ type }); },
    setAttribute() {},
    remove() { this.removed = true; },
  };
}
function fakeDocument() {
  const body = fakeElement('body');
  const head = fakeElement('head');
  return {
    body, head,
    createElement: (tag) => fakeElement(tag),
    querySelector: () => null,
  };
}
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map };
}

test('live action: manifesto dos 5 mundos, CIGKV e Arukheea habilitados', () => {
  assert.deepEqual(Object.keys(LIVE_ACTION_SCENES), ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']);
  assert.equal(liveActionSceneFor('CIGKV').enabled, true);
  assert.equal(liveActionSceneFor('Arukheea').enabled, true);
  assert.equal(liveActionSceneFor('Arukheea').videoApproved, true);
  for (const world of ['Barburhen', 'Priadus', 'Ckesalth']) {
    assert.equal(liveActionSceneFor(world).enabled, false, world);
    assert.equal(shouldShowLiveAction({ scenarioId: world }), false, world);
  }
  assert.equal(shouldShowLiveAction({ scenarioId: 'CIGKV' }), true);
  assert.equal(shouldShowLiveAction({ scenarioId: 'Arukheea' }), true);
  assert.equal(shouldShowLiveAction({ scenarioId: 'Arukheea', search: '?liveaction=off' }), false);
  assert.equal(shouldShowLiveAction({ scenarioId: 'CIGKV', search: '?liveaction=off' }), false);
  assert.equal(shouldShowLiveAction({ scenarioId: 'Narnia' }), false);
});

test('live action: vídeo CIGKV aprovado pousa no repo e carrega no player', () => {
  const scene = liveActionSceneFor('CIGKV');
  assert.equal(scene.videoApproved, true);
  const mp4 = statSync(resolve(here, '../public/assets/video/cigkv-entry-live-action.mp4'));
  const poster = statSync(resolve(here, '../public/assets/video/cigkv-entry-poster.jpg'));
  assert.ok(mp4.size > 100000 && mp4.size <= 2 * 1024 * 1024, `mp4 ${mp4.size} bytes dentro do teto G100`);
  assert.ok(poster.size > 1000 && poster.size <= 256 * 1024, `poster ${poster.size} bytes`);
  assert.match(scene.posterSrc, /cigkv-entry-poster\.jpg$/);
  assert.match(scene.videoSrc, /cigkv-entry-live-action\.mp4$/);
  assert.match(scene.voiceSrc, /marshal-official-en\.mp3$/);

  const timers = [];
  const handle = showLiveActionEntry({
    scenarioId: 'CIGKV',
    doc: fakeDocument(),
    storage: fakeStorage(),
    location: { search: '' },
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {},
    AudioCtor: class { play() { return Promise.resolve(); } pause() {} },
  });
  assert.ok(handle);
  assert.equal(handle.root.dataset.mode, 'video');
  const video = handle.root.children.find((c) => c.tag === 'video');
  assert.ok(video, 'player carrega o vídeo aprovado');
  assert.match(video.src, /cigkv-entry-live-action\.mp4$/);
  assert.equal(video.muted, true);
  assert.equal(video.playsInline, true);
  assert.equal(handle.root.children.some((c) => c.tag === 'h1' && c.textContent === 'CIGKV'), true);
  handle.close();
  assert.equal(handle.root.removed, true);
});

test('live action CIGKV: entrada completa de 15 s, sem pular antes do fim (Lucas 2026-12-30)', () => {
  const scene = liveActionSceneFor('CIGKV');
  assert.equal(scene.durationMs, 15000);
  assert.equal(liveActionSkipAfterMs(scene, 0), scene.durationMs);
  assert.equal(liveActionSkipAfterMs(scene, 1), scene.durationMs);

  const storage = fakeStorage({ [LIVE_ACTION_SEEN_KEY]: JSON.stringify({ CIGKV: 1 }) });
  const timers = [];
  const handle = showLiveActionEntry({
    scenarioId: 'CIGKV',
    doc: fakeDocument(),
    storage,
    location: { search: '' },
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {},
    AudioCtor: null,
  });
  const skip = handle.root.children.find((c) => c.tag === 'button');
  assert.equal(skip.hidden, true);
  assert.equal(timers.some((t) => t.ms === 2000), false, 'sem skip aos 2 s: cena completa');
  timers.find((t) => t.ms === 15000).fn();
  assert.equal(handle.root.removed, true);
  assert.equal(JSON.parse(storage.map.get(LIVE_ACTION_SEEN_KEY)).CIGKV, 2);
});

test('live action: chunk leve registrado, ligado no startMatch, spec em inteiro teor', () => {
  assert.equal(chunks['liveActionEntry3d.js'], 'game-bootstrap');
  assert.match(main3d, /showLiveActionEntry\(\{ scenarioId: this\.scenario\?\.id, onDone:/);
  assert.match(doc, /sem o jogador/i);
  assert.match(doc, /CIGKV \(cartão de visita\)/);
  assert.match(doc, /videoApproved/);
  assert.match(doc, /acidente do Zu/i);
  assert.match(doc, /Zheers desembarcam\/saltam/i);
  assert.equal(liveActionSceneFor('CIGKV').durationMs, 15000);
});

test('live action preview: Barburhen/Priadus/Ckesalth só com flag, assets no teto, seen intacto', () => {
  for (const world of ['Barburhen', 'Priadus', 'Ckesalth']) {
    const scene = liveActionSceneFor(world);
    assert.equal(scene.enabled, false, world);
    assert.equal(scene.videoApproved, false, world);
    assert.equal(scene.preview, true, world);
    assert.equal(scene.durationMs, 15000, world);
    assert.equal(scene.audioInVideo, true, world);
    assert.equal(shouldShowLiveAction({ scenarioId: world }), false, `${world} sem flag nao mostra`);
    assert.equal(shouldShowLiveAction({ scenarioId: world, search: '?liveaction=preview' }), true, world);
    assert.equal(shouldShowLiveAction({ scenarioId: world, search: '?liveaction=off' }), false, world);
    const w = world.toLowerCase();
    for (const suffix of ['', '-portrait', '-low']) {
      const mp4 = statSync(resolve(here, `../public/assets/video/${w}-entry-live-action${suffix}.mp4`));
      assert.ok(mp4.size > 100000 && mp4.size <= 2 * 1024 * 1024, `${world}${suffix} ${mp4.size}`);
    }
    const poster = statSync(resolve(here, `../public/assets/video/${w}-entry-poster.jpg`));
    assert.ok(poster.size > 1000 && poster.size <= 256 * 1024, `${world} poster`);
  }
  const storage = fakeStorage();
  const timers = [];
  const handle = showLiveActionEntry({
    scenarioId: 'Barburhen', doc: fakeDocument(), storage,
    location: { search: '?scenario=Barburhen&liveaction=preview' },
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {}, AudioCtor: null,
    viewport: { width: 400, height: 800 },
  });
  assert.ok(handle);
  assert.equal(handle.root.dataset.preview, '1');
  assert.equal(handle.rendition.id, 'portrait');
  const video = handle.root.children.find((c) => c.tag === 'video');
  assert.match(video.src, /barburhen-entry-live-action-portrait\.mp4$/);
  assert.equal(video.muted, false);
  handle.close();
  assert.equal(storage.map.has(LIVE_ACTION_SEEN_KEY), false, 'preview nao queima seen');
});
