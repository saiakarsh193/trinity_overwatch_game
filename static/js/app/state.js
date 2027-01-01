// What the lobby, the match and the menus share: who is playing, the saved options and the current screen.
import * as THREE from 'three';
import { Input } from '../input.js';
import { DIFFICULTY, LENGTH, TIME_CHOICES, WEATHER_CHOICES } from '../sim/config.js';
import { Hud } from '../ui/hud.js';

export const $ = (id) => document.getElementById(id);

const SAVE_KEY = 'hawkHammer1';

/** The parts that change while the page is open. */
export const app = {
  screen: 'loading', // loading, menu, play, pause, leave, map, settings or over
  settingsFrom: 'menu', // the screen that settings opened over
  game: null,
  stage: null,
  result: null,
  seats: [], // { id: input device, role: vehicle, n: player number }
  solo: null, // the vehicle being driven when one person plays alone
  mapBy: null, // the device that opened the shared map
  chooser: null, // the device that pressed a menu button
  online: null, // the room this browser is in, see online.js
  solids: 0, // buildings on the battlefield before a match adds its own
  row: 0, // highlighted lobby row
  width: 0,
  height: 0,
  scale: 1, // resolution scale, lowered when frames are slow
  slow: 0, // smoothed frame time in ms
  lastFrame: 0,
  nextBeep: 0,
  rebuildTimer: null,
};

/** The one vehicle this screen follows, or null when several players share it. */
export const viewer = () => app.solo || app.online?.role || null;

export const ROLES = ['hawk', 'hammer', 'ghost'];

export const ROLE_NAMES = { hawk: 'Helicopter', hammer: 'Tank', ghost: 'Ghost' };

const saved = (() => {
  try {
    return JSON.parse(localStorage[SAVE_KEY]) || {};
  } catch {
    return {};
  }
})();

export const options = {
  difficulty: 'medium',
  length: 'standard',
  time: 'cycle',
  weather: 'changing',
  split: 'side',
  sens: { hawk: 100, hammer: 100 },
  assist: true,
  buzz: true,
  stats: true, // the small line with frame rate and ping
  fps: 60, // most frames a second during a match, 0 for no limit
  volume: 100,
  seed: 1 + Math.floor(Math.random() * 9999),
  invert: {},
  ...saved,
};
if (saved.time && !saved.weather) {
  options.time = 'cycle'; // options saved before time of day could change
}
options.sens = { hawk: 100, hammer: 100, ghost: 100, ...options.sens };
for (const [k, all] of [
  ['difficulty', DIFFICULTY],
  ['length', LENGTH],
  ['time', TIME_CHOICES],
  ['weather', WEATHER_CHOICES],
]) {
  if (!all[options[k]]) {
    options[k] = Object.keys(all)[k === 'difficulty' ? 1 : 0];
  }
}

export const save = () => {
  localStorage[SAVE_KEY] = JSON.stringify(options);
};

export const renderer = new THREE.WebGLRenderer({
  canvas: $('game'),
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;
renderer.toneMapping = THREE.CustomToneMapping; // the film look in render/atmosphere.js
renderer.info.autoReset = false;

export const input = new Input();

export const hud = new Hud($('hud'));
