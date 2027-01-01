// The frame loop: read controllers, step the match, draw every view.
import * as audio from '../audio.js';
import { chooseButton } from './choice.js';
import { clearPresses, readControls } from './controls.js';
import { reactTo } from './feedback.js';
import { arrangePanes, panes, resize, visibleScreen } from './layout.js';
import { updateLobby } from './lobby.js';
import {
  askToLeave,
  backToLobby,
  cancelLeave,
  closeSharedMap,
  openSharedMap,
  pauseMatch,
  resumeMatch,
  startMatch,
} from './match.js';
import { openSettings, settingsScreen } from './options.js';
import { app, hud, input, options, renderer, viewer } from './state.js';
import { beginStats, endStats } from './stats.js';
import { labels } from '../input.js';
import { flaresWork, flat } from '../sim/geometry.js';
import { STEP } from '../sim/game.js';
import { SHARED } from '../ui/full-map.js';

/** Is nobody looking at this page? A host's match still goes on then. */
const unseen = () => document.hidden && !window.hawkHammer.manual;

/** One frame. Each screen handles its own buttons and may switch to another screen. */
export function tick(now = performance.now()) {
  const passed = (now - app.lastFrame) / 1000 || 0.016;
  const dt = Math.min(0.05, Math.max(0.001, passed)); // resuming can put lastFrame just ahead of now
  app.lastFrame = now;
  const began = performance.now();
  beginStats();
  input.poll();
  const screens = {
    menu: tickMenu,
    play: tickMatch,
    pause: tickPause,
    leave: tickLeave,
    map: tickSharedMap,
    settings: tickSettings,
    over: tickResults,
  };
  const changedScreen = screens[app.screen]?.(dt);
  if (!changedScreen) {
    drawScreen(dt);
  }
  endStats(performance.now() - began, passed * 1000);
}

/** The slow flight over the map behind the lobby. */
function flyOverMap(dt) {
  app.stage.tour(dt, app.width / app.height);
  app.stage.update(dt);
}

function tickMenu(dt) {
  updateLobby();
  if (app.screen === 'menu') {
    flyOverMap(dt);
  }
}

function tickSettings(dt) {
  settingsScreen.tick(input.devices);
  if (visibleScreen() === 'menu') {
    flyOverMap(dt);
  }
}

function tickMatch(dt) {
  const { online } = app;
  if (online) {
    app.seats[0].id = online.followDevice();
  }
  const missing = app.seats.find((s) => !input.devices.has(s.id));
  if (missing) {
    pauseMatch(`Controller ${+missing.id.slice(3) + 1} disconnected. Reconnect it to carry on`);
    return true;
  }
  const busy = {}; // vehicles whose player is using the map
  for (const seat of app.seats) {
    const device = input.devices.get(seat.id);
    if (device.hit.pause) {
      askToPause();
      return true;
    }
    handleMapButtons(seat, device, busy, dt);
  }
  const game = app.game;
  const controls = readControls(busy);
  if (online && !online.isHost) {
    online.step(dt, controls[online.role]);
  } else {
    playRules(dt, controls);
  }
  game.events.splice(0).forEach(reactTo);
  if (app.screen === 'play' && !unseen()) {
    app.stage.update(dt);
    hud.update(dt);
    playMotors(game);
    audio.weather(game.weather.rain, Math.hypot(game.weather.push.x, game.weather.push.z));
    playWarnings(game, dt);
  }
}

/** Run the match here: for a shared screen, or as the host of a room. */
function playRules(dt, controls) {
  const { game, online } = app;
  online?.addControls(controls, dt);
  const steps = Math.max(1, Math.ceil(dt / STEP));
  for (let i = 0; i < steps && !game.over; i++) {
    game.update(dt / steps, controls);
    Object.values(controls).forEach(clearPresses);
  }
  online?.publish(game.events);
}

const askToPause = () => (app.online ? app.online.pause() : pauseMatch());

const askToResume = () => (app.online ? app.online.resume() : resumeMatch());

/** Open, close and move around the full map. A player on their own swaps vehicle with the same button. */
function handleMapButtons(seat, device, busy, dt) {
  const role = app.solo || seat.role;
  const { hit } = device;
  const player = app.game[role];
  const choosing = player.hp <= 0 && player.wait !== null; // picking a base to come back at
  if (app.game.wires?.by === player) {
    hud.mapOpen[role] = false; // the wires use these buttons
  } else if (hit.back && app.solo) {
    app.solo = app.solo === 'hawk' ? 'hammer' : 'hawk';
    app.seats[0].role = app.solo;
    arrangePanes();
    audio.play('click');
  } else if (choosing) {
    hud.mapOpen[role] = false;
  } else if (hit.map || hit.back || (hit.b && hud.mapOpen[role])) {
    busy[role] = true;
    hud.toggleMap(role, app.game);
    audio.play('click');
  } else if (hud.mapOpen[role]) {
    busy[role] = true;
    hud.mapInput(role, device, dt, app.game);
  }
}

/** Engine sound for the helicopter and the busiest tank. A solo player mostly hears their own. */
function playMotors(game) {
  const heli = game.hawk;
  const own = viewer();
  const busiest = (a, b) => (b.hp > 0 && (a.hp <= 0 || Math.abs(b.speed) > Math.abs(a.speed)) ? b : a);
  const tank = game.tanks.find((t) => t.kind === own) || game.tanks.reduce(busiest);
  let rotor = 0;
  if (heli.hp > 0) {
    const nearness = own && own !== 'hawk' ? 60 / (60 + flat(heli, tank)) : 1;
    rotor = nearness * (0.7 + Math.hypot(heli.vx, heli.vz) / 150 + Math.abs(heli.turnRate) * 0.09);
  }
  let motor = 0;
  if (tank.hp > 0) {
    motor = (own === 'hawk' ? 0.15 : 1) * (0.35 + Math.abs(tank.speed) / 20);
  }
  audio.engines(rotor, motor);
}

/** Beeps while a launcher is locking on to the helicopter, faster once a missile is in the air. */
function playWarnings(game, dt) {
  app.nextBeep -= dt;
  if (app.nextBeep >= 0 || (app.online && app.online.role !== 'hawk')) {
    return;
  }
  const heli = game.hawk;
  const inbound = game.missiles.filter((m) => m.foe && m.target === heli);
  if (inbound.some((m) => flaresWork(m, heli))) {
    audio.play('flareNow');
    app.nextBeep = 0.09;
  } else if (inbound.length) {
    audio.play('missileWarn');
    app.nextBeep = 0.16;
  } else if (heli.hp > 0 && game.time - (heli.painted ?? -9) < 0.4) {
    audio.play('lockWarn');
    app.nextBeep = 0.45;
  } else {
    app.nextBeep = 0.1;
  }
}

function tickPause() {
  const everyoneBack = !!app.online || app.seats.every((s) => input.devices.has(s.id));
  for (const [id, device] of input.devices) {
    const { hit } = device;
    const seat = app.online ? app.seats[0] : app.seats.find((s) => s.id === id);
    if (!seat && everyoneBack) {
      continue; // someone who is not playing
    }
    if (chooseButton('pause', device)) {
      return true;
    }
    if (hit.pause && everyoneBack) {
      askToResume();
      return true;
    }
    if (hit.back) {
      askToLeave();
      return true;
    }
    if (hit.y) {
      openSettings(viewer() || seat?.role);
      return true;
    }
    if (hit.x) {
      openSharedMap(id);
      return true;
    }
  }
}

/** "Are you sure?" before leaving. Pressing the button that opened it again does nothing. */
function tickLeave() {
  const everyoneBack = !!app.online || app.seats.every((s) => input.devices.has(s.id));
  for (const [id, device] of input.devices) {
    if (!app.online && everyoneBack && !app.seats.some((s) => s.id === id)) {
      continue; // someone who is not playing
    }
    if (chooseButton('leave', device)) {
      return true;
    }
    if (device.hit.b || device.hit.pause) {
      cancelLeave();
      return true;
    }
    if (device.hit.y) {
      backToLobby();
      return true;
    }
  }
}

/** The shared map of a paused match. Every player can move it. */
function tickSharedMap(dt) {
  hud.clock += dt;
  if (app.online) {
    app.seats[0].id = app.mapBy = app.online.followDevice();
  }
  for (const seat of app.seats) {
    const device = input.devices.get(seat.id);
    const hit = device?.hit || {};
    if (hit.b || hit.pause || hit.back || hit.map) {
      closeSharedMap();
      return true;
    }
    if (device) {
      hud.mapInput(SHARED, device, dt, app.game, viewer() || seat.role);
    }
  }
}

function tickResults(dt) {
  app.stage.update(dt);
  if (app.online && !app.online.isHost) {
    return false; // the host decides what comes next
  }
  for (const device of input.devices.values()) {
    const { hit } = device;
    if (chooseButton('over', device)) {
      return true;
    }
    if (hit.start) {
      backToLobby();
      startMatch();
      return true;
    }
    if (hit.b) {
      backToLobby();
      return true;
    }
  }
}

function drawScreen(dt) {
  if (!app.stage || unseen()) {
    return;
  }
  renderer.info.reset();
  hud.clear();
  if (visibleScreen() === 'menu') {
    const c = app.stage.cams.free;
    app.stage.draw('free', { x: 0, y: 0, w: app.width, h: app.height });
    return c;
  }
  if (app.screen === 'map') {
    const { id, role } = app.seats.find((s) => s.id === app.mapBy) || app.seats[0];
    hud.drawSharedMap(app.game, app.width, app.height, labels(id), viewer() || role);
    return;
  }
  const list = panes();
  for (const p of list) {
    const cam = app.stage.aim(p.kind, p.w / p.h, app.screen === 'play' ? dt : 0);
    const o = { x: p.x, y: app.height - p.y - p.h, w: p.w, h: p.h };
    app.stage.draw(p.kind, o);
    if (app.screen === 'play' && !p.inset) {
      const s = app.seats.find((q) => q.role === p.kind) || app.seats[0];
      hud.draw(app.game, p.kind, cam, p, s.id, app.solo);
    }
    const t = document.querySelector(`#tints [data-kind=${p.kind}]`);
    const view = app.game[p.kind];
    const open = hud.mapOpen[p.kind] || view.hp <= 0;
    t?.classList.toggle('hot', !!view.thermal && !open);
  }
}

/** Seconds of steady frames before a higher resolution is tried. Doubles each time that turns out too slow. */
let patience = 8;
let steady = 0;

/** Lower the resolution a step when frames stay slow, raise it again when they have been on time for a while. */
function adaptResolution(ms) {
  app.slow = app.slow * 0.97 + ms * 0.03;
  steady = app.slow < 18.5 ? steady + ms / 1000 : 0;
  const slower = app.slow > 21 && app.scale > 0.6;
  if (!slower && !(steady > patience && app.scale < 1)) {
    return;
  }
  if (slower) {
    patience = Math.min(240, patience * 2);
  }
  app.scale = Math.min(1, app.scale + (slower ? -0.1 : 0.1));
  app.slow = 14;
  steady = 0;
  resize();
}

/** Frames a second for the scene behind the lobby, the pause menu and other screens. More would only heat the computer. */
const IDLE_FPS = 30;
let due = 0; // when the next frame may be drawn

/** Is it too early for another frame? Screens can be much faster than the game needs to be. */
function tooSoon(now) {
  const fps = ['play', 'map'].includes(app.screen) ? options.fps : IDLE_FPS;
  if (!fps) {
    return false;
  }
  const every = 1000 / fps - 0.2; // a touch faster, so a screen of exactly this speed never misses one
  if (now < due - 3) {
    return true;
  }
  due = due + every < now - every ? now : due + every; // one late frame does not delay the next
  return false;
}

/** Browsers stop drawing hidden pages, and slow down their timers. A host's match goes on for the others, so a worker keeps time. */
export function keepHosting() {
  const code = 'setInterval(() => postMessage(0), 33)';
  const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  worker.onmessage = () => {
    if (document.hidden && app.online?.isHost && app.online.match && !window.hawkHammer.manual) {
      tick(performance.now());
    }
  };
}

export function frame(now) {
  requestAnimationFrame(frame);
  if (window.hawkHammer.manual || tooSoon(now)) {
    return;
  }
  if (app.screen === 'play') {
    adaptResolution(Math.min(60, now - app.lastFrame));
  }
  tick(now);
}
