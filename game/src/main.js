// Sector Seven — the game loop: one fixed-step simulation, the screens, the
// mouse and keyboard wiring, and the staged screenshot scenes (?shot=).
// The same stepWorld runs for a human player and for the shot autopilot, so
// every screenshot is a frame a real game can reach.

import { BEST_KEY, FIELD, MISSION_SECONDS, STEP } from './config.js';
import { createSoundFX } from './audio.js';
import { createInput, thrustFromKeys } from './input.js';
import { render } from './render.js';
import { addLog, landableSite, scannableTarget, tryLand, tryScan, updateDepot, updateLanding, updateScanPulse, LOG_KINDS } from './scan.js';
import { generateSector } from './sector.js';
import { createShip, stepShip, steerToward } from './ship.js';
import { stageShot, traceAutopilot } from './shots.js';

/** A fresh game state for `seed`. */
export function createState(seed) {
  const sector = generateSector(seed);
  const ship = createShip(sector.station);
  const state = {
    seed,
    screen: 'title',
    sector,
    ship,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    score: 0,
    resources: { ferrite: 0, helium: 0, xeno: 0, data: 0 },
    log: [],
    scanPulse: null,
    scanCooldown: 0,
    particles: [],
    stats: { scans: 0, landings: 0, distanceFlown: 0 },
    overReason: null,
    winBonus: null,
    best: 0,
    fuelOutTimer: 0,
    /** Seconds left in which docking is disabled after an undock. */
    depotCooldown: 0,
  };
  try {
    state.best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    state.best = 0;
  }
  return state;
}

/** Start a fresh run from the title screen's launch. */
export function launch(state, sfx) {
  const fresh = createState(state.seed);
  fresh.screen = 'play';
  fresh.best = state.best;
  Object.assign(state, fresh);
  addLog(state, 'Kestrel away from Home Station. Six worlds to chart, one sol to do it.', LOG_KINDS.info);
  sfx.click();
}

/** A burst of sparks at a discovery, for the eye and the screenshots. */
function spawnBurst(state, x, y, colour, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.7,
      maxLife: 0.7,
      size: 1.5 + Math.random() * 2,
      colour,
    });
  }
}

/** Exhaust puffs behind the ship while it burns. */
function spawnExhaust(state) {
  const ship = state.ship;
  const backX = ship.x - Math.cos(ship.angle) * 12;
  const backY = ship.y - Math.sin(ship.angle) * 12;
  state.particles.push({
    x: backX + (Math.random() - 0.5) * 4,
    y: backY + (Math.random() - 0.5) * 4,
    vx: -Math.cos(ship.angle) * 40 + (Math.random() - 0.5) * 20,
    vy: -Math.sin(ship.angle) * 40 + (Math.random() - 0.5) * 20,
    life: 0.4,
    maxLife: 0.4,
    size: 2 + Math.random() * 2,
    colour: '#ff9f1c',
  });
}

/**
 * One fixed simulation step. `input` is { thrust, scan, land }; thrust is a
 * unit vector or null. Returns nothing; the state carries everything.
 */
export function stepWorld(state, input, dt, sfx) {
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  if (state.depotCooldown > 0) state.depotCooldown -= dt;

  const ship = state.ship;
  const beforeX = ship.x;
  const beforeY = ship.y;

  // Thrust: keys first, then the mouse beacon's autopilot.
  let thrust = input.thrust;
  if (thrust === null && ship.beacon !== null && ship.landing === null && ship.docked === null) {
    const dx = ship.beacon.x - ship.x;
    const dy = ship.beacon.y - ship.y;
    const beaconDistance = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    // The beacon clears only once the ship has actually arrived, slow: a
    // fast fly-by keeps steering, so the ship turns and comes back instead
    // of drifting on past its destination.
    if (beaconDistance < 18 && speed < 50) {
      ship.beacon = null;
      // Station-keeping: the autopilot kills the arrival drift, so the ship
      // stays where it was sent instead of sliding on past its destination.
      ship.vx *= 0.05;
      ship.vy *= 0.05;
    } else {
      thrust = steerToward(ship, ship.beacon.x, ship.beacon.y);
    }
  }
  if (stepShip(ship, thrust, dt) && state.particles.length < 240) spawnExhaust(state);
  state.stats.distanceFlown += Math.hypot(ship.x - beforeX, ship.y - beforeY);

  if (input.scan) tryScan(state, sfx);
  if (input.land) tryLand(state, sfx);

  const logBefore = state.log.length;
  updateScanPulse(state, dt, sfx);
  updateLanding(state, dt, sfx);
  updateDepot(state, dt, sfx);
  // A fresh discovery in the log gets a burst of sparks where the ship is.
  for (let index = logBefore; index < state.log.length; index += 1) {
    if (state.log[index].kind === 'find') {
      spawnBurst(state, ship.x, ship.y, '#80ed99', 26);
      break;
    }
  }

  // Particles drift and fade.
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);

  // Out of fuel: three seconds of drift, then the survey is over.
  if (ship.fuel <= 0 && ship.docked === null) {
    state.fuelOutTimer += dt;
    if (state.fuelOutTimer > 3) endRun(state, 'Out of fuel — the Kestrel drifts dark among the stars.', sfx);
  } else {
    state.fuelOutTimer = 0;
  }

  // The sol ran out.
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endRun(state, 'The sol ran out with worlds still uncharted.', sfx);
  }
}

function endRun(state, reason, sfx) {
  if (state.screen !== 'play') return;
  state.screen = 'over';
  state.overReason = reason;
  addLog(state, reason, LOG_KINDS.warn);
  sfx.over();
  saveBest(state);
}

function saveBest(state) {
  if (state.score <= state.best) return;
  state.best = state.score;
  try {
    window.localStorage.setItem(BEST_KEY, String(state.best));
  } catch {
    // Best score is a nicety; losing it never matters.
  }
}

/**
 * A click during play: on a landable site it lands; on a revealed site it
 * sets a course for that site; on a scannable world it scans; anywhere else
 * it sets the nav beacon the ship flies to.
 */
export function handleClick(state, x, y, sfx) {
  if (state.screen === 'title') {
    launch(state, sfx);
    return;
  }
  if (state.screen === 'win' || state.screen === 'over') {
    launch(state, sfx);
    return;
  }
  const ship = state.ship;
  if (ship.landing !== null || ship.docked !== null) return;
  const site = landableSite(state);
  if (site !== null && Math.hypot(site.x - x, site.y - y) < 40) {
    tryLand(state, sfx);
    return;
  }
  // A click on a revealed site means "fly there", even when its planet sits
  // close enough to scan: the site is the smaller, nearer target.
  for (const planet of state.sector.planets) {
    const candidate = planet.site;
    if (candidate.revealed && !candidate.collected && Math.hypot(candidate.x - x, candidate.y - y) < 40) {
      ship.beacon = { x: candidate.x, y: candidate.y };
      return;
    }
  }
  const target = scannableTarget(state);
  if (target !== null) {
    const body = target.target;
    if (Math.hypot(body.x - x, body.y - y) < body.radius + 30) {
      tryScan(state, sfx);
      return;
    }
  }
  ship.beacon = { x, y };
}

/** One line the play-test driver and screen readers read. */
export function statusLine(state) {
  const ship = state.ship;
  return [
    `screen=${state.screen}`,
    `fuel=${Math.ceil(ship.fuel)}`,
    `time=${Math.ceil(state.timeLeft)}`,
    `score=${state.score}`,
    `charted=${state.sector.planets.filter((planet) => planet.charted).length}/6`,
    `landings=${state.stats.landings}`,
    `scans=${state.stats.scans}`,
    `log=${state.log.length}`,
    `ship=${Math.round(ship.x)},${Math.round(ship.y)}`,
  ].join(' ');
}

function boot() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 20261205);
  const shot = params.get('shot');
  const sfx = createSoundFX();
  const state = createState(seed);
  state.elapsed = 0;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const scale = Math.min(width / FIELD.width, height / FIELD.height) * ratio;
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  }
  window.addEventListener('resize', resize);
  resize();

  // A handle for the headless play-test: the live state, read-only enough.
  window.__sectorSeven = {
    state,
    launch: () => launch(state, sfx),
    step: (input, dt) => stepWorld(state, input, dt, sfx),
    click: (x, y) => handleClick(state, x, y, sfx),
    status: () => statusLine(state),
    trace: (seconds) => traceAutopilot(state, seconds),
  };

  if (shot !== null) {
    // A staged screenshot: play the real rules forward, then hold the frame.
    stageShot(shot, state);
    render(ctx, state, state.elapsed);
    status.textContent = statusLine(state);
    return;
  }

  const input = createInput(canvas);
  input.attach((key) => {
    if (key === 'Enter') {
      if (state.screen === 'title' || state.screen === 'win' || state.screen === 'over') launch(state, sfx);
    }
    if (key === 'r' || key === 'R') {
      if (state.screen !== 'title') launch(state, sfx);
    }
    if (key === 'e' || key === ' ') {
      if (state.screen === 'play') tryScan(state, sfx);
    }
    if (key === 'f') {
      if (state.screen === 'play') tryLand(state, sfx);
    }
  });

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    const thrust = thrustFromKeys(input.keys);
    // A held thrust key cancels the beacon; a click sets it.
    if (thrust !== null) state.ship.beacon = null;
    while (accumulator >= STEP) {
      if (input.click !== null) {
        handleClick(state, input.click.x, input.click.y, sfx);
        input.click = null;
      }
      stepWorld(state, { thrust, scan: false, land: false }, STEP, sfx);
      accumulator -= STEP;
    }
    render(ctx, state, state.elapsed);
    status.textContent = statusLine(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
