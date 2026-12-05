// The sector itself: a procedurally built star system from one seed — the
// star, six planets worth charting, their survey sites, two fuel depots and
// two anomalies. Nothing here moves; the ship moves through it.

import { mulberry32, randFloat, randInt, pick } from './random.js';

/** The six worlds of Sector Seven, in order of distance from the star. */
const PLANET_DEFS = [
  {
    name: 'Virelle', kind: 'rocky', blurb: 'a rust-red rocky world',
    siteName: 'Ferrite Ridge', siteKind: 'ferrite',
    siteBlurb: 'Open ferrite seams glint along a canyon ridge.',
  },
  {
    name: 'Tethys-9', kind: 'ocean', blurb: 'a blue ocean world',
    siteName: 'Sunken Relay', siteKind: 'helium',
    siteBlurb: 'A drowned relay station still vents helium-3.',
  },
  {
    name: 'Kargath', kind: 'volcanic', blurb: 'a volcanic ember world',
    siteName: 'Magma Vents', siteKind: 'ferrite',
    siteBlurb: 'Cooling lava tubes hide rich ferrite veins.',
  },
  {
    name: 'Ilya', kind: 'ice', blurb: 'a pale ice world',
    siteName: 'Frozen Signal', siteKind: 'helium',
    siteBlurb: 'A signal frozen in the ice repeats every 11 seconds.',
  },
  {
    name: 'Ostram', kind: 'gas', blurb: 'a banded gas giant',
    siteName: 'Storm Eye', siteKind: 'xeno',
    siteBlurb: 'Xenocrystals ride the calm eye of the great storm.',
  },
  {
    name: 'Nyx', kind: 'dark', blurb: 'a dark world at the edge',
    siteName: 'The Hollow', siteKind: 'xeno',
    siteBlurb: 'Something hollowed this world out. Crystals line the walls.',
  },
];

const ANOMALY_NAMES = ['Drifting Ark', 'Silent Beacon'];
const ANOMALY_BLURBS = [
  'A derelict ark, cold for a century. Its archive core is intact.',
  'A beacon that answers no hail. Its log holds star charts of worlds not on any map.',
];

/** Planet look per kind: base colour, band colours, crater shade, ring or none. */
const PLANET_LOOK = {
  rocky: { base: '#b4552d', bands: ['#8a3a20', '#d97b4a'], spots: '#6e2f18', ring: false },
  ocean: { base: '#2a6fb0', bands: ['#1d4f80', '#57a8dd'], spots: '#173f63', ring: false },
  volcanic: { base: '#7a1f1f', bands: ['#4d1010', '#e25822'], spots: '#ffb347', ring: false },
  ice: { base: '#cfe8f5', bands: ['#9cc8e2', '#ffffff'], spots: '#7fb2d9', ring: false },
  gas: { base: '#c99a5b', bands: ['#a87c46', '#e8c88f', '#8f6a3d'], spots: '#6e4f2a', ring: true },
  dark: { base: '#3a3f5c', bands: ['#232842', '#565d85'], spots: '#141830', ring: true },
};

/**
 * Build the sector for `seed`. Positions are fixed by the seed (planets sit
 * on a loose arc so the route out and back is a real decision); the small
 * jitter, starfield and yields vary with it.
 */
export function generateSector(seed) {
  const rng = mulberry32(seed);
  const star = { x: 252, y: 108, radius: 40 };

  // The six worlds lie along one sweeping survey route from the home
  // station (bottom-left) to the dark edge (top-right), so every leg is a
  // choice about fuel and time; the seed only jitters their exact spots.
  const planets = PLANET_DEFS.map((def, index) => {
    const t = index / (PLANET_DEFS.length - 1);
    const x = 265 + t * 690 + randFloat(rng, -22, 22);
    const y = 585 - t * 400 + Math.sin(t * Math.PI) * 60 + randFloat(rng, -18, 18);
    const radius = 26 + index * 4 + randInt(rng, 0, 6);
    const siteAngle = randFloat(rng, 0, Math.PI * 2);
    const siteDistance = radius + 34 + randInt(rng, 0, 18);
    return {
      id: `planet-${index}`,
      name: def.name,
      kind: def.kind,
      blurb: def.blurb,
      x: Math.round(Math.max(240, Math.min(960, x))),
      y: Math.round(Math.max(120, Math.min(630, y))),
      radius,
      look: PLANET_LOOK[def.kind],
      charted: false,
      site: {
        id: `site-${index}`,
        name: def.siteName,
        kind: def.siteKind,
        blurb: def.siteBlurb,
        x: 0, // filled below, relative to the planet
        y: 0,
        angle: siteAngle,
        distance: siteDistance,
        revealed: false,
        collected: false,
        yield: null,
      },
    };
  });
  for (const planet of planets) {
    planet.site.x = Math.round(planet.x + Math.cos(planet.site.angle) * planet.site.distance);
    planet.site.y = Math.round(planet.y + Math.sin(planet.site.angle) * planet.site.distance);
    // Keep every site inside the open play area, clear of the HUD panels.
    planet.site.x = Math.max(220, Math.min(995, planet.site.x));
    planet.site.y = Math.max(70, Math.min(665, planet.site.y));
  }

  // Clear of the left HUD panel: the station sits in the open play area.
  const station = { x: 255, y: 625, name: 'Home Station Kestrel' };

  const depots = [
    { id: 'depot-0', name: 'Depot K-2', x: 470, y: 430, kind: 'depot' },
    { id: 'depot-1', name: 'Depot K-7', x: 880, y: 470, kind: 'depot' },
  ];

  const anomalies = ANOMALY_NAMES.map((name, index) => ({
    id: `anomaly-${index}`,
    name,
    blurb: ANOMALY_BLURBS[index],
    x: index === 0 ? 420 : 830,
    y: index === 0 ? 175 : 540,
    kind: 'anomaly',
    charted: false,
  }));

  // Background stars: three depths, the far ones dimmer and smaller.
  const stars = [];
  for (let index = 0; index < 190; index += 1) {
    stars.push({
      x: randFloat(rng, 0, 1280),
      y: randFloat(rng, 0, 720),
      depth: pick(rng, [0.4, 0.7, 1]),
      size: randFloat(rng, 0.6, 1.9),
      twinkle: randFloat(rng, 0, Math.PI * 2),
    });
  }

  // Slow nebula clouds, placed by the seed.
  const nebulae = [
    { x: randFloat(rng, 700, 1100), y: randFloat(rng, 60, 260), radius: randFloat(rng, 220, 320), colour: '#1b2a5e' },
    { x: randFloat(rng, 500, 900), y: randFloat(rng, 420, 620), radius: randFloat(rng, 200, 300), colour: '#3d1a4d' },
    { x: randFloat(rng, 80, 420), y: randFloat(rng, 240, 460), radius: randFloat(rng, 180, 260), colour: '#0d3b34' },
  ];

  return { seed, star, planets, station, depots, anomalies, stars, nebulae };
}

/** How many planets are charted in this sector. */
export function chartedCount(sector) {
  return sector.planets.filter((planet) => planet.charted).length;
}

/** Every survey site in the sector, flat, for the log and the chart panel. */
export function allSites(sector) {
  return sector.planets.map((planet) => planet.site);
}
