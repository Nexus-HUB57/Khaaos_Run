// Khaaos Run — Fase 68 — VAGÃO DE ARMAMENTOS DO ZU: LOOT REAL NA CHEGADA.
//
// Documento canônico: "o veículo de suprimentos segue atrás da frota" — o
// vagão-plataforma que encerra o comboio carrega os 6 caixotes ZU (fecho
// ciano, assinatura do resgate). Fase 67 deu a ELE a anatomia visual; esta
// fase sincroniza o CONTEÚDO: cada caixote carrega loot REAL do mundo —
// MESMO catálogo e MESMA rolagem do loot de solo (LOOT_POOLS.armory) sob
// RNG DEDICADO, que NÃO consome os streams :sim/:room3d (lição da fauna:
// o determinismo bit a bit das partidas existentes permanece intacto).
//
// Contrato end to end (FONTE ÚNICA compartilhada por):
//   • sim offline (src/game3d/sim3d.js)
//   • autoridade online (server/room3d.js)
//   • cliente 3D (trainRide3d.js — fechos abrem + glow por raridade na chegada)
//
//   1. armoryDropPlan(seed)       — plano determinístico dos 6 caixotes
//                                   (paridade cliente ↔ sim ↔ servidor: MESMA
//                                   função pura de (seed) dos dois lados);
//   2. armoryLootInstances(seed, route) — as 6 instâncias canônicas na faixa
//                                   de descarga da plataforma (contrato F33:
//                                   id loot-zu-<crate>, referências de catálogo
//                                   em weaponId/ammoId/resourceId/attachmentId);
//                                   nascem active:false — #pickup e syncLoot
//                                   as IGNORAM até a chegada;
//   3. armoryActivate(items, elapsedMs) — a autoridade DESPERTA o loot NA
//                                   CHEGADA do comboio (ZU_ARMORY.UNLOCK_MS):
//                                   idempotente, agrega os itens ao pool do
//                                   mundo (this.loot) e o evento zuArmoryOpen
//                                   alimenta o HUD.
//
// Segurança de protocolo: a faixa de descarga fica ALÉM da última fileira de
// desembarque (slots anti-colisão da Task 68) e FORA do corredor do salto
// controlado — o loot do resgate NUNCA colide com o pouso dos operativos.
import { ZU_TRAIN } from './zuTrain.js';
import { SeededRng } from './rng.js';
import { rollLoot, attachmentsForDrop } from './weapons.js';

export const ZU_ARMORY = Object.freeze({
  CRATES: 6,                          // 6 caixotes canônicos do vagão-plataforma
  POOL: 'armory',                     // pool do resgate (fecho ciano = assinatura ZU)
  UNLOCK_MS: ZU_TRAIN.ARRIVAL_MS,     // desperta NA CHEGADA do comboio (16 s)
  ID_PREFIX: 'loot-zu',               // id canônico da instância (contrato F33)
  RNG_TAG: 'zu-armory',               // stream DEDICADO: <seed>:zu-armory
  SLOT_LATERAL_M: 4.9,                // faixa de descarga na lateral do desembarque
  SLOT_FIRST_ALONG_M: 4.5,            // 1ª fileira ALÉM da última fileira de desembarque
  SLOT_SPACING_M: 2.2,                // passo da fileira de descarga (ao longo da rota)
});

// Faixa de descarga do resgate: frame da rota (MESMA gramática da SSOT do
// trem — ux/uz ao longo, rx/rz lateral direita = lado do desembarque).
// along = última fileira de passageiros (±7,2 m) + folga + passo por caixote.
export function armorySlotPose(route, crate) {
  const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  const rx = -uz, rz = ux;
  const c = Math.max(0, Math.min(ZU_ARMORY.CRATES - 1, Math.floor(Number(crate) || 0)));
  const along = ((ZU_TRAIN.WAGON_CAPACITY - 1) / 2) * ZU_TRAIN.PLATFORM_SEAT_SPACING
    + ZU_ARMORY.SLOT_FIRST_ALONG_M + c * ZU_ARMORY.SLOT_SPACING_M;
  const x = route.x1 + ux * along + rx * ZU_ARMORY.SLOT_LATERAL_M;
  const z = route.z1 + uz * along + rz * ZU_ARMORY.SLOT_LATERAL_M;
  return { x, z, y: 0.55, crate: c };
}

// Plano determinístico dos caixotes (paridade cliente ↔ sim ↔ servidor):
// MESMA função pura de (seed) — o cliente pinta o conteúdo do caixote com a
// MESMA raridade/item que a autoridade desperta na plataforma.
export function armoryDropPlan(seed) {
  const rng = new SeededRng(`${String(seed)}:${ZU_ARMORY.RNG_TAG}`);
  return Array.from({ length: ZU_ARMORY.CRATES }, (_, crate) => {
    const drop = rollLoot(rng, ZU_ARMORY.POOL, 1)[0];
    // Mesma política do loot de solo (Fase 30/31): arma com sockets pode sair
    // kitted por raridade; não-arma volta undefined (contrato preservado).
    const atts = attachmentsForDrop(rng, drop.id, drop.rarity);
    if (atts) drop.attachments = atts;
    return { crate, ...drop };
  });
}

// Instâncias de loot canônicas (contrato F33 — id da instância ≠ id do
// catálogo; referência migra p/ weaponId/ammoId/resourceId/attachmentId e o
// nome de não-arma é composto). Nascem active:false: a autoridade as ativa
// NA CHEGADA (armoryActivate) — #pickup/syncLoot as ignoram antes disso.
export function armoryLootInstances(seed, route) {
  return armoryDropPlan(seed).map(({ crate, id: dropId, kind, name, ...rest }) => {
    const slot = armorySlotPose(route, crate);
    return {
      id: `${ZU_ARMORY.ID_PREFIX}-${crate}`,
      x: slot.x, z: slot.z, y: slot.y,
      crate,
      kind,
      name: kind === 'weapon' ? name : `${dropId}${rest.amount ? ` ×${rest.amount}` : ''}`.toUpperCase(),
      weaponId: kind === 'weapon' ? dropId : undefined,
      ammoId: kind === 'ammo' ? dropId : undefined,
      resourceId: kind === 'resource' ? dropId : undefined,
      attachmentId: kind === 'attachment' ? dropId : undefined,
      ...rest,
      active: false,
      unlockAtMs: ZU_ARMORY.UNLOCK_MS,
    };
  });
}

// Desperta o loot do vagão de armamentos NA CHEGADA (idempotente). Retorna o
// número de itens ativados (0 antes do UNLOCK_MS ou se já ativos).
export function armoryActivate(items, elapsedMs) {
  if (!Array.isArray(items)) return 0;
  const t = Number(elapsedMs);
  if (!Number.isFinite(t) || t < ZU_ARMORY.UNLOCK_MS) return 0;
  let n = 0;
  for (const it of items) {
    if (it && typeof it.id === 'string' && it.id.startsWith(ZU_ARMORY.ID_PREFIX) && !it.active) {
      it.active = true;
      n++;
    }
  }
  return n;
}
