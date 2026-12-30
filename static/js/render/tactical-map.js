// The tactical map picture: shaded relief, water, forest, contour lines, roads and buildings in muted colours.
import { canvas } from './noise-map.js';
import { clamp, lerp, smooth } from '../world/maths.js';
import { FN, HALF } from '../world/world.js';

const SIZE = 2048; // pixels, 1 m each
const CONTOUR = 10; // metres between contour lines

const LOW = [58, 68, 72];
const HIGH = [96, 104, 104];
const FOREST = [43, 60, 56];
const WATER = [22, 44, 58];
const DEEP = [15, 32, 44];
const SHORE = [96, 146, 168];

export function paintMap(w) {
  return canvas(SIZE, SIZE, (g) => {
    g.putImageData(relief(w), 0, 0);
    g.translate(HALF, HALF); // metres from here on
    g.lineJoin = g.lineCap = 'round';
    drawFields(g, w);
    drawLines(g, w);
    drawBuildings(g, w);
  });
}

function relief(w) {
  const d = new ImageData(SIZE, SIZE);
  const W = SIZE + 1;
  const H = new Float32Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      H[j * W + i] = w.heightAt(i - HALF, j - HALF);
    }
  }
  const color = [0, 0, 0];
  const cell = (HALF * 2) / FN;
  /** Forest cover, blended between grid cells so its edges are smooth. */
  const forest = (i, j) => {
    const x = clamp(i / cell - 0.5, 0, FN - 1.001);
    const z = clamp(j / cell - 0.5, 0, FN - 1.001);
    const a = Math.floor(x);
    const k = Math.floor(z) * FN + a;
    const { F } = w;
    return lerp(lerp(F[k], F[k + 1], x - a), lerp(F[k + FN], F[k + FN + 1], x - a), z % 1);
  };
  const mix = (to, t) => {
    for (let c = 0; c < 3; c++) {
      color[c] = lerp(color[c], to[c], t);
    }
  };
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const h = H[j * W + i];
      const dx = H[j * W + i + 1] - h;
      const dz = H[(j + 1) * W + i] - h;
      const steep = Math.hypot(dx, dz) + 1e-4;
      const [l, r] = [Math.max(0, i - 5), Math.min(SIZE, i + 5)];
      const [t, b] = [Math.max(0, j - 5), Math.min(SIZE, j + 5)];
      const tilt = (H[j * W + r] - H[j * W + l] + H[b * W + i] - H[t * W + i]) / 10;
      if (h < 0) {
        color.splice(0, 3, ...WATER);
        mix(DEEP, smooth(0, -5, h));
      } else {
        color.splice(0, 3, ...LOW);
        mix(HIGH, clamp(h / 95, 0, 1));
        mix(FOREST, smooth(0.15, 0.6, forest(i, j)));
        const light = clamp(tilt * -34, -15, 17);
        const height = Math.round(h / CONTOUR) * CONTOUR;
        const main = height % 50 === 0;
        const line = height > 0 ? clamp((main ? 1.1 : 0.8) - Math.abs(h - height) / steep, 0, 1) : 0;
        for (let c = 0; c < 3; c++) {
          color[c] += light + line * (main ? 34 : 17);
        }
      }
      mix(SHORE, clamp(1.4 - Math.abs(h) / steep, 0, 1) * 0.8);
      const k = (j * SIZE + i) * 4;
      d.data[k] = color[0];
      d.data[k + 1] = color[1];
      d.data[k + 2] = color[2];
      d.data[k + 3] = 255;
    }
  }
  return d;
}

function drawFields(g, w) {
  g.fillStyle = 'rgba(196,182,128,.2)';
  g.strokeStyle = 'rgba(214,202,152,.3)';
  g.lineWidth = 1.2;
  for (const f of w.farms.flatMap((farm) => farm.fields)) {
    g.save();
    g.translate(f.x, f.z);
    g.rotate(-f.yaw);
    g.beginPath();
    g.rect(-f.w / 2, -f.d / 2, f.w, f.d);
    g.fill();
    g.stroke();
    g.restore();
  }
}

function drawLines(g, w) {
  const stroke = (lines, color, width, dash = []) => {
    g.setLineDash(dash);
    g.strokeStyle = color;
    g.lineWidth = width;
    for (const line of lines) {
      g.beginPath();
      line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z));
      g.stroke();
    }
  };
  g.lineCap = 'butt';
  stroke(
    w.trenches.map((t) => t.line),
    'rgba(214,196,150,.75)',
    2.4,
    [2.5, 2],
  );
  stroke(w.tracks, 'rgba(12,17,20,.5)', 8);
  stroke(w.tracks, '#c9a468', 4.4);
  g.lineCap = 'round';
  stroke(w.roads, 'rgba(12,17,20,.7)', 9.5);
  stroke(w.roads, '#d3d8da', 5.4);
  g.strokeStyle = 'rgba(214,196,150,.55)';
  g.lineWidth = 1.6;
  for (const q of w.quarries) {
    for (const r of [q.r, q.r * 0.68, q.r * 0.4]) {
      g.beginPath();
      g.arc(q.x, q.z, r, 0, 7);
      g.stroke();
    }
  }
}

function drawBuildings(g, w) {
  g.strokeStyle = 'rgba(12,17,20,.8)';
  g.lineWidth = 1;
  for (const q of w.solids) {
    if (q.hw > 1.5) {
      g.save();
      g.translate(q.x, q.z);
      g.rotate(-(q.yaw || 0));
      g.fillStyle = '#a9b1b4';
      g.beginPath();
      g.rect(-q.hw, -q.hd, q.hw * 2, q.hd * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
  }
}
