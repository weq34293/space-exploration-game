// Every pixel the game draws: the starfield, the six worlds (each one drawn to
// look like a place, not a dot), the station, the ship with its thrust flame and
// drift trail, the scan ring, the top bar, the sector chart, the discovery log
// and the four screens. The renderer keeps no game rules; it only paints state.

import { FIELD, FONT, FONT_MONO, PALETTE, SHIP } from './config.js';
import { chartedCount } from './sector.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

/** The trail keeps this many past ship positions. */
const TRAIL_LENGTH = 14;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const trail = [];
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

  function panel(x, y, width, height) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 12);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, width, height, fraction, fill, label) {
    ctx.fillStyle = '#101827';
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    if (fraction > 0) {
      ctx.beginPath();
      ctx.roundRect(x, y, width * Math.max(0, Math.min(1, fraction)), height, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + height / 2 + 0.5);
  }

  function drawStars(stars, elapsed) {
    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 1.4 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.warm ? '#ffe6b8' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(planet, elapsed, showLabels) {
    // Atmosphere glow.
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Body.
    const gradient = ctx.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.4, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    gradient.addColorStop(0, planet.color);
    gradient.addColorStop(1, planet.dark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: bands on the gas giant, patches on the rest.
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = planet.dark;
    if (planet.id === 'balmor') {
      for (let band = -2; band <= 2; band += 1) {
        ctx.fillRect(planet.x - planet.radius, planet.y + band * planet.radius * 0.34 - 5, planet.radius * 2, 10);
      }
    } else {
      ctx.beginPath();
      ctx.arc(planet.x - planet.radius * 0.4, planet.y + planet.radius * 0.25, planet.radius * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(planet.x + planet.radius * 0.35, planet.y - planet.radius * 0.3, planet.radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(planet.x + planet.radius * 0.1, planet.y + planet.radius * 0.5, planet.radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Charted ring.
    if (planet.scanned) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name and kind. The title screen hides them: its own heading owns the frame.
    if (!showLabels) return;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(planet.name, planet.x, planet.y + planet.radius + 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(planet.scanned ? `${planet.kind} · charted` : planet.kind, planet.x, planet.y + planet.radius + 31);
    void elapsed;
  }

  function drawStation(station, docked, elapsed, showLabels) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2);
    ctx.strokeStyle = `rgba(125, 216, 255, ${0.35 + 0.3 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(station.x, station.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#c8d6e8';
    ctx.beginPath();
    ctx.arc(station.x, station.y, station.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33415c';
    ctx.beginPath();
    ctx.arc(station.x, station.y, station.radius - 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(station.x, station.y, 8, 0, Math.PI * 2);
    ctx.fill();
    if (!showLabels) return;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('VELA GATE', station.x, station.y + station.radius + 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(docked ? 'docked · refuelling' : 'home station · dock to refuel', station.x, station.y + station.radius + 31);
  }

  function drawAnomaly(anomaly, elapsed) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
    ctx.save();
    ctx.translate(anomaly.x, anomaly.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.65 + 0.35 * pulse;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(anomaly.name, anomaly.x, anomaly.y + 20);
  }

  function drawShip(ship, elapsed) {
    // Drift trail: fading dots behind the ship, along its velocity.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 20) {
      trail.push({ x: ship.x, y: ship.y });
      if (trail.length > TRAIL_LENGTH) trail.shift();
    } else if (trail.length > 0) {
      trail.shift();
    }
    for (let index = 0; index < trail.length; index += 1) {
      const point = trail[index];
      ctx.globalAlpha = (index / trail.length) * 0.4;
      ctx.fillStyle = PALETTE.trail;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    // Thrust flame.
    if (ship.thrusting) {
      const flicker = 16 + Math.sin(elapsed * 40) * 5 + (ship.boosting ? 10 : 0);
      ctx.fillStyle = ship.boosting ? '#ff8a3c' : '#ffb454';
      ctx.beginPath();
      ctx.moveTo(-12, 7);
      ctx.lineTo(-12 - flicker, 0);
      ctx.lineTo(-12, -7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.lineTo(-12 - flicker * 0.55, 0);
      ctx.lineTo(-12, -4);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a dart the eye knows at a glance.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, 11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawScanRing(state, elapsed) {
    const ship = state.ship;
    if (!state.scanTarget) return;
    const target = state.scanTarget;
    const progress = state.scanProgress;
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (progress > 0) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.radius + 14, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      // The label stays clear of the sector-chart panel at the right edge.
      const labelX = Math.min(target.x, 975);
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = `700 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`SCANNING ${target.name} ${Math.round(progress * 100)}%`, labelX, target.y + target.radius + 52);
    }
    ctx.strokeStyle = 'rgba(125, 216, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    void elapsed;
  }

  function drawNavLine(ship, navTarget) {
    if (!navTarget) return;
    ctx.strokeStyle = PALETTE.navLine;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(navTarget.x, navTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('NAV', navTarget.x, navTarget.y - 10);
  }

  function drawTopBar(state) {
    panel(8, 8, 1264, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 19px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STARFALL SURVEY', 22, 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('VELA-9 SECTOR', 22, 43);
    const fuelLow = state.ship.fuel < 25;
    bar(300, 20, 150, 22, state.ship.fuel / 100, fuelLow ? PALETTE.red : PALETTE.amber, `FUEL ${Math.round(state.ship.fuel)}`);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`ORE ${Math.floor(state.ore)}`, 480, 31);
    ctx.fillText(`ICE ${Math.floor(state.ice)}`, 560, 31);
    ctx.fillText(`DATA ${Math.floor(state.data)}`, 640, 31);
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = Math.floor(state.timeLeft % 60);
    const timeText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    ctx.fillStyle = state.timeLeft < 45 ? PALETTE.red : PALETTE.text;
    ctx.fillText(`TIME ${timeText}`, 740, 31);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`CHART ${chartedCount(state.sector)}/6`, 870, 31);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, 990, 31);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`HULL ${Math.round(state.ship.hull)}%`, 1252, 31);
  }

  function drawChartPanel(state) {
    panel(1064, 66, 200, 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SECTOR CHART', 1078, 78);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('scan each world · E', 1078, 98);
    let y = 122;
    for (const planet of state.sector.planets) {
      const distance = Math.round(Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y));
      ctx.fillStyle = planet.color;
      ctx.beginPath();
      ctx.arc(1086, y + 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 14px ${FONT}`;
      ctx.fillText(planet.name, 1098, y);
      ctx.fillStyle = planet.scanned ? PALETTE.green : PALETTE.muted;
      ctx.font = `13px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(planet.scanned ? '✓ CHARTED' : `${distance}m`, 1250, y);
      ctx.textAlign = 'left';
      y += 26;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(state.beaconOn ? 'BEACON ACTIVE: scan range up' : '3 anomalies hidden in the dark', 1078, y + 4);
  }

  function drawLog(state) {
    panel(16, 566, 520, 138);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('DISCOVERY LOG', 30, 578);
    ctx.font = `14px ${FONT_MONO}`;
    let y = 602;
    const lines = state.log.length === 0 ? ['— no discoveries yet —'] : state.log;
    for (const line of lines) {
      ctx.fillStyle = state.log.length === 0 ? PALETTE.dim : PALETTE.text;
      ctx.fillText(line, 30, y);
      y += 20;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('WASD / arrows thrust · E scan · H harvest · click to navigate · Shift boost', 30, 686);
  }

  function drawHint(state) {
    if (state.scanTarget && !state.scanTarget.scanned) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Hold E to scan ${state.scanTarget.name}`, 640, 552);
    } else if (state.harvestTarget) {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Hold H to harvest ${state.harvestTarget.name}`, 640, 552);
    }
  }

  function drawVeil() {
    ctx.fillStyle = 'rgba(4, 7, 13, 0.85)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best) {
    drawVeil();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `700 64px ${FONT}`;
    ctx.letterSpacing = '-2px';
    ctx.textBaseline = 'top';
    ctx.fillText('STARFALL SURVEY', 640, 150);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('Chart the Vela-9 sector. Six worlds. One tank of fuel.', 640, 240);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Fly with WASD or arrows · hold E to scan a world · hold H to harvest it', 640, 282);
    ctx.fillText('Dock at Vela Gate to refuel · scoop fuel at Balmor · watch for anomalies', 640, 308);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('PRESS SPACE TO LAUNCH', 640, 380);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText(`Best score: ${best}`, 640, 430);
    }
    void state;
  }

  function drawEnd(state, best, won) {
    drawVeil();
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.green : PALETTE.red;
    ctx.font = `700 56px ${FONT}`;
    ctx.letterSpacing = '-2px';
    ctx.textBaseline = 'top';
    ctx.fillText(won ? 'SECTOR CHARTED' : state.loseReason, 640, 140);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`SCORE ${Math.floor(state.score)}   ·   CHART ${chartedCount(state.sector)}/6   ·   ORE ${Math.floor(state.ore)}   ·   ICE ${Math.floor(state.ice)}   ·   DATA ${Math.floor(state.data)}`, 640, 240);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    const discoveries = state.sector.anomalies.filter((a) => a.found).length;
    ctx.fillText(`Anomalies found: ${discoveries}/3   ·   Time left: ${Math.floor(state.timeLeft)}s   ·   Best: ${Math.floor(Math.max(best, state.score))}`, 640, 286);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('PRESS SPACE TO FLY AGAIN', 640, 360);
  }

  function drawPaused() {
    drawVeil();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 48px ${FONT}`;
    ctx.letterSpacing = '-2px';
    ctx.textBaseline = 'top';
    ctx.fillText('PAUSED', 640, 300);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press P or Escape to keep flying', 640, 372);
  }

  /** Paint one frame of `screen` over `state`. */
  function draw(state, screen, best, navTarget) {
    resize();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawStars(state.sector.stars, state.elapsed);
    const showLabels = screen !== SCREEN_TITLE;
    for (const planet of state.sector.planets) drawPlanet(planet, state.elapsed, showLabels);
    drawStation(state.sector.station, state.docked, state.elapsed, showLabels);
    for (const anomaly of state.sector.anomalies) if (anomaly.found) drawAnomaly(anomaly, state.elapsed);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawNavLine(state.ship, navTarget);
    if (screen === SCREEN_PLAY) drawScanRing(state, state.elapsed);
    drawShip(state.ship, state.elapsed);
    if (screen === SCREEN_PLAY) drawHint(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawEnd(state, best, false);
    else if (screen === SCREEN_WIN) drawEnd(state, best, true);
    // The HUD stays crisp above the veil: the numbers are the game.
    drawTopBar(state);
    drawChartPanel(state);
    drawLog(state);
  }

  return { draw };
}
