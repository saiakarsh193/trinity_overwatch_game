// Many small camera-facing puffs drawn in one go.
import * as THREE from 'three';
import { canvasTexture } from '../models/shapes.js';
import { rand } from './effects.js';

const C = new THREE.Color();
export const puffMap = () =>
  canvasTexture(128, 128, (g) => {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 7;
      const d = Math.sqrt(Math.random()) * 34;
      const r = 10 + Math.random() * 18;
      const x = 64 + Math.cos(a) * d;
      const y = 64 + Math.sin(a) * d;
      const k = 150 + Math.random() * 105;
      const w = g.createRadialGradient(x, y, 0, x, y, r);
      w.addColorStop(0, `rgba(${k},${k},${k},.34)`);
      w.addColorStop(1, `rgba(${k},${k},${k},0)`);
      g.fillStyle = w;
      g.fillRect(0, 0, 128, 128);
    }
  });

/** Camera-facing soft sprites in one draw call. */
export class Sprites {
  constructor(scene, count, additive, map, light) {
    this.n = count;
    this.items = Array.from({ length: count }, () => ({ life: 0 }));
    this.next = 0;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.r = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    for (const x of [this.a, this.b, this.r]) {
      x.setUsage(THREE.DynamicDrawUsage);
    }
    g.setAttribute('at', this.a);
    g.setAttribute('tint', this.b);
    g.setAttribute('spin', this.r);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        map: { value: map },
        light: { value: light },
        haze: { value: new THREE.Color() },
        far: { value: 2000 },
      },
      vertexShader:
        'attribute vec4 at, tint; attribute float spin; varying vec2 vUv; varying vec4 vT; varying float vD; void main() { vUv = uv; vT = tint; float c = cos(spin), s = sin(spin); vec4 p = viewMatrix * vec4(at.xyz, 1.); p.xy += vec2(position.x * c - position.y * s, position.x * s + position.y * c) * at.w; vD = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform sampler2D map; uniform vec3 light, haze; uniform float far; varying vec2 vUv; varying vec4 vT; varying float vD; void main() { vec4 t = texture2D(map, vUv); float f = clamp(vD / far, 0., 1.); ${additive ? 'gl_FragColor = vec4(vT.rgb * t.a * vT.a * 1.6 * (1. - f * .6), 1.);' : 'gl_FragColor = vec4(mix(vT.rgb * light * (.55 + t.r * .6), haze, f), t.a * vT.a * smoothstep(1., 5., vD));'}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 6 : 5;
    scene.add(this.mesh);
  }

  spawn(o) {
    const i = this.next;
    this.next = (i + 1) % this.n;
    C.set(o.color);
    this.items[i] = {
      drag: 1.5,
      grav: 0,
      grow: 0,
      alpha: 1,
      turn: rand(-0.6, 0.6),
      rot: rand(0, 7),
      floor: -99,
      ...o,
      max: o.life,
      cr: C.r,
      cg: C.g,
      cb: C.b,
    };
  }

  update(dt) {
    let n = 0;
    const { a, b, r } = this;
    for (const p of this.items) {
      if (p.life <= 0) {
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.grav * dt;
      p.x += p.vx * dt;
      p.y = Math.max(p.floor, p.y + p.vy * dt);
      p.z += p.vz * dt;
      p.size += p.grow * dt;
      p.grow *= Math.exp(-dt * 0.7);
      p.rot += p.turn * dt;
      const t = p.life / p.max;
      a.setXYZW(n, p.x, p.y, p.z, p.size);
      b.setXYZW(n, p.cr, p.cg, p.cb, p.alpha * Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 12 + 0.2));
      r.setX(n, p.rot);
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    for (const x of [a, b, r]) {
      x.clearUpdateRanges();
      x.addUpdateRange(0, n * x.itemSize);
      x.needsUpdate = true;
    }
  }
}
