// Scanning, landing and the discovery log: the verbs that turn flying into
// surveying. A scan answers what a world is; a landing brings its resources
// home; the log remembers both, and the score follows.

import { DEPOT, LAND, SCAN, SCORE, SHIP, SITE_YIELD } from './config.js';
import { mulberry32, randInt } from './random.js';
import { chartedCount } from './sector.js';
import { distanceTo } from './ship.js';

export const LOG_KINDS = {
  info: 'info',
  scan: 'scan',
  find: 'find',
  fuel: 'fuel',
  warn: 'warn',
};

/** Append a line to the ship's log, newest first, keeping the last 40. */
export function addLog(state, text, kind = LOG_KINDS.info) {
  state.log.unshift({ text, kind, at: state.elapsed });
  if (state.log.length > 40) state.log.length = 40;
}

/** The nearest planet or anomaly the ship can scan right now, or null. */
export function scannableTarget(state) {
  const ship = state.ship;
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.sector.planets) {
    if (planet.charted) continue;
    const d = distanceTo(ship, planet.x, planet.y) - planet.radius;
    if (d < SCAN.range && d < bestDistance) { best = { kind: 'planet', target: planet }; bestDistance = d; }
  }
  for (const anomaly of state.sector.anomalies) {
    if (anomaly.charted) continue;
    const d = distanceTo(ship, anomaly.x, anomaly.y);
    if (d < SCAN.range && d < bestDistance) { best = { kind: 'anomaly', target: anomaly }; bestDistance = d; }
  }
  return best;
}

/**
 * Fire a scan pulse at the nearest scannable target. Costs fuel, starts the
 * pulse animation; the answer lands when the pulse arrives (see
 * updateScanPulse). Returns true when a pulse was fired.
 */
export function tryScan(state, sfx) {
  if (state.scanPulse !== null || state.scanCooldown > 0) return false;
  const found = scannableTarget(state);
  if (found === null) {
    addLog(state, 'Scan found nothing in range — fly closer to a world.', LOG_KINDS.warn);
    state.scanCooldown = SCAN.cooldownSeconds;
    return false;
  }
  if (state.ship.fuel < SHIP.scanFuel) {
    addLog(state, 'Not enough fuel to scan. Find a depot.', LOG_KINDS.warn);
    return false;
  }
  state.ship.fuel -= SHIP.scanFuel;
  state.scanPulse = { x: found.target.x, y: found.target.y, t: 0, found };
  state.stats.scans += 1;
  sfx.scanPing();
  return true;
}

/** Advance a scan pulse; when it arrives, chart the target and log the find. */
export function updateScanPulse(state, dt, sfx) {
  const pulse = state.scanPulse;
  if (pulse === null) return;
  pulse.t += dt;
  if (pulse.t < SCAN.pulseSeconds) return;
  state.scanPulse = null;
  state.scanCooldown = SCAN.cooldownSeconds;
  const { kind, target } = pulse.found;
  if (kind === 'planet') {
    target.charted = true;
    target.site.revealed = true;
    state.score += SCORE.scanPlanet;
    addLog(state, `Charted ${target.name} — ${target.blurb}. Site found: ${target.site.name}.`, LOG_KINDS.scan);
    if (chartedCount(state.sector) === state.sector.planets.length) {
      finishSurvey(state, sfx);
    } else {
      sfx.discovery();
    }
  } else {
    target.charted = true;
    state.score += SCORE.scanAnomaly;
    state.resources.data += 1;
    addLog(state, `Anomaly charted: ${target.name}. ${target.blurb}`, LOG_KINDS.find);
    sfx.discovery();
  }
}

/** The nearest revealed, uncollected site the ship can land on, or null. */
export function landableSite(state) {
  const ship = state.ship;
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.sector.planets) {
    const site = planet.site;
    if (!site.revealed || site.collected) continue;
    const d = distanceTo(ship, site.x, site.y);
    if (d < LAND.range && d < bestDistance) { best = site; bestDistance = d; }
  }
  return best;
}

/** Touch down on the nearest landable site and start the survey. */
export function tryLand(state, sfx) {
  if (state.ship.landing !== null) return false;
  const site = landableSite(state);
  if (site === null) return false;
  state.ship.landing = { site, t: 0 };
  state.ship.beacon = null;
  sfx.land();
  addLog(state, `Touchdown at ${site.name}. Surveying…`, LOG_KINDS.info);
  return true;
}

/** Advance a landing survey; when it finishes, collect the site's yield. */
export function updateLanding(state, dt, sfx) {
  const landing = state.ship.landing;
  if (landing === null) return;
  landing.t += dt;
  // Ease the ship onto the site while the survey runs.
  const ship = state.ship;
  ship.x += (landing.site.x - ship.x) * Math.min(1, dt * 6);
  ship.y += (landing.site.y - ship.y) * Math.min(1, dt * 6);
  if (landing.t < LAND.surveySeconds) return;
  state.ship.landing = null;
  const site = landing.site;
  site.collected = true;
  const siteIndex = state.sector.planets.findIndex((planet) => planet.site === site);
  const rng = mulberry32(state.sector.seed * 131 + siteIndex * 17 + 5);
  const amount = randInt(rng, SITE_YIELD[site.kind].min, SITE_YIELD[site.kind].max);
  if (site.kind === 'ferrite') state.resources.ferrite += amount;
  if (site.kind === 'helium') state.resources.helium += amount;
  if (site.kind === 'xeno') state.resources.xeno += amount;
  site.yield = { kind: site.kind, amount };
  state.score += SCORE.landSite;
  state.stats.landings += 1;
  const label = site.kind === 'ferrite' ? 'Ferrite' : site.kind === 'helium' ? 'Helium-3' : 'Xenocrystals';
  addLog(state, `${site.name} surveyed: +${amount} ${label}. ${site.blurb}`, LOG_KINDS.find);
  sfx.collect();
}

/** Dock at a depot when close and genuinely thirsty; refuel while docked. */
export function updateDepot(state, dt, sfx) {
  const ship = state.ship;
  if (ship.docked !== null) {
    const depot = ship.docked;
    ship.x = depot.x;
    ship.y = depot.y + 34;
    ship.fuel = Math.min(100, ship.fuel + DEPOT.refillPerSecond * dt);
    if (ship.fuel >= 100) {
      ship.docked = null;
      // A grace period after undocking, so the ship can fly clear instead of
      // docking again the moment it burns a drop of fuel on the way out.
      state.depotCooldown = 3;
      addLog(state, `${depot.name} tanks full. Fly safe, Kestrel.`, LOG_KINDS.fuel);
      sfx.refuelDone();
    }
    return;
  }
  // Only a thirsty ship docks: a full ship flying past a depot must not be
  // sucked in, or it can never leave (undock, burn one drop, dock again).
  if (state.depotCooldown > 0 || ship.fuel >= 90 || ship.landing !== null) return;
  for (const depot of state.sector.depots) {
    if (distanceTo(ship, depot.x, depot.y) < DEPOT.range) {
      ship.docked = depot;
      ship.vx = 0;
      ship.vy = 0;
      ship.beacon = null;
      addLog(state, `Docked at ${depot.name}. Refuelling…`, LOG_KINDS.fuel);
      sfx.dock();
      return;
    }
  }
}

/** All six worlds charted: the sector is surveyed, bonuses are paid. */
export function finishSurvey(state, sfx) {
  if (state.screen !== 'play') return;
  state.screen = 'win';
  const fuelBonus = Math.round(state.ship.fuel) * SCORE.winFuelBonus;
  const timeBonus = Math.round(state.timeLeft) * SCORE.winTimeBonus;
  state.score += fuelBonus + timeBonus;
  state.winBonus = { fuelBonus, timeBonus };
  addLog(state, `SECTOR CHARTED — all six worlds surveyed. Bonus +${fuelBonus + timeBonus}.`, LOG_KINDS.find);
  sfx.win();
}
