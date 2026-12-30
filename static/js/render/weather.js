// What the weather looks like: haze, clouds, light, rain and lightning. The rules are in sim/weather.js.
import * as THREE from 'three';
import { air, setColor } from './atmosphere.js';
import { mixDaylight } from './daylight.js';
import { uWind } from './plants.js';
import { clamp, lerp } from '../world/maths.js';

const FOGGY = 470; // metres you can see in the thickest fog
const SIGHTS = 1.7; // zoomed sights see this much further through it
const DROPS = 2600;
const BOX = new THREE.Vector3(70, 46, 70); // rain falls in a box around each camera
const FALL = 34; // m/s

const mixed = new THREE.Color();
const side = new THREE.Vector3();
const from = new THREE.Vector3();
const to = new THREE.Vector3();

/** Streaks that wrap around the camera, so a few thousand are enough for the whole map. */
function buildRain() {
  const base = new Float32Array(DROPS * 6);
  const end = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const drop = [Math.random() * BOX.x, Math.random() * BOX.y, Math.random() * BOX.z];
    base.set([...drop, ...drop], i * 6);
    end[i * 2 + 1] = 0.7 + Math.random() * 0.6;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(base, 3));
  geometry.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      eye: { value: new THREE.Vector3() },
      shift: { value: new THREE.Vector3() },
      streak: { value: new THREE.Vector3(0, -1.2, 0) },
      box: { value: BOX },
      tint: { value: new THREE.Color() },
      strength: { value: 0 },
    },
    vertexShader: `attribute float end; uniform vec3 eye, shift, streak, box; varying float fade;
      void main() { vec3 p = mod(position + shift - eye, box) - box * .5; fade = smoothstep(1., 6., length(p)) * (1. - end * .8) * smoothstep(box.x * .5, box.x * .3, length(p.xz));
        gl_Position = projectionMatrix * viewMatrix * vec4(eye + p - streak * end, 1.); }`,
    fragmentShader: `uniform vec3 tint; uniform float strength; varying float fade;
      void main() { gl_FragColor = vec4(tint, fade * strength);
        #include <colorspace_fragment>
      }`,
  });
  const rain = new THREE.LineSegments(geometry, material);
  rain.frustumCulled = false;
  rain.renderOrder = 7;
  rain.visible = false;
  return rain;
}

export const weatherLookMethods = {
  /** Rain, lightning and a place for the light that daylight and weather give together. */
  setUpWeather() {
    const { scene, daylight: T } = this;
    this.rain = buildRain();
    this.bolt = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        color: '#e8efff',
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    this.bolt.frustumCulled = false;
    this.bolt.visible = false;
    this.flash = 0;
    scene.add(this.rain, this.bolt);
    this.look = { haze: new THREE.Color(T.haze) };
  },

  updateWeatherLook(dt) {
    const { scene, daylight: T, look } = this;
    const { fog, rain, dark, push } = this.game.weather;
    mixDaylight(T, this.game.day.night);
    this.flash = Math.max(0, this.flash - dt * 3.2);
    const flicker = this.flash * (0.6 + 0.4 * Math.sin(this.clock * 70));
    look.haze
      .set(T.haze)
      .lerp(T.grey, dark * 0.85)
      .lerp(mixed.set('#dfe8ff'), flicker * 0.25);
    look.sun = T.sunI * (1 - dark * 0.82) * (1 - fog * 0.35);
    look.hemi = T.hemi * (1 - dark * 0.3) + flicker * 2.4;
    look.environment = T.environment * (1 - dark * 0.35);
    look.far = lerp(T.far, FOGGY, clamp(fog, 0, 1) ** 0.6);
    look.near = lerp(180, 0, fog);
    this.sun.color.copy(T.sunC);
    this.hemi.color.copy(T.sky);
    this.hemi.groundColor.copy(T.ground);
    this.sun.intensity = look.sun;
    this.hemi.intensity = look.hemi;
    scene.environmentIntensity = look.environment;
    scene.fog.color.copy(look.haze);
    scene.fog.near = look.near;
    scene.fog.far = look.far;
    look.mist = lerp(0.00075, 0.0003, T.night) * (1 + dark * 0.8) + fog * 0.002;
    look.glow = 0.34 * (1 - Math.max(fog, dark) * 0.95) * (1 - T.night * 0.9);
    this.clearAir();
    uWind.value = 1 + Math.hypot(push.x, push.z) * 0.12 + dark * 0.6;
    this.colorSky(fog, dark, flicker);
    for (const sprites of [this.fx.puff, this.fx.fire]) {
      const { uniforms } = sprites.mesh.material;
      uniforms.haze.value.copy(look.haze);
      uniforms.far.value = look.far;
    }
    this.fx.puff.mesh.material.uniforms.light.value
      .copy(T.sunC)
      .multiplyScalar(T.sunI * 0.22)
      .add(mixed.copy(T.sky).multiplyScalar(T.hemi * 0.34))
      .multiplyScalar(1 - dark * 0.45);
    this.moveRain(dt, rain, push);
    this.bolt.visible = this.flash > 0.25;
    this.bolt.material.opacity = clamp(flicker * 1.6, 0, 1);
  },

  /** Hand the haze of the moment to every material. */
  clearAir() {
    const { daylight: T, look } = this;
    setColor(air.haze, look.haze);
    setColor(air.glow, T.sunC, look.glow);
    Object.assign(air.sun, { x: T.sun.x, y: T.sun.y, z: T.sun.z });
    air.mist.x = look.mist;
  },

  colorSky(fog, dark, flicker) {
    const { daylight: T, look } = this;
    const { uniforms } = this.land.sky.material;
    const cover = Math.max(dark, fog);
    uniforms.night.value = T.night;
    uniforms.sun.value.copy(T.sun);
    uniforms.haze.value.copy(look.haze);
    uniforms.top.value
      .set(T.top)
      .lerp(mixed.copy(look.haze).multiplyScalar(0.72), cover * 0.95)
      .addScalar(flicker * 0.3);
    uniforms.low.value.set(T.low).lerp(look.haze, cover);
    uniforms.sunC.value.set(T.sunC).multiplyScalar(1 - cover * 0.97);
    uniforms.amount.value = lerp(T.cloud, 0.95, dark) * (1 - fog * (1 - dark) * 0.7);
  },

  moveRain(dt, amount, push) {
    const { uniforms } = this.rain.material;
    uniforms.strength.value = amount * 0.5;
    uniforms.tint.value.copy(this.look.haze).lerp(mixed.set('#ffffff'), 0.35);
    uniforms.streak.value.set(push.x * 1.4, -FALL, push.z * 1.4).multiplyScalar(0.038);
    const { x, y, z } = uniforms.shift.value;
    uniforms.shift.value.set(
      (x + push.x * 1.4 * dt) % BOX.x,
      (y - FALL * dt) % BOX.y,
      (z + push.z * 1.4 * dt) % BOX.z,
    );
  },

  /** Fog as this player sees it. Thermal sets its own. */
  thinFog(zoomed) {
    const { fog } = this.scene;
    fog.far = zoomed ? Math.min(this.daylight.far, this.look.far * SIGHTS) : this.look.far;
  },

  /** Rain falls around whichever camera is being drawn. Zoomed sights and thermal look past it. */
  placeRain(camera, hidden) {
    this.rain.visible = !hidden && this.rain.material.uniforms.strength.value > 0.01;
    this.rain.material.uniforms.eye.value.copy(camera.position);
  },

  /** A jagged ribbon from the clouds to the point that was hit. */
  drawBolt(p) {
    const points = [];
    const steps = 16;
    let x = p.x + (Math.random() - 0.5) * 160;
    let z = p.z + (Math.random() - 0.5) * 160;
    for (let i = 0; i <= steps; i++) {
      const left = steps - i;
      points.push(new THREE.Vector3(x, p.y + (left / steps) * 620, z));
      x += (p.x - x) / Math.max(1, left) + (left > 1 ? (Math.random() - 0.5) * 42 : 0);
      z += (p.z - z) / Math.max(1, left) + (left > 1 ? (Math.random() - 0.5) * 42 : 0);
    }
    const corners = [];
    for (let i = 0; i < steps; i++) {
      from.copy(points[i]);
      to.copy(points[i + 1]);
      for (const [sx, sz] of [
        [1.5, 0],
        [0, 1.5],
      ]) {
        side.set(sx, 0, sz);
        const quad = [
          from.clone().add(side),
          from.clone().sub(side),
          to.clone().add(side),
          to.clone().sub(side),
        ];
        for (const k of [0, 1, 2, 2, 1, 3]) {
          corners.push(...quad[k].toArray());
        }
      }
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    this.flash = 1;
  },
};
