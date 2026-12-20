// Khaaos Run — Cliente de rede 3D (netcode do Battle Royale online).
// Conecta no /ws com ?token&mode=3d, envia inputs a 30Hz (buffer de pendentes para
// a reconciliação da predição), recebe snapshots autoritativos a 20Hz e fornece
// interpolação (buffer de 3 snapshots) para o renderizador. Reconexão com backoff
// + resume token próprio do modo 3D.
import { NetworkClient } from '../network/client.js';
import { estimateClockOffset, serverElapsedMs } from '../shared/clock.js';
import { angleLerp, adaptiveDelayMs } from './gait.js'; // Fase 42 — yaw por arco curto + delay adaptativo

const RESUME_KEY = 'kr_resume_3d';
const BUFFER_SIZE = 3;

// Origem WS do servidor autoritativo: MESMA origem da página, limpa, sem
// query nem barra final (ex.: produção https → wss://gcodegames.top;
// dev http://localhost:5173 → ws://localhost:5173). O nginx de produção casa
// `location /ws` pelo PATHNAME e o roteador do servidor exige pathname exato
// `/ws` — qualquer query na base (o antigo ?XTransformPort=8787, herdado de
// um preview de plataforma que não existe mais no repo: nenhum Caddyfile,
// doc, workflow ou teste o referencia, e o smoke de preview já usa o path
// /ws puro) empurrava o `/ws` concatenado para dentro da query string,
// gerando pathname `/` e matando o online em todo host não-local.
// `loc` injetável só para teste; no browser usa o location global.
export function onlineServerUrl(loc = globalThis.location) {
  const proto = loc.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${loc.host}`;
}

// URL final do upgrade: normaliza a base (remove query/hash e barras finais)
// antes de anexar `/ws?...`, para uma base suja — redirect de réplica,
// config manual, resíduo do formato antigo — nunca quebrar o pathname.
// token/mode/resume viajam só na query montada pelo connect().
export function wsConnectUrl(base, query) {
  const clean = String(base || '').split(/[?#]/)[0].replace(/\/+$/, '');
  return `${clean}/ws?${query}`;
}

export class NetClient3D {
  constructor({ url = '', onStatus, onSnapshot, onEvent, onRejected, onPrivateCreated, onPrivateJoined, onPrivateError } = {}) {
    this.url = url;
    this.token = localStorage.getItem('kr_token');
    this.resume = localStorage.getItem(RESUME_KEY);
    this.onStatus = onStatus;
    this.onSnapshot = onSnapshot;
    this.onEvent = onEvent;
    this.onRejected = onRejected;
    this.onPrivateCreated = onPrivateCreated;
    this.onPrivateJoined = onPrivateJoined;
    this.onPrivateError = onPrivateError;
    this.socket = null;
    this.buffer = [];          // [{ snapshot, receivedAt }]
    this.pending = [];         // inputs não confirmados (predição client-side)
    this.ackSeq = 0;           // último seq processado pelo servidor
    this.retry = 0;
    this.closed = false;
    this.rtt = null;
    this.arrival = { last: null, jitter: 0 }; // Fase 42 — telemetria de chegada (jitter EWMA)
    this.pingTimer = null;
    this.connectedAt = null;
    this.clockOffset = null; // Fase 12 — offset local→servidor (estimado no pong)
  }

  static login = (username, password, baseUrl = '') => NetworkClient.login(baseUrl, username, password);

  connect() {
    this.closed = false;
    const query = new URLSearchParams({ token: this.token || '', mode: '3d' });
    if (this.resume) query.set('resume', this.resume);
    this.socket = new WebSocket(wsConnectUrl(this.url, query));
    this.socket.onopen = () => {
      this.retry = 0;
      this.connectedAt = performance.now();
      this.pingTimer ??= setInterval(() => this.#ping(), 2000);
      this.onStatus?.('AUTENTICADO // MATCHMAKING 3D');
    };
    this.socket.onclose = (e) => {
      if (this.closed) return;
      if (e.code === 4001) { this.onStatus?.('LOGIN NECESSÁRIO'); return; }
      this.onStatus?.('RECONEXÃO EM CURSO');
      setTimeout(() => { this.retry++; this.connect(); }, Math.min(1000 * 2 ** this.retry, 10000));
    };
    this.socket.onerror = () => this.onStatus?.('FALHA DE REDE');
    this.socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'pong') {
        this.rtt = Math.round(performance.now() - msg.t);
        // Fase 12 — sincronia de relógio: o servidor data o pong com `now` e
        // ecoa o `te` (epoch local no envio). offset ≈ now − te − rtt/2.
        this.clockOffset = estimateClockOffset({ serverNow: msg.now, clientSentAt: msg.te, rtt: this.rtt })
          ?? this.clockOffset;
        return;
      }
      if (msg.type === 'auth_required') { this.onStatus?.('LOGIN NECESSÁRIO'); return; }
      if (msg.type === 'match_found' || msg.type === 'resumed') {
        this.myId = msg.id ?? this.myId;
        if (msg.resumeToken) { this.resume = msg.resumeToken; localStorage.setItem(RESUME_KEY, this.resume); }
        this.onStatus?.(`${msg.type === 'resumed' ? 'SESSÃO RETOMADA' : 'MATCHMAKING'} // ${msg.region || ''} // RING 3D`);
        if (msg.snapshot) this.push(msg.snapshot);
        // Fase 8 — declara o operativo escolhido assim que entra numa sala (LOBBY)
        this.#sendOperative();
        return;
      }
      // Fase 7 — salas privadas com código de convite
      if (msg.type === 'private_created') {
        this.myId = msg.id ?? this.myId;
        this.onStatus?.(`SALA PRIVADA CRIADA // CÓDIGO ${msg.code}`);
        if (msg.snapshot) this.push(msg.snapshot);
        this.#sendOperative();
        this.onPrivateCreated?.(msg.code);
        return;
      }
      if (msg.type === 'private_joined') {
        this.myId = msg.id ?? this.myId;
        this.onStatus?.(`SALA PRIVADA // CÓDIGO ${msg.code}`);
        if (msg.snapshot) this.push(msg.snapshot);
        this.#sendOperative();
        this.onPrivateJoined?.(msg.code);
        return;
      }
      if (msg.type === 'private_not_found' || msg.type === 'private_error') {
        this.onPrivateError?.(msg.type === 'private_not_found' ? 'Código não encontrado ou sala cheia/iniciada.' : 'Salas privadas disponíveis apenas no modo 3D.');
        return;
      }
      if (msg.type === 'snapshot') { this.push(msg.snapshot); return; }
      if (msg.type === 'rejected') { this.onRejected?.(msg); return; }
      // M3 — multiplayer distribuído: redireção ao dono vivo da sala e
      // failover quando o dono perde a posse (fencing). Ambos reconectam
      // imediatamente (retry zerado): o registry manda para o dono novo ou
      // realoca — a sessão nunca é duplicada.
      if (msg.type === 'redirect') {
        if (msg.to) this.url = msg.to; // próxima conexão fala direto com o dono
        this.onStatus?.('REDIRECIONANDO AO SERVIDOR DA SALA');
        this.retry = 0;
        try { this.socket.close(); } catch { /* já fechado */ }
        return;
      }
      if (msg.type === 'owner_lost') {
        this.onStatus?.('MIGRANDO DE SERVIDOR // FAILOVER');
        this.retry = 0;
        try { this.socket.close(); } catch { /* já fechado */ }
        return;
      }
      if (msg.type === 'rate_limited') this.onStatus?.('RATE LIMIT // AGUARDE');
      if (msg.type === 'banned') this.onStatus?.('BANIDO PELO ANTI-CHEAT');
    };
  }

  #ping() {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    // t (perf clock) mede o RTT; te (epoch) é a âncora da sincronia de relógio
    this.socket.send(JSON.stringify({ type: 'ping', t: performance.now(), te: Date.now() }));
  }

  // Fase 12 — "agora" no relógio do SERVIDOR (epoch) e tempo decorrido desde
  // um marco server-side (ex.: train.startedAt). Sem offset → fallback: epoch
  // local direto (determinístico; pings a cada 2s mantêm o offset fresco).
  serverNow() { return Date.now() + (this.clockOffset ?? 0); }
  serverElapsed(serverAt) {
    if (!Number.isFinite(serverAt)) return null;
    return serverElapsedMs(serverAt, this.clockOffset) ?? (Date.now() - serverAt);
  }

  push(snapshot) {
    // Fase 42 — telemetria de chegada: desvio do intervalo esperado (20 Hz →
    // 50 ms) alimenta o delay ADAPTATIVO da interpolação. Jitter alto funda o
    // buffer mais fundo ANTES do stutter aparecer (sincronia cirúrgica).
    const arrivalNow = performance.now();
    if (this.arrival.last != null) {
      const err = Math.abs(arrivalNow - this.arrival.last - 50);
      this.arrival.jitter += (err - this.arrival.jitter) * .12;
    }
    this.arrival.last = arrivalNow;
    this.buffer.push({ snapshot, receivedAt: arrivalNow });
    if (this.buffer.length > BUFFER_SIZE) this.buffer.shift();
    // reconciliação: ack do servidor descarta inputs já processados
    const ack = snapshot.player?.ackSeq;
    if (Number.isFinite(ack)) {
      this.ackSeq = Math.max(this.ackSeq, ack);
      this.pending = this.pending.filter((p) => p.input.seq > ack);
    }
    this.onSnapshot?.(snapshot);
    for (const evt of snapshot.events ?? []) this.onEvent?.(evt);
  }

  latest() { return this.buffer.at(-1)?.snapshot ?? null; }

  // Fase 42 — delay de interpolação ADAPTATIVO: base 110 ms + 2.2·jitter(EWMA)
  // + folga de RTT acima de 120 ms. Piso 95 ms (responsividade), teto 240 ms.
  recommendedDelay() {
    return adaptiveDelayMs({ jitterMs: this.arrival?.jitter ?? 0, rttMs: this.rtt ?? 60 });
  }

  // Interpolação entre os dois snapshots que cercam (agora - delayMs):
  // interpola posição do jogador local e dos demais atores; demais campos = mais recente.
  // Fase 42 — delayMs nulo → delay ADAPTATIVO (recommendedDelay); yaw dos
  // atores interpola pelo ARCO MAIS CURTO (nunca "dá volante" 360°).
  interpolate(delayMs = null) {
    if (this.buffer.length === 0) return null;
    if (this.buffer.length === 1) return this.buffer[0].snapshot;
    const now = performance.now() - (delayMs ?? this.recommendedDelay());
    let a = this.buffer[0], b = this.buffer[this.buffer.length - 1];
    for (let i = 0; i < this.buffer.length - 1; i++) {
      if (this.buffer[i].receivedAt <= now && this.buffer[i + 1].receivedAt >= now) {
        a = this.buffer[i]; b = this.buffer[i + 1];
        break;
      }
    }
    if (a === b) return a.snapshot;
    const span = b.receivedAt - a.receivedAt || 1;
    const alpha = Math.max(0, Math.min(1, (now - a.receivedAt) / span));
    const A = a.snapshot, B = b.snapshot;
    const lerp = (x, y) => x + (y - x) * alpha;
    const view = { ...B };
    if (B.player && A.player) {
      view.player = {
        ...B.player,
        x: lerp(A.player.x, B.player.x),
        y: lerp(A.player.y, B.player.y),
        z: lerp(A.player.z, B.player.z),
      };
    } else view.player = B.player;
    if (B.others) {
      const byId = new Map((A.others ?? []).map((o) => [o.id, o]));
      view.others = B.others.map((o) => {
        const prev = byId.get(o.id);
        if (!prev) return o;
        // Fase 42 — posição linear + yaw pelo arco curto (rotação sem pop)
        return { ...o, x: lerp(prev.x, o.x), y: lerp(prev.y, o.y), z: lerp(prev.z, o.z), yaw: angleLerp(prev.yaw ?? o.yaw, o.yaw, alpha) };
      });
    }
    // Fauna de gameplay: lerp posicional + yaw pelo arco curto (como atores)
    if (B.gameAnimals) {
      const byIdF = new Map((A.gameAnimals ?? []).map((g) => [g.id, g]));
      view.gameAnimals = B.gameAnimals.map((g) => {
        const prev = byIdF.get(g.id);
        if (!prev) return g;
        return { ...g, x: lerp(prev.x, g.x), y: lerp(prev.y, g.y), z: lerp(prev.z, g.z), yaw: angleLerp(prev.yaw ?? g.yaw, g.yaw, alpha) };
      });
    }
    // Fase 4 — granadas: lerp posicional pelo mesmo par de snapshots
    if (B.grenades) {
      const byIdG = new Map((A.grenades ?? []).map((g) => [g.id, g]));
      view.grenades = B.grenades.map((g) => {
        const prev = byIdG.get(g.id);
        if (!prev) return g;
        return { ...g, x: lerp(prev.x, g.x), y: lerp(prev.y, g.y), z: lerp(prev.z, g.z) };
      });
    }
    return view;
  }

  sendInput(input) {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.pending.push({ input, sentAt: performance.now() });
    if (this.pending.length > 90) this.pending.shift();
    this.socket.send(JSON.stringify({ type: 'input', input: { ...input, clientDt: 1 / 30, rtt: this.rtt ?? undefined } }));
  }
  start(entry) {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'start', entry }));
  }

  // Task 53 — salto de porta do trem do ZU (entrada oficial): o servidor valida
  // a janela das portas e aplica a pose pura compartilhada (zero confiança).
  sendDoorJump() {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'door_jump' }));
  }
  // Counterplay do Zu (cinto no acidente / máscara no gás): o servidor
  // valida janela e a bordo; cliente só pede.
  sendZuCounterplay(action) {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'zu_counterplay', action }));
  }

  // Fase 7 — sala privada: cria sala squad e devolve código de convite
  createPrivate() {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'create_private' }));
  }
  joinPrivate(code) {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'join_private', code }));
  }

  // Fase 8 — identidade do operativo: guarda e envia em LOBBY (id validado no servidor)
  setOperative(operativeId) {
    this.operativeId = operativeId;
    this.#sendOperative();
  }
  #sendOperative() {
    if (!this.operativeId || this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'set_operative', operativeId: this.operativeId }));
  }

  dispose() {
    this.closed = true;
    clearInterval(this.pingTimer);
    this.pingTimer = null;
    this.socket?.close();
  }
}
