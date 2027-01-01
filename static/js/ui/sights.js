// HUD: crosshairs, zoom sights and lock rings.
import { RANGE } from '../sim/config.js';
import { flat } from '../sim/geometry.js';
import { DIM, FOE, FUSED, INK, LASER, TAU, WARN } from './colors.js';

export const sightMethods = {
  zoomFrame(unit, kind, width, height) {
    const ctx = this.ctx;
    const k = Math.min(width, height);
    const r = ctx.createRadialGradient(
      width / 2,
      height / 2,
      k * 0.42,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.68,
    );
    r.addColorStop(0, 'rgba(0,0,0,0)');
    r.addColorStop(1, 'rgba(0,0,0,.66)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, width, height);
    const a = k * 0.36;
    const b = a * 0.2;
    this.ink(DIM, 1.5, () => {
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) {
          this.line(
            width / 2 + s * a,
            height / 2 + t * a,
            width / 2 + s * (a - b),
            height / 2 + t * a,
            width / 2 + s * a,
            height / 2 + t * a,
            width / 2 + s * a,
            height / 2 + t * (a - b),
          );
        }
      }
    });
  },

  heliSight(game, unit, cam, width, height) {
    const ctx = this.ctx;
    const em = this.em;
    const x = width / 2;
    const y = height / 2;
    const laser = game.laser;
    if (!unit.zoom) {
      this.ink(unit.near ? FOE : INK, 1.8, () => {
        this.arc(x, y, em * 1.5);
        this.line(x - em * 3.2, y, x - em * 1.5, y, x + em * 1.5, y, x + em * 3.2, y);
      });
      ctx.fillStyle = INK;
      ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      this.rangeWarning(unit, x, y, RANGE.hawk);
    } else {
      const c = laser ? (laser.ready ? LASER : INK) : FOE;
      this.ink(c, 1.8, () =>
        this.line(
          x - em * 8,
          y,
          x - em * 1.4,
          y,
          x + em * 1.4,
          y,
          x + em * 8,
          y,
          x,
          y - em * 8,
          x,
          y - em * 1.4,
          x,
          y + em * 1.4,
          x,
          y + em * 8,
        ),
      );
      if (laser) {
        this.ink(LASER, 3, () => this.arc(x, y, em * 4.4, -Math.PI / 2, -Math.PI / 2 + TAU * unit.laser));
      }
      const tankGap = laser?.ready && game.hammer.hp > 0 ? flat(game.hammer, laser.p) : 0;
      const tooFar = tankGap > RANGE.missile;
      this.text(
        game.laserJam
          ? game.laserJam === 'tower'
            ? 'No laser here until the radio tower is hacked'
            : 'Laser jammed. Destroy the jammers in that sector'
          : tooFar
            ? `Laser on, but ${Math.round(tankGap)} m from the tank. Missiles reach ${RANGE.missile} m`
            : laser?.ready
              ? laser.fused
                ? 'Laser on, fused target'
                : 'Laser on, clear to launch'
              : laser
                ? 'Hold steady'
                : unit.range >= game.laserReach()
                  ? 'Out of laser range'
                  : 'Laser blocked',
        x,
        y + em * 11,
        em * 2.7,
        tooFar ? WARN : laser?.ready ? (laser.fused ? FUSED : LASER) : game.laserJam ? FOE : INK,
        'center',
      );
      this.text(`${Math.round(unit.range)} m`, x + em * 9, y, em * 2.4, DIM);
      this.text(
        unit.range > RANGE.hawk ? 'Gun out of range' : 'Gun in range',
        x + em * 9,
        y + em * 2.8,
        em * 1.9,
        unit.range > RANGE.hawk ? WARN : DIM,
      );
    }
  },

  /** Warn when a target under the crosshair is beyond the gun. */
  rangeWarning(unit, x, y, range) {
    if (unit.over && unit.range > range) {
      this.text(`Out of gun range, get within ${range} m`, x, y + this.em * 6, this.em * 2.1, WARN, 'center');
    }
  },

  /** Tanks have a long weapon and a short machine gun, so say which one falls short. */
  tankRange(game, unit, x, y) {
    const ghost = unit === game.ghost;
    const reach = ghost ? RANGE.heavyMg : RANGE.mg;
    const usingGun = ghost || unit.heat > 0.1;
    if (unit.over && usingGun && unit.range > reach && unit.range <= unit.spec.range) {
      this.text(`Machine gun reaches ${reach} m`, x, y + this.em * 6, this.em * 2.1, WARN, 'center');
    } else {
      this.rangeWarning(unit, x, y, unit.spec.range);
    }
  },

  tankSight(game, unit, cam, width, height) {
    const em = this.em;
    const x = width / 2;
    const y = height / 2;
    const ready = unit.reload <= 0;
    this.antiAirSight(game, unit, cam, width, height);
    if (!unit.air) {
      this.tankRange(game, unit, x, y);
    }
    this.ink(unit.near ? FOE : INK, 1.8, () => {
      this.line(
        x - em * 4.5,
        y,
        x - em * 1.3,
        y,
        x + em * 1.3,
        y,
        x + em * 4.5,
        y,
        x,
        y + em * 1.3,
        x,
        y + em * (unit.zoom ? 8 : 3),
      );
      if (unit.zoom) {
        for (let i = 1; i < 5; i++) {
          this.line(x - em * (1.6 - i * 0.25), y + em * i * 1.6, x + em * (1.6 - i * 0.25), y + em * i * 1.6);
        }
      }
    });
    const far = Math.min(flat(unit, unit.aim || unit), unit.spec.range); // from the gun, not from the camera
    const a = unit.gunYaw;
    const sy =
      unit.y +
      2.9 +
      Math.tan(unit.gunPitch) * far -
      (4.9 * far * far) / (unit.spec.v * Math.cos(unit.gunPitch)) ** 2;
    const screen = this.project(
      cam,
      { x: unit.x + Math.sin(a) * far, y: sy, z: unit.z + Math.cos(a) * far },
      width,
      height,
    );
    if (screen.on) {
      this.ink(unit.onAim && ready ? INK : DIM, 1.6, () => this.arc(screen.x, screen.y, em * 0.9));
    }
    if (!ready) {
      this.ink(WARN, 2.6, () =>
        this.arc(x, y, em * 3, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - unit.reload / (2.7 * game.gunPace))),
      );
    }
    if (unit.zoom) {
      this.text(`${Math.round(unit.range)} m`, x + em * 6, y, em * 2.4, DIM);
    }
    if (unit.heat > 0.35) {
      this.bar(x - em * 4, y + em * 10, em * 8, 3, unit.heat, unit.heat > 0.8 ? FOE : WARN);
    }
  },

  /** Anti-air lock: a ring that fills around the aircraft, then the button to press. */
  antiAirSight(game, unit, cam, width, height) {
    const e = unit.air;
    const em = this.em;
    if (!e) {
      return;
    }
    const screen = this.project(cam, e, width, height);
    if (!screen.on) {
      return;
    }
    const on = unit.airLock >= 1 && unit.airMissiles > 0;
    const slung = game.hawk.hook === unit;
    const c = on && !slung ? LASER : unit.airMissiles ? INK : DIM;
    const r = em * 3.4;
    this.ink(c, 2.4, () => this.arc(screen.x, screen.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * unit.airLock));
    this.text(
      slung
        ? 'On the hook: guns only'
        : !unit.airMissiles
          ? 'Anti-air rack empty'
          : on
            ? `Air lock, fire ${this.key.rb}`
            : 'Locking aircraft',
      screen.x,
      screen.y + r + em * 2,
      em * 2.3,
      c,
      'center',
    );
  },
};
