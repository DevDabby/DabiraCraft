// Procedurally generated 16x16 texture atlas — no image assets.
import { ITEMS, BLOCKS } from './blocks.js';

const TILE = 16;
const COLS = 16;
const SIZE = TILE * COLS;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(rgb, amt) {
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(rgb[0])},${f(rgb[1])},${f(rgb[2])})`;
}
const mix = (a, b, t) => {
  const A = hex(a), Bc = hex(b);
  return `rgb(${Math.round(A[0] + (Bc[0] - A[0]) * t)},${Math.round(A[1] + (Bc[1] - A[1]) * t)},${Math.round(A[2] + (Bc[2] - A[2]) * t)})`;
};

// ---------------------------------------------------------------- helpers
function noise(px, r, base, vary = 18, alpha) {
  const c = hex(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, shade(c, (r() - 0.5) * vary), alpha);
}
function speckle(px, r, base, count, amt = 30) {
  const c = hex(base);
  for (let i = 0; i < count; i++) px((r() * 16) | 0, (r() * 16) | 0, shade(c, (r() - 0.5) * amt));
}
function stoneTile(px, r, base) {
  noise(px, r, base, 20);
  for (let i = 0; i < 8; i++) {
    const x = (r() * 14) | 0, y = (r() * 14) | 0, w = 2 + ((r() * 3) | 0), h = 2 + ((r() * 3) | 0);
    const c = r() < 0.5 ? -14 : 9;
    for (let yy = y; yy < Math.min(16, y + h); yy++) for (let xx = x; xx < Math.min(16, x + w); xx++) px(xx, yy, shade(hex(base), c));
  }
}
function brickTile(px, r, base, mortar, rows = 4, cols = 4) {
  const bh = 16 / rows, bw = 16 / cols;
  noise(px, r, mortar, 12);
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col < cols; col++) {
      const x0 = col * bw + off, y0 = row * bh;
      const colr = shade(hex(base), (r() - 0.5) * 16);
      for (let y = Math.ceil(y0 + 1); y < Math.floor(y0 + bh); y++) {
        for (let x = Math.ceil(x0 + 1); x < Math.floor(x0 + bw); x++) {
          if (x < 0 || x > 15) continue;
          px(x, y, colr);
        }
      }
    }
  }
}
function planksTile(px, r, base) {
  const b = hex(base);
  for (let y = 0; y < 16; y++) {
    const board = Math.floor(y / 4);
    const col = shade(b, (board % 2 ? -6 : 4) + (r() - 0.5) * 8);
    for (let x = 0; x < 16; x++) {
      px(x, y, y % 4 === 0 ? shade(b, -26) : col);
    }
  }
  for (let i = 0; i < 3; i++) {
    const bx = 2 + ((r() * 12) | 0);
    for (let y = 0; y < 16; y++) {
      if (y % 4 === 0) continue;
      const seam = (y + Math.floor(y / 4) * 5) % 16;
      if (seam === bx) px(bx, y, shade(b, -30));
    }
  }
}
function logTile(px, r, base) {
  const b = hex(base);
  for (let x = 0; x < 16; x++) {
    const streak = (x % 5 === 0) ? -16 : (x % 3 === 0 ? 7 : 0);
    for (let y = 0; y < 16; y++) px(x, y, shade(b, streak + (r() - 0.5) * 10));
  }
}
function logTopTile(px, r, base) {
  const b = hex(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5);
    px(x, y, shade(b, Math.sin(d * 2.1) > 0 ? 12 : -8));
  }
  for (let x = 0; x < 16; x++) { px(x, 0, shade(b, -24)); px(x, 15, shade(b, -24)); }
}
function leavesTile(px, r, base, holeChance = 0.16) {
  const b = hex(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (r() < holeChance) continue;
    px(x, y, shade(b, (r() - 0.5) * 46));
  }
}
function oreTile(px, r, base, color) {
  stoneTile(px, r, base);
  const c = hex(color);
  for (let i = 0; i < 5; i++) {
    const cx = 2 + ((r() * 12) | 0), cy = 2 + ((r() * 12) | 0);
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      if (Math.abs(x) + Math.abs(y) > 1) continue;
      const X = cx + x, Y = cy + y;
      if (X >= 0 && X < 16 && Y >= 0 && Y < 16 && r() > 0.12) px(X, Y, shade(c, (r() - 0.5) * 26));
    }
  }
}
function woolTile(px, r, base) {
  const b = hex(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const weave = (x % 4 === 0 || y % 4 === 0) ? -7 : 0;
    px(x, y, shade(b, weave + (r() - 0.5) * 20));
  }
}
function terracottaTile(px, r, base) {
  const b = hex(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const band = (y % 5 === 0) ? -10 : 0;
    px(x, y, shade(b, band + (r() - 0.5) * 16));
  }
}
function plant(px, draw) { draw(px); }

// ---------------------------------------------------------------- generators
const G = {
  stone: (px, r) => stoneTile(px, r, '#7f7f7f'),
  granite: (px, r) => { stoneTile(px, r, '#9a6b5b'); speckle(px, r, '#b5836f', 26, 34); },
  diorite: (px, r) => { stoneTile(px, r, '#bfbfbf'); speckle(px, r, '#8f8f8f', 34, 36); },
  andesite: (px, r) => { stoneTile(px, r, '#8a8a8a'); speckle(px, r, '#6f6f6f', 40, 26); },
  deepslate: (px, r) => { noise(px, r, '#4a4a50', 16); for (let i = 0; i < 20; i++) px((r() * 16) | 0, (r() * 16) | 0, '#3a3a40'); },
  deepslate_top: (px, r) => { noise(px, r, '#45454b', 14); },
  cobblestone: (px, r) => {
    const mortar = '#5d5d5d';
    const stones = ['#8f8f8f', '#7d7d7d', '#9b9b9b', '#868686'];
    noise(px, r, mortar, 14);
    const cells = [[1, 1, 6, 6], [8, 1, 6, 5], [1, 8, 5, 6], [7, 7, 4, 4], [12, 7, 3, 8], [7, 12, 4, 3]];
    for (const [x0, y0, w, h] of cells) {
      const col = hex(stones[(r() * stones.length) | 0]);
      for (let y = y0; y < Math.min(16, y0 + h); y++) for (let x = x0; x < Math.min(16, x0 + w); x++) {
        const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
        px(x, y, shade(col, (edge ? 18 : 0) + (r() - 0.5) * 16));
      }
    }
  },
  mossy_cobblestone: (px, r) => { G.cobblestone(px, r); for (let i = 0; i < 46; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#4b7d33' : '#3d6a29'); },
  cobbled_deepslate: (px, r) => { noise(px, r, '#3f3f44', 14); for (let i = 0; i < 26; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#333338' : '#4c4c52'); },
  bedrock: (px, r) => { const cols = ['#3d3d3d', '#585858', '#2b2b2b', '#4a4a4a'].map(hex); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, `rgb(${cols[(r() * 4) | 0].join(',')})`); },
  sand: (px, r) => { noise(px, r, '#ded6a8', 22); speckle(px, r, '#cfc493', 30, 18); },
  red_sand: (px, r) => { noise(px, r, '#bb6a38', 22); speckle(px, r, '#a85a2c', 30, 18); },
  gravel: (px, r) => { noise(px, r, '#8a8a8a', 30); speckle(px, r, '#6f6f6f', 40, 40); speckle(px, r, '#a8a8a8', 24, 30); },
  clay: (px, r) => { noise(px, r, '#a4a8b8', 14); speckle(px, r, '#9498a8', 22, 14); },
  dirt: (px, r) => { noise(px, r, '#8b6a45', 30); speckle(px, r, '#6d5236', 26, 30); speckle(px, r, '#a58154', 14, 22); },
  coarse_dirt: (px, r) => { noise(px, r, '#7a5c39', 34); speckle(px, r, '#5d4429', 40, 30); },
  podzol_top: (px, r) => { noise(px, r, '#6b4a26', 26); speckle(px, r, '#8a6435', 22, 26); },
  podzol_side: (px, r) => { G.dirt(px, r); for (let x = 0; x < 16; x++) px(x, 0, '#5a3f20'); for (let x = 0; x < 16; x++) px(x, 1, '#6b4a26'); },
  mycelium_top: (px, r) => { noise(px, r, '#8a7a8a', 22); speckle(px, r, '#c9b8c9', 30, 24); },
  mycelium_side: (px, r) => { G.dirt(px, r); for (let x = 0; x < 16; x++) px(x, 0, '#8a7a8a'); for (let x = 0; x < 16; x++) px(x, 1, '#7a6a7a'); },
  grass_top: (px, r) => { noise(px, r, '#9b9b9b', 16); speckle(px, r, '#8a8a8a', 26, 16); },
  grass_side: (px, r) => {
    G.dirt(px, r);
    const g = hex('#6fae4e'), gd = hex('#4e8b36');
    for (let x = 0; x < 16; x++) {
      const depth = 3 + ((r() * 3) | 0);
      for (let y = 0; y < depth; y++) px(x, y, shade(y === depth - 1 ? gd : g, (r() - 0.5) * 18));
    }
  },
  moss: (px, r) => { noise(px, r, '#5b8a3c', 24); speckle(px, r, '#4a7a30', 40, 20); },
  snow: (px, r) => { noise(px, r, '#f4f9ff', 8); speckle(px, r, '#e6eef8', 20, 8); },
  ice: (px, r) => { noise(px, r, '#a9d8f5', 10, 0.86); for (let i = 0; i < 6; i++) { const x = (r() * 12) | 0, y = (r() * 12) | 0; for (let k = 0; k < 5; k++) px((x + k) % 16, (y + k) % 16, '#d6f0ff'); } },
  packed_ice: (px, r) => { noise(px, r, '#8fc4e8', 14); speckle(px, r, '#a9d8f5', 20, 16); },
  water: (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const wave = Math.sin((x + y * 0.6) * 0.9) * 8;
      px(x, y, shade(hex('#2f5fd0'), wave + (r() - 0.5) * 10), 0.78);
    }
  },
  lava: (px, r) => {
    noise(px, r, '#d4520f', 26);
    for (let i = 0; i < 20; i++) { const cx = (r() * 16) | 0, cy = (r() * 16) | 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = cx + x, Y = cy + y; if (X >= 0 && X < 16 && Y >= 0 && Y < 16 && r() > 0.4) px(X, Y, shade(hex('#ffb238'), (r() - 0.5) * 40)); } }
  },
  sandstone_top: (px, r) => { noise(px, r, '#e2d9ab', 14); },
  sandstone_side: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, y < 4 ? shade(hex('#efe6b8'), (r() - 0.5) * 8) : y < 12 ? shade(hex('#ded4a2'), (r() - 0.5) * 8) : shade(hex('#cfc493'), (r() - 0.5) * 8)); },
  red_sandstone_top: (px, r) => { noise(px, r, '#c8773f', 14); },
  red_sandstone_side: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, y < 4 ? '#d98a4c' : y < 12 ? '#c8773f' : '#b06232'); },
  terracotta: (px, r) => terracottaTile(px, r, '#96594a'),
  orange_terracotta: (px, r) => terracottaTile(px, r, '#a8582a'),
  yellow_terracotta: (px, r) => terracottaTile(px, r, '#ba8524'),
  brown_terracotta: (px, r) => terracottaTile(px, r, '#4d3324'),
  coal_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#2b2b2b'),
  iron_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#d8b18c'),
  copper_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#e07a4b'),
  gold_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#f2d14b'),
  redstone_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#d02020'),
  lapis_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#2a4bd0'),
  diamond_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#4fe3e0'),
  emerald_ore: (px, r) => oreTile(px, r, '#8a8a8a', '#3fd66a'),

  oak_log: (px, r) => logTile(px, r, '#6d5334'),
  oak_log_top: (px, r) => logTopTile(px, r, '#b08d5e'),
  oak_leaves: (px, r) => leavesTile(px, r, '#b0b0b0'),
  oak_planks: (px, r) => planksTile(px, r, '#a8814e'),
  oak_sapling: (px, r) => plant(px, (p) => { for (let y = 8; y < 16; y++) p(7, y, '#6b4f2d'); for (let y = 4; y < 9; y++) for (let x = 4; x < 12; x++) if ((x + y) % 3 !== 0) p(x, y, '#5d8f3c'); p(7, 3, '#6aa344'); }),
  birch_log: (px, r) => { noise(px, r, '#e2ded0', 12); for (let i = 0; i < 12; i++) { const x = (r() * 14) | 0, y = (r() * 16) | 0, w = 1 + ((r() * 3) | 0); for (let k = 0; k < w; k++) px(x + k, y, '#3a3a34'); } },
  birch_log_top: (px, r) => logTopTile(px, r, '#d8cba9'),
  birch_leaves: (px, r) => leavesTile(px, r, '#c8d0b8'),
  birch_planks: (px, r) => planksTile(px, r, '#c9b78a'),
  birch_sapling: (px, r) => G.oak_sapling(px, r),
  spruce_log: (px, r) => logTile(px, r, '#4a3a26'),
  spruce_log_top: (px, r) => logTopTile(px, r, '#7b6440'),
  spruce_leaves: (px, r) => leavesTile(px, r, '#8a9a88', 0.1),
  spruce_planks: (px, r) => planksTile(px, r, '#6b4f2d'),
  spruce_sapling: (px, r) => G.oak_sapling(px, r),
  jungle_log: (px, r) => logTile(px, r, '#55432c'),
  jungle_log_top: (px, r) => logTopTile(px, r, '#8a6a45'),
  jungle_leaves: (px, r) => leavesTile(px, r, '#9ab88a', 0.12),
  jungle_planks: (px, r) => planksTile(px, r, '#9a6a45'),
  jungle_sapling: (px, r) => G.oak_sapling(px, r),
  acacia_log: (px, r) => logTile(px, r, '#6a5240'),
  acacia_log_top: (px, r) => logTopTile(px, r, '#a8825a'),
  acacia_leaves: (px, r) => leavesTile(px, r, '#a8b88a', 0.16),
  acacia_planks: (px, r) => planksTile(px, r, '#b06a3a'),
  acacia_sapling: (px, r) => G.oak_sapling(px, r),
  dark_oak_log: (px, r) => logTile(px, r, '#3d2f1e'),
  dark_oak_log_top: (px, r) => logTopTile(px, r, '#6a4f30'),
  dark_oak_leaves: (px, r) => leavesTile(px, r, '#7a8a6a', 0.18),
  dark_oak_planks: (px, r) => planksTile(px, r, '#4d3320'),
  dark_oak_sapling: (px, r) => G.oak_sapling(px, r),

  ladder: (px, r) => { for (let x = 2; x < 14; x++) { px(x, 2, '#8a6a3f'); px(x, 13, '#8a6a3f'); } px(3, 0, '#8a6a3f'); px(3, 1, '#8a6a3f'); px(12, 0, '#8a6a3f'); px(12, 1, '#8a6a3f'); px(3, 14, '#8a6a3f'); px(3, 15, '#8a6a3f'); px(12, 14, '#8a6a3f'); px(12, 15, '#8a6a3f'); for (let y = 4; y < 14; y += 4) for (let x = 2; x < 14; x++) px(x, y, '#6b4f2d'); },
  vine: (px, r) => { for (let x = 0; x < 16; x += 3) for (let y = (r() * 4) | 0; y < 16; y++) if (r() > 0.25) px(x + ((r() * 2) | 0), y, r() < 0.5 ? '#3f7d33' : '#2f5f27'); },
  tall_grass: (px, r) => { for (let x = 1; x < 16; x += 2) { const h = 5 + ((r() * 10) | 0); for (let y = 15; y > 15 - h; y--) px(x + ((y % 3) === 0 ? 1 : 0), y, r() < 0.4 ? '#5d8f3c' : '#4a7a30'); } },
  fern: (px, r) => { for (let i = 0; i < 14; i++) px(2 + ((i * 7) % 12), 15 - ((i * 5) % 14), '#4a7a30'); },
  dead_bush: (px, r) => { for (let y = 4; y < 16; y++) px(7 + ((y % 5) < 2 ? 1 : 0), y, '#7a5a2a'); for (let i = 0; i < 8; i++) px(4 + ((r() * 8) | 0), 6 + ((r() * 8) | 0), '#8a6a35'); },
  poppy: (px, r) => { for (let y = 8; y < 16; y++) px(8, y, '#3f7d33'); px(7, 10, '#3f7d33'); px(9, 12, '#3f7d33'); for (let y = 3; y < 8; y++) for (let x = 6; x < 11; x++) if ((x + y) % 2 === 0) px(x, y, '#d02020'); px(8, 6, '#f2e14b'); },
  dandelion: (px, r) => { for (let y = 8; y < 16; y++) px(8, y, '#3f7d33'); for (let y = 3; y < 8; y++) for (let x = 6; x < 11; x++) if ((x + y) % 2 === 0) px(x, y, '#f2d14b'); px(8, 7, '#e0b020'); },
  oxeye_daisy: (px, r) => { for (let y = 8; y < 16; y++) px(8, y, '#3f7d33'); for (let y = 3; y < 8; y++) for (let x = 6; x < 11; x++) if ((x + y) % 2 === 0) px(x, y, '#f4f1e6'); px(8, 5, '#e0c040'); },
  cornflower: (px, r) => { for (let y = 8; y < 16; y++) px(8, y, '#3f7d33'); for (let y = 3; y < 8; y++) for (let x = 6; x < 11; x++) if ((x + y) % 2 === 0) px(x, y, '#4a6ad0'); },
  red_mushroom: (px, r) => { for (let y = 9; y < 16; y++) for (let x = 7; x < 10; x++) px(x, y, '#e8e0d0'); for (let y = 4; y < 9; y++) for (let x = 4; x < 13; x++) if (Math.hypot(x - 8, (y - 6) * 1.4) < 4) px(x, y, '#d02020'); speckle(px, r, '#f4f1e6', 8, 0); },
  brown_mushroom: (px, r) => { for (let y = 9; y < 16; y++) for (let x = 7; x < 10; x++) px(x, y, '#e8e0d0'); for (let y = 4; y < 9; y++) for (let x = 4; x < 13; x++) if (Math.hypot(x - 8, (y - 6) * 1.4) < 4) px(x, y, '#8a5a3a'); },
  sugar_cane: (px, r) => { for (let x = 3; x < 14; x += 3) for (let y = 2; y < 16; y++) px(x, y, (y % 5 === 0) ? '#6aa344' : '#8fc45a'); },
  wheat: (px, r) => { for (let x = 2; x < 15; x += 3) { for (let y = 16 - (8 + ((r() * 6) | 0)); y < 16; y++) px(x, y, '#8a9a3a'); for (let y = 3; y < 9; y++) px(x + ((y % 2) ? 1 : -1), y, '#d8c25a'); } },
  carrots: (px, r) => { for (let x = 3; x < 14; x += 3) for (let y = 7; y < 16; y++) px(x, y, '#3f7d33'); for (let x = 4; x < 13; x += 3) { px(x, 13, '#e88a2a'); px(x, 14, '#e88a2a'); px(x + 1, 15, '#e88a2a'); } },
  potatoes: (px, r) => { for (let x = 3; x < 14; x += 3) for (let y = 7; y < 16; y++) px(x, y, '#3f7d33'); for (let x = 4; x < 13; x += 3) { px(x, 13, '#c8a050'); px(x + 1, 14, '#c8a050'); } },
  pumpkin_top: (px, r) => { noise(px, r, '#c87a1e', 12); px(7, 7, '#6aa344'); px(8, 7, '#6aa344'); px(7, 8, '#6aa344'); },
  pumpkin_side: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, (x % 5 === 0) ? '#a85f14' : shade(hex('#d8882a'), (r() - 0.5) * 12)); },
  melon_top: (px, r) => { noise(px, r, '#4a8a3a', 14); },
  melon_side: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, (x % 4 === 0 || y % 6 === 0) ? '#3f7d33' : shade(hex('#5ba34a'), (r() - 0.5) * 12)); },
  cactus_top: (px, r) => { noise(px, r, '#4b8a42', 12); },
  cactus_side: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, (x === 0 || x === 15) ? '#2f5f27' : shade(hex('#3f7d3a'), (r() - 0.5) * 10)); for (let i = 0; i < 8; i++) px((r() * 16) | 0, (r() * 16) | 0, '#dfe8d0'); },

  table_top: (px, r) => { planksTile(px, r, '#a8814e'); for (let x = 0; x < 16; x++) { px(x, 0, '#6b4f2d'); px(x, 15, '#6b4f2d'); } for (let y = 0; y < 16; y++) { px(0, y, '#6b4f2d'); px(15, y, '#6b4f2d'); } px(2, 2, '#6b4f2d'); px(3, 2, '#6b4f2d'); px(2, 3, '#6b4f2d'); px(13, 2, '#6b4f2d'); px(12, 2, '#6b4f2d'); px(13, 3, '#6b4f2d'); },
  table_side: (px, r) => { planksTile(px, r, '#a8814e'); for (let x = 0; x < 16; x++) px(x, 0, '#8a6a3f'); for (let x = 0; x < 16; x++) px(x, 1, '#c9a06a'); px(4, 4, '#6b4f2d'); px(5, 4, '#6b4f2d'); px(4, 5, '#6b4f2d'); px(11, 4, '#6b4f2d'); px(10, 4, '#6b4f2d'); },
  furnace_top: (px, r) => { noise(px, r, '#7c7c7c', 14); for (let x = 0; x < 16; x++) { px(x, 0, '#5f5f5f'); px(x, 15, '#5f5f5f'); } },
  furnace_side: (px, r) => { stoneTile(px, r, '#7c7c7c'); for (let x = 4; x < 12; x++) { px(x, 8, '#3a3a3a'); px(x, 9, '#2b2b2b'); px(x, 10, '#3a3a3a'); } for (let x = 6; x < 10; x++) px(x, 7, '#f2a33c'); },
  chest_top: (px, r) => { noise(px, r, '#8a5a2a', 12); for (let x = 0; x < 16; x++) { px(x, 7, '#6b4420'); px(x, 8, '#6b4420'); } },
  chest_side: (px, r) => { noise(px, r, '#8a5a2a', 12); for (let x = 0; x < 16; x++) { px(x, 6, '#5d3a1a'); px(x, 7, '#5d3a1a'); } for (let y = 0; y < 16; y++) { px(0, y, '#6b4420'); px(15, y, '#6b4420'); } for (let x = 7; x < 9; x++) for (let y = 7; y < 10; y++) px(x, y, '#e8c45a'); },
  bookshelf: (px, r) => { planksTile(px, r, '#a8814e'); for (let y = 3; y < 13; y++) for (let x = 1; x < 15; x++) { if (x % 4 === 0) { px(x, y, '#6b4f2d'); continue; } const c = ['#b03a3a', '#3a5ba8', '#3f8a3a', '#a87a2a', '#7a3a8a'][(x + (y > 7 ? 2 : 0)) % 5]; px(x, y, c); } for (let x = 0; x < 16; x++) { px(x, 2, '#8a6a3f'); px(x, 13, '#8a6a3f'); } },
  torch: (px, r) => { for (let y = 6; y < 16; y++) { px(7, y, '#8a6a3f'); px(8, y, '#6b4f2d'); } px(7, 4, '#ffe08a'); px(8, 4, '#ffbf3f'); px(7, 5, '#ffbf3f'); px(8, 5, '#ffe08a'); px(6, 5, '#f2a33c'); px(9, 5, '#f2a33c'); },
  lantern: (px, r) => { for (let y = 5; y < 12; y++) for (let x = 5; x < 11; x++) px(x, y, (y === 5 || y === 11 || x === 5 || x === 10) ? '#4a4a4a' : '#ffdf7a'); px(7, 2, '#4a4a4a'); px(8, 2, '#4a4a4a'); px(7, 3, '#4a4a4a'); px(8, 3, '#4a4a4a'); px(7, 12, '#4a4a4a'); px(8, 12, '#4a4a4a'); },
  glass: (px, r) => { for (let x = 0; x < 16; x++) { px(x, 0, '#dff2ff', 0.6); px(x, 15, '#dff2ff', 0.6); } for (let y = 0; y < 16; y++) { px(0, y, '#dff2ff', 0.6); px(15, y, '#dff2ff', 0.6); } for (let i = 0; i < 5; i++) px(3 + i, 4 + i, '#ffffff', 0.5); },
  barrel_top: (px, r) => { planksTile(px, r, '#8a5a2a'); for (let y = 0; y < 16; y++) { px(0, y, '#4a4a4a'); px(15, y, '#4a4a4a'); } for (let x = 0; x < 16; x++) { px(x, 0, '#4a4a4a'); px(x, 15, '#4a4a4a'); } },
  barrel_side: (px, r) => { planksTile(px, r, '#8a5a2a'); for (let x = 0; x < 16; x++) { px(x, 2, '#4a4a4a'); px(x, 13, '#4a4a4a'); } },
  stone_bricks: (px, r) => brickTile(px, r, '#8f8f8f', '#5f5f5f', 4, 2),
  mossy_stone_bricks: (px, r) => { G.stone_bricks(px, r); for (let i = 0; i < 40; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#4b7d33' : '#3d6a29'); },
  cracked_stone_bricks: (px, r) => { G.stone_bricks(px, r); for (let i = 0; i < 6; i++) { let x = (r() * 16) | 0, y = (r() * 10) | 0; for (let k = 0; k < 6; k++) { px(x, y, '#4a4a4a'); x++; if (r() < 0.5) y++; } } },
  bricks: (px, r) => brickTile(px, r, '#9a4a3a', '#b8b0a8', 4, 4),
  quartz_block: (px, r) => { noise(px, r, '#efece3', 8); },
  smooth_stone: (px, r) => { noise(px, r, '#a0a0a0', 8); for (let x = 0; x < 16; x++) { px(x, 0, '#8a8a8a'); px(x, 15, '#8a8a8a'); } },
  polished_granite: (px, r) => { noise(px, r, '#9f6d5c', 10); speckle(px, r, '#b5836f', 14, 18); },
  polished_diorite: (px, r) => { noise(px, r, '#cfcfcf', 8); speckle(px, r, '#b0b0b0', 18, 14); },
  polished_andesite: (px, r) => { noise(px, r, '#8f8f8f', 10); },
  hay_top: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, (x % 3 === 0) ? '#a88a1e' : shade(hex('#c8a83a'), (r() - 0.5) * 14)); px(7, 7, '#8a1e1e'); px(8, 7, '#8a1e1e'); px(7, 8, '#8a1e1e'); px(8, 8, '#8a1e1e'); },
  hay_side: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, (y % 4 === 0) ? '#a88a1e' : shade(hex('#c8a83a'), (r() - 0.5) * 14)); for (let y = 0; y < 16; y++) { px(5, y, '#8a1e1e'); px(10, y, '#8a1e1e'); } },
  anvil: (px, r) => { noise(px, r, '#4a4a4a', 10); for (let x = 0; x < 16; x++) { px(x, 2, '#333'); px(x, 13, '#333'); } for (let y = 4; y < 12; y++) { px(2, y, '#3a3a3a'); px(13, y, '#3a3a3a'); } },
  enchant_top: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); px(x, y, d < 3 ? '#d02020' : (Math.abs(Math.sin(d * 1.4)) > 0.6 ? '#2a2a6a' : '#1a1a3a')); } for (let x = 0; x < 16; x++) { px(x, 0, '#4a4a4a'); px(x, 15, '#4a4a4a'); } },
  enchant_side: (px, r) => { noise(px, r, '#2a2a4a', 14); speckle(px, r, '#5a5a9a', 22, 24); speckle(px, r, '#d02020', 6, 0); },
  jukebox_top: (px, r) => { planksTile(px, r, '#6b4f2d'); for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) px(x, y, Math.hypot(x - 7.5, y - 7.5) < 3 ? '#3a3a3a' : '#8a6a3f'); },
  jukebox_side: (px, r) => { planksTile(px, r, '#6b4f2d'); for (let x = 0; x < 16; x++) { px(x, 2, '#3a3a3a'); px(x, 13, '#3a3a3a'); } },
  note_block: (px, r) => { planksTile(px, r, '#6b4f2d'); for (let i = 0; i < 14; i++) px(4 + ((r() * 8) | 0), 4 + ((r() * 8) | 0), '#2b2b2b'); },
  wool_white: (px, r) => woolTile(px, r, '#e9ecec'),
  wool_orange: (px, r) => woolTile(px, r, '#f07613'),
  wool_magenta: (px, r) => woolTile(px, r, '#bd44b3'),
  wool_light_blue: (px, r) => woolTile(px, r, '#3aafd9'),
  wool_yellow: (px, r) => woolTile(px, r, '#f8c627'),
  wool_lime: (px, r) => woolTile(px, r, '#70b919'),
  wool_pink: (px, r) => woolTile(px, r, '#ed8dac'),
  wool_gray: (px, r) => woolTile(px, r, '#3e4447'),
  wool_light_gray: (px, r) => woolTile(px, r, '#8e8e86'),
  wool_cyan: (px, r) => woolTile(px, r, '#158991'),
  wool_purple: (px, r) => woolTile(px, r, '#792aac'),
  wool_blue: (px, r) => woolTile(px, r, '#35399d'),
  wool_brown: (px, r) => woolTile(px, r, '#724728'),
  wool_green: (px, r) => woolTile(px, r, '#546d1b'),
  wool_red: (px, r) => woolTile(px, r, '#a12722'),
  wool_black: (px, r) => woolTile(px, r, '#141519'),

  netherrack: (px, r) => { noise(px, r, '#6d2b28', 26); speckle(px, r, '#4e1e1c', 30, 26); speckle(px, r, '#8a3a34', 18, 22); },
  soul_sand: (px, r) => { noise(px, r, '#6b4b32', 16); for (let i = 0; i < 4; i++) { const cx = 2 + ((r() * 11) | 0), cy = 2 + ((r() * 11) | 0); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (Math.hypot(x - 2, y - 2) < 2.2) px(Math.min(15, cx + x), Math.min(15, cy + y), '#4a3322'); } },
  soul_soil: (px, r) => { noise(px, r, '#5a4030', 18); speckle(px, r, '#432e20', 30, 20); },
  glowstone: (px, r) => { noise(px, r, '#8a6326', 16); for (let i = 0; i < 8; i++) { const cx = 1 + ((r() * 14) | 0), cy = 1 + ((r() * 14) | 0); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = cx + x, Y = cy + y; if (X >= 0 && X < 16 && Y >= 0 && Y < 16 && r() > 0.3) px(X, Y, ['#ffe9a3', '#ffd15e', '#ffbf3f'][(r() * 3) | 0]); } } },
  magma: (px, r) => { noise(px, r, '#5a1a12', 16); for (let i = 0; i < 12; i++) { const cx = (r() * 16) | 0, cy = (r() * 16) | 0; for (let k = 0; k < 4; k++) px((cx + k) % 16, (cy + ((k * 2) % 3)) % 16, '#f2701e'); } },
  basalt_top: (px, r) => { noise(px, r, '#5a5a5e', 14); },
  basalt_side: (px, r) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) px(x, y, (x % 4 === 0) ? '#3f3f44' : shade(hex('#5a5a5e'), (r() - 0.5) * 10)); },
  blackstone: (px, r) => { noise(px, r, '#2f2530', 14); speckle(px, r, '#41333f', 22, 18); },
  nether_bricks: (px, r) => brickTile(px, r, '#3a1f22', '#2a1416', 4, 4),
  crimson_nylium: (px, r) => { noise(px, r, '#8a2a3a', 22); speckle(px, r, '#b03a4a', 24, 22); },
  crimson_stem: (px, r) => logTile(px, r, '#6a2a3a'),
  crimson_stem_top: (px, r) => logTopTile(px, r, '#8a3a4a'),
  crimson_planks: (px, r) => planksTile(px, r, '#7a3a4a'),
  warped_nylium: (px, r) => { noise(px, r, '#2a7a6a', 22); speckle(px, r, '#3a9a8a', 24, 22); },
  warped_stem: (px, r) => logTile(px, r, '#2a5a5a'),
  warped_stem_top: (px, r) => logTopTile(px, r, '#3a7a7a'),
  warped_planks: (px, r) => planksTile(px, r, '#3a6a6a'),
  shroomlight: (px, r) => { noise(px, r, '#c86a2a', 16); speckle(px, r, '#ffcf5a', 30, 24); speckle(px, r, '#ff9a3c', 20, 20); },
  nether_wart_block: (px, r) => { noise(px, r, '#7a1f2a', 22); speckle(px, r, '#5a1420', 30, 20); },
  obsidian: (px, r) => { noise(px, r, '#170f22', 12); speckle(px, r, '#3a2a5a', 14, 24); },
  crying_obsidian: (px, r) => { G.obsidian(px, r); for (let i = 0; i < 5; i++) { const x = (r() * 16) | 0; for (let y = (r() * 10) | 0; y < 16; y++) px(x, y, '#5a3aa0'); } },
  ancient_debris: (px, r) => { noise(px, r, '#4a3a30', 16); for (let i = 0; i < 20; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#6b4a3a' : '#2f2420'); },
  ancient_debris_top: (px, r) => { noise(px, r, '#5a4438', 14); },
  nether_quartz_ore: (px, r) => { G.netherrack(px, r); for (let i = 0; i < 6; i++) { const cx = 1 + ((r() * 13) | 0), cy = 1 + ((r() * 13) | 0); for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) { const X = cx + x, Y = cy + y; if (X < 16 && Y < 16 && r() > 0.25) px(X, Y, shade(hex('#f2eee4'), (r() - 0.5) * 24)); } } },
  nether_gold_ore: (px, r) => { G.netherrack(px, r); for (let i = 0; i < 7; i++) { const cx = 1 + ((r() * 13) | 0), cy = 1 + ((r() * 13) | 0); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const X = cx + x, Y = cy + y; if (X < 16 && Y < 16 && r() > 0.2) px(X, Y, '#f2d14b'); } } },
  end_stone: (px, r) => { noise(px, r, '#dbdba0', 14); speckle(px, r, '#c8c88a', 30, 14); speckle(px, r, '#eeeed0', 14, 10); },
  end_portal_frame_top: (px, r) => { noise(px, r, '#2f5a4a', 12); for (let x = 0; x < 16; x++) { px(x, 0, '#1b3a2e'); px(x, 15, '#1b3a2e'); } for (let y = 0; y < 16; y++) { px(0, y, '#1b3a2e'); px(15, y, '#1b3a2e'); } for (let x = 6; x < 10; x++) for (let y = 6; y < 10; y++) px(x, y, '#7fe3c0'); },
  end_portal_frame_eye: (px, r) => {
    noise(px, r, '#2f5a4a', 12);
    for (let x = 0; x < 16; x++) { px(x, 0, '#1b3a2e'); px(x, 15, '#1b3a2e'); }
    for (let y = 0; y < 16; y++) { px(0, y, '#1b3a2e'); px(15, y, '#1b3a2e'); }
    for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) if (Math.hypot(x - 7.5, y - 7.5) < 3.6) px(x, y, '#1a5a4a');
    for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) if (Math.hypot(x - 7.5, y - 7.5) < 2.2) px(x, y, '#7fe3c0');
    px(7, 7, '#ffffff'); px(8, 7, '#ffffff'); px(7, 8, '#bff8e8');
  },
  end_portal_frame_side: (px, r) => { noise(px, r, '#2f5a4a', 12); speckle(px, r, '#3f7a62', 20, 16); },
  end_portal: (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, '#05030a');
    for (let i = 0; i < 34; i++) { const x = (r() * 16) | 0, y = (r() * 16) | 0; px(x, y, r() < 0.5 ? '#3fd6c0' : '#a75cff'); }
    for (let i = 0; i < 6; i++) { const x = (r() * 14) | 0, y = (r() * 14) | 0; px(x, y, '#ffffff'); px(x + 1, y, '#cfd8ff'); }
  },
  end_stone_bricks: (px, r) => brickTile(px, r, '#dcdca6', '#b9b986', 4, 4),
  purpur_block: (px, r) => { noise(px, r, '#a97db5', 16); speckle(px, r, '#bd93c9', 26, 14); speckle(px, r, '#8f649b', 18, 14); },
  purpur_pillar: (px, r) => { noise(px, r, '#a97db5', 12); for (let x = 0; x < 16; x += 3) for (let y = 0; y < 16; y++) px(x, y, '#9a6ea6'); },
  purpur_pillar_top: (px, r) => { noise(px, r, '#b78ac4', 10); for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) if (x === 3 || x === 12 || y === 3 || y === 12) px(x, y, '#8f649b'); for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) px(x, y, '#d8b7e2'); },
  chorus_plant: (px, r) => { noise(px, r, '#5d3f5d', 12); for (let i = 0; i < 5; i++) { const x = 2 + ((r() * 12) | 0), y = 2 + ((r() * 12) | 0); for (let k = 0; k < 3; k++) px(x, y + k, '#8a5f8a'); } speckle(px, r, '#7a507a', 16, 12); },
  chorus_flower: (px, r) => { noise(px, r, '#9a6fa8', 14); speckle(px, r, '#c79ad8', 22, 16); speckle(px, r, '#e8c8f4', 10, 10); },
  end_rod: (px, r) => { for (let y = 4; y < 16; y++) { px(7, y, '#f4f0ff'); px(8, y, '#d8d0f0'); } for (let y = 0; y < 4; y++) { px(7, y, '#ffffff'); px(8, y, '#e8e0ff'); } px(6, 3, '#cfc4f0'); px(9, 3, '#cfc4f0'); },
  end_gateway: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, '#0b0518'); for (let i = 0; i < 40; i++) { const x = (r() * 16) | 0, y = (r() * 16) | 0; px(x, y, r() < 0.55 ? '#a75cff' : r() < 0.8 ? '#5f2bb8' : '#ffffff'); } },
  portal: (px, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = Math.sin((x + y * 0.7) * 0.9) * 0.5 + 0.5; const c = v > 0.6 ? '#a75cff' : v > 0.3 ? '#7a2bd6' : '#4d1590'; px(x, y, shade(hex(c), (r() - 0.5) * 30), 0.9); } },
};

// Any texture name a block asks for that we have not drawn gets a loud fallback.
function fallback(name) {
  return (px, r) => {
    const h = hashStr(name);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, ((x >> 2) + (y >> 2)) % 2 ? '#ff00aa' : '#111111');
  };
}

const tileNames = [];
const tileIndex = {};

export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, SIZE, SIZE);

  // every texture referenced by a block, in table order
  const names = [];
  for (const b of Object.values(BLOCKS)) {
    if (!b.tex) continue;
    for (const n of [b.tex.all, b.tex.top, b.tex.side, b.tex.bottom]) if (n && !names.includes(n)) names.push(n);
  }

  const missing = [];
  names.forEach((name, i) => {
    const ox = (i % COLS) * TILE;
    const oy = Math.floor(i / COLS) * TILE;
    const r = rng(hashStr(name));
    const px = (x, y, color, alpha) => {
      if (x < 0 || x > 15 || y < 0 || y > 15) return;
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, oy + y, 1, 1);
      ctx.globalAlpha = 1;
    };
    const gen = G[name];
    if (!gen) missing.push(name);
    (gen || fallback(name))(px, r);
    tileNames.push(name);
    tileIndex[name] = i;
  });
  if (missing.length) console.warn('missing textures:', missing.join(', '));

  return { canvas, tileIndex, cols: COLS, tile: TILE };
}

export function tileUV(atlas, name, inset = 0.0008) {
  const idx = atlas.tileIndex[name];
  if (idx === undefined) return [0, 0, 1 / COLS, 1 / COLS];
  const col = idx % atlas.cols;
  const row = Math.floor(idx / atlas.cols);
  const u0 = col / atlas.cols + inset;
  const v1 = 1 - row / atlas.cols - inset;
  const u1 = (col + 1) / atlas.cols - inset;
  const v0 = 1 - (row + 1) / atlas.cols + inset;
  return [u0, v0, u1, v1];
}

// ---------------------------------------------------------------- item icons
function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }

export function drawItemIcon(ctx, key, size, atlas) {
  const item = ITEMS[key];
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;
  if (!item) return;
  const p = size / 16;
  const R = (x, y, w, h, c) => rect(ctx, x * p, y * p, w * p, h * p, c);

  if (item.block !== undefined) {
    const b = BLOCKS[item.block];
    const side = atlas.tileIndex[b.tex.side || b.tex.all] !== undefined ? (b.tex.side || b.tex.all) : (b.tex.all || b.tex.top);
    const top = atlas.tileIndex[b.tex.top || b.tex.all] !== undefined ? (b.tex.top || b.tex.all) : side;
    const draw = (name, dx, dy, w, h, alpha) => {
      const idx = atlas.tileIndex[name];
      if (idx === undefined) return;
      const col = idx % atlas.cols, row = Math.floor(idx / atlas.cols);
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      ctx.drawImage(atlas.canvas, col * TILE, row * TILE, TILE, TILE, dx, dy, w, h);
      ctx.globalAlpha = 1;
    };
    // simple 3D block: top parallelogram + front face
    draw(top, 2 * p, 2 * p, 12 * p, 5 * p);
    draw(side, 2 * p, 6 * p, 12 * p, 9 * p);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(2 * p, 6 * p, 12 * p, 9 * p);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(2 * p, 2 * p, 12 * p, 4 * p);
    return;
  }

  const icon = item.icon || { shape: 'stick', color: '#c9b78a' };
  const c = icon.color || '#c9b78a';
  const d = icon.dark || shade(hex(c), -40);
  const handle = icon.handle || '#6b4f2d';
  const s = icon.shape || 'stick';

  switch (s) {
    case 'pickaxe':
      R(8, 3, 2, 12, handle); R(8, 3, 2, 2, d);
      R(3, 2, 3, 2, c); R(10, 2, 3, 2, c); R(5, 1, 6, 2, c); R(3, 2, 10, 1, c);
      R(6, 3, 1, 2, d); R(9, 3, 1, 2, d);
      break;
    case 'axe':
      R(8, 4, 2, 11, handle);
      R(4, 3, 5, 5, c); R(4, 3, 2, 1, d); R(6, 7, 3, 1, d);
      break;
    case 'shovel':
      R(8, 3, 2, 11, handle); R(6, 2, 6, 5, c); R(6, 6, 6, 1, d);
      break;
    case 'sword':
      R(7, 9, 2, 6, handle); R(5, 10, 6, 2, '#c9a24e');
      R(8, 2, 2, 8, c); R(8, 2, 1, 8, '#ffffff'); R(9, 2, 1, 8, d);
      break;
    case 'hoe':
      R(8, 4, 2, 11, handle); R(4, 3, 10, 2, c); R(4, 5, 3, 2, c); R(4, 3, 2, 1, d);
      break;
    case 'bow':
      R(4, 2, 2, 12, handle); R(5, 1, 2, 2, handle); R(5, 13, 2, 2, handle);
      R(6, 2, 1, 12, '#e8e0d0'); R(9, 7, 5, 1, '#e8e0d0');
      break;
    case 'arrow':
      R(4, 11, 2, 2, '#e8e0d0'); R(6, 9, 2, 2, handle); R(8, 7, 2, 2, handle);
      R(10, 2, 4, 4, '#d8d8d8'); R(11, 2, 2, 2, '#ffffff');
      break;
    case 'eye':
      R(3, 4, 10, 8, '#1a5a4a'); R(4, 3, 8, 2, '#2f7a62');
      R(5, 6, 6, 4, c); R(7, 7, 2, 2, '#0a2a20'); R(7, 6, 1, 1, '#ffffff');
      R(2, 6, 2, 3, '#6aa344'); R(12, 6, 2, 3, '#6aa344');
      break;
    case 'elytra':
      R(2, 4, 4, 8, c); R(10, 4, 4, 8, c);
      R(2, 4, 2, 2, '#cfcfcf'); R(12, 4, 2, 2, '#cfcfcf');
      R(4, 6, 2, 6, d); R(10, 6, 2, 6, d);
      R(7, 3, 2, 6, '#6a6a6a'); R(6, 9, 4, 2, '#4a4a4a');
      break;
    case 'shears':
      R(3, 3, 2, 10, '#c9c9cf'); R(11, 3, 2, 10, '#c9c9cf'); R(5, 7, 6, 2, '#8a8a8f'); R(4, 13, 3, 2, '#4a4a4a'); R(9, 13, 3, 2, '#4a4a4a');
      break;
    case 'flint_and_steel':
      R(2, 7, 9, 2, '#c9c9cf'); R(2, 9, 2, 5, '#8a8a8f'); R(9, 8, 4, 6, '#3f3f46'); R(10, 9, 2, 3, '#2b2b31'); R(11, 3, 1, 3, '#ffe08a'); R(12, 2, 1, 2, '#ffbf3f');
      break;
    case 'ingot':
      R(3, 5, 10, 2, shade(hex(c), 30)); R(2, 7, 12, 4, c); R(3, 11, 10, 1, d); R(4, 6, 8, 1, '#ffffff44');
      break;
    case 'nugget':
      R(5, 6, 6, 5, c); R(6, 5, 4, 1, shade(hex(c), 30)); R(6, 11, 4, 1, d);
      break;
    case 'gem':
      R(6, 3, 4, 2, shade(hex(c), 30)); R(4, 5, 8, 4, c); R(6, 9, 4, 2, shade(hex(c), -20)); R(7, 11, 2, 2, d); R(6, 5, 2, 2, '#ffffff66');
      break;
    case 'raw':
      R(4, 5, 8, 7, c); R(5, 4, 5, 1, shade(hex(c), 24)); R(6, 6, 2, 2, '#ffffff44'); R(9, 9, 2, 2, shade(hex(c), -24));
      break;
    case 'dust':
      R(5, 7, 2, 2, c); R(8, 5, 2, 2, c); R(9, 9, 2, 2, c); R(6, 10, 2, 2, c); R(8, 8, 1, 1, shade(hex(c), 30));
      break;
    case 'ball':
      R(5, 4, 6, 8, c); R(4, 6, 8, 4, c); R(6, 5, 2, 2, '#ffffff55'); R(6, 11, 4, 1, d);
      break;
    case 'stick': case 'rod':
      R(4, 11, 2, 2, c); R(6, 9, 2, 2, c); R(8, 7, 2, 2, c); R(10, 5, 2, 2, c); R(11, 3, 2, 2, shade(hex(c), 20));
      break;
    case 'string':
      R(3, 3, 2, 9, c); R(5, 2, 2, 2, c); R(7, 4, 2, 8, shade(hex(c), -20)); R(9, 3, 2, 8, c); R(11, 5, 2, 7, shade(hex(c), -10));
      break;
    case 'feather':
      R(10, 3, 2, 10, '#d8d8d8'); R(7, 4, 3, 7, c); R(6, 5, 2, 4, shade(hex(c), -16)); R(9, 12, 2, 3, '#8a8a8a');
      break;
    case 'leather':
      R(3, 4, 10, 8, c); R(4, 3, 8, 1, shade(hex(c), 20)); R(5, 6, 6, 4, d); R(4, 11, 8, 1, shade(hex(c), -24));
      break;
    case 'bone':
      R(4, 4, 2, 2, c); R(10, 4, 2, 2, c); R(6, 5, 4, 6, c); R(4, 10, 2, 2, c); R(10, 10, 2, 2, c); R(7, 6, 1, 4, '#ffffff88');
      break;
    case 'paper':
      R(3, 3, 10, 11, c); R(3, 3, 10, 1, '#ffffff'); for (let y = 6; y < 12; y += 3) R(5, y, 6, 1, '#b8b8b8');
      break;
    case 'book':
      R(3, 2, 10, 12, c); R(4, 3, 8, 10, '#f4f1e6'); R(4, 3, 1, 10, d); for (let y = 5; y < 11; y += 2) R(6, y, 5, 1, '#b8b8b8');
      break;
    case 'seeds':
      R(4, 8, 2, 2, c); R(7, 6, 2, 2, c); R(10, 9, 2, 2, c); R(6, 11, 2, 2, c); R(9, 4, 2, 2, c);
      break;
    case 'wheat':
      for (let x = 3; x < 14; x += 3) { R(x, 9, 1, 7, '#8a9a3a'); for (let y = 3; y < 9; y += 2) { R(x - 1, y, 2, 1, c); R(x + 1, y + 1, 1, 1, c); } }
      break;
    case 'apple':
      R(4, 5, 8, 8, c); R(3, 7, 10, 4, c); R(5, 4, 3, 2, shade(hex(c), 24)); R(11, 4, 1, 3, '#6b4f2d'); R(12, 3, 2, 1, '#3f7d33'); R(6, 9, 2, 2, '#ffffff55');
      break;
    case 'bread':
      R(3, 6, 10, 4, c); R(2, 7, 12, 3, c); R(4, 5, 8, 1, shade(hex(c), 26)); R(5, 8, 6, 1, '#8a5a2a'); R(4, 10, 8, 1, '#8a5a2a');
      break;
    case 'meat':
      R(3, 5, 10, 7, c); R(4, 4, 7, 1, shade(hex(c), 30)); R(3, 10, 10, 1, d); R(6, 7, 3, 2, shade(hex(c), 24)); R(11, 8, 2, 2, '#efe6d6');
      break;
    case 'cookie':
      R(4, 4, 8, 8, c); R(5, 4, 6, 1, shade(hex(c), 24)); R(6, 6, 2, 1, '#4a2a1a'); R(9, 8, 1, 1, '#4a2a1a'); R(7, 9, 2, 1, '#4a2a1a');
      break;
    case 'pie':
      R(3, 8, 10, 5, c); R(2, 9, 12, 3, shade(hex(c), 12)); R(4, 7, 8, 1, '#f0c46a'); R(5, 10, 2, 2, '#b06a3a'); R(9, 11, 2, 1, '#b06a3a');
      break;
    case 'carrot':
      R(5, 3, 4, 2, '#3f7d33'); R(7, 5, 2, 9, c); R(6, 6, 1, 6, shade(hex(c), 24)); R(8, 8, 1, 4, d);
      break;
    case 'potato':
      R(4, 5, 8, 7, c); R(3, 7, 10, 4, c); R(6, 6, 2, 1, shade(hex(c), 26)); R(9, 9, 2, 1, d);
      break;
    case 'melon_slice':
      R(3, 4, 10, 9, c); R(4, 5, 8, 6, '#e8505a'); R(6, 7, 1, 1, '#2b2b2b'); R(9, 9, 1, 1, '#2b2b2b'); R(3, 4, 10, 1, '#ffffff55');
      break;
    case 'stew':
      R(3, 6, 10, 5, c); R(2, 7, 12, 3, '#a86a3a'); R(4, 5, 2, 1, '#e8c45a'); R(9, 5, 2, 1, '#e8c45a'); R(4, 11, 8, 1, '#8a5a2a');
      break;
    case 'armor_helmet':
      R(3, 4, 10, 7, c); R(3, 10, 10, 2, d); R(4, 11, 3, 3, d); R(10, 11, 3, 3, d); R(3, 4, 10, 1, shade(hex(c), 26)); R(5, 6, 2, 2, '#00000033'); R(10, 6, 2, 2, '#00000033');
      break;
    case 'armor_chestplate':
      R(3, 4, 10, 8, c); R(2, 4, 2, 5, d); R(12, 4, 2, 5, d); R(6, 4, 4, 1, '#00000044'); R(3, 11, 10, 2, d); R(5, 5, 1, 5, shade(hex(c), 22));
      break;
    case 'armor_leggings':
      R(3, 3, 10, 3, c); R(3, 6, 4, 8, c); R(9, 6, 4, 8, c); R(7, 6, 2, 5, d); R(3, 13, 4, 1, d); R(9, 13, 4, 1, d);
      break;
    case 'armor_boots':
      R(3, 8, 4, 5, c); R(9, 8, 4, 5, c); R(3, 12, 5, 2, d); R(9, 12, 5, 2, d); R(4, 9, 1, 3, shade(hex(c), 22));
      break;
    default:
      R(4, 4, 8, 8, c);
  }
}

export function makeItemIconCanvas(key, atlas, size = 40) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  drawItemIcon(c.getContext('2d'), key, size, atlas);
  return c;
}

export { TILE, COLS, SIZE };
