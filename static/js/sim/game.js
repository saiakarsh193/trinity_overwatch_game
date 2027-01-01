// One match: setup, the update loop and the end. The rules live in the other files in this folder.
import { aimingMethods } from './aiming.js';
import { lockingMethods } from './locking.js';
import { attackMethods } from './attacks.js';
import { baseMethods } from './bases.js';
import { bonusMethods } from './bonus.js';
import { cargoMethods } from './cargo.js';
import {
  AIR,
  DIFFICULTY,
  FLARES,
  GUNS,
  HELICOPTER,
  LENGTH,
  SIDE_JOB,
  SMALL_MISSILE,
  SUPPLY,
  TANKS,
  TASKS,
  TRIO,
} from './config.js';
import { damageMethods } from './damage.js';
import { daylightMethods } from './daylight.js';
import { enemyMethods } from './enemies.js';
import { updateDrones } from './drones.js';
import { resetEscorts, updateEscorts } from './escorts.js';
import { findMethods } from './finds.js';
import { flagMethods } from './flags.js';
import { V3, pick } from './geometry.js';
import { ghostMethods } from './ghost.js';
import { wireMethods } from './wires.js';
import { goliathMethods } from './goliath.js';
import { gunMethods } from './guns.js';
import { helicopterMethods } from './helicopter.js';
import { missileMethods } from './missiles.js';
import { missionMethods } from './mission.js';
import { pingMethods } from './pings.js';
import { respawnMethods } from './respawn.js';
import { sectorMethods } from './sectors.js';
import { sensorMethods } from './sensors.js';
import { sideJobMethods } from './side-jobs.js';
import { supplyMethods } from './supply.js';
import { tankMethods } from './tank.js';
import { towerMethods } from './towers.js';
import { twistMethods } from './twists.js';
import { upgradeMethods } from './upgrades.js';
import { guardMethods } from './guards.js';
import { waveMethods } from './waves.js';
import { weatherMethods } from './weather.js';
import { rng } from '../world/maths.js';
import { World } from '../world/world.js';

/** Longest step the rules take at once, in seconds. */
export const STEP = 0.018;

export class Game {
  constructor(opts) {
    this.world = new World(opts.seed);
    this.events = [];
    this.time = 0;
    this.foes = [];
    this.shots = [];
    this.missiles = [];
    this.crates = [];
    this.dropTimer = 0; // seconds since the last supply drop
    this.crateTimers = {}; // seconds since each base ran out of crates
    this.marks = [];
    this.pings = [];
    this.smokes = [];
    this.strikes = [];
    this.id = 1;
    this.over = null;
    this.remnant = null; // what is left of the convoy once Goliath is destroyed
    this.team = [];
    this.relief = [];
    this.trail = [];
    this.drones = [];
    this.droneRelief = [];
    this.finds = [];
    this.homeDown = 0;
    this.stats = { kills: 0, launched: 0, hits: 0, fused: 0, lost: 0, finds: 0, bonuses: 0 };
    this.pathQueue = 0;
    this.laser = null;
    this.mines = [];
    this.supplyRun = null;
    this.supplyTimer = SUPPLY.first;
    this.startWeather();
    this.startDay();
  }

  emit(type, d = {}) {
    this.events.push({ type, ...d });
  }

  note(text, to = 'both', tone = '') {
    this.emit('note', { text, to, tone });
  }

  /** An explanation worth reading once per match. */
  tip(text, to = 'both', tone = '') {
    if (!this.told.has(text)) {
      this.told.add(text);
      this.note(text, to, tone);
    }
  }

  /** Set up vehicles and enemies. Call after buildings exist so nothing starts inside one. */
  begin(pad, opts) {
    this.told = new Set();
    this.options = opts;
    this.difficulty = DIFFICULTY[opts.difficulty];
    if (opts.tanks === 2) {
      this.difficulty = {
        ...this.difficulty,
        count: this.difficulty.count * TRIO,
      };
    }
    this.startWeather(opts.weather);
    this.startDay(opts.time);
    this.rnd = rng(opts.seed + 3);
    const world = this.world;
    const hq = world.hq;
    const t = world.spot(hq.x, hq.z, 14, 40, this.rnd);
    const facing = Math.atan2(world.bases[0].x - hq.x, world.bases[0].z - hq.z);
    this.pad = { ...pad, y: world.heightAt(pad.x, pad.z) };
    this.hammer = this.newTank('hammer', t, facing);
    this.tanks = [this.hammer];
    this.ghost = null;
    if (opts.tanks === 2) {
      this.ghost = this.newTank('ghost', world.spot(t.x, t.z, 12, 26, this.rnd), facing);
      this.tanks.push(this.ghost);
    }
    this.hawk = this.newHelicopter(pad, facing);
    this.units = [this.hawk, ...this.tanks];
    for (const unit of this.units) {
      unit.last = 99;
      unit.zoom = false;
      unit.spare = 1;
    }
    this.startUpgrades();
    resetEscorts(this);
    this.chooseBases();
    this.divideIntoSectors();
    for (const sector of this.tasks) {
      this.plantFlag(sector);
      this.fillBase(sector);
    }
    this.addTwists();
    this.addBonuses();
    this.placeFinds();
    this.addOutposts();
    this.addCrate('home', { x: pad.x + 13, z: pad.z });
    for (let i = 0; i < Math.round((2 + this.tasks.length) * this.difficulty.count); i++) {
      const s = world.villages[i % world.villages.length];
      const b = pick(this.tasks).site;
      this.spawnSquad(pick([['technical', 'technical'], ['apc', 'technical'], ['tank']]), s, {
        patrol: [s, b],
      });
    }
    this.routeTimer = 0;
    this.setGoal(this.nearestBase());
    this.wave = null;
    this.wires = null;
    this.sideJob = null;
    this.sideJobTimer = SIDE_JOB.first;
    this.job = 0;
  }

  /** Give each base site a kind. The first one is always an easier kind. */
  chooseBases() {
    const world = this.world;
    const kinds = Object.keys(TASKS);
    const n = Math.min(LENGTH[this.options.length][1], world.bases.length);
    const first = this.rnd() < 0.5 ? 'arty' : 'depot';
    const rest = kinds.filter((k) => k !== first).sort(() => this.rnd() - 0.5); // the first base is never a SAM site
    this.tasks = [first, ...rest].slice(0, n).map((kind, i) => ({
      kind,
      ...TASKS[kind],
      site: world.bases[i],
      done: false,
      seen: false,
      n: i,
      core: [],
      jammers: [],
      letter: 'ABCDEFG'[i],
    }));
  }

  newTank(kind, at, facing) {
    return {
      kind,
      tank: true,
      spec: TANKS[kind],
      route: [],
      x: at.x,
      y: this.world.groundAt(at.x, at.z),
      z: at.z,
      yaw: facing,
      vx: 0,
      vz: 0,
      speed: 0,
      look: facing,
      tilt: 0,
      gunYaw: facing,
      gunPitch: 0,
      hp: TANKS[kind].hp,
      max: TANKS[kind].hp,
      r: TANKS[kind].r,
      h: TANKS[kind].h,
      reload: 0,
      mgCooldown: 0,
      airMissiles: AIR.max,
      airMissileTimer: 0,
      air: null,
      airLock: 0,
      shot: 9,
      rush: 0,
      rack: TANKS[kind].rack,
      rackMax: TANKS[kind].rack,
      rackTimer: 0,
      launchTimer: 0,
      radarTimer: 0,
      smokeTimer: 0,
      up: V3(0, 1, 0),
      recoil: 0,
      aim: V3(),
      safe: 6,
      heat: 0,
    };
  }

  newHelicopter(pad, facing) {
    return {
      kind: 'hawk',
      x: pad.x,
      y: this.pad.y + 9,
      z: pad.z,
      yaw: facing,
      vx: 0,
      vy: 0,
      vz: 0,
      look: facing,
      tilt: -0.1,
      roll: 0,
      nose: 0,
      hp: HELICOPTER.hp,
      max: HELICOPTER.hp,
      r: 3.2,
      h: 0,
      ammo: GUNS.hawk.rounds,
      ammoMax: GUNS.hawk.rounds,
      mgCooldown: 0,
      flares: FLARES,
      flareTimer: 0,
      rack: SMALL_MISSILE.max,
      rackMax: SMALL_MISSILE.max,
      rackTimer: 0,
      launchTimer: 0,
      lock: null,
      lockLost: 0,
      laser: 0,
      hot: 0,
      turnRate: 0,
      aim: V3(),
      safe: 6,
      hook: null,
    };
  }

  livingEnemies() {
    return this.foes.filter((e) => e.hp > 0);
  }

  update(dt, controls) {
    if (this.over) {
      return;
    }
    this.time += dt;
    this.pathQueue = 1;
    this.alive = this.livingEnemies();
    this.updateWeather(dt);
    this.updateDay(dt);
    for (const unit of this.units) {
      this.playControls(unit, controls[unit.kind], dt);
    }
    this.updateStealth(dt);
    this.updateSensors(dt);
    updateEscorts(this, dt);
    updateDrones(this, dt);
    for (const enemy of this.alive) {
      this.updateEnemy(enemy, dt);
    }
    this.moveShots(dt);
    this.moveMissiles(dt);
    this.moveCrates(dt);
    this.updateSupport(dt);
    this.updateFinds(dt);
    this.updateBonuses();
    this.updatePings(dt);
    this.updateMission(dt);
    this.updateSupply(dt);
    this.updateTwists(dt);
    this.updateRoutes(dt);
    this.foes = this.foes.filter((e) => e.hp > 0 || e.dead < 1);
  }

  /** Controls of a player in another browser come as `frames`: what they pressed since the last step, each with its own length. */
  playControls(unit, controls, dt) {
    if (!controls.frames) {
      this.updatePlayer(unit, controls, dt);
      return;
    }
    for (const frame of controls.frames) {
      this.timeline?.rewind(frame.seen); // enemies stand where that player saw them
      this.playFrame(unit, frame.input, frame.dt);
      this.timeline?.restore();
    }
  }

  /** One frame of a player's controls, in steps the rules can take. Both browsers run this, so they agree. */
  playFrame(unit, input, dt) {
    const steps = Math.max(1, Math.ceil(dt / STEP));
    for (let i = 0; i < steps; i++) {
      this.updatePlayer(unit, input, dt / steps);
      input.hit = {};
      input.mouse = null;
    }
  }

  /** Everything a player's own controls do. */
  updatePlayer(unit, input, dt) {
    unit.noAssist = !!input.noAssist;
    this.updateWires(unit, input, dt);
    this.updateWheel(unit, input, dt);
    this.updateUpgrades(unit, input, dt);
    if (unit === this.hawk) {
      this.updateHelicopter(unit, input, dt);
      this.updateLaser(dt, input);
    } else {
      this.updateTank(unit, input, dt);
    }
  }

  /** Computer-driven company: escort tanks and drones. */
  get helpers() {
    return [...this.team, ...this.drones];
  }

  /** What to call a vehicle on screen. */
  name(unit) {
    return !unit.tank ? 'Helicopter' : unit === this.ghost ? 'Ghost' : 'Tank';
  }

  mark(by, p, life = 40) {
    this.marks = [{ p, by, life, id: this.id++ }, ...this.marks.filter((m) => m.by !== by)];
    /* newest first, one each */ this.emit('mark', { by, p });
  }

  endMatch(won, why) {
    if (this.over) {
      return;
    }
    this.over = {
      won,
      why,
      time: this.time,
      ...this.stats,
      bases: this.tasks.filter((t) => t.done).length,
      total: this.tasks.length,
      findsTotal: this.finds.length,
    };
    this.emit('over', this.over);
  }
}

Object.assign(
  Game.prototype,
  sectorMethods,
  baseMethods,
  aimingMethods,
  lockingMethods,
  helicopterMethods,
  cargoMethods,
  tankMethods,
  ghostMethods,
  towerMethods,
  wireMethods,
  weatherMethods,
  daylightMethods,
  supplyMethods,
  twistMethods,
  sensorMethods,
  missileMethods,
  gunMethods,
  damageMethods,
  respawnMethods,
  findMethods,
  enemyMethods,
  goliathMethods,
  missionMethods,
  flagMethods,
  attackMethods,
  sideJobMethods,
  upgradeMethods,
  waveMethods,
  guardMethods,
  bonusMethods,
  pingMethods,
);
