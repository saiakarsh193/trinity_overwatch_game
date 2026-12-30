// The flag at every base: a pole with an enemy and a friendly cloth that trade places.
import * as THREE from 'three';

const POLE = 17;
const CLOTH = { width: 6.6, height: 4 };

const poleMaterial = new THREE.MeshStandardMaterial({ color: '#d5dade', roughness: 0.4, metalness: 0.5 });
const baseMaterial = new THREE.MeshStandardMaterial({ color: '#6d757b', roughness: 0.9 });
const clothMaterial = (color) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.8,
    side: THREE.DoubleSide,
    emissive: color,
    emissiveIntensity: 0.35,
  });

/** Returns the model and pose(raised, seconds): how far our flag is up, and the time for the waving. */
export function buildFlag() {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, POLE, 10), poleMaterial);
  pole.position.y = POLE / 2;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.7, 8), baseMaterial);
  base.position.y = 0.3;
  const cloth = new THREE.PlaneGeometry(CLOTH.width, CLOTH.height, 14, 3).translate(CLOTH.width / 2, 0, 0);
  const enemy = new THREE.Mesh(cloth, clothMaterial('#e0402c'));
  const ours = new THREE.Mesh(cloth, clothMaterial('#3f9bff'));
  group.add(pole, base, enemy, ours);
  for (const mesh of [pole, base, enemy, ours]) {
    mesh.castShadow = true;
  }

  const bottom = CLOTH.height / 2 + 1;
  const travel = POLE - CLOTH.height / 2 - 0.3 - bottom;
  const pose = (raised, seconds) => {
    // first half: the enemy flag comes down, second half: ours goes up
    enemy.visible = raised < 0.5;
    ours.visible = !enemy.visible;
    enemy.position.y = bottom + travel * (1 - raised * 2);
    ours.position.y = bottom + travel * (raised * 2 - 1);
    const points = cloth.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const along = points.getX(i) / CLOTH.width;
      points.setZ(i, Math.sin(along * 7 - seconds * 5) * 0.55 * along);
    }
    points.needsUpdate = true;
    cloth.computeVertexNormals();
  };
  return { group, pose };
}
