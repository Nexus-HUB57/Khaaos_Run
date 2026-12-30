// Khaaos Run — guarda do pipeline Rota D (vídeo/áudio Arukheea 15 s).
//
// Escopo: codificação retrato/paisagem/fraca, legendas, mix, cache,
// rede fraca e reprodução/skip no player. NÃO toca cena, protocolo
// 15 s nem fila. Master aprovado por Lucas em 2026-12-27
// ("Extraordinário") integrado sem upscale, com dispensa nomeada
// do portão Full HD só em Arukheea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LIVE_ACTION_PIPELINE, liveActionCacheKey, liveActionCaptionAt,
  liveActionMixGainsAt, liveActionNetworkTier, liveActionSceneFor,
  selectLiveActionRendition, showLiveActionEntry,
} from '../src/game3d/liveActionEntry3d.js';
import {
  AUDIO_PROFILE, ENCODE_PROFILES, buildEncodePlan, validateCaptions, validateMasterQuality,
} from '../scripts/encode-live-action.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const arukheea = liveActionSceneFor('Arukheea');

function fakeElement(tag = 'div') {
  return {
    tag, children: [], listeners: {}, dataset: {}, textContent: '',
    className: '', id: '', hidden: false, currentTime: 0,
    appendChild(kid) { this.children.push(kid); return kid; },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    dispatch(type, event = {}) { for (const fn of [...(this.listeners[type] ?? [])]) fn({ type, ...event }); },
    setAttribute() {},
    remove() { this.removed = true; },
    pause() { this.paused = true; },
    load() { this.loaded = true; },
    play() { return Promise.resolve(); },
  };
}
function fakeDocument() {
  return {
    body: fakeElement('body'), head: fakeElement('head'),
    createElement: (tag) => fakeElement(tag),
    querySelector: () => null,
  };
}
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map };
}
const approvedArukheea = arukheea;
function showApproved(overrides = {}) {
  const timers = [];
  const handle = showLiveActionEntry({
    scenarioId: 'Arukheea',
    doc: fakeDocument(),
    storage: fakeStorage(),
    location: { search: '' },
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {},
    AudioCtor: class { play() { return Promise.resolve(); } pause() {} },
    viewport: { width: 800, height: 360 },
    connection: { effectiveType: '4g', downlink: 10 },
    cachesLike: null,
    fetchFn: null,
    ...overrides,
  });
  return { handle, timers };
}

test('pipeline: Arukheea 15s aprovada, renditions reais e legenda', () => {
  assert.equal(arukheea.durationMs, 15000);
  assert.equal(arukheea.enabled, true, 'master aprovado por Lucas habilita');
  assert.equal(arukheea.videoApproved, true);
  assert.equal(arukheea.specOnly, false);
  assert.match(arukheea.masterWaiver, /no-upscale/);
  for (const src of [...Object.values(arukheea.renditions), arukheea.posterSrc]) {
    const file = resolve(here, '../public', src);
    assert.ok(existsSync(file) && statSync(file).size > 10000, `asset real no repo: ${src}`);
  }
  assert.match(arukheea.renditions.landscape, /arukheea-entry-live-action\.mp4$/);
  assert.match(arukheea.renditions.portrait, /-portrait\.mp4$/);
  assert.match(arukheea.renditions.low, /-low\.mp4$/);
  assert.match(arukheea.captionsSrc, /arukheea-entry-captions\.pt-BR\.vtt$/);
  const vtt = readFileSync(resolve(here, '../public/assets/video/arukheea-entry-captions.pt-BR.vtt'), 'utf8');
  const { cues, errors } = validateCaptions(vtt, 15);
  assert.deepEqual(errors, []);
  assert.equal(cues, 4);
  assert.match(vtt, /Go! Go! Go\.\.\. Run!/);
});

test('pipeline: rede fraca manda na rendition, orientação manda no resto', () => {
  assert.equal(liveActionNetworkTier({ saveData: true }), 'fraca');
  assert.equal(liveActionNetworkTier({ effectiveType: '2g' }), 'fraca');
  assert.equal(liveActionNetworkTier({ effectiveType: '4g', downlink: 0.5 }), 'fraca');
  assert.equal(liveActionNetworkTier({ effectiveType: '3g', downlink: 1.5 }), 'media');
  assert.equal(liveActionNetworkTier({ effectiveType: '4g', downlink: 10 }), 'boa');
  assert.equal(liveActionNetworkTier({}), 'boa');

  const portrait = selectLiveActionRendition(arukheea, { width: 360, height: 800, connection: { effectiveType: '4g' } });
  assert.equal(portrait.id, 'portrait');
  const landscape = selectLiveActionRendition(arukheea, { width: 800, height: 360, connection: { effectiveType: '4g' } });
  assert.equal(landscape.id, 'landscape');
  const weakPortrait = selectLiveActionRendition(arukheea, { width: 360, height: 800, connection: { effectiveType: '2g' } });
  assert.equal(weakPortrait.id, 'low', 'rede fraca vence a orientação');
  assert.equal(weakPortrait.tier, 'fraca');
});

test('pipeline: legendas e mix alinhados aos beats, comando com duck', () => {
  assert.equal(liveActionCaptionAt(arukheea, 4000).text, '[gritos de guerra entre os barcos]');
  assert.equal(liveActionCaptionAt(arukheea, 11500).text, 'Go! Go! Go... Run!');
  assert.equal(liveActionCaptionAt(arukheea, 14000).text, '[o som corta — algo errado]');
  assert.equal(liveActionCaptionAt(arukheea, 1000), null);

  const normal = liveActionMixGainsAt(arukheea, 4000);
  assert.equal(normal.ambience, LIVE_ACTION_PIPELINE.mix.ambience);
  const command = liveActionMixGainsAt(arukheea, 11500);
  assert.equal(command.command, 1.0);
  assert.ok(command.ambience < normal.ambience, 'ambiência duckada sob o comando');
  assert.ok(command.music < normal.music, 'música duckada sob o comando');
  const wrong = liveActionMixGainsAt(arukheea, 14000);
  assert.equal(wrong.music, 0, 'corte de som do algo errado');
  assert.equal(wrong.wave, 0);
  assert.ok(wrong.ambience < command.ambience);
});

test('pipeline: plano de codificação G100 (retrato/paisagem/fraca, faststart)', () => {
  assert.deepEqual(
    Object.values(ENCODE_PROFILES).map((p) => `${p.width}x${p.height}`),
    ['960x540', '540x960', '640x360'],
  );
  const plan = buildEncodePlan({ master: 'master.mov', outDir: 'out' });
  assert.equal(plan.outputs.length, 3);
  for (const output of plan.outputs) {
    const args = output.args.join(' ');
    assert.match(args, /libx264/);
    assert.match(args, /-profile:v high -level 4\.0/);
    assert.match(args, /\+faststart/, 'moov na frente pra rede fraca');
    assert.match(args, /loudnorm=I=-16:TP=-1\.5/);
    assert.match(args, new RegExp(`-maxrate ${output.profile.maxrateK}k`));
    assert.match(args, /fps=30/);
  }
  const portrait = plan.outputs.find((o) => o.id === 'portrait');
  assert.match(portrait.args.join(' '), /crop=540:960/);
  assert.match(plan.poster.file, /arukheea-entry-poster\.jpg$/);

  const stems = buildEncodePlan({
    master: 'master.mov', outDir: 'out',
    stems: { ambience: 'amb.wav', command: 'cmd.wav', music: 'mus.wav' },
  });
  assert.match(stems.outputs[0].args.join(' '), /sidechaincompress/);
  assert.equal(AUDIO_PROFILE.bitrateK, 96);

  assert.match(plan.outputs[0].args.join(' '), /-tune film/);
  assert.doesNotMatch(plan.outputs[0].args.join(' '), /hqdn3d|unsharp|denoise/,
    'nenhum filtro que plastifique o realismo');

  // Portão de realismo: master fraco é recusado, não maquiado.
  const probe = (width, height, fps = '30/1', audio = true) => ({
    streams: [
      { codec_type: 'video', width, height, avg_frame_rate: fps },
      ...(audio ? [{ codec_type: 'audio' }] : []),
    ],
  });
  assert.deepEqual(validateMasterQuality(probe(1920, 1080)), []);
  assert.deepEqual(validateMasterQuality(probe(1080, 1920)), []);
  assert.ok(validateMasterQuality(probe(960, 540)).length > 0, '960x540 nasce borrado no retrato');
  // Dispensa nomeada: master aprovado de Arukheea passa sem upscale;
  // sem dispensa ou em outro mundo, o portão Full HD segue recusando.
  assert.deepEqual(validateMasterQuality(probe(1248, 704, '24/1'),
    { world: 'arukheea', approvedMasterWaiver: true }), []);
  assert.deepEqual(validateMasterQuality(probe(720, 1280, '24/1'),
    { world: 'arukheea', approvedMasterWaiver: true }), []);
  assert.ok(validateMasterQuality(probe(1248, 704, '24/1')).length > 0);
  assert.ok(validateMasterQuality(probe(1248, 704, '24/1'),
    { world: 'barburhen', approvedMasterWaiver: true }).length > 0);
  assert.ok(validateMasterQuality(probe(960, 540, '24/1'),
    { world: 'arukheea', approvedMasterWaiver: true }).length > 0);
  assert.ok(validateMasterQuality(probe(1920, 1080, '12/1')).length > 0);
  assert.ok(validateMasterQuality(probe(1920, 1080, '30/1', false)).length > 0, 'sem áudio não é a cena');

  const bad = validateCaptions('WEBVTT\n\n00:00:14.000 --> 00:00:16.000\ntarde\n', 15);
  assert.ok(bad.errors.length > 0, 'cue além da cena é recusada');
});

test('player: retrato escolhe rendition retrato, track pt-BR e legenda viva', () => {
  // Arukheea aprovada abre o player de verdade.
  const arukheeaHandle = showApproved().handle;
  assert.ok(arukheeaHandle, 'Arukheea aprovada abre player');
  assert.equal(arukheeaHandle.root.dataset.mode, 'video');
  arukheeaHandle.close();
  const cigkv = liveActionSceneFor('CIGKV');
  const saved = { renditions: cigkv.renditions, captionsSrc: cigkv.captionsSrc };
  cigkv.renditions = arukheea.renditions;
  cigkv.captionsSrc = arukheea.captionsSrc;
  try {
    const timers = [];
    const handle = showLiveActionEntry({
      scenarioId: 'CIGKV',
      doc: fakeDocument(),
      storage: fakeStorage(),
      location: { search: '' },
      setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
      clearTimeoutFn: () => {},
      AudioCtor: null,
      viewport: { width: 360, height: 800 },
      connection: { effectiveType: '4g', downlink: 10 },
      cachesLike: null,
      fetchFn: null,
    });
    assert.equal(handle.rendition.id, 'portrait');
    assert.equal(handle.root.dataset.rendition, 'portrait');
    const video = handle.root.children.find((c) => c.tag === 'video');
    assert.match(video.src, /-portrait\.mp4$/);
    const track = video.children.find((c) => c.tag === 'track');
    assert.equal(track.kind, 'captions');
    assert.equal(track.srclang, 'pt-BR');
    assert.match(track.src, /\.vtt$/);
    // Stall em rede boa: downgrade único pra low antes de desistir.
    timers.find((t) => t.ms === LIVE_ACTION_PIPELINE.stallMs.boa).fn();
    assert.equal(handle.root.dataset.rendition, 'low');
    assert.match(video.src, /-low\.mp4$/);
    assert.equal(video.loaded, true);
    handle.close();
  } finally {
    cigkv.renditions = saved.renditions;
    cigkv.captionsSrc = saved.captionsSrc;
  }
});

test('player: rede fraca usa low + preload metadata, stall cai pra voz', () => {
  const cigkvTimers = [];
  const handle = showLiveActionEntry({
    scenarioId: 'CIGKV',
    doc: fakeDocument(),
    storage: fakeStorage({ KR_LIVE_ACTION_SEEN_V1: JSON.stringify({ CIGKV: 1 }) }),
    location: { search: '' },
    setTimeoutFn: (fn, ms) => { cigkvTimers.push({ fn, ms }); return cigkvTimers.length; },
    clearTimeoutFn: () => {},
    AudioCtor: class { play() { return Promise.resolve(); } pause() {} },
    viewport: { width: 360, height: 800 },
    connection: { effectiveType: '2g' },
    cachesLike: null,
    fetchFn: null,
  });
  assert.equal(handle.root.dataset.network, 'fraca');
  const video = handle.root.children.find((c) => c.tag === 'video');
  assert.equal(video.preload, 'metadata', 'rede fraca não baixa o vídeo inteiro na frente');
  // Stall sem canplay: CIGKV não tem rendition low, cai direto pra
  // cartão + voz sem segurar a cena.
  cigkvTimers.find((t) => t.ms === LIVE_ACTION_PIPELINE.stallMs.fraca).fn();
  assert.equal(handle.root.dataset.mode, 'fallback-voice');
  assert.equal(video.hidden, true);
  handle.close();
});

test('player CIGKV: entrada completa de 15 s, sem skip antes do fim (Lucas 2026-12-30)', () => {
  const timers = [];
  const handle = showLiveActionEntry({
    scenarioId: 'CIGKV',
    doc: fakeDocument(),
    storage: fakeStorage({ KR_LIVE_ACTION_SEEN_V1: JSON.stringify({ CIGKV: 2 }) }),
    location: { search: '' },
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {},
    AudioCtor: null,
    viewport: { width: 800, height: 360 },
    connection: { effectiveType: '4g', downlink: 10 },
    cachesLike: null,
    fetchFn: null,
  });
  const skip = handle.root.children.find((c) => c.tag === 'button');
  assert.equal(skip.hidden, true);
  handle.root.dispatch('keydown', { key: 'Escape' });
  assert.notEqual(handle.root.removed, true, 'sem skip visível, teclado não pula');
  assert.equal(timers.some((t) => t.ms === 2000), false, 'sem skip aos 2 s: cena completa');
  timers.find((t) => t.ms === 15000).fn();
  assert.equal(handle.root.removed, true, 'cena completa de 15 s fecha sozinha');
});

test('player: cache versionado — chave, hit troca fonte, grava só em rede boa', async () => {
  assert.equal(
    liveActionCacheKey('assets/video/arukheea-entry-live-action.mp4'),
    'kr-live-action-v1:assets/video/arukheea-entry-live-action.mp4',
  );
  const puts = [];
  const deleted = [];
  const cache = {
    match: async () => ({ blob: async () => ({ type: 'video/mp4' }) }),
    put: async (key) => { puts.push(key); },
  };
  const cachesLike = {
    open: async () => cache,
    keys: async () => ['kr-live-action-v0', LIVE_ACTION_PIPELINE.cacheName],
    delete: async (name) => { deleted.push(name); },
  };
  let fetches = 0;
  const handle = showLiveActionEntry({
    scenarioId: 'CIGKV',
    doc: fakeDocument(),
    storage: fakeStorage(),
    location: { search: '' },
    setTimeoutFn: (fn, ms) => 1,
    clearTimeoutFn: () => {},
    AudioCtor: null,
    viewport: { width: 800, height: 360 },
    connection: { effectiveType: '4g', downlink: 10 },
    cachesLike,
    fetchFn: async () => { fetches += 1; return { ok: true }; },
    urlLike: { createObjectURL: () => 'blob:cache-hit' },
  });
  await new Promise((resolvePromise) => setImmediate(resolvePromise));
  const video = handle.root.children.find((c) => c.tag === 'video');
  assert.equal(handle.root.dataset.cache, 'hit');
  assert.equal(video.src, 'blob:cache-hit');
  handle.close();
  await new Promise((resolvePromise) => setImmediate(resolvePromise));
  await new Promise((resolvePromise) => setImmediate(resolvePromise));
  assert.equal(fetches, 1, 'grava pra próxima entrada em rede boa');
  assert.deepEqual(deleted, ['kr-live-action-v0'], 'purga versão antiga do cache');
});
