// Stage: the hidden finds, with a thin column of smoke that gives them away.
import * as THREE from 'three';
import { buildFind } from '../models/finds.js';
import { buildEscort } from '../models/tanks.js';
import { HAMMER } from './vehicles.js';

const UP = new THREE.Vector3(0, 1, 0);
const normal = new THREE.Vector3();
const turn = new THREE.Quaternion();
const VANISH = ['crew', 'plane']; // gone once opened: the crew drives off, the plane is stripped for parts

export const findMethods = {
  placeFindModels() {
    const { world, finds } = this.game;
    return finds.map((find) => {
      const model = buildFind(find.kind) || buildEscort('cannon', HAMMER).root;
      const slope = (dx, dz) =>
        world.heightAt(find.x + dx, find.z + dz) - world.heightAt(find.x - dx, find.z - dz);
      normal.set(-slope(3, 0) / 6, 1, -slope(0, 3) / 6).normalize();
      if (find.kind === 'mast') {
        normal.copy(UP);
      }
      model.position.set(find.x, find.y, find.z);
      model.quaternion.setFromUnitVectors(UP, normal).multiply(turn.setFromAxisAngle(UP, find.yaw));
      this.scene.add(model);
      return { find, model };
    });
  },

  updateFinds() {
    this.findModels ||= this.placeFindModels();
    for (const { find, model } of this.findModels) {
      model.visible = !find.done || !VANISH.includes(find.kind);
    }
  },

  /** Called about 11 times a second. */
  smokeOverFinds() {
    for (const find of this.game.finds) {
      if (find.done || find.secret || Math.random() > 0.4) {
        continue;
      }
      this.fx.puff.spawn({
        x: find.x + (Math.random() - 0.5) * 2,
        y: find.y + 3,
        z: find.z + (Math.random() - 0.5) * 2,
        vx: 1,
        vy: 5,
        vz: 0.5,
        drag: 0.15,
        grow: 1.5,
        life: 5,
        size: 1.1,
        alpha: 0.5,
        color: '#7fb4e6',
      });
    }
  },
};
