// Every tuning number, colour and place name in one place. The sector is a fixed
// 1280x720 logical field; the renderer scales it to the window, so no rule below
// depends on the screen size. All art is drawn in code: no image files, no network.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission clock, in seconds: chart the sector and get home before it runs out. */
export const MISSION_SECONDS = 300;

export const SHIP = {
  radius: 15,
  turnSpeed: 3.0,
  thrust: 210,
  boostThrust: 340,
  drag: 0.35,
  maxSpeed: 260,
  fuelMax: 100,
  fuelBurn: 7.5,
  fuelBurnBoost: 15,
  hullMax: 100,
  scanRange: 150,
  scanSeconds: 2.2,
  harvestRange: 110,
  harvestRate: 6,
  dockRange: 64,
};

export const STATION = { x: 640, y: 360, radius: 34, dockRadius: 78 };

/** The six worlds of the Vela-9 sector. Orbit is where the planet sits; each one is
 *  a place with its own colour, resources and story line in the log. */
export const PLANETS = [
  { id: 'kethra', name: 'KETHRA', kind: 'Rust desert', x: 210, y: 150, radius: 46, color: '#c65a3c', dark: '#7e2f1d', ore: 42, ice: 0, data: 6, blurb: 'Iron dunes under a thin red sky.' },
  { id: 'nerys', name: 'NERYS', kind: 'Ocean world', x: 1000, y: 150, radius: 52, color: '#2e8fa8', dark: '#175263', ore: 8, ice: 34, data: 9, blurb: 'A single ocean, no land at all.' },
  { id: 'balmor', name: 'BALMOR', kind: 'Gas giant', x: 1080, y: 560, radius: 74, color: '#d9a45b', dark: '#8a5f28', ore: 0, ice: 18, data: 12, blurb: 'Scoop fuel from its amber bands.' },
  { id: 'sova', name: 'SOVA', kind: 'Ice moon', x: 240, y: 500, radius: 38, color: '#bcd8e8', dark: '#5f8296', ore: 6, ice: 40, data: 7, blurb: 'Glaciers hide old impact glass.' },
  { id: 'thess', name: 'THESS', kind: 'Jungle world', x: 620, y: 92, radius: 44, color: '#5da24a', dark: '#2e5c26', ore: 14, ice: 10, data: 15, blurb: 'Canopy signals repeat on a loop.' },
  { id: 'morn', name: 'MORN', kind: 'Cratered rock', x: 900, y: 330, radius: 34, color: '#8d8d94', dark: '#4c4c52', ore: 26, ice: 4, data: 5, blurb: 'A dead world with a live echo.' },
];

/** Hidden sites: scanning near one reveals it. Each one changes the next move. */
export const ANOMALIES = [
  { id: 'freighter', name: 'DERELICT FREIGHTER', x: 420, y: 470, radius: 16, bonus: 25, effect: 'salvage', text: 'Derelict freighter found. Salvage crews report a full fuel cell: +25 fuel.' },
  { id: 'ruin', name: 'ALIEN RUIN', x: 1080, y: 430, radius: 16, bonus: 0, effect: 'beacon', text: 'Alien ruin found. Its beacon wakes up: scan range up from here on.' },
  { id: 'comet', name: 'COMET VA-9', x: 520, y: 620, radius: 14, bonus: 30, effect: 'score', text: 'Comet VA-9 charted. Rare ices, clean data: +30 score.' },
];

export const SCORE = { scan: 20, harvestUnit: 1, anomaly: 40, chartBonus: 50, dockBonus: 25 };

export const PALETTE = {
  space: '#070b14',
  spaceEdge: '#0d1526',
  panel: 'rgba(8, 14, 26, 0.88)',
  panelEdge: '#2a3a52',
  text: '#e8eef7',
  muted: '#93a3b8',
  dim: '#8494a9',
  amber: '#ffb454',
  cyan: '#7dd8ff',
  green: '#7dff9e',
  red: '#ff6b5e',
  ship: '#ffb454',
  shipDark: '#c77f2a',
  trail: 'rgba(255, 180, 84, 0.55)',
  scanRing: '#7dd8ff',
  navLine: '#7dd8ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Data readouts (log timestamps, chart distances) set in mono: measurement, not decoration. */
export const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';
