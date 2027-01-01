// HUD: compass, health, weapons, ability buttons and the objective.
import { AIR, HOME_HOLD, RANGE, SMALL_MISSILE, WAVE, WEATHER } from '../sim/config.js';
import { flat } from '../sim/geometry.js';
import { DIM, FOE, FUSED, INK, LASER, PAL, PLATE, WARN } from './colors.js';
import { clamp } from '../world/maths.js';

export const instrumentMethods = {
  compass(unit, game, width) {
    const ctx = this.ctx;
    const em = this.em;
    const w = Math.min(width * (width < em * 110 ? 0.32 : 0.4), em * 44);
    const y = em * 2.6;
    const deg = (-unit.look * 180) / Math.PI + 180;
    ctx.save();
    ctx.beginPath();
    ctx.rect(width / 2 - w / 2, 0, w, em * 6);
    ctx.clip();
    for (let a = -80; a <= 80; a += 5) {
      const at = Math.round((deg + a) / 5) * 5;
      const x = width / 2 + ((at - deg) / 80) * (w / 2);
      const n = ((at % 360) + 360) % 360;
      ctx.globalAlpha = 1 - Math.abs((at - deg) / 82);
      if (n % 45 === 0) {
        this.text(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][n / 45], x, y, em * 2.5, INK, 'center');
      } else if (n % 15 === 0) {
        this.ink(DIM, 1.2, () => this.line(x, y - em * 0.7, x, y + em * 0.7));
      }
    }
    ctx.restore();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(width / 2, y + em * 1.9);
    ctx.lineTo(width / 2 - em * 0.7, y + em * 3);
    ctx.lineTo(width / 2 + em * 0.7, y + em * 3);
    ctx.fill();
  },

  /** Round button chip with its cooldown wiping over it. */
  abilityChip(x, y, name, key, k, note) {
    const em = this.em;
    const w = em * 13.2;
    const h = em * 5;
    this.roundedRect(x, y, w, h, em * 0.9, PLATE);
    if (k < 1) {
      this.roundedRect(x, y, Math.max(em * 1.8, w * k), h, em * 0.9, 'rgba(255,255,255,.12)');
    }
    this.text(name, x + em * 1.1, y + h * 0.33, em * 2, k < 1 ? DIM : INK);
    this.text(note || key, x + em * 1.1, y + h * 0.72, em * 1.7, DIM, 'left', 400);
  },

  status(game, kind, unit, width, height, key) {
    const em = this.em;
    const x = em * 3;
    const y = height - em * 3;
    this.healthBar(unit, kind, x, y);
    if (unit.tank) {
      this.tankStatus(game, unit, x, y, width, key);
    } else {
      this.heliStatus(unit, x, y, width, height, key);
    }
    this.serviceStatus(unit, height);
    this.missionProgress(game, unit, x, width);
  },

  /** Shown while a base or a tank is repairing this vehicle. */
  serviceStatus(unit, height) {
    if (unit.hp > 0 && unit.service) {
      this.stateLine(
        unit.last > (unit.tank ? 4 : 3)
          ? unit.slowService
            ? 'Slow repairs at this base'
            : 'Rearming and repairing'
          : 'Rearming paused: under fire',
        unit,
        height,
        LASER,
      );
    }
  },

  /** Missiles, speed and ability buttons for either tank. */
  tankStatus(game, unit, x, y, width, key) {
    const em = this.em;
    this.missileRack(unit, x, y);
    const slung = game.hawk.hook === unit;
    const canLaunch = unit !== game.ghost && game.laser?.ready && flat(unit, game.laser.p) <= RANGE.missile;
    this.text(
      slung ? 'Missiles off, guns only' : `${unit === game.ghost ? 'Small missiles' : 'Missiles'} ${key.rb}`,
      x,
      y - em * 14.4,
      em * 2.1,
      slung ? WARN : canLaunch ? LASER : DIM,
    );
    if (unit !== game.ghost) {
      this.antiAirRack(unit, x, y, slung);
    } else {
      this.text(
        unit.exposed
          ? 'Detected'
          : unit.beside
            ? 'Too close'
            : unit.heard > 0
              ? `Hidden, ring wide ${Math.ceil(unit.heard)} s`
              : 'Hidden',
        x + em * (unit.rackMax * 3.1 + 2),
        y - em * 10,
        em * 2.6,
        unit.exposed ? FOE : unit.beside || unit.heard > 0 ? WARN : LASER,
      );
    }
    const vx = width - em * 28;
    this.text(
      `${Math.round(Math.abs(unit.speed) * 3.6)}`,
      vx,
      y - em * 3,
      em * 3.4,
      unit.rush > 0.5 && Math.abs(unit.speed) > 17 ? LASER : INK,
      'right',
    );
    this.text('km/h', vx, y - em * 0.3, em * 1.9, DIM, 'right');
    const ghost = unit === game.ghost;
    const wait = (seconds, all) => ({
      ready: 1 - clamp(seconds / all, 0, 1),
      note: seconds > 0 ? `${Math.ceil(seconds)} s` : '',
    });
    this.actionBar(unit, x, y - em * 22, key, [
      { name: 'Smoke', button: 'b', ...wait(unit.smokeTimer, 20) },
      { name: ghost ? 'Find jammers' : 'Radar', button: 'x', ...wait(unit.radarTimer, unit.radarEvery) },
      ...(game.crew && !ghost
        ? [
            {
              name: game.team.length ? 'Escort' : 'Escort lost',
              button: 'r3',
              note: `${game.hold ? 'Holding' : 'Following'}  ${key.r3.replace('Press R stick', 'R3')}`,
            },
          ]
        : []),
    ]);
  },

  /** Ability buttons. What every player has comes first and in the same order, then defence (B), then the vehicle's own. */
  actionBar(unit, x, y, key, own) {
    const actions = [
      { name: unit.lock ? 'Unlock' : 'Lock on', button: 'a' },
      { name: 'Mark', button: 'order' },
      { name: unit.thermal ? 'Thermal on' : 'Thermal', button: 'y' },
      ...own,
    ];
    actions.forEach(({ name, button, ready = 1, note }, i) => {
      const label = key[button].replace('D-pad down', 'D-pad ↓');
      this.abilityChip(x + i * this.em * 14, y, name, label, ready, note || label);
    });
  },

  antiAirRack(unit, x, y, slung) {
    const ctx = this.ctx;
    const em = this.em;
    const ax = x + Math.max(unit.rackMax * 3.1 + 2.5, slung ? 24 : 18) * em;
    if (!slung) {
      this.text('Anti-air', ax, y - em * 14.4, em * 2.1, DIM);
    }
    for (let i = 0; i < AIR.max; i++) {
      const px = ax + i * em * 2;
      const py = y - em * 12.4;
      const k = i < unit.airMissiles ? 1 : i === unit.airMissiles ? unit.airMissileTimer / AIR.reload : 0;
      ctx.fillStyle = PLATE;
      ctx.fillRect(px - 1, py - 1, em * 1.4 + 2, em * 4.6 + 2);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.fillRect(px + em * 0.3, py + em * 0.4, em * 0.8, em * 3.8);
      ctx.fillStyle = k === 1 ? PAL : 'rgba(255,176,74,.7)';
      ctx.fillRect(px + em * 0.3, py + em * (0.4 + 3.8 * (1 - k)), em * 0.8, em * 3.8 * k);
    }
  },

  /** One missile shape per slot. The next one fills up as it reloads. */
  missileRack(unit, x, y) {
    const ctx = this.ctx;
    const em = this.em;
    for (let i = 0; i < unit.rackMax; i++) {
      const px = x + i * em * 3.1;
      const py = y - em * 12.4;
      ctx.fillStyle = PLATE;
      ctx.fillRect(px - 1, py - 1, em * 2.4 + 2, em * 4.6 + 2);
      ctx.fillStyle = i < unit.rack ? INK : 'rgba(255,255,255,.16)';
      ctx.beginPath();
      ctx.moveTo(px + em * 1.2, py);
      ctx.lineTo(px + em * 1.9, py + em);
      ctx.lineTo(px + em * 1.9, py + em * 4.4);
      ctx.lineTo(px + em * 0.5, py + em * 4.4);
      ctx.lineTo(px + em * 0.5, py + em);
      ctx.fill();
      if (i === unit.rack) {
        ctx.fillStyle = 'rgba(255,176,74,.7)';
        const k = unit.rackTimer / (unit.spec?.load ?? SMALL_MISSILE.load);
        ctx.fillRect(px + em * 0.5, py + em * (4.4 - 3.4 * k), em * 1.4, em * 3.4 * k);
      }
    }
  },

  /** Rounds, ability buttons, speed and height for the helicopter. */
  heliStatus(unit, x, y, width, height, key) {
    const em = this.em;
    this.text(`${Math.floor(unit.ammo)}`, x, y - em * 9.6, em * 3.6, unit.ammo < 120 ? FOE : INK);
    this.text('rounds', x + em * 8.4, y - em * 9.2, em * 2, DIM);
    this.missileRack(unit, x + em * 17, y + em * 1.6);
    const labelX = x + em * (17.6 + unit.rackMax * 3.1);
    this.text('Missiles', labelX, y - em * 9.6, em * 2, DIM);
    this.text(key.r3, labelX, y - em * 7.2, em * 1.8, DIM, 'left', 400);
    this.actionBar(unit, x, y - em * 19, key, [
      {
        name: 'Flares',
        button: 'b',
        ready: unit.flares ? 1 : unit.flareTimer / unit.flareEvery,
        note: `${unit.flares} left  ${key.b}`,
      },
      { name: unit.hook ? 'Drop' : 'Hook', button: 'x' },
    ]);
    const rx = width - em * 28;
    const my = y - em * 9.6;
    this.text(`${Math.round(Math.hypot(unit.vx, unit.vz) * 3.6)}`, rx, my, em * 3.4, INK, 'right');
    this.text('km/h', rx, my + em * 2.7, em * 1.9, DIM, 'right');
    this.text(
      `${Math.round(Math.max(0, unit.alt || 0))}`,
      rx,
      my + em * 6.6,
      em * 3.4,
      unit.alt < 14 ? LASER : INK,
      'right',
    );
    this.text('m high', rx, my + em * 9.3, em * 1.9, DIM, 'right');
    if (unit.hp > 0 && !unit.service && unit.ammo < 1) {
      this.stateLine('No rounds. Hover by the tank or at a friendly base', unit, height, WARN);
    }
  },

  /** One line saying what to do now. */
  objective(game, unit) {
    const sector = game.goal;
    const jammers = sector ? game.jammersIn(sector).length : 0;
    const ghost = unit === game.ghost;
    if (game.siege) {
      return 'Kill Goliath now, or home is lost';
    }
    if (game.remnant) {
      return `Finish Goliath's convoy: ${game.remnant.left} left`;
    }
    if (game.boss) {
      return `Stop Goliath: ${Math.round(flat(game.boss, game.world.hq) / 10) * 10} m from home`;
    }
    if (game.wave && !game.flagFight()) {
      const { left, metres, atHome } = game.wave;
      const enemies = `${left} ${left === 1 ? 'enemy' : 'enemies'}`;
      return atHome
        ? `Clear home base: ${enemies}`
        : `Defend home: ${enemies}, ${Math.round(metres / 10) * 10} m away`;
    }
    if (!sector) {
      return `Rearm. Goliath in ${Math.max(0, Math.ceil(game.bossTimer || 0))} s`;
    }
    const { letter, enemies, tower, flag } = sector;
    const hacker = game.hacker();
    if (flag.state === 'rising' || flag.state === 'slipping') {
      return `Hold the flag in Sector ${letter}`;
    }
    if (!tower.hacked && !game.knowsTower(hacker, tower)) {
      return unit === hacker
        ? `Find the radio tower in Sector ${letter}`
        : `Help the ${hacker === game.ghost ? 'Ghost' : 'tank'} find radio tower ${letter}`;
    }
    if (!tower.hacked) {
      return unit === hacker
        ? `Hack the radio tower in Sector ${letter}`
        : `Cover the ${hacker === game.ghost ? 'Ghost' : 'tank'} at radio tower ${letter}`;
    }
    if (jammers) {
      return ghost || !game.ghost
        ? `Destroy ${jammers} jammer${jammers > 1 ? 's' : ''} in Sector ${letter}`
        : `Cover the Ghost in Sector ${letter}`;
    }
    if (enemies) {
      return `Clear Sector ${letter}: ${enemies} ${enemies > 1 ? 'enemies' : 'enemy'} left`;
    }
    return unit === game.flagHolder()
      ? `Capture the flag in Sector ${letter}`
      : `Stay in Sector ${letter} for the capture`;
  },

  /** What to do now, sectors, spare life and time, plus a bar while raising a flag or fighting Goliath. */
  missionProgress(game, unit, x, width) {
    const em = this.em;
    const done = game.tasks.filter((t) => t.done).length;
    const mm = Math.floor(game.time / 60);
    const ss = `${Math.floor(game.time % 60)}`.padStart(2, '0');
    this.text(this.objective(game, unit), x, em * 3, em * (width < em * 110 ? 2.05 : 2.5));
    this.text(
      `${game.boss ? 'Goliath' : `Sectors ${done} of ${game.tasks.length}`}    ${unit.spare ? 'Spare life ready' : 'No spare life'}    ${mm}:${ss}`,
      x,
      em * 6,
      em * 1.95,
      DIM,
      'left',
      400,
    );
    this.text(
      this.weatherLine(game),
      width - x,
      em * 3,
      em * 2.05,
      game.weather.next ? WARN : DIM,
      'right',
      500,
    );
    this.text(game.bonusLine(unit), x, em * 8.7, em * 1.85, LASER, 'left', 500);
    const sector = game.flagFight();
    if (sector) {
      this.flagProgress(game, sector, width);
    }
    if (game.boss?.hp > 0) {
      this.bossHealth(game, width);
    }
    if (game.siege) {
      const left = Math.ceil(HOME_HOLD * (1 - game.siege.held));
      this.homeProgress(`Goliath captures home in ${left} s. Destroy it`, game.siege.held, width, 13.4);
    } else if (game.wave?.held > 0) {
      const { held, atHome, left } = game.wave;
      const enemies = `${left} ${left === 1 ? 'enemy' : 'enemies'} left`;
      const text = atHome
        ? `Home base falls in ${Math.ceil(WAVE.capture * (1 - held))} s. ${enemies}`
        : `Home base is recovering. ${enemies}`;
      this.homeProgress(text, held, width, sector || game.boss?.hp > 0 ? 13.4 : 8);
    }
  },

  /** The weather now, and what comes next. */
  weatherLine({ weather, day: { night } }) {
    const now =
      `${night > 0.7 ? 'Night, ' : night > 0.25 ? 'Dusk, ' : ''}${WEATHER[weather.kind].name.toLowerCase()}`.replace(
        /^./,
        (c) => c.toUpperCase(),
      );
    return weather.next
      ? `${now}, ${WEATHER[weather.next].name.toLowerCase()} in ${Math.ceil(weather.left)} s`
      : now;
  },

  /** How far up the flag is, and what to do about it. */
  flagProgress(game, sector, width) {
    const em = this.em;
    const w = em * 40;
    const { raised, seconds, state, missing } = sector.flag;
    const { enemies, letter } = sector;
    const color = state === 'rising' ? LASER : WARN;
    const text = {
      rising: `Raising your flag: ${Math.ceil(seconds * (1 - raised))} s`,
      waiting: `Needed in Sector ${letter}: ${missing.map((u) => game.name(u)).join(' and ')}`,
      blocked: `Clear Sector ${letter} first: ${enemies} ${enemies === 1 ? 'enemy' : 'enemies'} left`,
      slipping: `Flag slipping. Get the tank back in the ring`,
    }[state];
    this.bar(width / 2 - w / 2, em * 8, w, 5, raised, color);
    this.text(text, width / 2, em * 10.6, em * 2.1, color, 'center');
  },

  /** How much of the home base the enemy has taken. top: height on screen in text units. */
  homeProgress(text, held, width, top) {
    const em = this.em;
    this.bar(width / 2 - em * 20, em * top, em * 40, 5, held, FOE);
    this.text(text, width / 2, em * (top + 2.6), em * 2.1, FOE, 'center');
  },

  bossHealth(game, width) {
    const em = this.em;
    const w = em * 40;
    this.bar(width / 2 - w / 2, em * 8, w, 5, game.boss.hp / game.boss.max, FOE);
    this.text(
      game.boss.shield > 0 ? `Point defence stops ${game.boss.shield}` : 'Defence down, hit it now',
      width / 2,
      em * 10.6,
      em * 2.1,
      game.boss.shield > 0 ? DIM : FUSED,
      'center',
    );
  },
};
