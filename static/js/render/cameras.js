// Stage: each player's camera, and drawing one view.
import * as THREE from 'three';
import { air, setColor } from './atmosphere.js';
import { uClear } from './plants.js';
import { clamp } from '../world/maths.js';

const color = new THREE.Color();
const vecA = new THREE.Vector3();
const vecB = new THREE.Vector3();
const vecC = new THREE.Vector3();
/** Light over home and captured bases. */
const OURS = '#5cb0ff';

export const cameraMethods = {
  /** Place one player's camera. Returns the camera for the HUD to project with. */
  aim(kind, aspect, dt) {
    const game = this.game;
    const unit = game.viewpoint(game[kind]);
    const camera = this.cams[kind];
    const { eye: p, dir: d } = game.view(unit);
    const want = unit.zoom ? (kind === 'hawk' ? 13 : 17) : (aspect > 1.3 ? 58 : 68) + (unit.rush || 0) * 7;
    if (camera.was !== unit.zoom) {
      camera.was = unit.zoom;
      camera.fov = unit.zoom ? want * 1.8 : want;
    }
    camera.fov += (want - camera.fov) * Math.min(1, dt * 12);
    camera.aspect = aspect;
    camera.near = unit.zoom ? 0.9 : 0.4;
    camera.updateProjectionMatrix();
    const k = camera.shake * camera.shake * (unit.zoom ? 0.02 : 0.25);
    const r = () => (Math.random() - 0.5) * k;
    camera.position.set(p.x + r(), p.y + r(), p.z + r());
    camera.lookAt(p.x + d.x * 100 + r() * 14, p.y + d.y * 100 + r() * 14, p.z + d.z * 100);
    if (unit.kind === 'hawk' && !unit.zoom && unit.hp > 0) {
      camera.rotateZ(-unit.roll * 0.14);
    }
    camera.updateMatrixWorld();
    return camera;
  },

  draw(kind, rect) {
    const { renderer: R, scene, daylight: T } = this;
    const camera = this.cams[kind];
    const player = this.game[kind];
    const unit = player && this.game.viewpoint(player);
    const hot = !!unit?.thermal && unit.hp > 0;
    this.aimShadows(kind, unit, camera);
    const zoom = 58 / camera.fov;
    const low = camera.position.y - this.game.world.heightAt(camera.position.x, camera.position.z) < 45;
    this.land.view(camera, zoom, low && !unit?.zoom);
    for (const [q, model] of this.models) {
      if (q.foe && !q.spec.boss) {
        model.root.visible = Math.hypot(q.x - camera.position.x, q.z - camera.position.z) < 620 * zoom;
      }
    } // a few pixels at most beyond that
    const own = unit && this.models.get(unit);
    if (own && unit.zoom) {
      own.root.visible = false;
    }
    uClear.value = !unit ? 2 : unit.zoom ? 7 : kind === 'hawk' ? 22 : 17;
    this.showBeacons(unit, camera, hot);
    const beam = this.beam.visible;
    if (unit?.zoom && kind === 'hawk') {
      this.beam.visible = false;
    }
    const rope = this.rope.visible;
    if (unit?.zoom && kind === 'hawk') {
      this.rope.visible = false;
    }
    R.toneMappingExposure = T.exposure * (hot ? 0.42 : 1);
    if (hot) {
      this.thermalOn();
    }
    this.thinFog(!!unit?.zoom);
    this.placeRain(camera, hot || !!unit?.zoom);
    R.setViewport(rect.x, rect.y, rect.w, rect.h);
    R.setScissor(rect.x, rect.y, rect.w, rect.h);
    R.setScissorTest(true);
    R.render(scene, camera);
    if (hot) {
      this.normalView();
    }
    if (own) {
      own.root.visible = true;
    }
    this.beam.visible = beam;
    this.rope.visible = rope;
  },

  /** Direction to the sun or moon, never so low that shadows stretch for ever. */
  lightFrom() {
    const { sun } = this.daylight;
    return vecC.set(sun.x, Math.max(0.12, sun.y), sun.z).normalize();
  },

  /** Shadows only cover the ground this player is looking at. */
  aimShadows(kind, unit, camera) {
    const sun = this.sun;
    camera.getWorldDirection(vecB);
    const reach = unit?.zoom ? clamp(unit.range, 30, 1200) : 34;
    const half = unit?.zoom ? 55 : 75;
    vecA.copy(camera.position).addScaledVector(vecB, reach);
    if (!unit?.zoom && unit) {
      vecA.set(unit.x + vecB.x * 30, unit.y, unit.z + vecB.z * 30);
    }
    if (unit?.kind === 'hawk' && !unit.zoom) {
      vecA.y = Math.max(0, this.game.world.heightAt(vecA.x, vecA.z));
    }
    const s = sun.shadow.camera;
    const step = (half * 2) / 2048;
    s.left = s.bottom = -half;
    s.right = s.top = half;
    s.updateProjectionMatrix();
    vecA.set(Math.round(vecA.x / step / 8) * step * 8, vecA.y, Math.round(vecA.z / step / 8) * step * 8);
    sun.target.position.copy(vecA);
    sun.position.copy(vecA).addScaledVector(this.lightFrom(), 300);
    sun.shadow.needsUpdate = true;
  },

  /** Light columns and sector borders as this player should see them. */
  showBeacons(unit, camera, hot) {
    const lit = hot ? 1 : 1 - 0.4 * this.game.darkness(); // they glow, so at night less is enough
    if (this.border) {
      this.border.material.uniforms.opacity.value = lit;
    }
    for (const { m, t } of this.beacons || []) {
      const far = Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z);
      const goal = this.game.goal === t;
      if (t.unit) {
        m.visible = t.unit.hp <= 0 && !hot;
        m.position.set(t.unit.x, t.unit.y - 2, t.unit.z);
        m.material.opacity = clamp((far - 25) / 60, 0, 1) * 0.7;
        continue;
      }
      const ours = t.home || t.done;
      if (t.flag) {
        m.material.color.set(ours ? OURS : this.game.isContested(t) ? '#7dff8a' : '#ff4a2a');
      }
      if (t.fence) {
        t.fence.material.uniforms.opacity.value = lit;
        if (t.done) {
          t.fence.material.uniforms.color.value.set(OURS);
        }
      }
      m.visible = !unit?.zoom && !hot;
      m.material.opacity = clamp((far - 90) / 160, 0, 1) * (goal ? 0.5 : ours ? 0.3 : 0.2);
      m.scale.set(goal ? 1.5 : 1, 1, goal ? 1.5 : 1);
    }
  },

  /** Thermal view: dim the world and make every vehicle glow. */
  thermalOn() {
    const { scene, sun } = this;
    sun.intensity = 0.5;
    this.hemi.intensity = 0.7;
    scene.environmentIntensity = 0.3;
    scene.fog.color.set('#30363a');
    setColor(air.haze, scene.fog.color);
    air.glow.x = air.glow.y = air.glow.z = air.mist.x = 0;
    scene.fog.far = this.daylight.far * this.game.weather.thermal; // heat shows through fog better
    this.land.sky.visible = false;
    scene.background = color.clone().set('#20262a');
    this.warmUp(2.6);
  },

  /** Make vehicles glow. Decoys have no heat. */
  warmUp(strength) {
    for (const [unit, model] of this.models) {
      if ((unit.hp > 0 || !unit.foe) && !unit.spec?.prop) {
        for (const [material] of model.base) {
          material.emissive.set('#ffffff');
          material.emissiveIntensity = strength;
        }
      }
    }
  },

  /** Back to daylight colours after thermal. */
  normalView() {
    const { scene, sun, look } = this;
    sun.intensity = look.sun;
    this.hemi.intensity = look.hemi;
    scene.environmentIntensity = look.environment;
    scene.fog.color.copy(look.haze);
    scene.fog.far = look.far;
    this.clearAir();
    this.land.sky.visible = true;
    scene.background = null;
    for (const model of this.models.values()) {
      for (const [x, e, i] of model.base) {
        x.emissive.copy(e);
        x.emissiveIntensity = i;
      }
    }
  },

  /** Slow flight over the map behind the lobby. */
  tour(dt, aspect) {
    const world = this.game.world;
    const camera = this.cams.free;
    this.tourAngle = (this.tourAngle ?? 1) + dt * 0.035;
    const x = Math.cos(this.tourAngle) * 520;
    const z = Math.sin(this.tourAngle) * 520;
    const y = Math.max(world.heightAt(x, z), world.heightAt(x * 1.1, z * 1.1), 8) + 62;
    camera.y = camera.y === undefined ? y : camera.y + (y - camera.y) * Math.min(1, dt * 0.6);
    camera.position.set(x, Math.max(camera.y, world.heightAt(x, z) + 14), z);
    camera.fov = 55;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const b = this.tourAngle + 1.15;
    camera.lookAt(Math.cos(b) * 380, 18, Math.sin(b) * 380);
    camera.updateMatrixWorld();
  },
};
