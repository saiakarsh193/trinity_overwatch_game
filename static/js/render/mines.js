// Stage: mines on the ground, each with a small red light.
import * as THREE from 'three';

const place = new THREE.Matrix4();
const MOST = 160;

const layer = (geometry, material) => {
  const mesh = new THREE.InstancedMesh(geometry, material, MOST);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
};

export const mineMethods = {
  drawMines() {
    this.mineLayers ||= this.addMineLayers();
    const { mines } = this.game;
    const [body, light] = this.mineLayers;
    light.visible = this.clock % 1.2 < 0.7;
    if (this.minesShown === mines.length) {
      return;
    }
    this.minesShown = mines.length;
    for (const mesh of this.mineLayers) {
      mines.forEach((mine, i) => mesh.setMatrixAt(i, place.makeTranslation(mine.x, mine.y, mine.z)));
      mesh.count = mines.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    body.receiveShadow = true;
  },

  addMineLayers() {
    const layers = [
      layer(
        new THREE.CylinderGeometry(0.75, 0.9, 0.34, 18).translate(0, 0.14, 0),
        new THREE.MeshStandardMaterial({ color: '#3a3f42', roughness: 0.6, metalness: 0.4 }),
      ),
      layer(
        new THREE.SphereGeometry(0.17, 10, 8).translate(0, 0.38, 0),
        new THREE.MeshBasicMaterial({ color: '#ff3a24', toneMapped: false }),
      ),
    ];
    this.scene.add(...layers);
    return layers;
  },
};
