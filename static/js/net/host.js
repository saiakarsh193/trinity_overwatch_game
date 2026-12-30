// Host side of an online match: takes in the guests' controls and sends out what happens.
import { INTERVAL, Publisher } from './publisher.js';
import { Timeline } from './timeline.js';
import { unpackFrame } from './inputs.js';

const SILENCE = 0.25; // seconds without controls until a vehicle is steered as if nobody touched it
const FULL = 0.12; // seconds of controls waiting: play them a little faster
const OVERFULL = 0.5; // so many that they are played at once

const idle = () => ({ move: [0, 0], aim: [0, 0], down: {}, hit: {}, fire: false, item: false, mouse: null });

export class HostMatch {
  /** solids: how many buildings the battlefield had before the match began. send(bytes, to): to is a guest or 0 for all. */
  constructor(game, solids, send) {
    this.game = game;
    this.send = send;
    this.publisher = new Publisher(game, solids);
    this.timeline = game.timeline = new Timeline(game);
    this.drivers = new Map(); // vehicle -> { queue, seq, credit, silent }
    this.nextUpdate = 0;
  }

  /** Controls of a guest came in. */
  receive(role, bytes) {
    const driver = this.driver(role);
    const frame = unpackFrame(bytes);
    if (frame.seq > driver.newest) {
      driver.newest = frame.seq;
      driver.queue.push(frame);
    }
  }

  driver(role) {
    if (!this.drivers.has(role)) {
      this.drivers.set(role, { queue: [], seq: 0, newest: 0, credit: 0, silent: 0 });
    }
    return this.drivers.get(role);
  }

  /** A guest came in or came back: their controls start counting from the beginning. */
  welcome(role, to) {
    if (role) {
      this.drivers.delete(role);
    }
    this.send(this.publisher.start(this.acks()), to);
  }

  /** The frames of controls to play for this vehicle now. Uneven arrival is evened out by a short queue. */
  controls(role, dt) {
    const driver = this.driver(role);
    const { queue } = driver;
    const waiting = queue.reduce((sum, f) => sum + f.dt, 0);
    driver.credit += dt * (waiting > FULL ? 1.3 : 1);
    if (waiting > OVERFULL) {
      driver.credit = waiting - FULL / 2;
    }
    const frames = [];
    while (queue.length && queue[0].dt <= driver.credit + 0.004) {
      const frame = queue.shift();
      driver.credit -= frame.dt;
      driver.seq = frame.seq;
      frames.push(frame);
    }
    if (!queue.length) {
      driver.credit = Math.min(driver.credit, 0.02);
    }
    driver.silent = frames.length ? 0 : driver.silent + dt;
    if (driver.silent > SILENCE) {
      frames.push({ seq: driver.seq, dt, seen: this.game.time, input: idle() });
    }
    return { frames };
  }

  acks() {
    return [...this.drivers].map(([role, driver]) => [role, driver.seq]);
  }

  /** After the rules have run: remember where everyone was, and send an update when it is time. */
  step(events) {
    const { game, publisher } = this;
    publisher.collect(events);
    this.timeline.record();
    if (game.time >= this.nextUpdate || game.over) {
      this.nextUpdate = Math.max(this.nextUpdate + INTERVAL, game.time + INTERVAL * 0.5);
      this.send(publisher.update(this.acks()), 0);
    }
  }
}
