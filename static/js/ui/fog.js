// HUD: fog over the parts of a map that nobody watches. One picture for all maps, redrawn a few times a second.
import { MAP_SIGHT } from '../sim/config.js';
import { HALF } from '../world/world.js';
import { TAU } from './colors.js';

const SIZE = 512; // pixels for the whole battlefield
const REDRAW = 0.1; // seconds

const px = (metres) => ((metres + HALF) / (HALF * 2)) * SIZE;

export const fogMethods = {
  /** The fog as a picture in the size and place of the map picture. */
  fogPicture(game) {
    if (!this.fog) {
      this.fog = document.createElement('canvas');
      this.fog.width = this.fog.height = SIZE;
    }
    if (this.fogAt !== undefined && Math.abs(this.clock - this.fogAt) < REDRAW && this.fogOf === game) {
      return this.fog;
    }
    this.fogAt = this.clock;
    this.fogOf = game;
    const g = this.fog.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, SIZE, SIZE);
    g.fillStyle = 'rgba(8,11,14,.56)';
    g.fillRect(0, 0, SIZE, SIZE);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    const watched = game.tasks.filter((t) => game.isWatched(t)).map((t) => t.area);
    for (const { outline } of [game.homeArea, ...watched]) {
      g.beginPath();
      outline.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), px(z)));
      g.fill();
    }
    for (const unit of game.units.filter((u) => u.hp > 0)) {
      const r = (MAP_SIGHT[unit.kind] / (HALF * 2)) * SIZE;
      const x = px(unit.x);
      const y = px(unit.z);
      const light = g.createRadialGradient(x, y, r * 0.8, x, y, r);
      light.addColorStop(0, '#000');
      light.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = light;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    return this.fog;
  },
};
