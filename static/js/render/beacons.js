// Stage: light columns over bases and glowing sector borders.
import * as THREE from 'three';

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
    const geo = new THREE.CylinderGeometry(3, 5, 300, 20, 1, true).translate(0, 150, 0);
    return [
      { home: true, site: g.world.hq },
      ...g.units.map((unit) => ({ unit, site: unit })),
      ...g.tasks,
    ].map((t) => {
      if (t.area) {
        this.fence(t, map);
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

  /** A low band of light along a sector's border, red until the sector is taken. */
  fence(t, map) {
    const world = this.game.world;
    const pos = [];
    const uv = [];
    const idx = [];
    const c = t.area.outline;
    c.forEach((a, i) => {
      const b = c[(i + 1) % c.length];
      if (a[2]) {
        return; // no fence along the edge of the map
      }
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.ceil(l / 10));
      for (let k = 0; k <= n; k++) {
        let x = a[0] + ((b[0] - a[0]) * k) / n;
        let z = a[1] + ((b[1] - a[1]) * k) / n;
        const d = Math.hypot(t.site.x - x, t.site.z - z);
        x += ((t.site.x - x) / d) * 2;
        z += ((t.site.z - z) / d) * 2;
        const y = Math.max(0, world.groundAt(x, z));
        const q = pos.length / 3;
        pos.push(x, y - 0.5, z, x, y + 4, z);
        uv.push(0, 1, 0, 0);
        if (k) {
          idx.push(q - 2, q - 1, q, q, q - 1, q + 1);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        map: (this.fade ||= Object.assign(map.clone(), { flipY: false })),
        color: '#ff5a3a',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    m.frustumCulled = false;
    t.fence = m;
    this.scene.add(m);
  },
};
