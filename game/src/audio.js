// All sound is synthesized with WebAudio — short bleeps and sweeps, no audio
// files. The context is created lazily on the first user gesture (or the
// first call) and every call is guarded, so a browser without audio, or a
// headless one, never breaks the game.

export function createSoundFX() {
  let context = null;

  function audio() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** One oscillator note: frequency slides from `from` to `to` over `seconds`. */
  function blip(from, to, seconds, type, gainValue, delay = 0) {
    const ctx = audio();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const start = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish; a failure here must never stop the game.
    }
  }

  return {
    /** The scan pulse leaving the ship. */
    scanPing() { blip(880, 220, 0.5, 'sine', 0.12); },
    /** A world answers the scan. */
    discovery() { blip(523, 523, 0.12, 'sine', 0.14); blip(784, 784, 0.2, 'sine', 0.14, 0.12); },
    /** Touchdown thud. */
    land() { blip(160, 60, 0.25, 'square', 0.1); },
    /** A site's yield comes aboard. */
    collect() { blip(660, 660, 0.1, 'triangle', 0.14); blip(880, 880, 0.14, 'triangle', 0.14, 0.09); blip(1320, 1320, 0.2, 'triangle', 0.12, 0.18); },
    /** Docking clunk. */
    dock() { blip(220, 180, 0.2, 'triangle', 0.12); },
    /** Tanks full. */
    refuelDone() { blip(440, 660, 0.25, 'sine', 0.12); },
    /** The sector is fully charted. */
    win() {
      [523, 659, 784, 1047].forEach((note, index) => blip(note, note, 0.3, 'sine', 0.13, index * 0.13));
    },
    /** Out of fuel, or the sol ran out. */
    over() { blip(330, 110, 0.7, 'sawtooth', 0.1); },
    /** A soft click for the title screen. */
    click() { blip(700, 700, 0.06, 'sine', 0.08); },
  };
}
