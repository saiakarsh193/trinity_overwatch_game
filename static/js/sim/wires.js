// Hacking a radio tower: match coloured wires against the clock.
// There is one try. A wrong wire, or running out of time, costs every player half of their full health.
import { HACK } from './config.js';
import { V3 } from './geometry.js';

const shuffled = (list, rnd) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export const wireMethods = {
  /** Runs before the vehicle, so the hacker's buttons work the wires instead of the tank while they are open. */
  updateWires(unit, input, dt) {
    const { wires } = this;
    if (!wires) {
      const sector = input.hit.a && unit === this.hacker() && this.towerInReach();
      if (sector) {
        this.openWires(sector, unit);
        input.hit = {};
      }
      return;
    }
    if (unit !== wires.by) {
      return;
    }
    if (wires.by.hp <= 0 || this.hawk.hook === wires.by) {
      this.wires = null;
      this.note('Hack interrupted', 'both', 'alert');
      return;
    }
    const { hit } = input;
    Object.assign(input, {
      move: [0, 0],
      aim: [0, 0],
      down: {},
      hit: {},
      fire: false,
      item: false,
      mouse: null,
    });
    wires.left -= dt;
    if (wires.left <= 0) {
      return this.closeWires(false, 'Out of time');
    }
    const step = (hit.ld || hit.rd ? 1 : 0) - (hit.lu || hit.ru ? 1 : 0);
    if (step) {
      this.moveOnWires(step);
    }
    if (hit.a || hit.ok) {
      this.connectWire();
    }
  },

  openWires(sector, by) {
    const colours = [...Array(HACK.wires).keys()];
    this.wires = {
      sector,
      by,
      from: shuffled(colours, Math.random), // connected from top to bottom
      to: shuffled(colours, Math.random),
      done: 0,
      at: 0,
      left: HACK.seconds,
    };
    this.emit('lock', { by, to: by.kind });
  },

  /** Is this socket already taken? */
  socketUsed(i) {
    const { from, to, done } = this.wires;
    return from.slice(0, done).includes(to[i]);
  },

  /** Up and down skip sockets that are taken. */
  moveOnWires(step) {
    const { wires } = this;
    do {
      wires.at = (wires.at + step + HACK.wires) % HACK.wires;
    } while (this.socketUsed(wires.at));
    this.emit('choose', { u: wires.by, to: wires.by.kind });
  },

  connectWire() {
    const { wires } = this;
    if (wires.to[wires.at] !== wires.from[wires.done]) {
      return this.closeWires(false, 'Wrong wire');
    }
    wires.done++;
    if (wires.done === HACK.wires) {
      return this.closeWires(true);
    }
    this.emit('rack', { to: wires.by.kind });
    wires.at = wires.to.findIndex((_, i) => !this.socketUsed(i));
  },

  /** Solved or not, the tower is ours afterwards. A mistake only costs health. */
  closeWires(solved, why) {
    const { sector } = this.wires;
    const { tower, letter } = sector;
    this.wires = null;
    this.takeTower(sector);
    if (solved) {
      this.note(`Radio tower ours. Sector ${letter} is on the map`, 'both', 'alert');
    } else {
      this.emit('blast', { p: V3(tower.x, tower.y + 3, tower.z), r: 9, big: true });
      this.note(`${why}: ${HACK.penalty * 100}% health lost. The tower is ours`, 'both', 'alert');
      for (const unit of this.units.filter((u) => u.hp > 0)) {
        unit.safe = 0;
        this.hurt(unit, unit.max * HACK.penalty, null);
      }
    }
  },
};
