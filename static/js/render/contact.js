// Soft dark patches where vehicles touch the ground. The sun's own shadow is too coarse for that.
import * as THREE from 'three';
import { canvas } from './noise-map.js';

const MOST = 90;
const UP = new THREE.Vector3(0, 1, 0);
const place = new THREE.Matrix4();
const at = new THREE.Vector3();
const lean = new THREE.Vector3();
const turn = new THREE.Quaternion();
const yaw = new THREE.Quaternion();
const size = new THREE.Vector3();

function softPatch() {
  return new THREE.CanvasTexture(
    canvas(128, 128, (g) => {
      const d = g.createImageData(128, 128);
      for (let i = 0; i < 128 * 128; i++) {
        const x = Math.abs(((i % 128) + 0.5) / 64 - 1);
        const y = Math.abs((Math.floor(i / 128) + 0.5) / 64 - 1);
        const edge = Math.hypot(Math.max(0, x - 0.5), Math.max(0, y - 0.55)) / 0.45;
        d.data[i * 4 + 3] = 255 * Math.max(0, 1 - edge) ** 1.6;
      }
      g.putImageData(d, 0, 0);
    }),
  );
}

export const contactMethods = {
  setUpContact() {
    const material = new THREE.MeshBasicMaterial({
      color: '#05070a',
      map: softPatch(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.contact = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      material,
      MOST,
    );
    this.contact.frustumCulled = false;
    this.contact.count = 0;
    this.contact.renderOrder = 1;
    this.scene.add(this.contact);
  },

  drawContact() {
    const { game, contact } = this;
    const { world } = game;
    let n = 0;
    for (const u of [...game.units, ...game.helpers, ...game.foes]) {
      const ground = world.groundAt(u.x, u.z);
      if (n >= MOST || u.hp <= 0 || !u.up || u.y > ground + 1.5 || ground < -0.3) {
        continue;
      }
      const half = (u.r || 2.4) * 1.1;
      lean.set(u.up.x, u.up.y, u.up.z).normalize();
      turn.setFromUnitVectors(UP, lean).multiply(yaw.setFromAxisAngle(UP, u.yaw));
      place.compose(
        at.set(u.x, u.y, u.z).addScaledVector(lean, 0.09),
        turn,
        size.set(half * 0.86, 1, half * 1.3),
      );
      contact.setMatrixAt(n++, place);
    }
    contact.count = n;
    contact.instanceMatrix.needsUpdate = true;
  },
};
