// The mission-control chrome: top bar, objectives, sector chart with its
// mini-map, the target readout that fills while a scan runs, the discovery
// log, context hints, score popups and the title / pause / results panels.
// One system throughout: near-black panels, 1px hairlines, uppercase tracked
// labels, mono figures, colour spent only on data.

import { FIELD, FONT, FONT_DISPLAY, FONT_MONO, PALETTE, SHIP } from './config.js';
import { chartedCount, foundCount, nearestPlanet } from './sector.js';

const LEFT_X = 12;
const LEFT_W = 292;
const RIGHT_X = 976;
const RIGHT_W = 292;

function panel(ctx, x, y, width, height, fillStyle = PALETTE.panel) {
  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = PALETTE.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 6);
  ctx.fill();
  ctx.stroke();
}

function panelTitle(ctx, text, x, y) {
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function microLabel(ctx, text, x, y, align = 'left') {
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 10px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1.6px';
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function gauge(ctx, x, y, width, fraction, fill) {
  ctx.fillStyle = '#16161a';
  ctx.strokeStyle = PALETTE.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, width, 13, 3);
  ctx.fill();
  ctx.stroke();
  const clamped = Math.max(0, Math.min(1, fraction));
  if (clamped > 0) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, (width - 2) * clamped, 11, 2);
    ctx.fill();
  }
}

function clockText(seconds) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const rest = Math.floor(Math.max(0, seconds) % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/** The top bar: ship, fuel, hull, cargo, clock, chart progress and score. */
export function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, 54);
  ctx.strokeStyle = PALETTE.hairline;
  ctx.beginPath();
  ctx.moveTo(0, 54.5);
  ctx.lineTo(FIELD.width, 54.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 21px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '2px';
  ctx.fillText('STARFALL SURVEY', 16, 7);
  ctx.letterSpacing = '0px';
  microLabel(ctx, 'VELA-9 SECTOR · SSV KESTREL', 17, 34);

  const fuelLow = state.ship.fuel < 25;
  microLabel(ctx, 'FUEL', 252, 8);
  gauge(ctx, 252, 24, 150, state.ship.fuel / SHIP.fuelMax, fuelLow ? PALETTE.red : PALETTE.amber);
  ctx.fillStyle = fuelLow ? PALETTE.red : PALETTE.text;
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillText(String(Math.round(state.ship.fuel)), 410, 21);

  const hullLow = state.ship.hull < 30;
  microLabel(ctx, 'HULL', 470, 8);
  gauge(ctx, 470, 24, 120, state.ship.hull / SHIP.hullMax, hullLow ? PALETTE.red : PALETTE.green);
  ctx.fillStyle = hullLow ? PALETTE.red : PALETTE.text;
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillText(`${Math.round(state.ship.hull)}%`, 598, 21);

  microLabel(ctx, 'CARGO HOLD', 676, 8);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.fillText(`ORE ${Math.floor(state.ore)}`, 676, 22);
  ctx.fillText(`ICE ${Math.floor(state.ice)}`, 762, 22);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText(`DATA ${Math.floor(state.data)}`, 848, 22);
  const cargo = state.ore + state.ice;
  gauge(ctx, 676, 40, 250, cargo / SHIP.cargoMax, cargo >= SHIP.cargoMax - 0.01 ? PALETTE.red : PALETTE.amber);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `11px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(cargo)}/${SHIP.cargoMax}`, 926, 41);
  ctx.textAlign = 'left';

  microLabel(ctx, 'MISSION CLOCK', 946, 8);
  ctx.fillStyle = state.timeLeft < 45 ? PALETTE.red : PALETTE.text;
  ctx.font = `700 27px ${FONT_MONO}`;
  ctx.fillText(clockText(state.timeLeft), 944, 20);

  microLabel(ctx, 'WORLDS CHARTED', 1064, 8);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.fillText(`${chartedCount(state.sector)}/8`, 1062, 21);

  microLabel(ctx, 'SCORE', 1264, 8, 'right');
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.floor(state.score)), 1264, 21);
  ctx.textAlign = 'left';
}

/** The mission checklist: what done looks like, and how far along it is. */
export function drawObjectives(ctx, state) {
  panel(ctx, LEFT_X, 66, LEFT_W, 124);
  panelTitle(ctx, 'MISSION OBJECTIVES', LEFT_X + 14, 78);
  const charted = chartedCount(state.sector);
  const found = foundCount(state.sector);
  const sold = state.soldOre + state.soldIce;
  const rows = [
    { done: charted === 8, text: 'Chart all 8 worlds', count: `${charted}/8` },
    { done: sold > 0, text: 'Sell cargo at Vela Gate', count: sold > 0 ? `${sold} sold` : 'hold empty' },
    { done: found === 5, text: 'Find the 5 hidden signals', count: `${found}/5` },
    { done: state.won, text: 'Dock home to finish', count: state.won ? 'home' : 'at large' },
  ];
  let y = 102;
  for (const row of rows) {
    ctx.fillStyle = row.done ? PALETTE.green : PALETTE.dim;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(row.done ? '✓' : '○', LEFT_X + 14, y);
    ctx.fillStyle = row.done ? PALETTE.mute : PALETTE.text;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(row.text, LEFT_X + 36, y + 1);
    ctx.fillStyle = row.done ? PALETTE.green : PALETTE.amber;
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(row.count, LEFT_X + LEFT_W - 14, y + 1);
    ctx.textAlign = 'left';
    y += 22;
  }
}

/** The sector chart: a mini-map of the whole field plus the world list. */
export function drawSectorChart(ctx, state) {
  panel(ctx, RIGHT_X, 66, RIGHT_W, 348);
  panelTitle(ctx, 'SECTOR CHART', RIGHT_X + 14, 78);
  const mapX = RIGHT_X + 12;
  const mapY = 98;
  const mapW = RIGHT_W - 24;
  const mapH = 140;
  const sx = mapW / FIELD.width;
  const sy = mapH / FIELD.height;
  ctx.fillStyle = '#05070c';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = PALETTE.hairlineSoft;
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= 4; gx += 1) {
    ctx.beginPath();
    ctx.moveTo(mapX + gx * mapW / 4, mapY);
    ctx.lineTo(mapX + gx * mapW / 4, mapY + mapH);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 3; gy += 1) {
    ctx.beginPath();
    ctx.moveTo(mapX, mapY + gy * mapH / 3);
    ctx.lineTo(mapX + mapW, mapY + gy * mapH / 3);
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.hairline;
  ctx.strokeRect(mapX, mapY, mapW, mapH);
  // Route to the nearest uncharted world.
  let route = null;
  let routeDistance = Infinity;
  for (const planet of state.sector.planets) {
    if (planet.scanned) continue;
    const distance = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (distance < routeDistance) {
      routeDistance = distance;
      route = planet;
    }
  }
  if (route) {
    ctx.strokeStyle = 'rgba(125, 216, 255, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX + state.ship.x * sx, mapY + state.ship.y * sy);
    ctx.lineTo(mapX + route.x * sx, mapY + route.y * sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const anomaly of state.sector.anomalies) {
    if (!anomaly.found && !state.signalsRevealed) continue;
    ctx.fillStyle = PALETTE.amber;
    const ax = mapX + anomaly.x * sx;
    const ay = mapY + anomaly.y * sy;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  for (const planet of state.sector.planets) {
    const px = mapX + planet.x * sx;
    const py = mapY + planet.y * sy;
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3, planet.radius * sx), 0, Math.PI * 2);
    ctx.fill();
    if (planet.scanned) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, planet.radius * sx) + 2.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const station = state.sector.station;
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(mapX + station.x * sx - 3.4, mapY + station.y * sy - 3.4, 6.8, 6.8);
  // The ship marker, turned to its heading.
  ctx.save();
  ctx.translate(mapX + state.ship.x * sx, mapY + state.ship.y * sy);
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, 4.4);
  ctx.lineTo(-5, -4.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  let y = mapY + mapH + 12;
  for (const planet of state.sector.planets) {
    const distance = Math.round(Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.radius);
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(RIGHT_X + 20, y + 7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13.5px ${FONT_DISPLAY}`;
    ctx.letterSpacing = '0.6px';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(planet.name, RIGHT_X + 32, y);
    ctx.letterSpacing = '0px';
    ctx.font = `12.5px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    if (planet.scanned) {
      ctx.fillStyle = PALETTE.green;
      ctx.fillText('✓ CHARTED', RIGHT_X + RIGHT_W - 14, y + 1);
    } else {
      ctx.fillStyle = PALETTE.mute;
      ctx.fillText(`${distance}m`, RIGHT_X + RIGHT_W - 14, y + 1);
    }
    ctx.textAlign = 'left';
    y += 19;
  }
  ctx.fillStyle = state.beaconOn ? PALETTE.cyan : PALETTE.dim;
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1.2px';
  ctx.fillText(state.beaconOn ? 'BEACON ACTIVE · SCAN RANGE UP' : `HIDDEN SIGNALS ${foundCount(state.sector)}/5 FOUND`, RIGHT_X + 14, y + 2);
  ctx.letterSpacing = '0px';
}

function compositionRow(ctx, label, amount, max, fraction, fill, x, y, width) {
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1px';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, x, y);
  ctx.letterSpacing = '0px';
  gauge(ctx, x + 52, y + 1, width - 52 - 44, fraction, fill);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `12.5px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(fraction >= 1 ? String(Math.floor(amount)) : '···', x + width, y);
  ctx.textAlign = 'left';
  void max;
}

/** The target readout: a scan answers with composition, temperature and gravity. */
export function drawTargetReadout(ctx, state, attract = false) {
  const panelY = 426;
  panel(ctx, RIGHT_X, panelY, RIGHT_W, 196);
  const target = attract ? null : state.scanTarget ?? nearestPlanet(state.sector, state.ship.x, state.ship.y, 280);
  const x = RIGHT_X + 14;
  const width = RIGHT_W - 28;
  if (!target) {
    panelTitle(ctx, 'SHIP TELEMETRY', x, panelY + 12);
    const speed = Math.round(Math.hypot(state.ship.vx, state.ship.vy));
    const heading = Math.round(((state.ship.angle * 180 / Math.PI) + 360) % 360);
    const rows = [
      ['VELOCITY', `${speed} m/s`],
      ['HEADING', `${heading}°`],
      ['POSITION', `X ${Math.round(state.ship.x)} · Y ${Math.round(state.ship.y)}`],
      ['ENGINE', state.ship.thrusting ? (state.ship.boosting ? 'BOOST' : 'THRUST') : 'IDLE'],
      ['CARGO VALUE', `${Math.floor(state.ore) * 2 + Math.floor(state.ice) * 2} pts`],
      ['NEXT WORLD', 'fly toward a planet to scan it'],
    ];
    let y = panelY + 40;
    for (const [label, value] of rows) {
      microLabel(ctx, label, x, y);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `13px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(value, x + width, y - 2);
      ctx.textAlign = 'left';
      y += 24;
    }
    return;
  }
  panelTitle(ctx, 'TARGET READOUT', x, panelY + 12);
  const distance = Math.round(Math.hypot(target.x - state.ship.x, target.y - state.ship.y) - target.radius);
  ctx.fillStyle = target.color;
  ctx.beginPath();
  ctx.arc(x + 9, panelY + 48, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 21px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1px';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(target.name, x + 26, panelY + 38);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText(`${target.kind} · ${distance}m`, x + 26, panelY + 62);
  const progress = target.scanned ? 1 : state.scanProgress;
  microLabel(ctx, target.scanned ? 'SURVEY COMPLETE' : `SCANNING ${Math.round(progress * 100)}%`, x, panelY + 88);
  gauge(ctx, x, panelY + 104, width, progress, target.scanned ? PALETTE.green : PALETTE.cyan);
  let y = panelY + 126;
  compositionRow(ctx, 'ORE', target.oreLeft, 46, progress, PALETTE.amber, x, y, width);
  compositionRow(ctx, 'ICE', target.iceLeft, 44, progress, PALETTE.cyan, x, y + 20, width);
  compositionRow(ctx, 'DATA', target.scanned ? target.data : target.dataLeft, 15, progress, PALETTE.green, x, y + 40, width);
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText(progress >= 1 ? `TEMP ${target.temp} · GRAV ${target.gravity} · R ${target.radius * 12}km` : 'TEMP ··· · GRAV ··· · R ···', x, y + 62);
}

/** The discovery log: timestamped, coloured by kind, newest last. */
export function drawLog(ctx, state) {
  const panelY = 492;
  panel(ctx, LEFT_X, panelY, 500, 216);
  panelTitle(ctx, 'DISCOVERY LOG', LEFT_X + 14, panelY + 12);
  const kindColors = { info: PALETTE.text, good: PALETTE.green, find: PALETTE.amber, alert: PALETTE.red };
  ctx.font = `13px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let y = panelY + 38;
  for (const entry of state.log) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(entry.stamp, LEFT_X + 14, y);
    ctx.fillStyle = kindColors[entry.kind] ?? PALETTE.text;
    ctx.fillText(entry.text, LEFT_X + 62, y);
    y += 21;
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `11px ${FONT}`;
  ctx.fillText('WASD / arrows thrust · E scan · H harvest · click to set course · Shift boost · P pause', LEFT_X + 14, panelY + 192);
}

/** The one-line context hint, in a ghost pill at the bottom centre. */
export function drawHint(ctx, state) {
  let text = null;
  let color = PALETTE.cyan;
  if (state.docked) {
    text = chartedCount(state.sector) === 8 ? 'DOCKED — MISSION COMPLETE' : 'DOCKED · REFUELLING · THRUST TO UNDOCK';
    color = PALETTE.green;
  } else if (state.scanTarget && !state.scanTarget.scanned) {
    text = `HOLD E TO SCAN ${state.scanTarget.name}`;
  } else if (state.harvestTarget) {
    text = `HOLD H TO HARVEST ${state.harvestTarget.name}`;
    color = PALETTE.amber;
  } else if (state.ore + state.ice >= SHIP.cargoMax - 0.01) {
    text = 'CARGO FULL — DOCK AT VELA GATE TO SELL';
    color = PALETTE.amber;
  } else if (chartedCount(state.sector) === 8) {
    text = 'ALL WORLDS CHARTED — RETURN TO VELA GATE';
    color = PALETTE.green;
  } else if (state.ship.fuel < 25) {
    text = 'FUEL LOW — SCOOP BALMOR OR DOCK AT VELA GATE';
    color = PALETTE.red;
  }
  if (!text) return;
  ctx.font = `700 14px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1.2px';
  const width = ctx.measureText(text).width + 44;
  const x = FIELD.width / 2 - width / 2;
  const y = 632;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, 34, 17);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, FIELD.width / 2, y + 18);
  ctx.letterSpacing = '0px';
}

/** Floating score popups over the places they were earned. */
export function drawPopups(ctx, state) {
  const kindColors = { good: PALETTE.green, find: PALETTE.amber, alert: PALETTE.red };
  ctx.font = `700 17px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const popup of state.popups) {
    const age = state.elapsed - popup.born;
    const fade = Math.max(0, 1 - age / 2.4);
    ctx.globalAlpha = Math.min(1, fade * 1.6);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = 4;
    const y = popup.y - age * 26;
    ctx.strokeText(popup.text, popup.x, y);
    ctx.fillStyle = kindColors[popup.kind] ?? PALETTE.text;
    ctx.fillText(popup.text, popup.x, y);
  }
  ctx.globalAlpha = 1;
  ctx.letterSpacing = '0px';
}

/** The storm alert strip under the top bar. */
export function drawStormBanner(ctx, state) {
  if (state.storm.phase !== 'warned' && state.storm.phase !== 'active') return;
  const active = state.storm.phase === 'active';
  const text = active ? 'SOLAR STORM ACTIVE — HOLD YOUR COURSE' : 'SOLAR STORM INBOUND — BRACE FOR A PUSH';
  ctx.font = `700 13px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1.6px';
  const width = ctx.measureText(text).width + 40;
  const x = FIELD.width / 2 - width / 2;
  ctx.fillStyle = 'rgba(20, 12, 2, 0.85)';
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, 62, width, 26, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, FIELD.width / 2, 76);
  ctx.letterSpacing = '0px';
}

function ghostPill(ctx, text, cx, y, color) {
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '1.8px';
  const width = ctx.measureText(text).width + 52;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(cx - width / 2, y, width, 40, 20);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 21);
  ctx.letterSpacing = '0px';
}

/** The title over the live sector: name, the mission in one line, controls, launch. */
export function drawTitlePanel(ctx, state, best) {
  const cx = FIELD.width / 2;
  // A soft dark glow behind the type so it stays readable over the worlds.
  const glow = ctx.createRadialGradient(cx, 168, 40, cx, 168, 420);
  glow.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 460, 40, 920, 280);
  const shadowed = (text, y) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillText(text, cx + 2, y + 2);
    ctx.fillStyle = shadowed.color;
    ctx.fillText(text, cx, y);
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 56px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '3px';
  shadowed.color = PALETTE.text;
  shadowed('STARFALL SURVEY', 68);
  ctx.letterSpacing = '0px';
  ctx.font = `700 18px ${FONT}`;
  shadowed.color = PALETTE.amber;
  shadowed('Chart the Vela-9 sector. Eight worlds. One tank of fuel.', 138);
  ctx.font = `15px ${FONT}`;
  shadowed.color = PALETTE.text;
  shadowed('Fly the survey ship SSV Kestrel: scan every world, harvest ore and ice,', 166);
  shadowed('find the five hidden signals, and dock home before the clock runs out.', 187);
  ctx.font = `12px ${FONT_MONO}`;
  shadowed.color = PALETTE.mute;
  shadowed('WASD THRUST · E SCAN · H HARVEST · CLICK SETS COURSE · SHIFT BOOST', 216);
  ghostPill(ctx, 'PRESS SPACE TO LAUNCH', cx, 238, PALETTE.cyan);
  if (best > 0) {
    ctx.font = `13px ${FONT_MONO}`;
    ctx.textBaseline = 'top';
    shadowed.color = PALETTE.mute;
    shadowed(`BEST SCORE ${best}`, 288);
  }
  void state;
}

/** The results panel: verdict, itemised score, mission stats, fly again. */
export function drawEndPanel(ctx, state, best, won) {
  const x = 330;
  const y = 96;
  const width = 620;
  panel(ctx, x, y, width, 380, 'rgba(8, 8, 10, 0.95)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = won ? PALETTE.green : PALETTE.red;
  ctx.font = `700 42px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '2px';
  ctx.fillText(won ? 'SECTOR CHARTED' : state.loseReason, FIELD.width / 2, y + 18);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillText(`SCORE ${Math.floor(state.score)}`, FIELD.width / 2, y + 72);
  const rows = [
    ['Charting 8 worlds', state.breakdown.charting],
    ['Survey data', state.breakdown.data],
    ['Cargo sold', state.breakdown.cargo],
    ['Hidden signals found', state.breakdown.anomalies],
    ['Bonuses + time', state.breakdown.bonus],
  ];
  let ry = y + 128;
  for (const [label, value] of rows) {
    ctx.fillStyle = PALETTE.mute;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 90, ry);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.floor(value)), x + width - 90, ry);
    ctx.strokeStyle = PALETTE.hairlineSoft;
    ctx.beginPath();
    ctx.moveTo(x + 90, ry + 24);
    ctx.lineTo(x + width - 90, ry + 24);
    ctx.stroke();
    ry += 32;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `13.5px ${FONT_MONO}`;
  ctx.fillText(`WORLDS ${chartedCount(state.sector)}/8 · SIGNALS ${foundCount(state.sector)}/5 · CARGO SOLD ${state.soldOre + state.soldIce} · TIME LEFT ${Math.floor(state.timeLeft)}s · BEST ${Math.floor(Math.max(best, state.score))}`, FIELD.width / 2, ry + 8);
  ghostPill(ctx, 'PRESS SPACE TO FLY AGAIN', FIELD.width / 2, ry + 42, PALETTE.cyan);
}

/** The pause panel: small, the sector stays readable behind it. */
export function drawPausedPanel(ctx) {
  panel(ctx, FIELD.width / 2 - 170, 300, 340, 110);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 34px ${FONT_DISPLAY}`;
  ctx.letterSpacing = '3px';
  ctx.fillText('PAUSED', FIELD.width / 2, 322);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = PALETTE.mute;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('Press P or Escape to keep flying', FIELD.width / 2, 368);
}
