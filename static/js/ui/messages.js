// HUD: messages and warnings.
import { WEATHER } from '../sim/config.js';
import { flaresWork, flat } from '../sim/geometry.js';
import { RIM } from '../world/world.js';
import { FOE, INK, PAL, PLATE, WARN } from './colors.js';

export const messageMethods = {
  /** An alert pops up on a plate. Everything else goes into the small log below it. */
  note(to, text, tone) {
    const alert = tone === 'alert';
    const list = (alert ? this.alerts : this.feed)[to];
    if (list.some((n) => n.text === text)) {
      return;
    }
    list.push({ text, life: (alert ? 3 : 2.6) + text.length * 0.03 });
    if (list.length > 2) {
      list.shift(); // the newest ones matter most
    }
  },

  /** Alerts and the log share the left edge, below the mission lines. */
  notes(kind, width) {
    const { ctx, em } = this;
    const room = Math.min(em * 38, width * 0.32);
    let y = em * 10.6;
    const [alert] = this.alerts[kind];
    if (alert) {
      const size = em * 1.9;
      const lines = this.wrapped(alert.text, size, room);
      const wide = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const high = em * (0.7 + lines.length * 2.5);
      ctx.globalAlpha = Math.min(1, alert.life * 2);
      this.roundedRect(em * 2, y, wide + em * 2, high, em * 0.7, PLATE);
      lines.forEach((line, i) => this.text(line, em * 3, y + em * (1.6 + i * 2.5), size, WARN));
      y += high + em;
    }
    for (const message of this.feed[kind]) {
      ctx.globalAlpha = Math.min(1, message.life) * 0.62;
      for (const line of this.wrapped(message.text, em * 1.55, room)) {
        this.text(line, em * 3, y + em, em * 1.55, INK, 'left', 500);
        y += em * 2;
      }
      y += em * 0.4;
    }
    ctx.globalAlpha = 1;
  },

  /** One-line states such as "Being airlifted" sit in the corner, just above the ability buttons. */
  stateLine(text, unit, height, color) {
    const above = this.states++ * 2.3; // a second one goes on top of the first
    this.text(
      text,
      this.em * 3,
      height - this.em * ((unit.tank ? 27 : 24) + above),
      this.em * 1.65,
      color,
      'left',
      500,
    );
  },

  /** Dangers to react to at once, below the compass and any progress bar. */
  alarms(game, kind, unit, width, height, key) {
    const em = this.em;
    const blink = Math.sin(this.clock * 14) > -0.2;
    const bars = [game.boss?.hp > 0 || game.flagFight(), game.siege || game.wave?.held > 0].filter(
      Boolean,
    ).length;
    const y = em * (8.6 + bars * 5.4);
    const say = (t, c = FOE) => blink && this.sign(t, width / 2, y, em * 2.1, c);
    if (unit.hp <= 0) {
      return;
    }
    if (Math.max(Math.abs(unit.x), Math.abs(unit.z)) > RIM - 2) {
      this.sign('Edge of the battlefield. Turn back', width / 2, y + em * 4, em * 2.1, INK);
    }
    if (kind === 'hawk') {
      const inbound = game.missiles.filter((m) => m.foe && m.target === unit);
      if (inbound.some((m) => flaresWork(m, unit))) {
        this.sign(`Flares now ${key.b}`, width / 2, y, em * 2.6, PAL);
      } else if (inbound.length) {
        say('Missile inbound. Get ready');
      } else if (game.time - (unit.painted ?? -9) < 0.5) {
        say('SAM locking on. Hide or leave the sector', WARN);
      } else if (game.weather.charge > 0.2) {
        say(`Lightning risk. Fly below ${WEATHER.storm.ceiling} m`, WARN);
      }
    } else if (game.strikes.some((s) => flat(s, unit) < s.r + 22)) {
      say('Incoming artillery. Move');
    }
    if (game.split) {
      this.stateLine('Jammer nearby: no shared sightings', unit, height, WARN);
    }
    if (game.hawk.hook === unit) {
      this.stateLine('Being airlifted', unit, height, PAL);
    }
  },
};
