// Turns the simulation into a 3D scene.
import * as THREE from 'three';
import './atmosphere.js'; // first: it changes the library's own shaders
import { buildPlaces } from '../models/buildings.js';
import { beaconMethods } from './beacons.js';
import { contactMethods } from './contact.js';
import { cameraMethods } from './cameras.js';
import { mixDaylight, newDaylight } from './daylight.js';
import { Effects } from './effects.js';
import { findMethods } from './finds.js';
import { flagMethods } from './flags.js';
import { towerMethods } from './towers.js';
import { frameMethods } from './frame.js';
import { Landscape } from './landscape.js';
import { mapPhotoMethods } from './map-photo.js';
import { reactionMethods } from './reactions.js';
import { mineMethods } from './mines.js';
import { vehicleMethods } from './vehicles.js';
import { weatherLookMethods } from './weather.js';

const color = new THREE.Color();
/** Free the pictures of a material. Ones drawn on the graphics card itself are kept: the next map uses them again. */
function freePictures(material) {
  const uniforms = Object.values(material.uniforms || {}).map((u) => u.value);
  for (const x of [...Object.values(material), ...uniforms]) {
    if (x?.isTexture && !x.isRenderTargetTexture) {
      x.dispose(); // shared ones are simply sent to the graphics card again when they are needed
    }
  }
}

export class Stage {
  constructor(renderer, game) {
    this.renderer = renderer;
    this.game = game;
    this.daylight = mixDaylight(newDaylight(), game.day.night);
    const s = (this.scene = new THREE.Scene());
    s.matrixAutoUpdate = false; // it never moves; otherwise every part of every model is placed again for each view
    const T = this.daylight;
    const world = game.world;
    this.places = buildPlaces(world);
    this.land = new Landscape(world, s, renderer);
    for (const m of this.places.meshes) {
      s.add(m);
    }
    for (const { node } of this.places.moving) {
      s.add(node);
    }
    s.environment = this.land.env.texture;
    s.fog = new THREE.Fog(T.haze, 180, T.far);
    this.hemi = new THREE.HemisphereLight(T.sky, T.ground, T.hemi);
    this.sun = new THREE.DirectionalLight(T.sunC, T.sunI);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.4;
    this.sun.shadow.camera.far = 600;
    s.add(this.hemi, this.sun, this.sun.target);
    this.fx = new Effects(s, (x, z) => Math.max(0, world.groundAt(x, z)), new THREE.Color(), T.haze, T.far);
    this.models = new Map();
    this.rockets = new Map();
    this.boxes = new Map();
    this.wrecks = [];
    this.tracers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }),
      600,
    );
    this.tracers.frustumCulled = false;
    this.tracers.setColorAt(0, color.set('#fff'));
    s.add(this.tracers);
    const glow = (color, o = 1) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: o,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), glow('#7dff8a', 0.35));
    this.beam.frustumCulled = false;
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), glow('#a8ffb0', 0.9));
    this.rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1, 5),
      new THREE.MeshStandardMaterial({ color: '#1c1d1c' }),
    );
    this.pulse = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2),
      glow('#8fd8ff', 0.5),
    );
    this.pulses = [this.pulse, this.pulse.clone()];
    s.add(this.beam, this.dot, this.rope, ...this.pulses);
    this.beam.visible =
      this.dot.visible =
      this.rope.visible =
      this.pulses[0].visible =
      this.pulses[1].visible =
        false;
    this.cams = {};
    for (const k of ['hawk', 'hammer', 'ghost', 'free']) {
      this.cams[k] = Object.assign(new THREE.PerspectiveCamera(60, 1, 0.4, 7000), { shake: 0, z: 0 });
    }
    this.clock = 0;
    this.frames = 0;
    this.setUpContact();
    this.setUpWeather();
    this.updateWeatherLook(0);
  }

  dispose() {
    this.land.dispose();
    for (const model of this.models.values()) {
      model.dispose?.();
    }
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh || o.isLight) {
        o.dispose();
      }
      for (const material of [o.material || []].flat()) {
        freePictures(material);
      }
    });
  }
}

Object.assign(
  Stage.prototype,
  vehicleMethods,
  reactionMethods,
  frameMethods,
  flagMethods,
  towerMethods,
  findMethods,
  beaconMethods,
  contactMethods,
  cameraMethods,
  weatherLookMethods,
  mineMethods,
  mapPhotoMethods,
);
