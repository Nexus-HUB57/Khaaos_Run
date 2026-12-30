// Khaaos Run — HUD tático (estilo FreeFire): barras, munição, minimapa, killfeed,
// crosshair dinâmico, prompts de interação, modais ZU/fim e controles touch.
import { RARITIES } from '../shared/weapons.js';
import { WEAPONS3D, DBNO } from './sim3d.js';
import { getOperativeAbility } from './operativeAbilities.js';
import { buildAtaSteps, ATA_STEP_MS } from './courtAta.js';
import { MYTHIC_SKIN, MYTHIC_STAGE_NAMES, mythicSkinFor } from './attachments3d.js'; // Fase 30/32 — anexos + míticas por arma
import { RateLimiter } from './perf3d.js'; // Fase 35 — throttle do minimapa (achado G4)
import { hudAuraFor, shiftAuraHex, weaponIconVars, crosshairVars, killfeedVars, damageVars, seasonIndexFor, minimapTintFor } from './aura3d.js'; // F36-39 — aura sazonal do HUD + ícone + mira + killfeed/dano + minimapa
import { tacticalProject, tacticalScale, tacticalMarkers, tacticalWorldFor } from './tacticalmap3d.js'; // F40 — mapa tático em tela cheia; Fase 12 — janela por mundo
import { POSTURE_LABEL } from './touchControls3d.js';
import { extractionZoneFor, rescueAlertAt, rescueCountdownAlertAt, rescueCountdownWarningAt } from './extraction3d.js'; // área de extração marcada com KR (Lucas 2026-12-18)
import { resolveScenario } from './scenarios.js'; // comandos mobile: rótulo do botão único de postura
import { drawKrOfficialEmblem } from './krEmblemOfficial.js'; // emblema oficial (nunca texto KR)
import { PACKBAG_SPACE_ITEMS, packbagOccupiesSpace, packbagIsDefense } from './packbagRules3d.js';
import { packbagVitalsIsSelected } from './vitalsProtocol3d.js';

const ATTACH_SHORTS = { mira4x: '4X', silenciador: 'SIL', magestendida: 'MAG', gripvertical: 'GRP' };

const $ = (sel) => document.querySelector(sel);
// Packbag em partida SINCRONIZADA com o QG (veredito Lucas 2026-12-24
// 14:21 -03: "Packbag sem os itens que selecionei no QG ... sistema não
// sincronizados"). Causa: o pop-up era só botões de ação estáticos e
// nunca lia a seleção salva no QG (KR_WARBAG_V1, #663: grade de 5
// espaços, stack por item, faca nível 1 no coldre). Agora cada abertura
// relê o aparelho e mostra exatamente o que foi selecionado — item
// desconhecido/travado não entra, nada é inventado. Mapa id→nome espelha
// WARI_ARSENAL (platformEntry3d, chunk bootstrap — importar daqui criaria
// ciclo de chunk); teste de deriva pina os dois lados.
export const PACKBAG_QG_KEY = 'KR_WARBAG_V1';
export const PACKBAG_QG_SPACES = 5;
export const PACKBAG_SPACE_ITEM_IDS = PACKBAG_SPACE_ITEMS;
// Lucas 2026-12-27 (resumo): os 5 espaços são normalmente armamentos e
// explosivos; constantes/medicamentos/munições vivem embaixo, sem espaço.
export const PACKBAG_QG_ITEMS = Object.freeze({
  pistola: 'Pistola 9MM', rifle: 'Rifle de Assalto', escopeta: 'Escopeta de Trincheira',
  kit: 'Kit de Primeiros Socorros', bandagem: 'Bandagem de Campo', adrenalina: 'Adrenalina',
  energetico: 'Energético', granada: 'Granada', mina: 'Mina Terrestre',
});
// Armas equipáveis da Packbag: item do QG → arma da sim; faca do coldre
// sempre presente (Lucas 2026-12-25: "faca não encontrada").
export const PACKBAG_QG_WEAPONS = Object.freeze({
  pistola: 'g19', rifle: 'm4', escopeta: 'shotgun', faca: 'faca', kravmaga: 'kravmaga',
});
// Armas pilhadas fora do Arsenal do QG (Lucas, 2026-12-29: tudo que
// pilhar continua comigo até o GAME OVER) — nome/figura por família.
export const PACKBAG_WEAPON_NAMES = Object.freeze({
  g19: 'Pistola 9MM', m4: 'Fuzil de Assalto M4', ar47: 'Fuzil de Assalto AR-47',
  mp5: 'Submetralhadora MP5', barrett: 'Barrett MRAD MK22',
  pulse: 'Rifle de Pulso General', shotgun: 'Shotgun Breach SG-12',
  lmg: 'LMG Skeetw MG-6', sucata: 'Lança de Sucata',
});
const PACKBAG_WEAPON_ARSENAL_ID = Object.freeze({ g19: 'pistola', m4: 'rifle', shotgun: 'escopeta' });
// Mesma figura escolhida na War'I (Lucas 2026-12-27): Packbag não é lista
// de nomes — cada produto é reconhecido pela imagem oficial do Arsenal.
export const PACKBAG_QG_IMAGES = Object.freeze({
  pistola: 'assets/qg-wari/item-pistola.webp', rifle: 'assets/qg-wari/item-rifle.webp',
  escopeta: 'assets/qg-wari/item-escopeta.webp', kit: 'assets/qg-wari/item-kit.webp',
  bandagem: 'assets/qg-wari/item-bandagem.webp', adrenalina: 'assets/qg-wari/item-adrenalina.webp',
  agua: 'assets/qg-wari/item-agua.webp', racao: 'assets/qg-wari/item-racao.webp',
  energetico: 'assets/qg-wari/item-energetico.webp', granada: 'assets/qg-wari/item-granada.webp',
  mina: 'assets/qg-wari/item-mina.webp', agua: 'assets/qg-wari/item-agua.webp',
  racao: 'assets/qg-wari/item-racao.webp', faca: 'assets/qg-wari/item-faca.webp',
  kravmaga: 'assets/qg-wari/item-kravmaga.webp', lanterna: 'assets/qg-wari/item-lanterna.webp',
  muro: 'assets/qg-wari/item-muro.webp', gloo: 'assets/qg-wari/item-muro.webp', 'mascara-gas': 'assets/qg-wari/item-mascara-gas.webp',
  municoes: 'assets/qg-wari/item-carregador.webp',
  colete: 'assets/qg-wari/item-colete.webp', capacete: 'assets/qg-wari/item-capacete.webp',
  ar47: 'assets/qg-wari/item-rifle.webp', mp5: 'assets/qg-wari/item-rifle.webp',
  barrett: 'assets/qg-wari/item-rifle.webp', pulse: 'assets/qg-wari/item-rifle.webp',
  lmg: 'assets/qg-wari/item-rifle.webp', sucata: 'assets/qg-wari/item-faca.webp',
  luva: 'assets/qg-wari/item-luva.webp', joelheira: 'assets/qg-wari/item-joelheira.webp', coturno: 'assets/qg-wari/item-coturno.webp',
});
export const PACKBAG_HOLSTER = Object.freeze([
  Object.freeze({ id: 'agua', name: 'Água', note: 'Coldre · infinita' }),
  Object.freeze({ id: 'racao', name: 'Ração de Campanha', note: 'Coldre · infinita' }),
  Object.freeze({ id: 'faca', name: 'Faca Nível 1', note: 'Coldre · constante' }),
  Object.freeze({ id: 'kravmaga', name: 'Kravmaga', note: 'Habilidade nata' }),
  Object.freeze({ id: 'lanterna', name: 'Lanterna', note: 'Coldre · constante' }),
  Object.freeze({ id: 'mascara-gas', name: 'Máscara de Gás', note: 'Coldre · constante' }),
  Object.freeze({ id: 'muro', name: 'Muro de Proteção', note: 'Coldre · 1 por Ring' }),
  Object.freeze({ id: 'kit', name: 'Kit de Primeiros Socorros', note: 'Constante · recupera 100%' }),
  Object.freeze({ id: 'bandagem', name: 'Bandagem de Campo', note: 'Constante · recupera 50%' }),
  Object.freeze({ id: 'adrenalina', name: 'Adrenalina', note: 'Constante · recupera 25%' }),
  Object.freeze({ id: 'energetico', name: 'Energético', note: 'Constante · como água · recupera 200' }),
  Object.freeze({ id: 'municoes', name: 'Munições', note: 'Coldre · número total' }),
  Object.freeze({ id: 'colete', name: 'Colete', note: 'Coldre · nível 1 protege 25%' }),
  Object.freeze({ id: 'capacete', name: 'Capacete', note: 'Coldre · nível 1 protege 25%' }),
  Object.freeze({ id: 'luva', name: 'Luva Tática', note: 'Defesa · equipa junto' }),
  Object.freeze({ id: 'joelheira', name: 'Joelheira', note: 'Defesa · equipa junto' }),
  Object.freeze({ id: 'coturno', name: 'Coturno', note: 'Defesa · equipa junto' }),
]);
export const PACKBAG_INNATE = PACKBAG_HOLSTER;
export function packbagQgSelection(raw) {
  const entries = Array.isArray(raw?.items)
    ? raw.items
    : [raw?.armory, raw?.safe, raw?.life].filter(Boolean).map((id) => ({ id, qty: 1 }));
  const byId = new Map();
  for (const entry of entries) {
    const name = PACKBAG_QG_ITEMS[entry?.id];
    if (!name || !packbagOccupiesSpace(entry.id)) continue; // kit/máscara/etc. são constantes
    const qty = Math.max(1, Math.min(99, Math.floor(Number(entry?.qty) || 1)));
    const prev = byId.get(entry.id);
    if (prev) prev.qty = Math.min(99, prev.qty + qty);
    else if (byId.size < PACKBAG_QG_SPACES) byId.set(entry.id, { id: entry.id, name, qty });
  }
  return [...byId.values()];
}
export function packbagQgLoadout(raw) { return packbagQgSelection(raw); }
// Segmento superior AO VIVO: seleção do QG + pilhagem que está nos slots
// e no inventário agora (arma pilhada fora do Arsenal aparece também).
// Sem jogador (boot), cai na seleção do QG. Teto de 5 espaços mantido.
export function packbagLiveItems(raw, player) {
  const items = packbagQgSelection(raw).map((item) => ({ ...item }));
  if (!player) return items;
  const byWeapon = new Map(items
    .filter((item) => PACKBAG_QG_WEAPONS[item.id])
    .map((item) => [PACKBAG_QG_WEAPONS[item.id], item]));
  for (const slot of [1, 2, 4]) {
    const weaponId = player.slots?.[slot];
    if (!weaponId || weaponId === 'faca' || weaponId === 'kravmaga') continue;
    if (byWeapon.has(weaponId)) continue;
    const id = PACKBAG_WEAPON_ARSENAL_ID[weaponId] ?? weaponId;
    const existing = items.find((item) => item.id === id);
    if (existing) { byWeapon.set(weaponId, existing); continue; }
    if (items.length >= PACKBAG_QG_SPACES) {
      // Grade cheia: a arma pilhada em mão ocupa o lugar da seleção que
      // não está mais nos slots — nada some da tela sem estar no corpo.
      const stale = items.findIndex((item) => PACKBAG_QG_WEAPONS[item.id]
        && !Object.values(player.slots ?? {}).includes(PACKBAG_QG_WEAPONS[item.id]));
      if (stale < 0) continue;
      items.splice(stale, 1);
    }
    const entry = { id, name: PACKBAG_WEAPON_NAMES[weaponId] ?? weaponId, qty: 1, looted: true };
    items.push(entry); byWeapon.set(weaponId, entry);
  }
  for (const [id, qty] of [['granada', player.inventory?.frag], ['mina', player.inventory?.mine]]) {
    if (!(qty > 0) || items.some((item) => item.id === id)) continue;
    if (items.length < PACKBAG_QG_SPACES) {
      items.push({ id, name: PACKBAG_QG_ITEMS[id], qty, looted: true });
    }
  }
  return items.slice(0, PACKBAG_QG_SPACES);
}
export function packbagQgLines(raw) {
  const items = packbagQgSelection(raw);
  const lines = items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name));
  for (let slot = items.length; slot < PACKBAG_QG_SPACES; slot += 1) lines.push('Espaço livre');
  lines.push(...PACKBAG_HOLSTER.map((i) => `${i.name} — ${i.note.toLowerCase()}`));
  return { used: items.length, spaces: PACKBAG_QG_SPACES, lines, holster: PACKBAG_HOLSTER.map((i) => i.id) };
}


// Reteste 09-12 — texto do status do escudo de pouso (função pura, testável
// headless): o escudo existe no portal (15 s desde o start) e no trem
// (renovado no desbloqueio), mas a exibição vivia dentro de
// updateTrainHud, gated por `info` — que só existe quando há trem. O
// portal nunca exibia o escudo. `shieldS` é o tempo restante em segundos;
// `wagonOf` é o vagão do jogador (null no portal); `outside` é true quando
// o jogador está fora do anel (null = desconhecido, online); `wagons` é o
// total de vagões. Retorna null quando não há escudo ativo.
// Comboio: o MESMO texto com o vocabulário do veículo — `vehicleWord`
// ('VAGÃO' no trem, 'CAMINHÃO' no comboio) e `shieldWord` ('ESCUDO ZU' no
// trem/portal, 'ESCUDO COMBOIO' no comboio). Defaults preservam o texto do
// trem bit a bit (contrato pinado em teste).
export function shieldStatusText({ shieldS, wagonOf, outside, wagons, vehicleWord = 'VAGÃO', shieldWord = 'ESCUDO ZU' }) {
  if (!((shieldS ?? 0) > 0)) return null;
  const s = Math.ceil(shieldS);
  const zoneMsg = outside === false ? 'DENTRO DA ZONA SEGURA' : 'ADENTRE A ZONA SEGURA';
  // Veredito 2026-12-14: o escudo de pouso só existe EM SOLO — exibir
  // "VAGÃO 1/10" junto de "EM SOLO" é contradição no HUD. O veículo é
  // vocabulário de bordo; depois do desembarque ele sai do status.
  // (wagonOf/wagons/vehicleWord seguem na assinatura p/ compatibilidade.)
  void wagonOf; void wagons; void vehicleWord;
  return `${shieldWord} ${s}s // ${zoneMsg}`;
}

// BUG 1 — Reteste 09-12 (portal): texto do status quando o escudo de pouso
// expira SEM trem. No portal não há `info` (trainT null) nem fase
// 'grace'/'combate' para sobrescrever #matchStatus, então o último banner
// do escudo ("ESCUDO ZU 1s", o teto do último segundo) ficava congelado no
// HUD até o fim da partida — a mecânica expira certo (sim #stepZuShields
// zera zuShieldT em 15 s, sem rearme no portal), só a exibição travava.
// No portal o pós-escudo é combate livre: nunca houve trava de combate
// (trainT null → #combatLocked() false desde o start). Retorna null quando
// não há nada a substituir: escudo nunca exibido nesta partida
// (`shieldShown`), partida encerrada, espectador, ou o status pós-escudo já
// foi escrito (`combatStatusSet` — o mesmo flag do ramo 'combate' do trem;
// restart recarrega a página, então os flags nascem falsos por partida).
// Função pura, testável headless (mesmo padrão de shieldStatusText).
export function shieldExpiredStatusText({ shieldShown, ended, spectating, combatStatusSet }) {
  if (!shieldShown || ended || spectating || combatStatusSet) return null;
  return 'COMBATE LIVRE // RING';
}

// HUD mobile (veredito G100 2026-12-17, "rastreador fantasma"): o
// minimapa desenhava o mundo inteiro — 914 m em 104 px virava poeira
// de pontos ilegível. Agora é RADAR centrado no jogador: janela de
// 480 m de diâmetro (contatos/loot/terminais legíveis); a leitura
// completa do ring continua no mapa tático (tecla M, F40).
export const MINIMAP_VIEW_M = 480;
export function minimapViewM(worldM) {
  return worldM > 0 ? Math.min(worldM, MINIMAP_VIEW_M) : MINIMAP_VIEW_M;
}

// Mapa/perímetros (veredito G100 2026-12-21, Lucas: "o mapa não
// centraliza ... ele precisa mostrar melhor os perímetros"): o jogador
// já era o centro matemático, mas o canvas interno (196 px) exibido a
// 72/88 px no celular encolhia seta e traços a <5 px visíveis. Toda
// espessura/marcador passa a ser compensado pela razão canvas/tela —
// decisão PURA, testável headless.
export function minimapUnit(size, cssSize) {
  return size > 0 && cssSize > 0 ? size / cssSize : 1;
}

// Perímetro circular (zona segura atual/alvo, resgate): a borda está na
// janela do radar? Se não, direção do ponto de borda mais próximo e
// distância até ele — dentro da zona aponta para fora (rumo à borda),
// fora aponta para o centro (rumo à segurança).
export function minimapCircleIndicator(player, center, radius, viewM) {
  const dx = player.x - center.x, dz = player.z - center.z;
  const d = Math.hypot(dx, dz);
  const inside = d <= radius;
  const distanceM = Math.abs(radius - d);
  let dirX = 0, dirZ = -1; // no centro exato: norte
  if (d > 0.001) {
    const s = inside ? 1 / d : -1 / d;
    dirX = dx * s; dirZ = dz * s;
  }
  return { visible: distanceM <= viewM / 2, inside, distanceM, dirX, dirZ };
}

// Perímetro quadrado do mundo/arena (half = size/2 do layout): mesma
// gramática — borda mais próxima, direção e distância.
export function minimapSquareIndicator(player, half, viewM) {
  const nx = Math.max(-half, Math.min(half, player.x));
  const nz = Math.max(-half, Math.min(half, player.z));
  const inside = Math.abs(player.x) <= half && Math.abs(player.z) <= half;
  let dirX, dirZ, distanceM;
  if (inside) {
    const edges = [
      { d: half - player.x, x: 1, z: 0 }, { d: player.x + half, x: -1, z: 0 },
      { d: half - player.z, x: 0, z: 1 }, { d: player.z + half, x: 0, z: -1 },
    ].sort((a, b) => a.d - b.d)[0];
    distanceM = edges.d; dirX = edges.x; dirZ = edges.z;
  } else {
    const dx = nx - player.x, dz = nz - player.z;
    distanceM = Math.hypot(dx, dz);
    dirX = distanceM > 0 ? dx / distanceM : 0;
    dirZ = distanceM > 0 ? dz / distanceM : -1;
  }
  return { visible: distanceM <= viewM / 2, inside, distanceM, dirX, dirZ };
}

// HUD organizado (Lucas 2026-12-18 noite): bússola do topo-centro.
// Convenção do jogo: yaw 0 = -z = norte; girar p/ a direita (leste)
// diminui o yaw — o rumo em graus (sentido horário a partir do norte)
// é -yaw. Decisão PURA, testável headless.
export const COMPASS_PX_PER_DEG = 2;
export function compassHeadingDeg(yaw) {
  if (!Number.isFinite(yaw)) return 0;
  const deg = (-yaw * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}
export function compassLabel(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return points[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}
// Deslocamento da fita: o rumo atual fica sob a agulha central. A fita
// cobre -180..540 (três voltas de marcas) p/ nunca mostrar a emenda.
export function compassTapeOffsetPx(yaw) {
  return -(180 + compassHeadingDeg(yaw)) * COMPASS_PX_PER_DEG;
}

export class HUD {
  constructor({ sim, seed, onEntry, onRestart, onReplayExport }) {
    this.sim = sim; this.seed = seed;
    this.onEntry = onEntry; this.onRestart = onRestart; this.onReplayExport = onReplayExport;
    this.minimap = $('#minimap');
    this.mmCtx = this.minimap?.getContext('2d');
    this.lastHeartbeat = 0;
    this.damageFlash = 0;
    this._dropStartAlt = null; // Hotfix spawn/altímetro — altitude de início
    // da queda atual: escala do altímetro (salto do trem ≈6 m, airdrop 140 m).
    this.hitmarkerT = 0;
    // Fase 35 — minimapa a 30 Hz (canvas 2D full-redraw a 60+ Hz custava
    // real em touch sem ganho perceptível — achado G4 da revisão GFX/UX)
    this.mmLimiter = new RateLimiter(33);
    this.auraCombat = null; // F39 — vars da temporada p/ killfeed/números (decisão PURA no update)
    this.mapOpen = false;   // F40 — estado do mapa tático (toggle tecla M / botão)
    // HUD clean (Lucas 2026-12-18): no touch o topo lê só o essencial
    // (relógio/vivos/pulso curto); nome de música nunca ocupa a tela.
    this.cleanTouch = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    this.nowPlayingLabel = null;
    this.#buildCompass();
    this.#bindButtons();
  }

  #bindButtons() {
    $('#beltBtn')?.addEventListener('click', () => { this.uiClick(); this.onEntry('belt'); });
    $('#rushBtn')?.addEventListener('click', () => { this.uiClick(); this.onEntry('rush'); });
    $('#endBtn')?.addEventListener('click', () => { this.uiClick(); this.onRestart(); });
    $('#replayBtn')?.addEventListener('click', () => this.onReplayExport?.());
    $('#mapBtn')?.addEventListener('click', () => { this.uiClick(); this.toggleMap(); }); // F40 — mapa tático (touch)
    // HUD clean: o mapa mínimo É o botão do mapa tático (sem botão MAPA
    // ocupando a topbar no celular).
    this.minimap?.parentElement?.addEventListener?.('click', () => { this.uiClick(); this.toggleMap(); });
    $('#viewBtn')?.addEventListener('click', () => { this.uiClick(); this.onViewToggle?.(); }); // Task 62 — 1ª/3ª pessoa (touch)
    $('#seedInput').value = this.seed;
    $('#seedInput')?.addEventListener('change', (e) => {
      this.onRestart(e.target.value.trim() || this.seed);
    });
    // Comandos mobile (Lucas 2026-12-15): todo botão de ação responde no
    // pointerdown com feedback visual (.pressed) + vibração curta — o
    // comando entra na primeira tentativa e o jogador SENTE que entrou.
    // pointer events cobrem toque e mouse; touch* fica como rede de
    // segurança p/ navegadores sem pointer events no botão.
    const buzz = () => { try { globalThis.navigator?.vibrate?.(8); } catch { /* sem háptico */ } };
    const bindHold = (btn, key) => {
      if (!btn || !key) return;
      const set = (v) => (e) => {
        e.preventDefault?.();
        this.touchState ??= {};
        if (this.touchState[key] !== v) { this.touchState[key] = v; if (v) buzz(); }
        btn.classList?.toggle('pressed', v);
      };
      btn.addEventListener('pointerdown', set(true));
      btn.addEventListener('pointerup', set(false));
      btn.addEventListener('pointercancel', set(false));
      btn.addEventListener('pointerleave', set(false));
      btn.addEventListener('touchstart', set(true), { passive: false });
      btn.addEventListener('touchend', set(false), { passive: false });
      btn.addEventListener('touchcancel', set(false), { passive: false });
      btn.addEventListener('contextmenu', (e) => e.preventDefault?.());
    };
    document.querySelectorAll('[data-key]').forEach(btn => bindHold(btn, btn.dataset.key));
    // HUD Packbag (Lucas 2026-12-18 noite): pop-up lateral que só aparece
    // quando acionado; usar um item fecha (voltar ao combate limpo).
    this.packbagOpen = false;
    const packbagBtn = $('#packbagBtn');
    packbagBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault?.(); buzz();
      this.togglePackbag();
    });
    $('#packbagClose')?.addEventListener('pointerdown', (e) => {
      e.preventDefault?.(); buzz();
      this.togglePackbag(false);
    });
    document.querySelectorAll('#packbagPanel [data-key]').forEach(btn => {
      btn.addEventListener('pointerup', () => this.togglePackbag(false));
    });
    // Arma da Packbag é BOTÃO: toque equipa (delegação — a lista é
    // repintada a cada abertura). Sem isto eram divs mortas no G100.
    $('#packbagPanel')?.addEventListener('pointerdown', (e) => {
      const btn = e.target?.closest?.('[data-packbag-weapon],[data-packbag-use]');
      if (!btn) return;
      e.preventDefault?.(); buzz();
      // Feedback imediato no dedo (Lucas 2026-12-28: "Packbag estática"):
      // a figura acende/escala no toque, antes de qualquer repintura/fecho.
      btn.classList?.add('pressed');
      globalThis.setTimeout?.(() => btn.classList?.remove('pressed'), 190);
      const ok = btn.dataset.packbagWeapon
        ? this.onPackbagWeaponTap?.(btn.dataset.packbagWeapon)
        : this.onPackbagItemTap?.(btn.dataset.packbagUse);
      // Defesa/máscara/cantil/ração: toque muda ESTADO — repinta e mantém
      // aberto p/ a borda de selecionado aparecer na hora (Lucas 2026-12-28).
      if (ok && btn.dataset.packbagUse && ['colete','capacete','luva','joelheira','coturno','mascara-gas','agua','racao'].includes(btn.dataset.packbagUse)) this.renderPackbagQg();
      else if (ok) this.togglePackbag(false);
      else this.renderPackbagQg();
    });
    // Lanterna do Packbag (Lucas 2026-12-18 noite): toggle, não hold —
    // sem data-key (não entra no bindHold nem fecha como item de uso
    // antes de refletir o estado); acender/apagar fecha o pop-up e o
    // botão guarda o estado p/ quando a Packbag reabrir.
    this.flashlightOn = false;
    $('#packbagPanel')?.addEventListener('pointerdown', (e) => {
      if (!e.target?.closest?.('#flashlightBtn')) return;
      e.preventDefault?.(); buzz();
      const next = this.onFlashlightTap?.();
      if (typeof next === 'boolean') this.setFlashlightUI(next);
      this.togglePackbag(false);
    });
    // Chips do painel (granada/gloo/kit/habilidade) também são botões:
    // tocar no ícone usa o recurso — nada preso a G/F/H/Q no celular.
    document.querySelectorAll('[data-tap]').forEach(chip => bindHold(chip, chip.dataset.tap));
    // Botão contextual de coleta: o prompt junto do objeto É o botão
    // (segurar revive/canaliza, igual segurar E no desktop).
    bindHold($('#interactPrompt'), 'interact');
    // Botão único de postura: 1 toque agacha, 2 deita, toque levanta
    // (gramática em touchControls3d; main3d decide e devolve o estado).
    const postureBtn = $('#postureBtn');
    postureBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault?.(); buzz();
      postureBtn.classList?.add('pressed');
      this.onPostureTap?.();
    });
    const postureUp = () => postureBtn?.classList?.remove('pressed');
    postureBtn?.addEventListener('pointerup', postureUp);
    postureBtn?.addEventListener('pointercancel', postureUp);
    // Tocar no painel da arma troca o slot (1↔2), como no FreeFire.
    const weaponPanel = $('#weaponPanel');
    weaponPanel?.addEventListener('pointerdown', (e) => {
      // chips internos têm ação própria — não trocar de arma junto
      if (e.target?.closest?.('[data-tap]')) return;
      buzz();
      weaponPanel.classList?.add('pressed');
      this.onWeaponTap?.();
    });
    const weaponUp = () => weaponPanel?.classList?.remove('pressed');
    weaponPanel?.addEventListener('pointerup', weaponUp);
    weaponPanel?.addEventListener('pointercancel', weaponUp);
    // joystick touch
    const stick = $('#joyBase'), knob = $('#joyKnob');
    if (stick && knob) {
      this.joy = { active: false, dx: 0, dy: 0, id: null };
      const start = (e) => {
        this.joy.active = true; this.joy.id = e.pointerId;
        this._stickRect = null; // Task 61 — re-medir a cada toque (rotação de tela/barra do navegador)
        try { stick.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético/encerrado: segue sem captura */ }
        this.#joyMove(e);
      };
      stick.addEventListener('pointerdown', start);
      stick.addEventListener('pointermove', (e) => { if (this.joy.active && e.pointerId === this.joy.id) this.#joyMove(e); });
      const end = (e) => {
        if (e.pointerId !== this.joy.id) return;
        this.joy.active = false; this.joy.dx = 0; this.joy.dy = 0; this.joy.id = null;
        knob.style.transform = 'translate(-50%,-50%)';
      };
      stick.addEventListener('pointerup', end);
      stick.addEventListener('pointercancel', end);
      // Task 61 — joystick "grudado" (app em segundo plano/aba perdida) solta
      // sozinho: blur/visibilitychange liberam SEM depender de pointermove
      // (segurar o dedo parado é movimento legítimo — nada de timeout aqui).
      // globalThis/?. — o ambiente de teste (mock DOM puro Node) não tem window.
      const releaseAll = () => {
        this.joy.active = false; this.joy.dx = 0; this.joy.dy = 0; this.joy.id = null;
        knob.style.transform = 'translate(-50%,-50%)';
        this.look && (this.look.active = false, this.look.id = null);
        if (this.touchState) for (const k of Object.keys(this.touchState)) this.touchState[k] = false;
        document.querySelectorAll?.('.tbtn.pressed, #interactPrompt.pressed')?.forEach?.(el => el.classList?.remove('pressed'));
      };
      globalThis.addEventListener?.('blur', releaseAll);
      document.addEventListener?.('visibilitychange', () => { if (document.hidden) releaseAll(); });
    }
    // Task 67 — slide-to-aim nos botões de COMBATE (fire/ads), padrão Free Fire:
    // pressionar e ARRASTAR ajusta a mira mantendo a ação (tap puro segue
    // disparando/mirando). O browser captura o toque implicitamente ao botão —
    // os pointermove continuam chegando a ele durante o arrasto.
    for (const ckey of ['fire', 'ads']) {
      const cbtn = document.querySelector(`[data-key="${ckey}"]`);
      if (!cbtn) continue;
      let last = null;
      cbtn.addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; });
      cbtn.addEventListener('pointermove', (e) => {
        if (!last) return;
        const ddx = e.clientX - last.x, ddy = e.clientY - last.y;
        if (!ddx && !ddy) return;
        last = { x: e.clientX, y: e.clientY };
        this.onLook?.(ddx, ddy);
      });
      const dropBtn = () => { last = null; };
      cbtn.addEventListener('pointerup', dropBtn);
      cbtn.addEventListener('pointercancel', dropBtn);
    }
    // Task 61 — look/aim touch (pad): arrastar qualquer área livre gira a
    // câmera (yaw + pitch), a MESMA convenção/clamp do mousemove (main3d.initInput).
    // Multi-touch seguro: pointerId próprio, independente do joystick.
    const pad = $('#lookPad');
    if (pad) {
      this.look = { active: false, id: null, lx: 0, ly: 0 };
      pad.addEventListener('pointerdown', (e) => {
        if (this.look.active) return; // um dedo só no olhar
        this.look.active = true; this.look.id = e.pointerId;
        this.look.lx = e.clientX; this.look.ly = e.clientY;
        try { pad.setPointerCapture(e.pointerId); } catch { /* idem joystick */ }
      });
      pad.addEventListener('pointermove', (e) => {
        if (!this.look.active || e.pointerId !== this.look.id) return;
        const dx = e.clientX - this.look.lx, dy = e.clientY - this.look.ly;
        this.look.lx = e.clientX; this.look.ly = e.clientY;
        if (dx || dy) this.onLook?.(dx, dy);
      });
      const endLook = (e) => {
        if (e.pointerId !== this.look.id) return;
        this.look.active = false; this.look.id = null;
      };
      pad.addEventListener('pointerup', endLook);
      pad.addEventListener('pointercancel', endLook);
    }
  }
  #joyMove(e) {
    const r = this._stickRect ??= $('#joyBase').getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    this.joy.dx = dx; this.joy.dy = dy;
    const knob = $('#joyKnob');
    knob.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
  }
  uiClick() { this.audio?.ui?.(); }

  // ---------- Fase 40 — mapa tático em tela cheia ----------
  // Toggle por tecla M (main3d binda o keydown) ou botão MAPA (touch). O jogo
  // NUNCA pausa: overlay translúcido sobre a partida viva (assinatura
  // Free Fire). Redesenho a 30 Hz enquanto aberto (mesmo mmLimiter do radar).
  toggleMap(force) {
    const el = $('#tacticalMap');
    if (!el) return false;
    this.mapOpen = typeof force === 'boolean' ? force : !this.mapOpen;
    el.classList.toggle('hidden', !this.mapOpen);
    el.setAttribute('aria-hidden', this.mapOpen ? 'false' : 'true');
    if (this.mapOpen) this.#drawTacticalMap();
    return this.mapOpen;
  }

  closeMap() { if (this.mapOpen) this.toggleMap(false); }

  #drawTacticalMap() {
    const canvas = $('#tacticalCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;                          // resolução interna 720
    const s = this.sim, p = s.player;
    // F40 — MESMO tint sazonal do radar (F39): a estação tinge fundo/grade/
    // moldura; semáforos funcionais nunca mudam.
    const tint = minimapTintFor(seasonIndexFor(new Date()));
    const frame = $('#tacticalFrame');
    if (frame) {
      frame.classList.add('seasonal');
      frame.style.setProperty('--mm-edge', tint.edge);
      $('#tacticalSub').textContent = `${s.ring?.pulse != null ? `PULSO ${String(s.ring.pulse).padStart(2, '0')} · ` : ''}${tint.id.toUpperCase()} · M PARA FECHAR`;
    }
    // Fase 12 — o mapa tático cobre o mundo (420 m na escala 1×; 939 m no CIGKV).
    const worldM = tacticalWorldFor(this.sim.scenario?.id ?? 'CIGKV');
    const scale = tacticalScale(size, worldM);
    const at = (x, z) => tacticalProject(x, z, size, worldM);
    ctx.clearRect(0, 0, size, size);
    // fundo + grade da estação (10 linhas — leitura de coordenadas)
    ctx.fillStyle = 'rgba(10,10,16,.88)';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = tint.grid; ctx.lineWidth = 1;
    const gridHalf = Math.floor((worldM / 2 - 10) / 50) * 50;
    for (let g = -gridHalf; g <= gridHalf; g += 50) {
      const a = at(g, -gridHalf), b = at(g, gridHalf);
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
      const c = at(-gridHalf, g), d = at(gridHalf, g);
      ctx.beginPath(); ctx.moveTo(c.px, c.py); ctx.lineTo(d.px, d.py); ctx.stroke();
    }
    // véu da estação (antes dos marcadores — semáforos intactos)
    ctx.fillStyle = tint.overlay;
    ctx.fillRect(0, 0, size, size);
    // distritos nomeados (círculo + rótulo — a leitura de SETOR é o ganho do mapa)
    const markers = tacticalMarkers({
      player: p, ring: s.ring, terminals: s.terminals,
      bots: s.bots, loot: s.loot, districts: this.sim.world?.districts ?? [],
      extraction: this.extractionZone(),
    });
    ctx.font = '10px monospace'; ctx.textAlign = 'center';
    for (const m of markers) if (m.kind === 'district') {
      const c = at(m.x, m.z);
      ctx.strokeStyle = 'rgba(122,90,158,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(c.px, c.py, m.r * scale, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(232,227,213,.6)';
      ctx.fillText(m.label, c.px, c.py - m.r * scale - 6);
    }
    // anel alvo (tracejado) + atual — SEMÁFOROS intocados
    for (const m of markers) if (m.kind === 'ringTarget') {
      const c = at(m.x, m.z);
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(255,107,44,.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.px, c.py, m.r * scale, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const m of markers) if (m.kind === 'ring') {
      const c = at(m.x, m.z);
      ctx.strokeStyle = 'rgba(200,255,61,.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c.px, c.py, m.r * scale, 0, 7); ctx.stroke();
    }
    // área de extração marcada com KR (Lucas 2026-12-18): último círculo
    // da Safe Zone tracejado + pátio KR nomeado no centro.
    for (const m of markers) if (m.kind === 'extraction') {
      const c = at(m.x, m.z);
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = m.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.px, c.py, m.finalR * scale, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      this.#drawKrMarker(ctx, c.px, c.py, m.r * scale, m.color);
      ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = m.color;
      ctx.fillText(m.name.toUpperCase(), c.px, c.py + Math.max(16, m.r * scale) + 12);
    }
    // terminais (verde ativo/cinza inativo — mesmo semáforo do radar)
    for (const m of markers) if (m.kind === 'terminal') {
      const c = at(m.x, m.z);
      ctx.fillStyle = m.active ? '#39ff88' : 'rgba(90,90,90,.5)';
      ctx.fillRect(c.px - 4, c.py - 4, 8, 8);
      if (m.active) { ctx.strokeStyle = '#39ff88'; ctx.lineWidth = 1; ctx.strokeRect(c.px - 7, c.py - 7, 14, 14); }
    }
    // loot ativo
    ctx.fillStyle = 'rgba(66,217,222,.8)';
    for (const m of markers) if (m.kind === 'loot') {
      const c = at(m.x, m.z);
      ctx.fillRect(c.px - 1.5, c.py - 1.5, 3, 3);
    }
    // contatos revelados (mesmo gate determinístico do radar)
    ctx.fillStyle = '#ffb52e';
    for (const m of markers) if (m.kind === 'recon') {
      const c = at(m.x, m.z);
      ctx.beginPath(); ctx.arc(c.px, c.py, 5, 0, Math.PI * 2); ctx.fill();
    }
    // jogador (seta girada pelo yaw — MESMA gramática do radar)
    // Task 62 — convenção corrigida: a seta aponta a DIREÇÃO DE MIRA (yaw 0 = −z = norte)
    for (const m of markers) if (m.kind === 'player') {
      const c = at(m.x, m.z);
      ctx.save();
      ctx.translate(c.px, c.py);
      ctx.rotate(-m.yaw);
      ctx.fillStyle = '#ffd28a';
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(6.5, 7.5); ctx.lineTo(0, 3.5); ctx.lineTo(-6.5, 7.5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  setAbility(operativeId, online = false) {
    this.operativeId = operativeId;
    this.abilityOnline = online;
    const ability = getOperativeAbility(operativeId);
    const name = $('#abilityName');
    const status = $('#abilityStatus');
    const chip = $('#operativeAbility');
    if (name) name.textContent = ability.name.toLocaleUpperCase('pt-BR');
    // Fase 8 — habilidade autoritativa também no online (cooldown vem do snapshot)
    if (status) status.textContent = 'Q · PRONTA';
    if (chip) chip.title = online
      ? `${ability.description} (autoritativa no servidor)`
      : ability.description;
  }

  // Task 62 — aviso grande e curto da troca de câmera (tecla V / botão ◉ VISTA)
  viewToast(msg) {
    if (typeof document === 'undefined') return;
    let el = document.getElementById('krViewToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'krViewToast';
      el.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);'
        + 'background:rgba(8,10,14,.92);border:1px solid #c8ff3d;color:#c8ff3d;'
        + 'font:700 13px/1 "Courier New",monospace;letter-spacing:.08em;padding:10px 18px;'
        + 'border-radius:4px;z-index:60;pointer-events:none;opacity:0;transition:opacity .18s;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(this._viewToastT);
    this._viewToastT = setTimeout(() => { el.style.opacity = '0'; }, 1400);
  }

  feed(who, msg, cls = '') {
    const el = document.createElement('div');
    el.className = `feed-entry ${cls}`;
    el.innerHTML = `<b>${who} //</b> ${msg}`;
    const list = $('#feedList');
    list.prepend(el);
    while (list.children.length > 6) list.lastChild.remove();
  }

  killfeed(killer, victim, head, isPlayerKill, knock = false) {
    const el = document.createElement('div');
    el.className = `kill-entry ${isPlayerKill ? 'mine' : ''}`;
    el.innerHTML = `<span>${killer}</span><i>${knock ? '◌ NOCAUTE' : head ? '☠ HEADSHOT' : '✕'}</i><span>${victim}</span>`;
    // F39 — festival sazonal: só as eliminações do PRÓPRIO jogador (a aura é
    // a skin EQUIPADA — ela celebra a eli do jogador, não o que ele assiste).
    // Variáveis injetadas no elemento: borda na IDENTIDADE (--kf-aura), ícone
    // no glow da ESTAÇÃO (--kf-season), ritmo da entrada pela temporada
    // (--kf-dur). Sem aura/mythic: killfeed neutro (custo 0).
    if (isPlayerKill && this.auraCombat) {
      el.classList.add('mythic');
      el.style.setProperty('--kf-aura', this.auraCombat.aura);
      el.style.setProperty('--kf-season', this.auraCombat.season);
      el.style.setProperty('--kf-dur', this.auraCombat.dur);
    }
    const list = $('#killfeed');
    list.prepend(el);
    while (list.children.length > 4) list.lastChild.remove();
    setTimeout(() => el.remove(), 6000);
  }

  hitmarker(head) {
    this.hitmarkerT = head ? .28 : .16;
    const hm = $('#hitmarker');
    hm.classList.toggle('head', !!head);
    hm.classList.add('show');
    clearTimeout(this._hmT);
    this._hmT = setTimeout(() => hm.classList.remove('show'), head ? 280 : 160);
  }

  update(dt, input) {
    const s = this.sim, p = s.player;
    this.#updateCompass(p.yaw);
    // barras
    $('#lifeBar').style.width = `${Math.max(0, p.life)}%`;
    $('#lifeValue').textContent = `${Math.max(0, Math.round(p.life))}`;
    const armorTotal = Math.max(0, p.armor + (p.temporaryArmor || 0));
    // Defesa é o MONTANTE somado das peças equipadas (um nível por tipo,
    // soma entre tipos — Lucas 2026-12-28): a barra lê na escala do
    // montante máximo equipado, não numa escala fixa de 100, e o número
    // mostra atual/máximo para a soma ficar legível no painel.
    const defenseMax = Math.max(0, Number.isFinite(p.defenseMax) ? p.defenseMax : 0);
    const armorScale = Math.max(1, defenseMax + (p.temporaryArmor || 0), armorTotal);
    $('#armorBar').style.width = `${Math.min(100, (armorTotal / armorScale) * 100)}%`;
    $('#armorValue').textContent = defenseMax > 0
      ? `${Math.round(armorTotal)}/${Math.round(defenseMax + (p.temporaryArmor || 0))}`
      : `${Math.round(armorTotal)}`;
    // Combate: nível do colete no título (L1 −25% / L2 −40% / L3 −55% corpo);
    // o rótulo do painel é a referência por extenso: Defesa.
    const vestLv = Math.max(0, Math.min(4, p.defenseLevels ? (p.defenseLevels.colete ?? 0) : (p.gear?.vest ?? 0))); // nível ESCOLHIDO, um por tipo
    const vestEl = $('#vestLabel');
    if (vestEl) vestEl.textContent = 'Defesa';
    const vestTitle = vestLv > 0
      ? `Defesa ${Math.round(armorTotal)}/${Math.round(defenseMax)} · Colete L${Math.min(3, vestLv)}: −${[0, 25, 40, 55][Math.min(3, vestLv)]}% dano no corpo (cabeça sem proteção)`
      : `Defesa ${Math.round(armorTotal)}/${Math.round(defenseMax)} · Sem colete`;
    $('#armorValue').title = p.temporaryArmor > 0
      ? `${vestTitle} · ${Math.round(p.armor)} de defesa + ${Math.round(p.temporaryArmor)} temporária`
      : vestTitle;
    $('#lifeBar').classList.toggle('low', p.life < 30);
    // Fome — referência sempre visível no painel (Lucas 2026-12-28)
    const hungerEl = $('#hungerBar');
    if (hungerEl) {
      const h = Number.isFinite(p.hunger) ? p.hunger : 100;
      hungerEl.style.width = `${Math.max(0, Math.min(100, h))}%`;
      const hv = $('#hungerValue');
      if (hv) {
        hv.textContent = `${Math.max(0, Math.round(h))}`;
        const food = p.inventory?.food ?? 0;
        hv.title = food > 0 ? `Rações/carne: ${food} (N comer)` : 'Sem comida';
      }
      const row = hungerEl.closest?.('.vitality-row') ?? hungerEl.parentElement?.parentElement;
      if (row) {
        row.classList.toggle('low', h < 45);
        row.classList.toggle('critical', h < 25);
      }
    }
    // Sede — referência sempre visível no painel (Lucas 2026-12-28)
    const thirstEl = $('#thirstBar');
    if (thirstEl) {
      const th = Number.isFinite(p.thirst) ? p.thirst : 100;
      thirstEl.style.width = `${Math.max(0, Math.min(100, th))}%`;
      const tv = $('#thirstValue');
      if (tv) {
        tv.textContent = `${Math.max(0, Math.round(th))}`;
        const water = p.inventory?.water ?? 0;
        tv.title = water > 0 ? `Água: ${water} (B beber)` : 'Sem água';
      }
      const trow = thirstEl.closest?.('.vitality-row') ?? thirstEl.parentElement?.parentElement;
      if (trow) {
        trow.classList.toggle('low', th < 40);
        trow.classList.toggle('critical', th < 22);
      }
    }
    // arma
    const w = WEAPONS3D[p.weapon];
    $('#weaponName').textContent = w?.name ?? '—';
    // Fase 30 — a cor segue a SKIN coletada (MÍTICA pinta o painel de rosa-caos)
    const rar = RARITIES[p.weaponSkin ?? w?.rarity] ?? RARITIES[w?.rarity] ?? null;
    $('#weaponName').style.color = rar?.color ?? '#e8e3d5';
    // Fase 37 — ÍCONE da arma no inventário: silhueta pela CATEGORIA da arma
    // e cor da raridade coletada (mesma fonte do #weaponName — leitura única
    // de "o que tenho na mão"). Sem skin mítica o ícone é neutro (custo 0);
    // com mítica, o festival sazonal entra no bloco do #mythicStage abaixo.
    const iconEl = $('#weaponIcon');
    if (iconEl) {
      iconEl.dataset.cat = w?.category ?? 'sidearm';
      iconEl.style.setProperty('--wi', rar?.color ?? '#e8e3d5');
    }
    const melee = w?.category === 'melee';
    $('#ammoMag').textContent = melee ? '∞' : String(p.ammoMag ?? 0);
    $('#ammoReserve').textContent = melee ? '' : `/ ${p.inventory.ammo[w?.ammo] ?? 0}`;
    // Fase 30/32 — faixa de anexos com CHIP de raridade (gasto→dourado) +
    // estágio da skin mítica da ARMA (catálogo MYTHIC_SKINS)
    const strip = $('#attachStrip');
    if (strip) {
      const atts = p.weaponAttachments ?? [];
      const attRars = p.attachmentRarities ?? [];
      strip.innerHTML = atts.map((a, i) => {
        const rc = RARITIES[attRars[i]]?.color ?? null;
        const title = `${ATTACH_SHORTS[a] ?? a}${attRars[i] ? ` · ${attRars[i]}` : ''}`;
        return `<i title="${title}"${rc ? ` style="border-color:${rc};box-shadow:0 0 5px ${rc}66"` : ''}>${ATTACH_SHORTS[a] ?? '?'}</i>`;
      }).join('');
      strip.classList.toggle('filled', atts.length > 0);
    }
    const mythicEl = $('#mythicStage');
    if (mythicEl) {
      const mDef = mythicSkinFor(p.weapon);
      const mythic = !!mDef && p.weaponSkin === MYTHIC_SKIN.id;
      mythicEl.classList.toggle('hidden', !mythic);
      // F36 — estado SAZONAL do HUD: quando há skin mítica equipada, o corpo
      // recebe data-aura + data-aura-season e as variáveis CSS (--aura/
      // --aura-season/--aura-dur) — a vinheta #auraVignette e o ritmo do
      // festival seguem a estação. Sem skin mítica: corpo limpo (custo 0,
      // decisão PURA de aura3d.hudAuraFor — testável headless).
      const aura = mythic ? hudAuraFor({ weaponId: p.weapon, weaponSkin: p.weaponSkin, mythicStage: p.mythicStage || 1 }) : null;
      if (mythic && aura) {
        mythicEl.textContent = `EV.${p.mythicStage || 1} · ${MYTHIC_STAGE_NAMES[(p.mythicStage || 1) - 1]}`;
        mythicEl.style.color = mDef.aura; // Fase 32 — badge na cor da aura da skin
        // Fase 34/36 — efeito SAZONAL por aura: anel de brilho girando +
        // shimmer de festival na cor PRÓPRIA da arma, RITMO da estação (CSS
        // lê --aura/--aura-dur; anima só quando o badge está visível).
        mythicEl.style.setProperty('--aura', mDef.aura);
        mythicEl.style.setProperty('--aura-season', shiftAuraHex(mDef.aura, aura.hueShift));
        mythicEl.style.setProperty('--aura-dur', String(aura.durMul));
        const body = document.body;
        if (body) {
          body.dataset.aura = mDef.aura;
          body.dataset.auraSeason = aura.season;
          body.style.setProperty('--aura', mDef.aura);
          body.style.setProperty('--aura-season', shiftAuraHex(mDef.aura, aura.hueShift));
        }
        // F39 — variáveis de COMBATE da temporada (killfeed + números de
        // dano): decisão PURA killfeedVars/damageVars (mesma fonte do
        // badge/vinheta/mira/ícone), consumidas por hud.killfeed (entries do
        // jogador) e pelo pool DamageNumbers3D (main3d repassa 1×/frame).
        const kfVars = killfeedVars(aura, mDef.aura);
        const dgVars = damageVars(aura, mDef.aura);
        this.auraCombat = kfVars && dgVars
          ? Object.freeze({ aura: kfVars.aura, season: kfVars.season, dur: kfVars.dur })
          : null;
        // Fase 37 — o ÍCONE da arma entra no festival: MESMAS variáveis da
        // temporada (decisão PURA weaponIconVars — fonte única com badge/
        // vinheta), glow e varredura na cor tingida pela estação. Sem mítica
        // ou sem hex válido: limpa e volta ao ícone neutro (custo 0).
        const iconVars = weaponIconVars(aura, mDef.aura);
        const iconEl2 = $('#weaponIcon');
        if (iconEl2) {
          if (iconVars) {
            iconEl2.classList.add('mythic');
            iconEl2.style.setProperty('--aura', iconVars.aura);
            iconEl2.style.setProperty('--aura-season', iconVars.season);
            iconEl2.style.setProperty('--aura-dur', iconVars.dur);
          } else {
            iconEl2.classList.remove('mythic');
            iconEl2.style.removeProperty('--aura');
            iconEl2.style.removeProperty('--aura-season');
            iconEl2.style.removeProperty('--aura-dur');
          }
        }
        // Fase 38 — a MIRA entra no festival: braços na cor da SKIN
        // (--ch-aura), ponto + glow na cor da ESTAÇÃO (--ch-season) e anel
        // cônico no ritmo --ch-dur (CSS do #crosshair.mythic). Elemento de
        // combate: decisão PURA crosshairVars (mesma fonte do badge/ícone);
        // sem hex válido → limpa e volta à mira neutra (custo 0).
        const chVars = crosshairVars(aura, mDef.aura);
        const chEl = $('#crosshair');
        if (chEl) {
          if (chVars) {
            chEl.classList.add('mythic');
            chEl.style.setProperty('--ch-aura', chVars.aura);
            chEl.style.setProperty('--ch-season', chVars.season);
            chEl.style.setProperty('--ch-dur', chVars.dur);
          } else {
            chEl.classList.remove('mythic');
            chEl.style.removeProperty('--ch-aura');
            chEl.style.removeProperty('--ch-season');
            chEl.style.removeProperty('--ch-dur');
          }
        }
      } else if (!mythic) {
        const body = document.body;
        if (body?.dataset.aura) {
          delete body.dataset.aura;              // volta ao HUD neutro (custo 0)
          delete body.dataset.auraSeason;
        }
        this.auraCombat = null;                  // F39 — killfeed/números neutros (custo 0)
        // Fase 37 — ícone volta ao neutro junto com o corpo (custo 0)
        const iconEl3 = $('#weaponIcon');
        if (iconEl3?.classList.contains('mythic')) {
          iconEl3.classList.remove('mythic');
          iconEl3.style.removeProperty('--aura');
          iconEl3.style.removeProperty('--aura-season');
          iconEl3.style.removeProperty('--aura-dur');
        }
        // Fase 38 — mira volta ao neutro junto com o corpo (custo 0)
        const chEl2 = $('#crosshair');
        if (chEl2?.classList.contains('mythic')) {
          chEl2.classList.remove('mythic');
          chEl2.style.removeProperty('--ch-aura');
          chEl2.style.removeProperty('--ch-season');
          chEl2.style.removeProperty('--ch-dur');
        }
      }
    }
    // Fase 3 — o aviso de recarga lia SÓ o pente: com o pente vazio e a
    // reserva cheia, o HUD dizia "SEM MUNIÇÃO" (nenhuma munição) quando o
    // correto é "RECARREGAR" — o reteste ao vivo viu o aviso com
    // "Pistola 9MM 15/45" no HUD. O texto agora distingue os três estados
    // reais: recarga em curso, pente vazio com reserva (recarregável) e
    // sem munição alguma (pente e reserva zerados).
    const reloading = p.reloadT > 0;
    const reserveAmmo = p.inventory?.ammo?.[w?.ammo] ?? 0;
    const meleeWeapon = w?.category === 'melee' || w?.ammo === 'none';
    const magEmpty = !meleeWeapon && (p.ammoMag ?? 0) <= 0;
    // Faca/Kravmaga não têm munição nem recarga (foto G100: "SEM MUNIÇÃO"
    // com a faca equipada) e o botão de ação nomeia o golpe.
    const fireBtn = document.querySelector('.tbtn[data-key="fire"]');
    const fireLabel = fireBtn?.querySelector?.('small');
    if (fireLabel) fireLabel.textContent = meleeWeapon ? 'GOLPEAR' : 'ATIRAR';
    fireBtn?.setAttribute?.('aria-label', meleeWeapon ? 'Golpear' : 'Atirar');
    // Ícone acompanha o rótulo (Lucas 2026-12-29): fuzil c/ clarão no tiro,
    // faca diagonal no golpe — sem emoji no cluster touch.
    fireBtn?.querySelectorAll?.('[data-fire-icon]')?.forEach((el) => {
      el.hidden = el.dataset.fireIcon !== (meleeWeapon ? 'melee' : 'gun');
    });
    $('#reloadHint').classList.toggle('visible', !meleeWeapon && (reloading || magEmpty));
    $('#reloadHint').textContent = reloading ? 'RECARREGANDO…' : (reserveAmmo > 0 ? 'RECARREGAR — [R]' : 'SEM MUNIÇÃO — [R]');
    // topo
    // M3 — AOI: com fan-out por área de interesse o array bots NÃO contém todos
    // os vivos do ring; o snapshot traz aliveCount autoritativo — usa-o quando
    // existir (online), mantém a contagem local no modo offline.
    const alive = s.aliveCount ?? (s.bots.filter(b => b.alive).length + (p.alive ? 1 : 0));
    $('#aliveValue').textContent = String(alive).padStart(2, '0');
    // Extração por drones: o relógio vira a janela de extração e o rótulo
    // nomeia o pátio do mundo + distância — leitura imediata no celular.
    const ext = s.extraction?.active ? s.extraction : null;
    const clockS = ext ? Math.max(0, ext.remaining) : s.time;
    this.#updateRescueAlert(ext);
    const mm = Math.floor(clockS / 60), ss = Math.floor(clockS % 60);
    $('#matchClock').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    const phaseLabel = this.cleanTouch
      ? (ext ? 'RESGATE' : `PULSO ${String(s.ring.pulse).padStart(2, '0')}`)
      : ext
        ? `RESGATE · ${ext.zone.name.toUpperCase()} · ${Math.round(Math.hypot(p.x - ext.zone.x, p.z - ext.zone.z))} m`
        : s.ring?.phaseName ? `PULSO ${String(s.ring.pulse).padStart(2, '0')} · ${s.ring.phaseName}` : `PULSO ${String(s.ring.pulse).padStart(2, '0')}`;
    $('#pulseValue').textContent = phaseLabel;
    $('#krcValue').textContent = String(p.krc).padStart(4, '0');
    $('#xpValue').textContent = String(p.xp).padStart(4, '0');
    $('#killsValue').textContent = String(p.kills).padStart(2, '0');
    // medkits
    $('#medkitCount').textContent = `×${p.inventory.medkit}`;
    // Fase 4 — arremessáveis táticos (G/F)
    $('#fragCount').textContent = `×${p.inventory.frag ?? 0}`;
    $('#glooCount').textContent = `×${p.inventory.gloo ?? 0}`;
    // retrato: chips do painel somem (duplicavam os circulares) — a contagem
    // vive como selo no próprio botão circular de toque.
    for (const [key, n] of [['throw', p.inventory.frag ?? 0], ['gloo', p.inventory.gloo ?? 0], ['medkit', p.inventory.medkit ?? 0]]) {
      document.querySelector(`.tbtn[data-key="${key}"]`)?.setAttribute('data-count', `×${n}`);
    }
    // Fase 4 — altímetro da infiltração aérea
    // Hotfix spawn/altímetro — o salto do trem é um pulo de 5,5 m, mas o
    // HUD lia a escala do airdrop de 140 m e rotulava tudo como "QUEDA
    // LIVRE"/"PARAQUEDAS": no ar o valor mal saía de 006→000 e em solo o
    // texto congelava em "QUEDA LIVRE 000 m" (o else-branch escrevia
    // "QUEDA LIVRE" junto com 000). Agora fase, rótulo e escala seguem
    // o tipo de queda — e em solo o HUD diz EM SOLO.
    // Fase 2.1 (item 4) — guarda defensiva: em solo não há queda, mesmo que
    // a sim deixe um dropPhase residual — o altímetro mostra 000 e some.
    const dropping = !!p.dropPhase && !p.onGround;
    $('#altimeter').classList.toggle('visible', dropping);
    if (dropping) {
      // A altitude de início distingue o salto do trem (chute ≈6 m) do
      // airdrop legado (sky/parachute a 140 m / 45 m): o mesmo 'chute'
      // serve aos dois, então a escala se fixa na 1ª leitura da queda.
      // Comboio: o salto é da carroceria (1,5 m) — o rótulo é SALTO DO
      // COMBOIO, nunca SALTO DO TREM num mundo de caminhão.
      if (this._dropStartAlt == null) this._dropStartAlt = p.y;
      const isTrainHop = p.dropPhase === 'chute' && this._dropStartAlt <= 10;
      const scale = isTrainHop ? 6 : 140;
      const isConvoy = this.sim?.zuIngress?.mode === 'convoy';
      const isLanding = this.sim?.zuIngress?.mode === 'landing';
      const phase = isTrainHop ? (isLanding ? 'SALTO PRA ÁGUA RASA' : isConvoy ? 'SALTO DO COMBOIO' : 'SALTO DO TREM')
        : p.dropPhase === 'sky' ? 'QUEDA LIVRE' : 'PARAQUEDAS';
      const alt = Math.max(0, Math.round(p.y));
      $('#altValue').textContent = String(alt).padStart(3, '0');
      $('#altPhase').textContent = phase;
      $('#altFill').style.width = `${Math.min(100, (alt / scale) * 100)}%`;
    } else {
      this._dropStartAlt = null;
      // Fase 2 — pouso: o texto do altímetro só era escrito DURANTE a queda,
      // então a última altitude (140 m, a altitude de inserção) ficava
      // congelada no DOM e podia reaparecer como "QUEDA LIVRE 140m" após o
      // pouso. Sem queda, o altímetro volta a zero — e a fase diz EM SOLO.
      $('#altValue').textContent = '000';
      $('#altPhase').textContent = 'EM SOLO';
      $('#altFill').style.width = '0%';
    }
    // Fase 7 — overlay de nocaute (DBNO): contador de sangramento + progresso do revive
    const knocked = !!p.knocked;
    $('#knockOverlay')?.classList.toggle('hidden', !knocked);
    if (knocked) {
      const max = DBNO.bleedOutSeconds * Math.pow(DBNO.bleedOutDecay, Math.max(0, (p.downedCount ?? 1) - 1));
      const secondsLeft = Math.ceil(Math.max(0, p.knockT ?? 0));
      const knockCountdown = $('#knockCountdown');
      if (knockCountdown) {
        knockCountdown.textContent = `${secondsLeft} s`;
        knockCountdown.setAttribute('aria-label', `Prazo para recuperação: ${secondsLeft} segundos`);
      }
      $('#knockOverlay')?.classList.toggle('critical', secondsLeft <= 2);
      $('#knockFill').style.width = `${Math.max(0, Math.min(100, ((p.knockT ?? 0) / max) * 100))}%`;
      const prog = p.reviveProgress ?? 0;
      $('#reviveWrap')?.classList.toggle('hidden', prog <= 0);
      if (prog > 0) $('#reviveFill').style.width = `${Math.min(100, (prog / DBNO.reviveSeconds) * 100)}%`;
    }
    const ability = getOperativeAbility(p.operativeId || this.operativeId);
    const abilityStatus = $('#abilityStatus');
    const abilityChip = $('#operativeAbility');
    if (abilityStatus && abilityChip) {
      // Fase 8 — habilidade funcional nos dois modos: offline resolve na sim local;
      // online o estado vem do snapshot autoritativo (abilityState do servidor)
      const remaining = Math.max(0, p.abilityState?.cooldownTicks || 0) / (s.tickRate || 30);
      abilityStatus.textContent = remaining > 0 ? `Q · ${remaining.toFixed(1)} s` : 'Q · PRONTA';
      abilityChip.classList.toggle('unavailable', remaining > 0);
    }
    // objetivos
    $('#objPulse').classList.toggle('done', s.ring.pulse >= 1);
    $('#objExtract').classList.toggle('done', p.extracted >= 1);
    $('#objKills').classList.toggle('done', p.kills >= 3);
    $('#extractValue').textContent = `${p.extracted} / 3`;
    // vignette de dano
    if (this.damageFlash > 0) {
      this.damageFlash -= dt;
      $('#damageVignette').style.opacity = Math.max(0, this.damageFlash * 2.2);
    } else $('#damageVignette').style.opacity = 0;
    // batimento com vida baixa
    if (p.alive && p.life < 30 && p.life > 0) {
      this.lastHeartbeat -= dt;
      if (this.lastHeartbeat <= 0) { this.audio?.heartbeat?.(); this.lastHeartbeat = .9; }
    }
    // crosshair dinâmico — abre com movimento/tiro
    const spreadPx = this.#crosshairSpread(input);
    document.documentElement.style.setProperty('--ch-gap', `${spreadPx}px`);
    // minimapa (Fase 35 — 30 Hz; o mundo 3D é interpolado, ninguém lê 60 Hz de radar)
    if (this.mmLimiter.ready()) {
      this.#drawMinimap();
      // Fase 40 — mapa tático aberto redesenha no MESMO tick de 30 Hz
      // (a partida continua viva atrás: anéis/terminais/contatos atualizam)
      if (this.mapOpen) this.#drawTacticalMap();
    }
  }

  // Fase 35 — telemetria de performance no HUD (FPS médio + escala DRS + tier).
  // Chamada a 2 Hz pelo main3d; elemento escondido por padrão (setting KR_GFX fps).
  setPerf(fps, scale, tier) {
    const el = $('#perfReadout');
    if (!el) return;
    if (fps == null) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const pct = Math.round((scale ?? 1) * 100);
    el.textContent = `${Math.round(fps)} FPS · RES ${pct}% · ${String(tier ?? '').toUpperCase()}`;
  }

  #crosshairSpread(input) {
    const w = WEAPONS3D[this.sim.player.weapon];
    const base = 6;
    if (!w) return base;
    let s = w.spread * 900;
    if (this.sim.player.ads) s *= .4;
    if (this.sim.player.moving) s *= 1.5;
    if (this.sim.player.sprinting) s *= 1.8;
    return Math.round(base + s);
  }

  // Zona de extração do mundo (último espaço da Safe Zone): vem do estado
  // da fase quando aberta; antes disso deriva do cenário — o KR fica no
  // mapa desde o início, destino conhecido, sem colidir com zonas do HUD.
  extractionZone() {
    return this.sim?.extraction?.zone
      ?? extractionZoneFor(this.sim?.scenario ?? resolveScenario(this.sim?.scenarioId ?? 'CIGKV'));
  }

  // Marcador da área de extração: o EMBLEMA OFICIAL do KR (círculo de
  // fogo), o mesmo das bandeiras — texto "KR" sozinho não é o logo
  // (veredito do Lucas 2026-12-20). Anel na cor do mundo por fora p/
  // leitura tática; emblema legível no celular.
  #drawKrMarker(ctx, x, y, padPx, color) {
    ctx.save();
    const r = Math.max(11, Math.min(24, padPx));
    ctx.beginPath(); ctx.arc(x, y, r + 2, 0, 7);
    ctx.fillStyle = 'rgba(10,10,16,.55)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
    drawKrOfficialEmblem(ctx, x, y, r * 2);
    ctx.restore();
  }

  // Chip de borda do radar (Lucas 2026-12-21): perímetro fora da janela
  // não some — cola na borda do mapa redondo na direção da borda mais
  // próxima, com distância em metros. Não bloqueia leitura: pílula
  // pequena na cor do perímetro, texto compensado p/ a tela do celular.
  #drawPerimeterChip(ctx, size, unit, ind, label, color) {
    const maxR = size / 2 - 13 * unit;
    const x = ind.dirX * maxR, y = ind.dirZ * maxR;
    const text = `${label} ${Math.round(ind.distanceM)}m`;
    ctx.save();
    ctx.font = `700 ${8.5 * unit}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = (ctx.measureText?.(text)?.width ?? text.length * 5 * unit) + 8 * unit, h = 13 * unit;
    const cx = Math.max(-size / 2 + w / 2 + 2, Math.min(size / 2 - w / 2 - 2, x));
    const cy = Math.max(-size / 2 + h / 2 + 2, Math.min(size / 2 - h / 2 - 2, y));
    ctx.fillStyle = 'rgba(10,10,16,.78)';
    ctx.strokeStyle = color; ctx.lineWidth = 1.2 * unit;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2);
    else ctx.rect(cx - w / 2, cy - h / 2, w, h);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, cx, cy + 0.5 * unit);
    ctx.restore();
  }

  #drawMinimap() {
    const ctx = this.mmCtx, size = this.minimap.width;
    const s = this.sim, p = s.player;
    // Compensação canvas→tela: no G100 o canvas de 196 px aparece a
    // 72 px (paisagem) / 88 px (retrato); sem isto seta e perímetros
    // somem (veredito 2026-12-21). unit = px internos por px de tela.
    const unit = minimapUnit(size, this.minimap.clientWidth);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    // mapa REDONDO por construção: recorte circular do radar
    ctx.beginPath(); ctx.arc(0, 0, size / 2 - unit, 0, 7); ctx.clip();
    // Radar centrado no jogador (janela ≤480 m — ver minimapViewM):
    // o mundo desliza sob a seta fixa no centro, como no FreeFire.
    const worldSize = this.sim.world?.size ?? 400;
    const worldM = worldSize + 20;
    const viewM = minimapViewM(worldM);
    const scale = size / viewM;
    // F39 — TINT SAZONAL POR ESTAÇÃO: o radar obedece ao CALENDÁRIO (mesma
    // fonte da vinheta — seasonIndexFor). Semáforos funcionais (terminais,
    // loot, recon, jogador, anéis) NUNCA mudam — a estação tinge só as
    // camadas decorativas: fundo, grade, véu e a moldura do painel.
    const tint = minimapTintFor(seasonIndexFor(new Date()));
    const frame = this.minimap?.parentElement;
    if (frame) {
      frame.classList.add('seasonal');
      frame.style.setProperty('--mm-edge', tint.edge);
    }
    // fundo
    ctx.fillStyle = 'rgba(10,10,16,.72)';
    ctx.fillRect(-size / 2, -size / 2, size, size);
    // grade do MUNDO (100 m — 50 m competia com os perímetros na tela
    // pequena) deslizando com a janela, cor da ESTAÇÃO
    ctx.strokeStyle = tint.grid; ctx.lineWidth = unit;
    const gridFrom = Math.floor((p.x - viewM / 2) / 100) * 100;
    for (let g = gridFrom; g <= p.x + viewM / 2; g += 100) {
      const x = (g - p.x) * scale;
      ctx.beginPath(); ctx.moveTo(x, -size / 2); ctx.lineTo(x, size / 2); ctx.stroke();
    }
    const gridFromZ = Math.floor((p.z - viewM / 2) / 100) * 100;
    for (let g = gridFromZ; g <= p.z + viewM / 2; g += 100) {
      const y = (g - p.z) * scale;
      ctx.beginPath(); ctx.moveTo(-size / 2, y); ctx.lineTo(size / 2, y); ctx.stroke();
    }
    // véu da estação sobre fundo+grade (ANTES dos marcadores funcionais —
    // alpha ≤ .12: leitura tática preservada, temporada presente)
    ctx.fillStyle = tint.overlay;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    // ---- camada do mundo (jogador no centro) ----
    ctx.save();
    ctx.translate(-p.x * scale, -p.z * scale);
    // FORA da zona segura sombreado (Lucas 2026-12-21): o perímetro se
    // reconhece de relance — tudo fora do anel atual ganha véu quente.
    ctx.beginPath();
    ctx.rect(p.x * scale - size, p.z * scale - size, size * 2, size * 2);
    ctx.arc(s.ring.x * scale, s.ring.z * scale, s.ring.radius * scale, 0, 7);
    ctx.fillStyle = 'rgba(255,80,40,.20)';
    ctx.fill('evenodd');
    // perímetro do MUNDO/arena (quadrado do layout) — traço visível
    const half = worldSize / 2;
    ctx.strokeStyle = 'rgba(232,227,213,.85)'; ctx.lineWidth = 2 * unit;
    ctx.strokeRect(-half * scale, -half * scale, worldSize * scale, worldSize * scale);
    // anel alvo (tracejado) + atual — traços compensados p/ a tela
    if (Math.abs(s.ring.target - s.ring.radius) > 1) {
      ctx.setLineDash([5 * unit, 4 * unit]);
      ctx.strokeStyle = 'rgba(255,107,44,.9)'; ctx.lineWidth = 2 * unit;
      ctx.beginPath(); ctx.arc(s.ring.x * scale, s.ring.z * scale, s.ring.target * scale, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = '#c8ff3d'; ctx.lineWidth = 2.5 * unit;
    ctx.beginPath(); ctx.arc(s.ring.x * scale, s.ring.z * scale, s.ring.radius * scale, 0, 7); ctx.stroke();
    // área de extração marcada com KR (Lucas 2026-12-18): círculo final
    // tracejado + pátio; fora da janela do radar, o KR cola na borda na
    // direção do pátio — sempre legível no celular.
    const zone = this.extractionZone();
    ctx.setLineDash([4 * unit, 4 * unit]);
    ctx.strokeStyle = zone.color; ctx.lineWidth = 1.8 * unit;
    ctx.beginPath(); ctx.arc(zone.x * scale, zone.z * scale, zone.finalRadius * scale, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = zone.color; ctx.lineWidth = 1.8 * unit;
    ctx.beginPath(); ctx.arc(zone.x * scale, zone.z * scale, Math.max(zone.padRadius * scale, 6 * unit), 0, 7); ctx.stroke();
    // terminais
    for (const t of s.terminals) {
      const abilityState = p.abilityState;
      const scanned = abilityState?.effect === 'terminalScan' && abilityState.activeTicks > 0 && abilityState.targetTerminalId === t.id;
      ctx.fillStyle = scanned ? '#ffb52e' : (t.active ? '#39ff88' : 'rgba(90,90,90,.5)');
      if (scanned) { ctx.beginPath(); ctx.arc(t.x * scale, t.z * scale, 6 * unit, 0, Math.PI * 2); ctx.strokeStyle = '#ffb52e'; ctx.lineWidth = 1.5 * unit; ctx.stroke(); }
      const ts = 4 * unit;
      ctx.fillRect(t.x * scale - ts / 2, t.z * scale - ts / 2, ts, ts);
    }
    // contatos de reconhecimento somente enquanto a marca determinística está ativa
    // (offline: revealedTicks; online: flag revealed do snapshot — Fase 8)
    ctx.fillStyle = '#ffb52e';
    for (const bot of s.bots) if (bot.alive && (bot.revealedTicks > 0 || bot.revealed)) {
      ctx.beginPath(); ctx.arc(bot.x * scale, bot.z * scale, 3 * unit, 0, Math.PI * 2); ctx.fill();
    }
    // loot — só o da janela do radar (o resto é a poeira do "fantasma")
    ctx.fillStyle = 'rgba(66,217,222,.85)';
    for (const i of s.loot) {
      if (!i.active || Math.abs(i.x - p.x) > viewM / 2 || Math.abs(i.z - p.z) > viewM / 2) continue;
      const ls = 2.5 * unit;
      ctx.fillRect(i.x * scale - ls / 2, i.z * scale - ls / 2, ls, ls);
    }
    ctx.restore();
    // ---- camada fixa do radar (centro = jogador) ----
    // KR do resgate: no lugar real se couber, senão colado na borda
    {
      let kx = (zone.x - p.x) * scale, ky = (zone.z - p.z) * scale;
      const maxR = size / 2 - 14 * unit;
      const d = Math.hypot(kx, ky);
      const clamped = d > maxR;
      if (clamped) { kx = kx / d * maxR; ky = ky / d * maxR; }
      this.#drawKrMarker(ctx, kx, ky, Math.max(zone.padRadius * scale, 9 * unit), zone.color);
      if (clamped) {
        const ind = { dirX: kx / maxR, dirZ: ky / maxR, distanceM: Math.hypot(zone.x - p.x, zone.z - p.z) };
        // chip deslocado p/ dentro, sem cobrir o emblema
        ind.dirX *= 0.72; ind.dirZ *= 0.72;
        this.#drawPerimeterChip(ctx, size, unit, ind, 'KR', zone.color);
      }
    }
    // chips de perímetro fora da janela: direção + distância (Lucas
    // 2026-12-21) — zona segura, alvo (se difere) e mundo
    const zoneInd = minimapCircleIndicator(p, s.ring, s.ring.radius, viewM);
    if (!zoneInd.visible) this.#drawPerimeterChip(ctx, size, unit, zoneInd, 'ZONA', '#c8ff3d');
    if (Math.abs(s.ring.target - s.ring.radius) > 1) {
      const targetInd = minimapCircleIndicator(p, s.ring, s.ring.target, viewM);
      if (!targetInd.visible) this.#drawPerimeterChip(ctx, size, unit, targetInd, 'ALVO', '#ff6b2c');
    }
    const worldInd = minimapSquareIndicator(p, half, viewM);
    if (!worldInd.visible) this.#drawPerimeterChip(ctx, size, unit, worldInd, 'MUNDO', '#e8e3d5');
    // anel de alcance do radar (borda da janela)
    ctx.strokeStyle = 'rgba(200,255,61,.35)'; ctx.lineWidth = unit;
    ctx.beginPath(); ctx.arc(0, 0, size / 2 - unit, 0, 7); ctx.stroke();
    // jogador FIXO no centro (0,0) — seta grande com halo e contorno,
    // legível a 72 px; aponta a direção de mira (Task 62)
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, 10 * unit, 0, 7);
    ctx.fillStyle = 'rgba(10,10,16,.45)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,138,.55)'; ctx.lineWidth = unit; ctx.stroke();
    ctx.rotate(-p.yaw);
    ctx.fillStyle = '#ffd28a';
    ctx.strokeStyle = 'rgba(10,10,16,.9)'; ctx.lineWidth = 1.4 * unit;
    ctx.beginPath();
    ctx.moveTo(0, -8 * unit); ctx.lineTo(5.5 * unit, 6 * unit);
    ctx.lineTo(0, 3 * unit); ctx.lineTo(-5.5 * unit, 6 * unit);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, 1.8 * unit, 0, 7);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }

  // Fita da bússola: marcas a cada 15°, cardeais nomeados. Montada uma
  // vez; no update só o transform desliza (sem layout, custo ~0 no Low).
  #buildCompass() {
    const tape = $('#compassTape');
    if (!tape || tape.childElementCount) return;
    let html = '';
    for (let deg = -180; deg <= 540; deg += 15) {
      const norm = ((deg % 360) + 360) % 360;
      const cardinal = norm % 45 === 0;
      html += `<span class="compass-tick${cardinal ? ' cardinal' : ''}" style="left:${(deg + 180) * COMPASS_PX_PER_DEG}px">${cardinal ? compassLabel(norm) : '·'}</span>`;
    }
    tape.innerHTML = html;
    this._compassDeg = null;
  }

  #updateCompass(yaw) {
    const tape = $('#compassTape');
    if (!tape) return;
    const deg = Math.round(compassHeadingDeg(yaw));
    if (deg === this._compassDeg) return; // só redesenha quando o grau muda
    this._compassDeg = deg;
    tape.style.transform = `translateX(${compassTapeOffsetPx(yaw)}px)`; // fita nasce em left:50% (CSS)
  }

  // Avisos do Ponto de Resgate (Lucas 2026-12-20 noite): pop-up central
  // ao abrir a fase de retirada — 5 s "Vá até o Ponto de Resgate", 7 s
  // depois "O Ponto de Resgate está marcado com KR no Mapa". Tempo
  // decorrido vem do próprio estado (total − remaining): offline e
  // online anunciam igual, uma vez por partida, sem bloquear toque.
  #updateRescueAlert(ext) {
    const el = $('#rescueAlert');
    const warning = rescueCountdownWarningAt(ext?.remaining);
    const flash = $('#rescueCountdownFlash');
    if (flash) flash.classList.toggle('active', warning.flash);
    if (this._rescueSirenOn !== warning.siren) {
      this._rescueSirenOn = warning.siren;
      this.audio?.rescueSiren?.(warning.siren);
    }
    if (!el) return;
    // Texto só cruza a tela por 3 s (30 s/10 s); pulso/sirene continuam.
    const countdownAlert = rescueCountdownAlertAt(ext?.remaining);
    const alert = countdownAlert ?? (ext ? rescueAlertAt((ext.total ?? 120) - ext.remaining) : null);
    if (!alert) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      this._rescueAlertId = null;
      return;
    }
    if (this._rescueAlertId !== alert.id) {
      this._rescueAlertId = alert.id;
      const text = $('#rescueAlertText');
      if (text) text.textContent = alert.text;
    }
    el.classList.remove('hidden');
  }

  // Packbag pop-up: abre/fecha o painel lateral e reflete no botão.
  // Relê a seleção do QG no aparelho e pinta os 5 espaços + coldre.
  renderPackbagQg() {
    const box = $('#packbagQgItems');
    const coldre = $('#packbagColdreItems');
    if (!box) return null;
    let raw = null;
    try { raw = JSON.parse(globalThis.localStorage?.getItem(PACKBAG_QG_KEY) || 'null'); } catch { raw = null; }
    const view = packbagQgLines(raw);
    const player = this.sim?.player;
    const items = packbagLiveItems(raw, player);
    const equipped = player?.weapon;
    // Lucas 2026-12-27: dois segmentos, tudo em figuras, sem escrita e
    // sem ícones. Cima: armamentos/explosivos nos 5 espaços. Baixo:
    // constantes sem espaço (água/ração infinitas, faca, Kravmaga,
    // lanterna, máscara de gás, muro 1/Ring, kits/medicamentos e
    // munições com número limitado, colete/capacete por nível).
    const figure = (itemId) => `<img class="packbag-qg-img" src="${PACKBAG_QG_IMAGES[itemId]}" alt="" aria-hidden="true" loading="eager" decoding="async">`;
    const qtyBadge = (qty, always = false) => (always || qty > 0 ? `<b class="packbag-qg-qty">×${Math.max(0, qty || 0)}</b>` : '');
    const weaponBtn = (itemId, name, qty = 1, extra = '') => {
      const weaponId = PACKBAG_QG_WEAPONS[itemId] ?? itemId;
      const on = equipped === weaponId;
      return `<button type="button" class="packbag-qg-item weapon${extra}${on ? ' equipped' : ''}" data-packbag-weapon="${weaponId}" data-packbag-item="${itemId}" aria-pressed="${on}" aria-label="${on ? 'Equipada' : 'Equipar'} ${name}">${figure(itemId)}${qty > 1 ? qtyBadge(qty) : ''}</button>`;
    };
    const useBtn = (item, qty = item.qty, extra = '', alwaysBadge = false, pressed = null, label = null) => `<button type="button" class="packbag-qg-item use${extra}${pressed ? ' equipped' : ''}" data-packbag-use="${item.id}" data-packbag-item="${item.id}"${pressed === null ? '' : ` aria-pressed="${!!pressed}"`} aria-label="${label ?? `Usar ${item.name}`}">${figure(item.id)}${alwaysBadge || qty > 1 ? qtyBadge(qty, alwaysBadge) : ''}</button>`;
    const rows = [];
    for (let i = 0; i < view.spaces; i += 1) {
      const item = items[i];
      if (!item) { rows.push('<div class="packbag-qg-item empty" aria-hidden="true"></div>'); continue; }
      if (PACKBAG_QG_WEAPONS[item.id] || PACKBAG_WEAPON_NAMES[item.id]) rows.push(weaponBtn(item.id, item.name, item.qty));
      else if (item.id === 'mina') {
        // Mina: número restante + estado quando há mina do jogador no chão
        // (armando/armada) — figura estática era o defeito (Lucas 2026-12-28).
        const actualQty = player?.inventory?.mine ?? item.qty;
        const own = (this.sim?.mines ?? []).filter((m) => m.owner === player?.id);
        const armed = own.filter((m) => m.armed).length;
        const label = own.length
          ? `Mina Terrestre — ${armed} armada(s) no chão${own.length > armed ? `, ${own.length - armed} armando` : ''}; restam ${actualQty}. Tocar planta outra`
          : `Plantar Mina Terrestre — restam ${actualQty}`;
        rows.push(useBtn(item, actualQty, '', true, own.length > 0, label));
      } else {
        const actualQty = item.id === 'granada' ? (player?.inventory?.frag ?? item.qty) : item.qty;
        rows.push(useBtn(item, actualQty, '', true)); // explosivo mostra número limitado
      }
    }
    box.innerHTML = rows.join('');
    if (coldre) {
      const ammoTotal = Object.values(player?.inventory?.ammo ?? {}).reduce((sum, n) => sum + (Number(n) || 0), 0)
        + (Number(player?.ammoMag) || 0);
      const holsterQty = {
        muro: Math.min(1, player?.inventory?.gloo ?? 1),
        kit: player?.inventory?.medkit ?? 1,
        bandagem: player?.inventory?.bandage ?? 1,
        adrenalina: player?.inventory?.adrenaline ?? 1,
        energetico: player?.inventory?.energy ?? 0,
        municoes: ammoTotal,
        // Selo = nível ESCOLHIDO de cada tipo (um por tipo, não
        // acumulativo); x0 = retirado. Sem escolha registrada, o nível
        // máximo possuído (colete/capacete nascem equipados).
        colete: player?.defenseLevels ? (player.defenseLevels.colete ?? 0) : (player?.gear?.vest ?? 1),
        capacete: player?.defenseLevels ? (player.defenseLevels.capacete ?? 0) : (player?.gear?.helmet ?? 1),
        luva: player?.defenseLevels ? (player.defenseLevels.luva ?? 0) : 0,
        joelheira: player?.defenseLevels ? (player.defenseLevels.joelheira ?? 0) : 0,
        coturno: player?.defenseLevels ? (player.defenseLevels.coturno ?? 0) : 0,
      };
      coldre.innerHTML = PACKBAG_HOLSTER.map((item) => {
        if (PACKBAG_QG_WEAPONS[item.id]) return weaponBtn(item.id, item.name, 1, ' innate');
        if (item.id === 'lanterna') return `<button type="button" class="packbag-qg-item use innate flashlight-btn${this.flashlightOn ? ' on' : ''}" id="flashlightBtn" data-packbag-item="lanterna" aria-pressed="${!!this.flashlightOn}" aria-label="Lanterna">${figure('lanterna')}</button>`;
        if (item.id === 'agua' || item.id === 'racao') {
          // Cantil/ração selecionáveis (Lucas 2026-12-28): borda amarela
          // (classe equipped já estilizada) + aria-pressed no selecionado.
          const on = packbagVitalsIsSelected(player?.packbagSelected, item.id);
          const label = on ? `${item.name} selecionado` : `Selecionar ${item.name}`;
          return useBtn(item, 1, ' innate', false, on, label);
        }
        if (item.id === 'mascara-gas') {
          const on = !!(player?.gasMaskEquipped || player?.zuGasMask);
          return `<button type="button" class="packbag-qg-item use innate${on ? ' equipped' : ''}" data-packbag-use="mascara-gas" data-packbag-item="mascara-gas" aria-pressed="${on}" aria-label="${on ? 'Retirar' : 'Equipar'} Máscara de Gás">${figure('mascara-gas')}</button>`;
        }
        if (item.id === 'municoes') {
          // Figura das munições É o recarregar por toque (equivalente do R):
          // número total limitado sobre a figura, sem escrita nem ícone.
          return `<button type="button" class="packbag-qg-item use innate" data-packbag-use="reload" data-packbag-item="municoes" aria-label="Recarregar — munições: ${holsterQty.municoes}">${figure('municoes')}${qtyBadge(holsterQty.municoes, true)}</button>`;
        }
        if (packbagIsDefense(item.id)) {
          // Defesa: TODAS equipáveis ao mesmo tempo, borda AZUL quando
          // equipada (arma é uma por vez, borda amarela) — Lucas 2026-12-28.
          const chosen = holsterQty[item.id];
          const on = chosen > 0;
          const label = on
            ? `${item.name} nível ${chosen} equipado — tocar escolhe outro nível ou retira (um por tipo)`
            : `Equipar ${item.name} (um nível por tipo)`;
          return `<button type="button" class="packbag-qg-item use innate defense${on ? ' defense-on' : ''}" data-packbag-use="${item.id}" data-packbag-item="${item.id}" data-defense-level="${chosen}" aria-pressed="${on}" aria-label="${label}">${figure(item.id)}${qtyBadge(chosen, true)}</button>`;
        }
        const useId = item.id === 'muro' ? 'gloo' : item.id;
        return useBtn({ ...item, id: useId }, holsterQty[item.id] ?? 1, ' innate', ['kit','bandagem','adrenalina','muro'].includes(item.id))
          .replace(`data-packbag-item="${useId}"`, `data-packbag-item="${item.id}"`);
      }).join('');
    }
    return view;
  }

  togglePackbag(force) {
    const el = $('#packbagPanel');
    if (!el) return false;
    this.packbagOpen = typeof force === 'boolean' ? force : !this.packbagOpen;
    if (this.packbagOpen) this.renderPackbagQg(); // sincroniza a cada abertura
    el.classList.toggle('hidden', !this.packbagOpen);
    $('#packbagBtn')?.setAttribute?.('aria-expanded', String(this.packbagOpen));
    return this.packbagOpen;
  }

  // Estado da lanterna no botão do Packbag: brilho + aria-pressed +
  // rótulo — o jogador lê ligado/desligado sem abrir o pop-up de novo.
  setFlashlightUI(on) {
    this.flashlightOn = !!on;
    const btn = $('#flashlightBtn');
    btn?.classList?.toggle('on', this.flashlightOn);
    btn?.setAttribute?.('aria-pressed', String(this.flashlightOn));
    return this.flashlightOn;
  }

  prompt(text) {
    const el = $('#interactPrompt');
    if (!el) return;
    if (text) { el.textContent = text; el.classList.add('visible'); }
    else { el.classList.remove('visible'); el.classList.remove('pressed'); }
  }

  // Botão único de postura reflete a postura REAL (stand/crouch/prone):
  // ícone + nome mudam na hora — sem tutorial, o botão ensina o estado.
  // Botão de primeira pessoa (Lucas 2026-12-21): estado legível no
  // próprio botão ao entorno do mapa — olho = 1ª, personagem = 3ª.
  setViewUI(mode) {
    const btn = $('#viewBtn');
    if (!btn) return;
    btn.dataset.view = mode;
    btn.setAttribute?.('aria-pressed', mode === 'fps' ? 'true' : 'false');
    document.querySelectorAll('[data-view-icon]').forEach((el) => {
      el.hidden = el.dataset.viewIcon !== mode;
    });
    const label = $('#viewLabel');
    if (label) label.textContent = mode === 'fps' ? '1ª PESSOA' : '3ª PESSOA';
  }

  setPostureUI(posture) {
    const btn = $('#postureBtn');
    if (!btn || btn.dataset.posture === posture) return;
    btn.dataset.posture = posture;
    const label = $('#postureLabel');
    // Ícones SVG próprios por postura (Lucas 2026-12-20 noite): alterna a
    // silhueta visível, sem emoji infantilizado.
    document.querySelectorAll('[data-posture-icon]').forEach((el) => {
      el.hidden = el.dataset.postureIcon !== posture;
    });
    if (label) label.textContent = POSTURE_LABEL[posture] ?? 'EM PÉ';
  }

  // Fase 26 — BARRA DE HP do alvo quebrável (porta/janela) no alcance.
  // info = null esconde; senão { label, hp, max, cls } — cls pinta a barra
  // (metal = aço, wood = âmbar, glass = ciano-vidro). Igual à vida do jogador:
  // atualização por frame, zero reflow além do width da barra.
  target(info) {
    const el = $('#targetPanel');
    if (!el) return;
    if (!info || !info.max) { el.classList.remove('visible'); return; }
    $('#targetLabel').textContent = info.label;
    $('#targetHp').textContent = `${info.hp}/${info.max}`;
    el.dataset.mat = info.cls || 'wood';
    const pct = Math.max(0, Math.min(100, (info.hp / info.max) * 100));
    $('#targetFill').style.width = `${pct}%`;
    el.classList.toggle('low', pct <= 34);
    el.classList.add('visible');
  }

  showZu() { $('#zuModal').classList.remove('hidden'); }
  hideZu() { $('#zuModal').classList.add('hidden'); }
  // Fase 5 — barra do espectador
  // Reteste 08-12 — `killer` (nome do assassino, quando conhecido) aparece
  // na própria barra: o feed pode estar oculto/rolado no celular e era o
  // único lugar que nomeava o algoz.
  showSpectator({ name, placement, killer } = {}) {
    $('#spectatorBar')?.classList.remove('hidden');
    if (name) $('#specName').textContent = name;
    $('#specPlacement').textContent = placement ? `#${placement}` : '';
    const killerEl = $('#specKiller');
    if (killerEl) killerEl.textContent = killer ? `eliminado por ${killer}` : '';
  }
  updateSpectator(name) {
    const el = $('#specName');
    if (el && name) el.textContent = name;
  }
  hideSpectator() { $('#spectatorBar')?.classList.add('hidden'); }
  // ---------- Fase 13 — replay da ata da Corte Marcial (jogador eliminado) ----------
  // Renderiza a ata do caso e a reproduz encenada (passos revelados em ritmo
  // fixo; clique adianta; botão reproduz novamente). Best-effort: nunca bloqueia.
  showCourtAta(caso, extra = {}) {
    const modal = $('#courtAtaModal');
    const timeline = $('#ataTimeline');
    if (!modal || !timeline || !caso) return;
    this.#clearAtaTimers();
    $('#ataTitle').textContent = `ATA DO CASO ${caso.id ?? '—'}`;
    const steps = buildAtaSteps(caso, extra);
    timeline.innerHTML = '';
    const nodes = steps.map((step) => {
      const el = document.createElement('div');
      el.className = `ata-step${step.cls ? ` ${step.cls}` : ''}`;
      const h = document.createElement('h4');
      h.textContent = step.tag;
      el.appendChild(h);
      for (const line of step.lines) {
        const p = document.createElement('p');
        p.className = 'ata-line';
        p.textContent = line;
        el.appendChild(p);
      }
      timeline.appendChild(el);
      return el;
    });
    this.ataNodes = nodes;
    this.ataCase = { caso, extra };
    modal.classList.remove('hidden');
    this.#playAta();
  }

  #playAta() {
    const nodes = this.ataNodes ?? [];
    nodes.forEach((n) => n.classList.remove('shown'));
    this.#clearAtaTimers();
    let i = 0;
    const reveal = () => {
      if (i < nodes.length) {
        nodes[i].classList.add('shown');
        i += 1;
        this.ataTimers.push(setTimeout(reveal, ATA_STEP_MS));
      }
    };
    reveal();
  }

  #clearAtaTimers() {
    (this.ataTimers ?? []).forEach(clearTimeout);
    this.ataTimers = [];
  }

  hideCourtAta() {
    this.#clearAtaTimers();
    $('#courtAtaModal')?.classList.add('hidden');
  }

  replayCourtAta() {
    if (this.ataCase) this.showCourtAta(this.ataCase.caso, this.ataCase.extra);
  }

  // Disponibilidade da ata: botões do espectador e do end modal aparecem só
  // quando existe caso do próprio jogador (eliminado → caso aberto pelo POJ).
  setCourtAtaAvailable(on) {
    $('#specAta')?.classList.toggle('hidden', !on);
    $('#endAtaBtn')?.classList.toggle('hidden', !on);
  }

  showEnd(win, stats) {
    const m = $('#endModal');
    m.classList.remove('hidden');
    const placement = stats?.placement && !win ? ` Posição #${stats.placement} entre os operativos do ring.` : '';
    const winner = stats?.winner && !win ? ` Vencedor do ring: ${stats.winner}.` : '';
    // Reteste 09-12 — a tela final nunca nomeava o assassino: showEnd não
    // tinha campo `killer` e nenhum chamador o passava (o nome morria como
    // variável local em enterSpectate). Agora `stats.killer` (nome resolvido
    // em main3d.js) aparece quando conhecido; sem assassino, o texto segue
    // o fallback anterior.
    const killer = stats?.killer && !win ? ` Você foi eliminado por ${stats.killer}.` : '';
    // Veículo do resgate lido da zona (Lucas 2026-12-26): Arukheea é
    // Apache, os demais mundos seguem drone — texto acompanha a SSOT.
    const apacheRescue = stats?.zone?.vehicle === 'apache';
    $('#endTitle').textContent = win
      ? (stats?.extracted ? (apacheRescue ? 'EXTRAÍDO PELO APACHE' : 'EXTRAÍDO PELO DRONE') : 'VOCÊ SOBREVIVEU AO RING')
      : stats?.reason === 'extraction_failed' ? 'FICOU PARA TRÁS' : 'VOCÊ FOI ELIMINADO';
    $('#endTitle').classList.toggle('win', win);
    $('#endText').textContent = win
      ? `Seed ${this.seed} concluída.${stats?.extracted ? ` ${apacheRescue ? 'O Apache te retirou' : 'O drone te retirou'} de ${stats.zone?.name ?? 'área de extração'}.` : ''} ${stats.kills} abates, ${stats.xp} XP e ${stats.krc} KRC garantidos. O Marechal aguarda seu retorno ao QG.`
      : `A mensagem de misericórdia aguarda no QG-War'I.${killer} ${stats.kills} abates antes da queda.${placement}${winner} O replay desta tentativa fica disponível no console.`;
  }
  hideEnd() { $('#endModal').classList.add('hidden'); }
  setMatchStatus(txt) { $('#matchStatus').textContent = txt; }

  // Música por mundo (KTD) + HUD clean (Lucas 2026-12-18: "sem nome
  // música"): a faixa toca e o rótulo fica guardado p/ lobby/pausa,
  // mas NUNCA é escrito na tela de jogo.
  setNowPlaying(label) {
    this.nowPlayingLabel = label ?? null;
    const el = $('#nowPlaying'); if (el) el.textContent = '';
  }

  dispose() { /* DOM é recriado a cada partida via location.reload-free reset */ }
}
