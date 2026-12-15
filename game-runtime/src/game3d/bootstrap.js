// Bootstrap leve do cliente 3D.
// Mantém o shell visual responsivo enquanto o runtime Three.js e os cenários
// são baixados em um chunk assíncrono separado pelo Vite.
import './styles3d.css';

import('./main3d.js').catch((error) => {
  console.error('[Khaaos] falha ao carregar o runtime 3D:', error);
  const overlay = document.createElement('div');
  overlay.id = 'runtime-load-error';
  overlay.setAttribute('role', 'alert');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:#090b12;color:#f8fafc;font:600 16px/1.5 system-ui,sans-serif;text-align:center';
  overlay.textContent = 'Falha ao carregar o runtime 3D. Recarregue a página ou verifique a conexão.';
  document.body.appendChild(overlay);
});
