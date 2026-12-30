// Builds each enemy type from its parts.
import { radioTower } from './radio-tower.js';
import * as THREE from 'three';
import { bake, dress, rig } from './baking.js';
import {
  cargo,
  dome,
  droneNest,
  flakGun,
  flakHull,
  flakTurret,
  fuelTanks,
  heavyGun,
  howitzer,
  jamMast,
  longTube,
  lorry,
  pickup,
  pillbox,
  quad,
  samRack,
  samTurret,
  wardTop,
} from './enemy-parts.js';
import { buildHeli } from './helicopter.js';
import { GUN, TURRET } from './tank-turrets.js';
import { buildTank } from './tanks.js';

export const FOE = { paint: '#8d8981', team: '#d23c2c', crew: '#5d6165', glow: '#ff4a2a' };

/** An enemy version of a tank, without the player's extras. */
const tank = (hull, gun, scale) => () => {
  const t = buildTank(hull, gun, FOE, scale);
  t.root.remove(t.bar);
  t.frame.remove(t.shield);
  return t;
};

const MODEL = {
  technical: () => rig(FOE, { hull: ['pickup', pickup], gun: ['heavyGun', heavyGun], at: [0, 1.85, -1.4] }),
  apc: tank('scout', 'auto', 1.9),
  tank: tank('ranger', 'cannon', 2.0),
  heavy: tank('behemoth', 'cannon', 2.15),
  goliath: tank('behemoth', 'rail', 6.2),
  sam: () =>
    rig(FOE, {
      hull: ['lorry', lorry],
      turret: ['samTurret', samTurret],
      gun: ['samRack', samRack],
      at: [0, 1.15, -1.5],
      pivot: [0, 0.95, 0],
    }),
  aaa: () =>
    rig(FOE, {
      hull: ['flakHull', flakHull],
      turret: ['flakTurret', flakTurret],
      gun: ['flakGun', flakGun],
      at: [0, 0.92, -0.2],
      pivot: [0, 0.28, 0],
      scale: 2.0,
    }),
  arty: () =>
    rig(FOE, {
      hull: ['flakHull', flakHull],
      turret: ['howitzer', howitzer],
      gun: ['longTube', longTube],
      at: [0, 0.92, -0.45],
      pivot: [0, 0.4, 0.55],
      scale: 2.1,
    }),
  ward: () =>
    rig(FOE, { hull: ['flakHull', flakHull], turret: ['wardTop', wardTop], at: [0, 0.92, -0.1], scale: 1.8 }),
  jammer: () => rig(FOE, { hull: ['lorry', lorry], turret: ['jamMast', jamMast], at: [0, 1.15, -1.6] }),
  fuel: () => rig(FOE, { hull: ['fuelTanks', fuelTanks] }),
  nest: () => rig(FOE, { hull: ['droneNest', droneNest] }),
  decoy: tank('ranger', 'cannon', 2.0),
  truck: () => rig(FOE, { hull: ['cargo', cargo] }),
  bunker: () => {
    const r = rig(FOE, {
      hull: ['pillbox', pillbox],
      turret: ['dome', dome],
      gun: ['g2', GUN.cannon],
      at: [0, 2.9, 0.3],
      pivot: [0, 0.35, 0.6],
    });
    r.mats.metal.color.set('#8d9193');
    r.mats.metal.metalness = 0;
    r.mats.metal.roughness = 0.95;
    r.turret.scale.setScalar(1.7);
    return r;
  },
  gunship: () => buildHeli(FOE, 0.92),
  drone: () => rig(FOE, { hull: ['quad', quad], scale: 1.5 }),
};

/** A friendly drone, in the helicopter's colours. */
export const buildDrone = (look) => softRotors(rig(look, { hull: ['quad', quad], scale: 1.5 }));

export const buildTower = () => rig(FOE, { hull: ['radioTower', radioTower] });

export function buildUnit(type) {
  const u = MODEL[type]();
  if (type === 'goliath') {
    u.guns = [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].map(([s, z], i) => {
      const g = new THREE.Group();
      const p = new THREE.Group();
      const flak = i > 1;
      g.add(dress(bake(flak ? 'flakTurret' : 'tranger', flak ? flakTurret : TURRET.ranger), u.mats));
      p.position.y = 0.26;
      p.add(dress(bake(flak ? 'flakGun' : 'gcannon', flak ? flakGun : GUN.cannon), u.mats));
      g.add(p);
      g.position.set(s * 1.06, 1.2, z > 0 ? 0.95 : -1.15);
      g.scale.setScalar(0.3);
      u.frame.add(g);
      return { turret: g, pivot: p, flak };
    });
  }
  return softRotors(u);
}

/** Spinning rotors cast no shadow. */
function softRotors(u) {
  u.root.traverse((m) => {
    if (m.material === u.mats.blur) {
      m.castShadow = false;
    }
  });
  return u;
}
