// The game's rules and state, with no drawing and no browser in it: the ship and
// its fuel, the scan that charts a planet, the harvest that takes its resources,
// the dock that refuels, the anomalies that change the plan, and the win and the
// loss. step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound.

import { MISSION_SECONDS, SCORE, SHIP } from './config.js';
import { buildSector, chartedCount, nearestAnomaly, nearestPlanet } from './sector.js';

export const EVENT_SCAN = 1;
export const EVENT_HARVEST = 2;
export const EVENT_ANOMALY = 4;
export const EVENT_DOCK = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;
export const EVENT_HIT = 64;

/** How far a scan reaches once the alien beacon wakes up. */
const BEACON_SCAN_RANGE = 225;
/** The log keeps this many entries; older ones scroll off. Four lines fit the panel. */
const LOG_SIZE = 4;

export function createWorld(random) {
  const sector = buildSector(random);
  const ship = { x: 640, y: 470, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false, boosting: false };
  const state = {
    ship,
    sector,
    score: 0,
    ore: 0,
    ice: 0,
    data: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    scanTarget: null,
    scanProgress: 0,
    harvestTarget: null,
    docked: false,
    beaconOn: false,
    won: false,
    lost: false,
    loseReason: '',
    log: [],
  };

  function logLine(text) {
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    state.log.push(`${stamp}  ${text}`);
    if (state.log.length > LOG_SIZE) state.log.shift();
  }

  function reset() {
    ship.x = 640;
    ship.y = 470;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.thrusting = false;
    ship.boosting = false;
    state.score = 0;
    state.ore = 0;
    state.ice = 0;
    state.data = 0;
    state.timeLeft = MISSION_SECONDS;
    state.elapsed = 0;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.harvestTarget = null;
    state.docked = false;
    state.beaconOn = false;
    state.won = false;
    state.lost = false;
    state.loseReason = '';
    state.log = [];
    for (const planet of sector.planets) {
      planet.scanned = false;
      planet.harvested = 0;
      planet.oreLeft = planet.ore;
      planet.iceLeft = planet.ice;
      planet.dataLeft = planet.data;
    }
    for (const anomaly of sector.anomalies) anomaly.found = false;
    logLine('SSV Kestrel on station. Chart all six worlds, then come home.');
  }

  function scanRange() {
    return state.beaconOn ? BEACON_SCAN_RANGE : SHIP.scanRange;
  }

  function finishScan(planet) {
    planet.scanned = true;
    state.score += SCORE.scan;
    state.data += planet.dataLeft;
    planet.dataLeft = 0;
    logLine(`${planet.name} charted. ${planet.blurb}`);
    if (chartedCount(sector) === sector.planets.length) {
      state.score += SCORE.chartBonus;
      logLine('Sector fully charted. Return to Vela Gate to complete the mission.');
    }
  }

  function applyAnomaly(anomaly) {
    anomaly.found = true;
    state.score += SCORE.anomaly;
    if (anomaly.effect === 'salvage') {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + anomaly.bonus);
    } else if (anomaly.effect === 'beacon') {
      state.beaconOn = true;
    } else if (anomaly.effect === 'score') {
      state.score += anomaly.bonus;
    }
    logLine(anomaly.text);
  }

  /**
   * One fixed step. `control` carries turn (-1, 0, 1), thrust, reverse, boost, and
   * whether scan and harvest are held. `navTarget` is a clicked point to steer
   * toward, or null. With `harmless` set (the title screen's backdrop) the ship
   * drifts and nothing scores.
   */
  function step(dt, control, navTarget, harmless) {
    if (state.won || state.lost) return 0;
    let events = 0;
    state.elapsed += dt;
    if (!harmless) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.lost = true;
        state.loseReason = 'MISSION CLOCK EXPIRED';
        logLine('Mission clock expired. The sector stays uncharted.');
        return EVENT_LOSE;
      }
    }

    // Steering: keys turn the ship; a clicked nav target turns it toward the point.
    let turn = control.turn;
    if (turn === 0 && navTarget) {
      const want = Math.atan2(navTarget.y - ship.y, navTarget.x - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.08) turn = diff > 0 ? 1 : -1;
    }
    ship.angle += turn * SHIP.turnSpeed * dt;

    // Thrust: forward, reverse, or the autopilot's push toward a nav target.
    let thrust = control.thrust;
    if (thrust === 0 && navTarget && Math.hypot(navTarget.x - ship.x, navTarget.y - ship.y) > 60) thrust = 1;
    ship.boosting = control.boost === 1 && thrust === 1 && ship.fuel > 0;
    const power = ship.boosting ? SHIP.boostThrust : SHIP.thrust;
    ship.thrusting = false;
    if (thrust === 1 && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * power * dt;
      ship.vy += Math.sin(ship.angle) * power * dt;
      ship.fuel -= (ship.boosting ? SHIP.fuelBurnBoost : SHIP.fuelBurn) * dt;
      ship.thrusting = true;
    } else if (control.reverse === 1 && ship.fuel > 0) {
      ship.vx -= Math.cos(ship.angle) * power * 0.6 * dt;
      ship.vy -= Math.sin(ship.angle) * power * 0.6 * dt;
      ship.fuel -= SHIP.fuelBurn * 0.6 * dt;
      ship.thrusting = true;
    }
    if (ship.fuel <= 0) {
      ship.fuel = 0;
      if (!harmless) {
        state.lost = true;
        state.loseReason = 'OUT OF FUEL — STRANDED';
        logLine('Fuel exhausted. Kestrel drifts, dark, between the worlds.');
        return events | EVENT_LOSE;
      }
    }

    // Drag and the speed cap, then the move. The field wraps: the sector is a torus.
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 0) ship.x += 1280;
    if (ship.x >= 1280) ship.x -= 1280;
    if (ship.y < 0) ship.y += 720;
    if (ship.y >= 720) ship.y -= 720;

    // Bumping a planet costs hull and bounces the ship off.
    for (const planet of sector.planets) {
      const distance = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (distance < planet.radius + SHIP.radius) {
        const nx = (ship.x - planet.x) / distance;
        const ny = (ship.y - planet.y) / distance;
        ship.x = planet.x + nx * (planet.radius + SHIP.radius);
        ship.y = planet.y + ny * (planet.radius + SHIP.radius);
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 2 * into * nx;
          ship.vy -= 2 * into * ny;
          if (!harmless && speed > 120) {
            ship.hull -= 12;
            events |= EVENT_HIT;
            logLine(`Hull scrape on ${planet.name}. Hull ${Math.max(0, Math.round(ship.hull))}%.`);
            if (ship.hull <= 0) {
              ship.hull = 0;
              state.lost = true;
              state.loseReason = 'HULL BREACH — SHIP LOST';
              logLine('Hull breach. Kestrel is lost.');
              return events | EVENT_LOSE;
            }
          }
        }
      }
    }

    if (harmless) return events;

    // The gas giant refuels a ship that flies through its bands.
    const balmor = sector.planets[2];
    if (Math.hypot(balmor.x - ship.x, balmor.y - ship.y) < balmor.radius + 26) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 9 * dt);
    }

    // Docking at Vela Gate refuels, repairs and, with a full chart, wins.
    const station = sector.station;
    const stationDistance = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (stationDistance < SHIP.dockRange && speed < 60) {
      if (!state.docked) {
        state.docked = true;
        events |= EVENT_DOCK;
        logLine('Docked at Vela Gate. Tanks filling, hull patched.');
      }
      // A docked ship holds still: the cradle catches it.
      const damp = Math.exp(-3 * dt);
      ship.vx *= damp;
      ship.vy *= damp;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 20 * dt);
      if (chartedCount(sector) === sector.planets.length && !state.won) {
        state.won = true;
        state.score += SCORE.dockBonus;
        logLine('Mission complete. Sector charted, crew home.');
        return events | EVENT_WIN;
      }
    } else {
      state.docked = false;
    }

    // Scanning: hold E near an uncharted planet and the ring closes on it.
    const range = scanRange();
    const target = nearestPlanet(sector, ship.x, ship.y, range);
    state.scanTarget = target;
    if (target && !target.scanned && control.scan) {
      state.scanProgress += dt / SHIP.scanSeconds;
      if (state.scanProgress >= 1) {
        state.scanProgress = 0;
        finishScan(target);
        events |= EVENT_SCAN;
      }
    } else {
      state.scanProgress = 0;
    }

    // Harvesting: hold H near a scanned planet to take what it holds.
    const harvest = target && target.scanned ? target : nearestPlanet(sector, ship.x, ship.y, SHIP.harvestRange);
    state.harvestTarget = harvest && (harvest.oreLeft > 0 || harvest.iceLeft > 0) ? harvest : null;
    if (state.harvestTarget && control.harvest) {
      const take = Math.min(SHIP.harvestRate * dt, state.harvestTarget.oreLeft + state.harvestTarget.iceLeft);
      const oreShare = state.harvestTarget.oreLeft / (state.harvestTarget.oreLeft + state.harvestTarget.iceLeft || 1);
      const oreTake = Math.min(state.harvestTarget.oreLeft, take * oreShare);
      const iceTake = Math.min(state.harvestTarget.iceLeft, take - oreTake);
      state.harvestTarget.oreLeft -= oreTake;
      state.harvestTarget.iceLeft -= iceTake;
      state.harvestTarget.harvested += oreTake + iceTake;
      state.ore += oreTake;
      state.ice += iceTake;
      state.score += take * SCORE.harvestUnit;
      events |= EVENT_HARVEST;
    }

    // Anomalies reveal themselves to a scan held near them.
    const anomaly = nearestAnomaly(sector, ship.x, ship.y, range);
    if (anomaly && control.scan) {
      applyAnomaly(anomaly);
      events |= EVENT_ANOMALY;
    }

    return events;
  }

  reset();
  return { state, sector, ship, reset, step, scanRange };
}
