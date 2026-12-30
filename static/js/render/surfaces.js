// Wear and texture for models that have no pictures of their own: dirt, scratches and an uneven sheen.
import { detailMap } from './noise-map.js';

/** Use as a material's onBeforeCompile. The pattern sticks to the model, whatever its shape. */
export function worn(s) {
  s.uniforms.uDetail = { value: detailMap() };
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vFace;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = normal;');
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vAt; varying vec3 vFace; uniform sampler2D uDetail; vec3 dirt; float scuff;
      vec3 wrapped(vec3 p, vec3 w) { return texture2D(uDetail, p.zy).rgb * w.x + texture2D(uDetail, p.xz).rgb * w.y + texture2D(uDetail, p.xy).rgb * w.z; }`,
    )
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 side = abs(vFace); side /= side.x + side.y + side.z + .001;
      dirt = wrapped(vAt * vec3(.11, .06, .11), side);
      vec3 close = wrapped(vAt * .43, side);
      float nearby = 1. - smoothstep(20., 90., length(vViewPosition));
      scuff = smoothstep(.62, .8, close.r * .6 + close.g * .4) * nearby;
      diffuseColor.rgb *= (.74 + dirt.g * .48) * mix(1., .82 + close.r * .36, nearby);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + .008, scuff * .3);`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (dirt.b - .5) * .5 - scuff * .16, .05, 1.);',
    );
}
