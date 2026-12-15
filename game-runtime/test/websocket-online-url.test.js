// Khaaos Run — URL do WebSocket online 3D (regressão do online morto em produção).
// =====================================================================
// Bug provado 2026-12-13: onlineServerUrl() devolvia
// `wss://gcodegames.top?XTransformPort=8787` em host não-local e o
// NetClient3D concatenava `/ws?token=...&mode=3d` DEPOIS do `?`, gerando
// pathname `/` — o upgrade nunca casava `location /ws` do nginx nem o
// roteador exato `/ws` do servidor, e o jogador travava reconectando no
// lobby. Localhost não anexava o parâmetro, por isso dev/testes passavam.
// Estes testes pinam: origem limpa em qualquer host, pathname final /ws,
// e o caminho real cliente→servidor (anônimo 4001 + dois autenticados
// recebendo match_found/snapshot) usando a URL montada pelo próprio cliente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { NetClient3D, onlineServerUrl, wsConnectUrl } = await import('../src/game3d/net3d.js');

class MemoryStorage {
  constructor(values = {}) { this.values = new Map(Object.entries(values)); }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

class FakeWebSocket {
  static OPEN = 1;
  static instances = [];
  constructor(url) { this.url = url; this.readyState = 0; FakeWebSocket.instances.push(this); }
  send() {}
  close() { this.readyState = 3; }
}

/** Roda fn com localStorage/WebSocket falsos e restaura os globais depois. */
async function withFakeBrowser(storageValues, fn) {
  const old = {
    localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    WebSocket: Object.getOwnPropertyDescriptor(globalThis, 'WebSocket'),
  };
  FakeWebSocket.instances = [];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, writable: true, value: new MemoryStorage(storageValues),
  });
  Object.defineProperty(globalThis, 'WebSocket', {
    configurable: true, writable: true, value: FakeWebSocket,
  });
  try {
    return await fn();
  } finally {
    for (const [key, desc] of Object.entries(old)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
  }
}

const loc = (protocol, host, search = '') => ({
  protocol, host, hostname: host.split(':')[0], search,
});

test('produção https: origem wss limpa e URL final com pathname /ws', async () => {
  const base = onlineServerUrl(loc('https:', 'gcodegames.top'));
  assert.equal(base, 'wss://gcodegames.top');

  await withFakeBrowser({ kr_token: 'tok-prod', kr_resume_3d: 'resume-prod' }, () => {
    const net = new NetClient3D({ url: base });
    net.connect();
    const final = new URL(FakeWebSocket.instances.at(-1).url);
    assert.equal(final.protocol, 'wss:');
    assert.equal(final.host, 'gcodegames.top');
    assert.equal(final.pathname, '/ws', 'o /ws tem que ser pathname, não query');
    assert.equal(final.searchParams.get('token'), 'tok-prod');
    assert.equal(final.searchParams.get('mode'), '3d');
    assert.equal(final.searchParams.get('resume'), 'resume-prod');
    assert.ok(!final.href.includes('XTransformPort'), 'sem XTransformPort na URL final de produção');
  });
});

test('host não-local qualquer (staging/preview): sem query anexada', () => {
  assert.equal(onlineServerUrl(loc('https:', 'staging.example.com')), 'wss://staging.example.com');
  assert.equal(onlineServerUrl(loc('http:', 'preview.example.com:3000')), 'ws://preview.example.com:3000');
  // Nem mesmo se a página for aberta com ?XTransformPort= explícito: o
  // parâmetro do preview antigo é ignorado (nenhum ambiente do repo o usa).
  assert.equal(
    onlineServerUrl(loc('https:', 'gcodegames.top', '?online=1&XTransformPort=8787')),
    'wss://gcodegames.top',
  );
});

test('localhost/dev: comportamento preservado (ws + host:porta da página)', async () => {
  assert.equal(onlineServerUrl(loc('http:', 'localhost:5173')), 'ws://localhost:5173');
  assert.equal(onlineServerUrl(loc('http:', '127.0.0.1:8787')), 'ws://127.0.0.1:8787');

  await withFakeBrowser({ kr_token: 'tok-dev' }, () => {
    const net = new NetClient3D({ url: onlineServerUrl(loc('http:', 'localhost:5173')) });
    net.connect();
    const final = new URL(FakeWebSocket.instances.at(-1).url);
    assert.equal(final.href, 'ws://localhost:5173/ws?token=tok-dev&mode=3d');
  });
});

test('base suja não quebra o path: query/hash/barra final são normalizados', async () => {
  const query = new URLSearchParams({ token: 't', mode: '3d', resume: 'r' });
  const dirtyBases = [
    'wss://gcodegames.top?XTransformPort=8787', // formato exato do bug antigo
    'wss://gcodegames.top/',
    'wss://gcodegames.top///',
    'wss://gcodegames.top/?foo=bar',
    'wss://gcodegames.top#lobby',
    'wss://gcodegames.top/?foo=bar#lobby',
  ];
  for (const dirty of dirtyBases) {
    const final = new URL(wsConnectUrl(dirty, query));
    assert.equal(final.pathname, '/ws', `base ${dirty} deve gerar pathname /ws`);
    assert.equal(final.searchParams.get('token'), 't');
    assert.equal(final.searchParams.get('mode'), '3d');
    assert.equal(final.searchParams.get('resume'), 'r');
    assert.ok(!final.href.includes('XTransformPort'));
    assert.ok(!final.href.includes('foo=bar'));
  }
  // Prefixo de path legítimo (redirect de réplica) é preservado.
  assert.equal(
    new URL(wsConnectUrl('wss://replica.example/kr', query)).pathname,
    '/kr/ws',
  );

  // E pelo caminho real do connect(), com a base do bug antigo:
  await withFakeBrowser({ kr_token: 'tok-x' }, () => {
    const net = new NetClient3D({ url: 'wss://gcodegames.top?XTransformPort=8787' });
    net.connect();
    const final = new URL(FakeWebSocket.instances.at(-1).url);
    assert.equal(final.pathname, '/ws');
    assert.equal(final.searchParams.get('token'), 'tok-x');
    assert.ok(!final.href.includes('XTransformPort'));
  });
});

test('integração local: anônimo recebe auth_required+4001; dois autenticados entram (match_found+snapshot)', { timeout: 20000 }, async () => {
  const { default: WsClient } = await import('ws');
  const { AuthService, hashPassword } = await import('../server/auth.js');
  const { DurableJsonStore } = await import('../server/store.js');
  const { createAuthoritativeServer } = await import('../server/server.js');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kr-ws-online-url-'));
  const auth = new AuthService({
    secret: 'test-only-secret-websocket-online-url',
    users: [
      { id: 'u1', username: 'pilot-one', role: 'player', region: 'sa-east', passwordHash: hashPassword('pass-one', 'salt-one') },
      { id: 'u2', username: 'pilot-two', role: 'player', region: 'sa-east', passwordHash: hashPassword('pass-two', 'salt-two') },
    ],
  });
  const app = createAuthoritativeServer({
    port: 0, auth, store: new DurableJsonStore(path.join(dir, 'state.json')), adminToken: 'legacy',
  });
  await new Promise((resolve) => app.server.listen(0, resolve));
  const port = app.server.address().port;
  // A base vem do próprio onlineServerUrl (host local com porta efêmera).
  const base = onlineServerUrl(loc('http:', `127.0.0.1:${port}`));
  assert.equal(base, `ws://127.0.0.1:${port}`);

  const old = {
    localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    WebSocket: Object.getOwnPropertyDescriptor(globalThis, 'WebSocket'),
  };
  const nets = [];
  try {
    // 1) Anônimo na URL montada pelo cliente: handshake completa, servidor
    //    responde auth_required e fecha 4001 (mesmo contrato do ao vivo).
    const anon = await new Promise((resolve, reject) => {
      const ws = new WsClient(wsConnectUrl(base, new URLSearchParams({ token: '', mode: '3d' })));
      const seen = { messages: [], closeCode: null };
      const to = setTimeout(() => reject(new Error(`timeout anônimo: ${JSON.stringify(seen)}`)), 6000);
      ws.on('message', (raw) => seen.messages.push(JSON.parse(raw.toString())));
      ws.on('close', (code) => { clearTimeout(to); seen.closeCode = code; resolve(seen); });
      ws.on('error', reject);
    });
    assert.deepEqual(anon.messages.map((m) => m.type), ['auth_required']);
    assert.equal(anon.closeCode, 4001);

    // 2) Dois jogadores autenticados pelo NetClient3D real (token via
    //    localStorage, como no browser) entram e recebem snapshot.
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true, writable: true, value: WsClient,
    });
    const joined = [];
    for (const [username, password] of [['pilot-one', 'pass-one'], ['pilot-two', 'pass-two']]) {
      const { token } = auth.login(username, password);
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true, writable: true, value: new MemoryStorage({ kr_token: token }),
      });
      const statuses = [];
      let snapshots = 0;
      const net = new NetClient3D({
        url: base,
        onStatus: (s) => statuses.push(s),
        onSnapshot: () => { snapshots++; },
      });
      nets.push(net);
      net.connect();
      joined.push({ net, statuses, snapshots: () => snapshots });
    }

    const deadline = Date.now() + 8000;
    while (Date.now() < deadline
      && !joined.every(({ net, snapshots }) => net.myId && snapshots() > 0)) {
      await new Promise((r) => setTimeout(r, 50));
    }
    for (const { net, statuses, snapshots } of joined) {
      assert.ok(net.myId, `cliente sem match_found; statuses: ${statuses.join(' | ')}`);
      assert.ok(snapshots() > 0, 'cliente sem snapshot inicial');
      assert.ok(statuses.some((s) => s.includes('RING 3D')), `status de matchmaking ausente: ${statuses.join(' | ')}`);
    }
    assert.notEqual(joined[0].net.myId, joined[1].net.myId, 'dois jogadores, ids distintos');
  } finally {
    for (const net of nets) net.dispose();
    for (const [key, desc] of Object.entries(old)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
