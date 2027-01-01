// HUD: what both maps show, such as sectors, routes, enemies and jobs.
import { drawAreas } from './sector-map.js';
import { FOE, FUSED, INK, LASER, PAL, RADAR, WARN } from './colors.js';
import { CALL_COLOR } from './pings.js';
import { clamp } from '../world/maths.js';

export const mapSymbolMethods = {
  /** Sector borders on a map, with names when there is room for them. */
  mapSectors(game, at, names) {
    const { em } = this;
    const all = [{ site: game.world.hq, area: game.homeArea, home: true }, ...game.tasks];
    const lookOf = (s) => (s.home || s.done ? 'home' : s === game.goal ? 'target' : 'enemy');
    drawAreas(
      this.ctx,
      all.map((s) => ({ area: s.area, look: lookOf(s) })),
      at,
      names ? 1.6 : 1.2,
    );
    for (const sector of names ? all : []) {
      const [x, y] = at(sector.area.label.x, sector.area.label.z);
      const color = sector.home || sector.done ? PAL : INK;
      const title = sector.home ? 'Home' : `Sector ${sector.letter}`;
      const state = sector.home ? '' : this.sectorState(game, sector);
      this.backing(x, y + (state ? em * 1.1 : 0), state ? em * 5 : em * 2.8, [
        [title, em * 1.9, 700],
        [state, em * 1.5, 500],
      ]);
      this.text(title, x, y, em * 1.9, color, 'center', 700);
      this.text(state, x, y + em * 2.3, em * 1.5, color, 'center', 500);
    }
  },

  /** A dark patch behind lines of [text, size, weight], so they can be read on snow. */
  backing(x, y, height, lines) {
    const { ctx } = this;
    const widths = lines.map(([text, size, weight]) => {
      ctx.font = this.fontOf(size, weight);
      return ctx.measureText(text).width;
    });
    const width = Math.max(...widths) + height * 0.4;
    ctx.fillStyle = 'rgba(9,12,15,.55)';
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - height / 2, width, height, 4 * this.dpr);
    ctx.fill();
  },

  sectorState(game, sector) {
    const jammers = game.jammersIn(sector).length;
    const { enemies } = sector;
    return sector.done
      ? 'Captured'
      : !sector.tower.hacked
        ? 'Tower not hacked'
        : jammers
          ? `${jammers} jammer${jammers > 1 ? 's' : ''}`
          : enemies
            ? `${enemies} ${enemies > 1 ? 'enemies' : 'enemy'}`
            : 'Ready to capture';
  },

  routeLine(route, from, at, width) {
    if (!route?.length) {
      return;
    }
    const { ctx } = this;
    ctx.lineJoin = 'round';
    for (const [c, w] of [
      ['rgba(8,11,14,.6)', width + 2.5],
      [FOE, width],
    ]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...at(from.x, from.z));
      for (const p of route) {
        ctx.lineTo(...at(p.x, p.z));
      }
      ctx.stroke();
    }
  },

  /** A tank sees its own route to the target; the helicopter and the shared map show every tank's. */
  mapRoutes(game, kind, at, width) {
    for (const t of game.tanks) {
      if (!game[kind]?.tank || t === game[kind]) {
        this.routeLine(t.route, t, at, width);
      }
    }
  },

  /** em: icon size in pixels, which grows with the zoom on the full map. */
  mapSymbols(game, kind, at, s, em) {
    const { ctx } = this;
    this.mapRanges(game, kind, at, s);
    for (const mine of game.mines) {
      if (mine.seen && game.onMap(mine)) {
        const [x, y] = at(mine.x, mine.z);
        ctx.fillStyle = FOE;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        this.nameSpot(x, y, 'Mine');
      }
    }
    for (const b of game.crates) {
      const [x, y] = at(b.x, b.z);
      if (b.drop) {
        this.dropIcon(x, y, em, b);
        const time = b.chute ? 'Coming down' : `${Math.ceil(b.life)} s left`;
        this.nameSpot(x, y, 'Supply drop', `${time}. Drive a tank to it, or hook it with the helicopter`);
        continue;
      }
      if (!game.onMap(b)) {
        continue;
      }
      this.taskIcon('crate', x, y, em * 0.7, WARN);
      this.nameSpot(x, y, 'Supply crate', 'The helicopter can bring it to a tank: missiles and repairs');
    }
    this.mapEnemies(game, kind, at, s, em);
    if (game.laser) {
      const [x, y] = at(game.laser.p.x, game.laser.p.z);
      this.ink(LASER, 1.5, () => {
        this.line(...at(game.hawk.x, game.hawk.z), x, y);
        this.arc(x, y, em * 0.8);
      });
      this.nameSpot(x, y, 'Laser');
    }
    for (const m of game.missiles) {
      this.missileOnMap(m, at, em, m.foe ? FOE : INK);
    }
    this.towersOnMap(game, kind, at, em);
    this.findsOnMap(game, at, em);
    this.jobsOnMap(game, at, em);
  },

  /** An arrowhead with a short trail. Enemy missiles are larger and pulse. */
  missileOnMap(missile, at, em, color) {
    const [x, y] = at(missile.x, missile.z);
    const [backX, backY] = at(missile.x - missile.vx * 0.5, missile.z - missile.vz * 0.5);
    this.ink(color, missile.foe ? 2.4 : 1, () => this.line(backX, backY, x, y));
    this.missileMark(x, y, Math.atan2(y - backY, x - backX), color, em * (missile.foe ? 1.25 : 0.55));
    if (missile.foe) {
      this.pulse(x, y, em * 1.7, color);
      this.nameSpot(x, y, 'SAM missile');
    }
  },

  missileMark(x, y, angle, color, size) {
    const { ctx } = this;
    const corner = (turn, r) => [x + Math.cos(angle + turn) * r, y + Math.sin(angle + turn) * r];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...corner(0, size));
    ctx.lineTo(...corner(2.5, size));
    ctx.lineTo(...corner(Math.PI, size * 0.35));
    ctx.lineTo(...corner(-2.5, size));
    ctx.closePath();
    ctx.fill();
  },

  /** Could something at this point of the canvas be seen? reach: its size in pixels. */
  inWindow(x, y, reach = 0) {
    const { window } = this;
    return !window || Math.hypot(x - window.x, y - window.y) < window.r + reach;
  },

  mapEnemies(game, kind, at, s, em) {
    const { ctx } = this;
    const age = { hawk: (k) => k.eye, hammer: (k) => k.tank, ghost: (k) => k.tank };
    const own = age[kind] || ((k) => Math.min(k.eye, k.tank));
    for (const enemy of game.alive || []) {
      const k = enemy.track;
      if (!k || !this.inWindow(...at(k.x, k.z)) || !game.enemyOnMap(enemy)) {
        continue;
      }
      const ownRadar = kind !== 'hawk' && game.wasPulsed(enemy);
      if (game.split && own(k) > 3 && !(k.tower < 1) && !ownRadar) {
        continue;
      }
      const [x, y] = at(k.x, k.z);
      ctx.globalAlpha = clamp(1.25 - k.age / 30, 0.35, 1);
      if (k.err > 4) {
        ctx.strokeStyle = RADAR;
        ctx.lineWidth = 1;
        this.arc(x, y, Math.max(3, k.err * s));
      }
      const color = k.fused ? FUSED : k.err === 0 ? FOE : RADAR;
      this.enemyIcon(x, y, k.known ? enemy.type : '', color, em, s > 0.8);
      ctx.globalAlpha = 1;
      this.nameSpot(
        x,
        y,
        k.known ? game.nameOfEnemy(enemy) : 'Unknown enemy',
        k.known ? this.rangesOf(enemy, kind) : 'Look at it from closer to identify it',
      );
    }
  },

  /** Calls, marks, supply trucks, the side job and the attack wave. */
  jobsOnMap(game, at, em) {
    for (const { call, p } of game.pings) {
      const [x, y] = at(p.x, p.z);
      this.callIcon(call.id, x, y, em, CALL_COLOR[call.id]);
      this.nameSpot(x, y, call.say);
    }
    for (const mark of game.marks) {
      const [x, y] = at(mark.p.x, mark.p.z);
      this.pulse(x, y, em * 1.4, PAL);
      this.taskIcon('pin', x, y, em, PAL);
      this.nameSpot(x, y, `Marked by the ${game.name(game[mark.by]).toLowerCase()}`);
    }
    const { supplyRun, sideJob, wave } = game;
    if (supplyRun) {
      const [x, y] = at(supplyRun.x, supplyRun.z);
      this.taskIcon('truck', x, y, em, WARN);
      this.nameSpot(x, y, 'Supply trucks', 'Stop them to slow the fire of the sector they drive to');
    }
    if (sideJob) {
      const [x, y] = at(sideJob.x, sideJob.z);
      this.taskIcon(sideJob.kind === 'convoy' ? 'truck' : 'person', x, y, em * 1.1, WARN);
      this.nameSpot(x, y, sideJob.name, 'Side job. Gives back a used spare life');
    }
    if (wave) {
      const [x, y] = at(wave.x, wave.z);
      this.pulse(x, y, em * 1.5, FOE);
      this.taskIcon('chevrons', x, y, em * 1.1, FOE);
      this.nameSpot(x, y, 'Attack wave', `${wave.left} enemies on their way to home base`);
    }
  },

  /** Downed players on a map. The icon stays inside the edge of the round one. */
  downedOnMap(game, at, em, keep = (q) => q, name) {
    for (const unit of game.units) {
      if (unit.hp <= 0) {
        const [x, y] = keep(at(unit.x, unit.z));
        this.downedIcon(x, y, em);
        this.nameSpot(x, y, `${game.name(unit)} down`);
        if (name) {
          this.text(`${game.name(unit)} down`, x, y - em * 2.8, this.em * 1.7, WARN, 'center');
        }
      }
    }
  },
};
