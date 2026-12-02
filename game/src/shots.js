// Deterministic screenshot scenes: ?shot=start|play|upgrade|end&seed=1 builds a
// staged, frozen frame so every screenshot shows the game at a readable moment.

import { spawnEnemy, burst, ring, floater } from './entities.js';
import { UPGRADES, baseStats } from './upgrades.js';
import { makeRng } from './random.js';

export function setupShotMode(state, actions) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return;
  state.frozen = true;
  const seed = Number(params.get('seed') ?? 1) || 1;

  if (shot === 'start') {
    // Title over a lively backdrop: a few enemies drifting for atmosphere.
    state.rng = makeRng(seed);
    state.best = 24100;
    const backdrop = [['drifter', 220, 150], ['weaver', 740, 130], ['splitter', 700, 460], ['drifter', 180, 470]];
    for (const [type, x, y] of backdrop) spawnEnemy(state.world, type, x, y);
    return;
  }

  actions.startRun();
  state.frozen = true;

  if (shot === 'play') buildPlayScene(state, seed);
  if (shot === 'upgrade') buildUpgradeScene(state, seed);
  if (shot === 'end') buildEndScene(state, seed);
}

// Mid-fight: wave 6, mixed threats, a double-ricochet ray in flight, score popping.
function buildPlayScene(state, seed) {
  const world = state.world;
  state.wave = 6;
  state.score = 18450;
  state.best = 24100;
  state.lives = 3;
  state.comboCount = 7;
  state.comboTimer = 1.6;
  state.multiplier = 3;
  state.stats = baseStats(3);
  state.stats.triple = true;
  state.stats.maxBounces = 4;
  world.time = 12.4;
  world.ship.x = 380;
  world.ship.y = 330;
  world.ship.angle = -0.5;

  spawnEnemy(world, 'drifter', 620, 210);
  spawnEnemy(world, 'drifter', 700, 380);
  spawnEnemy(world, 'darter', 810, 150);
  world.enemies[2].state = 'aim';
  world.enemies[2].stateTimer = 0.3;
  spawnEnemy(world, 'splitter', 540, 500);
  spawnEnemy(world, 'weaver', 240, 150);
  world.enemies[4].wobble = 1.2;
  spawnEnemy(world, 'warden', 140, 540);
  world.enemies[5].hp = 5;

  // Rays already in flight: one plain, one double-bounced (hot hue), one triple.
  world.bullets.push({ x: 520, y: 260, vx: 480, vy: -160, bounces: 0, maxBounces: 4, pierce: false, hits: [], life: 1.8 });
  world.bullets.push({ x: 90, y: 320, vx: 420, vy: 300, bounces: 2, maxBounces: 4, pierce: false, hits: [], life: 1.4 });
  world.bullets.push({ x: 700, y: 470, vx: -360, vy: 240, bounces: 1, maxBounces: 4, pierce: false, hits: [], life: 1.6 });

  world.pickups.push({ x: 460, y: 420, vx: 0, vy: 0, life: 5 });
  world.pickups.push({ x: 300, y: 250, vx: 0, vy: 0, life: 3.5 });

  const rng = makeRng(seed + 7);
  for (let i = 0; i < 26; i++) {
    burst(world, 604 + rng() * 40, 288 + rng() * 40, '#8d5dff', 1, { speed: 200, life: 0.4, size: 3 });
  }
  ring(world, 620, 300, '#ffd75d', 70, 0.3);
  floater(world, 604, 270, '+675', 'hsl(274 100% 70%)');
  state.shake = 4;
}

// The 1-of-3 card pick after a cleared wave.
function buildUpgradeScene(state, seed) {
  state.wave = 3;
  state.score = 6120;
  state.best = 24100;
  state.lives = 3;
  state.rng = makeRng(seed + 3);
  // Pin three named cards so the screenshot is always the same readable choice.
  const wanted = ['triple', 'bounce', 'blast'];
  state.upgradeChoices = UPGRADES.filter((u) => wanted.includes(u.id));
  state.mode = 'upgrade';
}

// Game over with the final score front and center.
function buildEndScene(state, seed) {
  state.wave = 8;
  state.score = 41230;
  state.best = 41230;
  state.isBest = true;
  state.lives = 0;
  state.world.time = 40;
  const rng = makeRng(seed + 11);
  for (let i = 0; i < 30; i++) {
    burst(state.world, 480 + (rng() - 0.5) * 120, 300 + (rng() - 0.5) * 120, '#ff5d5d', 1, { speed: 240, life: 0.6, size: 3 });
  }
  ring(state.world, 480, 300, '#ff5d5d', 150, 0.5);
  state.mode = 'gameover';
}
