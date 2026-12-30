// Close-up textures of the ground: grass, soil, forest floor, rock, snow and cracked clay. The graphics card makes them once, when the game
// loads, so nothing has to be downloaded. They repeat without a visible seam.
import * as THREE from 'three';

const SIZE = 1024;

/** Noise and shapes that repeat after `per` cells. */
const TOOLS = `
precision highp float;
varying vec2 vUv;
vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float noise(vec2 p, float per) {
  vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  return mix(mix(h2(mod(i, per)).x, h2(mod(i + vec2(1., 0.), per)).x, f.x), mix(h2(mod(i + vec2(0., 1.), per)).x, h2(mod(i + 1., per)).x, f.x), f.y);
}
float fbm(vec2 uv, float per) {
  float s = 0., a = .5;
  for (int i = 0; i < 6; i++) { s += a * noise(uv * per + float(i) * 7., per); per *= 2.; a *= .5; }
  return s;
}
/** Nearest cell: xy = way to its middle, z = its distance, w = how much further the next one is. id: random numbers of the cell. */
vec4 cells(vec2 p, float per, out vec2 id) {
  vec2 i = floor(p), f = p - i; vec4 best = vec4(0., 0., 9., 9.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), k = mod(i + o, per), way = f - o - h2(k); float d = length(way);
    if (d < best.z) { best = vec4(way, d, best.z); id = h2(k + 31.7); } else if (d < best.w) best.w = d;
  }
  best.w -= best.z;
  return best;
}
/** Thin blades or needles lying across each other. x = tone, y = height. */
vec2 strands(vec2 uv, float per, float layers, float len, float width) {
  vec2 p = uv * per, best = vec2(.12, 0.);
  for (float l = 0.; l < layers; l++) {
    vec2 q = p + l * vec2(.37, .61), i = floor(q), f = q - i;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y), k = mod(i + o, per) + l * 17.3, a = h2(k), b = h2(k + 5.1);
      vec2 dir = vec2(cos(b.x * 6.2832), sin(b.x * 6.2832)), way = f - o - a;
      float along = dot(way, dir) / (len * (.6 + b.y * .4)), side = dot(way, vec2(-dir.y, dir.x)) + along * along * .12 * (a.x - .5);
      float edge = width * (1. - abs(along) * .85);
      if (abs(along) < 1. && abs(side) < edge) {
        float high = (l + 1. + along * .8) / (layers + 1.) * (.75 + .25 * sqrt(max(0., 1. - side * side / (edge * edge))));
        if (high > best.y) best = vec2(clamp(.12 + high * .5 + (a.y - .4) * .5 + along * .1, 0., 1.), high);
      }
    }
  }
  return best;
}`;

/** Each gives x = tone (dark to light) and y = height, both from 0 to 1. */
const RECIPES = {
  grass: `vec2 s = strands(uv, 26., 9., .85, .05); return vec2(mix(s.x, fbm(uv, 5.), .25), s.y);`,
  litter: `vec2 a = strands(uv, 34., 7., .42, .035), id; vec4 c = cells(uv * 15., 15., id);
    float leaf = smoothstep(.3, .24, length(c.xy * mat2(cos(id.x * 6.), -sin(id.x * 6.), sin(id.x * 6.), cos(id.x * 6.)) * vec2(1., 1.9))) * step(.68, id.y);
    float base = fbm(uv, 7.); return mix(vec2(a.x * .8 + base * .2, a.y * .75), vec2(.3 + id.x * .4, .85 + base * .15), leaf);`,
  soil: `float base = fbm(uv, 6.), h = base * .5, tone = .18 + base * .5; vec2 id;
    vec4 c = cells(uv * 96. + base, 96., id); float r = .2 + id.x * .25, k = smoothstep(r, r * .55, c.z) * step(.45, id.y);
    h = mix(h, .4 + k * .25, k); tone = mix(tone, .3 + id.x * .4, k);
    c = cells(uv * 34. + base * .6, 34., id); r = .14 + id.x * .3; k = smoothstep(r, r * .6, c.z) * step(.6, id.y);
    h = mix(h, .55 + .45 * sqrt(max(0., 1. - c.z * c.z / (r * r))), k); tone = mix(tone, .45 + id.x * .45, k); return vec2(tone, h);`,
  rock: `vec2 bend = vec2(fbm(uv, 4.), fbm(uv + .37, 4.)) - .5, id; float rough = fbm(uv, 9.);
    vec4 big = cells(uv * 6. + bend * 1.6, 6., id); vec2 tilt = h2(id * 91.) - .5; float h = .45 + dot(big.xy, tilt) * 1.1 + (id.y - .5) * .28, crack = smoothstep(.0, .07, big.w), tone = id.x;
    vec4 mid = cells(uv * 17. + bend * 2.4, 17., id); tilt = h2(id * 57.) - .5; h += dot(mid.xy, tilt) * .42; crack = min(crack, .45 + .55 * smoothstep(.0, .06, mid.w));
    h = h * .8 + rough * .3; return vec2(clamp((.22 + tone * .22 + id.y * .16 + rough * .45) * (.35 + .65 * crack), 0., 1.), clamp(h * (.45 + .55 * crack), 0., 1.));`,
  snow: `vec2 bend = vec2(fbm(uv, 3.), fbm(uv + .43, 3.)) - .5; float wave = sin((uv.y * 11. + uv.x * 3. + bend.x * 2.6) * 6.2832) * .5 + .5, drift = fbm(uv + bend * .2, 5.);
    float ripple = pow(wave, 1.6) * smoothstep(.35, .65, drift), grain = noise(uv * 256., 256.) * .5 + noise(uv * 512. + 3., 512.) * .5, h = drift * .55 + ripple * .28 + grain * .1;
    return vec2(.35 + drift * .4 + ripple * .15 + smoothstep(.86, .97, grain) * .5, h);`,
  clay: `vec2 bend = vec2(fbm(uv, 8.), fbm(uv + .29, 8.)) - .5, id, fine; float rough = fbm(uv, 12.);
    vec4 plate = cells(uv * 13. + bend * 1.1, 13., id), small = cells(uv * 39. + bend * 2.2, 39., fine);
    float crack = smoothstep(.01, .09, plate.w), hair = smoothstep(0., .07, small.w), curl = smoothstep(.5, .05, plate.w) * .16;
    float h = (.5 + (id.x - .5) * .2 + curl + rough * .25) * crack * (.8 + .2 * hair);
    return vec2(clamp((.32 + id.y * .22 + rough * .4) * (.3 + .7 * crack) * (.82 + .18 * hair), 0., 1.), h);`,
};

/** How deep each one looks. */
const RELIEF = { grass: 2.2, litter: 1.8, soil: 2.6, rock: 5, snow: 1.6, clay: 3 };

let made = null;

/** Textures by name. Red = tone, green and blue = which way the surface leans, alpha = height. */
export function groundTextures(renderer) {
  if (made) {
    return made;
  }
  made = {};
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const shape = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  });
  const draw = (to, fragmentShader, uniforms = {}) => {
    quad.material = new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader,
    });
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
    quad.material.dispose();
  };
  renderer.setScissorTest(false);
  for (const [name, recipe] of Object.entries(RECIPES)) {
    const out = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: 8,
    });
    draw(
      shape,
      `${TOOLS}\nvec2 make(vec2 uv) { ${recipe} }\nvoid main() { gl_FragColor = vec4(make(vUv), 0., 1.); }`,
    );
    draw(
      out,
      `varying vec2 vUv; uniform sampler2D uShape; float h(vec2 o) { return texture2D(uShape, vUv + o / ${SIZE}.).g; }
      void main() { vec2 lean = vec2(h(vec2(-1., 0.)) - h(vec2(1., 0.)), h(vec2(0., -1.)) - h(vec2(0., 1.))) * ${RELIEF[name].toFixed(1)};
        gl_FragColor = vec4(texture2D(uShape, vUv).r, clamp(lean * .5 + .5, 0., 1.), h(vec2(0.))); }`,
      { uShape: { value: shape.texture } },
    );
    made[name] = out.texture;
  }
  renderer.setRenderTarget(null);
  shape.dispose();
  quad.geometry.dispose();
  return made;
}
