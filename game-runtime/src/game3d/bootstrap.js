// Bootstrap leve do cliente 3D.
// Mantém o shell interativo primeiro; Three.js, o runtime de mundo e os
// landmarks são solicitados após o LCP/idle ou imediatamente no primeiro toque.
import './styles3d.css';
import { classifyRuntimeError, showRuntimeLoadFallback, showWebGLFallback } from './webglFallback.js';
import { BOOT_SCENARIOS, populateBootSelectors, bindBootEntry, setBootStatus } from './boot3d.js';
import { bindPlatformEntry } from './platformEntry3d.js';

const bootStartedAt = performance.now();
const runtimeLoad = {
  state: 'scheduled',
  scheduledAt: bootStartedAt,
  startedAt: null,
  moduleReadyAt: null,
  gameReadyAt: null,
  shellInteractiveAt: null,
  timeToInteractiveMs: null,
  moduleDurationMs: null,
  gameReadyDurationMs: null,
  finishedAt: null,
  durationMs: null,
  trigger: null,
  lcp: null,
  error: null,
};
window.__KhaaosRuntimeLoad = runtimeLoad;
performance.mark?.('kr:boot-start');
console.info('[Khaaos] shell interativo; runtime 3D aguardando LCP/idle');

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

let runtimeImportPromise = null;
let lcpObserver = null;
let lcpDebounceTimer = 0;
let startupFallbackTimer = 0;

function markGameReady() {
  if (runtimeLoad.gameReadyAt !== null) return;
  runtimeLoad.gameReadyAt = performance.now();
  runtimeLoad.finishedAt = runtimeLoad.gameReadyAt;
  runtimeLoad.gameReadyDurationMs = runtimeLoad.startedAt === null
    ? null
    : Math.round(runtimeLoad.gameReadyAt - runtimeLoad.startedAt);
  runtimeLoad.durationMs = runtimeLoad.gameReadyDurationMs;
  runtimeLoad.state = 'ready';
  performance.mark?.('kr:game-ready');
  console.info('[Khaaos] jogo 3D interativo', {
    shellTtiMs: runtimeLoad.timeToInteractiveMs,
    loadToGameReadyMs: runtimeLoad.gameReadyDurationMs,
    trigger: runtimeLoad.trigger,
  });
}
window.addEventListener('kr:runtime-ready', markGameReady, { once: true });

function startRuntimeLoad(trigger) {
  if (runtimeImportPromise) return runtimeImportPromise;
  runtimeLoad.state = 'loading';
  runtimeLoad.trigger = trigger;
  runtimeLoad.startedAt = performance.now();
  performance.mark?.('kr:runtime-import-start');
  clearTimeout(lcpDebounceTimer);
  clearTimeout(startupFallbackTimer);
  lcpObserver?.disconnect();

  runtimeImportPromise = import('./main3d.js').then(() => {
    runtimeLoad.moduleReadyAt = performance.now();
    runtimeLoad.moduleDurationMs = Math.round(runtimeLoad.moduleReadyAt - runtimeLoad.startedAt);
    if (window.__krReady) markGameReady();
    else runtimeLoad.state = 'module-ready';
    console.info('[Khaaos] runtime Three.js/carregamento async:module-ready', {
      moduleDurationMs: runtimeLoad.moduleDurationMs,
      trigger,
    });
  }).catch((error) => {
    const failureKind = classifyRuntimeError(error);
    runtimeLoad.state = failureKind === 'webgl' ? 'failed:webgl' : 'failed:load';
    runtimeLoad.finishedAt = performance.now();
    runtimeLoad.durationMs = Math.round(runtimeLoad.finishedAt - runtimeLoad.startedAt);
    runtimeLoad.error = { name: error?.name ?? 'Error', message: error?.message ?? String(error) };
    console.error('[Khaaos] runtime 3D async:failed', runtimeLoad.error, { durationMs: runtimeLoad.durationMs, trigger });
    if (failureKind === 'webgl') showWebGLFallback({ error });
    else showRuntimeLoadFallback();
  });
  return runtimeImportPromise;
}

function scheduleRuntimeWhenIdle(trigger = 'lcp-idle') {
  if (runtimeImportPromise) return;
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => { void startRuntimeLoad(trigger); }, { timeout: 700 });
  } else {
    window.setTimeout(() => { void startRuntimeLoad(trigger); }, 180);
  }
}

bindBootEntry({
  onQueued: (entry) => {
    window.__krQueuedEntry = entry;
    // O shell continua interativo durante a carga; intenção de jogar antecipa
    // o download do Three.js sem perder a entrada enfileirada.
    void startRuntimeLoad('entry');
  },
  isReady: () => Boolean(window.__krReady),
});
runtimeLoad.shellInteractiveAt = performance.now();
runtimeLoad.timeToInteractiveMs = Math.round(runtimeLoad.shellInteractiveAt - bootStartedAt);
performance.mark?.('kr:shell-interactive');

const supportsLcp = typeof PerformanceObserver !== 'undefined'
  && (PerformanceObserver.supportedEntryTypes ?? []).includes('largest-contentful-paint');
if (supportsLcp) {
  try {
    lcpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        runtimeLoad.lcp = {
          startTime: Math.round(entry.startTime),
          size: entry.size,
          elementId: entry.element?.id || null,
          elementTag: entry.element?.tagName || null,
        };
      }
      clearTimeout(lcpDebounceTimer);
      // Debounce LCP candidates: a later poster/text candidate resets the timer,
      // so the large runtime does not compete with the page's first paint.
      lcpDebounceTimer = window.setTimeout(() => scheduleRuntimeWhenIdle(), 300);
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {
    lcpObserver = null;
  }
}

window.addEventListener('load', () => {
  runtimeLoad.loadEventAt = performance.now();
  if (!lcpObserver) scheduleRuntimeWhenIdle('load-idle');
}, { once: true });
if (document.readyState === 'complete' && !lcpObserver) scheduleRuntimeWhenIdle('load-idle');
// Fallback para WebViews sem LCP ou sem callback de idle; o shell permanece
// utilizável e o runtime 3D sempre chega mesmo se nenhum evento de pintura vier.
startupFallbackTimer = window.setTimeout(() => startRuntimeLoad('startup-timeout'), 3000);
