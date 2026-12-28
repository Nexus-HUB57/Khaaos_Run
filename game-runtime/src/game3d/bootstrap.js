// Bootstrap leve do cliente 3D.
// Mantém o shell visual responsivo enquanto o runtime Three.js e os cenários
// são baixados em um chunk assíncrono separado pelo Vite.
import './styles3d.css';
import { classifyRuntimeError, showRuntimeLoadFallback, showWebGLFallback } from './webglFallback.js';
import { BOOT_SCENARIOS, populateBootSelectors, bindBootEntry, setBootStatus } from './boot3d.js';
import { bindPlatformEntry } from './platformEntry3d.js';

const runtimeLoad = {
  state: 'loading',
  startedAt: performance.now(),
  finishedAt: null,
  durationMs: null,
  error: null,
};
window.__KhaaosRuntimeLoad = runtimeLoad;
console.info('[Khaaos] runtime 3D async:start');

// Boot vivo (2026-12-15, "botões estáticos" no G100): o modal nasce
// vivo no shell leve — 5 mundos no seletor, troca de teatro e botões
// de entrada ligados ANTES de baixar o runtime pesado. Clique durante
// o download enfileira em window.__krQueuedEntry e o main3d aplica ao
// o ficar pronto (window.__krReady); falha de import cai no fallback
// visível abaixo — nunca modal morto em silêncio.
const platformAuthEnv = import.meta.env || {};
window.__KR_PLATFORM_AUTH_CONFIG__ = {
  baseUrl: platformAuthEnv.VITE_AUTH_BASE_URL || '',
  termsVersion: platformAuthEnv.VITE_AUTH_TERMS_VERSION || '',
  privacyVersion: platformAuthEnv.VITE_AUTH_PRIVACY_VERSION || '',
  termsUrl: platformAuthEnv.VITE_AUTH_TERMS_URL || '',
  privacyUrl: platformAuthEnv.VITE_AUTH_PRIVACY_URL || '',
};
bindPlatformEntry();
const bootScenario = new URLSearchParams(location.search).get('scenario') || 'cigkv';
populateBootSelectors({
  scenarios: BOOT_SCENARIOS,
  operatives: [],
  scenarioId: BOOT_SCENARIOS.find((s) => s.id.toLowerCase() === bootScenario.toLowerCase())?.id ?? 'CIGKV',
  onScenarioChange: (value) => {
    const url = new URL(location.href);
    url.searchParams.set('scenario', value);
    location.assign(url);
  },
});
setBootStatus({ text: 'Carregando o mundo… seletores e botões já ativos.' });
bindBootEntry({
  onQueued: (entry) => { window.__krQueuedEntry = entry; },
  isReady: () => Boolean(window.__krReady),
});

import('./main3d.js').then(() => {
  runtimeLoad.state = 'ready';
  runtimeLoad.finishedAt = performance.now();
  runtimeLoad.durationMs = Math.round(runtimeLoad.finishedAt - runtimeLoad.startedAt);
  console.info('[Khaaos] runtime 3D async:ready', { durationMs: runtimeLoad.durationMs });
}).catch((error) => {
  const failureKind = classifyRuntimeError(error);
  runtimeLoad.state = failureKind === 'webgl' ? 'failed:webgl' : 'failed:load';
  runtimeLoad.finishedAt = performance.now();
  runtimeLoad.durationMs = Math.round(runtimeLoad.finishedAt - runtimeLoad.startedAt);
  runtimeLoad.error = { name: error?.name ?? 'Error', message: error?.message ?? String(error) };
  console.error('[Khaaos] runtime 3D async:failed', runtimeLoad.error, { durationMs: runtimeLoad.durationMs });
  if (failureKind === 'webgl') showWebGLFallback({ error });
  else showRuntimeLoadFallback();
});
