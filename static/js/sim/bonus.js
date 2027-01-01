// Bonus objectives: one per sector, optional. Meeting it before the capture earns everyone a second upgrade pick.

import { BONUS } from './config.js';

/** goal: how many are needed, if it is a count. text: shown on entering. short: the line on screen while it is open. */
export const BONUSES = {
  fast: {
    text: `capture it within ${BONUS.fast / 60} minutes`,
    short: (bonus, time) => {
      const left = Math.max(0, Math.ceil(BONUS.fast - (time - bonus.since)));
      return `${Math.floor(left / 60)}:${`${left % 60}`.padStart(2, '0')} left`;
    },
  },
  safe: { text: 'lose no vehicle there', short: () => 'no losses' },
  fused: {
    goal: BONUS.fused,
    text: `see ${BONUS.fused} enemies with both sensors`,
    short: (b) => `fused ${b.count} of ${BONUS.fused}`,
  },
  missiles: {
    goal: BONUS.missiles,
    text: `destroy ${BONUS.missiles} enemies with guided missiles`,
    short: (b) => `missiles ${b.count} of ${BONUS.missiles}`,
  },
  steady: { text: 'raise the flag without letting it slip', short: () => 'no slipping' },
};

export const bonusMethods = {
  addBonuses() {
    const kinds = Object.keys(BONUSES).sort(() => this.rnd() - 0.5);
    this.tasks.forEach((sector, i) => {
      sector.bonus = { kind: kinds[i % kinds.length], count: 0, since: null, missed: false };
    });
  },

  /** The first visit starts the clock. The bonus is then shown under the mission. */
  enterBonus(sector) {
    sector.bonus.since ??= this.time;
  },

  updateBonuses() {
    for (const sector of this.tasks) {
      const { bonus, flag } = sector;
      if (sector.done || bonus.missed || bonus.since === null) {
        continue;
      }
      const late = bonus.kind === 'fast' && this.time - bonus.since > BONUS.fast;
      const slipped = bonus.kind === 'steady' && flag.state === 'slipping';
      if (late || slipped) {
        this.missBonus(sector);
      }
    }
  },

  /** Count something that happened in a sector towards its bonus: 'fused' or 'missiles'. */
  countBonus(kind, enemy) {
    const sector = this.sectorAt(enemy);
    const bonus = sector?.bonus;
    if (!bonus || sector.done || bonus.kind !== kind || enemy.spec.prop) {
      return;
    }
    const { goal } = BONUSES[kind];
    if (kind === 'fused') {
      if (enemy.countedFused) {
        return;
      }
      enemy.countedFused = true;
    }
    if (bonus.count < goal && ++bonus.count === goal) {
      this.note('Bonus met', 'both', 'good');
    }
  },

  loseBonus(unit) {
    const sector = this.sectorAt(unit);
    if (sector && !sector.done && sector.bonus.kind === 'safe' && !sector.bonus.missed) {
      this.missBonus(sector);
    }
  },

  missBonus(sector) {
    sector.bonus.missed = true;
  },

  /** Was the bonus met? Asked once, when the flag is up. */
  bonusMet({ bonus }) {
    return !bonus.missed && bonus.count >= (BONUSES[bonus.kind].goal || 0);
  },

  /** Short line for the screen, or an empty text when there is nothing left to win. */
  bonusLine(unit) {
    const sector = unit.sector && !unit.sector.done ? unit.sector : this.goal;
    if (!sector || sector.bonus.missed || sector.bonus.since === null) {
      return '';
    }
    return `Bonus: ${BONUSES[sector.bonus.kind].short(sector.bonus, this.time)}`;
  },
};
