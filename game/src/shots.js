// The screenshot scenes behind ?shot=title|survey|discovery|charted. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chart the nearest world, harvest it, detour to
// hidden signals, dock to sell and refuel), so the frame is what a real game
// looks like and the same seed always gives the same frame. The title scene
// runs the attract patrol instead: the sector alive, the mission unstarted.

import { SHIP, STEP } from './config.js';
import { anomalyPosition, chartedCount, nearestPlanet } from './sector.js';
import { EVENT_ANOMALY, EVENT_LOSE, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const TITLE_SECONDS = 4.3;
const SURVEY_LIMIT_SECONDS = 240;
const DISCOVERY_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 360;

/** Thrust against the velocity to slow down, turning toward the braking direction. */
function brakeControl(state) {
  const ship = state.ship;
  const back = Math.atan2(-ship.vy, -ship.vx);
  let backDiff = back - ship.angle;
  while (backDiff > Math.PI) backDiff -= Math.PI * 2;
  while (backDiff < -Math.PI) backDiff += Math.PI * 2;
  return { turn: Math.abs(backDiff) > 0.06 ? (backDiff > 0 ? 1 : -1) : 0, thrust: Math.abs(backDiff) < 1.1 ? 1 : 0, reverse: 0, boost: 0, scan: false, harvest: false };
}

/** Steer toward a point, braking on approach so the ship arrives slow. Boosts long legs. */
function steerTo(state, x, y) {
  const ship = state.ship;
  const want = Math.atan2(y - ship.y, x - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const distance = Math.hypot(x - ship.x, y - ship.y);
  const turn = Math.abs(diff) > 0.06 ? (diff > 0 ? 1 : -1) : 0;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (distance < 320 && speed > 70) return brakeControl(state);
  const aligned = Math.abs(diff) < 1.1;
  const thrust = distance > 46 && aligned ? 1 : 0;
  const boost = thrust === 1 && distance > 380 && Math.abs(diff) < 0.3 && ship.fuel > 42 ? 1 : 0;
  return { turn, thrust, reverse: 0, boost, scan: false, harvest: false };
}

/**
 * Set `world` to the named scene (title, survey, discovery or charted; any other
 * name is title), stepping `stepFx` beside the world so trails and particles
 * exist in the frame, and return the screen to draw and the best score to show.
 */
export function stageShot(name, world, stepFx) {
  const state = world.state;
  world.reset();
  if (name !== 'survey' && name !== 'discovery' && name !== 'charted') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, world.attractControl(), null, true);
      stepFx(STEP, state);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  let refuelMode = false;
  let anomalyFoundAt = -1;
  let harvestingSince = -1;

  /** One autopilot step: work the nearest goal, sell and refuel when needed. */
  function autopilot() {
    const ship = state.ship;
    const station = state.sector.station;
    const stationDistance = Math.hypot(station.x - ship.x, station.y - ship.y);
    const cargoFull = world.cargoUsed() >= SHIP.cargoMax - 0.01;
    if (ship.fuel < 32 || cargoFull) refuelMode = true;
    if (refuelMode && ship.fuel >= 95 && world.cargoUsed() < 1) refuelMode = false;
    if (chartedCount(state.sector) === state.sector.planets.length) refuelMode = true;
    if (refuelMode) {
      if (stationDistance < 12 && state.docked) return { turn: 0, thrust: 0, reverse: 0, boost: 0, scan: false, harvest: false };
      return steerTo(state, station.x, station.y);
    }
    // A hidden signal close by is worth the detour: fly to it and hold the scan.
    let signal = null;
    let signalDistance = 300;
    for (const anomaly of state.sector.anomalies) {
      if (anomaly.found) continue;
      const at = anomalyPosition(anomaly, state.elapsed);
      const distance = Math.hypot(at.x - ship.x, at.y - ship.y);
      if (distance < signalDistance) {
        signalDistance = distance;
        signal = at;
      }
    }
    const near = nearestPlanet(state.sector, ship.x, ship.y, world.scanRange());
    if (signal && (!near || near.scanned)) {
      const control = steerTo(state, signal.x, signal.y);
      if (signalDistance < world.scanRange()) control.scan = true;
      if (near && near.scanned && near.oreLeft + near.iceLeft > 0) control.harvest = true;
      return control;
    }
    // The nearest uncharted world, or a charted one nearby that still holds cargo.
    let goal = null;
    if (near && near.scanned && near.oreLeft + near.iceLeft > 0 && !cargoFull) goal = near;
    else {
      let goalDistance = Infinity;
      for (const planet of state.sector.planets) {
        if (planet.scanned) continue;
        const distance = Math.hypot(planet.x - ship.x, planet.y - ship.y);
        if (distance < goalDistance) {
          goalDistance = distance;
          goal = planet;
        }
      }
    }
    if (!goal) return steerTo(state, station.x, station.y);
    const surface = Math.hypot(goal.x - ship.x, goal.y - ship.y) - goal.radius;
    const nearest = nearestPlanet(state.sector, ship.x, ship.y, world.scanRange());
    const goalHasWork = !goal.scanned || goal.oreLeft + goal.iceLeft > 0;
    if (nearest === goal && goalHasWork && surface < world.scanRange()) {
      if (Math.hypot(ship.vx, ship.vy) > 60) return brakeControl(state);
      // Hold scan and harvest together: a signal hiding near this world reveals itself.
      return { turn: 0, thrust: 0, reverse: 0, boost: 0, scan: true, harvest: goal.scanned };
    }
    const control = steerTo(state, goal.x, goal.y);
    if (surface < world.scanRange()) control.scan = true;
    return control;
  }

  const limit = name === 'survey' ? SURVEY_LIMIT_SECONDS : name === 'discovery' ? DISCOVERY_LIMIT_SECONDS : END_LIMIT_SECONDS;
  let won = false;
  let over = false;
  let settleSteps = -1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(), null, false);
    stepFx(STEP, state);
    if (events & EVENT_ANOMALY) anomalyFoundAt = state.elapsed;
    if (state.harvesting && harvestingSince < 0) harvestingSince = state.elapsed;
    if (!state.harvesting) harvestingSince = -1;
    if (events & EVENT_WIN) {
      won = true;
      break;
    }
    if (events & EVENT_LOSE) {
      over = true;
      break;
    }
    if (name === 'survey') {
      const midScan = state.scanTarget && !state.scanTarget.scanned && state.scanProgress >= 0.5 && state.scanProgress <= 0.78;
      if (midScan && chartedCount(state.sector) >= 2 && world.cargoUsed() > 4) break;
    }
    if (name === 'discovery') {
      const freshFind = anomalyFoundAt > 0 && state.elapsed - anomalyFoundAt < 1.6;
      const beamLive = harvestingSince > 0 && state.elapsed - harvestingSince > 0.5;
      if (freshFind && beamLive && settleSteps < 0) settleSteps = Math.round(0.7 / STEP);
      if (anomalyFoundAt > 0 && state.elapsed - anomalyFoundAt > 2.0 && settleSteps < 0) settleSteps = 1;
      if (settleSteps > 0) {
        settleSteps -= 1;
        if (settleSteps === 0) break;
      }
    }
  }
  if (name === 'charted') return { screen: won ? SCREEN_WIN : SCREEN_OVER, best: state.score };
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
