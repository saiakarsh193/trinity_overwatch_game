// HUD: how close a ground enemy can get before it detects the Ghost, on the ground and on its maps.
import { STEALTH } from '../sim/config.js';
import { flat } from '../sim/geometry.js';
import { FOE, WARN } from './colors.js';

/** Rings around the Ghost: a ground enemy inside one detects it at once, or after a moment. */
const RINGS = [
  [STEALTH.near, FOE],
  [STEALTH.far, WARN],
];

export const stealthMethods = {
  /** Ground enemies the team has actually seen. */
  enemiesThatDetect(game) {
    return (game.alive || []).filter((e) => game.canDetectGhost(e) && e.track?.known);
  },

  /** Rings on the ground around the Ghost, fainter while no known enemy is near, and one around its locked target: shoot, and everyone in there joins in. */
  stealthRings({ game, unit, cam, width, height }) {
    if (unit !== game.ghost || unit.hp <= 0) {
      return;
    }
    const { ctx } = this;
    const near = this.enemiesThatDetect(game).some((e) => flat(e.track, unit) < 140);
    const ring = (around, range, color) =>
      this.ink(color, 2, () => {
        ctx.beginPath();
        let drawing = false;
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const x = around.x + Math.cos(a) * range;
          const z = around.z + Math.sin(a) * range;
          const y = Math.max(0, game.world.groundAt(x, z)) + 0.3;
          const p = this.project(cam, { x, y, z }, width, height);
          if (!p.back) {
            ctx[drawing ? 'lineTo' : 'moveTo'](p.x, p.y);
          }
          drawing = !p.back;
        }
        ctx.stroke();
      });
    ctx.globalAlpha = near ? 1 : 0.45;
    RINGS.forEach(([range, color]) => ring(unit, range, color));
    ctx.globalAlpha = 0.8;
    if (unit.lock?.hp > 0) {
      ring(unit.lock, STEALTH.help, WARN);
    }
    ctx.globalAlpha = 1;
  },

  /** The same rings, to scale, on the Ghost's maps. */
  stealthOnMap(game, kind, at, s) {
    const { ghost } = game;
    if ((kind !== 'ghost' && kind !== 'all') || !(ghost?.hp > 0)) {
      return;
    }
    for (const [range, color] of RINGS) {
      this.ink(color, 1.4, () => this.arc(...at(ghost.x, ghost.z), range * s));
    }
  },

  /** Metres from the middle of the round map to its edge. The Ghost's closes in when an enemy is near. */
  mapSpan(game, kind, unit) {
    if (kind !== 'ghost') {
      return kind === 'hawk' ? 520 : 420;
    }
    const close = this.enemiesThatDetect(game).some((e) => flat(e.track, unit) < 140) || unit.exposed;
    this.ghostSpan = (this.ghostSpan || 420) + ((close ? 125 : 420) - (this.ghostSpan || 420)) * 0.06;
    return this.ghostSpan;
  },
};
