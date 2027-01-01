// Stage: light columns over bases and glowing borders around the sectors and the map.
import * as THREE from 'three';
import { RIM } from '../world/world.js';
import { buildBorder } from './borders.js';

export const beaconMethods = {
  /** A tall column of light over the home base and every enemy base, so they can be found from anywhere. */
  raise(g) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    const x = c.getContext('2d');
    const f = x.createLinearGradient(0, 0, 0, 128);
    f.addColorStop(0, 'rgba(255,255,255,0)');
    f.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = f;
    x.fillRect(0, 0, 4, 128);
    const map = new THREE.CanvasTexture(c);
    this.border = this.mapEdge();
    const geo = new THREE.CylinderGeometry(1.6, 2.4, 300, 20, 1, true).translate(0, 150, 0);
    return [
      { home: true, site: g.world.hq },
      ...g.units.map((unit) => ({ unit, site: unit })),
      ...g.tasks,
    ].map((t) => {
      if (t.area) {
        this.fence(t);
      }
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map,
          color: t.home ? '#5cb0ff' : t.unit ? '#ffb04a' : '#ff4a2a',
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
      );
      m.position.set(t.site.x, Math.max(0, g.world.heightAt(t.site.x, t.site.z)) - 2, t.site.z);
      this.scene.add(m);
      return { m, t };
    });
  },

  /** A sector's border, red until the sector is taken. */
  fence(t) {
    const sides = t.area.outline.map((a, i, all) => [a, all[(i + 1) % all.length]]).filter(([a]) => !a[2]);
    t.fence = buildBorder(this.game.world, sides, t.site, { color: '#ff3a1c', height: 9, glow: 0.32 }); // none along the edge of the map
    this.scene.add(t.fence);
  },

  /** The edge of the battlefield: a white border that vehicles cannot cross. */
  mapEdge() {
    const e = RIM + 5;
    const corners = [
      [-e, -e],
      [e, -e],
      [e, e],
      [-e, e],
    ];
    const sides = corners.map((a, i) => [a, corners[(i + 1) % 4]]);
    const border = buildBorder(
      this.game.world,
      sides,
      { x: 0, z: 0 },
      { color: '#ffffff', height: 7, glow: 0.4 },
    );
    this.scene.add(border);
    return border;
  },
};
