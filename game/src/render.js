// Every pixel of Sector Seven: the starfield, the worlds, the ship, the HUD
// (fuel, time, resources, chart list and the ship's log) and the title and
// end screens. All drawing is plain canvas 2D; nothing is loaded from the
// network, so the frame is the same offline as online.

import { FIELD, FONT, PALETTE } from './config.js';
import { chartedCount } from './sector.js';

const LEFT_PANEL = { x: 12, y: 56, width: 192, height: 616 };
const RIGHT_PANEL = { x: 1012, y: 56, width: 256, height: 616 };
const TOP_BAR = { x: 0, y: 0, width: FIELD.width, height: 46 };

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(next).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function drawStarfield(ctx, sector, time) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const nebula of sector.nebulae) {
    const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    gradient.addColorStop(0, nebula.colour);
    gradient.addColorStop(1, 'rgba(5, 7, 15, 0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = gradient;
    ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    ctx.globalAlpha = 1;
  }
  for (const star of sector.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.6 + star.twinkle);
    ctx.globalAlpha = twinkle * star.depth;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, sector, time) {
  const { x, y, radius } = sector.star;
  const glow = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 170, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 3.2, y - radius * 3.2, radius * 6.4, radius * 6.4);
  const body = ctx.createRadialGradient(x - radius * 0.25, y - radius * 0.25, radius * 0.1, x, y, radius);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, '#ffd166');
  body.addColorStop(1, '#ff9f1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SOL PRIME', x - 34, y + radius + 18);
  void time;
}

function drawRoute(ctx, sector) {
  ctx.save();
  ctx.strokeStyle = 'rgba(147, 163, 196, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.moveTo(sector.station.x, sector.station.y);
  for (const planet of sector.planets) ctx.lineTo(planet.x, planet.y);
  ctx.stroke();
  ctx.restore();
}

function drawPlanet(ctx, planet, time) {
  const { x, y, radius, look } = planet;
  if (look.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232, 238, 252, 0.4)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.7, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const body = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, radius * 0.15, x, y, radius);
  body.addColorStop(0, look.bands[1]);
  body.addColorStop(0.55, look.base);
  body.addColorStop(1, look.spots);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  // Bands and craters give each world a face of its own.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = look.bands[0];
  ctx.globalAlpha = 0.55;
  for (let band = 0; band < 3; band += 1) {
    const bandY = y - radius * 0.55 + band * radius * 0.55;
    ctx.fillRect(x - radius, bandY, radius * 2, radius * 0.16);
  }
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = look.spots;
  ctx.beginPath();
  ctx.arc(x + radius * 0.35, y - radius * 0.2, radius * 0.14, 0, Math.PI * 2);
  ctx.arc(x - radius * 0.3, y + radius * 0.35, radius * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Night side shading.
  const shade = ctx.createRadialGradient(x + radius * 0.6, y + radius * 0.6, radius * 0.2, x, y, radius * 1.25);
  shade.addColorStop(0, 'rgba(5, 7, 15, 0)');
  shade.addColorStop(1, 'rgba(5, 7, 15, 0.5)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(planet.name.toUpperCase(), x, y - radius - 8);
  if (planet.charted) {
    ctx.fillStyle = PALETTE.resource;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('✓ CHARTED', x, y + radius + 17);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('uncharted', x, y + radius + 17);
  }
  void time;
}

function drawSite(ctx, site, time) {
  if (!site.revealed) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = site.collected ? PALETTE.resource : PALETTE.accent;
  ctx.globalAlpha = site.collected ? 0.9 : 0.7 + 0.3 * pulse;
  const size = site.collected ? 6 : 8;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.restore();
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = site.collected ? PALETTE.resource : PALETTE.accent;
  const label = site.collected ? `${site.name} ✓` : site.name;
  // A dark pill behind the label keeps it readable where it crosses a planet.
  const labelWidth = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
  roundRect(ctx, site.x - labelWidth / 2 - 5, site.y - 25, labelWidth + 10, 15, 7);
  ctx.fill();
  ctx.fillStyle = site.collected ? PALETTE.resource : PALETTE.accent;
  ctx.fillText(label, site.x, site.y - 14);
}

function drawDepot(ctx, depot, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);
  ctx.save();
  ctx.translate(depot.x, depot.y);
  ctx.strokeStyle = PALETTE.fuel;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.75 + 0.25 * pulse;
  ctx.strokeRect(-13, -13, 26, 26);
  // A fuel droplet, drawn, not an emoji: it must render in any browser.
  ctx.fillStyle = PALETTE.fuel;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.quadraticCurveTo(7, 2, 0, 8);
  ctx.quadraticCurveTo(-7, 2, 0, -8);
  ctx.fill();
  ctx.restore();
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.fuel;
  // The label sits above the depot so it never collides with a planet below.
  ctx.fillText(`${depot.name} — FUEL`, depot.x, depot.y - 28);
}

function drawAnomaly(ctx, anomaly, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.save();
  ctx.globalAlpha = anomaly.charted ? 0.45 : 0.65 + 0.35 * pulse;
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.scan;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('?', anomaly.x, anomaly.y + 5);
  ctx.restore();
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.scan;
  ctx.fillText(anomaly.charted ? `${anomaly.name} ✓` : 'ANOMALY', anomaly.x, anomaly.y + 28);
}

function drawStation(ctx, station) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.fillStyle = '#8b93a3';
  ctx.fillRect(-22, -7, 44, 14);
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(-6, -12, 12, 5);
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.arc(16, 0, 4, 0, Math.PI * 2);
  ctx.arc(-16, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  // The label sits above the station, clear of the panels and the route.
  ctx.fillText('HOME STATION', station.x, station.y - 24);
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Engine flame, flickering while thrusting.
  if (ship.thrusting) {
    const flicker = 12 + Math.sin(time * 42) * 4 + Math.random() * 4;
    ctx.rotate(ship.angle);
    const flame = ctx.createLinearGradient(-10, 0, -10 - flicker - 12, 0);
    flame.addColorStop(0, '#ffe66d');
    flame.addColorStop(0.5, '#ff9f1c');
    flame.addColorStop(1, 'rgba(255, 71, 87, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flicker - 12, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ship.angle);
  }
  ctx.rotate(ship.angle);
  // The Kestrel: a dart hull with a gold spine and a glass cockpit.
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipTrim;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScanPulse(ctx, pulse) {
  if (pulse === null) return;
  const progress = pulse.t / 0.9;
  const radius = 12 + progress * 170;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress);
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = Math.max(0, 0.7 - progress);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, radius * 0.7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBeacon(ctx, ship) {
  if (ship.beacon === null) return;
  const { x, y } = ship.beacon;
  ctx.save();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 14, y);
  ctx.lineTo(x + 14, y);
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x, y + 14);
  ctx.stroke();
  ctx.restore();
}

function drawTopBar(ctx, state) {
  panel(ctx, TOP_BAR.x + 6, TOP_BAR.y + 5, TOP_BAR.width - 12, 38);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('SECTOR SEVEN', 22, 30);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('SS Kestrel · survey run', 150, 30);

  // Fuel gauge.
  const fuelX = 400;
  const fuelWidth = 220;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('FUEL', fuelX, 30);
  ctx.fillStyle = '#1a2238';
  roundRect(ctx, fuelX + 44, 18, fuelWidth, 14, 7);
  ctx.fill();
  const fuelFraction = Math.max(0, state.ship.fuel / 100);
  ctx.fillStyle = fuelFraction < 0.25 ? PALETTE.fuelLow : PALETTE.fuel;
  if (fuelFraction > 0) {
    roundRect(ctx, fuelX + 44, 18, fuelWidth * fuelFraction, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(`${Math.ceil(state.ship.fuel)}`, fuelX + 44 + fuelWidth + 8, 30);

  // Mission clock.
  const minutes = Math.floor(state.timeLeft / 60);
  const seconds = Math.floor(state.timeLeft % 60);
  const clock = `${minutes}:${String(seconds).padStart(2, '0')}`;
  ctx.fillStyle = state.timeLeft < 60 ? PALETTE.danger : PALETTE.time;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`◷ ${clock}`, 720, 30);

  // Score and chart progress.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`SCORE ${state.score}`, 1130, 30);
  ctx.fillStyle = PALETTE.resource;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`CHARTED ${chartedCount(state.sector)}/6`, 1258, 30);
  ctx.textAlign = 'left';
}

function drawLeftPanel(ctx, state) {
  const { x, y, width } = LEFT_PANEL;
  panel(ctx, x, y, width, 300);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('RESOURCES', x + 14, y + 24);
  const rows = [
    ['Ferrite', state.resources.ferrite, '#d97b4a'],
    ['Helium-3', state.resources.helium, '#4cc9f0'],
    ['Xenocrystals', state.resources.xeno, '#c77dff'],
    ['Data cores', state.resources.data, '#80ed99'],
  ];
  ctx.font = `13px ${FONT}`;
  rows.forEach(([label, value, colour], index) => {
    const rowY = y + 52 + index * 26;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 20, rowY - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, x + 32, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(String(value), x + width - 14, rowY);
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
  });

  panel(ctx, x, y + 316, width, 300);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('SECTOR CHART', x + 14, y + 340);
  ctx.font = `13px ${FONT}`;
  state.sector.planets.forEach((planet, index) => {
    const rowY = y + 368 + index * 28;
    ctx.fillStyle = planet.charted ? PALETTE.resource : PALETTE.muted;
    ctx.fillText(planet.charted ? '✓' : '○', x + 16, rowY);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(planet.name, x + 34, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    const status = planet.charted ? (planet.site.collected ? 'surveyed ✓' : planet.site.name) : '—';
    ctx.fillText(status, x + width - 12, rowY);
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText('Scan a world to reveal', x + 14, y + 556);
  ctx.fillText('its site. Land to survey it.', x + 14, y + 572);
  ctx.fillText('Depots refuel the Kestrel.', x + 14, y + 588);
}

function drawLogPanel(ctx, state) {
  const { x, y, width, height } = RIGHT_PANEL;
  panel(ctx, x, y, width, height);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText("SHIP'S LOG", x + 14, y + 24);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 34);
  ctx.lineTo(x + width - 14, y + 34);
  ctx.stroke();
  ctx.font = `12px ${FONT}`;
  let lineY = y + 54;
  // The timestamp column takes 38px; the text must wrap inside the rest.
  const maxWidth = width - 28 - 38;
  const colours = {
    info: PALETTE.text,
    scan: PALETTE.scan,
    find: PALETTE.resource,
    fuel: PALETTE.fuel,
    warn: PALETTE.danger,
  };
  for (const entry of state.log.slice(0, 8)) {
    const minutes = Math.floor(entry.at / 60);
    const seconds = Math.floor(entry.at % 60);
    const stamp = `${minutes}:${String(seconds).padStart(2, '0')}`;
    const lines = wrapText(ctx, entry.text, maxWidth);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(stamp, x + 14, lineY);
    ctx.fillStyle = colours[entry.kind] || PALETTE.text;
    lines.forEach((line, index) => {
      ctx.fillText(line, x + 52, lineY + index * 15);
    });
    lineY += lines.length * 15 + 9;
    if (lineY > y + height - 20) break;
  }
  if (state.log.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No entries yet. Fly to a', x + 14, lineY);
    ctx.fillText('world and press E to scan.', x + 14, lineY + 15);
  }
}

function drawHints(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  const hint = state.ship.docked !== null
    ? 'Docked — refuelling… (thrust to undock)'
    : state.ship.landing !== null
      ? 'Surveying the site… hold tight.'
      : 'WASD / Arrows — thrust · E — scan · F — land on a site · Click — set course · R — restart';
  ctx.fillText(hint, FIELD.width / 2, 708);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 64px ${FONT}`;
  ctx.fillText('SECTOR SEVEN', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Chart all six worlds before the sol runs out.', FIELD.width / 2, 292);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Fly the survey ship SS Kestrel. Scan worlds to reveal their sites,', FIELD.width / 2, 340);
  ctx.fillText('land to bring home Ferrite, Helium-3 and Xenocrystals — and mind the fuel.', FIELD.width / 2, 364);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText('WASD / Arrows thrust · E scan · F land · Click sets a course', FIELD.width / 2, 412);
  const blink = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', FIELD.width / 2, 470);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Best survey score: ${state.best}`, FIELD.width / 2, 506);
  }
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  const won = state.screen === 'win';
  ctx.fillStyle = won ? PALETTE.resource : PALETTE.danger;
  ctx.font = `700 52px ${FONT}`;
  ctx.fillText(won ? 'SECTOR CHARTED' : 'SURVEY FAILED', FIELD.width / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(
    won
      ? 'All six worlds are on the chart. The Kestrel flies home a hero.'
      : state.overReason || 'The survey is over.',
    FIELD.width / 2, 284,
  );
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  const lines = [
    `Final score: ${state.score}`,
    `Worlds charted: ${chartedCount(state.sector)}/6 · Sites surveyed: ${state.stats.landings} · Scans: ${state.stats.scans}`,
    `Ferrite ${state.resources.ferrite} · Helium-3 ${state.resources.helium} · Xenocrystals ${state.resources.xeno} · Data ${state.resources.data}`,
  ];
  if (won && state.winBonus) {
    lines.push(`Bonuses: fuel +${state.winBonus.fuelBonus} · time +${state.winBonus.timeBonus}`);
  }
  if (state.score > state.best) lines.push('A new best survey score!');
  lines.forEach((line, index) => ctx.fillText(line, FIELD.width / 2, 330 + index * 30));
  const blink = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 480);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Draw one whole frame: the sector, the ship and the HUD, then any screen. */
export function render(ctx, state, time) {
  const sector = state.sector;
  drawStarfield(ctx, sector, time);
  drawSun(ctx, sector, time);
  drawRoute(ctx, sector);
  drawStation(ctx, sector.station);
  for (const depot of sector.depots) drawDepot(ctx, depot, time);
  for (const anomaly of sector.anomalies) drawAnomaly(ctx, anomaly, time);
  for (const planet of sector.planets) {
    drawPlanet(ctx, planet, time);
    drawSite(ctx, planet.site, time);
  }
  drawParticles(ctx, state.particles);
  drawScanPulse(ctx, state.scanPulse);
  drawBeacon(ctx, state.ship);
  drawShip(ctx, state.ship, time);
  drawTopBar(ctx, state);
  drawLeftPanel(ctx, state);
  drawLogPanel(ctx, state);
  drawHints(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'win' || state.screen === 'over') drawEndScreen(ctx, state);
}
