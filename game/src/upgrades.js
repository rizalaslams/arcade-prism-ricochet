// Upgrade cards: offered 1-of-3 after every third wave. Each card rewrites one stat.

export const UPGRADES = [
  {
    id: 'triple',
    name: 'SPLIT PRISM',
    desc: 'Fire 3 rays at once',
    apply: (s) => { s.triple = true; },
  },
  {
    id: 'bounce',
    name: 'DEEP ANGLE',
    desc: '+1 ricochet, +2 damage per bounce',
    apply: (s) => { s.maxBounces += 1; },
  },
  {
    id: 'pierce',
    name: 'NEEDLE LIGHT',
    desc: 'Rays pierce through enemies',
    apply: (s) => { s.pierce = true; },
  },
  {
    id: 'blast',
    name: 'DASH SHATTER',
    desc: 'Dashing detonates a shockwave',
    apply: (s) => { s.dashBlast = true; },
  },
  {
    id: 'magnet',
    name: 'SPARK LURE',
    desc: 'Pull sparks from much farther',
    apply: (s) => { s.magnet += 1; },
  },
  {
    id: 'reload',
    name: 'RAPID FACET',
    desc: 'Shoot 35% faster',
    apply: (s) => { s.reload *= 0.65; },
  },
  {
    id: 'shield',
    name: 'AEGIS SHARD',
    desc: '+1 life (max 5)',
    apply: (s) => { s.maxLives = Math.min(5, s.maxLives + 1); s.lives = Math.min(s.maxLives, s.lives + 1); },
  },
];

export function baseStats(lives) {
  return {
    triple: false,
    maxBounces: 3,
    pierce: false,
    dashBlast: false,
    magnet: 0,
    reload: 1,
    maxLives: lives,
    lives,
  };
}

// Three distinct cards, never repeating one already taken twice.
export function rollUpgradeChoices(rng, takenCounts) {
  const pool = UPGRADES.filter((u) => (takenCounts[u.id] ?? 0) < 2);
  const picks = [];
  while (picks.length < 3 && pool.length > 0) {
    const i = Math.floor(rng() * pool.length);
    picks.push(pool.splice(i, 1)[0]);
  }
  return picks;
}
