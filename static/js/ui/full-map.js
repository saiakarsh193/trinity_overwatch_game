// HUD: the full map. It fills the view, names what is under the cursor, and lets players pick targets.
import { flat } from '../sim/geometry.js';
import { DIM, FOE, INK, LASER, PAL, WARN } from './colors.js';
import { clamp } from '../world/maths.js';
import { EDGE, HALF } from '../world/world.js';

/** The cursor settles on an icon this close to it, in text units, and slows down on the way over one. */
const SNAP = 2.8;

/** Key of the map shared by everyone, opened from the pause menu. */
export const SHARED = 'all';

export const fullMapMethods = {
  /** Open or close one player's map. */
  toggleMap(kind, game) {
    this.mapOpen[kind] = !this.mapOpen[kind];
    if (this.mapOpen[kind]) {
      this.startMap(kind, game[kind]);
    }
  },

  /** Maps open on the whole battlefield with the cursor on the player. */
  startMap(kind, unit) {
    this.cursors[kind] = {
      x: clamp(unit.x, -EDGE, EDGE),
      z: clamp(unit.z, -EDGE, EDGE),
      zoom: 1,
      s: 0.3,
      legend: false,
      scroll: 0,
      icons: [], // offsets from the cursor in metres
      movedAt: 0,
    };
  },

  /** One map across the whole screen, for a paused match. `by` is the vehicle of whoever opened it. */
  drawSharedMap(game, width, height, key, by) {
    this.em = clamp(Math.min(width, height * 1.25) / 100, 5, 10.5);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.bigMap(game, SHARED, width, height, key, game[by]);
  },

  /** What a press picks: a base, home, a hidden find, or open ground. */
  underCursor(game, kind) {
    const view = this.cursors[kind];
    const near = (p) => flat(p, view) * view.s < Math.max(this.em * 2.6, 55 * view.s);
    const base = game.tasks
      .filter((t) => near(t.site))
      .sort((a, b) => flat(a.site, view) - flat(b.site, view))[0];
    return { base, home: !base && near(game.world.hq) };
  },

  /** Left stick moves the cursor and the map, the right one zooms, or scrolls the legend while it is open. */
  mapInput(kind, input, dt, game, by = kind) {
    const view = this.cursors[kind];
    const h = input.hit;
    const px = input.mouse || [0, 0];
    const icon = this.settle(view, Math.hypot(...input.move) > 0.15 || px[0] || px[1], dt);
    const k = ((icon ? 0.5 : 1) * 760 * dt) / view.zoom ** 0.8;
    view.x = clamp(view.x + input.move[0] * k + px[0] / view.s, -EDGE, EDGE);
    view.z = clamp(view.z + input.move[1] * k + px[1] / view.s, -EDGE, EDGE);
    const triggers = (input.fire && !input.down.click ? 1 : 0) - (input.item ? 1 : 0);
    const stick = view.legend ? 0 : -input.aim[1];
    view.zoom = clamp(view.zoom * Math.exp(clamp(triggers + stick, -1, 1) * 1.9 * dt), 1, 6);
    if (view.legend) {
      view.scroll += input.aim[1] * this.em * 90 * dt;
    }
    if (h.y) {
      view.legend = !view.legend;
      view.scroll = 0;
    }
    if (h.x) {
      Object.assign(view, { x: game[by].x, z: game[by].z, start: null });
    }
    if (h.lb || h.rb) {
      const list = [...game.tasks.filter((t) => !t.done).map((t) => t.site), game.world.hq];
      let i = list.findIndex((p) => flat(p, view) < 40);
      i = i < 0 ? (h.rb ? 0 : list.length - 1) : (i + (h.rb ? 1 : list.length - 1)) % list.length;
      view.x = list[i].x;
      view.z = list[i].z;
      view.start = null;
    }
    if (h.a || h.click) {
      const on = this.underCursor(game, kind);
      if (on.base && !on.base.done) {
        game.setGoal(on.base, by);
      } else if (!on.base) {
        game.mark(by, { x: view.x, y: Math.max(0, game.world.groundAt(view.x, view.z)), z: view.z }, 120);
        game.note('Spot marked on the map', 'both');
      }
    }
  },

  /**
   * Soft lock: the cursor slides onto an icon close to it and stays there until somebody moves it.
   * After a push it only catches icons further along that way, so it never slides back. Returns the icon.
   */
  settle(view, moving, dt) {
    const reach = (this.em * SNAP) / view.s;
    if (moving && !view.moving) {
      view.start = { x: view.x, z: view.z };
    }
    if (moving) {
      view.movedAt = this.clock;
    }
    view.moving = this.clock - view.movedAt < 0.05;
    const push = view.start ? [view.x - view.start.x, view.z - view.start.z] : [0, 0];
    const pushed = Math.hypot(...push);
    const ahead = (p) => {
      const along = (push[0] + p.x) * push[0] + (push[1] + p.z) * push[1];
      return !pushed || along / pushed > reach * 0.15;
    };
    const away = (p) => Math.hypot(p.x, p.z);
    const [near] = view.icons.filter((p) => away(p) < reach && ahead(p)).sort((a, b) => away(a) - away(b));
    if (near && !view.moving) {
      const pull = 1 - Math.exp(-dt * 16);
      view.x += near.x * pull;
      view.z += near.z * pull;
    }
    return near;
  },

  bigMap(game, kind, width, paneHeight, key, unit = game[kind]) {
    const { ctx, em } = this;
    const view = this.cursors[kind];
    const height = paneHeight - em * 4.6; // the rest is the button bar
    this.labelBoxes = [];
    this.spots = []; // things that show a name under the cursor
    ctx.fillStyle = '#0b1014';
    ctx.fillRect(0, 0, width, paneHeight);
    const s = (view.s = (height / (HALF * 2)) * view.zoom);
    const middle = (p, half) => clamp(p, -Math.max(0, HALF - half / s), Math.max(0, HALF - half / s));
    const mx = middle(view.x, width / 2);
    const mz = middle(view.z, height / 2);
    const at = (x, y) => [width / 2 + (x - mx) * s, height / 2 + (y - mz) * s];
    const icon = em * (0.72 + 0.11 * Math.min(3.5, view.zoom - 1));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.map, ...at(-HALF, -HALF), HALF * 2 * s, HALF * 2 * s);
    ctx.drawImage(this.fogPicture(game), ...at(-HALF, -HALF), HALF * 2 * s, HALF * 2 * s);
    ctx.save(); // range circles end at the edge of the map
    ctx.beginPath();
    ctx.rect(...at(-HALF, -HALF), HALF * 2 * s, HALF * 2 * s);
    ctx.clip();
    this.mapSectors(game, at, true);
    this.mapRoutes(game, kind, at, 2.6);
    this.mapSymbols(game, kind, at, s, icon);
    ctx.restore();
    this.mapBases(game, at, s, icon);
    this.mapVehicles(game, kind, unit, at, icon);
    this.downedOnMap(game, at, icon, undefined, true);
    const cursor = at(view.x, view.z);
    view.icons = this.spots
      .filter((p) => !p.ring)
      .map(({ x, y }) => ({ x: (x - cursor[0]) / s, z: (y - cursor[1]) / s }));
    this.mapCursor(view, cursor, unit, width, height);
    ctx.restore();
    if (view.legend) {
      this.mapLegend(view, kind, width, height);
    }
    this.mapButtons(game, kind, view, key, width, paneHeight);
    this.spots = null;
  },

  /** Give something on the full map a name. `ring` names a circle by its edge instead of its middle. Important
   * ones win where icons overlap. */
  nameSpot(x, y, name, detail = '', ring = 0, important = false) {
    this.spots?.push({ x, y, name, detail, ring, important });
  },

  /** Home, captured bases and enemy bases. */
  mapBases(game, at, s, icon) {
    const { ctx } = this;
    for (const { site, letter } of game.friendlyBases()) {
      const [x, y] = at(site.x, site.z);
      ctx.strokeStyle = PAL;
      ctx.lineWidth = 1.4;
      this.arc(x, y, 58 * s);
      this.friendlyBase(x, y, icon * 1.1, letter);
      this.nameSpot(
        x,
        y,
        letter ? `Base ${letter}, captured` : 'Home base',
        letter ? 'Slow repairs and ammo. You can return here after being destroyed' : 'Repairs and ammo',
        0,
        true,
      );
    }
    for (const sector of game.tasks.filter((t) => !t.done)) {
      const [x, y] = at(sector.site.x, sector.site.z);
      const goal = sector === game.goal;
      ctx.strokeStyle = FOE;
      ctx.lineWidth = goal ? 2 : 1.2;
      this.arc(x, y, 58 * s);
      this.badge(x, y, sector.letter, goal, icon * 1.1);
      this.nameSpot(
        x,
        y,
        `Base ${sector.letter}${sector.seen ? `, ${sector.name}` : ''}`,
        sector.seen ? sector.advice : 'Fly over it to find out what it holds',
        0,
        true,
      );
    }
  },

  mapVehicles(game, kind, unit, at, icon) {
    for (const e of game.helpers) {
      const [x, y] = at(e.x, e.z);
      this.escortIcon(x, y, icon * 1.2, e.spec.air);
      this.nameSpot(x, y, e.spec.name);
    }
    for (const mate of [...game.tanks, game.hawk]) {
      const [x, y] = at(mate.x, mate.z);
      const you = mate === unit && kind !== SHARED;
      if (mate.hp <= 0) {
        continue;
      }
      if (you || kind === SHARED) {
        this.viewCone(x, y, Math.PI / 2 - mate.look, icon * 9);
      }
      this.vehicleIcon(x, y, Math.PI - mate.yaw, you ? INK : PAL, mate.kind, icon * 1.1);
      if (kind === SHARED) {
        this.text(game.name(mate), x, y + icon * (mate.tank ? 3.4 : -3.4), this.em * 1.6, INK, 'center');
      }
      this.nameSpot(x, y, you ? 'You' : game.name(mate));
    }
  },

  /** The cross-hair, and a card with the name of whatever it is on. */
  mapCursor(view, [cx, cy], unit, width, height) {
    const { ctx, em } = this;
    const away = (p) => Math.hypot(p.x - cx, p.y - cy);
    const icons = this.spots.filter((p) => !p.ring && away(p) < em * SNAP);
    const rings = this.spots.filter((p) => p.ring && Math.abs(away(p) - p.ring) < em * 0.8);
    const on = icons.sort((a, b) => away(a) - away(b) || b.important - a.important)[0] || rings[0];
    const a = em * 0.7;
    const b = em * 2.1;
    this.ink(on ? LASER : INK, 1.8, () => {
      this.line(cx - b, cy, cx - a, cy, cx + a, cy, cx + b, cy);
      this.line(cx, cy - b, cx, cy - a, cx, cy + a, cx, cy + b);
    });
    if (on && !on.ring) {
      this.ink(LASER, 1.6, () => this.arc(on.x, on.y, em * 2.4));
    }
    const far = `${Math.round(flat(view, unit) / 10) * 10} m`;
    if (!on) {
      this.text(far, cx, cy + em * 3.6, em * 1.6, DIM, 'center', 500);
      return;
    }
    const lines = on.detail ? this.wrapped(on.detail, em * 1.75, em * 38) : [];
    ctx.font = this.fontOf(em * 2.1, 600);
    const title = `${on.name}  ${far}`;
    const wide = [ctx.measureText(title).width];
    ctx.font = this.fontOf(em * 1.75, 500);
    lines.forEach((t) => wide.push(ctx.measureText(t).width));
    const w = Math.max(...wide) + em * 2.8;
    const h = em * (3.8 + lines.length * 2.4);
    const x = cx + em * 3 + w > width ? cx - em * 3 - w : cx + em * 3;
    const y = clamp(cy - h / 2, em, height - h - em);
    this.roundedRect(x, y, w, h, em * 0.8, 'rgba(11,16,20,.92)');
    this.text(on.name, x + em * 1.4, y + em * 1.95, em * 2.1);
    this.text(far, x + w - em * 1.4, y + em * 1.95, em * 1.75, DIM, 'right', 500);
    lines.forEach((t, i) =>
      this.text(t, x + em * 1.4, y + em * (4.3 + i * 2.4), em * 1.75, DIM, 'left', 500),
    );
  },

  /** What the buttons do, along the bottom. */
  mapButtons(game, kind, view, key, width, height) {
    const { ctx, em } = this;
    const { base } = this.underCursor(game, kind);
    const kb = key.a === 'F';
    const items = [
      [key.a, base && !base.done ? 'Set target' : 'Mark spot'],
      [kb ? 'WASD' : 'L stick', 'Move'],
      [kb ? '↑ ↓' : 'R stick', view.legend ? 'Scroll legend' : 'Zoom'],
      [`${key.lb}, ${key.rb}`, 'Bases'],
      [key.x, 'Find me'],
      [key.y, view.legend ? 'Hide legend' : 'Legend'],
      [key.b, 'Close'],
    ];
    const measure = (t, size, weight) => {
      ctx.font = this.fontOf(size, weight);
      return ctx.measureText(t).width;
    };
    const widthAt = (q) =>
      items.reduce((sum, [n, t]) => sum + measure(n, q, 600) + measure(t, q, 500) + q * 2.2, -q * 1.6);
    const size = em * 1.85 * Math.min(1, (width * 0.96) / widthAt(em * 1.85));
    const y = height - em * 2.3;
    let x = (width - widthAt(size)) / 2;
    for (const [n, t] of items) {
      this.text(n, x, y, size, WARN);
      x += measure(n, size, 600) + size * 0.6;
      this.text(t, x, y, size, INK, 'left', 500);
      x += measure(t, size, 500) + size * 1.6;
    }
  },
};
