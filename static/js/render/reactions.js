// Stage: one-off effects for things that happen in the match.
import * as THREE from 'three';

export const reactionMethods = {
  react(event) {
    const { fx, game: g } = this;
    const world = g.world;
    const shake = (p, k) => {
      for (const unit of g.units) {
        const d = Math.hypot(unit.x - p.x, unit.y - p.y, unit.z - p.z);
        const c = this.cams[unit.kind];
        c.shake = Math.min(1.2, c.shake + (k * 14) / (14 + d));
      }
    };
    if (event.type === 'fire') {
      const k = { mg: 0.35, auto: 0.45, flak: 0.45, cannon: 1.3, rocket: 1, arty: 1.8 }[event.kind];
      fx.muzzle(event.p, event.d, k);
      if (event.by.tank && event.kind === 'cannon') {
        this.cams[event.by.kind].shake += 0.35;
      }
    } else if (event.type === 'spark') {
      if (event.water) {
        fx.smoke(event.p.x, 0.3, event.p.z, 4, 1.5, '#dfe8ea', 1, 0.7, 0.5);
      } else {
        fx.sparks(event.p.x, event.p.y, event.p.z, event.hit ? 5 : 2, 7);
        if (!event.hit) {
          fx.smoke(event.p.x, event.p.y, event.p.z, 2, 1.4, '#9a8a6c', 0.9, 0.8, 0.45);
        }
      }
    } else if (event.type === 'blast') {
      fx.blast(event.p.x, event.p.y, event.p.z, event.r, '#6b5a42', event.air);
      shake(event.p, event.big ? 1.2 : 0.5);
      if (event.big && !event.air && world.groundAt(event.p.x, event.p.z) > 0) {
        this.scorch(event.p);
      }
    } else if (event.type === 'kill') {
      this.wreck(event.e);
    } else if (event.type === 'tree') {
      this.land.fell(event.t, event.dir);
      fx.smoke(event.t.x, event.t.y + 0.6, event.t.z, 4, 1.8, '#9a8a6c', 1, 0.9, 0.4);
    } else if (event.type === 'launch' || event.type === 'samLaunch') {
      fx.smoke(event.p.x, event.p.y, event.p.z, 16, 6, '#d6d2c8', 2.6, 2.6, 0.6);
      fx.flash(event.p.x, event.p.y, event.p.z, 900);
      if (event.u) {
        this.cams[event.u.kind].shake += 0.25;
      }
    } else if (event.type === 'flare') {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 7;
        fx.fire.spawn({
          x: event.u.x,
          y: event.u.y - 1,
          z: event.u.z,
          vx: event.u.vx * 0.5 + Math.cos(a) * 15,
          vy: -3 + Math.random() * 7,
          vz: event.u.vz * 0.5 + Math.sin(a) * 15,
          grav: 6,
          drag: 0.7,
          life: 1.6 + Math.random(),
          size: 1.5,
          color: '#fff0c8',
        });
      }
    } else if (event.type === 'incoming') {
      fx.warn(event.s.x, event.s.y, event.s.z, event.s.r, '#ff5a3a', event.s.t);
    } else if (event.type === 'intercept') {
      fx.blast(event.p.x, event.p.y, event.p.z, 4, '#666', true);
      fx.ring(event.e.x, event.e.y + 6, event.e.z, 6, 20, '#ffb060', 0.5);
    } else if (event.type === 'down') {
      fx.blast(event.u.x, event.u.y, event.u.z, 7);
      this.cams[event.u.kind].shake = 1.2;
    } else if (event.type === 'crash') {
      fx.blast(event.u.x, event.u.y, event.u.z, 9);
      shake(event.u, 1);
    } else if (event.type === 'thud') {
      fx.smoke(event.u.x, event.u.y, event.u.z, 14, 9, '#a4906c', 3, 1.8, 0.5);
      this.cams[event.u.kind].shake = 0.7;
    } else if (event.type === 'hurt') {
      this.cams[event.u.kind].shake = Math.min(1.1, this.cams[event.u.kind].shake + event.dmg / 160);
    } else if (event.type === 'found') {
      fx.ring(event.find.x, event.find.y, event.find.z, 4, 34, '#c9a6ff', 1.2);
    } else if (event.type === 'lightning') {
      this.drawBolt(event.p);
      if (event.hit) {
        fx.sparks(event.p.x, event.p.y, event.p.z, 12, 12);
        shake(event.p, 1);
      }
    } else if (event.type === 'zone') {
      fx.ring(
        event.p.x,
        event.p.y,
        event.p.z,
        6,
        58,
        { rising: '#7dff8a', lost: '#ff5a4a' }[event.state] || '#ffb04a',
        1.3,
      );
    } else if (event.type === 'supply') {
      fx.ring(event.u.x, event.u.y, event.u.z, 2, 14, '#9fe0ff', 0.7);
    }
  },

  scorch(p) {
    if (!this.marks) {
      this.marks = [];
      this.burn = new THREE.MeshBasicMaterial({
        color: '#0c0a08',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        map: this.fx.puff.mesh.material.uniforms.map.value,
      });
    }
    const g = new THREE.PlaneGeometry(13, 13, 6, 6).rotateX(-Math.PI / 2);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      a.setY(i, this.game.world.groundAt(p.x + a.getX(i), p.z + a.getZ(i)) + 0.14);
    }
    const m = new THREE.Mesh(g, this.burn);
    m.position.set(p.x, 0, p.z);
    this.scene.add(m);
    this.marks.push(m);
    if (this.marks.length > 60) {
      const o = this.marks.shift();
      this.scene.remove(o);
      o.geometry.dispose();
    }
  },

  wreck(enemy) {
    const model = this.model(enemy);
    const k = enemy.spec.boss ? 4 : enemy.spec.ram ? 0.4 : 1;
    this.fx.blast(enemy.x, enemy.y + enemy.h, enemy.z, 7 * k, '#3a352e', !!enemy.spec.air);
    this.fx.burst(
      enemy.x,
      enemy.y + enemy.h,
      enemy.z,
      ['#1d1c1a', '#4a3a2a', '#2b2a28'],
      Math.round(26 * k),
      15,
      1.6 * k,
    );
    this.models.delete(enemy);
    if (enemy.spec.ram) {
      this.scene.remove(model.root);
      return;
    }
    for (const [n, x] of Object.entries(model.mats)) {
      if (x.color) {
        x.color.set(n === 'metal' ? '#3a3633' : '#1d1b19');
      }
      if (x.emissive) {
        x.emissive.set(0);
      }
      if ('metalness' in x) {
        x.roughness = 1;
        x.metalness = 0.1;
      }
    }
    const pop = !enemy.spec.air && model.turret && !enemy.spec.boss && Math.random() < 0.55;
    this.wrecks.push({
      m: model,
      e: enemy,
      t: 0,
      vy: 0,
      life: enemy.spec.boss ? 999 : 90,
      pop: pop
        ? {
            x: (Math.random() - 0.5) * 7,
            y: 13 + Math.random() * 7,
            z: (Math.random() - 0.5) * 7,
            r: (Math.random() - 0.5) * 7,
          }
        : null,
      vx: enemy.vx,
      vz: enemy.vz,
      k,
    });
  },
};
