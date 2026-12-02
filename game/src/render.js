// Every drawn pixel lives here: arena, entities, HUD and the full-screen overlays.

import { VIEW, COLORS, SHIP, PICKUP, COMBO, ENEMY_TYPES } from './config.js';

export function drawGame(ctx, world, ui, state) {
  const { w, h } = VIEW;
  ctx.save();
  if (state.shake > 0.1) {
    ctx.translate((Math.random() * 2 - 1) * state.shake, (Math.random() * 2 - 1) * state.shake);
  }

  drawArena(ctx);
  drawSpawnWarnings(ctx, world);
  drawPickups(ctx, world, world.time);
  drawEnemies(ctx, world);
  drawBullets(ctx, world);
  drawShip(ctx, world, state);
  drawParticles(ctx, world);
  drawRings(ctx, world);
  drawFloaters(ctx, world);
  ctx.restore();

  drawHud(ctx, ui, state);
  const time = world.time;
  if (state.mode === 'title') drawTitle(ctx, state, time);
  if (state.mode === 'upgrade') drawUpgradeChoice(ctx, state);
  if (state.mode === 'gameover') drawGameOver(ctx, state, time);
  if (state.paused) drawPaused(ctx);
  drawVignette(ctx, state);
}

function drawArena(ctx) {
  const { w, h } = VIEW;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 60; x < w; x += 60) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 60; y < h; y += 60) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

function drawSpawnWarnings(ctx, world) {
  for (const warning of world.spawnWarnings) {
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(world.time * 10));
    ctx.globalAlpha = pulse * 0.8;
    ctx.strokeStyle = ENEMY_TYPES[warning.type].color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(warning.x, warning.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(warning.x - 6, warning.y);
    ctx.lineTo(warning.x + 6, warning.y);
    ctx.moveTo(warning.x, warning.y - 6);
    ctx.lineTo(warning.x, warning.y + 6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawPickups(ctx, world, time) {
  for (const p of world.pickups) {
    const blink = p.life < 2 && Math.floor(time * 8) % 2 === 0;
    if (blink) continue;
    const pulse = 1 + Math.sin(time * 6 + p.x) * 0.15;
    ctx.fillStyle = '#ffd75d';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = time * 2 + i * Math.PI / 2;
      const method = i === 0 ? 'moveTo' : 'lineTo';
      ctx[method](p.x + Math.cos(a) * PICKUP.r * pulse, p.y + Math.sin(a) * PICKUP.r * pulse);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
    const r = e.r;
    ctx.beginPath();
    if (e.type === 'drifter') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : r * 0.62;
        const method = i === 0 ? 'moveTo' : 'lineTo';
        ctx[method](Math.cos(a) * rr, Math.sin(a) * rr);
      }
    } else if (e.type === 'weaver') {
      ctx.moveTo(r * 1.3, 0);
      ctx.lineTo(-r * 0.8, r * 0.9);
      ctx.lineTo(-r * 0.8, -r * 0.9);
    } else if (e.type === 'darter') {
      const stretched = e.state === 'aim' ? 1 : 1.5;
      ctx.moveTo(r * stretched, 0);
      ctx.lineTo(-r, r * 0.8);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(-r, -r * 0.8);
    } else if (e.type === 'splitter' || e.type === 'mini') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const method = i === 0 ? 'moveTo' : 'lineTo';
        ctx[method](Math.cos(a) * r, Math.sin(a) * r);
      }
    } else if (e.type === 'warden') {
      ctx.rect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (e.type === 'warden') drawWardenShield(ctx, e);
    if (e.type === 'darter' && e.state === 'aim') drawDarterTelegraph(ctx, e, world.ship, world.time);
    if (e.maxHp > 2 && e.hp < e.maxHp) drawHealthPip(ctx, e);
  }
}

function drawWardenShield(ctx, e) {
  ctx.strokeStyle = 'rgba(93,255,195,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r + 7, e.angle - Math.PI / 3, e.angle + Math.PI / 3);
  ctx.stroke();
}

function drawDarterTelegraph(ctx, e, ship, time) {
  const blink = Math.floor(time * 10) % 2 === 0;
  ctx.strokeStyle = blink ? 'rgba(255,77,224,0.9)' : 'rgba(255,77,224,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(e.x, e.y);
  const len = Math.hypot(ship.x - e.x, ship.y - e.y);
  ctx.lineTo(e.x + Math.cos(e.angle) * len, e.y + Math.sin(e.angle) * len);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHealthPip(ctx, e) {
  const frac = e.hp / e.maxHp;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(e.x - 16, e.y - e.r - 10, 32, 4);
  ctx.fillStyle = '#ff5d5d';
  ctx.fillRect(e.x - 16, e.y - e.r - 10, 32 * frac, 4);
}

function bulletHue(bounces) {
  return 190 + bounces * 42;
}

function drawBullets(ctx, world) {
  for (const b of world.bullets) {
    const hue = bulletHue(b.bounces);
    const speed = Math.hypot(b.vx, b.vy);
    const tailX = b.x - (b.vx / speed) * 14;
    const tailY = b.y - (b.vy / speed) * 14;
    ctx.strokeStyle = `hsl(${hue} 100% 65% / 0.55)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue} 100% 72%)`;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, world, state) {
  const ship = world.ship;
  if (state.mode !== 'play' && state.mode !== 'upgrade') return;
  const blinking = ship.invuln > 0 && Math.floor(world.time * 16) % 2 === 0;
  if (blinking) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.fillStyle = COLORS.ship;
  ctx.strokeStyle = COLORS.shipAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP.r + 5, 0);
  ctx.lineTo(-SHIP.r * 0.85, SHIP.r * 0.8);
  ctx.lineTo(-SHIP.r * 0.4, 0);
  ctx.lineTo(-SHIP.r * 0.85, -SHIP.r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (ship.dashCooldown > 0) {
    const frac = 1 - ship.dashCooldown / SHIP.dashCooldown;
    ctx.strokeStyle = 'rgba(89,194,255,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, SHIP.r + 8, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, world) {
  for (const ring of world.rings) {
    const frac = ring.life / ring.maxLife;
    ctx.globalAlpha = frac;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.maxR * (1 - frac), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD: score top center, hearts top left, wave top right ----

function drawHud(ctx, ui, state) {
  const { w } = VIEW;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px "Courier New", monospace';
  ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, w / 2, 42);

  if (state.multiplier > 1) {
    const frac = state.comboTimer / COMBO.window;
    ctx.font = 'bold 17px "Courier New", monospace';
    ctx.fillStyle = `hsl(${50 - state.multiplier * 4} 100% 62%)`;
    ctx.fillText(`COMBO x${state.multiplier}`, w / 2, 66);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(w / 2 - 50, 72, 100, 3);
    ctx.fillStyle = '#ffd75d';
    ctx.fillRect(w / 2 - 50, 72, 100 * frac, 3);
  }

  const hearts = '♥'.repeat(state.lives) + '·'.repeat(Math.max(0, state.maxLives - state.lives));
  ctx.textAlign = 'left';
  ctx.font = '22px "Courier New", monospace';
  ctx.fillStyle = '#ff5d5d';
  ctx.fillText(hearts, 18, 40);

  ctx.textAlign = 'right';
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`WAVE ${state.wave}`, w - 18, 40);
  if (ui.best > 0) {
    ctx.font = '13px "Courier New", monospace';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`BEST ${ui.best.toLocaleString('en-US')}`, w - 18, 60);
  }
}

// ---- overlays ----

function overlayVeil(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(5,7,16,${alpha})`;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawTitle(ctx, state, time) {
  overlayVeil(ctx, 0.66);
  const { w, h } = VIEW;
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px "Courier New", monospace';
  const grad = ctx.createLinearGradient(w / 2 - 220, 0, w / 2 + 220, 0);
  grad.addColorStop(0, '#59c2ff');
  grad.addColorStop(0.5, '#eef3ff');
  grad.addColorStop(1, '#ff4de0');
  ctx.fillStyle = grad;
  ctx.fillText('PRISM RICOCHET', w / 2, h / 2 - 66);
  ctx.font = '16px "Courier New", monospace';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('every wall bounce doubles your ray damage', w / 2, h / 2 - 22);
  ctx.fillText('WASD move · MOUSE aim · CLICK / SPACE shoot · SHIFT dash', w / 2, h / 2 + 8);
  const blink = Math.floor(time * 2) % 2 === 0;
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.fillStyle = blink ? '#ffd75d' : COLORS.textDim;
  ctx.fillText('CLICK OR PRESS SPACE TO START', w / 2, h / 2 + 64);
}

function drawUpgradeChoice(ctx, state) {
  overlayVeil(ctx, 0.78);
  const { w, h } = VIEW;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px "Courier New", monospace';
  ctx.fillStyle = '#ffd75d';
  ctx.fillText(`WAVE ${state.wave} CLEARED — PICK ONE`, w / 2, 120);
  const cardW = 220;
  const cardH = 150;
  const gap = 30;
  const totalW = state.upgradeChoices.length * cardW + (state.upgradeChoices.length - 1) * gap;
  let x = w / 2 - totalW / 2;
  state.upgradeChoices.forEach((choice, i) => {
    const hovered = state.mouseY > h / 2 - cardH / 2 && state.mouseY < h / 2 + cardH / 2
      && state.mouseX > x && state.mouseX < x + cardW;
    ctx.fillStyle = hovered ? 'rgba(89,194,255,0.16)' : 'rgba(20,26,52,0.92)';
    ctx.strokeStyle = hovered ? '#59c2ff' : 'rgba(89,194,255,0.35)';
    ctx.lineWidth = 2;
    ctx.fillRect(x, h / 2 - cardH / 2, cardW, cardH);
    ctx.strokeRect(x, h / 2 - cardH / 2, cardW, cardH);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '13px "Courier New", monospace';
    ctx.fillText(`[${i + 1}]`, x + cardW / 2, h / 2 - cardH / 2 + 28);
    ctx.fillStyle = '#eef3ff';
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.fillText(choice.name, x + cardW / 2, h / 2 - 6);
    ctx.font = '13px "Courier New", monospace';
    ctx.fillStyle = COLORS.textDim;
    wrapText(ctx, choice.desc, x + cardW / 2, h / 2 + 22, cardW - 30, 17);
    x += cardW + gap;
  });
}

function wrapText(ctx, text, x, y, maxWidth, lineH) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineH;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, cy);
}

function drawGameOver(ctx, state, time) {
  overlayVeil(ctx, 0.8);
  const { w, h } = VIEW;
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px "Courier New", monospace';
  ctx.fillStyle = '#ff5d5d';
  ctx.fillText('GAME OVER', w / 2, h / 2 - 96);
  ctx.font = 'bold 40px "Courier New", monospace';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`FINAL SCORE ${state.score.toLocaleString('en-US')}`, w / 2, h / 2 - 34);
  ctx.font = '18px "Courier New", monospace';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`reached wave ${state.wave}${state.isBest ? ' — NEW BEST!' : ` · best ${state.best.toLocaleString('en-US')}`}`, w / 2, h / 2 + 4);
  const blink = Math.floor(time * 2.2) % 2 === 0;
  ctx.font = 'bold 24px "Courier New", monospace';
  ctx.fillStyle = blink ? '#ffd75d' : COLORS.textDim;
  ctx.fillText('CLICK OR PRESS R TO RESTART', w / 2, h / 2 + 64);
}

function drawPaused(ctx) {
  overlayVeil(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('PAUSED — P TO RESUME', VIEW.w / 2, VIEW.h / 2);
}

function drawVignette(ctx, state) {
  if (state.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,60,60,${state.hitFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}
