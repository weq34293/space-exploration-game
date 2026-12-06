// The game's rules and state, with no drawing and no browser in it: the ship and
// its fuel, the scan that charts a planet, the harvest that fills the cargo hold,
// the dock that sells cargo and refuels, the solar storm that shoves the ship,
// and the win and the loss. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Score is kept as a breakdown so the end screen can itemise it.

import { MISSION_SECONDS, SCORE, SHIP, SHIP_START, STORM } from './config.js';
import { anomalyPosition, buildSector, chartedCount, nearestAnomaly, nearestPlanet } from './sector.js';
import { applyAnomaly } from './anomalies.js';

export const EVENT_SCAN = 1;
export const EVENT_HARVEST = 2;
export const EVENT_ANOMALY = 4;
export const EVENT_DOCK = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;
export const EVENT_HIT = 64;
export const EVENT_SELL = 128;
export const EVENT_STORM = 256;

/** How far a scan reaches once the alien beacon wakes up. */
const BEACON_SCAN_RANGE = 245;
/** The log keeps this many entries; older ones scroll off. Seven lines fit the panel. */
const LOG_SIZE = 7;
/** Floating score popups live this long, in seconds. */
const POPUP_SECONDS = 2.4;

export function createWorld(random) {
  const sector = buildSector(random);
  const ship = { x: SHIP_START.x, y: SHIP_START.y, vx: 0, vy: 0, angle: SHIP_START.angle, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false, boosting: false };
  const state = {
    ship,
    sector,
    score: 0,
    breakdown: { charting: 0, data: 0, cargo: 0, anomalies: 0, bonus: 0 },
    ore: 0,
    ice: 0,
    data: 0,
    soldOre: 0,
    soldIce: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    scanTarget: null,
    scanProgress: 0,
    harvestTarget: null,
    harvesting: false,
    docked: false,
    beaconOn: false,
    signalsRevealed: false,
    storm: { phase: 'none', frontX: -200 },
    popups: [],
    burstAt: null,
    won: false,
    lost: false,
    loseReason: '',
    log: [],
  };

  function addScore(kind, amount) {
    state.breakdown[kind] += amount;
    state.score += amount;
  }

  function logLine(text, kind = 'info') {
    const last = state.log[state.log.length - 1];
    if (last && last.text === text) return;
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    state.log.push({ stamp, text, kind });
    if (state.log.length > LOG_SIZE) state.log.shift();
  }

  function popup(x, y, text, kind) {
    state.popups.push({ x, y, text, kind, born: state.elapsed });
  }

  function reset() {
    ship.x = SHIP_START.x;
    ship.y = SHIP_START.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = SHIP_START.angle;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.thrusting = false;
    ship.boosting = false;
    state.score = 0;
    state.breakdown = { charting: 0, data: 0, cargo: 0, anomalies: 0, bonus: 0 };
    state.ore = 0;
    state.ice = 0;
    state.data = 0;
    state.soldOre = 0;
    state.soldIce = 0;
    state.timeLeft = MISSION_SECONDS;
    state.elapsed = 0;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.harvestTarget = null;
    state.docked = false;
    state.beaconOn = false;
    state.signalsRevealed = false;
    state.storm = { phase: 'none', frontX: -200 };
    state.popups = [];
    state.burstAt = null;
    state.won = false;
    state.lost = false;
    state.loseReason = '';
    patrolIndex = 0;
    state.log = [];
    for (const planet of sector.planets) {
      planet.scanned = false;
      planet.harvested = 0;
      planet.oreLeft = planet.ore;
      planet.iceLeft = planet.ice;
      planet.dataLeft = planet.data;
    }
    for (const anomaly of sector.anomalies) anomaly.found = false;
    logLine('SSV Kestrel on station. Eight worlds to chart, then come home.', 'info');
    logLine('Fuel is short: scoop Balmor, or dock at Vela Gate to refuel.', 'info');
    logLine('Five signals hide in the dark. A scan held near one reveals it.', 'info');
  }

  function scanRange() {
    return state.beaconOn ? BEACON_SCAN_RANGE : SHIP.scanRange;
  }

  function cargoUsed() {
    return state.ore + state.ice;
  }

  function cargoValue() {
    return Math.floor(state.ore) * SCORE.oreUnit + Math.floor(state.ice) * SCORE.iceUnit;
  }

  function finishScan(planet) {
    planet.scanned = true;
    addScore('charting', SCORE.scan);
    state.data += planet.dataLeft;
    addScore('data', planet.dataLeft * SCORE.dataUnit);
    planet.dataLeft = 0;
    logLine(`${planet.name} charted. ${planet.blurb}`, 'good');
    popup(planet.x, planet.y - planet.radius - 26, `+${SCORE.scan} CHARTED`, 'good');
    state.burstAt = { x: planet.x, y: planet.y, kind: 'chart' };
    if (chartedCount(sector) === sector.planets.length) {
      addScore('bonus', SCORE.chartBonus);
      logLine('Sector fully charted. Return to Vela Gate to complete the mission.', 'good');
    }
  }

  function sellCargo() {
    const value = cargoValue();
    if (value <= 0) return 0;
    state.soldOre += Math.floor(state.ore);
    state.soldIce += Math.floor(state.ice);
    state.ore = 0;
    state.ice = 0;
    addScore('cargo', value);
    logLine(`Cargo sold at Vela Gate: +${value} score. Hold empty.`, 'good');
    popup(sector.station.x, sector.station.y - 64, `+${value} CARGO SOLD`, 'good');
    return EVENT_SELL;
  }

  function updateStorm(dt, harmless) {
    if (harmless) return 0;
    const storm = state.storm;
    if (storm.phase === 'none' && state.elapsed >= STORM.warnAt) {
      storm.phase = 'warned';
      logLine('Solar storm inbound. Expect a push and slow scans in the front.', 'alert');
      return EVENT_STORM;
    }
    if (storm.phase === 'warned' && state.elapsed >= STORM.startAt) storm.phase = 'active';
    if (storm.phase === 'active') {
      const t = (state.elapsed - STORM.startAt) / STORM.seconds;
      storm.frontX = -160 + t * (1280 + 320);
      if (t >= 1) {
        storm.phase = 'done';
        logLine('Solar storm passed. The sector is quiet again.', 'info');
      }
    }
    void dt;
    return 0;
  }

  function inStormFront() {
    return state.storm.phase === 'active' && ship.x > state.storm.frontX - 170 && ship.x < state.storm.frontX + 30;
  }

  /**
   * One fixed step. `control` carries turn (-1, 0, 1), thrust, reverse, boost, and
   * whether scan and harvest are held. `navTarget` is a clicked point to steer
   * toward, or null. With `harmless` set (the title screen's attract patrol) the
   * ship flies its patrol loop on rails, but the clock, fuel and score stand still.
   */
  function step(dt, control, navTarget, harmless) {
    if (state.won || state.lost) return 0;
    let events = 0;
    state.elapsed += dt;
    state.popups = state.popups.filter((p) => state.elapsed - p.born < POPUP_SECONDS);
    if (harmless) {
      // Attract patrol: blend velocity toward the next waypoint at cruise speed
      // so the loop is smooth and never deflects off a rock.
      if (Math.hypot(patrol[patrolIndex].x - ship.x, patrol[patrolIndex].y - ship.y) < 70) {
        patrolIndex = (patrolIndex + 1) % patrol.length;
      }
      const goal = patrol[patrolIndex];
      const dx = goal.x - ship.x;
      const dy = goal.y - ship.y;
      const dist = Math.hypot(dx, dy) || 1;
      const blend = 1 - Math.exp(-1.9 * dt);
      ship.vx += ((dx / dist) * 125 - ship.vx) * blend;
      ship.vy += ((dy / dist) * 125 - ship.vy) * blend;
      const want = Math.atan2(ship.vy, ship.vx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += diff * Math.min(1, 3.4 * dt);
      ship.thrusting = true;
      ship.boosting = false;
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      if (ship.x < 0) ship.x += 1280;
      if (ship.x >= 1280) ship.x -= 1280;
      if (ship.y < 0) ship.y += 720;
      if (ship.y >= 720) ship.y -= 720;
      return events;
    }
    if (!harmless) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.lost = true;
        state.loseReason = 'MISSION CLOCK EXPIRED';
        logLine('Mission clock expired. The sector stays uncharted.', 'alert');
        return EVENT_LOSE;
      }
      events |= updateStorm(dt, harmless);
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
      if (!harmless) ship.fuel -= (ship.boosting ? SHIP.fuelBurnBoost : SHIP.fuelBurn) * dt;
      ship.thrusting = true;
    } else if (control.reverse === 1 && ship.fuel > 0) {
      ship.vx -= Math.cos(ship.angle) * power * 0.6 * dt;
      ship.vy -= Math.sin(ship.angle) * power * 0.6 * dt;
      if (!harmless) ship.fuel -= SHIP.fuelBurn * 0.6 * dt;
      ship.thrusting = true;
    }
    if (!harmless && ship.fuel <= 0) {
      ship.fuel = 0;
      state.lost = true;
      state.loseReason = 'OUT OF FUEL — STRANDED';
      logLine('Fuel exhausted. Kestrel drifts, dark, between the worlds.', 'alert');
      return events | EVENT_LOSE;
    }

    // The storm front shoves the ship sideways while it passes.
    if (inStormFront()) ship.vx += STORM.push * dt;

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

    // Bumping a planet or a rock costs hull and bounces the ship off.
    const bodies = [...sector.planets, ...sector.asteroids];
    for (const body of bodies) {
      const distance = Math.hypot(body.x - ship.x, body.y - ship.y);
      if (distance < body.radius + SHIP.radius && distance > 0) {
        const nx = (ship.x - body.x) / distance;
        const ny = (ship.y - body.y) / distance;
        ship.x = body.x + nx * (body.radius + SHIP.radius);
        ship.y = body.y + ny * (body.radius + SHIP.radius);
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 2 * into * nx;
          ship.vy -= 2 * into * ny;
          if (!harmless && speed > 130) {
            const cost = body.name ? 12 : 6;
            ship.hull -= cost;
            events |= EVENT_HIT;
            logLine(body.name ? `Hull scrape on ${body.name}. Hull ${Math.max(0, Math.round(ship.hull))}%.` : `Asteroid strike. Hull ${Math.max(0, Math.round(ship.hull))}%.`, 'alert');
            state.burstAt = { x: ship.x, y: ship.y, kind: 'hit' };
            if (ship.hull <= 0) {
              ship.hull = 0;
              state.lost = true;
              state.loseReason = 'HULL BREACH — SHIP LOST';
              logLine('Hull breach. Kestrel is lost.', 'alert');
              return events | EVENT_LOSE;
            }
          }
        }
      }
    }

    if (harmless) return events;

    // The gas giant refuels a ship that skims its bands.
    const balmor = sector.planets.find((p) => p.id === 'balmor');
    if (Math.hypot(balmor.x - ship.x, balmor.y - ship.y) < balmor.radius + 30) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 10 * dt);
    }

    // Docking at Vela Gate sells the cargo, refuels, repairs and, with a full chart, wins.
    const station = sector.station;
    const stationDistance = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (stationDistance < SHIP.dockRange && speed < 70) {
      if (!state.docked) {
        state.docked = true;
        events |= EVENT_DOCK;
        events |= sellCargo();
        logLine('Docked at Vela Gate. Tanks filling, hull patched.', 'info');
      }
      const damp = Math.exp(-3 * dt);
      ship.vx *= damp;
      ship.vy *= damp;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 34 * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 22 * dt);
      if (chartedCount(sector) === sector.planets.length && !state.won) {
        state.won = true;
        const timeBonus = Math.floor(state.timeLeft) * SCORE.timeBonusPerSecond;
        addScore('bonus', SCORE.dockBonus + timeBonus);
        logLine(`Mission complete. Sector charted, crew home. Time bonus +${timeBonus}.`, 'good');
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
      const factor = inStormFront() ? STORM.scanFactor : 1;
      state.scanProgress += (dt / SHIP.scanSeconds) * factor;
      if (state.scanProgress >= 1) {
        state.scanProgress = 0;
        finishScan(target);
        events |= EVENT_SCAN;
      }
    } else {
      state.scanProgress = 0;
    }

    // Harvesting: hold H near a charted planet to load ore and ice, hold space permitting.
    const harvest = target && target.scanned ? target : nearestPlanet(sector, ship.x, ship.y, SHIP.harvestRange);
    const space = SHIP.cargoMax - cargoUsed();
    state.harvestTarget = harvest && harvest.scanned && (harvest.oreLeft > 0 || harvest.iceLeft > 0) && space > 0 ? harvest : null;
    state.harvesting = false;
    if (state.harvestTarget && control.harvest) {
      state.harvesting = true;
      const take = Math.min(SHIP.harvestRate * dt, state.harvestTarget.oreLeft + state.harvestTarget.iceLeft, space);
      const total = state.harvestTarget.oreLeft + state.harvestTarget.iceLeft || 1;
      const oreTake = Math.min(state.harvestTarget.oreLeft, take * (state.harvestTarget.oreLeft / total));
      const iceTake = Math.min(state.harvestTarget.iceLeft, take - oreTake);
      state.harvestTarget.oreLeft -= oreTake;
      state.harvestTarget.iceLeft -= iceTake;
      state.harvestTarget.harvested += oreTake + iceTake;
      state.ore += oreTake;
      state.ice += iceTake;
      events |= EVENT_HARVEST;
      if (cargoUsed() >= SHIP.cargoMax - 0.01) logLine('Cargo hold full. Dock at Vela Gate to sell.', 'alert');
    }

    // Anomalies reveal themselves to a scan held near them.
    const anomaly = nearestAnomaly(sector, ship.x, ship.y, range, state.elapsed);
    if (anomaly && control.scan) {
      const at = anomalyPosition(anomaly, state.elapsed);
      const text = applyAnomaly(state, anomaly, addScore, logLine);
      popup(at.x, at.y - 34, text, 'find');
      state.burstAt = { x: at.x, y: at.y, kind: 'find' };
      events |= EVENT_ANOMALY;
    }

    return events;
  }

  /** The title screen's attract patrol: a slow loop past the near worlds. */
  const patrol = [
    { x: 470, y: 430 },
    { x: 845, y: 445 },
    { x: 850, y: 560 },
    { x: 655, y: 448 },
  ];
  let patrolIndex = 0;
  function attractControl() {
    // The patrol itself is flown inside step()'s harmless branch; the title
    // screen only needs an idle control to hand over.
    return { turn: 0, thrust: 0, reverse: 0, boost: 0, scan: false, harvest: false };
  }

  reset();
  return { state, sector, ship, reset, step, scanRange, cargoUsed, cargoValue, attractControl, inStormFront };
}
