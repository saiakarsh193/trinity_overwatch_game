// HUD: what a destroyed player sees while waiting to come back.
import { flat } from '../sim/geometry.js';
import { HALF } from '../world/world.js';
import { DIM, INK, LASER, PAL } from './colors.js';

export const respawnMethods = {
  /** Countdown and a map to choose the base to come back at. */
  respawnScreen(game, kind, width, height, key) {
    const { ctx, em } = this;
    const unit = game[kind];
    const bases = game.friendlyBases();
    const chosen = unit.spawnAt;
    ctx.fillStyle = 'rgba(9,12,15,.72)';
    ctx.fillRect(0, 0, width, height);
    const size = Math.min(width * 0.62, height - em * 25);
    const x0 = (width - size) / 2;
    const y0 = em * 14;
    this.text(`Back in ${Math.max(0, Math.ceil(unit.wait))} s`, width / 2, em * 5.6, em * 5, INK, 'center');
    this.text('That was your spare life', width / 2, em * 10.4, em * 2.2, DIM, 'center', 500);
    const s = size / (HALF * 2);
    const at = (x, z) => [x0 + (x + HALF) * s, y0 + (z + HALF) * s];
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, y0, size, size, em);
    ctx.clip();
    ctx.drawImage(this.map, x0, y0, size, size);
    ctx.drawImage(this.fogPicture(game), x0, y0, size, size);
    this.mapSectors(game, at, false);
    for (const sector of game.tasks.filter((t) => !t.done)) {
      this.badge(...at(sector.site.x, sector.site.z), sector.letter, sector === game.goal, em * 0.8);
    }
    for (const mate of game.units) {
      if (mate.hp > 0) {
        this.vehicleIcon(...at(mate.x, mate.z), Math.PI - mate.yaw, INK, mate.kind, em * 0.9);
      }
    }
    this.downedOnMap(game, at, em * 0.7);
    for (const base of bases) {
      const [x, y] = at(base.site.x, base.site.z);
      if (base.site === chosen.site) {
        ctx.fillStyle = 'rgba(92,176,255,.3)';
        ctx.beginPath();
        ctx.arc(x, y, em * 3.2, 0, 7);
        ctx.fill();
        this.ink(INK, 2.4, () => this.arc(x, y, em * 3.2));
      }
      this.friendlyBase(x, y, em, base.letter);
    }
    ctx.restore();
    const place = chosen.letter ? `Base ${chosen.letter}` : 'Home base';
    const mate = game.units.find((m) => m.hp > 0);
    const away = mate
      ? `, ${Math.round(flat(chosen.site, mate) / 10) * 10} m from the ${game.name(mate).toLowerCase()}`
      : '';
    const y = y0 + size + em * 3.4;
    this.text(`${place}${away}`, width / 2, y, em * 2.8, PAL, 'center');
    this.text(
      bases.length > 1
        ? `${key.lb} and ${key.rb} choose another base`
        : 'Capture bases to have more places to return to',
      width / 2,
      y + em * 3.6,
      em * 2,
      bases.length > 1 ? LASER : DIM,
      'center',
    );
  },

  /** No spare life: watch a teammate until someone brings you back. */
  outBanner(game, unit, width, height) {
    const { em } = this;
    const y = height * 0.74;
    this.roundedRect(width / 2 - em * 32, y - em * 3.6, em * 64, em * 9.4, em * 1.4, 'rgba(9,12,15,.72)');
    this.text('You are out of lives', width / 2, y - em * 0.4, em * 3, INK, 'center');
    this.text(
      game.boss
        ? game.boss.wards < 3
          ? 'You return when Goliath is down to half health'
          : 'Your team has to finish Goliath and its convoy'
        : 'You return when your team captures a flag or wins a side job',
      width / 2,
      y + em * 3.2,
      em * 2.1,
      DIM,
      'center',
      500,
    );
  },
};
