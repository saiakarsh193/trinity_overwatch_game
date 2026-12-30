// Guest side of an online match: shows what the host sends and answers this player's own controls at once.
import { packFrame, unpackFrame } from './inputs.js';
import { Predictor } from './predict.js';
import { Replica } from './replica.js';

const nothing = () => {};

export class GuestMatch {
  /** own: this player's vehicle. */
  constructor(game, own) {
    this.game = game;
    this.own = own;
    this.replica = new Replica(game, own);
    this.sentAt = new Map(); // number of a frame of controls -> when it was sent
    this.seq = 0;
    this.ping = null; // milliseconds until the host has used our controls and we know about it
    this.visuals = Object.assign(Object.create(game), {
      hurt: nothing,
      emit: nothing,
      stoppedByGuards: () => false,
    });
  }

  get ready() {
    return this.replica.ready;
  }

  /** A message from the host. now: milliseconds. */
  receive(bytes, now) {
    const { replica } = this;
    replica.receive(bytes, now);
    if (!replica.ready) {
      return;
    }
    if (replica.restarted) {
      replica.restarted = false;
      this.predictor = new Predictor(this.game, replica, this.own);
      this.sentAt.clear();
    }
    this.predictor.correct();
    this.measurePing(replica.newest.acks[this.own], now);
  }

  measurePing(used, now) {
    const sent = this.sentAt.get(used);
    if (sent !== undefined) {
      const ms = now - sent;
      this.ping = this.ping === null ? ms : this.ping + (ms - this.ping) * 0.1;
      for (const seq of this.sentAt.keys()) {
        if (seq <= used) {
          this.sentAt.delete(seq);
        }
      }
    }
  }

  /** One frame: play everything back up to now and use this player's controls. Returns the bytes for the host. */
  step(dt, input, now) {
    const { replica } = this;
    replica.advance(dt);
    const bytes = packFrame({ seq: ++this.seq, dt, seen: replica.playedAt, input });
    this.predictor.play(unpackFrame(bytes)); // the rounded controls, exactly as the host will play them
    this.sentAt.set(this.seq, now);
    this.carryLoad();
    this.holdLaser();
    this.showShots(dt);
    return bytes;
  }

  /** What hangs under this player's helicopter moves along with it, not with its late copy. */
  carryLoad() {
    const { game, replica } = this;
    const load = this.own === 'hawk' && game.hawk.hp > 0 && game.hawk.hook;
    if (load && replica.lagging.x !== undefined) {
      this.swing ||= { load: null, x: 0, y: 0, z: 0 };
      const { swing } = this;
      if (swing.load === load) {
        for (const k of ['x', 'y', 'z']) {
          if (load[k] === swing.shown[k]) {
            load[k] = swing.real[k]; // playback did not move it since
          }
        }
      }
      swing.load = load;
      swing.real = { x: load.x, y: load.y, z: load.z };
      for (const k of ['x', 'y', 'z']) {
        load[k] += game.hawk[k] - replica.lagging[k];
      }
      swing.shown = { x: load.x, y: load.y, z: load.z };
    } else if (this.swing) {
      this.swing.load = null;
    }
  }

  /** The laser spot follows this pilot's own crosshair without waiting for the host. */
  holdLaser() {
    const { game } = this;
    const { hawk, laser } = game;
    if (this.own === 'hawk' && laser && hawk.zoom && !hawk.lock && hawk.aim) {
      laser.p = { ...hawk.aim };
    }
  }

  /** Shots are not sent, only the moment they are fired. Here they fly for show and hurt nobody. */
  showShots(dt) {
    const { game, visuals } = this;
    for (const event of game.events) {
      if (event.type === 'fire' && !event.mine && !this.isOwnGun(event)) {
        const { by, kind, p, d, v, left } = event;
        game.shots.push({
          ...p,
          px: p.x,
          py: p.y,
          pz: p.z,
          vx: d.x * v,
          vy: d.y * v,
          vz: d.z * v,
          kind,
          by,
          left,
          foe: !!by?.foe,
          from: { x: p.x, z: p.z },
          dmg: 0,
          splash: 0,
          life: 4,
        });
      }
    }
    game.events = game.events.filter((e) => e.type !== 'fire' || e.mine || !this.isOwnGun(e));
    visuals.shots = game.shots;
    visuals.moveShots(dt);
    game.shots = visuals.shots;
  }

  /** This player's guns fire here right away, so the host's report of the same shot is old news. */
  isOwnGun(event) {
    return event.by === this.game[this.own] && event.kind !== 'rocket';
  }
}
