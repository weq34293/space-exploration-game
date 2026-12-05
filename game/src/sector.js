// The sector itself: the six planets, the home station, the hidden anomalies and
// the starfield behind them. Built once from a seed; the world never mutates it,
// it only reads positions and discovery flags.

import { ANOMALIES, FIELD, PLANETS, STATION } from './config.js';

/** How many background stars, and how far apart their brightness bands sit. */
const STAR_COUNT = 190;
const STAR_LAYERS = [0.5, 0.8, 1.15];

export function buildSector(random) {
  const stars = [];
  for (let index = 0; index < STAR_COUNT; index += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: STAR_LAYERS[Math.floor(random() * STAR_LAYERS.length)],
      twinkle: random() * Math.PI * 2,
      warm: random() < 0.22,
    });
  }
  const planets = PLANETS.map((def) => ({
    ...def,
    scanned: false,
    harvested: 0,
    oreLeft: def.ore,
    iceLeft: def.ice,
    dataLeft: def.data,
  }));
  const anomalies = ANOMALIES.map((def) => ({ ...def, found: false }));
  const station = { ...STATION };
  return { stars, planets, anomalies, station };
}

/** The nearest planet within `range` of a point, or null. */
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

/** The nearest unfound anomaly within `range` of a point, or null. */
export function nearestAnomaly(sector, x, y, range) {
  for (const anomaly of sector.anomalies) {
    if (anomaly.found) continue;
    if (Math.hypot(anomaly.x - x, anomaly.y - y) < range + anomaly.radius) return anomaly;
  }
  return null;
}

/** How many of the six planets are charted. */
export function chartedCount(sector) {
  let count = 0;
  for (const planet of sector.planets) if (planet.scanned) count += 1;
  return count;
}
