// Stage: vehicle models and how they move, lean and recoil.
import * as THREE from 'three';
import { buildDrone, buildUnit } from '../models/enemies.js';
import { buildHeli } from '../models/helicopter.js';
import { buildGhost } from '../models/ghost.js';
import { buildEscort, buildHammer } from '../models/tanks.js';
import { clamp } from '../world/maths.js';

const quat = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const vecA = new THREE.Vector3();
const HAWK = { paint: '#56606a', team: '#4f9fd8', crew: '#dfe4e6', glow: '#b8f0ff' };

export const HAMMER = { paint: '#66726a', team: '#4f9fd8', crew: '#dfe4e6', glow: '#b8f0ff' };

const GHOST = { paint: '#3a4049', team: '#f0a83c', crew: '#565f69', glow: '#ffb650' };

export const vehicleMethods = {
  model(unit) {
    let model = this.models.get(unit);
    if (!model) {
      model =
        unit.kind === 'hawk'
          ? buildHeli(HAWK)
          : unit.kind === 'hammer'
            ? buildHammer(HAMMER)
            : unit.kind === 'ghost'
              ? buildGhost(GHOST)
              : unit.kind === 'escort'
                ? unit.spec.air
                  ? buildDrone(HAWK)
                  : buildEscort(unit.type, HAMMER)
                : buildUnit(unit.type);
      this.models.set(unit, model);
      this.scene.add(model.root);
      this.placeOnce(model.root);
      model.base = Object.entries(model.mats)
        .filter(([, x]) => x.emissive)
        .map(([, x]) => [x, x.emissive.clone(), x.emissiveIntensity]);
      model.at = new THREE.Vector3(unit.x, unit.y, unit.z);
    }
    return model;
  },

  /** Work out where the parts of a model are once per frame instead of once per view, and only while it can be seen. */
  placeOnce(root) {
    const place = root.updateMatrixWorld;
    const stage = this;
    let placed = -1;
    root.updateMatrixWorld = function (force) {
      if (force) {
        place.call(this, true);
      } else if (this.visible && placed !== stage.frames) {
        placed = stage.frames;
        place.call(this, false);
      }
    };
  },

  pose(unit, dt) {
    const model = this.model(unit);
    const flying = unit.kind === 'hawk' || unit.spec?.air;
    model.root.position.set(unit.x, unit.y, unit.z);
    if (flying) {
      this.sway(unit, model, dt);
      model.spin?.(dt * (unit.hp > 0 ? 34 : 9), Math.abs(unit.turnRate || 0));
      if (model.turret && unit.kind === 'hawk') {
        model.turret.rotation.y = unit.look - unit.yaw;
        model.pivot.rotation.x = -unit.tilt;
        model.gun.rotation.set(
          clamp(-unit.tilt - unit.nose, -0.2, 1),
          clamp(Math.atan2(Math.sin(unit.look - unit.yaw), Math.cos(unit.look - unit.yaw)), -1.4, 1.4),
          0,
          'YXZ',
        );
      }
      return;
    }
    vecA.set(unit.up.x, unit.up.y, unit.up.z).normalize();
    model.root.quaternion.setFromUnitVectors(UP, vecA).multiply(quat.setFromAxisAngle(UP, unit.yaw));
    const rel = unit.gunYaw - unit.yaw;
    model.turret.rotation.y = rel;
    const lean = Math.asin(
      clamp(unit.up.x * Math.sin(unit.gunYaw) + unit.up.z * Math.cos(unit.gunYaw), -1, 1),
    );
    if (model.pivot) {
      model.pivot.rotation.x = -(unit.gunPitch + lean);
    }
    if (model.barrel && unit.tank) {
      model.barrel.position.z = -0.3 * unit.recoil;
    }
    if (unit.spec?.gun?.kind === 'cannon') {
      model.barrel.position.z = -0.3 * Math.max(0, 1 - unit.fired * 2);
    }
    if (model.roll) {
      const move = (unit.speed || 0) * dt;
      const t = (unit.yaw - (model.yaw ?? unit.yaw)) * 1.9;
      model.yaw = unit.yaw;
      if (Math.abs(t) < 1) {
        model.roll(move - t, move + t);
      }
    }
    if (unit.tank) {
      const acc = (unit.speed - (model.v ?? unit.speed)) / Math.max(dt, 0.001);
      model.v = unit.speed;
      model.sway =
        (model.sway || 0) +
        (clamp(-acc * 0.006 - unit.recoil * 0.035 * Math.cos(rel), -0.07, 0.07) - (model.sway || 0)) *
          Math.min(1, dt * 7);
      model.frame.rotation.x = model.sway;
    }
    if (model.steer) {
      this.corner(unit, model, dt);
    }
    if (model.guns && unit.turrets) {
      model.guns.forEach((g, i) => {
        g.turret.rotation.y = unit.turrets[i].gunYaw - unit.yaw;
        g.pivot.rotation.x = -unit.turrets[i].gunPitch;
      });
    }
  },

  /** The Ghost on its wheels: the front ones steer, and the body leans out of fast turns. */
  corner(unit, model, dt) {
    const turning = clamp((unit.yaw - (model.heading ?? unit.yaw)) / Math.max(dt, 0.001), -3, 3);
    model.heading = unit.yaw;
    const pace = Math.min(1, Math.abs(unit.speed) / 20);
    const ease = 1 - Math.exp(-dt * 7);
    model.turning = (model.turning || 0) + (turning - (model.turning || 0)) * ease;
    model.steer(clamp(model.turning * 0.3, -0.5, 0.5) * (unit.speed < -0.5 ? -1 : 1));
    model.frame.rotation.z = model.turning * 0.035 * pace;
  },

  /** Helicopter body motion. The rotor disc tips first and the body swings under it, tail sliding outwards, instead of spinning on the spot. */
  sway(unit, model, dt) {
    const r = model.root;
    const yr = unit.turnRate || 0;
    const k = (n) => 1 - Math.exp(-dt * n);
    const still = unit.hp > 0 && model.mast ? 1 / (1 + Math.hypot(unit.vx, unit.vz) / 5) : 0;
    const t = this.clock + (unit.id || 0);
    r.rotation.set(
      (unit.nose || 0) + Math.sin(t * 0.9) * 0.018 * still,
      unit.yaw + Math.sin(t * 0.6) * 0.012 * still,
      (unit.roll || 0) + Math.sin(t * 1.3) * 0.022 * still,
      'YXZ',
    );
    if (!model.mast) {
      return;
    }
    model.slow = (model.slow || 0) + (yr - (model.slow || 0)) * k(2.5);
    const lead = yr - model.slow;
    model.disc =
      (model.disc || 0) + (clamp(-lead * 0.12 - yr * 0.035, -0.26, 0.26) - (model.disc || 0)) * k(9);
    model.mast.rotation.set(clamp(Math.abs(yr) * -0.03, -0.1, 0), 0, model.disc);
    model.skid = (model.skid || 0) + (-yr * 0.75 - lead * 0.5 - (model.skid || 0)) * k(5);
    vecA.set(0, model.hub, 0).applyQuaternion(r.quaternion);
    const c = Math.cos(unit.yaw);
    const s = Math.sin(unit.yaw);
    r.position.set(
      unit.x - vecA.x + c * model.skid,
      unit.y + model.hub - vecA.y + Math.sin(t * 1.7) * 0.16 * still,
      unit.z - vecA.z - s * model.skid,
    );
    const pull = Math.abs(unit.roll || 0) * 1.6 + Math.abs(yr) * 0.35 - 0.75;
    if (pull > 0 && unit.hp > 0) {
      r.updateMatrixWorld(true);
      for (const x of [-3.1, 3.1]) {
        vecA.set(x, 0, 0).applyMatrix4(r.matrixWorld);
        this.fx.puff.spawn({
          x: vecA.x,
          y: vecA.y,
          z: vecA.z,
          vx: 0,
          vy: 0,
          vz: 0,
          drag: 0,
          grow: 0.5,
          life: 0.55,
          size: 0.22,
          alpha: Math.min(0.4, pull * 0.6),
          color: '#eef3f5',
        });
      }
    } // vapour off the stub wings in hard turns
  },

  /** Dust behind a moving vehicle, or spray in shallow water. */
  dust(unit, n) {
    const ground = this.game.world.groundAt(unit.x, unit.z);
    const wet = ground < 0;
    const y = Math.max(0, ground);
    for (let i = 0; i < n; i++) {
      this.fx.puff.spawn({
        x: unit.x - Math.sin(unit.yaw) * 3.2 + (Math.random() - 0.5) * 3,
        y: y + 0.5,
        z: unit.z - Math.cos(unit.yaw) * 3.2 + (Math.random() - 0.5) * 3,
        vx: 0,
        vy: 1,
        vz: 0,
        grow: 2.2,
        life: wet ? 0.9 : 1.9,
        size: 1.7,
        alpha: wet ? 0.5 : 0.3,
        color: wet ? '#dfe8ea' : '#a4906c',
      });
    }
  },
};
