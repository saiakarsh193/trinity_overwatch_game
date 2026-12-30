// Controllers and one keyboard seat, all read into the same shape.
const DEAD = 0.16;
function stick(x = 0, y = 0) {
  const m = Math.hypot(x, y);
  if (m < DEAD) {
    return [0, 0];
  }
  const k = Math.min(1, (m - DEAD) / (0.95 - DEAD)) / m;
  return [x * k, y * k];
}

// Standard mapping: 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle, 4-5 bumpers, 6-7 triggers, 8 View, 9 Menu, 11 right stick press, 12-15 d-pad
const PAD = {
  a: 0,
  ok: 0,
  b: 1,
  x: 2,
  y: 3,
  back: 8,
  start: 9,
  lb: 4,
  rb: 5,
  map: 12,
  order: 13,
  prev: 14,
  next: 15,
  r3: 11,
};
const KEYS = {
  a: ['KeyF'],
  ok: ['Space'],
  b: ['KeyC', 'Backspace'],
  x: ['KeyX'],
  y: ['KeyR'],
  start: ['Enter'],
  pause: ['Escape', 'KeyP'],
  back: ['Tab'],
  lb: ['KeyQ'],
  rb: ['KeyE'],
  map: ['KeyM'],
  order: ['KeyG'],
  r3: ['KeyV'],
  pick1: ['Digit1'],
  pick2: ['Digit2'],
  pick3: ['Digit3'],
  click: ['Mouse0'],
};

/** Button names shown on screen. */
export const LABEL = {
  pad: {
    a: 'A / ✕',
    b: 'B / ○',
    x: 'X / □',
    y: 'Y / △',
    lb: 'LB / L1',
    rb: 'RB / R1',
    item: 'LT / L2',
    fire: 'RT / R2',
    map: 'D-pad up',
    order: 'D-pad down',
    r3: 'Press R stick',
    cards: 'D-pad ← or → to choose',
    take: 'D-pad ← → choose   ↓ take',
    back: 'View / Share',
  },
  kb: {
    a: 'F',
    b: 'C',
    x: 'X',
    y: 'R',
    lb: 'Q',
    rb: 'E',
    item: 'Shift',
    fire: 'Space',
    map: 'M',
    order: 'G',
    r3: 'V',
    cards: 'Press 1, 2 or 3 to choose',
    take: '1, 2 or 3 takes one',
    back: 'Tab',
  },
};
export const labels = (id) => LABEL[id === 'kb' ? 'kb' : 'pad'];
const HOLD = ['Space', 'Tab', 'Backspace', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

export class Input {
  constructor() {
    this.keys = new Set();
    this.taps = new Set();
    this.held = new Map();
    this.devices = new Map();
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) {
        return;
      }
      if (HOLD.includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.taps.add(e.code);
      } // remembers taps shorter than a frame
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    // The keyboard seat can also aim with the mouse once the page has captured it
    this.mouse = [0, 0];
    const grabbed = () => !!document.pointerLockElement;
    addEventListener('mousemove', (e) => {
      if (grabbed()) {
        this.mouse[0] += e.movementX;
        this.mouse[1] += e.movementY;
      }
    });
    addEventListener('mousedown', (e) => {
      if (grabbed()) {
        this.keys.add(`Mouse${e.button}`);
      }
    });
    addEventListener('mouseup', (e) => this.keys.delete(`Mouse${e.button}`));
  }

  /** Read every device once per frame. `hit` holds buttons that went down this frame; l* and r* are the sticks used as menu arrows. */
  poll() {
    const now = new Map();
    for (const p of navigator.getGamepads?.() || []) {
      if (!p?.connected) {
        continue;
      }
      const on = (i) => (p.buttons[i]?.value ?? 0) > 0.35 || !!p.buttons[i]?.pressed;
      const down = {};
      for (const k in PAD) {
        down[k] = on(PAD[k]);
      }
      down.pause = down.start;
      const move = stick(p.axes[0], p.axes[1]);
      const aim = stick(p.axes[2], p.axes[3]);
      now.set(`pad${p.index}`, {
        pad: p,
        down,
        move,
        aim,
        dpad: [on(15) - on(14), on(13) - on(12)],
        fire: on(7),
        item: on(6),
      });
    }
    const key = (...c) => c.some((k) => this.keys.has(k) || this.taps.has(k));
    const down = {};
    for (const k in KEYS) {
      down[k] = key(...KEYS[k]);
    }
    const mv = [key('KeyD') - key('KeyA'), key('KeyS') - key('KeyW')];
    const m = Math.hypot(...mv) || 1;
    now.set('kb', {
      down,
      move: [mv[0] / m, mv[1] / m],
      aim: [(key('ArrowRight') - key('ArrowLeft')) * 0.8, (key('ArrowDown') - key('ArrowUp')) * 0.8],
      dpad: [0, 0],
      fire: key('Space', 'Mouse0'),
      item: key('ShiftLeft', 'ShiftRight', 'Mouse2'),
      mouse: this.mouse,
    });
    this.mouse = [0, 0];
    this.taps.clear();
    for (const [id, d] of now) {
      const was = this.held.get(id) || {};
      const edge = (v, k) => v > (was[k] ? 0.3 : 0.6);
      for (const [s, [x, y]] of [
        ['l', d.dpad[0] || d.dpad[1] ? d.dpad : d.move],
        ['r', d.aim],
      ]) {
        d.down[`${s}l`] = edge(-x, `${s}l`);
        d.down[`${s}r`] = edge(x, `${s}r`);
        d.down[`${s}u`] = edge(-y, `${s}u`);
        d.down[`${s}d`] = edge(y, `${s}d`);
      }
      d.id = id;
      d.hit = {};
      for (const k in d.down) {
        d.hit[k] = d.down[k] && !was[k];
      }
      this.held.set(id, d.down);
    }
    for (const id of this.held.keys()) {
      if (!now.has(id)) {
        this.held.delete(id);
      }
    }
    this.devices = now;
  }

  rumble(id, strong, weak, ms) {
    if (this.still) {
      return;
    }
    this.devices
      .get(id)
      ?.pad?.vibrationActuator?.playEffect?.('dual-rumble', {
        duration: ms,
        strongMagnitude: strong,
        weakMagnitude: weak,
      })
      ?.catch?.(() => {});
  }
}
