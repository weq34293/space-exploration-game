// The screenshot scenes behind ?shot=title|survey|discovery|charted. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (turn toward the next goal, thrust when far,
// brake on approach, scan and harvest when in range, dock to refuel when low and
// stay docked until the tanks are nearly full), so the frame is what a real game
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { nearestPlanet } from './sector.js';
import { EVENT_LOSE, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const TITLE_SECONDS = 6;
const SURVEY_SECONDS = 22;
const DISCOVERY_SECONDS = 150;
const END_LIMIT_SECONDS = 300;

/** Thrust against the velocity to slow down, turning toward the braking direction. */
function brakeControl(state) {
  const ship = state.ship;
  const back = Math.atan2(-ship.vy, -ship.vx);
  let backDiff = back - ship.angle;
  while (backDiff > Math.PI) backDiff -= Math.PI * 2;
  while (backDiff < -Math.PI) backDiff += Math.PI * 2;
  return { turn: Math.abs(backDiff) > 0.06 ? (backDiff > 0 ? 1 : -1) : 0, thrust: Math.abs(backDiff) < 1.1 ? 1 : 0, reverse: 0, boost: 0, scan: false, harvest: false };
}

/** Steer toward a point: the turn and thrust the autopilot applies this step.
 *  It brakes on approach so the ship arrives slow instead of bouncing off. */
function steerTo(state, x, y) {
  const ship = state.ship;
  const want = Math.atan2(y - ship.y, x - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const distance = Math.hypot(x - ship.x, y - ship.y);
  const turn = Math.abs(diff) > 0.06 ? (diff > 0 ? 1 : -1) : 0;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (distance < 350 && speed > 60) return brakeControl(state);
  const thrust = distance > 50 && Math.abs(diff) < 1.1 ? 1 : 0;
  return { turn, thrust, reverse: 0, boost: 0, scan: false, harvest: false };
}

/**
 * Set `world` to the named scene (title, survey, discovery or charted; any other
 * name is title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'survey' && name !== 'discovery' && name !== 'charted') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { turn: 0, thrust: 0, reverse: 0, boost: 0, scan: false, harvest: false }, null, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  // The autopilot's own memory: once it goes to refuel, it stays docked until
  // the tanks are nearly full instead of leaving at the first drop of fuel.
  let refuelMode = false;

  /** One autopilot step: fly the goal, scan it, harvest it, refuel when low. */
  function autopilot() {
    const ship = state.ship;
    const station = state.sector.station;
    const stationDistance = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (ship.fuel < 35) refuelMode = true;
    if (refuelMode && ship.fuel >= 90) refuelMode = false;
    if (refuelMode) {
      if (stationDistance < 10 && state.docked) return { turn: 0, thrust: 0, reverse: 0, boost: 0, scan: false, harvest: false };
      return steerTo(state, station.x, station.y);
    }
    // The nearest uncharted planet — unless a scanned world in reach still
    // holds resources, which is worth finishing before flying on.
    const near = nearestPlanet(state.sector, ship.x, ship.y, world.scanRange());
    let goal = null;
    if (near && near.scanned && near.oreLeft + near.iceLeft > 0) goal = near;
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
    // In scan range of the goal: hold still and work it — but only when the goal
    // is the nearest world and still has something to give. A charted, drained
    // world next door must not pin the ship in place.
    const nearest = nearestPlanet(state.sector, ship.x, ship.y, world.scanRange());
    const goalHasWork = !goal.scanned || goal.oreLeft + goal.iceLeft > 0;
    if (nearest === goal && goalHasWork && surface < world.scanRange()) {
      // Still arriving fast: brake first, work the planet once slow.
      if (Math.hypot(ship.vx, ship.vy) > 60) {
        const brake = brakeControl(state);
        brake.scan = false;
        brake.harvest = false;
        return brake;
      }
      return { turn: 0, thrust: 0, reverse: 0, boost: 0, scan: !goal.scanned, harvest: goal.scanned };
    }
    const control = steerTo(state, goal.x, goal.y);
    if (surface < world.scanRange()) control.scan = true;
    return control;
  }

  const limit = name === 'survey' ? SURVEY_SECONDS : name === 'discovery' ? DISCOVERY_SECONDS : END_LIMIT_SECONDS;
  let over = false;
  let won = false;
  // The discovery scene lingers 6 seconds past its trigger, so the ship harvests
  // the world it just charted and the frame shows resources, not just the find.
  let settleSteps = -1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(), null, false);
    if (events & EVENT_WIN) {
      won = true;
      break;
    }
    if (events & EVENT_LOSE) {
      over = true;
      break;
    }
    if (name === 'discovery') {
      const triggered = state.sector.anomalies.some((a) => a.found) && state.sector.planets.filter((p) => p.scanned).length >= 2;
      if (triggered && settleSteps < 0) settleSteps = Math.round(6 / STEP);
      if (settleSteps > 0) {
        settleSteps -= 1;
        if (settleSteps === 0) break;
      }
    }
  }
  if (name === 'charted') return { screen: won ? SCREEN_WIN : SCREEN_OVER, best: state.score };
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
