// Starts the page: connects the buttons and keys, builds the first battlefield and begins the frame loop.
import * as audio from './audio.js';
import { buildBattlefield } from './app/battlefield.js';
import { resize } from './app/layout.js';
import { showLobby, swapSeats } from './app/lobby.js';
import { frame, keepHosting, tick } from './app/loop.js';
import {
  askToLeave,
  backToLobby,
  cancelLeave,
  openSharedMap,
  pauseMatch,
  resumeMatch,
  startMatch,
} from './app/match.js';
import { returnToRoom } from './app/online.js';
import { setUpOnlineMenu } from './app/online-menu.js';
import { applyOptions, openSettings } from './app/options.js';
import { $, ROLES, app, hud, input, options, renderer, viewer } from './app/state.js';

function toggleFullscreen() {
  audio.unlock();
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
}

// Start page
$('start').onclick = startMatch;
$('swap').onclick = () => swapSeats();
$('settingsOpen').onclick = () => openSettings();
$('howOpen').onclick = () => openSettings('win');
$('full').onclick = toggleFullscreen;
for (const role of ROLES) {
  $(`seat-${role}`).onclick = () => app.online?.takeSeat(role);
}

// Pause screen
$('resume').onclick = () => (app.online ? app.online.resume() : resumeMatch());
$('pauseMap').onclick = () => openSharedMap(app.chooser || app.seats[0].id);
$('pauseSettings').onclick = () =>
  openSettings(viewer() || app.seats.find((s) => s.id === app.chooser)?.role);
$('quit').onclick = askToLeave;
$('leaveNo').onclick = cancelLeave;
$('leaveYes').onclick = backToLobby;

// Results
$('again').onclick = () => {
  backToLobby();
  startMatch();
};
$('lobby').onclick = backToLobby;

// Browsers keep sound off until the first key press or click.
addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.target.matches?.('input')) {
    return;
  }
  if (e.code === 'F11' || (e.code === 'KeyF' && app.screen !== 'play' && !e.repeat)) {
    e.preventDefault();
    toggleFullscreen();
  }
});
$('hud').addEventListener('click', () => {
  if (app.screen === 'play' && (app.online || app.seats.some((s) => s.id === 'kb'))) {
    $('hud').requestPointerLock?.();
  }
});
addEventListener('contextmenu', (e) => {
  if (app.screen === 'play') {
    e.preventDefault();
  }
});
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !app.online) {
    pauseMatch();
  }
});

/** For testing from the browser console. Set manual to true to step frames with tick(). */
window.hawkHammer = {
  get game() {
    return app.game;
  },
  get stage() {
    return app.stage;
  },
  get state() {
    return app.screen;
  },
  get online() {
    return app.online;
  },
  get solo() {
    return app.solo;
  },
  set: options,
  input,
  hud,
  R: renderer,
  tick,
  manual: false,
};

buildBattlefield();
applyOptions();
app.screen = 'menu';
resize();
setUpOnlineMenu();
if (!returnToRoom(options.name || 'Player')) {
  showLobby();
}
keepHosting();
requestAnimationFrame(frame);
