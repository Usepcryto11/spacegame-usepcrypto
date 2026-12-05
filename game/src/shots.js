// The staged screenshot scenes behind ?shot=title|flight|discovery|charted.
// Each one plays the real rules forward from a fresh sector for a fixed
// number of steps, steered by a simple autopilot (fly to the nearest
// uncharted world, scan it, land on its site, refuel when thirsty), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. No sound is made while staging.

import { STEP } from './config.js';
import { createState, launch, stepWorld } from './main.js';
import { landableSite, scannableTarget } from './scan.js';
import { chartedCount } from './sector.js';
import { distanceTo, steerToward } from './ship.js';

/** A sound object that stays silent: screenshots need no audio. */
const silentSfx = {
  scanPing() {},
  discovery() {},
  land() {},
  collect() {},
  dock() {},
  refuelDone() {},
  win() {},
  over() {},
  click() {},
};

function resetState(state) {
  const fresh = createState(state.seed);
  Object.assign(state, fresh);
}

/** Where the autopilot wants to go next, in priority order. */
function autopilotTarget(state) {
  const ship = state.ship;
  if (ship.fuel < 28) {
    let depot = null;
    let bestDistance = Infinity;
    for (const candidate of state.sector.depots) {
      const d = distanceTo(ship, candidate.x, candidate.y);
      if (d < bestDistance) { depot = candidate; bestDistance = d; }
    }
    return { x: depot.x, y: depot.y, arrive: 40 };
  }
  for (const planet of state.sector.planets) {
    const site = planet.site;
    if (site.revealed && !site.collected) {
      return { x: site.x, y: site.y, arrive: 20 };
    }
  }
  for (const planet of state.sector.planets) {
    if (!planet.charted) {
      // Stop off at scan range on the near side, not inside the planet.
      const dx = ship.x - planet.x;
      const dy = ship.y - planet.y;
      const distance = Math.hypot(dx, dy) || 1;
      const standoff = planet.radius + 90;
      return {
        x: planet.x + (dx / distance) * standoff,
        y: planet.y + (dy / distance) * standoff,
        arrive: 30,
      };
    }
  }
  return null;
}

/**
 * One autopilot decision: land when a site is under the ship, scan when a
 * world is in range, otherwise thrust toward the next target.
 */
export function autopilotInput(state) {
  const ship = state.ship;
  if (ship.landing !== null || ship.docked !== null) {
    return { thrust: null, scan: false, land: false };
  }
  if (landableSite(state) !== null) {
    return { thrust: null, scan: false, land: true };
  }
  if (scannableTarget(state) !== null) {
    return { thrust: null, scan: true, land: false };
  }
  const target = autopilotTarget(state);
  if (target === null) return { thrust: null, scan: false, land: false };
  return { thrust: steerToward(ship, target.x, target.y), scan: false, land: false };
}

/** Run the autopilot for up to `maxSeconds`, stopping early when `done` says so. */
export function runAutopilot(state, maxSeconds, done) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (state.screen !== 'play') break;
    stepWorld(state, autopilotInput(state), STEP, silentSfx);
    if (done !== undefined && done(state)) break;
  }
}

/**
 * Run the autopilot with a snapshot every 10 simulated seconds, for tuning:
 * each line says where the ship is, what it is doing and what is left.
 * Used by the headless play-test through window.__sectorSeven.trace.
 */
export function traceAutopilot(state, maxSeconds) {
  const lines = [];
  const steps = Math.floor(maxSeconds / STEP);
  let nextMark = 0;
  for (let index = 0; index < steps; index += 1) {
    if (state.screen !== 'play') break;
    if (state.elapsed >= nextMark) {
      const target = autopilotTarget(state);
      lines.push(
        `t=${Math.round(state.elapsed)}s ship=${Math.round(state.ship.x)},${Math.round(state.ship.y)} ` +
        `fuel=${Math.round(state.ship.fuel)} charted=${chartedCount(state.sector)}/6 ` +
        `landings=${state.stats.landings} scans=${state.stats.scans} ` +
        `target=${target === null ? 'none' : `${Math.round(target.x)},${Math.round(target.y)}`} ` +
        `docked=${state.ship.docked !== null} landing=${state.ship.landing !== null}`,
      );
      nextMark += 10;
    }
    stepWorld(state, autopilotInput(state), STEP, silentSfx);
  }
  lines.push(
    `END t=${Math.round(state.elapsed)}s screen=${state.screen} score=${state.score} ` +
    `charted=${chartedCount(state.sector)}/6 landings=${state.stats.landings} fuel=${Math.round(state.ship.fuel)}`,
  );
  return lines;
}

/**
 * Set `state` to the named scene (title, flight, discovery or charted) and
 * hold it there for the screenshot.
 */
export function stageShot(name, state) {
  resetState(state);
  if (name === 'title') {
    // A few seconds of starfield behind the title screen.
    for (let index = 0; index < 3 / STEP; index += 1) state.elapsed += STEP;
    state.screen = 'title';
    return;
  }
  launch(state, silentSfx);
  if (name === 'flight') {
    // Mid-survey: three worlds charted, a site surveyed, the ship out on the
    // route with a full log — the richest single frame of the game.
    runAutopilot(state, 150, (current) => current.stats.scans >= 3);
    return;
  }
  if (name === 'discovery') {
    // Stop just after the first site is surveyed, log still fresh.
    runAutopilot(state, 150, (current) => current.stats.landings >= 1);
    for (let index = 0; index < 1.2 / STEP; index += 1) {
      stepWorld(state, { thrust: null, scan: false, land: false }, STEP, silentSfx);
    }
    return;
  }
  // charted: fly the whole survey until the win screen, or the sol ends.
  runAutopilot(state, 420, (current) => current.screen === 'win');
}
