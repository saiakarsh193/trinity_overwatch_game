// Stage: the flag in every sector.
import { buildFlag } from '../models/flag.js';

export const flagMethods = {
  updateFlags() {
    this.flags ||= this.game.tasks.map((sector) => this.addFlag(sector));
    for (const { sector, pose } of this.flags) {
      pose(sector.done ? 1 : sector.flag.raised, this.clock);
    }
  },

  addFlag(sector) {
    const { group, pose } = buildFlag();
    group.position.set(sector.flag.x, sector.flag.y, sector.flag.z);
    this.scene.add(group);
    return { sector, pose };
  },
};
