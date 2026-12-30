// The small line at the top right: frame rate, what a frame costs, and the connection when playing online.
import { $, app, options, renderer } from './state.js';

const EVERY = 500; // ms between updates of the line

let shownAt = 0;
let frames = 0;
let work = 0; // ms spent by the script since the last update
let slowest = 0;
let bytes = 0;

const line = $('stats');
const graphics = new (class {
  /** Time the graphics card itself, in browsers that allow it. */
  constructor() {
    this.gl = renderer.getContext();
    this.timer = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.waiting = [];
    this.ms = null;
    this.query = null;
  }

  begin() {
    if (this.timer && this.waiting.length < 4) {
      this.query = this.gl.createQuery();
      this.gl.beginQuery(this.timer.TIME_ELAPSED_EXT, this.query);
    }
  }

  end() {
    if (this.query) {
      this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);
      this.waiting.push(this.query);
      this.query = null;
    }
    this.collect();
  }

  collect() {
    const { gl, waiting } = this;
    while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = waiting.shift();
      if (!gl.getParameter(this.timer.GPU_DISJOINT_EXT)) {
        const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
        this.ms = this.ms === null ? ms : this.ms * 0.9 + ms * 0.1;
      }
      gl.deleteQuery(query);
    }
  }
})();

const inMatch = () => ['play', 'map'].includes(app.screen);

const short = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1000)}k`);

export function beginStats() {
  if (options.stats && inMatch()) {
    graphics.begin();
  }
}

/** ms: what the script needed for this frame. passed: ms since the frame before. */
export function endStats(ms, passed) {
  graphics.end();
  line.hidden = !options.stats || !inMatch();
  if (line.hidden) {
    return;
  }
  frames++;
  work += ms;
  slowest = Math.max(slowest, passed);
  const now = performance.now();
  if (now - shownAt >= EVERY) {
    line.textContent = describe((now - shownAt) / 1000).join('  ·  ');
    shownAt = now;
    frames = work = slowest = 0;
  }
}

function describe(seconds) {
  const { render } = renderer.info;
  const parts = [
    `${Math.round(frames / seconds)} fps`,
    `slowest ${slowest.toFixed(0)} ms`,
    `CPU ${(work / frames).toFixed(1)} ms`,
    ...(graphics.ms === null ? [] : [`GPU ${graphics.ms.toFixed(1)} ms`]),
    `${render.calls} draws`,
    `${short(render.triangles)} triangles`,
    `resolution ${Math.round(app.scale * 100)}%`,
  ];
  return app.online ? [...parts, ...describeNetwork(seconds)] : parts;
}

function describeNetwork(seconds) {
  const { room, match, isHost } = app.online;
  const total = room.received + room.sent;
  const rate = Math.max(0, total - bytes) / 1024 / seconds;
  bytes = total;
  const traffic = `${rate.toFixed(0)} KB/s`;
  if (isHost) {
    const pings = room.members.filter((m) => m.ping !== null).map((m) => `${m.name} ${m.ping} ms`);
    return ['host', ...pings, traffic];
  }
  return [
    `ping ${Math.round(room.ping ?? 0)} ms`,
    `buffer ${Math.round((match?.replica.delay || 0) * 1000)} ms`,
    traffic,
  ];
}
