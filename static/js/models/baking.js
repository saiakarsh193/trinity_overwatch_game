// Bakes a model into a few meshes once, then dresses each copy in its own paint. Camouflage and track textures.
import * as THREE from 'three';
import { canvasTexture, mergeMeshes } from './shapes.js';
import { worn } from '../render/surfaces.js';

const SLOTS = Object.fromEntries(
  ['paint', 'team', 'crew', 'dark', 'metal', 'glass', 'glow', 'blur', 'trackL', 'trackR'].map((n) => {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    m.name = n;
    return [n, m];
  }),
);

const baked = new Map();

export function bake(key, build) {
  if (!baked.has(key)) {
    const g = new THREE.Group();
    build((slot, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      if (!SLOTS[slot]) {
        throw new Error(`Unknown material "${slot}" in model ${key}`);
      }
      const m = new THREE.Mesh(geo, SLOTS[slot]);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      g.add(m);
      return m;
    });
    baked.set(
      key,
      mergeMeshes(g).map((m) => {
        if (m.material.name === 'paint') {
          planar(m.geometry);
        }
        return [m.material.name, m.geometry];
      }),
    );
  }
  return baked.get(key);
}

/** Lay the camouflage over the armour by facing direction, at one even scale. */
function planar(geo) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 3) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    const axis = ay >= ax && ay >= az ? 'y' : ax >= az ? 'x' : 'z';
    for (let k = i; k < i + 3; k++) {
      uv.setXY(k, (axis === 'x' ? p.getZ(k) : p.getX(k)) / 3.4, (axis === 'y' ? p.getZ(k) : p.getY(k)) / 3.4);
    }
  }
}

export const dress = (parts, mats) => {
  const g = new THREE.Group();
  for (const [slot, geo] of parts) {
    const m = new THREE.Mesh(geo, mats[slot]);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
};

const camos = new Map();

/** Clean splinter camouflage: sharp, low-contrast shapes with fine panel seams. */
export function camo(base) {
  if (!camos.has(base)) {
    camos.set(
      base,
      canvasTexture(
        512,
        512,
        (g) => {
          const c = new THREE.Color(base);
          const tone = (k) => {
            const h = {};
            c.getHSL(h);
            return `#${new THREE.Color().setHSL(h.h, h.s, Math.min(0.96, h.l * k)).getHexString()}`;
          };
          let seed = 7;
          const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          g.fillStyle = tone(1);
          g.fillRect(0, 0, 512, 512);
          const shard = (x, y, r, a) => {
            g.beginPath();
            for (const [q, k] of [
              [0, 1.5],
              [0.9, 0.7],
              [2.3, 0.9],
              [3.3, 1.3],
              [4.4, 0.6],
            ]) {
              g.lineTo(x + Math.cos(a + q) * r * k, y + Math.sin(a + q) * r * k * 0.7);
            }
            g.fill();
          };
          for (const [k, n] of [
            [0.8, 8],
            [1.16, 6],
            [0.62, 4],
          ]) {
            g.fillStyle = tone(k);
            for (let i = 0; i < n; i++) {
              const x = rnd() * 512;
              const y = rnd() * 512;
              const r = 40 + rnd() * 46;
              const a = Math.floor(rnd() * 6) * 1.047;
              for (const ox of [-512, 0, 512]) {
                for (const oy of [-512, 0, 512]) {
                  shard(x + ox, y + oy, r, a);
                }
              }
            }
          }
          g.strokeStyle = 'rgba(10,12,14,.2)';
          g.lineWidth = 1.5;
          for (let i = 0; i < 4; i++) {
            const q = 40 + i * 128;
            g.strokeRect(-4, q, 520, 128);
            g.strokeRect(q + 30, -4, 128, 520);
          }
        },
        true,
      ),
    );
  }
  return camos.get(base);
}

let links = null;

export const linkMap = () =>
  links ||
  (links = canvasTexture(
    128,
    256,
    (g) => {
      g.fillStyle = '#5e5a55';
      g.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 4; i++) {
        const y = i * 64;
        g.fillStyle = '#17161a';
        g.fillRect(0, y, 128, 11);
        g.fillStyle = '#6d7276';
        g.fillRect(4, y + 14, 120, 5);
        g.fillStyle = '#2b2a2c';
        g.fillRect(14, y + 23, 42, 32);
        g.fillRect(72, y + 23, 42, 32);
        g.fillStyle = '#83898d';
        g.fillRect(58, y + 20, 12, 38);
      }
      g.fillStyle = 'rgba(20,18,18,.6)';
      g.fillRect(0, 0, 5, 256);
      g.fillRect(123, 0, 5, 256);
    },
    true,
  ));

/** Painted metal, rubber or glass. Everything but glass shows some wear. */
export function std(color, roughness, metalness = 0, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  if (roughness > 0.1) {
    m.onBeforeCompile = worn;
  }
  return m;
}

function materials(look) {
  const tread = () => {
    const t = linkMap().clone();
    t.needsUpdate = true;
    return t;
  };
  const treads = [tread(), tread()];
  const crew = look.crew || look.team;
  const m = {
    paint: std('#ffffff', 0.74, 0.15, { map: camo(look.paint) }),
    team: std(look.team, 0.6),
    crew: std(crew, 0.6),
    dark: std('#26282b', 0.6, 0.4),
    metal: std('#7d8186', 0.42, 0.8),
    glass: std('#14201f', 0.08, 0.6, { envMapIntensity: 1.6 }),
    glow: new THREE.MeshBasicMaterial({ color: look.glow, toneMapped: false }),
    blur: new THREE.MeshBasicMaterial({
      color: '#1b1d1e',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    trackL: std('#ffffff', 0.7, 0.5, { map: treads[0], side: THREE.DoubleSide }),
    trackR: std('#ffffff', 0.7, 0.5, { map: treads[1], side: THREE.DoubleSide }),
  };
  m.treads = treads;
  return m;
}

/** Same handles as buildTank for anything with a hull, a turret and a gun. */
export function rig(look, { hull, turret, gun, at = [0, 1, 0], pivot = [0, 0, 0], scale = 1 }) {
  const { treads, ...mats } = materials(look);
  const root = new THREE.Group();
  const frame = new THREE.Group();
  frame.scale.setScalar(scale);
  root.add(frame);
  const h = dress(bake(...hull), mats);
  const t = new THREE.Group();
  const p = new THREE.Group();
  const barrel = new THREE.Group();
  t.position.set(...at);
  p.position.set(...pivot);
  if (turret) {
    t.add(dress(bake(...turret), mats));
  }
  p.add(barrel);
  if (gun) {
    barrel.add(dress(bake(...gun), mats));
  }
  t.add(p);
  frame.add(h, t);
  return {
    root,
    frame,
    hull: h,
    turret: t,
    pivot: p,
    barrel,
    mats,
    roll(l, r) {
      treads[0].offset.y += l / 0.72 / scale;
      treads[1].offset.y += r / 0.72 / scale;
    },
    dispose() {
      for (const m of Object.values(mats)) {
        m.dispose();
      }
      for (const x of treads) {
        x.dispose();
      }
    },
  };
}
