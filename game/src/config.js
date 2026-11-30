// Shared tuning for Neon Bay Royale: block catalogue, city palette, storm and combat numbers.
// Every visual is generated from these colours; nothing is loaded from outside game/.

export const WORLD_W = 64;
export const WORLD_H = 40;
export const WORLD_D = 64;
export const CHUNK = 16;
export const SURFACE_Y = 2;          // the walking level: the top face of the block layer at y = 1
export const ROAD_Y = 1;             // road / sidewalk / sand block layer

// Block ids are stored in a flat Uint8Array world.
export const B = {
  AIR: 0,
  BEDROCK: 1,
  ASPHALT: 2,
  CONCRETE: 3,
  BRICK: 4,
  SAND: 5,
  WOOD: 6,
  PALM: 7,
  LEAF: 8,
  NEON_CYAN: 9,
  NEON_MAGENTA: 10,
  NEON_YELLOW: 11,
  GLASS: 12,
  CHEST: 13,
  LAMP: 14,
  ROADLINE: 15,
  ROOF: 16,
  METAL: 17,
  SIDEWALK: 18,
};

// tile: which cell of the 4x5 procedural atlas the block uses.
// hardness: seconds of held mining; drop: block id added to the hotbar when mined.
// emissive blocks render unlit so their neon colour punches through the night.
export const BLOCK_INFO = {
  [B.BEDROCK]:        { name: 'Bedrock',       tile: 11, hardness: Infinity, solid: true,  emissive: false, drop: 0,  cityCrime: 0 },
  [B.ASPHALT]:        { name: 'Asphalt',       tile: 0,  hardness: 0.9,  solid: true,  emissive: false, drop: B.ASPHALT,    cityCrime: 0 },
  [B.CONCRETE]:       { name: 'Concrete',      tile: 1,  hardness: 1.3,  solid: true,  emissive: false, drop: B.CONCRETE,   cityCrime: 1 },
  [B.BRICK]:          { name: 'Brick',         tile: 2,  hardness: 1.1,  solid: true,  emissive: false, drop: B.BRICK,      cityCrime: 1 },
  [B.SAND]:           { name: 'Sand',          tile: 3,  hardness: 0.5,  solid: true,  emissive: false, drop: B.SAND,       cityCrime: 0 },
  [B.WOOD]:           { name: 'Wood',          tile: 4,  hardness: 0.8,  solid: true,  emissive: false, drop: B.WOOD,       cityCrime: 1 },
  [B.PALM]:           { name: 'Palm Wood',     tile: 5,  hardness: 0.7,  solid: true,  emissive: false, drop: B.WOOD,       cityCrime: 1 },
  [B.LEAF]:           { name: 'Leaf',          tile: 6,  hardness: 0.25, solid: true,  emissive: false, drop: B.LEAF,       cityCrime: 0 },
  [B.NEON_CYAN]:      { name: 'Neon Glass',    tile: 7,  hardness: 0.85, solid: true,  emissive: true,  drop: B.NEON_CYAN,  cityCrime: 1 },
  [B.NEON_MAGENTA]:   { name: 'Neon Magenta',  tile: 8,  hardness: 0.85, solid: true,  emissive: true,  drop: B.NEON_CYAN,  cityCrime: 1 },
  [B.NEON_YELLOW]:    { name: 'Neon Gold',     tile: 9,  hardness: 0.85, solid: true,  emissive: true,  drop: B.NEON_CYAN,  cityCrime: 1 },
  [B.GLASS]:          { name: 'Night Glass',   tile: 10, hardness: 0.4,  solid: true,  emissive: false, drop: B.GLASS,      cityCrime: 1 },
  [B.CHEST]:          { name: 'Loot Chest',    tile: 12, hardness: Infinity, solid: true, emissive: true, drop: 0,        cityCrime: 0 },
  [B.LAMP]:           { name: 'Street Light',  tile: 15, hardness: 0.4,  solid: true,  emissive: true,  drop: B.NEON_YELLOW, cityCrime: 1 },
  [B.ROADLINE]:       { name: 'Road Mark',     tile: 13, hardness: 0.6,  solid: true,  emissive: true,  drop: B.ASPHALT,    cityCrime: 0 },
  [B.ROOF]:           { name: 'Roof Panel',    tile: 14, hardness: 1.0,  solid: true,  emissive: false, drop: B.CONCRETE,   cityCrime: 1 },
  [B.METAL]:          { name: 'Steel',         tile: 16, hardness: 1.4,  solid: true,  emissive: false, drop: B.CONCRETE,   cityCrime: 1 },
  [B.SIDEWALK]:       { name: 'Sidewalk',      tile: 17, hardness: 0.9,  solid: true,  emissive: false, drop: B.CONCRETE,   cityCrime: 0 },
};

// The six hotbar entries. Decorative neon colours (magenta / gold) drop cyan glass.
export const HOTBAR = [
  { block: B.CONCRETE,    label: 'Concrete',   color: '#6d7488', start: 24 },
  { block: B.BRICK,       label: 'Brick',      color: '#a65052', start: 18 },
  { block: B.NEON_CYAN,   label: 'Neon Glass', color: '#39f4ff', start: 12 },
  { block: B.WOOD,        label: 'Wood',       color: '#8a5b3b', start: 16 },
  { block: B.SAND,        label: 'Sand',       color: '#d8bd82', start: 14 },
  { block: B.ASPHALT,     label: 'Asphalt',    color: '#2c2e3b', start: 16 },
];

export const STORM = {
  phaseSeconds: 45,
  radii: [47, 38, 30, 23, 17, 11, 6, 0],
  centerX: 32.5,
  centerZ: 31.5,
  damagePerSecond: 6,
};

export const RULES = {
  starsToWin: 12,
  totalChests: 22,
  rivalCount: 8,
  healthMax: 100,
  stormStarScore: 100,
  lootScore: 25,
  wantedMax: 5,
  wantedDecayDelay: 7,     // seconds without a crime before heat starts cooling
  wantedDecayStep: 2.4,    // seconds per wanted star lost after the delay
};

export const HOTBAR_SLOT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];

export function blockInfo(id) {
  return BLOCK_INFO[id] ?? null;
}

export function isSolid(id) {
  return id !== B.AIR && (BLOCK_INFO[id]?.solid ?? false);
}

// Deterministic PRNG so a seed always rebuilds the same city (screenshots rely on this).
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
