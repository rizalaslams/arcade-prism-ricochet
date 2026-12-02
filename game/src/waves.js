// Wave composition: budget grows with the wave, enemy types unlock in stages.

import { VIEW, WAVES } from './config.js';

const WEIGHTS = {
  drifter: 1.0,
  weaver: 0.9,
  darter: 0.8,
  splitter: 0.7,
  warden: 0.6,
};

// A wave's spawn plan: one entry per enemy, each with a type and a spawn delay in seconds.
export function buildWavePlan(wave, rng) {
  let budget = WAVES.budget(wave);
  const unlocked = Object.keys(WEIGHTS).filter((t) => wave >= WAVES.unlockAt[t]);
  const plan = [];
  let delay = 0;
  while (budget > 0) {
    const affordable = unlocked.filter((t) => cost(t) <= budget + 0.01);
    if (affordable.length === 0) break;
    const type = pickWeighted(affordable, rng);
    budget -= cost(type);
    plan.push({ type, delay });
    delay += 0.35 + rng() * 0.9;
  }
  return plan;
}

const cost = (type) => ({ drifter: 1, weaver: 2, darter: 2, splitter: 3, warden: 5 })[type] ?? 1;

function pickWeighted(types, rng) {
  let total = 0;
  for (const t of types) total += WEIGHTS[t];
  let roll = rng() * total;
  for (const t of types) {
    roll -= WEIGHTS[t];
    if (roll <= 0) return t;
  }
  return types[types.length - 1];
}

// Spawn from a random edge, at least 130px from the ship so nothing lands on the player.
export function spawnPosition(rng, ship) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) { x = rng() * VIEW.w; y = 30; }
    else if (side === 1) { x = VIEW.w - 30; y = rng() * VIEW.h; }
    else if (side === 2) { x = rng() * VIEW.w; y = VIEW.h - 30; }
    else { x = 30; y = rng() * VIEW.h; }
    if (Math.hypot(x - ship.x, y - ship.y) > 130) return { x, y };
  }
  return { x: 30, y: 30 };
}
