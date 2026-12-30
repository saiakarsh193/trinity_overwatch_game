// What is painted on top of the bare ground: roads, tracks, fields, yards, trenches and pits.
import { canvas } from './noise-map.js';
import { rng } from '../world/maths.js';
import { HALF } from '../world/world.js';

/** Everything here is drawn in units of 2 m, whatever the size of the canvas. */
const at = (v) => (v + HALF) / 2;

const CROPS = {
  wheat: ['#a3905c', '#857143', 0.8],
  plough: ['#6a513a', '#4f3a28', 1.1],
  hay: ['#8f9152', '#7b7d44', 1.6],
};

const follow = (g, line) => {
  g.beginPath();
  line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p.x), at(p.z)));
};

/** Soft round stain. stops: [[share of the radius, colour]]. */
function stain(g, x, z, r, stops) {
  const grd = g.createRadialGradient(at(x), at(z), 0, at(x), at(z), r / 2);
  stops.forEach(([share, color]) => grd.addColorStop(share, color));
  g.fillStyle = grd;
  g.beginPath();
  g.arc(at(x), at(z), r / 2, 0, 7);
  g.fill();
}

/** One field with furrows. w and d in metres. */
function field(g, { x, z, w, d, yaw, crop }, strength = 0.88) {
  const [base, furrow, step] = CROPS[crop];
  const W = w / 2;
  const D = d / 2;
  g.save();
  g.translate(at(x), at(z));
  g.rotate(-yaw);
  g.globalAlpha = strength;
  g.fillStyle = base;
  g.beginPath();
  g.roundRect(-W / 2, -D / 2, W, D, 0.8);
  g.fill();
  g.clip();
  g.globalAlpha = strength * 0.7;
  g.strokeStyle = furrow;
  g.lineWidth = step * 0.4;
  for (let q = -W / 2; q < W / 2; q += step) {
    g.beginPath();
    g.moveTo(q, -D / 2);
    g.lineTo(q, D / 2);
    g.stroke();
  }
  g.restore();
}

function villageFields(g, w) {
  const rnd = rng(w.seed + 5);
  for (const v of w.villages) {
    for (let i = 0; i < 7; i++) {
      const a = rnd() * 6.28;
      const r = 62 + rnd() * 50;
      const x = v.x + Math.cos(a) * r;
      const z = v.z + Math.sin(a) * r;
      const yaw = v.yaw + (rnd() > 0.5 ? 1.57 : 0);
      const size = [28 + rnd() * 18, 18 + rnd() * 14];
      const crop = Object.keys(CROPS)[Math.floor(rnd() * 3)];
      if (w.slopeAt(x, z) < 0.3 && w.forestAt(x, z) < 0.3 && w.heightAt(x, z) > 2.5) {
        field(g, { x, z, w: size[0], d: size[1], yaw, crop }, 0.62);
      }
    }
  }
}

/** Two wheel ruts with grass between them. */
function tracks(g, w) {
  for (const [width, style] of [
    [3.4, 'rgba(116,97,70,.45)'],
    [2.1, '#7a6448'],
    [1.7, '#5f4c36'],
    [0.75, '#80704e'],
  ]) {
    g.lineWidth = width;
    g.strokeStyle = style;
    for (const line of w.tracks) {
      follow(g, line);
      g.stroke();
    }
  }
}

function sites(g, w) {
  for (const q of w.sites) {
    const town = q.type === 'village';
    stain(g, q.x, q.z, q.r * 1.15, [
      [0.17, `rgba(126,128,122,${town ? 0.6 : 0.9})`],
      [0.75, 'rgba(122,122,112,.6)'],
      [1, 'rgba(112,112,98,0)'],
    ]);
    if (!town) {
      const k = q.r * 0.31;
      g.save();
      g.translate(at(q.x), at(q.z));
      g.rotate(-(q.yaw || 0));
      g.fillStyle = 'rgba(74,79,83,.82)'; // paved apron
      g.beginPath();
      g.roundRect(-k, -k, k * 2, k * 2, 2);
      g.fill();
      g.restore();
    }
  }
}

/** Asphalt with gravel shoulders, white edge lines and a dashed centre line. */
function roads(g, w) {
  for (const [width, style, dash] of [
    [6.4, 'rgba(118,112,98,.55)'],
    [4.9, '#77746a'],
    [4.2, '#4c5155'],
    [3.7, '#b9bcb8'],
    [3.44, '#4c5155'],
    [0.16, '#c9cbc4', [1.6, 3]],
  ]) {
    g.setLineDash(dash || []);
    g.lineCap = dash ? 'butt' : 'round';
    g.lineWidth = width;
    g.strokeStyle = style;
    for (const road of w.roads) {
      follow(g, road);
      g.stroke();
    }
  }
  g.setLineDash([]);
  g.lineCap = 'round';
}

function diggings(g, w) {
  for (const { line } of w.trenches) {
    for (const [width, style] of [
      [7, 'rgba(122,101,73,.45)'],
      [5, 'rgba(116,94,66,.8)'],
      [2.4, '#54422e'],
    ]) {
      follow(g, line);
      g.lineWidth = width;
      g.strokeStyle = style;
      g.stroke();
    }
  }
  for (const q of w.quarries) {
    stain(g, q.x, q.z, q.r * 1.25, [
      [0, 'rgba(150,138,114,.95)'],
      [0.35, 'rgba(140,127,103,.95)'],
      [0.8, 'rgba(124,109,84,.85)'],
      [1, 'rgba(112,98,74,0)'],
    ]);
  }
  for (const p of w.wrecks) {
    stain(g, p.x, p.z, 7, [
      [0, 'rgba(28,25,22,.85)'],
      [0.6, 'rgba(40,35,30,.5)'],
      [1, 'rgba(40,35,30,0)'],
    ]);
  }
  for (const p of [...w.ruins, ...w.masts, ...w.turbines]) {
    stain(g, p.x, p.z, 14, [
      [0, 'rgba(118,108,90,.8)'],
      [1, 'rgba(112,102,84,0)'],
    ]);
  }
}

/** Painted last, because some of them are on a road. */
function craters(g, w) {
  for (const c of w.craters) {
    stain(g, c.x, c.z, c.r * 1.7, [
      [0, 'rgba(52,44,35,.95)'],
      [0.45, 'rgba(74,60,44,.9)'],
      [0.65, 'rgba(110,92,68,.75)'],
      [1, 'rgba(96,82,60,0)'],
    ]);
  }
}

/** Trees and buildings keep light off the ground around them. */
function shade(g, w) {
  const blot = canvas(32, 32, (q) => {
    const grd = q.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(14,18,10,.5)');
    grd.addColorStop(0.45, 'rgba(14,18,10,.3)');
    grd.addColorStop(1, 'rgba(14,18,10,0)');
    q.fillStyle = grd;
    q.fillRect(0, 0, 32, 32);
  });
  for (const t of w.trees) {
    const r = (t.kind === 'oak' ? 2.3 : 2) * t.s;
    g.drawImage(blot, at(t.x) - r, at(t.z) - r, r * 2, r * 2);
  }
  g.lineJoin = 'round';
  g.fillStyle = g.strokeStyle = 'rgba(12,13,14,.11)';
  for (const s of w.solids) {
    g.save();
    g.translate(at(s.x), at(s.z));
    g.rotate(-(s.yaw || 0));
    for (const wide of [0.4, 0.9, 1.5, 2.1]) {
      g.lineWidth = wide;
      g.strokeRect(-s.hw / 2, -s.hd / 2, s.hw, s.hd);
    }
    g.restore();
  }
}

export function paintDetails(g, w) {
  g.lineJoin = g.lineCap = 'round';
  villageFields(g, w);
  for (const farm of w.farms) {
    stain(g, farm.x, farm.z, 34, [
      [0, 'rgba(126,108,80,.95)'],
      [0.6, 'rgba(120,103,76,.8)'],
      [1, 'rgba(112,98,72,0)'],
    ]);
    farm.fields.forEach((f) => field(g, f));
  }
  diggings(g, w);
  tracks(g, w);
  sites(g, w);
  roads(g, w);
  craters(g, w);
  shade(g, w);
}
