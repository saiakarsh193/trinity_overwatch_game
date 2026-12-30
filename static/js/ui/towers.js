// HUD: radio towers in the view and on the maps.
import { HACK } from '../sim/config.js';
import { flat } from '../sim/geometry.js';
import { FOE, INK, PAL, WARN } from './colors.js';

export const towerMethods = {
  /** The tower of the target sector once this player is near it, and what to press next to one. */
  towerPins(pane) {
    const { game, unit, width, height } = pane;
    const { em } = this;
    const tower = game.goal?.tower;
    const mine = unit === game.hacker();
    const near = tower && !tower.hacked && game.knowsTower(unit, tower);
    if (near && flat(tower, unit) > 45 && (mine || this.inView(pane, tower))) {
      const label = `Radio tower ${Math.round(flat(tower, unit) / 10) * 10} m`;
      this.pinAt(pane, tower, 29, WARN, label, (x, y) => this.taskIcon('tower', x, y, em, WARN), true);
    }
    if (mine && !game.wires && game.towerInReach()) {
      const text = `Press ${this.key.a} to hack the tower. One try, ${HACK.seconds} seconds`;
      this.sign(text, width / 2, height * 0.65, em * 2, INK);
    }
  },

  /** Each player's map only shows the towers that player is near. The shared map shows what anyone is near. */
  towersOnMap(game, kind, at, em) {
    const viewers = game[kind]?.hp === undefined ? game.units : [game[kind]];
    for (const { tower, letter, done } of game.tasks) {
      if (done || !viewers.some((unit) => game.knowsTower(unit, tower))) {
        continue;
      }
      const [x, y] = at(tower.x, tower.z);
      this.taskIcon('tower', x, y, em * 0.9, tower.hacked ? PAL : FOE);
      this.nameSpot(
        x,
        y,
        `Radio tower ${letter}${tower.hacked ? ', ours' : ''}`,
        tower.hacked
          ? 'Its sector stays visible on the map'
          : `The ${game.name(game.hacker())} can hack it, to see the sector and use the laser there`,
      );
    }
  },
};
