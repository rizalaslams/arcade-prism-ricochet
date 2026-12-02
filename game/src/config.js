// Tunables for Prism Ricochet: one place to balance the whole game.

export const VIEW = { w: 960, h: 600 };

export const SHIP = {
  r: 12,
  accel: 1500,
  maxSpeed: 300,
  friction: 0.86,
  fireInterval: 0.18,
  bulletSpeed: 540,
  maxBounces: 3,
  dashSpeed: 760,
  dashTime: 0.16,
  dashCooldown: 1.4,
  invulnAfterHit: 1.2,
};

export const BULLET = {
  r: 4,
  life: 2.6,
  // Damage grows with the bounce count: 1, 3, 5, 7. Each wall hit re-aims the risk.
  damageFor: (bounces) => 1 + 2 * bounces,
};

export const ENEMY_TYPES = {
  drifter: { r: 14, hp: 2, speed: 55, cost: 1, score: 100, color: '#ff5d5d' },
  weaver: { r: 11, hp: 2, speed: 92, cost: 2, score: 150, color: '#ffb84d' },
  darter: { r: 10, hp: 1, speed: 120, cost: 2, score: 175, color: '#ff4de0' },
  splitter: { r: 19, hp: 3, speed: 42, cost: 3, score: 200, color: '#8d5dff' },
  mini: { r: 8, hp: 1, speed: 150, cost: 0, score: 50, color: '#c9a6ff' },
  warden: { r: 24, hp: 8, speed: 34, cost: 5, score: 500, color: '#5dffc3' },
};

// Wave composition: what unlocks when, and how the spawn budget grows.
export const WAVES = {
  budget: (wave) => 4 + wave * 2.5,
  unlockAt: { drifter: 1, weaver: 2, darter: 3, splitter: 5, warden: 7 },
  spawnWarnTime: 0.8,
  breakTime: 1.6,
  upgradeEvery: 3,
};

export const PICKUP = {
  r: 7,
  dropChance: 0.4,
  value: 25,
  life: 7,
  magnetRadius: 46,
};

export const COMBO = {
  window: 2.5,
  killsPerStep: 3,
  maxMultiplier: 8,
  scoreFor: (base, multiplier, bounces) => base * multiplier * (1 + 0.25 * bounces),
};

export const GAME = {
  startLives: 3,
  hitStopOnKill: 0.045,
  maxShake: 14,
};

export const COLORS = {
  bg: '#0b0e1a',
  grid: 'rgba(90,110,190,0.10)',
  wall: '#3b4a86',
  ship: '#eef3ff',
  shipAccent: '#59c2ff',
  text: '#eef3ff',
  textDim: 'rgba(238,243,255,0.55)',
  danger: '#ff5d5d',
};
