// Turns each player's controller into input for their vehicle.
import { app, input, options } from './state.js';

const idleInput = (keep) => ({ move: [0, 0], aim: [0, 0], down: {}, hit: {}, fire: false, item: keep });

export function readControls(busy) {
  const out = {};
  for (const { kind: role } of app.game.units) {
    const s = app.solo ? (app.solo === role ? app.seats[0] : null) : app.seats.find((q) => q.role === role);
    const d = s && input.devices.get(s.id);
    out[role] = d
      ? {
          move: d.move,
          aim: d.aim,
          down: d.down,
          hit: { ...d.hit },
          fire: d.fire,
          item: d.item,
          mouse: d.mouse,
          invert: !!options.invert[role],
          sens: options.sens[role] / 100,
          noAssist: !options.assist,
        }
      : idleInput(!!app.solo && role === 'hawk' && !!app.game.hawk.zoom && !!app.game.hawk.lock);
    if (busy[role]) {
      out[role] = idleInput(false);
    }
  }
  return out; // with the map open you stop aiming, not hovering
}

export const clearPresses = (c) => {
  c.hit = {};
  if (c.frames) {
    c.frames = []; // a distant player's controls are used once
  }
  if (c.mouse) {
    c.mouse = null;
  }
  return c;
};
