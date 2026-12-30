// HUD: the ping wheel and the calls players send with it.
import { flat } from '../sim/geometry.js';
import { CALLS } from '../sim/pings.js';
import { DIM, FOE, INK, LASER, WARN } from './colors.js';

export const CALL_COLOR = { attack: FOE, help: WARN, meet: LASER, back: LASER };

/** Where each call sits on the wheel, clockwise from the top. */
const PLACES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export const pingMethods = {
  pingWheel(unit, width, height) {
    if (!unit.wheel?.open) {
      return;
    }
    const { ctx, em } = this;
    const cx = width / 2;
    const cy = height * 0.5;
    ctx.fillStyle = 'rgba(11,15,19,.8)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, em * 28, em * 17, 0, 0, 7);
    ctx.fill();
    CALLS.forEach((call, i) => {
      const chosen = i === unit.wheel.pick;
      const [dx, dy] = PLACES[i];
      const x = cx + dx * em * 17;
      const y = cy + dy * em * 11;
      this.roundedRect(
        x - em * 7.6,
        y - em * 2.6,
        em * 15.2,
        em * 5.2,
        em * 1.2,
        chosen ? 'rgba(24,40,34,.95)' : 'rgba(255,255,255,.1)',
      );
      this.text(call.name, x, y, em * 2.2, chosen ? CALL_COLOR[call.id] : INK, 'center');
    });
    this.text(unit.wheel.pick < 0 ? 'Aim to choose' : 'Let go to send', cx, cy, em * 1.9, DIM, 'center', 500);
  },

  /** Calls from the others, and your own, over the battlefield. */
  pingPins(pane) {
    const { game, unit, kind } = pane;
    const { em } = this;
    for (const ping of game.pings) {
      if (ping.follow === unit) {
        continue;
      }
      const who = ping.by === kind ? 'You' : game.name(game[ping.by]);
      const metres = Math.round(flat(ping.p, unit) / 10) * 10;
      const label = `${who}: ${ping.call.say} ${metres} m`;
      this.pinAt(pane, ping.p, 5, CALL_COLOR[ping.call.id], label, (x, y) =>
        this.callIcon(ping.call.id, x, y, em, CALL_COLOR[ping.call.id]),
      );
    }
  },
};
