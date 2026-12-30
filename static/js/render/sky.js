// Day, dusk and night: light, haze and the sky itself.
import * as THREE from 'three';
import { AIR_UNIFORMS } from './atmosphere.js';
import { detailMap } from './noise-map.js';
import { uTime } from './plants.js';

const C = new THREE.Color();
/** Times of day: sun direction and colour, sky, haze, overall brightness, and the grey of bad weather. */
export const TIMES = {
  day: {
    name: 'Day',
    sun: [0.55, 0.72, 0.35],
    sunC: '#fff1d8',
    sunI: 3.1,
    top: '#3f78b8',
    low: '#bcd3e2',
    haze: '#b9cddb',
    hemi: ['#c4dcf2', '#6e6a4e', 1.6],
    far: 1900,
    exposure: 0.92,
    cloud: 0.55,
    environment: 0.55,
    grey: '#8e9aa3',
  },
  dusk: {
    name: 'Dusk',
    sun: [0.86, 0.24, -0.3],
    sunC: '#ffab66',
    sunI: 3.0,
    top: '#34507f',
    low: '#f0a873',
    haze: '#cb9f86',
    hemi: ['#a3a8cc', '#7a6650', 1.6],
    far: 1700,
    exposure: 1.0,
    cloud: 0.6,
    environment: 0.42,
    grey: '#867d7c',
  },
  night: {
    name: 'Night',
    sun: [-0.4, 0.62, 0.45],
    sunC: '#9fb9ea',
    sunI: 0.6,
    top: '#0a1226',
    low: '#25344f',
    haze: '#141e30',
    hemi: ['#6d86bb', '#20242c', 0.42],
    far: 1100,
    exposure: 1.15,
    cloud: 0.4,
    environment: 0.05,
    grey: '#0d131d',
  },
};

/** The sky dome. The stage updates its uniforms as the day and the weather change. */
export function skyMesh(t) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(3600, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: C.clone().set(t.top) },
        low: { value: C.clone().set(t.low) },
        haze: { value: C.clone().set(t.haze) },
        sunC: { value: C.clone().set(t.sunC) },
        sun: { value: new THREE.Vector3(...t.sun).normalize() },
        amount: { value: t.cloud },
        night: { value: 0 },
        uTime,
        uGlow: AIR_UNIFORMS.uGlow,
        uDetail: { value: detailMap() },
      },
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, haze, sunC, sun, uGlow; uniform float amount, night, uTime; uniform sampler2D uDetail;
      void main() { vec3 n = normalize(d); float h = max(n.y, 0.); vec3 c = mix(low, top, pow(h, .55)); float s = max(dot(n, sun), 0.);
        c += sunC * (pow(s, 7.) * .22 + pow(s, 60.) * .35) * (1. - night * .75); c = mix(c, sunC * (night > .5 ? 1.2 : 6.), smoothstep(.99955, .9997, s));
        if (n.y > .01) { vec2 p = n.xz / (n.y + .18); float f = texture2D(uDetail, p * .07 + uTime * .0006).b * .62 + texture2D(uDetail, p * .19 + uTime * .001).g * .38, e = texture2D(uDetail, p * .07 + sun.xz * .02 + uTime * .0006).b;
          float k = smoothstep(1. - amount, 1.2 - amount * .8, f + .06) * smoothstep(.01, .16, n.y); c = mix(c, mix(low * .72, mix(low, sunC, .6) * 1.12, clamp(.55 + (f - e) * 5. + s * .2, 0., 1.)), k * .85);
          if (night > .5) { vec3 q = n * 150., i = floor(q); float r = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c += vec3(step(.994, r) * smoothstep(.2, .05, length(fract(q) - .5)) * smoothstep(.02, .2, n.y)) * (1. - k) * .8 * smoothstep(.5, 1., night); } }
        gl_FragColor = vec4(mix(haze + uGlow * pow(s, 8.), c, smoothstep(-.01, .13, n.y)), 1.); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
}
