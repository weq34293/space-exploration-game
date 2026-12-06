// Particles: engine exhaust, discovery bursts, the harvest stream and storm
// streaks. Fed by a seeded random stream so a staged screenshot is the same
// frame every run. The world only names events (state.burstAt, ship.thrusting,
// state.harvesting); this file turns them into motion.

import { PALETTE } from './config.js';

const MAX_PARTICLES = 650;

export function createParticles(random) {
  const particles = [];
  let exhaustAccumulator = 0;
  let harvestAccumulator = 0;

  function spawn(particle) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(particle);
  }

  function burst(x, y, kind) {
    const colors = kind === 'hit' ? [PALETTE.red, '#ffd28a'] : kind === 'find' ? [PALETTE.amber, '#fff3d6'] : [PALETTE.green, PALETTE.cyan];
    const count = kind === 'hit' ? 16 : 30;
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 30 + random() * 130;
      spawn({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        ttl: 0.7 + random() * 0.9,
        size: 1.6 + random() * 2.6,
        color: colors[Math.floor(random() * colors.length)],
        drag: 1.6,
      });
    }
  }

  function exhaust(ship, dt) {
    exhaustAccumulator += dt * (ship.boosting ? 160 : 95);
    const backX = ship.x - Math.cos(ship.angle) * 30;
    const backY = ship.y - Math.sin(ship.angle) * 30;
    while (exhaustAccumulator >= 1) {
      exhaustAccumulator -= 1;
      const spread = (random() - 0.5) * 0.5;
      const speed = 90 + random() * 80 + (ship.boosting ? 70 : 0);
      spawn({
        x: backX + (random() - 0.5) * 5,
        y: backY + (random() - 0.5) * 5,
        vx: ship.vx * 0.35 - Math.cos(ship.angle + spread) * speed,
        vy: ship.vy * 0.35 - Math.sin(ship.angle + spread) * speed,
        life: 0,
        ttl: 0.35 + random() * 0.4,
        size: 2 + random() * 3.4,
        color: ship.boosting ? PALETTE.amberHot : PALETTE.amber,
        drag: 2.2,
      });
    }
  }

  function harvestStream(state, dt) {
    const target = state.harvestTarget;
    if (!target) return;
    harvestAccumulator += dt * 70;
    const ship = state.ship;
    while (harvestAccumulator >= 1) {
      harvestAccumulator -= 1;
      const angle = random() * Math.PI * 2;
      const startX = target.x + Math.cos(angle) * target.radius * 0.75;
      const startY = target.y + Math.sin(angle) * target.radius * 0.75;
      const distance = Math.hypot(ship.x - startX, ship.y - startY);
      const speed = 210;
      spawn({
        x: startX, y: startY,
        vx: ((ship.x - startX) / distance) * speed,
        vy: ((ship.y - startY) / distance) * speed,
        life: 0,
        ttl: distance / speed,
        size: 1.8 + random() * 2,
        color: random() < 0.5 ? PALETTE.amber : PALETTE.cyan,
        drag: 0,
        homing: true,
      });
    }
  }

  /** Advance every particle one step and spawn this step's new ones from `state`. */
  function update(dt, state) {
    if (state.burstAt) {
      burst(state.burstAt.x, state.burstAt.y, state.burstAt.kind);
      state.burstAt = null;
    }
    if (state.ship.thrusting) exhaust(state.ship, dt);
    if (state.harvesting) harvestStream(state, dt);
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const p = particles[index];
      p.life += dt;
      if (p.life >= p.ttl) {
        particles.splice(index, 1);
        continue;
      }
      if (p.homing) {
        const dx = state.ship.x - p.x;
        const dy = state.ship.y - p.y;
        const distance = Math.hypot(dx, dy) || 1;
        p.vx += (dx / distance) * 320 * dt;
        p.vy += (dy / distance) * 320 * dt;
      }
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const fade = 1 - p.life / p.ttl;
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + fade * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { update, draw, burst };
}
