const SEED = 1337;
const randomHex = (n = 5) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
let worldStorage = null;
let initialized = false;
const socketClients = new Set();
const MAX_EDIT_DISTANCE = 14;

const DIMS = ['overworld', 'nether', 'end'];
// Creative and spectator players take no damage and mobs ignore them.
const invulnerable = (p) => !!p && (p.mode === 'creative' || p.mode === 'spectator');
const terrains = { overworld: null, nether: null, end: null };
const structures = { overworld: null, nether: null };
let ITEMS = {};
let BLOCK = {};
let BLOCKS = {};
const SEA = 62;
const NETHER_LAVA = 31;

// ---------------------------------------------------------------- console
let CONSOLE_KEY = null;
const consoleClients = new Set();
const logRing = [];

function logLine(text, kind = 'out') {
  logRing.push({ text, kind, at: Date.now() });
  if (logRing.length > 400) logRing.shift();
  const payload = JSON.stringify({ t: 'consoleOut', text, kind });
  for (const ws of consoleClients) { if (ws.readyState === 1) ws.send(payload); }
}

// ---------------------------------------------------------------- state
const ops = new Set();
const ADMINS = [];
let opHandedOut = false;

let worldTime = 1000;
let weather = 'clear';
let difficulty = 'normal';
let dragonDefeated = false;
let dragonId = null;

const MOB_TYPES = {
  pig:        { name: 'Pig', hp: 10, speed: 1.0, drops: [['raw_porkchop', 1, 2]], h: 1.0, w: 0.6 },
  cow:        { name: 'Cow', hp: 10, speed: 0.9, drops: [['raw_beef', 1, 2], ['leather', 0, 1]], h: 1.4, w: 0.7 },
  sheep:      { name: 'Sheep', hp: 8, speed: 1.1, drops: [['raw_mutton', 1, 2], ['white_wool', 1, 1]], h: 1.25, w: 0.6 },
  chicken:    { name: 'Chicken', hp: 4, speed: 1.0, drops: [['raw_chicken', 1, 1], ['feather', 0, 2]], h: 0.7, w: 0.35 },
  rabbit:     { name: 'Rabbit', hp: 3, speed: 1.4, drops: [['raw_rabbit', 0, 1]], h: 0.55, w: 0.3 },
  horse:      { name: 'Horse', hp: 15, speed: 1.4, drops: [['leather', 0, 2]], h: 1.7, w: 0.7 },
  villager:   { name: 'Villager', hp: 20, speed: 0.8, drops: [], h: 1.9, w: 0.4 },
  wolf:       { name: 'Wolf', hp: 8, speed: 1.5, neutral: true, damage: 2, drops: [], h: 0.9, w: 0.4 },
  cat:        { name: 'Cat', hp: 10, speed: 1.3, drops: [], h: 0.7, w: 0.3 },
  bat:        { name: 'Bat', hp: 6, speed: 1.4, drops: [], h: 0.5, w: 0.4, flying: true },
  squid:      { name: 'Squid', hp: 10, speed: 0.8, drops: [['ink_sac', 1, 3]], h: 0.8, w: 0.6, aquatic: true },
  iron_golem: { name: 'Iron Golem', hp: 100, speed: 0.9, neutral: true, damage: 7, drops: [], h: 2.7, w: 0.8 },
  // hostile overworld
  zombie:     { name: 'Zombie', hp: 20, speed: 1.55, hostile: true, damage: 3, drops: [['rotten_flesh', 1, 2]], h: 1.95, w: 0.4 },
  husk:       { name: 'Husk', hp: 20, speed: 1.5, hostile: true, damage: 3, drops: [['rotten_flesh', 1, 2]], h: 1.95, w: 0.4 },
  drowned:    { name: 'Drowned', hp: 20, speed: 1.4, hostile: true, damage: 3, drops: [['rotten_flesh', 1, 2]], h: 1.95, w: 0.4 },
  skeleton:   { name: 'Skeleton', hp: 20, speed: 1.3, hostile: true, ranged: 'arrow', damage: 2, drops: [['bone', 1, 2], ['arrow', 1, 2]], h: 1.95, w: 0.4 },
  stray:      { name: 'Stray', hp: 20, speed: 1.3, hostile: true, ranged: 'arrow', damage: 2, drops: [['bone', 1, 2]], h: 1.95, w: 0.4 },
  creeper:    { name: 'Creeper', hp: 20, speed: 1.45, hostile: true, explodes: true, drops: [['gunpowder', 1, 2]], h: 1.7, w: 0.4 },
  spider:     { name: 'Spider', hp: 16, speed: 1.7, hostile: true, damage: 2, drops: [['string', 1, 2], ['spider_eye', 0, 1]], h: 0.9, w: 1.0 },
  cave_spider:{ name: 'Cave Spider', hp: 12, speed: 1.8, hostile: true, damage: 2, drops: [['string', 1, 1]], h: 0.6, w: 0.6 },
  enderman:   { name: 'Enderman', hp: 40, speed: 1.6, neutral: true, damage: 5, drops: [['ender_pearl', 0, 1]], h: 2.9, w: 0.4 },
  slime:      { name: 'Slime', hp: 16, speed: 1.2, hostile: true, damage: 2, jumpy: true, drops: [['slime_ball', 1, 2]], h: 0.9, w: 0.7 },
  witch:      { name: 'Witch', hp: 26, speed: 1.1, hostile: true, ranged: 'potion', damage: 3, drops: [['glowstone_dust', 0, 2]], h: 1.95, w: 0.4 },
  pillager:   { name: 'Pillager', hp: 24, speed: 1.35, hostile: true, ranged: 'arrow', damage: 3, drops: [['arrow', 1, 2]], h: 1.95, w: 0.4 },
  // nether
  piglin:            { name: 'Piglin', hp: 24, speed: 1.4, neutral: true, damage: 4, drops: [['gold_nugget', 1, 3]], h: 1.95, w: 0.4 },
  zombified_piglin:  { name: 'Zombified Piglin', hp: 24, speed: 1.4, neutral: true, damage: 4, drops: [['gold_nugget', 1, 3]], h: 1.95, w: 0.4 },
  hoglin:            { name: 'Hoglin', hp: 40, speed: 1.5, hostile: true, damage: 4, drops: [['raw_porkchop', 1, 2]], h: 1.4, w: 1.0 },
  blaze:             { name: 'Blaze', hp: 20, speed: 1.0, hostile: true, ranged: 'fireball', damage: 4, flying: true, drops: [['blaze_rod', 1, 1]], h: 1.8, w: 0.5 },
  ghast:             { name: 'Ghast', hp: 12, speed: 0.9, hostile: true, ranged: 'fireball', damage: 5, flying: true, drops: [['ghast_tear', 0, 1], ['gunpowder', 1, 2]], h: 3.0, w: 1.2 },
  magma_cube:        { name: 'Magma Cube', hp: 16, speed: 1.15, hostile: true, damage: 3, jumpy: true, drops: [['magma_cream', 0, 1]], h: 0.9, w: 0.8 },
  wither_skeleton:   { name: 'Wither Skeleton', hp: 20, speed: 1.4, hostile: true, damage: 4, drops: [['bone', 0, 1], ['coal', 0, 1]], h: 2.1, w: 0.4 },
  ender_dragon:      { name: 'Ender Dragon', hp: 200, speed: 2.0, hostile: true, damage: 6, flying: true, boss: true, drops: [], h: 8, w: 6 },
  enderman:          { name: 'Enderman', hp: 40, speed: 1.6, neutral: true, damage: 5, drops: [['ender_pearl', 0, 1]], h: 2.9, w: 0.4 },
  strider:           { name: 'Strider', hp: 20, speed: 1.0, drops: [['string', 0, 1]], h: 1.1, w: 0.7, lava: true },
};

const PASSIVE = ['pig', 'cow', 'sheep', 'chicken', 'rabbit', 'horse', 'cat', 'bat', 'squid'];
const NIGHT_MOBS = ['zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'slime', 'witch'];
const NETHER_MOBS = ['piglin', 'zombified_piglin', 'magma_cube', 'blaze', 'ghast', 'hoglin', 'wither_skeleton', 'strider'];
const MAX_MOBS = 26;
const siteCache = new Map();
const groundCache = new Map();

const mobs = new Map();
let mobSeq = 0;
const projectiles = new Map();
let projSeq = 0;

// ---------------------------------------------------------------- mobs
function spawnMob(type, x, z, dim = 'overworld', yOverride) {
  const def = MOB_TYPES[type];
  const tr = terrains[dim];
  if (!def || !tr) return null;
  const gx = Math.floor(x), gz = Math.floor(z);
  const h = tr.heightAt(gx, gz);
  if (dim === 'overworld' && def.aquatic && h > SEA - 4) return null;
  if (dim === 'overworld' && !def.aquatic && h <= SEA + 1) return null;
  if (dim === 'end' && h < 0 && !def.flying) return null;
  const floorY = dim === 'overworld' && !def.aquatic ? surfaceY('overworld', x, z) : h;
  if (dim === 'nether' && !def.flying && (h <= NETHER_LAVA + 1 || h > 78)) return null;
  const id = 'm' + (++mobSeq);
  const mob = {
    id, type, dim, x, y: yOverride !== undefined ? yOverride : (def.flying ? (h < 0 ? 78 : h + 9) : floorY), z,
    yaw: Math.random() * Math.PI * 2, hp: def.hp, maxHp: def.hp,
    wander: 0, atk: 0, dir: null, fuse: 0, angry: false, hop: 0,
  };
  mobs.set(id, mob);
  return mob;
}

function ensureDragon() {
  if (dragonDefeated) return;
  for (const m of mobs.values()) if (m.type === 'ender_dragon') return;
  const m = spawnMob('ender_dragon', 0, 0, 'end', 80);
  if (m) {
    dragonId = m.id;
    m.mode = 'circle';
    m.orbit = 0;
    broadcastTo('end', { t: 'chat', name: '·', msg: 'The Ender Dragon circles above the island.' });
  }
}

function tickDragon(m, dt) {
  const near = nearestPlayer(m.x, m.z, 100, 'end');
  m.atk = (m.atk || 0) - dt;
  m.hitCool = (m.hitCool || 0) - dt;
  if (!near) {
    m.orbit = (m.orbit || 0) + dt * 0.25;
    const tx = Math.cos(m.orbit) * 26, tz = Math.sin(m.orbit) * 26;
    m.x += (tx - m.x) * Math.min(1, dt * 0.8);
    m.z += (tz - m.z) * Math.min(1, dt * 0.8);
    m.y += ((80 + Math.sin(m.orbit * 2) * 3) - m.y) * Math.min(1, dt * 0.8);
    m.yaw = Math.atan2(tz - m.z, tx - m.x);
    return;
  }
  const p = near.player;
  const d = Math.hypot(p.x - m.x, p.z - m.z);
  if (m.mode !== 'swoop' && m.atk <= 0) { m.mode = 'swoop'; m.timer = 0; m.atk = 9; }
  if (m.mode === 'swoop') {
    m.timer = (m.timer || 0) + dt;
    const dx = p.x - m.x, dy = (p.y + 1) - m.y, dz = p.z - m.z;
    const dd = Math.hypot(dx, dy, dz) || 1;
    const speed = 20;
    m.x += (dx / dd) * speed * dt;
    m.y += (dy / dd) * speed * dt;
    m.z += (dz / dd) * speed * dt;
    m.yaw = Math.atan2(dz, dx);
    if (dd < 4.5 && m.hitCool <= 0) {
      m.hitCool = 2.2;
      hurtPlayer(p, Math.round(4 * damageScale()), 'ender_dragon', m.x, m.z);
    }
    if (m.timer > 4 || dd < 2) { m.mode = 'circle'; m.atk = 3; }
  } else {
    m.orbit = (m.orbit || 0) + dt * 0.3;
    const tx = Math.cos(m.orbit) * 30, tz = Math.sin(m.orbit) * 30;
    m.x += (tx - m.x) * Math.min(1, dt * 1.1);
    m.z += (tz - m.z) * Math.min(1, dt * 1.1);
    m.y += ((78 + Math.sin(m.orbit * 2) * 2) - m.y) * Math.min(1, dt * 1.1);
    m.yaw = Math.atan2(tz - m.z, tx - m.x);
  }
  if (d > 70) m.mode = 'circle';
}

function buildExitPortal() {
  const y = Math.max(50, terrains.end.heightAt(0, 0) + 1);
  const batch = [];
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    batch.push([dx, y - 1, dz, BLOCK.BEDROCK]);
    if (Math.abs(dx) === 2 || Math.abs(dz) === 2) batch.push([dx, y, dz, BLOCK.END_PORTAL_FRAME]);
  }
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) batch.push([dx, y, dz, BLOCK.END_PORTAL]);
  applyBatch('end', batch);
}

function nearestPlayer(x, z, maxDist, dim) {
  let best = null, bestD = maxDist;
  for (const p of players.values()) {
    if (!p.joined || p.dim !== dim || invulnerable(p)) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best ? { player: best, dist: bestD } : null;
}

function mobSnapshot(dim) {
  const out = [];
  for (const m of mobs.values()) {
    if (dim && m.dim !== dim) continue;
    out.push([m.id, m.type, +m.x.toFixed(2), +m.y.toFixed(2), +m.z.toFixed(2), +m.yaw.toFixed(2), m.hp]);
  }
  return out;
}

// The real walking surface: terrain, raised to sea level, and flattened
// under villages (the server does not generate blocks, but it knows the sites).
function surfaceY(dim, x, z) {
  const tr = terrains[dim];
  if (!tr) return 64;
  if (dim === 'nether') return Math.max(NETHER_LAVA + 1, tr.heightAt(Math.floor(x), Math.floor(z)));
  if (dim === 'end') { const h = tr.heightAt(Math.floor(x), Math.floor(z)); return h < 0 ? 0 : h; }
  const cell = Math.floor(x / 32) + ',' + Math.floor(z / 32);
  let c = groundCache.get(cell);
  if (!c || Date.now() - c.at > 15000) {
    c = { at: Date.now(), sites: structures.overworld ? structures.overworld.sitesNear(x, z, 40) : [] };
    groundCache.set(cell, c);
    if (groundCache.size > 400) groundCache.delete(groundCache.keys().next().value);
  }
  for (const s of c.sites) {
    if (s.kind === 'village' && Math.abs(x - s.x) <= 21 && Math.abs(z - s.z) <= 21) return s.y;
  }
  return Math.max(tr.heightAt(Math.floor(x), Math.floor(z)), SEA + 1);
}

function groundFor(m) {
  const def = MOB_TYPES[m.type];
  if (m.dim === 'nether') {
    const tr = terrains[m.dim];
    const h = tr.heightAt(Math.floor(m.x), Math.floor(m.z));
    if (def.flying) return Math.min(tr.ceilingAt(Math.floor(m.x), Math.floor(m.z)) - 5, h + 8);
    return Math.max(NETHER_LAVA + 1, h);
  }
  if (m.dim === 'end') {
    const h = terrains.end.heightAt(Math.floor(m.x), Math.floor(m.z));
    return h < 0 ? -20 : h;
  }
  if (def.aquatic) return Math.min(SEA - 6, terrains.overworld.heightAt(Math.floor(m.x), Math.floor(m.z)));
  return surfaceY('overworld', m.x, m.z);
}

function explode(x, y, z, dim, power, source) {
  broadcastTo(dim, { t: 'boom', x, y, z, power });
  const radius = Math.ceil(power);
  const batch = [];
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (Math.hypot(dx, dy, dz) > power) continue;
        const x2 = Math.round(x) + dx, y2 = Math.round(y) + dy, z2 = Math.round(z) + dz;
        if (y2 < 1 || y2 > 120) continue;
        const k = editKey(dim, x2, y2, z2);
        const cur = edits.get(k);
        // only remove blocks players placed (we don't keep generated terrain)
        if (cur !== undefined && cur !== 0 && cur !== BLOCK.BEDROCK && cur !== BLOCK.OBSIDIAN) batch.push([x2, y2, z2, 0]);
      }
    }
  }
  if (batch.length) applyBatch(dim, batch);
  for (const p of players.values()) {
    if (!p.joined || p.dim !== dim) continue;
    const d = Math.hypot(p.x - x, p.y - y, p.z - z);
    if (d < power * 2.2 && !invulnerable(p)) {
      const amount = Math.round(Math.max(0, (1 - d / (power * 2.2)) * 18) * damageScale());
      if (amount > 0) hurtPlayer(p, amount, 'explosion', x, z);
    }
  }
}

function spawnProjectile(mob, target, kind) {
  const def = MOB_TYPES[mob.type];
  const dx = target.x - mob.x, dy = (target.y + 1.2) - (mob.y + 1.4), dz = target.z - mob.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  const speed = kind === 'fireball' ? 11 : 24;
  const id = 'p' + (++projSeq);
  const p = {
    id, kind, dim: mob.dim, x: mob.x, y: mob.y + 1.4, z: mob.z,
    vx: dx / d * speed, vy: dy / d * speed + 1.5, vz: dz / d * speed,
    life: 4, from: mob.type, damage: def.damage || 2,
  };
  projectiles.set(id, p);
  return p;
}

function projSnapshot(dim) {
  const out = [];
  for (const p of projectiles.values()) if (p.dim === dim) out.push([p.id, p.kind, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]);
  return out;
}

function tickProjectiles(dt) {
  for (const p of [...projectiles.values()]) {
    p.life -= dt;
    if (p.life <= 0) { projectiles.delete(p.id); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 9 * dt;
    const tr = terrains[p.dim];
    const ground = tr ? tr.heightAt(Math.floor(p.x), Math.floor(p.z)) : 0;
    if (p.y < ground || p.y < 1 || p.y > 126) { projectiles.delete(p.id); continue; }
    for (const pl of players.values()) {
      if (!pl.joined || pl.dim !== p.dim || invulnerable(pl)) continue;
      const d = Math.hypot(pl.x - p.x, (pl.y + 1) - p.y, pl.z - p.z);
      if (d < 1.1) {
        hurtPlayer(pl, Math.round(p.damage * damageScale()), p.from, p.x, p.z);
        projectiles.delete(p.id);
        break;
      }
    }
  }
}

function damageScale() {
  return difficulty === 'peaceful' ? 0 : difficulty === 'easy' ? 0.6 : difficulty === 'hard' ? 1.5 : 1;
}

function hurtPlayer(player, amount, from, sx, sz) {
  if (!player || !player.joined || invulnerable(player)) return;
  let dmg = amount;
  if (amount > 1) {
    const defense = Math.max(0, Math.min(20, Number(player.defense) || 0));
    dmg = Math.max(1, Math.round(amount * (1 - Math.min(0.8, defense * 0.04))));
  }
  const kx = sx !== undefined ? Math.sign(player.x - sx) * Math.min(6, 2 + dmg * 0.4) : 0;
  const kz = sz !== undefined ? Math.sign(player.z - sz) * Math.min(6, 2 + dmg * 0.4) : 0;
  send(player.ws, { t: 'hurt', amount: dmg, from, kx, kz });
}

function tickMobs(dt) {
  const isNight = worldTime > 12800 && worldTime < 23000;
  for (const m of [...mobs.values()]) {
    const def = MOB_TYPES[m.type];
    const tr = terrains[m.dim];
    if (!def || !tr) { mobs.delete(m.id); continue; }
    if (m.type === 'ender_dragon') { tickDragon(m, dt); continue; }
    const near = nearestPlayer(m.x, m.z, 96, m.dim);
    if (!near) { if (Math.random() < 0.03) mobs.delete(m.id); continue; }

    const hostile = def.hostile || (def.neutral && m.angry);
    const detect = def.flying ? 46 : (isNight ? 30 : 18);
    const target = hostile ? nearestPlayer(m.x, m.z, detect, m.dim) : null;

    if (target) {
      const dx = target.player.x - m.x, dz = target.player.z - m.z;
      const d = Math.hypot(dx, dz) || 1;
      m.yaw = Math.atan2(dz, dx);
      const keep = def.ranged ? 8 : def.explodes ? 1.2 : def.flying ? 6 : 1.2;
      if (d > keep) {
        const step = def.speed * dt * (def.jumpy ? 0.35 : 1);
        const nx = m.x + (dx / d) * step, nz = m.z + (dz / d) * step;
        const nh = tr.heightAt(Math.floor(nx), Math.floor(nz));
        const oh = tr.heightAt(Math.floor(m.x), Math.floor(m.z));
        const ok = m.dim === 'nether'
          ? (nh > NETHER_LAVA + 1 && nh < 78 && Math.abs(nh - oh) <= 2)
          : m.dim === 'end'
            ? (nh >= 0 && Math.abs(nh - oh) <= 2)
            : (nh > SEA + 1 && Math.abs(nh - oh) <= 2);
        if (ok || def.flying) { m.x = nx; m.z = nz; }
      }

      if (def.explodes) {
        if (d < 2.6) {
          m.fuse += dt;
          if (m.fuse > 1.4) {
            explode(m.x, m.y + 0.5, m.z, m.dim, 3.2, m);
            mobs.delete(m.id);
            continue;
          }
        } else m.fuse = Math.max(0, m.fuse - dt);
      }

      m.atk -= dt;
      if (def.ranged && d < 26 && m.atk <= 0 && (!def.flying || true)) {
        m.atk = def.ranged === 'fireball' ? 2.4 : 1.8;
        spawnProjectile(m, target.player, def.ranged);
      } else if (!def.ranged && d <= (def.flying ? 3.4 : 2.1) && m.atk <= 0) {
        m.atk = def.jumpy ? 1.6 : 1.2;
        if (!invulnerable(target.player)) {
          hurtPlayer(target.player, Math.round((def.damage || 2) * damageScale()), m.type, m.x, m.z);
        }
      }
    } else {
      // wander
      m.wander -= dt;
      if (m.wander <= 0) {
        m.wander = 2 + Math.random() * 5;
        m.dir = Math.random() < 0.35 ? null : Math.random() * Math.PI * 2;
      }
      if (m.dir != null) {
        const step = def.speed * dt * 0.5;
        const nx = m.x + Math.cos(m.dir) * step;
        const nz = m.z + Math.sin(m.dir) * step;
        const nh = tr.heightAt(Math.floor(nx), Math.floor(nz));
        const oh = tr.heightAt(Math.floor(m.x), Math.floor(m.z));
        const ok = m.dim === 'nether'
          ? (nh > NETHER_LAVA + 1 && nh < 78 && Math.abs(nh - oh) <= 2)
          : m.dim === 'end'
            ? (nh >= 0 && Math.abs(nh - oh) <= 2)
            : (nh > SEA + 1 && Math.abs(nh - oh) <= 2);
        if (ok || def.flying) { m.x = nx; m.z = nz; m.yaw = m.dir; }
        else m.dir = m.dir + Math.PI * 0.7;
      }
    }

    // vertical
    const want = groundFor(m);
    if (def.jumpy && target) {
      m.hop += dt;
      m.y += Math.max(0, Math.sin(m.hop * 6)) * dt * 2.6;
    }
    m.y += (want - m.y) * Math.min(1, dt * (def.flying ? 1.3 : 7));

    if (near.dist > 90 && Math.random() < 0.04) mobs.delete(m.id);
  }
}

function keepMobsStocked() {
  if (mobs.size >= MAX_MOBS) return;
  const list = [...players.values()].filter((p) => p.joined);
  if (!list.length) return;
  const p = list[Math.floor(Math.random() * list.length)];
  if (!terrains[p.dim]) return;
  const angle = Math.random() * Math.PI * 2;
  const dist = 26 + Math.random() * 24;
  const x = p.x + Math.cos(angle) * dist;
  const z = p.z + Math.sin(angle) * dist;
  for (const q of list) if (q.dim === p.dim && Math.hypot(q.x - x, q.z - z) < 12) return;

  if (p.dim === 'end') {
    spawnMob('enderman', x, z, 'end');
    return;
  }
  if (p.dim === 'nether') {
    const forts = structures.nether ? structures.nether.sitesNear(p.x, p.z, 120) : [];
    if (forts.length && Math.random() < 0.55) {
      const site = forts[Math.floor(Math.random() * forts.length)];
      spawnMob(Math.random() < 0.6 ? 'blaze' : 'wither_skeleton', site.x + (Math.random() - 0.5) * 16, site.z + (Math.random() - 0.5) * 16, 'nether');
      return;
    }
    const type = NETHER_MOBS[Math.floor(Math.random() * NETHER_MOBS.length)];
    spawnMob(type, x, z, 'nether');
    return;
  }

  // structures give villages and outposts their residents (cached per 64-block cell)
  const cell = Math.floor(p.x / 64) + ',' + Math.floor(p.z / 64);
  let sites = siteCache.get(cell);
  if (!sites || Date.now() - sites.at > 12000) {
    const list = structures.overworld ? structures.overworld.sitesNear(p.x, p.z, 110) : [];
    sites = { at: Date.now(), list };
    siteCache.set(cell, sites);
    if (siteCache.size > 200) siteCache.delete(siteCache.keys().next().value);
  }
  sites = sites.list;
  for (const s of sites) {
    if ((s.kind === 'village' || s.kind === 'city') && Math.random() < 0.5) {
      const vx = s.x + (Math.random() - 0.5) * 24, vz = s.z + (Math.random() - 0.5) * 24;
      spawnMob(Math.random() < 0.12 ? 'iron_golem' : 'villager', vx, vz, 'overworld');
      return;
    }
    if (s.kind === 'outpost' && Math.random() < 0.35) {
      spawnMob('pillager', s.x + (Math.random() - 0.5) * 8, s.z + (Math.random() - 0.5) * 8, 'overworld');
      return;
    }
  }

  if (difficulty === 'peaceful') { spawnMob(PASSIVE[Math.floor(Math.random() * PASSIVE.length)], x, z); return; }
  const isNight = worldTime > 12800 && worldTime < 23000;
  const hostileChance = isNight ? 0.62 : 0.22;
  if (Math.random() < hostileChance) {
    const type = NIGHT_MOBS[Math.floor(Math.random() * NIGHT_MOBS.length)];
    spawnMob(type, x, z);
  } else {
    const type = PASSIVE[Math.floor(Math.random() * PASSIVE.length)];
    spawnMob(type, x, z);
  }
}

// ---------------------------------------------------------------- trading
const PROFESSIONS = {
  Farmer:      { name: 'Farmer',      offers: [['wheat', 18, 'emerald', 1], ['emerald', 1, 'bread', 6], ['carrot', 14, 'emerald', 1], ['potato', 12, 'emerald', 1]] },
  Butcher:     { name: 'Butcher',     offers: [['raw_beef', 8, 'emerald', 1], ['emerald', 1, 'cooked_porkchop', 4], ['raw_mutton', 10, 'emerald', 1]] },
  Librarian:   { name: 'Librarian',   offers: [['paper', 20, 'emerald', 1], ['emerald', 3, 'bookshelf', 1], ['emerald', 2, 'book', 2]] },
  Cleric:      { name: 'Cleric',      offers: [['rotten_flesh', 24, 'emerald', 1], ['emerald', 2, 'ender_pearl', 1], ['emerald', 1, 'glowstone_dust', 4]] },
  Weaponsmith: { name: 'Weaponsmith', offers: [['coal', 14, 'emerald', 1], ['emerald', 3, 'iron_sword', 1], ['emerald', 5, 'iron_chestplate', 1]] },
  Toolsmith:   { name: 'Toolsmith',   offers: [['iron_ingot', 3, 'emerald', 1], ['emerald', 3, 'iron_pickaxe', 1], ['emerald', 4, 'iron_axe', 1]] },
  Fletcher:    { name: 'Fletcher',    offers: [['stick', 28, 'emerald', 1], ['emerald', 2, 'arrow', 16], ['emerald', 1, 'bow', 1]] },
  Mason:       { name: 'Mason',       offers: [['clay_ball', 10, 'emerald', 1], ['emerald', 1, 'bricks', 4], ['emerald', 2, 'stone_bricks', 8]] },
  Leatherworker:{ name: 'Leatherworker', offers: [['leather', 6, 'emerald', 1], ['emerald', 3, 'leather_chestplate', 1], ['emerald', 2, 'leather_boots', 1]] },
  Cartographer:{ name: 'Cartographer', offers: [['paper', 16, 'emerald', 1], ['emerald', 1, 'oak_planks', 8], ['emerald', 2, 'book', 3]] },
};
const PROFESSION_KEYS = Object.keys(PROFESSIONS);

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function offersFor(mob) {
  const prof = PROFESSIONS[PROFESSION_KEYS[hashStr(mob.id + ':' + mob.type) % PROFESSION_KEYS.length]];
  return { name: prof.name, offers: prof.offers.filter((o) => ITEMS[o[0]] && ITEMS[o[2]]).slice(0, 4) };
}

// ---------------------------------------------------------------- dropped items
const drops = new Map();
let dropSeq = 0;

function spawnDrop(dim, key, count, x, y, z, vx = 0, vy = 3.2, vz = 0) {
  if (!ITEMS[key]) return null;
  const id = 'i' + (++dropSeq);
  const d = { id, dim, key, count: Math.max(1, Math.min(64, count | 0)), x, y, z, vx, vy, vz, age: 0 };
  drops.set(id, d);
  return d;
}

function dropSnapshot(dim) {
  const out = [];
  for (const d of drops.values()) {
    if (d.dim !== dim) continue;
    out.push([d.id, d.key, d.count, +d.x.toFixed(2), +d.y.toFixed(2), +d.z.toFixed(2)]);
  }
  return out;
}

function tickDrops(dt) {
  for (const d of [...drops.values()]) {
    d.age += dt;
    if (d.age > 300) { drops.delete(d.id); continue; }
    d.vy -= 20 * dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    const tr = terrains[d.dim];
    const th = tr ? tr.heightAt(Math.floor(d.x), Math.floor(d.z)) : 0;
    if (th < 0) {
      if (d.y < -6) drops.delete(d.id);
      continue;
    }
    const floorY = th + 1.05;
    if (d.y <= floorY) {
      d.y = floorY;
      d.vy = 0;
      d.vx *= 0.55; d.vz *= 0.55;
      if (Math.abs(d.vx) < 0.05) d.vx = 0;
      if (Math.abs(d.vz) < 0.05) d.vz = 0;
    }
    if (d.age < 0.4) continue;
    for (const p of players.values()) {
      if (!p.joined || p.dim !== d.dim) continue;
      const dx = p.x - d.x, dy = (p.y + 0.8) - d.y, dz = p.z - d.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 2.8) continue;
      if (dist < 1.2) {
        send(p.ws, { t: 'give', item: d.key, count: d.count });
        drops.delete(d.id);
        break;
      }
      // magnet: items drift toward a nearby player like in Minecraft
      const pull = Math.min(1, 6 * dt);
      d.x += dx * pull; d.y += dy * pull; d.z += dz * pull;
    }
  }
}

// ---------------------------------------------------------------- end gateways
let gatewayCache = null;
function endGateways() {
  if (!gatewayCache) gatewayCache = terrains.end && terrains.end.gateways ? terrains.end.gateways() : [];
  return gatewayCache;
}

// Walking into a gateway block teleports you to its partner: the main-island
// ring leads out to an outer island, the island gateway leads back.
function tickGateways() {
  const gws = endGateways();
  if (!gws.length) return;
  const now = Date.now();
  for (const p of players.values()) {
    if (!p.joined || p.dim !== 'end') continue;
    if (now - (p.gwAt || 0) < 1500) continue;
    for (const g of gws) {
      const nearMain = Math.hypot(p.x - (g.x + 0.5), p.z - (g.z + 0.5)) < 1.7 && Math.abs(p.y - g.y) < 3;
      const nearOut = Math.hypot(p.x - (g.rx + 0.5), p.z - (g.rz + 0.5)) < 1.7 && Math.abs(p.y - g.ry) < 3;
      if (!nearMain && !nearOut) continue;
      p.gwAt = now;
      p.x = nearMain ? g.tx : g.bx;
      p.y = nearMain ? g.ty : g.by;
      p.z = nearMain ? g.tz : g.bz;
      p.vy = 0;
      send(p.ws, { t: 'teleport', x: p.x, y: p.y, z: p.z });
      broadcastTo('end', { t: 'chat', name: '·', msg: nearMain ? 'The gateway hurls you across the void to an outer island.' : 'The gateway pulls you back to the central island.' });
      logLine(p.name + ' used an end gateway', 'sys');
      break;
    }
  }
}

// ---------------------------------------------------------------- save / edits
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

const edits = new Map();
let editsDirty = false;
const chests = new Map();

const editKey = (dim, x, y, z) => dim + ':' + x + ',' + y + ',' + z;

async function loadEdits() {
  try {
    const raw = await worldStorage.get('world');
    if (!raw) return;
    if (raw.seed !== undefined && raw.seed !== SEED) return;
    const add = (dim, list) => {
      for (const [x, y, z, id] of list || []) edits.set(editKey(dim, x, y, z), id);
    };
    if (raw.worlds) { add('overworld', raw.worlds.overworld); add('nether', raw.worlds.nether); }
    else if (Array.isArray(raw.edits)) add('overworld', raw.edits);
    if (Array.isArray(raw.ops)) for (const n of raw.ops) ops.add(n);
    if (raw.consoleKey) CONSOLE_KEY = raw.consoleKey;
    if (raw.time !== undefined) worldTime = raw.time;
    if (raw.chests) {
      for (const [k, items] of raw.chests) chests.set(k, items);
    }
    if (raw.gamerules) Object.assign(gamerules, raw.gamerules);
    if (raw.dragonDefeated) dragonDefeated = true;
    console.log(`[world] loaded ${edits.size} edits, ${chests.size} chests`);
  } catch { /* first run */ }
}

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!editsDirty) return;
    editsDirty = false;
    const worlds = { overworld: [], nether: [] };
    for (const [k, id] of edits) {
      const i = k.indexOf(':');
      const dim = k.slice(0, i);
      const [x, y, z] = k.slice(i + 1).split(',').map(Number);
      (worlds[dim] || (worlds[dim] = [])).push([x, y, z, id]);
    }
    try {
      worldStorage.put('world', {
        seed: SEED, worlds, ops: [...ops], consoleKey: CONSOLE_KEY,
        time: Math.round(worldTime), chests: [...chests.entries()], gamerules, dragonDefeated,
      }).then(() => console.log(`[world] saved ${edits.size} edits`)).catch(e => console.error('[world] save failed', e.message));
    } catch (e) { console.error('[world] save failed', e.message); }
  }, 2500);
}

const gamerules = { keepInventory: true, mobGriefing: true, doDaylightCycle: true, doWeatherCycle: false };

// ---------------------------------------------------------------- commands
function allItems() { return Object.keys(ITEMS); }

function findByPrefix(list, word) {
  const w = String(word || '').toLowerCase().replace(/^minecraft:/, '');
  const exact = list.find((k) => k === w);
  if (exact) return exact;
  const hits = list.filter((k) => k.startsWith(w));
  return hits.length === 1 ? hits[0] : null;
}

function playerByName(name) {
  const n = String(name || '').toLowerCase();
  for (const p of players.values()) if (p.joined && p.name.toLowerCase() === n) return p;
  return null;
}

function resolveTargets(player, arg) {
  if (!arg) return [player];
  if (arg === '@s') return [player];
  if (arg === '@p') {
    let best = player, bestD = Infinity;
    for (const p of players.values()) {
      if (!p.joined || p.dim !== player.dim) continue;
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return [best];
  }
  if (arg === '@a') return [...players.values()].filter((p) => p.joined);
  if (arg === '@r') {
    const list = [...players.values()].filter((p) => p.joined);
    return list.length ? [list[Math.floor(Math.random() * list.length)]] : [player];
  }
  const named = playerByName(arg);
  return named ? [named] : [];
}

function parseCoords(a, player) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const s = a[i];
    if (s === undefined) return null;
    const base = [player.x, player.y, player.z][i];
    if (s.startsWith('~')) {
      const rel = s.slice(1);
      out.push(base + (rel === '' ? 0 : Number(rel) || 0));
    } else {
      const n = Number(s);
      if (!Number.isFinite(n)) return null;
      out.push(n);
    }
  }
  return out;
}

// A command typed in the console: run it as the server itself (full permissions).
function runConsoleLine(line) {
  const out = [];
  const fake = {
    id: 'console', name: 'CONSOLE', op: true, mode: 'survival', dim: 'overworld', x: 0, y: 80, z: 0, defense: 0,
    ws: { readyState: 1, send: (raw) => {
      try { const m = JSON.parse(raw); if (m.t === 'sys') out.push(m.text); } catch { /* ignore */ }
    } },
  };
  try { runCommand(fake, line.startsWith('/') ? line : '/' + line); }
  catch (e) { out.push('error: ' + e.message); }
  return out.length ? out : ['(done)'];
}

function runCommand(player, line) {
  const parts = line.slice(1).trim().split(/\s+/);
  const cmd = (parts[0] || '').toLowerCase();
  const a = parts.slice(1);
  const reply = (text) => send(player.ws, { t: 'sys', text });
  const needOp = () => {
    if (player.op) return true;
    reply('You do not have permission to use that command (operators only).');
    return false;
  };

  switch (cmd) {
    case 'help':
      reply('Commands: /gamemode /give /tp /announce /setblock /fill /summon /kill /clear /heal /feed /fly /spawn /time /weather /difficulty /gamerule /effect /title /playsound /dimension /locate /seed /list /say /tell /me /op /deop /kick /butcher /whereami /tps /save');
      reply('End: fill a stronghold frame with Eyes of Ender (right-click the frame) to open the portal. /locate stronghold shows the nearest one.');
      reply('Selectors: @s self, @p nearest, @a everyone, @r random. Coordinates accept ~relative values.');
      break;

    case 'gamemode': {
      const want = (a[0] || '').toLowerCase();
      const mode = want.startsWith('sp') || want.startsWith('spect') || want === '3' ? 'spectator'
        : want.startsWith('c') || want === '1' ? 'creative'
        : want.startsWith('s') || want === '0' ? 'survival' : null;
      if (!mode) return reply('Usage: /gamemode <survival|creative|spectator> [player]');
      const targets = resolveTargets(player, a[1]);
      if (!targets.length) return reply('No player called ' + a[1]);
      if ((targets[0] !== player || mode === 'creative') && !needOp()) return;
      for (const t of targets) {
        const wasHidden = t.mode === 'spectator';
        t.mode = mode;
        t.defense = mode === 'creative' || mode === 'spectator' ? 0 : t.defense;
        send(t.ws, { t: 'gamemode', mode });
        if (mode === 'spectator') broadcastTo(t.dim, { t: 'leave', id: t.id }, t.ws);
        else if (wasHidden) broadcastTo(t.dim, { t: 'join', id: t.id, name: t.name, x: t.x, y: t.y, z: t.z, yaw: t.yaw }, t.ws);
        broadcast({ t: 'chat', name: '·', msg: t.name + ' is now in ' + mode + ' mode' });
      }
      break;
    }

    case 'give': {
      if (!needOp()) return;
      const item = findByPrefix(allItems(), a[0]);
      if (!item) return reply('Unknown item "' + (a[0] || '') + '". Example: /give diamond 16');
      const count = Math.max(1, Math.min(64, parseInt(a[1], 10) || 1));
      const targets = resolveTargets(player, a[2]);
      if (!targets.length) return reply('No player called ' + a[2]);
      for (const t of targets) {
        send(t.ws, { t: 'give', item, count });
        if (t !== player) reply('Gave ' + count + ' ' + item + ' to ' + t.name + '.');
      }
      break;
    }

    case 'tp':
    case 'teleport': {
      let x, y, z;
      if (a.length >= 3) [x, y, z] = parseCoords(a, player) || [];
      else if (a.length >= 1) {
        if (!needOp()) return;
        const t = playerByName(a[0]);
        if (!t) return reply('No player called ' + a[0]);
        x = t.x; y = t.y; z = t.z;
      }
      if (![x, y, z].every(Number.isFinite)) return reply('Usage: /tp <x> <y> <z> or /tp <player>');
      send(player.ws, { t: 'teleport', x, y, z });
      reply('Teleported to ' + Math.round(x) + ' ' + Math.round(y) + ' ' + Math.round(z) + '.');
      break;
    }

    case 'setblock': {
      if (!needOp()) return;
      const c = parseCoords(a, player);
      const id = BLOCK[String(a[3] || '').toUpperCase().replace(/[^A-Z0-9]/g, '_')];
      if (!c || id === undefined) return reply('Usage: /setblock <x> <y> <z> <block>');
      const [x, y, z] = c.map(Math.floor);
      if (y < 0 || y > 127) return reply('Y must be 0-127.');
      edits.set(editKey(player.dim, x, y, z), id);
      editsDirty = true; scheduleSave();
      broadcastTo(player.dim, { t: 'edit', x, y, z, id, by: player.id });
      reply('Block set.');
      break;
    }

    case 'fill': {
      if (!needOp()) return;
      if (a.length < 7) return reply('Usage: /fill <x1> <y1> <z1> <x2> <y2> <z2> <block>');
      const c1 = parseCoords(a.slice(0, 3), player), c2 = parseCoords(a.slice(3, 6), player);
      const id = BLOCK[String(a[6] || '').toUpperCase().replace(/[^A-Z0-9]/g, '_')];
      if (!c1 || !c2 || id === undefined) return reply('Usage: /fill <x1> <y1> <z1> <x2> <y2> <z2> <block>');
      const [x1, y1, z1] = c1.map(Math.floor), [x2, y2, z2] = c2.map(Math.floor);
      const vol = (Math.abs(x2 - x1) + 1) * (Math.abs(y2 - y1) + 1) * (Math.abs(z2 - z1) + 1);
      if (vol > 32768) return reply('Too many blocks (max 32768).');
      const batch = [];
      for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++)
        for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++)
          for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) {
            if (y < 0 || y > 127) continue;
            batch.push([x, y, z, id]);
          }
      applyBatch(player.dim, batch);
      reply('Filled ' + batch.length + ' blocks.');
      break;
    }

    case 'summon': {
      if (!needOp()) return;
      const type = String(a[0] || '').toLowerCase();
      if (!MOB_TYPES[type]) return reply('Unknown mob. Try: ' + Object.keys(MOB_TYPES).slice(0, 12).join(', '));
      const c = parseCoords(a.slice(1), player) || [player.x, player.y, player.z];
      const m = spawnMob(type, c[0], c[2], player.dim, c[1]);
      if (!m) return reply('Cannot spawn that here.');
      const t = m;
      t.x = c[0]; t.y = c[1]; t.z = c[2];
      broadcastTo(player.dim, { t: 'mobs', list: mobSnapshot(player.dim) });
      reply('Summoned ' + MOB_TYPES[type].name + '.');
      break;
    }

    case 'kill': {
      const targets = resolveTargets(player, a[0]);
      if (!targets.length) return reply('No player called ' + a[0]);
      if (targets.some((t) => t !== player) && !needOp()) return;
      for (const t of targets) send(t.ws, { t: 'die', cause: 'command' });
      reply(targets.length === 1 ? 'Killed ' + targets[0].name + '.' : 'Killed ' + targets.length + ' players.');
      break;
    }

    case 'clear': {
      if (a[0] && !needOp()) return;
      const targets = resolveTargets(player, a[0]);
      if (!targets.length) return reply('No player called ' + a[0]);
      for (const t of targets) send(t.ws, { t: 'clear' });
      reply('Cleared ' + (targets.length === 1 ? targets[0].name + "'s" : targets.length + ' inventories.'));
      break;
    }

    case 'heal':
    case 'feed': {
      const targets = resolveTargets(player, a[0]);
      if (!targets.length) return reply('No player called ' + a[0]);
      if (targets.some((t) => t !== player) && !needOp()) return;
      for (const t of targets) send(t.ws, { t: 'heal' });
      reply('Healed ' + (targets.length === 1 ? targets[0].name : targets.length + ' players') + '.');
      break;
    }

    case 'list': {
      const names = [...players.values()].filter((p) => p.joined)
        .map((p) => p.name + ' (' + p.mode + ', ' + p.dim + (p.op ? ', op' : '') + ')');
      reply(names.length + ' online: ' + (names.join(', ') || 'nobody'));
      break;
    }

    case 'say': {
      const text = a.join(' ').slice(0, 200);
      if (!text) return reply('Usage: /say <message>');
      broadcast({ t: 'chat', name: 'Server', msg: text });
      logLine('[say] ' + text, 'sys');
      break;
    }

    case 'tell':
    case 'msg':
    case 'w': {
      const t = playerByName(a[0]);
      const text = a.slice(1).join(' ').slice(0, 160);
      if (!t || !text) return reply('Usage: /tell <player> <message>');
      send(t.ws, { t: 'chat', name: player.name + ' → you', msg: text });
      reply('To ' + t.name + ': ' + text);
      break;
    }

    case 'me':
      broadcast({ t: 'chat', name: '·', msg: '* ' + player.name + ' ' + a.join(' ').slice(0, 140) });
      break;

    case 'announce': {
      if (!needOp()) return;
      const text = a.join(' ').slice(0, 200);
      if (!text) return reply('Usage: /announce <message>');
      let n = 0;
      for (const p of players.values()) {
        if (!p.joined) continue;
        n++;
        send(p.ws, { t: 'announce', text });
        send(p.ws, { t: 'chat', name: 'ANNOUNCEMENT', msg: text });
      }
      logLine('ANNOUNCE: ' + text, 'sys');
      reply('Announced to ' + n + ' player' + (n === 1 ? '' : 's') + '.');
      break;
    }

    case 'op': {
      if (!needOp()) return;
      const t = playerByName(a[0]);
      if (!t) return reply('No player called ' + a[0]);
      t.op = true; ops.add(t.name);
      send(t.ws, { t: 'sys', text: 'You are now an operator. Type /help.' });
      reply(t.name + ' is now an operator.');
      scheduleSave();
      break;
    }

    case 'deop': {
      if (!needOp()) return;
      const t = playerByName(a[0]);
      if (!t) return reply('No player called ' + a[0]);
      t.op = false; ops.delete(t.name);
      reply(t.name + ' is no longer an operator.');
      scheduleSave();
      break;
    }

    case 'kick': {
      if (!needOp()) return;
      const t = playerByName(a[0]);
      if (!t) return reply('No player called ' + a[0]);
      if (t === player) return reply('You cannot kick yourself.');
      send(t.ws, { t: 'sys', text: 'You were kicked by ' + player.name + '.' });
      broadcast({ t: 'chat', name: '·', msg: t.name + ' was kicked' });
      setTimeout(() => { try { t.ws.close(); } catch {} }, 120);
      break;
    }

    case 'dimension': {
      if (!needOp()) return;
      const want = (a[0] || '').toLowerCase();
      const target = want.startsWith('n') ? 'nether' : want.startsWith('e') ? 'end' : want.startsWith('o') ? 'overworld' : null;
      if (!target) return reply('Usage: /dimension <nether|end|overworld> [player]');
      const targets = resolveTargets(player, a[1]);
      if (!targets.length) return reply('No player called ' + a[1]);
      for (const t of targets) {
        if (t.id === 'console') { reply('The console has no body.'); continue; }
        travel(t, target);
      }
      break;
    }

    case 'time': {
      if (!needOp()) return;
      const sub = (a[0] || '').toLowerCase();
      if (sub === 'set' || sub === 'add') {
        const val = (a[1] || '').toLowerCase();
        const named = { day: 1000, noon: 6000, sunset: 12000, night: 13000, midnight: 18000, sunrise: 23000 };
        if (named[val] !== undefined) worldTime = named[val];
        else if (Number.isFinite(Number(val))) worldTime = sub === 'add' ? (worldTime + Number(val)) % 24000 : ((Number(val) % 24000) + 24000) % 24000;
        else return reply('Usage: /time set <day|noon|night|midnight|0-24000>');
        broadcast({ t: 'time', time: Math.round(worldTime) });
        reply('Time is now ' + Math.round(worldTime) + '.');
      } else reply('Usage: /time set <day|noon|night|midnight|ticks>');
      break;
    }

    case 'weather': {
      if (!needOp()) return;
      const w = (a[0] || '').toLowerCase();
      if (!['clear', 'rain', 'thunder'].includes(w)) return reply('Usage: /weather <clear|rain|thunder>');
      weather = w;
      broadcast({ t: 'weather', weather: w });
      reply('Weather set to ' + w + '.');
      break;
    }

    case 'difficulty': {
      if (!needOp()) return;
      const d = (a[0] || '').toLowerCase();
      if (!['peaceful', 'easy', 'normal', 'hard'].includes(d)) return reply('Usage: /difficulty <peaceful|easy|normal|hard>');
      difficulty = d;
      broadcast({ t: 'chat', name: '·', msg: 'Difficulty is now ' + d });
      break;
    }

    case 'gamerule': {
      if (!needOp()) return;
      const rule = (a[0] || '').toLowerCase();
      const val = (a[1] || 'true').toLowerCase() === 'true';
      if (!(rule in gamerules)) return reply('Rules: ' + Object.keys(gamerules).join(', '));
      gamerules[rule] = val;
      reply(rule + ' = ' + val);
      break;
    }

    case 'effect': {
      if (!needOp()) return;
      const targets = resolveTargets(player, a[0]);
      const name = (a[1] || '').toLowerCase();
      const secs = Math.max(1, Math.min(600, parseInt(a[2], 10) || 30));
      if (!targets.length) return reply('No player called ' + a[0]);
      for (const t of targets) send(t.ws, { t: 'effect', name, secs });
      reply('Applied ' + name + ' for ' + secs + 's.');
      break;
    }

    case 'title': {
      if (!needOp()) return;
      const text = a.join(' ').slice(0, 120);
      if (!text) return reply('Usage: /title <text>');
      for (const p of players.values()) if (p.joined && p.dim === player.dim) send(p.ws, { t: 'title', text, sub: '' });
      break;
    }

    case 'playsound': {
      const name = (a[0] || 'pop').toLowerCase();
      for (const p of players.values()) if (p.joined && p.dim === player.dim) send(p.ws, { t: 'sound', name });
      break;
    }

    case 'locate': {
      const what = (a[0] || 'stronghold').toLowerCase();
      if (what !== 'stronghold') return reply('Usage: /locate stronghold');
      const site = structures.overworld ? structures.overworld.nearestStronghold(player.x, player.z) : null;
      if (!site) return reply('No stronghold found.');
      reply(`Nearest stronghold: ${Math.round(site.x)} ${Math.round(site.z)} (${Math.round(Math.hypot(site.x - player.x, site.z - player.z))} blocks away).`);
      break;
    }

    case 'spawn': {
      if (player.dim === 'nether') {
        travel(player, 'overworld');
        setTimeout(() => send(player.ws, { t: 'act', what: 'spawn' }), 500);
      } else send(player.ws, { t: 'act', what: 'spawn' });
      break;
    }

    case 'fly':
      if (player.mode === 'survival') return reply('Flying is creative-only. In survival you need an Elytra (defeat the Ender Dragon).');
      send(player.ws, { t: 'act', what: 'fly' });
      break;
    case 'seed': reply('World seed: ' + SEED); break;
    case 'whereami':
      reply(`You are at ${Math.round(player.x)} ${Math.round(player.y)} ${Math.round(player.z)} in the ${player.dim}.`);
      break;
    case 'tps': reply(`Server: ${lastTps} ticks/s · ${players.size} online · ${mobs.size} mobs · ${edits.size} edits`); break;

    case 'butcher': {
      if (!needOp()) return;
      let n = 0;
      for (const m of [...mobs.values()]) {
        if (m.dim !== player.dim) continue;
        if (Math.hypot(m.x - player.x, m.z - player.z) > 120) continue;
        mobs.delete(m.id); n++;
      }
      broadcastTo(player.dim, { t: 'mobs', list: mobSnapshot(player.dim) });
      reply('Removed ' + n + ' mobs.');
      break;
    }

    case 'save':
      editsDirty = true; scheduleSave();
      reply('World saved.');
      break;

    default:
      reply('Unknown command /' + cmd + '. Type /help.');
  }
}

// ---------------------------------------------------------------- websocket
const players = new Map();

function send(ws, obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}
function broadcast(obj, except) {
  const s = JSON.stringify(obj);
  for (const ws of socketClients) {
    if (ws === except) continue;
    if (ws.readyState === 1) ws.send(s);
  }
}
function broadcastTo(dim, obj, except) {
  const s = JSON.stringify(obj);
  for (const p of players.values()) {
    if (p.ws === except || !p.joined || p.dim !== dim) continue;
    if (p.ws.readyState === 1) p.ws.send(s);
  }
}

function snapshot(dim) {
  const out = [];
  const prefix = dim + ':';
  for (const [k, id] of edits) {
    if (!k.startsWith(prefix)) continue;
    const [x, y, z] = k.slice(prefix.length).split(',').map(Number);
    out.push([x, y, z, id]);
  }
  return out;
}

function playerList(dim) {
  return [...players.values()]
    .filter((p) => p.joined && p.mode !== 'spectator' && (!dim || p.dim === dim))
    .map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch }));
}

function rosterFor(viewer) {
  const out = [];
  for (const p of players.values()) {
    if (!p.joined) continue;
    if (p.mode === 'spectator' && p !== viewer) continue;
    out.push({
      name: p.name, mode: p.mode, dim: p.dim, op: !!p.op,
      x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z),
    });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

function applyBatch(dim, list) {
  for (const [x, y, z, id] of list) edits.set(editKey(dim, x, y, z), id);
  editsDirty = true;
  scheduleSave();
  if (list.length) broadcastTo(dim, { t: 'edits', list });
}

// ---------------------------------------------------------------- portals
function groundAt(dim, x, z) {
  const tr = terrains[dim];
  if (!tr) return 64;
  let h = tr.heightAt(Math.floor(x), Math.floor(z));
  if (dim === 'overworld' && h < SEA) h = SEA + 1;
  if (dim === 'nether') h = Math.max(h, NETHER_LAVA + 2);
  return h;
}

function findPortal(dim, x, z, radius = 96) {
  const prefix = dim + ':';
  let best = null, bestD = radius * radius;
  for (const [k, id] of edits) {
    if (id !== BLOCK.NETHER_PORTAL || !k.startsWith(prefix)) continue;
    const [bx, by, bz] = k.slice(prefix.length).split(',').map(Number);
    const d = (bx - x) * (bx - x) + (bz - z) * (bz - z);
    if (d < bestD) { bestD = d; best = { x: bx, y: by, z: bz }; }
  }
  return best;
}

function buildPortal(dim, x, z) {
  const fx = Math.floor(x) - 2, fz = Math.floor(z);
  const y0 = groundAt(dim, fx + 1, fz);
  const batch = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      batch.push([fx + dx, y0 - 1, fz + dz, BLOCK.OBSIDIAN]);
      for (let dy = 0; dy <= 4; dy++) batch.push([fx + dx, y0 + dy, fz + dz, 0]);
    }
  }
  for (let i = 0; i < 4; i++) batch.push([fx + i, y0, fz, BLOCK.OBSIDIAN]);
  for (let j = 1; j <= 3; j++) {
    batch.push([fx, y0 + j, fz, BLOCK.OBSIDIAN]);
    batch.push([fx + 3, y0 + j, fz, BLOCK.OBSIDIAN]);
  }
  for (let i = 0; i < 4; i++) batch.push([fx + i, y0 + 4, fz, BLOCK.OBSIDIAN]);
  for (let i = 1; i <= 2; i++) for (let j = 1; j <= 3; j++) batch.push([fx + i, y0 + j, fz, BLOCK.NETHER_PORTAL]);
  applyBatch(dim, batch);
  return { x: fx + 1.5, y: y0, z: fz - 1.5 };
}

function portalStandingSpot(dim, x, y, z) {
  for (const [dx, dz] of [[0, -2], [0, 2], [-2, 0], [2, 0], [0, -1], [0, 1]]) {
    const bx = x + dx, bz = z + dz;
    const a = edits.get(editKey(dim, bx, y, bz));
    const b = edits.get(editKey(dim, bx, y + 1, bz));
    if ((a === 0 || a === undefined) && (b === 0 || b === undefined)) return { x: bx + 0.5, y: Math.max(1, y), z: bz + 0.5 };
  }
  return { x: x + 0.5, y: Math.max(1, y), z: z + 0.5 };
}

function travel(player, dimTarget) {
  if (!DIMS.includes(dimTarget) || player.dim === dimTarget) return;
  const now = Date.now();
  if (now - (player.travelAt || 0) < 1200) return;
  player.travelAt = now;

  const from = player.dim;
  let spot;
  if (dimTarget === 'end') {
    player.lastOverworld = { x: player.x, y: player.y, z: player.z };
    const h = terrains.end.heightAt(0, 8);
    spot = { x: 3.5, y: (h < 0 ? 70 : h) + 1, z: 12.5 };
  } else if (from === 'end') {
    const o = player.lastOverworld || { x: 0.5, y: Math.max(64, terrains.overworld.heightAt(0, 0) + 1), z: 0.5 };
    spot = { x: o.x, y: o.y, z: o.z };
  } else {
    let tx = dimTarget === 'nether' ? Math.round(player.x / 8) : Math.round(player.x * 8);
    let tz = dimTarget === 'nether' ? Math.round(player.z / 8) : Math.round(player.z * 8);
    tx = Math.max(-29000, Math.min(29000, tx));
    tz = Math.max(-29000, Math.min(29000, tz));
    const existing = findPortal(dimTarget, tx, tz);
    spot = existing ? portalStandingSpot(dimTarget, existing.x, existing.y, existing.z) : buildPortal(dimTarget, tx, tz);
  }
  if (dimTarget === 'end') ensureDragon();

  broadcastTo(from, { t: 'leave', id: player.id }, player.ws);
  player.dim = dimTarget;
  player.x = spot.x; player.y = spot.y; player.z = spot.z;

  send(player.ws, {
    t: 'dimension', dim: dimTarget, seed: SEED,
    x: spot.x, y: spot.y, z: spot.z,
    edits: snapshot(dimTarget),
    players: playerList(dimTarget).filter((p) => p.id !== player.id),
    mobs: mobSnapshot(dimTarget),
  });
  if (player.mode !== 'spectator') broadcastTo(dimTarget, { t: 'join', id: player.id, name: player.name, x: player.x, y: player.y, z: player.z, yaw: player.yaw }, player.ws);
  send(player.ws, { t: 'dim', dim: dimTarget });
  send(player.ws, { t: 'time', time: Math.round(worldTime) });
  send(player.ws, { t: 'weather', weather });
  logLine(player.name + ' travelled to the ' + dimTarget, 'sys');
}

function sanitizeBlock(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 0 || n > 250) return null;
  return n;
}

// ---------------------------------------------------------------- chests
function lootFor(dim, x, y, z) {
  let h = 2166136261;
  for (const v of [x, y, z]) { h ^= v; h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) / 4294967296); };
  const common = dim === 'nether'
    ? ['nether_wart', 'gold_nugget', 'coal', 'glowstone_dust', 'quartz', 'bread', 'obsidian']
    : ['bread', 'apple', 'coal', 'iron_ingot', 'gold_ingot', 'torch', 'arrow', 'bone', 'string', 'oak_planks'];
  const rare = dim === 'nether'
    ? ['blaze_rod', 'netherite_scrap', 'gold_ingot', 'magma_cream']
    : ['diamond', 'emerald', 'lapis_lazuli', 'iron_pickaxe', 'golden_apple', 'saddle'];
  const items = new Array(27).fill(null);
  const count = 3 + Math.floor(rnd() * 5);
  for (let i = 0; i < count; i++) {
    const rareOne = rnd() < 0.22;
    const pool = rareOne ? rare : common;
    let key = pool[Math.floor(rnd() * pool.length)];
    if (!ITEMS[key]) key = 'bread';
    items[Math.floor(rnd() * 27)] = { key, count: 1 + Math.floor(rnd() * (rareOne ? 2 : 5)) };
  }
  return items;
}

function chestSnapshot(items) {
  return items.map((s) => (s ? [s.key, s.count] : null));
}

// ---------------------------------------------------------------- connection
export function connectGameSocket(ws) {
  socketClients.add(ws);
  let isConsole = false;

  const player = {
    id: randomHex(4),
    name: 'player', x: 0, y: 80, z: 0, yaw: 0, pitch: 0,
    joined: false, mode: 'survival', op: false, dim: 'overworld', defense: 0, ws,
  };
  players.set(ws, player);

  send(ws, {
    t: 'init', you: player.id, seed: SEED, dim: player.dim,
    edits: snapshot(player.dim), players: playerList(player.dim).filter((p) => p.id !== player.id),
    mobs: mobSnapshot(player.dim), mode: player.mode, op: player.op,
    time: Math.round(worldTime), weather,
  });

  ws.on('message', (raw) => {
    if (raw.length > 8192) return;
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'console') {
      if (String(msg.key) !== CONSOLE_KEY) { send(ws, { t: 'consoleBadKey' }); try { ws.close(); } catch {} return; }
      isConsole = true;
      consoleClients.add(ws);
      players.delete(ws);
      send(ws, { t: 'consoleReady', players: [...players.values()].filter((p) => p.joined).length });
      for (const row of logRing.slice(-80)) send(ws, { t: 'consoleOut', text: row.text, kind: row.kind });
      logLine('console attached', 'sys');
      return;
    }
    if (msg.t === 'cmd' && isConsole) {
      const line = String(msg.line || '').slice(0, 200);
      logLine('> ' + line, 'cmd');
      for (const row of runConsoleLine(line)) logLine(row, 'out');
      return;
    }

    switch (msg.t) {
      case 'join': {
        player.name = String(msg.name || 'player').slice(0, 16).replace(/[<>&"]/g, '') || 'player';
        player.joined = true;
        if (ADMINS.includes(player.name) || ops.has(player.name)) player.op = true;
        else if (!opHandedOut && ops.size === 0) { ops.add(player.name); player.op = true; opHandedOut = true; }
        if (player.op) send(ws, { t: 'sys', text: 'You are an operator. Type /help for commands.' });
        send(ws, { t: 'dim', dim: player.dim });
        if (player.mode !== 'spectator') broadcastTo(player.dim, { t: 'join', id: player.id, name: player.name, x: player.x, y: player.y, z: player.z, yaw: player.yaw }, ws);
        console.log(`[join] ${player.name} (${player.id}) — ${players.size} online`);
        logLine(player.name + ' joined (' + players.size + ' online)', 'sys');
        break;
      }
      case 'move': {
        const x = Number(msg.x), y = Number(msg.y), z = Number(msg.z);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
        if (Math.abs(x) > 1e7 || Math.abs(z) > 1e7) return;
        player.x = x; player.y = y; player.z = z;
        player.yaw = Number(msg.yaw) || 0;
        player.pitch = Number(msg.pitch) || 0;
        if (player.mode !== 'spectator') broadcastTo(player.dim, { t: 'move', id: player.id, x, y, z, yaw: player.yaw, pitch: player.pitch }, ws);
        break;
      }
      case 'armor':
        player.defense = Math.max(0, Math.min(20, Number(msg.defense) || 0));
        break;
      case 'edit': {
        const id = sanitizeBlock(msg.id);
        const x = Number(msg.x), y = Number(msg.y), z = Number(msg.z);
        if (id === null || (id !== 0 && !BLOCKS[id])) return;
        if (![x, y, z].every(Number.isInteger)) return;
        if (y < 0 || y > 127) return;
        if (Math.hypot(x - player.x, z - player.z) > MAX_EDIT_DISTANCE + 7) return;
        const k = editKey(player.dim, x, y, z);
        edits.set(k, id);
        if (id === BLOCK.CHEST && !chests.has(k)) chests.set(k, new Array(27).fill(null));
        editsDirty = true;
        scheduleSave();
        broadcastTo(player.dim, { t: 'edit', x, y, z, id, by: player.id });
        break;
      }
      case 'portal': {
        const target = String(msg.target || '');
        if (target === 'end' && player.dim === 'overworld') travel(player, 'end');
        else if (target === 'nether' && player.dim === 'overworld') travel(player, 'nether');
        else if (target === 'overworld' && (player.dim === 'nether' || player.dim === 'end')) travel(player, 'overworld');
        break;
      }
      case 'ignite': {
        const cells = Array.isArray(msg.cells) ? msg.cells : [];
        if (cells.length !== 6) return;
        const clean = [];
        for (const c of cells) {
          if (!Array.isArray(c) || c.length !== 3) return;
          const [x, y, z] = c.map(Number);
          if (![x, y, z].every(Number.isInteger)) return;
          if (y < 1 || y > 127) return;
          if (Math.hypot(x - player.x, z - player.z) > 9) return;
          clean.push([x, y, z, BLOCK.NETHER_PORTAL]);
        }
        applyBatch(player.dim, clean);
        logLine(player.name + ' lit a nether portal', 'sys');
        break;
      }
      case 'drop': {
        const key = String(msg.key || '');
        if (!ITEMS[key]) return;
        const count = Math.max(1, Math.min(64, Number(msg.count) || 1));
        const x = Number(msg.x), y = Number(msg.y), z = Number(msg.z);
        if (![x, y, z].every(Number.isFinite)) return;
        if (Math.hypot(x - player.x, z - player.z) > 12) return;
        spawnDrop(player.dim, key, count, x, y, z,
          (Math.random() - 0.5) * 1.6, 2.4 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6);
        break;
      }
      case 'attack': {
        const mob = mobs.get(String(msg.id));
        if (!mob || mob.dim !== player.dim) return;
        const dmg = Math.max(1, Math.min(12, Number(msg.dmg) || 1));
        const reach = mob.type === 'ender_dragon' ? 26 : 8;
        if (Math.hypot(mob.x - player.x, mob.z - player.z) > reach) return;
        mob.hp -= dmg;
        const def = MOB_TYPES[mob.type];
        if (def.neutral) mob.angry = true;
        if (mob.hp <= 0) {
          const drops = [];
          for (const [item, lo, hi] of def.drops || []) {
            const n = lo + Math.floor(Math.random() * (hi - lo + 1));
            if (n > 0 && ITEMS[item]) drops.push([item, n]);
          }
          mobs.delete(mob.id);
          for (const [item, n] of drops) {
            spawnDrop(player.dim, item, n, mob.x, mob.y + 0.6, mob.z,
              (Math.random() - 0.5) * 1.4, 2.6, (Math.random() - 0.5) * 1.4);
          }
          broadcastTo(player.dim, { t: 'mobDie', id: mob.id, type: mob.type, by: player.id, drops: [] });
          if (mob.type === 'ender_dragon') {
            dragonDefeated = true;
            dragonId = null;
            buildExitPortal();
            send(player.ws, { t: 'give', item: 'elytra', count: 1 });
            send(player.ws, { t: 'title', text: 'Free the End', sub: 'You received an Elytra' });
            broadcast({ t: 'chat', name: '·', msg: player.name + ' defeated the Ender Dragon' });
            broadcastTo('end', { t: 'sys', text: 'The dragon falls. An exit portal opens at the centre of the island.' });
            editsDirty = true; scheduleSave();
            logLine(player.name + ' defeated the Ender Dragon', 'sys');
          }
        } else {
          broadcastTo(player.dim, { t: 'mobHit', id: mob.id, hp: mob.hp, by: player.id });
        }
        break;
      }
      case 'attackPlayer': {
        let victim = null;
        for (const v of players.values()) if (v.id === String(msg.id)) { victim = v; break; }
        if (!victim || !victim.joined || victim === player) return;
        if (victim.dim !== player.dim) return;
        if (Math.hypot(victim.x - player.x, victim.z - player.z) > 6) return;
        if (invulnerable(victim)) return;
        const dmg = Math.max(1, Math.min(14, Number(msg.dmg) || 1));
        hurtPlayer(victim, dmg, player.name, player.x, player.z);
        break;
      }
      case 'died': {
        const cause = String(msg.cause || '').slice(0, 40);
        let text;
        if (MOB_TYPES[cause]) text = player.name + ' was slain by ' + MOB_TYPES[cause].name;
        else if (DEATH_TEXT[cause]) text = player.name + ' ' + DEATH_TEXT[cause];
        else if (cause && cause !== 'command') text = player.name + ' was slain by ' + cause;
        else text = player.name + ' died';
        broadcast({ t: 'chat', name: '·', msg: text });
        logLine(text, 'sys');
        break;
      }
      case 'openChest': {
        const x = Math.floor(Number(msg.x)), y = Math.floor(Number(msg.y)), z = Math.floor(Number(msg.z));
        if (![x, y, z].every(Number.isFinite)) return;
        if (Math.hypot(x - player.x, z - player.z) > 10) return;
        if (y < 0 || y > 127) return;
        const k = editKey(player.dim, x, y, z);
        let items = chests.get(k);
        if (!items) { items = lootFor(player.dim, x, y, z); chests.set(k, items); }
        send(ws, { t: 'chest', x, y, z, items: chestSnapshot(items) });
        break;
      }
      case 'takeChest': {
        const x = Math.floor(Number(msg.x)), y = Math.floor(Number(msg.y)), z = Math.floor(Number(msg.z));
        const idx = Number(msg.index);
        const k = editKey(player.dim, x, y, z);
        const items = chests.get(k);
        if (!items || !Number.isInteger(idx) || idx < 0 || idx >= 27) return;
        if (msg.all === false && items[idx]) {
          items[idx].count -= 1;
          if (items[idx].count <= 0) items[idx] = null;
        } else items[idx] = null;
        send(ws, { t: 'chest', x, y, z, items: chestSnapshot(items) });
        break;
      }
      case 'openTrade': {
        const mob = mobs.get(String(msg.id));
        if (!mob || mob.type !== 'villager' || mob.dim !== player.dim) return;
        if (Math.hypot(mob.x - player.x, mob.z - player.z) > 8) return;
        const info = offersFor(mob);
        send(ws, { t: 'trades', id: mob.id, name: info.name, offers: info.offers });
        break;
      }
      case 'trade': {
        const mob = mobs.get(String(msg.id));
        if (!mob || mob.type !== 'villager' || mob.dim !== player.dim) return;
        if (Math.hypot(mob.x - player.x, mob.z - player.z) > 8) return;
        send(ws, { t: 'sound', name: 'pop' });
        break;
      }
      case 'eye': {
        const site = structures.overworld ? structures.overworld.nearestStronghold(player.x, player.z) : null;
        if (site) send(ws, { t: 'eyeTarget', x: site.x, z: site.z, dist: Math.round(Math.hypot(site.x - player.x, site.z - player.z)) });
        break;
      }
      case 'chat': {
        const text = String(msg.msg || '').slice(0, 200).replace(/[\u0000-\u001f]/g, '');
        if (!text.trim()) return;
        if (text.startsWith('/')) { runCommand(player, text); return; }
        broadcast({ t: 'chat', name: player.name, msg: text });
        logLine('<' + player.name + '> ' + text, 'chat');
        break;
      }
    }
  });

  ws.on('close', () => {
    socketClients.delete(ws);
    if (isConsole) { consoleClients.delete(ws); return; }
    players.delete(ws);
    broadcastTo(player.dim, { t: 'leave', id: player.id });
    if (player.joined) { console.log(`[leave] ${player.name} — ${players.size} online`); logLine(player.name + ' left', 'sys'); }
  });
  ws.on('error', () => { try { ws.close(); } catch {} });
}

const DEATH_TEXT = {
  lava: 'burned to death in lava',
  fall: 'fell from a high place',
  starve: 'starved to death',
  drown: 'drowned',
  explosion: 'blew up',
  command: 'was killed',
};

// ---------------------------------------------------------------- loop
let lastTps = 20;
let tickCount = 0, tpsTimer = Date.now();

async function main() {
  const tmod = await import('../public/js/terrain.mjs');
  terrains.overworld = tmod.makeTerrain(SEED);
  terrains.nether = tmod.makeNetherTerrain(SEED);
  terrains.end = tmod.makeEndTerrain(SEED);
  const bmod = await import('../public/js/blocks.js');
  ITEMS = bmod.ITEMS;
  BLOCK = bmod.B;
  BLOCKS = bmod.BLOCKS;
  const smod = await import('../public/js/structures.js');
  structures.overworld = smod.makeStructures(SEED, terrains.overworld, 'overworld');
  structures.nether = smod.makeStructures(SEED, terrains.nether, 'nether');
  await loadEdits();

  const TICK = 200;
  setInterval(() => {
    try {
      worldTime = (worldTime + 4) % 24000;
      tickMobs(TICK / 1000);
      tickProjectiles(TICK / 1000);
      tickGateways();
      tickDrops(TICK / 1000);
      keepMobsStocked();
      for (const dim of DIMS) {
        broadcastTo(dim, { t: 'mobs', list: mobSnapshot(dim) });
        broadcastTo(dim, { t: 'proj', list: projSnapshot(dim) });
        broadcastTo(dim, { t: 'items', list: dropSnapshot(dim) });
      }
      tickCount++;
      if (tickCount % 10 === 0) {
        for (const p of players.values()) if (p.joined) send(p.ws, { t: 'roster', list: rosterFor(p) });
        if (consoleClients.size) {
          const payload = JSON.stringify({ t: 'consolePlayers', list: rosterFor(null) });
          for (const ws of consoleClients) { if (ws.readyState === 1) ws.send(payload); }
        }
      }
      if (tickCount % 50 === 0) {
        for (const dim of DIMS) broadcastTo(dim, { t: 'time', time: Math.round(worldTime) });
      }
    } catch (e) { console.error('[tick]', e.message); }
  }, TICK);

  setInterval(() => {
    const now = Date.now();
    lastTps = Math.round((tickCount * 1000) / Math.max(1, now - tpsTimer));
    tickCount = 0; tpsTimer = now;
  }, 5000);

}

export async function initializeGame(storage, secretKey) {
  worldStorage = storage;
  if (initialized) return;
  if (secretKey) CONSOLE_KEY = secretKey;
  else if (!CONSOLE_KEY) CONSOLE_KEY = randomHex(5);
  initialized = true;
  try { await main(); }
  catch (e) { initialized = false; throw e; }
}

export async function gameHealth() {
  return { ok: true, players: players.size, mobs: mobs.size, edits: edits.size,
    seed: SEED, dims: DIMS, time: Math.round(worldTime), weather, tps: lastTps };
}

export async function runConsoleCommand(command) { return runConsoleLine(String(command || '')); }
export function getConsoleKey() { return CONSOLE_KEY; }
export function disconnectGameSocket(ws) { try { ws.close(); } catch {} }

