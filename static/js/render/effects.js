// Explosions, smoke, sparks and flashes.
import * as THREE from 'three';
import { Sprites, puffMap } from './sprites.js';

const S = new THREE.Vector3();
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const C = new THREE.Color();
const M = new THREE.Matrix4();
export const rand = (a, b) => a + Math.random() * (b - a);

export class Effects {
  constructor(scene, ground, light, haze, far) {
    this.ground = ground;
    const map = puffMap();
    this.puff = new Sprites(scene, 1100, false, map, light);
    this.fire = new Sprites(scene, 700, true, map, light);
    this.puff.mesh.material.uniforms.haze.value.set(haze);
    this.puff.mesh.material.uniforms.far.value = far;
    this.bits = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.4, 0.7),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      420,
    );
    this.bits.frustumCulled = false;
    this.items = Array.from({ length: 420 }, () => ({ life: 0 }));
    this.next = 0;
    M.makeScale(0, 0, 0);
    for (let i = 0; i < 420; i++) {
      this.bits.setMatrixAt(i, M);
      this.bits.setColorAt(i, C.set('#fff'));
    }
    scene.add(this.bits);
    const make = (n, geo, side) =>
      Array.from({ length: n }, () => {
        const m = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({
            transparent: true,
            depthWrite: false,
            depthTest: side !== 1,
            toneMapped: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            fog: false,
          }),
        );
        m.visible = false;
        scene.add(m);
        return { m, life: 0 };
      });
    this.rings = make(30, new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2));
    this.discs = make(20, new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2));
    this.lights = [0, 1].map(() => {
      const l = new THREE.PointLight('#ffb060', 0, 90, 1.6);
      scene.add(l);
      return l;
    });
  }

  take(pool) {
    return pool.find((b) => b.life <= 0) || pool[0];
  }

  ring(x, y, z, from, to, color, life) {
    const o = this.take(this.rings);
    o.m.position.set(x, y + 0.4, z);
    o.m.material.color.set(color);
    Object.assign(o, { life, max: life, from, to, fade: from <= to });
    o.m.visible = true;
  }

  /** Closing circle where something is about to land. */
  warn(x, y, z, r, color, life) {
    const o = this.take(this.discs);
    o.m.position.set(x, y + 0.5, z);
    o.m.material.color.set(color);
    o.m.scale.setScalar(r);
    Object.assign(o, { life, max: life, warn: true });
    o.m.visible = true;
    this.ring(x, y, z, r, r * 0.98, color, life);
    this.ring(x, y, z, r, 0.2, color, life);
  }

  flash(x, y, z, power) {
    const l = this.lights[(this.li = ((this.li || 0) + 1) % 2)];
    l.position.set(x, y + 3, z);
    l.intensity = power;
  }

  burst(x, y, z, colors, n, speed, size = 1) {
    const floor = this.ground(x, z) + 0.05;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7;
      const v = rand(0.2, 1) * speed;
      this.items[this.next] = {
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: rand(0.4, 1.2) * speed,
        floor,
        life: rand(1, 2.6),
        size: rand(0.12, 0.5) * size,
        spin: rand(-9, 9),
      };
      this.bits.setColorAt(this.next, C.set(colors[i % colors.length]));
      this.next = (this.next + 1) % 420;
    }
    this.bits.instanceColor.needsUpdate = true;
  }

  sparks(x, y, z, n, speed, color = '#ffb65a') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7;
      const v = rand(0.3, 1) * speed;
      this.fire.spawn({
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: rand(-0.1, 1) * speed,
        grav: 14,
        life: rand(0.2, 0.6),
        size: rand(0.25, 0.6),
        color,
      });
    }
  }

  smoke(x, y, z, n, spread, color = '#8d8a86', size = 2, life = 1.6, alpha = 0.5) {
    for (let i = 0; i < n; i++) {
      this.puff.spawn({
        x: x + rand(-spread, spread) * 0.4,
        y: y + rand(0, spread * 0.3),
        z: z + rand(-spread, spread) * 0.4,
        vx: rand(-spread, spread) * 0.7,
        vy: rand(0.4, 2.4),
        vz: rand(-spread, spread) * 0.7,
        drag: 1.6,
        grow: size * 0.9,
        life: rand(0.5, 1) * life,
        size: rand(0.5, 1) * size,
        alpha,
        color,
      });
    }
  }

  /** Tall dirty plume from something burning. */
  plume(x, y, z, k = 1) {
    this.puff.spawn({
      x: x + rand(-1, 1) * k,
      y,
      z: z + rand(-1, 1) * k,
      vx: rand(0.6, 2),
      vy: rand(4, 7),
      vz: rand(-0.4, 0.8),
      drag: 0.25,
      grow: 2.6 * k,
      life: rand(3, 5.5),
      size: rand(1.4, 2.6) * k,
      alpha: 0.6,
      color: '#25221f',
    });
    if (Math.random() < 0.7) {
      this.fire.spawn({
        x: x + rand(-1, 1) * k,
        y,
        z: z + rand(-1, 1) * k,
        vx: 0,
        vy: rand(2, 5),
        vz: 0,
        life: rand(0.25, 0.6),
        size: rand(1, 2.2) * k,
        color: '#ff7a22',
      });
    }
  }

  trail(x, y, z, color, size, life = 0.12) {
    this.fire.spawn({ x, y, z, vx: 0, vy: 0, vz: 0, life, size, color });
  }

  muzzle(p, d, k) {
    for (let i = 0; i < 3 + k * 3; i++) {
      const v = rand(4, 26) * k;
      this.fire.spawn({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: d.x * v,
        vy: d.y * v,
        vz: d.z * v,
        drag: 6,
        life: rand(0.05, 0.14) * (0.6 + k * 0.5),
        size: rand(0.8, 1.7) * k,
        color: i % 2 ? '#ffd58a' : '#ff9a40',
      });
    }
    if (k > 0.8) {
      this.smoke(p.x + d.x * 3, p.y, p.z + d.z * 3, 7, 3 * k, '#b0aaa0', 1.6 * k, 1.3, 0.4);
      const g = this.ground(p.x, p.z);
      if (p.y - g < 5) {
        this.smoke(p.x, g + 0.4, p.z, 8, 7, '#a4906c', 2.4, 1.3, 0.35);
      }
      this.flash(p.x, p.y, p.z, 500 * k);
    }
  }

  blast(x, y, z, r, soil = '#6b5a42', air = false) {
    const n = Math.round(8 + r * 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7;
      const v = rand(0.2, 1) * r * 2.6;
      this.fire.spawn({
        x,
        y: y + 0.6,
        z,
        vx: Math.cos(a) * v,
        vy: rand(air ? -0.6 : 0, 1) * r * 1.8,
        vz: Math.sin(a) * v,
        drag: 4,
        grow: r * 0.9,
        life: rand(0.18, 0.55),
        size: r * rand(0.35, 0.8),
        color: ['#ffe0a0', '#ffa540', '#ff6420'][i % 3],
      });
    }
    this.smoke(x, y + 1, z, Math.round(n * 0.8), r * 1.5, '#3b3733', r * 0.8, 3, 0.62);
    this.sparks(x, y + 0.8, z, n, r * 5);
    if (!air) {
      this.smoke(x, y + 0.4, z, n, r * 2.6, soil, r * 0.6, 1.7, 0.45);
      this.burst(x, y + 0.5, z, [soil, '#4a4033', '#837660'], n, 7 + r * 1.4, 0.6 + r * 0.07);
      this.ring(x, y, z, r * 0.2, r * 1.5, '#ffc06a', 0.28);
    }
    this.flash(x, y, z, r * 260);
  }

  update(dt) {
    this.puff.update(dt);
    this.fire.update(dt);
    for (const l of this.lights) {
      l.intensity *= Math.exp(-dt * 11);
    }
    this.items.forEach((p, i) => {
      if (p.life <= 0) {
        return;
      }
      p.life -= dt;
      p.vy -= 22 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floor) {
        p.y = p.floor;
        p.vy *= -0.3;
        p.vx *= 0.5;
        p.vz *= 0.5;
        p.spin *= 0.4;
      }
      const s = p.life <= 0 ? 0 : p.size * Math.min(1, p.life * 3);
      const a = p.life * p.spin;
      M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(a, a * 0.7, a * 0.4)), S.setScalar(s));
      this.bits.setMatrixAt(i, M);
    });
    this.bits.instanceMatrix.needsUpdate = true;
    for (const o of [...this.rings, ...this.discs]) {
      if (o.life <= 0) {
        o.m.visible = false;
        continue;
      }
      const k = o.life / o.max;
      o.life -= dt;
      if (o.from !== undefined && !o.warn) {
        o.m.scale.setScalar(o.from + (o.to - o.from) * (1 - k));
      }
      o.m.material.opacity = o.warn ? 0.1 + 0.25 * (1 - k) : o.fade ? k : 0.95;
    }
  }
}
