// Bootstrap leve do cliente 3D.
// Mantém o shell visual responsivo enquanto o runtime Three.js e os cenários
// são baixados em um chunk assíncrono separado pelo Vite.
import './styles3d.css';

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
  runtimeLoad.state = /webgl/i.test(error?.message ?? '') ? 'failed:webgl' : 'failed:load';
  runtimeLoad.finishedAt = performance.now();
  runtimeLoad.durationMs = Math.round(runtimeLoad.finishedAt - runtimeLoad.startedAt);
  runtimeLoad.error = { name: error?.name ?? 'Error', message: error?.message ?? String(error) };
  console.error('[Khaaos] runtime 3D async:failed', runtimeLoad.error, { durationMs: runtimeLoad.durationMs });
  const overlay = document.createElement('div');
  overlay.id = 'runtime-load-error';
  overlay.setAttribute('role', 'alert');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:#090b12;color:#f8fafc;font:600 16px/1.5 system-ui,sans-serif;text-align:center';
  overlay.textContent = runtimeLoad.state === 'failed:webgl'
    ? 'WebGL indisponível neste navegador. Ative a aceleração gráfica ou use um navegador com WebGL habilitado.'
    : 'Falha ao carregar o runtime 3D. Recarregue a página ou verifique a conexão.';
  document.body.appendChild(overlay);
});
