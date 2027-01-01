// The rows on the settings screen, and opening and closing it.
import * as audio from '../audio.js';
import { arrangePanes, splitOption } from './layout.js';
import { showLobby } from './lobby.js';
import { ROLE_NAMES, app, input, options, save } from './state.js';
import { Settings } from '../ui/settings.js';

const toggleOption = (k) => ({
  get: () => (options[k] ? 'On' : 'Off'),
  step: () => {
    options[k] = !options[k];
  },
});

const lookSpeedOption = (r) => ({
  name: `${ROLE_NAMES[r]} look speed`,
  get: () => `${options.sens[r]}%`,
  step: (d) => {
    options.sens[r] = Math.min(200, Math.max(40, options.sens[r] + d * 10));
  },
});

const invertOption = (r) => ({
  name: `${ROLE_NAMES[r]} look up/down`,
  get: () => (options.invert[r] ? 'Inverted' : 'Normal'),
  step: () => {
    options.invert[r] = !options.invert[r];
  },
});

export function applyOptions() {
  audio.volume(options.volume / 100);
  input.still = !options.buzz;
  save();
}

export const settingsScreen = new Settings(
  [
    lookSpeedOption('hawk'),
    lookSpeedOption('hammer'),
    lookSpeedOption('ghost'),
    invertOption('hawk'),
    invertOption('hammer'),
    invertOption('ghost'),
    { name: 'Gun assist', ...toggleOption('assist'), get: () => (options.assist ? 'Light' : 'Off') },
    { name: 'Vibration', ...toggleOption('buzz') },
    {
      name: 'Volume',
      get: () => `${options.volume}%`,
      step: (d) => {
        options.volume = Math.min(100, Math.max(0, options.volume + d * 10));
      },
    },
    { name: 'Screen split', ...splitOption },
    {
      name: 'Frame rate limit',
      get: () => options.fps || 'None',
      step: (d) => {
        const all = [60, 120, 0];
        options.fps = all[(all.indexOf(options.fps) + d + all.length) % all.length];
      },
    },
    { name: 'Performance line', ...toggleOption('stats') },
  ],
  () => {
    applyOptions();
    audio.play('click');
  },
  () => {
    app.screen = app.settingsFrom;
    audio.play('click');
    arrangePanes();
    if (app.screen === 'menu') {
      showLobby();
    }
  },
  () => options.difficulty,
);

export function openSettings(role) {
  if (app.screen !== 'menu' && app.screen !== 'pause') {
    return;
  }
  app.settingsFrom = app.screen;
  app.screen = 'settings';
  audio.play('click');
  settingsScreen.open(role);
  arrangePanes();
}
