// Starting, pausing and finishing a match.
import * as audio from '../audio.js';
import { buildBattlefield } from './battlefield.js';
import { highlight } from './choice.js';
import { arrangePanes, threePlayers } from './layout.js';
import { showLobby } from './lobby.js';
import { leaveRoom } from './online.js';
import { $, app, hud, options, viewer } from './state.js';
import { labels } from '../input.js';
import { SHARED } from '../ui/full-map.js';

export function startMatch() {
  const { online } = app;
  if (app.screen !== 'menu' || !(online ? online.isHost && online.canStart : app.seats.length)) {
    return;
  }
  if (app.rebuildTimer) {
    clearTimeout(app.rebuildTimer);
    buildBattlefield();
    $('map').classList.remove('busy');
  }
  audio.unlock();
  app.solo = !online && app.seats.length === 1 ? app.seats[0].role : null;
  app.game.begin(app.stage.places.pad, { ...options, tanks: threePlayers() ? 2 : 1 });
  enterMatch();
  online?.startHosting();
}

/** Show the match that is ready in app.game. */
export function enterMatch() {
  if (app.online) {
    app.seats = [{ id: app.online.device, role: app.online.role, n: 0 }];
    app.lastFrame = performance.now();
  }
  hud.reset(hud.map);
  app.screen = 'play';
  audio.play('go');
  audio.ambience('wind');
  arrangePanes();
  const tip = (r, t) => hud.note(r, t, '');
  const k = (r) => labels(app.seats.find((s) => s.role === r)?.id || app.seats[0].id);
  tip('hawk', `Hold ${k('hawk').item} to laser a target. ${k('hawk').a} locks on`);
  for (const r of app.game.tanks.map((t) => t.kind)) {
    tip(
      r,
      r === 'ghost'
        ? `Find jammers with ${k(r).x}. ${k(r).a} locks on, ${k(r).rb} fires a small missile`
        : `${k(r).a} locks on. When the laser is ready, launch with ${k(r).rb}`,
    );
  }
}

export function showResults() {
  app.result = app.game.over;
  app.screen = 'over';
  highlight('over');
  document.exitPointerLock?.();
  audio.quiet();
  audio.play(app.result.won ? 'win' : 'lose');
  $('winner').textContent = app.result.won ? 'Operation complete' : 'Operation failed';
  $('why').textContent = app.result.why;
  const mm = `${Math.floor(app.result.time / 60)}:${`${Math.floor(app.result.time % 60)}`.padStart(2, '0')}`;
  $('again').hidden = $('lobby').hidden = !!app.online && !app.online.isHost;
  $('overWait').hidden = !$('again').hidden;
  $('table').innerHTML = [
    ['Time', mm],
    ['Sectors taken', `${app.result.bases} of ${app.result.total}`],
    ['Enemies destroyed', app.result.kills],
    ['Missiles on target', `${app.result.hits} of ${app.result.launched}`],
    ['Fused hits', app.result.fused],
    ['Vehicles lost', app.result.lost],
    ['Bonus objectives', `${app.result.bonuses} of ${app.result.total}`],
    ['Hidden finds', `${app.result.finds} of ${app.result.findsTotal}`],
  ]
    .map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`)
    .join('');
  arrangePanes();
}

/** Ask before leaving a running match, because it cannot be picked up again. The match stays paused meanwhile. */
export function askToLeave() {
  const guest = app.online && !app.online.isHost;
  app.screen = 'leave';
  $('leaveTitle').textContent = guest ? 'Leave the room?' : 'End this match?';
  $('leaveWhy').textContent = guest
    ? 'The match goes on without you. You can rejoin with the room code.'
    : app.online
      ? 'It ends for everyone in the room, and the progress is lost.'
      : 'You will lose your progress in this match.';
  $('leaveYes').firstChild.textContent = guest ? 'Leave ' : 'End match ';
  highlight('leave');
  audio.play('click');
  arrangePanes();
}

export function cancelLeave() {
  app.screen = 'pause';
  highlight('pause');
  audio.play('click');
  arrangePanes();
}

/** Leave the match for the lobby. In a room, the host takes everyone along and a guest leaves on their own. */
export function backToLobby() {
  if (app.online && !app.online.isHost) {
    leaveRoom();
    return;
  }
  app.online?.endMatch();
  leaveMatch();
}

export function leaveMatch() {
  app.screen = 'menu';
  app.solo = null;
  audio.quiet();
  audio.ambience('');
  buildBattlefield();
  arrangePanes();
  showLobby();
}

export function pauseMatch(why = '') {
  if (app.screen !== 'play') {
    return;
  }
  app.screen = 'pause';
  $('pauseWhy').textContent = why;
  $('quit').firstChild.textContent = app.online && !app.online.isHost ? 'Leave the room ' : 'Back to lobby ';
  highlight('pause');
  document.exitPointerLock?.();
  audio.quiet();
  arrangePanes();
}

export function resumeMatch() {
  if (app.screen !== 'pause' && !(app.online && ['map', 'settings', 'leave'].includes(app.screen))) {
    return;
  }
  app.screen = 'play';
  app.lastFrame = performance.now();
  arrangePanes();
}

/** One map across the whole screen while the match is paused. */
export function openSharedMap(id) {
  const seat = app.seats.find((s) => s.id === id) || app.seats[0];
  app.mapBy = seat.id;
  app.screen = 'map';
  hud.startMap(SHARED, app.game[viewer() || seat.role]);
  audio.play('click');
  arrangePanes();
}

export function closeSharedMap() {
  app.screen = 'pause';
  audio.play('click');
  arrangePanes();
}
