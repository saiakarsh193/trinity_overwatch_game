// HUD: the round map in the corner.
import { DIM, INK, PAL, TAU } from './colors.js';
import { HALF } from '../world/world.js';

export const miniMapMethods = {
  miniMap(game, kind, unit, width, height, key) {
    const ctx = this.ctx;
    const em = this.em;
    const r = em * 11;
    const cx = width - r - em * 2.4;
    const cy = height - r - em * 4;
    const s = r / this.mapSpan(game, kind, unit);
    const rot = unit.look + Math.PI;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.clip();
    ctx.fillStyle = '#263f4c';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(s, s);
    for (const picture of [this.map, this.fogPicture(game)]) {
      ctx.drawImage(picture, -HALF - unit.x, -HALF - unit.z, HALF * 2, HALF * 2);
    }
    ctx.restore();
    const c = Math.cos(rot);
    const n = Math.sin(rot);
    const at = (x, y) => {
      const a = (x - unit.x) * s;
      const b = (y - unit.z) * s;
      return [cx + a * c - b * n, cy + a * n + b * c];
    };
    this.mapSectors(game, at);
    this.mapRoutes(game, kind, at, 2);
    this.window = { x: cx, y: cy, r: r + em * 2 }; // icons outside the circle need no drawing
    this.mapSymbols(game, kind, at, s, em * 0.7);
    this.window = null;
    this.viewCone(cx, cy, -Math.PI / 2, em * 8);
    for (const sector of [{ site: game.world.hq, home: true }, ...game.tasks]) {
      let [x, y] = at(sector.site.x, sector.site.z);
      const d = Math.hypot(x - cx, y - cy);
      if (d > r - em * 1.6) {
        x = cx + ((x - cx) / d) * (r - em * 1.6);
        y = cy + ((y - cy) / d) * (r - em * 1.6);
      }
      if (sector.home || sector.done) {
        this.friendlyBase(x, y, em * 0.75, sector.letter);
      } else {
        this.badge(x, y, sector.letter, sector === game.goal, em * 0.7);
      }
    }
    for (const e of game.helpers) {
      const [x, y] = at(e.x, e.z);
      this.escortIcon(x, y, em, e.spec.air);
    }
    for (const mate of game.units) {
      if (mate !== unit) {
        const [mx, my] = at(mate.x, mate.z);
        const md = Math.hypot(mx - cx, my - cy);
        const k = md > r - em ? (r - em) / md : 1;
        this.vehicleIcon(
          cx + (mx - cx) * k,
          cy + (my - cy) * k,
          Math.PI - mate.yaw + rot,
          PAL,
          mate.kind,
          em * 0.75,
        );
      }
    }
    this.vehicleIcon(cx, cy, Math.PI - unit.yaw + rot, INK, kind, em * 0.85);
    this.downedOnMap(game, at, em * 0.65, ([x, y]) => {
      const f = Math.hypot(x - cx, y - cy);
      const j = f > r - em * 1.6 ? (r - em * 1.6) / f : 1;
      return [cx + (x - cx) * j, cy + (y - cy) * j];
    });
    ctx.restore();
    this.ink(DIM, 1.5, () => this.arc(cx, cy, r));
    this.text(`Open map: ${key.map}`, cx, cy + r + em * 1.9, em * 1.7, DIM, 'center', 500);
  },
};
