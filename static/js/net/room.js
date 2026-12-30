// The connection to the server: making and joining rooms, coming back after a drop, and passing messages.

const RETRY = [0.3, 1, 2, 3, 5]; // seconds between attempts to reconnect
const GIVE_UP = 55; // seconds; the server keeps a place for a minute
const KEEP_KEY = 'trinityRoom'; // where this tab remembers its place, so a reload comes back to it

const build = () => document.querySelector('meta[name=build]')?.content || '';

export const remembered = () => {
  try {
    return JSON.parse(sessionStorage[KEEP_KEY]);
  } catch {
    return null;
  }
};

export class Room {
  /**
   * on: { entered(back), changed(), say(from, data), bytes(from, data), lost(), refused(why), closed(why) }.
   * `back` tells that this is the same place as before a drop.
   */
  constructor(on) {
    this.on = on;
    this.code = null;
    this.id = null;
    this.members = [];
    this.hostId = null;
    this.ping = null;
    this.received = 0; // bytes, for the readout
    this.sent = 0;
    this.timer = setInterval(() => this.checkPing(), 2000);
  }

  get isHost() {
    return this.id !== null && this.id === this.hostId;
  }

  get me() {
    return this.members.find((m) => m.id === this.id);
  }

  get connected() {
    return this.socket?.readyState === WebSocket.OPEN && this.id !== null;
  }

  create(name) {
    this.connect({ t: 'create', name });
  }

  join(code, name, token) {
    this.connect({ t: 'join', code, name, token });
  }

  connect(hello) {
    this.hello = hello;
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    socket.onopen = () => socket.send(JSON.stringify({ ...hello, build: build() }));
    socket.onmessage = ({ data }) => {
      if (this.socket === socket) {
        this.receive(data);
      }
    };
    socket.onclose = () => {
      if (this.socket === socket && !this.over) {
        this.dropped();
      }
    };
  }

  receive(data) {
    if (typeof data !== 'string') {
      const bytes = new Uint8Array(data);
      this.received += bytes.length;
      if (this.isHost) {
        this.on.bytes(bytes[0], bytes.subarray(1));
      } else {
        this.on.bytes(this.hostId, bytes);
      }
      return;
    }
    const message = JSON.parse(data);
    switch (message.t) {
      case 'welcome':
        this.enter(message);
        break;
      case 'room':
        this.members = message.members;
        this.hostId = message.host;
        if (this.entering) {
          this.on.entered(this.entering === 'back');
          this.entering = null;
        }
        this.on.changed();
        break;
      case 'say':
        this.on.say(message.from, message.data);
        break;
      case 'pong':
        this.serverPing = performance.now() - message.at;
        break;
      case 'refused':
      case 'closed':
        this.end();
        this.on[message.t](message.why);
        break;
    }
  }

  enter({ code, id, token }) {
    this.entering = this.id === id ? 'back' : 'new';
    Object.assign(this, { code, id, token, lostAt: null, tries: 0 });
    sessionStorage[KEEP_KEY] = JSON.stringify({ code, token });
    this.checkPing();
  }

  /** The connection broke: try to get the same place back for a while. */
  dropped() {
    if (this.id === null) {
      this.end();
      this.on.refused('No connection to the server');
      return;
    }
    this.lostAt ??= performance.now();
    if (performance.now() - this.lostAt > GIVE_UP * 1000) {
      this.end();
      this.on.closed('The connection was lost');
      return;
    }
    this.on.lost();
    const wait = RETRY[Math.min(this.tries, RETRY.length - 1)];
    this.tries++;
    setTimeout(() => {
      if (!this.over) {
        this.connect({ t: 'join', code: this.code, name: this.me?.name, token: this.token });
      }
    }, wait * 1000);
  }

  /** Round trip to the host's browser, or to the server for the host. */
  checkPing() {
    if (!this.connected) {
      return;
    }
    this.post({ t: 'ping', at: performance.now(), ms: Math.round(this.pingShown() ?? -1) });
    if (!this.isHost) {
      this.say({ do: 'ping', at: performance.now() });
    }
  }

  pingShown() {
    return this.isHost ? null : (this.ping ?? this.serverPing ?? null);
  }

  gotPong(at) {
    const ms = performance.now() - at;
    this.ping = this.ping === null ? ms : this.ping * 0.6 + ms * 0.4;
  }

  post(message) {
    if (this.connected) {
      this.socket.send(JSON.stringify(message));
    }
  }

  /** From a guest to the host, or from the host to the guests (`to` picks one). */
  say(data, to) {
    this.post({ t: 'say', data, to });
  }

  /** Match data. The host puts the receiver in front: a member's number, or 0 for everyone. */
  sendBytes(bytes, to) {
    if (!this.connected) {
      return;
    }
    let out = bytes;
    if (this.isHost) {
      out = new Uint8Array(bytes.length + 1);
      out[0] = to || 0;
      out.set(bytes, 1);
    }
    this.sent += out.length;
    this.socket.send(out);
  }

  /** Is so much still waiting to be sent that adding more would only make it worse? */
  get choked() {
    return (this.socket?.bufferedAmount || 0) > 100000;
  }

  takeRole(role) {
    this.post({ t: 'role', role });
  }

  leave() {
    this.post({ t: 'leave' });
    this.end();
  }

  end() {
    this.over = true;
    clearInterval(this.timer);
    sessionStorage.removeItem(KEEP_KEY);
    this.socket?.close();
  }
}
