// The start page: joining, seats and match options.
import * as audio from '../audio.js';
import { rebuildSoon } from './battlefield.js';
import { splitOption, threePlayers } from './layout.js';
import { startMatch } from './match.js';
import { showOnlineMenu } from './online-menu.js';
import { openSettings } from './options.js';
import { $, ROLES, app, input, options, save } from './state.js';
import { DIFFICULTY, LENGTH, TIME_CHOICES, WEATHER_CHOICES } from '../sim/config.js';

const cycle = (o, k, by) => {
  const l = Object.keys(o);
  return l[(l.indexOf(k) + by + l.length) % l.length];
};

const LOBBY_ROWS = [
  {
    name: 'Difficulty',
    get: () => DIFFICULTY[options.difficulty].name,
    step: (d) => {
      options.difficulty = cycle(DIFFICULTY, options.difficulty, d);
    },
  },
  {
    name: 'Operation',
    get: () => `${LENGTH[options.length][1]} sectors`,
    step: (d) => {
      options.length = cycle(LENGTH, options.length, d);
      rebuildSoon();
    },
  },
  {
    name: 'Time of day',
    get: () => TIME_CHOICES[options.time],
    step: (d) => {
      options.time = cycle(TIME_CHOICES, options.time, d);
      app.game.startDay(options.time);
    },
  },
  {
    name: 'Weather',
    get: () => WEATHER_CHOICES[options.weather],
    step: (d) => {
      options.weather = cycle(WEATHER_CHOICES, options.weather, d);
      app.game.startWeather(options.weather);
    },
  },
  {
    name: 'Battlefield seed',
    get: () => options.seed,
    random: true, // no arrows: every press picks another one
    step: () => {
      options.seed = 1 + Math.floor(Math.random() * 9999);
      rebuildSoon();
    },
  },
  { name: 'Screen split', ...splitOption, local: true },
];

/** In a room everyone has a full screen, and only the host changes the match. */
const visibleRows = () => LOBBY_ROWS.filter((row) => !app.online || !row.local);

const locked = () => !!app.online && !app.online.isHost;

export function showLobby() {
  $('options').replaceChildren(
    ...visibleRows().map((o, i) => {
      const b = document.createElement('div');
      b.className = `opt${i === app.row && !locked() ? ' on' : ''}${locked() ? ' locked' : ''}`;
      if (o.random) {
        b.innerHTML = `<span>${o.name}</span><button class="roll" title="New random seed">${o.get()}</button>`;
        b.querySelector('button').onclick = () => changeOption(i, 1);
        return b;
      }
      b.innerHTML = `<span>${o.name}</span><button aria-label="Previous ${o.name}">‹</button><b>${o.get()}</b><button aria-label="Next ${o.name}">›</button>`;
      const [l, r] = b.querySelectorAll('button');
      l.onclick = () => changeOption(i, -1);
      r.onclick = () => changeOption(i, 1);
      return b;
    }),
  );
  showOnlineMenu();
  if (app.online) {
    showRoomSeats();
    return;
  }
  $('start').hidden = false;
  const next = ROLES.find((r) => !app.seats.some((s) => s.role === r));
  $('swap').hidden = !app.seats.length;
  for (const role of ROLES) {
    const s = app.seats.find((q) => q.role === role);
    const el = $(`seat-${role}`);
    const who = el.querySelector('.who');
    el.classList.toggle('taken', !!s);
    el.classList.toggle('next', role === next);
    who.textContent = s
      ? `Player ${s.n + 1}, ${s.id === 'kb' ? 'keyboard' : `controller ${+s.id.slice(3) + 1}`}`
      : role === next
        ? 'Press A / ✕ or Space to join'
        : role === 'ghost'
          ? 'Optional third player'
          : 'Open';
    el.querySelector('.inv').textContent = s && options.invert[role] ? 'Look up/down inverted' : '';
  }
  $('start').disabled = !app.seats.length;
  $('start').textContent = app.seats.length === 1 ? 'Practise solo' : 'Start operation';
  $('hint').textContent =
    app.seats.length === 3
      ? 'Menu / Options or Enter starts'
      : app.seats.length === 2
        ? 'Menu / Options or Enter starts'
        : app.seats.length === 1
          ? 'Waiting for player 2. Solo, View / Share swaps vehicles'
          : 'Two or three players. View / Share opens help';
  save();
}

/** The vehicle cards and the start button while in a room. */
function showRoomSeats() {
  const { online } = app;
  $('swap').hidden = true;
  for (const role of ROLES) {
    const el = $(`seat-${role}`);
    const member = online.memberIn(role);
    el.classList.toggle('taken', !!member);
    el.classList.toggle('mine', !!member && role === online.role);
    el.classList.toggle('next', !member);
    el.querySelector('.who').textContent = online.seatText(role);
    el.querySelector('.inv').textContent =
      role === online.role && options.invert[role] ? 'Look up/down inverted' : '';
  }
  $('start').hidden = !online.isHost;
  $('start').disabled = !online.canStart;
  $('start').textContent = 'Start operation';
  $('hint').textContent = online.hint;
}

function changeOption(i, d) {
  if (locked()) {
    return;
  }
  app.row = i;
  visibleRows()[i].step(d);
  app.online?.shareOptions();
  audio.play('click');
  showLobby();
}

function joinGame(id) {
  if (app.seats.some((s) => s.id === id) || app.seats.length >= 3) {
    return;
  }
  const role = ROLES.find((r) => !app.seats.some((s) => s.role === r));
  const n = [0, 1, 2].find((k) => !app.seats.some((s) => s.n === k));
  app.seats.push({ id, role, n });
  audio.play('join');
  input.rumble(id, 0.3, 0.6, 120);
  showLobby();
}

/** Change seats. With three players the one who pressed takes the next seat and that player takes theirs. */
export function swapSeats(seat) {
  const all = ROLES.slice(0, Math.max(2, app.seats.length));
  const next = (r) => all[(all.indexOf(r) + 1) % all.length];
  if (seat && threePlayers()) {
    const to = next(seat.role);
    app.seats.find((s) => s.role === to).role = seat.role;
    seat.role = to;
  } else {
    for (const s of app.seats) {
      s.role = next(s.role);
    }
  }
  audio.play('click');
  showLobby();
}

/** After someone leaves, nobody stays in the second tank while another seat is free. */
function fillEmptySeats() {
  const s = app.seats.find((q) => q.role === 'ghost');
  if (s && app.seats.length < 3) {
    s.role = ['hammer', 'hawk'].find((r) => !app.seats.some((q) => q.role === r));
  }
}

/** Buttons in a room. Every controller here belongs to the same player. */
function updateRoomLobby() {
  const { online } = app;
  for (const { hit } of input.devices.values()) {
    if (hit.back) {
      return openSettings(online.role);
    }
    if (hit.start) {
      return startMatch();
    }
    if (hit.ok && !online.role) {
      online.takeFreeSeat();
    }
    if (hit.x) {
      online.nextSeat();
    }
    if (hit.y && online.role) {
      options.invert[online.role] = !options.invert[online.role];
      audio.play('click');
      showLobby();
    }
    chooseRow(hit);
  }
}

/** Up and down pick a row, left and right change it. */
function chooseRow(hit) {
  if (locked()) {
    return;
  }
  const rows = visibleRows();
  app.row = Math.min(app.row, rows.length - 1);
  if (hit.lu || hit.ld) {
    app.row = (app.row + (hit.ld ? 1 : rows.length - 1)) % rows.length;
    audio.play('click');
    showLobby();
  }
  const { random } = rows[app.row];
  if (random && (hit.a || hit.ok)) {
    changeOption(app.row, 1);
  } else if (!random && (hit.ll || hit.lr)) {
    changeOption(app.row, hit.lr ? 1 : -1);
  }
}

export function updateLobby() {
  if (document.activeElement?.matches('input')) {
    return; // typing a name or a code
  }
  if (app.online) {
    updateRoomLobby();
    return;
  }
  for (const [id, d] of input.devices) {
    const seat = app.seats.find((s) => s.id === id);
    const hit = d.hit;
    if (hit.back) {
      return openSettings(seat?.role);
    }
    if (!seat && hit.ok) {
      joinGame(id);
      continue;
    }
    if (hit.start) {
      if (!seat) {
        joinGame(id);
      } else {
        startMatch();
      }
      return;
    }
    if (!seat) {
      continue;
    }
    if (hit.b) {
      app.seats = app.seats.filter((s) => s !== seat);
      fillEmptySeats();
      audio.play('leave');
      showLobby();
    }
    if (hit.x) {
      swapSeats(seat);
    }
    if (hit.y) {
      options.invert[seat.role] = !options.invert[seat.role];
      audio.play('click');
      showLobby();
    }
    chooseRow(hit);
  }
}
