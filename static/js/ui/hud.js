// The in-game display, drawn on one 2D canvas over every view. `em` is the text unit and grows with the view.
import { labels } from '../input.js';
import { contactMethods } from './contacts.js';
import { damageMethods } from './damage.js';
import { drawingMethods } from './drawing.js';
import { findMarkerMethods } from './find-markers.js';
import { fogMethods } from './fog.js';
import { fullMapMethods } from './full-map.js';
import { iconMethods } from './icons.js';
import { instrumentMethods } from './instruments.js';
import { legendMethods } from './legend.js';
import { mapSymbolMethods } from './map-symbols.js';
import { markerMethods } from './markers.js';
import { messageMethods } from './messages.js';
import { miniMapMethods } from './mini-map.js';
import { respawnMethods } from './respawn.js';
import { sightMethods } from './sights.js';
import { pinMethods } from './pins.js';
import { pingMethods } from './pings.js';
import { rangeMethods } from './ranges.js';
import { stealthMethods } from './stealth.js';
import { towerMethods } from './towers.js';
import { upgradeMethods } from './upgrades.js';
import { wireMethods } from './wires.js';
import { clamp } from '../world/maths.js';

/** One entry per vehicle. */
const each = (make) => ({ hawk: make(), hammer: make(), ghost: make() });

export class Hud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.feed = each(() => []);
    this.alerts = each(() => []);
    this.marks = each(() => []);
    this.wounds = {};
    this.hits = each(() => 0);
    this.mapOpen = {};
    this.cursors = {};
    this.spots = null;
    this.clock = 0;
  }

  reset(map) {
    this.map = map;
    this.feed = each(() => []);
    this.alerts = each(() => []);
    this.marks = each(() => []);
    this.wounds = {};
    this.mapOpen = {};
    this.rings = [];
  }

  size(w, h, dpr) {
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.dpr = dpr;
  }

  clear() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  update(dt) {
    this.clock += dt;
    this.fadeWounds(dt);
    for (const k in this.feed) {
      const [alert] = this.alerts[k];
      if (alert && (alert.life -= dt) <= 0) {
        this.alerts[k].shift();
      }
      this.feed[k].forEach((m) => (m.life -= dt));
      this.feed[k] = this.feed[k].filter((m) => m.life > 0);
      for (const m of this.marks[k]) {
        m.life -= dt;
      }
      this.marks[k] = this.marks[k].filter((m) => m.life > 0);
      this.hits[k] = Math.max(0, this.hits[k] - dt * 4);
    }
  }

  draw(game, kind, cam, rect, device, solo) {
    this.states = 0;
    const ctx = this.ctx;
    const { w: width, h: height } = rect;
    const unit = game[kind];
    this.em = clamp(Math.min(width, height * (width > height * 2 ? 1.65 : 1.25)) / 100, 5, 10.5);
    const key = (this.key = labels(device));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, rect.x * this.dpr, rect.y * this.dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    if (this.mapOpen[kind]) {
      this.bigMap(game, kind, width, height, key);
      this.redEdges({ unit, kind, width, height });
      ctx.restore();
      return;
    }
    if (unit.hp <= 0 && unit.wait !== null) {
      this.respawnScreen(game, kind, width, height, key);
      ctx.restore();
      return;
    }
    this.redEdges({ unit, kind, width, height });
    this.usedSpots = [];
    this.labelBoxes = [];
    if (unit.zoom) {
      this.zoomFrame(unit, kind, width, height);
    }
    this.contacts(game, kind, cam, width, height, unit);
    const pane = { game, unit, kind, cam, width, height, solo };
    this.stealthRings(pane);
    this.matePins(pane);
    if (!unit.zoom) {
      this.basePins(pane);
      this.jammerPins(pane);
      this.towerPins(pane);
    }
    this.taskPins(pane);
    this.pingPins(pane);
    this.findPins(pane);
    this.escortLabels(pane);
    this.laserPin(pane);
    this.missilePins(pane);
    if (unit.hp > 0) {
      (kind === 'hawk' ? this.heliSight : this.tankSight).call(this, game, unit, cam, width, height);
    }
    this.hitMarks(pane);
    this.hitArrows(pane);
    if (unit.hp > 0) {
      this.compass(unit, game, width);
      this.status(game, kind, unit, width, height, key);
    } else {
      this.missionProgress(game, unit, this.em * 3, width);
      this.outBanner(game, unit, width, height);
    }
    this.miniMap(game, kind, unit, width, height, key);
    if (unit.hp > 0) {
      this.upgradePanel(unit, width, height, key);
    }
    this.notes(kind, width);
    this.alarms(game, kind, unit, width, height, key);
    this.pingWheel(unit, width, height); // on top of messages
    this.wirePanel(game, unit, width, height, key);
    ctx.restore();
  }
}

Object.assign(
  Hud.prototype,
  pinMethods,
  damageMethods,
  drawingMethods,
  iconMethods,
  legendMethods,
  markerMethods,
  contactMethods,
  sightMethods,
  instrumentMethods,
  messageMethods,
  mapSymbolMethods,
  miniMapMethods,
  fullMapMethods,
  respawnMethods,
  findMarkerMethods,
  fogMethods,
  towerMethods,
  upgradeMethods,
  pingMethods,
  rangeMethods,
  stealthMethods,
  wireMethods,
);
