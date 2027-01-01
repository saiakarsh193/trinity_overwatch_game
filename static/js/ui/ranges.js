// HUD: what reaches how far, drawn to scale on both maps.
import { RANGE, STEALTH } from '../sim/config.js';
import { FOE, INK, LASER, TAU, WARN } from './colors.js';

const ARTILLERY = '#ff8fd0';

/** Your own weapon, shown only on your own map. */
const OWN = {
  hawk: { name: 'Your laser', team: 'Laser', color: LASER, reach: (game) => game.laserReach() },
  hammer: { name: 'Your missiles', team: 'Tank missiles', color: INK, reach: () => RANGE.missile },
  ghost: { name: 'Your small missiles', team: 'Ghost missiles', color: INK, reach: () => RANGE.rocket },
};

/** How far an enemy's guns can hit this player: some cannot aim at aircraft, some only at them. */
function gunReach(enemy, kind) {
  const { gun, reach } = enemy.spec;
  const sides = kind === 'hawk' ? ['air'] : kind === 'all' ? ['air', 'land'] : ['land'];
  return Math.max(...sides.map((side) => (reach ? reach[side] : gun?.[side] ? gun.range : 0)));
}

/** Every kind of range on this player's map. Enemy ones appear once the enemy has been seen. */
export function rangeKinds(kind) {
  const own = OWN[kind] ? [kind] : Object.keys(OWN);
  return [
    ...own.map((k) => ({ ...OWN[k], name: OWN[kind] ? OWN[k].name : OWN[k].team, own: k })),
    { name: 'Enemy guns', color: FOE, fill: 0.13, of: (e) => gunReach(e, kind) },
    { name: 'SAM sector', color: FOE, dash: [7, 6], sector: true },
    { name: 'Artillery', color: ARTILLERY, dash: [2, 4], of: (e) => e.spec.arty?.range },
    {
      name: 'Jammer, no shared sightings',
      color: WARN,
      dash: [4, 4],
      of: (e) => e.spec.jam,
      ownSector: true,
    },
    { name: 'Missile defence', color: '#ffe66b', dash: [9, 4], of: (e) => e.spec.ward?.range },
    ...(own.includes('ghost')
      ? [
          { name: `Detected at once, ${STEALTH.near} m`, color: FOE, legendOnly: true },
          { name: `Detected in ${STEALTH.seconds} s, ${STEALTH.far} m`, color: WARN, legendOnly: true },
          {
            name: `After firing or being spotted: at once, ${STEALTH.heard} m`,
            color: FOE,
            legendOnly: true,
          },
        ]
      : []),
  ];
}

export const rangeMethods = {
  mapRanges(game, kind, at, s) {
    const seen = (game.alive || []).filter((e) => e.track?.known && game.enemyOnMap(e));
    for (const range of rangeKinds(kind)) {
      if (range.own) {
        this.ownRange(game[range.own], range, range.reach(game), at, s);
      } else if (range.sector) {
        this.samSectors(game, seen, range, at);
      } else if (range.of) {
        const circles = seen
          .map((e) => ({
            x: e.track.x,
            z: e.track.z,
            r: range.of(e),
            area: range.ownSector && game.sectorAt(e)?.area,
          }))
          .filter((c) => c.r);
        this.rangeCircles(circles, range, at, s);
      }
    }
    this.stealthOnMap(game, kind, at, s);
  },

  ownRange(unit, { color, name }, reach, at, s) {
    if (!unit || unit.hp <= 0) {
      return;
    }
    const { ctx } = this;
    const [x, y] = at(unit.x, unit.z);
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    this.arc(x, y, reach * s);
    ctx.globalAlpha = 1;
    this.nameSpot(x, y, `${name}, ${Math.round(reach)} m`, '', reach * s);
  },

  /** Circles of one kind. Shaded kinds merge into one area, so a crowded base stays readable. */
  rangeCircles(all, { color, dash, fill, name }, at, s) {
    const { ctx } = this;
    const circles = all.filter((c) => this.inWindow(...at(c.x, c.z), c.r * s));
    if (!circles.length) {
      return;
    }
    const trace = (c) => {
      const [x, y] = at(c.x, c.z);
      ctx.moveTo(x + c.r * s, y);
      ctx.arc(x, y, c.r * s, 0, TAU);
    };
    ctx.beginPath();
    circles.filter((c) => !c.area).forEach(trace);
    if (fill) {
      ctx.globalAlpha = fill;
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.setLineDash(dash);
      ctx.stroke();
      for (const c of circles.filter((q) => q.area)) {
        ctx.save(); // cut off at the sector border
        this.traceArea(c.area, at);
        ctx.clip();
        ctx.beginPath();
        trace(c);
        ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    for (const c of fill ? [] : circles) {
      this.nameSpot(...at(c.x, c.z), name, '', c.r * s);
    }
  },

  /** An enemy's ranges in words, for its card on the full map. */
  rangesOf(enemy, kind) {
    const { arty, jam, ward, sam } = enemy.spec;
    const guns = gunReach(enemy, kind);
    return [
      guns && `Guns reach ${guns} m`,
      sam && 'Fires at aircraft in its sector',
      arty && `Shells land up to ${arty.range} m away`,
      jam && `No laser within ${jam} m`,
      ward && `Shoots down missiles within ${ward.range} m`,
    ]
      .filter(Boolean)
      .join('. ');
  },

  traceArea(area, at) {
    this.ctx.beginPath();
    area.outline.forEach(([x, z], i) => this.ctx[i ? 'lineTo' : 'moveTo'](...at(x, z)));
    this.ctx.closePath();
  },

  /** SAM launchers cover their own sector: a dashed line along its border. */
  samSectors(game, seen, { color, dash }, at) {
    const { ctx } = this;
    const sectors = new Set(seen.filter((e) => e.type === 'sam').map((e) => game.sectorAt(e)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.setLineDash(dash);
    for (const sector of sectors) {
      if (sector) {
        this.traceArea(sector.area, at);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  },
};
