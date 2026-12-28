export const RARITIES = {
  COMUM: { color: '#b7c2c7', weight: 58, multiplier: 1 },
  INCOMUM: { color: '#42d9de', weight: 25, multiplier: 1.12 },
  RARO: { color: '#a875ff', weight: 12, multiplier: 1.28 },
  LENDARIO: { color: '#ffb52e', weight: 4.2, multiplier: 1.5 },
  // Fase 30 — MÍTICA: skin evolutiva (4 estágios por abates, attachments3d)
  MITICA: { color: '#ff2d78', weight: 0.8, multiplier: 1.75 },
};

// Fase 30 — catálogo leve dos anexos no lado shared (a malha vive no 3d).
// Fase 31 — o sistema de sockets GENERALIZA: qualquer arma com `sockets`
// aceita anexos compatíveis (M4/MP5/G19/Barrett além da AR-47). A tabela de
// compatibilidade vive aqui (fonte única — HUD, loot e o 3d leem a mesma).
export const ATTACHMENT_IDS = Object.freeze(['mira4x', 'silenciador', 'magestendida', 'gripvertical']);
export const ATTACHMENT_NAMES = Object.freeze({
  mira4x: 'Mira 4x', silenciador: 'Silenciador',
  magestendida: 'Mag Estendida', gripvertical: 'Empunhadura Vertical',
});
export const ATTACHMENT_COMPAT = Object.freeze({
  mira4x: Object.freeze(['ar47', 'm4', 'mp5', 'g19']),           // barrett tem luneta de série
  silenciador: Object.freeze(['ar47', 'm4', 'mp5', 'g19', 'barrett']),
  magestendida: Object.freeze(['ar47', 'm4', 'mp5', 'g19', 'barrett']),
  gripvertical: Object.freeze(['ar47', 'm4', 'mp5', 'barrett']), // pistola não tem rail inferior
});
// Sockets disponíveis por arma (espelha as âncoras visuais em entities3d).
export const WEAPON_SOCKETS = Object.freeze({
  ar47: Object.freeze(['muzzle', 'optic', 'mag', 'grip']),
  m4: Object.freeze(['muzzle', 'optic', 'mag', 'grip']),
  mp5: Object.freeze(['muzzle', 'optic', 'mag', 'grip']),
  g19: Object.freeze(['muzzle', 'optic', 'mag']),
  barrett: Object.freeze(['muzzle', 'mag', 'grip']),
});
export function weaponSockets(id) {
  return WEAPON_SOCKETS[id] ?? [];
}

export const WEAPONS = {
  sucata: { id: 'sucata', name: 'Lança de Sucata', category: 'melee', rarity: 'COMUM', damage: 24, fireRate: 1.1, range: 48, projectileSpeed: 0, magazine: 1, ammo: 'none', weight: 30 },
  // Faca nível 1 do coldre (Lucas 2026-12-24/25): item inicial do Zheers,
  // fora dos 5 espaços da PackBack, selecionável/equipável na Packbag.
  faca: { id: 'faca', name: 'Faca Nível 1', category: 'melee', rarity: 'COMUM', damage: 20, fireRate: 1.6, range: 48, projectileSpeed: 0, magazine: 1, ammo: 'none', weight: 5 },
  // Kravmaga (Lucas 2026-12-27): habilidade nata corpo-a-corpo, sempre
  // selecionável na Packbag; punhos, sem ocupar espaço nem depender de loot.
  kravmaga: { id: 'kravmaga', name: 'Kravmaga', category: 'melee', rarity: 'COMUM', damage: 16, fireRate: 2.1, range: 42, projectileSpeed: 0, magazine: 1, ammo: 'none', weight: 0 },
  g19: { id: 'g19', name: 'Pistola 9MM', category: 'sidearm', rarity: 'COMUM', damage: 22, fireRate: 4.8, range: 300, projectileSpeed: 570, magazine: 15, ammo: '9MM', weight: 28, sockets: ['muzzle', 'optic', 'mag'] },
  m4: { id: 'm4', name: 'Fuzil de Assalto M4', category: 'rifle', rarity: 'INCOMUM', damage: 31, fireRate: 8, range: 410, projectileSpeed: 690, magazine: 30, ammo: '5.56', weight: 18, sockets: ['muzzle', 'optic', 'mag', 'grip'] },
  ar47: { id: 'ar47', name: 'Fuzil de Assalto AR-47', category: 'rifle', rarity: 'RARO', damage: 36, fireRate: 6.6, range: 395, projectileSpeed: 660, magazine: 40, ammo: '7.62', weight: 12, sockets: ['muzzle', 'optic', 'mag', 'grip'] },
  mp5: { id: 'mp5', name: 'Submetralhadora MP5', category: 'smg', rarity: 'INCOMUM', damage: 18, fireRate: 12, range: 250, projectileSpeed: 620, magazine: 32, ammo: '9MM', weight: 15, sockets: ['muzzle', 'optic', 'mag', 'grip'] },
  barrett: { id: 'barrett', name: 'Barrett MRAD MK22', category: 'sniper', rarity: 'RARO', damage: 92, fireRate: .65, range: 780, projectileSpeed: 900, magazine: 5, ammo: '.338', weight: 6, sockets: ['muzzle', 'mag', 'grip'] },
  pulse: { id: 'pulse', name: 'Rifle de Pulso General', category: 'energy', rarity: 'LENDARIO', damage: 48, fireRate: 6, range: 530, projectileSpeed: 760, magazine: 24, ammo: 'CELL', weight: 3 },
  // F36 — arsenal SEM soquetes completa o lineup (paridade com o manifest UE5
  // components_dev/weapons: WPN_Shotgun_Breach SG-12 + WPN_LMG_Skeetw MG-6).
  // Sem `sockets` → attachmentsForDrop devolve undefined e ATTACHMENT_COMPAT
  // nunca lista estes ids (a identidade deles é a skin mítica, não o kit).
  shotgun: { id: 'shotgun', name: 'Shotgun Breach SG-12', category: 'shotgun', rarity: 'INCOMUM', damage: 13, pellets: 7, fireRate: 1.05, range: 130, projectileSpeed: 480, magazine: 6, ammo: 'SHELL', weight: 14 },
  lmg: { id: 'lmg', name: 'LMG Skeetw MG-6', category: 'lmg', rarity: 'RARO', damage: 26, fireRate: 9.2, range: 400, projectileSpeed: 650, magazine: 80, ammo: '7.62', weight: 8 },
};

export const LOOT_POOLS = {
  armory: [{ kind:'weapon', id:'g19', weight:30 }, { kind:'weapon', id:'m4', weight:22 }, { kind:'weapon', id:'mp5', weight:17 }, { kind:'weapon', id:'ar47', weight:9 }, { kind:'weapon', id:'barrett', weight:7 }, { kind:'weapon', id:'pulse', weight:2 }, { kind:'ammo', id:'9MM', amount:30, weight:14 }, { kind:'ammo', id:'7.62', amount:30, weight:7 }, { kind:'helmet', id:'helmet', level:1, weight:6 }, { kind:'vest', id:'vest', level:1, weight:6 }, { kind:'pack', id:'pack', level:1, weight:6 }, { kind:'attachment', id:'mira4x', weight:4 }, { kind:'attachment', id:'magestendida', weight:4 }],
  industrial: [{ kind:'resource', id:'metal', amount:3, weight:27 }, { kind:'resource', id:'components', amount:2, weight:22 }, { kind:'weapon', id:'m4', weight:15 }, { kind:'weapon', id:'ar47', weight:8 }, { kind:'weapon', id:'lmg', weight:4 }, { kind:'ammo', id:'5.56', amount:20, weight:14 }, { kind:'ammo', id:'7.62', amount:20, weight:7 }, { kind:'ammo', id:'SHELL', amount:10, weight:6 }, { kind:'vest', id:'vest', level:2, weight:5 }, { kind:'pack', id:'pack', level:2, weight:5 }, { kind:'resource', id:'fuel', amount:2, weight:12 }, { kind:'attachment', id:'silenciador', weight:4 }, { kind:'attachment', id:'gripvertical', weight:4 }],
  park: [{ kind:'resource', id:'wood', amount:4, weight:26 }, { kind:'consumable', id:'medkit', amount:1, weight:18 }, { kind:'consumable', id:'food', amount:1, weight:12 }, { kind:'consumable', id:'water', amount:1, weight:10 }, { kind:'resource', id:'components', amount:2, weight:14 }, { kind:'weapon', id:'sucata', weight:14 }, { kind:'weapon', id:'shotgun', weight:8 }, { kind:'ammo', id:'SHELL', amount:8, weight:6 }, { kind:'helmet', id:'helmet', level:2, weight:5 }, { kind:'pack', id:'pack', level:1, weight:5 }],
  extraction: [{ kind:'consumable', id:'medkit', amount:1, weight:22 }, { kind:'consumable', id:'food', amount:1, weight:10 }, { kind:'consumable', id:'water', amount:1, weight:10 }, { kind:'armor', id:'ceramic', amount:18, weight:24 }, { kind:'ammo', id:'9MM', amount:20, weight:12 }, { kind:'vest', id:'vest', level:3, weight:6 }, { kind:'helmet', id:'helmet', level:3, weight:5 }, { kind:'weapon', id:'barrett', weight:8 }, { kind:'weapon', id:'ar47', weight:7 }, { kind:'attachment', id:'mira4x', weight:3 }],
  // Safe Pack / airdrop: AR-47 LENDÁRIO + comida/água (além do SAFE_PACK garantido na sim)
  supplyDrop: [{ kind:'weapon', id:'ar47', rarity:'LENDARIO', weight:50 }, { kind:'consumable', id:'medkit', amount:2, weight:18 }, { kind:'consumable', id:'food', amount:2, weight:10 }, { kind:'consumable', id:'water', amount:2, weight:10 }, { kind:'armor', id:'ceramic', amount:40, weight:12 }],
};

export function weightedPick(rng, entries) { const total = entries.reduce((sum, e) => sum + e.weight, 0); let cursor = rng.next() * total; for (const entry of entries) { cursor -= entry.weight; if (cursor <= 0) return { ...entry }; } return { ...entries.at(-1) }; }
export function rollRarity(rng) { const entries = Object.entries(RARITIES).map(([id, data]) => ({ id, weight: data.weight })); return weightedPick(rng, entries).id; }
export function rollLoot(rng, zone = 'armory', count = 1) {
  const pool = LOOT_POOLS[zone] ?? LOOT_POOLS.armory;
  return Array.from({ length: count }, () => {
    const drop = weightedPick(rng, pool);
    if (drop.kind === 'weapon') {
      const weapon = WEAPONS[drop.id];
      // Fase 28 — raridade pré-definida (pool do airdrop) tem precedência
      // Fase 34 — o rifle do GENERAL rola raridade como todo o arsenal: pode
      // nascer MÍTICO (Prisma Soberano) e NUNCA abaixo de LENDARIO (flavor
      // do drop exclusivo preservado — o piso antigo era fixo em LENDARIO).
      let rarity = drop.rarity ?? rollRarity(rng);
      if (drop.id === 'pulse' && rarity !== 'MITICA') rarity = 'LENDARIO';
      return { ...drop, rarity, name: weapon.name, weapon: { ...weapon, damage: Math.round(weapon.damage * RARITIES[rarity].multiplier) } };
    }
    if (drop.kind === 'attachment') {
      // Fase 30 — anexo avulso: nome resolvido do catálogo leve (mesh no 3d).
      // Fase 32 — anexo nasce COM RARIDADE própria (variantes visuais gasto→
      // dourado no 3d): a rolagem usa a MESMA tabela de raridades das armas.
      return { ...drop, name: ATTACHMENT_NAMES[drop.id] ?? drop.id, rarity: rollRarity(rng) };
    }
    return drop;
  });
}

// Fase 30/31 — anexos de SÉRIE por raridade da arma (PURO, determinístico
// pelo rng do chamador). Qualquer arma com sockets pode sair kitted:
//   MITICA  → completa (todos os sockets compatíveis);
//   LENDARIO→ 1-2 anexos; RARO → 50% de 1; INCOMUM/COMUM → 25% de 1.
// A seleção respeita a compatibilidade por arma (ATTACHMENT_COMPAT).
export function attachmentsForDrop(rng, weaponId, rarity) {
  const sockets = WEAPON_SOCKETS[weaponId];
  if (!sockets?.length) return undefined;
  const pool = ATTACHMENT_IDS.filter((id) => ATTACHMENT_COMPAT[id].includes(weaponId));
  if (!pool.length) return undefined;
  const pick = () => pool[Math.floor(rng.next() * pool.length) % pool.length];
  if (rarity === 'MITICA') {
    // completa = um anexo por socket da arma, na ordem canônica do catálogo
    const bySocket = { mira4x: 'optic', silenciador: 'muzzle', magestendida: 'mag', gripvertical: 'grip' };
    const full = [];
    for (const id of ATTACHMENT_IDS) {
      if (!pool.includes(id) || !sockets.includes(bySocket[id])) continue;
      if (!full.includes(id)) full.push(id);
    }
    return full.length ? full : undefined;
  }
  if (rarity === 'LENDARIO') {
    const n = rng.next() < .5 ? 2 : 1;
    const picked = [];
    for (let i = 0; i < n; i++) {
      const id = pick();
      if (!picked.includes(id)) picked.push(id);
    }
    return picked.length ? picked : undefined;
  }
  if (rarity === 'RARO') {
    if (rng.next() < .5) return undefined;
    return [pick()];
  }
  if (rng.next() < .75) return undefined;
  return [pick()];
}
