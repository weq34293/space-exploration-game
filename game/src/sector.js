// The sector itself: the eight planets, the home station, the hidden anomalies,
// the asteroid belt, the comet's path and the starfield behind them. Built once
// from a seed; the world reads positions and discovery flags, and moves only the
// comet (a pure function of mission time, so every run agrees).

import { ANOMALIES, COMET_PATH, FIELD, PLANETS, STATION } from './config.js';

/** Background stars in three depth layers; the near layer drifts against the ship. */
const STAR_LAYERS = [
  { count: 150, size: 0.7, parallax: 0.012 },
  { count: 110, size: 1.1, parallax: 0.03 },
  { count: 46, size: 1.7, parallax: 0.06 },
];

/** Nebula tints: deep teal, rust and amber. Colour stays out of violet. */
const NEBULA_TINTS = ['rgba(23, 82, 99, 0.20)', 'rgba(126, 47, 29, 0.16)', 'rgba(138, 95, 40, 0.14)', 'rgba(44, 95, 102, 0.18)'];

export function buildSector(random) {
  const stars = [];
  for (const layer of STAR_LAYERS) {
    for (let index = 0; index < layer.count; index += 1) {
      stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        size: layer.size * (0.7 + random() * 0.6),
        parallax: layer.parallax,
        twinkle: random() * Math.PI * 2,
        warm: random() < 0.22,
        sparkle: layer.size > 1.5 && random() < 0.3,
      });
    }
  }
  const nebula = [];
  for (let index = 0; index < 7; index += 1) {
    nebula.push({
      x: 120 + random() * (FIELD.width - 240),
      y: 60 + random() * (FIELD.height - 120),
      radius: 130 + random() * 190,
      tint: NEBULA_TINTS[Math.floor(random() * NEBULA_TINTS.length)],
    });
  }
  // The asteroid belt: a loose arc of rocks between the middle worlds, with a
  // gap above the station so the home route stays open.
  const asteroids = [];
  for (let index = 0; index < 26; index += 1) {
    const angle = Math.PI * (0.08 + (index / 26) * 0.84);
    const ringRadius = 215 + random() * 40;
    const x = STATION.x + Math.cos(angle) * ringRadius * 1.35;
    const y = STATION.y - Math.sin(angle) * ringRadius * 0.72 - 60;
    if (Math.abs(x - STATION.x) < 120 && y < STATION.y - 130) continue;
    asteroids.push({ x, y, radius: 5 + random() * 9, spin: random() * Math.PI * 2, seed: random() });
  }
  const planets = PLANETS.map((def, index) => ({
    ...def,
    artSeed: 1000 + index * 137,
    scanned: false,
    harvested: 0,
    oreLeft: def.ore,
    iceLeft: def.ice,
    dataLeft: def.data,
    moon: def.id === 'nerys' || def.id === 'vesper' ? { orbit: def.radius + 26, size: 7, speed: 0.25 + index * 0.03, phase: index * 1.7 } : null,
  }));
  const anomalies = ANOMALIES.map((def) => ({ ...def, found: false }));
  const station = { ...STATION };
  return { stars, nebula, asteroids, planets, anomalies, station };
}

/** The nearest planet within `range` of a point (surface distance), or null. */
export function nearestPlanet(sector, x, y, range) {
  let best = null;
  let bestDistance = range;
  for (const planet of sector.planets) {
    const distance = Math.hypot(planet.x - x, planet.y - y) - planet.radius;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = planet;
    }
  }
  return best;
}

/** The nearest unfound anomaly within `range` of a point, or null. The comet moves. */
export function nearestAnomaly(sector, x, y, range, elapsed) {
  for (const anomaly of sector.anomalies) {
    if (anomaly.found) continue;
    const at = anomalyPosition(anomaly, elapsed);
    if (Math.hypot(at.x - x, at.y - y) < range + anomaly.radius) return anomaly;
  }
  return null;
}

/** Where an anomaly sits at mission time `elapsed`: fixed, except the comet's crossing. */
export function anomalyPosition(anomaly, elapsed) {
  if (anomaly.effect !== 'comet') return { x: anomaly.x, y: anomaly.y };
  const t = (elapsed % COMET_PATH.period) / COMET_PATH.period;
  return {
    x: COMET_PATH.x1 + (COMET_PATH.x2 - COMET_PATH.x1) * t,
    y: COMET_PATH.y1 + (COMET_PATH.y2 - COMET_PATH.y1) * t,
  };
}

/** How many of the eight planets are charted. */
export function chartedCount(sector) {
  let count = 0;
  for (const planet of sector.planets) if (planet.scanned) count += 1;
  return count;
}

/** How many hidden sites have been found. */
export function foundCount(sector) {
  let count = 0;
  for (const anomaly of sector.anomalies) if (anomaly.found) count += 1;
  return count;
}
