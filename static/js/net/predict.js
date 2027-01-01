// Guest side: the player's own vehicle answers at once instead of waiting for the host. It runs the same rules on the
// same controls, starts again from the host's state whenever that arrives, and slides small differences away.
import { wrap } from '../world/maths.js';

const nothing = () => {};

/** Things only the host decides. Locally they do nothing, and their results arrive with the next update. */
const HOST_DECIDES = [
  'mark',
  'ping',
  'hurt',
  'launch',
  'launchAir',
  'fireSmallMissile',
  'tryLock',
  'updateAirLock',
  'toggleHook',
  'updateUpgrades',
  'updatePods',
  'updateFlares',
  'updateLaser',
  'rearm',
  'refitAtBase',
  'useSmoke',
  'sweepRadar',
  'explainJammers',
];

const PLACE = ['x', 'y', 'z'];
const TURN = ['yaw', 'look', 'gunYaw'];
const LEAN = ['tilt', 'gunPitch', 'nose', 'roll'];
const SHOWN = [...PLACE, ...TURN, ...LEAN];

/** Differences larger than this are shown at once, in metres. */
const TOO_FAR = 25;

const clone = (v) =>
  v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype
    ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Array.isArray(x) ? [...x] : x]))
    : Array.isArray(v)
      ? [...v]
      : v;

export class Predictor {
  constructor(game, replica, own) {
    this.game = game;
    this.replica = replica;
    this.own = own;
    this.pending = []; // frames the host has not used yet
    this.seq = 0;
    this.off = Object.fromEntries(SHOWN.map((k) => [k, 0]));
    this.real = null; // the vehicle without the offset that hides corrections
    this.live = false;
    this.rules = this.sandbox();
  }

  get unit() {
    return this.game[this.own];
  }

  /** The match's rules, minus everything that would change more than the player's own vehicle. */
  sandbox() {
    const { game } = this;
    const rules = Object.create(game);
    HOST_DECIDES.forEach((name) => (rules[name] = nothing));
    rules.note = rules.tip = nothing;
    rules.emit = (type, data) => {
      if (this.live && type === 'fire') {
        game.emit(type, { ...data, mine: true });
      }
    };
    rules.shoot = (...args) => {
      if (this.live) {
        game.shoot.apply(rules, args);
      }
    };
    rules.crushTrees = (tank) => this.crushTrees(tank);
    rules.updateWires = (unit, input) => {
      if (game.wires?.by === unit) {
        Object.assign(input, {
          move: [0, 0],
          aim: [0, 0],
          down: {},
          hit: {},
          fire: false,
          item: false,
          mouse: null,
        });
      }
    };
    rules.updateDestroyed = (unit, input, dt) => {
      if (unit.hp > 0) {
        return false;
      }
      unit.zoom = false;
      rules.updateLook(unit, input, dt, 2);
      return true;
    };
    return rules;
  }

  /** Trees fall at once here. The host fells them as well and sends the exact speed. */
  crushTrees(tank) {
    for (const tree of this.live ? this.game.world.treesHitBy(tank) : []) {
      this.game.emit('tree', { t: tree, dir: this.game.world.knockedBy(tank, tree) });
      tree.up = false;
      tank.speed *= 0.86;
    }
  }

  /** Play one frame of controls here and return it for the host. input is used up. */
  play(frame) {
    this.pending.push({ ...frame, input: { ...frame.input } });
    if (this.pending.length > 240) {
      this.pending.shift(); // the host is not listening; no point in remembering more
    }
    this.takeOffsetAway();
    this.live = true;
    this.run(frame);
    this.live = false;
    this.fadeOffset(frame.dt);
    this.show();
  }

  run({ input, dt }) {
    const { unit } = this;
    if (!unit.aim) {
      unit.aim = { x: unit.x, y: unit.y, z: unit.z };
    }
    this.rules.playFrame(unit, { ...input, hit: { ...input.hit }, down: { ...input.down } }, dt);
    this.followHost(unit);
  }

  /** Destroyed, hanging from the hook or falling: then the host moves the vehicle and only the view is the player's. */
  followHost(unit) {
    const { game, replica } = this;
    if (unit.hp > 0 && game.hawk.hook !== unit && !unit.fall) {
      return;
    }
    for (const k of [...PLACE, 'yaw', 'nose', 'roll', 'vx', 'vy', 'vz']) {
      if (k in replica.lagging) {
        unit[k] = replica.lagging[k];
      }
    }
  }

  /** The host's newest state arrived: start from it and play again what the host has not seen yet. */
  correct() {
    const { replica, unit } = this;
    const { truth, newest } = replica;
    if (!truth) {
      return;
    }
    const before = this.real && { ...this.real };
    this.takeOffsetAway();
    const mine = { aim: unit.aim, over: unit.over, near: unit.near, range: unit.range };
    for (const [k, v] of replica.ownState()) {
      unit[k] = k === 'hook' ? v : clone(v); // the load itself, so it can be moved along with the helicopter
    }
    Object.assign(unit, mine);
    const used = newest.acks[this.own] ?? -1;
    this.pending = this.pending.filter((f) => f.seq > used);
    for (const frame of this.pending) {
      this.run(frame);
    }
    if (before) {
      this.hideJump(before);
    }
    this.show();
  }

  /** Keep showing the old place and slide from there to the corrected one. */
  hideJump(before) {
    const { unit, off } = this;
    const far = Math.hypot(...PLACE.map((k) => before[k] - unit[k])) > TOO_FAR;
    for (const k of SHOWN) {
      const gap = TURN.includes(k) ? wrap(before[k] - unit[k]) : before[k] - unit[k];
      off[k] = far || !Number.isFinite(gap) ? 0 : off[k] + gap;
    }
  }

  fadeOffset(dt) {
    const keep = Math.exp(-dt * 9);
    SHOWN.forEach((k) => (this.off[k] *= keep));
  }

  takeOffsetAway() {
    if (this.real) {
      Object.assign(this.unit, this.real);
      this.real = null;
    }
  }

  show() {
    const { unit, off } = this;
    this.real = {};
    for (const k of SHOWN) {
      if (typeof unit[k] === 'number') {
        this.real[k] = unit[k];
        unit[k] += off[k];
      }
    }
  }
}
