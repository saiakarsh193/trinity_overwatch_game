// Splits the screen between the players.
import { $, app, hud, options, renderer } from './state.js';

export function resize() {
  app.width = innerWidth;
  app.height = innerHeight;
  const dpr = Math.min(devicePixelRatio, 1.5) * app.scale;
  renderer.setPixelRatio(dpr);
  renderer.setSize(app.width, app.height, false);
  hud.size(app.width, app.height, Math.min(devicePixelRatio, 2));
  arrangePanes();
}

/** Three players: the helicopter gets the top half and the tanks share the bottom. */
export const threePlayers = () => (app.online ? app.online.tanks === 2 : app.seats.length === 3);

export const splitOption = {
  get: () => (threePlayers() ? 'Three-way' : options.split === 'side' ? 'Side by side' : 'Top and bottom'),
  step: () => {
    if (!threePlayers()) {
      options.split = options.split === 'side' ? 'stack' : 'side';
    }
  },
};

/** Screen area for each vehicle. Solo shows one large view with the other inset. */
export function panes() {
  if (app.online) {
    return [{ kind: app.online.role, x: 0, y: 0, w: app.width, h: app.height }];
  }
  if (app.solo) {
    const w = Math.round(app.width * 0.27);
    const h = Math.round(w * 0.62);
    const other = app.solo === 'hawk' ? 'hammer' : 'hawk';
    return [
      { kind: app.solo, x: 0, y: 0, w: app.width, h: app.height },
      { kind: other, x: app.width - w - 14, y: 14, w, h, inset: true },
    ];
  }
  if (threePlayers()) {
    const w = app.width / 2 - 1;
    const h = app.height / 2 - 1;
    return [
      { kind: 'hawk', x: 0, y: 0, w: app.width, h },
      { kind: 'hammer', x: 0, y: app.height / 2 + 1, w, h },
      { kind: 'ghost', x: app.width / 2 + 1, y: app.height / 2 + 1, w, h },
    ];
  }
  const [a, b] = app.seats
    .map((s) => s.role)
    .sort((p, q) => app.seats.find((s) => s.role === p).n - app.seats.find((s) => s.role === q).n);
  return options.split === 'side'
    ? [
        { kind: a, x: 0, y: 0, w: app.width / 2 - 1, h: app.height },
        { kind: b, x: app.width / 2 + 1, y: 0, w: app.width / 2 - 1, h: app.height },
      ]
    : [
        { kind: a, x: 0, y: 0, w: app.width, h: app.height / 2 - 1 },
        { kind: b, x: 0, y: app.height / 2 + 1, w: app.width, h: app.height / 2 - 1 },
      ];
}

export function arrangePanes() {
  document.body.dataset.state = app.screen;
  const tint = $('tints');
  tint.replaceChildren();
  if (!['play', 'pause'].includes(visibleScreen())) {
    return;
  }
  for (const p of panes()) {
    const d = document.createElement('div');
    Object.assign(d.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` });
    d.dataset.kind = p.kind;
    if (p.inset) {
      d.classList.add('inset');
    }
    tint.append(d);
  }
}

/** The scene behind the current screen: settings can sit over the lobby or a paused match, the question before leaving over the latter. */
export const visibleScreen = () =>
  app.screen === 'settings' ? app.settingsFrom : app.screen === 'leave' ? 'pause' : app.screen;
