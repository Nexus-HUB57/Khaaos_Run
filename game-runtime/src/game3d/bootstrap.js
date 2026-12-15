// Bootstrap leve do cliente 3D.
// Mantém o shell visual responsivo enquanto o runtime Three.js e os cenários
// são baixados em um chunk assíncrono separado pelo Vite.
import './styles3d.css';
import { classifyRuntimeError, showRuntimeLoadFallback, showWebGLFallback } from './webglFallback.js';

const runtimeLoad = {
  state: 'loading',
  startedAt: performance.now(),
  finishedAt: null,
  durationMs: null,
  error: null,
};
window.__KhaaosRuntimeLoad = runtimeLoad;
console.info('[Khaaos] runtime 3D async:start');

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
