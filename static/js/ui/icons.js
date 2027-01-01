// HUD: every icon. Bases are round badges with a flag, enemies are diamonds with a plain solid symbol. Blue is ours, red is theirs.
import { FIND, FOE, FONT, INK, PAL, TAU, WARN } from './colors.js';
import { DROP } from '../sim/config.js';

const DARK = '#0c1216';
const PANEL = 'rgba(12,18,22,.88)';

/** Solid symbols, drawn in a box from -10 to 10. */
const SHAPES = {
  bolt: 'M2.4-9L-6 1.6H-.9L-2.4 9L6-1.6H.9Z',
  missile: 'M0-9.5C2.6-6.8 2.6-4.4 2.6-2.4V3.6L5.6 6.8V8.8H-5.6V6.8L-2.6 3.6V-2.4C-2.6-4.4-2.6-6.8 0-9.5Z',
  flak: 'M-4.4-8H-1.7V2.6H1.7V-8H4.4V2.6H7V7H-7V2.6H-4.4Z',
  dot: 'M-4.6 0A4.6 4.6 0 1 0 4.6 0A4.6 4.6 0 1 0-4.6 0Z',
  armour: 'M-4.4-3.6H4.4A3.6 3.6 0 0 1 4.4 3.6H-4.4A3.6 3.6 0 0 1-4.4-3.6Z',
  slash: 'M2.8-6.5H6.4L-2.8 6.5H-6.4Z',
  bars: 'M-6-4.6H6V-1.3H-6ZM-6 1.3H6V4.6H-6Z',
  shield: 'M0-8.5L7-5.6V0C7 4.6 3.6 7.2 0 8.8C-3.6 7.2-7 4.6-7 0V-5.6Z',
  rotor: 'M-8-4.4L0-.9L8-4.4V4.4L0 .9L-8 4.4Z',
  dart: 'M0-7.5L6.6 6L0 2.6L-6.6 6Z',
  truck: 'M-8.5-5H2V4.5H-8.5ZM3.2-2H6.2L8.5 1V4.5H3.2Z',
  bunker: 'M-8 5.5V-.6L-4.6-5.5H4.6L8-.6V5.5Z',
  drop: 'M0-9C3-4 5.4-1.2 5.4 2.2A5.4 5.4 0 0 1-5.4 2.2C-5.4-1.2-3-4 0-9Z',
  grid: 'M-6.5-6.5H-1.1V-1.1H-6.5ZM1.1-6.5H6.5V-1.1H1.1ZM-6.5 1.1H-1.1V6.5H-6.5ZM1.1 1.1H6.5V6.5H1.1Z',
  star: 'M0-9.5L2.5-3.1L9.3-2.7L4 1.6L5.8 8.2L0 4.5L-5.8 8.2L-4 1.6L-9.3-2.7L-2.5-3.1Z',
  cross: 'M-7-4.4L-4.4-7L0-2.6L4.4-7L7-4.4L2.6 0L7 4.4L4.4 7L0 2.6L-4.4 7L-7 4.4L-2.6 0Z',
  person: 'M0-8.5A3.4 3.4 0 1 1 0-1.7A3.4 3.4 0 1 1 0-8.5ZM-6.6 7.5C-6.6 2 -3.6-.2 0-.2S6.6 2 6.6 7.5Z',
  chevrons: 'M-7.5-8L0-2.6L7.5-8V-3.6L0 1.8L-7.5-3.6ZM-7.5-.4L0 5L7.5-.4V4L0 9.4L-7.5 4Z',
  pin: 'M0 9.5C-4.4 3.8-6.4 1-6.4-2.6A6.4 6.4 0 0 1 6.4-2.6C6.4 1 4.4 3.8 0 9.5Z',
  aim: 'M-1.4-9H1.4V-3.8H-1.4ZM-1.4 3.8H1.4V9H-1.4ZM-9-1.4H-3.8V1.4H-9ZM3.8-1.4H9V1.4H3.8Z',
  alert: 'M-2-8.5H2L1.4 2H-1.4ZM-1.9 4.2H1.9V8H-1.9Z',
  banner: 'M-8.2-9H-6.2V9.4H-8.2ZM-5.4-8.2C-2-9.8 1.6-6.4 8.6-8.2V3.4C1.6 5.2-2 1.8-5.4 3.4Z',
  flag: 'M-6-8.5H-3.8V8.5H-6ZM-2.8-8H7.4L4.6-4L7.4 0H-2.8Z',
  tower:
    'M0-3.4L4.8 9H2.5L0 2.4L-2.5 9H-4.8ZM-1.7-6A1.7 1.7 0 1 0 1.7-6A1.7 1.7 0 1 0-1.7-6ZM-3.8-9.6C-5.6-7.6-5.6-4.6-3.8-2.6L-5.2-1.4C-8-4.4-8-7.8-5.2-10.8ZM3.8-9.6C5.6-7.6 5.6-4.6 3.8-2.6L5.2-1.4C8-4.4 8-7.8 5.2-10.8Z',
  down: 'M0 8.5L-7.4 0H-3.1V-8.5H3.1V0H7.4Z',
  parachute:
    'M-9-1.8A9 7.6 0 0 1 9-1.8Q6.7-3.8 4.5-1.8Q2.2-3.8 0-1.8Q-2.2-3.8-4.5-1.8Q-6.7-3.8-9-1.8ZM-8.4-.7L-7-1L-1.8 4.2H-3.4ZM8.4-.7L7-1L1.8 4.2H3.4ZM-3.4 4.6H3.4V9.6H-3.4Z',
  crate: 'M-7.5-6.5H7.5V-2.4H-7.5ZM-6.5-1.2H-1.2V7H-6.5ZM1.2-1.2H6.5V7H1.2Z',
  tankHull: 'M-5.4-6.6L-3.8-8.4H3.8L5.4-6.6V8.6H-5.4Z',
  tankTurret: 'M-.9-13H.9V-3.6H2.7L3.6-1.6V3L2.2 4.9H-2.2L-3.6 3V-1.6L-2.7-3.6H-.9Z',
  heli: 'M0-9.5C2.8-9 3.6-5.6 3.2-1.4L1.3 2.4L.9 8.6H3.2V10.4H-3.2V8.6H-.9L-1.3 2.4L-3.2-1.4C-3.6-5.6-2.8-9 0-9.5Z',
  ghost: 'M0-11L5.4-2.4L5 8L0 5.6L-5 8L-5.4-2.4Z',
};

const paths = {};
const shapeOf = (name) => (paths[name] ||= new Path2D(SHAPES[name]));

/** Symbol for each kind of enemy. A decoy looks like the tank it copies. */
const ENEMY = {
  technical: 'slash',
  apc: 'bars',
  tank: 'armour',
  heavy: 'armour',
  decoy: 'armour',
  sam: 'missile',
  aaa: 'flak',
  arty: 'dot',
  jammer: 'bolt',
  ward: 'shield',
  truck: 'truck',
  bunker: 'bunker',
  gunship: 'rotor',
  drone: 'dart',
  fuel: 'drop',
  nest: 'grid',
  goliath: 'star',
};

/** Enemies worth planning around keep their symbol even on the whole map. */
const KEY_TARGETS = new Set(['sam', 'jammer', 'arty', 'ward', 'aaa', 'goliath']);

const CALL_SHAPE = { attack: 'aim', help: 'alert', meet: 'flag', back: 'down' };

export const iconMethods = {
  /** A solid symbol, `size` from its middle to its edge. */
  symbol(name, x, y, size, color) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 10, size / 10);
    ctx.fillStyle = color;
    ctx.fill(shapeOf(name));
    ctx.restore();
  },

  /** The plate behind a symbol: 'square', 'diamond' or 'round'. r is half its width. */
  plate(shape, x, y, r, fill, edge = DARK, width = 1.4) {
    const { ctx } = this;
    ctx.beginPath();
    if (shape === 'square') {
      ctx.roundRect(x - r, y - r, r * 2, r * 2, r * 0.36);
    } else if (shape === 'diamond') {
      ctx.moveTo(x, y - r * 1.3);
      ctx.lineTo(x + r * 1.3, y);
      ctx.lineTo(x, y + r * 1.3);
      ctx.lineTo(x - r * 1.3, y);
      ctx.closePath();
    } else {
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8,12,15,.6)';
    ctx.lineWidth = width + 1.8;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  },

  /** A letter in the middle of a plate, without the usual text shadow. */
  plateLetter(letter, x, y, r, color) {
    const { ctx } = this;
    ctx.font = `700 ${r * 1.45}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(letter, x, y + r * 0.09);
  },

  /** A ring that grows and fades. */
  pulse(x, y, r, color, reach = 1.8) {
    const { ctx } = this;
    const k = (this.clock * 0.7) % 1;
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    this.arc(x, y, r * (1 + k * (reach - 1)));
    ctx.globalAlpha = 1;
  },

  /** A white flag on a round badge. letter: the sector, written on the flag. */
  baseBadge(x, y, r, [light, dark], ring, letter) {
    const { ctx } = this;
    const fill = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.05);
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    this.plate('round', x, y, r, fill, ring, Math.max(1.4, r * 0.13));
    this.symbol('banner', x, y, r * 0.66, '#fff');
    if (letter) {
      ctx.font = `800 ${r * 0.86}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = dark;
      ctx.fillText(letter, x + r * 0.1, y - r * 0.12);
    }
  },

  /** Enemy base with its sector letter. The current target is brighter and pulses. */
  badge(x, y, letter, goal, em) {
    const r = em * (goal ? 2 : 1.65);
    if (goal) {
      this.pulse(x, y, r * 1.1, FOE);
    }
    this.baseBadge(
      x,
      y,
      r,
      goal ? ['#ff6a55', '#b01e12'] : ['#a8382c', '#64140e'],
      goal ? INK : '#e9a79c',
      letter,
    );
  },

  /** Home, or a captured base with its letter. */
  friendlyBase(x, y, em, letter) {
    this.baseBadge(x, y, em * 1.8, ['#5fb0f2', '#14568f'], INK, letter);
  },

  /** An enemy on a map. Small ones are plain diamonds until there is room for their symbol. */
  enemyIcon(x, y, type, color, em, roomy) {
    const important = KEY_TARGETS.has(type);
    const r = em * (type === 'goliath' ? 1.9 : important ? 1.15 : roomy ? 1 : 0.55);
    this.plate('diamond', x, y, r, color, DARK, 1);
    if (type && (important || roomy)) {
      this.symbol(ENEMY[type], x, y, r * 0.72, DARK);
    }
  },

  /** Plate with a symbol, for jobs, finds, supplies and calls. */
  taskIcon(name, x, y, em, color) {
    this.plate('round', x, y, em * 1.35, PANEL, color);
    this.symbol(name, x, y, em * 0.88, color);
  },

  /** A crate on a parachute. Once landed, the ring round it runs down with its time. */
  dropIcon(x, y, em, crate) {
    const r = em * 1.9;
    this.plate('round', x, y, r, WARN, DARK, 1);
    this.symbol('parachute', x, y, r * 0.74, DARK);
    if (crate.chute) {
      this.pulse(x, y, r * 1.1, WARN);
    } else {
      this.ink(WARN, 2, () => this.arc(x, y, r * 1.28, -TAU / 4, (crate.life / DROP.lasts - 0.25) * TAU));
    }
  },

  findIcon(x, y, em, found) {
    this.plate('round', x, y, em * 1.35, PANEL, FIND);
    if (found) {
      this.symbol('crate', x, y, em * 0.8, FIND);
    } else {
      this.plateLetter('?', x, y, em * 1.35, FIND);
    }
  },

  callIcon(id, x, y, em, color) {
    this.pulse(x, y, em * 1.4, color, 2);
    this.taskIcon(CALL_SHAPE[id], x, y, em, color);
  },

  /** Where a player went down. */
  downedIcon(x, y, em) {
    this.pulse(x, y, em * 1.4, WARN, 2.4);
    this.plate('round', x, y, em * 1.35, WARN);
    this.symbol('cross', x, y, em * 0.8, DARK);
  },

  escortIcon(x, y, em, flies) {
    this.plate('square', x, y, em * 0.72, PAL, DARK, 1);
    this.symbol(flies ? 'dart' : 'armour', x, y, em * 0.52, DARK);
  },

  /** Seen from above, pointing along angle a. kind: hawk, hammer or ghost. */
  vehicleIcon(x, y, a, color, kind, em) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(em * 0.19, em * 0.19);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = DARK;
    const draw = (name, fill, edge) => {
      ctx.lineWidth = edge;
      ctx.stroke(shapeOf(name));
      ctx.fillStyle = fill;
      ctx.fill(shapeOf(name));
    };
    if (kind === 'hawk') {
      draw('heli', color, 3.4);
      ctx.save();
      ctx.translate(0, -3);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, TAU);
      ctx.fill();
      ctx.rotate(this.clock * 5);
      ctx.fillStyle = color;
      ctx.fillRect(-11, -0.7, 22, 1.4);
      ctx.fillRect(-0.7, -11, 1.4, 22);
      ctx.restore();
    } else if (kind === 'ghost') {
      draw('ghost', color, 3.4);
      ctx.fillStyle = DARK;
      ctx.fillRect(-0.8, -7, 1.6, 9);
    } else {
      draw('tankHull', color, 3.4);
      draw('tankTurret', color, 2);
    }
    ctx.restore();
  },

  /** Where a player is looking, as a fading cone. a: canvas angle in radians. */
  viewCone(x, y, a, r) {
    const { ctx } = this;
    const fade = ctx.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, 'rgba(255,255,255,.42)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, a - 0.5, a + 0.5);
    ctx.fill();
  },
};
