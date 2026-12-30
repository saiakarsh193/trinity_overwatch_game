// Rivers and lakes: ripples, clear shallows, dark depths and foam along the shore.
import * as THREE from 'three';
import { canvas, detailMap } from './noise-map.js';
import { HEIGHT_GLSL, uTime, uWind } from './plants.js';
import { Noise } from '../world/noise.js';

let ripples = null;

function rippleMap() {
  if (ripples) {
    return ripples;
  }
  const n = new Noise(21);
  const s = 256;
  const c = canvas(s, s, (g) => {
    const d = g.createImageData(s, s);
    const h = (x, y) => n.fbm((x / s) * 8, (y / s) * 8, 4, 8);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const a = h(x, y);
        const k = (y * s + x) * 4;
        d.data[k] = 128 + (a - h(x + 1, y)) * 900;
        d.data[k + 1] = 128 + (a - h(x, y + 1)) * 900;
        d.data[k + 2] = 245;
        d.data[k + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);
  });
  return (ripples = Object.assign(new THREE.CanvasTexture(c), {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }));
}

/** H: the height map of the ground, for the depth of the water. */
export function waterMaterial(H) {
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    envMapIntensity: 1.7,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uH: { value: H },
      uRipple: { value: rippleMap() },
      uDetail: { value: detailMap() },
      uTime,
      uWind,
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vW; uniform sampler2D uRipple, uDetail; uniform float uTime, uWind; float foam;
        ${HEIGHT_GLSL}`,
      )
      .replace(
        '#include <map_fragment>',
        `float depth = max(0., -hgt(vW)), murk = 1. - exp(-depth * .55);
        float torn = texture2D(uDetail, vW * .09 + uTime * .006).g * .6 + texture2D(uDetail, vW * .23 - uTime * .009).r * .4;
        float lap = .16 + .1 * sin(uTime * .9 + vW.x * .13 + vW.y * .09);
        foam = smoothstep(lap + .2, lap - .1, depth + (torn - .5) * .75) * smoothstep(.38, .62, torn + .08);
        diffuseColor.rgb = mix(mix(vec3(.12, .155, .115), vec3(.012, .042, .05), murk), vec3(.62, .66, .64), foam);
        diffuseColor.a = max(mix(.3, .95, 1. - exp(-depth * 1.1)), foam * .8);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .8, foam);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 wave = texture2D(uRipple, vW / 13. + uTime * vec2(.011, .017)).xy + texture2D(uRipple, vW.yx / 31. - uTime * vec2(.006, .009)).xy - 1.;
        wave *= (.16 + .1 * uWind) / (1. + length(vViewPosition) * .004);
        normal = normalize((viewMatrix * vec4(wave.x, 1., wave.y, 0.)).xyz);`,
      );
  };
  return m;
}
