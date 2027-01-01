// Playing online: everyone in a room has their own screen. The browser that made the room runs the match.
import * as audio from '../audio.js';
import { buildBattlefield } from './battlefield.js';
import { arrangePanes } from './layout.js';
import { showLobby } from './lobby.js';
import { enterMatch, leaveMatch, pauseMatch, resumeMatch } from './match.js';
import { showNotice } from './notice.js';
import { ROLES, ROLE_NAMES, app, input, options } from './state.js';
import { GuestMatch } from '../net/guest.js';
import { HostMatch } from '../net/host.js';
import { Room, remembered } from '../net/room.js';

/** The options that belong to the match, not to one player. */
const SHARED = ['difficulty', 'length', 'time', 'weather', 'seed'];

/** Seconds a lost player's vehicle waits before it leaves the match. */
const WAIT_FOR_PLAYER = 30;

const sharedOptions = () => Object.fromEntries(SHARED.map((k) => [k, options[k]]));

class OnlineGame {
  constructor() {
    this.match = null; // HostMatch or GuestMatch while a match runs
    this.lostSince = {}; // vehicle -> when its player went missing
    this.device = 'kb'; // whatever this player touched last
    this.status = 'Connecting…';
    this.mine = null; // this player's own match options, back when the room is left
    this.room = new Room({
      entered: (back) => this.entered(back),
      changed: () => this.changed(),
      say: (from, data) => this.heard(from, data),
      bytes: (from, data) => this.gotBytes(from, data),
      lost: () => this.lost(),
      refused: (why) => leaveRoom(why),
      closed: (why) => leaveRoom(why),
    });
  }

  get isHost() {
    return this.room.isHost;
  }

  get role() {
    return this.room.me?.role || null;
  }

  get tanks() {
    return this.memberIn('ghost') ? 2 : 1;
  }

  memberIn(role) {
    return this.room.members.find((m) => m.role === role);
  }

  nameOf(id) {
    return this.room.members.find((m) => m.id === id)?.name || 'A player';
  }

  // ---- The room

  entered(back) {
    this.status = '';
    showNotice('');
    if (this.isHost) {
      if (back && this.match) {
        this.room.members.filter((m) => m.id !== this.room.id).forEach((m) => this.bringIn(m.id));
      } else {
        this.room.say(this.lobbyState());
      }
    } else {
      this.mine ||= sharedOptions();
      this.room.say({ do: 'hello' });
    }
    if (!this.role && !this.match) {
      this.takeFreeSeat();
    }
    if (app.screen === 'menu') {
      app.seats = [];
      showLobby();
    }
  }

  /** Somebody came, left, dropped out or changed vehicle. */
  changed() {
    if (this.role !== this.lastRole) {
      this.lastRole = this.role;
      if (!this.isHost && !this.match) {
        this.room.say({ do: 'hello' }); // a free vehicle in a running match can be taken over
      }
    }
    const host = this.room.members.find((m) => m.id === this.room.hostId);
    if (!this.isHost) {
      showNotice(host?.away ? 'The host lost connection. Waiting for them to come back' : '');
    }
    if (app.screen === 'menu') {
      showLobby();
    }
  }

  lost() {
    this.status = 'Connection lost. Reconnecting…';
    showNotice(this.status);
    if (app.screen === 'menu') {
      showLobby();
    }
  }

  takeFreeSeat() {
    this.takeSeat(ROLES.find((r) => !this.memberIn(r)));
  }

  /** Move to a vehicle, or give up the seat when it is already this player's. */
  takeSeat(role) {
    if (role && (!this.memberIn(role) || role === this.role)) {
      this.room.takeRole(role === this.role ? null : role);
      audio.play('click');
    }
  }

  nextSeat() {
    const from = ROLES.indexOf(this.role);
    this.takeSeat([1, 2, 3].map((i) => ROLES[(from + i + 3) % 3]).find((r) => !this.memberIn(r)));
  }

  get canStart() {
    return ['hawk', 'hammer'].every((r) => this.memberIn(r) && !this.memberIn(r).away) && !!this.role;
  }

  lobbyState() {
    return { do: 'lobby', options: sharedOptions() };
  }

  /** The host changed the match options. */
  shareOptions() {
    if (this.isHost) {
      this.room.say(this.lobbyState());
    }
  }

  useOptions(theirs) {
    const before = [options.seed, options.length].join();
    for (const k of SHARED) {
      if (k in theirs) {
        options[k] = theirs[k];
      }
    }
    return before !== [options.seed, options.length].join();
  }

  // ---- Messages

  heard(from, data) {
    const handlers = this.isHost ? this.asked : this.told;
    if (Object.hasOwn(handlers, data?.do)) {
      handlers[data.do].call(this, data, from);
    }
  }

  /** What guests can ask the host. */
  asked = {
    ping({ at }, from) {
      this.room.say({ do: 'pong', at }, from);
    },
    hello(_, from) {
      if (this.match) {
        this.bringIn(from);
      } else {
        this.room.say(this.lobbyState(), from);
      }
    },
    pause(_, from) {
      this.pause(from);
    },
    resume() {
      this.resume();
    },
    mark({ p, life }, from) {
      const role = this.roleOf(from);
      if (this.match && role && [p?.x, p?.y, p?.z].every(Number.isFinite)) {
        app.game.mark(role, { x: p.x, y: p.y, z: p.z }, life > 0 && life < 200 ? life : undefined);
      }
    },
    goal({ n }, from) {
      if (this.match) {
        app.game.setGoal(app.game.tasks[n], this.roleOf(from));
      }
    },
  };

  /** What the host tells the guests. */
  told = {
    pong({ at }) {
      this.room.gotPong(at);
    },
    lobby(data) {
      this.status = '';
      const ended = !!this.match || app.screen !== 'menu';
      this.match = null;
      const rebuild = this.useOptions(data.options);
      if (ended) {
        leaveMatch();
      } else if (rebuild) {
        buildBattlefield();
      } else {
        app.game.startWeather(options.weather);
        app.game.startDay(options.time);
      }
      showLobby();
    },
    start(data) {
      this.status = '';
      this.joinMatch(data);
    },
    wait() {
      this.status = this.role
        ? 'This match runs without your vehicle. Take a free one, or play the next match'
        : 'A match is running. Take a free vehicle to join it';
      showLobby();
    },
    pause({ who }) {
      pauseMatch(`Paused by ${who}`);
    },
    resume() {
      this.match?.replica.forgetArrivals();
      resumeMatch();
    },
  };

  roleOf(id) {
    return this.room.members.find((m) => m.id === id)?.role;
  }

  // ---- The match, on the host

  /** Begin with the vehicles people have picked. The caller has set up the match itself. */
  startHosting() {
    this.lostSince = {};
    this.match = new HostMatch(app.game, app.solids, (bytes, to) => this.room.sendBytes(bytes, to));
    this.room.members.filter((m) => m.id !== this.room.id).forEach((m) => this.bringIn(m.id));
  }

  /** Send a guest everything there is so far. Also after a reconnect. */
  bringIn(id) {
    const role = this.roleOf(id);
    if (!role || !app.game.units?.some((u) => u.kind === role)) {
      this.room.say({ do: 'wait' }, id);
      return;
    }
    app.game.unbenchPlayer(app.game[role]);
    this.room.say({ do: 'start', options: sharedOptions() }, id);
    this.match.welcome(role, id);
    if (app.screen !== 'play') {
      this.room.say({ do: 'pause', who: this.pausedBy || 'the host' }, id);
    }
  }

  /** Put the guests' controls next to the host's own. */
  addControls(controls, dt) {
    for (const { kind } of app.game.units) {
      if (kind !== this.role) {
        controls[kind] = this.match.controls(kind, dt);
      }
    }
  }

  publish(events) {
    if (!this.room.choked) {
      this.match.step(events);
    } else {
      this.match.publisher.collect(events); // a slow connection gets fewer, larger updates
    }
    this.checkPlayers();
  }

  /** Vehicles whose player is gone leave the match, so the others can still capture sectors. */
  checkPlayers() {
    const now = performance.now();
    for (const unit of app.game.units) {
      const member = this.memberIn(unit.kind);
      if (member && !member.away) {
        this.lostSince[unit.kind] = null;
      } else {
        this.lostSince[unit.kind] ||= now;
        if (!member || now - this.lostSince[unit.kind] > WAIT_FOR_PLAYER * 1000) {
          app.game.benchPlayer(unit);
        }
      }
    }
  }

  // ---- The match, on a guest

  joinMatch(data) {
    const fresh = app.screen === 'menu' && !app.game.units;
    if (this.useOptions(data.options) || !fresh) {
      buildBattlefield();
    }
    const { game } = app;
    this.match = new GuestMatch(game, this.role);
    game.mark = (_, p, life) => this.room.say({ do: 'mark', p, life });
    game.setGoal = (sector) => this.room.say({ do: 'goal', n: game.tasks.indexOf(sector) });
  }

  gotBytes(from, bytes) {
    if (this.isHost) {
      const role = this.roleOf(from);
      if (this.match && role) {
        this.match.receive(role, bytes);
      }
      return;
    }
    if (!this.match) {
      return;
    }
    const wasReady = this.match.ready;
    this.match.receive(bytes, performance.now());
    if (this.match.ready && !wasReady) {
      app.stage.land.layDown(this.match.replica.felled);
      enterMatch();
      if (!this.match.replica.sameMap) {
        showNotice('Your browser builds this map a little differently. Use the same browser as the host', 12);
      }
    }
  }

  /** One frame on a guest: play the match back and send this player's controls. */
  step(dt, controls) {
    this.room.sendBytes(this.match.step(dt, controls, performance.now()));
  }

  // ---- Pausing. It stops the match for everyone.

  pause(by = this.room.id) {
    if (!this.isHost) {
      this.room.say({ do: 'pause' });
    } else if (app.screen === 'play') {
      this.pausedBy = this.nameOf(by);
      pauseMatch(by === this.room.id ? '' : `Paused by ${this.pausedBy}`);
      this.room.say({ do: 'pause', who: this.pausedBy });
    }
  }

  resume() {
    if (!this.isHost) {
      this.room.say({ do: 'resume' });
    } else if (['pause', 'map', 'settings', 'leave'].includes(app.screen)) {
      resumeMatch();
      this.room.say({ do: 'resume' });
    }
  }

  /** The host takes everyone back to the room. */
  endMatch() {
    this.match = null;
    this.room.say(this.lobbyState());
  }

  /** Follow whichever controller or keyboard this player is using. */
  followDevice() {
    for (const [id, d] of input.devices) {
      const touched =
        Object.values(d.hit).some(Boolean) ||
        Math.hypot(...d.move) > 0.3 ||
        Math.hypot(...d.aim) > 0.3 ||
        d.fire;
      if (touched) {
        this.device = id;
      }
    }
    if (!input.devices.has(this.device)) {
      this.device = 'kb';
    }
    return this.device;
  }

  /** What to write on a vehicle's card in the lobby. */
  seatText(role) {
    const m = this.memberIn(role);
    if (!m) {
      return this.role ? 'Free. Click to take it' : 'Press A / ✕ or click to take it';
    }
    const extra = m.id === this.room.id ? 'you' : m.away ? 'reconnecting' : m.ping > 0 ? `${m.ping} ms` : '';
    return `${m.name}${extra ? ` (${extra})` : ''}`;
  }

  get hint() {
    if (this.status) {
      return this.status;
    }
    if (!this.role) {
      return 'Pick a vehicle';
    }
    const missing = ['hawk', 'hammer']
      .filter((r) => !this.memberIn(r))
      .map((r) => ROLE_NAMES[r].toLowerCase());
    if (missing.length) {
      return `Waiting for someone in the ${missing.join(' and the ')}`;
    }
    return this.isHost ? 'Menu / Options or Enter starts for everyone' : 'Waiting for the host to start';
  }
}

export function createRoom(name) {
  openRoom((room) => room.create(name));
}

export function joinRoom(code, name) {
  openRoom((room) => room.join(code, name));
}

/** After a reload, go back to the room this tab was in. */
export function returnToRoom(name) {
  const place = remembered();
  if (place) {
    openRoom((room) => room.join(place.code, name, place.token));
  }
  return !!place;
}

function openRoom(connect) {
  audio.unlock();
  app.online = new OnlineGame();
  app.seats = [];
  connect(app.online.room);
  showLobby();
}

/** Leave, or be thrown out. The local lobby comes back with this player's own options. */
export function leaveRoom(why = '') {
  const { online } = app;
  if (!online) {
    return;
  }
  if (!online.room.over) {
    online.room.leave();
  }
  app.online = null;
  const rebuild = online.mine && online.useOptions(online.mine);
  if (app.screen !== 'menu') {
    leaveMatch();
  } else if (rebuild) {
    buildBattlefield();
  }
  app.seats = [];
  showNotice(why, 8);
  arrangePanes();
  showLobby();
}
