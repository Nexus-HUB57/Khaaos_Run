const WEBGL_ERROR_PATTERN = /webgl|context/i;

export function classifyRuntimeError(error) {
  return WEBGL_ERROR_PATTERN.test(error?.message ?? '') ? 'webgl' : 'load';
}

function drawFallbackCanvas(canvas, width, height) {
  const context = canvas?.getContext?.('2d');
  if (!context) return false;

  canvas.width = width;
  canvas.height = height;
  context.fillStyle = '#090b12';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#151b2b';
  context.fillRect(24, 24, width - 48, height - 48);
  context.strokeStyle = '#38bdf8';
  context.lineWidth = 2;
  context.strokeRect(24, 24, width - 48, height - 48);
  context.fillStyle = '#f8fafc';
  context.font = '600 24px system-ui, sans-serif';
  context.fillText('KHAAOS RUN // MODO COMPATIBILIDADE', 48, 84);
  context.fillStyle = '#bae6fd';
  context.font = '16px system-ui, sans-serif';
  context.fillText('Visualização 2D ativada porque WebGL não está disponível.', 48, 124);
  context.fillStyle = '#94a3b8';
  context.font = '14px system-ui, sans-serif';
  context.fillText('A simulação 3D exige aceleração gráfica habilitada.', 48, 154);
  return true;
}

export function showWebGLFallback({ documentRef = globalThis.document, error = null } = {}) {
  if (!documentRef?.body) return null;

  const canvas = documentRef.querySelector?.('#arena3d');
  const width = documentRef.defaultView?.innerWidth ?? 1280;
  const height = documentRef.defaultView?.innerHeight ?? 720;
  const canvasDrawn = drawFallbackCanvas(canvas, width, height);
  if (canvas) canvas.dataset.fallback = '2d';
  documentRef.body.dataset.runtimeFallback = 'webgl';

  const overlay = documentRef.createElement('div');
  overlay.id = 'runtime-load-error';
  overlay.setAttribute('role', 'alert');
  overlay.dataset.fallback = 'webgl';
  overlay.style.cssText = 'position:fixed;inset:auto 24px 24px;z-index:10000;max-width:620px;padding:16px 20px;border:1px solid #38bdf8;border-radius:12px;background:rgba(9,11,18,.94);color:#f8fafc;font:600 15px/1.5 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.35)';
  overlay.innerHTML = '<strong>Modo compatibilidade ativado</strong><br>WebGL indisponível neste navegador. A visualização 2D continua disponível; habilite a aceleração gráfica para usar os cenários 3D.';
  if (!canvasDrawn && error) overlay.title = `${error.name ?? 'Error'}: ${error.message ?? error}`;
  documentRef.body.appendChild(overlay);
  return { canvasDrawn, overlay };
}

export function showRuntimeLoadFallback({ documentRef = globalThis.document } = {}) {
  if (!documentRef?.body) return null;
  const overlay = documentRef.createElement('div');
  overlay.id = 'runtime-load-error';
  overlay.setAttribute('role', 'alert');
  overlay.dataset.fallback = 'load';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:#090b12;color:#f8fafc;font:600 16px/1.5 system-ui,sans-serif;text-align:center';
  overlay.textContent = 'Falha ao carregar o runtime 3D. Recarregue a página ou verifique a conexão.';
  documentRef.body.appendChild(overlay);
  return overlay;
}
