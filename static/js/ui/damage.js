// HUD: being hit and running low. Red screen edges, arrows towards the shooter, and the health bar.
import { DIM, FOE, INK } from './colors.js';
import { clamp, wrap } from '../world/maths.js';

/** Share of full health below which the screen edge turns red and stays red. */
export const LOW_HEALTH = 0.35;

const RED = '226,32,22';
const FLASH = 0.55; // seconds a hit lights up the screen edge
const ARROW = 1.5; // seconds an arrow points at the shooter
const TRAIL = { wait: 0.6, speed: 0.45 }; // the lost part of the health bar stays, then shrinks (share per second)

export const damageMethods = {
  /** A player was hit. angle: world direction of the shooter, null if there is none. share: of full health. */
  hurt(to, angle, share) {
    const power = clamp(0.3 + share * 4, 0.3, 1);
    const wound = (this.wounds[to] ||= { flash: 0, power: 0, at: 0, angle: null });
    wound.power = Math.max(power, wound.flash > 0 ? wound.power * (wound.flash / FLASH) : 0);
    Object.assign(wound, { flash: FLASH, at: this.clock, angle });
    if (angle === null) {
      return;
    }
    // one arrow per direction, so a burst does not pile up
    const same = this.marks[to].find((mark) => Math.abs(wrap(mark.a - angle)) < 0.4);
    if (same) {
      Object.assign(same, { a: angle, life: ARROW, power: Math.max(same.power * 0.8, power) });
    } else {
      this.marks[to].push({ a: angle, life: ARROW, power });
    }
  },

  fadeWounds(dt) {
    for (const wound of Object.values(this.wounds)) {
      wound.flash = Math.max(0, wound.flash - dt);
    }
  },

  /** Direction on the screen, as a canvas angle: up is ahead, down is behind. */
  screenAngle: (angle, unit) => -wrap(angle - unit.look) - Math.PI / 2,

  /** Red at the screen edges: a slow pulse at low health, and a flash on the side a hit came from. */
  redEdges({ unit, kind, width, height }) {
    const health = unit.hp / unit.max;
    if (unit.hp > 0 && health < LOW_HEALTH) {
      const worse = 1 - health / LOW_HEALTH;
      const beat = 0.5 + 0.5 * Math.sin(this.clock * (3 + worse * 3));
      this.redEdge(width, height, (0.4 + worse * 0.35) * (0.7 + beat * 0.3), 0.82 - worse * 0.2);
    }
    const wound = this.wounds[kind];
    if (wound?.flash > 0) {
      const strength = wound.power * (wound.flash / FLASH) * 0.85;
      const angle = wound.angle === null ? null : this.screenAngle(wound.angle, unit);
      this.redEdge(width, height, strength, 0.7, angle);
    }
  },

  /** clear: size of the clear middle, 1 reaches the edge. angle: the side that gets most of the red. */
  redEdge(width, height, strength, clear, angle = null) {
    const { ctx } = this;
    const x = angle === null ? 0 : -Math.cos(angle) * 0.45;
    const y = angle === null ? 0 : -Math.sin(angle) * 0.45;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(width / 2, height / 2);
    const red = ctx.createRadialGradient(x, y, clear, x, y, 1.5);
    red.addColorStop(0, `rgba(${RED},0)`);
    red.addColorStop(1, `rgba(${RED},${strength})`);
    ctx.fillStyle = red;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  },

  /** Arrows around the crosshair that point at whoever hit you. Harder hits are bigger. */
  hitArrows({ unit, kind, width, height }) {
    const { ctx, em } = this;
    for (const mark of this.marks[kind]) {
      const size = em * (1.6 + mark.power * 1.8);
      const r = em * 15;
      ctx.save();
      ctx.globalAlpha = Math.min(1, mark.life * 1.6);
      ctx.translate(width / 2, height / 2);
      ctx.rotate(this.screenAngle(mark.a, unit));
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.3, 0.3);
      ctx.lineTo(r + size * 1.5, 0);
      ctx.closePath();
      ctx.fillStyle = FOE;
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.lineWidth = em * 0.3;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
  },

  /** Number and bar. The part just lost stays white for a moment before it drains. */
  healthBar(unit, kind, x, y) {
    const { ctx, em } = this;
    const share = clamp(unit.hp / unit.max, 0, 1);
    const wound = (this.wounds[kind] ||= { flash: 0, power: 0, at: -9, angle: null });
    const since = clamp(this.clock - (wound.seen ?? this.clock), 0, 0.1);
    wound.seen = this.clock;
    if (this.clock - wound.at > TRAIL.wait) {
      wound.trail = (wound.trail ?? share) - TRAIL.speed * since;
    }
    wound.trail = Math.max(share, wound.trail ?? share);
    const low = share < LOW_HEALTH;
    const color = low || wound.flash > 0 ? FOE : INK;
    const width = em * 27;
    this.text(`${Math.ceil(share * 100)}`, x, y - em * 3.4, em * (5.4 + (wound.flash / FLASH) * 0.9), color);
    this.text(low ? 'health low' : 'health', x + em * 9.6, y - em * 2.7, em * 2, low ? FOE : DIM);
    this.bar(x, y, width, 5, share, low ? FOE : INK);
    if (wound.trail > share + 0.002) {
      ctx.fillStyle = low ? INK : FOE;
      ctx.fillRect(x + width * share, y, width * (wound.trail - share), 5);
    }
  },
};
