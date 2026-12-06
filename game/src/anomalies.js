// The five hidden sites and what finding each one does. Every discovery changes
// the next move: fuel to burn, a longer scan, the hidden signals marked, time
// back on the clock, or a comet worth intercepting. The world calls
// applyAnomaly when a scan reveals a site; this file owns the effects.

import { SCORE, SHIP } from './config.js';

/**
 * Apply a found anomaly's effect to `state`. `addScore(kind, amount)` books the
 * points under a breakdown kind; `logLine(text, kind)` writes the discovery log.
 * Returns the floating popup text the renderer shows over the site.
 */
export function applyAnomaly(state, anomaly, addScore, logLine) {
  anomaly.found = true;
  addScore('anomalies', SCORE.anomaly);
  let popup = `+${SCORE.anomaly} DISCOVERY`;
  if (anomaly.effect === 'salvage') {
    state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + anomaly.bonus);
    popup = `+${anomaly.bonus} FUEL`;
  } else if (anomaly.effect === 'beacon') {
    state.beaconOn = true;
    popup = 'SCAN RANGE UP';
  } else if (anomaly.effect === 'probe') {
    state.signalsRevealed = true;
    state.data += anomaly.bonus;
    addScore('data', anomaly.bonus * SCORE.dataUnit);
    popup = `SIGNALS MARKED · +${anomaly.bonus} DATA`;
  } else if (anomaly.effect === 'rescue') {
    state.timeLeft += anomaly.bonus;
    popup = `CREW RESCUED · +${anomaly.bonus}s`;
  } else if (anomaly.effect === 'comet') {
    state.ice += 10;
    addScore('anomalies', anomaly.bonus);
    popup = `+${anomaly.bonus} · +10 ICE`;
  }
  logLine(anomaly.text, 'find');
  return popup;
}
