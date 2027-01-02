// Khaaos Run — Cliente 3D (TPS Battle Royale // FreeFire-style)
// Renderizador Three.js sobre a simulação determinística KhaaosSim3D.
// Controles: WASD + mouse (pointer lock), RMB mira, Shift corre, Espaço salta,
// C postura (1× agacha, 2× deita, de novo levanta), R recarrega, E coleta, Q habilidade, H medkit, G granada,
// F gloo, N comer, B beber (sede), 1..2 slots. Espectador: ←/→. Touch estilo
// FreeFire: joystick + botões nomeados, tocar na arma troca, botão contextual
// coleta, botão único de postura (touchControls3d.js).
import * as THREE from 'three';
import { KhaaosSim3D, WEAPONS3D, DEFAULT_INPUT, WORLD, GLOO, DBNO, DOOR, WINDOW, ZEX_CHANNEL_SECONDS, EXTRACT_XP, doorHpFor, windowPaneOnSegment } from './sim3d.js';
import { doorMaterialOf } from './interiorsPlan.js'; // Fase 26 — material (metal/wood) p/ áudio por kind da estrutura
import { nightnessFor } from './skyPhase.js';
import { createOperative, createFirstPersonRig, createWeaponModel, animateOperative, attachWeapon, createLootMesh, createParachute, createFragMesh, createGlooMesh, poseFirstPersonHands, fitFirstPersonWeapon, SKIN_TONES, VEST_COLORS_FALLBACK } from './entities3d.js';
import { resolveViewMode, VIEW_STORAGE_KEY } from './viewmode.js';
import { newGait, advanceGait, bodyYawStep } from './gait.js'; // Fase 42 — passada travada em distância
import { botPan } from './footsteps3d.js'; // Task 69 — pan espacial dos passos dos bots
import { createFootstepSurfaceResolver } from './footstepSurface3d.js';
import { roadSegments } from './detail3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, propagateNoCull, cullDecide, cameraBlockDistance, tpsProneCamera } from './cull3d.js'; // Task 70/71 — culling por distância (bounding sphere)
import { applyOperativeGear } from './gear3d.js'; // Fase 28 — equipamento vira silhueta
import { AVATAR_GLB_LIBRARY, avatarById, loadAvatarGlb, normalizeAvatarScale, fitAvatarToGround } from './avatars3d.js'; // Fase 56 — avatares GLB (rigs reais Tripo)
import { resolveGameplayAvatar, LEGACY_BODY_IDS, createHumanoidBody, attachHumanoidToOperative, animateHumanoid, syncHumanoidGear, updateHumanoidWeaponPose, headYawClamp, strideCadenceScale } from './humanoid3d.js'; // Fase 57 + Task 64/68 — corpo real, gear, pose de arma e micro-look
import { resolveIdentityLook, poolBodyForIdentity, identityForBot, dressHumanoid, applyHumanoidCosmeticTier } from './humanoidCosmetics3d.js'; // 32 identidades jogáveis + lookup legado
import { tickMythicWeapons, unregisterMythic, MYTHIC_SKIN, MYTHIC_SKINS, mythicSkinFor } from './attachments3d.js'; // Fase 30/32 — anexos + míticas por arma
import { createCharacterLOD, buildOperativeProxy, buildOperativeSilhouette, createFrustumGate } from './lod3d.js';
import { deathFall } from './entities3d.js';
import { Effects } from './effects3d.js';
import { GameAudio, createFirstGestureAudioUnlock } from './audio3d.js';
import { loadAudioMix, saveAudioMix } from './audiomix.js'; // Fase 19 — mixagem KR_AUDIO_*
import { loadMusicVolume, saveMusicVolume, musicSlotForWorld, DEFAULT_MUSIC_VOLUME } from './worldMusic.js'; // Música por mundo (KTD)
import { FrametimeMonitor, drsDecision, tierDecision, budgetFor, RateLimiter, FramePhaseMonitor, CadenceScheduler, DRS_MIN, DRS_MAX, postFxPlanFor, splitFrameDt } from './perf3d.js'; // Fase 35 + etapa runtime — DRS, telemetria e cadência
import { loadGfxSettings, saveGfxSettings, effectiveBaseTier } from './gfxsettings.js'; // Fase 35 — settings KR_GFX_*
import { HUD, shieldStatusText, shieldExpiredStatusText } from './hud3d.js';
import { PACKBAG_QG_KEY, packbagQgLoadout } from './hud3d.js'; // PackBack QG → loadout
import { LOOT_PERSIST_KEY, lootPersistFromPlayer } from './packbagRules3d.js'; // pilhagem até o GAME OVER (Lucas 2026-12-29)
import { createPostFX } from './postfx3d.js';
import { resolveQuality, qualityTier } from './quality3d.js';
import operativeCatalog from '../../../Content/Avatars/avatar_catalog.json';
import { officerCatalogEntries } from './officers.js';
import { SCENARIOS, resolveScenario } from './scenarios.js';
import { linearScaleFor, arenaRingStartFor } from './safeZone.js';
import { ringAgitation } from './faunaAI3d.js'; // Fauna/Flora IA: pressão do anel normalizada // Fase 12 — escala do mundo (culling das shells)
import { acidRainExposureAt } from './hazards3d.js'; // SSOT exposição chuva ácida (#519)
import { getOperativeAbility } from './operativeAbilities.js';
import { TrainIntro } from './trainIntro.js';
// Task 53 — TREM OFICIAL DO ZU: viagem a bordo + SSOT do protocolo (fases/grace)
import { TrainRide } from './trainRide3d.js';
// Comboio de caminhões de guerra do Zu (Ckesalth/Arukheea): viagem na carroceria aberta
import { ConvoyRide } from './convoyRide3d.js';
import { LandingRide } from './landingRide3d.js';
import { ZU_LANDING, LANDING_RADIO, LANDING_NAME, landingDoorWindowOpen, landingRoute } from '../shared/zuLanding.js';
import { ZU_CONVOY, convoyRadioFor, convoyNameFor, convoyDoorWindowOpen } from '../shared/zuConvoy.js';
import { zuCounterplayFor, zuCounterplayWindowOpen } from '../shared/zuInterior.js'; // counterplay do Zu por evento (cinto/máscara/salto)
// F69 — ESTAÇÃO CANÔNICA DO ZU na chegada (cenário dirigido pelo pipeline de IA)
import { ZuStation } from './station3d.js';
import { ZU_TRAIN, zuTrainPhase, trainRoute, seedHashOf, faceCenterYaw, doorWindowOpen, platformSlotPose } from '../shared/zuTrain.js';
import { resolveTrainTheme } from '../shared/zuTrainTheme.js'; // Fase 6 — tema do trem/estação/portal por mundo
import { armoryDropPlan } from '../shared/zuArmory.js'; // F68 — vagão de armamentos com LOOT REAL
import { buildWorldLayout as getWorldLayoutForTrain } from './layout3d.js';
import { SurvivalFX } from './survivalfx3d.js';
import { DeathDecalSystem, applyCorpseDecay, restoreCorpse, enforceCorpseCap, corpseCapFor, corpseFlies, CORPSE_DECAY } from './decals3d.js'; // Fase 20 — decal de morte; 2026-12-18 decomposição do corpo
import { DamageNumbers3D } from './damageNumbers3d.js'; // Fase 27 — números de dano flutuantes
import { TACTICAL_HOTKEY } from './tacticalmap3d.js'; // Fase 40 — hotkey do mapa tático (fonte única)
import { SeededRng } from '../shared/rng.js'; // Fase 18 — rng determinístico do FX de combate
import { refreshPojStrip, refreshPatenteChip } from './pojstrip.js'; // Fase 9 (fix) — painel POJ também no modo local
import { createDragFireGuard } from './dragFireGuard.js';
import { dronePose, apachePose, EXTRACTION, extractionZoneFor } from './extraction3d.js';
import { buildExtractionDrone } from './extractionDrone3d.js'; // drone militar de guincho (Lucas 2026-12-22)
import { buildExtractionApache, APACHE_VISUAL } from './extractionApache3d.js'; // Apache de resgate de Arukheea (Lucas 2026-12-26)
import { loadGltfModel, cloneModel, APACHE_MODEL, APACHE_TARGET_LENGTH, preloadOssadaGlbs } from './assets3d.js'; // GLB forjado do Apache (Forge #32) + preload ossadas EVA
import { mascotPastorFlagEnabled, createPastorPreview, PASTOR_PREVIEW_WORLD } from './mascotPastorPreview3d.js'; // Pastor N1: preview estática atrás de ?mascotPastor=1 (Barburhen)
import { floraGlbFlagEnabled, createFloraGlbPreview } from './floraGlbPreview3d.js'; // Flora GLB v2: vitrine das 5 espécies atrás de ?floraGlb=1
import { floraPlantEnabled, createFloraGlbPlanting } from './floraGlbPlanting3d.js'; // Plantio aprovado 2027-01-02: trio do mundo nas partidas (?floraPlant=0 desliga)
import { krFlagMaterial } from './krLogoFlag3d.js'; // bandeira KR oficial (#575) no pátio de extração // extração por drones: pose pura do canal // arrasto-disparo — arrastar p/ olhar não vira rajada (desktop)
import { createPostureButton, postureInput, weaponSlotForTap, interactPromptText, POSTURE_LABEL } from './touchControls3d.js'; // comandos mobile estilo FreeFire
import { populateBootSelectors, bindBootEntry, showBootError, setBootStatus } from './boot3d.js'; // boot vivo: seletores/botões antes do mundo (2026-12-15)
import { createHaptics, createMarshalVoice, loadHapticsEnabled } from './immersion3d.js'; // imersão: vibração tiro/dano + voz do Marechal no desembarque
import { createFlashlight, FLASHLIGHT_HOTKEY } from './flashlight3d.js'; // lanterna do Packbag: feixe triangular (Lucas 2026-12-18)
import { showLiveActionEntry } from './liveActionEntry3d.js'; // entrada live action por mundo (Lucas 2026-12-19): cena padrão sem o jogador, bonecos do Zu fora da vitrine

const PLAYABLE_OPERATIVE_CATALOG = Object.freeze(operativeCatalog.filter((operative) => operative.selectable !== false));
const BOOT_OPERATIVE_OPTIONS = Object.freeze([...PLAYABLE_OPERATIVE_CATALOG, ...officerCatalogEntries()]);

const SIM_DT = 1 / 30;
const VEST_COLORS = VEST_COLORS_FALLBACK;

// O grafo grande de renderização do mundo só é solicitado depois que o shell
// leve já pintou e o cenário inicial foi resolvido. O import compartilhado
// é memoizado; falha limpa o cache para permitir tentativa após recarga/retry.
let worldRuntimePromise = null;
export function loadWorldRuntime(scenarioId = 'CIGKV') {
  const selectedWorld = resolveScenario(scenarioId).id;
  if (!worldRuntimePromise) {
    worldRuntimePromise = import('./world3d.js').then((runtime) => {
      console.info('[Khaaos] recursos do mundo carregados', { scenarioId: selectedWorld });
      return runtime;
    }).catch((error) => {
      worldRuntimePromise = null;
      throw error;
    });
  }
  return worldRuntimePromise;
}

export class Game3D {
  #selectableOperatives = null; // Fase 11 — catálogo + insígnias OCE (memo)

  constructor(seed, { net = null, scenarioId = 'CIGKV', worldRuntime = null } = {}) {
    if (!worldRuntime) throw new Error('O runtime de mundo deve ser carregado antes de criar Game3D.');
    this.worldRuntime = worldRuntime;
    this.seed = seed;
    this.scenario = resolveScenario(scenarioId);
    // Boot vivo: se o jogador trocou o operativo enquanto o mundo
    // carregava (seletor já populado pelo bootstrap), a escolha vale.
    const bootOperativeId = document.querySelector('#operativeSelect')?.value;
    this.selectedOperative = BOOT_OPERATIVE_OPTIONS
      .find((operative) => operative.id === bootOperativeId) ?? PLAYABLE_OPERATIVE_CATALOG[0];
    // Fase 7 — modo squad (DBNO/revive) via ?squad=1; LOD mobile via ?q=low|medium|high
    // Fase 10 — prévia offline dos Oficiais de Classe Especial via ?officers=1
    const urlParams = new URLSearchParams(location.search);
    this.squadMode = urlParams.get('squad') === '1';
    this.officersMode = urlParams.get('officers') === '1';
    // Pastor Alemão N1: preview estática julgável só com ?mascotPastor=1
    // (e só Barburhen, no initWorld); sem flag, nenhum GLB é baixado.
    this.mascotPastorPreviewEnabled = mascotPastorFlagEnabled(location.search);
    this.mascotPastorPreview = null;
    // Flora GLB v2: vitrine julgável só com ?floraGlb=1 (qualquer mundo);
    // sem flag, nenhum GLB de flora é baixado.
    this.floraGlbPreviewEnabled = floraGlbFlagEnabled(location.search);
    this.floraGlbPreview = null;
    // Plantio da flora aprovada nas partidas (Lucas 2027-01-02): padrão
    // ligado, ?floraPlant=0 é o escape p/ A/B do veredito no G100.
    this.floraPlantEnabled = floraPlantEnabled(location.search);
    this.floraGlbPlanting = null;
    // Fase 56 — avatar GLB real no corpo do herói (?avatar=<id> da biblioteca).
    // Contrato do pipeline: QUALQUER falha de carga mantém o corpo procedural.
    this.avatarOverrideId = avatarById(urlParams.get('avatar') ?? '')?.id ?? null;
    // Fase 57 — corpo humano realista como PADRÃO (jogador + bots + remotos).
    // ?avatar=legacy|off|0|none mantém o corpo procedural antigo (escape hatch);
    // ?avatar=<id do pool> escolhe o rig do herói; sem parâmetro → determinístico.
    this.avatarParam = (urlParams.get('avatar') ?? '').trim();
    this.humanoidDisabled = LEGACY_BODY_IDS.includes(this.avatarParam.toLowerCase());
    this.humanoidPlayer = null;        // corpo GLB do herói (attach assíncrono)
    this.avatarRoot = null;
    this.avatarMixer = null;
    this.avatarShowcase = null;        // vitrine de rigs no menu
    this.avatarShowcaseMixer = null;
    this.quality = resolveQuality({ query: urlParams.get('q'), isTouch: matchMedia('(pointer: coarse)').matches, deviceMemory: navigator.deviceMemory ?? null });
    // Fase 35 — settings gráficas do jogador (KR_GFX_*): override manual de tier
    // vence o auto-detect; DRS/auto-tier assumem a partir do tier base efetivo.
    this.gfx = loadGfxSettings();
    this.quality = effectiveBaseTier(this.quality, this.gfx);
    // Fase 35 — laço de performance: EMA de frametime + estado do DRS/tier
    this.perfMon = new FrametimeMonitor();
    this.drsState = { overloadHold: 0, recoverHold: 0, lastChangeAgo: Infinity };
    this.drsScale = 1;
    this.tierState = { overloadHold: 0, recoverHold: 0, lastChangeAgo: Infinity };
    this.applyThrottle = new RateLimiter(150);   // aplicações de escala ≥150 ms
    this.perfHudThrottle = new RateLimiter(500); // telemetria HUD 2 Hz
    // Etapa runtime: instrumentação desligada por padrão (?perf=1 habilita) e
    // scheduler apenas para trabalho visual não autoritativo.
    this.framePhases = new FramePhaseMonitor({ enabled: urlParams.get('perf') === '1' });
    this.frameCadence = new CadenceScheduler();
    this._ambienceAnimals = [];
    this.basePixelRatio = 1;
    this.sim = new KhaaosSim3D({ seed, botCount: 12, scenarioId: this.scenario.id, spectate: true, squad: this.squadMode, officers: this.officersMode });
    this.applyPackbagLoadoutFromStorage();
    this.audio = new GameAudio();
    this.haptics = createHaptics({ enabled: loadHapticsEnabled() }); // KR_HAPTICS, ligado por padrão
    this.marshalVoice = createMarshalVoice(); // "GO GO GO... RUN" 1× por partida
    // Fase 19 — mixagem persistida (KR_AUDIO_*) aplicada ANTES do primeiro som
    this.audio.setMix(loadAudioMix());
    // Fase 43 — assinatura acústica por mundo (vento, chuva e piso padrão).
    this.audio.setWorldAmbience(this.scenario.id, {
      weather: ['Barburhen', 'Arukheea'].includes(this.scenario.id) ? 'rain' : 'clear',
    });
    // BUG 2 (reteste 09-12) — o olhar inicial nasce virado PARA O CENTRO
    // do mapa, não para -Z: yaw 0 só acerta no CIGKV (spawn (0,335)); em
    // Ckesalth o spawn (125,-80) com yaw 0 olhava 123° fora do centro — o
    // vilarejo a 54 m ficava atrás do jogador e NENHUM herói entrava no
    // frustum inicial. A sim também nasce com esse yaw (#spawnPlayer); o
    // input é a autoridade a cada step (sim3d #stepActor), por isso o init
    // vive aqui e não só na sim.
    this.input = { ...DEFAULT_INPUT, yaw: faceCenterYaw(this.scenario.playerSpawn.x, this.scenario.playerSpawn.z), pitch: 0 };
    this._landingYawApplied = false; // BUG 2 — snap de olhar no pouso (1× por partida)
    this.keys = new Set();
    this.abilityPending = false;
    this.postureButton = createPostureButton(); // botão único: 1 toque agacha, 2 deita, toque levanta
    this.abilityTouchDown = false;
    this.pointerLocked = false;
    this.accumulator = 0;
    this.clock = new THREE.Clock();
    this.animT = 0;
    this.zuOpen = true;
    this.ended = false;
    if (typeof window !== 'undefined') window.__kr = this; // probe de debug/e2e (console)
    // modo online (OnlineGame3D injeta o NetClient3D e substitui this.sim pela view)
    this.net = net;
    this.online = !!net;
    this.pendingSlot = 0;
    this.netAccumulator = 0;
    this.viewMode = resolveViewMode({
      param: new URLSearchParams(location.search).get('view'),
      stored: (() => { try { return localStorage.getItem(VIEW_STORAGE_KEY); } catch { return null; } })(),
      fallback: 'tps', // Task 62 — default: avatar à frente do console
    });
    this.cameraSway = 0;
    // Fase 4 — visual state dos arremessáveis/queda
    this.grenadeMeshes = new Map();   // id → mesh
    this.mineMeshes = new Map();      // id → mesh (mina da Packbag no chão)
    this.wallMeshes = new Map();      // id → mesh
    this.wallPositions = new Map();   // Fase 21 — id → última posição conhecida (decal de glooDown)
    this.parachutes = new Map();      // actorId → { chute, group }
    this.extractionDrones = new Map(); // actorId → veículo de extração (drone ou Apache, por zone.vehicle)
    this.extractionPad = null;         // visual do pátio (disco + feixe) da fase
    this.doorBrokenFx = new Set();    // Fase 25 — portas já com FX de quebra tocado
    this.shake = 0;                   // tremor de câmera (explosões)
    // Fase 5 — espectador + agachamento
    this.spectating = false;
    this.spectateTarget = null;
    this.placement = null;
    this.killer = null; // Reteste 09-12 — assassino da eliminação (enterSpectate → tela final)
    // Fase 10 — reação de impacto: atorId → { angle, power, age }
    this.hitFX = new Map();
    this.deathFX = new Map();   // Fase 12 — queda direcional por ator (ângulo/power capturados no fim)

    this.initRenderer();
    this.initWorld();
    this.initEntities();
    this.initCamera();
    // Lanterna do Packbag: nasce desligada/invisível (custo zero no Low);
    // o grupo é isento de culling — 1 draw quando acesa, nunca some.
    this.flashlight = createFlashlight({ THREE });
    this.scene.add(this.flashlight.group);
    propagateNoCull(this.flashlight.group);
    this.initInput();

    this.hud = new HUD({
      sim: this.sim,
      seed,
      onEntry: (entry) => this.startMatch(entry),
      onRestart: (nextSeed) => this.restart(nextSeed),
      onReplayExport: () => this.exportReplay(),
    });
    this.hud.audio = this.audio;
    this.hud.onViewToggle = () => this.toggleView(); // Task 62 — botão ◉ VISTA
    // Comandos mobile: postura e troca de arma por toque (mesma gramática
    // do teclado — C e 1/2 chamam os mesmos métodos).
    this.hud.onPostureTap = () => this.tapPosture();
    this.hud.onWeaponTap = () => this.tapWeaponPanel();
    this.hud.onPackbagWeaponTap = (weaponId) => this.equipPackbagWeapon(weaponId);
    this.hud.onPackbagItemTap = (itemId) => this.usePackbagItem(itemId);
    this.hud.onFlashlightTap = () => this.toggleFlashlight(); // lanterna do Packbag
    this.hud.setPostureUI(this.postureButton.posture);
    this.hud.setViewUI?.(this.viewMode); // botão 1ª pessoa legível desde o boot
    // Música por mundo (KTD — "Kháirus the Dragon"): volume persistido
    // (KR_AUDIO_MUSIC) + "tocando agora" no HUD. Autoplay: o navegador só
    // permite áudio após gesto do usuário. O primeiro clique OU tecla aquece
    // o grafo de GameAudio e desbloqueia o lobby — uma única vez, com guard
    // compartilhado (follow-up #538): `once` sozinho é por tipo de evento e
    // o segundo gesto sequestrava a faixa da partida de volta pro lobby.
    this.audio.music.setVolume(loadMusicVolume());
    this.audio.music.onNowPlaying = (label) => this.hud.setNowPlaying(label);
    const unlockAudio = createFirstGestureAudioUnlock(this.audio);
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    document.addEventListener('keydown', unlockAudio, { once: true });
    // Música dos painéis (Lucas, 2026-12-25, #526): QG = Voices Through
    // Stone; Bankhaaos/Guildas = Ledger of Fire (precedência do painel
    // específico). O platformEntry (chunk leve) anuncia a troca por evento
    // e guarda o slot pendente; aqui o motor toca — nunca sequestrando a
    // partida já iniciada. Sem gesto ainda, o slot fica pendente e o
    // primeiro gesto retoma ele (não o lobby).
    const playPanelMusic = (slot) => {
      if (this.sim?.started) return;
      if (slot === 'qg' || slot === 'bankhaaos' || slot === 'guildas') this.audio.playMusic(slot);
    };
    window.addEventListener('kr:qg-panel-music', (ev) => playPanelMusic(ev?.detail?.slot));
    if (window.__krQgMusicSlot) playPanelMusic(window.__krQgMusicSlot);
    // Abertura sem música junto (Lucas, 2026-12-29): o primeiro gesto
    // durante o filme só desbloqueia; o lobby entra quando a abertura
    // sai — e só se nenhum painel/partida já assumiu a faixa.
    window.addEventListener('kr:opening-ended', () => {
      if (this.sim?.started || !this.audio.music.unlocked) return;
      const slot = this.audio.music.slot;
      if (slot && slot !== 'lobby') return;
      if (window.__krQgMusicSlot) { playPanelMusic(window.__krQgMusicSlot); return; }
      this.audio.playMusic('lobby');
    });
    // Task 61 — look/aim touch: o pad direito entrega Δpixels; aqui vira yaw/pitch
    // com a MESMA convenção, sensibilidade e clamp do mousemove (initInput) —
    // incluindo a razão de ADS (~0.52×) e a sensibilidade do painel KR_GFX.
    this.hud.onLook = (dxPx, dyPx) => {
      const sens = (this.input.ads ? .0011 : .0021) * (this.gfx?.sens ?? 1);
      this.input.yaw -= dxPx * sens;
      this.input.pitch = Math.max(-1.35, Math.min(1.35, this.input.pitch - dyPx * sens));
    };
    this.hud.setAbility(this.selectedOperative.id, this.online);
    this.hud.setMatchStatus('AGUARDANDO ZU');
    this.hud.feed('Marechal', `Seed ${seed} carregada. Aguardando decisão ZU.`);
    this.initContentSelectors();
    this.initSpectatorUI();
    this.initAudioMixer(); // Fase 19 — painel de mixagem (jogador + espectador)
    this.initGfxPanel(); // Fase 35 — painel de vídeo/performance (KR_GFX_*)
    this.initPojPanel(); // Fase 9 (fix) — painel POJ do modal ZU também no modo local

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------- Fase 9 (fix) — painel POJ do modal ZU no modo LOCAL ----------
  // O regramento é público (/poj/state no mesmo origin) e o painel não pode
  // ficar eternamente em "—" só porque o jogador não entrou em sala online.
  // Em hospedagens estáticas (sem backend) o fetch falha e o painel permanece
  // neutro — o jogo nunca quebra. No modo online o OnlineGame3D mantém o
  // próprio ciclo de 15 s (sem duplicar timers: este método sai cedo lá).
  initPojPanel() {
    if (this.online) return;
    if (!document.querySelector('#pojStrip')) return;
    refreshPojStrip();
    refreshPatenteChip();
    this.pojTimer = setInterval(() => { refreshPojStrip(); refreshPatenteChip(); }, 15000);
  }

  // ---------- Fase 19 — painel de mixagem de volume (KR_AUDIO_*) ----------
  // Painel único (jogador + espectador): 4 sliders → audio.setMix ao vivo +
  // saveAudioMix imediato. Headless-safe: tudo atrás da existência do DOM.
  initAudioMixer() {
    const btn = document.querySelector('#audioBtn');
    const panel = document.querySelector('#audioMixer');
    if (!btn || !panel) return;
    btn.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      this.audio?.ui?.();
    });
    for (const input of panel.querySelectorAll('input[type="range"][data-channel]')) {
      const ch = input.dataset.channel;
      const out = panel.querySelector(`[data-out="${ch}"]`);
      const sync = () => {
        input.value = String(Math.round((this.audio?.mix?.[ch] ?? 1) * 100));
        if (out) out.textContent = `${input.value}%`;
      };
      sync();
      input.addEventListener('input', () => {
        const mix = this.audio?.setMix({ [ch]: Number(input.value) / 100 });
        if (mix) saveAudioMix(mix);
        if (out) out.textContent = `${input.value}%`;
      });
    }
    // Música por mundo (KTD): slider próprio + botão de mudo (KR_AUDIO_MUSIC).
    // Canal separado dos 4 canônicos — o contrato da Fase 19 não muda. Sem
    // tecla de mudo: M já é o mapa tático (TACTICAL_HOTKEY).
    const musicInput = panel.querySelector('input[type="range"][data-music="volume"]');
    const musicOut = panel.querySelector('[data-out="music"]');
    const musicMute = panel.querySelector('#musicMuteBtn');
    const syncMusic = () => {
      const m = this.audio?.music;
      if (musicInput) musicInput.value = String(Math.round((m?.volume ?? DEFAULT_MUSIC_VOLUME) * 100));
      if (musicOut) musicOut.textContent = `${musicInput?.value ?? Math.round(DEFAULT_MUSIC_VOLUME * 100)}%`;
      if (musicMute) musicMute.textContent = m?.muted ? '♪ MÚSICA: MUDO' : '♪ MÚSICA: ON';
    };
    syncMusic();
    musicInput?.addEventListener('input', () => {
      const v = this.audio?.music.setVolume(Number(musicInput.value) / 100);
      if (v !== undefined) saveMusicVolume(v);
      syncMusic();
    });
    musicMute?.addEventListener('click', () => {
      this.audio?.toggleMusicMute?.();
      this.audio?.ui?.();
      syncMusic();
    });
  }

  // ---------- Fase 35 — painel de vídeo/performance (KR_GFX_*) ----------
  // Espelha o painel de áudio: toggle + controles → saveGfxSettings imediato.
  // Trocas que mexem no pipeline (tier/postfx) reconstroem o composer na hora;
  // sens/shake/fps/drs são lidos a cada frame/uso — nada a reaplicar.
  // Headless-safe: tudo atrás da existência do DOM.
  initGfxPanel() {
    const btn = document.querySelector('#gfxBtn');
    const panel = document.querySelector('#gfxPanel');
    if (!btn || !panel) return;
    btn.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      this.audio?.ui?.();
    });
    const tierSel = panel.querySelector('[data-gfx="tier"]');
    const checks = ['postfx', 'drs', 'fps'].map((k) => panel.querySelector(`[data-gfx="${k}"]`));
    const shake = panel.querySelector('[data-gfx="shake"]');
    const sens = panel.querySelector('[data-gfx="sens"]');
    const out = (k) => panel.querySelector(`[data-out="${k}"]`);
    const sync = () => {
      if (tierSel) tierSel.value = this.gfx.tier;
      for (const [i, k] of ['postfx', 'drs', 'fps'].entries()) {
        const c = checks[i];
        if (c) c.checked = !!this.gfx[k];
      }
      if (shake) shake.value = String(Math.round(this.gfx.shake * 100));
      if (sens) sens.value = String(Math.round(this.gfx.sens * 100));
      const so = out('shake'); if (so) so.textContent = `${shake?.value ?? 100}%`;
      const po = out('sens'); if (po) po.textContent = `${sens?.value ?? 100}%`;
      // Carimbo do build (define do Vite no vite.config.js; 'dev' fora do
      // bundle). O typeof protege o módulo quando importado sem o build.
      const bo = out('build'); if (bo) bo.textContent = typeof __BUILD_COMMIT__ !== 'undefined' ? __BUILD_COMMIT__ : 'dev';
    };
    sync();
    const commit = (partial) => {
      this.gfx = saveGfxSettings(partial);
      sync();
      if ('tier' in partial && this.renderer) {
        // override manual: cancela degraus do auto-tier e aplica o tier pedido
        this.tierState = { overloadHold: 0, recoverHold: 0, lastChangeAgo: 0 };
        this.applyTierRuntime(effectiveBaseTier(this.quality, this.gfx));
      }
      if ('postfx' in partial && this.renderer) this.rebuildPost();
      this.audio?.ui?.();
    };
    tierSel?.addEventListener('change', () => commit({ tier: tierSel.value }));
    for (const [i, k] of ['postfx', 'drs', 'fps'].entries()) {
      checks[i]?.addEventListener('change', () => commit({ [k]: checks[i].checked }));
    }
    shake?.addEventListener('input', () => commit({ shake: Number(shake.value) / 100 }));
    sens?.addEventListener('input', () => commit({ sens: Number(sens.value) / 100 }));
  }

  // Fase 2.1 (item 2) — alterna o painel GFX por teclado (F3): com o ponteiro
  // travado (startMatch trava o canvas), o botão #gfxBtn é inalcançável por
  // clique — no reteste, 6 tentativas não abriram o painel. Ao ABRIR, sai do
  // pointer lock para que tier/checkboxes sejam clicáveis; ao fechar, o
  // ponteiro volta a ser travado no próximo clique no canvas (regra do
  // startMatch). Mesmo toggle do botão — sem duplicar a lógica de sync.
  toggleGfxPanel() {
    const panel = document.querySelector('#gfxPanel');
    if (!panel) return;
    const opening = panel.classList.contains('hidden');
    panel.classList.toggle('hidden');
    if (opening && this.pointerLocked) document.exitPointerLock();
    this.audio?.ui?.();
  }

  // ---------- infra (protegidos: reusados pelo OnlineGame3D) ----------
  initRenderer() {
    const canvas = document.querySelector('#arena3d');
    const rendererAttempts = [
      { antialias: true, powerPreference: 'high-performance' },
      // Sandboxes e GPUs integradas podem rejeitar o primeiro pedido de
      // contexto por causa do antialias/power hint, então tentamos o caminho
      // conservador antes de declarar WebGL indisponível.
      { antialias: false, powerPreference: 'low-power' },
      { antialias: false, powerPreference: 'default' },
    ];
    let lastRendererError = null;
    for (const options of rendererAttempts) {
      try {
        this.renderer = new THREE.WebGLRenderer({ canvas, ...options });
        break;
      } catch (error) {
        lastRendererError = error;
      }
    }
    if (!this.renderer) {
      const message = 'WebGL indisponível neste navegador. Ative a aceleração gráfica ou use um navegador com WebGL habilitado.';
      const overlay = document.createElement('div');
      overlay.id = 'webgl-init-error';
      overlay.setAttribute('role', 'alert');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:#090b12;color:#f8fafc;font:600 16px/1.5 system-ui,sans-serif;text-align:center';
      overlay.textContent = message;
      document.body.appendChild(overlay);
      console.error('[Khaaos] falha de inicialização WebGL:', lastRendererError);
      throw new Error(message, { cause: lastRendererError });
    }
    this.renderer.setSize(innerWidth, innerHeight);
    // Fase 35 — pixelRatio BASE do tier (cap); a escala DRS multiplicada é
    // aplicada por applyRenderScale() (inicia em 1.0 = comportamento antigo).
    this.basePixelRatio = Math.min(devicePixelRatio, qualityTier(this.quality).pixelRatio);
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.drsScale = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Anisotropia do tier, limitada ao teto real da GPU — definida ANTES de
    // initWorld construir as texturas procedurais da cena.
    this.worldRuntime.setTextureAnisotropy(Math.min(
      qualityTier(this.quality).anisotropy ?? 8,
      this.renderer.capabilities.getMaxAnisotropy(),
    ));
    this.worldRuntime.setFloraTextureTier(this.quality); // flora: tamanho/aniso do preset (Low intacto)
    // Fase 3 — perda de contexto WebGL: sem este listener, um context lost
    // (renderização por software, aba em background) deixa a tela preta sem
    // deixar rastro — hipótese aberta da Fase 2.1 (item 1). Com ele, o
    // jogador vê o aviso no rádio e o console registra o momento exato do
    // salto; preventDefault permite a restauração do contexto.
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[Khaaos] contexto WebGL perdido — a tela pode ficar preta até a restauração.');
      this.hud?.feed('ZU', 'Contexto WebGL perdido — se a tela ficar preta, aguarde a restauração ou recarregue.', 'bad');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      console.info('[Khaaos] contexto WebGL restaurado.');
      this.hud?.feed('ZU', 'Contexto WebGL restaurado.', 'good');
    });
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
      this.post?.setSize(innerWidth, innerHeight);
    });
  }

  // pós-processamento Live Action (bloom + grade); ?fx=0 desliga (fallback direto).
  // Fase 35 — o plano vem do TIER real (perf3d.postFxPlanFor): SSR só no high;
  // a setting KR_GFX postfx desliga o composer inteiro (achado G2 corrigido —
  // antes o tier médio pagava SSR completo via quality:'high' hardcoded).
  initPost() {
    const fxOff = new URLSearchParams(location.search).get('fx') === '0';
    if (fxOff || !this.gfx.postfx || !postFxPlanFor(this.quality)) { this.post = null; return; }
    this.post = createPostFX(this.renderer, this.scene, this.camera, { quality: this.quality });
    // T74-opt T02 — DOCX W1: chuva ácida é o clima canônico (ACID_RAIN F42).
    // Veredito Lucas: a chuva é da ÁREA DE RISCO — o tint verde-ácido só
    // entra fora da safe zone (updateRing liga/desliga pela exposição SSOT
    // do #519, lerp 1,5 s in/out). Dentro, céu limpo também no grade.
    if (this.post && this.scenario?.id === 'Barburhen') {
      this.post.setAcidTint(false);
      (this.scene.userData.postfx ??= {}).acidTint = false;
    }
    // Fase 4a — P1.3: névoa alucinógena é o clima canônico de Priadus
    // (SPORE_FOG F42): Priadus inicia com o tint violeta + warp sutil do
    // grade (lerp 1,5 s in/out) e publica a flag p/ probes/audit em
    // scene.userData.postfx — mesma gramática do tint ácido de Barburhen.
    if (this.post && this.scenario?.id === 'Priadus') {
      this.post.setSporeTint(true);
      (this.scene.userData.postfx ??= {}).sporeTint = true;
    }
  }

  // Fase 35 — reconstrói o composer pós troca de tier/setting (alvo raro:
  // dwell de 10 s entre tiers; toggle de setting é ação do usuário).
  rebuildPost() {
    const old = this.post;
    this.initPost();
    if (this.post) this.post.setSize(innerWidth, innerHeight);
    old?.composer?.dispose?.();
  }

  // Fase 35 — aplica a escala DRS ao pipeline (throttle 150 ms; muda pixelRatio
  // e propaga p/ os render targets do composer — a UI DOM fica nítida, só o 3D
  // é renderizado na escala reduzida).
  applyRenderScale() {
    if (!this.renderer) return;
    const pr = this.basePixelRatio * this.drsScale;
    if (Math.abs(this.renderer.getPixelRatio() - pr) < 0.01) return;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight);
    this.post?.setSize(innerWidth, innerHeight);
  }

  // Fase 35 — troca ESTRUTURAL de tier em runtime: cap de pixelRatio, resolução
  // do shadow map do sol (dispose do alvo antigo) e plano de pós-FX.
  applyTierRuntime(tier) {
    if (!this.renderer) return;
    this.quality = tier;
    // Cap de anisotropia acompanha o tier (vale p/ texturas criadas daqui
    // em diante; as da cena atual não são refeitas numa troca adaptativa).
    this.worldRuntime.setTextureAnisotropy(Math.min(
      qualityTier(tier).anisotropy ?? 8,
      this.renderer.capabilities.getMaxAnisotropy(),
    ));
    this.worldRuntime.setFloraTextureTier(tier); // vale p/ próxima construção de cena
    this.basePixelRatio = Math.min(devicePixelRatio, qualityTier(tier).pixelRatio);
    const q = qualityTier(tier);
    if (this.sun) {
      const size = q.shadowMapSize;
      if (this.sun.shadow.mapSize.width !== size) {
        if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      }
      // raio/texel do volume acompanham o tier (não só a resolução do mapa)
      this.worldRuntime.applyShadowFrustum(this.sun, tier);
    }
    // Fase 11 — a poda cosmética por tier acompanha a troca adaptativa nos
    // corpos já vestidos (sem isto, cair p/ Low não podava nada e voltar
    // p/ High não restaurava os microdetalhes).
    if (this.humanoidPlayer) applyHumanoidCosmeticTier(this.humanoidPlayer, tier);
    for (const entry of this.botOps?.values?.() ?? []) {
      if (entry?.humanoid) applyHumanoidCosmeticTier(entry.humanoid, tier);
    }
    this.rebuildPost();
    this.applyRenderScale();
    this.hud?.feed('Sistemas', `Perfil gráfico: ${tier.toUpperCase()} (adaptativo).`);
  }

  // Fase 35 — laço de performance por frame: mede dt (custo do frame ANTERIOR),
  // decide DRS e, se o piso não bastou, degrau de tier. Com gfx.drs off, o
  // monitor continua (telemetria), mas nenhuma decisão altera o pipeline.
  // Fase 2 — `perfDt` é o dt REAL (sem o clamp de 0,1 s da simulação): o
  // monitor, o DRS e o auto-tier enxergam o custo verdadeiro do frame, então
  // o HUD de FPS deixa de ter piso artificial em 10 FPS.
  updatePerf(dt, perfDt = dt) {
    const budget = budgetFor(this.quality);
    const ema = this.perfMon.push(perfDt, budget);
    if (!this.perfMon.warmed) return;
    if (this.gfx.drs) {
      const d = drsDecision({ emaMs: ema, budgetMs: budget, scale: this.drsScale, state: this.drsState, dt: perfDt });
      this.drsState = d.state;
      this.drsScale = d.scale;
      if (d.changed && this.applyThrottle.ready()) this.applyRenderScale();
    }
    if (this.gfx.tier === 'auto') {
      const t = tierDecision({ emaMs: ema, budgetMs: budget, tier: this.quality, drsScale: this.gfx.drs ? this.drsScale : 1, state: this.tierState, dt: perfDt });
      this.tierState = t.state;
      if (t.changed) { this.perfMon.reset(); this.applyTierRuntime(t.tier); }
    }
    if (this.gfx.fps && this.perfHudThrottle.ready()) {
      this.hud?.setPerf(this.perfMon.fps(), this.gfx.drs ? this.drsScale : 1, this.quality);
    }
  }

  // Sol acompanha o alvo com âncora em snap de texel (sem shimmer nas
  // bordas de sombra) e offset canônico do mundo.
  followSun(x, z) {
    // Plantio GLB: repartição LOD por distância (só quando anda >8 m).
    this.floraGlbPlanting?.update({ x, z });
    if (!this.sun) return;
    const a = this.worldRuntime.shadowAnchorFor(x, z, this.quality);
    const o = this.sunOffset ?? this.worldRuntime.sunOffsetFor(this.scenario.id);
    this.sun.position.set(a.x + o.x, o.y, a.z + o.z);
    this.sun.target.position.set(a.x, 0, a.z);
  }

  initWorld() {
    // Ossadas EVA: preload antes do buildScene p/ o GLB pousar junto do
    // dressing, sem fallback procedural prolongado no G100.
    if (this.scenario.id === 'Arukheea') preloadOssadaGlbs();
    const { scene, sun } = this.worldRuntime.buildScene(this.seed, this.scenario.id, this.renderer, this.quality); // cenário + envmap PBR (renderer)
    // T71 — o CHÃO é gameplay: nunca culled (esfera gigante já protege; tag cinta-e-cintas)
    scene.traverse((o) => { if (o.isMesh && o.name === 'terrain') propagateNoCull(o); });
    this.scene = scene;
    // Índice construído uma vez: grama/pedras vêm dos props visíveis, e as
    // zonas molhadas são exatamente as instâncias de água/lama do dressing.
    const surfacePatches = scene.userData?.districtDressing?.placements?.patches ?? [];
    this._footstepSurfaceAt = createFootstepSurfaceResolver({
      worldId: this.scenario.id,
      roads: roadSegments(scene.userData.layout),
      structures: scene.userData.layout?.structures ?? [],
      grassSpots: scene.userData.grassSpots ?? [],
      gravelSpots: (scene.userData.groundDressingSpots ?? []).filter((spot) => spot.type === 'stone'),
      wetZones: scene.userData.districtDressing?.footstepWetZones ?? [],
      mudZones: surfacePatches.filter((patch) => patch.type === 'mudpatch' || patch.type === 'mudlane'),
      plaza: this.scenario.id === 'CIGKV' || this.scenario.id === 'Barburhen'
        ? { x: 0, z: 0, r: 34, surface: 'concrete' } : null,
    });
    this.sun = sun;
    // F41 — exposição ACES POR CENÁRIO: o perfil de luz (world3d.lightingProfile)
    // traz a exposição do mood de cada mundo (noite gélida 1.12 … deserto 1.30);
    // 1.24 permanece como fallback se o perfil não chegar (cenário sem perfil).
    const lpExposure = scene.userData?.lighting?.exposure;
    if (Number.isFinite(lpExposure) && lpExposure > 0) this.renderer.toneMappingExposure = lpExposure;
    // Task 64 — a parede do anel MATERIALIZA o hazard canônico do cenário
    // (energia CIGKV, chuva ácida W1, esporos W2, fumaça W3, tsunami W4).
    this.ringWall = this.worldRuntime.createRingWall(this.scenario.id);
    scene.add(this.ringWall);
    propagateNoCull(this.ringWall); // Task 70 — fronteira do arena nunca some
    this.effects = new Effects(scene, {
      // Fase 18 — partículas de combate no pool compartilhado da cena
      // (1 draw call p/ TODO o FX: marcos + sobrevivências + combate).
      particles: scene.userData.particles ?? null,
      rng: new SeededRng(`${this.seed}:effects`),
    });
    // fonte da luz segue o jogador (sombras estáveis) preservando a
    // direção CANÔNICA do cenário (sunOffsetFor) — nunca o sol baixo único
    this.sunOffset = this.worldRuntime.sunOffsetFor(this.scenario.id);
    this.sun.target = new THREE.Object3D();
    scene.add(this.sun.target);
    // Fase 27 — números de dano flutuantes (assinatura Free Fire): pool de DOM
    // sobre o canvas, mundo-ancorado pela câmera; headless-safe (sem document vira no-op)
    this.damageNumbers = new DamageNumbers3D({ container: typeof document !== 'undefined' ? document.querySelector('#damageNumbers') : null });
    // Fase 7 — props ganham modelos GLTF REAIS quando os assets carregam
    // (fallback procedural permanece se o fetch falhar)
    this.worldRuntime.applyGltfProps(scene);
    // Pastor N1 atrás de flag: presença estática perto do spawn de
    // Barburhen p/ julgamento no G100 (sem rig/gameplay; falha mostra a
    // ficha N1 no selo, nunca placeholder procedural). Dispose no pagehide.
    if (this.mascotPastorPreviewEnabled && this.scenario.id === PASTOR_PREVIEW_WORLD) {
      this.mascotPastorPreview = createPastorPreview({
        scene, spawn: this.scenario.playerSpawn, worldId: this.scenario.id,
      });
      window.addEventListener('pagehide', () => this.mascotPastorPreview?.dispose(), { once: true });
    }
    // Flora GLB atrás de flag: fileira das 5 espécies perto do spawn p/
    // julgamento no G100 antes de trocar a floresta procedural.
    if (this.floraGlbPreviewEnabled) {
      this.floraGlbPreview = createFloraGlbPreview({
        scene, spawn: this.scenario.playerSpawn, worldId: this.scenario.id,
      });
      window.addEventListener('pagehide', () => this.floraGlbPreview?.dispose(), { once: true });
    }
    // Plantio da flora GLB aprovada: trio do mundo atual no corredor e
    // distritos, instanciado por tier×LOD (≤9 draws), contagem por preset.
    if (this.floraPlantEnabled) {
      this.floraGlbPlanting = createFloraGlbPlanting({
        scene, seed: this.seed, worldId: this.scenario.id,
        spawn: this.scenario.playerSpawn, quality: this.quality,
        districts: scene.userData.layout?.districts ?? [],
        colliders: scene.userData.layout?.placementColliders
          ?? scene.userData.layout?.colliders ?? [],
      });
      window.addEventListener('pagehide', () => this.floraGlbPlanting?.dispose(), { once: true });
    }
    // Fase 17 — FX das sobrevivências do mundo (tsunami/lava/gravidade/ácido):
    // consome os eventos da sim/servidor e materializa a regra de dano por altura.
    // Fase 26 — FX dos marcos × mundos: o SurvivalFX abastece os MARCOS com o
    // estado do hazard a cada frame (maré/erupção/despertar/estrobo por mundo)
    this.survivalFX = new SurvivalFX(scene, this.scenario, {
      particles: scene.userData.particles ?? null,
      landmarks: scene.userData.worldMarks ?? null,
    });
    // Fase 20 — decals de morte direcional com LOD (marcas de sangue orientadas
    // longe do atirador; pool com orçamento por tier de qualidade)
    this.deathDecals = new DeathDecalSystem(scene, { tier: this.quality });
  }

  initEntities() {
    // jogador (Fase 7 — variant do operativo define acessórios determinísticos)
    this.playerOp = createOperative({ skin: this.selectedOperative.colors.skinTone, vest: this.selectedOperative.colors.primary, trim: this.selectedOperative.colors.trim, variant: this.selectedOperative.id });
    this.scene.add(this.playerOp.group);
    propagateNoCull(this.playerOp.group); // Task 70 — avatar do jogador isento
    this.playerOp.group.visible = this.viewMode !== 'fps';
    this.#applyAvatarOverride(); // Fase 56 — corpo GLB real se ?avatar= válido; senão procedural
    this.firstPersonRig = createFirstPersonRig({ skin: this.selectedOperative.colors.skinTone, vest: this.selectedOperative.colors.primary });
    this.firstPersonRig.visible = this.viewMode === 'fps';
    this.playerWeapon = null;
    // bots (no modo online os atores remotos chegam via snapshot)
    // Fase 10 — bots nascem com LOD: modelo detalhado perto, proxy low-poly longe
    this.botOps = new Map();
    if (!this.online) {
      this.sim.bots.forEach((b, i) => {
        const ally = this.sim.squad && b.squad && b.squad === this.sim.player.squad;
        // Fase 10 — oficiais recebem paleta dourada canônica (identidade visual própria)
        // Fase 10 — bots nascem com LOD: modelo detalhado perto, proxy low-poly longe
        const palette = b.officer
          ? { skin: SKIN_TONES[(i * 3 + 1) % SKIN_TONES.length], vest: '#b98a1e' }
          : { skin: SKIN_TONES[(i * 3 + 1) % SKIN_TONES.length], vest: VEST_COLORS[i % VEST_COLORS.length] };
        const op = createCharacterLOD(
          createOperative({ ...palette, variant: b.officer ? 'OCE_OFFICER' : b.id }),
          buildOperativeProxy({ ...palette, variant: b.officer ? 'OCE_OFFICER' : b.id }),
          buildOperativeSilhouette(palette),
          { tier: this.quality }
        );
        this.scene.add(op.group);
        propagateNoCull(op.group); // Task 70 — bot isento (personagem é gameplay)
        attachWeapon(op.parts, op.group, b.weapon, b.weaponSkin);
        this.botOps.set(b.id, { op, weapon: b.weapon, skin: b.weaponSkin ?? null, name: this.makeNameTag(b.name, i, ally, !!b.officer), ally });
        this.#attachHumanoidForBot(this.botOps.get(b.id), b.op || b.id); // Fase 57 + Task 64 — corpo real com IDENTIDADE: mesmo operativo → mesmo avatar
      });
    }
    // loot
    this.lootMeshes = new Map();
    this.syncLoot(true);
  }

  initContentSelectors() {
    // Boot vivo (2026-12-15): o bootstrap já populou seletores e ligou a
    // troca de teatro ANTES de construir o mundo; aqui é idempotente
    // (dataset.bootBound impede listener duplicado) e cobre o caminho
    // online, onde o construtor roda sem o bootstrap local.
    populateBootSelectors({
      scenarios: SCENARIOS,
      operatives: BOOT_OPERATIVE_OPTIONS,
      scenarioId: this.scenario.id,
      selectedOperativeId: this.selectedOperative.id,
      onScenarioChange: (value) => {
        const url = new URL(location.href);
        url.searchParams.set('scenario', value);
        location.assign(url);
      },
    });
    this.#selectableOperatives = BOOT_OPERATIVE_OPTIONS;
    const selectionStatus = document.querySelector('#contentSelectionStatus');
    if (selectionStatus) selectionStatus.textContent = 'Aplicado no modo local. A habilidade individual é acionada com Q; o modo online ainda não a sincroniza.';
    // Fase 56 — vitrine de avatares GLB no menu (rigs reais, animação ao vivo)
    const avatarBarHost = document.querySelector('.content-selection');
    if (avatarBarHost) this.#initAvatarVitrine(avatarBarHost);

    const select = document.querySelector('#operativeSelect');
    if (!select) return;
    // Fase 7 — toggle de squad offline (recarrega com ?squad=1)
    const squadToggle = document.querySelector('#squadToggle');
    if (squadToggle) {
      squadToggle.checked = this.squadMode;
      squadToggle.addEventListener('change', () => {
        const url = new URL(location.href);
        url.searchParams.set('squad', squadToggle.checked ? '1' : '0');
        location.assign(url);
      });
    }
    // Opções e rótulo com contagem real já vieram do boot vivo acima
    // (populateBootSelectors) — aqui só o cartão e a troca de operativo.
    this.renderOperativeCard(this.selectedOperative);
    select.addEventListener('change', () => {
      if (this.sim.started) return;
      const operative = this.#findSelectable(select.value);
      if (!operative) return;
      this.selectedOperative = operative;
      const isOfficer = Boolean(operative.officerWeapon); // Fase 11 — insígnia OCE
      this.sim.player.operativeId = operative.id;
      if (isOfficer) {
        // offline: a insígnia aplica a carga canônica do OCE (arma/blindagem/velocidade)
        this.sim.player.weapon = operative.officerWeapon;
        this.sim.player.ammoMag = WEAPONS3D[operative.officerWeapon].magazine;
        this.sim.player.armor = operative.officerArmor;
        this.sim.player.gear = { vest: 2, helmet: 1, pack: 1 }; // combate: oficial de colete L2
        this.sim.player.speed = operative.officerSpeed;
      }
      this.hud.setAbility(operative.id, this.online);
      this.scene.remove(this.playerOp.group);
      this.playerOp = createOperative(isOfficer
        ? { skin: operative.colors.skinTone, vest: operative.colors.primary, trim: operative.colors.trim, variant: 'OCE_OFFICER' }
        : { skin: operative.colors.skinTone, vest: operative.colors.primary, trim: operative.colors.trim });
      this.playerOp.group.visible = this.viewMode !== 'fps';
      this.scene.add(this.playerOp.group);
      propagateNoCull(this.playerOp.group); // Task 70 — re-spawn do avatar re-isenta
      this.#applyAvatarOverride(); // Fase 56 — recoloca o corpo GLB no novo playerOp
      this.firstPersonRig?.traverse((node) => {
        // Fase 10 — recolor alcança apenas manga/colete (tintable); pele/luva/dedos mantêm cor
        if (node.isMesh && node.userData?.tintable && node.material?.color) node.material.color.set(operative.colors.primary);
      });
      this.playerWeapon = null;
      this.renderOperativeCard(operative);
    });
  }

  // Fase 11 — catálogo selecionável: operativos canônicos + as 3 insígnias OCE
  // (jogáveis — online o servidor valida contra o plano do POJ; a insígnia é
  // única por partida). Opções montadas pelo boot vivo (boot3d.js), ★ dourada.
  #findSelectable(id) {
    return (this.#selectableOperatives ?? BOOT_OPERATIVE_OPTIONS).find((o) => o.id === id) ?? null;
  }

  renderOperativeCard(operative) {
    const initials = operative.codename.split(/\s+/).map((part) => part[0]).join('').slice(0, 2);
    const sigil = document.querySelector('#operativeSigil');
    if (sigil) {
      sigil.textContent = initials;
      sigil.style.background = `linear-gradient(135deg, ${operative.colors.primary}, ${operative.colors.secondary})`;
    }
    const setText = (id, text) => { const node = document.querySelector(id); if (node) node.textContent = text; };
    setText('#operativeName', operative.codename);
    setText('#operativeRole', operative.specialization.replaceAll('_', ' '));
    setText('#operativeWorld', `MUNDO DE ORIGEM // ${operative.defaultWorld}`);
    setText('#operativeLore', operative.lore);
    setText('#operativeDisplay', `OPERATIVO // ${operative.codename}`);
  }

  makeNameTag(name, i, ally = false, officer = false, patente = null) {
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 26px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,8,12,.55)';
    ctx.fillRect(48, 6, 224, 44);
    // Fase 10 — Oficial de Classe Especial: moldura dourada + texto dourado
    if (officer) {
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3;
      ctx.strokeRect(48, 6, 224, 44);
    }
    // Fase 7 — aliados de squad em VERDE; inimigos em tons vermelhos; oficial em OURO
    ctx.fillStyle = officer ? '#ffd75e' : ally ? '#7dff8a' : (i % 2 ? '#e86a7a' : '#d8a0aa');
    // Fase 11 — patente no nametag: linha fina acima do nome (1º critério do 11º artigo)
    if (patente) {
      ctx.font = 'bold 15px Rajdhani, sans-serif';
      ctx.fillStyle = officer ? '#ffe9a8' : ally ? '#b9ffc2' : '#e9b7bf';
      ctx.fillText(String(patente).toUpperCase(), 160, 21);
      ctx.font = 'bold 26px Rajdhani, sans-serif';
      ctx.fillStyle = officer ? '#ffd75e' : ally ? '#7dff8a' : (i % 2 ? '#e86a7a' : '#d8a0aa');
      ctx.fillText(name, 160, 44);
    } else {
      ctx.fillText(name, 128, 36);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sprite.scale.set(officer ? 3.1 : 2.7, .62, 1);
    sprite.position.y = 2.25;
    sprite.renderOrder = 5;
    return sprite;
  }

  initCamera() {
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .1, 1200);
    this.camRig = { dist: 4.4, height: 1.9, shoulder: .75, curDist: 4.4 };
    this.camera.position.set(0, 3, 156);
    // Task 59 (sessão 56) — FIX-RAIZ do "personagem quadrado/sem corpo": o rig
    // de 1ª pessoa (braços orgânicos + arma) é FILHO DA CÂMERA, e a câmera
    // nunca foi add() à cena — filhos de nó fora do grafo NUNCA renderizam. O
    // jogador via só a mira flutuando (zero corpo) desde sempre.
    this.scene.add(this.camera);
    propagateNoCull(this.camera); // Task 70 — viewmodel/arma presos à câmera
    // Task 59 — luz de PREENCHIMENTO do viewmodel: presa à câmera, alcance
    // curto (~3 m) — ilumina só braços/arma (o sol da cena bate nas costas do
    // rig e o deixava uma silhueta preta ilegível).
    const vmLight = new THREE.PointLight('#fff2df', .9, 3.2, 2);
    vmLight.position.set(.1, -.05, -.15);
    this.camera.add(vmLight);
    if (this.firstPersonRig) {
      this.camera.add(this.firstPersonRig);
      this.firstPersonWeapon = createWeaponModel(this.sim.player.weapon);
      this.firstPersonRig.add(this.firstPersonWeapon.group);
      // Task 59 — viewmodel canônico: arma à DIREITA da mira e angulada p/ dentro
      // (antes: x=0 — a arma de costas cobria a mira no centro da tela)
      // Fase 2.1 (item 7) — viewmodel afastado da câmera (.15,-.16,-.66 →
      // .17,-.19,-.80): a pistola escura muito perto da câmera lia como um
      // "bloco preto gigante" no canto inferior direito. Ajuste de sensação,
      // a validar ao vivo — o modelo em si é pequeno (0.07×0.12×0.3 m).
      // Solda mão↔grip/apoio (veredito 2026-12-21 "primeira pessoa do
      // além"): posição deriva do grip na mão, nunca constante solta.
      fitFirstPersonWeapon(this.firstPersonRig, this.firstPersonWeapon.group, this.sim.player.weapon);
    }
    this.camKick = 0; // recuo visual do disparo (só câmera, não afeta a mira)
    this.initPost();
  }

  initInput() {
    const canvas = this.renderer.domElement;
    // Arrasto-disparo: vigia o gesto do botão esquerdo (só desktop/pointer
    // lock). Clique que (re)trava o pointer nunca atira: o mousedown dele
    // chega com pointerLocked=false e cai no guard abaixo; o estado do
    // guard também é zerado a cada mudança de lock.
    this.dragFire = createDragFireGuard();
    canvas.addEventListener('click', () => {
      if (!this.zuOpen && !this.ended && !this.pointerLocked && !this.isTouch()) canvas.requestPointerLock();
    });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      document.body.classList.toggle('locked', this.pointerLocked);
      this.dragFire.reset();
      if (!this.pointerLocked) this.input.fire = false;
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked) return;
      // Fase 35 — sensibilidade do jogador (KR_GFX_*, 0.3..2.5×); ADS mantém a
      // razão antiga (~0.52× do hip fire).
      const sens = (this.input.ads ? .0011 : .0021) * (this.gfx?.sens ?? 1);
      this.input.yaw -= e.movementX * sens;
      this.input.pitch -= e.movementY * sens;
      this.input.pitch = Math.max(-1.35, Math.min(1.35, this.input.pitch));
      // Arrasto de olhar detectado na janela inicial: corta o tiro e
      // suprime até soltar (a câmera continua girando normalmente).
      if (this.dragFire.pointerMove(e.movementX, e.movementY, performance.now())) {
        this.input.fire = false;
      }
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.pointerLocked) return;
      if (e.button === 0) this.input.fire = this.dragFire.pointerDown(performance.now());
      if (e.button === 2) this.input.ads = true;
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.input.fire = this.dragFire.pointerUp();
      if (e.button === 2) this.input.ads = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      // Fase 28 — QTE do trem (derail) consome as teclas da decisão (1/2/c/e):
      // nunca vazam para o jogo (troca de slot/interagir/agachar) nem pulam a
      // cinemática — o contrato é timeout = falha, não "qualquer tecla = fuga".
      if (this.trainIntro?.consumesKey?.(k)) return;
      this.keys.add(k);
      if (k === 'r') this.input.reload = true;
      if (k === 'e') this.input.interact = true;
      if (k === 'q' && !e.repeat) this.abilityPending = true; // Fase 8 — online também (autoritativa)
      if (k === 'h') this.input.medkit = true;
      if (k === 'n') this.input.eat = true; // fome — ração / carne
      if (k === 'b') this.input.drink = true; // sede — cantil / Safe Pack
      if (k === 'g') this.input.throw = true;      // Fase 4 — granada FRAG
      if (k === 'f') this.input.gloo = true;       // Fase 4 — Gloo Wall
      // Fase 40 — mapa tático em tela cheia (toggle; a partida NUNCA pausa)
      if (k === TACTICAL_HOTKEY && !e.repeat) this.hud?.toggleMap();
      if (k === 'c' && !e.repeat) this.tapPosture(); // postura: 1× agacha, 2× deita, de novo levanta
      // Task 62 — alternância 1ª/3ª pessoa (V)
      if (k === 'v' && !e.repeat) this.toggleView();
      // Lanterna do Packbag no desktop: L liga/desliga (F é gloo)
      if (k === FLASHLIGHT_HOTKEY && !e.repeat) this.toggleFlashlight();
      // Fase 2.1 (item 2) — F3 alterna o painel GFX mesmo com o ponteiro
      // travado: o botão #gfxBtn é inalcançável sob pointer lock (startMatch
      // trava o ponteiro; só ESC liberava). Ao abrir, sai do pointer lock
      // para os checkboxes serem clicáveis.
      if (k === 'f3' && !e.repeat) { e.preventDefault(); this.toggleGfxPanel(); }
      // Fase 2.1 (item 6) — Espaço/Enter com o modal do Zu aberto inicia a
      // partida (entrada agressiva, o CTA primário do modal): os botões do
      // modal eram só de clique e o Espaço no lobby não fazia nada — quem
      // abria ?scenario=priadus e apertava Espaço esperava para sempre.
      // Controles de formulário (select/input/botão focado) ficam com o
      // comportamento nativo — sem duplo startMatch.
      if (this.zuOpen && (k === ' ' || k === 'enter') && !e.repeat
        && !/^(SELECT|INPUT|BUTTON|TEXTAREA)$/.test(e.target?.tagName ?? '')) {
        this.startMatch('rush');
      }
      // F72 — POV INTERIOR da viagem (X): mesmo alternador do botão de
      // primeira pessoa (Lucas, 2026-12-29) — X, V e o toque no anel
      // movem a MESMA câmera, inclusive a bordo do transporte.
      const ride = this.trainRide ?? this.convoyRide;
      if (k === 'x' && !e.repeat && ride && !ride.done) {
        this.toggleView();
        this.hud?.feed('ZU', this.viewMode === 'fps' ? 'PRIMEIRA PESSOA — no seu lugar a bordo (X ou o botão volta à vista externa).' : 'VISTA EXTERNA — câmera da viagem (X ou o botão volta à primeira pessoa).', '');
      }
      // Fase 5 — espectador: troca o operativo acompanhado
      if (k === 'arrowleft' && !e.repeat) this.spectateCycle(-1);
      if (k === 'arrowright' && !e.repeat) this.spectateCycle(1);
      // troca de slot: offline aplica na sim; online agenda no próximo input
      if (k === '1') this.sim.switchSlot(1);
      if (k === '2') this.sim.switchSlot(2);
      if (k === '3') this.sim.switchSlot(3);
      if (k === '4') this.sim.switchSlot(4);
      if (k === '5') this.sim.switchSlot(5);
      if (k === 'escape') { if (this.pointerLocked) document.exitPointerLock(); this.hud?.closeMap(); } // F40 — Esc fecha o mapa
    });
    document.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  isTouch() { return matchMedia('(pointer: coarse)').matches; }

  // Botão único de postura (toque ou tecla C): 1× agacha, 2× rápido deita,
  // toque de novo levanta. Deitado + movimento = rastejar (sim input.prone).
  tapPosture(now = performance.now()) {
    const posture = this.postureButton.tap(now);
    this.hud?.setPostureUI(posture);
    this.hud?.feed('POSTURA', POSTURE_LABEL[posture], '');
    this.audio?.ui?.();
    return posture;
  }

  // Tocar no painel da arma alterna o slot (1↔2); sem arma secundária,
  // avisa em vez de fingir troca. Online agenda no próximo input (slot).
  // Lanterna do Packbag (botão no pop-up ou tecla L): feixe triangular
  // à frente do jogador p/ ambiente escuro. Só local neste slice —
  // replicação p/ remotos e reação de bots/fauna são decisão do Lucas.
  toggleFlashlight() {
    const on = this.flashlight.toggle();
    this.hud?.setFlashlightUI(on);
    this.hud?.feed('LANTERNA', on ? 'Feixe aceso — perímetro triangular à frente (L apaga).' : 'Feixe apagado.', '');
    this.audio?.ui?.();
    return on;
  }

  // Toque numa arma da Packbag (incl. faca do coldre): equipa na sim
  // (online agenda p/ a sala autoritativa) e o HUD lê a arma nova.
  equipPackbagWeapon(weaponId) {
    // Tocar de novo na faca/Kravmaga já equipada DESFERE o golpe
    // (Lucas 2026-12-28): re-equipar sem ação lia como Packbag estática.
    if ((weaponId === 'faca' || weaponId === 'kravmaga') && this.sim.player?.weapon === weaponId) {
      this.meleeTapPending = true;
      if (this.sim.online) this.pendingEquip = weaponId; // sala confirma equip+fire no mesmo input
      this.hud?.feed('GOLPE', weaponId === 'faca' ? 'Faca — golpe!' : 'Kravmaga — golpe!', 'good');
      return true;
    }
    const online = !!this.sim.online;
    const ok = this.sim.equipWeapon?.(weaponId);
    if (!ok) { this.hud?.feed('ARMA', 'Não foi possível equipar agora', ''); return false; }
    // Online: equipWeapon só agenda input.equip. A sala confirma pelo evento.
    if (!online) {
      const names = { faca: 'Faca Nível 1', kravmaga: 'Kravmaga — habilidade nata', g19: 'Pistola 9MM', m4: 'Rifle de Assalto', shotgun: 'Escopeta de Trincheira' };
      this.hud?.feed('ARMA', `${names[weaponId] || 'Arma da Packbag'} equipada`, '');
      this.audio?.ui?.();
    }
    return true;
  }

  usePackbagItem(itemId) {
    if (itemId === 'reload') { this.input.reload = true; this.hud?.feed('PACKBAG', 'Recarregando', 'good'); return true; }
    const ok = this.sim.usePackbagItem?.(itemId);
    const names = { kit: 'Kit de Primeiros Socorros', bandagem: 'Bandagem de Campo', adrenalina: 'Adrenalina', agua: 'Cantil (Água)', racao: 'Ração de Campanha', energetico: 'Energético', 'mascara-gas': 'Máscara de Gás', granada: 'Granada', mina: 'Mina Terrestre', gloo: 'Muro de Proteção', colete: 'Colete', capacete: 'Capacete', luva: 'Luva Tática', joelheira: 'Joelheira', coturno: 'Coturno' };
    const name = names[itemId] || 'Item';
    if (ok && (itemId === 'agua' || itemId === 'racao')) {
      // Selecionável (Lucas 2026-12-28): feedback de seleção mesmo cheio.
      const p = this.sim.player ?? {};
      const full = itemId === 'agua' ? (p.thirst ?? 100) >= 100 : (p.hunger ?? 100) >= 100;
      this.hud?.feed('PACKBAG', `${name} selecionado${full ? ' — já cheio' : ''}`, 'good');
    } else if (ok && itemId === 'mina') {
      this.hud?.feed('PACKBAG', `${name} armada no chão à frente`, 'good');
    } else {
      this.hud?.feed('PACKBAG', ok ? `${name} usado` : `${name} sem uso agora`, ok ? 'good' : '');
    }
    if (ok) this.audio?.ui?.();
    return !!ok;
  }

  tapWeaponPanel() {
    const p = this.sim.player;
    const slot = weaponSlotForTap(p.activeSlot ?? 1, p.slots ?? {});
    if (!slot) { this.hud?.feed('ARMA', 'Sem arma secundária — colete outra arma no ring', ''); return false; }
    this.sim.switchSlot(slot);
    this.audio?.ui?.();
    return true;
  }

  // ---------- Task 62 — alternância de câmera (1ª pessoa ↔ avatar à frente) ----------
  // Tecla V + botão ◉ VISTA do HUD. Persistida em localStorage (kr_view_mode);
  // ?view= da URL tem prioridade apenas na abertura (resolveViewMode).
  toggleView() {
    this.setViewMode(this.viewMode === 'fps' ? 'tps' : 'fps');
  }

  // A bordo do transporte, primeira pessoa é o POV interior do seu
  // lugar e terceira é a vista externa/cinema da viagem. Sem esta
  // sincronia o botão alternava só o modo a pé e, durante trem/
  // comboio/lancha, o toque não mudava nada na tela (Lucas,
  // 2026-12-29: "ainda estamos sem a opção").
  #syncRideCameraToView() {
    const ride = this.trainRide ?? this.convoyRide;
    if (ride && !ride.done) ride.setCameraMode(this.viewMode === 'fps' ? 'interior' : 'cinema');
  }

  setViewMode(mode) {
    if (mode !== 'fps' && mode !== 'tps' || mode === this.viewMode) return;
    this.viewMode = mode;
    this.#syncRideCameraToView();
    try { localStorage.setItem(VIEW_STORAGE_KEY, mode); } catch { /* storage privado */ }
    // visibilidade: em 1ª pessoa o corpo do jogador dorme (o rig FP assume);
    // em 3ª pessoa o operativo volta com a arma presa nas mãos.
    if (this.playerOp?.group) this.playerOp.group.visible = mode !== 'fps';
    if (this.firstPersonRig) this.firstPersonRig.visible = mode === 'fps';
    if (mode === 'tps') { this.camRig.curDist = 4.4; this.camRig.curEye = 1.62; } // re-enquadra
    this.hud?.setViewUI?.(mode);
    this.hud?.viewToast?.(mode === 'fps' ? 'CÂMERA // PRIMEIRA PESSOA' : 'CÂMERA // AVATAR À FRENTE (3ª PESSOA)');
  }

  // ---------- fluxo ----------
  // ─── Fase 56 — avatares GLB (rigs reais) no herói e na vitrine do menu ───
  // Contrato (hero3d/avatars3d): asset OPCIONAL — qualquer falha mantém o
  // corpo procedural de createOperative(); nada aqui pode quebrar o boot.
  #removeAvatarModel() {
    if (this.avatarRoot?.parent) this.avatarRoot.parent.remove(this.avatarRoot);
    this.avatarRoot = null;
    this.avatarMixer = null;
  }

  #setProceduralBodyVisible(visible) {
    const g = this.playerOp?.group;
    if (!g) return;
    const keep = new Set();
    const wr = g.userData?.weaponRig?.group; // arma continua viva sobre o corpo GLB
    if (wr) wr.traverse((o) => keep.add(o));
    const shadow = this.playerOp?.parts?.shadow; // sombra de contato canônica
    if (shadow) shadow.traverse((o) => keep.add(o));
    g.traverse((o) => {
      if (o === this.avatarRoot || keep.has(o) || o.userData?.avatarAsset) return;
      if (o.isMesh || o.isSkinnedMesh) o.visible = visible;
    });
  }

  // Task 70 — passe de culling por distância: raio por tipo (props 110 m,
  // shells 320 m, grama 90 m; céu/montanhas isentos por altura ≥ 18 m) com
  // histerese de 8 m contra pop na fronteira. Raízes tagged noCull (avatares,
  // loot, em-voo, palco, fronteira, câmera) são simplesmente ignoradas.
  // Custo: traverse O(n) a 4 Hz — barato contra 1100 submits/frame.
  #cullPass() {
    if (!this.camera || !this.scene) return;
    const cam = this.camera.position;
    const wp = new this.camera.position.constructor();
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      const u = o.userData;
      if (u.noCull) return;                                  // raiz isenta
      if (u._v0 === undefined) u._v0 = o.visible;            // visibilidade base do jogo
      if (!u._v0) return;                                    // nunca força o que o jogo esconde
      o.getWorldPosition(wp);
      // Reteste 08-12: o detalhe da FOLHA da porta vive aninhado (pivot → leaf
      // → mesh) e o parent.name não é 'shell:' — sem subir a árvore ele cairia
      // no raio de prop (110 m) e a porta sumiria antes do batente. Sobe até
      // o host 'shell:' quando o mesh é detalhe de shell.
      let cullName = o.parent?.name || o.name || '';
      if (u.shellDetail && !String(cullName).startsWith('shell:')) {
        let p = o.parent;
        while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
      }
      // Fase 12: o raio de culling das shells escala com o mundo (320 → 716 m no CIGKV) — sem isso as cascas da borda sumiriam dentro do anel maior.
      // Reteste 08-12: o DETALHE fino das shells (vidro, batente, folha de
      // porta — userData.shellDetail) usa shellDetailM: o casco
      // (skyline/marcos) continua visível até 716 m, só o detalhe fino some.
      // Veredito 2026-12-14 (FPS 9–19 no G100): o detalhe NÃO escala com o
      // mundo — batente de 0,1 m a 335 m é sub-pixel a 55% de resolução em
      // qualquer escala de mapa; escalar o raio submetia o detalhe da arena
      // inteira. 150 m absolutos (legibilidade é pixel, não fração do anel).
      const radius = cullRadiusFor({
        name: cullName, worldY: wp.y,
        shellM: Math.round(CULL.shellM * linearScaleFor(this.scenario.id)),
        shellDetail: !!u.shellDetail,
        shellDetailM: CULL.shellDetailM,
        overrideM: u.cullRadiusM ?? null, // E1 — raio próprio do chunk (CIGKV 130 m)
      });
      if (radius == null) { o.visible = true; return; }      // céu/montanhas: SEMPRE
      // T71 FIX regressão: meshes GRANDES (terreno 440 m, domo, shells) têm o
      // CENTRO além do raio com o jogador EM CIMA — cull pela bounding sphere
      // (dist efetiva = dist(centro) − raio; dentro da esfera ⇒ nunca culled).
      // E1 — chunk com cloudCull usa a esfera da NUVEM de instâncias
      // (o.boundingSphere do InstancedMesh), não a da geometria pequena:
      // visível se a instância mais próxima está no raio.
      const geo = o.geometry;
      if (!geo?.boundingSphere) geo?.computeBoundingSphere?.();
      const bs = (u.cloudCull && o.boundingSphere) ? o.boundingSphere : geo?.boundingSphere;
      let eff;
      if (bs) {
        const cx = bs.center.x, cy = bs.center.y, cz = bs.center.z;
        // centro da esfera em espaço MUNDO (meshes estáticos: matrixWorld ok)
        const m = o.matrixWorld.elements;
        const wx = m[0] * cx + m[4] * cy + m[8] * cz + m[12];
        const wy = m[1] * cx + m[5] * cy + m[9] * cz + m[13];
        const wz = m[2] * cx + m[6] * cy + m[10] * cz + m[14];
        const scale = Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2],
          m[4] * m[4] + m[5] * m[5] + m[6] * m[6],
          m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
        eff = cullEffectiveDist({ camX: cam.x, camY: cam.y, camZ: cam.z, cx: wx, cy: wy, cz: wz, r: bs.radius * Math.sqrt(Math.max(1, scale)) });
      } else {
        eff = Math.hypot(wp.x - cam.x, wp.y - cam.y, wp.z - cam.z);
      }
      o.visible = cullDecide({ dist: eff, radius, baseVisible: true, hidden: !o.visible });
    });
  }

  async #applyAvatarOverride() {
    // Fase 57 — corpo humano realista do HERÓI. O GLB é o corpo PADRÃO:
    // sem ?avatar= → determinístico pelo operativo; ?avatar=<id pool> → escolha
    // explícita; ?avatar=legacy|off|0|none → corpo procedural antigo (escape
    // hatch); QUALQUER falha de load/rig → procedural assume (doutrina hero3d).
    // Fase 60 — o corpo agora é CORRETO POR SEXO DA IDENTIDADE (SK_Gwen →
    // rigs femininos) e recebe VESTIMENTA/ACESSÓRIOS dos 33 looks do catálogo
    // (32 jogáveis + TALON legado; headgear, colete, mochila e facção nos bones).
    this.humanoidPlayer = null;
    if (this.humanoidDisabled) { this.#setProceduralBodyVisible(true); return; }
    const g = this.playerOp?.group;
    if (!g) return;
    const identityId = this.selectedOperative?.id ?? 'player';
    const override = this.avatarOverrideId ?? this.avatarParam;
    const id = override
      ? resolveGameplayAvatar(override, identityId)
      : poolBodyForIdentity(identityId); // Fase 60 — corpo por identidade
    if (!id) { this.#setProceduralBodyVisible(true); return; } // estático/inválido: procedural
    const body = await createHumanoidBody({ avatarId: id });
    if (!body || this.playerOp?.group !== g) { this.#setProceduralBodyVisible(true); return; } // troca de operativo durante o load
    attachHumanoidToOperative(this.playerOp, body);
    // Fase 60 — vestimenta/acessórios da identidade no corpo real (override
    // explícito de pool usa o look do próprio operativo quando existir).
    const look = resolveIdentityLook(identityId);
    this.humanoidPlayerSex = look.sex;
    dressHumanoid(body, look, { tier: this.quality });
    syncHumanoidGear(body, this.playerOp.parts); // Task 64 — capacete/colete/mochila nos bones reais
    propagateNoCull(this.playerOp.group); // cosméticos/gear novos também isentos
    this.humanoidPlayer = body;
  }

  // Fase 57 — corpo humano realista nos ATORES REMOTOS/bots (attach único,
  // assíncrono e idempotente: o GLB vive no tier DETALHADO do LOD, então o
  // proxy/silhueta seguem governando a distância automaticamente).
  async #attachHumanoidForBot(entry, seed) {
    if (this.humanoidDisabled || !entry?.op?.detailGroup || entry.humanoid !== undefined) return;
    entry.humanoid = null; // reserva: evita attach duplo durante o load
    // Fase 60 — bots vestem o ROSTER JOGÁVEL (32 identidades): corpo por sexo
    // da identidade + uniforme/acessórios; TALON segue só como lookup legado.
    const identityId = identityForBot(seed);
    const look = resolveIdentityLook(identityId);
    const body = await createHumanoidBody({ avatarId: poolBodyForIdentity(identityId) });
    if (!body || !entry.op?.detailGroup) return; // ator saiu durante o load → GC
    attachHumanoidToOperative({ group: entry.op.detailGroup, parts: entry.op.detailParts }, body);
    dressHumanoid(body, look, { tier: this.quality });
    entry.humanoidSex = look.sex;
    syncHumanoidGear(body, entry.op.detailParts ?? entry.op.parts); // Task 64 — gear nos bones do remoto
    propagateNoCull(entry.op.detailGroup); // corpo/cosméticos/gear isentos do cull
    entry.humanoid = body;
  }

  #initAvatarVitrine(host) {
    const bar = document.createElement('div');
    bar.className = 'avatar-glb-bar';
    const label = document.createElement('div');
    label.className = 'section-label';
    label.textContent = 'AVATARES GLB // RIGS REAIS (FASE 56)';
    const strip = document.createElement('div');
    strip.className = 'avatar-glb-strip';
    for (const a of AVATAR_GLB_LIBRARY) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'avatar-glb-chip';
      chip.dataset.avatarId = a.id;
      chip.textContent = `${a.tier === 'animated' ? '▶ ' : a.tier === 'rigged' ? '◆ ' : '○ '}${a.id}`;
      chip.title = `Pré-visualizar ${a.id} (${a.tier === 'animated' ? 'animação embutida' : a.tier === 'rigged' ? 'rig real' : 'estático'})`;
      chip.addEventListener('click', () => this.#showAvatarShowcase(a.id, chip));
      strip.appendChild(chip);
    }
    const hint = document.createElement('small');
    hint.className = 'avatar-glb-hint';
    hint.id = 'avatarGlbHint';
    hint.textContent = 'Clique para pré-visualizar girando · para JOGAR com o corpo real: ?avatar=<id>';
    bar.append(label, strip, hint);
    host.appendChild(bar);
  }

  async #showAvatarShowcase(id, chip = null) {
    const a = await loadAvatarGlb(id);
    if (!a?.root) {
      const h = document.querySelector('#avatarGlbHint');
      if (h) h.textContent = `avatar ${id} indisponível — o corpo procedural segue no jogo`;
      return;
    }
    this.#removeAvatarShowcase();
    normalizeAvatarScale(a.root);
    fitAvatarToGround(a.root);
    a.root.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = false; o.receiveShadow = false; } }); // vitrine não suja sombra do mundo
    // palco próprio: container giratório com key/fill lights + pedestal — o
    // menu é noturno e o GLB não pode depender das luzes do mundo para ler
    const stage = new THREE.Group();
    stage.name = 'avatar_glb_stage';
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(.85, .95, .06, 28),
      new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: .8, metalness: .3, emissive: 0x2a1f33, emissiveIntensity: .35 }),
    );
    pedestal.position.y = .03;
    stage.add(pedestal);
    const key = new THREE.DirectionalLight(0xfff2dd, 2.4); key.position.set(1.8, 3.4, 2.2); stage.add(key);
    const fill = new THREE.DirectionalLight(0x7d9dff, .9); fill.position.set(-2.2, 1.6, 1.4); stage.add(fill);
    const rim = new THREE.DirectionalLight(0xffd27d, 1.2); rim.position.set(0, 2.2, -2.6); stage.add(rim);
    stage.add(a.root);
    a.root.position.y = .06; // sobre o pedestal
    this.avatarShowcase = stage;
    this.scene.add(stage);
    propagateNoCull(stage); // Task 70 — palco do menu nunca some
    // palco: na frente da câmera do menu e DESLOCADO À DIREITA (fora do painel
    // DOM — o rig fica visível na área livre da tela), pés ~0.9 m abaixo do olho
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const pos = this.camera.position.clone().add(dir.multiplyScalar(3.0)).add(right.multiplyScalar(1.35));
    pos.y -= 0.92;
    stage.position.copy(pos); // o PALCO viaja para frente da câmera (a.root vive dentro dele)
    if (a.clips?.length) {
      this.avatarShowcaseMixer = new THREE.AnimationMixer(a.root);
      this.avatarShowcaseMixer.clipAction(a.clips[0]).play();
    }
    if (chip) {
      for (const c of document.querySelectorAll('.avatar-glb-chip.is-active')) c.classList.remove('is-active');
      chip.classList.add('is-active');
      const h = document.querySelector('#avatarGlbHint');
      if (h) h.textContent = `pré-visualizando ${id} — para jogar com este corpo: ?avatar=${id}`;
    }
  }

  #removeAvatarShowcase() {
    if (this.avatarShowcase?.parent) this.scene.remove(this.avatarShowcase);
    this.avatarShowcase = null;
    this.avatarShowcaseMixer = null;
    for (const c of document.querySelectorAll('.avatar-glb-chip.is-active')) c.classList.remove('is-active');
  }

  // Desembarque do Zu: a voz do Marechal ordena a saída (1× por partida,
  // duck curto na música p/ a ordem passar por cima da trilha).
  #marshalGo() {
    if (this.marshalVoice.go()) this.audio.duckMusic(3600, 0.35);
  }

  // Entrada live action + cobertura anti-resíduo (Lucas, 2026-12-20;
  // reteste G100 2026-12-29: "Depois do Live Action ... apareceu a
  // entrada Roblox ainda"): onde há cena, ela SUBSTITUI a vitrine do
  // transporte. O filme do CIGKV dura 10 s e o trem só chega aos 16 s —
  // o fim do vídeo NÃO pode derrubar a proteção e devolver o interior
  // com passageiros procedurais pelos 6 s restantes (pulando o filme,
  // eram 14 s). `_liveActionCover` é só o overlay na tela;
  // `_liveActionShown` é o latch anti-resíduo da partida: com ele, a
  // câmera do trem fica no exterior da chegada até o desembarque.
  // Sim/autoridade/evento intactos por baixo. Offline (startMatch) e
  // online (matchStart autoritativo) chamam aqui.
  showLiveActionCover() {
    try { this.liveActionEntry = showLiveActionEntry({ scenarioId: this.scenario?.id, onDone: () => { this._liveActionCover = false; } }); } catch { this.liveActionEntry = null; }
    this._liveActionCover = !!this.liveActionEntry;
    this._liveActionShown = !!this.liveActionEntry;
    this._zuCounterplayDone = null;
    return this.liveActionEntry;
  }

  // PackBack do QG é montada DEPOIS do boot (jogador no QG): reler a
  // seleção salva ao entrar na partida, não só no construtor — senão o
  // rifle salvo nunca entra nos slots (war-i-ui-e2e #673, Lucas G100).
  // applyPackbagLoadout é idempotente (consumíveis não duplicam).
  applyPackbagLoadoutFromStorage(countRing = false) {
    // Colete/capacete atualizam a cada Ring e não se perdem (Lucas
    // 2026-12-27): contador local do aparelho; online a sala segue
    // autoritativa no nível inicial até existir progressão no servidor.
    let ringNumber = 1;
    try {
      const saved = JSON.parse(localStorage.getItem('KR_PACKBAG_GEAR_V1') || 'null');
      ringNumber = Math.max(1, Math.floor(Number(saved?.ring) || 1));
      if (countRing) {
        ringNumber += saved?.ring ? 1 : 0;
        localStorage.setItem('KR_PACKBAG_GEAR_V1', JSON.stringify({ ring: ringNumber }));
      }
    } catch { /* storage privado: Ring 1, nível 1 */ }
    try {
      this.sim.applyPackbagLoadout(
        packbagQgLoadout(JSON.parse(localStorage.getItem(PACKBAG_QG_KEY) || 'null')),
        // Pilhagem persistente: o que foi pilhado volta por cima do QG
        // até o GAME OVER apagar (Lucas, 2026-12-29).
        { ringNumber, loot: JSON.parse(localStorage.getItem(LOOT_PERSIST_KEY) || 'null') },
      );
    } catch { this.sim.applyPackbagLoadout([], { ringNumber }); }
  }

  // Grava o estado pilhado no aparelho a cada coleta/uso: voltar ao
  // War'I (ou fechar e reabrir) nunca reseta a pilhagem. Online a sala
  // é a autoridade — o estado local não sobrescreve o servidor.
  persistLootState() {
    if (this.sim?.online) return false;
    const state = lootPersistFromPlayer(this.sim?.player);
    if (!state) return false;
    try { localStorage.setItem(LOOT_PERSIST_KEY, JSON.stringify(state)); return true; }
    catch { return false; }
  }

  // GAME OVER (morte/ficou para trás): só aqui a pilhagem se perde.
  clearLootStateGameOver() {
    try { localStorage.removeItem(LOOT_PERSIST_KEY); } catch { /* storage privado */ }
  }

  startMatch(entry) {
    this.marshalVoice.reset();
    this.audio.init(); this.audio.resume();
    this.applyPackbagLoadoutFromStorage(true);
    this.sim.start(entry);
    this.#removeAvatarShowcase(); // Fase 56 — vitrine de rigs sai quando a partida começa
    this.damageNumbers?.clear(); // Fase 27 — partida nova, tela limpa
    this.zuOpen = false;
    this.hud.hideZu();
    // Entrada live action (Lucas, 2026-12-19): cena padrão do mundo sem o
    // jogador em cena cobre a vitrine dos bonecos do Zu; evento do Zu,
    // transporte e autoridade da sim seguem intactos por baixo, e a cena
    // corta para o desembarque/primeiro quadro jogável. Best-effort:
    // qualquer falha da cena nunca bloqueia a partida.
    this.showLiveActionCover();
    this.hud.setMatchStatus('RING EM OPERAÇÃO');
    this.hud.feed('CIGKV', entry === 'belt' ? 'Cinto travado. Defesa de impacto ampliada.' : 'Entrada agressiva. Velocidade ampliada.');
    // Pós-#473 (decisão 09-12): o modo portal foi aposentado — o rádio de
    // embarque agora só tem o ramo do comboio (o trem não tem aviso próprio
    // neste ponto); o ramo de entrada em solo saiu junto com o modo.
    // Fase 4a — CAUSA CONFIRMADA do "nenhum aviso observado" no reteste ao
    // vivo no CELULAR (2026-12-07): o feed('ZU', ...) acima EXISTE e roda,
    // mas o painel do rádio é `display: none` em telas de toque
    // (styles3d.css `@media (pointer: coarse) { .feed-panel, ... }`) — a
    // mensagem entra no DOM e ninguém a vê no celular. O aviso agora vai
    // TAMBÉM pelo toast grande central (hud.viewToast, Task 62 — fixo, sem
    // regra de mídia que o esconda), visível em desktop e no celular. O
    // feed continua como registro persistente no desktop. Não se mexe no
    // CSS do painel (espaço de tela no touch é decisão de layout, não bug
    // do aviso) — se o Lucas quiser o rádio persistente no celular, é
    // follow-up de HUD, não desta fase.
    // Comboio — o rádio do Zu no embarque é o do comboio (spec §6), com o
    // toast do modo.
    if (this.sim.zuIngress?.mode === 'landing') {
      this.hud.feed('ZU', LANDING_RADIO, '');
      this.hud.viewToast('DESEMBARQUE NAVAL — EM PÉ, FRENTE PRA RAMPA · ESCUDO 15s');
      this.hud.feed('ZU', `Transporte: ${LANDING_NAME}.`, '');
    } else if (this.sim.zuIngress?.mode === 'convoy') {
      this.hud.feed('ZU', convoyRadioFor(this.scenario?.id), '');
      this.hud.viewToast('MODO COMBOIO — NA CARROCERIA · ESCUDO 15s');
      this.hud.feed('ZU', `Transporte: ${convoyNameFor(this.scenario?.id)} — ${resolveTrainTheme(this.scenario?.id).portal.label}.`, '');
    }
    if (!this.isTouch()) this.renderer.domElement.requestPointerLock?.();
    this.playerWeapon = attachWeapon(this.playerOp.parts, this.playerOp.group, this.sim.player.weapon);
    // Fase 11 — ZU: o trem cruza a zona e o desembarque aéreo começa (só câmera;
    // a sim continua autoritativa — nenhum input é bloqueado).
    // Task 53 — protocolo OFICIAL: a entrada é a VIAGEM a bordo (embarque → rota
    // → portas → chegada → grace 15 s). A cinemática curta permanece p/ o QTE
    // de descarrilamento (suite zu-derail-qte) — não é mais a entrada.
    // Comboio (Ckesalth/Arukheea): startTrainRide retorna cedo para o modo
    // 'convoy' ("comboio tem a sua própria apresentação") — sem este
    // despacho o ConvoyRide nunca era instanciado no caminho OFFLINE
    // (regressão ao vivo 10-12: nenhum caminhão em 3D, câmera parada no
    // spawn durante o transporte e chegada "de paraquedas"). O caminho
    // ONLINE já despachava (online3d.syncTrainWithServer); a viagem é SÓ
    // apresentação — regras na SSOT/autoridade.
    if (this.sim.zuIngress?.mode === 'landing') this.startLandingRide();
    else if (this.sim.zuIngress?.mode === 'convoy') this.startConvoyRide();
    else this.startTrainRide();
    // Música por mundo (KTD): a bordo do transporte (trem ou comboio) toca
    // a faixa do trem; no portal, a do mundo.
    this.audio.playMusic((this.trainRide ?? this.convoyRide) ? 'train' : musicSlotForWorld(this.scenario?.id));
  }

  // Fase 11 — cinemática do trem do ZU (offline e online; skippable).
  // Fase 12 — startAt (s) = entrada sincronizada pelo relógio do servidor no
  // modo online (todos os remotos veem o MESMO frame do trem).
  // Fase 26 — offline roda o modo 'derail' (QTE de emergência + descarrilo);
  // online permanece 'pass' — o servidor segue autoritativo (sem QTE local).
  startTrainIntro(startAt = 0) {
    try {
      const p = this.sim.player ?? { x: 0, z: 118 };
      this.trainIntro = new TrainIntro({
        scene: this.scene,
        spawn: { x: p.x ?? 0, z: p.z ?? 118 },
        startAt,
        mode: this.online ? 'pass' : 'derail',
        audio: this.audio,
        onDone: (outcome) => this.#applyTrainIntroOutcome(outcome),
      });
      this.hud.feed('ZU', 'Trem de infiltração chegando — desembarque no Ring autorizado.', 'warn');
    } catch { /* cinematic é best-effort — nunca bloqueia a partida */ }
  }

  // Task 53 — TREM OFICIAL DO ZU: câmera a bordo do vagão (protocolo completo:
  // embarque → rota → portas → chegada). Só apresentação — regras na SSOT/autoridade.
  startTrainRide(startAt = 0) {
    if (this.sim.zuIngress?.mode === 'convoy' || this.sim.zuIngress?.mode === 'landing') return; // comboio/frota têm apresentação própria
    if (this.sim.trainT === null && !this.online) return; // entrada sem trem (portal)
    try {
      const spawn = this.sim.world?.playerSpawn
        ?? getWorldLayoutForTrain(this.seed, this.scenario?.id ?? 'CIGKV').playerSpawn;
      const route = this.sim.trainRoutePts ?? trainRoute(spawn, seedHashOf(this.seed));
      // Lucas, 2026-12-30 17:23 BRT (CIGKV): só a entrada live action
      // completa de 15 s — o vagão Roblox é desnecessário. Sem
      // TrainRide: nasce a estação de desembarque e o jogador já
      // está no slot da plataforma; o desembarque do protocolo
      // libera o controle no mesmo lugar, sem teletransporte.
      this._stationStart = false;
      if ((this.scenario?.id ?? 'CIGKV') === 'CIGKV') {
        if (!this.zuStation) this.zuStation = new ZuStation({ scene: this.scene, route, scenarioId: 'CIGKV' });
        this._stationStart = true;
        // Slot exato onde o protocolo desembarca o jogador: câmera e
        // avatar já nascem nele, então a liberação do controle é no
        // mesmo lugar visual — sem teletransporte. A posição
        // autoritativa da sim/sala não muda.
        this._stationSlot = platformSlotPose(route, this.sim.player?.wagon ?? 0, this.sim.player?.zuSeat ?? 0, 0);
        return;
      }
      // F69 — ESTAÇÃO CANÔNICA DO ZU: plataforma/marquise/docas na chegada
      // (visual ESTÁTICO, sem colliders; doca de resgate alinhada às
      // instâncias loot-zu-* pela MESMA armorySlotPose da SSOT). Persiste
      // após a viagem — é o lugar onde os operativos pousam.
      if (!this.zuStation) this.zuStation = new ZuStation({ scene: this.scene, route, scenarioId: this.scenario?.id ?? 'CIGKV' });
      this.trainRide = new TrainRide({
        scene: this.scene,
        route,
        startAt,
        // Fase 6 — o trem veste o tema do mundo (default CIGKV = exato pré-Fase 6)
        worldId: this.scenario?.id ?? 'CIGKV',
        // F70 — áudio procedural da viagem (rumble/clack/apito/freio sintetizados)
        audio: this.audio,
        // F68 — plano REAL dos caixotes do vagão de armamentos (MESMA função
        // pura da SSOT: paridade visual ↔ autoridade pelo MESMO seed).
        armoryPlan: this.seed != null ? armoryDropPlan(this.seed) : null,
        // F9a — interior do Zu: mundo + operativos a bordo + evento sorteado
        // deste ring (a sim sorteia; online a autoridade ainda não envia —
        // zuEvent null = sem evento, sem quebra). theme: após o merge da
        // #454, passar `theme: resolveTrainTheme(worldId)` (zuTrainTheme.js)
        // — o interior consome os mesmos campos (livery/stripe/seatPlayer/
        // interiorLight/wear); sem ele, o default CIGKV canônico.
        worldId: this.scenario?.id ?? 'CIGKV',
        operativeCount: this.online ? ZU_TRAIN.WAGON_CAPACITY : (1 + (this.sim?.bots?.length ?? 0)),
        zuEvent: this.online ? (this._zuTrainView?.zuEvent ?? null) : (this.sim?.zuEvent ?? null),
        onDone: (reason) => this.#endTrainRide(reason),
        onPhase: (phase) => this.#onTrainPhase(phase),
      });
      this.#syncRideCameraToView(); // preferência 1ª/3ª pessoa vale desde o embarque
    } catch { /* visual best-effort — o protocolo segue autoritativo */ }
  }

  // Comboio de caminhões de guerra do Zu (Ckesalth/Arukheea): câmera na
  // carroceria aberta do caminhão 0 (protocolo completo: embarque → rota →
  // mureta → chegada). Só apresentação — regras na SSOT/autoridade.
  // O comboio SUBSTITUI o trem nestes mundos: sem estação, sem vagão de
  // armamentos — o desembarque é em solo aberto na grade do protocolo.
  startConvoyRide(startAt = 0) {
    if (this.sim.zuIngress?.mode !== 'convoy') return; // só mundos de comboio
    if (this.sim.trainT === null && !this.online) return; // entrada sem transporte
    try {
      const spawn = this.sim.world?.playerSpawn
        ?? getWorldLayoutForTrain(this.seed, this.scenario?.id ?? 'Ckesalth').playerSpawn;
      const route = this.sim.trainRoutePts ?? trainRoute(spawn, seedHashOf(this.seed));
      this.convoyRide = new ConvoyRide({
        scene: this.scene,
        route,
        startAt,
        // O comboio veste o tema do mundo (default Ckesalth = primeiro mundo
        // de comboio); o tema RESOLVIDO vence — nunca o default CIGKV por
        // acidente (lição da #462).
        worldId: this.scenario?.id ?? 'Ckesalth',
        theme: resolveTrainTheme(this.scenario?.id ?? 'Ckesalth'),
        audio: this.audio,
        operativeCount: this.online ? ZU_CONVOY.TRUCK_CAPACITY : (1 + (this.sim?.bots?.length ?? 0)),
        // Evento sorteado deste ring (a sim sorteia; online a sala envia no
        // snapshot — syncTrainWithServer/_zuTrainView alimenta a ride).
        zuEvent: this.online ? (this._zuTrainView?.zuEvent ?? null) : (this.sim?.zuEvent ?? null),
        jumpSafeRadius: this.sim?.jumpSafeRadius ?? 155,
        onDone: (reason) => this.#endConvoyRide(reason),
        onPhase: (phase) => this.#onTrainPhase(phase),
      });
      this.#syncRideCameraToView(); // preferência 1ª/3ª pessoa vale desde o embarque
    } catch { /* visual best-effort — o protocolo segue autoritativo */ }
  }

  // Desembarque naval (Arukheea): câmera de primeira pessoa em pé na
  // lancha 0 entre os 9, frota de 10 lanchas encalhando em leque.
  // Ocupa o slot convoyRide (mesma interface de ride) + alias landingRide.
  startLandingRide(startAt = 0) {
    const mode = this.online ? (this._zuTrainView?.mode ?? this.sim.zuIngress?.mode) : this.sim.zuIngress?.mode;
    if (mode !== 'landing' && this.sim.zuIngress?.mode !== 'landing') return;
    if (this.sim.trainT === null && !this.online) return;
    try {
      const spawn = this.sim.world?.playerSpawn
        ?? getWorldLayoutForTrain(this.seed, this.scenario?.id ?? 'Arukheea').playerSpawn;
      const route = this.sim.trainRoutePts ?? landingRoute(spawn);
      this.landingRide = new LandingRide({
        scene: this.scene,
        route,
        startAt,
        worldId: this.scenario?.id ?? 'Arukheea',
        theme: resolveTrainTheme(this.scenario?.id ?? 'Arukheea'),
        audio: this.audio,
        operativeCount: this.online ? ZU_LANDING.CRAFT_CAPACITY : (1 + (this.sim?.bots?.length ?? 0)),
        zuEvent: this.online ? (this._zuTrainView?.zuEvent ?? null) : (this.sim?.zuEvent ?? null),
        jumpSafeRadius: this.sim?.jumpSafeRadius ?? 365,
        ringFinal: this.scenario?.ringFinal ?? null,
        onDone: (reason) => this.#endConvoyRide(reason),
        onPhase: (phase) => this.#onTrainPhase(phase),
      });
      this.convoyRide = this.landingRide;
      this.#syncRideCameraToView(); // preferência 1ª/3ª pessoa vale desde o embarque
    } catch (err) { console.error('[Arukheea] LandingRide falhou', err); this.hud?.viewToast?.('DESEMBARQUE NAVAL — câmera da frota indisponível'); }
  }

  // Modo de entrada do transporte: 'train' (CIGKV), 'convoy' (Ckesalth/
  // Arukheea) ou 'portal' (Barburhen/Priadus). Online, a vista autoritativa
  // da sala vence (o snapshot carrega o modo); offline, a sim local.
  #isConvoyMode() {
    return (this._zuTrainView?.mode ?? this.sim?.zuIngress?.mode) === 'convoy';
  }
  #isLandingMode() {
    return (this._zuTrainView?.mode ?? this.sim?.zuIngress?.mode) === 'landing';
  }

  // Task 53/68 — fases do protocolo no HUD/rádio ZU (a bordo).
  #onTrainPhase(phase) {
    const convoy = this.sim.zuIngress?.mode === 'convoy';
    const landing = this.sim.zuIngress?.mode === 'landing';
    if (phase === 'embarque') this.hud.feed('ZU', landing ? 'EMBARQUE — em pé na lancha, de frente pra rampa. Borda fechada.' : convoy ? 'EMBARQUE — todos os operativos na carroceria. Muretas fechadas.' : 'EMBARQUE — todos os operativos a bordo. Portas fechando.', 'warn');
    else if (phase === 'em_rota') {
      this.hud.setMatchStatus(landing ? 'FROTA EM ROTA // BORDA FECHADA' : convoy ? 'COMBOIO EM ROTA // MURETAS FECHADAS' : 'TREM EM ROTA // PORTAS FECHADAS');
      this.hud.feed('ZU', landing ? 'Frota rumo à praia, ondas gigantes atrás — ataques liberados apenas 15 s APÓS o encalhe.' : convoy ? 'Em rota ao ponto de desembarque — ataques liberados apenas 15 s APÓS a chegada.' : 'Em rota à estação do mundo — ataques liberados apenas 15 s APÓS a chegada.', 'warn');
    } else if (phase === 'portas') {
      this.hud.setMatchStatus(landing ? 'FROTA EM ROTA // AGUARDE O ENCALHE' : convoy ? 'COMBOIO EM ROTA // AGUARDE A PARADA' : 'TREM EM ROTA // AGUARDE A PARADA');
      this.hud.feed('ZU', landing ? 'Aguarde o encalhe da sua lancha — desembarque pela rampa, com escudo de 15 s: Go Go Go... Run.' : convoy ? 'Aguarde a parada do seu caminhão — desembarque pela traseira, com escudo de 15 s.' : 'Aguarde a parada do seu vagão — desembarque pela porta, com escudo de 15 s.', 'warn');
    }
  }

  // Task 53/68 — pedido de salto de porta (borda de ESPAÇO na janela das portas).
  // Recusa = portas trancadas (prevenção de acidentes: sem salto em rota fechada).
  // Comboio: a mesma borda, com o vocabulário da mureta/carroceria.
  // Lucas, 2026-12-29 23:40 BRT: sem salto controlado e sem texto de tecla
  // no HUD — a bordo, o botão de salto não ejeta ninguém; desembarque só na
  // parada do próprio veículo, pela porta/rampa, com 15 s protegidos.
  #requestDoorJump() {
    return false;
  }

  // Task 53/68 — handover da câmera (salto ou chegada). F71: o comboio NÃO
  // evaporiza no handover — segue o protocolo PÓS-HANDOVER (departStep): quem
  // saltou vê o trem terminar a viagem; na estação ele PERMANECE e PARTE de
  // verdade. dispose() acontece somente quando trainRide.gone() (último
  // vagão limpou a estação — SSOT zuRideFx.departGoneMs).
  #endTrainRide(reason) {
    if (!this.trainRide) return;
    if (reason === 'arrived') {
      this.hud.feed('ZU', 'COMBOIO NA ESTAÇÃO — aguarde a parada do SEU vagão (chegada a cada 5 s) para o desembarque na plataforma.', 'warn');
      // Música por mundo (KTD): chegou à estação — a faixa do mundo assume.
      this.audio.playMusic(musicSlotForWorld(this.scenario?.id));
    }
  }

  // Comboio — handover da câmera (salto ou chegada). O comboio segue o
  // protocolo PÓS-HANDOVER (departStep) como o trem: permanece em coluna e
  // parte para frente; dispose só quando gone().
  #endConvoyRide(reason) {
    if (!this.convoyRide) return;
    if (reason === 'arrived') {
      this.hud.feed('ZU', this.sim.zuIngress?.mode === 'landing' ? 'RAMPA BAIXADA — Go Go Go... Run! Desembarque na areia, escudo de 15 s.' : 'COMBOIO PARADO — aguarde a parada do SEU caminhão (chegada a cada 5 s) para o desembarque em solo aberto.', 'warn');
      // Música por mundo (KTD): comboio parou — a faixa do mundo assume
      // (mesma regra da chegada do trem em #endTrainRide; sem isto, quem
      // vai até o fim da viagem no comboio fica com a faixa do trem em
      // loop e a do mundo nunca toca — reteste 10-12: Arukheea sem
      // "No More Quiet Cries", Ckesalth com "Golden Scars" só porque o
      // jogador saltou antes — zuEarlyJump já trocava).
      this.audio.playMusic(musicSlotForWorld(this.scenario?.id));
    }
  }


  // Counterplay do Zu por evento (Lucas, 2026-12-20): prompt grande de
  // toque ACIMA da cena live action (z95 > z90) — cinto no acidente,
  // máscara no gás, salto legível no incêndio/bomba. Nunca escondido
  // atrás do vídeo nem dependente de tecla no celular.
  #requestZuCounterplay(action) {
    if (action === 'jump') return false; // salto abolido (Lucas, 2026-12-29)
    let ok = false;
    if (this.online) { this.net?.sendZuCounterplay?.(action); ok = true; }
    else ok = !!this.sim.zuCounterplay?.(action);
    if (ok) {
      this._zuCounterplayDone = action;
      this.hud.feed('ZU', action === 'belt' ? 'CINTO TRAVADO — impacto do acidente zerado.' : 'MÁSCARA DE GÁS VESTIDA — exposição zerada.', 'good');
      this.hud.viewToast(action === 'belt' ? 'CINTO TRAVADO' : 'MÁSCARA DE GÁS VESTIDA');
    }
    return ok;
  }

  #updateZuCounterplayPrompt() {
    const onboard = !!this.sim.player?.trainOnboard;
    const ride = this.trainRide ?? this.convoyRide;
    const ev = ride?.zuEvent ?? this.sim?.zuEvent ?? this._zuTrainView?.zuEvent ?? null;
    const elapsedMs = ride?.elapsedMs ?? (Number.isFinite(this.sim?.trainT) ? this.sim.trainT * 1000 : null);
    let show = null;
    if (onboard && ev && elapsedMs !== null && !this.ended) {
      const cp = zuCounterplayFor(ev);
      const done = this._zuCounterplayDone === cp.action
        || (cp.action === 'belt' && (this.sim.player?.zuBelt || this._zuTrainView?.zuBelt))
        || (cp.action === 'mask' && (this.sim.player?.zuGasMask || this._zuTrainView?.zuGasMask));
      if (!done && cp.action !== 'jump' && zuCounterplayWindowOpen(ev, cp.action, elapsedMs)) show = cp;
      else if (cp.action === 'jump' && elapsedMs >= ev.warnAtMs
        && (this.#isLandingMode() ? landingDoorWindowOpen(elapsedMs) : this.#isConvoyMode() ? convoyDoorWindowOpen(elapsedMs) : doorWindowOpen(elapsedMs))) show = cp;
    }
    if (!show) { this.zuCounterplayPrompt?.remove?.(); this.zuCounterplayPrompt = null; this._zuPromptAction = null; return; }
    if (!this.zuCounterplayPrompt) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'zuCounterplayPrompt';
      btn.style.cssText = 'position:fixed;left:50%;bottom:22vh;transform:translateX(-50%);z-index:95;min-height:64px;padding:14px 26px;border:2px solid #ffd75e;border-radius:999px;background:rgba(20,12,2,.88);color:#fff7e0;font-size:20px;font-weight:800;letter-spacing:.06em;box-shadow:0 0 24px rgba(255,183,32,.55)';
      btn.addEventListener('click', () => { if (this._zuPromptAction) this.#requestZuCounterplay(this._zuPromptAction); });
      document.body.appendChild(btn);
      this.zuCounterplayPrompt = btn;
    }
    this._zuPromptAction = show.action;
    const label = `${show.label} — TOQUE`;
    if (this.zuCounterplayPrompt.textContent !== label) this.zuCounterplayPrompt.textContent = label;
    this.zuCounterplayPrompt.title = show.hint;
  }

  // Task 53/68 — HUD do protocolo por frame (countdown do grace + fases a bordo
  // + vagão do jogador + ESCUDO DE POUSO: 15 s para adentrar a Safe Zone).
  updateTrainHud() {
    this.#updateZuCounterplayPrompt();
    const wagonOf = this.online ? (this._zuTrainView?.wagon ?? null) : (this.sim.player?.wagon ?? null);
    const shieldS = this.online ? (this._zuTrainView?.shieldS ?? 0) : (this.sim.player?.zuShieldT ?? 0);
    // Comboio: o HUD fala a língua do veículo — CAMINHÃO n/5 + ESCUDO
    // COMBOIO (o trem fala VAGÃO n/10 + ESCUDO ZU; o portal, sem veículo).
    const convoy = this.online ? (this._zuTrainView?.mode === 'convoy') : (this.sim.zuIngress?.mode === 'convoy');
    const landing = this.online ? (this._zuTrainView?.mode === 'landing') : (this.sim.zuIngress?.mode === 'landing');
    // Reteste 09-12 — o escudo do portal NUNCA aparecia no HUD: o ramo do
    // escudo vivia abaixo do gate `if (!info) return`, e `info` só existe
    // quando há trem (trainT não-nulo). No portal o escudo mecânico existe
    // (15 s desde o start), mas updateTrainHud retornava antes de exibi-lo.
    // O texto é calculado pela função pura shieldStatusText (hud3d.js) e o
    // ramo vem ANTES do gate; o resto do fluxo do trem continua gated por
    // `info` abaixo. A bordo o escudo é 0 (só no pouso), então o ramo de
    // EVENTO DO ZU abaixo segue com prioridade a bordo.
    // Hotfix spawn/altímetro — o aviso "ADENTRE A ZONA SEGURA" era
    // incondicional durante o escudo: quem pousava DENTRO do anel lia
    // que estava fora e morria 25–33 s depois "pelo ring". Agora o
    // aviso só aparece quando o jogador está de fato fora do anel
    // (offline: posição + raio da sim; online mantém o texto atual).
    let outside = null;
    if (!this.online && this.sim?.player && this.sim?.ring) {
      const pl = this.sim.player;
      outside = Math.hypot(pl.x - this.sim.ring.x, pl.z - this.sim.ring.z) > this.sim.ring.radius;
    }
    const shieldTxt = landing
      ? shieldStatusText({ shieldS, wagonOf, outside, wagons: ZU_LANDING.CRAFT, vehicleWord: 'LANCHA', shieldWord: 'ESCUDO DESEMBARQUE' })
      : convoy
        ? shieldStatusText({ shieldS, wagonOf, outside, wagons: ZU_CONVOY.TRUCKS, vehicleWord: 'CAMINHÃO', shieldWord: 'ESCUDO COMBOIO' })
        : shieldStatusText({ shieldS, wagonOf, outside, wagons: ZU_TRAIN.WAGONS });
    if (shieldTxt) { this._shieldShown = true; this.hud.setMatchStatus(shieldTxt); return; }
    const info = this.online
      ? this._zuTrainView ?? null
      : (Number.isFinite(this.sim.trainT) ? {
          phase: zuTrainPhase(this.sim.trainT * 1000),
          playerOnboard: !!this.sim.player?.trainOnboard,
          combatLockedRemainingS: Math.max(0, this.sim.combatLockedUntil - this.sim.trainT),
        } : null);
    // BUG 1 — Reteste 09-12 (portal): sem trem não há `info` e nenhum outro
    // ramo escreve #matchStatus — o último texto do escudo ("ESCUDO ZU 1s",
    // o teto do último segundo) ficava congelado até o fim da partida. O
    // escudo MECÂNICO expira certo (sim #stepZuShields → 0 em 15 s, sem
    // rearme no portal); só a exibição travava. Sem `info`, o pós-escudo do
    // portal é combate livre (nunca houve trava de combate no portal).
    // `shieldShown` protege o lobby ('AGUARDANDO ZU') e o late join, onde o
    // escudo nunca foi exibido; `ended`/`spectating` protegem 'ELIMINADO' /
    // 'ESPECTADOR', que updateTrainHud continua visitando a cada frame.
    if (!info) {
      const expiredTxt = shieldExpiredStatusText({ shieldShown: this._shieldShown, ended: this.ended, spectating: this.spectating, combatStatusSet: this._combatStatusSet });
      if (expiredTxt) { this._combatStatusSet = true; this.hud.setMatchStatus(expiredTxt); }
      return;
    }
    const wagonTag = wagonOf !== null && wagonOf !== undefined
      ? (landing ? `LANCHA ${Number(wagonOf) + 1}/${ZU_LANDING.CRAFT}` : convoy ? `CAMINHÃO ${Number(wagonOf) + 1}/${ZU_CONVOY.TRUCKS}` : `VAGÃO ${Number(wagonOf) + 1}/${ZU_TRAIN.WAGONS}`)
      : null;
    // Fase 9a — EVENTO DO ZU ativo a bordo tem prioridade no status (o aviso
    // fica legível durante o incidente, sem ser sobrescrito a cada frame).
    const ride = this.trainRide ?? this.convoyRide;
    const evState = ride?.eventState?.();
    if (ride && !ride.done && info.playerOnboard && (evState === 'warn' || evState === 'active')) {
      const lbl = ride.zuEvent?.label ?? 'EVENTO ZU';
      this.hud.setMatchStatus(`${evState === 'warn' ? 'ALERTA ZU' : 'EVENTO ZU'} // ${lbl}`);
      return;
    }
    // (O ramo do ESCUDO DE POUSO vivia aqui; Reteste 09-12 moveu-o para
    // antes do gate `if (!info) return`, acima — no portal não há `info`.)
    // Task 68 — ainda a bordo durante o grace/combate: aguardando o próprio vagão
    if (info.playerOnboard && (info.phase === 'grace' || info.phase === 'combate')) {
      const tail = info.phase === 'grace' ? `COMBATE EM ${Math.ceil(info.combatLockedRemainingS ?? 0)}s` : 'COMBATE LIVRE NA PLATAFORMA';
      this.hud.setMatchStatus(`${wagonTag ? wagonTag + ' // ' : ''}AGUARDANDO DESEMBARQUE // ${tail}`);
      return;
    }
    if (info.phase === 'grace') {
      const s = Math.ceil(info.combatLockedRemainingS ?? 0);
      // Lucas 2026-12-26: protocolo 15 s em TODOS os mundos — não ataca
      // nem é atacado; proa/porta abre → contagem pro início do Ring.
      if (landing) this.hud.setMatchStatus(`PROA ABERTA // PROTOCOLO 15S SEM ATAQUE // RING EM ${s}s`);
      else this.hud.setMatchStatus(`PROTOCOLO 15S SEM ATAQUE // RING EM ${s}s`);
    } else if (info.phase === 'combate' && !this._combatStatusSet) {
      this._combatStatusSet = true;
      this.hud.setMatchStatus('COMBATE LIVRE // RING');
      this.hud.feed('ZU', convoy ? 'COMBATE LIVRE — protocolo oficial do comboio cumprido.' : 'COMBATE LIVRE — protocolo oficial do trem cumprido.', 'good');
    }
    // BUG 1 — portal ONLINE: a view do servidor traz phase 'portal', que não
    // casa com nenhum ramo acima; mesmo caso do `!info` — sem este fallback
    // o "ESCUDO ZU 1s" ficava congelado. (Fases do trem seguem intactas:
    // embarque/em_rota/portas são escritas por #onTrainPhase, não aqui.)
    if (info.phase === 'portal') {
      const expiredTxt = shieldExpiredStatusText({ shieldShown: this._shieldShown, ended: this.ended, spectating: this.spectating, combatStatusSet: this._combatStatusSet });
      if (expiredTxt) { this._combatStatusSet = true; this.hud.setMatchStatus(expiredTxt); }
    }
  }

  // Fase 26 — consequências do QTE do trem (APENAS offline: a sim local é
  // autoritativa; no online o outcome é null e nada é aplicado). Custo de vida
  // com piso 10 (nunca mata — o ZU não elimina fora do regramento do POJ) e
  // atordoamento = trava de input local (a sim não muda).
  #applyTrainIntroOutcome(outcome) {
    const crates = this.trainIntro?.crateLoot ?? null;
    this.trainIntro = null;
    if (!outcome?.choice) return;
    const p = this.sim?.player;
    if (p) {
      if (outcome.hpCost > 0) p.life = Math.max(10, p.life - outcome.hpCost);
      if (outcome.stunSeconds > 0) this.trainStunUntil = performance.now() + outcome.stunSeconds * 1000;
    }
    const msgs = {
      seatbelt: 'Cinto travado a tempo — impacto absorvido, mas você cai atordoado.',
      jump: 'Salto de emergência! Controle imediato, mas o impacto custou vida.',
      fail: 'Sem reação a tempo — deslizamento violento: vida e consciência perdidas.',
    };
    this.hud.feed('ZU', msgs[outcome.choice] ?? 'Desembarque concluído.', outcome.choice === 'fail' ? 'bad' : 'warn');
    // Caixas do destroço viram loot REAL (formas consumidas por sim.#pickup)
    if (crates?.length && this.sim?.loot) {
      for (const c of crates) if (this.sim.loot.length < 72) this.sim.loot.push({ ...c });
    }
  }

  restart(nextSeed) {
    if (nextSeed) this.seed = nextSeed;
    // recarrega módulo de estado de forma limpa (garante layout/loot novos)
    location.hash = `#${encodeURIComponent(this.seed)}`;
    location.reload();
  }

  exportReplay() {
    if (!this.sim.exportReplay) { this.hud.feed('CONSOLE', 'Replay disponível apenas no modo offline.'); return; }
    const data = JSON.stringify(this.sim.exportReplay());
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `khaaos-replay-${this.seed}.json`;
    a.click();
    this.hud.feed('CONSOLE', 'Replay exportado (JSON).');
  }

  #endMatch(win, stats) {
    if (this.ended) return;
    this.ended = true;
    this.spectating = false;
    this.spectateTarget = null;
    document.body.classList.remove('spectating');
    this.hud.hideSpectator();
    if (this.firstPersonRig) this.firstPersonRig.visible = this.viewMode === 'fps';
    this.audio.stopAllSurvival?.(); // Fase 18 — camadas de hazard morrem com a partida
    this.audio.stinger(win);
    // Música por mundo (KTD): vitória toca a faixa de vitória; na derrota
    // a música para (o espectador acompanha o resto em silêncio musical).
    if (win) this.audio.playMusic('victory'); else this.audio.stopMusic();
    this.hud.setMatchStatus(win ? 'SOBREVIVENTE' : 'ELIMINADO');
    this.hud.showEnd(win, stats);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ---------- Fase 5 — modo espectador ----------
  initSpectatorUI() {
    document.querySelector('#specPrev')?.addEventListener('click', () => this.spectateCycle(-1));
    document.querySelector('#specNext')?.addEventListener('click', () => this.spectateCycle(1));
    document.querySelector('#specLeave')?.addEventListener('click', () => this.leaveSpectate());
    // Fase 13 — replay da ata da Corte na UI do eliminado: reabre a ata do caso
    // próprio (busca online via mine=1) a partir da barra de espectador.
    document.querySelector('#specAta')?.addEventListener('click', () => this.openMyCourtAta?.());
    document.querySelector('#endAtaBtn')?.addEventListener('click', () => this.openMyCourtAta?.());
    document.querySelector('#ataReplayBtn')?.addEventListener('click', () => this.hud.replayCourtAta());
    document.querySelector('#ataCloseBtn')?.addEventListener('click', () => this.hud.hideCourtAta());
    // clique no card adianta a encenação (skip)
    document.querySelector('#ataTimeline')?.addEventListener('click', () => {
      (this.hud.ataNodes ?? []).forEach((n) => n.classList.add('shown'));
    });
  }

  // alvos vivos que o espectador pode acompanhar (bots/remotos; offline e online)
  spectateTargets() {
    return (this.sim.bots ?? []).filter((b) => b.alive);
  }

  // Diagnóstico morte-25s — a tela de eliminação escondia QUEM matou o jogador:
  // o evento 'eliminated' já carrega `by` (id do autor, sim3d #finalizeDeath —
  // lastHitBy é gravado por knockActor), mas enterSpectate ignorava o campo —
  // nenhum reteste ao vivo conseguiu nomear o assassino e as mortes foram
  // atribuídas ao ring por eliminação. Resolve o id para o nome do operativo
  // (ZHEERS-11) quando a sim expõe a lista de bots; sem lista, mostra o id.
  #killerName(id) {
    if (!id) return null;
    const bot = this.sim?.bots?.find((b) => b?.id === id);
    return bot?.name ?? id;
  }

  enterSpectate(e) {
    if (this.ended || this.spectating) return;
    this.spectating = true;
    this.placement = e?.placement ?? null;
    this.spectateTarget = null;
    document.body.classList.add('spectating');
    // espectador usa câmera TPS no alvo: esconde as mãos FPS e mostra o corpo
    if (this.firstPersonRig) this.firstPersonRig.visible = false;
    this.playerOp.group.visible = true;
    this.audio.stinger(false);
    this.hud.setMatchStatus('ESPECTADOR');
    const killer = this.#killerName(e?.by);
    // Reteste 09-12 — o assassino vivia só como variável local: a tela final
    // ("VOCÊ FOI ELIMINADO") nunca o recebia e a barra/feed eram escondidos
    // pelo CSS de espectador. Persiste para leaveSpectate/matchEnd → showEnd.
    this.killer = killer;
    this.hud.feed('CIGKV', `Você foi eliminado${killer ? ` por ${killer}` : ''}${this.placement ? ` — posição #${this.placement}` : ''}. Transmitindo o restante da partida.`, 'bad');
    this.spectateCycle(1);
    // Reteste 08-12 — o assassino vivia SÓ no feed (que pode estar oculto
    // ou rolado no celular): a barra do espectador agora também o nomeia.
    this.hud.showSpectator({ name: this.spectateTarget?.name ?? '—', placement: this.placement, killer });
    // Fase 13 — o eliminado passa a ver o replay da ata do SEU caso na Corte:
    // a busca é async (HTTP mine=1) e o caso pode demorar um tick para abrir.
    this.onEliminated?.(e);
  }

  spectateCycle(dir = 1) {
    if (!this.spectating) return;
    const targets = this.spectateTargets();
    if (!targets.length) {
      this.spectateTarget = null;
      this.hud.updateSpectator('AGUARDANDO');
      return;
    }
    const idx = targets.findIndex((b) => b.id === this.spectateTarget?.id);
    const next = idx < 0 ? 0 : (idx + dir + targets.length) % targets.length;
    this.spectateTarget = targets[next];
    this.hud.updateSpectator(this.spectateTarget.name ?? this.spectateTarget.id);
  }

  leaveSpectate() {
    if (!this.spectating || this.ended) return;
    const p = this.sim.player;
    this.sim.over = true; // encerra a transmissão (partida segue no servidor no modo online)
    this.#endMatch(false, { kills: p.kills, xp: p.xp, krc: p.krc, placement: this.placement, killer: this.killer });
  }

  // Cache dos meshes que podem bloquear a câmera. O raycast anterior recebia
  // scene.children com recursão e atravessava também avatares, FX, HUD 3D e
  // milhares de nós marcados como noCamBlock; isso tornava a colisão da câmera
  // o hotspot dominante do loop. A lista é renovada fora do caminho crítico e
  // conserva exatamente a regra existente de visibilidade/noCamBlock.
  _cameraBlockerMeshes() {
    const now = performance.now();
    const sceneChildren = this.scene?.children;
    if (!sceneChildren) return [];
    if (!this._cameraBlockers
      || this._cameraBlockerChildren !== sceneChildren.length
      || now - (this._cameraBlockerBuildAt ?? 0) >= 1000) {
      const blockers = [];
      this.scene.traverse((object) => {
        if ((object.isMesh || object.isInstancedMesh) && !object.userData?.noCamBlock) blockers.push(object);
      });
      this._cameraBlockers = blockers;
      this._cameraBlockerChildren = sceneChildren.length;
      this._cameraBlockerBuildAt = now;
    }
    return this._cameraBlockers;
  }

  // câmera de espectador: por trás do operativo acompanhado, com colisão simples
  updateSpectateCamera(dt) {
    const t = this.spectateTarget;
    if (!t) return;
    const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw);
    const eye = new THREE.Vector3(t.x, t.y + 2.0, t.z);
    const desired = eye.clone().addScaledVector(new THREE.Vector3(fx, 0, fz), -5.2).add(new THREE.Vector3(0, 1.1, 0));
    desired.y = Math.max(.6, desired.y);
    // colisão: raycast do olhar do alvo até a câmera desejada
    const dir = desired.clone().sub(eye);
    const len = dir.length();
    dir.normalize();
    const ray = new THREE.Raycaster(eye, dir, 0, len);
    ray.camera = this.camera;
    const hits = ray.intersectObjects(this._cameraBlockerMeshes(), false)
      .filter((h) => h.object.isMesh && h.object.visible && !h.object.userData.noCamBlock && h.distance > .2);
    // Fase 2.3 — recuo pela regra pura (cull3d.cameraBlockDistance): hits
    // colados ao olho são ignorados e o mínimo é 1,2 m (antes 0,6 m grudava
    // a câmera na cabeça do espectado).
    const finalPos = eye.clone().addScaledVector(dir, cameraBlockDistance({ hits, len }));
    this.camera.position.lerp(finalPos, Math.min(1, dt * 5));
    this.camera.lookAt(t.x, t.y + 1.35, t.z);
    if (this.shake > 0.001) {
      // Fase 35 — multiplicador de tremor do jogador (KR_GFX_*, 0 = movimento reduzido)
      const amp = this.shake * (this.gfx?.shake ?? 1);
      this.camera.position.x += (Math.random() - .5) * amp;
      this.camera.position.y += (Math.random() - .5) * amp;
      this.shake *= Math.exp(-dt * 6.5);
    }
    const targetFov = 62;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();
    this.followSun(t.x, t.z);
  }

  // ---------- sincronização visual ----------
  syncLoot(force = false) {
    const active = new Set();
    for (const item of this.sim.loot) {
      if (!item.active) continue;
      active.add(item.id);
      if (!this.lootMeshes.has(item.id)) {
        const mesh = createLootMesh(item);
        // Fase 28 — caixa de morte/airdrop/gear têm fábricas que já assentam
        // no chão (sem o offset de flutuação do loot genérico)
        const groundKinds = ['deathBox', 'supplyDrop', 'helmet', 'vest', 'pack'];
        const yOff = groundKinds.includes(item.kind) ? 0 : item.y - .45;
        mesh.position.set(item.x, yOff, item.z);
        this.scene.add(mesh);
        propagateNoCull(mesh); // Task 70 — loot é gameplay (não compete com o passe)
        this.lootMeshes.set(item.id, mesh);
        // Fase 28 — a caixa de airdrop DESCE de paraquedas (34 m de altitude)
        if (item.kind === 'supplyDrop' && !item.landedT) {
          item.landedT = 1;
          mesh.position.y = 34;
          (this.supplyDropDescent ??= []).push({ mesh, h: 34 });
        }
      }
    }
    for (const [id, mesh] of this.lootMeshes) {
      if (!active.has(id) || force === 'clear') {
        this.scene.remove(mesh);
        this.lootMeshes.delete(id);
      }
    }
  }

  // ---------- Fase 28 — equipamento VISÍVEL (capacete/colete/mochila) ----------
  // Espelha o estado da sim (actor.gear) na silhueta dos operativos — jogador
  // e bots. Cachê por ator: re-aplicar só quando o nível muda (getObjectByName
  // + add/remove são baratos, mas evitados por frame).
  applyGearVisuals() {
    if (!this.sim) return;
    const actors = [this.sim.player, ...(this.sim.bots ?? [])];
    for (const a of actors) {
      if (!a?.gear) continue;
      const parts = a.id === 'player' ? this.playerOp?.parts : this.botOps.get(a.id)?.op?.parts;
      if (!parts) continue;
      // Visual segue o nível ESCOLHIDO na Packbag (um por tipo), não só o
      // máximo possuído — trocar colete/capacete muda a peça no corpo.
      const visualGear = {
        vest: a.defenseLevels?.colete ?? a.gear.vest,
        helmet: a.defenseLevels?.capacete ?? a.gear.helmet,
        pack: a.gear.pack,
      };
      const sig = `${visualGear.vest | 0}.${visualGear.helmet | 0}.${visualGear.pack | 0}`;
      const cache = parts.userData?.gearSig;
      if (cache === sig) continue;
      parts.userData.gearSig = sig;
      applyOperativeGear(parts, visualGear);
      // Task 64 — pickup/troca de nível DURANTE a partida: o gear renasce nos
      // anchors procedurais; o corpo GLB (se presente) re-adota na hora.
      if (a.id === 'player') { if (this.humanoidPlayer) syncHumanoidGear(this.humanoidPlayer, parts); }
      else { const h = this.botOps.get(a.id)?.humanoid; if (h) syncHumanoidGear(h, parts); }
    }
  }

  // ---------- Fase 25/26 — sincronização visual de PORTAS + JANELAS ----------
  // Canônica nos 3 modos: sim offline (KhaaosSim3D), online (Sim3DView dos
  // snapshots) e transmissão (SpectatorView do batch). As folhas seguem o
  // estado autoritativo (alvo de rotação/quebra) e o vidro some + cacos quando
  // o servidor/sim marca destroyed. Posição dos vãos vem do layout
  // determinístico (snapshots/batches não carregam x/z).
  syncDoors() {
    const reg = this.scene.userData.interiors;
    if (!reg?.doors?.size && !reg?.glass?.size) return;
    const layoutDoors = this.scene.userData.layout?.doors ?? [];
    const layoutWins = this.scene.userData.layout?.windows ?? [];
    // ---- folhas de porta (abrir/fechar/quebrar) ----
    for (const sd of this.sim?.doors ?? []) {
      const h = reg.doors.get(sd.id);
      if (!h) continue;
      if (sd.destroyed && !h.broken) {
        h.broken = true;
        h.leaf.visible = false;
        const gp = layoutDoors.find((d) => d.id === sd.id);
        if (gp) this.effects.impact(new THREE.Vector3(gp.x, gp.yMin + 1.15, gp.z), 'wood');
      } else if (!sd.destroyed) {
        h.target = sd.open ? DOOR.openAngle : 0;
      }
    }
    // ---- Fase 26 — painéis de vidro (estilhaça some + cacos UMA vez) ----
    for (const sw of this.sim?.windows ?? []) {
      const mesh = reg.glass.get(sw.id);
      if (!mesh) continue;
      if (sw.destroyed && mesh.visible) {
        mesh.visible = false;
        if (!this.doorBrokenFx.has(sw.id)) {
          this.doorBrokenFx.add(sw.id);
          const gp = layoutWins.find((w) => w.id === sw.id);
          if (gp) {
            const cy = (gp.y0 + gp.y1) / 2;
            for (let i = 0; i < 2; i++) {
              this.effects.impact(new THREE.Vector3(
                gp.x + (Math.random() - .5) * gp.w * .7,
                cy + (Math.random() - .5) * gp.h * .7,
                gp.z + (Math.random() - .5) * .3), 'glass');
            }
          }
        }
      }
    }
  }

  // ---------- Fase 4 — sincronização visual de arremessáveis/queda ----------
  // Funciona nos dois modos: a sim offline e a Sim3DView online expõem os mesmos
  // arrays (grenades/walls) traduzidos dos snapshots autoritativos.
  syncThrowables(dt) {
    const grenades = this.sim.grenades ?? [];
    const walls = this.sim.walls ?? [];
    const activeG = new Set(), activeW = new Set();
    for (const g of grenades) {
      activeG.add(g.id);
      let mesh = this.grenadeMeshes.get(g.id);
      if (!mesh) { mesh = createFragMesh(); this.scene.add(mesh); propagateNoCull(mesh); this.grenadeMeshes.set(g.id, mesh); } // Task 70 — em voo
      mesh.position.set(g.x, g.y, g.z);
      mesh.rotation.x += dt * 9; mesh.rotation.z += dt * 7; // tombo em voo
      const led = mesh.userData.led;
      if (led) led.visible = Math.sin(performance.now() / 70) > 0; // pavio piscando
    }
    for (const [id, mesh] of this.grenadeMeshes) {
      if (!activeG.has(id)) { this.scene.remove(mesh); this.grenadeMeshes.delete(id); }
    }
    // Mina terrestre plantada: corpo da frag achatado no chão + LED
    // piscando quando armada (mesh simples reusando createFragMesh).
    const mines = this.sim.mines ?? [];
    const activeM = new Set();
    for (const m of mines) {
      activeM.add(m.id);
      let mesh = this.mineMeshes.get(m.id);
      if (!mesh) {
        mesh = createFragMesh();
        mesh.scale.set(2.4, 0.55, 2.4); // disco achatado de mina, não granada
        this.scene.add(mesh); propagateNoCull(mesh); this.mineMeshes.set(m.id, mesh);
      }
      mesh.position.set(m.x, (m.y ?? 0) + 0.05, m.z);
      const led = mesh.userData.led;
      if (led) led.visible = !!m.armed && Math.sin(performance.now() / 240) > 0;
    }
    for (const [id, mesh] of this.mineMeshes) {
      if (!activeM.has(id)) { this.scene.remove(mesh); this.mineMeshes.delete(id); }
    }
    for (const w of walls) {
      if (!w.active) { continue; }
      activeW.add(w.id);
      this.wallPositions.set(w.id, { x: w.x, z: w.z }); // Fase 21 — cache p/ cacos no glooDown
      let mesh = this.wallMeshes.get(w.id);
      if (!mesh) {
        mesh = createGlooMesh();
        mesh.position.set(w.x, 0, w.z);
        mesh.rotation.y = w.rot ?? 0;
        // animação de deploy: cresce do chão
        mesh.userData.spawnT = 0;
        this.scene.add(mesh);
        propagateNoCull(mesh); // Task 70 — gloo wall é gameplay
        this.wallMeshes.set(w.id, mesh);
        this.effects.glooPuff(new THREE.Vector3(w.x, 0, w.z));
      }
      if (mesh.userData.spawnT < 1) {
        mesh.userData.spawnT = Math.min(1, (mesh.userData.spawnT ?? 0) + dt * 4.5);
        const k = mesh.userData.spawnT;
        const eased = 1 - Math.pow(1 - k, 3); // ease-out
        // Muro de sacos: fiadas assentam via setDeploy (sem esticar a pilha);
        // fallback de escala só p/ mesh antiga sem o gancho.
        if (mesh.userData.setDeploy) mesh.userData.setDeploy(eased);
        else mesh.scale.y = .12 + .88 * eased;
      }
      mesh.userData.updateHp?.(Math.max(0, Math.min(1, (w.hp ?? 0) / 220)));
    }
    for (const [id, mesh] of this.wallMeshes) {
      if (!activeW.has(id)) { this.scene.remove(mesh); this.wallMeshes.delete(id); }
    }
  }

  syncParachutes() {
    // jogador + bots/remotos: paraquedas visível na fase 'chute' (abertura auto a 45m)
    const actors = [['player', this.sim.player, this.playerOp]];
    for (const b of this.sim.bots ?? []) {
      const entry = this.botOps.get(b.id);
      if (entry) actors.push([b.id, b, entry.op]);
    }
    const seen = new Set();
    for (const [id, actor, op] of actors) {
      if (!actor || !op) continue;
      seen.add(id);
      let pc = this.parachutes.get(id);
      const wantChute = actor.dropPhase === 'chute' && !this.#isLandingMode(); // Arukheea: salto de borda/vadeio, nunca paraquedas
      if (wantChute && !pc) {
        const chute = createParachute(id === 'player' ? '#c8622e' : VEST_COLORS[(id.length * 7) % VEST_COLORS.length]);
        op.group.add(chute);
        pc = { chute };
        this.parachutes.set(id, pc);
      } else if (!wantChute && pc) {
        op.group.remove(pc.chute);
        this.parachutes.delete(id);
      }
    }
    for (const [id, pc] of this.parachutes) {
      if (!seen.has(id)) { pc.chute.parent?.remove(pc.chute); this.parachutes.delete(id); }
    }
  }

  // Extração (Lucas 2026-12-18; Apache em Arukheea 2026-12-26): pátio no
  // último círculo da Safe Zone (disco + anel + feixe de luz na cor do
  // mundo) e um veículo por operativo em canal — drone nos outros mundos,
  // Apache forjado em Arukheea (zone.vehicle, SSOT em extraction3d) —
  // desce, engata no guincho e sobe com ele (pose pura por veículo).
  syncExtraction() {
    const ext = this.sim.extraction;
    // A bandeira KR é marco permanente do pátio (Lucas: "quero uma bandeira
    // lá") — visível na aproximação mesmo antes da fase abrir; disco/feixe
    // acendem forte quando a extração abre.
    const zone = ext?.zone ?? extractionZoneFor(this.scenario);
    if (!this.extractionPad) {
      const pad = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(zone.padRadius, 40),
        new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.16, depthWrite: false }),
      );
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06;
      const rim = new THREE.Mesh(
        new THREE.RingGeometry(zone.padRadius - 0.5, zone.padRadius, 40),
        new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }),
      );
      rim.rotation.x = -Math.PI / 2; rim.position.y = 0.08;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 2.4, 42, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
      );
      beam.position.y = 21;
      beam.name = 'extractionBeam';
      disc.name = 'extractionDisc';
      // Bandeira KR oficial no pátio: mastro de 7 m + tecido 3,2×2 m com o
      // material do #575 (logo não espelha no verso). Marco de leitura da
      // extração, sem colisor novo e sem remover marco algum.
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 7, 8),
        new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: 0.55, metalness: 0.6 }),
      );
      pole.position.set(zone.padRadius * 0.55, 3.5, 0);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2, 8, 1), krFlagMaterial());
      flag.name = 'extractionFlag';
      flag.position.set(zone.padRadius * 0.55 + 1.62, 5.9, 0);
      pad.add(disc, rim, beam, pole, flag);
      pad.position.set(zone.x, 0, zone.z);
      propagateNoCull(pad);
      this.scene.add(pad);
      this.extractionPad = pad;
    }
    // Pátio acende forte quando a fase abre; bandeira tremula sempre.
    // (Bloco restaurado aqui em 2026-12-18: ele tinha caído dentro de
    // applyGearVisuals no #587, onde `ext` não existe — ReferenceError
    // todo frame ANTES do render = tela preta com HUD vivo no G100.)
    const active = !!ext?.active;
    const beamMesh = this.extractionPad.getObjectByName('extractionBeam');
    // Marcador de leitura à distância, NÃO cone de abdução (Lucas
    // 2026-12-22): feixe fino e fraco; quem retira é o guincho do drone.
    if (beamMesh) beamMesh.material.opacity = active ? 0.07 : 0.03;
    if (beamMesh) beamMesh.scale.set(0.45, 1, 0.45);
    const discMesh = this.extractionPad.getObjectByName('extractionDisc');
    if (discMesh) discMesh.material.opacity = active ? 0.24 : 0.08;
    const flagMesh = this.extractionPad.getObjectByName('extractionFlag');
    if (flagMesh) flagMesh.rotation.y = Math.sin(performance.now() / 700) * 0.18;
    if (!active) {
      for (const [, d] of this.extractionDrones) this.scene.remove(d.group ?? d);
      this.extractionDrones.clear();
      this.audio?.droneRotor?.({ on: false });
      return;
    }
    // Veículo lido da zona (SSOT): Arukheea = Apache, demais = drone.
    // Em Arukheea o canal NUNCA instancia drone; nos outros mundos o
    // Apache nunca aparece. Regra/canal idênticos nos dois veículos.
    const vehicle = zone.vehicle ?? extractionZoneFor(this.scenario).vehicle;
    if (vehicle === 'apache' && !this._apacheGlbPromise) {
      // Pré-carrega o GLB quando a fase abre (janela de 150 s cobre o
      // pouso); o canal nunca espera asset — fallback procedural entra
      // na hora e o clone substitui quando pousar. Falha = fallback fica.
      this._apacheGlbPromise = loadGltfModel(APACHE_MODEL).then((model) => {
        this._apacheGlbModel = model ?? null;
        if (model) {
          for (const e of this.extractionDrones.values()) {
            if (e.vehicle === 'apache') e.applyGlbModel(cloneModel(model), APACHE_TARGET_LENGTH);
          }
        }
        return model;
      }).catch(() => null);
    }
    const actors = [this.sim.player, ...(this.sim.bots ?? [])];
    const channeling = actors.filter((a) => a && a.extractT > 0 && !a.extractedOut);
    // Teto de Apaches visíveis simultâneos (G100): os mais próximos do
    // jogador mostram a aeronave; além do teto, cabo/cinta/downwash
    // seguem e o canal não muda. Drone não tem teto (leve).
    let visibleIds = null;
    if (vehicle === 'apache') {
      const cap = this.quality === 'low' ? APACHE_VISUAL.maxVisibleLow : APACHE_VISUAL.maxVisible;
      const px = this.sim.player?.x ?? 0, pz = this.sim.player?.z ?? 0;
      visibleIds = new Set([...channeling]
        .sort((m, n) => Math.hypot(m.x - px, m.z - pz) - Math.hypot(n.x - px, n.z - pz))
        .slice(0, cap).map((a) => a.id));
    }
    const seen = new Set();
    const tNow = performance.now() / 1000;
    const dtFrame = Math.min(0.05, Math.max(0.001, tNow - (this._droneT ?? tNow)));
    this._droneT = tNow;
    let nearest = null; // veículo mais próximo do ouvinte p/ o som de rotor
    for (const a of channeling) {
      seen.add(a.id);
      let entry = this.extractionDrones.get(a.id);
      if (entry && entry.vehicle !== vehicle) {
        this.scene.remove(entry.group);
        this.extractionDrones.delete(a.id);
        entry = null;
      }
      if (!entry) {
        entry = vehicle === 'apache'
          ? buildExtractionApache(THREE, { low: this.quality === 'low' })
          : buildExtractionDrone(THREE, {
            accent: '#e86a17', // laranja SAR — não a cor neon do mundo
            low: this.quality === 'low',
          });
        entry.vehicle = vehicle;
        if (vehicle === 'apache' && this._apacheGlbModel) {
          entry.applyGlbModel(cloneModel(this._apacheGlbModel), APACHE_TARGET_LENGTH);
        }
        propagateNoCull(entry.group);
        this.scene.add(entry.group);
        this.extractionDrones.set(a.id, entry);
      }
      if (vehicle === 'apache') entry.setAircraftVisible(visibleIds.has(a.id));
      const progress = (a.extractT ?? 0) / EXTRACTION.channelSeconds;
      const pose = vehicle === 'apache' ? apachePose(progress) : dronePose(progress);
      const drone = entry.group;
      // Paira sobre o operativo com correção de posição (balanço pequeno),
      // nariz na direção dele e inclinação de frenagem/correção — NUNCA
      // girando no próprio eixo como disco voador (veredito 2026-12-22).
      // Apache (frente +Z): na saída acelera pra frente subindo (forward);
      // drone (nariz -Z): yaw+PI. Sem colisor em voo nos dois casos.
      const yaw = a.yaw ?? 0;
      const fwd = pose.forward ?? 0;
      drone.position.set(
        a.x + pose.swayX * 0.35 + Math.sin(yaw) * fwd,
        (a.y ?? 0) + (pose.vehicleY ?? pose.droneY),
        a.z + pose.swayZ * 0.35 + Math.cos(yaw) * fwd,
      );
      drone.rotation.set(pose.tiltX, vehicle === 'apache' ? yaw : yaw + Math.PI, pose.tiltZ);
      entry.update(fwd ? { ...pose, hookBack: fwd * 0.08 } : pose, tNow, dtFrame);
      // Operativo: pendurado na cinta com balanço atrasado e peso; braços
      // erguidos segurando a cinta, pernas soltas balançando.
      const op = a.id === 'player' || a === this.sim.player ? this.playerOp : this.botOps.get(a.id)?.op;
      if (op?.group && pose.harnessK > 0) {
        op.group.position.y = (a.y ?? 0) + pose.actorLift;
        // na saída do Apache o operativo vai junto, atrasando 8% (pêndulo)
        op.group.position.x = a.x + pose.actorSwayX + Math.sin(yaw) * fwd * 0.92;
        op.group.position.z = a.z + pose.actorSwayZ + Math.cos(yaw) * fwd * 0.92;
        op.group.rotation.z = pose.actorSwayX * 0.16;
        op.group.rotation.x = -pose.actorSwayZ * 0.12;
        const parts = op.parts;
        if (parts?.armL && parts?.armR) {
          const grip = pose.gripK;
          parts.armL.shoulder.rotation.z = 0.25 + grip * 2.35;
          parts.armR.shoulder.rotation.z = -0.25 - grip * 2.35;
          parts.armL.shoulder.rotation.x *= 1 - grip;
          parts.armR.shoulder.rotation.x *= 1 - grip;
          parts.armL.elbow.rotation.x = -0.35 * grip;
          parts.armR.elbow.rotation.x = -0.35 * grip;
        }
        if (parts?.legL && parts?.legR && pose.actorLift > 0.2) {
          const dangle = Math.sin(tNow * 2.1 + (a.id?.length ?? 0)) * 0.16;
          parts.legL.hip.rotation.x = 0.22 + dangle;
          parts.legR.hip.rotation.x = 0.1 - dangle;
          parts.legL.knee.rotation.x = -0.3;
          parts.legR.knee.rotation.x = -0.18;
        }
      }
      const cam = this.camera?.position;
      const dist = cam ? Math.hypot(drone.position.x - cam.x, drone.position.y - cam.y, drone.position.z - cam.z) : 0;
      if (!nearest || dist < nearest.dist) {
        // pan pela projeção no eixo direito do ouvinte (yaw do jogador)
        const pyaw = this.sim.player?.yaw ?? 0;
        const dx = drone.position.x - (this.sim.player?.x ?? 0);
        const dz = drone.position.z - (this.sim.player?.z ?? 0);
        const pan = Math.max(-1, Math.min(1, (dx * Math.cos(pyaw) - dz * Math.sin(pyaw)) / Math.max(8, dist)));
        nearest = { dist, pan, load: pose.rotor };
      }
    }
    for (const [id, d] of this.extractionDrones) {
      if (!seen.has(id)) { this.scene.remove(d.group ?? d); this.extractionDrones.delete(id); }
    }
    // Som de rotor ancorado no veículo real mais próximo (distância/pan/
    // carga/veículo — Apache pesado e longe, drone leve e perto).
    if (nearest) this.audio?.droneRotor?.({ on: true, distance: nearest.dist, pan: nearest.pan, load: nearest.load, vehicle });
    else this.audio?.droneRotor?.({ on: false });
  }

  syncEntities(dt) {
    const s = this.sim;
    // Fase 10 — envelhece as reações de impacto (~.55 s de flinch)
    for (const [k, hf] of this.hitFX) {
      hf.age += dt;
      if (hf.age > .55) this.hitFX.delete(k);
    }
    // jogador
    const p = s.player;
    const pg = this.playerOp.group;
    if (this._stationStart && p.trainOnboard && this._stationSlot) {
      pg.position.set(this._stationSlot.x, this._stationSlot.y, this._stationSlot.z);
    } else pg.position.set(p.x, p.y, p.z);
    // A bordo do transporte o corpo NÃO fica em solo ao lado do trem
    // (evidência navegador/G100 2026-12-29): passageiros vivem no
    // interior do veículo; o avatar surge no salto de porta ou no
    // desembarque pela porta/rampa, com o escudo de 15 s.
    // CIGKV estação (Lucas, 2026-12-30): o avatar já está na
    // plataforma desde o primeiro quadro — visível no slot, sem
    // surgir de teletransporte no desembarque.
    pg.visible = this.viewMode !== 'fps' && (!p.trainOnboard || this._stationStart);
    // Corpo × movimento (Lucas 2026-12-21): sem mirar/atirar o corpo vira
    // p/ a direção real do deslocamento (strafe não anda mais de lado);
    // mirando/atirando segue a mira c/ passada lateral. rotation.y é
    // fechado após advanceGait (moveYaw) — aqui só a mira provisória.
    pg.rotation.y = this._bodyYaw ?? p.yaw;
    if (!p.alive) {
      // Fase 12 — morte DIRECIONAL: torque oposto ao tiro, quique amortecido e assentamento
      let dfx = this.deathFX.get('player');
      if (!dfx) {
        const hf = this.hitFX.get('player');
        dfx = { angle: hf ? hf.angle : 0, power: hf ? hf.power : .7, age: 0, seed: 3 };
        this.deathFX.set('player', dfx);
        enforceCorpseCap(this.deathFX, corpseCapFor(this.quality));
        // Fase 20 — decal de morte: poça/riscos orientados longe do atirador
        this.deathDecals?.spawn({ x: p.x, y: p.y, z: p.z, angle: dfx.angle, yaw: p.yaw, power: dfx.power, seed: dfx.seed });
      }
      dfx.age += dt;
      const df = deathFall(dfx);
      pg.rotation.order = 'YXZ';          // yaw primeiro; queda em x/z locais ao modelo
      pg.rotation.x = df.rotX;
      pg.rotation.z = df.rotZ;
      // 2026-12-18: o corpo apodrece no lugar (escurece, achata, vestígio)
      const decay = applyCorpseDecay(pg, dfx.age);
      pg.position.y = .35 * decay.flatten + .02;
      pg.userData.deadPose = true;
    }
    if (p.alive) {
      pg.userData.deadPose = false;
      if (this.deathFX.delete('player')) restoreCorpse(pg);
      pg.rotation.x = 0; pg.rotation.z = 0;
    }
    // Fase 4 — pose de queda: braços abertos, pernas colhendo ar
    // Fase 9 — `air` esvanece a sombra de contato com a altitude
    // Fase 42 — passada do jogador LOCAL travada em DISTÂNCIA PREDITA: a fase
    // avança pelos metros percorridos (não pelo relógio) → os pés aterrisam
    // onde o corpo chega (zero patinação) e os heel strikes viram o relógio
    // físico do áudio de passos.
    this._gait ??= newGait();
    advanceGait(this._gait, { x: p.x, z: p.z, dt, cadenceScale: strideCadenceScale(this.humanoidPlayerSex) });
    this._bodyYaw = bodyYawStep(this._bodyYaw ?? p.yaw, {
      aimYaw: p.yaw, moveYaw: this._gait.moveYaw, speedNorm: this._gait.speed,
      aiming: !!(p.ads || this.input?.fire || this.hud?.touchState?.fire || p.knocked || !p.alive), dt,
    });
    pg.rotation.y = this._bodyYaw;
    if (p.alive && !p.dropPhase && !p.knocked && this.audio) {
      // Task 69 — o strike REAL manda no estéreo (L π/2 → esquerda, R 3π/2 →
      // direita) e o sprint muda o caráter da voz (mais grave/presente/longa).
      const surface = this._footstepSurfaceAt?.(p.x, p.z) ?? this.audio.worldAmbience.surface;
      for (const strike of this._gait.events) this.audio.step(.25 + .55 * Math.min(1, this._gait.speed), 0, surface, { side: strike, sprint: !!p.sprinting });
    }
    const airborne = !!p.dropPhase;
    // Task 69 — POUSO: o mesmo evento que a camada visual absorve (Task 64)
    // dispara o impacto pesado — quem cai, soa. Uma vez por transição.
    if (this._prevAirborne && !airborne && p.alive && !p.knocked && this.audio) {
      const surface = this._footstepSurfaceAt?.(p.x, p.z) ?? this.audio.worldAmbience.surface;
      this.audio.step(1.05, 0, surface, { land: true, side: 'R' });
    }
    this._prevAirborne = airborne;
    // Task 59 (sessão 56) — SPRINT ABAIXA A ARMA: sprintK com CONSTANTE DE
    // TEMPO PRÓPRIA por ator (peso do corpo — banda instantânea de speedNorm
    // atravessava em ~1 frame na frenagem exponencial); ADS/crouch/fire
    // erguem na hora (hint false).
    const skT = (!p.alive || p.knocked || p.ads || p.crouching || p.prone || !p.sprinting) ? 0 : 1;
    this._sk ??= 0;
    this._sk += (skT - this._sk) * (1 - Math.exp(-(skT > this._sk ? 5.5 : 7) * dt));
    if (this._sk < 1e-4) this._sk = 0;
    // Task 59 — DIP DE POUSO: pico de vy na transição ar→chão vira absorção
    // (decaimento exponencial) consumida pela câmera em 1ª pessoa.
    this._dip ??= { v: 0, wasGround: !!p.onGround, fallV: 0 };
    const groundedNow = !!p.onGround;
    const wasGroundBefore = this._dip.wasGround; // Task 65 — borda ar→chão ANTES da mutação (onLand nunca disparava: wasGround já tinha sido sobrescrito)
    if (groundedNow && !this._dip.wasGround) this._dip.v = Math.min(.12, Math.max(0, -(this._dip.fallV ?? 0)) * .016);
    this._dip.wasGround = groundedNow;
    this._dip.fallV = groundedNow ? 0 : (p.vy ?? 0);
    this._dip.v *= Math.exp(-dt * 6.5);
    this.meleeSwingT = Math.max(0, (this.meleeSwingT ?? 0) - dt);
    const meleeSwingPhase = this.meleeSwingT > 0 ? 1 - this.meleeSwingT / 0.3 : null;
    const pFx = animateOperative(this.playerOp.parts, {
      meleeSwing: meleeSwingPhase,
      t: this.animT, phase: this._gait.phase, speedNorm: this._gait.speed,
      pitch: p.pitch, dead: !p.alive, ads: p.ads, crouch: !!p.crouching, prone: !!p.prone,
      knocked: !!p.knocked, // Fase 7 — pose de rastejo DBNO (só quando vivo)
      air: airborne ? Math.max(0, p.y) : 0,
      hit: this.#hitParam('player'), // Fase 10 — flinch direcional do jogador
      death: p.alive ? null : this.deathFX.get('player'), // Fase 12 — agonia direcional
      sprintK: this._sk, // Task 59 — low-ready do sprint (suavizado por ator)
      climb: p.climb ? { kind: p.climb.kind, phase: p.climb.phase ?? p.climbPhase ?? 0 } : null,
      climbLandT: p.climbLandT ?? 0,
    });
    // Task 62 — o low-ready da arma no sprint é resolvido DENTRO de
    // animateOperative (solda punho↔grip por frame); sem pose externa.
    if (airborne && p.alive && !p.knocked) {
      const flap = Math.sin(this.animT * 5) * .5;
      this.playerOp.parts.armL.shoulder.rotation.z = 1.1 + flap * .3;
      this.playerOp.parts.armR.shoulder.rotation.z = -1.1 - flap * .3;
      this.playerOp.parts.legL.hip.rotation.x = .5 + flap * .25;
      this.playerOp.parts.legR.hip.rotation.x = .35 - flap * .25;
    }
    // Fase 56 — mixers dos avatares GLB (herói com corpo real + vitrine do menu)
    if (this.avatarMixer) this.avatarMixer.update(dt);
    if (this.avatarShowcaseMixer) this.avatarShowcaseMixer.update(dt);
    if (this.avatarShowcase) this.avatarShowcase.rotation.y += dt * 0.6;
    // troca de arma visual (Fase 7 — skin por raridade acompanha a troca)
    // Fase 30 — anexos dos 4 sockets + estágio evolutivo mítico também reconstroem
    // Fase 32 — skin mítica POR ARMA (cor/fit do catálogo) + raridade dos anexos
    const pSkin = p.weaponSkin ?? null;
    const pAtt = (p.weaponAttachments ?? []).join(',');
    const pRar = (p.attachmentRarities ?? []).join(',');
    const pSkinDef = mythicSkinFor(p.weapon);
    const pStage = pSkinDef && pSkin === MYTHIC_SKIN.id ? Math.max(1, p.mythicStage || 1) : 0;
    if (!this.playerWeapon || this.playerWeapon.userData?.id !== p.weapon || this.playerWeapon.userData?.skin !== pSkin
      || this.playerWeapon.userData?.att !== pAtt || this.playerWeapon.userData?.rar !== pRar
      || this.playerWeapon.userData?.stage !== pStage) {
      if (this.firstPersonWeapon) unregisterMythic(this.firstPersonWeapon.group);
      this.playerWeapon = attachWeapon(this.playerOp.parts, this.playerOp.group, p.weapon, pSkin, { attachments: p.weaponAttachments ?? [], attachmentRarities: p.attachmentRarities ?? [], mythicStage: pStage, mythicColor: pSkinDef?.aura });
      this.playerWeapon.userData = { id: p.weapon, skin: pSkin, att: pAtt, rar: pRar, stage: pStage };
      if (this.viewMode === 'fps' && this.firstPersonWeapon) {
        this.firstPersonRig.remove(this.firstPersonWeapon.group);
        this.firstPersonWeapon.group.traverse(o => o.geometry?.dispose?.());
        this.firstPersonWeapon = createWeaponModel(p.weapon, pSkin, { attachments: p.weaponAttachments ?? [], attachmentRarities: p.attachmentRarities ?? [], mythicStage: pStage, mythicColor: pSkinDef?.aura });
        this.firstPersonRig.add(this.firstPersonWeapon.group);
        // Fase 2.1 (item 7) — mesmo afastamento do viewmodel do init (ver acima).
        fitFirstPersonWeapon(this.firstPersonRig, this.firstPersonWeapon.group, p.weapon);
      }
    }
    // Fase 57 — corpo humano REAL do herói (3ª pessoa): locomoção fase-travada
    // pela passada predita (gait.js), mira/rastejo/agachamento/queda + arma
    // SOLDADA na mão direita do rig real. Em 1ª pessoa o grupo dorme (o rig FP
    // assume) — a visibilidade já é herdada de playerOp.group.visible.
    if (this.humanoidPlayer) {
      // Task 64 — lean de curva: vel angular do yaw (EWMA interna no rig),
      // clampada no animateHumanoid (mouse rápido nunca derruba o corpo).
      const yawVel = Number.isFinite(this._playerPrevYaw) && dt > 0
        ? Math.atan2(Math.sin(p.yaw - this._playerPrevYaw), Math.cos(p.yaw - this._playerPrevYaw)) / dt
        : 0;
      this._playerPrevYaw = p.yaw;
      // Fase 60 — camada humana: lean pela aceleração real, cabeça segue a
      // câmera (yaw relativo ao corpo), low-ready armado e squash de pouso.
      // Task 65 — speedNorm CONTÍNUO pela passada (gait.js, F42) — o binário
      // .8/1.2 fazia o blend idle↔walk↔run pular em degraus.
      const hsn = this._gait.speed;
      this._hsn ??= 0;
      const hAccel = Math.max(-1, Math.min(1, (hsn - this._hsn) / Math.max(1e-3, dt * 6)));
      this._hsn = hsn;
      let headYaw = 0;
      if (this._camDir) {
        const camYaw = Math.atan2(-this._camDir.x, -this._camDir.z); // convenção −Z local (Task 62)
        let rel = camYaw - (this._bodyYaw ?? p.yaw); // cabeça segue a câmera mesmo c/ corpo virado p/ o movimento
        rel = ((rel + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        headYaw = headYawClamp(rel);
      }
      animateHumanoid(this.humanoidPlayer, {
        t: this.animT, phase: this._gait.phase, speedNorm: hsn,
        pitch: p.pitch, dead: !p.alive, ads: p.ads, crouch: !!p.crouching, prone: !!p.prone,
        knocked: !!p.knocked, air: airborne ? Math.max(0, p.y) : 0, leanVel: yawVel,
        accel: hAccel, yaw: headYaw, armed: !!(p.alive && this.playerWeapon),
        sex: this.humanoidPlayerSex ?? null, actorSeed: 'player', onLand: groundedNow && !wasGroundBefore,
        climb: p.climb ? { kind: p.climb.kind, phase: p.climb.phase ?? p.climbPhase ?? 0 } : null,
        climbLandT: p.climbLandT ?? 0,
        dt, // Task 65 — dt REAL do frame (idle respira na velocidade renderizada)
      });
      if (this.playerWeapon && p.alive && !p.knocked && !airborne) {
        updateHumanoidWeaponPose(this.humanoidPlayer, this.playerWeapon, { speedNorm: hsn, ads: p.ads, dt, melee: p.weapon === 'faca' || p.weapon === 'kravmaga', meleeSwing: meleeSwingPhase });
      }
    }
    // bots
    const seen = new Set();
    const mySquad = s.player?.squad ?? null;
    // Fase 13 — direção da câmera UMA vez por frame (frustum de todos os atores)
    if (!this._camDir) this._camDir = new THREE.Vector3();
    this.camera.getWorldDirection(this._camDir);
    for (const b of s.bots) {
      seen.add(b.id);
      let entry = this.botOps.get(b.id);
      if (!entry) {
        // Fase 8 — identidade: paleta/acessórios pelo operativo do ator (op do snapshot);
        // aliados do esquadrão em verde; oficiais em OURO canônico (Fase 10); fallback = paleta hash do id (compat legado)
        const ally = !!(s.squad && b.squad && b.squad === mySquad);
        const catalog = operativeCatalog.find((o) => o.id === b.op);
        // Fase 10 — atores remotos também nascem com LOD; oficiais em OURO canônico
        const palette = b.officer
          ? { skin: SKIN_TONES[(b.id.charCodeAt(4) * 7) % SKIN_TONES.length], vest: '#b98a1e' }
          : catalog
            ? { skin: catalog.colors.skinTone, vest: ally ? '#2e7d4f' : catalog.colors.primary, trim: catalog.colors.trim }
            : { skin: SKIN_TONES[(b.id.charCodeAt(4) * 7) % SKIN_TONES.length], vest: VEST_COLORS[b.id.charCodeAt(6) % VEST_COLORS.length] };
        const op = createCharacterLOD(
          createOperative({ ...palette, variant: b.officer ? 'OCE_OFFICER' : (catalog ? b.op : b.id) }),
          buildOperativeProxy({ ...palette, variant: b.officer ? 'OCE_OFFICER' : (catalog ? b.op : b.id) }),
          buildOperativeSilhouette(palette),
          { tier: this.quality }
        );
        this.scene.add(op.group);
        propagateNoCull(op.group); // Task 70 — bot isento (personagem é gameplay)
        const name = this.makeNameTag(b.name, 0, ally, !!b.officer, b.patente ?? null);
        op.group.add(name);
        attachWeapon(op.parts, op.group, b.weapon, b.weaponSkin);
        entry = { op, weapon: b.weapon, skin: b.weaponSkin ?? null, name, ally, patente: b.patente ?? null, officer: !!b.officer, frustum: null };
        this.botOps.set(b.id, entry);
        this.#attachHumanoidForBot(entry, b.op || (b.officer ? `OCE_${b.id}` : b.id)); // Fase 57 + Task 64 — identidade do operativo (oficial mantém fallback OCE_)
      } else if ((entry.patente ?? null) !== (b.patente ?? null) || entry.officer !== !!b.officer) {
        // Fase 11 — patente/insígnia chegou depois do spawn (resolvida async): troca o sprite
        entry.name.material.map.dispose();
        entry.name.material.dispose();
        const fresh = this.makeNameTag(b.name, 0, entry.ally, !!b.officer, b.patente ?? null);
        entry.op.group.remove(entry.name);
        entry.op.group.add(fresh);
        entry.name = fresh; entry.patente = b.patente ?? null; entry.officer = !!b.officer;
      }
      const g = entry.op.group;
      // Fase 10 — LOD por distância à câmera (corpos no chão também culam)
      // Fase 13 — LOD por FRUSTUM: fora do cone de visão por ~0,3 s a distância
      // efetiva é penalizada (downgrade acelerado sem pop) e a ANIMAÇÃO congela;
      // atores próximos (dist < limiar full do tier) nunca são penalizados —
      // a sombra deles precisa existir quando a câmera vira.
      const cam = this.camera.position;
      entry.frustum ??= createFrustumGate({ fovY: this.camera.fov, aspect: this.camera.aspect, minDist: entry.op.th.full });
      const fg = entry.frustum.update(Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z), cam, this._camDir, b);
      entry.op.update(fg.effectiveDist);
      entry.frozen = !fg.inside;
      // morto FINAL (sem DBNO ou já finalizado): queda DIRECIONAL (Fase 12)
      if (!b.alive && !b.knocked) {
        let dfx = this.deathFX.get(b.id);
        if (!dfx) {
          const hf = this.hitFX.get(b.id);
          dfx = { angle: hf ? hf.angle : 0, power: hf ? hf.power : .7, age: 0, seed: (b.id.charCodeAt(4) || 7) % 97 };
          this.deathFX.set(b.id, dfx);
          enforceCorpseCap(this.deathFX, corpseCapFor(this.quality));
          g.visible = true;
          g.rotation.order = 'YXZ';
          entry.name.visible = false;
          // Fase 20 — decal de morte: poça/riscos orientados longe do atirador
          this.deathDecals?.spawn({ x: b.x, y: b.y, z: b.z, angle: dfx.angle, yaw: b.yaw, power: dfx.power, seed: dfx.seed });
        }
        dfx.age += dt;
        const df = deathFall(dfx);
        g.rotation.x = df.rotX;
        g.rotation.z = df.rotZ;
        // 2026-12-18: decomposição no lugar — escurece, perde volume,
        // moscas na janela certa (só perto da câmera) e vestígio final;
        // o corpo NUNCA some (teto só avança os antigos ao vestígio)
        const decay = applyCorpseDecay(g, dfx.age);
        g.position.y = b.y + .35 * decay.flatten + .02;
        if (decay.flies && Math.hypot(b.x - cam.x, b.z - cam.z) < CORPSE_DECAY.fliesDist) {
          corpseFlies(this.scene.userData.particles, dfx, b.x, b.y, b.z, dt, this.animT);
        }
        g.userData.deadVisible = true;
        // agonia aditiva nos membros (se o nível ativo do LOD tem parts)
        // Fase 13 — congelada fora do frustum (rotação da raiz continua: barata)
        const dparts = entry.op.activeParts();
        if (dparts && !entry.frozen) animateOperative(dparts, { t: this.animT + (b.id.charCodeAt(4) || 7), dead: true, death: dfx });
        // Fase 57 — corpo humano REAL caído: relaxa uma única vez (assenta);
        // a rotação de queda vive na RAIZ do LOD (herdada pelo GLB filho).
        if (entry.humanoid && entry.op.level === 'full' && !entry.frozen) {
          animateHumanoid(entry.humanoid, { t: this.animT + (b.id.charCodeAt(4) || 7), dead: true });
        }
        continue;
      }
      g.userData.deadVisible = false;
      if (this.deathFX.delete(b.id)) restoreCorpse(g);
      g.visible = !b.trainOnboard; // a bordo: dentro do veículo, não em solo
      g.rotation.x = 0; g.rotation.z = 0;
      g.position.set(b.x, b.y, b.z);
      g.rotation.y = entry.bodyYaw ?? b.yaw; // corpo × movimento (Lucas 2026-12-21), fechado após o gait
      // Fase 7 — caído rasteja (pose própria); de pé anima normal
      // Fase 9 — sombra some com altitude da queda
      // Fase 10 — anima o conjunto de parts do NÍVEL ATIVO do LOD + flinch de dano
      // Fase 12 — no nível silhueta activeParts() → null (nada a animar)
      // Fase 13 — fora do frustum a pose CONGELA (posições/rotações da raiz seguem
      // — o ator não some do mundo, só para de gastar CPU de animação)
      const parts = entry.op.activeParts();
      // Fase 42 — passada dos REMOTOS travada em DISTÂNCIA INTERPOLADA:
      // fase avança pelos metros que o ator realmente percorreu (Δ do snapshot
      // interpolado) e speedNorm é o EWMA da velocidade real (0..1.25) — o
      // binário .9/.15 (patinação + "rotor") foi aposentado. Heel strikes a
      // menos de 22 m do ouvinte viram passos audíveis com atenuação.
      if (parts && !entry.frozen) {
        entry.gait ??= newGait();
        advanceGait(entry.gait, { x: b.x, z: b.z, dt, cadenceScale: strideCadenceScale(entry.humanoidSex) });
        entry.bodyYaw = bodyYawStep(entry.bodyYaw ?? b.yaw, {
          aimYaw: b.yaw, moveYaw: entry.gait.moveYaw, speedNorm: entry.gait.speed,
          aiming: !!(b.ads || b.knocked), dt,
        });
        g.rotation.y = entry.bodyYaw;
        const gsn = entry.gait.speed;
        // Task 59 — low-ready dos remotos: só oficiais sprintam (hook); estado
        // por ator com a mesma constante de tempo do jogador.
        const bSkT = (b.sprinting && !b.ads && !b.crouching) ? 1 : 0;
        entry.sk ??= 0;
        entry.sk += (bSkT - entry.sk) * (1 - Math.exp(-(bSkT > entry.sk ? 5.5 : 7) * dt));
        if (entry.sk < 1e-4) entry.sk = 0;
        animateOperative(parts, { t: this.animT + b.id.charCodeAt(4), phase: entry.gait.phase, speedNorm: gsn, pitch: 0, dead: false, crouch: !!b.crouching, prone: !!b.prone, knocked: !!b.knocked, air: b.dropPhase ? Math.max(0, b.y) : 0, hit: this.#hitParam(b.id), sprintK: entry.sk, climb: b.climb ? { kind: b.climb.kind, phase: b.climb.phase ?? b.climbPhase ?? 0 } : null, climbLandT: b.climbLandT ?? 0 });
        // Fase 57 — corpo humano REAL do ator remoto: locomoção fase-travada
        // (mesma fase do gait.js), rastejo/queda/agachamento + arma na mão.
        if (entry.humanoid && entry.op.level === 'full') {
          // Task 64 — lean dos remotos: yaw do snapshot vira vel angular (wrap-safe)
          const bYawVel = Number.isFinite(entry.prevYaw) && dt > 0
            ? Math.atan2(Math.sin(b.yaw - entry.prevYaw), Math.cos(b.yaw - entry.prevYaw)) / dt
            : 0;
          entry.prevYaw = b.yaw;
          entry._hSn ??= 0; // Fase 60 — lean do bot pela aceleração real da passada
          const bAccel = Math.max(-1, Math.min(1, (gsn - entry._hSn) / Math.max(1e-3, dt * 6)));
          entry._hSn = gsn;
          animateHumanoid(entry.humanoid, { t: this.animT + b.id.charCodeAt(4), phase: entry.gait.phase, speedNorm: gsn, pitch: 0, dead: false, crouch: !!b.crouching, prone: !!b.prone, knocked: !!b.knocked, air: b.dropPhase ? Math.max(0, b.y) : 0, leanVel: bYawVel, accel: bAccel, armed: !!entry.op.group.userData?.weaponRig, sex: entry.humanoidSex ?? null, actorSeed: b.id, dt, climb: b.climb ? { kind: b.climb.kind, phase: b.climb.phase ?? b.climbPhase ?? 0 } : null, climbLandT: b.climbLandT ?? 0 });
          const bwr = entry.op.group.userData?.weaponRig;
          if (bwr && !b.knocked && !b.dropPhase) {
            updateHumanoidWeaponPose(entry.humanoid, bwr, { speedNorm: gsn, ads: !!b.ads, dt });
          }
        }
        // Task 62 — arma acompanha o low-ready dentro do animateOperative
        if (this.audio && b.alive && !b.dropPhase && !b.knocked && entry.gait.events.length) {
          const dListener = Math.hypot(b.x - cam.x, b.z - cam.z);
          if (dListener < 22) {
            // Task 69 — passos dos BOTES espacializados: pan pela projeção do
            // bot no eixo direito do ouvinte (hear a flank!), strikes reais L/R.
            const pan = botPan({ bx: b.x, bz: b.z, lx: cam.x, lz: cam.z, yaw: p.yaw });
            const surface = this._footstepSurfaceAt?.(b.x, b.z) ?? this.audio.worldAmbience.surface;
            for (const strike of entry.gait.events) this.audio.step(.2 + .5 * entry.gait.speed, dListener, surface, { side: strike, pan, sprint: !!b.sprinting });
          }
        }
      }
      // Fase 26 — silhueta LARANJA do fieldScan (revelado atrás de cobertura):
      // offline revela por revealedTicks; online pelo flag revealed do snapshot.
      this.#setBotRevealGlow(entry, !!(b.revealedTicks > 0 || b.revealed));
      // Fase 4 — pose de queda para bots/remotos
      if (b.dropPhase && !b.knocked && parts && !entry.frozen) {
        const flap = Math.sin(this.animT * 5 + b.id.charCodeAt(4)) * .5;
        parts.armL.shoulder.rotation.z = 1.1 + flap * .3;
        parts.armR.shoulder.rotation.z = -1.1 - flap * .3;
        parts.legL.hip.rotation.x = .5 + flap * .25;
        parts.legR.hip.rotation.x = .35 - flap * .25;
      }
      // Fase 7 — troca de arma + skin por raridade
      // Fase 30 — anexos + estágio mítico do snapshot também reconstroem o rig
      // Fase 32 — skin mítica por arma + raridade dos anexos no cache do rig
      const bSkin = b.weaponSkin ?? null;
      const bAtt = (b.weaponAttachments ?? []).join(',');
      const bRar = (b.attachmentRarities ?? []).join(',');
      const bSkinDef = mythicSkinFor(b.weapon);
      const bStage = bSkinDef && bSkin === MYTHIC_SKIN.id ? Math.max(1, b.mythicStage || 1) : 0;
      if (entry.weapon !== b.weapon || entry.skin !== bSkin || entry.att !== bAtt || entry.rar !== bRar || entry.stage !== bStage) {
        attachWeapon(entry.op.parts, g, b.weapon, bSkin, { attachments: b.weaponAttachments ?? [], attachmentRarities: b.attachmentRarities ?? [], mythicStage: bStage, mythicColor: bSkinDef?.aura });
        entry.weapon = b.weapon; entry.skin = bSkin; entry.att = bAtt; entry.rar = bRar; entry.stage = bStage;
      }
    }
    // Fase 4 — arremessáveis + paraquedas compartilham o mesmo contrato offline/online
    this.syncThrowables(dt);
    this.syncParachutes();
    this.syncExtraction();
  }

  updateRing() {
    const r = this.sim.ring;
    // Estado do anel p/ hazards/áudio: chuva ácida só fora da Safe Zone.
    this.scene.userData.ringState = { x: r.x, z: r.z, radius: r.radius };
    this.scene.userData.safeZone = this.scene.userData.ringState; // alias p/ drizzle
    if (this.scenario?.id === 'Barburhen') {
      const px = this.sim?.player?.x ?? this.playerOp?.group?.position?.x;
      const pz = this.sim?.player?.z ?? this.playerOp?.group?.position?.z;
      if (px != null && pz != null) {
        const exposure = acidRainExposureAt(px, pz, r);
        this.scene.userData.acidRainExposure = exposure;
        const tintOn = exposure > .02;
        if (this._acidTintOn !== tintOn) {
          this._acidTintOn = tintOn;
          this.post?.setAcidTint(tintOn);
          (this.scene.userData.postfx ??= {}).acidTint = tintOn;
        }
        if (exposure <= 0 && this.audio?.survivalLayers?.acid) this.audio.survival('acid', false);
      }
    }
    // Tsunami de Arukheea: onda cresce ao fechar (Lucas 2026-12-24)
    const surge = this.worldRuntime.tsunamiSurge(this.scenario?.id, r.radius);
    this.ringWall.position.set(r.x, this.ringWall.userData.groundFence ? this.ringWall.userData.fenceHeight / 2 : 23 * surge.heightScale, r.z); // CIGKV: concertina pousada no chão
    this.ringWall.scale.set(r.radius, surge.heightScale, r.radius);
    const t = performance.now() / 1000;
    for (const u of this.ringWall.userData.uniforms) {
      u.time.value = t;
      if (u.surge) u.surge.value = surge.progress;
      if (u.ringRadius) u.ringRadius.value = r.radius; // concertina em metros de arco reais
      // FIX "mundo vermelho": parede acompanha o fog REAL da cena (applyNightness
      // muda cor do fog por pulso — sem isto a parede ignorava a névoa a 800 m).
      if (this.scene.fog) {
        u.fogColor.value.copy(this.scene.fog.color);
        u.fogDensity.value = this.scene.fog.density ?? 0.0035;
      }
    }
    // Task 65 + AI: fauna reage à PRESSÃO DO RING e à posição do jogador
    // (flee / hunt / investigate via faunaAI3d).
    const fauna = this.scene.userData.fauna;
    if (fauna) {
      const agitation = ringAgitation(r?.radius, arenaRingStartFor(this.scenario?.id));
      const px = this.sim?.player?.x ?? this.playerOp?.group?.position?.x;
      const pz = this.sim?.player?.z ?? this.playerOp?.group?.position?.z;
      if (px != null && pz != null) this.scene.userData.playerFocus = { x: px, z: pz };
      const cam = this.camera?.position;
      if (fauna.setContext) {
        fauna.setContext({
          // perfil completo: postura/ruído/cobertura de flora (sim SSOT);
          // online sem sim local cai p/ posição pura.
          player: this.sim?.playerFaunaProfile?.() ?? (px != null ? { x: px, z: pz } : null),
          playerX: px, playerZ: pz, agitation,
          camX: cam?.x, camZ: cam?.z,
          ring: r ? { x: r.x, z: r.z, radius: r.radius } : null,
          stimuli: this._faunaStimuli ?? [],
          microBoids: true,
        });
        this._faunaStimuli = [];
      } else {
        fauna.setAgitation?.(agitation);
      }
      // P0: bind once + sync caça
      if (!fauna._bound && this.sim?.gameAnimals?.length) {
        fauna.bindGameAnimals?.(this.sim.gameAnimals);
        fauna._bound = true;
      }
      fauna.syncFromSim?.(this.sim?.gameAnimals ?? []);
    }
  }

  // Fase 8 — céu dinâmico: cada pulso do Ring aprofunda a noite (interpolação suave)
  updateSkyPhase(dt) {
    const target = nightnessFor(this.sim.ring?.pulse ?? 0);
    this.nightT = this.nightT ?? 0;
    this.nightT += (target - this.nightT) * Math.min(1, dt * 0.25); // ~12s de transição
    this.worldRuntime.applyNightness(this.scene, this.nightT);
  }

  updateCamera(dt) {
    // Task 53 — TREM OFICIAL: câmera a bordo do vagão até o salto/chegada
    if (this.trainRide && !this.trainRide.done) {
      this.trainRide.update(dt);
      // salto (jogador saiu) ou chegada encerram a viagem — handover imediato
      if (this.sim.player && !this.sim.player.trainOnboard) {
        this.trainRide.end(this.trainRide.elapsedS() >= 16 ? 'arrived' : 'jumped');
        this._liveActionCover = false;
        this._liveActionShown = false;
      } else if (!this._liveActionCover) {
        // Sem overlay: com live action nesta partida, a câmera NUNCA volta
        // ao interior (entrada Roblox, Lucas 2026-12-29) — chegada vista
        // de fora até o desembarque. Sem filme (Barburhen/Priadus), a
        // vitrine a bordo segue como estava até a cena deles pousar.
        this.trainRide.cameraPose(this.camera, this._liveActionShown ? 'exterior' : undefined);
        return;
      }
      if (!this._liveActionCover) return;
      // com cobertura: cai para a câmera normal do spawn (primeiro quadro)
    }
    // F71 — PÓS-HANDOVER: o comboio segue o protocolo SEM a câmera (jogador
    // já controla): continua a viagem até a estação, permanece no dwell e
    // PARTE de verdade. dispose somente quando gone() (último vagão saiu).
    if (this.trainRide?.done) {
      this.trainRide.departStep(dt);
      if (this.trainRide.gone()) {
        this.trainRide.dispose();
        this.trainRide = null;
      }
    }
    // Comboio de caminhões de guerra: câmera na carroceria até o salto/chegada
    if (this.convoyRide && !this.convoyRide.done) {
      this.convoyRide.update(dt);
      if (!this._liveActionCover) this.convoyRide.cameraPose(this.camera);
      // salto (jogador saiu) ou chegada encerram a viagem — handover imediato
      if (this.sim.player && !this.sim.player.trainOnboard) {
        this.convoyRide.end(this.convoyRide.elapsedS() >= 16 ? 'arrived' : 'jumped');
        this._liveActionCover = false;
        this._liveActionShown = false;
      }
      if (!this._liveActionCover) return;
    }
    // F71 — PÓS-HANDOVER do comboio: continua a viagem até o ponto de
    // desembarque, permanece no dwell e PARTE de verdade. dispose somente
    // quando gone() (último caminhão saiu).
    if (this.convoyRide?.done) {
      this.convoyRide.departStep(dt);
      if (this.convoyRide.gone()) {
        this.convoyRide.dispose();
        if (this.landingRide === this.convoyRide) this.landingRide = null;
        this.convoyRide = null;
      }
    }
    // Fase 11 — cinemática do trem do ZU captura a câmera até o handover
    if (this.trainIntro && !this.trainIntro.done) {
      this.trainIntro.update(dt);
      this.trainIntro.cameraPose(this.camera, this.sim.player);
      return;
    }
    // CIGKV estação (Lucas, 2026-12-30): pós-live-action, a câmera já
    // está na plataforma olhando o mundo até o desembarque liberar o
    // controle no mesmo slot — nenhum vagão, nenhum teletransporte.
    if (this._stationStart && this.sim.player?.trainOnboard && this._stationSlot && !this._liveActionCover) {
      const slot = this._stationSlot;
      const back = 7;
      this.camera.position.set(
        slot.x + Math.sin(slot.yaw) * back,
        slot.y + 3.2,
        slot.z + Math.cos(slot.yaw) * back,
      );
      this.camera.lookAt(slot.x - Math.sin(slot.yaw) * 30, slot.y + 1.6, slot.z - Math.cos(slot.yaw) * 30);
      return;
    }
    // Fase 5 — espectador acompanha outro operativo
    if (this.spectating && this.spectateTarget) { this.updateSpectateCamera(dt); return; }
    const p = this.sim.player;
    const rig = this.camRig;
    if (this.viewMode === 'fps') {
      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
      const fx = -Math.sin(p.yaw) * cp, fy = sp, fz = -Math.cos(p.yaw) * cp;
      const eyeHeight = p.prone ? 0.55 : p.sliding ? 0.92 : (p.crouching ? 1.12 : 1.62);
      const eye = new THREE.Vector3(p.x, p.y + eyeHeight, p.z);
      this.camera.position.lerp(eye, Math.min(1, dt * 18));
      this.camera.lookAt(eye.clone().add(new THREE.Vector3(fx, fy, fz).multiplyScalar(40)));
      this.cameraSway += dt * (p.sliding ? 15 : (p.sprinting ? 12 : 7));
      // Task 59 — câmera VIVA: bob vertical (contrato Fase 5) + balanço lateral
      // ELÍPTICO em espaço local da câmera + dip de pouso vindo do syncEntities.
      const bob = p.alive && !p.dropPhase ? Math.sin(this.cameraSway) * (p.sliding ? .026 : (p.sprinting ? .018 : .008)) : 0;
      const dip = this._dip?.v ?? 0;
      const bobX = (p.alive && !p.dropPhase && p.moving) ? Math.cos(this.cameraSway * .5) * (p.sprinting ? .014 : .006) : 0;
      this.camera.position.y += bob - dip;
      this.camera.translateX(bobX);
      this.firstPersonRig.position.x += ((p.ads ? .02 : 0) - this.firstPersonRig.position.x) * Math.min(1, dt * 10);
      this.firstPersonRig.position.y += (bob - dip * .6 - this.firstPersonRig.position.y) * Math.min(1, dt * 12);
      this.firstPersonRig.rotation.x += ((p.pitch * .18) - this.firstPersonRig.rotation.x) * Math.min(1, dt * 10);
      // Fase 10 — mãos articuladas: grip + indicador no gatilho + micro-vida;
      // flinch da própria câmera quando o jogador é atingido (roll + recuo)
      poseFirstPersonHands(this.firstPersonRig, { curl: .8 + this.camKick * 2.2, trigger: this.input.fire ? 1 : 0, breathe: Math.sin(this.animT * 2.1) * .03 });
      // Task 59 — SPRINT em 1ª pessoa: arma e braços abaixam (low-ready) e
      // voltam à mira ao atirar/mirar; pose ABSOLUTA a partir da base gravada
      // no rig (sem drift acumulado entre frames).
      const sprintRaw = (!p.ads && !this.input.fire) ? (this._sk ?? 0) : 0;
      this.fpsSprintK = (this.fpsSprintK ?? 0) + (sprintRaw - (this.fpsSprintK ?? 0)) * Math.min(1, dt * 10);
      const skF = this.fpsSprintK;
      // Low-ready no RIG inteiro: braços/arma separados quebravam a solda
      // mão↔grip; girar/descer o conjunto mantém mãos na arma.
      this.firstPersonRig.rotation.x += -skF * .18;
      this.firstPersonRig.position.y += -skF * .045;
      this.firstPersonRig.position.x += skF * .03;
      const hf = this.hitFX.get('player');
      if (hf) {
        const env = (hf.age < .06 ? hf.age / .06 : Math.exp(-(hf.age - .06) / .17)) * hf.power;
        this.firstPersonRig.rotation.z = Math.sin(hf.angle) * env * .07;
        this.firstPersonRig.position.z = Math.cos(hf.angle) * env * .05;
      } else {
        this.firstPersonRig.rotation.z = 0;
        this.firstPersonRig.position.z = 0;
      }
      // Varredura do golpe em 1ª pessoa: rig cruza e volta (0,3 s).
      const swingPh = (this.meleeSwingT ?? 0) > 0 ? 1 - this.meleeSwingT / 0.3 : null;
      if (swingPh != null) {
        const sweep = Math.sin((swingPh - .18) * Math.PI * 1.35);
        this.firstPersonRig.rotation.z += -.55 * sweep;
        this.firstPersonRig.rotation.x += -.28 * Math.sin(swingPh * Math.PI);
        this.firstPersonRig.position.x += -.08 * sweep;
      }
      this.camKick *= Math.exp(-dt * 9);
      this.camera.rotation.z += this.camKick * .18;
      const zoom = p.attachStats?.adsZoom ?? 1;   // Fase 30 — Mira 4x aproxima
      const targetFov = p.ads ? 42 * zoom : (p.sliding ? 74 : (p.sprinting ? 72 : 68));
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
      this.followSun(p.x, p.z);
      return;
    }
    // Task 66 — fim do recuo de câmera no sprint: o enquadramento fica
    // ESTÁVEL em movimento (dist e FOV constantes andando/correndo). O
    // pullback 4.4→5.0 + zoom-out 62→68 liam como a câmera "fugindo" do
    // avatar a cada arrancada — a sensação de velocidade agora vem do
    // low-ready (Task 59) e do FOV de slide, não de recorte de câmera.
    // Deitado: câmera sobe/recua (tpsProneCamera) — na altura do corpo só
    // a mochila lia ("rastejamento fantasma", veredito Lucas 2026-12-21).
    const proneCam = tpsProneCamera({ prone: !!p.prone, ads: !!p.ads });
    rig.proneCamK = (rig.proneCamK ?? 0)
      + ((p.prone ? 1 : 0) - (rig.proneCamK ?? 0)) * Math.min(1, dt * 7);
    const proneLift = proneCam.lift * rig.proneCamK;
    const proneLookLift = proneCam.lookLift * rig.proneCamK;
    const targetDist = proneCam.dist;
    rig.curDist += (targetDist - rig.curDist) * Math.min(1, dt * 8);
    // altura do olhar: agachado ~1.15m / deslizando ~0.92m (Fase 5 + movimento avançado)
    const eyeH = p.prone ? 0.6 : p.sliding ? 0.92 : (p.crouching ? 1.15 : 1.62);
    if (!Number.isFinite(rig.curEye)) rig.curEye = eyeH;
    rig.curEye += (eyeH - rig.curEye) * Math.min(1, dt * 10);
    // posição da câmera: atrás/abaixo do olhar com deslocamento de ombro
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const fx = -Math.sin(p.yaw) * cp, fy = sp, fz = -Math.cos(p.yaw) * cp;
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const eye = new THREE.Vector3(p.x, p.y + rig.curEye, p.z);
    const lookAt = eye.clone().addScaledVector(new THREE.Vector3(fx, fy, fz), 40);
    const shoulderK = 1 + ((proneCam.shoulder ?? 1) - 1) * rig.proneCamK;
    const shoulder = eye.clone().addScaledVector(new THREE.Vector3(rx, 0, rz), rig.shoulder * shoulderK * (p.ads ? .45 : 1));
    // origem recuada
    const camPos = shoulder.clone().addScaledVector(new THREE.Vector3(fx, fy, fz), -rig.curDist);
    camPos.y = Math.max(.4, camPos.y + proneLift);
    // colisão simples da câmera: raycast do olho para a câmera
    const dir = camPos.clone().sub(eye);
    const len = dir.length(); dir.normalize();
    const ray = new THREE.Raycaster(eye, dir, 0, len);
    ray.camera = this.camera; // exigido p/ sprites (evita spam de erro no console)
    const hits = ray.intersectObjects(this._cameraBlockerMeshes(), false)
      .filter(h => h.object.isMesh && h.object.visible && !h.object.userData.noCamBlock && h.distance > .2);
    // Fase 2.3 — recuo pela regra pura (cull3d.cameraBlockDistance): hits
    // colados ao olho (poste/arma a <0,9 m) são ignorados e o mínimo é 1,2 m
    // — antes, qualquer Box/Cylinder a <0,8 m puxava a câmera para 0,5 m do
    // olho, isto é, PARA DENTRO da cabeça (reteste PR #447, partidas 3–5).
    const finalPos = eye.clone().addScaledVector(dir, cameraBlockDistance({ hits, len }));
    this.camera.position.lerp(finalPos, Math.min(1, dt * 14));
    const lookTarget = shoulder.clone().addScaledVector(new THREE.Vector3(fx, fy, fz), 30);
    lookTarget.y += proneLookLift; // pitch visual parcial: corpo lê, mira não quebra
    // recuo visual do disparo (decai exponencialmente; não altera a mira real)
    this.camKick *= Math.exp(-dt * 9);
    lookTarget.y += this.camKick * 26;
    this.camera.lookAt(lookTarget);
    // Fase 4 — tremor de explosão (só câmera; mira intacta)
    if (this.shake > 0.001) {
      // Fase 35 — multiplicador de tremor do jogador (KR_GFX_*, 0 = movimento reduzido)
      const amp = this.shake * (this.gfx?.shake ?? 1);
      this.camera.position.x += (Math.random() - .5) * amp;
      this.camera.position.y += (Math.random() - .5) * amp;
      this.camera.position.z += (Math.random() - .5) * amp;
      this.shake *= Math.exp(-dt * 6.5);
    }
    // FOV dinâmico
    const zoomTps = p.attachStats?.adsZoom ?? 1;  // Fase 30 — Mira 4x aproxima
    // Task 66 — FOV fixo em locomoção TPS (sprint não faz zoom-out)
    const targetFov = p.ads ? 42 * zoomTps : 62;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();
    // sol acompanha (sombras)
    this.followSun(p.x, p.z);
  }

  // Fase 26 — silhueta LARANJA do fieldScan: tinge os materiais do operativo
  // revelado (revelação atrás de cobertura é o contrato da skill — o pulso
  // atravessa paredes/Gloo). Sem churn por frame: só transiciona na mudança.
  #setBotRevealGlow(entry, revealed) {
    if (!entry?.op?.group) return;
    if (entry.revealGlow === revealed) return;
    entry.revealGlow = revealed;
    entry._revealStore ??= new Map();
    entry.op.group.traverse((o) => {
      if (!o.isMesh || !o.material?.emissive) return;
      const m = o.material;
      let store = entry._revealStore.get(m);
      if (!store) {
        store = { emissive: m.emissive.getHex(), intensity: m.emissiveIntensity };
        entry._revealStore.set(m, store);
      }
      if (revealed) {
        m.emissive.setHex(0xf97316);
        m.emissiveIntensity = Math.max(store.intensity, .8);
      } else {
        m.emissive.setHex(store.emissive);
        m.emissiveIntensity = store.intensity;
      }
    });
  }

  buildSimInput(dt) {
    const k = this.keys;
    let dx = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
    let dy = (k.has('s') ? 1 : 0) - (k.has('w') ? 1 : 0);
    // touch joystick
    if (this.hud.joy?.active) { dx = this.hud.joy.dx; dy = this.hud.joy.dy; }
    // Fase 26 — atordoamento pós-QTE do trem: trava movimento/ação, mantém olhar
    const trainStunned = this.trainStunUntil && performance.now() < this.trainStunUntil;
    if (trainStunned) { dx = 0; dy = 0; }
    // Task 53 — a bordo do trem: viagem é a entrada oficial — sem mover/atirar;
    // o salto sai pela janela das portas (borda de ESPAÇO, offline e online).
    const onboard = !!this.sim.player?.trainOnboard;
    if (onboard) { dx = 0; dy = 0; }
    const touch = this.hud.touchState ?? {};
    if (onboard && !this._zuCounterplayLatch && (k.has('e') || !!touch.interact) && this._zuPromptAction && this._zuPromptAction !== 'jump') {
      this._zuCounterplayLatch = true;
      this.#requestZuCounterplay(this._zuPromptAction);
    }
    if (!k.has('e') && !touch.interact) this._zuCounterplayLatch = false;
    if (onboard && !this._doorJumpLatch && (k.has(' ') || !!touch.jump)) {
      this._doorJumpLatch = true;
      this.#requestDoorJump();
    }
    if (!k.has(' ') && !touch.jump) this._doorJumpLatch = false;
    // Saltar deitado levanta primeiro (nunca fica preso no chão esperando
    // o botão de postura): a borda do salto põe em pé e o salto sai.
    const jumpHeld = k.has(' ') || !!touch.jump;
    if (jumpHeld && !this._jumpHeld && this.postureButton.posture === 'prone' && !onboard) {
      this.postureButton.set('stand');
      this.hud?.setPostureUI('stand');
    }
    this._jumpHeld = jumpHeld;
    const abilityTouch = !!touch.ability;
    const abilityTouchPressed = abilityTouch && !this.abilityTouchDown;
    this.abilityTouchDown = abilityTouch;
    const input = {
      ...this.input,
      seq: this.sim.tick + 1,
      dx, dy,
      // HUD Packbag: correr saiu da tela de botões — joystick no limite
      // (magnitude > .92) é o sprint touch; nenhum comando some.
      sprint: !trainStunned && !onboard && (k.has('shift') || !!touch.sprint
        || (this.hud.joy?.active && Math.hypot(this.hud.joy.dx, this.hud.joy.dy) > .92)),
      jump: !trainStunned && !onboard && (k.has(' ') || !!touch.jump),
      fire: !trainStunned && !onboard && (this.input.fire || !!touch.fire || !!this.meleeTapPending),
      ads: this.input.ads || !!touch.ads,
      // Postura do botão único (toque/C): agachado ou deitado-rastejando.
      // A bordo/queda a sim ignora prone; o botão continua honesto no HUD.
      ...postureInput(onboard || trainStunned ? 'stand' : this.postureButton.posture),
      reload: !trainStunned && !onboard && (this.input.reload || !!touch.reload),
      interact: !trainStunned && !onboard && (this.input.interact || !!touch.interact),
      medkit: !trainStunned && !onboard && (this.input.medkit || !!touch.medkit),
      eat: !trainStunned && !onboard && (this.input.eat || !!touch.eat),
      drink: !trainStunned && !onboard && (this.input.drink || !!touch.drink),
      throw: !trainStunned && !onboard && (this.input.throw || !!touch.throw),
      gloo: !trainStunned && !onboard && (this.input.gloo || !!touch.gloo),
      ability: !trainStunned && !onboard && (this.abilityPending || abilityTouchPressed), // Fase 8 — online autoritativa
      slot: this.pendingSlot ?? 0,
      equip: this.pendingEquip ?? null,
      useItem: this.pendingUseItem ?? null,
    };
    // consome one-shots
    this.input.reload = false; this.input.interact = false; this.input.medkit = false;
    this.input.eat = false; this.input.drink = false;
    this.input.throw = false; this.input.gloo = false;
    this.abilityPending = false;
    this.pendingSlot = 0;
    this.pendingEquip = null;
    this.pendingUseItem = null;
    this.meleeTapPending = false;
    return input;
  }

  handleEvents() {
    const p = this.sim.player;
    for (const e of this.sim.consumeEvents()) {
      switch (e.type) {
        case 'shot': {
          const dist = e.owner === 'player' ? 0 : Math.hypot(e.x - p.x, e.z - p.z);
          // Combate: direção do tiro (pan estéreo pela posição relativa ao
          // yaw do jogador) — ouve-se DE ONDE veio, além do volume/distância.
          let pan = 0;
          if (e.owner !== 'player' && dist > 0.01) {
            const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); // direita do jogador
            pan = Math.max(-1, Math.min(1, ((e.x - p.x) * rx + (e.z - p.z) * rz) / dist));
          }
          // Fase 31 — Silenciador: sem clarão de boca + áudio "thump" abafado
          // DEDICADO (antes: hack de distância reusando shot() cru)
          if (e.silenced) this.audio.shotSilenced(e.weapon, dist, pan);
          else {
            this.effects.muzzleFlash(new THREE.Vector3(e.x, e.y, e.z));
            this.audio.shot(e.weapon, dist, pan);
          }
          if (e.owner === 'player') { this.camKick = Math.min(0.03, this.camKick + (e.silenced ? 0.007 : 0.011)); this.haptics.shot(); }
          // fauna visual espanta com o tiro (a sim já cuida dos de caça)
          (this._faunaStimuli ??= []).push({
            kind: 'shot', x: e.x, z: e.z, silenced: !!e.silenced,
            radius: e.silenced ? 30 : 95, strength: .9, at: performance.now() / 1000,
          });
          break;
        }
        case 'hit': {
          if (e.victim === 'player') {
            this.effects.hitFlesh(new THREE.Vector3(e.x, e.y, e.z));
            this.audio.hurt();
            this.haptics.hurt(); // recebeu tiro: celular treme
            this.hud.damageFlash = .4;
            this.#registerHit(e.victim, e); // Fase 10 — corpo também reage
          } else if (e.kind === 'explosion') {
            // Fase 27 — granada: SÓ o número (FX/áudio da explosão já cobrem o
            // impacto — sem hitmarker/flesh duplicado); resta no acerto próprio
            if (e.owner === 'player') this.damageNumbers?.spawn({ x: e.x, y: e.y, z: e.z, damage: e.damage, victim: e.victim });
          } else if (e.owner === undefined || e.owner === 'player') {
            // hitmarker/número apenas para acertos próprios (Fase 27: o sim
            // envia owner — bot×bot deixa de vazar no marker)
            this.effects.hitFlesh(new THREE.Vector3(e.x, e.y, e.z));
            this.audio.hit(e.head);
            this.hud.hitmarker(e.head);
            this.damageNumbers?.spawn({ x: e.x, y: e.y, z: e.z, damage: e.damage, head: e.head, victim: e.victim });
          }
          // Fase 10 — TODO alvo de carne reage ao impacto (bots/remotos incluídos)
          if (e.victim !== 'player') this.#registerHit(e.victim, e);
          break;
        }
        case 'impact': {
          this.effects.impact(new THREE.Vector3(e.x, e.y, e.z), e.kind);
          // Fase 5 — orifício persistente em superfícies sólidas (porta entra na Fase 25)
          if (e.kind === 'wall' || e.kind === 'gloo' || e.kind === 'door') this.effects.bulletHole(new THREE.Vector3(e.x, e.y, e.z));
          break;
        }
        case 'meleeSwing': {
          // Faca/Kravmaga: golpe visível (arco do braço/arma) + som +
          // háptico, mesmo no vazio — sem feedback, não lê no G100.
          if (e.owner === 'player') {
            this.meleeSwingT = 0.3;
            this.meleeSwingWeapon = e.weapon;
            this.audio?.fragThrow?.();
            this.haptics?.shot?.();
            this.camKick = Math.min(1, (this.camKick ?? 0) + 0.18);
          }
          break;
        }
        case 'melee': {
          // Fase 28 — feedback corpo-a-corpo completo no acerto PRÓPRIO: número
          // flutuante + hitmarker + puff de carne, a MESMA gramática do hit de
          // bala (o evento só chega ao atacante no online; offline o owner filtra).
          if (e.owner === 'player') {
            this.effects.hitFlesh(new THREE.Vector3(e.x, e.y, e.z));
            this.audio.hit(false);
            this.hud.hitmarker(false);
            this.damageNumbers?.spawn({ x: e.x, y: e.y, z: e.z, damage: e.damage, head: false, victim: e.victim });
          }
          break;
        }
        case 'kill':
          this.hud.killfeed('VOCÊ', e.target, e.head, true);
          this.hud.feed('ABATE', `${e.target} neutralizado.${e.finish ? ' (finalização)' : ''} +${e.xp} XP / +${e.krc} KRC.`, 'good');
          this.audio?.killConfirm?.(e.head); // Fase 18 — confirmação sonora de abate
          break;
        case 'knock':
          this.hud.feed('ABATE', `${e.target} nocauteado — finalize ou aguarde o sangramento. +${e.xp} XP.`, 'good');
          this.audio?.knockTick?.(); // Fase 18 — tick de nocaute
          this.damageNumbers?.popupKnock(); // Fase 27 — online: mesmo popup (knock chega no batch do hit)
          break;
        case 'botKnocked':
          this.hud.feed('ABATE', `${e.target} nocauteado — finalize ou aguarde o sangramento. +${e.xp} XP.`, 'good');
          this.audio?.knockTick?.(); // Fase 18 — tick de nocaute
          this.damageNumbers?.popupKnock(); // Fase 27 — popup NOCAUTE onde o hit letal pousou
          break;
        case 'botKnockFeed':
          // Wart B — em squad, a fonte letal chega em e.by (nome do autor,
          // 'VOCÊ' para o jogador; null quando é o mundo): o feed registra
          // QUEM derrubou (a fonte real, não "RING" quando não foi o anel).
          // Hotfix spawn/altímetro — o autor vinha como id e era comparado
          // com 'player' (nunca batia), então TODA queda virava "RING".
          this.hud.killfeed(e.by ?? (e.kind === 'quantum' ? 'ANOMALIA' : 'RING'), e.target, false, e.by === 'VOCÊ');
          break;
        case 'revived': {
          const selfTarget = e.isSelf || e.target === 'player' || e.target === p.id;
          const message = e.isSelf
            ? 'Você se recuperou usando um medkit.'
            : `${e.by} ${e.item === 'medkit' ? 'prestou primeiros socorros a' : 'reviveu'} ${selfTarget ? 'você' : e.targetName}.${selfTarget ? ' De volta ao combate!' : ''}`;
          this.hud.feed(e.item === 'medkit' ? 'PRIMEIROS SOCORROS' : 'SQUAD', message, 'good');
          this.audio?.pickup?.();
          break;
        }
        case 'knocked': {
          const attacker = this.#killerName(e?.by);
          this.hud.feed('ZU', `NOCAUTEADO${attacker ? ` por ${attacker}` : ''}: até 7 s para usar H/✚ em si ou receber primeiros socorros; E canaliza o revive de um aliado. Rasteje para cobertura.`, 'bad');
          this.audio?.heartbeat?.();
          this.hud.damageFlash = .6;
          break;
        }
        case 'killfeed':
          this.hud.killfeed(e.killer, e.victim, !!e.head, false, !!e.knock);
          break;
        case 'botKill':
          // Wart B — a fonte letal chega em e.kind: morte pela ANOMALIA Khaaos
          // (quantum, sim3d #drainQuantumShield) não é "RING" — o HUD nomeia a
          // fonte real (mesmo rótulo do servidor: shared/worldKillers.ts).
          // Hotfix spawn/altímetro — e.by (nome do autor, ou null quando é
          // o mundo) existia na sim mas não chegava aqui: abate bot-vs-bot
          // era rotulado "RING" e o feed lia 13→1 em 30 s "pelo ring".
          // (O ternário abaixo é pinado pelo teste world-killer-parity.)
          this.hud.killfeed(e.by ?? (e.kind === 'quantum' ? 'ANOMALIA' : 'RING'), e.target, false, false);
          break;
        case 'matchStart':
          this._landingYawApplied = false; // BUG 2 — nova partida, novo snap de olhar no pouso
          this.marshalVoice.reset(); // nova partida: o Marechal ordena de novo
          this.hud.feed('ZU', `Partida iniciada. Seed ${e.seed}. Bots no ring: ${e.bots}.`, 'warn');
          // Fase 12 — remotos entram na partida AQUI (modal ZU fecha, trem
          // sincronizado pelo startedAt do servidor). O iniciador local já
          // fechou o ZU — hook é no-op para ele exceto pelo sync do trem.
          this.onMatchStartEvent?.(e);
          break;
        // Task 53/68 — protocolo do trem: chegada escalonada dos vagões e
        // desbloqueio de combate (offline emite da sim; online chega pelos
        // eventos da sala autoritativa). Comboio: o MESMO evento, com o
        // vocabulário do caminhão (o índice `wagon` é o do veículo).
        case 'wagonArrived':
          // BUG 2 — desembarque na estação: olhar vira PARA O CENTRO (1× por
          // partida; se o jogador já saltou, o zuEarlyJump/doorJump já aplicou).
          if (!this._landingYawApplied && this.sim.player && !this.sim.player.trainOnboard && e.wagon === (this.sim.player.wagon ?? 0)) {
            this.input.yaw = faceCenterYaw(this.sim.player.x, this.sim.player.z);
            this.input.pitch = 0; // pitch da viagem não vaza para o pouso
            this._landingYawApplied = true;
          }
          if (!this.sim.player?.trainOnboard && e.wagon === (this.sim.player?.wagon ?? 0)) this.#marshalGo(); // desembarcou na parada do seu vagão/caminhão
          this.hud.feed('ZU', this.#isConvoyMode()
            ? `Caminhão ${Number(e.wagon ?? 0) + 1} parou — ${e.disembarked ?? 0} operativo(s) desembarcaram (escudo de pouso: ${e.graceS ?? 15}s).`
            : this._stationStart
              ? `Desembarque na estação — ${e.disembarked ?? 0} operativo(s) na plataforma (escudo de pouso: ${e.graceS ?? 15}s).`
              : `Vagão ${Number(e.wagon ?? 0) + 1} parou na estação — ${e.disembarked ?? 0} operativo(s) desembarcaram (escudo de pouso: ${e.graceS ?? 15}s).`, 'warn');
          break;
        case 'zuEarlyJump':
          // BUG 2 — salto controlado (caminho online: o servidor emite o
          // evento; offline o #requestDoorJump já aplicou o snap direto).
          if (!this._landingYawApplied && (e.id === undefined || e.id === 'player')) {
            this.input.yaw = faceCenterYaw(p.x, p.z);
            this.input.pitch = 0; // pitch da viagem não vaza para o pouso
            this._landingYawApplied = true;
          }
          this.hud.feed('ZU', 'Desembarque pela porta — escudo de 15 s.', 'warn');
          if (e.id === undefined || e.id === 'player') this.#marshalGo(); // salto online: ordem do Marechal
          // Música por mundo (KTD): saltou do trem — a faixa do mundo assume.
          // Só o salto do PRÓPRIO jogador troca a faixa: online, o salto de
          // outro operativo não pode tirar quem ainda está a bordo da faixa
          // do Zu (auditoria playlist 2026-12-18).
          if (e.id === undefined || e.id === 'player') this.audio.playMusic(musicSlotForWorld(this.scenario?.id));
          break;
        case 'trainArrived':
          if (!this.sim.player?.trainOnboard) this.#marshalGo(); // desembarque concluído (fallback 1×)
          this.hud.feed('ZU', this.#isConvoyMode()
            ? `ÚLTIMO CAMINHÃO parado — desembarque concluído. Combate liberado em ${e.graceS ?? 15}s (grace global).`
            : `ÚLTIMO VAGÃO na estação — desembarque concluído. Combate liberado em ${e.graceS ?? 15}s (grace global).`, 'warn');
          this.hud.setMatchStatus(`GRACE ZU // COMBATE EM ${e.graceS ?? 15}s`);
          break;
        case 'combatUnlocked':
          this.hud.feed('ZU', this.#isConvoyMode() ? 'COMBATE LIVRE — protocolo oficial do comboio cumprido.' : 'COMBATE LIVRE — protocolo oficial do trem cumprido.', 'good');
          this.hud.setMatchStatus('COMBATE LIVRE // RING');
          break;
        case 'botDoorJump':
          this.hud.feed('ZU', this.#isConvoyMode()
            ? `Operativo do caminhão ${Number(e.wagon ?? 0) + 1} desembarcou pela traseira.`
            : `Operativo do vagão ${Number(e.wagon ?? 0) + 1} desembarcou pela porta.`, '');
          break;
        // F68 — vagão de armamentos DESPERTA na chegada: loot REAL do resgate
        // disponível na faixa de descarga da plataforma.
        case 'zuArmoryOpen':
          this.hud.feed('ZU', `VAGÃO DE ARMAMENTOS ABERTO — ${e.crates ?? 6} caixotes com loot REAL na plataforma do resgate (fechos ciano).`, 'good');
          break;
        // Fase 9a — EVENTO ALEATÓRIO DO ZU por ring (sorteio determinístico
        // da seed): aviso 1,2 s antes + disparo — luz/fumaça/fogo no
        // interior, dano leve (≤10 VL) só a bordo. Rotulado ZU (nunca RING):
        // não é dano de anel. Offline emite da sim; online chega pelos
        // eventos da sala autoritativa quando o servidor adotar o sorteio.
        case 'zuCounterplay':
          if (e.id === undefined || e.id === 'player') this._zuCounterplayDone = e.action;
          break;
        case 'zuEventWarn':
          this.hud.feed('ZU', `ALERTA ZU — ${e.label ?? 'INCIDENTE A BORDO'} em instantes: ${e.text ?? 'segure-se.'}`, 'warn');
          this.hud.setMatchStatus(`ALERTA ZU // ${e.label ?? 'INCIDENTE'}`);
          break;
        case 'zuEvent':
          this.hud.feed('ZU', `${e.label ?? 'EVENTO ZU'} — ${e.text ?? ''} Dano leve a bordo (max 10 VL). ${this.#isConvoyMode() ? 'Salte pela lateral para escapar.' : 'Salte pela porta para escapar.'}`, 'bad');
          this.hud.setMatchStatus(`EVENTO ZU // ${e.label ?? ''}`);
          break;
        case 'ringOutside':
          // Hotfix spawn/altímetro — diagnóstico do "nasce fora da zona
          // segura": registra no console a pose real do primeiro dano de
          // anel (o reteste ao vivo precisa dele para fechar o diagnóstico).
          console.warn('[Khaaos] ringOutside', e);
          break;
        case 'hurt':
          if (e.kind === 'ring') {
            if (!this._ringWarned || performance.now() - this._ringWarned > 4000) {
              this._ringWarned = performance.now();
              this.hud.feed('ANEL', 'Você está fora da zona segura.', 'bad');
              this.audio.ringWarn();
            }
            // Fase 10 — queimadura do Ring provoca flinch genérico sutil
            if (p.alive && !p.knocked) this.hitFX.set('player', { angle: 0, power: .3, age: 0 });
          }
          break;
        case 'pulse': {
          // Fase 42 — README (Mundos W1–W4): o anel FECHA sobre o setor canônico
          // do mundo — a leitura nomeia o destino (Templo/Vila Sombria/Prisão/Parque).
          // Fase 61 — a fase oficial do mundo é nomeada (cânon safeZone.js).
          // Task 67 — a paisagem sonora segue a fase: pássaros esvaziam, pressão
          // do anel cresce, mar de Arukheea engrossa para o tsunami (cânon).
          this.audio.setZonePhase?.((e.pulse ?? 1) - 1, e.phaseName);
          // Música por mundo (KTD): o último pulso (5/5 — Colapso ZU) troca
          // p/ a faixa do ring final; os pulsos 1–4 mantêm a do mundo.
          if ((e.pulse ?? 1) >= 5) this.audio.playMusic('final');
          const fase = e.phaseName ? ` Fase oficial: ${e.phaseName}.` : '';
          const destino = e.finalName ? ` O anel fecha em direção ao ${e.finalName}.` : '';
          this.hud.feed('PULSO', `Anel recalibrado. Setor seguro: ${Math.round(e.target)}m.${fase}${destino}`, 'warn');
          this.audio.ringWarn();
          break;
        }
        case 'ringDamage':
          if (!this._ringWarned || performance.now() - this._ringWarned > 4000) {
            this._ringWarned = performance.now();
            this.hud.feed('ANEL', 'Você está fora da zona segura.', 'bad');
            this.audio.ringWarn();
          }
          break;
        case 'loot':
          this.persistLootState(); // pilhou = continua seu até o GAME OVER
          this.audio.pickup();
          // Fase 30 — anexo avulso tem leitura própria (peça técnica)
          if (e.kind === 'attachment') {
            this.hud.feed('ANEXO', `${e.item} — socket livre da AR-47 preenchido (${e.installed ?? 0}/4${e.pocket ? ` · bolso ×${e.pocket}` : ''}).`, 'good');
          } else {
            this.hud.feed('LOOT', `${e.item}${e.attachments?.length ? ` · ${e.attachments.length} anexo(s)` : ''} adicionado à Packbag.`);
          }
          break;
        case 'gear': {
          this.persistLootState();
          // Fase 28 — equipamento vira SILHUETA: aplica o nível novo no
          // operativo (jogador ou bot dono do evento via nome do gear).
          this.hud.feed('EQUIPAR', `${e.name ?? 'Equipamento'} equipado.`, 'good');
          this.audio.pickup();
          this.applyGearVisuals();
          break;
        }
        case 'deathBox':
          // Fase 28 — farol de espólio: caixa entra via syncLoot (item real);
          // aqui só o toast tático.
          this.hud.feed('ESPÓLIO', `${e.victim ?? 'Operativo'} abatido — caixa marcada no local.`, 'warn');
          break;
        case 'supplyDrop':
          this.hud.feed('LOGÍSTICA', `Airdrop lançado — caixa blindada a ${Math.round(Math.hypot(e.x - p.x, e.z - p.z))}m. AR-47 lendário a bordo.`, 'warn');
          this.audio.ringWarn(); // alarme tático (mesma família de avisos do Ring)
          this.shake = Math.max(this.shake, .08);
          break;
        case 'extractStarted':
          this.hud.feed('ZEX', `Canalização iniciada — permaneça imóvel e evite dano por ${ZEX_CHANNEL_SECONDS} s.`, 'warn');
          break;
        case 'extractCancelled':
          this.hud.feed('ZEX', 'Canalização interrompida. O terminal continua disponível.', 'bad');
          break;
        case 'extractUnavailable':
          this.hud.feed('ZEX', 'Terminal ocupado por outro operativo.', 'warn');
          break;
        case 'extract':
          this.hud.feed('ZEX', `Extração confirmada. Terminal ${e.count}/3. +${EXTRACT_XP} XP.`, 'good');
          break;
        case 'mythic': {
          // Fase 30/32 — evolução da skin mítica (4 estágios; nome/aura por arma)
          const mDef = MYTHIC_SKINS[e.weapon] ?? MYTHIC_SKIN;
          this.hud.feed('MÍTICA', `${mDef.name} evoluiu — ESTÁGIO ${e.stage}: ${e.name}.`, 'good');
          this.audio?.killConfirm?.(true);
          this.shake = Math.max(this.shake, .05);
          break;
        }
        case 'reload': this.audio.reload(); break;
        case 'reloaded': break;
        case 'weaponSwitch':
          const names = { faca: 'Faca Nível 1', kravmaga: 'Kravmaga — habilidade nata', g19: 'Pistola 9MM', m4: 'Rifle de Assalto', shotgun: 'Escopeta de Trincheira' };
          this.hud?.feed('ARMA', `${names[e.weapon] || 'Arma'} equipada`, 'good');
          this.audio?.ui?.();
          break;
        case 'equipRejected':
          this.hud?.feed('ARMA', 'A sala recusou essa arma do loadout.', 'bad');
          break;
        case 'medkit': this.hud.feed('OFICINA', 'Kit médico aplicado. +30 VL.', 'good'); break;
        case 'eat': this.hud.feed('VITALIDADE', `Alimento consumido. Fome ${Math.round(e.hunger)} · ${e.food} restante(s).`, 'good'); break;
        case 'drink': this.hud.feed('VITALIDADE', `Água bebida. Sede ${Math.round(e.thirst)} · ${e.water} restante(s).`, 'good'); break;
        case 'hunger': this.hud.feed('VITALIDADE', e.label || 'Fome', e.tier === 'starve' || e.tier === 'weak' ? 'bad' : 'warn'); break;
        case 'thirst': this.hud.feed('VITALIDADE', e.label || 'Sede', e.tier === 'dehydrate' || e.tier === 'weak' ? 'bad' : 'warn'); break;
        case 'animalKill': this.hud.feed('CAÇA', `${e.label || e.species} abatido · +${e.food} comida no chão.`, 'good'); break;
        case 'predatorFear': this.hud.feed('AMEAÇA', e.species === 'croc' ? 'Jacaré à espreita!' : 'Predador próximo!', 'bad'); break;
        case 'predatorTelegraph': this.hud.feed('AMEAÇA', e.species === 'croc' ? 'O jacaré está te cercando…' : 'Um predador está te cercando…', 'warn'); break;
        case 'faunaSignal': {
          // dedo-duro denunciou: o bairro sabe onde você está
          const label = { rat: 'Ratos dedo-duro', locust: 'Gafanhotos', mosquito: 'Mosquitos', seagull: 'Gaivotas', dog: 'O cão' }[e.species] ?? 'A fauna';
          // online: denunciado posso ser eu (aviso) ou um rival próximo (intel)
          this.hud.feed('DEDO-DURO', e.denouncedSelf === false
            ? `${label} denunciaram um operativo próximo!`
            : `${label} denunciaram sua posição!`, 'warn');
          break;
        }
        case 'swarmShrink': break;
        case 'ability': {
          // Fase 8 — online: distingue o próprio disparo da habilidade de outro operativo
          const prefix = (!e.isSelf && e.by) ? `${e.by} · ` : '';
          let message = `${e.name}: ${e.description}`;
          if (e.effect === 'heal') message = `${e.name}: +${Math.round(e.healed)} VL.`;
          else if (e.effect === 'recon') message = `${e.name}: ${e.targets} contato(s) marcado(s) no minimapa por 3 s.`;
          else if (e.effect === 'fieldScan') message = `${e.name}: pulso de ${Math.round(e.radius ?? 20)} m — ${e.targets} rival(s) atrás de cobertura com silhueta laranja por 4 s.`;
          else if (e.effect === 'stun') message = `${e.name}: ${e.targets} bot(s) interrompido(s) sem dano.`;
          else if (e.effect === 'ringRead') message = `${e.name}: próximo pulso em ${e.nextPulseSeconds.toFixed(1)} s.`;
          else if (e.effect === 'ringForecast') message = `${e.name}: próximo pulso em ${e.nextPulseSeconds.toFixed(1)} s; raio-alvo ${Math.round(e.targetRadius)} m.`;
          else if (e.effect === 'terminalScan') message = e.terminalLabel
            ? `${e.name}: ${e.terminalLabel} a ${e.terminalDistance} m; marcado no minimapa por 4 s.`
            : `${e.name}: nenhum terminal ZEX ativo disponível.`;
          this.hud.feed('HABILIDADE', `${prefix}${message}`, e.isSelf === false ? 'warn' : 'good');
          // Fase 9 — VFX/SFX sincronizados: aura no caster + assinatura sonora
          if (e.x !== undefined) {
            const pos = new THREE.Vector3(e.x, (e.y ?? 0) + 1.1, e.z);
            this.effects.abilityAura(pos, e.effect, e.radius ?? 18);
            const p = this.sim.player;
            this.audio.ability(e.effect, e.isSelf ? 0 : Math.hypot(e.x - p.x, e.z - p.z));
          }
          break;
        }
        case 'abilityUnavailable':
          this.hud.feed('HABILIDADE', 'Vida cheia: Coágulo de Campo não consumiu recarga.', 'warn');
          break;
        // ---------- Fase 10 — Oficiais de Classe Especial no Ring (POJ 7º/9º) ----------
        case 'officers_deployed':
          this.hud.feed('POJ', `${e.count} OFICIAIS DE CLASSE ESPECIAL entraram no Ring (artigo ${e.article ?? '—'}): ${(e.names ?? []).join(', ')}.`, 'warn');
          this.audio?.ringWarn?.();
          break;
        case 'officers_departed':
          this.hud.feed('POJ', 'Oficiais de Classe Especial se retiraram do Ring — duração autorizada encerrada.', 'warn');
          break;
        case 'operative_error': // Fase 11 — insígnia OCE recusada pelo regramento
          this.hud.feed('POJ', e.reason === 'oficiais_fora_da_janela'
            ? `Insígnia OCE recusada: ${e.detail ?? 'oficiais fora da janela do 7º/9º artigo'}.`
            : e.reason === 'insignia_ocupada'
              ? 'Insígnia OCE já reivindicada por outro operativo nesta partida.'
              : `Identidade recusada: ${e.reason ?? 'desconhecida'}.`, 'bad');
          break;
        case 'patente': // Fase 11 — patente do perfil confirmada pelo servidor
          this.hud.feed('POJ', `Patente confirmada no nametag: ${e.patente}.`, 'good');
          break;
        case 'court_verdict': { // Fase 12 — veredito da Corte Marcial ao vivo
          // Fase 13 — cache p/ ata do eliminado: enriquece o replay com o ΔKRC
          // entregue ao vivo mesmo quando o docket do servidor ainda não o tem.
          (this.courtVerdictEvents ??= {})[e.caseId] = e;
          const rotulo = { afastamento: 'AFASTAMENTO DESONROSO', reducao_patente: 'REDUÇÃO DE PATENTE',
            honras_de_guerra: 'HONRAS DE GUERRA', absolvicao: 'ABSOLVIÇÃO' }[e.veredito] ?? String(e.veredito ?? '').toUpperCase();
          const krcTxt = e.krcApplied
            ? `${e.krcDelta >= 0 ? '+' : ''}${e.krcDelta} KRC${e.krcBalance != null ? ` (saldo ${e.krcBalance})` : ''}`
            : 'sem efeito em KRC';
          this.hud.feed('CORTE MARCIAL', `Caso ${e.caseId}: ${rotulo} — registro ${e.registro ?? '—'}, ${krcTxt}.`, e.krcDelta >= 0 ? 'good' : 'bad');
          if (e.patente) this.hud.feed('POJ', `Registro militar atualizado: patente ${e.patente}.`, 'warn');
          this.audio?.ui?.();
          break;
        }
        case 'empty': this.hud.feed('ARSENAL', 'Pente vazio — recarregue [R].', 'bad'); break;
        // ---------- Fase 17/18 — sobrevivências do mundo (FX + áudio imersivo) ----------
        case 'tsunamiStart':
          this.survivalFX?.handleEvent(e);
          this.shake = Math.max(this.shake, .22);
          this.audio?.survival?.('tsunami', true);
          this.audio?.hazardStinger?.('tsunami');
          this.hud.feed('SOBREVIVÊNCIA', `TSUNAMI: nível do mar subindo até ${Math.round(e.submergeBelowY ?? 90)}m — busque terreno ALTO (${Math.round(e.durationSeconds ?? 40)}s).`, 'bad');
          break;
        case 'tsunamiEnd':
          this.survivalFX?.handleEvent(e);
          this.audio?.survival?.('tsunami', false);
          this.hud.feed('SOBREVIVÊNCIA', 'Nível do mar recuando. Área baixa liberada.', 'good');
          break;
        case 'sporeFogStart': // Fase 42 — W2 "Emboscada Verde" (README)
          this.survivalFX?.handleEvent(e);
          this.shake = Math.max(this.shake, .18);
          this.audio?.survival?.('spore', true);
          this.audio?.hazardStinger?.('spore');
          this.hud.feed('SOBREVIVÊNCIA', `EMBOSCADA VERDE: neblina com esporos tóxicos sobe até ${Math.round(e.sporeTopY ?? 90)}m — não fique no terreno baixo (${Math.round(e.durationSeconds ?? 45)}s).`, 'bad');
          break;
        case 'sporeFogEnd':
          this.survivalFX?.handleEvent(e);
          this.audio?.survival?.('spore', false);
          this.hud.feed('SOBREVIVÊNCIA', 'A neblina de esporos se dissipa. Terreno baixo liberado.', 'good');
          break;
        case 'toxicSmokeStart': // Fase 42 — W3 "Assassino Silencioso" (README)
          this.survivalFX?.handleEvent(e);
          this.shake = Math.max(this.shake, .22);
          this.audio?.survival?.('smoke', true);
          this.audio?.hazardStinger?.('smoke');
          this.hud.feed('SOBREVIVÊNCIA', `ASSASSINO SILENCIOSO: fumaça tóxica inunda o terreno baixo até ${Math.round(e.smokeTopY ?? 180)}m — suba ou pereça (${Math.round(e.durationSeconds ?? 35)}s).`, 'bad');
          break;
        case 'toxicSmokeEnd':
          this.survivalFX?.handleEvent(e);
          this.audio?.survival?.('smoke', false);
          this.hud.feed('SOBREVIVÊNCIA', 'A fumaça tóxica se assenta. Área baixa liberada.', 'good');
          break;
        case 'gravityAnomalyStart': // Fase 42 — Pulso Khaaos do CIGKV (README, Protocolo CIGKV)
          this.survivalFX?.handleEvent(e);
          this.audio?.survival?.('gravity', true);
          this.audio?.hazardStinger?.('gravity');
          // Fase 2.3 — o aviso antigo dizia "pilões" sem dizer ONDE: o jogador
          // morria aos ~2 min sem saber que tinha de correr para um pilão
          // (reprodução: CIGKV-3D-01 parado, nocaute aos 130 s, morte aos
          // 137 s — sem dano de anel). O aviso agora nomeia o abrigo: os 4
          // pilões das âncoras (NEXUS no centro, NORTE/LESTE/OESTE a 95 m).
          this.hud.feed('SOBREVIVÊNCIA', `PULSO KHAAOS: gravidade ${e.gravityScale ?? .35}× — ABRIGUE-SE num pilão (NEXUS no centro, NORTE/LESTE/OESTE): fora deles o pulso drena 12/s por ${Math.round(e.durationSeconds ?? 30)}s.`, 'bad');
          break;
        case 'gravityAnomalyEnd':
          this.survivalFX?.handleEvent(e);
          this.audio?.survival?.('gravity', false);
          this.hud.feed('SOBREVIVÊNCIA', 'Pulso Khaaos dissipado. Gravidade restaurada.', 'good');
          break;
        case 'acidRain': {
          // FX/som do pulso só p/ quem está na área de risco (fora da Safe
          // Zone) — dentro do círculo não chove (veredito Lucas 2026-12-14).
          const pl = this.sim?.player, rg = this.sim?.ring;
          const exposed = pl && rg && Math.hypot(pl.x - rg.x, pl.z - rg.z) > rg.radius;
          if (!exposed) break;
          this.survivalFX?.handleEvent(e);
          this.audio?.survival?.('acid', true, { duration: 2.2 }); // hiss curto por pulso
          if (!this._acidWarned || performance.now() - this._acidWarned > 30000) {
            this._acidWarned = performance.now();
            this.hud.feed('SOBREVIVÊNCIA', 'Chuva ácida na área de risco — volte para a Safe Zone.', 'warn');
          }
          break;
        }
        // ---------- Fase 4 — infiltração aérea + arremessáveis ----------
        case 'airdrop':
          this.hud.feed('ZU', `Infiltração aérea confirmada. Altitude ${Math.round(e.altitude)}m — paraquedas abre a 45m.`, 'warn');
          break;
        case 'land':
          this.audio.land();
          this.shake = Math.max(this.shake, .12);
          this.hud.feed('ZU', 'Aterrissagem confirmada. Ring em operação.', 'good');
          break;
        case 'frag':
          if (e.owner === 'player') this.audio.fragThrow();
          else this.audio.fragThrow();
          break;
        case 'packbagUse': {
          this.persistLootState(); // consumo/escolha também persiste
          // Online: a sala confirma seleção/uso do cantil/ração (offline o
          // feedback já saiu no toque, em usePackbagItem — sem duplicar).
          if (this.sim.online && e.selected && (e.item === 'agua' || e.item === 'racao')) {
            const name = e.item === 'agua' ? 'Cantil (Água)' : 'Ração de Campanha';
            this.hud.feed('PACKBAG', `${name} selecionado${e.full ? ' — já cheio' : e.restored ? ` (+${Math.round(e.restored)})` : ''}`, 'good');
            this.hud.renderPackbagQg?.();
          }
          break;
        }
        case 'minePlaced':
          if (this.sim.online && e.owner === 'player') {
            this.hud.feed('PACKBAG', `Mina Terrestre armada no chão à frente — restam ${e.left ?? 0}`, 'good');
          }
          break;
        case 'explosion': {
          if (e.kind === 'mina' && e.owner === 'player') this.hud.feed('PACKBAG', 'Sua Mina Terrestre detonou!', 'warn');
          const dist = Math.hypot(e.x - p.x, e.z - p.z);
          this.effects.explosion(new THREE.Vector3(e.x, e.y, e.z));
          this.audio.explosion(dist);
          this.shake = Math.max(this.shake, Math.max(0, .3 - dist * .004));
          // Fase 21 — marca de explosão no chão (mesma infra de decals):
          // explosão alta deixa marca mais fraca (blast dissipa no ar).
          const yBlast = Number.isFinite(e.y) ? e.y : 0;
          const scorchPower = Math.max(.55, Math.min(1, 1 - yBlast / 9));
          (this._faunaStimuli ??= []).push({
            kind: 'explosion', x: e.x, z: e.z, radius: 150, strength: 1,
            at: performance.now() / 1000,
          });
          this.deathDecals?.spawn({
            kind: 'scorch', x: e.x, z: e.z, power: scorchPower,
            seed: Math.floor(Math.abs(e.x * 73.13 + e.z * 179.71) * 100) % 100000,
          });
          break;
        }
        case 'gloo': {
          if (e.owner !== 'player') this.audio.gloo();
          // Fase 21 — geada na base onde a parede assentou (dono tanto faz:
          // a marca é do mundo, não do jogador)
          this.deathDecals?.spawn({
            kind: 'gloo', x: e.x, z: e.z, yaw: e.rot ?? 0, angle: Math.PI / 2,
            power: .62,
            seed: Math.floor(Math.abs(e.x * 131.7 + e.z * 57.3) * 100) % 100000,
          });
          break;
        }
        case 'glooDown': {
          this.hud.feed('ARSENAL', e.destroyed ? 'Muro de Proteção destruído.' : 'Muro de Proteção desmontado.');
          // Fase 21 — cacos de gelo onde a parede estava (cache de posições;
          // o evento não traz x/z). Só quando DESTRUÍDA: dissolver não raspa o chão.
          const wp = this.wallPositions.get(e.id);
          if (wp && e.destroyed) {
            this.deathDecals?.spawn({
              kind: 'gloo', x: wp.x, z: wp.z, power: .95,
              seed: Math.floor(Math.abs(wp.x * 211.3 + wp.z * 97.9) * 100) % 100000,
            });
          }
          break;
        }
        // Fase 25 — portas: áudio dos toggles (creak) e da destruição (madeira)
        case 'doorToggle': {
          // Fase 25.1/26 — material derivado do kind da estrutura (hangar/depot
          // = metal): o evento carrega o kind, o áudio espera 'metal'/'wood'
          this.audio.door?.(e.open, Math.hypot(e.x - p.x, e.z - p.z), doorMaterialOf(e.kind));
          break;
        }
        case 'doorDown': {
          this.audio.doorDown?.(Math.hypot(e.x - p.x, e.z - p.z), doorMaterialOf(e.kind));
          break;
        }
        // Fase 26 — vidro: estilhaço audível no windowDown + ping no melee
        case 'windowDown': {
          this.audio.windowDown?.(Math.hypot(e.x - p.x, e.z - p.z));
          this.effects.impact(new THREE.Vector3(e.x, (e.y ?? 2) + .3, e.z), 'glass');
          break;
        }
        case 'windowHit': {
          this.effects.impact(new THREE.Vector3(e.x, (e.y ?? 2) + .3, e.z), 'glass');
          break;
        }
        case 'extractionOpen': {
          this.hud.setMatchStatus('EXTRAÇÃO ABERTA');
          this.hud.feed('EXTRAÇÃO', `${e.reason === 'time' ? 'O relógio zerou' : 'Resta um sobrevivente'} — siga para ${e.zone.name} (${e.zone.sector}), marcada com KR no mapa. O drone retira quem chegar ao pátio.`, 'warn');
          break;
        }
        case 'actorExtracting':
          if (e.id === 'player' || e.id === this.sim.player?.id) this.hud.feed('EXTRAÇÃO', 'Drone descendo — fique no pátio!', 'warn');
          break;
        case 'actorExtracted':
          this.hud.feed('EXTRAÇÃO', `${e.name} foi retirado pelo drone.`, 'good');
          break;
        case 'victory': this.persistLootState(); this.#endMatch(true, e); break;
        case 'matchEnd': {
          // Resgatado mantém a pilhagem; morto ou ficou para trás é
          // GAME OVER e a pilhagem se perde (Lucas, 2026-12-29).
          if (e.survived || p.extractedOut) this.persistLootState();
          else this.clearLootStateGameOver();
          this.#endMatch(false, { kills: p.kills, xp: p.xp, krc: p.krc, ...e, killer: this.killer ?? e.killer ?? null });
          break;
        }
        case 'eliminated': this.clearLootStateGameOver(); this.enterSpectate(e); break;
      }
    }
  }

  // ---------- Fase 10 — reação de impacto ----------
  // Converte o ponto de impacto (mundo) em ângulo no espaço LOCAL do modelo
  // desfeito o rotation.y real do grupo (= yaw desde a Task 62): 0 = frente do
  // modelo, +π/2 = lado +x do modelo, π = costas. Registra flinch só para vivos.
  #registerHit(victimId, e) {
    const s = this.sim;
    const actor = victimId === 'player' ? s.player : (s.bots ?? []).find((b) => b.id === victimId);
    if (!actor || !actor.alive) return;
    const dx = e.x - actor.x, dz = e.z - actor.z;
    const th = actor.yaw;
    const cos = Math.cos(th), sin = Math.sin(th);
    const lx = dx * cos - dz * sin;  // mundo → local (inverso de rotation.y)
    const lz = dx * sin + dz * cos;
    this.hitFX.set(victimId, { angle: Math.atan2(lx, -lz), power: e.head ? 1 : .8, age: 0 });
  }

  // snapshot imutável do flinch p/ animateOperative (ou null)
  #hitParam(actorId) {
    const hf = this.hitFX.get(actorId);
    return hf ? { angle: hf.angle, power: hf.power, age: hf.age } : null;
  }

  updateInteractionPrompt() {
    const p = this.sim.player;
    if (!p.alive) { this.hud.prompt(null); this.hud.target(null); return; }
    // Fase 7 — caído: dica de rastejo + estado de revive em andamento
    if (p.knocked) {
      const reviving = (p.reviveProgress ?? 0) > 0;
      this.hud.prompt(reviving ? `REVIVENDO VOCÊ — ${(p.reviveProgress / DBNO.reviveSeconds * 100) | 0}%` : 'NOCAUTADO — rasteje para cobertura e aguarde revive');
      this.hud.target(null);
      return;
    }
    // Fase 7 — reviver companheiro caído do mesmo esquadrão (prioridade sobre loot)
    if (this.sim.squad) {
      const candidates = [this.sim.player, ...(this.sim.bots ?? [])];
      let mate = null, bestD = DBNO.reviveDistance;
      for (const c of candidates) {
        if (c === p || !c.alive || !c.knocked) continue;
        if (p.squad && c.squad !== p.squad) continue;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < bestD) { bestD = d; mate = c; }
      }
      if (mate) {
        const pct = Math.min(100, Math.round(((mate.reviveProgress ?? 0) / DBNO.reviveSeconds) * 100));
        this.hud.prompt(interactPromptText('reviver', `${mate.name} — ${pct}%`, { touch: this.isTouch(), hold: true }));
        this.hud.target(null);
        return;
      }
    }
    if (p.zexChannel) {
      const pct = Math.min(100, Math.round((p.zexChannel.progress ?? 0) * 100));
      this.hud.prompt(`ZEX — canalizando ${pct}% · não se mova`);
      this.hud.target(null);
      return;
    }
    let text = null, textD = Infinity;
    for (const i of this.sim.loot) {
      if (!i.active) continue;
      const d = Math.hypot(i.x - p.x, i.z - p.z);
      if (d < 2.6 && d < textD) { text = interactPromptText('coletar', `${i.name || i.id}${i.rarity ? ' — ' + i.rarity : ''}`, { touch: this.isTouch() }); textD = d; }
    }
    if (!text) {
      for (const t of this.sim.terminals) {
        if (!t.active) continue;
        if (Math.hypot(t.x - p.x, t.z - p.z) < 3.4) {
          text = t.channeling ? `[ZEX] Em uso — ${Math.round((t.channelProgress ?? 0) * 100)}%` : interactPromptText('extrair', `${t.label || 'terminal ZEX'} — ${ZEX_CHANNEL_SECONDS} s`, { touch: this.isTouch(), hold: true });
          break;
        }
      }
    }
    // Fase 25 — porta no alcance (estilo Free Fire): mostra se for o alvo MAIS
    // PRÓXIMO do E (mesma regra do #interact da sim)
    // Fase 26 — BARRA DE HP do alvo quebrável (porta/janela): painel HUD com
    // nome + hp/max enquanto o alvo está no alcance (doors/windows da sim OU
    // do snapshot — mesmo código nos 3 modos). Íntegro some do painel.
    let target = null, doorText = null;
    if (!p.knocked) {
      let door = null, doorD = Infinity;
      for (const d of this.sim.doors ?? []) {
        if (d.destroyed) continue;
        const dd = Math.hypot(d.x - p.x, d.z - p.z);
        if (dd < 2.3 && dd < doorD) { door = d; doorD = dd; }
      }
      if (door && doorD <= textD) {
        doorText = interactPromptText(door.open ? 'fechar porta' : 'abrir porta', '', { touch: this.isTouch() });
        target = { label: doorMaterialOf(door.kind) === 'metal' ? 'PORTA METÁLICA' : 'PORTA', hp: Math.max(0, Math.round(door.hp ?? 0)), max: doorHpFor(door.kind), cls: doorMaterialOf(door.kind) };
      }
      // Fase 26 — janela no alcance (o E não interage com vidro; o painel é
      // informativo: mostra a integridade do vidro que você vai arrebentar)
      let win = null, winD = Infinity;
      for (const w of this.sim.windows ?? []) {
        if (w.destroyed) continue;
        const dd = Math.hypot(w.x - p.x, w.z - p.z);
        if (dd < 2.3 && dd < winD && Math.abs((w.y0 ?? 0) - p.y) < 3.2) { win = w; winD = dd; }
      }
      if (win && (!door || winD < doorD)) {
        target = { label: 'JANELA', hp: Math.max(0, Math.round(win.hp ?? 0)), max: WINDOW.hp, cls: 'glass' };
      }
      // Fase 31 — barra de HP da JANELA AO MIRAR: raio da crosshair (câmera) ×
      // painéis ÍNTEGROS até 45 m — a barra aparece ONDE A MIRA APONTA (leitura
      // Free Fire: mirou no vidro, viu a integridade antes de estilhaçar),
      // espelhando o painel da porta no alcance do E. Sem alvo próximo, o raio
      // decide; vidro destruído não tem barra (não há mais o que quebrar).
      if (!target && this.camera) {
        const dir = this._camDir ?? (this._camDir = new THREE.Vector3());
        this.camera.getWorldDirection(dir);
        const o = this.camera.position;
        const intact = (this.sim.windows ?? []).filter((w) => !w.destroyed);
        const hit = intact.length ? windowPaneOnSegment(o.x, o.y, o.z, o.x + dir.x * 45, o.y + dir.y * 45, o.z + dir.z * 45, intact) : null;
        if (hit) target = { label: 'JANELA', hp: Math.max(0, Math.round(hit.pane.hp ?? 0)), max: WINDOW.hp, cls: 'glass' };
      }
    }
    this.hud.prompt(doorText ?? text); // porta mais próxima manda; senão loot/ZEX (antes o loot nunca aparecia)
    this.hud.target(target);
  }

  // Fase 25/26 — a sincronização visual de portas+janelas é o syncDoors()
  // canônico (acima); o antigo #syncDoorVisuals privado foi ABSORVIDO por ele
  // (antes o online/espectador não animava folhas — só o modo offline).

  // Fase 4 — áudio de queda + deriva das nuvens (chamado pelos dois loops)
  updateDropFX(dt) {
    const p = this.sim.player;
    const dropping = !!p?.dropPhase && p.alive && !this.ended;
    if (dropping) {
      this.audio.wind(true, p.dropPhase === 'sky' ? .34 : .2);
      if (this._wasPhase === 'sky' && p.dropPhase === 'chute') this.audio.chuteOpen();
    } else if (this._wasPhase) {
      this.audio.wind(false);
    }
    this._wasPhase = dropping ? p.dropPhase : null;
    // nuvens: deriva lenta constante
    const clouds = this.scene.userData.clouds;
    if (clouds) clouds.rotation.y += dt * 0.004;
  }

  // ---------- loop ----------
  loop() {
    requestAnimationFrame(this.loop);
    // Fase 2 — o dt da simulação continua clampado em 0,1 s (estabilidade),
    // mas a telemetria/DRS/auto-tier recebem o dt real (splitFrameDt): sem
    // isso o FPS do HUD tinha piso artificial em 10 e o custo real do frame
    // era invisível para o laço de performance.
    const { simDt, perfDt } = splitFrameDt(this.clock.getDelta());
    const dt = simDt;
    this.animT += dt;
    this.framePhases.measure('lod-culling', () => {
      // Task 70 — passe de culling por distância (4 Hz): o perfil mostrou 89% dos
      // meshes além de 80 m mantendo submit a cada frame (cena draw-call bound).
      this._cullT = (this._cullT ?? 0) + dt * 1000; // ms — CULL.passMs é em ms
      if (this._cullT >= CULL.passMs) { this._cullT = 0; this.#cullPass(); }
    });
    this.updatePerf(dt, perfDt); // Fase 35 — DRS + auto-tier + telemetria (laço fechado de performance)

    this.framePhases.start('simulation');
    // passo fixo da simulação
    if (!this.zuOpen && !this.ended) {
      this.accumulator += dt;
      let guard = 0;
      while (this.accumulator >= SIM_DT && guard++ < 5) {
        const input = this.buildSimInput(SIM_DT);
        this.sim.step(input, SIM_DT);
        this.accumulator -= SIM_DT;
      }
      this.handleEvents();
    }
    this.framePhases.end('simulation');
    this.framePhases.start('sync');
    this.updateTrainHud(); // Task 53 — fases do trem + countdown do grace no HUD
    this.syncLoot();
    this.syncDoors(); // Fase 25/26 — folhas de porta + vidro seguem o estado autoritativo
    this.syncEntities(dt);
    this.applyGearVisuals(); // Fase 28 — espelha gear da sim na silhueta (com cachê)
    this.framePhases.end('sync');
    tickMythicWeapons(this.animT); // Fase 30 — pulso emissivo das armas míticas
    this.worldRuntime.tickVegetationWind(this.scene, this.animT); // Fase 31 — vento nas copas/grama
    this.framePhases.measure('lod-culling', () => {
      // Fase 32 — LOD de distância da grama: chunks full/sparse/hidden pela
      // posição da CÂMERA. A cadência de 30 Hz limita scans O(chunks) sem
      // alterar a simulação nem a visibilidade de atores próximos.
      if (this.frameCadence.ready('distance-lod', 33) && this.camera?.position) {
        if (this.scene.userData.grassLOD) this.scene.userData.grassLOD.update(this.camera.position.x, this.camera.position.z);
        // Forge3D barril — LOD por distância do campo instanciado (≤4 draws).
        if (this.scene.userData.barrelLOD) this.scene.userData.barrelLOD.update(this.camera.position.x, this.camera.position.z);
        // Fase 39 — sombras de contato do SCRUB de Barburhen em bandas.
        if (this.scene.userData.scrubBandShadows) this.scene.userData.scrubBandShadows.update(this.camera.position.x, this.camera.position.z);
        // Fase 40 — sombras em banda dos props dos distritos.
        const dressingShadows = this.scene.userData.dressingBandShadows;
        if (dressingShadows?.length) for (const f of dressingShadows) f.update(this.camera.position.x, this.camera.position.z);
      }
    });
    this.framePhases.start('world-animation');
    this.updateRing();
    this.updateSkyPhase(dt); // Fase 8 — céu dinâmico por pulso do Ring
    // Task 67 — ambiência viva. O áudio não é autoritativo e roda a 10 Hz;
    // o payload de animais é reutilizado para evitar arrays temporários/frame.
    if (this.audio?.ambienceTick && this.frameCadence.ready('ambience', 100)) {
      this.framePhases.measure('audio-ambience', () => {
        const pl = this.sim?.player;
        const cam = this.camera?.position;
        const animals = this._ambienceAnimals;
        animals.length = 0;
        for (const animal of this.sim?.gameAnimals ?? []) animals.push(animal);
        for (const b of this.scene?.userData?.fauna?.brains ?? []) animals.push({
          species: b.species, x: b.x, z: b.z, state: b.state,
          alert: b.alert, panic: b.panic, alive: b.alive !== false,
        });
        this.audio.ambienceTick(dt, {
          x: pl?.x ?? cam?.x ?? 0,
          z: pl?.z ?? cam?.z ?? 0,
          rainExposure: this.scene?.userData?.ambientHazards?.rainExposure ?? 0,
          yaw: this.input?.yaw ?? 0,
          districts: this.scene?.userData?.layout?.districts,
          animals,
        });
      });
    }
    // Fase 16 (P1) — marcos de mundo: deriva dos fragmentos, fumaça, fendas
    const marksAnim = this.scene.userData.worldMarks?.animators;
    if (marksAnim) for (const fn of marksAnim) fn(dt, this.animT);
    // Passo 3 — hazards ambientes por mundo (chuva ácida, névoa de esporos,
    // fumaça tóxica, maré): spawns ANTES da integração do pool (o tick do
    // sistema vive nos animators do dressing — mesma ordem dos marcos).
    const hazardAnim = this.scene.userData.ambientHazards?.animators;
    if (hazardAnim) for (const fn of hazardAnim) fn(dt, this.animT);
    // Fase 22 — cenários vivos: bob dos estilhaços, chamas, bandeiras, rotor
    const dressingAnim = this.scene.userData.districtDressing?.animators;
    if (dressingAnim) for (const fn of dressingAnim) fn(dt, this.animT);
    // Task 65 — fauna canônica: patrulha dos jacarés/tubarões, bandas de
    // gaivotas, corrida dos ratos e enxames do dedo-duro (mesma cadência dos
    // animators do dressing/worldmarks)
    const faunaAnim = this.scene.userData.fauna?.animators;
    if (faunaAnim) for (const fn of faunaAnim) fn(dt, this.animT);
    // Flora carnívora (Priadus): tampa do pitcher e mandíbulas do snap-trap
    const carniAnim = this.scene.userData.carniflora?.animators;
    if (carniAnim) for (const fn of carniAnim) fn(dt, this.animT);
    // Fase 23 — interiores: flicker das lâmpadas e telas
    const shaftsAnim = this.scene.userData.lightshafts?.animators; // Fase 24
    if (shaftsAnim) for (const fn of shaftsAnim) fn(dt, this.animT);
    const interiorsAnim = this.scene.userData.interiors?.animators;
    if (interiorsAnim) for (const fn of interiorsAnim) fn(dt, this.animT);
    this.framePhases.end('world-animation');
    this.framePhases.start('actors-fx');
    // Fase 17 — FX das sobrevivências (nível do mar/lava, domos, drizzle)
    this.survivalFX?.update(dt, this.animT);
    this.updateCamera(dt);
    // Lanterna segue o olhar do jogador local (morto/espectador: apaga
    // o feixe sem perder o estado do botão).
    {
      const p = this.sim.player;
      this.flashlight?.update({
        x: p?.x ?? 0, y: p?.y ?? 0, z: p?.z ?? 0,
        yaw: p?.yaw ?? this.input.yaw, pitch: p?.pitch ?? this.input.pitch,
        eyeHeight: p?.prone ? 0.6 : p?.sliding ? 0.92 : (p?.crouching ? 1.15 : 1.62),
        alive: !!p?.alive && !this.spectating && !this.ended,
      });
    }
    this.effects.update(dt);
    this.deathDecals?.update(dt, this.camera.position); // Fase 20 — fade + LOD dos decals pela câmera
    // F39 — números de dano no festival sazonal: as variáveis da temporada
    // (hud.auraCombat — decisão PURA de aura3d) entram no pool ANTES do
    // update; spawn dos eventos do frame seguinte já nasce decorado.
    this.damageNumbers?.setAuraVars?.(this.hud?.auraCombat ?? null);
    // Fase 27 — números de dano: re-projeta âncoras, sobe e some (determinístico)
    this.damageNumbers?.update(dt, { camera: this.camera, width: innerWidth, height: innerHeight });
    this.updateDropFX(dt);
    this.framePhases.end('actors-fx');
    // beacon pulse
    const bl = .5 + Math.sin(performance.now() / 300) * .5;
    for (const b of this.scene.userData.beacons ?? []) b.material.color.setRGB(.9 + bl * .1, .1, .18);
    // rotação lenta do loot
    for (const mesh of this.lootMeshes.values()) {
      mesh.rotation.y += dt * 1.6;
      // Fase 26 — fecho emissivo PULSANTE da caixa de morte (leitura de loot a distância)
      if (mesh.userData?.clasp) mesh.userData.clasp.emissiveIntensity = .7 + Math.sin(performance.now() * .004) * .5;
      // Fase 28 — faróis (caixa de morte/airdrop) pulsam por opacidade
      const beacon = mesh.getObjectByName('beacon') ?? mesh.getObjectByName('flare');
      if (beacon?.material) beacon.material.opacity = .16 + .1 * (.5 + .5 * Math.sin(performance.now() * .0022 + (mesh.userData?.beaconT ?? 0)));
      // Fase 28 — paraquedas do airdrop: encolhe e some após o pouso
      if (mesh.userData?.kind === 'supplyDrop' && mesh.userData.canopy) {
        mesh.userData.canopy.scale.multiplyScalar(Math.max(.965, 1 - dt * .35));
        if (mesh.userData.canopy.scale.x < .02) { mesh.remove(mesh.userData.canopy); mesh.remove(mesh.userData.lines); mesh.userData.canopy = null; }
      }
    }
    // Fase 28 — paraquedas do airdrop descendo (aproximação visual suave)
    for (const sd of this.supplyDropDescent ?? []) {
      if (!sd.mesh.parent) continue;
      sd.h = Math.max(0, sd.h - dt * 9);
      sd.mesh.position.y = sd.h;
      if (sd.h <= 0) { sd.mesh.position.y = 0; sd.done = true; }
    }
    if (this.supplyDropDescent) this.supplyDropDescent = this.supplyDropDescent.filter((s) => !s.done);
    this.framePhases.start('hud-audio');
    // HUD
    if (!this.zuOpen) {
      this.hud.update(dt, this.input);
      this.updateInteractionPrompt();
    }
    this.framePhases.end('hud-audio');
    this.framePhases.measure('render', () => {
      if (this.post) this.post.render(dt);
      else this.renderer.render(this.scene, this.camera);
    });
  }
}

// ---------- bootstrap ----------
// Boot vivo (2026-12-15, "botões estáticos" no G100): seletores e botões
// do modal nascem ANTES da construção pesada do mundo, com um frame p/
// pintar; clique de entrada durante o carregamento enfileira; qualquer
// falha aparece na tela com RECARREGAR — nunca modal morto em silêncio.
const seed = decodeURIComponent(location.hash.slice(1)) || 'CIGKV-3D-01';
const query = new URLSearchParams(location.search);
const online = query.get('online') === '1';
const spectateRoom = query.get('spectate'); // Fase 13/14 — espectador remoto (pipeline /ws/spectator)
const scenarioId = resolveScenario(query.get('scenario') || 'CIGKV').id;
populateBootSelectors({
  scenarios: SCENARIOS,
  operatives: BOOT_OPERATIVE_OPTIONS,
  scenarioId,
  selectedOperativeId: PLAYABLE_OPERATIVE_CATALOG[0].id,
  onScenarioChange: (value) => {
    const url = new URL(location.href);
    url.searchParams.set('scenario', value);
    location.assign(url);
  },
});
setBootStatus({ text: 'Carregando o mundo… seletores e botões já ativos.' });
if (query.has('spectate')) {
  // modo espectador: transmissão atrasada do servidor, sem jogador local
  // (import dinâmico evita ciclo ESM — mesmo padrão do online3d).
  // Fase 14 — presença do parâmetro basta: ?spectate= vazio cai na sala default.
  import('./spectator3d.js')
    .then(({ bootstrapSpectator }) => bootstrapSpectator({ roomId: spectateRoom || 'default', camera: query.get('cam') }))
    .catch((error) => showBootError({ error }));
} else if (online) {
  // modo online: NetClient3D + OnlineGame3D (import dinâmico evita ciclo ESM)
  import('./online3d.js')
    .then(({ bootstrapOnline }) => bootstrapOnline())
    .catch((error) => showBootError({ error }));
} else {
  let queuedEntry = window.__krQueuedEntry ?? null; // clique no shell leve
  const unbindBootEntry = bindBootEntry({ onQueued: (entry) => { queuedEntry = entry; }, isReady: () => Boolean(window.__krReady) });
  // Um frame p/ o modal vivo pintar antes do download/compilação dos recursos
  // do cenário. A entrada continua enfileirada até o mundo estar pronto.
  requestAnimationFrame(async () => {
    try {
      setBootStatus({ text: `Carregando recursos de ${scenarioId}…` });
      const worldRuntime = await loadWorldRuntime(scenarioId);
      const game = new Game3D(seed, { scenarioId, worldRuntime });
      window.KhaaosReplay3D = { export: () => game.sim.exportReplay(), game };
      unbindBootEntry(); // HUD assume os botões — sem duplicar startMatch
      window.__krReady = true;
      window.dispatchEvent(new Event('kr:runtime-ready'));
      if (queuedEntry) game.startMatch(queuedEntry);
    } catch (error) {
      unbindBootEntry();
      showBootError({ error });
    }
  });
}
