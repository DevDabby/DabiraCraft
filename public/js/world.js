// Chunk storage and world generation (terrain math lives in terrain.mjs).
import { B, BLOCKS } from './blocks.js';
import { makeTerrain, makeNetherTerrain, makeEndTerrain, BIOMES, HEIGHT, SEA, NETHER_LAVA, NETHER_BIOMES } from './terrain.mjs';
import { makeStructures } from './structures.js';

export { HEIGHT, SEA };

export const CHUNK = 16;
const SURFACE_ID = {
  grass: B.GRASS_BLOCK, snow: B.SNOW_BLOCK, sand: B.SAND, red_sand: B.RED_SAND,
  mycelium: B.MYCELIUM, stone: B.STONE, dirt: B.DIRT, gravel: B.GRAVEL,
};
B.topBlockId = (name) => SURFACE_ID[name] || B[name.toUpperCase()] || B.GRASS_BLOCK;
const idx = (x, y, z) => x + CHUNK * (z + CHUNK * y);
export const chunkKey = (cx, cz) => cx + ',' + cz;

// ---------------------------------------------------------------- cave noise
function hash3i(x, y, z, seed) {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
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

// One coarse lattice per chunk, trilinearly interpolated: ~800 noise reads
// instead of 65k, which is what made chunks stutter while flying.
function caveSampler(seed, ox, oz) {
  const SX = 6, SZ = 6, SY = 18, STEP = 4, YSTEP = 8;
  const a = new Float32Array(SX * SZ * SY);
  const b = new Float32Array(SX * SZ * SY);
  for (let iy = 0; iy < SY; iy++) {
    for (let iz = 0; iz < SZ; iz++) {
      for (let ix = 0; ix < SX; ix++) {
        const wx = ox + ix * STEP, wy = iy * YSTEP, wz = oz + iz * STEP;
        const k = ix + SX * (iz + SZ * iy);
        a[k] = noise3(wx * 0.055, wy * 0.085, wz * 0.055, seed + 21);
        b[k] = noise3(wx * 0.032, wy * 0.05, wz * 0.032, seed + 22);
      }
    }
  }
  return (lx, y, lz) => {
    const fx = lx / STEP, fy = y / YSTEP, fz = lz / STEP;
    const x0 = Math.min(SX - 2, fx | 0), y0 = Math.min(SY - 2, fy | 0), z0 = Math.min(SZ - 2, fz | 0);
    const tx = fx - x0, ty = fy - y0, tz = fz - z0;
    let na = 0, nb = 0;
    for (let k = 0; k < 8; k++) {
      const dx = k & 1, dy = (k >> 1) & 1, dz = (k >> 2) & 1;
      const w = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
      const i = (x0 + dx) + SX * ((z0 + dz) + SZ * (y0 + dy));
      na += a[i] * w; nb += b[i] * w;
    }
    return na > 0.63 && nb > 0.46;
  };
}

// ---------------------------------------------------------------- trees
const TREE_DENSITY = {
  forest: 0.055, birch_forest: 0.05, dark_forest: 0.075, taiga: 0.06, snowy_taiga: 0.045,
  plains: 0.006, savanna: 0.012, jungle: 0.07, swamp: 0.03, mountains: 0.012,
  snowy_plains: 0.004, mushroom: 0.05, badlands: 0.002, beach: 0, ocean: 0, desert: 0,
  stony_peaks: 0,
};

function makeTreePlacer(put, hash2i, seed) {
  const leafAt = (x, y, z, id) => put(x, y, z, id, false, true);
  const logAt = (x, y, z, id) => put(x, y, z, id, true);

  return function growTree(kind, x, y, z, r) {
    if (kind === 'cactus') {
      const hh = 1 + ((r * 3) | 0);
      for (let i = 0; i < hh; i++) logAt(x, y + i, z, B.CACTUS);
      return;
    }
    if (kind === 'dead') return;
    if (kind === 'mushroom') {
      const big = r > 0.5;
      const stemH = big ? 4 + ((r * 3) | 0) : 2;
      const cap = big ? B.RED_MUSHROOM : B.BROWN_MUSHROOM;
      for (let i = 0; i < stemH; i++) logAt(x, y + i, z, B.MUSHROOM_STEM || B.OAK_LOG);
      const cy = y + stemH;
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        leafAt(x + dx, cy, z + dz, cap);
        if (Math.abs(dx) < 2 && Math.abs(dz) < 2) leafAt(x + dx, cy + 1, z + dz, cap);
      }
      return;
    }
    if (kind === 'spruce') {
      const trunk = 6 + ((r * 4) | 0);
      for (let i = 0; i < trunk; i++) logAt(x, y + i, z, B.SPRUCE_LOG);
      for (let layer = 0; layer < 7; layer++) {
        const yy = y + 2 + layer;
        const rad = Math.max(0, 3 - layer * 0.55);
        for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
          if (Math.hypot(dx, dz) <= rad) leafAt(x + dx, yy, z + dz, B.SPRUCE_LEAVES);
        }
      }
      leafAt(x, y + trunk, z, B.SPRUCE_LEAVES);
      leafAt(x, y + trunk + 1, z, B.SPRUCE_LEAVES);
      return;
    }
    if (kind === 'dark_oak') {
      const trunk = 5 + ((r * 3) | 0);
      for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++)
        for (let i = 0; i < trunk; i++) logAt(x + dx, y + i, z + dz, B.DARK_OAK_LOG);
      const top = y + trunk;
      for (let dy = -1; dy <= 2; dy++) {
        const rad = dy >= 1 ? 2 : 3;
        for (let dx = -rad; dx <= rad + 1; dx++) for (let dz = -rad; dz <= rad + 1; dz++) {
          if (Math.abs(dx) === rad + 1 && Math.abs(dz) === rad + 1) continue;
          leafAt(x + dx, top + dy, z + dz, B.DARK_OAK_LEAVES);
        }
      }
      return;
    }
    if (kind === 'acacia') {
      const trunk = 4 + ((r * 2) | 0);
      const lean = r > 0.5 ? 1 : -1;
      for (let i = 0; i < trunk; i++) logAt(x + (i > 2 ? lean : 0), y + i, z, B.ACACIA_LOG);
      const tx = x + lean, ty = y + trunk;
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > 4) continue;
        leafAt(tx + dx, ty, z + dz, B.ACACIA_LEAVES);
        if (Math.abs(dx) + Math.abs(dz) < 3) leafAt(tx + dx, ty + 1, z + dz, B.ACACIA_LEAVES);
      }
      return;
    }
    if (kind === 'jungle') {
      const trunk = 8 + ((r * 5) | 0);
      for (let i = 0; i < trunk; i++) logAt(x, y + i, z, B.JUNGLE_LOG);
      const top = y + trunk;
      for (let dy = -1; dy <= 1; dy++) {
        const rad = dy === 0 ? 3 : 2;
        for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad) continue;
          leafAt(x + dx, top + dy, z + dz, B.JUNGLE_LEAVES);
        }
      }
      for (let i = 0; i < 4; i++) {
        const vy = top - 1 - ((hash2i(x + i, z, seed + 9) * trunk) | 0);
        leafAt(x + ((i % 3) - 1), vy, z + ((i % 2) ? 1 : -1), B.VINE);
      }
      return;
    }
    if (kind === 'swamp_oak') {
      const trunk = 4 + ((r * 3) | 0);
      for (let i = 0; i < trunk; i++) logAt(x, y + i, z, B.OAK_LOG);
      const top = y + trunk;
      for (let dy = -1; dy <= 1; dy++) {
        const rad = dy === 0 ? 2 : 1;
        for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) leafAt(x + dx, top + dy, z + dz, B.OAK_LEAVES);
      }
      for (let i = 0; i < 3; i++) leafAt(x + (i - 1), top - 2, z + 1, B.VINE);
      return;
    }
    // oak / birch
    const birch = kind === 'birch';
    const log = birch ? B.BIRCH_LOG : B.OAK_LOG;
    const leaf = birch ? B.BIRCH_LEAVES : B.OAK_LEAVES;
    const trunk = (birch ? 5 : 4) + ((r * 3) | 0);
    for (let i = 0; i < trunk; i++) logAt(x, y + i, z, log);
    put(x, y - 1, z, B.DIRT, true);
    const top = y + trunk;
    for (let dy = -2; dy <= 1; dy++) {
      const rad = dy < 0 ? 2 : 1;
      for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
        if (Math.abs(dx) === rad && Math.abs(dz) === rad) {
          if (dy === 1 || hash3i(x + dx, top + dy, z + dz, seed + 9) < 0.5) continue;
        }
        leafAt(x + dx, top + dy, z + dz, leaf);
      }
    }
    leafAt(x, top + 1, z, leaf);
  };
}

// ---------------------------------------------------------------- overworld gen
export function makeWorldGen(seed) {
  const terrain = makeTerrain(seed);
  const structures = makeStructures(seed, terrain, 'overworld');
  const { heightAt, columnAt, subFor } = terrain;
  const PAD = 4;
  const PD = CHUNK + PAD * 2;

  function generateChunk(cx, cz) {
    const blocks = new Uint8Array(CHUNK * CHUNK * HEIGHT);
    const biomes = new Uint8Array(CHUNK * CHUNK);
    const ox = cx * CHUNK, oz = cz * CHUNK;
    const caveAt = caveSampler(seed, ox, oz);
    let top = 0;

    // padded height/biome table
    const hg = new Int16Array(PD * PD);
    const bg = new Array(PD * PD);
    for (let dz = 0; dz < PD; dz++) {
      for (let dx = 0; dx < PD; dx++) {
        const info = columnAt(ox + dx - PAD, oz + dz - PAD);
        hg[dx + PD * dz] = info.h;
        bg[dx + PD * dz] = info.biome;
      }
    }
    const H = (x, z) => hg[(x + PAD) + PD * (z + PAD)];
    const BIO = (x, z) => bg[(x + PAD) + PD * (z + PAD)];

    const put = (wx, wy, wz, id, overwrite = false, soft = false) => {
      if (wy < 0 || wy >= HEIGHT) return;
      const lx = wx - ox, lz = wz - oz;
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) return;
      const i = idx(lx, wy, lz);
      if (!overwrite && id !== 0 && blocks[i] !== 0) {
        if (soft) { const cur = blocks[i]; if (cur !== B.OAK_LEAVES && cur !== B.BIRCH_LEAVES && cur !== B.SPRUCE_LEAVES && cur !== B.JUNGLE_LEAVES && cur !== B.ACACIA_LEAVES && cur !== B.DARK_OAK_LEAVES && cur !== B.VINE && cur !== B.TALL_GRASS && cur !== B.POPPY && cur !== B.DANDELION && cur !== B.OXEYE_DAISY && cur !== B.CORNFLOWER && cur !== B.FERN) return; }
        else return;
      }
      blocks[i] = id;
      if (id && wy > top) top = wy;
    };

    // ---- columns
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = ox + lx, wz = oz + lz;
        const h = H(lx, lz);
        const biomeName = BIO(lx, lz);
        biomes[lx + CHUNK * lz] = BIOMES[biomeName].id;
        const topBlock = terrain.surfaceFor(biomeName, h, wx, wz);
        const beach = h <= SEA + 1;
        const snowy = biomeName === 'snowy_plains' || biomeName === 'snowy_taiga';

        for (let y = 0; y <= Math.max(h, SEA) + 1 && y < HEIGHT; y++) {
          let b = 0;
          if (y === 0 || (y < 3 && hash3i(wx, y, wz, seed + 61) < 0.5)) b = B.BEDROCK;
          else if (y < h - 4) {
            b = B.STONE;
            if (y > 5 && caveAt(lx, y, lz)) b = 0;
            if (b === B.STONE) { const o = terrain.oreAt(wx, y, wz); if (o) b = o; }
          } else if (y < h - 1) {
            const sub = subFor(biomeName, h, y);
            b = B[sub.toUpperCase()] || B.STONE;
            if (biomeName === 'badlands') b = B[sub.toUpperCase()];
          } else if (y === h - 1) {
            b = B.topBlockId(topBlock);
            if (beach && biomeName !== 'snowy_plains' && biomeName !== 'snowy_taiga') {
              b = hash3i(wx, y, wz, seed + 71) < 0.22 ? B.GRAVEL : B.SAND;
            }
            if (h - 1 < 4) b = B.BEDROCK;
          } else if (y < SEA) {
            b = B.WATER;
            if (snowy && y === SEA - 1) b = B.ICE;
          }
          if (b) blocks[idx(lx, y, lz)] = b;
          if (b && y > top) top = y;
        }
        // cave openings under the sea let water in — plug the top layer
        if (h - 1 < SEA && blocks[idx(lx, h - 1, lz)] === 0) blocks[idx(lx, h - 1, lz)] = B.GRAVEL;
      }
    }

    // ---- trees and ground cover
    const growTree = makeTreePlacer(put, terrain.hash2i, seed);
    const leafBlocks = new Set([B.OAK_LEAVES, B.BIRCH_LEAVES, B.SPRUCE_LEAVES, B.JUNGLE_LEAVES, B.ACACIA_LEAVES, B.DARK_OAK_LEAVES]);

    for (let dz = -PAD; dz < CHUNK + PAD; dz++) {
      for (let dx = -PAD; dx < CHUNK + PAD; dx++) {
        const wx = ox + dx, wz = oz + dz;
        const h = H(dx, dz);
        const biomeName = BIO(dx, dz);
        if (h <= SEA + 1) continue;
        const gi = idx(dx, h - 1, dz);
        if (dx >= 0 && dx < CHUNK && dz >= 0 && dz < CHUNK) {
          const ground = blocks[gi];
          if (ground !== B.GRASS_BLOCK && ground !== B.PODZOL && ground !== B.MYCELIUM && ground !== B.SNOW_BLOCK && ground !== B.SAND && ground !== B.RED_SAND) continue;
        } else {
          continue;
        }
        const r = terrain.hash2i(wx, wz, seed + 55);
        const density = TREE_DENSITY[biomeName] || 0;
        if (r < density) {
          const rr = terrain.hash2i(wx, wz, seed + 56);
          let kind = BIOMES[biomeName].tree;
          if (kind === 'oak' && rr > 0.82) kind = 'birch';
          if (kind) growTree(kind, wx, h, wz, rr);
          continue;
        }
        // flowers / grass / mushrooms / cane
        const r2 = terrain.hash2i(wx, wz, seed + 57);
        const ground = blocks[gi];
        if (biomeName === 'desert') {
          if (r2 < 0.006) put(wx, h, wz, B.DEAD_BUSH);
          else if (r2 < 0.009) growTree('cactus', wx, h, wz, r2);
        } else if (biomeName === 'badlands') {
          if (r2 < 0.012) put(wx, h, wz, B.DEAD_BUSH);
        } else if (biomeName === 'mushroom') {
          if (r2 < 0.12) put(wx, h, wz, r2 < 0.06 ? B.RED_MUSHROOM : B.BROWN_MUSHROOM);
        } else if (biomeName === 'swamp' || biomeName === 'dark_forest') {
          if (r2 < 0.05) put(wx, h, wz, B.BROWN_MUSHROOM);
          else if (r2 < 0.08) put(wx, h, wz, B.RED_MUSHROOM);
          else if (r2 < 0.16) put(wx, h, wz, B.TALL_GRASS);
        } else if (biomeName === 'jungle') {
          if (r2 < 0.2) put(wx, h, wz, B.TALL_GRASS);
          else if (r2 < 0.24) put(wx, h, wz, B.FERN);
          else if (r2 < 0.255) put(wx, h, wz, B.MELON);
        } else if (biomeName === 'snowy_plains' || biomeName === 'snowy_taiga') {
          if (r2 < 0.05) put(wx, h, wz, B.FERN);
        } else if (ground === B.GRASS_BLOCK || ground === B.PODZOL) {
          if (r2 < 0.055) put(wx, h, wz, B.TALL_GRASS);
          else if (r2 < 0.075) put(wx, h, wz, B.FERN);
          else if (r2 < 0.088) put(wx, h, wz, [B.POPPY, B.DANDELION, B.OXEYE_DAISY, B.CORNFLOWER][(r2 * 1000) % 4 | 0]);
          else if (r2 < 0.0895) put(wx, h, wz, B.PUMPKIN);
          // sugar cane hugs water
          if (r2 > 0.985 && dx > 1 && dx < CHUNK - 2 && dz > 1 && dz < CHUNK - 2) {
            let nearWater = false;
            for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
              const nb = blocks[idx(dx + ax, h - 1, dz + az)];
              if (nb === B.WATER) { nearWater = true; break; }
            }
            if (nearWater) put(wx, h, wz, B.SUGAR_CANE);
          }
        }
        if (biomeName === 'taiga' && ground === B.GRASS_BLOCK && r2 > 0.92) put(wx, h - 1, wz, B.PODZOL, true);
      }
    }

    // ---- structures last, so they win over decoration
    structures.applyChunk(blocks, cx, cz, put);

    return { blocks, biomes, top };
  }

  return { generateChunk, terrain, structures };
}

// ---------------------------------------------------------------- end gen
export function makeEndGen(seed) {
  const terrain = makeEndTerrain(seed);
  const gateways = terrain.gateways();
  const pillars = Array.from({ length: 10 }, (_, i) => ({
    x: Math.round(Math.cos((i / 10) * Math.PI * 2) * 33),
    z: Math.round(Math.sin((i / 10) * Math.PI * 2) * 33),
    top: 12 + (i % 4) * 2,
  }));

  function generateChunk(cx, cz) {
    const blocks = new Uint8Array(CHUNK * CHUNK * HEIGHT);
    const biomes = new Uint8Array(CHUNK * CHUNK);
    const ox = cx * CHUNK, oz = cz * CHUNK;
    let top = 0;

    const put = (wx, wy, wz, id) => {
      if (wx < ox || wx >= ox + CHUNK || wz < oz || wz >= oz + CHUNK) return;
      if (wy < 1 || wy >= HEIGHT) return;
      blocks[idx(wx - ox, wy, wz - oz)] = id;
      if (wy > top) top = wy;
    };

    const cities = terrain.islandsNear(ox + 8, oz + 8, 110).filter((i) => i.city);

    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = ox + lx, wz = oz + lz;
        const h = terrain.heightAt(wx, wz);
        if (h < 0) continue;
        const bottom = terrain.bottomAt(wx, wz, h);
        for (let y = bottom; y <= h; y++) {
          blocks[idx(lx, y, lz)] = B.END_STONE;
          if (y > top) top = y;
        }
        // a little roughness on the underside
        if (hash3i(wx, bottom, wz, seed + 311) < 0.25 && bottom > 1) blocks[idx(lx, bottom - 1, lz)] = B.END_STONE;
      }
    }

    // chorus plants grow on the outer islands
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = ox + lx, wz = oz + lz;
        if (!terrain.islandAt(wx, wz)) continue;
        if (hash3i(wx, 3, wz, seed + 331) > 0.03) continue;
        const h = terrain.heightAt(wx, wz);
        if (h < 0) continue;
        if (cities.some((c) => Math.hypot(wx - c.x, wz - c.z) < 13)) continue;
        const n = 2 + (hash3i(wx, 5, wz, seed + 332) * 3 | 0);
        for (let k = 1; k <= n; k++) put(wx, h + k, wz, B.CHORUS_PLANT);
        put(wx, h + n + 1, wz, B.CHORUS_FLOWER);
      }
    }

    // obsidian towers with a small crystal platform on top
    for (const p of pillars) {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const wx = p.x + dx, wz = p.z + dz;
        if (wx < ox || wx >= ox + CHUNK || wz < oz || wz >= oz + CHUNK) continue;
        const h = terrain.heightAt(p.x, p.z);
        if (h < 0) continue;
        const edge = Math.abs(dx) === 1 || Math.abs(dz) === 1;
        const tall = edge ? 8 : p.top;
        for (let y = h; y <= h + tall; y++) {
          blocks[idx(wx - ox, y, wz - oz)] = B.OBSIDIAN;
          if (y > top) top = y;
        }
        if (!edge) {
          blocks[idx(wx - ox, h + p.top + 1, wz - oz)] = B.GLOWSTONE;
          if (h + p.top + 1 > top) top = h + p.top + 1;
        }
      }
    }

    // end cities on the outer islands
    for (const city of cities) paintCity(put, terrain, city);

    // end gateways (main island ring and the return gateway on each island)
    for (const g of gateways) {
      paintGateway(put, g.x, g.y, g.z);
      paintGateway(put, g.rx, g.ry, g.rz);
    }

    return { blocks, biomes, top };
  }
  return { generateChunk, terrain, dim: 'end' };
}

function paintGateway(put, x, y, z) {
  put(x, y, z, B.END_GATEWAY);
  put(x, y + 1, z, B.END_GATEWAY);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    put(x + dx, y - 1, z + dz, B.BEDROCK);
    put(x + dx, y, z + dz, B.BEDROCK);
  }
}

// A purpur tower: three stacked storeys, a chest at the bottom and end rods
// on the platform corners.
function paintCity(put, terrain, city) {
  const bx = city.x, bz = city.z;
  const h = terrain.heightAt(bx, bz);
  if (h < 0) return;
  const y0 = h + 1;

  const R = 7;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    if (Math.abs(dx) === R && Math.abs(dz) === R) continue;
    put(bx + dx, y0, bz + dz, B.END_STONE_BRICKS);
  }
  for (const [dx, dz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) put(bx + dx, y0 + 1, bz + dz, B.END_ROD);

  for (let y = y0 + 1; y <= y0 + 6; y++) {
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      const edge = Math.abs(dx) === 6 || Math.abs(dz) === 6;
      if (!edge) continue;
      if (dz === 6 && Math.abs(dx) <= 1 && y <= y0 + 3) continue;     // doorway
      const corner = Math.abs(dx) === 6 && Math.abs(dz) === 6;
      if (!corner && (y === y0 + 3 || y === y0 + 5) && (Math.abs(dx) % 3 === 0 || Math.abs(dz) % 3 === 0)) continue; // windows
      put(bx + dx, y, bz + dz, corner ? B.PURPUR_PILLAR : B.PURPUR_BLOCK);
    }
  }
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) put(bx + dx, y0 + 7, bz + dz, B.PURPUR_BLOCK);
  put(bx, y0 + 1, bz, B.CHEST);

  for (let y = y0 + 8; y <= y0 + 12; y++) {
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      if (!edge) continue;
      if (y === y0 + 10 && (Math.abs(dx) === 2 || Math.abs(dz) === 2)) continue;
      put(bx + dx, y, bz + dz, Math.abs(dx) === 3 && Math.abs(dz) === 3 ? B.PURPUR_PILLAR : B.PURPUR_BLOCK);
    }
  }
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) put(bx + dx, y0 + 13, bz + dz, B.PURPUR_BLOCK);

  for (let y = y0 + 14; y <= y0 + 17; y++) {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dz === 0 && y < y0 + 17) continue;
      put(bx + dx, y, bz + dz, B.PURPUR_BLOCK);
    }
  }
  put(bx, y0 + 18, bz, B.END_ROD);
}

// ---------------------------------------------------------------- nether gen
export function makeNetherGen(seed) {
  const terrain = makeNetherTerrain(seed);
  const structures = makeStructures(seed, terrain, 'nether');
  const { heightAt, ceilingAt, hash2i, hash3i } = terrain;
  const PAD = 3, PD = CHUNK + PAD * 2;

  function generateChunk(cx, cz) {
    const blocks = new Uint8Array(CHUNK * CHUNK * HEIGHT);
    const biomes = new Uint8Array(CHUNK * CHUNK);
    const ox = cx * CHUNK, oz = cz * CHUNK;
    let top = 0;

    const put = (wx, wy, wz, id, overwrite = false) => {
      if (wy < 0 || wy >= HEIGHT) return;
      const lx = wx - ox, lz = wz - oz;
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK) return;
      const i = idx(lx, wy, lz);
      if (!overwrite && blocks[i] !== 0) return;
      blocks[i] = id;
      if (id && wy > top) top = wy;
    };

    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = ox + lx, wz = oz + lz;
        const floor = heightAt(wx, wz);
        const ceil = ceilingAt(wx, wz);
        const bname = terrain.biomeNameAt(wx, wz);
        biomes[lx + CHUNK * lz] = NETHER_BIOMES[bname].id;
        const topBlock = NETHER_BIOMES[bname].top;

        for (let y = 0; y < HEIGHT; y++) {
          let b = 0;
          if (y === 0 || y === HEIGHT - 1) b = B.BEDROCK;
          else if (y < floor) {
            b = B.NETHERRACK;
            if (y > floor - 4) {
              const want = B[topBlock.toUpperCase()];
              if (want !== undefined) b = want;
            }
            if (y > 4 && terrain.caveAt(wx, y, wz)) b = 0;
            if (b === B.NETHERRACK || b === B.SOUL_SOIL || b === B.BASALT || b === B.CRIMSON_NYLIUM || b === B.WARPED_NYLIUM) {
              const o = terrain.oreAt(wx, y, wz);
              if (o) b = o;
            }
          } else if (y > ceil) {
            b = B.NETHERRACK;
          } else if (y <= NETHER_LAVA && y >= floor) {
            b = B.LAVA;
          }
          if (b) blocks[idx(lx, y, lz)] = b;
          if (b && y > top) top = y;
        }
      }
    }

    // glowstone clusters hanging from the ceiling
    for (let dz = -2; dz < CHUNK + 2; dz++) {
      for (let dx = -2; dx < CHUNK + 2; dx++) {
        const wx = ox + dx, wz = oz + dz;
        if (hash2i(wx, wz, seed + 231) >= 0.035) continue;
        const cy = ceilingAt(wx, wz) - 1 - ((hash2i(wx, wz, seed + 232) * 3) | 0);
        const rad = 1 + ((hash2i(wx, wz, seed + 233) * 2) | 0);
        for (let dy = -1; dy <= 1; dy++) for (let ax = -rad; ax <= rad; ax++) for (let az = -rad; az <= rad; az++) {
          if (Math.hypot(ax, az) > rad + 0.2) continue;
          if (hash3i(wx + ax, cy + dy, wz + az, seed + 234) < 0.35) continue;
          put(wx + ax, cy + dy, wz + az, B.GLOWSTONE);
        }
      }
    }

    // crimson / warped forests, basalt pillars, soul fires
    for (let dz = 0; dz < CHUNK; dz++) {
      for (let dx = 0; dx < CHUNK; dx++) {
        const wx = ox + dx, wz = oz + dz;
        const h = heightAt(wx, wz);
        if (h <= NETHER_LAVA) continue;
        const bname = terrain.biomeNameAt(wx, wz);
        const r = hash2i(wx, wz, seed + 241);
        const surface = B[NETHER_BIOMES[bname].top.toUpperCase()];
        const putSafe = (x, y, z, id) => {
          const lx = x - ox, lz = z - oz;
          if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= HEIGHT) return;
          const cur = blocks[idx(lx, y, lz)];
          if (cur !== 0) return;
          blocks[idx(lx, y, lz)] = id;
          if (y > top) top = y;
        };
        if (bname === 'crimson' && r < 0.03) {
          const stem = (B.CRIMSON_STEM);
          const hh = 2 + ((r * 4) | 0);
          for (let i = 0; i < hh; i++) blocks[idx(dx, Math.min(HEIGHT - 2, h + i), dz)] = stem;
          putSafe(wx, h + hh, wz, B.SHROOMLIGHT);
          putSafe(wx + 1, h + hh - 1, wz, B.CRIMSON_STEM);
          putSafe(wx, h + hh, wz + 1, B.NETHER_WART_BLOCK);
          if (h + hh > top) top = h + hh;
        } else if (bname === 'warped' && r < 0.03) {
          const stem = (B.WARPED_STEM);
          const hh = 2 + ((r * 4) | 0);
          for (let i = 0; i < hh; i++) blocks[idx(dx, Math.min(HEIGHT - 2, h + i), dz)] = stem;
          putSafe(wx, h + hh, wz, B.SHROOMLIGHT);
          putSafe(wx - 1, h + hh - 1, wz, B.WARPED_STEM);
          if (h + hh > top) top = h + hh;
        } else if (bname === 'basalt' && r < 0.06) {
          const hh = 3 + ((r * 5) | 0);
          for (let i = 0; i < hh; i++) putSafe(wx, h + i, wz, B.BASALT);
        } else if (bname === 'soulsand' && r < 0.02) {
          putSafe(wx, h, wz, B.SOUL_SAND);
          if (r < 0.008) putSafe(wx, h + 1, wz, B.SOUL_SOIL);
        } else if (r > 0.994) {
          putSafe(wx, h, wz, B.MAGMA_BLOCK);
        }
        if (surface === B.BASALT && r > 0.9) put(wx, h - 1, wz, B.BLACKSTONE, true);
      }
    }

    structures.applyChunk(blocks, cx, cz, put);
    return { blocks, biomes, top };
  }

  return { generateChunk, terrain, structures, dim: 'nether' };
}

// ---------------------------------------------------------------- world
export class World {
  constructor(seed, dim = 'overworld') {
    this.seed = seed | 0;
    this.dim = dim;
    const gen = dim === 'nether' ? makeNetherGen(this.seed) : dim === 'end' ? makeEndGen(this.seed) : makeWorldGen(this.seed);
    this.gen = gen;
    this.terrain = gen.terrain;
    this.chunks = new Map();
    this.edits = new Map();
    this.pendingEdits = new Map();
  }

  recordEdit(x, y, z, id) {
    this.edits.set(x + ',' + y + ',' + z, id);
    const k = chunkKey(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
    let list = this.pendingEdits.get(k);
    if (!list) { list = []; this.pendingEdits.set(k, list); }
    list.push([x, y, z, id]);
  }

  applyChunkEdits(cx, cz, blocks) {
    const k = chunkKey(cx, cz);
    const list = this.pendingEdits.get(k);
    if (!list) return;
    for (const [x, y, z, id] of list) {
      if (y < 0 || y >= HEIGHT) continue;
      blocks[idx(x - cx * CHUNK, y, z - cz * CHUNK)] = id;
    }
    this.pendingEdits.delete(k);
  }

  getChunk(cx, cz) {
    const k = chunkKey(cx, cz);
    let c = this.chunks.get(k);
    if (!c) {
      const gen = this.gen.generateChunk(cx, cz);
      this.applyChunkEdits(cx, cz, gen.blocks);
      c = { cx, cz, blocks: gen.blocks, biomes: gen.biomes, top: gen.top, mesh: null, waterMesh: null, dirty: true, built: false };
      this.chunks.set(k, c);
    }
    return c;
  }

  getBlock(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= HEIGHT) return 0;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c) return -1;
    return c.blocks[idx(x - cx * CHUNK, y, z - cz * CHUNK)];
  }

  getBlockSoft(x, y, z) {
    const b = this.getBlock(x, y, z);
    return b < 0 ? 0 : b;
  }

  biomeIdAt(x, z) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c) return 2;
    return c.biomes[(x - cx * CHUNK) + CHUNK * (z - cz * CHUNK)];
  }

  setBlock(x, y, z, id) {
    if (y < 0 || y >= HEIGHT) return false;
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    this.recordEdit(x, y, z, id);
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c) return false;
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    c.blocks[idx(lx, y, lz)] = id;
    c.dirty = true;
    if (y > c.top) c.top = y;
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK - 1) this.markDirty(cx, cz + 1);
    return true;
  }

  markDirty(cx, cz) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  columnHeight(x, z) {
    if (this.dim === 'end') {
      const h = this.terrain.heightAt(Math.floor(x), Math.floor(z));
      return h < 0 ? 0 : h;
    }
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    this.getChunk(cx, cz);
    for (let y = HEIGHT - 1; y >= 0; y--) {
      const b = this.getBlockSoft(x, y, z);
      if (b !== 0 && b !== B.WATER && b !== B.ICE && !BLOCKS[b].transparent) return y;
    }
    return SEA;
  }

  applyEdits(list) {
    for (const [x, y, z, id] of list) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      this.recordEdit(x, y, z, id);
      const c = this.chunks.get(chunkKey(cx, cz));
      if (c) {
        c.blocks[idx(x - cx * CHUNK, y, z - cz * CHUNK)] = id;
        c.dirty = true;
      }
    }
  }
}

export { idx };
