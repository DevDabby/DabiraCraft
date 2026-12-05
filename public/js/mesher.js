// Chunk meshing: culled faces, ambient occlusion, biome tint and shaped
// blocks (crosses, slabs, stairs, fences, panes, torches).
import * as THREE from 'three';
import { BLOCKS, isOpaqueCube } from './blocks.js';
import { CHUNK } from './world.js';
import { HEIGHT, BIOME_LIST } from './terrain.mjs';
import { tileUV } from './textures.js';

const PAD = 1;
const PS = CHUNK + PAD * 2;
const pidx = (x, y, z) => (x + PAD) + PS * ((z + PAD) + PS * y);

const BIOME_TINT = [];
for (const b of BIOME_LIST) BIOME_TINT[b.id] = b.tint;

// Copy a chunk plus a 1-block border from its neighbours, with biome ids.
export function makePadded(chunk, world) {
  const arr = new Uint8Array(PS * PS * HEIGHT);
  const bio = new Uint8Array(PS * PS);
  const blocks = chunk.blocks;
  for (let z = -1; z <= CHUNK; z++) {
    for (let x = -1; x <= CHUNK; x++) {
      const inside = x >= 0 && x < CHUNK && z >= 0 && z < CHUNK;
      if (inside) {
        for (let y = 0; y < HEIGHT; y++) arr[pidx(x, y, z)] = blocks[x + CHUNK * (z + CHUNK * y)];
        bio[(x + PAD) + PS * (z + PAD)] = chunk.biomes[x + CHUNK * z];
      } else {
        const wx = chunk.cx * CHUNK + x, wz = chunk.cz * CHUNK + z;
        for (let y = 0; y < HEIGHT; y++) arr[pidx(x, y, z)] = world.getBlockSoft(wx, y, wz);
        bio[(x + PAD) + PS * (z + PAD)] = world.biomeIdAt(wx, wz);
      }
    }
  }
  return { data: arr, bio };
}

const FACES = [
  { dir: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], light: 0.80, face: 'side', axis: 0 },
  { dir: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], light: 0.74, face: 'side', axis: 0 },
  { dir: [0, 1, 0], corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], light: 1.00, face: 'top', axis: 1 },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], light: 0.52, face: 'bottom', axis: 1 },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], light: 0.90, face: 'side', axis: 2 },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], light: 0.84, face: 'side', axis: 2 },
];

function boxList(id) {
  const b = BLOCKS[id];
  const shape = b.shape || 'cube';
  if (shape === 'slab') return [[0, 0, 0, 1, 0.5, 1]];
  if (shape === 'stairs') return [[0, 0, 0, 1, 0.5, 1], [0, 0.5, 0, 1, 1, 0.5]];
  if (shape === 'torch') return [[0.4375, 0, 0.4375, 0.5625, 0.625, 0.5625]];
  if (shape === 'pane') return [[0.4375, 0, 0, 0.5625, 1, 1]];
  if (shape === 'fence') return [[0.375, 0, 0.375, 0.625, 1, 0.625], [0.375, 0.375, 0.4375, 0.625, 0.5625, 0.5625], [0.4375, 0.375, 0.375, 0.5625, 0.5625, 0.625]];
  if (shape === 'anvil') return [[0, 0, 0.125, 1, 0.375, 0.875], [0.1875, 0.375, 0.25, 0.8125, 0.625, 0.75], [0, 0.625, 0, 1, 0.875, 1]];
  if (shape === 'ladder') return [[0, 0, 0.4375, 1, 1, 0.5]];
  return [[0, 0, 0, 1, 1, 1]];
}

function shouldDraw(neighbor, own) {
  if (neighbor === own) return false;
  if (neighbor === 0) return true;
  if (neighbor < 0) return true;
  const b = BLOCKS[neighbor];
  if (!b) return true;
  if (isOpaqueCube(neighbor)) return false;
  return true;
}

export function buildChunkMesh(padded, atlas, water, opts = {}) {
  const data = padded.data || padded;
  const bio = padded.bio;
  const maxY = Math.min(HEIGHT - 1, (opts.top ?? HEIGHT - 1) + 1);
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const tintOf = (lx, lz, mode, face, def) => {
    if (!mode) return null;
    if (!bio) return mode === 'foliage' ? [0.55, 0.72, 0.36] : [0.57, 0.76, 0.35];
    const t = BIOME_TINT[bio[(lx + PAD) + PS * (lz + PAD)]] || [0.57, 0.76, 0.35];
    if (mode === 'grass' && face !== 'top') return null;
    return t;
  };

  const aoAt = (x, y, z, f, p) => {
    if (f.axis === 0) { // x face
      const s = (a) => (p[a] === 1 ? 1 : -1);
      const o = (a, b) => [0, 0, 0];
    }
    return 1;
  };

  const solidAt = (x, y, z) => {
    if (y < 0 || y >= HEIGHT) return false;
    const id = data[pidx(x, y, z)];
    return id > 0 && isOpaqueCube(id);
  };

  // ---------------------------------------------------------- opaque pass
  for (let y = 0; y <= maxY; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const id = data[pidx(x, y, z)];
        if (!id) continue;
        const def = BLOCKS[id];
        if (!def) continue;
        const isWater = def.liquid === true && id === 8;
        if (isWater !== !!water) continue;
        if (water && id !== 8) continue;

        if (water) {
          // --- water: flat top plane at 0.9 and sides down to it
          const above = data[pidx(x, y + 1, z)];
          const surface = above !== 8 ? 0.88 : 1;
          const [u0, v0, u1, v1] = tileUV(atlas, 'water');
          const pushQuad = (pts, uv, l) => {
            const base = positions.length / 3;
            for (let i = 0; i < 4; i++) {
              positions.push(pts[i][0], pts[i][1], pts[i][2]);
              uvs.push(uv[i][0], uv[i][1]);
              colors.push(l, l, l * 1.02);
            }
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          };
          if (surface < 1 || above !== 8) {
            pushQuad([[x, y + surface, z + 1], [x + 1, y + surface, z + 1], [x + 1, y + surface, z], [x, y + surface, z]],
              [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1.0);
          }
          const sides = [
            { d: [1, 0, 0], pts: [[x + 1, y, z + 1], [x + 1, y, z], [x + 1, y + surface, z], [x + 1, y + surface, z + 1]], light: 0.8 },
            { d: [-1, 0, 0], pts: [[x, y, z], [x, y, z + 1], [x, y + surface, z + 1], [x, y + surface, z]], light: 0.74 },
            { d: [0, 0, 1], pts: [[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + surface, z + 1], [x, y + surface, z + 1]], light: 0.9 },
            { d: [0, 0, -1], pts: [[x + 1, y, z], [x, y, z], [x, y + surface, z], [x + 1, y + surface, z]], light: 0.84 },
            { d: [0, -1, 0], pts: [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], light: 0.55 },
          ];
          for (const s of sides) {
            const n = data[pidx(x + s.d[0], y + s.d[1], z + s.d[2])];
            if (n === 8) continue;
            if (isOpaqueCube(n)) continue;
            pushQuad(s.pts, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], s.light);
          }
          continue;
        }

        const shape = def.shape || 'cube';
        if (shape === 'cross' || shape === 'crop') {
          // two crossed planes with alpha
          const texName = def.tex.all || def.tex.side;
          const [u0, v0, u1, v1] = tileUV(atlas, texName);
          const tint = tintOf(x, z, def.tint, 'side', def) || [1, 1, 1];
          const hgt = shape === 'crop' ? 0.8 : 1;
          const planes = [
            [[x + 0.15, y, z + 0.15], [x + 0.85, y, z + 0.85], [x + 0.85, y + hgt, z + 0.85], [x + 0.15, y + hgt, z + 0.15]],
            [[x + 0.85, y, z + 0.15], [x + 0.15, y, z + 0.85], [x + 0.15, y + hgt, z + 0.85], [x + 0.85, y + hgt, z + 0.15]],
          ];
          for (const pts of planes) {
            for (const order of [[0, 1, 2, 3], [3, 2, 1, 0]]) {
              const base = positions.length / 3;
              for (const i of order) {
                positions.push(pts[i][0], pts[i][1], pts[i][2]);
                uvs.push(i === 0 || i === 3 ? u0 : u1, i < 2 ? v0 : v1);
                colors.push(0.95 * tint[0], 0.95 * tint[1], 0.95 * tint[2]);
              }
              indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
          }
          continue;
        }

        const boxes = boxList(id);
        for (const [bx0, by0, bz0, bx1, by1, bz1] of boxes) {
          for (const f of FACES) {
            const nx = x + f.dir[0], ny = y + f.dir[1], nz = z + f.dir[2];
            const n = data[pidx(nx, ny, nz)];
            if (shape === 'cube') {
              if (!shouldDraw(n, id)) continue;
            }
            const texName = (def.tex && (def.tex[f.face] || def.tex.all || def.tex.side)) || 'stone';
            const [u0, v0, u1, v1] = tileUV(atlas, texName);
            const tint = tintOf(x, z, def.tint, f.face, def);
            const base = positions.length / 3;
            // corner coordinates for the box face
            const cs = f.corners;
            const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
            for (let c = 0; c < 4; c++) {
              const p = cs[c];
              const px = x + bx0 + p[0] * (bx1 - bx0);
              const py = y + by0 + p[1] * (by1 - by0);
              const pz = z + bz0 + p[2] * (bz1 - bz0);
              positions.push(px, py, pz);
              uvs.push(uv[c][0], uv[c][1]);
              let light = f.light;
              if (shape === 'cube') {
                // ambient occlusion from the three blocks around this corner
                const s1 = [0, 0, 0], s2 = [0, 0, 0], s3 = [0, 0, 0];
                const axes = [0, 1, 2].filter((a) => a !== f.axis);
                const sgn = (a) => (p[a] === 1 ? 1 : -1);
                s1[axes[0]] = sgn(axes[0]);
                s2[axes[1]] = sgn(axes[1]);
                s3[axes[0]] = sgn(axes[0]); s3[axes[1]] = sgn(axes[1]);
                const bx = nx, by = ny, bz = nz;
                const a1 = solidAt(bx + s1[0], by + s1[1], bz + s1[2]) ? 1 : 0;
                const a2 = solidAt(bx + s2[0], by + s2[1], bz + s2[2]) ? 1 : 0;
                const a3 = solidAt(bx + s3[0], by + s3[1], bz + s3[2]) ? 1 : 0;
                const ao = a1 && a2 ? 0 : 3 - (a1 + a2 + a3);
                light *= 0.55 + ao * 0.15;
              }
              const tr = tint ? tint[0] : 1, tg = tint ? tint[1] : 1, tb = tint ? tint[2] : 1;
              colors.push(light * tr, light * tg, light * tb);
            }
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
    }
  }

  if (!positions.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}
