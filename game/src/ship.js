// The survey ship: thrust, drift, fuel and the autopilot that steers it.
// Physics are plain Newtonian drift — thrust accelerates, nothing stops the
// ship but counter-thrust or drag — so a route is a decision about fuel.

import { FIELD, SHIP } from './config.js';

export function createShip(station) {
  return {
    x: station.x + 46,
    y: station.y - 10,
    vx: 0,
    vy: 0,
    /** Heading the nose points, in radians. */
    angle: -Math.PI / 2,
    fuel: SHIP.startFuel,
    thrusting: false,
    /** The mouse nav beacon, or null. */
    beacon: null,
    /** Landing in progress: { site, t } or null. */
    landing: null,
    /** Docked at a depot: the depot, or null. */
    docked: null,
  };
}

/**
 * One physics step. `thrust` is a unit vector (or null) from the keys, the
 * beacon autopilot or a shot autopilot; `thrust.power` (0..1, default 1)
 * scales the burn, so an autopilot can brake gently instead of banging the
 * engines on and off. `dt` is the fixed step in seconds.
 * Returns true while the engines are burning.
 */
export function stepShip(ship, thrust, dt) {
  ship.thrusting = false;
  if (ship.landing !== null || ship.docked !== null) {
    ship.vx = 0;
    ship.vy = 0;
    return false;
  }
  if (thrust !== null && ship.fuel > 0) {
    const length = Math.hypot(thrust.x, thrust.y);
    if (length > 0.01) {
      const nx = thrust.x / length;
      const ny = thrust.y / length;
      const power = thrust.power === undefined ? 1 : Math.max(0, Math.min(1, thrust.power));
      ship.vx += nx * SHIP.accel * power * dt;
      ship.vy += ny * SHIP.accel * power * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * power * dt);
      ship.thrusting = power > 0.05;
    }
  }
  // Cap speed, then drift.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector edge is a soft wall: bounce gently, never leave the map.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return ship.thrusting;
}

/**
 * Steer toward a point: the thrust vector that chases the point at a speed
 * matched to the distance, braking as it arrives. Used by the mouse beacon
 * and by the shot autopilot, so both fly the real rules.
 */
export function steerToward(ship, targetX, targetY) {
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 6) return null;
  // Chase the point at a speed matched to the distance, so the ship brakes
  // as it arrives instead of flying past it: no speed floor near the target.
  const wantSpeed = Math.min(SHIP.maxSpeed, distance * 1.5);
  const wantVx = (dx / distance) * wantSpeed;
  const wantVy = (dy / distance) * wantSpeed;
  const ax = wantVx - ship.vx;
  const ay = wantVy - ship.vy;
  const aLength = Math.hypot(ax, ay);
  if (aLength < 8) return null;
  // Full burn for a big correction, a gentle one near the target: the ship
  // settles on the point instead of oscillating past it.
  const power = Math.max(0.25, Math.min(1, aLength / 120));
  return { x: ax / aLength, y: ay / aLength, power };
}

/** Distance from the ship to a point. */
export function distanceTo(ship, x, y) {
  return Math.hypot(x - ship.x, y - ship.y);
}
