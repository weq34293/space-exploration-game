// Every tuning number, colour and place name in one place. The sector is a fixed
// 1280x720 logical field; the renderer scales it to the window, so no rule below
// depends on the screen size. All art is drawn in code: no image files, no network.
//
// The look follows a mission-control design system: pure black canvas, hairline
// panels, uppercase display type with wide tracking, and colour spent only on
// data (amber fuel, cyan scan, green charted, red alert).

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission clock, in seconds: chart eight worlds and get home before it runs out. */
export const MISSION_SECONDS = 360;

/** The solar storm: warned at this second, sweeping for this long, pushing the ship +x. */
export const STORM = { warnAt: 115, startAt: 125, seconds: 26, push: 55, scanFactor: 0.45 };

export const SHIP = {
  radius: 18,
  turnSpeed: 3.4,
  thrust: 260,
  boostThrust: 420,
  drag: 0.32,
  maxSpeed: 320,
  fuelMax: 100,
  fuelBurn: 6.5,
  fuelBurnBoost: 13,
  hullMax: 100,
  scanRange: 170,
  scanSeconds: 2.4,
  harvestRange: 130,
  harvestRate: 9,
  dockRange: 70,
  cargoMax: 60,
};

export const STATION = { x: 655, y: 368, radius: 38, dockRadius: 84 };

/** Where the ship starts: just below Vela Gate, nose up. */
export const SHIP_START = { x: 655, y: 448, angle: -Math.PI / 2 };

/** The eight worlds of the Vela-9 sector. Each one is a place with its own art,
 *  resources and story line; temp/gravity feed the target readout while scanning. */
export const PLANETS = [
  { id: 'kethra', name: 'KETHRA', kind: 'Rust desert', art: 'desert', x: 398, y: 176, radius: 50, color: '#c65a3c', dark: '#7e2f1d', ore: 46, ice: 0, data: 6, temp: '38°C', gravity: '0.7g', blurb: 'Iron dunes under a thin red sky.' },
  { id: 'thess', name: 'THESS', kind: 'Jungle world', art: 'jungle', x: 640, y: 190, radius: 46, color: '#5da24a', dark: '#2e5c26', ore: 16, ice: 12, data: 15, temp: '29°C', gravity: '1.0g', blurb: 'Canopy signals repeat on a loop.' },
  { id: 'nerys', name: 'NERYS', kind: 'Ocean world', art: 'ocean', x: 878, y: 188, radius: 56, color: '#2e8fa8', dark: '#175263', ore: 8, ice: 36, data: 9, temp: '17°C', gravity: '0.9g', blurb: 'A single ocean, no land at all.' },
  { id: 'sova', name: 'SOVA', kind: 'Ice moon', art: 'ice', x: 392, y: 382, radius: 42, color: '#bcd8e8', dark: '#5f8296', ore: 6, ice: 44, data: 7, temp: '-64°C', gravity: '0.3g', blurb: 'Glaciers hide old impact glass.' },
  { id: 'morn', name: 'MORN', kind: 'Cratered rock', art: 'rock', x: 892, y: 382, radius: 40, color: '#9a9aa2', dark: '#4c4c52', ore: 30, ice: 4, data: 5, temp: '-12°C', gravity: '0.4g', blurb: 'A dead world with a live echo.' },
  { id: 'pyrae', name: 'PYRAE', kind: 'Volcanic world', art: 'volcanic', x: 575, y: 610, radius: 46, color: '#4a3436', dark: '#1d1214', ore: 38, ice: 0, data: 8, temp: '612°C', gravity: '1.2g', blurb: 'Lava rivers braid a black crust.' },
  { id: 'balmor', name: 'BALMOR', kind: 'Gas giant', art: 'gas', x: 700, y: 598, radius: 74, color: '#d9a45b', dark: '#8a5f28', ore: 0, ice: 20, data: 12, temp: '-108°C', gravity: '2.4g', blurb: 'Scoop fuel from its amber bands.' },
  { id: 'vesper', name: 'VESPER', kind: 'Ringed ice giant', art: 'ringed', x: 945, y: 588, radius: 50, color: '#7fc4c9', dark: '#2c5f66', ore: 4, ice: 30, data: 11, temp: '-196°C', gravity: '1.6g', blurb: 'Auroras crawl over a ring of ice.' },
];

/** Hidden sites: scanning near one reveals it. Each one changes the next move. */
export const ANOMALIES = [
  { id: 'freighter', name: 'DERELICT FREIGHTER', x: 518, y: 262, radius: 16, bonus: 25, effect: 'salvage', text: 'Derelict freighter found. A full fuel cell aboard: +25 fuel.' },
  { id: 'ruin', name: 'ALIEN RUIN', x: 818, y: 268, radius: 16, bonus: 0, effect: 'beacon', text: 'Alien ruin found. Its beacon wakes: scan range up from here on.' },
  { id: 'probe', name: 'LOST PROBE', x: 768, y: 468, radius: 14, bonus: 15, effect: 'probe', text: 'Lost probe recovered. Its charts mark every hidden signal: +15 data.' },
  { id: 'distress', name: 'DISTRESS SIGNAL', x: 502, y: 372, radius: 14, bonus: 20, effect: 'rescue', text: 'Stranded crew rescued. They share their charts: +20s on the clock.' },
  { id: 'comet', name: 'COMET VA-9', x: 300, y: 640, radius: 14, bonus: 30, effect: 'comet', text: 'Comet VA-9 intercepted. Rare ices, clean data: +30 score.' },
];

/** Comet VA-9 crosses the sector on this straight path, looping every `period` seconds. */
export const COMET_PATH = { x1: 300, y1: 640, x2: 1030, y2: 210, period: 170 };

export const SCORE = {
  scan: 20,
  dataUnit: 3,
  oreUnit: 2,
  iceUnit: 2,
  anomaly: 40,
  chartBonus: 60,
  dockBonus: 25,
  timeBonusPerSecond: 1,
};

export const PALETTE = {
  space: '#000000',
  panel: 'rgba(10, 10, 10, 0.86)',
  panelSolid: '#0a0a0a',
  hairline: '#3a3a3f',
  hairlineSoft: 'rgba(240, 240, 250, 0.14)',
  text: '#ffffff',
  mute: '#c9c9d4',
  dim: '#8a8a96',
  amber: '#ffb454',
  amberHot: '#ff8a3c',
  cyan: '#7dd8ff',
  green: '#7dff9e',
  red: '#ff6b5e',
  ship: '#ffb454',
  shipDark: '#c77f2a',
  shipWhite: '#f4f6fb',
  trail: 'rgba(255, 180, 84, 0.5)',
  scanRing: '#7dd8ff',
  navLine: '#7dd8ff',
  storm: '#ffd28a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Display type: a condensed industrial cut, uppercase with wide tracking. */
export const FONT_DISPLAY = '"Arial Narrow", Arial, Verdana, sans-serif';

/** Data readouts (log timestamps, distances, telemetry) set in mono: measurement, not decoration. */
export const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';
