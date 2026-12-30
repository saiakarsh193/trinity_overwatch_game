// HUD: text, bars and lines. Icons are in icons.js.
import { FONT, INK, PLATE, TAU } from './colors.js';
import { clamp } from '../world/maths.js';

export const drawingMethods = {
  text(s, x, y, size, color = INK, align = 'left', weight = 600, room) {
    const ctx = this.ctx;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.85)';
    ctx.shadowBlur = 3 * this.dpr;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y, room);
    ctx.shadowBlur = 0;
  },

  fontOf(size, weight = 600) {
    return `${weight} ${size}px ${FONT}`;
  },

  /** Split a text into lines no wider than `room`. */
  wrapped(text, size, room) {
    this.ctx.font = this.fontOf(size, 500);
    const lines = [''];
    for (const word of text.split(' ')) {
      const longer = `${lines[lines.length - 1]} ${word}`.trim();
      if (lines[lines.length - 1] && this.ctx.measureText(longer).width > room) {
        lines.push(word);
      } else {
        lines[lines.length - 1] = longer;
      }
    }
    return lines;
  },

  bar(x, y, w, h, k, color) {
    const q = clamp(k, 0, 1);
    this.roundedRect(x - 1, y - 1, w + 2, h + 2, h, PLATE);
    this.roundedRect(x, y, w, h, h / 2, 'rgba(255,255,255,.2)');
    if (q > 0) {
      this.roundedRect(x, y, Math.max(h, w * q), h, h / 2, color);
    }
  },

  /** Centred warning on a dark plate. */
  sign(t, x, y, size, color) {
    const ctx = this.ctx;
    ctx.font = `600 ${size}px ${FONT}`;
    const w = ctx.measureText(t).width + size * 1.6;
    this.roundedRect(x - w / 2, y - size * 0.95, w, size * 1.9, size * 0.6, 'rgba(11,15,19,.66)');
    this.text(t, x, y, size, color, 'center');
  },

  /** Claim space for a label. False if another label is already there. */
  claimLabelSpace(t, x, y, size, edge) {
    const ctx = this.ctx;
    ctx.font = `600 ${size}px ${FONT}`;
    const w = ctx.measureText(t).width;
    const l = edge === 'left' ? x : edge === 'right' ? x - w : x - w / 2;
    const r = [l, y - size * 0.7, l + w, y + size * 0.7];
    if (this.labelBoxes.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) {
      return false;
    }
    this.labelBoxes.push(r);
    return true;
  },

  roundedRect(x, y, w, h, r, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  },

  line(...p) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < p.length; i += 4) {
      ctx.moveTo(p[i], p[i + 1]);
      ctx.lineTo(p[i + 2], p[i + 3]);
    }
    ctx.stroke();
  },

  /** Dark halo first, so thin sights stay readable over sky and snow alike. */
  ink(color, width, draw) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(8,11,14,.45)';
    ctx.lineWidth = width + 1.8;
    draw();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    draw();
  },

  arc(x, y, r, a = 0, b = TAU) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, r, a, b);
    ctx.stroke();
  },
};
