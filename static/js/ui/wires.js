// HUD: the wire puzzle on the screen of whoever hacks a tower.
import { HACK } from '../sim/config.js';
import { DIM, FOE, INK, LASER } from './colors.js';

/** Each wire has a colour and a shape, so it also works for players who mix up colours. */
const WIRES = [
  { color: '#ff5f52', shape: '●' },
  { color: '#5aa9ff', shape: '■' },
  { color: '#ffd84a', shape: '▲' },
  { color: '#62e08a', shape: '◆' },
  { color: '#c08bff', shape: '★' },
  { color: '#eef2f5', shape: '✚' },
];

export const wireMethods = {
  wirePanel(game, unit, width, height, key) {
    const { wires } = game;
    if (wires?.by !== unit) {
      return;
    }
    const { ctx, em } = this;
    const w = em * 54;
    const h = em * 52;
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    const hurry = wires.left < 2.5;
    const rowY = (i) => y + em * (13.6 + i * 6);
    const leftX = x + em * 9;
    const rightX = x + w - em * 9;
    this.roundedRect(x, y, w, h, em * 1.4, 'rgba(11,15,19,.93)');
    this.text('Match the wires', x + em * 3, y + em * 4, em * 3);
    this.text(`${wires.left.toFixed(1)} s`, x + w - em * 3, y + em * 4, em * 3, hurry ? FOE : INK, 'right');
    this.bar(x + em * 3, y + em * 7.4, w - em * 6, 5, wires.left / HACK.seconds, hurry ? FOE : LASER);
    wires.from.forEach((id, i) => {
      const to = wires.to.indexOf(id);
      if (i < wires.done) {
        this.wireLine(leftX, rowY(i), rightX, rowY(to), id);
      }
    });
    if (wires.done < HACK.wires) {
      ctx.setLineDash([em, em * 0.8]);
      this.wireLine(leftX, rowY(wires.done), rightX, rowY(wires.at), wires.from[wires.done]);
      ctx.setLineDash([]);
    }
    for (let i = 0; i < HACK.wires; i++) {
      this.wireEnd(leftX, rowY(i), wires.from[i], i === wires.done, i < wires.done);
      this.wireEnd(rightX, rowY(i), wires.to[i], i === wires.at, game.socketUsed(i));
    }
    this.text(
      `Stick up or down to choose, ${key.a} to connect`,
      width / 2,
      y + h - em * 3,
      em * 2.1,
      DIM,
      'center',
      500,
    );
  },

  wireLine(x0, y0, x1, y1, id) {
    const { ctx, em } = this;
    ctx.strokeStyle = WIRES[id].color;
    ctx.lineWidth = em * 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + em * 14, y0, x1 - em * 14, y1, x1, y1);
    ctx.stroke();
  },

  /** One end of a wire. A white ring marks the two ends being joined now. */
  wireEnd(x, y, id, chosen, used) {
    const { ctx, em } = this;
    const { color, shape } = WIRES[id];
    ctx.fillStyle = color;
    ctx.globalAlpha = used ? 0.45 : 1;
    ctx.beginPath();
    ctx.arc(x, y, em * 2.1, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    this.text(shape, x, y, em * 2, '#10161c', 'center');
    if (chosen) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, em * 2.7, 0, 7);
      ctx.stroke();
    }
  },
};
