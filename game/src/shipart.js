// The ship: SSV Kestrel drawn big enough to know at a glance — swept wings, a
// glass canopy, twin engine pods, blinking nav lights, a thrust flame you can
// see, a drift trail, a velocity vector and its name on a leader line. The
// trail is stepped with the simulation so a staged frame carries it too.

import { FONT_DISPLAY, PALETTE } from './config.js';

const TRAIL_LENGTH = 26;

export function createShipArt() {
  const trail = [];

  /** Record the ship's path once per simulation step. */
  function step(state) {
    const ship = state.ship;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 24) {
      trail.push({ x: ship.x, y: ship.y });
      if (trail.length > TRAIL_LENGTH) trail.shift();
    } else if (trail.length > 0) {
      trail.shift();
    }
  }

  function drawTrail(ctx) {
    if (trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let index = 1; index < trail.length; index += 1) {
      const fade = index / trail.length;
      ctx.strokeStyle = `rgba(255, 180, 84, ${fade * 0.4})`;
      ctx.lineWidth = 1 + fade * 4;
      ctx.beginPath();
      ctx.moveTo(trail[index - 1].x, trail[index - 1].y);
      ctx.lineTo(trail[index].x, trail[index].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlame(ctx, ship, elapsed) {
    if (!ship.thrusting) return;
    const flicker = 30 + Math.sin(elapsed * 42) * 7 + (ship.boosting ? 22 : 0);
    const outer = ctx.createLinearGradient(-26, 0, -26 - flicker, 0);
    outer.addColorStop(0, ship.boosting ? '#ff8a3c' : '#ffb454');
    outer.addColorStop(1, 'rgba(255, 138, 60, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(-26, 9);
    ctx.lineTo(-26 - flicker, 0);
    ctx.lineTo(-26, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.moveTo(-26, 5);
    ctx.lineTo(-26 - flicker * 0.55, 0);
    ctx.lineTo(-26, -5);
    ctx.closePath();
    ctx.fill();
    // Engine glow.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = ship.boosting ? PALETTE.amberHot : PALETTE.amber;
    ctx.beginPath();
    ctx.arc(-27, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawHull(ctx, ship, elapsed) {
    // Swept wings.
    ctx.fillStyle = PALETTE.shipDark;
    ctx.beginPath();
    ctx.moveTo(2, 6);
    ctx.lineTo(-24, 26);
    ctx.lineTo(-28, 12);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, -6);
    ctx.lineTo(-24, -26);
    ctx.lineTo(-28, -12);
    ctx.lineTo(-12, -4);
    ctx.closePath();
    ctx.fill();
    // Engine pods.
    ctx.fillStyle = '#8a5f28';
    ctx.fillRect(-30, 8, 14, 7);
    ctx.fillRect(-30, -15, 14, 7);
    // Main hull: a long dart with a stepped spine.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(10, 9);
    ctx.lineTo(-18, 12);
    ctx.lineTo(-26, 5);
    ctx.lineTo(-26, -5);
    ctx.lineTo(-18, -12);
    ctx.lineTo(10, -9);
    ctx.closePath();
    ctx.fill();
    // Spine stripe.
    ctx.fillStyle = PALETTE.shipWhite;
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(8, 3.4);
    ctx.lineTo(-20, 3.4);
    ctx.lineTo(-20, -3.4);
    ctx.lineTo(8, -3.4);
    ctx.closePath();
    ctx.fill();
    // Canopy.
    const canopy = ctx.createRadialGradient(14, -2, 1, 14, 0, 9);
    canopy.addColorStop(0, '#d9f4ff');
    canopy.addColorStop(1, '#2c6a8a');
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.ellipse(14, 0, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Nav lights: red to port, green to starboard, blinking out of phase.
    const blink = Math.sin(elapsed * 4) > 0;
    ctx.fillStyle = blink ? '#ff6b5e' : 'rgba(255, 107, 94, 0.3)';
    ctx.beginPath();
    ctx.arc(-23, 24, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blink ? 'rgba(125, 255, 158, 0.3)' : '#7dff9e';
    ctx.beginPath();
    ctx.arc(-23, -24, 3, 0, Math.PI * 2);
    ctx.fill();
    void ship;
  }

  function drawVelocityVector(ctx, ship) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 30) return;
    const length = Math.min(90, speed * 0.32);
    const ex = ship.x + (ship.vx / speed) * length;
    const ey = ship.y + (ship.vy / speed) * length;
    ctx.strokeStyle = 'rgba(125, 216, 255, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = 'rgba(125, 216, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScanCone(ctx, state) {
    if (!state.scanTarget || state.scanProgress <= 0) return;
    const target = state.scanTarget;
    const ship = state.ship;
    const angle = Math.atan2(target.y - ship.y, target.x - ship.x);
    const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
    const spread = Math.atan2(target.radius, distance);
    const gradient = ctx.createLinearGradient(ship.x, ship.y, target.x, target.y);
    gradient.addColorStop(0, 'rgba(125, 216, 255, 0.20)');
    gradient.addColorStop(1, 'rgba(125, 216, 255, 0.04)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + Math.cos(angle - spread) * distance, ship.y + Math.sin(angle - spread) * distance);
    ctx.lineTo(ship.x + Math.cos(angle + spread) * distance, ship.y + Math.sin(angle + spread) * distance);
    ctx.closePath();
    ctx.fill();
  }

  function drawLabel(ctx, ship) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ship.x + 14, ship.y - 22);
    ctx.lineTo(ship.x + 34, ship.y - 38);
    ctx.lineTo(ship.x + 92, ship.y - 38);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 14px ${FONT_DISPLAY}`;
    ctx.letterSpacing = '1px';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('SSV KESTREL', ship.x + 38, ship.y - 40);
    ctx.letterSpacing = '0px';
  }

  /** Paint the ship and everything that moves with it. */
  function draw(ctx, state, elapsed) {
    const ship = state.ship;
    drawTrail(ctx);
    drawScanCone(ctx, state);
    drawVelocityVector(ctx, ship);
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    drawFlame(ctx, ship, elapsed);
    drawHull(ctx, ship, elapsed);
    ctx.restore();
    drawLabel(ctx, ship);
  }

  return { step, draw };
}
