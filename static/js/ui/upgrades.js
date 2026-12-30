// HUD: the upgrade cards a player chooses from after a sector is captured.
import { UPGRADES } from '../sim/upgrades.js';
import { DIM, FONT, INK, LASER } from './colors.js';

export const upgradeMethods = {
  /** A small reminder, or the three cards once the player opens them. */
  upgradePanel(unit, width, height, key) {
    if (!unit.offer) {
      return;
    }
    if (unit.cards.open > 0) {
      this.upgradeCards(unit, width, height, key);
    } else {
      this.upgradeReminder(unit, height, key);
    }
  },

  upgradeReminder(unit, height, key) {
    const { em } = this;
    const x = em * 3;
    const y = height - em * (unit.tank ? 30.6 : 27.6);
    const count = unit.picks > 1 ? `${unit.picks} upgrades ready` : 'Upgrade ready';
    this.roundedRect(x, y, em * 27.4, em * 5, em * 0.9, 'rgba(11,15,19,.66)');
    this.text(count, x + em * 1.1, y + em * 1.65, em * 2, LASER);
    this.text(key.cards, x + em * 1.1, y + em * 3.6, em * 1.7, DIM, 'left', 400);
  },

  upgradeCards(unit, width, height, key) {
    const { ctx, em } = this;
    const gap = em * 1.2;
    const cardWidth = Math.min(em * 27, (width - em * 6 - gap * 2) / 3);
    const cardHeight = em * 12.6;
    // short views have no room above the ability buttons, so the cards cover those there
    const roomy = height > em * 78;
    const usable = roomy ? width : width - em * 23;
    const w = roomy ? cardWidth : Math.min(cardWidth, (usable - em * 6 - gap * 2) / 3);
    const total = w * unit.offer.length + gap * (unit.offer.length - 1);
    const x0 = (usable - total) / 2;
    const y = height - em * (roomy ? 41 : 26.4);
    unit.offer.forEach((id, i) => {
      const upgrade = UPGRADES[unit.kind][id];
      const chosen = i === unit.cards.at;
      const x = x0 + i * (w + gap);
      this.roundedRect(x, y, w, cardHeight, em * 1.2, chosen ? 'rgba(24,40,34,.92)' : 'rgba(11,15,19,.84)');
      if (chosen) {
        ctx.strokeStyle = LASER;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, w, cardHeight, em * 1.2);
        ctx.stroke();
      }
      const level = unit.fitted[id] ? ` ${unit.fitted[id] + 1}` : '';
      this.text(`${upgrade.name}${level}`, x + em * 1.4, y + em * 2.3, em * 2.2, chosen ? LASER : INK);
      this.wrap(upgrade.text, w - em * 2.8, em * 1.9).forEach((line, k) =>
        this.text(line, x + em * 1.4, y + em * (5.4 + k * 2.4), em * 1.9, INK, 'left', 400),
      );
    });
    this.sign(key.take, x0 + total / 2, y + cardHeight + em * 2.4, em * 1.9, DIM);
  },

  /** Break text into lines no wider than `max`. */
  wrap(text, max, size) {
    this.ctx.font = `400 ${size}px ${FONT}`;
    const lines = [''];
    for (const word of text.split(' ')) {
      const longer = `${lines[lines.length - 1]} ${word}`.trim();
      if (this.ctx.measureText(longer).width > max) {
        lines.push(word);
      } else {
        lines[lines.length - 1] = longer;
      }
    }
    return lines;
  },
};
