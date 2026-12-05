// Deterministic structures: villages, temples, dungeons, mineshafts,
// ocean ruins, outposts, ruined portals, shipwrecks and nether fortresses.
//
// Each structure site is derived from the world seed alone, so the server
// and every client agree without syncing anything. A layout is a flat list
// of [x, y, z, id] ops, cached per region and clipped to the chunk that is
// being generated.
import { B } from './blocks.js';
import { BIOMES, SEA, HEIGHT, NETHER_LAVA } from './terrain.mjs';

const CH = 16;

function hash2(x, z, seed) {
  let h = seed ^ Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const WOODS = {
  oak: { log: B.OAK_LOG, planks: B.OAK_PLANKS, stairs: B.OAK_STAIRS, slab: B.OAK_SLAB, leaves: B.OAK_LEAVES, fence: B.OAK_FENCE },
  spruce: { log: B.SPRUCE_LOG, planks: B.SPRUCE_PLANKS, stairs: B.SPRUCE_STAIRS, slab: B.SPRUCE_SLAB, leaves: B.SPRUCE_LEAVES, fence: B.OAK_FENCE },
  acacia: { log: B.ACACIA_LOG, planks: B.ACACIA_PLANKS, stairs: B.ACACIA_STAIRS, slab: B.ACACIA_SLAB, leaves: B.ACACIA_LEAVES, fence: B.OAK_FENCE },
  dark_oak: { log: B.DARK_OAK_LOG, planks: B.DARK_OAK_PLANKS, stairs: B.DARK_OAK_STAIRS, slab: B.DARK_OAK_SLAB, leaves: B.DARK_OAK_LEAVES, fence: B.OAK_FENCE },
};

class Ops {
  constructor() { this.list = []; }
  set(x, y, z, id) { this.list.push(x, y, z, id); }
  box(x0, y0, z0, x1, y1, z1, id) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) this.list.push(x, y, z, id);
  }
  hollow(x0, y0, z0, x1, y1, z1, id) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          if (x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) this.list.push(x, y, z, id);
        }
  }
}

function siteRng(seed, kind, rx, rz) {
  let state = (hash2(rx * 7919 + kind * 104729, rz * 6271 + kind * 15485863, seed) * 4294967296) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function makeStructures(seed, terrain, dim = 'overworld') {
  const cache = new Map();
  const get = (x, z) => terrain.heightAt(Math.floor(x), Math.floor(z));
  const ground = (x, z) => {
    const h = get(x, z);
    return Math.max(SEA + 1, h);
  };

  // ------------------------------------------------------------ builders
  function village(site) {
    const o = new Ops();
    const rnd = siteRng(seed, 11, site.rx, site.rz);
    const bio = terrain.biomeNameAt(site.x, site.z);
    let W = WOODS.oak;
    if (bio === 'savanna') W = WOODS.acacia;
    else if (bio === 'taiga' || bio === 'snowy_taiga' || bio === 'snowy_plains') W = WOODS.spruce;
    const desert = bio === 'desert';
    const wallBlock = desert ? B.SANDSTONE : W.planks;
    const corner = desert ? B.SANDSTONE : W.log;

    const cy = ground(site.x, site.z);
    const R = 20;
    // clear the village floor
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
      const gy = ground(site.x + x, site.z + z);
      if (Math.abs(gy - cy) > 11) continue;
      for (let y = cy; y <= cy + 8; y++) o.set(site.x + x, y, site.z + z, 0);
      o.set(site.x + x, cy - 1, site.z + z, desert ? B.SAND : (bio === 'snowy_plains' || bio === 'snowy_taiga' ? B.SNOW_BLOCK : B.GRASS_BLOCK));
      for (let y = cy - 5; y < cy - 1; y++) o.set(site.x + x, y, site.z + z, B.DIRT);
    }
    // roads
    const road = B.GRAVEL;
    for (let d = -18; d <= 18; d++) for (let w = -1; w <= 1; w++) {
      o.set(site.x + d, cy - 1, site.z + w, road);
      o.set(site.x + w, cy - 1, site.z + d, road);
    }

    // well
    o.box(site.x - 2, cy - 1, site.z - 2, site.x + 2, cy - 1, site.z + 2, B.COBBLESTONE);
    o.box(site.x - 1, cy - 1, site.z - 1, site.x + 1, cy - 1, site.z + 1, B.WATER);
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) o.box(site.x + dx, cy, site.z + dz, site.x + dx, cy + 1, site.z + dz, B.OAK_FENCE);
    o.box(site.x - 2, cy + 2, site.z - 2, site.x + 2, cy + 2, site.z + 2, W.slab);

    // houses
    const houseDefs = [
      [-14, -6, 7, 6], [6, -8, 8, 6], [-16, 8, 6, 7], [7, 7, 7, 7], [-4, -16, 6, 6], [10, -2, 6, 5],
    ];
    let hi = 0;
    for (const [hx, hz, w, d] of houseDefs) {
      const fy = cy;
      const x0 = site.x + hx, z0 = site.z + hz;
      // floor + walls
      o.box(x0 - 1, fy - 1, z0 - 1, x0 + w, fy - 1, z0 + d, desert ? B.SANDSTONE : W.planks);
      for (let y = fy; y <= fy + 2; y++) {
        for (let x = 0; x <= w; x++) for (let z = 0; z <= d; z++) {
          const edge = x === 0 || x === w || z === 0 || z === d;
          if (!edge) { o.set(x0 + x, y, z0 + z, 0); continue; }
          const c = (x === 0 || x === w) && (z === 0 || z === d);
          o.set(x0 + x, y, z0 + z, c ? corner : wallBlock);
        }
      }
      // door + windows
      o.set(x0 + Math.floor(w / 2), fy, z0 + d, 0);
      o.set(x0 + Math.floor(w / 2), fy + 1, z0 + d, 0);
      o.set(x0, fy + 1, z0 + Math.floor(d / 2), B.GLASS);
      o.set(x0 + w, fy + 1, z0 + Math.floor(d / 2), B.GLASS);
      // roof: one overhanging layer, then a ridge down the middle
      const roofBlock = W.stairs;
      for (let z = -1; z <= d + 1; z++) {
        for (let x = -1; x <= w + 1; x++) o.set(x0 + x, fy + 3, z0 + z, roofBlock);
      }
      const mid0 = Math.max(0, Math.floor(d / 2) - 1), mid1 = Math.min(d, Math.floor(d / 2));
      for (let z = mid0; z <= mid1; z++) {
        for (let x = 0; x <= w; x++) o.set(x0 + x, fy + 4, z0 + z, W.planks);
      }
      // gable ends close the triangle
      for (let x = 0; x <= w; x++) {
        o.set(x0 + x, fy + 3, z0 - 1, wallBlock);
        o.set(x0 + x, fy + 3, z0 + d + 1, wallBlock);
      }
      // interior
      o.set(x0 + 1, fy + 2, z0 + 1, B.TORCH);
      o.set(x0 + w - 1, fy, z0 + d - 1, B.CHEST);
      o.set(x0 + w - 2, fy + 1, z0 + d - 1, B.CRAFTING_TABLE);
      if (hi % 2 === 0) o.set(x0 + 1, fy, z0 + 1, B.FURNACE);
      hi++;
    }

    // farm
    const fx = site.x + 12, fz = site.z + 12;
    o.box(fx, cy - 1, fz, fx + 8, cy - 1, fz + 6, B.DIRT);
    o.box(fx, cy, fz, fx + 8, cy, fz, B.OAK_FENCE);
    o.box(fx, cy, fz + 6, fx + 8, cy, fz + 6, B.OAK_FENCE);
    o.box(fx, cy, fz, fx, cy, fz + 6, B.OAK_FENCE);
    o.box(fx + 8, cy, fz, fx + 8, cy, fz + 6, B.OAK_FENCE);
    o.box(fx + 4, cy - 1, fz + 1, fx + 4, cy - 1, fz + 5, B.WATER);
    for (let x = 0; x <= 8; x++) for (let z = 1; z <= 5; z++) {
      if (x === 4) continue;
      const crop = (x + z) % 3 === 0 ? B.CARROTS : (x + z) % 3 === 1 ? B.POTATOES : B.WHEAT;
      o.set(fx + x, cy, fz + z, crop);
    }

    // lamp posts
    for (const [lx, lz] of [[5, 5], [-6, 5], [5, -6], [-6, -6]]) {
      o.box(site.x + lx, cy, site.z + lz, site.x + lx, cy + 2, site.z + lz, B.OAK_FENCE);
      o.set(site.x + lx, cy + 3, site.z + lz, B.TORCH);
    }
    // hay + a couple of paths decorations
    o.box(site.x - 3, cy, site.z - 9, site.x - 2, cy, site.z - 9, B.HAY_BLOCK);
    return o.list;
  }

  function desertPyramid(site) {
    const o = new Ops();
    const cy = ground(site.x, site.z);
    const N = 10;
    for (let k = 0; k < 8; k++) {
      const r = N - k;
      for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
        const edge = Math.abs(x) === r || Math.abs(z) === r;
        if (edge) o.set(site.x + x, cy + k, site.z + z, k >= 6 ? B.SANDSTONE : B.SANDSTONE);
      }
    }
    // inner chamber
    o.box(site.x - 3, cy + 1, site.z - 3, site.x + 3, cy + 4, site.z + 3, 0);
    o.box(site.x - 4, cy, site.z - 4, site.x + 4, cy, site.z + 4, B.SANDSTONE);
    o.box(site.x - 3, cy + 5, site.z - 3, site.x + 3, cy + 5, site.z + 3, B.SANDSTONE);
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) o.set(site.x + dx, cy + 1, site.z + dz, B.TORCH);
    o.set(site.x, cy + 1, site.z - 2, B.CHEST);
    o.set(site.x + 1, cy + 1, site.z + 2, B.CHEST);
    o.set(site.x, cy + 4, site.z, B.GOLD_ORE);
    // entrance stairs
    for (let k = 0; k < 5; k++) o.box(site.x - 1, cy + k, site.z + 5 + k, site.x + 1, cy + k, site.z + 5 + k, B.SANDSTONE);
    return o.list;
  }

  function jungleTemple(site) {
    const o = new Ops();
    const cy = ground(site.x, site.z);
    o.box(site.x - 6, cy, site.z - 6, site.x + 6, cy + 1, site.z + 6, B.COBBLESTONE);
    o.box(site.x - 5, cy + 2, site.z - 5, site.x + 5, cy + 4, site.z + 5, B.MOSSY_STONE_BRICKS);
    o.box(site.x - 4, cy + 2, site.z - 4, site.x + 4, cy + 3, site.z + 4, 0);
    o.box(site.x - 3, cy + 5, site.z - 3, site.x + 3, cy + 6, site.z + 3, B.MOSSY_STONE_BRICKS);
    o.set(site.x, cy + 2, site.z, B.CHEST);
    o.set(site.x - 2, cy + 2, site.z, B.CHEST);
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      for (let y = cy + 2; y < cy + 9; y++) o.set(site.x + dx, y, site.z + dz, B.COBBLESTONE);
      o.set(site.x + dx, cy + 9, site.z + dz, B.MOSSY_STONE_BRICKS);
    }
    for (let i = 0; i < 14; i++) {
      const x = site.x - 6 + ((i * 5) % 13), z = site.z - 6 + ((i * 7) % 13);
      o.set(x, cy + 5, z, B.VINE);
    }
    return o.list;
  }

  function witchHut(site) {
    const o = new Ops();
    const cy = Math.max(SEA + 2, ground(site.x, site.z));
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      o.box(site.x + dx, cy - 4, site.z + dz, site.x + dx, cy + 3, site.z + dz, B.DARK_OAK_LOG);
    }
    o.box(site.x - 4, cy + 3, site.z - 4, site.x + 4, cy + 3, site.z + 4, B.DARK_OAK_PLANKS);
    o.box(site.x - 4, cy + 4, site.z - 4, site.x + 4, cy + 7, site.z + 4, 0);
    for (let y = cy + 4; y <= cy + 6; y++) {
      for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
        const edge = Math.abs(x) === 4 || Math.abs(z) === 4;
        if (edge && !(x === 0 && z === 4 && y < cy + 6)) o.set(site.x + x, y, site.z + z, B.DARK_OAK_PLANKS);
      }
    }
    o.box(site.x - 5, cy + 7, site.z - 5, site.x + 5, cy + 7, site.z + 5, B.DARK_OAK_STAIRS);
    o.set(site.x, cy + 4, site.z, B.CHEST);
    o.set(site.x + 1, cy + 4, site.z, B.BARREL);
    o.set(site.x - 1, cy + 4, site.z + 1, B.CAULDRON || 0);
    o.set(site.x, cy + 6, site.z, B.TORCH);
    return o.list;
  }

  function igloo(site) {
    const o = new Ops();
    const cy = ground(site.x, site.z);
    o.box(site.x - 4, cy - 1, site.z - 4, site.x + 4, cy - 1, site.z + 4, B.SNOW_BLOCK);
    for (let y = cy; y <= cy + 4; y++) {
      const r = 4 - (y - cy) * 0.7;
      for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
        const d = Math.hypot(x, z);
        if (d <= r + 0.4) {
          const edge = d > r - 0.7;
          if (edge) o.set(site.x + x, y, site.z + z, B.SNOW_BLOCK);
          else o.set(site.x + x, y, site.z + z, 0);
        }
      }
    }
    o.box(site.x - 3, cy + 5, site.z - 3, site.x + 3, cy + 5, site.z + 3, B.SNOW_BLOCK);
    o.set(site.x, cy, site.z + 4, 0);
    o.set(site.x, cy + 1, site.z + 4, 0);
    o.set(site.x - 2, cy, site.z - 2, B.CHEST);
    o.set(site.x + 2, cy + 1, site.z - 2, B.TORCH);
    o.box(site.x - 2, cy - 1, site.z + 1, site.x + 2, cy - 1, site.z + 1, B.ICE);
    return o.list;
  }

  function shipwreck(site) {
    const o = new Ops();
    const cy = Math.max(8, Math.min(SEA - 2, ground(site.x, site.z) + 2));
    const W = WOODS.oak;
    o.box(site.x - 8, cy, site.z - 3, site.x + 8, cy, site.z + 3, W.planks);
    for (let x = -8; x <= 8; x++) {
      for (let z = -3; z <= 3; z++) {
        if (Math.abs(z) === 3) o.set(site.x + x, cy + 1, site.z + z, W.planks);
        o.set(site.x + x, cy + 2, site.z + z, 0);
      }
      if (x % 3 === 0) o.set(site.x + x, cy + 2, site.z, W.log);
    }
    for (let x = -8; x <= 8; x++) for (let z = -2; z <= 2; z++) {
      if (Math.abs(z) === 2) o.set(site.x + x, cy + 2, site.z + z, W.slab);
    }
    o.box(site.x - 2, cy + 1, site.z - 1, site.x + 2, cy + 1, site.z + 1, 0);
    o.set(site.x - 5, cy + 1, site.z, B.CHEST);
    o.set(site.x + 5, cy + 1, site.z - 1, B.CHEST);
    o.set(site.x, cy + 2, site.z, B.CHEST);
    return o.list;
  }

  function ruinedPortal(site) {
    const o = new Ops();
    const cy = ground(site.x, site.z);
    for (let x = -3; x <= 4; x++) for (let z = -2; z <= 2; z++) o.set(site.x + x, cy - 1, site.z + z, B.NETHERRACK);
    for (let x = 0; x < 4; x++) o.set(site.x + x, cy, site.z, B.OBSIDIAN);
    for (let y = 1; y <= 3; y++) { o.set(site.x, cy + y, site.z, B.OBSIDIAN); o.set(site.x + 3, cy + y, site.z, B.OBSIDIAN); }
    for (let x = 0; x < 4; x++) o.set(site.x + x, cy + 4, site.z, B.OBSIDIAN);
    // a couple of broken pieces
    o.set(site.x + 1, cy + 4, site.z, B.CRYING_OBSIDIAN);
    o.set(site.x, cy + 3, site.z, B.CRYING_OBSIDIAN);
    o.set(site.x + 4, cy, site.z, B.OBSIDIAN);
    o.set(site.x + 2, cy + 1, site.z, 0);
    o.set(site.x + 2, cy + 2, site.z, B.NETHER_PORTAL);
    o.set(site.x + 1, cy + 1, site.z, B.NETHER_PORTAL);
    o.set(site.x + 7, cy, site.z + 1, B.CHEST);
    o.set(site.x - 2, cy, site.z - 1, B.GOLD_ORE);
    return o.list;
  }

  function outpost(site) {
    const o = new Ops();
    const cy = ground(site.x, site.z);
    const W = WOODS.dark_oak;
    o.box(site.x - 4, cy, site.z - 4, site.x + 4, cy, site.z + 4, W.planks);
    for (let y = cy + 1; y <= cy + 9; y++) {
      for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) === 4 || Math.abs(z) === 4) o.set(site.x + x, y, site.z + z, y % 3 === 0 ? W.log : W.planks);
      }
    }
    o.box(site.x - 3, cy + 10, site.z - 3, site.x + 3, cy + 10, site.z + 3, W.planks);
    o.box(site.x - 2, cy + 11, site.z - 2, site.x + 2, cy + 11, site.z + 2, 0);
    o.box(site.x - 2, cy + 12, site.z - 2, site.x + 2, cy + 12, site.z + 2, W.stairs);
    o.box(site.x - 3, cy + 1, site.z, site.x + 3, cy + 6, site.z, 0);
    for (let y = cy + 1; y <= cy + 6; y++) o.set(site.x - 4, y, site.z + 3, B.LADDER);
    o.set(site.x + 2, cy + 1, site.z + 2, B.CHEST);
    o.set(site.x - 2, cy + 1, site.z - 2, B.CHEST);
    o.set(site.x, cy + 5, site.z - 3, B.TORCH);
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      o.box(site.x + dx, cy, site.z + dz, site.x + dx, cy + 2, site.z + dz, W.log);
      o.set(site.x + dx, cy + 3, site.z + dz, B.TORCH);
    }
    return o.list;
  }

  function dungeon(site) {
    const o = new Ops();
    const rnd = siteRng(seed, 21, site.rx, site.rz);
    const cy = 12 + Math.floor(rnd() * 26);
    const N = 4;
    o.box(site.x - N, cy - 1, site.z - N, site.x + N, cy + 3, site.z + N, B.COBBLESTONE);
    o.box(site.x - N + 1, cy, site.z - N + 1, site.x + N - 1, cy + 2, site.z + N - 1, 0);
    for (let i = 0; i < 18; i++) o.set(site.x - N + 1 + ((rnd() * (2 * N - 1)) | 0), cy + ((rnd() * 3) | 0), site.z - N + 1 + ((rnd() * (2 * N - 1)) | 0), B.MOSSY_COBBLESTONE);
    o.set(site.x - N + 1, cy, site.z - N + 1, B.CHEST);
    o.set(site.x + N - 1, cy, site.z + N - 1, B.CHEST);
    o.set(site.x, cy, site.z, B.CHEST);
    o.set(site.x, cy + 1, site.z, B.TORCH);
    return o.list;
  }

  function mineshaft(site) {
    const o = new Ops();
    const rnd = siteRng(seed, 22, site.rx, site.rz);
    const cy = 14 + Math.floor(rnd() * 22);
    const dir = (rnd() * 4) | 0;
    const dx = dir === 0 ? 1 : dir === 1 ? -1 : 0;
    const dz = dir === 2 ? 1 : dir === 3 ? -1 : 0;
    for (let L = -8; L <= 24; L++) {
      const x = site.x + dx * L, z = site.z + dz * L;
      for (let zz = -1; zz <= 1; zz++) for (let yy = -1; yy <= 1; yy++) o.set(x, cy + yy, z + (dz ? zz : 0) + (dx ? zz : 0), 0);
      for (let zz = -1; zz <= 1; zz++) o.set(x, cy - 2, z + zz, (L % 7 === 0) ? B.OAK_PLANKS : B.DIRT);
      if (L % 5 === 0) {
        for (let yy = -1; yy <= 1; yy++) {
          if (dz) { o.set(x, cy + yy, z - 2, B.OAK_FENCE); o.set(x, cy + yy, z + 2, B.OAK_FENCE); }
          else { o.set(x - 2, cy + yy, z, B.OAK_FENCE); o.set(x + 2, cy + yy, z, B.OAK_FENCE); }
        }
        o.set(x, cy + 2, z, B.OAK_PLANKS);
      }
      if (L === 3 || L === 17) o.set(x, cy - 1, z, B.CHEST);
    }
    return o.list;
  }

  function oceanRuin(site) {
    const o = new Ops();
    const cy = Math.max(6, SEA - 8 - ((hash2(site.rx, site.rz, seed) * 6) | 0));
    o.box(site.x - 5, cy - 1, site.z - 5, site.x + 5, cy - 1, site.z + 5, B.SANDSTONE);
    o.box(site.x - 4, cy, site.z - 4, site.x + 4, cy + 3, site.z + 4, B.SANDSTONE);
    o.box(site.x - 3, cy, site.z - 3, site.x + 3, cy + 2, site.z + 3, B.WATER);
    o.set(site.x, cy, site.z, B.CHEST);
    for (let i = 0; i < 5; i++) o.set(site.x - 4 + i * 2, cy + 4, site.z + 4, B.SANDSTONE);
    return o.list;
  }

  function netherFortress(site) {
    const o = new Ops();
    const y = NETHER_LAVA + 12 + ((hash2(site.rx, site.rz, seed + 5) * 12) | 0);
    for (let L = -20; L <= 20; L++) {
      for (let z = -1; z <= 1; z++) {
        o.set(site.x + L, y, site.z + z, B.NETHER_BRICKS);
        o.set(site.x + L, y + 1, site.z + z, 0);
        o.set(site.x + L, y + 2, site.z + z, 0);
        o.set(site.x + L, y + 3, site.z + z, 0);
      }
      for (let z = -1; z <= 1; z += 2) o.set(site.x + L, y + 4, site.z + z, B.NETHER_BRICKS);
      if (L % 3 === 0) {
        for (let z = -2; z <= 2; z++) o.set(site.x + L, y - 1, site.z + z, B.NETHER_BRICKS);
        o.set(site.x + L, y + 4, site.z, B.NETHER_BRICKS);
        for (let yy = y + 1; yy <= y + 3; yy++) { o.set(site.x + L, yy, site.z - 2, B.NETHER_BRICKS); o.set(site.x + L, yy, site.z + 2, B.NETHER_BRICKS); }
      }
    }
    // a side room with loot
    o.box(site.x + 20, y, site.z - 4, site.x + 26, y, site.z + 4, B.NETHER_BRICKS);
    for (let x = 20; x <= 26; x++) for (let z = -4; z <= 4; z++) {
      if (Math.abs(z) === 4 || x === 26) o.set(site.x + x, y + 1, site.z + z, B.NETHER_BRICKS);
      o.set(site.x + x, y + 2, site.z + z, 0);
      o.set(site.x + x, y + 3, site.z + z, 0);
    }
    o.set(site.x + 24, y + 1, site.z, B.CHEST);
    o.set(site.x + 22, y + 1, site.z - 2, B.CHEST);
    o.set(site.x + 25, y + 2, site.z + 3, B.TORCH);
    return o.list;
  }


  // ------------------------------------------------------------ city
  function city(site) {
    const o = new Ops();
    const bio = terrain.biomeNameAt(site.x, site.z);
    let W = WOODS.oak;
    if (bio === 'savanna') W = WOODS.acacia;
    else if (bio === 'taiga') W = WOODS.spruce;
    const desert = bio === 'desert';
    const wall = desert ? B.SANDSTONE : B.STONE_BRICKS;
    const cy = ground(site.x, site.z);
    const R = 26;
    const rnd = siteRng(seed, 41, site.rx, site.rz);

    // flatten the whole footprint
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
      const gy = ground(site.x + x, site.z + z);
      if (Math.abs(gy - cy) > 12) continue;
      for (let y = cy; y <= cy + 9; y++) o.set(site.x + x, y, site.z + z, 0);
      o.set(site.x + x, cy - 1, site.z + z, desert ? B.SAND : B.GRASS_BLOCK);
      for (let y = cy - 4; y < cy - 1; y++) o.set(site.x + x, y, site.z + z, B.DIRT);
    }
    // roads across
    for (let d = -R; d <= R; d++) for (let w = -2; w <= 2; w++) {
      o.set(site.x + d, cy - 1, site.z + w, B.GRAVEL);
      o.set(site.x + w, cy - 1, site.z + d, B.GRAVEL);
    }
    // wall with four gates
    const half = 22;
    for (let x = -half; x <= half; x++) for (let z = -half; z <= half; z++) {
      const edge = Math.abs(x) === half || Math.abs(z) === half;
      if (!edge) continue;
      const gate = (Math.abs(x) <= 2 || Math.abs(z) <= 2);
      for (let y = cy; y < cy + 4; y++) {
        if (gate && y < cy + 3) { o.set(site.x + x, y, site.z + z, 0); continue; }
        o.set(site.x + x, y, site.z + z, wall);
      }
      if ((x + z) % 3 === 0) o.set(site.x + x, cy + 4, site.z + z, wall);
    }
    // bell tower in the middle
    for (let y = cy; y <= cy + 13; y++) {
      for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
        const edge = Math.abs(x) === 4 || Math.abs(z) === 4;
        if (edge) o.set(site.x + x, y, site.z + z, y > cy + 10 ? B.STONE_BRICKS : wall);
        else if (y === cy || y === cy + 10) o.set(site.x + x, y, site.z + z, B.STONE_BRICKS);
        else o.set(site.x + x, y, site.z + z, 0);
      }
    }
    o.box(site.x - 4, cy + 11, site.z - 4, site.x + 4, cy + 11, site.z + 4, B.STONE_BRICKS);
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) o.set(site.x + x, cy + 12, site.z + z, 0);
    o.box(site.x - 3, cy + 13, site.z - 3, site.x + 3, cy + 13, site.z + 3, W.slab);
    o.set(site.x, cy + 14, site.z, B.LANTERN);
    o.set(site.x, cy + 3, site.z, B.CHEST);
    o.set(site.x + 1, cy + 1, site.z, B.TORCH);

    // big houses
    const spots = [[-16, -14], [5, -16], [-17, 4], [6, 4], [-15, 12], [9, 13]];
    let hi = 0;
    for (const [hx, hz] of spots) {
      const w = 7 + ((rnd() * 2) | 0), d = 6;
      const x0 = site.x + hx, z0 = site.z + hz, fy = cy;
      if (Math.abs(hx) + w > half - 1 || Math.abs(hz) + d > half - 1) continue;
      // two floors
      for (let y = fy; y <= fy + 5; y++) {
        for (let x = 0; x <= w; x++) for (let z = 0; z <= d; z++) {
          const edge = x === 0 || x === w || z === 0 || z === d;
          if (!edge) { o.set(x0 + x, y, z0 + z, 0); continue; }
          const c = (x === 0 || x === w) && (z === 0 || z === d);
          o.set(x0 + x, y, z0 + z, c ? W.log : wallBlockFor());
        }
      }
      function wallBlockFor() { return desert ? B.SANDSTONE : W.planks; }
      o.box(x0, fy + 2, z0, x0 + w, fy + 2, z0 + d, W.planks);
      o.box(x0 - 1, fy + 6, z0 - 1, x0 + w + 1, fy + 6, z0 + d + 1, W.stairs);
      o.set(x0 + Math.floor(w / 2), fy, z0 + d, 0);
      o.set(x0 + Math.floor(w / 2), fy + 1, z0 + d, 0);
      o.set(x0, fy + 1, z0 + Math.floor(d / 2), B.GLASS);
      o.set(x0 + w, fy + 4, z0 + Math.floor(d / 2), B.GLASS);
      o.set(x0 + 1, fy + 2, z0 + 1, B.TORCH);
      o.set(x0 + w - 1, fy, z0 + d - 1, B.CHEST);
      o.set(x0 + w - 2, fy + 3, z0 + d - 1, B.BOOKSHELF);
      o.set(x0 + 1, fy, z0 + 1, B.CRAFTING_TABLE);
      if (hi % 2 === 0) o.set(x0 + 2, fy, z0 + 1, B.FURNACE);
      hi++;
    }

    // market stalls
    const awning = [B.RED_WOOL, B.YELLOW_WOOL, B.BLUE_WOOL, B.GREEN_WOOL];
    for (let i = 0; i < 4; i++) {
      const mx = site.x - 12 + i * 7, mz = site.z + 20;
      for (const [dx, dz] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) o.box(mx + dx, cy, mz + dz, mx + dx, cy + 2, mz + dz, B.OAK_FENCE);
      o.box(mx - 2, cy + 3, mz - 1, mx + 2, cy + 3, mz + 1, awning[i % awning.length]);
      o.set(mx, cy, mz, B.BARREL);
      o.set(mx + 1, cy, mz, B.CHEST);
    }

    // farm
    const fx = site.x + 14, fz = site.z - 18;
    o.box(fx, cy - 1, fz, fx + 6, cy - 1, fz + 5, B.DIRT);
    for (let x = 0; x <= 6; x++) for (let z = 0; z <= 5; z++) {
      if (x === 3) { o.set(fx + x, cy - 1, fz + z, B.WATER); continue; }
      o.set(fx + x, cy, fz + z, (x + z) % 2 ? B.WHEAT : B.CARROTS);
    }
    // lamps along the roads
    for (const [lx, lz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) {
      o.box(site.x + lx, cy, site.z + lz, site.x + lx, cy + 2, site.z + lz, B.OAK_FENCE);
      o.set(site.x + lx, cy + 3, site.z + lz, B.LANTERN);
    }
    return o.list;
  }

  // ------------------------------------------------------------ strongholds
  const strongholdSites = [];
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.7;
    let sx = 0, sz = 0, sh = 0;
    for (let r = 380 + i * 140; r < 1500; r += 24) {
      const x = Math.round(Math.cos(ang) * r), z = Math.round(Math.sin(ang) * r);
      const hh = terrain.heightAt(x, z);
      if (hh > SEA + 5 && hh < 100) { sx = x; sz = z; sh = hh; break; }
    }
    if (!sx) { sx = Math.round(Math.cos(ang) * 600); sz = Math.round(Math.sin(ang) * 600); sh = Math.max(SEA + 5, terrain.heightAt(sx, sz)); }
    strongholdSites.push({ x: sx, z: sz, y: Math.max(16, sh - 17), surface: sh });
  }
  const strongholdLayouts = new Map();

  function strongholdLayout(index) {
    let ops = strongholdLayouts.get(index);
    if (ops) return ops;
    const site = strongholdSites[index];
    const o = new Ops();
    const { x: sx, z: sz, y: sy } = site;
    const rnd = siteRng(seed, 51 + index, index, 7);
    // main room 17x17, floor at sy-1, walls 5 tall, ceiling
    o.box(sx - 8, sy - 1, sz - 8, sx + 8, sy - 1, sz + 8, B.STONE_BRICKS);
    o.box(sx - 8, sy, sz - 8, sx + 8, sy + 4, sz + 8, 0);
    for (let y = sy; y <= sy + 4; y++) {
      for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) {
        const edge = Math.abs(x) === 8 || Math.abs(z) === 8;
        if (edge) o.set(sx + x, y, sz + z, (x + z + y + index) % 11 === 0 ? B.MOSSY_STONE_BRICKS : B.STONE_BRICKS);
      }
    }
    o.box(sx - 8, sy + 5, sz - 8, sx + 8, sy + 5, sz + 8, B.STONE_BRICKS);
    // torches and chests
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) o.set(sx + dx, sy + 3, sz + dz, B.TORCH);
    o.set(sx - 7, sy, sz - 7, B.CHEST);
    o.set(sx + 7, sy, sz + 7, B.CHEST);
    o.set(sx - 7, sy, sz + 7, B.CRAFTING_TABLE);
    // portal frame ring (12 frames around a 3x3 hole), 4 already filled
    const frames = [];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      if (Math.abs(dx) < 2 && Math.abs(dz) < 2) continue;
      frames.push([dx, dz]);
    }
    for (const [dx, dz] of frames) {
      const filled = (dx === -2 && dz === 0) || (dx === 2 && dz === 0) || (dx === 0 && dz === -2) || (dx === 0 && dz === 2);
      o.set(sx + dx, sy, sz + dz, filled ? B.END_PORTAL_FRAME_EYE : B.END_PORTAL_FRAME);
    }
    // staircase east up to the surface
    const steps = Math.min(14, Math.max(6, site.surface - sy));
    for (let i = 0; i < steps + 2; i++) {
      const x = sx + 8 + i;
      const y = sy + i;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dy = 0; dy <= 3; dy++) o.set(x, y + dy, sz + dz, 0);
        o.set(x, y - 1, sz + dz, B.STONE_BRICKS);
      }
      o.set(x, y + 4, sz, B.TORCH);
    }
    // surface marker hut
    const ex = sx + 8 + steps + 1, ey = sy + steps + 1;
    o.box(ex - 3, ey - 1, sz - 3, ex + 3, ey - 1, sz + 3, B.STONE_BRICKS);
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
      const edge = Math.abs(x) === 3 || Math.abs(z) === 3;
      if (edge && !(x === 0 && z === 3)) o.box(ex + x, ey, sz + z, ex + x, ey + 2, sz + z, B.MOSSY_STONE_BRICKS);
    }
    o.set(ex, ey + 3, sz, B.TORCH);
    o.box(ex - 3, ey + 3, sz - 3, ex + 3, ey + 3, sz + 3, B.STONE_BRICKS);
    ops = o.list;
    strongholdLayouts.set(index, ops);
    return ops;
  }

  // ------------------------------------------------------------ placement
  const TYPES = [
    { kind: 'village', rs: 10, chance: 0.6, radius: 26, biomes: ['plains', 'savanna', 'desert', 'taiga', 'snowy_plains'], build: village },
    { kind: 'city', rs: 18, chance: 0.5, radius: 30, biomes: ['plains', 'savanna', 'desert', 'taiga'], build: city },
    { kind: 'pyramid', rs: 12, chance: 0.5, radius: 12, biomes: ['desert'], build: desertPyramid },
    { kind: 'jungle_temple', rs: 12, chance: 0.5, radius: 10, biomes: ['jungle'], build: jungleTemple },
    { kind: 'witch_hut', rs: 12, chance: 0.55, radius: 8, biomes: ['swamp'], build: witchHut },
    { kind: 'igloo', rs: 12, chance: 0.5, radius: 8, biomes: ['snowy_plains', 'snowy_taiga'], build: igloo },
    { kind: 'shipwreck', rs: 10, chance: 0.4, radius: 10, biomes: ['ocean', 'beach'], build: shipwreck },
    { kind: 'ruined_portal', rs: 12, chance: 0.2, radius: 8, biomes: null, build: ruinedPortal },
    { kind: 'outpost', rs: 14, chance: 0.35, radius: 10, biomes: ['plains', 'desert', 'savanna'], build: outpost },
    { kind: 'dungeon', rs: 1, chance: 0.035, radius: 8, biomes: null, build: dungeon },
    { kind: 'mineshaft', rs: 1, chance: 0.02, radius: 26, biomes: null, build: mineshaft },
    { kind: 'ocean_ruin', rs: 9, chance: 0.4, radius: 8, biomes: ['ocean'], build: oceanRuin },
  ];

  // In the nether only the fortress is placed.
  const NETHER_TYPES = [
    { kind: 'fortress', rs: 7, chance: 0.7, radius: 28, biomes: null, build: netherFortress },
  ];
  const types = dim === 'nether' ? NETHER_TYPES : TYPES;

  function siteAt(t, rx, rz, checkBiome = true) {
    const h = hash2(rx + t.kind.length * 71, rz - t.kind.length * 37, seed + 77);
    if (h > t.chance) return null;
    const cell = t.rs * CH;
    const x = rx * cell + Math.floor(hash2(rx, rz, seed + 91) * cell);
    const z = rz * cell + Math.floor(hash2(rx, rz, seed + 92) * cell);
    if (checkBiome && t.biomes) {
      const bio = terrain.biomeNameAt(x, z);
      if (!t.biomes.includes(bio)) return null;
      if (bio === 'ocean' && t.kind !== 'shipwreck' && t.kind !== 'ocean_ruin') return null;
    }
    return { kind: t.kind, x, z, rx, rz, radius: t.radius };
  }

  function layoutFor(t, site) {
    const key = t.kind + ':' + site.rx + ':' + site.rz;
    let list = cache.get(key);
    if (!list) {
      list = t.build(site);
      cache.set(key, list);
      if (cache.size > 24) cache.delete(cache.keys().next().value);
    }
    return list;
  }

  return {
    // Write every structure op that falls inside this chunk.
    applyChunk(blocks, cx, cz, put) {
      const x0 = cx * CH, z0 = cz * CH;
      // strongholds exist at three fixed sites in every world
      for (let i = 0; i < strongholdSites.length; i++) {
        const st = strongholdSites[i];
        if (st.x + 40 < x0 || st.x - 40 > x0 + CH || st.z + 40 < z0 || st.z - 40 > z0 + CH) continue;
        const ops = strongholdLayout(i);
        for (let k = 0; k < ops.length; k += 4) {
          const x = ops[k], y = ops[k + 1], z = ops[k + 2], id = ops[k + 3];
          if (x < x0 || x >= x0 + CH || z < z0 || z >= z0 + CH) continue;
          put(x, y, z, id, true);
        }
      }
      for (const t of types) {
        const rxs = new Set();
        // structure bboxes can cross region borders by up to radius blocks
        const pad = Math.ceil(t.radius / (t.rs * CH));
        const rx0 = Math.floor(cx / t.rs), rz0 = Math.floor(cz / t.rs);
        for (let dx = -pad; dx <= pad; dx++) for (let dz = -pad; dz <= pad; dz++) {
          const rx = rx0 + dx, rz = rz0 + dz;
          const k = rx + ',' + rz;
          if (rxs.has(k)) continue;
          rxs.add(k);
          const site = siteAt(t, rx, rz, false);
          if (!site) continue;
          if (site.x + t.radius < x0 || site.x - t.radius > x0 + CH) continue;
          if (site.z + t.radius < z0 || site.z - t.radius > z0 + CH) continue;
          if (t.biomes && !t.biomes.includes(terrain.biomeNameAt(site.x, site.z))) continue;
          const ops = layoutFor(t, site);
          for (let i = 0; i < ops.length; i += 4) {
            const x = ops[i], y = ops[i + 1], z = ops[i + 2], id = ops[i + 3];
            if (x < x0 || x >= x0 + CH || z < z0 || z >= z0 + CH) continue;
            put(x, y, z, id, true);
          }
        }
      }
    },

    // Structures near a point (used by the server to spawn villagers etc.)
    sitesNear(x, z, radiusBlocks = 96) {
      const out = [];
      const seen = new Set();
      for (const t of types) {
        if (t.rs > 6) {
          const cell = t.rs * CH;
          const rx0 = Math.floor((x - radiusBlocks) / cell), rx1 = Math.floor((x + radiusBlocks) / cell);
          const rz0 = Math.floor((z - radiusBlocks) / cell), rz1 = Math.floor((z + radiusBlocks) / cell);
          for (let rx = rx0; rx <= rx1; rx++) for (let rz = rz0; rz <= rz1; rz++) {
            const site = siteAt(t, rx, rz);
            if (!site) continue;
            if (Math.hypot(site.x - x, site.z - z) > radiusBlocks) continue;
            const k = site.kind + site.x + ',' + site.z;
            if (seen.has(k)) continue;
            seen.add(k);
            out.push({ kind: site.kind, x: site.x, z: site.z, y: ground(site.x, site.z) });
          }
        }
      }
      return out;
    },

    strongholds() { return strongholdSites.map((s) => ({ x: s.x, z: s.z, y: s.y, surface: s.surface })); },
    nearestStronghold(x, z) {
      let best = null, bestD = Infinity;
      for (const s of strongholdSites) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < bestD) { bestD = d; best = s; }
      }
      return best;
    },
  };
}
