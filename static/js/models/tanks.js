// Puts tanks together, including the players' tanks and the escorts.
import * as THREE from 'three';
import { bake, camo, dress, linkMap } from './baking.js';
import { Q, SIDES, box, rbox } from './shapes.js';
import { HULL } from './tank-hulls.js';
import { GUN, TURRET } from './tank-turrets.js';

const cyl = (r1, r2, h, n = 16, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
/** look = { paint, team, crew, dark, glow, toy }: colours for one tank. crew colours the turret. guns = one or two weapons. */
export function buildTank(hull, guns, look, scale = 1) {
  const std = (color, roughness, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const crew = look.crew || look.team;
  const tread = () => {
    const t = linkMap().clone();
    t.needsUpdate = true;
    return t;
  };
  const treads = [tread(), tread()];
  const mats = {
    paint: look.toy ? std(look.team, 0.38) : std('#ffffff', 0.72, 0.18, { map: camo(look.paint) }),
    team: std(look.toy ? '#f3ecdc' : look.team, 0.6),
    crew: std(look.toy && crew === look.team ? '#f3ecdc' : crew, 0.6),
    dark: std(look.toy ? '#33343c' : '#24262a', 0.62, 0.45),
    glass: std('#152028', 0.08, 0.7, { envMapIntensity: 1.6 }),
    metal: std(look.toy ? '#c9a860' : '#82868b', 0.4, 0.85),
    glow: new THREE.MeshBasicMaterial({ color: look.glow, toneMapped: false }),
    trackL: std('#ffffff', 0.7, 0.5, { map: treads[0], side: THREE.DoubleSide }),
    trackR: std('#ffffff', 0.7, 0.5, { map: treads[1], side: THREE.DoubleSide }),
  };
  if (!look.toy) {
    for (const k of ['team', 'crew']) {
      mats[k].emissive.copy(mats[k].color);
      mats[k].emissiveIntensity = 0.28;
    }
  }
  const root = new THREE.Group();
  const frame = new THREE.Group();
  root.add(frame);
  frame.scale.setScalar(scale);
  const h = dress(bake(`h${hull}`, HULL[hull]), mats);
  const turret = new THREE.Group();
  turret.position.set(0, 0.97, { behemoth: -0.12, warhound: -0.3, engineer: 0.1 }[hull] || 0);
  turret.add(dress(bake(`t${hull}`, TURRET[hull]), mats));
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.23, { ranger: 0.62, bulwark: 0.72, behemoth: 0.84, warhound: 0.55 }[hull] || 0.45);
  turret.add(pivot);
  const barrel = new THREE.Group();
  pivot.add(barrel);
  const arms = [].concat(guns).map((g, i) => {
    const a = dress(bake(`g${g}`, GUN[g]), mats);
    a.visible = !i;
    barrel.add(a);
    return a;
  });
  frame.add(h, turret);

  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.25, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#9fdcff', transparent: true, opacity: 0.2, depthWrite: false }),
  );
  shield.position.y = 0.8;
  shield.visible = false;
  frame.add(shield);

  // Health bar, hidden from the tank's own crew
  const bar = new THREE.Group();
  bar.position.y = 2.35 * scale + 0.2;
  root.add(bar);
  const strip = (c, w, hh, order) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, toneMapped: false }));
    s.scale.set(w, hh, 1);
    s.renderOrder = order;
    bar.add(s);
    return s;
  };
  strip('#0c0d10', 1.9, 0.22, 1);
  const fill = strip(look.team, 1.8, 0.12, 2);
  const setBar = (k) => {
    const w = Math.max(0.001, 1.8 * k);
    fill.scale.x = w;
    fill.center.x = 0.9 / w;
  };
  setBar(1);
  const fade = (k) => {
    for (const m of Object.values(mats)) {
      const see = k < 1;
      if (m.transparent !== see) {
        m.transparent = see;
        m.needsUpdate = true;
      }
      m.opacity = k;
    }
  };
  return {
    root,
    frame,
    hull: h,
    turret,
    pivot,
    barrel,
    mats,
    shield,
    bar,
    setBar,
    fade,
    arm(i) {
      arms.forEach((a, k) => {
        a.visible = k === i;
      });
    },
    roll(left, right) {
      treads[0].offset.y += left / 0.72 / scale;
      treads[1].offset.y += right / 0.72 / scale;
    },
    dispose() {
      for (const m of Object.values(mats)) {
        m.dispose();
      }
      for (const t of treads) {
        t.dispose();
      }
      shield.geometry.dispose();
      shield.material.dispose();
    },
  };
}

export const buildHammer = (look) => {
  const t = buildTank('ranger', 'cannon', look, 2.05);
  t.root.remove(t.bar);
  t.frame.remove(t.shield);
  const pods = dress(
    bake('pods', (p) => {
      for (const s of SIDES) {
        p('paint', rbox(0.36, 0.4, 1.05, 0.03), s * 0.98, 0.5, -0.45);
        for (let i = 0; i < 4; i++) {
          p(
            'dark',
            cyl(0.07, 0.07, 0.05, 12),
            s * 0.98 + (i % 2 ? 0.085 : -0.085),
            0.41 + (i >> 1) * 0.18,
            0.09,
            Q,
          );
        }
        p('crew', box(0.37, 0.02, 0.4), s * 0.98, 0.71, -0.6);
      }
      p('metal', box(0.12, 0.45, 0.12), 0.05, 0.66, -0.85);
      p('paint', rbox(0.62, 0.42, 0.12, 0.02), 0.05, 1.02, -0.85, -0.12);
      p('dark', box(0.54, 0.34, 0.01), 0.05, 1.025, -0.785, -0.12);
    }),
    t.mats,
  );
  t.turret.add(pods);
  return t;
};

/** The driver's light escort tanks, in the same paint as the main tank. */
export const buildEscort = (type, look) => {
  const t = buildTank('warhound', type, look, 1.5);
  t.root.remove(t.bar);
  t.frame.remove(t.shield);
  return t;
};

/** The third player's jammer ghost: a small, low scout hull with a twin rocket box. */
export const buildGhost = (look) => {
  const t = buildTank('scout', 'auto', look, 1.75);
  t.root.remove(t.bar);
  t.frame.remove(t.shield);
  t.turret.add(
    dress(
      bake('ghostBox', (p) => {
        p('paint', rbox(0.3, 0.26, 0.8, 0.03), 0.62, 0.42, -0.2);
        for (const s of SIDES) {
          p('dark', cyl(0.07, 0.07, 0.05, 12), 0.62 + s * 0.075, 0.42, 0.21, Q);
        }
        p('metal', cyl(0.015, 0.015, 0.9, 6), -0.3, 0.85, -0.45);
        p('metal', cyl(0.015, 0.015, 0.7, 6), -0.42, 0.75, -0.45);
      }),
      t.mats,
    ),
  );
  return t;
};
