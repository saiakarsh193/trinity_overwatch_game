// Stage: everything that moves each frame, such as shots, missiles, the laser and wrecks.
import * as THREE from 'three';
import { moveScenery } from '../models/scenery.js';
import { buildCrate, buildMissile, buildParachute } from '../models/props.js';

const UP = new THREE.Vector3(0, 1, 0);
const vecC = new THREE.Vector3();
const FORWARD = new THREE.Vector3(0, 0, 1);
const quat = new THREE.Quaternion();
const vecB = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const vecA = new THREE.Vector3();
const TRACER = {
  mg: ['#ffd9a0', 5, 0.09],
  auto: ['#ffe2a6', 6, 0.13],
  flak: ['#8dff9a', 7, 0.14],
  cannon: ['#ffcf8a', 7, 0.28],
  rocket: ['#ffe0b0', 3, 0.34],
};

const RED = { mg: '#ff8a5a', auto: '#ff7a4a', cannon: '#ff9a5a', flak: '#9dff8a' };

const bright = (hex) => new THREE.Color(hex).multiplyScalar(2.2);

export const frameMethods = {
  update(dt) {
    const game = this.game;
    const { fx, scene } = this;
    this.clock += dt;
    this.frames++;
    this.land.update(dt);
    this.updateWeatherLook(dt);
    moveScenery(this.places.moving, this.clock, game.weather?.wind);
    if (!game.hawk) {
      fx.update(dt);
      return;
    }
    for (const unit of [...game.units, ...game.helpers, ...game.foes]) {
      if (unit.hp > 0 || !unit.spec) {
        this.pose(unit, dt);
      }
    }
    for (const [unit, model] of this.models) {
      if (unit.spec && unit.hp <= 0) {
        scene.remove(model.root);
        this.models.delete(unit);
      }
    }
    this.beacons ||= this.raise(game);
    this.updateFlags();
    this.updateTowers();
    this.updateFinds();
    this.drawMines();
    this.puffT = (this.puffT || 0) - dt;
    const tick = this.puffT <= 0;
    if (tick) {
      this.puffT = 0.09;
      this.spawnDustAndSmoke();
    }
    this.drawContact();
    this.drawTracers();
    this.drawMissiles(dt);
    this.drawCrates();
    this.drawLinks();
    this.updateWrecks(dt, tick);
    fx.update(dt);
    for (const c of Object.values(this.cams)) {
      c.shake = Math.max(0, c.shake - dt * 1.9);
    }
  },

  /** Dust, rotor wash, damage smoke and smoke screens. Runs about 11 times a second. */
  spawnDustAndSmoke() {
    const { game, fx } = this;
    const world = game.world;
    for (const unit of [...game.foes, ...game.helpers]) {
      if (unit.hp > 0 && !unit.spec.air && unit.speed > 4 && Math.random() < 0.5) {
        this.dust(unit, 1);
      }
    }
    const heli = game.hawk;
    for (const t of game.tanks) {
      if (t.hp > 0 && Math.abs(t.speed) > 4) {
        this.dust(t, 2);
      }
    }
    if (heli.hp > 0 && heli.alt < 22) {
      const y = world.groundAt(heli.x, heli.z);
      const wet = y < 0;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 7;
        const r = 6 + Math.random() * 5;
        fx.puff.spawn({
          x: heli.x + Math.cos(a) * r,
          y: Math.max(0, y) + 0.5,
          z: heli.z + Math.sin(a) * r,
          vx: Math.cos(a) * 11,
          vy: 0.8,
          vz: Math.sin(a) * 11,
          drag: 1.4,
          grow: 3,
          life: 1.2,
          size: 2,
          alpha: 0.3 * (1 - heli.alt / 24),
          color: wet ? '#dfe8ea' : '#a4906c',
        });
      }
    }
    for (const unit of [...game.units, ...game.helpers, ...game.foes]) {
      if (unit.hp > 0 && unit.hp < unit.max * 0.4 && Math.random() < 0.6) {
        fx.smoke(unit.x, unit.y + unit.h + 1, unit.z, 1, 1, '#3a3632', 1.8, 2.4, 0.5);
      }
      if (!unit.spec && unit.hp <= 0) {
        fx.plume(unit.x, unit.y + 1, unit.z, 1);
      }
    }
    for (const s of game.smokes) {
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * 7;
        const r = Math.sqrt(Math.random()) * s.r * 0.85;
        const x = s.x + Math.cos(a) * r;
        const z = s.z + Math.sin(a) * r;
        fx.puff.spawn({
          x,
          y: world.groundAt(x, z) + 1 + Math.random() * 6,
          z,
          vx: 0,
          vy: 0.5,
          vz: 0,
          grow: 2.5,
          life: 2.4,
          size: 8,
          alpha: 0.75,
          color: '#c9c8c2',
        });
      }
    }
    this.smokeOverFinds();
    if (game.sideJob?.kind === 'scouts' && !game.sideJob.aboard) {
      fx.puff.spawn({
        x: game.sideJob.x,
        y: game.sideJob.y + 0.5,
        z: game.sideJob.z,
        vx: 1.2,
        vy: 4,
        vz: 0.4,
        drag: 0.3,
        grow: 1.6,
        life: 3.4,
        size: 1.2,
        alpha: 0.7,
        color: '#e08a3a',
      });
    }
  },

  drawTracers() {
    const { game, fx } = this;
    // Tracers
    let n = 0;
    for (const s of game.shots) {
      if (n >= 600) {
        break;
      }
      const [col, len, wide] = TRACER[s.kind];
      const v = Math.hypot(s.vx, s.vy, s.vz);
      vecA.set(s.vx / v, s.vy / v, s.vz / v);
      const l = Math.min(len, (4 - s.life) * v);
      matrix.compose(
        vecB.set(s.x, s.y, s.z).addScaledVector(vecA, -l / 2),
        quat.setFromUnitVectors(FORWARD, vecA),
        vecC.set(wide, wide, l),
      );
      this.tracers.setMatrixAt(n, matrix);
      this.tracers.setColorAt(n++, bright(s.foe ? RED[s.kind] : col));
      if (s.kind === 'rocket') {
        fx.puff.spawn({
          x: s.x,
          y: s.y,
          z: s.z,
          vx: 0,
          vy: 0.4,
          vz: 0,
          grow: 1.4,
          life: 1.1,
          size: 0.6,
          alpha: 0.4,
          color: '#e4e4de',
        });
      }
    }
    this.tracers.count = n;
    this.tracers.instanceMatrix.needsUpdate = true;
    this.tracers.instanceColor.needsUpdate = true;
  },

  /** Missile models with flame and smoke trail. */
  drawMissiles(dt) {
    const { game, scene, fx } = this;
    for (const m of game.missiles) {
      let r = this.rockets.get(m);
      if (!r) {
        r = buildMissile();
        if (m.air) {
          r.scale.setScalar(0.7);
        }
        this.rockets.set(m, r);
        scene.add(r);
      }
      r.position.set(m.x, m.y, m.z);
      vecA.set(m.vx, m.vy, m.vz);
      const v = vecA.length() || 1;
      vecA.divideScalar(v);
      r.quaternion.setFromUnitVectors(FORWARD, vecA);
      fx.trail(m.x - vecA.x * 1.8, m.y - vecA.y * 1.8, m.z - vecA.z * 1.8, '#ffc070', 2.2, 0.07);
      for (let i = 0; i < 2; i++) {
        fx.puff.spawn({
          x: m.x - vecA.x * (2 + i * v * dt * 0.5),
          y: m.y - vecA.y * (2 + i * v * dt * 0.5),
          z: m.z - vecA.z * (2 + i * v * dt * 0.5),
          vx: 0,
          vy: 0.4,
          vz: 0,
          grow: 1.4,
          life: m.foe ? 2.4 : 1.8,
          size: 1,
          alpha: 0.42,
          color: m.foe ? '#c9c2b8' : '#e4e4de',
        });
      }
    }
    for (const [m, r] of this.rockets) {
      if (!game.missiles.includes(m)) {
        scene.remove(r);
        this.rockets.delete(m);
      }
    }
  },

  drawCrates() {
    const { game, scene } = this;
    for (const c of game.crates) {
      let b = this.boxes.get(c);
      if (!b) {
        b = buildCrate();
        this.boxes.set(c, b);
        scene.add(b);
      }
      b.position.set(c.x, c.y, c.z);
      if (c.chute && !b.userData.chute) {
        b.add((b.userData.chute = buildParachute()));
      }
      const { chute } = b.userData;
      if (chute) {
        chute.visible = !!c.chute;
        b.rotation.z = c.chute ? Math.sin(this.clock * 1.1 + c.id) * 0.1 : 0;
      }
    }
    for (const [c, b] of this.boxes) {
      if (!game.crates.includes(c)) {
        scene.remove(b);
        this.boxes.delete(c);
      }
    }
  },

  /** The laser beam and its dot, the cargo rope and radar pulses. */
  drawLinks() {
    const game = this.game;
    const link = (model, a, b, width) => {
      vecC.subVectors(b, a);
      const l = vecC.length() || 0.01;
      model.position.copy(a).addScaledVector(vecC, 0.5);
      model.quaternion.setFromUnitVectors(UP, vecC.divideScalar(l));
      model.scale.set(width, l, width);
      model.visible = true;
    };
    const heli = game.hawk;
    this.beam.visible = this.dot.visible = this.rope.visible = false;
    if (game.laser) {
      const p = game.laser.p;
      link(
        this.beam,
        vecA.set(heli.x + Math.sin(heli.yaw) * 4.7, heli.y - 0.7, heli.z + Math.cos(heli.yaw) * 4.7),
        vecB.set(p.x, p.y, p.z),
        game.laser.ready ? 0.09 : 0.04,
      );
      this.dot.position.copy(vecB);
      this.dot.visible = true;
      this.dot.scale.setScalar(game.laser.ready ? 0.8 + Math.sin(this.clock * 20) * 0.2 : 0.4);
    }
    if (heli.hook) {
      link(
        this.rope,
        vecA.set(heli.x, heli.y - 1, heli.z),
        vecB.set(heli.hook.x, heli.hook.y + (heli.hook.kind ? 3 : 1.6), heli.hook.z),
        1,
      );
    }
    game.tanks.forEach((t, i) => {
      const p = this.pulses[i];
      p.visible = t.pulse !== undefined;
      if (p.visible) {
        p.position.set(t.x, t.y + 5, t.z);
        p.scale.setScalar(Math.max(1, t.pulse));
      }
    });
  },

  /** Wrecks fall, lose their turret, burn, then sink away. */
  updateWrecks(dt, tick) {
    const fx = this.fx;
    const world = this.game.world;
    for (const x of this.wrecks) {
      x.t += dt;
      const r = x.m.root;
      if (x.e.spec.air) {
        if (!x.down) {
          x.vy -= 14 * dt;
          r.position.x += x.vx * dt;
          r.position.z += x.vz * dt;
          r.position.y += x.vy * dt;
          r.rotation.y += dt * 5;
          r.rotation.x += dt * 0.5;
          const y = Math.max(0, world.groundAt(r.position.x, r.position.z)) + 1;
          if (r.position.y < y) {
            r.position.y = y;
            x.down = true;
            fx.blast(r.position.x, y, r.position.z, 7);
          }
        }
      }
      if (x.pop) {
        const t = x.m.turret.position;
        x.pop.y -= 24 * dt;
        t.x += (x.pop.x * dt) / 2;
        t.y += (x.pop.y * dt) / 2;
        t.z += (x.pop.z * dt) / 2;
        x.m.turret.rotation.x += x.pop.r * dt;
        x.m.turret.rotation.z += x.pop.r * 0.6 * dt;
        if (t.y < 0.15 && x.pop.y < 0) {
          t.y = 0.15;
          x.pop = null;
        }
      }
      if (tick && x.t < (x.k > 2 ? 60 : 26) && Math.random() < 0.8) {
        fx.plume(
          r.position.x + (Math.random() - 0.5) * 6 * (x.k - 1),
          r.position.y + 1.5,
          r.position.z,
          x.k > 2 ? 2 : 1,
        );
      }
      if (x.t > x.life - 6) {
        r.position.y -= dt * 0.7;
      }
    }
    this.wrecks = this.wrecks.filter((x) => {
      if (x.t < x.life) {
        return true;
      }
      this.scene.remove(x.m.root);
      x.m.dispose();
      return false;
    });
  },
};
