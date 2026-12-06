// One frame, painted in order: nebula and parallax stars, the storm front, the
// belt, the worlds, the station, the hidden sites, particles, the ship, score
// popups, then the mission-control chrome and whichever screen is up. The
// renderer keeps no game rules; it paints state through planetart, shipart
// and hud.

import { FIELD, PALETTE } from './config.js';
import { drawAnomaly, drawAsteroid, drawPlanet, drawScanRing, drawStation } from './planetart.js';
import { createShipArt } from './shipart.js';
import { createParticles } from './particles.js';
import {
  drawEndPanel, drawHint, drawLog, drawObjectives, drawPausedPanel, drawPopups,
  drawSectorChart, drawStormBanner, drawTargetReadout, drawTitlePanel, drawTopBar,
} from './hud.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

export function createRenderer(canvas, fxRandom) {
  const ctx = canvas.getContext('2d');
  const shipArt = createShipArt();
  const particles = createParticles(fxRandom);
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  /** Advance the visual effects one simulation step (trail and particles). */
  function stepFx(dt, state) {
    shipArt.step(state);
    particles.update(dt, state);
  }

  function drawBackground(state) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const blob of state.sector.nebula) {
      const gradient = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.radius);
      gradient.addColorStop(0, blob.tint);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(blob.x, blob.y, blob.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stars drift a little against the ship's position: three depths of space.
    const driftX = (state.ship.x - FIELD.width / 2);
    const driftY = (state.ship.y - FIELD.height / 2);
    for (const star of state.sector.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 1.4 + star.twinkle);
      const x = star.x - driftX * star.parallax;
      const y = star.y - driftY * star.parallax;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.warm ? '#ffe6b8' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fill();
      if (star.sparkle) {
        ctx.strokeStyle = 'rgba(223, 233, 255, 0.5)';
        ctx.lineWidth = 1;
        const r = star.size * 4;
        ctx.beginPath();
        ctx.moveTo(x - r, y);
        ctx.lineTo(x + r, y);
        ctx.moveTo(x, y - r);
        ctx.lineTo(x, y + r);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Faint sector grid: the map under the map.
    ctx.strokeStyle = 'rgba(240, 240, 250, 0.045)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= FIELD.width; gx += 160) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, FIELD.height);
      ctx.stroke();
    }
    for (let gy = 0; gy <= FIELD.height; gy += 160) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(FIELD.width, gy);
      ctx.stroke();
    }
  }

  function drawStormFront(state) {
    if (state.storm.phase !== 'active') return;
    const frontX = state.storm.frontX;
    const gradient = ctx.createLinearGradient(frontX - 170, 0, frontX + 30, 0);
    gradient.addColorStop(0, 'rgba(255, 210, 138, 0)');
    gradient.addColorStop(0.8, 'rgba(255, 210, 138, 0.13)');
    gradient.addColorStop(1, 'rgba(255, 210, 138, 0.3)');
    ctx.fillStyle = gradient;
    ctx.fillRect(frontX - 170, 54, 200, FIELD.height - 54);
    ctx.strokeStyle = 'rgba(255, 210, 138, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(frontX + 30, 54);
    ctx.lineTo(frontX + 30, FIELD.height);
    ctx.stroke();
    // Charged streaks racing with the front.
    ctx.strokeStyle = 'rgba(255, 210, 138, 0.35)';
    ctx.lineWidth = 1.4;
    for (let index = 0; index < 14; index += 1) {
      const y = 80 + ((index * 97 + Math.floor(state.elapsed * 160)) % 600);
      const x = frontX - 140 + ((index * 53) % 150);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 26, y);
      ctx.stroke();
    }
  }

  function drawNavLine(state, navTarget) {
    if (!navTarget) return;
    ctx.strokeStyle = PALETTE.navLine;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(navTarget.x, navTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('COURSE', navTarget.x, navTarget.y - 9);
  }

  /** Paint one frame of `screen` over `state`. */
  function draw(state, screen, best, navTarget) {
    resize();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawBackground(state);
    drawStormFront(state);
    for (const asteroid of state.sector.asteroids) drawAsteroid(ctx, asteroid, state.elapsed);
    for (const planet of state.sector.planets) {
      const distance = Math.round(Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.radius);
      drawPlanet(ctx, planet, state.elapsed, true, distance);
    }
    drawStation(ctx, state.sector.station, state.docked, state.elapsed, true);
    for (const anomaly of state.sector.anomalies) drawAnomaly(ctx, anomaly, state.elapsed, state.signalsRevealed);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawNavLine(state, navTarget);
    if (screen === SCREEN_PLAY) drawScanRing(ctx, state);
    particles.draw(ctx);
    shipArt.draw(ctx, state, state.elapsed);
    drawPopups(ctx, state);
    drawTopBar(ctx, state);
    drawObjectives(ctx, state);
    drawSectorChart(ctx, state);
    drawTargetReadout(ctx, state, screen === SCREEN_TITLE);
    drawLog(ctx, state);
    drawStormBanner(ctx, state);
    if (screen === SCREEN_PLAY) drawHint(ctx, state);
    if (screen === SCREEN_TITLE) drawTitlePanel(ctx, state, best);
    else if (screen === SCREEN_PAUSED) drawPausedPanel(ctx);
    else if (screen === SCREEN_OVER) drawEndPanel(ctx, state, best, false);
    else if (screen === SCREEN_WIN) drawEndPanel(ctx, state, best, true);
  }

  return { draw, stepFx };
}
