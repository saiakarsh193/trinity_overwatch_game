// HUD: hidden finds in the view and on the maps.
import { flat } from '../sim/geometry.js';
import { FIND, INK, WARN } from './colors.js';

/** What to do at a find, by who can open it. */
const NEEDS = {
  tank: 'Park a tank here',
  heli: 'Hover the helicopter low here',
  any: 'Stop here',
};

export const findMarkerMethods = {
  /** Named finds within reach. Ones only hinted at stay on the map. */
  findPins(pane) {
    const { game, unit, width } = pane;
    for (const find of game.finds) {
      const away = flat(find, unit);
      if (!find.found || find.done || away > 700) {
        continue;
      }
      if (away > 28) {
        const label = `${find.name} ${Math.round(away / 10) * 10} m`;
        this.pinAt(pane, find, 6, FIND, label, (x, y) => this.findIcon(x, y, this.em, true));
      } else {
        this.findProgress(find, width, pane.height);
      }
    }
  },

  findProgress(find, width, height) {
    const { em } = this;
    const w = em * 30;
    const y = height * 0.65;
    const text = find.guarded
      ? `${find.guarded} ${find.guarded === 1 ? 'guard' : 'guards'} left`
      : find.helper
        ? `${find.name}: ${Math.ceil(find.seconds - find.progress)} s`
        : NEEDS[find.by];
    this.sign(text, width / 2, y, em * 1.9, find.guarded ? WARN : INK);
    this.bar(width / 2 - w / 2, y + em * 2.8, w, 5, find.progress / find.seconds, FIND);
  },

  /** Question marks for hints, crates once seen up close. */
  findsOnMap(game, at, em) {
    for (const find of game.finds) {
      if (!find.hinted || find.done) {
        continue;
      }
      const [x, y] = at(find.x, find.z);
      this.findIcon(x, y, em, find.found);
      this.nameSpot(
        x,
        y,
        find.found ? find.name : 'Something odd',
        find.found ? find.how : 'Go and see what it is',
      );
    }
  },
};
