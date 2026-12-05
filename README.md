# Sector Seven — a space exploration game

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Usepcryto11/spacegame-usepcrypto/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Usepcryto11/spacegame-usepcrypto/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An entry for the [best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

## The game

You are the pilot of the survey ship **SS Kestrel**, sent to chart **Sector Seven** — six uncharted worlds strung along one sweeping route from Home Station to the dark edge, with one sol (300 seconds) on the clock.

- **Fly** with real drift: WASD or arrow keys thrust, and nothing stops the ship but counter-thrust. Click anywhere to set a course and the autopilot flies it.
- **Scan** (E or Space) when a world is in range: the pulse answers with what the world is, and reveals its survey site.
- **Land** (F, or click the site) to survey it and bring home **Ferrite**, **Helium-3** and **Xenocrystals** — the further out you go, the rarer the haul.
- **Mind the fuel**: thrust and scans burn it, and the mission ends when the tanks run dry. Two fuel depots sit along the route; dock to refuel.
- **Mind the clock**: chart all six worlds before the sol runs out. Fuel left and time left both pay a bonus on a full survey.

Two anomalies drift between the worlds — scan them for data cores and a bonus. Every scan, landing and refuel is written into the ship's log on the right of the screen.

## Play it

No build step, no network: open `game/index.html` in a desktop browser, or serve the folder with any static server (`node serve.ts`, then http://localhost:8080). Sound is synthesized in the browser with WebAudio; there are no audio files.

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per file: `config.js` (tuning), `random.js` (seeded RNG), `sector.js` (sector generation), `ship.js` (flight physics), `scan.js` (scanning, landing, the log), `audio.js` (synthesized sound), `input.js` (keyboard and mouse), `render.js` (all drawing and the HUD), `shots.js` (staged screenshot scenes), `main.js` (loop and screens).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — real renders of the game in a browser.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Built for the make.fun bounty **best-space-exploration-game-20261204-1200** by [@usepcrypto](https://github.com/Usepcryto11). MIT licensed.
