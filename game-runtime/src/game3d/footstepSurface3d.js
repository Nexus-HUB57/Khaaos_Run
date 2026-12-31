// Khaaos Run — resolução determinística da superfície sob cada passo.
// Constrói o índice uma vez por cena; cada strike consulta apenas as células
// espaciais próximas e as poucas manchas de água/lama do mapa.

const GRID_SIZE = 12;

const BASE_SURFACE_BY_WORLD = Object.freeze({
  CIGKV: 'dirt',
  Barburhen: 'dirt',
  Priadus: 'mud',
  Ckesalth: 'sand',
  Arukheea: 'sand',
});

const STRUCTURE_SURFACE = Object.freeze({
  barrack: 'concrete', hangar: 'concrete', tower: 'concrete',
  ruin: 'stone', wall: 'concrete', barrier: 'concrete', building: 'concrete',
  monolith: 'stone', warehouse: 'metal', container: 'metal',
  depot: 'metal', silo: 'metal', pavilion: 'wood', officerhouse: 'wood',
});

const finite = (value) => Number.isFinite(value);
const cellKey = (x, z) => `${x}:${z}`;

function pointGrid(points = []) {
  const cells = new Map();
  for (const point of points) {
    if (!finite(point?.x) || !finite(point?.z)) continue;
    const cx = Math.floor(point.x / GRID_SIZE);
    const cz = Math.floor(point.z / GRID_SIZE);
    const key = cellKey(cx, cz);
    const cell = cells.get(key);
    if (cell) cell.push(point);
    else cells.set(key, [point]);
  }
  return cells;
}

function visitNearby(grid, x, z, radius, visit) {
  const minX = Math.floor((x - radius) / GRID_SIZE);
  const maxX = Math.floor((x + radius) / GRID_SIZE);
  const minZ = Math.floor((z - radius) / GRID_SIZE);
  const maxZ = Math.floor((z + radius) / GRID_SIZE);
  for (let cx = minX; cx <= maxX; cx++) {
    for (let cz = minZ; cz <= maxZ; cz++) {
      for (const point of grid.get(cellKey(cx, cz)) ?? []) {
        if (visit(point)) return true;
      }
    }
  }
  return false;
}

function distanceToSegment(x, z, segment) {
  const dx = segment.x2 - segment.x1;
  const dz = segment.z2 - segment.z1;
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared <= 1e-9 ? 0 : Math.max(0, Math.min(1,
    ((x - segment.x1) * dx + (z - segment.z1) * dz) / lengthSquared));
  return Math.hypot(x - (segment.x1 + dx * t), z - (segment.z1 + dz * t));
}

function insideEllipse(x, z, zone, padding = 1) {
  if (!finite(zone?.x) || !finite(zone?.z)) return false;
  const baseRadius = finite(zone.r) ? zone.r : 0;
  const rx = Math.max(.01, finite(zone.rx) ? zone.rx : baseRadius * (finite(zone.sx) ? zone.sx : 1));
  const rz = Math.max(.01, finite(zone.rz) ? zone.rz : baseRadius);
  const rot = finite(zone.rot) ? zone.rot : 0;
  const dx = x - zone.x;
  const dz = z - zone.z;
  const c = Math.cos(rot), s = Math.sin(rot);
  const localX = dx * c + dz * s;
  const localZ = -dx * s + dz * c;
  return (localX * localX) / (rx * rx) + (localZ * localZ) / (rz * rz) <= padding * padding;
}

function structureSurfaceAt(x, z, structure) {
  const surface = structure.floorSurface ?? STRUCTURE_SURFACE[structure.kind];
  if (!surface || !finite(structure.x) || !finite(structure.z)) return null;
  const w = Number(structure.w) || 0;
  const d = Number(structure.d) || 0;
  if (w <= 0 || d <= 0) return null;
  const dx = x - structure.x;
  const dz = z - structure.z;
  const rot = Number(structure.rot) || 0;
  const c = Math.cos(rot), s = Math.sin(rot);
  const localX = dx * c - dz * s;
  const localZ = dx * s + dz * c;
  return Math.abs(localX) <= w / 2 + .35 && Math.abs(localZ) <= d / 2 + .35
    ? surface : null;
}

/**
 * Retorna uma função (x,z) => material canônico da passada.
 * `grassSpots` e `gravelSpots` são indexados em grade na criação; as demais
 * listas são curtas e inspecionadas apenas quando um strike acontece.
 */
export function createFootstepSurfaceResolver({
  worldId = 'CIGKV', roads = [], structures = [], grassSpots = [],
  gravelSpots = [], wetZones = [], mudZones = [], plaza = null,
} = {}) {
  const grassGrid = pointGrid(grassSpots);
  const gravelGrid = pointGrid(gravelSpots);
  const baseSurface = BASE_SURFACE_BY_WORLD[worldId] ?? 'dirt';
  const usableRoads = roads.filter((road) =>
    finite(road?.x1) && finite(road?.z1) && finite(road?.x2) && finite(road?.z2));
  const usableStructures = structures.filter((structure) =>
    STRUCTURE_SURFACE[structure?.kind] || structure?.floorSurface);
  const usableWetZones = wetZones.filter((zone) => finite(zone?.x) && finite(zone?.z));
  const usableMudZones = mudZones.filter((zone) => finite(zone?.x) && finite(zone?.z));

  return (x, z) => {
    if (!finite(x) || !finite(z)) return baseSurface;

    // A água visível ganha prioridade sobre o barro que pode existir sob ela.
    if (usableWetZones.some((zone) => insideEllipse(x, z, zone, 1.04))) return 'puddle';
    if (usableMudZones.some((zone) => insideEllipse(x, z, zone, 1.02))) return 'mud';

    if (plaza && finite(plaza.x) && finite(plaza.z) && finite(plaza.r)
      && Math.hypot(x - plaza.x, z - plaza.z) <= plaza.r) return plaza.surface ?? 'concrete';

    for (const road of usableRoads) {
      if (distanceToSegment(x, z, road) <= (Number(road.width) || 0) / 2 + .35) return 'concrete';
    }
    for (const structure of usableStructures) {
      const surface = structureSurfaceAt(x, z, structure);
      if (surface) return surface;
    }

    const nearGravel = visitNearby(gravelGrid, x, z, 3.2, (spot) => {
      const radius = .85 + .95 * (Number(spot.scale) || 1);
      return Math.hypot(x - spot.x, z - spot.z) <= radius;
    });
    if (nearGravel) return 'gravel';

    const nearGrass = visitNearby(grassGrid, x, z, 3.2, (spot) => {
      const radius = 1.15 + .95 * (Number(spot.s) || 1);
      return Math.hypot(x - spot.x, z - spot.z) <= radius;
    });
    if (nearGrass) return 'grass';

    return baseSurface;
  };
}

export { BASE_SURFACE_BY_WORLD };
