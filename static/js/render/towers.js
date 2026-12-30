// Stage: the radio towers. Their lights are red until they are hacked, then blue.
import * as THREE from 'three';
import { buildTower } from '../models/enemies.js';

const LIGHT = { enemy: new THREE.Color('#ff4a2a'), ours: new THREE.Color('#5cb0ff') };

export const towerMethods = {
  updateTowers() {
    this.towers ||= this.game.tasks.map(({ tower }) => {
      const model = buildTower();
      model.root.position.set(tower.x, tower.y, tower.z);
      this.scene.add(model.root);
      return { tower, model };
    });
    for (const { tower, model } of this.towers) {
      const color = tower.hacked ? LIGHT.ours : LIGHT.enemy;
      const { glow, team } = model.mats;
      glow.color.copy(color);
      glow.emissive?.copy(color);
      team.color.copy(color);
    }
  },
};
