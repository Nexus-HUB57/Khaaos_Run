// Khaaos Run — MASCOTES DE GUILDA (cânone Lucas 2026-12-31, GATED).
// =============================================================================
// SSOT pura e headless (zero THREE, zero Math.random, zero dinheiro real):
// a guilda escolhe UM animal de ataque — Pastor Alemão, Águia Americana ou
// Gorila de costas brancas — que acompanha membros aleatoriamente nas
// batalhas de Barburhen a Priadus, protegendo-os de animais, flora
// (inclusive dedos-duros) e mascotes de guildas rivais.
//
// Progressão por CUIDADO coletivo (AH = pontos de cuidado, nunca moeda):
// cada jogador doa 50 AH por vez; a doação renova ao sobreviver a um ring
// e a cada 25 h. Níveis 1–10 nos limiares canônicos de Lucas; poderes
// (agressividade, resistência/defesa, ataque) crescem EXPONENCIALMENTE e o
// perfil visual ganha acessórios/aparência mais poderosa a cada nível.
//
// Nome do mascote: escolhido pelo Alto Líder, decisão podendo nascer no
// chat da guilda. Em Arukheea não há guildas: os mascotes são recolhidos
// pela Embaixadora sob comando do Marechal.
//
// GATED: esta fonte NÃO está ligada à sim/sala/UI vivas. Ligar exige
// veredito de Lucas no G100 (um animal provado primeiro), backend de
// guilda autoritativo para AH/doações e balanceamento anti pay-to-win —
// AH não se compra, só se doa cuidado.

/** Limiares canônicos de AH por nível (Lucas 2026-12-31). */
export const MASCOT_LEVEL_AH = Object.freeze([
  500, 1200, 2200, 3500, 5000, 7000, 10000, 15000, 22000, 35000,
]);

export const MASCOT_DONATION_AH = 50;
export const MASCOT_DONATION_RENEW_MS = 25 * 60 * 60 * 1000;

/** Mundos onde o mascote acompanha a guilda (Barburhen até Priadus). */
export const MASCOT_WORLDS = Object.freeze(['barburhen', 'priadus']);

/**
 * As três espécies canônicas. Base = nível 1; crescimento exponencial por
 * nível aplicado em mascotPowers(). Papel tático distinto por espécie:
 * pastor = terra/guarda próxima, águia = céu/vigia e mergulho,
 * gorila = força/briga corpo a corpo.
 */
// Dano EXATO por ataque ditado por Lucas (2026-12-31 18:36 BRT), em
// vitalidade do alvo. Substitui qualquer ataque derivado: Águia/Gorila
// 2..10,15; Pastor 1..9,12. Movimento também é cânone: águia voa e
// ataca em rasantes, gorila é menos veloz e mais agressivo, pastor é
// veloz e menos agressivo.
export const MASCOT_ATTACK_BY_LEVEL = Object.freeze({
  pastor_alemao: Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 12]),
  aguia_americana: Object.freeze([2, 3, 4, 5, 6, 7, 8, 9, 10, 15]),
  gorila_costas_brancas: Object.freeze([2, 3, 4, 5, 6, 7, 8, 9, 10, 15]),
});

// Identificação de alvos (Lucas 18:41, corrigido 18:43: distância em
// METROS, sem vitalidade; 18:45-18:45: serve p/ atacar E defender o
// tutor — atacar o alvo é defender o tutor e vice-versa).
export const MASCOT_TARGET_RANGE_M_BY_LEVEL = Object.freeze({
  pastor_alemao: Object.freeze([5,10,15,20,25,30,35,40,45,100]),
  aguia_americana: Object.freeze([5,10,15,20,25,30,35,40,45,100]),
  gorila_costas_brancas: Object.freeze([3,5,10,15,20,25,30,35,40,50]),
});
// Defesa (Lucas 18:58): perda de vitalidade do mascote por ataque
// recebido, por arma e nível 1..10. Gorila/Pastor mais resistentes.
export const MASCOT_DEFENSE_LOSS_BY_LEVEL = Object.freeze({
  aguia_americana: Object.freeze({
    '9mm': Object.freeze([15,10,9,8,7,6,5,4,3,2]),
    escopeta: Object.freeze([12,11,10,9,8,7,6,5,4,3]),
    fuzil: Object.freeze([13,12,11,10,9,8,7,6,5,4]),
  }),
  pastor_alemao: Object.freeze({
    '9mm': Object.freeze([12,9,8,7,6,5,4,3,2,1]),
    escopeta: Object.freeze([11,10,9,8,7,6,5,4,3,2]),
    fuzil: Object.freeze([12,11,10,9,8,7,6,5,4,3]),
  }),
  gorila_costas_brancas: Object.freeze({
    '9mm': Object.freeze([12,9,8,7,6,5,4,3,2,1]),
    escopeta: Object.freeze([11,10,9,8,7,6,5,4,3,2]),
    fuzil: Object.freeze([12,11,10,9,8,7,6,5,4,3]),
  }),
});
export function mascotTargetRangeM(speciesId, level){
  const t=MASCOT_TARGET_RANGE_M_BY_LEVEL[speciesId];
  if(!t||!(level>=1)) return null;
  return t[Math.min(level,10)-1];
}
export function mascotDefenseLoss(speciesId, level, weapon){
  const t=MASCOT_DEFENSE_LOSS_BY_LEVEL[speciesId]?.[weapon];
  if(!t||!(level>=1)) return null;
  return t[Math.min(level,10)-1];
}

export const MASCOT_SPECIES = Object.freeze({
  pastor_alemao: Object.freeze({
    id: 'pastor_alemao', label: 'Pastor Alemão', domain: 'terra',
    movement: Object.freeze({ mode: 'corrida', speedClass: 'veloz', attackStyle: 'mordida rápida, menos agressiva' }),
    base: Object.freeze({ aggressiveness: 10, defense: 12 }),
    growth: 1.42,
  }),
  aguia_americana: Object.freeze({
    id: 'aguia_americana', label: 'Águia de Cabeça Branca', domain: 'ceu',
    movement: Object.freeze({ mode: 'voo', speedClass: 'veloz no rasante', attackStyle: 'rasantes com garras' }),
    base: Object.freeze({ aggressiveness: 13, defense: 8 }),
    growth: 1.45,
  }),
  gorila_costas_brancas: Object.freeze({
    id: 'gorila_costas_brancas', label: 'Gorila de Costas Brancas', domain: 'terra',
    movement: Object.freeze({ mode: 'marcha sobre os nós dos dedos', speedClass: 'menos veloz', attackStyle: 'ataques mais agressivos corpo a corpo' }),
    base: Object.freeze({ aggressiveness: 11, defense: 15 }),
    growth: 1.4,
  }),
});

/**
 * Acessórios/aparência por nível: começa animal normal sem detalhes e
 * ganha peças e presença a cada nível — poderosa p/ a guilda,
 * aterrorizante p/ adversários (Lucas 2026-12-31). O perfil visual do
 * mascote lê ESTA tabela; nenhum acessório fora dela.
 */
export const MASCOT_PROFILE_BY_LEVEL = Object.freeze([
  Object.freeze({ level: 1, accessories: Object.freeze([]), presence: 'animal normal, sem detalhes' }),
  Object.freeze({ level: 2, accessories: Object.freeze(['colete da guilda']), presence: 'colete com as cores da guilda' }),
  Object.freeze({ level: 3, accessories: Object.freeze(['colete da guilda', 'placa com o nome']), presence: 'nome visível na placa' }),
  Object.freeze({ level: 4, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra']), presence: 'bandana de guerra' }),
  Object.freeze({ level: 5, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra', 'peitoral reforçado']), presence: 'peitoral reforçado, postura de guarda' }),
  Object.freeze({ level: 6, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra', 'peitoral reforçado', 'cicatriz de batalha']), presence: 'cicatriz de batalha, olhar treinado' }),
  Object.freeze({ level: 7, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra', 'peitoral reforçado', 'cicatriz de batalha', 'armadura leve']), presence: 'armadura leve da guilda' }),
  Object.freeze({ level: 8, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra', 'peitoral reforçado', 'cicatriz de batalha', 'armadura leve', 'insígnia do Alto Líder']), presence: 'insígnia do Alto Líder, presença imponente' }),
  Object.freeze({ level: 9, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra', 'peitoral reforçado', 'cicatriz de batalha', 'armadura leve', 'insígnia do Alto Líder', 'manto de guerra']), presence: 'manto de guerra, aterrorizante p/ adversários' }),
  Object.freeze({ level: 10, accessories: Object.freeze(['colete da guilda', 'placa com o nome', 'bandana de guerra', 'peitoral reforçado', 'cicatriz de batalha', 'armadura leve', 'insígnia do Alto Líder', 'manto de guerra', 'coroa do mascote lendário', 'dentes/bico de ouro mais afiados']), presence: 'mascote lendário, dentes/bico de ouro mais afiados' }),
]);

/** Nível (0 = ainda não liberado) a partir do AH acumulado da guilda. */
export function mascotLevelForAh(totalAh) {
  const ah = Number(totalAh) || 0;
  let level = 0;
  for (const threshold of MASCOT_LEVEL_AH) if (ah >= threshold) level += 1;
  return level;
}

/** AH que falta p/ o próximo nível (null no nível 10). */
export function mascotAhToNextLevel(totalAh) {
  const level = mascotLevelForAh(totalAh);
  if (level >= 10) return null;
  return MASCOT_LEVEL_AH[level] - (Number(totalAh) || 0);
}

/**
 * Poderes no nível: exponencial de verdade — base × growth^(nível−1),
 * arredondado. Nível 0 (não liberado) = sem mascote em campo.
 */
export function mascotPowers(speciesId, level) {
  const species = MASCOT_SPECIES[speciesId];
  if (!species || !(level >= 1)) return null;
  const factor = species.growth ** (Math.min(level, 10) - 1);
  return Object.freeze({
    aggressiveness: Math.round(species.base.aggressiveness * factor),
    defense: Math.round(species.base.defense * factor),
    attack: MASCOT_ATTACK_BY_LEVEL[speciesId][Math.min(level, 10) - 1], // vitalidade/ataque, tabela de Lucas
  });
}

/** Perfil visual (acessórios/presença) do nível; null se não liberado. */
export function mascotProfile(level) {
  if (!(level >= 1)) return null;
  return MASCOT_PROFILE_BY_LEVEL[Math.min(level, 10) - 1];
}

/**
 * Doação de cuidados: 50 AH por vez. Renova ao sobreviver a um ring OU
 * passadas 25 h da última doação — o que vier primeiro. Estado por
 * jogador: { lastDonationAt, ringsSurvivedSinceDonation }.
 */
export function canDonateCare(state, nowMs) {
  if (!state || state.lastDonationAt == null) return true;
  if ((state.ringsSurvivedSinceDonation || 0) >= 1) return true;
  return (Number(nowMs) || 0) - state.lastDonationAt >= MASCOT_DONATION_RENEW_MS;
}

/** Aplica a doação (imutável); recusada devolve o estado intacto. */
export function donateCare(guild, playerState, nowMs) {
  if (!canDonateCare(playerState, nowMs)) {
    return Object.freeze({ accepted: false, guild, playerState });
  }
  const totalAh = (Number(guild?.totalAh) || 0) + MASCOT_DONATION_AH;
  return Object.freeze({
    accepted: true,
    guild: Object.freeze({ ...guild, totalAh, level: mascotLevelForAh(totalAh) }),
    playerState: Object.freeze({ lastDonationAt: nowMs, ringsSurvivedSinceDonation: 0 }),
  });
}

/**
 * Nome do mascote: só o Alto Líder nomeia (a decisão pode nascer no chat
 * da guilda; o ato de nomear é dele). Nome vazio/longo demais recusado.
 */
export function nameMascot(guild, { byRole, name } = {}) {
  const clean = String(name || '').trim();
  if (byRole !== 'alto_lider' || !clean || clean.length > 32) {
    return Object.freeze({ accepted: false, guild });
  }
  return Object.freeze({
    accepted: true,
    guild: Object.freeze({ ...guild, mascotName: clean }),
  });
}

/**
 * Presença em batalha: acompanha membros aleatoriamente (sorteio
 * determinístico fora daqui, pela seed da partida) só nos mundos
 * canônicos e só com nível ≥ 1. Em Arukheea é RECOLHIDO pela
 * Embaixadora sob comando do Marechal — lá não existem guildas.
 */
export function mascotDeployment(worldId, level) {
  if (worldId === 'arukheea') {
    return Object.freeze({ deployed: false, reason: 'recolhido pela Embaixadora sob comando do Marechal — Arukheea não tem guildas' });
  }
  if (!MASCOT_WORLDS.includes(worldId)) {
    return Object.freeze({ deployed: false, reason: 'fora dos mundos do mascote (Barburhen até Priadus)' });
  }
  if (!(level >= 1)) {
    return Object.freeze({ deployed: false, reason: 'mascote ainda não liberado (500 AH p/ o nível 1)' });
  }
  return Object.freeze({ deployed: true, reason: 'acompanha membros da guilda na batalha' });
}

/**
 * Proteção: o mascote intercepta ameaças ao membro acompanhado —
 * animais, flora (inclusive dedo-duro denunciando) e mascotes rivais.
 * Prioridade determinística: mascote rival > predador > dedo-duro >
 * flora. Devolve a ameaça interceptada (ou null) e o dano do contra-
 * ataque pelo poder de ataque do nível. Sem nível, sem proteção.
 */
const THREAT_PRIORITY = Object.freeze({
  mascote_rival: 4, predador: 3, dedo_duro: 2, flora: 1,
});

export function mascotIntercept(speciesId, level, threats) {
  const powers = mascotPowers(speciesId, level);
  if (!powers || !Array.isArray(threats) || threats.length === 0) return null;
  const ranked = threats
    .filter((t) => THREAT_PRIORITY[t?.kind] != null && (t.distanceM == null || t.distanceM <= mascotTargetRangeM(speciesId, level)))
    .sort((a, b) => THREAT_PRIORITY[b.kind] - THREAT_PRIORITY[a.kind]);
  if (ranked.length === 0) return null;
  return Object.freeze({
    threat: ranked[0],
    counterAttack: powers.attack, targetRangeM: mascotTargetRangeM(speciesId, level),
    // Dedo-duro interceptado não denuncia: a posição do membro não vaza.
    signalSuppressed: ranked[0].kind === 'dedo_duro',
  });
}

/**
 * Escolha do mascote: UMA vez, imutável como bandeira e nome da guilda
 * (Lucas 2026-12-31). Segunda escolha é recusada, nunca troca.
 */
export function chooseMascot(guild, speciesId) {
  if (guild?.mascotSpecies || !MASCOT_SPECIES[speciesId]) {
    return Object.freeze({ accepted: false, guild });
  }
  return Object.freeze({
    accepted: true,
    guild: Object.freeze({ ...guild, mascotSpecies: speciesId }),
  });
}

/**
 * Surpresa de Arukheea (Lucas 2026-12-31): o primeiro membro da guilda
 * a participar do 7º Ring recebe o mascote de volta ao seu lado em
 * combate; empate no mesmo 7º Ring decide o maior XP. Fica com ele até
 * ser derrotado ou vencer a Guerra do Khaaos. Candidatos:
 * [{ playerId, xp, firstSeventhRingAt }] — só quem já entrou no 7º Ring.
 */
export function arukheeaMascotReturn(candidates) {
  const eligible = (Array.isArray(candidates) ? candidates : [])
    .filter((c) => c && c.firstSeventhRingAt != null);
  if (eligible.length === 0) return null;
  const earliest = Math.min(...eligible.map((c) => c.firstSeventhRingAt));
  const tied = eligible.filter((c) => c.firstSeventhRingAt === earliest);
  tied.sort((a, b) => (Number(b.xp) || 0) - (Number(a.xp) || 0));
  return Object.freeze({
    playerId: tied[0].playerId,
    reason: tied.length > 1
      ? 'empate no 7º Ring de Arukheea: maior XP fica com o mascote'
      : 'primeiro da guilda no 7º Ring de Arukheea recebe o mascote de volta',
    until: 'derrotado ou vencer a Guerra do Khaaos',
  });
}

// Fichas oficiais Gorila (Lucas 2027-01-01 10:18) e Pastor (10:25):
// canon VISUAL + funcoes por nivel + rating de PAINEL. Conciliacao sob
// criterio delegado por Lucas ("O que voce decidir eu acompanho"),
// escolha de Ben57 AI: gameplay continua nas tabelas exatas acima
// (dano vitalidade/ataque, identificacao m, defesa por calibre);
// Ataque/Defesa/Resistencia aqui e rating exibido, NAO dano nem HP.
const sheet = (rows) => Object.freeze(rows.map((r) => Object.freeze({
  level: r[0], visual: r[1], attack: r[2], defense: r[3], resistance: r[4], role: r[5],
})));
export const MASCOT_PANEL_SHEET_BY_LEVEL = Object.freeze({
  gorila_costas_brancas: sheet([
    [1,'natural sem acessorios',15,20,150,'linha de frente, bloqueia ataques leves'],
    [2,'faixa de couro cores da guilda',20,27,170,'afasta mascotes inimigos'],
    [3,'pulseiras couro grosso, faixa espessa',26,36,200,'bate no solo, ondas de distracao'],
    [4,'peitoral insignia guilda',35,49,240,'intercepta ataques medios absorvendo'],
    [5,'cabecal, joelheiras, punhos reforcados',50,67,300,'provocacao (taunt)'],
    [6,'costas prateadas, peitoral prata',75,95,390,'impacto solo area maior atordoa'],
    [7,'armadura pesada parcial, dentes afiados',116,138,530,'suporta multiplos ataques pesados'],
    [8,'armadura completa, aura escura',185,206,750,'agarra e imobiliza mascotes inimigos'],
    [9,'armadura ornamentada, dentes prateados',303,314,1100,'provocacao larga escala'],
    [10,'lendario ouro, aura dourada',515,488,1660,'Pancada Terrestre'],
  ]),
  pastor_alemao: sheet([
    [1,'natural alerta agil',12,15,120,'sentinela avista/alerta'],
    [2,'faixa peitoral tatica cores guilda',18,22,145,'batedor intercepta patrulhas'],
    [3,'coleira reforcada, caneleiras dianteiras',24,32,175,'agilidade, amortecem investidas'],
    [4,'peitoral placa metal insignia',32,45,215,'absorve frontal, flanqueia, retaguarda'],
    [5,'cabecal metalico, joelheiras, cravos',46,62,270,'investida derrubada'],
    [6,'brilho prateado, prata ornamentada',70,88,350,'latido intimidacao desacelera area'],
    [7,'armadura parcial aco espinhos',110,130,480,'contra-ataque repele multiplos'],
    [8,'armadura completa aura escura',175,195,690,'furia imobiliza alvo prioritario'],
    [9,'ornamentada runica dentes prateados',290,300,1020,'rosnado provocacao area'],
    [10,'lendario ouro aura eletrica',500,470,1550,'Impacto Celestial / Uivo Sismico'],
  ]),
  // aguia_americana: ficha Lucas 2027-01-01 10:42, nome nas imagens
  // AGUIA DE CABECA BRANCA (alias/divergencia vs Aguia Americana).
  aguia_americana: sheet([
    [1,'natural plumagem impecavel',16,12,110,'reconhecimento aereo rasante'],
    [2,'peitoral couro tatico cores guilda',22,16,130,'batedor aereo desestabiliza'],
    [3,'caneleiras couro peitoral espesso',28,24,160,'rasantes impacto desorientam'],
    [4,'peitoral placas metalicas insignia',38,35,200,'mergulho unidades medias'],
    [5,'cabecal metal reforco asas garras',55,48,250,'provocacao aerea'],
    [6,'brilho prateado prata entalhada',80,68,320,'rajadas vento atordoam area'],
    [7,'armadura parcial pesada',122,98,430,'intercepta mascotes voadores'],
    [8,'armadura completa aura escura',192,154,610,'Garra de ferro (gate decisao Lucas)'],
    [9,'ornamentada runas bico prateado',315,250,920,'grito area ate 80m'],
    [10,'lendario ouro aura eletrizante',525,410,1420,'Impacto Sonico / Tempestade Celestial'],
  ]),
});
export function mascotPanelSheet(speciesId, level){
  const t = MASCOT_PANEL_SHEET_BY_LEVEL[speciesId];
  if (!t || !(level >= 1)) return null;
  return t[Math.min(level,10)-1];
}
// Papeis (conciliacao Ben57 sob criterio delegado): controle de
// area gated por cooldown/duracao/raio a balancear; gatilho =
// identificacao exata; atacar = defender o tutor segue valendo.
export const MASCOT_TACTICAL_ROLE = Object.freeze({
  gorila_costas_brancas: 'tanque provocador',
  pastor_alemao: 'sentinela veloz',
  aguia_americana: 'rasante burst fragil',
});
