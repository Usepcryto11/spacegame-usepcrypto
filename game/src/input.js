// Keyboard and mouse, in logical field coordinates. Arrow keys and WASD
// thrust; E or Space scans; F lands; Enter starts and restarts; a mouse
// click sets a nav beacon the ship flies to on its own.

import { FIELD } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    /** The last click in field coordinates, consumed by the game loop. */
    click: null,
    /** True while the pointer is over the canvas. */
    pointerIn: false,
    attach(onKey) {
      window.addEventListener('keydown', (event) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
          event.preventDefault();
        }
        if (!event.repeat) {
          keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
          onKey(event.key.length === 1 ? event.key.toLowerCase() : event.key);
        }
      });
      window.addEventListener('keyup', (event) => {
        keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      });
      canvas.addEventListener('pointerdown', (event) => {
        const rect = canvas.getBoundingClientRect();
        // The 1280x720 field is letterboxed inside the canvas: undo the same
        // scale and offset the renderer uses, or clicks land up to 40px off.
        const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
        const offsetX = (rect.width - FIELD.width * scale) / 2;
        const offsetY = (rect.height - FIELD.height * scale) / 2;
        const x = (event.clientX - rect.left - offsetX) / scale;
        const y = (event.clientY - rect.top - offsetY) / scale;
        input.click = { x, y };
      });
      canvas.addEventListener('pointerenter', () => { input.pointerIn = true; });
      canvas.addEventListener('pointerleave', () => { input.pointerIn = false; });
      // Losing the window must not leave a thruster stuck on.
      window.addEventListener('blur', () => keys.clear());
    },
  };
  return input;
}

/** The thrust vector the held keys ask for, or null when none are held. */
export function thrustFromKeys(keys) {
  let x = 0;
  let y = 0;
  if (keys.has('ArrowLeft') || keys.has('a')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('d')) x += 1;
  if (keys.has('ArrowUp') || keys.has('w')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('s')) y += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}
