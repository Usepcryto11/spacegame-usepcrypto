// Sector Seven — every tuning number, colour and name in one place.
// The sector is one fixed 1280x720 logical field; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Mission clock: one survey sol, in seconds. Chart every world before it ends. */
export const MISSION_SECONDS = 300;

export const SHIP = {
  radius: 13,
  /** Thrust acceleration, px per second squared. */
  accel: 300,
  /** Top speed, px per second. */
  maxSpeed: 330,
  /** How fast drift bleeds off when no thrust is applied. */
  drag: 0.22,
  /** Fuel burned per second of thrust. */
  fuelPerSecond: 0.85,
  /** Fuel burned by one scan pulse. */
  scanFuel: 2,
  startFuel: 100,
  maxFuel: 100,
};

export const SCAN = {
  /** How close the ship must be to scan a planet or anomaly. */
  range: 170,
  /** Seconds a scan pulse takes to travel out and answer. */
  pulseSeconds: 0.9,
  cooldownSeconds: 0.8,
};

export const LAND = {
  /** How close the ship must be to land on a revealed site. */
  range: 52,
  /** Seconds the survey takes once landed. */
  surveySeconds: 1.4,
};

export const DEPOT = {
  /** How close the ship must be to dock at a fuel depot. */
  range: 56,
  /** Fuel per second while docked. */
  refillPerSecond: 26,
};

export const SCORE = {
  scanPlanet: 50,
  scanAnomaly: 75,
  landSite: 120,
  winFuelBonus: 2,
  winTimeBonus: 1,
};

/** What each resource is worth when a site is surveyed. */
export const SITE_YIELD = {
  ferrite: { min: 18, max: 34 },
  helium: { min: 8, max: 16 },
  xeno: { min: 2, max: 5 },
};

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#1b2a5e',
  nebulaB: '#3d1a4d',
  nebulaC: '#0d3b34',
  star: '#ffffff',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2b3d66',
  text: '#e8eefc',
  muted: '#93a3c4',
  accent: '#ffd166',
  fuel: '#4cc9f0',
  fuelLow: '#ef476f',
  time: '#f2f2f2',
  resource: '#80ed99',
  danger: '#ef476f',
  scan: '#4cc9f0',
  ship: '#ffd166',
  shipTrim: '#f4f1de',
  thrust: '#ff9f1c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'sector-seven.best';
