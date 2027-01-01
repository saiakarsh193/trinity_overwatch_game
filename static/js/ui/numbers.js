// The "All numbers" page in Help: every range, damage and health value, read straight from the game's config.
import {
  AIR,
  CAPTURE,
  CEILING,
  CRATE,
  DROP,
  DIFFICULTY,
  DRIVE,
  DRONE,
  ESCORT,
  FINDS,
  FLARE,
  FLARES,
  FOES,
  GOLIATH_ARMS,
  GOLIATH_CALLS,
  GOLIATH_CONVOY,
  GOLIATH_DELAY,
  GOLIATH_LATEST,
  GOLIATH_START,
  GUIDED,
  GUNS,
  HACK,
  HELICOPTER,
  HOME_HOLD,
  LASER,
  MAP_SIGHT,
  MINE,
  NIGHT,
  NOTICE,
  OUTPOST_RATE,
  RADAR,
  RANGE,
  REPAIR,
  RESPAWN,
  REWARD,
  SAFE,
  SAM,
  SIDE_JOB,
  SIGHT,
  SMALL_MISSILE,
  SMOKE,
  STEALTH,
  SUPPLY,
  TANKS,
  TRIO,
  WADE,
  WAVE,
  WAVES,
  WEATHER,
  ZONE,
} from '../sim/config.js';
import { BONUSES } from '../sim/bonus.js';
import { UPGRADES } from '../sim/upgrades.js';

/** At most `digits` decimals, without trailing zeros. */
const num = (n, digits = 1) => `${+n.toFixed(digits)}`;
const m = (n) => `${num(n)} m`;
const s = (n) => `${num(n)} s`;
const kmh = (n) => `${Math.round(n * 3.6)} km/h`;
const pct = (n) => `${Math.round(n * 100)}%`;
const more = (n) => (n === 1 ? 'normal' : `${n > 1 ? '+' : '−'}${Math.round(Math.abs(n - 1) * 100)}%`);
const each = (seconds) => (seconds < 0.5 ? `${num(1 / seconds, 0)} a second` : `every ${s(seconds)}`);
const NONE = '–';

/** head: column names. rows: cells, the first one being the name. */
const table = (head, rows) =>
  `<div class="wide"><table><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr>${rows
    .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</table></div>`;

const vehicles = () => {
  const { hammer, ghost } = TANKS;
  const top = (tank) => `${kmh(tank.speed)}, ${kmh(tank.speed * (1 + DRIVE.rush))} when not shooting`;
  return table(
    ['', 'Helicopter', 'Tank', 'Ghost'],
    [
      ['Health', HELICOPTER.hp, hammer.hp, ghost.hp],
      [
        'Top speed',
        `${kmh(HELICOPTER.speed)}, slower to build up above ${kmh(HELICOPTER.cruise)}`,
        top(hammer),
        top(ghost),
      ],
      ['Reverse', NONE, kmh(hammer.back), kmh(ghost.back)],
      ['Climbing', `${kmh(HELICOPTER.climb)}, up to ${m(CEILING)}`, NONE, NONE],
      ['Water', NONE, `up to ${m(WADE)} deep`, 'floats'],
      [
        'Sees enemies up to',
        ...[SIGHT.hawk, SIGHT.tank, SIGHT.tank].map(([a, b]) => `${m(a)}, zoomed ${m(b)}`),
      ],
      ['Map shows around you', m(MAP_SIGHT.hawk), m(MAP_SIGHT.hammer), m(MAP_SIGHT.ghost)],
      ['Repairs at home, a second', REPAIR.hawk, REPAIR.tank, REPAIR.tank],
      [
        'Repairs at a captured base',
        ...[REPAIR.hawk, REPAIR.tank, REPAIR.tank].map((n) => num(n * OUTPOST_RATE)),
      ],
    ],
  );
};

const heatLimit = ({ heat, every, cool }) => `overheats after ${s(1 / (heat / every - cool))}`;
const rack = (count, load) => `${count}, one back every ${s(load)}`;

const weapons = () =>
  table(
    ['Weapon', 'Damage', 'Range', 'Fires', 'Ammo', 'Blast'],
    [
      [
        'Helicopter gun',
        GUNS.hawk.dmg,
        m(RANGE.hawk),
        each(GUNS.hawk.every),
        `${GUNS.hawk.rounds} rounds`,
        m(GUNS.hawk.splash),
      ],
      [
        'Helicopter small missile',
        SMALL_MISSILE.dmg,
        m(RANGE.rocket),
        each(SMALL_MISSILE.wait),
        rack(SMALL_MISSILE.max, SMALL_MISSILE.load),
        m(SMALL_MISSILE.splash),
      ],
      [
        'Tank cannon',
        GUNS.cannon.dmg,
        m(RANGE.cannon),
        each(GUNS.cannon.every),
        'no limit',
        m(GUNS.cannon.splash),
      ],
      ['Tank machine gun', GUNS.mg.dmg, m(RANGE.mg), each(GUNS.mg.every), heatLimit(GUNS.mg), NONE],
      [
        'Tank guided missile',
        `${GUIDED.dmg}, or ${GUIDED.dmg * GUIDED.fused} if both sensors see the target`,
        m(RANGE.missile),
        `laser ready in ${s(LASER.time)}`,
        rack(TANKS.hammer.rack, TANKS.hammer.load),
        m(GUIDED.splash),
      ],
      [
        'Tank anti-air missile',
        `${AIR.dmg}, or ${AIR.dmg * GUIDED.fused} with both sensors`,
        m(AIR.range),
        `locks in ${s(AIR.lock)}`,
        rack(AIR.max, AIR.reload),
        NONE,
      ],
      [
        'Ghost machine gun',
        num(GUNS.heavyMg.dmg, 2),
        m(RANGE.heavyMg),
        each(GUNS.heavyMg.every),
        heatLimit(GUNS.heavyMg),
        NONE,
      ],
      [
        'Ghost small missile',
        `${SMALL_MISSILE.dmg}, destroys jammers and SAM launchers in one hit`,
        m(RANGE.rocket),
        each(SMALL_MISSILE.wait),
        rack(TANKS.ghost.rack, TANKS.ghost.load),
        m(SMALL_MISSILE.splash),
      ],
    ],
  );

const helpers = () =>
  table(
    ['', 'Health', 'Damage', 'Range', 'Fires', 'Heals', 'Replaced after'],
    [ESCORT.cannon, DRONE].map(({ name, hp, gun, heal, back }) => [
      `${name}${name === 'Escort' ? ' tank' : ''}`,
      hp,
      gun.dmg,
      m(gun.range),
      gun.burst ? `${gun.burst[0]} rounds, then ${s(gun.burst[1])} pause` : each(gun.every),
      `${heal} a second out of a fight`,
      s(back),
    ]),
  );

const gear = () =>
  table(
    ['Gear', 'What it does', 'Ready again'],
    [
      [
        'Flares',
        `${FLARES} carried. Work ${num(FLARE.early)} to ${s(FLARE.late)} before a missile hits, ${pct(FLARE.chance)} of the time`,
        `one every ${s(FLARE.every)}`,
      ],
      ['Smoke', `Hides everything within ${m(SMOKE.r)} for ${s(SMOKE.life)}`, `after ${s(SMOKE.every)}`],
      [
        'Tank radar',
        `Shows enemies within ${m(RADAR.hammer.range)}, on the maps for ${s(MAP_SIGHT.pulse)}`,
        `after ${s(RADAR.hammer.every)}`,
      ],
      [
        'Ghost scan',
        `Shows jammers and SAM launchers within ${m(RADAR.ghost.targets)}, others within ${m(RADAR.ghost.range)}`,
        `after ${s(RADAR.ghost.every)}`,
      ],
      [
        'Supply crate',
        `Refills missiles and repairs ${pct(CRATE.repair)} of full health`,
        `at home and captured bases, a new one after ${s(CRATE.every)}`,
      ],
      [
        'Supply drop',
        `The same crate on a parachute, anywhere on the map. Gone ${s(DROP.lasts)} after landing`,
        `every ${s(DROP.every)}`,
      ],
    ],
  );

const stealth = () =>
  table(
    ['', 'Distance', 'Time'],
    [
      ['Detected at once', `within ${m(STEALTH.near)}`, NONE],
      ['Detected after a moment', `within ${m(STEALTH.far)}`, s(STEALTH.seconds)],
      [
        'Joining the enemy you hit, or that detected you',
        `within ${m(STEALTH.help)} of it`,
        `for ${s(STEALTH.huntFor)}`,
      ],
    ],
  );

/** The same rule as in guns.js: armour stops most of a bullet, a little less of a shell. Guided missiles ignore it. */
const hitsToDestroy = (foe, hp, { dmg, shell, guided }) =>
  Math.ceil(hp / (guided ? dmg : dmg * (foe.plate + (shell ? 0.12 : 0))) - 1e-9);

const healthOf = (foe, level) => foe.hp * (foe.boss ? 0.7 + level.hp * 0.4 : level.hp);
const fighters = () => Object.entries(FOES).filter(([, foe]) => !foe.prop);

const enemies = (level) =>
  table(
    ['Enemy', 'Health', 'Armour stops', 'Speed', 'Sees up to'],
    [
      ...fighters().map(([, foe]) => [
        foe.name,
        Math.round(healthOf(foe, level)),
        pct(1 - foe.plate),
        foe.speed ? kmh(foe.speed + (foe.boss ? level.goliath : 0)) : 'parked',
        m(foe.see),
      ]),
    ],
  );

const hits = (level) => {
  const guns = [
    ['Helicopter gun', { dmg: GUNS.hawk.dmg }],
    ['Tank machine gun', { dmg: GUNS.mg.dmg }],
    ['Ghost machine gun', { dmg: GUNS.heavyMg.dmg }],
    ['Cannon', { dmg: GUNS.cannon.dmg, shell: true }],
    ['Small missile', { dmg: SMALL_MISSILE.dmg, shell: true }],
    ['Guided missile', { dmg: GUIDED.dmg, guided: true }],
  ];
  return table(
    ['Enemy', ...guns.map(([name]) => name)],
    fighters().map(([, foe]) => [
      foe.name,
      ...guns.map(([, gun]) => hitsToDestroy(foe, healthOf(foe, level), gun)),
    ]),
  );
};

const burst = (gun, rate) =>
  gun.burst
    ? `${gun.burst[0]} rounds in ${s(gun.burst[0] * gun.every * rate)}, then ${s(gun.burst[1] * rate)} pause`
    : each(gun.every * rate);
const aims = ({ air, land }) => (air && land ? 'everyone' : air ? 'helicopter' : 'tanks');

const enemyWeapons = (level) => {
  const hurts = (n) => num(n * level.dmg);
  const rows = fighters()
    .filter(([, foe]) => foe.gun)
    .map(([, { name, gun }]) => [name, hurts(gun.dmg), m(gun.range), burst(gun, level.rate), aims(gun)]);
  const { sam } = FOES.sam;
  const { arty } = FOES.arty;
  const { ward } = FOES.ward;
  const { nest } = FOES.nest;
  return table(
    ['Enemy', 'Damage a hit', 'Range', 'Fires', 'Shoots at'],
    [
      ...rows,
      [
        FOES.sam.name,
        hurts(sam.dmg),
        `${m(sam.range)}, only in its sector`,
        `locks in ${s(sam.lock * level.react)}, then every ${s(sam.every * (0.85 + level.react * 0.25))}`,
        'helicopter',
      ],
      [
        FOES.arty.name,
        hurts(arty.dmg),
        `${arty.near} to ${m(arty.range)}`,
        `${arty.shells} shells ${each(arty.every * level.rate)}, ${s(arty.flight)} in the air`,
        'tanks',
      ],
      [FOES.drone.name, hurts(FOES.drone.ram), 'rams you', 'once', 'everyone'],
      [
        FOES.nest.name,
        NONE,
        m(nest.range),
        `${nest.count} drones ${each(nest.every * level.rate)}`,
        'everyone',
      ],
      [FOES.ward.name, NONE, m(ward.range), `one missile ${each(ward.every)}`, 'your missiles'],
      [FOES.jammer.name, NONE, `${m(FOES.jammer.jam)}, only in its sector`, 'always', 'your laser'],
    ],
  );
};

const samMissile = () =>
  `<p>SAM missiles turn ${num(SAM.turn)} radians a second and keep coming for ${s(SAM.memory)} after losing sight of the helicopter.</p>`;

const goliath = (level) => {
  const foe = FOES.goliath;
  const { cannon, flak, shells, sam, wards, recharge, faster } = GOLIATH_ARMS;
  const hurts = (n) => num(n * level.dmg);
  const speed = foe.speed + level.goliath;
  const escorts = (type) => GOLIATH_CONVOY.units.filter((u) => u.type === type).length;
  return (
    table(
      ['Weapon', 'Damage a hit', 'Range', 'Fires'],
      [
        ['2 cannons', hurts(cannon.dmg), m(foe.reach.land), burst(cannon, level.rate)],
        ['2 flak guns', hurts(flak.dmg), m(foe.reach.air), burst(flak, level.rate)],
        [
          'Main gun',
          hurts(shells.dmg),
          'any tank it sees',
          `${shells.count} shells ${each(shells.every * level.rate)}`,
        ],
        ['SAM missile', hurts(sam.dmg), 'helicopter in sight', each(sam.every * level.react + 4)],
      ],
    ) +
    table(
      ['Goliath', ''],
      [
        ['Speed', `${kmh(speed)}, ${kmh(speed * faster)} below half health`],
        [
          'Point defence',
          `stops ${wards[0]} missiles, ${wards[1]} below half health. Back after ${s(recharge)}`,
        ],
        [
          'Arrives',
          `${s(GOLIATH_DELAY)} after the last wave is beaten, at most ${s(GOLIATH_LATEST + GOLIATH_DELAY)} after the last capture`,
        ],
        [
          'Drive to home base',
          `about ${m(GOLIATH_START.road)} of road, ${Math.round(GOLIATH_START.road / speed / 6) / 10} minutes`,
        ],
        [
          'Convoy',
          `guards, ${escorts('ward')} missile defences and ${escorts('jammer')} jammers. All must be destroyed to win`,
        ],
        ['Takes home base', `after ${s(HOME_HOLD)} in the ring`],
        [
          'Calls for help',
          `at ${GOLIATH_CALLS.map((c) => pct(c.at)).join(', ')} health with a Ghost, else once at 50%`,
        ],
      ],
    )
  );
};

const difficulty = (level) => {
  const levels = Object.values(DIFFICULTY);
  const row = (name, show) => [name, ...levels.map(show)];
  return table(
    ['Compared with the base values', ...levels.map((l) => (l === level ? `${l.name} (yours)` : l.name))],
    [
      row('Enemy health', (l) => pct(l.hp)),
      row('Enemy damage', (l) => pct(l.dmg)),
      row('Time between enemy shots', (l) => pct(l.rate)),
      row('Enemy aiming error', (l) => pct(l.aim)),
      row('Enemy reaction time', (l) => pct(l.react)),
      row('Number of enemies', (l) => pct(l.count)),
      row('Number of enemies with a Ghost', (l) => pct(l.count * TRIO)),
      row('Goliath’s speed', (l) => kmh(FOES.goliath.speed + l.goliath)),
    ],
  );
};

const waves = (level) => {
  const size = (squad, trio) =>
    Math.max(2, Math.round(squad.length * level.count * (trio ? TRIO * WAVE.trio : 1)));
  const sum = (plan, trio) => plan.reduce((n, p) => n + size(p.squad, trio) + p.gunships, 0);
  return (
    table(
      ['Wave', 'Groups', 'They set off after', 'Enemies, 2 players', 'With a Ghost', 'Of them gunships'],
      WAVES.map((plan, i) => [
        i + 1,
        plan.length,
        plan.map((p) => s(p.after)).join(', '),
        sum(plan, false),
        sum(plan, true),
        plan.reduce((n, p) => n + p.gunships, 0),
      ]),
    ) +
    table(
      ['Wave vehicles', ''],
      [
        ['Health', `${more(WAVE.tough)} compared with the table of enemies`],
        ['Time between shots', more(WAVE.fire)],
        ['Top speed', kmh(WAVE.pace)],
        ['Gun trucks and armoured cars', `leave the road to attack anyone within ${m(WAVE.hunt)}`],
        ['Take home base', `after ${s(WAVE.capture)} there`],
      ],
    )
  );
};

const bases = () =>
  table(
    ['Rule', ''],
    [
      [
        'Hack a radio tower',
        `${HACK.wires} wires in ${s(HACK.seconds)}, from at most ${m(HACK.reach)} away. A mistake costs everyone ${pct(HACK.penalty)} of full health`,
      ],
      ['Capture a base', `Tank within ${m(ZONE)} of the flag for ${s(CAPTURE.seconds)}`],
      ['Come back after being destroyed', `${s(RESPAWN)}, then nothing hurts you for ${s(SAFE)}`],
      ['Mines', `${pct(MINE.least)} to ${pct(MINE.most)} of a tank's health`],
      [
        'Fuel tanks',
        `${FOES.fuel.blast.dmg} damage to enemies and up to ${FOES.fuel.blast.toPlayers} to you within ${m(FOES.fuel.blast.r)}`,
      ],
      [
        'Stopped supply run',
        `Its sector fires ${pct(SUPPLY.slower)} slower, up to ${pct(SUPPLY.slower * SUPPLY.most)}`,
      ],
      [
        'Side jobs',
        `A new one every ${s(SIDE_JOB.every)}. Scouts wait ${s(SIDE_JOB.scouts)}, a convoy is open for ${s(SIDE_JOB.convoy)}`,
      ],
      [
        'Bonus objectives',
        `${Object.values(BONUSES)
          .map((b) => b.text)
          .join('; ')}`,
      ],
    ],
  );

const weather = () =>
  table(
    ['Weather', 'Sight', 'Thermal sight', 'Laser reach', 'Wind', 'Tanks off the road', 'Lasts'],
    Object.values(WEATHER).map((w) => [
      w.name,
      pct(w.sight),
      pct(w.thermal),
      m(w.laser),
      w.wind ? kmh(w.wind) : 'none',
      `${pct(1 - (1 - DRIVE.mud) * w.mud)} speed`,
      `${w.lasts[0]} to ${s(w.lasts[1])}`,
    ]),
  ) +
  table(
    ['Night and storms', ''],
    [
      ['Night', `You see ${pct(NIGHT.sight)} as far without thermal, enemies ${pct(NIGHT.enemySight)}`],
      ['Dynamic time', `${s(NIGHT.day)} day, ${s(NIGHT.night)} night, ${s(NIGHT.change)} for each change`],
      [
        'Lightning',
        `${WEATHER.storm.bolt} damage after ${s(WEATHER.storm.charge)} above ${m(WEATHER.storm.ceiling)} in a storm`,
      ],
    ],
  );

const ground = () =>
  table(
    ['Where', 'Tank speed'],
    [
      ['Main road', pct(DRIVE.road)],
      ['Dirt road', pct(DRIVE.track)],
      ['Thick forest', pct(DRIVE.forest)],
      ['Deepest water it can enter', `${pct(DRIVE.wade)}, Ghost ${pct(DRIVE.swim)}`],
      ['Steepest climb', `at least ${pct(DRIVE.slowest)}`],
    ],
  ) +
  table(
    ['How far enemies see you', 'Of their normal sight'],
    [
      ['Helicopter under 14 m', pct(NOTICE.low)],
      ['Helicopter in between', pct(NOTICE.middle)],
      ['Helicopter above 60 m', pct(NOTICE.high)],
      ['Tank parked', pct(NOTICE.parked)],
      ['Tank moving', pct(NOTICE.moving)],
      ['Once they are alarmed', pct(NOTICE.awake)],
      ['While you shoot', `another ${more(NOTICE.loud)}`],
    ],
  );

const upgrades = () =>
  table(
    ['Vehicle', 'Upgrade', 'Effect', 'Times'],
    [
      ['Helicopter', UPGRADES.hawk],
      ['Tank', UPGRADES.hammer],
      ['Ghost', UPGRADES.ghost],
    ].flatMap(([name, list]) => Object.values(list).map((u, i) => [i ? '' : name, u.name, u.text, u.levels])),
  );

const GIVES = {
  escort: `An escort tank, or ${pct(REWARD.armour)} more health for both tanks with a Ghost`,
  drone: 'A drone that flies with the helicopter',
  health: 'Full health for everyone',
  rapid: `All your guns fire ${pct(1 / REWARD.pace - 1)} faster`,
  ammo: `${REWARD.missiles} more missile for the tank and helicopter, ${REWARD.rounds} more helicopter rounds, slower overheating for the Ghost`,
  intel: 'Every hidden find and the target sector on your map',
};

const finds = () =>
  table(
    ['Find', 'Gives', 'Takes'],
    Object.values(FINDS)
      .filter((find) => !find.secret)
      .map((find) => [find.name, GIVES[find.gives], s(find.seconds)]),
  );

/** Every section: its title and what fills it. The current difficulty is worked into the enemies' values. */
const SECTIONS = [
  ['Your vehicles', vehicles],
  ['Your weapons', weapons],
  ['Gear', gear],
  ['Escort and drone', helpers],
  ['Ghost stealth', stealth],
  ['Enemies', enemies],
  ['Hits to destroy', hits],
  ['Enemy weapons', (level) => enemyWeapons(level) + samMissile()],
  ['Goliath', goliath],
  ['Difficulty', difficulty],
  ['Attack waves', waves],
  ['Bases and rules', bases],
  ['Weather and night', weather],
  ['Driving and hiding', ground],
  ['Upgrades', upgrades],
  ['Hidden finds', finds],
];

/** Titles of the sections whose values depend on the difficulty. */
const SCALED = new Set(['Enemies', 'Hits to destroy', 'Enemy weapons', 'Goliath', 'Attack waves']);

/** The whole page. difficulty: a key of DIFFICULTY. */
export function numbersPage(difficulty) {
  const level = DIFFICULTY[difficulty];
  const links = SECTIONS.map(([title], i) => `<button data-jump="${i}">${title}</button>`).join('');
  const body = SECTIONS.map(([title, fill], i) => {
    const note = SCALED.has(title) ? `<small>difficulty: ${level.name}</small>` : '';
    return `<section data-part="${i}"><h3>${title}${note}</h3>${fill(level)}</section>`;
  }).join('');
  return `<div class="numbers"><nav aria-label="Sections">${links}</nav>${body}</div>`;
}
