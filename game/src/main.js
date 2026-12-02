// Game states and the fixed-step loop: title, play, upgrade choice, game over, restart.

import { VIEW, SHIP, COMBO, WAVES, GAME } from './config.js';
import { makeInput, axis, fireHeld } from './input.js';
import { makeAudio } from './audio.js';
import { makeRng, seedFromQuery } from './random.js';
import { buildWavePlan, spawnPosition } from './waves.js';
import { baseStats, rollUpgradeChoices } from './upgrades.js';
import {
  makeWorld, updateShip, fireBullet, updateBullets, bulletHitsEnemies,
  updateEnemies, updatePickups, updateEffects, spawnEnemy,
  burst, floater, ring, killEnemy,
} from './entities.js';
import { drawGame } from './render.js';
import { setupShotMode } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = makeAudio();

const BEST_KEY = 'prism-ricochet-best';

const state = {
  mode: 'title',
  paused: false,
  rng: makeRng(seedFromQuery(location.search)),
  score: 0,
  best: Number(localStorage.getItem(BEST_KEY) ?? 0),
  isBest: false,
  wave: 1,
  stats: baseStats(GAME.startLives),
  lives: GAME.startLives,
  maxLives: GAME.startLives,
  comboCount: 0,
  comboTimer: 0,
  multiplier: 1,
  takenCounts: {},
  upgradeChoices: [],
  plan: [],
  planIndex: 0,
  spawnTimer: 0,
  spawnWarnings: [],
  breakTimer: 0,
  shake: 0,
  hitFlash: 0,
  hitStop: 0,
  mouseX: VIEW.w / 2,
  mouseY: VIEW.h / 2,
  world: makeWorld(makeRng(seedFromQuery(location.search))),
};

state.world.onPickup = (p) => {
  state.score += 25 * state.multiplier;
  floater(state.world, p.x, p.y - 10, `+${25 * state.multiplier}`, '#ffd75d');
  audio.pickup();
};

function resetWorld(seed) {
  state.world = makeWorld(makeRng(seed));
  state.world.onPickup = (p) => {
    state.score += 25 * state.multiplier;
    floater(state.world, p.x, p.y - 10, `+${25 * state.multiplier}`, '#ffd75d');
    audio.pickup();
  };
}

function startRun() {
  const seed = seedFromQuery(location.search, Date.now() % 2147483647 + 1);
  state.rng = makeRng(seed);
  resetWorld(seed);
  state.mode = 'play';
  state.paused = false;
  state.score = 0;
  state.isBest = false;
  state.wave = 1;
  state.stats = baseStats(GAME.startLives);
  state.lives = GAME.startLives;
  state.maxLives = GAME.startLives;
  state.comboCount = 0;
  state.comboTimer = 0;
  state.multiplier = 1;
  state.takenCounts = {};
  state.shake = 0;
  state.hitFlash = 0;
  state.hitStop = 0;
  beginWave(1);
}

function beginWave(wave) {
  state.wave = wave;
  state.plan = buildWavePlan(wave, state.rng);
  state.planIndex = 0;
  state.spawnTimer = 0.8;
  state.spawnWarnings = [];
  state.breakTimer = 0;
  audio.wave();
}

// ---- ship damage & death ----

function damageShip(enemy) {
  if (state.world.ship.invuln > 0 || state.world.ship.dashTimer > 0) return;
  state.lives -= 1;
  state.comboCount = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  state.hitFlash = 1;
  state.shake = GAME.maxShake;
  state.world.ship.invuln = SHIP.invulnAfterHit;
  burst(state.world, state.world.ship.x, state.world.ship.y, '#ff5d5d', 22, { speed: 200, life: 0.5, size: 3 });
  ring(state.world, state.world.ship.x, state.world.ship.y, '#ff5d5d', 90, 0.4);
  audio.hit();
  if (enemy && enemy.type !== 'darter') {
    // Push the offender back so the same contact does not drain every heart at once.
    enemy.knockX = (enemy.x - state.world.ship.x) * 10;
    enemy.knockY = (enemy.y - state.world.ship.y) * 10;
  }
  if (state.lives <= 0) gameOver();
}

function gameOver() {
  state.mode = 'gameover';
  if (state.score > state.best) {
    state.best = state.score;
    state.isBest = true;
    localStorage.setItem(BEST_KEY, String(state.best));
  }
  audio.gameOver();
}

// ---- scoring & combo ----

function awardKill(enemy, bounces) {
  state.comboCount += 1;
  state.comboTimer = COMBO.window;
  state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.comboCount / COMBO.killsPerStep));
  const base = { drifter: 100, weaver: 150, darter: 175, splitter: 200, mini: 50, warden: 500 }[enemy.type] ?? 100;
  const points = Math.floor(COMBO.scoreFor(base, state.multiplier, bounces));
  state.score += points;
  floater(state.world, enemy.x, enemy.y - enemy.r - 6, `+${points}`, bounces > 0 ? `hsl(${190 + bounces * 42} 100% 70%)` : '#eef3ff');
  state.hitStop = Math.max(state.hitStop, GAME.hitStopOnKill);
  state.shake = Math.min(GAME.maxShake, state.shake + (enemy.type === 'warden' ? 9 : 3.5));
  if (enemy.type === 'warden') audio.bigKill();
  else audio.kill();
}

// ---- dash shockwave upgrade ----

function dashBlast() {
  audio.dash();
  if (!state.stats.dashBlast) return;
  const ship = state.world.ship;
  ring(state.world, ship.x, ship.y, '#59c2ff', 110, 0.35);
  burst(state.world, ship.x, ship.y, '#59c2ff', 16, { speed: 260, life: 0.4, size: 3 });
  state.shake = Math.min(GAME.maxShake, state.shake + 5);
  for (let i = state.world.enemies.length - 1; i >= 0; i--) {
    const e = state.world.enemies[i];
    const d = Math.hypot(e.x - ship.x, e.y - ship.y);
    if (d > 120) continue;
    e.hp -= 3;
    e.flash = 0.12;
    e.knockX = ((e.x - ship.x) / (d || 1)) * 260;
    e.knockY = ((e.y - ship.y) / (d || 1)) * 260;
    if (e.hp <= 0) awardKill(e, 0);
  }
  for (let i = state.world.enemies.length - 1; i >= 0; i--) {
    if (state.world.enemies[i].hp <= 0) killEnemy(state.world, i, 0, { onKill: () => {}, onBigKill: () => {} });
  }
}

// ---- upgrade flow ----

function offerUpgrades() {
  state.upgradeChoices = rollUpgradeChoices(state.rng, state.takenCounts);
  state.mode = 'upgrade';
}

function pickUpgrade(index) {
  const choice = state.upgradeChoices[index];
  if (!choice) return;
  choice.apply(state.stats);
  if (choice.id === 'shield') state.lives = state.stats.lives;
  state.takenCounts[choice.id] = (state.takenCounts[choice.id] ?? 0) + 1;
  floater(state.world, state.world.ship.x, state.world.ship.y - 24, choice.name, '#59c2ff');
  audio.upgrade();
  state.mode = 'play';
  beginWave(state.wave + 1);
}

// ---- the fixed-step update ----

function update(dt) {
  const world = state.world;
  world.time += dt;
  updateEffects(world, dt);
  state.shake *= Math.pow(0.001, dt);
  state.hitFlash = Math.max(0, state.hitFlash - dt * 3);

  if (state.mode !== 'play') {
    state.mouseX = input.mouse.x;
    state.mouseY = input.mouse.y;
    return;
  }

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.comboCount = 0;
      state.multiplier = 1;
    }
  }

  const move = axis(input);
  const ship = world.ship;
  ship.angle = Math.atan2(input.mouse.y - ship.y, input.mouse.x - ship.x);
  updateShip(world, dt, move, dashPressed(), dashBlast);
  if (fireHeld(input)) fireBullet(world, { reload: state.stats.reload, triple: state.stats.triple, maxBounces: state.stats.maxBounces, pierce: state.stats.pierce }, () => audio.shoot());
  ship.fireTimer = Math.max(0, ship.fireTimer - dt);

  // Spawn plan: warn first, then the enemy appears.
  state.spawnTimer -= dt;
  if (state.planIndex < state.plan.length) {
    const next = state.plan[state.planIndex];
    if (state.spawnTimer <= 0) {
      state.spawnWarnings.push({ type: next.type, ...spawnPosition(state.rng, ship), timer: WAVES.spawnWarnTime });
      state.planIndex += 1;
      state.spawnTimer = next.delay;
    }
  }
  for (let i = state.spawnWarnings.length - 1; i >= 0; i--) {
    const warning = state.spawnWarnings[i];
    warning.timer -= dt;
    if (warning.timer <= 0) {
      spawnEnemy(world, warning.type, warning.x, warning.y);
      burst(world, warning.x, warning.y, warning.type === 'warden' ? '#5dffc3' : '#8d5dff', 8, { speed: 120, life: 0.35, size: 2 });
      state.spawnWarnings.splice(i, 1);
    }
  }
  world.spawnWarnings = state.spawnWarnings;

  updateBullets(world, dt, {
    onBounce: (bounces, x, y) => {
      audio.bounce(bounces);
      state.shake = Math.min(GAME.maxShake, state.shake + 0.8);
    },
  });
  bulletHitsEnemies(world, {
    onKill: (e) => awardKill(e, 0),
    onHitEnemy: () => {},
    onShieldBlock: () => audio.bounce(0),
    onBigKill: (e) => awardKill(e, 0),
  });
  updateEnemies(world, dt, {
    onShipTouch: (e, dashing) => damageShip(e),
  });
  updatePickups(world, dt, state.stats);

  // Wave cleared?
  if (state.planIndex >= state.plan.length && state.spawnWarnings.length === 0 && world.enemies.length === 0) {
    if (state.wave % WAVES.upgradeEvery === 0) offerUpgrades();
    else beginWave(state.wave + 1);
  }
}

function dashPressed() {
  const had = input.pressed.has('shiftleft') || input.pressed.has('shiftright');
  return had;
}

// ---- input edges (title, upgrade, game over, restart) ----

function handleUiInput() {
  if (input.pressed.has('keym')) audio.toggleMute();
  if (state.mode === 'title' && (input.pressed.has('click') || input.pressed.has('space'))) {
    audio.unlock();
    startRun();
  } else if (state.mode === 'upgrade') {
    for (let i = 0; i < state.upgradeChoices.length; i++) {
      if (input.pressed.has(`digit${i + 1}`)) pickUpgrade(i);
    }
    if (input.pressed.has('click')) {
      const { w, h } = VIEW;
      const cardW = 220;
      const gap = 30;
      const totalW = state.upgradeChoices.length * cardW + (state.upgradeChoices.length - 1) * gap;
      const x0 = w / 2 - totalW / 2;
      const my = input.mouse.y;
      state.upgradeChoices.forEach((choice, i) => {
        const x = x0 + i * (cardW + gap);
        if (my > h / 2 - 75 && my < h / 2 + 75 && input.mouse.x > x && input.mouse.x < x + cardW) pickUpgrade(i);
      });
    }
  } else if (state.mode === 'play') {
    if (input.pressed.has('keyp')) state.paused = !state.paused;
    if (input.pressed.has('keyr')) startRun();
  } else if (state.mode === 'gameover' && (input.pressed.has('click') || input.pressed.has('keyr') || input.pressed.has('space'))) {
    startRun();
  }
  input.pressed.clear();
}

// ---- loop ----

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleUiInput();
  if (state.frozen) {
    drawGame(ctx, state.world, { best: state.best }, state);
    return;
  }
  if (state.hitStop > 0) {
    state.hitStop -= dt;
    dt = 0;
  }
  if (state.paused) dt = 0;
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 8) {
    update(STEP);
    accumulator -= STEP;
    steps += 1;
  }
  drawGame(ctx, state.world, { best: state.best }, state);
}

setupShotMode(state, { startRun, offerUpgrades, damageShip, beginWave, pickUpgrade });

requestAnimationFrame(frame);
