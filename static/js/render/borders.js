// The borders on the ground: a painted line that stays readable from far away, with a low curtain of light over it.
import * as THREE from 'three';

/** Metres between two points of a border, so that it follows the ground. */
const STEP = 5;

const vertexShader = `
attribute vec3 side; // xz: across the line. y: height above the ground, as a share of the curtain
uniform float height;
varying vec3 vPart; // x: across the line, y: height, z: distance to the camera
void main() {
  vec3 p = position;
  float far = distance(cameraPosition, p);
  p.xz += side.xz * max(.8, far * .0021); // never thinner than about two pixels
  p.y += side.y * height;
  vPart = vec3(uv.x, side.y, far);
  vec4 view = viewMatrix * vec4(p, 1.);
  view.xyz *= 1. - min(.02, 2. / far); // a little nearer, or bumps in the ground would cut the line
  gl_Position = projectionMatrix * view;
}`;

const fragmentShader = `
uniform vec3 color;
uniform float opacity, glow;
varying vec3 vPart;
void main() {
  float faint = opacity * mix(1., .6, smoothstep(500., 1600., vPart.z));
  if (vPart.x > 1.5) { // the curtain, thinner close by so it never blocks the view
    float fade = 1. - vPart.y;
    gl_FragColor = vec4(color, glow * faint * fade * fade * smoothstep(4., 45., vPart.z));
  } else { // the line, with dark edges that stand out on snow and red soil
    float edge = smoothstep(.5, .62, abs(vPart.x));
    gl_FragColor = vec4(mix(color, vec3(.01), edge), faint * mix(.95, .5, edge));
  }
  #include <colorspace_fragment>
}`;

/** The mesh for one border. sides: [from, to] pairs of [x, z]. The line lies 2 m towards `centre`. */
export function buildBorder(world, sides, centre, { color, height, glow }) {
  const pos = [];
  const side = [];
  const uv = [];
  const idx = [];
  for (const [a, b] of sides) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const across = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
    const n = Math.max(1, Math.ceil(length / STEP));
    for (let k = 0; k <= n; k++) {
      let x = a[0] + ((b[0] - a[0]) * k) / n;
      let z = a[1] + ((b[1] - a[1]) * k) / n;
      const d = Math.hypot(centre.x - x, centre.z - z);
      x += ((centre.x - x) / d) * 2;
      z += ((centre.z - z) / d) * 2;
      const y = Math.max(0, world.groundAt(x, z)) + 0.25;
      const q = pos.length / 3;
      pos.push(x, y, z, x, y, z, x, y, z, x, y, z);
      side.push(-across[0], 0, -across[1], across[0], 0, across[1], 0, 0, 0, 0, 1, 0);
      uv.push(-1, 0, 1, 0, 2, 0, 2, 0); // 2 marks the curtain
      if (k) {
        for (const i of [q, q + 2]) {
          idx.push(i - 4, i - 3, i, i, i - 3, i + 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(side, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      color: { value: new THREE.Color(color) },
      opacity: { value: 1 },
      height: { value: height },
      glow: { value: glow },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
