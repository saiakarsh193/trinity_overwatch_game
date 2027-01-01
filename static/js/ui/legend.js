// HUD: the legend of the full map. It opens on a button and scrolls when it is taller than the view.
import { clamp } from '../world/maths.js';
import { DIM, FOE, FUSED, INK, LASER, PAL, RADAR, WARN } from './colors.js';
import { rangeKinds } from './ranges.js';
import { DROP } from '../sim/config.js';

/** One row: how to draw the sample, then its name. A row with one entry is a heading. */
function rowsFor(hud, kind, em) {
  const vehicle = (k) => (x, y) => hud.vehicleIcon(x, y, 0, k === kind ? INK : PAL, k, em * 0.72);
  const enemy =
    (type, color = FOE) =>
    (x, y) =>
      hud.enemyIcon(x, y, type, color, em, true);
  const task = (name, color) => (x, y) => hud.taskIcon(name, x, y, em * 0.85, color);
  const line = (color, width, dash) => (x, y) => hud.sampleLine(x, y, em, color, width, dash);
  return [
    ['Your side'],
    [vehicle('hawk'), 'Helicopter'],
    [vehicle('hammer'), 'Tank'],
    [vehicle('ghost'), 'Ghost'],
    [(x, y) => hud.friendlyBase(x, y, em * 0.85), 'Home base'],
    [(x, y) => hud.friendlyBase(x, y, em * 0.85, 'A'), 'Captured base'],
    [(x, y) => hud.escortIcon(x, y, em * 1.3), 'Escort'],
    [(x, y) => hud.downedIcon(x, y, em * 0.8), 'Player down'],
    [line(LASER, 2), 'Laser'],
    [line(FOE, 3), 'Way to the target'],
    ['Enemy'],
    [(x, y) => hud.badge(x, y, 'A', true, em * 0.8), 'Current target'],
    [(x, y) => hud.badge(x, y, 'B', false, em * 0.85), 'Enemy base'],
    [task('tower', FOE), 'Radio tower'],
    [task('tower', PAL), 'Hacked radio tower'],
    [enemy('sam'), 'SAM launcher'],
    [enemy('jammer'), 'Jammer'],
    [enemy('aaa'), 'Flak tank'],
    [enemy('arty'), 'Artillery'],
    [enemy('ward'), 'Missile defence'],
    [enemy('tank'), 'Battle tank, heavy tank'],
    [enemy('apc'), 'Armoured car'],
    [enemy('technical'), 'Gun truck'],
    [enemy('gunship'), 'Gunship'],
    [enemy('goliath'), 'Goliath'],
    [task('chevrons', FOE), 'Attack wave'],
    [(x, y) => hud.missileMark(x, y, -0.8, FOE, em * 0.9), 'SAM missile'],
    ['How sure we are'],
    [enemy('', FOE), 'Seen'],
    [enemy('', FUSED), 'Seen by both sides'],
    [enemy('', RADAR), 'Radar guess'],
    ['Things to do'],
    [(x, y) => hud.findIcon(x, y, em * 0.85, false), 'Hidden find'],
    [task('person', WARN), 'Side job'],
    [task('truck', WARN), 'Supply trucks'],
    [task('crate', WARN), 'Supply crate'],
    [(x, y) => hud.dropIcon(x, y, em * 0.75, { life: DROP.lasts * 0.7 }), 'Supply drop'],
    [task('pin', PAL), 'Marked spot'],
    ['Ranges'],
    ...rangeKinds(kind).map(({ name, color, dash, fill }) => [
      fill ? (x, y) => hud.sampleArea(x, y, em, color) : line(color, 2, dash),
      name,
    ]),
    ['Ground'],
    [line('#e8d4aa', 3), 'Main road'],
    [line('#c9a468', 2), 'Dirt track'],
  ];
}

export const legendMethods = {
  sampleLine(x, y, em, color, width, dash = []) {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    this.line(x - em * 1.7, y, x + em * 1.7, y);
    ctx.setLineDash([]);
  },

  sampleArea(x, y, em, color) {
    const { ctx } = this;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = color;
    ctx.fillRect(x - em * 1.5, y - em * 0.9, em * 3, em * 1.8);
    ctx.globalAlpha = 1;
  },

  /** Panel along the right edge. view.scroll is in pixels. */
  mapLegend(view, kind, width, height) {
    const { ctx } = this;
    const em = this.em;
    const w = Math.min(em * 40, width * 0.6);
    const x0 = width - w;
    const rows = rowsFor(this, kind, em);
    const tall = (row) => em * (row.length === 1 ? 4.6 : 3.5);
    const total = rows.reduce((sum, row) => sum + tall(row), em * 3);
    view.scroll = clamp(view.scroll, 0, Math.max(0, total - height));
    ctx.fillStyle = 'rgba(11,16,20,.9)';
    ctx.fillRect(x0, 0, w, height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, w, height);
    ctx.clip();
    let y = em * 1.2 - view.scroll;
    for (const row of rows) {
      const middle = y + tall(row) / 2;
      if (middle > -em * 3 && middle < height + em * 3) {
        if (row.length === 1) {
          this.text(row[0], x0 + em * 2.4, middle + em * 0.5, em * 1.8, DIM, 'left', 600);
        } else {
          row[0](x0 + em * 4.4, middle);
          this.text(row[1], x0 + em * 8, middle, em * 2, INK, 'left', 500, w - em * 10);
        }
      }
      y += tall(row);
    }
    ctx.restore();
    if (total > height) {
      const bar = (height * height) / total;
      const top = (view.scroll / (total - height)) * (height - bar);
      this.roundedRect(width - em * 0.8, top + 3, em * 0.4, bar - 6, em * 0.2, 'rgba(255,255,255,.45)');
    }
  },
};
