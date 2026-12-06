// The places: eight worlds drawn to read as places in one frame, the ring
// station, the hidden sites and the asteroid belt. Surface features are seeded
// per planet and cached, so a world looks the same every visit; light falls
// from the upper left on every body. No rules live here, only paint.

import { FONT, FONT_DISPLAY, FONT_MONO, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { anomalyPosition } from './sector.js';

const featureCache = new Map();

/** Seeded surface features for a planet, in unit-disc coordinates. */
function featuresFor(planet) {
  if (featureCache.has(planet.id)) return featureCache.get(planet.id);
  const random = createRandom(planet.artSeed);
  const features = { craters: [], blobs: [], cracks: [], streaks: [] };
  for (let index = 0; index < 9; index += 1) {
    const angle = random() * Math.PI * 2;
    const dist = random() * 0.72;
    features.craters.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r: 0.07 + random() * 0.13 });
  }
  for (let index = 0; index < 6; index += 1) {
    const angle = random() * Math.PI * 2;
    const dist = random() * 0.62;
    features.blobs.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r: 0.16 + random() * 0.24 });
  }
  for (let index = 0; index < 5; index += 1) {
    const points = [];
    let x = (random() - 0.5) * 1.1;
    let y = (random() - 0.5) * 1.1;
    for (let step = 0; step < 5; step += 1) {
      points.push({ x, y });
      x += (random() - 0.5) * 0.4;
      y += (random() - 0.5) * 0.4;
    }
    features.cracks.push(points);
  }
  for (let index = 0; index < 7; index += 1) {
    features.streaks.push({ y: (random() - 0.5) * 1.5, length: 0.5 + random() * 0.9, offset: random() });
  }
  featureCache.set(planet.id, features);
  return features;
}

function discPath(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

/** The lit body: gradient toward the dark side, features clipped inside, terminator over all. */
function drawBody(ctx, planet, elapsed) {
  const { x, y, radius } = planet;
  const features = featuresFor(planet);
  const gradient = ctx.createRadialGradient(x - radius * 0.45, y - radius * 0.5, radius * 0.08, x, y, radius * 1.05);
  gradient.addColorStop(0, planet.color);
  gradient.addColorStop(0.62, planet.color);
  gradient.addColorStop(1, planet.dark);
  ctx.fillStyle = gradient;
  discPath(ctx, x, y, radius);
  ctx.fill();

  ctx.save();
  discPath(ctx, x, y, radius);
  ctx.clip();
  const drift = (elapsed * 0.008) % 2;
  if (planet.art === 'gas' || planet.art === 'ringed') {
    for (let band = -3; band <= 3; band += 1) {
      ctx.globalAlpha = band % 2 === 0 ? 0.22 : 0.12;
      ctx.fillStyle = planet.dark;
      ctx.fillRect(x - radius, y + band * radius * 0.27 - radius * 0.09, radius * 2, radius * 0.18);
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = planet.art === 'gas' ? '#b3543a' : '#e8f6f8';
    ctx.beginPath();
    ctx.ellipse(x + radius * 0.3, y + radius * 0.22, radius * 0.24, radius * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.art === 'ocean' || planet.art === 'jungle') {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = planet.dark;
    for (const blob of features.blobs) {
      ctx.beginPath();
      ctx.arc(x + blob.x * radius, y + blob.y * radius, blob.r * radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    for (const streak of features.streaks) {
      const sx = x + (((streak.offset + drift) % 1) * 2 - 1) * radius;
      ctx.beginPath();
      ctx.ellipse(sx, y + streak.y * radius * 0.7, streak.length * radius * 0.32, radius * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.art === 'ocean') {
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(x, y - radius * 0.92, radius * 0.42, radius * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.art === 'volcanic') {
    ctx.strokeStyle = '#ff7a3c';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.9;
    for (const crack of features.cracks) {
      ctx.beginPath();
      crack.forEach((point, index) => {
        const px = x + point.x * radius;
        const py = y + point.y * radius;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffb454';
    for (const blob of features.blobs.slice(0, 3)) {
      ctx.beginPath();
      ctx.arc(x + blob.x * radius, y + blob.y * radius, blob.r * radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Desert, rock and ice share craters; ice adds bright caps and pale cracks.
    for (const crater of features.craters) {
      const cx = x + crater.x * radius;
      const cy = y + crater.y * radius;
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = planet.dark;
      ctx.beginPath();
      ctx.arc(cx, cy, crater.r * radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, crater.r * radius, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
    }
    if (planet.art === 'ice') {
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x, y - radius * 0.88, radius * 0.5, radius * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8f6ff';
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.6;
      for (const crack of features.cracks.slice(0, 3)) {
        ctx.beginPath();
        crack.forEach((point, index) => {
          const px = x + point.x * radius;
          const py = y + point.y * radius;
          if (index === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }
    if (planet.art === 'desert') {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = planet.dark;
      for (const streak of features.streaks) {
        ctx.beginPath();
        ctx.ellipse(x, y + streak.y * radius * 0.7, radius, radius * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Terminator: night falls on the lower right of every world.
  const shade = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  shade.addColorStop(0.45, 'rgba(0, 0, 8, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 10, 0.52)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
  ctx.globalAlpha = 1;
  // Rim light on the lit edge.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, radius - 0.8, Math.PI * 0.72, Math.PI * 1.42);
  ctx.stroke();
}

function drawRing(ctx, planet, front) {
  const { x, y, radius } = planet;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  ctx.strokeStyle = planet.art === 'gas' ? 'rgba(217, 164, 91, 0.55)' : 'rgba(184, 216, 232, 0.6)';
  for (const [scale, width] of [[1.32, 5], [1.52, 3], [1.68, 2]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * scale, radius * scale * 0.3, 0, front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : Math.PI * 2 - 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMoon(ctx, planet, elapsed) {
  if (!planet.moon) return;
  const angle = planet.moon.phase + elapsed * planet.moon.speed;
  const mx = planet.x + Math.cos(angle) * planet.moon.orbit;
  const my = planet.y + Math.sin(angle) * planet.moon.orbit * 0.55;
  ctx.fillStyle = '#c8d6e8';
  ctx.beginPath();
  ctx.arc(mx, my, planet.moon.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 10, 0.4)';
  ctx.beginPath();
  ctx.arc(mx + 2.5, my + 2, planet.moon.size * 0.85, 0, Math.PI * 2);
  ctx.fill();
}

/** One world: glow, ring, body, moon, charted ring and its data label. */
export function drawPlanet(ctx, planet, elapsed, showLabel, distance) {
  const { x, y, radius } = planet;
  const glow = ctx.createRadialGradient(x, y, radius * 0.8, x, y, radius + 22);
  glow.addColorStop(0, planet.color + '2e');
  glow.addColorStop(1, planet.color + '00');
  ctx.fillStyle = glow;
  discPath(ctx, x, y, radius + 22);
  ctx.fill();
  if (planet.art === 'gas' || planet.art === 'ringed') drawRing(ctx, planet, false);
  drawBody(ctx, planet, elapsed);
  if (planet.art === 'gas' || planet.art === 'ringed') drawRing(ctx, planet, true);
  drawMoon(ctx, planet, elapsed);
  if (planet.scanned) {
    ctx.strokeStyle = PALETTE.green;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    discPath(ctx, x, y, radius + 7);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (!showLabel) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.letterSpacing = '1px';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT_DISPLAY}`;
  ctx.fillText(planet.name, x, y + radius + 13);
  ctx.letterSpacing = '0px';
  ctx.font = `12px ${FONT_MONO}`;
  if (planet.scanned) {
    ctx.fillStyle = PALETTE.green;
    const left = [];
    if (planet.oreLeft >= 1) left.push(`ORE ${Math.floor(planet.oreLeft)}`);
    if (planet.iceLeft >= 1) left.push(`ICE ${Math.floor(planet.iceLeft)}`);
    ctx.fillText(left.length > 0 ? `✓ CHARTED · ${left.join(' · ')}` : '✓ CHARTED · DRAINED', x, y + radius + 33);
  } else {
    ctx.fillStyle = PALETTE.mute;
    ctx.fillText(`${planet.kind} · ${distance}m`, x, y + radius + 33);
  }
}

/** The scan ring closing on the targeted world, with its percentage. */
export function drawScanRing(ctx, state) {
  const target = state.scanTarget;
  if (!target) return;
  const progress = state.scanProgress;
  ctx.strokeStyle = PALETTE.scanRing;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  discPath(ctx, target.x, target.y, target.radius + 15);
  ctx.stroke();
  ctx.setLineDash([]);
  if (progress > 0) {
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 15, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `700 17px ${FONT_DISPLAY}`;
    ctx.letterSpacing = '1px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`SCANNING ${target.name} ${Math.round(progress * 100)}%`, target.x, target.y - target.radius - 44);
    ctx.letterSpacing = '0px';
  }
  ctx.strokeStyle = 'rgba(125, 216, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
}

/** Vela Gate: a ring station with spokes, panels and a docking ring. */
export function drawStation(ctx, station, docked, elapsed, showLabel) {
  const { x, y, radius } = station;
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2);
  ctx.strokeStyle = `rgba(125, 216, 255, ${0.3 + 0.3 * pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 6]);
  discPath(ctx, x, y, radius + 46);
  ctx.stroke();
  ctx.setLineDash([]);
  // Solar panels.
  ctx.fillStyle = '#2c4a72';
  ctx.fillRect(x - radius - 34, y - 7, 30, 14);
  ctx.fillRect(x + radius + 4, y - 7, 30, 14);
  ctx.strokeStyle = PALETTE.hairline;
  ctx.strokeRect(x - radius - 34, y - 7, 30, 14);
  ctx.strokeRect(x + radius + 4, y - 7, 30, 14);
  // Ring and spokes.
  ctx.strokeStyle = '#c8d6e8';
  ctx.lineWidth = 7;
  discPath(ctx, x, y, radius);
  ctx.stroke();
  ctx.strokeStyle = '#8fa5bf';
  ctx.lineWidth = 3;
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = spoke * Math.PI / 2 + elapsed * 0.05;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    ctx.stroke();
  }
  ctx.fillStyle = '#33415c';
  discPath(ctx, x, y, 15);
  ctx.fill();
  ctx.fillStyle = PALETTE.cyan;
  discPath(ctx, x, y, 7);
  ctx.fill();
  // Blinking dock lights on the ring.
  for (let light = 0; light < 6; light += 1) {
    const angle = light * Math.PI / 3;
    const on = Math.sin(elapsed * 3 + light * 1.1) > 0;
    ctx.fillStyle = on ? PALETTE.amber : 'rgba(255, 180, 84, 0.25)';
    discPath(ctx, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 2.6);
    ctx.fill();
  }
  if (!showLabel) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.letterSpacing = '1px';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT_DISPLAY}`;
  ctx.fillText('VELA GATE', x, y + radius + 16);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText(docked ? 'DOCKED · REFUELLING' : 'HOME STATION · DOCK TO SELL + REFUEL', x, y + radius + 36);
}

/** A hidden site: its marker and wreck art once found (or once signals are revealed). */
export function drawAnomaly(ctx, anomaly, elapsed, revealed) {
  const at = anomalyPosition(anomaly, elapsed);
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
  if (anomaly.effect === 'comet') {
    // The comet is always crossing; its tail points away from its motion.
    const tailAngle = Math.atan2(-(210 - 640), -(1030 - 300));
    const gradient = ctx.createLinearGradient(at.x, at.y, at.x + Math.cos(tailAngle) * 90, at.y + Math.sin(tailAngle) * 90);
    gradient.addColorStop(0, 'rgba(184, 216, 232, 0.75)');
    gradient.addColorStop(1, 'rgba(184, 216, 232, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x + Math.cos(tailAngle - 0.16) * 95, at.y + Math.sin(tailAngle - 0.16) * 95);
    ctx.lineTo(at.x + Math.cos(tailAngle + 0.16) * 95, at.y + Math.sin(tailAngle + 0.16) * 95);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    discPath(ctx, at.x, at.y, 6);
    ctx.fill();
  }
  if (!anomaly.found && !revealed) return;
  ctx.save();
  ctx.translate(at.x, at.y);
  if (anomaly.found) {
    if (anomaly.effect === 'salvage') {
      ctx.fillStyle = '#8a7a5c';
      ctx.fillRect(-16, -5, 22, 10);
      ctx.fillRect(8, -3, 10, 6);
      ctx.fillStyle = '#5c5040';
      ctx.fillRect(-4, -8, 8, 4);
    } else if (anomaly.effect === 'beacon') {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 2;
      for (let stone = 0; stone < 5; stone += 1) {
        const angle = stone * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * 11, Math.sin(angle) * 11, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.amber;
      discPath(ctx, 0, 0, 3);
      ctx.fill();
    } else if (anomaly.effect === 'probe') {
      ctx.fillStyle = '#c8d6e8';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#2c4a72';
      ctx.fillRect(-16, -3, 9, 6);
      ctx.fillRect(7, -3, 9, 6);
    } else if (anomaly.effect === 'rescue') {
      ctx.fillStyle = '#c8d6e8';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-8, 6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, -6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 107, 94, ${0.4 + 0.4 * pulse})`;
      ctx.lineWidth = 2;
      discPath(ctx, 0, 0, 16 + pulse * 8);
      ctx.stroke();
    }
  }
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = anomaly.found ? 0.65 + 0.35 * pulse : 0.45;
  ctx.strokeRect(-10, -10, 20, 20);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 13px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(anomaly.found ? anomaly.name : 'SIGNAL', at.x, at.y + 22);
  ctx.letterSpacing = '0px';
}

/** One belt rock: an irregular seeded polygon, turning slowly. */
export function drawAsteroid(ctx, asteroid, elapsed) {
  const random = createRandom(Math.floor(asteroid.seed * 100000));
  ctx.save();
  ctx.translate(asteroid.x, asteroid.y);
  ctx.rotate(asteroid.spin + elapsed * 0.04);
  ctx.fillStyle = '#6b6259';
  ctx.beginPath();
  for (let vertex = 0; vertex < 7; vertex += 1) {
    const angle = vertex * Math.PI * 2 / 7;
    const r = asteroid.radius * (0.65 + random() * 0.5);
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (vertex === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 10, 0.35)';
  ctx.beginPath();
  ctx.arc(asteroid.radius * 0.3, asteroid.radius * 0.25, asteroid.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
