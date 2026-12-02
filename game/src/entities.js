// The simulation: ship, ricochet bullets, enemies, pickups and effects.
// Everything mutates a plain `world` object; main.js owns the game states around it.

import { VIEW, SHIP, BULLET, ENEMY_TYPES, PICKUP } from './config.js';

export function makeWorld(rng) {
  return {
    rng,
    time: 0,
    ship: {
      r: SHIP.r,
      x: VIEW.w / 2,
      y: VIEW.h / 2,
      vx: 0,
      vy: 0,
      angle: 0,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invuln: 0,
    },
    bullets: [],
    enemies: [],
    pickups: [],
    particles: [],
    floaters: [],
    rings: [],
    spawnWarnings: [],
  };
}

const clampToArena = (body) => {
  body.x = Math.max(body.r, Math.min(VIEW.w - body.r, body.x));
  body.y = Math.max(body.r, Math.min(VIEW.h - body.r, body.y));
};

export function spawnParticle(world, x, y, color, opts = {}) {
  const speed = opts.speed ?? 120;
  const angle = world.rng() * Math.PI * 2;
  world.particles.push({
    x,
    y,
    vx: Math.cos(angle) * speed * (0.4 + world.rng() * 0.8) + (opts.vx ?? 0),
    vy: Math.sin(angle) * speed * (0.4 + world.rng() * 0.8) + (opts.vy ?? 0),
    life: opts.life ?? 0.5,
    maxLife: opts.life ?? 0.5,
    size: opts.size ?? 3,
    color,
    drag: opts.drag ?? 0.9,
  });
}

export function burst(world, x, y, color, count, opts = {}) {
  for (let i = 0; i < count; i++) spawnParticle(world, x, y, color, opts);
}

export function floater(world, x, y, text, color = '#eef3ff') {
  world.floaters.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

export function ring(world, x, y, color, maxR = 60, life = 0.35) {
  world.rings.push({ x, y, color, maxR, life, maxLife: life });
}

// ---- ship ----

export function updateShip(world, dt, move, wantDash, dashCallback) {
  const ship = world.ship;
  ship.invuln = Math.max(0, ship.invuln - dt);
  ship.dashCooldown = Math.max(0, ship.dashCooldown - dt);
  ship.dashTimer = Math.max(0, ship.dashTimer - dt);

  if (wantDash && ship.dashCooldown === 0 && (move.x !== 0 || move.y !== 0)) {
    ship.dashTimer = SHIP.dashTime;
    ship.dashCooldown = SHIP.dashCooldown;
    ship.vx = move.x * SHIP.dashSpeed;
    ship.vy = move.y * SHIP.dashSpeed;
    dashCallback?.();
  }

  const dashing = ship.dashTimer > 0;
  if (!dashing) {
    ship.vx += move.x * SHIP.accel * dt;
    ship.vy += move.y * SHIP.accel * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx *= SHIP.maxSpeed / speed;
      ship.vy *= SHIP.maxSpeed / speed;
    }
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  clampToArena(ship);
  ship.vx *= dashing ? 0.99 : Math.pow(SHIP.friction, dt * 60);
  ship.vy *= dashing ? 0.99 : Math.pow(SHIP.friction, dt * 60);

  if (dashing && world.rng() < 0.9) {
    spawnParticle(world, ship.x, ship.y, '#59c2ff', { speed: 30, life: 0.3, size: 4, vx: -ship.vx * 0.2, vy: -ship.vy * 0.2 });
  }
}

export function fireBullet(world, stats, fireCallback) {
  const ship = world.ship;
  if (ship.fireTimer > 0) return;
  ship.fireTimer = SHIP.fireInterval * stats.reload;
  const shots = stats.triple ? [-0.16, 0, 0.16] : [0];
  for (const spread of shots) {
    const a = ship.angle + spread;
    world.bullets.push({
      x: ship.x + Math.cos(a) * SHIP.r,
      y: ship.y + Math.sin(a) * SHIP.r,
      vx: Math.cos(a) * SHIP.bulletSpeed,
      vy: Math.sin(a) * SHIP.bulletSpeed,
      bounces: 0,
      maxBounces: stats.maxBounces,
      pierce: stats.pierce,
      hits: [],
      life: BULLET.life,
    });
  }
  burst(world, ship.x + Math.cos(ship.angle) * 16, ship.y + Math.sin(ship.angle) * 16, '#ffd75d', 3, { speed: 70, life: 0.15, size: 2 });
  fireCallback?.();
}

// ---- bullets: bounce off walls, each bounce doubles the damage ----

export function updateBullets(world, dt, hooks) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    let bounced = false;
    if (b.x < BULLET.r && b.vx < 0) { b.vx = -b.vx; bounced = true; }
    if (b.x > VIEW.w - BULLET.r && b.vx > 0) { b.vx = -b.vx; bounced = true; }
    if (b.y < BULLET.r && b.vy < 0) { b.vy = -b.vy; bounced = true; }
    if (b.y > VIEW.h - BULLET.r && b.vy > 0) { b.vy = -b.vy; bounced = true; }
    if (bounced) {
      b.x = Math.max(BULLET.r, Math.min(VIEW.w - BULLET.r, b.x));
      b.y = Math.max(BULLET.r, Math.min(VIEW.h - BULLET.r, b.y));
      b.bounces += 1;
      burst(world, b.x, b.y, `hsl(${190 + b.bounces * 42} 100% 65%)`, 5, { speed: 90, life: 0.25, size: 2 });
      ring(world, b.x, b.y, `hsl(${190 + b.bounces * 42} 100% 65%)`, 26, 0.22);
      hooks.onBounce?.(b.bounces, b.x, b.y);
    }
    const dead = b.life <= 0 || b.bounces > b.maxBounces;
    if (dead) world.bullets.splice(i, 1);
  }
}

export function bulletHitsEnemies(world, hooks) {
  for (let bi = world.bullets.length - 1; bi >= 0; bi--) {
    const b = world.bullets[bi];
    for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
      const e = world.enemies[ei];
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      if (dx * dx + dy * dy > (e.r + BULLET.r) * (e.r + BULLET.r)) continue;
      // Warden's front shield stops unbounced shots; a ricochet punches through.
      if (e.type === 'warden' && b.bounces === 0 && shieldBlocks(e, b)) {
        burst(world, b.x, b.y, '#5dffc3', 6, { speed: 110, life: 0.25, size: 2 });
        floater(world, e.x, e.y - e.r - 8, 'SHIELDED', '#5dffc3');
        world.bullets.splice(bi, 1);
        hooks.onShieldBlock?.();
        break;
      }
      const dmg = BULLET.damageFor(b.bounces);
      e.hp -= dmg;
      e.flash = 0.12;
      burst(world, b.x, b.y, e.color, 6, { speed: 130, life: 0.3, size: 2 });
      if (e.hp <= 0) {
        killEnemy(world, ei, b.bounces, hooks);
      } else {
        hooks.onHitEnemy?.();
      }
      if (!b.pierce || b.hits.includes(e.id)) {
        world.bullets.splice(bi, 1);
        break;
      }
      b.hits.push(e.id);
    }
  }
}

function shieldBlocks(enemy, bullet) {
  const impact = Math.atan2(bullet.y - enemy.y, bullet.x - enemy.x);
  let diff = Math.abs(impact - enemy.angle);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff < Math.PI / 3;
}

export function killEnemy(world, index, bounces, hooks) {
  const e = world.enemies[index];
  world.enemies.splice(index, 1);
  burst(world, e.x, e.y, e.color, e.type === 'warden' ? 30 : 14, { speed: e.type === 'warden' ? 220 : 150, life: 0.5, size: e.type === 'warden' ? 4 : 3 });
  ring(world, e.x, e.y, e.color, e.r * 3.2, 0.3);
  if (e.type === 'warden') hooks.onBigKill?.(e);
  else hooks.onKill?.(e);
  if (e.type === 'splitter') {
    for (const side of [-1, 1]) {
      spawnEnemy(world, 'mini', e.x + side * 14, e.y + side * 10);
    }
  }
  if (world.rng() < PICKUP.dropChance || e.type === 'warden') {
    world.pickups.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: PICKUP.life });
  }
}

// ---- enemies ----

let nextEnemyId = 1;

export function spawnEnemy(world, type, x, y) {
  const spec = ENEMY_TYPES[type];
  world.enemies.push({
    id: nextEnemyId++,
    type,
    x,
    y,
    r: spec.r,
    hp: spec.hp,
    maxHp: spec.hp,
    speed: spec.speed,
    color: spec.color,
    angle: 0,
    flash: 0,
    state: 'roam',
    stateTimer: 0,
    wobble: world.rng() * Math.PI * 2,
    knockX: 0,
    knockY: 0,
  });
}

export function updateEnemies(world, dt, hooks) {
  const ship = world.ship;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.flash = Math.max(0, e.flash - dt);
    e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);
    e.stateTimer -= dt;

    let vx = 0;
    let vy = 0;
    if (e.type === 'drifter' || e.type === 'splitter' || e.type === 'warden' || e.type === 'mini') {
      vx = Math.cos(e.angle) * e.speed;
      vy = Math.sin(e.angle) * e.speed;
    } else if (e.type === 'weaver') {
      e.wobble += dt * 3.2;
      const perp = e.angle + Math.PI / 2;
      vx = Math.cos(e.angle) * e.speed + Math.cos(perp) * Math.sin(e.wobble) * e.speed * 1.4;
      vy = Math.sin(e.angle) * e.speed + Math.sin(perp) * Math.sin(e.wobble) * e.speed * 1.4;
    } else if (e.type === 'darter') {
      if (e.state === 'roam') {
        const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
        const orbit = e.angle + (dist < 130 ? Math.PI : 0.6);
        vx = Math.cos(orbit) * e.speed;
        vy = Math.sin(orbit) * e.speed;
        if (e.stateTimer <= 0 && dist < 320) {
          e.state = 'aim';
          e.stateTimer = 0.5;
        }
      } else if (e.state === 'aim') {
        if (e.stateTimer <= 0) {
          e.state = 'dash';
          e.stateTimer = 0.34;
          e.dashAngle = e.angle;
        }
      } else if (e.state === 'dash') {
        vx = Math.cos(e.dashAngle) * 440;
        vy = Math.sin(e.dashAngle) * 440;
        if (e.stateTimer <= 0) {
          killEnemy(world, i, 0, { onKill: () => {}, onBigKill: () => {} });
          burst(world, e.x, e.y, e.color, 6, { speed: 80, life: 0.3, size: 2 });
          continue;
        }
      }
    }

    e.x += (vx + e.knockX) * dt;
    e.y += (vy + e.knockY) * dt;
    e.knockX *= Math.pow(0.85, dt * 60);
    e.knockY *= Math.pow(0.85, dt * 60);
    clampToArena(e);

    const dashing = e.type === 'darter' && e.state === 'dash';
    if (dashing && world.rng() < 0.7) spawnParticle(world, e.x, e.y, e.color, { speed: 20, life: 0.25, size: 2 });

    const dx = ship.x - e.x;
    const dy = ship.y - e.y;
    const rr = e.r + SHIP.r;
    if (dx * dx + dy * dy < rr * rr) {
      hooks.onShipTouch?.(e, dashing);
      if (dashing) {
        killEnemy(world, i, 0, { onKill: () => {}, onBigKill: () => {} });
        continue;
      }
      e.knockX = -dx * 6;
      e.knockY = -dy * 6;
    }
  }
}

// ---- pickups ----

export function updatePickups(world, dt, stats) {
  const ship = world.ship;
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const p = world.pickups[i];
    p.life -= dt;
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const dist = Math.hypot(dx, dy);
    const magnet = PICKUP.magnetRadius + stats.magnet * 30;
    if (dist < magnet && dist > 1) {
      const pull = 340 * dt;
      p.vx += (dx / dist) * pull;
      p.vy += (dy / dist) * pull;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.9, dt * 60);
    p.vy *= Math.pow(0.9, dt * 60);
    if (dist < SHIP.r + PICKUP.r) {
      world.pickups.splice(i, 1);
      hooks_onPickup(world, p);
      continue;
    }
    if (p.life <= 0) world.pickups.splice(i, 1);
  }
}

function hooks_onPickup(world, p) {
  if (world.onPickup) world.onPickup(p);
}

// ---- effects ----

export function updateEffects(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(pt.drag, dt * 60);
    pt.vy *= Math.pow(pt.drag, dt * 60);
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
  for (let i = world.rings.length - 1; i >= 0; i--) {
    const r = world.rings[i];
    r.life -= dt;
    if (r.life <= 0) world.rings.splice(i, 1);
  }
}
