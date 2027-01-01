// HUD: what each marker over the battlefield points at. `pane` holds the match, player, camera and size being drawn.
import { DIM, FOE, INK, LASER, PAL, WARN } from './colors.js';
import { RANGE } from '../sim/config.js';
import { flaresWork, flat } from '../sim/geometry.js';

/** Supply drops are marked in the view from this close, in metres. */
const DROP_PIN = 800;

const metres = (unit, p) => `${Math.round(flat(p, unit) / 10) * 10} m`;

export const pinMethods = {
  /** Shorthand for pin() inside one pane. `lift` raises the marker above the point. */
  pinAt({ cam, width, height, unit }, p, lift, color, label, icon, above) {
    this.pin(cam, { x: p.x, y: p.y + lift, z: p.z }, width, height, unit, color, label, icon, above);
  },

  /** Less important places only show while they are in view, so the edges stay clear. */
  inView({ cam, width, height }, p) {
    return this.project(cam, p, width, height).on;
  },

  matePins(pane) {
    const { game, unit } = pane;
    const { em } = this;
    for (const mate of game.units) {
      if (mate === unit || (mate.hp > 0 && flat(mate, unit) <= 60)) {
        continue;
      }
      const name = game.name(mate);
      if (mate.hp > 0) {
        this.pinAt(pane, mate, 4, PAL, `${name} ${metres(unit, mate)}`, (x, y) =>
          this.vehicleIcon(x, y, 0, PAL, mate.kind, em * 0.9),
        );
      } else {
        const back = mate.wait === null ? 'out' : `back in ${Math.max(0, Math.ceil(mate.wait))} s`;
        const label = `${name} ${back}`;
        this.pinAt(pane, mate, 4, WARN, label, (x, y) => this.downedIcon(x, y, em));
      }
    }
  },

  /** Enemy bases still to take, the current target last so it is on top, then home and captured bases. */
  basePins(pane) {
    const { game, unit } = pane;
    for (const sector of [...game.tasks].sort((a, b) => (a === game.goal) - (b === game.goal))) {
      const goal = sector === game.goal;
      if (!sector.done && flat(sector.site, unit) > 130 && (goal || this.inView(pane, sector.site))) {
        const color = goal ? FOE : DIM;
        const label = goal ? `Base ${sector.letter} ${metres(unit, sector.site)}` : '';
        this.pinAt(
          pane,
          sector.site,
          24,
          color,
          label,
          (x, y) => this.badge(x, y, sector.letter, goal, this.em),
          true,
        );
      }
    }
    for (const { site, letter } of game.friendlyBases()) {
      if (flat(site, unit) > 150 && (!letter || this.inView(pane, site))) {
        const label = `${letter ? `Base ${letter}` : 'Home base'} ${metres(unit, site)}`;
        this.pinAt(pane, site, 18, PAL, label, (x, y) => this.friendlyBase(x, y, this.em, letter), true);
      }
    }
  },

  /** Known jammers and SAM launchers in the target sector. Only the Ghost sees these when there is one. */
  jammerPins(pane) {
    const { game, unit } = pane;
    if (!game.goal || (game.ghost && !game.isOut(game.ghost) && unit !== game.ghost)) {
      return;
    }
    for (const [name, symbol, found] of [
      ['Jammer', 'bolt', game.jammersIn(game.goal)],
      ['SAM', 'missile', (game.alive || []).filter((e) => e.spec.sam && game.sectorAt(e) === game.goal)],
    ]) {
      found
        .filter((q) => q.track && flat(q, unit) > 60)
        .sort((a, b) => flat(a, unit) - flat(b, unit))
        .filter(({ track }, i) => !i || this.inView(pane, track))
        .forEach(({ track }, i) => {
          const label = i ? '' : `${name} ${metres(unit, track)}`;
          this.pinAt(pane, track, 7, WARN, label, (x, y) => this.taskIcon(symbol, x, y, this.em, WARN), true);
        });
    }
  },

  /** The side job and spots marked by players. */
  taskPins(pane) {
    const { game, unit, kind } = pane;
    const em = this.em;
    const job = game.sideJob;
    if (job) {
      const name = job.aboard ? 'Fly scouts home' : job.name;
      this.pinAt(pane, job, 8, WARN, `${name} ${metres(unit, job)}`, (x, y) =>
        this.taskIcon(job.kind === 'convoy' ? 'truck' : 'person', x, y, em, WARN),
      );
    }
    for (const crate of game.crates) {
      if (crate.drop && flat(crate, unit) < DROP_PIN && this.inView(pane, crate)) {
        const time = crate.chute ? '' : `, ${Math.ceil(crate.life)} s`;
        this.pinAt(
          pane,
          crate,
          crate.chute ? 21 : 5,
          WARN,
          `Supply drop ${metres(unit, crate)}${time}`,
          (x, y) => this.taskIcon('parachute', x, y, em, WARN),
        );
      }
    }
    const { wave } = game;
    if (wave) {
      const name = wave.atHome ? 'Clear home base' : 'Attack wave';
      this.pinAt(pane, wave, 8, FOE, `${name} ${metres(unit, wave)}`, (x, y) =>
        this.taskIcon('chevrons', x, y, em, FOE),
      );
    }
    const { remnant } = game;
    if (remnant) {
      this.pinAt(pane, remnant, 8, FOE, `Goliath's convoy ${metres(unit, remnant)}`, (x, y) =>
        this.taskIcon('chevrons', x, y, em, FOE),
      );
    }
    const run = game.supplyRun;
    if (run) {
      this.pinAt(pane, run, 8, WARN, `Supply trucks ${metres(unit, run)}`, (x, y) =>
        this.taskIcon('truck', x, y, em, WARN),
      );
    }
    for (const mine of unit.tank && !unit.zoom ? game.mines : []) {
      if (mine.seen && flat(mine, unit) < 60) {
        const { x, y, on } = this.project(
          pane.cam,
          { x: mine.x, y: mine.y + 1.4, z: mine.z },
          pane.width,
          pane.height,
        );
        if (on) {
          this.text('!', x, y, em * 2.4, FOE, 'center');
        }
      }
    }
    for (const mark of game.marks) {
      const name = mark.by === kind ? 'Your mark' : 'Look here';
      this.pinAt(pane, mark.p, 2, PAL, `${name} ${metres(unit, mark.p)}`, (x, y) =>
        this.taskIcon('pin', x, y, em, PAL),
      );
    }
  },

  escortLabels({ game, unit, cam, width, height }) {
    const { ctx, em } = this;
    for (const escort of game.helpers) {
      if (escort.hp <= 0 || flat(escort, unit) >= (escort.spec.air && !unit.tank ? 0 : 500) || unit.zoom) {
        continue;
      }
      const { x, y, on } = this.project(cam, { x: escort.x, y: escort.y + 4, z: escort.z }, width, height);
      if (!on) {
        continue;
      }
      this.ink(PAL, 1.8, () => {
        ctx.beginPath();
        ctx.moveTo(x - em * 0.6, y - em * 0.45);
        ctx.lineTo(x, y + em * 0.3);
        ctx.lineTo(x + em * 0.6, y - em * 0.45);
        ctx.stroke();
      });
      this.text(escort.spec.name, x, y - em * 1.8, em * 1.6, PAL, 'center');
      if (escort.hp < escort.max * 0.95) {
        this.bar(x - em * 1.6, y - em * 3.3, em * 3.2, 2, escort.hp / escort.max, PAL);
      }
    }
  },

  /** Where the laser rests, for the tanks. Green once missiles can follow it, amber if it is too far for them. */
  laserPin(pane) {
    const { game, unit } = pane;
    const laser = game.laser;
    if (!unit.tank || !laser) {
      return;
    }
    const em = this.em;
    const mine = unit !== game.ghost;
    const tooFar = mine && flat(unit, laser.p) > RANGE.missile;
    const name = !mine
      ? 'Laser'
      : tooFar
        ? 'Out of missile range'
        : laser.ready
          ? 'Laser ready'
          : 'Laser settling';
    this.pinAt(
      pane,
      laser.p,
      0,
      tooFar ? WARN : laser.ready && mine ? LASER : DIM,
      `${name} ${metres(unit, laser.p)}`,
      (x, y) => {
        const near = em;
        const far = em * 2.6;
        this.arc(x, y, em * 1.8);
        // prettier-ignore
        this.line(
        x - far, y, x - near, y,
        x + near, y, x + far, y,
        x, y - far, x, y - near,
        x, y + near, x, y + far,
      );
      },
    );
  },

  /** Rings on our missiles, and a box on every enemy missile, as on enemies. The one chasing this player also shows
   * its distance, and where it is when out of view. */
  missilePins(pane) {
    const { game, unit, cam, width, height, solo } = pane;
    const { em } = this;
    if (unit.tank || solo) {
      for (const missile of game.missiles) {
        const { x, y, on } = this.project(cam, missile, width, height);
        if (!missile.foe && on) {
          this.ink(missile.lost > 0.3 ? WARN : INK, 1.5, () => this.arc(x, y, em));
        }
      }
    }
    for (const missile of game.missiles.filter((m) => m.foe)) {
      if (missile.target === unit) {
        const color = flaresWork(missile, unit) ? PAL : FOE;
        const size = em * (1.7 + 0.25 * Math.sin(this.clock * 16));
        this.pinAt(pane, missile, 0, color, `Missile ${metres(unit, missile)}`, (x, y) =>
          this.cornerBox(x, y, size, color, 2.2),
        );
      } else {
        const { x, y, on } = this.project(cam, missile, width, height);
        if (on) {
          this.cornerBox(x, y, em * 1.2, FOE);
        }
      }
    }
  },

  /** A cross when a shot lands, and arcs that show where damage came from. */
  hitMarks({ kind, width, height }) {
    const { ctx, em } = this;
    const x = width / 2;
    const y = height / 2;
    if (this.hits[kind] > 0) {
      const a = em * 1.6;
      const b = em * 2.7;
      ctx.globalAlpha = Math.min(1, this.hits[kind]);
      // prettier-ignore
      this.ink(this.kill?.[kind] > this.clock ? FOE : INK, 2.4, () =>
        this.line(
          x - b, y - b, x - a, y - a,
          x + b, y - b, x + a, y - a,
          x - b, y + b, x - a, y + a,
          x + b, y + b, x + a, y + a,
        ),
      );
      ctx.globalAlpha = 1;
    }
  },
};
