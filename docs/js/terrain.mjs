// Terrain + biome math shared by the browser client and the Node server.
// Dependency-free apart from the block table, so the server can import it.
import { B } from './blocks.js';

export const HEIGHT = 128;
export const SEA = 62;
export const NETHER_LAVA = 31;

// ---------------------------------------------------------------- biome table
// tint = grass/foliage multiplier (r,g,b), sky = horizon colour of the biome.
export const BIOMES = {
  ocean:       { id: 0,  tint: [0.50, 0.68, 0.36], top: 'sand', sub: 'sand', under: 'stone', tree: null, sky: '#8fbdf0', fog: 0.85 },
  beach:       { id: 1,  tint: [0.58, 0.74, 0.38], top: 'sand', sub: 'sand', under: 'stone', tree: null, sky: '#a8d4f5', fog: 0.95 },
  plains:      { id: 2,  tint: [0.57, 0.76, 0.35], top: 'grass', sub: 'dirt', under: 'stone', tree: 'oak', sky: '#8fbdf0', fog: 0.9 },
  forest:      { id: 3,  tint: [0.44, 0.68, 0.28], top: 'grass', sub: 'dirt', under: 'stone', tree: 'oak', sky: '#84b8ec', fog: 0.78 },
  birch_forest:{ id: 4,  tint: [0.55, 0.74, 0.36], top: 'grass', sub: 'dirt', under: 'stone', tree: 'birch', sky: '#8fbdf0', fog: 0.82 },
  dark_forest: { id: 5,  tint: [0.34, 0.58, 0.24], top: 'grass', sub: 'dirt', under: 'stone', tree: 'dark_oak', sky: '#6f9fd8', fog: 0.7 },
  taiga:       { id: 6,  tint: [0.46, 0.67, 0.42], top: 'grass', sub: 'dirt', under: 'stone', tree: 'spruce', sky: '#9cc3e0', fog: 0.82 },
  snowy_taiga: { id: 7,  tint: [0.55, 0.70, 0.62], top: 'snow', sub: 'dirt', under: 'stone', tree: 'spruce', sky: '#c8dcec', fog: 0.7 },
  snowy_plains:{ id: 8,  tint: [0.62, 0.76, 0.68], top: 'snow', sub: 'dirt', under: 'stone', tree: null, sky: '#c8dcec', fog: 0.72 },
  desert:      { id: 9,  tint: [0.66, 0.74, 0.36], top: 'sand', sub: 'sand', under: 'sandstone', tree: 'cactus', sky: '#e8cf8a', fog: 1.0 },
  savanna:     { id: 10, tint: [0.72, 0.75, 0.34], top: 'grass', sub: 'dirt', under: 'stone', tree: 'acacia', sky: '#b8cf8a', fog: 0.95 },
  jungle:      { id: 11, tint: [0.32, 0.76, 0.22], top: 'grass', sub: 'dirt', under: 'stone', tree: 'jungle', sky: '#7fc0a8', fog: 0.62 },
  swamp:       { id: 12, tint: [0.40, 0.56, 0.26], top: 'grass', sub: 'dirt', under: 'stone', tree: 'swamp_oak', sky: '#93a98a', fog: 0.6 },
  badlands:    { id: 13, tint: [0.68, 0.68, 0.32], top: 'red_sand', sub: 'terracotta', under: 'stone', tree: 'dead', sky: '#d8a070', fog: 1.0 },
  mountains:   { id: 14, tint: [0.50, 0.70, 0.38], top: 'grass', sub: 'stone', under: 'stone', tree: 'spruce', sky: '#a8c8e8', fog: 0.85 },
  stony_peaks: { id: 15, tint: [0.55, 0.70, 0.45], top: 'stone', sub: 'stone', under: 'stone', tree: null, sky: '#b8d0e8', fog: 0.75 },
  mushroom:    { id: 16, tint: [0.58, 0.64, 0.56], top: 'mycelium', sub: 'dirt', under: 'stone', tree: null, sky: '#b0b8c8', fog: 0.8 },
};
export const BIOME_LIST = Object.values(BIOMES);

function hash2i(x, y, seed) {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function hash3i(x, y, z, seed) {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function noise2(x, z, seed) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = smooth(x - x0), fz = smooth(z - z0);
  const a = hash2i(x0, z0, seed);
  const b = hash2i(x0 + 1, z0, seed);
  const c = hash2i(x0, z0 + 1, seed);
  const d = hash2i(x0 + 1, z0 + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
}
function fbm2(x, z, seed, octaves = 4) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, z * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5; freq *= 2;
  }
  return sum / norm;
}
function noise3(x, y, z, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
  const fx = smooth(x - x0), fy = smooth(y - y0), fz = smooth(z - z0);
  const c000 = hash3i(x0, y0, z0, seed), c100 = hash3i(x0 + 1, y0, z0, seed);
  const c010 = hash3i(x0, y0 + 1, z0, seed), c110 = hash3i(x0 + 1, y0 + 1, z0, seed);
  const c001 = hash3i(x0, y0, z0 + 1, seed), c101 = hash3i(x0 + 1, y0, z0 + 1, seed);
  const c011 = hash3i(x0, y0 + 1, z0 + 1, seed), c111 = hash3i(x0 + 1, y0 + 1, z0 + 1, seed);
  const x00 = lerp(c000, c100, fx), x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx), x11 = lerp(c011, c111, fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

// ---------------------------------------------------------------- overworld
export function makeTerrain(seed) {
  const temperature = (x, z) => fbm2(x * 0.0026 + 1000, z * 0.0026 + 2000, seed + 7, 3);
  const moisture = (x, z) => fbm2(x * 0.0030 + 3000, z * 0.0030 + 4000, seed + 8, 3);
  const weird = (x, z) => fbm2(x * 0.006 + 5000, z * 0.006 + 6000, seed + 9, 2);

  function heightAt(x, z) {
    const c = fbm2(x * 0.0038, z * 0.0038, seed + 1, 4);
    const cont = Math.max(0, Math.min(1, (c - 0.5) * 2.7 + 0.5));
    const hills = fbm2(x * 0.013, z * 0.013, seed + 2, 3);
    const ridge = Math.pow(fbm2(x * 0.006, z * 0.006, seed + 3, 3), 3.0);
    const grain = (fbm2(x * 0.11, z * 0.11, seed + 4, 2) - 0.5) * 3.4 +
                  (fbm2(x * 0.31, z * 0.31, seed + 5, 2) - 0.5) * 1.5;
    let h = 36 + cont * 54 + hills * 7 + ridge * 30 * cont + grain;
    if (h < SEA + 4) h = SEA + 4 - Math.pow(SEA + 4 - h, 0.86);
    return Math.max(4, Math.min(HEIGHT - 14, Math.floor(h)));
  }

  function biomeNameAt(x, z) {
    const h = heightAt(x, z);
    const t = temperature(x, z), m = moisture(x, z);
    if (h < SEA - 8) return 'ocean';
    if (h <= SEA + 1) return 'beach';
    if (h > 104) return 'stony_peaks';
    if (h > 92) return 'mountains';
    if (m > 0.8 && h < SEA + 8 && t > 0.45) return 'mushroom';
    if (t < 0.31) return m > 0.52 ? 'snowy_taiga' : 'snowy_plains';
    if (t > 0.72 && m < 0.34) return weird(x, z) > 0.5 ? 'badlands' : 'desert';
    if (t > 0.63 && m < 0.42) return 'desert';
    if (t > 0.62 && m < 0.55) return 'savanna';
    if (t > 0.58 && m > 0.72) return 'jungle';
    if (m > 0.70) return 'swamp';
    if (m > 0.56) {
      if (t < 0.46) return 'taiga';
      const w = weird(x, z);
      if (w > 0.62) return 'dark_forest';
      if (w < 0.34) return 'birch_forest';
      return 'forest';
    }
    return 'plains';
  }
  const biomeAt = biomeNameAt;
  const biome = (x, z) => BIOMES[biomeNameAt(x, z)] || BIOMES.plains;
  const biomeIdAt = (x, z) => biome(x, z).id;
  // one height sample, reused for both the column and its biome
  function columnAt(x, z) {
    const h = heightAt(x, z);
    const t = temperature(x, z), m = moisture(x, z);
    let name;
    if (h < SEA - 8) name = 'ocean';
    else if (h <= SEA + 1) name = 'beach';
    else if (h > 104) name = 'stony_peaks';
    else if (h > 92) name = 'mountains';
    else if (m > 0.8 && h < SEA + 8 && t > 0.45) name = 'mushroom';
    else if (t < 0.31) name = m > 0.52 ? 'snowy_taiga' : 'snowy_plains';
    else if (t > 0.72 && m < 0.34) name = weird(x, z) > 0.5 ? 'badlands' : 'desert';
    else if (t > 0.63 && m < 0.42) name = 'desert';
    else if (t > 0.62 && m < 0.55) name = 'savanna';
    else if (t > 0.58 && m > 0.72) name = 'jungle';
    else if (m > 0.70) name = 'swamp';
    else if (m > 0.56) {
      if (t < 0.46) name = 'taiga';
      else {
        const w = weird(x, z);
        name = w > 0.62 ? 'dark_forest' : w < 0.34 ? 'birch_forest' : 'forest';
      }
    } else name = 'plains';
    return { h, biome: name, id: BIOMES[name].id };
  }

  function surfaceFor(biomeName, h, x, z) {
    const bi = BIOMES[biomeName] || BIOMES.plains;
    // beaches have their own rules around the waterline
    if (h <= SEA + 1 && h >= SEA - 5 && bi.top !== 'snow') return 'sand';
    return bi.top;
  }
  function subFor(biomeName, h, y) {
    const bi = BIOMES[biomeName] || BIOMES.plains;
    if (biomeName === 'badlands') {
      const bands = ['terracotta', 'orange_terracotta', 'yellow_terracotta', 'brown_terracotta', 'red_sand', 'terracotta'];
      return bands[((y + h) >> 2) % bands.length];
    }
    if (biomeName === 'desert') return y > h - 6 ? 'sand' : 'sandstone';
    if (biomeName === 'mountains' || biomeName === 'stony_peaks') return 'stone';
    if (biomeName === 'snowy_taiga' || biomeName === 'snowy_plains') return y > h - 5 ? 'dirt' : 'stone';
    return bi.sub;
  }

  function caveAt(x, y, z) {
    if (y < 6) return false;
    const n = noise3(x * 0.055, y * 0.085, z * 0.055, seed + 21);
    const n2 = noise3(x * 0.032, y * 0.05, z * 0.032, seed + 22);
    return n > 0.63 && n2 > 0.46;
  }

  function oreAt(x, y, z) {
    if (y > 74) return 0;
    const r = hash3i(x, y, z, seed + 31);
    const r2 = hash3i(x, y, z, seed + 32);
    if (y < 16 && r < 0.0014) return B.DIAMOND_ORE;
    if (y < 40 && r < 0.0022 && r2 < 0.5) return B.EMERALD_ORE;
    if (y < 24 && r < 0.0042) return B.GOLD_ORE;
    if (y < 32 && r < 0.006) return B.LAPIS_ORE;
    if (y < 18 && r < 0.010) return B.REDSTONE_ORE;
    if (y < 56 && r < 0.014) return B.IRON_ORE;
    if (y < 70 && r < 0.020 && r2 < 0.7) return B.COPPER_ORE;
    if (y < 70 && r < 0.030) return B.COAL_ORE;
    return 0;
  }

  return {
    seed, BIOMES,
    heightAt, biomeAt, biomeNameAt, biomeIdAt, biome, columnAt, surfaceFor, subFor, caveAt, oreAt,
    temperature, moisture, hash2i, hash3i,
  };
}

// ---------------------------------------------------------------- nether
// A hollow slab between a jagged floor and ceiling, with a lava sea and
// four regions that recolour the ground like the Nether's biomes.
export const NETHER_BIOMES = {
  wastes:  { id: 0, top: 'netherrack', fog: '#3a0d0d' },
  soulsand:{ id: 1, top: 'soul_soil', fog: '#2a2a3a' },
  crimson: { id: 2, top: 'crimson_nylium', fog: '#3a0d16' },
  warped:  { id: 3, top: 'warped_nylium', fog: '#0d2a2a' },
  basalt:  { id: 4, top: 'basalt', fog: '#2a2a30' },
};

// ---------------------------------------------------------------- the End
// A central island of end stone around the origin, plus a ring of outer
// islands (with end cities) far away across the void.
export const END_RADIUS = 54;
export const END_CELL = 240;
export const END_RING_IN = 880;
export const END_RING_OUT = 2400;

function endCellInfo(cx, cz, seed) {
  const jx = hash2i(cx, cz, seed + 701);
  const jz = hash2i(cx, cz, seed + 702);
  const rr = hash2i(cx, cz, seed + 703);
  const city = hash2i(cx, cz, seed + 704);
  const base = hash2i(cx, cz, seed + 705);
  const x = Math.round(cx * END_CELL + 40 + jx * (END_CELL - 80));
  const z = Math.round(cz * END_CELL + 40 + jz * (END_CELL - 80));
  const dist = Math.hypot(x, z);
  if (dist < END_RING_IN || dist > END_RING_OUT) return null;
  const r = 26 + Math.floor(rr * 44);
  return { cx, cz, x, z, r, dist, base: Math.floor(base * 8), city: city < 0.55 };
}

export function makeEndTerrain(seed) {
  function edgeAt(x, z) {
    const a = Math.atan2(z, x);
    const n = fbm2(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, seed + 301, 3);
    return END_RADIUS + (n - 0.5) * 14;
  }
  // the outer island whose jittered edge covers (x, z), or null
  function islandAt(x, z) {
    const cx = Math.floor(x / END_CELL), cz = Math.floor(z / END_CELL);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const info = endCellInfo(cx + dx, cz + dz, seed);
        if (!info) continue;
        if (Math.hypot(x - info.x, z - info.z) <= info.r + 9) return info;
      }
    }
    return null;
  }
  function islandsNear(x, z, range) {
    const out = [];
    const c0x = Math.floor((x - range) / END_CELL), c1x = Math.floor((x + range) / END_CELL);
    const c0z = Math.floor((z - range) / END_CELL), c1z = Math.floor((z + range) / END_CELL);
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      const info = endCellInfo(cx, cz, seed);
      if (info) out.push(info);
    }
    return out;
  }
  function outerHeight(info, x, z) {
    const d = Math.hypot(x - info.x, z - info.z);
    const jag = (fbm2(x * 0.055, z * 0.055, seed + 711, 2) - 0.5) * 12;
    const rEff = info.r + jag;
    if (d > rEff) return -1;
    const n = fbm2(x * 0.045, z * 0.045, seed + 712, 3);
    const rim = Math.max(0, 1 - d / Math.max(8, rEff));
    const h = 58 + info.base + (n - 0.5) * 10 + Math.pow(rim, 1.5) * 8;
    return Math.max(52, Math.min(82, Math.floor(h)));
  }
  function heightAt(x, z) {
    const d = Math.hypot(x, z);
    const edge = edgeAt(x, z);
    if (d <= edge) {
      const n = fbm2(x * 0.055, z * 0.055, seed + 302, 3);
      let h = 60 + (n - 0.5) * 8 + Math.max(0, 1 - d / edge) * 5;
      return Math.max(52, Math.min(74, Math.floor(h)));
    }
    const info = islandAt(x, z);
    if (info) {
      const h = outerHeight(info, x, z);
      if (h > 0) return h;
    }
    return -1;
  }
  function bottomAt(x, z, h) {
    const n = fbm2(x * 0.08 + 50, z * 0.08 + 50, seed + 303, 2);
    return Math.max(8, h - 12 - Math.floor(n * 10));
  }
  // Gateways ring the main island. Walking into one crosses the void to an
  // outer island (and its return gateway brings you back).
  function outerIslands() {
    const list = [];
    const n = Math.ceil(END_RING_OUT / END_CELL) + 1;
    for (let cz = -n; cz <= n; cz++) for (let cx = -n; cx <= n; cx++) {
      const info = endCellInfo(cx, cz, seed);
      if (info) list.push(info);
    }
    return list.sort((a, b) => a.dist - b.dist);
  }
  function gateways() {
    const islands = outerIslands();
    const used = new Set();
    const out = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.31;
      let best = null, bestScore = Infinity;
      for (const info of islands) {
        const key = info.cx + ',' + info.cz;
        if (used.has(key)) continue;
        const ang = Math.atan2(info.z, info.x);
        const da = Math.abs(((ang - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da > 0.5) continue;
        const score = (info.city ? 0 : 2.2) + da * 3 + Math.abs(info.dist - 1150) / 1400;
        if (score < bestScore) { bestScore = score; best = info; }
      }
      if (!best) continue;
      used.add(best.cx + ',' + best.cz);
      const gx = Math.round(Math.cos(a) * 44), gz = Math.round(Math.sin(a) * 44);
      const gy = heightAt(gx, gz);
      if (gy < 0) continue;
      const hh = heightAt(best.x, best.z);
      if (hh < 0) continue;
      const rx = best.x + 12, rz = best.z;
      const ry = Math.max(1, heightAt(rx, rz)) + 1;
      const ax = rx, az = rz + 5;
      const ay = Math.max(1, heightAt(ax, az)) + 1;
      out.push({
        i, x: gx, y: gy + 1, z: gz,
        tx: ax + 0.5, ty: ay, tz: az + 0.5,
        rx, ry, rz,
        bx: gx + 0.5, by: gy + 1, bz: gz + 3.5,
        island: { x: best.x, z: best.z, r: best.r, city: best.city },
      });
    }
    return out;
  }
  const biomeNameAt = () => 'end';
  return { seed, heightAt, bottomAt, edgeAt, islandAt, islandsNear, gateways, biomeNameAt, biomeAt: biomeNameAt, hash2i, hash3i };
}

export function makeNetherTerrain(seed) {
  function heightAt(x, z) {
    const base = fbm2(x * 0.017, z * 0.017, seed + 101, 3);
    const bump = fbm2(x * 0.06, z * 0.06, seed + 102, 2);
    let h = 40 + (base - 0.5) * 26 + (bump - 0.5) * 7;
    return Math.max(27, Math.min(62, Math.floor(h)));
  }
  function ceilingAt(x, z) {
    const c = fbm2(x * 0.013 + 500, z * 0.013 + 500, seed + 103, 3);
    return Math.max(84, Math.min(114, Math.floor(96 + (c - 0.5) * 22)));
  }
  function caveAt(x, y, z) {
    const n = noise3(x * 0.06, y * 0.09, z * 0.06, seed + 121);
    const n2 = noise3(x * 0.031, y * 0.048, z * 0.031, seed + 122);
    return n > 0.64 && n2 > 0.48;
  }
  function oreAt(x, y, z) {
    if (hash3i(x, y, z, seed + 131) < 0.016) return B.NETHER_QUARTZ_ORE;
    if (hash3i(x, y, z, seed + 132) < 0.01) return B.NETHER_GOLD_ORE;
    if (y < 20 && hash3i(x, y, z, seed + 133) < 0.004) return B.ANCIENT_DEBRIS;
    return 0;
  }
  function biomeNameAt(x, z) {
    const t = fbm2(x * 0.0035 + 700, z * 0.0035 + 900, seed + 141, 2);
    const m = fbm2(x * 0.004 + 300, z * 0.004 + 100, seed + 142, 2);
    if (m > 0.68) return 'soulsand';
    if (t > 0.66) return 'crimson';
    if (t < 0.34) return 'warped';
    if (m < 0.3) return 'basalt';
    return 'wastes';
  }
  const biomeAt = biomeNameAt;
  const biome = (x, z) => NETHER_BIOMES[biomeNameAt(x, z)] || NETHER_BIOMES.wastes;

  return {
    seed, heightAt, ceilingAt, caveAt, oreAt, biomeNameAt, biome, biomeAt,
    lavaLevel: NETHER_LAVA, hash2i, hash3i,
  };
}
