// The air: distance haze, mist that lies in the valleys, and a glow towards the sun. It replaces the plain fog in every
// material of the library at once, so the ground, trees, buildings and vehicles all fade into the same sky.
import * as THREE from 'three';

/**
 * Shared by all materials. The library copies vectors and numbers for each material but passes other objects on as they
 * are, so these have to stay plain objects.
 */
export const air = {
  haze: { x: 1, y: 1, z: 1 }, // colour
  sun: { x: 0, y: 1, z: 0 }, // direction to the sun or moon
  glow: { x: 0, y: 0, z: 0 }, // colour added when looking towards it
  mist: { x: 0, y: 0, z: 0 }, // x: how thick the low mist is, per metre
};

export const setColor = (to, color, k = 1) =>
  Object.assign(to, { x: color.r * k, y: color.g * k, z: color.b * k });

/** Mist thins out by this share for every metre of height. */
const THINNING = '.028';

export const AIR_UNIFORMS = {
  uHaze: { value: air.haze },
  uSun: { value: air.sun },
  uGlow: { value: air.glow },
  uMist: { value: air.mist },
};

const { ShaderChunk, ShaderLib } = THREE;

/**
 * The film look: deeper shadows, warm light against cool shade, a little more colour. It runs as part of the normal
 * tone mapping, so it costs almost nothing.
 */
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  /vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{\s*return color;\s*\}/,
  `vec3 CustomToneMapping(vec3 color) {
    vec3 c = ACESFilmicToneMapping(color);
    float light = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(light), c, .98);
    c *= mix(vec3(.97, 1., 1.05), vec3(1.03, 1., .95), smoothstep(.02, .55, light));
    vec3 s = sqrt(max(c, 0.)); // in display brightness
    s = mix(s, s * s * (3. - 2. * s), .16);
    return clamp(s * s, 0., 1.);
  }`,
);

ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAir;\n#endif';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvAir = mvPosition.xyz * mat3(viewMatrix);\n#endif';
ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
uniform float fogNear, fogFar;
uniform vec3 uHaze, uSun, uGlow, uMist;
varying vec3 vAir;
vec3 throughAir(vec3 c) {
  float far = length(vAir);
  vec3 way = vAir / max(far, .001);
  float rise = vAir.y * ${THINNING};
  float along = abs(rise) < .001 ? 1. : (1. - exp(-rise)) / rise;
  float mist = uMist.x * far * exp(-max(cameraPosition.y, 0.) * ${THINNING}) * along;
  float clear = (1. - smoothstep(fogNear, fogFar, far)) * exp(-mist);
  return mix(uHaze + uGlow * pow(max(dot(way, uSun), 0.), 8.), c, clear);
}
#endif`;
ShaderChunk.fog_fragment = '';
// before tone mapping, so that haze and sky go through the same conversion
ShaderChunk.opaque_fragment += '\n#ifdef USE_FOG\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb);\n#endif';

for (const { uniforms } of Object.values(ShaderLib)) {
  if (uniforms?.fogColor) {
    Object.assign(uniforms, AIR_UNIFORMS);
  }
}
