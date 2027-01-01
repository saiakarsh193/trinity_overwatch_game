// Damage: who gets hurt, and what happens when something is destroyed.
import { loseDrone } from './drones.js';
import { loseEscort } from './escorts.js';

export const damageMethods = {
  /** Everyone the enemy can hit. */
  friendlies() {
    return [...this.units, ...this.helpers];
  },

  explainJammers(unit) {
    if (!(this.jamNoteUntil > this.time)) {
      this.jamNoteUntil = this.time + 8;
      this.note('Only the Ghost can target that', unit.kind, 'warn');
    }
  },

  hurt(target, damage, attacker, weapon) {
    const isEscort = target.kind === 'escort';
    if (!this.canTarget(attacker, target)) {
      if (attacker && !attacker.foe) {
        this.explainJammers(attacker);
      }
      return;
    }
    if (this.isGhostTarget(target) && this.ghost && weapon?.kind === 'rocket') {
      damage = target.hp;
    }
    if (target.hp <= 0 || damage <= 0) {
      return;
    }
    if (!target.foe) {
      if (target.safe > 0) {
        return;
      }
      target.last = 0;
    }
    target.hp -= damage;
    if (target.foe) {
      if (target.group) {
        target.group.alert = Math.max(target.group.alert, 20);
      }
      if (attacker && !attacker.foe) {
        if (attacker === this.ghost) {
          this.sendAfterGhost(target);
          if (target.group.guards) {
            this.searchFor(attacker, target.group);
          }
        } else {
          target.group.last = { x: attacker.x, z: attacker.z };
        }
        if (attacker.kind !== 'escort') {
          this.emit('hitmark', { by: attacker, e: target, kill: target.hp <= 0 });
        }
      }
    } else if (!isEscort) {
      this.emit('hurt', { u: target, dmg: damage, from: attacker });
    }
    if (target.hp > 0) {
      return;
    }
    target.hp = 0;
    if (isEscort) {
      this.emit('kill', { e: target, by: attacker });
      return target.spec.air ? loseDrone(this) : loseEscort(this, target);
    }
    if (target.foe) {
      target.dead = 0;
      this.stats.kills += target.spec.prop ? 0 : 1;
      if (target.spec.solid) {
        for (const s of this.world.solids) {
          if (s.x === target.x && s.z === target.z) {
            s.h = 1.4;
          }
        }
      }
      this.emit('kill', { e: target, by: attacker });
      if (weapon?.guided) {
        this.countBonus('missiles', target);
      }
      if (target.spec.blast) {
        this.explodeFuel(target, attacker);
      }
      for (const unit of this.units) {
        unit.lock = unit.lock === target ? null : unit.lock;
      }
    } else {
      this.loseBonus(target);
      this.loseVehicle(target);
    }
  },
};
