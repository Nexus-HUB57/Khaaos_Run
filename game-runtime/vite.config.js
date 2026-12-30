import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const GAME_CHUNKS = JSON.parse(readFileSync(resolve(__dirname, 'vite.game-chunks.json'), 'utf8'));

function manualChunks(id, { getModuleInfo }) {
  if (!getModuleInfo(id)?.isIncluded) return;
  const p = id.split('?', 1)[0].replace(/\\/g, '/');
  const threeSource = '/node_modules/three/src/';
  if (p.includes(threeSource)) {
    // Three inteiro num chunk só. Fatiar three/src por diretório
    // (three-root/three-math/three-scenes/...) cria chunks
    // mutuamente cíclicos: em 2026-12-19 (BUILD a714d1a) a ordem de
    // avaliação caiu em TDZ — "Cannot access 'Jt' before
    // initialization" (three-math) — e o runtime 3D não carregou no
    // G100 nem em desktop limpo. Guarda: test/build-chunks.test.js.
    return 'three-runtime-cycle';
  }
  const examplesSource = '/node_modules/three/examples/jsm/';
  const examplesIndex = p.indexOf(examplesSource);
  if (examplesIndex >= 0) {
    return `three-examples-${p.slice(examplesIndex + examplesSource.length).split('/')[0]}`;
  }
  const gameSource = '/src/game3d/';
  const gameIndex = p.indexOf(gameSource);
  if (gameIndex >= 0) {
    const file = p.slice(gameIndex + gameSource.length).split('/')[0];
    return GAME_CHUNKS[file] || 'game-other';
  }
}

// Multi-page build:
//   /            -> Khaaos Run 3D (TPS Battle Royale, FreeFire-style)
//   /classic.html-> Khaaos Run 2D (top-down tático, legado)
export default defineConfig({
  define: {
    // Carimbo do build: o commit que gerou o dist (GITHUB_SHA no CI; 'dev'
    // no build local). Exibido no painel F3 (VÍDEO // PERFORMANCE) — qualquer
    // reteste identifica o build ao vivo em segundos, sem depender do hash
    // do asset. Incluído pelo fix do deploy de 2026-12-09 (site 36 h atrasado
    // sem nenhum run falhar).
    __BUILD_COMMIT__: JSON.stringify((process.env.GITHUB_SHA || 'dev').slice(0, 7)),
  },
  resolve: {
    alias: [{ find: /^three$/, replacement: resolve(__dirname, 'node_modules/three/src/Three.js') }],
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        classic: resolve(__dirname, 'classic.html'),
        forge3d: resolve(__dirname, 'forge3d/index.html'),
      },
      output: {
        // Agrupar módulos do jogo em três pacotes medidos; manter online/espectador
        // como imports dinâmicos e os diretórios cíclicos do Three agrupados.
        manualChunks,
      },
    },
  },
  server: {
    // O preview cloud usa um subdomínio dinâmico *.manus.computer.
    // Mantemos a allowlist limitada ao domínio do preview, sem `true`.
    allowedHosts: ['.manus.computer'],
    proxy: {
      // dev: mesmo princípio do modo online 2D — cliente fala com o servidor
      // autoritativo na mesma origem (/ws com upgrade WebSocket, /auth login).
      // 127.0.0.1 explícito: "localhost" resolve ::1 primeiro em alguns sistemas
      // e o servidor autoritativo escuta IPv4 — evita ECONNREFUSED intermitente.
      '/ws': { target: 'ws://127.0.0.1:8787', ws: true },
      '/auth': { target: 'http://127.0.0.1:8787' },
      '/guilds': { target: 'http://127.0.0.1:8787' }, // Guildas sincronizadas (Lucas, 2026-12-24)
      '/healthz': { target: 'http://127.0.0.1:8787' },
      '/readyz': { target: 'http://127.0.0.1:8787' },
      '/health/live': { target: 'http://127.0.0.1:8787' },
      '/health/ready': { target: 'http://127.0.0.1:8787' },
      '/admin': { target: 'http://127.0.0.1:8787' },
      '/poj': { target: 'http://127.0.0.1:8787' }, // Fase 9 — painel POJ no modal ZU
      '/profile': { target: 'http://127.0.0.1:8787' }, // Fase 10 — patente do perfil (chip POJ)
    },
  },
});
