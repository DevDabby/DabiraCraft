// DabiraCraft v2 — client
import * as THREE from 'three';
import {
  BLOCKS, ITEMS, B, craftResult, SMELTING, maxStack, CREATIVE_TABS, ARMOR_SLOTS, ARMOR_DEF,
} from './blocks.js';
import { buildAtlas, makeItemIconCanvas } from './textures.js';
import { World, CHUNK, HEIGHT, SEA } from './world.js';
import { buildChunkMesh, makePadded } from './mesher.js';
import { BIOMES, BIOME_LIST } from './terrain.mjs';
import { MOB_SPECS, MOB_FACES } from './mobmodels.js';
import { Net } from './net.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- constants
const RENDER_DIST = 5;
const PLAYER_W = 0.3;
const PLAYER_H = 1.8;
const EYE = 1.62;
const GRAVITY = 30;
const JUMP = 8.6;
const WALK = 4.7;
const SPRINT = 7.4;
const FLY_SPEED = 12;
const REACH = 5.5;

// ---------------------------------------------------------------- state
let atlas = null, atlasTex = null;
let renderer, scene, camera;
let solidMat, waterMat;
let world = null, net = null, started = false;

const me = {
  pos: new THREE.Vector3(0, 80, 0), vel: new THREE.Vector3(),
  yaw: 0, pitch: 0, onGround: false, flying: false, inWater: false, inLava: false,
  name: 'player', lastFall: 0,
};

const keys = new Set();
let mining = false, mineTarget = null, mineProgress = 0;
let lastAttack = 0;

const inv = new Array(36).fill(null);
const armorInv = { helmet: null, chestplate: null, leggings: null, boots: null };
let selected = 0;
let heldStack = null;
const craftSlots = new Array(9).fill(null);
let craftSize = 2;
let uiPanel = null; // 'inv' | 'creative' | 'chest' | 'trade'
let openChestPos = null;
let chestItems = [];
let tradeData = null;

const others = new Map();
let lastMoveSent = 0;
let mode = 'survival';
let dim = 'overworld';
let portalArmed = false, portalTimer = 0, portalCooldown = 0, lavaTimer = 0;
let lastPortal = null;
let dead = false, deathCause = '';

let health = 20, hunger = 20, hurtUntil = 0, starveTimer = 0, regenTimer = 0, hungerTimer = 0;
const spawnPoint = new THREE.Vector3();

const mobs = new Map();
const projectiles = new Map();

let worldTime = 1000;
let weather = 'clear';
let lightLevel = 1;
const effects = new Map();
let gliding = false;
let lastSpaceTap = 0;
let eyeUntil = 0, eyeDirX = 0, eyeDirZ = 0;

function hasEffect(name) {
  const until = effects.get(name);
  if (!until) return false;
  if (performance.now() > until) { effects.delete(name); return false; }
  return true;
}

// ---------------------------------------------------------------- sky
let cloudTex = null, cloudMesh = null, sunMesh = null, moonMesh = null, stars = null, rain = null;
let skyColor = new THREE.Color(0x8fbdf0);
let skyTarget = new THREE.Color(0x8fbdf0);

function makeClouds() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 22; i++) {
    const x = (rnd() * 116) | 0, y = (rnd() * 116) | 0;
    const w = 6 + ((rnd() * 14) | 0), h = 4 + ((rnd() * 8) | 0);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(x, y, w, h);
    if (rnd() < 0.7) ctx.fillRect(x + 3, y - 3, Math.max(4, w - 6), h + 6);
  }
  cloudTex = new THREE.CanvasTexture(c);
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.repeat.set(9, 9);
  cloudTex.magFilter = cloudTex.minFilter = THREE.NearestFilter;
  cloudTex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.82, depthWrite: false, fog: false, side: THREE.DoubleSide });
  cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), mat);
  cloudMesh.rotation.x = -Math.PI / 2;
  cloudMesh.position.y = 118;
  cloudMesh.renderOrder = -1;
  scene.add(cloudMesh);
}

function makeSkyBody(color, size) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(4, 4, 24, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(8, 8, 6, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
  m.renderOrder = -3;
  scene.add(m);
  return m;
}

function makeStars() {
  const N = 700;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
    const r = 360;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  m.renderOrder = -4;
  scene.add(m);
  return m;
}

function makeRain() {
  const N = 900;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 30;
    pos[i * 3 + 1] = Math.random() * 20;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fb8d8, size: 0.12, transparent: true, opacity: 0.75, depthWrite: false }));
  m.visible = false;
  scene.add(m);
  return m;
}

// ---------------------------------------------------------------- particles
const MAX_PARTICLES = 360;
let particleGeo, particlePoints;
const pPos = new Float32Array(MAX_PARTICLES * 3);
const pCol = new Float32Array(MAX_PARTICLES * 3);
const pVel = new Float32Array(MAX_PARTICLES * 3);
const pLife = new Float32Array(MAX_PARTICLES);
let pNext = 0;

function makeParticles() {
  particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  particlePoints = new THREE.Points(particleGeo, new THREE.PointsMaterial({
    size: 0.12, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true,
  }));
  particlePoints.frustumCulled = false;
  for (let i = 0; i < MAX_PARTICLES; i++) pPos[i * 3 + 1] = -999;
  particleGeo.attributes.position.needsUpdate = true;
  scene.add(particlePoints);
}

const BLOCK_PARTICLE_COLOR = {
  [B.GRASS_BLOCK]: 0x6fae4e, [B.DIRT]: 0x8b6a45, [B.STONE]: 0x8a8a8a, [B.COBBLESTONE]: 0x7d7d7d,
  [B.OAK_LOG]: 0x6d5334, [B.OAK_PLANKS]: 0xa8814e, [B.SAND]: 0xded6a8, [B.GRAVEL]: 0x8a8a8a,
  [B.OAK_LEAVES]: 0x4c8a2f, [B.SNOW_BLOCK]: 0xf4f9ff, [B.NETHERRACK]: 0x6d2b28, [B.OBSIDIAN]: 0x1a1030,
};
function blockColor(id) {
  if (BLOCK_PARTICLE_COLOR[id]) return BLOCK_PARTICLE_COLOR[id];
  const b = BLOCKS[id];
  if (!b) return 0x9a9a9a;
  if (b.name.includes('Wool')) return 0xdddddd;
  if (b.name.includes('Planks')) return 0xa8814e;
  return 0x999999;
}

function spawnParticles(x, y, z, colorHex, count = 8, power = 2.2) {
  const c = new THREE.Color(colorHex);
  for (let i = 0; i < count; i++) {
    const k = pNext;
    pNext = (pNext + 1) % MAX_PARTICLES;
    pPos[k * 3] = x; pPos[k * 3 + 1] = y; pPos[k * 3 + 2] = z;
    pVel[k * 3] = (Math.random() - 0.5) * power;
    pVel[k * 3 + 1] = Math.random() * power;
    pVel[k * 3 + 2] = (Math.random() - 0.5) * power;
    pCol[k * 3] = c.r; pCol[k * 3 + 1] = c.g; pCol[k * 3 + 2] = c.b;
    pLife[k] = 0.5 + Math.random() * 0.6;
  }
  particleGeo.attributes.position.needsUpdate = true;
  particleGeo.attributes.color.needsUpdate = true;
}

function updateParticles(dt) {
  let dirty = false;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    dirty = true;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; continue; }
    pVel[i * 3 + 1] -= 9 * dt;
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
  }
  if (dirty) particleGeo.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- boot
function boot() {
  atlas = buildAtlas();
  atlasTex = new THREE.CanvasTexture(atlas.canvas);
  atlasTex.magFilter = atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.generateMipmaps = false;
  atlasTex.colorSpace = THREE.SRGBColorSpace;

  renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.autoClear = false;

  scene = new THREE.Scene();
  scene.background = skyColor.clone();
  scene.fog = new THREE.Fog(skyColor.clone(), RENDER_DIST * CHUNK * 0.5, RENDER_DIST * CHUNK * 0.95);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, RENDER_DIST * CHUNK * 2.4);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  solidMat = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, transparent: true, alphaTest: 0.35, side: THREE.FrontSide });
  waterMat = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (handCamera) { handCamera.aspect = camera.aspect; handCamera.updateProjectionMatrix(); }
  });

  makeClouds();
  makeParticles();
  sunMesh = makeSkyBody('#ffe9a3', 54);
  moonMesh = makeSkyBody('#dfe9ef', 40);
  stars = makeStars();
  rain = makeRain();
  buildHand();

  // title-screen dirt background
  try {
    const d = document.createElement('canvas');
    d.width = d.height = 64;
    const dctx = d.getContext('2d');
    const tile = atlas.canvas;
    const idx = atlas.tileIndex['dirt'];
    const sx = (idx % atlas.cols) * 16, sy = Math.floor(idx / atlas.cols) * 16;
    dctx.imageSmoothingEnabled = false;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) dctx.drawImage(tile, sx, sy, 16, 16, x * 16, y * 16, 16, 16);
    $('join').style.backgroundImage = 'url(' + d.toDataURL() + ')';
  } catch { /* cosmetic */ }

  buildHotbarDom();
  buildInventoryDom();
  setupInput();
  renderHotbar();
  drawStats();

  $('respawnBtn').addEventListener('click', () => { respawn(); lockPointer(); });
  $('playBtn').addEventListener('click', startGame);
  $('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') startGame(); });
  const saved = localStorage.getItem('dabiracraft_name');
  if (saved) $('nameInput').value = saved;
}

function lockPointer() {
  const c = $('game');
  try {
    const r = c.requestPointerLock();
    if (r && typeof r.catch === 'function') r.catch(() => {});
  } catch { /* needs a gesture */ }
}

async function startGame() {
  const name = ($('nameInput').value || '').trim().slice(0, 16) || 'player' + Math.floor(Math.random() * 900 + 100);
  me.name = name;
  localStorage.setItem('dabiracraft_name', name);
  $('joinStatus').textContent = 'Joining the world…';
  $('playBtn').disabled = true;

  let seed = 1337;
  try {
    const r = await fetch('/seed');
    if (r.ok) seed = (await r.json()).seed;
  } catch { /* offline */ }

  world = new World(seed, 'overworld');
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) world.getChunk(dx, dz);
  spawnPlayer();

  net = new Net({
    onInit: handleInit,
    onEdit: (m) => world && world.setBlock(m.x, m.y, m.z, m.id),
    onEdits: (m) => { if (!world) return; for (const [x, y, z, id] of m.list || []) world.setBlock(x, y, z, id); },
    onMove: handleMove,
    onJoin: (m) => { addOther(m); feed(m.name + ' joined the game', 'sys'); },
    onLeave: (m) => {
      const o = others.get(m.id);
      if (o) feed(o.name + ' left the game', 'sys');
      removeOther(m.id);
    },
    onChat: (m) => feed('<b>' + escapeHtml(m.name) + '</b> ' + escapeHtml(m.msg), 'chat'),
    onMobs: handleMobs,
    onProj: handleProj,
    onMobHit: (m) => {
      const mob = mobs.get(m.id);
      if (mob) { mob.hp = m.hp; flashMob(mob); }
    },
    onMobDie: handleMobDie,
    onHurt: handleHurt,
    onSys: (m) => feed(escapeHtml(m.text), 'sys'),
    onGamemode: handleGamemode,
    onGive: (m) => { addItem(m.item, m.count); feed('+ ' + m.count + ' ' + (ITEMS[m.item] ? ITEMS[m.item].name : m.item), 'sys'); },
    onTeleport: (m) => { me.pos.set(m.x, m.y, m.z); me.vel.set(0, 0, 0); },
    onItems: handleItems,
    onRoster: handleRoster,
    onAnnounce: (m) => { const t = String(m.text || ''); toast('Announcement', t, 4200); feed('<b>Announcement:</b> ' + escapeHtml(t), 'sys'); },
    onAct: handleAct,
    onDimension: switchDimension,
    onDim: (m) => { if (m.dim) { dim = m.dim; applyDimensionLook(); } },
    onHeal: () => { health = 20; hunger = 20; drawStats(); },
    onClear: () => { inv.fill(null); renderHotbar(); if (uiPanel === 'inv') renderInventory(); },
    onTime: (m) => { worldTime = Number(m.time) || 0; },
    onWeather: (m) => { weather = m.weather || 'clear'; },
    onTrades: (m) => openTrades(m),
    onChest: (m) => {
      if (!openChestPos || m.x !== openChestPos.x || m.y !== openChestPos.y || m.z !== openChestPos.z) return;
      chestItems = (m.items || []).map((s) => (s ? { key: s[0], count: s[1] } : null));
      renderChest();
    },
    onBoom: (m) => {
      spawnParticles(m.x, m.y, m.z, 0xffaa33, 40, 7);
      spawnParticles(m.x, m.y, m.z, 0x333333, 30, 6);
      sfx('boom');
      const d = me.pos.distanceTo(new THREE.Vector3(m.x, m.y, m.z));
      if (d < 6) cameraShake = 0.35;
    },
    onTitle: (m) => toast(m.text, m.sub || '', 2600),
    onSound: (m) => sfx(m.name),
    onDie: (m) => { deathCause = m.cause || 'killed'; die(); },
    onEyeTarget: (m) => {
      const dx = m.x - me.pos.x, dz = m.z - me.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      eyeDirX = dx / d; eyeDirZ = dz / d;
      eyeUntil = performance.now() + 2200;
      for (let i = 1; i <= 14; i++) {
        spawnParticles(me.pos.x + eyeDirX * i, me.pos.y + 1.6 + i * 0.18, me.pos.z + eyeDirZ * i, i % 2 ? 0x7fe3c0 : 0xa75cff, 2, 0.4);
      }
      const ang = Math.atan2(dx, -dz) * 180 / Math.PI;
      const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
      const dir = dirs[((Math.round(ang / 45) + 8) % 8)];
      toast('Eye of Ender', 'It flies ' + dir + ' · ' + Math.round(m.dist || d) + ' blocks to the stronghold', 3000);
      feed('The eye of ender points ' + dir + ', about ' + Math.round(m.dist || d) + ' blocks away.', 'sys');
      sfx('pop');
    },
    onEffect: (m) => {
      const until = performance.now() + (Number(m.secs) || 30) * 1000;
      effects.set(m.name, until);
      toast('Effect', String(m.name).replace(/_/g, ' ') + ' for ' + (m.secs || 30) + 's', 2200);
    },
    onStatus: (s) => {
      const el = $('netstatus');
      if (!el) return;
      el.textContent = s === 'connected' ? 'connected · ' + others.size + ' others' : 'reconnecting…';
      el.style.color = s === 'connected' ? '#8b9aa8' : '#f0c674';
    },
  });
  net.connect(name);

  $('join').style.display = 'none';
  $('hint').textContent = 'WASD move · Space jump · E inventory · T chat · F fly · Esc free mouse';
  setTimeout(() => { const h = $('hint'); if (h) h.style.opacity = '0'; }, 25000);
  started = true;
  feed('Welcome to DabiraCraft. Punch a tree to get wood.', 'sys');
  feed('Press E for your inventory, T to chat.', 'sys');
  showItemName();
  last = performance.now();
  requestAnimationFrame(frame);
}

function spawnPlayer() {
  const good = ['plains', 'forest', 'birch_forest', 'savanna', 'taiga', 'snowy_plains', 'jungle', 'dark_forest', 'mushroom'];
  let best = null, bestScore = -1;
  for (let r = 0; r < 260; r += 2) {
    const steps = Math.max(8, Math.round(r * 0.9));
    for (let a = 0; a < steps; a++) {
      const x = Math.round(Math.cos(a / steps * Math.PI * 2) * r);
      const z = Math.round(Math.sin(a / steps * Math.PI * 2) * r);
      const bio = world.terrain.biomeNameAt(x, z);
      const top = world.terrain.heightAt(x, z) - 1;
      if (top <= SEA + 3 || top > 96) continue;
      world.getChunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
      const surface = world.getBlockSoft(x, top, z);
      if (surface !== B.GRASS_BLOCK && surface !== B.SNOW_BLOCK && surface !== B.SAND && surface !== B.MYCELIUM) continue;
      let clear = true;
      for (let dx = -1; dx <= 1 && clear; dx++) for (let dz = -1; dz <= 1 && clear; dz++) {
        for (let dy = 1; dy <= 2; dy++) {
          const bb = world.getBlockSoft(x + dx, top + dy, z + dz);
          if (bb && BLOCKS[bb] && BLOCKS[bb].solid !== false) { clear = false; break; }
        }
      }
      if (!clear) continue;
      let score = good.includes(bio) ? 6 : 2;
      score += (surface === B.GRASS_BLOCK ? 2 : 0) + (top > SEA + 8 && top < 82 ? 1 : 0);
      if (score > bestScore) { bestScore = score; best = { x, z, y: top + 1 }; }
    }
    if (best && bestScore >= 8) break;
  }
  if (!best) {
    const h = world.terrain.heightAt(0, 0);
    best = { x: 0, z: 0, y: h + 1 };
  }
  me.pos.set(best.x + 0.5, best.y + 0.05, best.z + 0.5);
  spawnPoint.copy(me.pos);
  me.yaw = Math.random() * Math.PI * 2;
}

// ---------------------------------------------------------------- chunks
function rebuildChunk(c) {
  const padded = makePadded(c, world);
  const x = c.cx * CHUNK, z = c.cz * CHUNK;

  if (c.mesh) { scene.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; }
  const geo = buildChunkMesh(padded, atlas, false, { top: c.top });
  if (geo) {
    const m = new THREE.Mesh(geo, solidMat);
    m.position.set(x, 0, z);
    scene.add(m);
    c.mesh = m;
  }
  if (c.waterMesh) { scene.remove(c.waterMesh); c.waterMesh.geometry.dispose(); c.waterMesh = null; }
  const wgeo = buildChunkMesh(padded, atlas, true, { top: c.top });
  if (wgeo) {
    const m = new THREE.Mesh(wgeo, waterMat);
    m.position.set(x, 0, z);
    m.renderOrder = 1;
    scene.add(m);
    c.waterMesh = m;
  }
  c.dirty = false;
  c.built = true;
}

function updateChunks(nowMs) {
  const pcx = Math.floor(me.pos.x / CHUNK), pcz = Math.floor(me.pos.z / CHUNK);
  const needed = [];
  const R = RENDER_DIST;
  for (let dx = -R; dx <= R; dx++) {
    for (let dz = -R; dz <= R; dz++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > (R + 0.4) * (R + 0.4)) continue;
      const cx = pcx + dx, cz = pcz + dz;
      const c = world.chunks.get(cx + ',' + cz);
      if (!c || !c.built || c.dirty) needed.push([cx, cz, d2]);
    }
  }
  needed.sort((a, b) => a[2] - b[2]);

  const budget = 11;
  for (const [cx, cz] of needed) {
    const isNew = !world.chunks.has(cx + ',' + cz);
    const c = world.getChunk(cx, cz);
    if (isNew) {
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = world.chunks.get((cx + ox) + ',' + (cz + oz));
        if (n) n.dirty = true;
      }
    }
    if (c.dirty || !c.built) rebuildChunk(c);
    if (performance.now() - nowMs > budget) break;
  }

  for (const [k, c] of world.chunks) {
    if (Math.abs(c.cx - pcx) > R + 2 || Math.abs(c.cz - pcz) > R + 2) {
      if (c.mesh) { scene.remove(c.mesh); c.mesh.geometry.dispose(); }
      if (c.waterMesh) { scene.remove(c.waterMesh); c.waterMesh.geometry.dispose(); }
      world.chunks.delete(k);
    }
  }
}

// ---------------------------------------------------------------- physics
const blockAt = (x, y, z) => (world ? world.getBlockSoft(x, y, z) : 0);

function collides(x, y, z) {
  if (mode === 'spectator') return false;
  if (y < 0) return true;
  const minX = Math.floor(x - PLAYER_W), maxX = Math.floor(x + PLAYER_W);
  const minY = Math.floor(y), maxY = Math.floor(y + PLAYER_H - 0.001);
  const minZ = Math.floor(z - PLAYER_W), maxZ = Math.floor(z + PLAYER_W);
  for (let bx = minX; bx <= maxX; bx++)
    for (let by = minY; by <= maxY; by++)
      for (let bz = minZ; bz <= maxZ; bz++) {
        const b = blockAt(bx, by, bz);
        if (b > 0 && BLOCKS[b] && BLOCKS[b].solid !== false && !BLOCKS[b].liquid) return true;
      }
  return false;
}

function moveAxis(axis, amount) {
  if (!amount) return true;
  const p = me.pos;
  const old = p[axis];
  p[axis] = old + amount;
  if (collides(p.x, p.y, p.z)) {
    p[axis] = old;
    if (axis === 'y') { if (amount < 0) me.onGround = true; me.vel.y = 0; }
    else me.vel[axis] = 0;
    return false;
  }
  return true;
}

function updatePlayer(dt) {
  if (dead) {
    me.vel.set(0, 0, 0);
    camera.position.set(me.pos.x, me.pos.y + EYE, me.pos.z);
    camera.rotation.set(0, 0, 0);
    return;
  }
  if (mode === 'survival' && me.flying) me.flying = false;
  if ((mode === 'creative' || mode === 'spectator') && gliding) gliding = false;
  const eyeBlock = blockAt(Math.floor(me.pos.x), Math.floor(me.pos.y + EYE), Math.floor(me.pos.z));
  const feetBlock = blockAt(Math.floor(me.pos.x), Math.floor(me.pos.y + 0.1), Math.floor(me.pos.z));
  me.inLava = eyeBlock === B.LAVA || feetBlock === B.LAVA;
  me.inWater = !me.inLava && (eyeBlock === B.WATER || feetBlock === B.WATER);

  if (me.inLava && mode !== 'creative' && mode !== 'spectator' && !dead) {
    deathCause = 'lava';
    lavaTimer += dt;
    if (lavaTimer > 0.6) {
      lavaTimer = 0;
      damage(2, 'lava');
      sfx('hurt');
    }
  } else lavaTimer = 0;

  let fwd = 0, strafe = 0;
  if (!uiPanel && document.pointerLockElement) {
    if (keys.has('KeyW')) fwd += 1;
    if (keys.has('KeyS')) fwd -= 1;
    if (keys.has('KeyD')) strafe += 1;
    if (keys.has('KeyA')) strafe -= 1;
  }
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  let speed = me.flying ? (sprint ? FLY_SPEED * 1.8 : FLY_SPEED) : (sprint ? SPRINT : WALK);
  if (mode === 'spectator') speed *= 1.8;
  if (me.inWater && !me.flying) speed *= 0.6;
  if (hasEffect('speed')) speed *= 1.45;
  if (hasEffect('slowness')) speed *= 0.6;

  const sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
  const dirX = (-sin * fwd + cos * strafe);
  const dirZ = (-cos * fwd - sin * strafe);
  const len = Math.hypot(dirX, dirZ) || 1;
  const targetX = (dirX / len) * speed * (fwd || strafe ? 1 : 0);
  const targetZ = (dirZ / len) * speed * (fwd || strafe ? 1 : 0);

  const accel = (me.onGround || me.flying || me.inWater) ? 14 : 5;
  me.vel.x += (targetX - me.vel.x) * Math.min(1, accel * dt);
  me.vel.z += (targetZ - me.vel.z) * Math.min(1, accel * dt);

  if (me.flying) {
    let vy = 0;
    if (keys.has('Space')) vy += FLY_SPEED;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) vy -= FLY_SPEED;
    me.vel.y += (vy - me.vel.y) * Math.min(1, 12 * dt);
    me.onGround = false;
  } else if (gliding) {
    const cp = Math.cos(me.pitch), sp = Math.sin(me.pitch);
    const fx = -Math.sin(me.yaw) * cp, fz = -Math.cos(me.yaw) * cp;
    const spd = keys.has('Space') ? 24 : 17;
    me.vel.x += (fx * spd - me.vel.x) * Math.min(1, 2.2 * dt);
    me.vel.z += (fz * spd - me.vel.z) * Math.min(1, 2.2 * dt);
    me.vel.y += ((sp * spd) - 2 - me.vel.y) * Math.min(1, 2.2 * dt);
    me.onGround = false;
  } else if (me.inWater) {
    me.vel.y -= GRAVITY * 0.28 * dt;
    me.vel.y = Math.max(me.vel.y, -4.5);
    if (keys.has('Space')) me.vel.y = 4.2;
    me.onGround = false;
  } else {
    me.vel.y -= GRAVITY * dt;
    if (me.vel.y < -55) me.vel.y = -55;
    if (keys.has('Space') && me.onGround) { me.vel.y = hasEffect('jump_boost') ? JUMP * 1.45 : JUMP; me.onGround = false; }
    me.onGround = false;
  }

  moveAxis('y', me.vel.y * dt);
  moveAxis('x', me.vel.x * dt);
  moveAxis('z', me.vel.z * dt);
  if (gliding && (me.onGround || me.inWater)) { gliding = false; feed('Elytra closed.', 'sys'); }

  if (me.pos.y < -30) {
    const h = world.columnHeight(Math.floor(me.pos.x), Math.floor(me.pos.z));
    me.pos.y = h + 2;
    me.vel.set(0, 0, 0);
    feed('You fell out of the world.', 'warn');
  }

  // the void under the End island
  if (dim === 'end' && me.pos.y < 0 && !dead && mode !== 'spectator') { deathCause = 'void'; health = 0; die(); return; }

  // portals
  const pfx = Math.floor(me.pos.x), pfz = Math.floor(me.pos.z);
  let portalBlock = blockAt(pfx, Math.floor(me.pos.y + 0.2), pfz);
  if (portalBlock !== B.NETHER_PORTAL && portalBlock !== B.END_PORTAL) portalBlock = blockAt(pfx, Math.floor(me.pos.y + 1.2), pfz);
  const inPortal = portalBlock === B.NETHER_PORTAL || portalBlock === B.END_PORTAL;
  if (inPortal && portalArmed && performance.now() > portalCooldown) {
    portalTimer += dt;
    if (portalTimer > 0.9) {
      portalTimer = 0; portalArmed = false;
      const target = portalBlock === B.END_PORTAL
        ? (dim === 'end' ? 'overworld' : 'end')
        : (dim === 'nether' ? 'overworld' : 'nether');
      net && net.raw({ t: 'portal', target });
    }
  } else if (!inPortal) { portalTimer = 0; portalArmed = true; }

  camera.position.set(me.pos.x, me.pos.y + EYE, me.pos.z);
  camera.rotation.set(me.pitch, me.yaw, 0);
}

// ---------------------------------------------------------------- raycast
function raycastVoxel(origin, dir, maxDist) {
  let px = Math.floor(origin.x), py = Math.floor(origin.y), pz = Math.floor(origin.z);
  const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
  const stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
  const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;
  const tDeltaX = stepX ? Math.abs(1 / dir.x) : Infinity;
  const tDeltaY = stepY ? Math.abs(1 / dir.y) : Infinity;
  const tDeltaZ = stepZ ? Math.abs(1 / dir.z) : Infinity;
  let tMaxX = stepX ? ((stepX > 0 ? px + 1 - origin.x : origin.x - px) * tDeltaX) : Infinity;
  let tMaxY = stepY ? ((stepY > 0 ? py + 1 - origin.y : origin.y - py) * tDeltaY) : Infinity;
  let tMaxZ = stepZ ? ((stepZ > 0 ? pz + 1 - origin.z : origin.z - pz) * tDeltaZ) : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  while (t <= maxDist) {
    const b = blockAt(px, py, pz);
    const def = BLOCKS[b];
    if (b > 0 && def && !def.liquid && !def.transparent) return { x: px, y: py, z: pz, nx, ny, nz };
    if (tMaxX < tMaxY && tMaxX < tMaxZ) { px += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0; }
    else if (tMaxY < tMaxZ) { py += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0; }
    else { pz += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ; }
  }
  return null;
}

function currentHit() {
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  return raycastVoxel(camera.position, dir, REACH);
}

// ---------------------------------------------------------------- interaction
const heldItem = () => (inv[selected] ? ITEMS[inv[selected].key] : null);

function breakTimeFor(id) {
  if (mode === 'creative' || mode === 'spectator') return 0.06;
  const def = BLOCKS[id];
  if (!def) return Infinity;
  if (def.hardness === Infinity || def.hardness < 0) return Infinity;
  const tool = heldItem() && heldItem().tool;
  const hasTier = def.tier !== undefined;
  const canHarvest = !hasTier || (tool && tool.tier >= def.tier);
  const base = def.hardness * (canHarvest ? 1.5 : 5);
  const speed = (tool && tool.type === def.tool) ? tool.speed : 1;
  return Math.max(0.05, base / speed);
}

function canHarvest(id) {
  const def = BLOCKS[id];
  if (!def) return false;
  if (def.tier === undefined) return true;
  const tool = heldItem() && heldItem().tool;
  return !!tool && tool.tier >= def.tier;
}

const blockItemCache = new Map();
function blockItemKey(id) {
  if (blockItemCache.has(id)) return blockItemCache.get(id);
  let key = null;
  for (const it of Object.values(ITEMS)) { if (it.block === id) { key = it.key; break; } }
  blockItemCache.set(id, key);
  return key;
}

function doBreak(x, y, z) {
  const id = blockAt(x, y, z);
  if (!id) return;
  const def = BLOCKS[id];
  if (def.hardness === Infinity) return;
  world.setBlock(x, y, z, 0);
  net && net.sendEdit(x, y, z, 0);
  spawnParticles(x + 0.5, y + 0.5, z + 0.5, blockColor(id), 9, 2.4);
  sfx('break');
  if (mode === 'creative' || mode === 'spectator') return;
  const spawn = (key, count) => net && net.raw({ t: 'drop', key, count, x: x + 0.5, y: y + 0.5, z: z + 0.5 });
  const dropKey = def.drop === undefined ? blockItemKey(id) : def.drop;
  if (dropKey && canHarvest(id)) spawn(dropKey, def.dropCount || 1);
  if (id === B.GRAVEL && Math.random() < 0.35) spawn('flint', 1);
  if (def.drop === null && def.name.includes('Leaves') && Math.random() < 0.06) {
    const sap = { 'Oak Leaves': 'oak_sapling', 'Birch Leaves': 'birch_sapling', 'Spruce Leaves': 'spruce_sapling', 'Jungle Leaves': 'jungle_sapling', 'Acacia Leaves': 'acacia_sapling', 'Dark Oak Leaves': 'dark_oak_sapling' }[def.name];
    if (sap) spawn(sap, 1);
  }
  if (def.tier !== undefined && !canHarvest(id)) feed('You need a better pickaxe for ' + def.name + '.', 'warn');
}

function tryPlace(hit) {
  const stack = inv[selected];
  if (!stack) return false;
  const item = ITEMS[stack.key];
  if (!item || item.block === undefined) return false;
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  const cur = blockAt(x, y, z);
  if (cur !== 0 && !BLOCKS[cur].liquid) return false;
  const minX = Math.floor(me.pos.x - PLAYER_W), maxX = Math.floor(me.pos.x + PLAYER_W);
  const minZ = Math.floor(me.pos.z - PLAYER_W), maxZ = Math.floor(me.pos.z + PLAYER_W);
  const minY = Math.floor(me.pos.y), maxY = Math.floor(me.pos.y + PLAYER_H);
  if (x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ) return false;
  world.setBlock(x, y, z, item.block);
  net && net.sendEdit(x, y, z, item.block);
  sfx('place');
  if (item.block === B.CHEST) { /* server seeds the chest on first open */ }
  if (mode !== 'creative' && mode !== 'spectator') {
    stack.count--;
    if (stack.count <= 0) inv[selected] = null;
  }
  renderHotbar();
  return true;
}

function addItem(key, count = 1) {
  if (!key || !ITEMS[key]) return false;
  const max = maxStack(key);
  for (let i = 0; i < inv.length && count > 0; i++) {
    const s = inv[i];
    if (s && s.key === key && s.count < max) {
      const add = Math.min(max - s.count, count);
      s.count += add; count -= add;
    }
  }
  for (let i = 0; i < inv.length && count > 0; i++) {
    if (!inv[i]) { const add = Math.min(max, count); inv[i] = { key, count: add }; count -= add; }
  }
  renderHotbar();
  if (uiPanel === 'inv') renderInventory();
  if (uiPanel === 'trade') renderTrade();
  return count === 0;
}

function useBlock(hit) {
  const id = blockAt(hit.x, hit.y, hit.z);
  const def = BLOCKS[id];
  if (!def) return false;
  const held = heldItem();
  if (held && held.ignite && id === B.OBSIDIAN) { ignitePortal(hit); return true; }
  if (def.use === 'crafting') { openPanel('inv', 3); return true; }
  if (def.use === 'furnace') { smelt(); return true; }
  if (def.use === 'chest') { openChest(hit.x, hit.y, hit.z); return true; }
  if (id === B.END_PORTAL_FRAME || id === B.END_PORTAL_FRAME_EYE) return tryEndFrame(hit);
  return false;
}

function smelt() {
  const stack = inv[selected];
  if (!stack) { feed('Select an ore or raw food, then right-click the furnace.', 'warn'); return; }
  const out = SMELTING[stack.key];
  if (!out) { feed('That cannot be smelted.', 'warn'); return; }
  const coalIdx = inv.findIndex((s) => s && (s.key === 'coal' || s.key === 'charcoal'));
  if (coalIdx < 0) { feed('You need coal or charcoal to run the furnace.', 'warn'); return; }
  const coal = inv[coalIdx];
  coal.count--; if (coal.count <= 0) inv[coalIdx] = null;
  stack.count--; if (stack.count <= 0) inv[selected] = null;
  addItem(out, 1);
  feed('Smelted 1 ' + (ITEMS[out] ? ITEMS[out].name : out) + '.', 'sys');
  sfx('place');
  renderHotbar();
}

// ---------------------------------------------------------------- inventory
function armorPoints() {
  let p = 0;
  for (const s of ARMOR_SLOTS) { const a = armorInv[s]; if (a) p += ARMOR_DEF(a.key); }
  return p;
}

function syncArmor() {
  net && net.raw({ t: 'armor', defense: armorPoints() });
  drawStats();
}

function addToRange(stack, lo, hi) {
  const max = maxStack(stack.key);
  for (let i = lo; i < hi && stack.count > 0; i++) {
    const s = inv[i];
    if (s && s.key === stack.key && s.count < max) {
      const add = Math.min(max - s.count, stack.count);
      s.count += add; stack.count -= add;
    }
  }
  for (let i = lo; i < hi && stack.count > 0; i++) {
    if (!inv[i]) { inv[i] = { key: stack.key, count: stack.count }; stack.count = 0; }
  }
  return stack.count > 0 ? stack : null;
}

function pickFrom(list, idx, right) {
  const cur = list[idx];
  if (right) {
    if (!heldStack) {
      if (cur) { heldStack = { key: cur.key, count: 1 }; cur.count--; if (cur.count <= 0) list[idx] = null; }
    } else if (!cur) {
      list[idx] = { key: heldStack.key, count: 1 }; heldStack.count--;
      if (heldStack.count <= 0) heldStack = null;
    } else if (cur.key === heldStack.key && cur.count < maxStack(cur.key)) {
      cur.count++; heldStack.count--; if (heldStack.count <= 0) heldStack = null;
    }
    return;
  }
  if (!heldStack) {
    if (cur) { heldStack = cur; list[idx] = null; }
  } else if (!cur) {
    list[idx] = heldStack; heldStack = null;
  } else if (cur.key === heldStack.key) {
    const max = maxStack(cur.key);
    const add = Math.min(max - cur.count, heldStack.count);
    cur.count += add; heldStack.count -= add;
    if (heldStack.count <= 0) heldStack = null;
  } else {
    list[idx] = heldStack; heldStack = cur;
  }
}

function clickInvSlot(i, right, shift) {
  if (shift && inv[i]) {
    const target = i < 9 ? [9, 36] : [0, 9];
    const left = addToRange({ key: inv[i].key, count: inv[i].count }, target[0], target[1]);
    inv[i] = left;
  } else pickFrom(inv, i, right);
}

function clickArmor(slot, right) {
  const cur = armorInv[slot];
  const held = heldStack && ITEMS[heldStack.key];
  if (held && held.armor && held.armor.slot === slot) {
    armorInv[slot] = { key: heldStack.key, count: 1 };
    if (heldStack.count > 1) heldStack.count--; else heldStack = null;
    if (cur) { if (!heldStack) heldStack = cur; else addItem(cur.key, cur.count); }
    syncArmor();
    return;
  }
  if (cur && !heldStack) { heldStack = cur; armorInv[slot] = null; syncArmor(); }
}

function openPanel(kind, size = 2) {
  uiPanel = kind;
  craftSize = size;
  if (kind === 'inv') {
    $('inv').classList.add('open');
    $('craftTitle') && ($('craftTitle').textContent = size === 3 ? 'CRAFTING TABLE' : 'CRAFTING');
    renderInventory();
  } else if (kind === 'creative') {
    $('creative').classList.add('open');
    renderCreative();
  }
  if (document.pointerLockElement) document.exitPointerLock();
  drawHeld();
}

function closePanel() {
  if (heldStack) {
    if (uiPanel === 'creative') heldStack = null;
    else { addItem(heldStack.key, heldStack.count); heldStack = null; }
  }
  for (let i = 0; i < craftSlots.length; i++) {
    if (craftSlots[i]) { addItem(craftSlots[i].key, craftSlots[i].count); craftSlots[i] = null; }
  }
  uiPanel = null;
  openChestPos = null;
  $('inv').classList.remove('open');
  $('creative').classList.remove('open');
  $('chest').classList.remove('open');
  $('trade').classList.remove('open');
  tradeData = null;
  hideTip();
  drawHeld();
  renderHotbar();
}

function refreshInvUI() {
  renderHotbar();
  if (uiPanel === 'inv') renderInventory();
  drawHeld();
}

function renderInventory() {
  const grid = $('craftGrid');
  grid.innerHTML = '';
  grid.style.gridTemplateColumns = 'repeat(' + craftSize + ', 44px)';
  const n = craftSize * craftSize;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'gslot';
    fillSlot(d, craftSlots[i]);
    d.addEventListener('mousedown', (e) => { e.preventDefault(); pickFrom(craftSlots, i, e.button === 2); refreshInvUI(); });
    d.addEventListener('mouseenter', (e) => showTip(craftSlots[i], e));
    d.addEventListener('mouseleave', hideTip);
    grid.appendChild(d);
  }

  const out = $('craftOut');
  out.innerHTML = '';
  const res = craftResult(craftSlots.slice(0, n), craftSize);
  if (res) fillSlot(out, { key: res.item, count: res.count });

  const armorGrid = $('armorGrid');
  armorGrid.innerHTML = '';
  ARMOR_SLOTS.forEach((slot) => {
    const d = document.createElement('div');
    d.className = 'gslot armor';
    const st = armorInv[slot];
    if (st) fillSlot(d, st);
    else {
      const ghost = document.createElement('span');
      ghost.textContent = { helmet: 'H', chestplate: 'C', leggings: 'L', boots: 'B' }[slot];
      ghost.style.opacity = '0.35'; ghost.style.fontSize = '18px';
      d.appendChild(ghost);
    }
    d.addEventListener('mousedown', (e) => { e.preventDefault(); clickArmor(slot, e.button === 2); refreshInvUI(); });
    d.addEventListener('mouseenter', (e) => showTip(armorInv[slot], e));
    d.addEventListener('mouseleave', hideTip);
    armorGrid.appendChild(d);
  });

  const invGrid = $('invGrid');
  invGrid.innerHTML = '';
  for (let i = 9; i < 36; i++) invGrid.appendChild(invSlotEl(i));

  const hb = $('invHotbar');
  hb.innerHTML = '';
  for (let i = 0; i < 9; i++) hb.appendChild(invSlotEl(i));

  drawPreview();
}

function invSlotEl(i) {
  const d = document.createElement('div');
  d.className = 'gslot';
  fillSlot(d, inv[i]);
  d.addEventListener('mousedown', (e) => { e.preventDefault(); clickInvSlot(i, e.button === 2, e.shiftKey); refreshInvUI(); });
  d.addEventListener('mouseenter', (e) => showTip(inv[i], e));
  d.addEventListener('mouseleave', hideTip);
  return d;
}

function drawPreview() {
  const c = $('preview');
  if (!c) return;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.imageSmoothingEnabled = false;
  const px = 6;
  const ox = 48, oy = 6;
  const skin = '#c99b6b', shirt = '#3f6fa8', pants = '#2f4d6e', shoe = '#3a3a3a';
  const box = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(ox + x * px, oy + y * px, w * px, h * px); };
  // legs
  box(-3, 13, 3, 9, pants); box(0, 13, 3, 9, pants);
  box(-3, 21, 3, 2, shoe); box(0, 21, 3, 2, shoe);
  // body
  box(-4, 5, 8, 8, shirt);
  // arms
  box(-6, 5, 2, 8, shirt); box(4, 5, 2, 8, shirt);
  box(-6, 12, 2, 2, skin); box(4, 12, 2, 2, skin);
  // head
  box(-4, 0, 8, 8, skin);
  box(-3, 2, 2, 1, '#ffffff'); box(1, 2, 2, 1, '#ffffff');
  box(-3, 2, 1, 1, '#3a5a8a'); box(1, 2, 1, 1, '#3a5a8a');
  box(-1, 5, 2, 1, '#8a5a3a');
  // armor overlays
  const helm = armorInv.helmet && ITEMS[armorInv.helmet.key];
  const chest = armorInv.chestplate && ITEMS[armorInv.chestplate.key];
  const legs = armorInv.leggings && ITEMS[armorInv.leggings.key];
  const boots = armorInv.boots && ITEMS[armorInv.boots.key];
  if (helm) box(-4, 0, 8, 2, helm.icon.color);
  if (chest) { box(-4, 5, 8, 6, chest.icon.color); box(-6, 5, 2, 5, chest.icon.color); box(4, 5, 2, 5, chest.icon.color); }
  if (legs) box(-3, 13, 6, 5, legs.icon.color);
  if (boots) { box(-3, 20, 3, 3, boots.icon.color); box(0, 20, 3, 3, boots.icon.color); }
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
}

// ---------------------------------------------------------------- creative
let creativeTab = 'building';
let creativeSearch = '';

function buildInventoryDom() {
  const tabs = $('tabs');
  tabs.innerHTML = '';
  for (const t of CREATIVE_TABS) {
    const b = document.createElement('button');
    b.className = 'tab' + (t.id === creativeTab ? ' on' : '');
    b.textContent = t.label;
    b.dataset.tab = t.id;
    b.addEventListener('click', () => { creativeTab = t.id; buildInventoryDom(); renderCreative(); });
    tabs.appendChild(b);
  }
  $('search').addEventListener('input', (e) => { creativeSearch = e.target.value.toLowerCase(); renderCreative(); });
  $('craftOut').addEventListener('mousedown', (e) => { e.preventDefault(); craftOutputClick(e.shiftKey); });
  $('chestGrid').addEventListener('mousedown', () => {});
}

function creativeList() {
  const seen = new Set();
  const out = [];
  for (const key of Object.keys(ITEMS)) {
    const it = ITEMS[key];
    if (!it || seen.has(it)) continue;
    seen.add(it);
    if (creativeSearch) {
      if (!it.name.toLowerCase().includes(creativeSearch)) continue;
    } else if (it.group !== creativeTab) continue;
    out.push(key);
  }
  out.sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
  return out;
}

function renderCreative() {
  const grid = $('creativeGrid');
  grid.innerHTML = '';
  const list = creativeList();
  for (const key of list) {
    const d = document.createElement('div');
    d.className = 'gslot';
    fillSlot(d, { key, count: 1 });
    d.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (mode !== 'creative') { feed('Switch to creative with /gamemode creative.', 'warn'); return; }
      const amt = e.button === 2 ? 1 : maxStack(key);
      const cur = inv[selected];
      if (cur && cur.key === key) cur.count = Math.min(maxStack(key), cur.count + amt);
      else inv[selected] = { key, count: amt };
      sfx('pop');
      renderHotbar();
      showItemName();
    });
    d.addEventListener('mouseenter', (e) => showTip({ key, count: maxStack(key) }, e));
    d.addEventListener('mouseleave', hideTip);
    grid.appendChild(d);
  }
  if (!list.length) {
    const p = document.createElement('p');
    p.style.color = '#5a5a5a'; p.style.gridColumn = '1 / -1'; p.textContent = 'No items match.';
    grid.appendChild(p);
  }
}

function craftOutputClick(shift) {
  const n = craftSize * craftSize;
  const res = craftResult(craftSlots.slice(0, n), craftSize);
  if (!res) return;
  if (shift) {
    let made = 0;
    for (let guard = 0; guard < 128; guard++) {
      const again = craftResult(craftSlots.slice(0, n), craftSize);
      if (!again) break;
      const left = addToRange({ key: again.item, count: again.count }, 0, 36);
      if (left) break;
      for (let i = 0; i < n; i++) if (craftSlots[i]) { craftSlots[i].count--; if (craftSlots[i].count <= 0) craftSlots[i] = null; }
      made += again.count;
    }
    if (made) { sfx('place'); refreshInvUI(); }
    return;
  }
  if (heldStack) {
    if (heldStack.key !== res.item) return;
    if (heldStack.count + res.count > maxStack(res.item)) return;
  }
  for (let i = 0; i < n; i++) if (craftSlots[i]) { craftSlots[i].count--; if (craftSlots[i].count <= 0) craftSlots[i] = null; }
  if (heldStack) heldStack.count += res.count;
  else heldStack = { key: res.item, count: res.count };
  refreshInvUI();
}

// ---------------------------------------------------------------- trading
function canAdd(key, count) {
  const max = maxStack(key);
  let space = 0;
  for (const s of inv) {
    if (!s) space += max;
    else if (s.key === key) space += Math.max(0, max - s.count);
    if (space >= count) return true;
  }
  return space >= count;
}

function pickVillager(dir, origin) {
  let best = null, bestT = 5;
  for (const [id, m] of mobs) {
    if (m.type !== 'villager') continue;
    const p = m.group.position;
    const t = rayBox(origin, dir, { x: p.x - 0.4, y: p.y, z: p.z - 0.4 }, { x: p.x + 0.4, y: p.y + 2, z: p.z + 0.4 });
    if (t !== null && t < bestT) { bestT = t; best = { id, mob: m }; }
  }
  return best;
}

function openTrades(msg) {
  if (!msg || !msg.offers) return;
  tradeData = msg;
  uiPanel = 'trade';
  $('tradeTitle').textContent = (msg.name || 'Villager').toUpperCase() + ' TRADES';
  $('trade').classList.add('open');
  renderTrade();
  if (document.pointerLockElement) document.exitPointerLock();
  sfx('pop');
}

function tradeHave(key) {
  let n = 0;
  for (const s of inv) if (s && s.key === key) n += s.count;
  return n;
}

function tradeTake(key, count) {
  for (let i = 0; i < inv.length && count > 0; i++) {
    const s = inv[i];
    if (!s || s.key !== key) continue;
    const take = Math.min(s.count, count);
    s.count -= take; count -= take;
    if (s.count <= 0) inv[i] = null;
  }
}

function renderTrade() {
  const list = $('tradeList');
  list.innerHTML = '';
  if (!tradeData) return;
  tradeData.offers.forEach((offer, i) => {
    const [giveKey, giveCount, getKey, getCount] = offer;
    const row = document.createElement('div');
    row.className = 'tradeRow' + (tradeHave(giveKey) < giveCount ? ' disabled' : '');
    const inSlot = document.createElement('div');
    inSlot.className = 'gslot';
    fillSlot(inSlot, { key: giveKey, count: giveCount });
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.textContent = '➜';
    const outSlot = document.createElement('div');
    outSlot.className = 'gslot';
    fillSlot(outSlot, { key: getKey, count: getCount });
    const label = document.createElement('span');
    label.style.fontSize = '11px';
    label.style.color = '#2f2f2f';
    label.textContent = (ITEMS[giveKey] ? ITEMS[giveKey].name : giveKey) + ' → ' + (ITEMS[getKey] ? ITEMS[getKey].name : getKey);
    row.append(inSlot, arrow, outSlot, label);
    row.addEventListener('mousedown', (e) => { e.preventDefault(); doTrade(i); });
    row.addEventListener('mouseenter', (e) => showTip({ key: getKey, count: getCount }, e));
    row.addEventListener('mouseleave', hideTip);
    list.appendChild(row);
  });
}

function doTrade(index) {
  if (!tradeData || !tradeData.offers[index]) return;
  const [giveKey, giveCount, getKey, getCount] = tradeData.offers[index];
  if (tradeHave(giveKey) < giveCount) {
    feed('You need ' + giveCount + ' ' + (ITEMS[giveKey] ? ITEMS[giveKey].name : giveKey) + '.', 'warn');
    return;
  }
  if (!canAdd(getKey, getCount)) { feed('Your inventory is full.', 'warn'); return; }
  tradeTake(giveKey, giveCount);
  addItem(getKey, getCount);
  if (net) net.raw({ t: 'trade', id: tradeData.id, index });
  sfx('pop');
  feed('Traded ' + giveCount + ' ' + (ITEMS[giveKey] ? ITEMS[giveKey].name : giveKey) + ' for ' + getCount + ' ' + (ITEMS[getKey] ? ITEMS[getKey].name : getKey) + '.', 'sys');
  renderTrade();
  renderHotbar();
}

// ---------------------------------------------------------------- chest
function openChest(x, y, z) {
  openChestPos = { x, y, z };
  chestItems = [];
  openPanel('chest');
  $('chest').classList.add('open');
  net && net.raw({ t: 'openChest', x, y, z });
  renderChest();
}

function renderChest() {
  const g = $('chestGrid');
  g.innerHTML = '';
  for (let i = 0; i < 27; i++) {
    const d = document.createElement('div');
    d.className = 'gslot';
    fillSlot(d, chestItems[i]);
    d.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const st = chestItems[i];
      if (!st) return;
      if (e.button === 2) {
        if (addItem(st.key, 1)) { st.count--; if (st.count <= 0) chestItems[i] = null; }
      } else {
        if (addItem(st.key, st.count)) chestItems[i] = null;
      }
      net && net.raw({ t: 'takeChest', x: openChestPos.x, y: openChestPos.y, z: openChestPos.z, index: i, all: e.button !== 2 });
      renderChest();
      renderHotbar();
    });
    d.addEventListener('mouseenter', (e) => showTip(chestItems[i], e));
    d.addEventListener('mouseleave', hideTip);
    g.appendChild(d);
  }
  const inv2 = $('chestInvGrid');
  inv2.innerHTML = '';
  for (let i = 9; i < 36; i++) inv2.appendChild(invSlotEl(i));
}

// ---------------------------------------------------------------- hud
function fillSlot(el, stack) {
  el.innerHTML = '';
  if (!stack) return;
  const cv = makeItemIconCanvas(stack.key, atlas, 44);
  el.appendChild(cv);
  if (stack.count > 1) {
    const c = document.createElement('span');
    c.className = 'count';
    c.textContent = stack.count;
    el.appendChild(c);
  }
}

function buildHotbarDom() {
  const bar = $('hotbar');
  bar.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.dataset.i = i;
    bar.appendChild(slot);
  }
}

function renderHotbar() {
  const slots = $('hotbar').children;
  for (let i = 0; i < 9; i++) {
    const slot = slots[i];
    slot.classList.toggle('sel', i === selected);
    slot.innerHTML = '';
    fillSlot(slot, inv[i]);
  }
}

function showItemName() {
  const st = inv[selected];
  const el = $('itemName');
  el.textContent = st ? (ITEMS[st.key] ? ITEMS[st.key].name : st.key) : '';
  el.style.opacity = st ? '1' : '0';
  clearTimeout(showItemName.t);
  showItemName.t = setTimeout(() => { el.style.opacity = '0'; }, 1600);
}

const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
const DRUM = ['0011000', '0111100', '0111100', '0011110', '0001100', '0000100'];
const ARMOR_ICON = ['0111110', '1111111', '1101011', '1111111', '1101011', '0111110'];

function drawStats() {
  const cv = $('stats');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (mode === 'creative' || mode === 'spectator') { cv.style.display = 'none'; return; }
  cv.style.display = 'block';
  const px = 2;

  const hearts = Math.max(0, Math.min(20, health)) / 2;
  for (let i = 0; i < 10; i++) {
    const fill = Math.max(0, Math.min(2, Math.round((health - i * 2))));
    const ox = 4 + i * 17;
    for (let y = 0; y < HEART.length; y++) for (let x = 0; x < HEART[y].length; x++) {
      if (HEART[y][x] !== '1') continue;
      const half = x >= 3;
      ctx.fillStyle = fill >= 2 ? '#e0342f' : (fill === 1 && !half ? '#e0342f' : '#3d1414');
      ctx.fillRect(ox + x * px, 16 + y * px, px, px);
    }
  }
  const arm = armorPoints();
  if (arm > 0) {
    for (let i = 0; i < 10; i++) {
      const ox = 4 + i * 17;
      if (i * 2 >= arm) continue;
      for (let y = 0; y < ARMOR_ICON.length; y++) for (let x = 0; x < ARMOR_ICON[y].length; x++) {
        if (ARMOR_ICON[y][x] !== '1') continue;
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(ox + x * px, 4 + y * px, px, px);
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    const fill = Math.max(0, Math.min(2, Math.round((hunger - i * 2))));
    const ox = cv.width - 4 - 10 * 17 + i * 17;
    for (let y = 0; y < DRUM.length; y++) for (let x = 0; x < DRUM[y].length; x++) {
      if (DRUM[y][x] !== '1') continue;
      ctx.fillStyle = fill >= 1 ? '#b5651d' : '#3a2410';
      ctx.fillRect(ox + x * px, 16 + y * px, px, px);
    }
  }
}

function showTip(stack, e) {
  const tip = $('tip');
  if (!stack) { hideTip(); return; }
  const it = ITEMS[stack.key];
  let text = it ? it.name : stack.key;
  if (it && it.armor) text += '  (' + it.armor.defense + ' armor)';
  if (it && it.tool) text += '  (' + it.tool.dmg + ' damage)';
  tip.textContent = text;
  tip.style.display = 'block';
  tip.style.left = Math.min(window.innerWidth - 220, e.clientX + 14) + 'px';
  tip.style.top = (e.clientY + 10) + 'px';
}
function hideTip() { $('tip').style.display = 'none'; }

function drawHeld() {
  const cv = $('held');
  if (!heldStack) { cv.style.display = 'none'; return; }
  cv.style.display = 'block';
  cv.width = 44; cv.height = 44;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 44, 44);
  ctx.drawImage(makeItemIconCanvas(heldStack.key, atlas, 44), 0, 0);
  if (heldStack.count > 1) {
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#000'; ctx.fillText(heldStack.count, 28, 41);
    ctx.fillStyle = '#fff'; ctx.fillText(heldStack.count, 27, 40);
  }
}

function toast(title, text, ms = 2200) {
  const t = $('toast');
  $('toastTitle').textContent = title;
  $('toastText').textContent = text;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------------------------------------------------------------- feed / chat
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const feedEls = [];
function feed(text, cls) {
  const el = document.createElement('div');
  if (cls) el.className = cls;
  el.innerHTML = text;
  $('feed').appendChild(el);
  feedEls.push(el);
  while (feedEls.length > 10) feedEls.shift().remove();
}

function openChat(prefill = '') {
  $('chatbox').style.display = 'block';
  const inp = $('chatInput');
  inp.value = prefill;
  inp.focus();
  if (document.pointerLockElement) document.exitPointerLock();
  if (uiPanel) closePanel();
}

function closeChat() {
  $('chatbox').style.display = 'none';
  const canvas = $('game');
  if (started && !uiPanel && document.pointerLockElement !== canvas) lockPointer();
}

// ---------------------------------------------------------------- multiplayer
function makeAvatar(name, colorHex) {
  const g = new THREE.Group();
  const skin = new THREE.MeshBasicMaterial({ color: 0xd8a878 });
  const shirt = new THREE.MeshBasicMaterial({ color: colorHex });
  const pants = new THREE.MeshBasicMaterial({ color: 0x2f3d6b });
  const add = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };
  add(0.5, 0.75, 0.28, shirt, 0, 1.15, 0);
  add(0.5, 0.5, 0.5, skin, 0, 1.78, 0);
  const armL = add(0.18, 0.7, 0.18, shirt, -0.34, 1.15, 0);
  const armR = add(0.18, 0.7, 0.18, shirt, 0.34, 1.15, 0);
  const legL = add(0.2, 0.7, 0.2, pants, -0.14, 0.4, 0);
  const legR = add(0.2, 0.7, 0.2, pants, 0.14, 0.4, 0);
  // eyes
  add(0.12, 0.06, 0.02, new THREE.MeshBasicMaterial({ color: 0xffffff }), -0.12, 1.82, 0.26);
  add(0.12, 0.06, 0.02, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.12, 1.82, 0.26);

  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const w = Math.min(240, ctx.measureText(name).width + 20);
  ctx.fillRect(128 - w / 2, 14, w, 36);
  ctx.fillStyle = '#fff';
  ctx.fillText(name, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(1.6, 0.4, 1);
  sprite.position.y = 2.15;
  g.add(sprite);
  g.userData = { armL, armR, legL, legR };
  return g;
}

function colorFor(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [0x4d8f3f, 0x3f6f8f, 0x8f4d3f, 0x7f5f9f, 0x9f8f3f, 0x3f8f7f][h % 6];
}

function addOther(p) {
  if (!p || p.id === (net && net.id) || others.has(p.id)) return;
  const mesh = makeAvatar(p.name || 'player', colorFor(p.id));
  mesh.position.set(p.x, p.y, p.z);
  scene.add(mesh);
  others.set(p.id, { mesh, id: p.id, name: p.name, target: { x: p.x, y: p.y, z: p.z, yaw: p.yaw || 0 }, walk: 0 });
  updatePlayerList();
}

function removeOther(id) {
  const o = others.get(id);
  if (!o) return;
  scene.remove(o.mesh);
  others.delete(id);
  updatePlayerList();
}

let rosterList = [];
let rosterOpen = false;

function renderRoster() {
  const el = $('roster');
  if (!el) return;
  el.classList.toggle('open', rosterOpen);
  if (!rosterOpen) { el.innerHTML = ''; return; }
  el.innerHTML = '<h3>PLAYERS (' + rosterList.length + ')</h3>' + rosterList.map((p) => {
    const tags = [];
    if (p.name === me.name) tags.push('you');
    if (p.op) tags.push('op');
    tags.push(p.mode);
    tags.push(p.dim === 'end' ? 'the end' : p.dim);
    return '<div class="row' + (p.name === me.name ? ' self' : '') + '"><span>' + escapeHtml(p.name) + '</span><span class="meta">' + escapeHtml(tags.join(' · ')) + '</span></div>';
  }).join('');
}

function handleRoster(msg) {
  rosterList = Array.isArray(msg.list) ? msg.list : [];
  renderRoster();
  updatePlayerList();
}

function updatePlayerList() {
  const names = [...others.values()].map((o) => o.name).filter(Boolean);
  $('players').innerHTML = '<b>' + escapeHtml(me.name) + '</b> (you)' +
    (mode === 'creative' ? ' · creative' : '') +
    (mode === 'spectator' ? ' · spectator' : '') +
    (names.length ? '<br />' + names.map(escapeHtml).join('<br />') : '');
  const el = $('netstatus');
  if (net && net.connected) el.textContent = 'connected · ' + names.length + ' other' + (names.length === 1 ? '' : 's');
}

function handleMove(msg) {
  if (msg.id === (net && net.id)) return;
  const o = others.get(msg.id);
  if (!o) { addOther(msg); return; }
  o.target.x = msg.x; o.target.y = msg.y; o.target.z = msg.z; o.target.yaw = msg.yaw || 0;
}

const floorItems = new Map();

function makeFloorItemMesh(key) {
  const it = ITEMS[key];
  const g = new THREE.Group();
  if (!it) return g;
  if (it.block !== undefined) {
    const def = BLOCKS[it.block];
    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    blockFaceUV(geo, def);
    const mat = new THREE.MeshBasicMaterial({ map: atlasTex, transparent: true, alphaTest: 0.35 });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.2;
    g.add(m);
    g.userData.spin = m;
  } else {
    const cv = makeItemIconCanvas(key, atlas, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(0.34, 0.34, 1);
    sp.position.y = 0.22;
    g.add(sp);
    g.userData.spin = sp;
  }
  return g;
}

function handleItems(msg) {
  const seen = new Set();
  for (const [id, key, count, x, y, z] of msg.list || []) {
    seen.add(id);
    let e = floorItems.get(id);
    if (!e) {
      const g = makeFloorItemMesh(key);
      g.position.set(x, y, z);
      scene.add(g);
      e = { group: g, key, count, t: 0 };
      floorItems.set(id, e);
    }
    e.group.position.set(x, y, z);
    e.count = count;
    e.key = key;
  }
  for (const [id, e] of [...floorItems]) {
    if (!seen.has(id)) { scene.remove(e.group); floorItems.delete(id); }
  }
}

function updateFloorItems(dt) {
  for (const e of floorItems.values()) {
    e.t += dt;
    const s = e.group.userData.spin;
    if (s) { s.rotation.y += dt * 2.2; s.position.y = 0.2 + Math.sin(e.t * 3) * 0.03; }
  }
}

function updateOthers(dt, now) {
  for (const o of others.values()) {
    const t = o.target;
    const dx = t.x - o.mesh.position.x, dz = t.z - o.mesh.position.z;
    const moving = Math.abs(dx) + Math.abs(dz) > 0.02;
    o.mesh.position.x += dx * Math.min(1, 12 * dt);
    o.mesh.position.y += (t.y - o.mesh.position.y) * Math.min(1, 12 * dt);
    o.mesh.position.z += dz * Math.min(1, 12 * dt);
    o.mesh.rotation.y = -t.yaw + Math.PI / 2;
    if (moving) o.walk += dt * 8; else o.walk *= 0.9;
    const s = Math.sin(o.walk) * 0.6;
    const u = o.mesh.userData;
    if (u) {
      u.legL.rotation.x = s; u.legR.rotation.x = -s;
      u.armL.rotation.x = -s; u.armR.rotation.x = s;
    }
  }
}

// ---------------------------------------------------------------- dimensions
function applyDimensionLook() {
  if (!scene) return;
  if (cloudMesh) cloudMesh.visible = dim !== 'nether' && dim !== 'end';
  const el = $('dim');
  if (el) {
    el.textContent = dim === 'nether' ? 'THE NETHER' : dim === 'end' ? 'THE END' : 'OVERWORLD';
    el.style.display = 'block';
    el.style.color = dim === 'nether' ? '#ff9d7a' : dim === 'end' ? '#d9b8ff' : '#cfd8e0';
  }
}

function switchDimension(msg) {
  dim = msg.dim === 'nether' ? 'nether' : msg.dim === 'end' ? 'end' : 'overworld';
  if (world) {
    for (const c of world.chunks.values()) {
      if (c.mesh) { scene.remove(c.mesh); c.mesh.geometry.dispose(); }
      if (c.waterMesh) { scene.remove(c.waterMesh); c.waterMesh.geometry.dispose(); }
    }
  }
  world = new World(msg.seed || 1337, dim);
  if (msg.edits && msg.edits.length) world.applyEdits(msg.edits);

  for (const id of [...mobs.keys()]) { const m = mobs.get(id); scene.remove(m.group); }
  mobs.clear();
  for (const id of [...others.keys()]) removeOther(id);

  me.pos.set(msg.x, msg.y, msg.z);
  me.vel.set(0, 0, 0);
  gliding = false;
  hideBoss();
  portalArmed = false; portalTimer = 0;
  portalCooldown = performance.now() + 1800;
  if (dim === 'nether') lastPortal = me.pos.clone();
  applyDimensionLook();
  for (const p of msg.players || []) addOther(p);
  if (msg.mobs) handleMobs({ list: msg.mobs });
  updatePlayerList();
  feed(dim === 'nether' ? 'You step into the Nether.' : dim === 'end' ? 'You step onto the End island.' : 'You are back in the overworld.', 'sys');
}

function checkFrame(x0, y0, z0, axis) {
  const at = (i, j) => axis === 'x' ? blockAt(x0 + i, y0 + j, z0) : blockAt(x0, y0 + j, z0 + i);
  for (let i = 0; i < 4; i++) if (at(i, 0) !== B.OBSIDIAN) return null;
  for (let j = 1; j <= 3; j++) if (at(0, j) !== B.OBSIDIAN || at(3, j) !== B.OBSIDIAN) return null;
  for (let i = 0; i < 4; i++) if (at(i, 4) !== B.OBSIDIAN) return null;
  const cells = [];
  for (let i = 1; i <= 2; i++) for (let j = 1; j <= 3; j++) {
    if (at(i, j) !== 0) return null;
    cells.push(axis === 'x' ? [x0 + i, y0 + j, z0] : [x0, y0 + j, z0 + i]);
  }
  return cells;
}

function frameCellsAt(bx, by, bz) {
  for (const axis of ['x', 'z']) {
    for (let ox = 0; ox <= 3; ox++) for (let oy = 0; oy <= 4; oy++) {
      const x0 = axis === 'x' ? bx - ox : bx;
      const z0 = axis === 'z' ? bz - ox : bz;
      const cells = checkFrame(x0, by - oy, z0, axis);
      if (cells) return cells;
    }
  }
  return null;
}

function ignitePortal(hit) {
  const cells = frameCellsAt(hit.x, hit.y, hit.z);
  if (!cells) { feed('That is not a complete obsidian frame (4 wide, 5 tall, 2x3 hollow).', 'warn'); return; }
  for (const [x, y, z] of cells) world.setBlock(x, y, z, B.NETHER_PORTAL);
  net && net.raw({ t: 'ignite', cells });
  sfx('place');
  feed('The portal lights with a whoosh.', 'sys');
}

// ---------------------------------------------------------------- sound
let actx = null;
function audioCtx() {
  if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); }
  return actx;
}
function tone(freq, dur, type = 'square', vol = 0.06, freq2 = 0) {
  const a = audioCtx();
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, a.currentTime);
  if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq2), a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g); g.connect(a.destination);
  o.start(); o.stop(a.currentTime + dur + 0.01);
}
function sfx(name) {
  if (name === 'hit') { tone(170, 0.08, 'square', 0.06, 90); }
  else if (name === 'break') tone(240, 0.06, 'triangle', 0.045, 110);
  else if (name === 'place') tone(360, 0.05, 'sine', 0.045, 300);
  else if (name === 'eat') tone(420, 0.06, 'sine', 0.05, 300);
  else if (name === 'hurt') tone(130, 0.2, 'sawtooth', 0.07, 70);
  else if (name === 'kill') { tone(300, 0.1, 'square', 0.05, 180); setTimeout(() => tone(180, 0.12, 'square', 0.045, 90), 90); }
  else if (name === 'boom') { tone(90, 0.5, 'sawtooth', 0.1, 30); tone(50, 0.6, 'sine', 0.09, 20); }
  else if (name === 'pop') tone(500, 0.05, 'sine', 0.04, 700);
}

// ---------------------------------------------------------------- mobs
let mobGrainTex = null;
function mobGrain() {
  if (mobGrainTex) return mobGrainTex;
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const v = 226 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1, 1);
  }
  mobGrainTex = new THREE.CanvasTexture(c);
  mobGrainTex.magFilter = mobGrainTex.minFilter = THREE.NearestFilter;
  return mobGrainTex;
}

const mobFaceCache = new Map();
function mobFaceTex(type) {
  if (!MOB_FACES[type]) return null;
  if (mobFaceCache.has(type)) return mobFaceCache.get(type);
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  MOB_FACES[type](c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  mobFaceCache.set(type, t);
  return t;
}

const mobMatCache = new Map();
function mobMat(color) {
  if (mobMatCache.has(color)) return mobMatCache.get(color);
  const m = new THREE.MeshBasicMaterial({ color, map: mobGrain() });
  mobMatCache.set(color, m);
  return m;
}

function makeMobMesh(type) {
  const spec = MOB_SPECS[type] || MOB_SPECS.pig;
  const g = new THREE.Group();
  const legs = [], arms = [], wings = [];
  const faceTex = mobFaceTex(type);
  let faceUsed = false;
  for (const [w, h, d, color, x, y, z, opts] of spec.parts) {
    const isHead = !!(opts && opts.tag === 'head');
    let material = mobMat(color);
    if (isHead && faceTex && !faceUsed) {
      faceUsed = true;
      const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
      material = [material, material, material, material, faceMat, material];
    }
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    if (opts && opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    m.userData.base = { x: m.rotation.x, y: m.rotation.y, z: m.rotation.z };
    g.add(m);
    if (opts && opts.tag === 'leg') legs.push(m);
    if (opts && opts.tag === 'arm') arms.push(m);
    if (opts && opts.tag === 'wing') wings.push(m);
  }
  g.userData = { legs, arms, wings, spec };
  return g;
}

function makeHealthBar() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 10;
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(0.9, 0.14, 1);
  sprite.visible = false;
  sprite.userData = { canvas: c, tex };
  return sprite;
}

function drawHealthBar(sprite, hp, max) {
  const c = sprite.userData.canvas;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, 64, 10);
  const frac = Math.max(0, Math.min(1, hp / max));
  ctx.fillStyle = frac > 0.5 ? '#4caf50' : frac > 0.25 ? '#e0a020' : '#d33';
  ctx.fillRect(1, 1, Math.round(62 * frac), 8);
  sprite.userData.tex.needsUpdate = true;
}

function flashMob(m) {
  const restore = [];
  m.group.traverse((o) => {
    if (o.isMesh && o.material && o.material.color) {
      restore.push([o.material, o.material.color.getHex()]);
      o.material.color.setHex(0xff4444);
    }
  });
  setTimeout(() => { for (const [mat, hex] of restore) mat.color.setHex(hex); }, 120);
  const bar = m.bar;
  if (bar) {
    bar.visible = true;
    drawHealthBar(bar, m.hp, m.maxHp || 10);
    clearTimeout(m.barTimer);
    m.barTimer = setTimeout(() => { bar.visible = false; }, 2800);
  }
}

function updateBoss(m) {
  const el = $('boss');
  if (!el) return;
  el.classList.add('on');
  $('bossName').textContent = 'Ender Dragon';
  const frac = Math.max(0, Math.min(1, (m.hp || 0) / (m.maxHp || 200)));
  $('bossFill').style.width = (frac * 100) + '%';
}
function hideBoss() {
  const el = $('boss');
  if (el) el.classList.remove('on');
}

function handleMobs(msg) {
  const seen = new Set();
  for (const [id, type, x, y, z, yaw, hp] of msg.list || []) {
    seen.add(id);
    let m = mobs.get(id);
    if (!m) {
      const spec = MOB_SPECS[type] || MOB_SPECS.pig;
      const group = makeMobMesh(type);
      const specScale = (MOB_SPECS[type] && MOB_SPECS[type].scale) || 1;
      if (specScale !== 1) group.scale.setScalar(specScale);
      group.position.set(x, y, z);
      const bar = makeHealthBar();
      bar.position.y = spec.barY;
      group.add(bar);
      scene.add(group);
      m = { group, type, hp, maxHp: spec.hp, bar, target: { x, y, z, yaw }, walk: Math.random() * 6 };
      mobs.set(id, m);
    }
    if (hp < m.hp) flashMob(m);
    m.hp = hp;
    m.target.x = x; m.target.y = y; m.target.z = z; m.target.yaw = yaw;
    if (type === 'ender_dragon') updateBoss(m);
  }
  let hasBoss = false;
  for (const [id, m] of mobs) {
    if (!seen.has(id)) { scene.remove(m.group); mobs.delete(id); }
    if (m.type === 'ender_dragon') hasBoss = true;
  }
  if (!hasBoss) hideBoss();
}

function updateMobs(dt) {
  const now = performance.now() / 1000;
  for (const m of mobs.values()) {
    const t = m.target, g = m.group;
    const dx = t.x - g.position.x, dz = t.z - g.position.z;
    g.position.x += dx * Math.min(1, 10 * dt);
    g.position.y += (t.y - g.position.y) * Math.min(1, 8 * dt);
    g.position.z += dz * Math.min(1, 10 * dt);
    g.rotation.y = -t.yaw + Math.PI / 2;
    const spec = m.group.userData.spec;
    const moving = Math.abs(dx) + Math.abs(dz) > 0.01;
    if (moving) m.walk += dt * (spec.fly ? 3 : 9);
    const swing = Math.sin(m.walk) * (moving ? 0.7 : 0.0);
    for (const leg of m.group.userData.legs) leg.rotation.x = leg.userData.base.x + swing;
    for (const arm of m.group.userData.arms) arm.rotation.x = arm.userData.base.x - swing * 0.5;
    if (m.group.userData.wings && m.group.userData.wings.length) {
      const flap = Math.sin(now * 2.4 + m.walk) * 0.55;
      for (const w of m.group.userData.wings) w.rotation.z = w.userData.base.z + Math.sign(w.position.x) * flap;
    }
    if (spec.fly) g.position.y += Math.sin(now * 1.5 + m.walk) * dt * 0.6;
    if (spec.squish) g.scale.y = 1 + Math.sin(now * 6 + m.walk) * 0.08;
  }
}

function handleProj(msg) {
  const seen = new Set();
  for (const [id, type, x, y, z] of msg.list || []) {
    seen.add(id);
    let p = projectiles.get(id);
    if (!p) {
      const color = type === 'fireball' ? 0xff9a3c : type === 'snowball' ? 0xffffff : 0xd8d8d8;
      const geo = type === 'fireball' ? new THREE.BoxGeometry(0.45, 0.45, 0.45) : new THREE.BoxGeometry(0.08, 0.08, 0.6);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      scene.add(mesh);
      p = { mesh };
      projectiles.set(id, p);
    }
    p.mesh.position.set(x, y, z);
    const prev = p.mesh.userData.prev;
    if (prev && (Math.abs(prev.x - x) + Math.abs(prev.y - y) + Math.abs(prev.z - z)) > 0.001) {
      p.mesh.lookAt(x + (x - prev.x) * 10, y + (y - prev.y) * 10, z + (z - prev.z) * 10);
    }
    p.mesh.userData.prev = { x, y, z };
  }
  for (const [id, p] of projectiles) if (!seen.has(id)) { scene.remove(p.mesh); projectiles.delete(id); }
}

function handleMobDie(msg) {
  if (msg.by === (net && net.id)) {
    for (const [item, n] of msg.drops || []) addItem(item, n);
  }
  const m = mobs.get(msg.id);
  if (m) {
    spawnParticles(m.group.position.x, m.group.position.y + 0.6, m.group.position.z, 0xcccccc, 10, 2);
    scene.remove(m.group);
    mobs.delete(msg.id);
  }
}

// ---------------------------------------------------------------- combat
function attackDamage() {
  const item = heldItem();
  if (item && item.tool && item.tool.dmg) return item.tool.dmg;
  return 1;
}

function rayBox(origin, dir, min, max) {
  let tmin = 0, tmax = Infinity;
  for (const ax of ['x', 'y', 'z']) {
    const d = dir[ax];
    if (Math.abs(d) < 1e-8) { if (origin[ax] < min[ax] || origin[ax] > max[ax]) return null; }
    else {
      let t1 = (min[ax] - origin[ax]) / d, t2 = (max[ax] - origin[ax]) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin >= 0 ? tmin : (tmax >= 0 ? tmax : null);
}

function pickMob(dir, origin) {
  let best = null, bestT = 4.4;
  for (const [id, m] of mobs) {
    const spec = MOB_SPECS[m.type] || MOB_SPECS.pig;
    const p = m.group.position;
    const w = spec.w;
    const h = spec.h;
    const t = rayBox(origin, dir, { x: p.x - w, y: p.y - 0.1, z: p.z - w }, { x: p.x + w, y: p.y + h, z: p.z + w });
    if (t !== null && t < bestT) { bestT = t; best = { kind: 'mob', id, mob: m, dist: t }; }
  }
  return best;
}

function pickPlayer(dir, origin) {
  let best = null, bestT = 4.4;
  for (const [id, o] of others) {
    const p = o.mesh.position;
    const t = rayBox(origin, dir, { x: p.x - 0.35, y: p.y, z: p.z - 0.35 }, { x: p.x + 0.35, y: p.y + 1.9, z: p.z + 0.35 });
    if (t !== null && t < bestT) { bestT = t; best = { kind: 'player', id, other: o, dist: t }; }
  }
  return best;
}

function nearestTargetInSwing(dir) {
  let best = null, bestD = 3.2;
  for (const [id, m] of mobs) {
    const p = m.group.position;
    const dx = p.x - me.pos.x, dy = (p.y + 0.8) - (me.pos.y + EYE), dz = p.z - me.pos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > bestD) continue;
    const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (d || 1);
    if (dot < 0.35) continue;
    bestD = d; best = { kind: 'mob', id, mob: m, dist: d };
  }
  for (const [id, o] of others) {
    const p = o.mesh.position;
    const dx = p.x - me.pos.x, dy = (p.y + 1) - (me.pos.y + EYE), dz = p.z - me.pos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > bestD) continue;
    const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (d || 1);
    if (dot < 0.35) continue;
    bestD = d; best = { kind: 'player', id, other: o, dist: d };
  }
  return best;
}

function swing() {
  const now = performance.now();
  if (now - lastAttack < 260) return false;
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const target = pickMob(dir, camera.position) || pickPlayer(dir, camera.position) || nearestTargetInSwing(dir);
  if (!target) return false;
  lastAttack = now;
  handSwing = 1;
  const dmg = attackDamage();
  if (target.kind === 'mob') {
    target.mob.hp = Math.max(0, (target.mob.hp || 1) - dmg);
    flashMob(target.mob);
    spawnParticles(target.mob.group.position.x, target.mob.group.position.y + 0.8, target.mob.group.position.z, 0xd02020, 6, 1.6);
    net && net.raw({ t: 'attack', id: target.id, dmg });
    sfx('hit');
  } else {
    const p = target.other.mesh.position;
    spawnParticles(p.x, p.y + 1.2, p.z, 0xd02020, 8, 1.8);
    net && net.raw({ t: 'attackPlayer', id: target.id, dmg });
    sfx('hit');
  }
  return true;
}

function handleHurt(msg) {
  if (mode === 'creative' || mode === 'spectator' || dead) return;
  if (msg.from) deathCause = msg.from;
  const amount = Math.max(0, Math.min(20, Number(msg.amount) || 0));
  health = Math.max(0, health - amount);
  if (msg.kx || msg.kz) { me.vel.x += msg.kx || 0; me.vel.z += msg.kz || 0; }
  sfx('hurt');
  hurtUntil = performance.now() + 350;
  $('hurt').style.opacity = '0.85';
  setTimeout(() => { $('hurt').style.opacity = '0'; }, 260);
  drawStats();
  if (health <= 0) die();
}

function damage(amount, cause) {
  if (mode === 'creative' || mode === 'spectator' || dead) return;
  health = Math.max(0, health - amount);
  if (cause) deathCause = cause;
  drawStats();
  if (health <= 0) die();
}

const DEATH_CAUSES = {
  lava: 'You burned to death in lava',
  fall: 'You fell from a high place',
  starve: 'You starved to death',
  drown: 'You drowned',
  explosion: 'You blew up',
  killed: 'You died',
  command: 'You died',
  void: 'You fell into the void',
  ender_dragon: 'You were slain by the Ender Dragon',
};

function die() {
  if (mode === 'creative' || mode === 'spectator') { me.pos.copy(spawnPoint); return; }
  if (dead) return;
  dead = true;
  health = 0;
  me.vel.set(0, 0, 0);
  if (uiPanel) closePanel();
  drawStats();
  const cause = DEATH_CAUSES[deathCause] || ('You were slain by ' + (MOB_SPECS[deathCause] ? MOB_SPECS[deathCause].name : deathCause || 'something'));
  $('deathCause').textContent = cause + '.';
  $('death').classList.add('open');
  if (document.pointerLockElement) document.exitPointerLock();
  sfx('kill');
  net && net.raw({ t: 'died', cause: deathCause, name: me.name });
  feed(cause + '.', 'death');
}

function respawn() {
  if (!dead) return;
  dead = false;
  health = 20; hunger = 20;
  if (dim === 'nether' && lastPortal) me.pos.copy(lastPortal);
  else if (dim === 'end') {
    const h = world.terrain.heightAt(0, 8);
    me.pos.set(3.5, (h < 0 ? 66 : h) + 1, 12.5);
  } else me.pos.copy(spawnPoint);
  me.vel.set(0, 0, 0);
  me.lastFall = 0;
  deathCause = '';
  $('death').classList.remove('open');
  drawStats();
  feed('You respawned.', 'sys');
}

function handleAct(msg) {
  if (msg.what === 'spawn') { me.pos.copy(spawnPoint); me.vel.set(0, 0, 0); }
  else if (msg.what === 'fly') {
    if (mode === 'survival') { feed('Flying is creative-only. Find an Elytra in the End to glide.', 'warn'); return; }
    me.flying = !me.flying; me.vel.y = 0; feed(me.flying ? 'Flying on' : 'Flying off', 'sys');
  }
}

function handleGamemode(msg) {
  mode = msg.mode === 'creative' ? 'creative' : msg.mode === 'spectator' ? 'spectator' : 'survival';
  if (uiPanel) closePanel();
  if (mode === 'creative' || mode === 'spectator') { me.flying = true; health = 20; hunger = 20; }
  else me.flying = false;
  document.body.classList.toggle('spectating', mode === 'spectator');
  drawStats();
  updatePlayerList();
  feed(mode === 'spectator' ? 'Spectator mode — invisible, walk through blocks, F still flies.' : 'Gamemode: ' + mode, 'sys');
  refreshHotbarCounts();
}

function refreshHotbarCounts() { renderHotbar(); }

// ---------------------------------------------------------------- hand
let handScene = null, handCamera = null, handLag = 0;
let handGroup = null, handArm = null, handItemGroup = null, handSwing = 0, handBob = 0, handHeldKey = null, handHeldBlock = null;
let cameraShake = 0;

function buildHand() {
  handScene = new THREE.Scene();
  handCamera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 10);
  handGroup = new THREE.Group();
  handGroup.scale.setScalar(0.62);
  handScene.add(handGroup);

  // Minecraft's first-person arm is 4x4x12 pixels: a chunky sleeve with a
  // hand at the end, coming in from the bottom right of the screen.
  handArm = new THREE.Group();
  const sleeveTex = pixelTex([
    ['#3b6ea5', '#356394', '#2f5a88'],
  ], 8, 8);
  const skinTex = pixelTex([
    ['#d8a878', '#c99a6b', '#e0b186'],
  ], 8, 8);
  const sleeveMat = new THREE.MeshBasicMaterial({ map: sleeveTex, fog: false, depthTest: false });
  const skinMat = new THREE.MeshBasicMaterial({ map: skinTex, fog: false, depthTest: false });

  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.22), sleeveMat);
  sleeve.position.set(0, -0.21, 0.04);
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.26), new THREE.MeshBasicMaterial({ color: 0x2b5480, fog: false, depthTest: false }));
  cuff.position.set(0, -0.01, 0.02);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.19), skinMat);
  hand.position.set(0, 0.15, 0.02);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.08), skinMat);
  thumb.position.set(-0.11, 0.12, 0.04);
  for (const m of [sleeve, cuff, hand, thumb]) { m.renderOrder = 999; handArm.add(m); }

  handArm.position.set(0.60, -0.58, -1.02);
  handArm.rotation.set(-0.50, 0.30, -0.44);
  handGroup.add(handArm);

  handItemGroup = new THREE.Group();
  handItemGroup.position.set(0.05, 0.30, 0.02);
  handItemGroup.rotation.set(-0.15, 0.5, 0.22);
  handArm.add(handItemGroup);
}

// 8x8 noise texture so flat colours get Minecraft's skin grain.
function pixelTex(rows, w, h) {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 8;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const pal = rows[(x + y) % rows.length];
    ctx.fillStyle = pal[(x * 3 + y * 7) % pal.length];
    ctx.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  return t;
}

function blockFaceUV(geo, def) {
  const uv = geo.attributes.uv;
  const names = [
    def.tex.side || def.tex.all, def.tex.side || def.tex.all,
    def.tex.top || def.tex.all, def.tex.bottom || def.tex.all || def.tex.side,
    def.tex.side || def.tex.all, def.tex.side || def.tex.all,
  ];
  const rects = names.map((n) => tileUVSafe(n));
  for (let f = 0; f < 6; f++) {
    const [u0, v0, u1, v1] = rects[f];
    const corners = [[u0, v1], [u1, v1], [u0, v0], [u1, v0]];
    for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, corners[i][0], corners[i][1]);
  }
  uv.needsUpdate = true;
}

let tileUVCache = null;
function tileUVSafe(name) {
  if (!tileUVCache) {
    tileUVCache = {};
    const cols = atlas.cols;
    for (const [n, i] of Object.entries(atlas.tileIndex)) {
      const col = i % cols, row = Math.floor(i / cols);
      tileUVCache[n] = [col / cols, 1 - (row + 1) / cols, (col + 1) / cols, 1 - row / cols];
    }
  }
  return tileUVCache[name] || [0, 0, 1 / 16, 1 / 16];
}

function updateHand(dt) {
  if (!handGroup) return;
  const visible = started && !uiPanel && !dead && document.pointerLockElement && mode !== 'spectator';
  handGroup.visible = visible;
  if (!visible) return;
  const st = inv[selected];
  const key = st ? st.key : null;
  if (key !== handHeldKey) {
    handHeldKey = key;
    while (handItemGroup.children.length) {
      const c = handItemGroup.children.pop();
      if (c.geometry) c.geometry.dispose();
      if (c.material && c.material.map && c.material.map !== atlasTex && c.material.map.dispose) c.material.map.dispose();
      handItemGroup.remove(c);
    }
    handHeldBlock = null;
    if (key && ITEMS[key]) {
      const it = ITEMS[key];
      handArm.visible = true;
      if (it.block !== undefined) {
        const def = BLOCKS[it.block];
        const geo = new THREE.BoxGeometry(0.21, 0.21, 0.21);
        blockFaceUV(geo, def);
        const mat = new THREE.MeshBasicMaterial({ map: atlasTex, transparent: true, alphaTest: 0.35, fog: false, depthTest: false });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.set(0.28, 0.7, 0.06);
        mesh.position.set(0.02, 0.1, 0);
        mesh.renderOrder = 999;
        handItemGroup.add(mesh);
        handHeldBlock = mesh;
      } else {
        const cv = makeItemIconCanvas(key, atlas, 64);
        const tex = new THREE.CanvasTexture(cv);
        tex.magFilter = THREE.NearestFilter;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false, depthTest: false, transparent: true }));
        sp.scale.set(0.24, 0.24, 1);
        sp.position.set(0.02, 0.08, 0.02);
        sp.renderOrder = 999;
        handItemGroup.add(sp);
      }
    }
    // keep the arm visible even with an empty hand, like Minecraft
  }

  const moving = Math.hypot(me.vel.x, me.vel.z) > 0.6 && me.onGround;
  handBob += dt * (moving ? 8.5 : 0);
  handSwing = Math.max(0, handSwing - dt * 3.6);

  // swing: a quick down-and-forward chop that returns on a curve
  const swT = 1 - Math.max(0, Math.min(1, handSwing));
  const sw = handSwing > 0 ? Math.sin(swT * Math.PI) : 0;
  const swEase = sw * sw * (3 - 2 * sw);

  // walking bob uses the same cadence as the camera bob
  const phase = handBob;
  const bobY = moving ? Math.sin(phase * 2) * 0.012 : Math.sin(performance.now() * 0.0016) * 0.003;
  const bobX = moving ? Math.sin(phase) * 0.014 : 0;
  const bobR = moving ? Math.sin(phase) * 0.04 : 0;

  // turning makes the arm lag behind the camera a little
  const yawDelta = me.pos && me.lastYaw !== undefined ? (camera.rotation.y - me.lastYaw) : 0;
  me.lastYaw = camera.rotation.y;
  handLag = handLag * 0.82 + clamp(-yawDelta * 6, -0.06, 0.06) * 0.18;
  handLag = clamp(handLag, -0.05, 0.05);

  const aim = me.swingAim || 0;
  handArm.position.set(
    0.60 + bobX + handLag - swEase * 0.09,
    -0.58 + bobY - swEase * 0.05,
    -1.02 + swEase * 0.14 - aim * 0.05
  );
  handArm.rotation.set(
    -0.50 + swEase * 1.30 - aim * 0.30,
    0.30 - swEase * 0.20,
    -0.44 + bobR - swEase * 0.16
  );
  handItemGroup.rotation.set(-0.15 + swEase * 0.5, 0.5 + swEase * 0.15, 0.22 + bobR * 0.5);
  handItemGroup.position.y = 0.30 + (moving ? Math.sin(phase * 2 + 1) * 0.008 : 0);
  if (handHeldBlock) handHeldBlock.rotation.y += dt * 0.35;
}

// ---------------------------------------------------------------- sky update
const DAY_COLORS = {
  night: new THREE.Color(0x05060f),
  dawn: new THREE.Color(0xf0a060),
  day: new THREE.Color(0x8fbdf0),
  dusk: new THREE.Color(0xe0804a),
};
const tmpColor = new THREE.Color();

function updateSky(dt) {
  worldTime = (worldTime + dt * 20) % 24000;
  const frac = worldTime / 24000;
  const elev = Math.sin(frac * Math.PI * 2);
  lightLevel = clamp(elev * 1.6 + 0.35, 0.16, 1);

  skyTarget.copy(DAY_COLORS.night).lerp(DAY_COLORS.day, clamp((elev + 0.15) / 0.5, 0, 1));
  if (elev > -0.25 && elev < 0.3) {
    const k = 1 - Math.abs(elev + 0.02) / 0.32;
    tmpColor.copy(DAY_COLORS.dawn).lerp(DAY_COLORS.dusk, frac > 0.5 ? 1 : 0);
    skyTarget.lerp(tmpColor, clamp(k, 0, 1) * 0.55);
  }
  if (dim === 'nether') skyTarget.setHex(0x2a0c0c);
  if (dim === 'end') { skyTarget.setHex(0x140a22); lightLevel = 0.78; }
  if (weather === 'rain' || weather === 'thunder') skyTarget.multiplyScalar(0.55);

  skyColor.lerp(skyTarget, Math.min(1, dt * 1.2));
  scene.background.copy(skyColor);
  if (scene.fog) {
    scene.fog.color.copy(skyColor);
    const far = RENDER_DIST * CHUNK * (dim === 'nether' ? 0.72 : dim === 'end' ? 0.7 : 0.98);
    scene.fog.near = far * 0.45;
    scene.fog.far = far;
  }
  $('night').style.opacity = String((1 - lightLevel) * 0.55);
  $('water').style.opacity = me.inWater ? '0.65' : '0';

  // sun / moon / stars follow the camera
  const ang = frac * Math.PI * 2;
  const cx = camera.position.x, cz = camera.position.z;
  if (sunMesh) {
    sunMesh.visible = dim !== 'nether' && dim !== 'end';
    sunMesh.position.set(cx + Math.cos(ang) * 320, camera.position.y + Math.sin(ang) * 320, cz - 120);
    sunMesh.lookAt(camera.position);
  }
  if (moonMesh) {
    moonMesh.visible = dim !== 'nether' && dim !== 'end';
    moonMesh.position.set(cx - Math.cos(ang) * 320, camera.position.y - Math.sin(ang) * 320, cz - 120);
    moonMesh.lookAt(camera.position);
  }
  if (stars) {
    stars.position.set(cx, camera.position.y, cz);
    stars.visible = dim !== 'nether' && dim !== 'end';
    stars.material.opacity = clamp(1 - lightLevel * 1.6, 0, 0.9);
  }
  if (cloudMesh) {
    cloudTex.offset.x = (cloudTex.offset.x + dt * 0.0012) % 1;
    cloudMesh.position.x = cx;
    cloudMesh.position.z = cz;
  }
  if (rain) {
    rain.visible = (weather === 'rain' || weather === 'thunder') && dim !== 'nether';
    if (rain.visible) {
      const pos = rain.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 22;
        if (y < -2) y = 18;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      rain.position.set(cx, camera.position.y - 4, cz);
    }
  }
  if (cameraShake > 0) cameraShake = Math.max(0, cameraShake - dt);
}

// ---------------------------------------------------------------- input
function setupInput() {
  const canvas = $('game');

  canvas.addEventListener('click', () => {
    if (!started || uiPanel || dead) return;
    if (document.pointerLockElement !== canvas) lockPointer();
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    $('hint').style.opacity = locked ? '0' : '1';
    if (!locked && !uiPanel) handGroup && (handGroup.visible = false);
  });

  document.addEventListener('mousemove', (e) => {
    if (heldStack) {
      const h = $('held');
      h.style.left = (e.clientX - 22) + 'px';
      h.style.top = (e.clientY - 22) + 'px';
    }
    if (document.pointerLockElement !== canvas) return;
    me.yaw -= e.movementX * 0.0022;
    me.pitch -= e.movementY * 0.0022;
    const lim = Math.PI / 2 - 0.01;
    me.pitch = clamp(me.pitch, -lim, lim);
  });

  document.addEventListener('mousedown', (e) => {
    if (!started || uiPanel || dead) return;
    const locked = document.pointerLockElement === canvas;
    if (e.button === 0) {
      if (swing()) { mining = false; return; }
      if (!locked) return;
      mining = true; mineProgress = 0; mineTarget = null;
    }
    if (e.button === 2 && !locked) return;
    if (e.button === 2) {
      // trade with a villager in front of you
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const villager = pickVillager(look, camera.position);
      if (villager && villager.mob.type === 'villager') {
        net && net.raw({ t: 'openTrade', id: villager.id });
        return;
      }
      // use / place
      if (eat()) return;
      const st = inv[selected];
      const it = st && ITEMS[st.key];
      if (it && it.armor) { equipArmor(st.key); return; }
      const hit = currentHit();
      if (hit) {
        if (useBlock(hit)) return;
        if (heldItem() && heldItem().key === 'eye_of_ender') { throwEye(); return; }
        tryPlace(hit);
      } else if (heldItem() && heldItem().key === 'eye_of_ender') { throwEye(); return; }
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) { mining = false; mineProgress = 0; mineTarget = null; }
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('wheel', (e) => {
    if (!started || uiPanel) return;
    selected = (selected + (e.deltaY > 0 ? 1 : -1) + 9) % 9;
    renderHotbar(); showItemName();
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (dead) {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') { e.preventDefault(); respawn(); }
      return;
    }
    if (e.code === 'KeyE') {
      e.preventDefault();
      if (uiPanel) closePanel();
      else if (started) openPanel(mode === 'creative' ? 'creative' : 'inv', 2);
      return;
    }
    if (e.code === 'Escape') { if (uiPanel) closePanel(); return; }
    if (e.code === 'KeyQ' && started && !uiPanel && inv[selected]) {
      const st = inv[selected];
      inv[selected] = st.count > 1 ? { key: st.key, count: st.count - 1 } : null;
      renderHotbar();
      return;
    }
    if (e.code === 'Tab' && started && !uiPanel) {
      e.preventDefault();
      rosterOpen = !rosterOpen;
      renderRoster();
      return;
    }
    if ((e.code === 'KeyT' || e.code === 'Slash' || e.code === 'Enter') && started && !uiPanel) {
      e.preventDefault(); openChat(e.code === 'Slash' ? '/' : ''); return;
    }
    if (e.code === 'KeyF' && started && !uiPanel) {
      if (mode === 'survival') { feed('Flying needs creative mode (/gamemode creative).', 'warn'); return; }
      me.flying = !me.flying; me.vel.y = 0; feed(me.flying ? 'Flying on' : 'Flying off', 'sys'); return;
    }
    if (e.code === 'Space' && !e.repeat) {
      const now = performance.now();
      if (now - lastSpaceTap < 320 && hasElytra() && mode === 'survival' && !me.flying) {
        gliding = !gliding;
        if (gliding) {
          if (me.onGround) me.vel.y = 7.2;
          me.vel.y = Math.max(me.vel.y, -2);
          me.onGround = false;
          feed('Elytra deployed — look where you want to fly, hold Space to speed up, double-tap Space to close.', 'sys');
        } else feed('Elytra closed.', 'sys');
      }
      lastSpaceTap = now;
    }
    if (/^Digit[1-9]$/.test(e.code)) {
      selected = Number(e.code.slice(5)) - 1;
      renderHotbar(); showItemName();
    }
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });

  document.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); mining = false; });

  const chatInput = $('chatInput');
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const v = chatInput.value.trim();
      if (v) net && net.sendChat(v.slice(0, 160));
      closeChat();
      e.stopPropagation();
    } else if (e.key === 'Escape') { closeChat(); e.stopPropagation(); }
  });
}

// ---------------------------------------------------------------- eating & armor
function eat() {
  const stack = inv[selected];
  if (!stack) return false;
  const item = ITEMS[stack.key];
  if (!item || !item.food) return false;
  if (hunger >= 20 && !item.food.heal) { feed('You are not hungry.', 'warn'); return true; }
  hunger = Math.min(20, hunger + item.food.hunger);
  if (item.food.heal) health = Math.min(20, health + item.food.heal);
  stack.count--;
  if (stack.count <= 0) inv[selected] = null;
  renderHotbar(); drawStats(); sfx('eat');
  feed('You ate ' + item.name + '.', 'sys');
  return true;
}

function equipArmor(key) {
  const it = ITEMS[key];
  if (!it || !it.armor) return;
  const slot = it.armor.slot;
  const cur = armorInv[slot];
  armorInv[slot] = { key, count: 1 };
  const st = inv[selected];
  st.count--;
  if (st.count <= 0) inv[selected] = null;
  if (cur) addItem(cur.key, 1);
  syncArmor();
  renderHotbar();
  sfx('place');
}

function hasElytra() {
  const st = armorInv.chestplate;
  return !!(st && st.key === 'elytra');
}

function throwEye() {
  const st = inv[selected];
  if (!st || st.key !== 'eye_of_ender') return;
  net && net.raw({ t: 'eye' });
  sfx('pop');
  feed('The eye of ender rises and flies…', 'sys');
}

function tryEndFrame(hit) {
  const stack = inv[selected];
  if (!stack || stack.key !== 'eye_of_ender') {
    feed('This frame needs an Eye of Ender.', 'warn');
    return true;
  }
  if (blockAt(hit.x, hit.y, hit.z) === B.END_PORTAL_FRAME_EYE) {
    feed('That frame already holds an eye.', 'warn');
    return true;
  }
  let center = null;
  for (let cx = hit.x - 2; cx <= hit.x + 2 && !center; cx++) {
    for (let cz = hit.z - 2; cz <= hit.z + 2 && !center; cz++) {
      let frames = 0;
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) < 2 && Math.abs(dz) < 2) continue;
        const b = blockAt(cx + dx, hit.y, cz + dz);
        if (b === B.END_PORTAL_FRAME || b === B.END_PORTAL_FRAME_EYE) frames++;
      }
      if (frames === 16) center = { x: cx, z: cz };
    }
  }
  if (!center) { feed('That frame is not part of a complete portal ring.', 'warn'); return true; }
  world.setBlock(hit.x, hit.y, hit.z, B.END_PORTAL_FRAME_EYE);
  net && net.sendEdit(hit.x, hit.y, hit.z, B.END_PORTAL_FRAME_EYE);
  stack.count--;
  if (stack.count <= 0) inv[selected] = null;
  renderHotbar();
  sfx('place');
  spawnParticles(hit.x + 0.5, hit.y + 0.9, hit.z + 0.5, 0x7fe3c0, 12, 1.6);
  let eyes = 0;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (Math.abs(dx) < 2 && Math.abs(dz) < 2) continue;
    if (blockAt(center.x + dx, hit.y, center.z + dz) === B.END_PORTAL_FRAME_EYE) eyes++;
  }
  if (eyes === 16) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      world.setBlock(center.x + dx, hit.y, center.z + dz, B.END_PORTAL);
      net && net.sendEdit(center.x + dx, hit.y, center.z + dz, B.END_PORTAL);
    }
    feed('The end portal awakens. Step in to enter the End.', 'sys');
    toast('The End', 'The portal is open', 2600);
    sfx('kill');
  } else {
    feed('Eye placed (' + eyes + '/16).', 'sys');
  }
  return true;
}

// ---------------------------------------------------------------- stats tick
function tickStats(dt) {
  if (mode === 'creative' || mode === 'spectator') { if (hunger !== 20 || health !== 20) { hunger = 20; health = 20; drawStats(); } me.lastFall = 0; return; }
  hungerTimer += dt;
  const moving = Math.abs(me.vel.x) + Math.abs(me.vel.z) > 0.5;
  const drainEvery = moving ? 16 : 30;
  if (hungerTimer > drainEvery) {
    hungerTimer = 0;
    if (hunger > 0) { hunger = Math.max(0, hunger - 1); drawStats(); }
  }
  if (hunger <= 0) {
    starveTimer += dt;
    if (starveTimer > 4) { starveTimer = 0; damage(1, 'starve'); }
  } else starveTimer = 0;

  if (hasEffect('regeneration') && health < 20) {
    regenTimer += dt;
    if (regenTimer > 1) { regenTimer = 0; health = Math.min(20, health + 1); drawStats(); }
  } else if (hunger >= 18 && health < 20) {
    regenTimer += dt;
    if (regenTimer > 4) { regenTimer = 0; health = Math.min(20, health + 1); hunger = Math.max(0, hunger - 1); drawStats(); }
  } else regenTimer = 0;

  if (mode !== 'spectator' && me.onGround && me.lastFall > 3.5) {
    const dmg = Math.round(me.lastFall - 3);
    if (dmg > 0) { damage(dmg, 'fall'); sfx('hurt'); }
  }
  if (gliding) me.lastFall = 0;
  else if (me.onGround) me.lastFall = 0;
  else me.lastFall = Math.max(me.lastFall || 0, -me.vel.y * 0.34);
}

// ---------------------------------------------------------------- mining/highlight
let highlight = null;
function buildHighlight() {
  const geo = new THREE.BoxGeometry(1.004, 1.004, 1.004);
  const edges = new THREE.EdgesGeometry(geo);
  highlight = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 }));
  highlight.visible = false;
  scene.add(highlight);
}

// ---------------------------------------------------------------- loop
let last = performance.now();
let frameNo = 0;
function frame(now) {
  window.__frames = (window.__frames || 0) + 1;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frameNo++;

  updateChunks(now);
  updatePlayer(dt);
  updateOthers(dt, now);
  updateFloorItems(dt);
  updateMobs(dt);
  updateParticles(dt);
  tickStats(dt);
  updateSky(dt);
  updateHand(dt);

  // camera shake after explosions
  if (cameraShake > 0) {
    camera.position.x += (Math.random() - 0.5) * cameraShake * 0.4;
    camera.position.y += (Math.random() - 0.5) * cameraShake * 0.4;
  }

  const hit = currentHit();
  if (highlight) {
    if (hit) {
      highlight.visible = true;
      highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else highlight.visible = false;
  }

  // attack target highlight
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const aiming = mobs.size && pickMob(dir, camera.position);
  $('crosshair').classList.toggle('hot', !!aiming);

  if (mining && hit) {
    const id = blockAt(hit.x, hit.y, hit.z);
    const same = mineTarget && mineTarget.x === hit.x && mineTarget.y === hit.y && mineTarget.z === hit.z;
    if (!same) { mineTarget = { x: hit.x, y: hit.y, z: hit.z }; mineProgress = 0; }
    const t = breakTimeFor(id);
    if (t === Infinity) mineProgress = 0;
    else {
      mineProgress += dt / t;
      $('breakbar').style.display = 'block';
      $('breakbar').firstElementChild.style.width = Math.min(100, mineProgress * 100) + '%';
      if (mineProgress >= 1) {
        doBreak(hit.x, hit.y, hit.z);
        mineProgress = 0; mineTarget = null;
      }
    }
  } else {
    $('breakbar').style.display = 'none';
  }

  // network position
  if (net && net.connected && now - lastMoveSent > 90) {
    lastMoveSent = now;
    net.sendMove(+me.pos.x.toFixed(2), +me.pos.y.toFixed(2), +me.pos.z.toFixed(2), +me.yaw.toFixed(3), +me.pitch.toFixed(3));
  }

  renderer.clear();
  renderer.render(scene, camera);
  if (handGroup && handGroup.visible) {
    renderer.clearDepth();
    renderer.render(handScene, handCamera);
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot + debug
boot();
setTimeout(() => { if (scene) buildHighlight(); }, 50);

function handleInit(msg) {
  if (msg.dim && msg.dim !== dim) { dim = msg.dim; applyDimensionLook(); }
  if (msg.edits && msg.edits.length) {
    world.applyEdits(msg.edits);
    for (const c of world.chunks.values()) c.dirty = true;
  }
  (msg.players || []).forEach(addOther);
  if (msg.mobs) handleMobs({ list: msg.mobs });
  if (msg.time !== undefined) worldTime = msg.time;
  if (msg.weather) weather = msg.weather;
  if (msg.mode) handleGamemode({ mode: msg.mode });
  updatePlayerList();
  feed('Connected to the world. ' + (msg.players ? msg.players.length : 0) + ' other players online.', 'sys');
}

window.DC = {
  get world() { return world; }, get me() { return me; }, get inv() { return inv; },
  get others() { return others; }, get net() { return net; }, get scene() { return scene; },
  get camera() { return camera; }, get mobs() { return mobs; },
  get health() { return health; }, set health(v) { health = v; drawStats(); },
  get hunger() { return hunger; }, set hunger(v) { hunger = v; drawStats(); },
  get mode() { return mode; }, get dim() { return dim; }, get dead() { return dead; },
  get selected() { return selected; }, set selected(v) { selected = v; renderHotbar(); },
  get armor() { return armorInv; }, get creativeList() { return creativeList(); },
  _test: {
    doBreak, tryPlace, breakTimeFor, raycastVoxel, craftResult, addItem, eat, equipArmor,
    openPanel, closePanel, renderHotbar, currentHit, pickMob, swing, die, respawn, drawStats,
    openChest, renderInventory, renderCreative, craftOutputClick, hasEffect, tryEndFrame, throwEye,
    openTrades, doTrade, renderTrade, get tradeData() { return tradeData; },
    get gliding() { return gliding; }, set gliding(v) { gliding = v; }, hasElytra,
    blockAt, setBlock: (x, y, z, id) => world.setBlock(x, y, z, id),
    frameCellsAt, ignitePortal, switchDimension, tickStats, toast, setTime: (t) => { worldTime = t; },
    setWeather: (w) => { weather = w; },
    get mode() { return mode; }, get flying() { return me.flying; }, collides,
    get floorItems() { return floorItems; },
  },
};
