// Builds the battlefield for the chosen options and draws the lobby map.
import { $, app, hud, options, renderer } from './state.js';
import { Stage } from '../render/stage.js';
import { LENGTH } from '../sim/config.js';
import { Game } from '../sim/game.js';
import { honeycomb } from '../sim/honeycomb.js';
import { FOE, FONT, INK, PAL } from '../ui/colors.js';
import { drawAreas } from '../ui/sector-map.js';
import { HALF } from '../world/world.js';

/** Generate the battlefield for the current settings. The lobby flies over it, then the match uses it. */
export function buildBattlefield() {
  app.stage?.dispose();
  app.game = new Game({ seed: options.seed });
  app.game.startWeather(options.weather);
  app.game.startDay(options.time);
  app.stage = new Stage(renderer, app.game);
  app.solids = app.game.world.solids.length;
  hud.reset(app.stage.photographMap());
  app.rebuildTimer = null;
  const c = $('map');
  c.getContext('2d').drawImage(hud.map, 0, 0, c.width, c.height);
  drawSectorsOnMap(c);
}

/** Draw the sectors and home on the lobby map. */
function drawSectorsOnMap(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = (v) => ((v + HALF) / (HALF * 2)) * canvas.width;
  const at = (x, z) => [scale(x), scale(z)];
  const { hq, bases } = app.game.world;
  const sites = [hq, ...bases.slice(0, LENGTH[options.length][1])];
  const { areas } = honeycomb(sites);
  drawAreas(
    ctx,
    areas.map((area, i) => ({ area, look: i ? 'enemy' : 'home' })),
    at,
    3,
  );
  ctx.font = `600 25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  sites.forEach((site, i) => {
    ctx.fillStyle = i ? FOE : PAL;
    ctx.beginPath();
    ctx.arc(...at(site.x, site.z), 8, 0, 7);
    ctx.fill();
    const name = i ? `Sector ${'ABCDEFG'[i - 1]}` : 'Home';
    const [x, y] = at(areas[i].label.x, areas[i].label.z);
    const half = ctx.measureText(name).width / 2 + 10;
    ctx.fillStyle = 'rgba(11,15,19,.75)';
    ctx.beginPath();
    ctx.roundRect(x - half, y - 18, half * 2, 36, 9);
    ctx.fill();
    ctx.fillStyle = i ? INK : PAL;
    ctx.fillText(name, x, y + 1);
  });
}

/** Rebuild once the player has stopped changing options for a moment. */
export function rebuildSoon() {
  clearTimeout(app.rebuildTimer);
  $('map').classList.add('busy');
  app.rebuildTimer = setTimeout(() => {
    buildBattlefield();
    $('map').classList.remove('busy');
  }, 260);
}
