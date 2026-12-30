// HUD: markers that point at places in the world.
import * as THREE from 'three';
import { clamp } from '../world/maths.js';

const v = new THREE.Vector3();

/** Size of the icons over the battlefield. Everything else in pin() follows it. */
const ICON = 0.72;
const LABEL = 1.75;

export const markerMethods = {
  project(cam, p, width, height) {
    v.set(p.x, p.y, p.z).project(cam);
    const back = v.z > 1;
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (0.5 - v.y * 0.5) * height,
      on: !back && Math.abs(v.x) < 1 && Math.abs(v.y) < 1,
      back,
      nx: back ? -v.x : v.x,
      ny: back ? -v.y : v.y,
    };
  },

  /** Marker that slides along the edge of the pane when its target is out of view. */
  pin(cam, p, width, height, unit, color, label, shape, above) {
    const screen = this.project(cam, p, width, height);
    const { ctx } = this;
    const em = this.em;
    let { x, y } = screen;
    if (!screen.on) {
      let nx = screen.nx;
      let ny = -screen.ny;
      if (screen.back && Math.abs(ny) < 0.4) {
        ny = 0.9;
      }
      const k = 1 / Math.max(Math.abs(nx) / 0.9, Math.abs(ny) / 0.72, 0.001);
      x = width / 2 + (nx * k * width) / 2;
      y = height * 0.46 + ((ny * k * height) / 2) * 0.98;
    }
    y = clamp(y, em * 7, height - em * 27);
    x = clamp(x, em * 5, width - em * 5);
    if (!screen.on) {
      while (this.usedSpots.some((q) => Math.abs(q[0] - x) < em * 10 && Math.abs(q[1] - y) < em * 5)) {
        y -= em * 5.1;
      }
    }
    this.usedSpots.push([x, y]);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(ICON, ICON);
    this.ink(color, 2.2, () => shape(0, 0));
    ctx.restore();
    if (!screen.on) {
      const a = Math.atan2(y - height / 2, x - width / 2);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * em * 3, y + Math.sin(a) * em * 3);
      ctx.lineTo(x + Math.cos(a + 0.45) * em * 2.2, y + Math.sin(a + 0.45) * em * 2.2);
      ctx.lineTo(x + Math.cos(a - 0.45) * em * 2.2, y + Math.sin(a - 0.45) * em * 2.2);
      ctx.fill();
    }
    const edge = x < width * 0.16 ? 'left' : x > width * 0.84 ? 'right' : 'center';
    const lx = edge === 'left' ? em * 2 : edge === 'right' ? width - em * 2 : x;
    const ly = y + em * (above && screen.on ? -2.8 : 3.1);
    if (label && this.claimLabelSpace(label, lx, ly, em * LABEL, edge)) {
      this.text(label, lx, ly, em * LABEL, color, edge);
    }
    return screen;
  },
};
