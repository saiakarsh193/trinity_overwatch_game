// The picture behind the maps: a photo of the real battlefield, taken from straight above on a clear day.
import * as THREE from 'three';
import { air } from './atmosphere.js';
import { canvas } from './noise-map.js';
import { mixDaylight, newDaylight } from './daylight.js';
import { HALF } from '../world/world.js';

const SIZE = 3072; // pixels of the finished picture
const TILES = 8; // photos along each side
const TILE = (HALF * 2) / TILES; // metres
const SHARP = 1024; // pixels of one photo before it is made smaller, which smooths the leaves
const SHADOWS = TILE * 0.95; // metres from the middle of a photo that can throw shadows into it

export const mapPhotoMethods = {
  /** Returns a canvas with north at the top. The next frame puts light and details back as they were. */
  photographMap() {
    const { renderer } = this;
    const before = {
      size: renderer.getSize(new THREE.Vector2()),
      ratio: renderer.getPixelRatio(),
      exposure: renderer.toneMappingExposure,
      far: this.sun.shadow.camera.far,
    };
    renderer.setPixelRatio(1);
    renderer.setSize(SHARP, SHARP, false);
    renderer.setScissorTest(false);
    const light = this.lightForMap();
    this.land.showAll();
    const camera = new THREE.OrthographicCamera(-TILE / 2, TILE / 2, TILE / 2, -TILE / 2, 1, 3000);
    camera.up.set(0, 0, -1);
    const photo = canvas(SIZE, SIZE, (g) => {
      g.imageSmoothingQuality = 'high';
      const size = SIZE / TILES;
      for (let j = 0; j < TILES; j++) {
        for (let i = 0; i < TILES; i++) {
          const x = (i + 0.5) * TILE - HALF;
          const z = (j + 0.5) * TILE - HALF;
          camera.position.set(x, 1500, z);
          camera.lookAt(x, 0, z);
          camera.updateMatrixWorld();
          this.sun.target.position.set(x, 20, z);
          this.sun.position.copy(this.sun.target.position).addScaledVector(light.sun, 600);
          this.sun.shadow.needsUpdate = true;
          renderer.render(this.scene, camera);
          g.drawImage(renderer.domElement, i * size, j * size, size, size);
        }
      }
      drawWays(g, this.game.world);
    });
    this.sun.shadow.camera.far = before.far;
    renderer.toneMappingExposure = before.exposure;
    renderer.setPixelRatio(before.ratio);
    renderer.setSize(before.size.x, before.size.y, false);
    this.land.sky.visible = true;
    this.updateWeatherLook(0);
    return photo;
  },

  /** Clear daylight without any haze. */
  lightForMap() {
    const light = mixDaylight(newDaylight(), 0);
    const { scene, sun, hemi } = this;
    sun.color.copy(light.sunC);
    sun.intensity = light.sunI;
    hemi.color.copy(light.sky);
    hemi.groundColor.copy(light.ground);
    hemi.intensity = light.hemi;
    scene.environmentIntensity = light.environment;
    scene.fog.near = 1e6;
    scene.fog.far = 2e6;
    air.mist.x = 0;
    this.renderer.toneMappingExposure = light.exposure;
    const area = sun.shadow.camera;
    area.left = area.bottom = -SHADOWS;
    area.right = area.top = SHADOWS;
    area.far = 1300;
    area.updateProjectionMatrix();
    return light;
  },
};

/** Roads are only a few pixels wide on the maps, so they get a light line to stand out. */
function drawWays(g, w) {
  g.save();
  g.scale(SIZE / (HALF * 2), SIZE / (HALF * 2));
  g.translate(HALF, HALF); // metres from here on
  g.lineJoin = g.lineCap = 'round';
  for (const [lines, color, width] of [
    [w.tracks, 'rgba(226,196,140,.42)', 3.4],
    [w.roads, 'rgba(24,20,16,.4)', 12],
    [w.roads, 'rgba(232,212,170,.62)', 6],
  ]) {
    g.strokeStyle = color;
    g.lineWidth = width;
    for (const line of lines) {
      g.beginPath();
      line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z));
      g.stroke();
    }
  }
  g.restore();
}
