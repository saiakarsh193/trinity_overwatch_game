// Mixes day, dusk and night into the light for this moment.
import * as THREE from 'three';
import { TIMES } from './sky.js';
import { clamp, lerp } from '../world/maths.js';

const COLORS = ['sunC', 'top', 'low', 'haze', 'grey'];
const NUMBERS = ['sunI', 'far', 'exposure', 'cloud', 'environment'];
const SUNSET = 0.74; // the sun is down and the moon comes up
const GONE = new THREE.Vector3(0.9, -0.12, -0.42);
const MOONRISE = new THREE.Vector3(-0.92, 0.06, 0.4);

const vector = (time) => new THREE.Vector3(...TIMES[time].sun);
const PATH = { day: vector('day'), dusk: vector('dusk'), night: vector('night') };
const other = new THREE.Color();

/** An empty light to fill with mixDaylight. */
export const newDaylight = () => ({
  ...Object.fromEntries(COLORS.map((k) => [k, new THREE.Color()])),
  ground: new THREE.Color(),
  sky: new THREE.Color(),
  sun: new THREE.Vector3(),
  hemi: 0,
  night: 0,
});

/** night: 0 day, 0.5 dusk, 1 night. */
export function mixDaylight(light, night) {
  const [a, b] = night < 0.5 ? [TIMES.day, TIMES.dusk] : [TIMES.dusk, TIMES.night];
  const k = night < 0.5 ? night * 2 : night * 2 - 1;
  for (const c of COLORS) {
    light[c].set(a[c]).lerp(other.set(b[c]), k);
  }
  for (const n of NUMBERS) {
    light[n] = lerp(a[n], b[n], k);
  }
  light.sky.set(a.hemi[0]).lerp(other.set(b.hemi[0]), k);
  light.ground.set(a.hemi[1]).lerp(other.set(b.hemi[1]), k);
  light.hemi = lerp(a.hemi[2], b.hemi[2], k);
  light.night = clamp((night - 0.6) / 0.35, 0, 1);
  if (night <= 0.5) {
    light.sun.lerpVectors(PATH.day, PATH.dusk, night * 2);
  } else if (night < SUNSET) {
    light.sun.lerpVectors(PATH.dusk, GONE, (night - 0.5) / (SUNSET - 0.5));
  } else {
    light.sun.lerpVectors(MOONRISE, PATH.night, (night - SUNSET) / (1 - SUNSET));
  }
  light.sun.normalize();
  light.sunI *= clamp(light.sun.y / 0.12, 0, 1); // no light from below the horizon
  return light;
}
