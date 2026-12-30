// HUD: boxes around the enemies your side knows about.
import { dist, flat } from '../sim/geometry.js';
import { FOE, FUSED, LASER, RADAR } from './colors.js';
import { clamp } from '../world/maths.js';

export const contactMethods = {
  contacts(game, kind, cam, width, height, unit) {
    const ctx = this.ctx;
    const em = this.em;
    const own = kind === 'hawk' ? 'eye' : 'tank';
    const list = game.alive || [];
    let named = unit.lock; // only one contact is named at a time
    if (!named) {
      let best = em * 16;
      for (const enemy of list) {
        if (enemy.track && Math.min(enemy.track.eye, enemy.track.tank, enemy.track.radar) < 26) {
          const screen = this.project(
            cam,
            { x: enemy.track.x, y: enemy.track.y + enemy.h, z: enemy.track.z },
            width,
            height,
          );
          const d = Math.hypot(screen.x - width / 2, screen.y - height / 2);
          if (screen.on && d < best) {
            best = d;
            named = enemy;
          }
        }
      }
    }
    for (const enemy of list) {
      const k = enemy.track;
      const seen = k ? Math.min(k.eye, k.tank) : 99;
      if (!k || Math.min(seen, k.radar) > 26) {
        continue; // what only a radio tower reports stays on the maps
      }
      if (game.split && k[own] > 3 && (kind === 'hawk' || k.radar > 6)) {
        continue;
      } // jammed: only what your own crew sees
      const live = k.err === 0 && seen < 0.5;
      const p = live ? { x: enemy.x, y: enemy.y + enemy.h, z: enemy.z } : { x: k.x, y: k.y + 2, z: k.z };
      const screen = this.project(cam, p, width, height);
      if (!screen.on) {
        continue;
      }
      const far = flat(enemy, unit);
      const size = clamp(
        (enemy.r * 1.15 * height) /
          (2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(8, dist(enemy, unit))),
        em * 0.8,
        em * 6,
      );
      const color = k.fused ? FUSED : live ? FOE : RADAR;
      ctx.globalAlpha = live ? 1 : clamp(1.2 - k.age / 26, 0.3, 0.85);
      if (k.fused) {
        this.ink(color, 1.5, () => {
          ctx.beginPath();
          ctx.moveTo(screen.x, screen.y - size * 1.15);
          ctx.lineTo(screen.x + size * 1.15, screen.y);
          ctx.lineTo(screen.x, screen.y + size * 1.15);
          ctx.lineTo(screen.x - size * 1.15, screen.y);
          ctx.closePath();
          ctx.stroke();
        });
      } else if (live) {
        this.ink(color, 1.4, () => {
          for (const a of [-1, 1]) {
            for (const b of [-1, 1]) {
              this.line(
                screen.x + a * size,
                screen.y + b * size,
                screen.x + a * size * 0.55,
                screen.y + b * size,
                screen.x + a * size,
                screen.y + b * size,
                screen.x + a * size,
                screen.y + b * size * 0.55,
              );
            }
          }
        });
      } else {
        ctx.setLineDash([4, 4]);
        this.ink(color, 1.5, () => this.arc(screen.x, screen.y, em));
        ctx.setLineDash([]);
      }
      if (enemy === named || enemy.spec.boss) {
        this.claimLabelSpace(
          'Unknown 1000',
          screen.x,
          screen.y - (live ? size : em) - em * 1.5,
          em * 1.75,
          'center',
        );
        this.text(
          `${k.known ? game.nameOfEnemy(enemy) : 'Unknown'} ${Math.round(far / 10) * 10}`,
          screen.x,
          screen.y - (live ? size : em) - em * 1.5,
          em * 1.75,
          color,
          'center',
        );
        if (live) {
          this.bar(screen.x - em * 2.2, screen.y + size + em, em * 4.4, 2, enemy.hp / enemy.max, color);
        }
      }
      if (enemy === unit.lock) {
        this.ink(LASER, 1.8, () => this.arc(screen.x, screen.y, size * 1.5));
      }
      ctx.globalAlpha = 1;
    }
  },
};
