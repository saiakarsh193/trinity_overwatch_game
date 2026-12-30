// Draws the Xbox or PlayStation controller as SVG, with a line from each control to its job.
import { NAMES } from './help-text.js';

/** Where things sit, in units from the controller's centre line. PlayStation pads swap the left stick and d-pad. */
const PADS = {
  xbox: {
    ls: [-118, 180],
    dpad: [-58, 250],
    back: [-34, 182],
    start: [34, 182],
    caps: { y: 'Y', b: 'B', a: 'A', x: 'X' },
    tint: { y: '#ffd23e', b: '#ff6a5c', a: '#7fd65a', x: '#5fb4ff' },
    order: ['ls', 'map', 'order'],
  },
  sony: {
    ls: [-58, 250],
    dpad: [-118, 180],
    back: [-80, 138],
    start: [80, 138],
    caps: { y: '△', b: '○', a: '✕', x: '□' },
    tint: { y: '#5fe0b0', b: '#ff7a70', a: '#8fb4ff', x: '#f09ad8' },
    order: ['map', 'order', 'ls'],
  },
};

const FACE = { y: [118, 151], b: [147, 180], a: [118, 209], x: [89, 180] };

/** The right trigger, seen from the front: its outline, the face a finger rests on, and the light on its top edge. */
const TRIGGERS = {
  xbox: {
    outline: 'M90 118 C89 98 92 83 101 74 C111 64 138 62 152 71 C167 81 175 102 180 134Z',
    face: 'M101 116 C100 100 103 89 110 82 C119 75 137 74 147 81 C158 89 165 104 169 124Z',
    edge: 'M104 75 C114 67 137 65 150 73 C158 78 164 87 168 97',
    ridged: true,
  },
  sony: {
    outline: 'M86 118 C84 94 86 75 95 66 C106 57 144 56 158 65 C171 75 177 100 181 134Z',
    face: 'M97 116 C95 98 97 84 103 77 C112 70 142 70 151 77 C161 86 166 104 170 124Z',
    edge: 'M98 67 C110 60 142 59 155 67 C163 73 168 84 171 95',
    ridged: false,
  },
};

const RS = [58, 250];

const MID = 450;

/** The controller itself plus a line from every control to what it does. */
export function diagram(does, kind, known) {
  const P = PADS[kind];
  const sony = kind === 'sony';
  const X = (dx) => MID + dx;
  const flip = (d) => `<g transform="translate(${MID} 0) scale(-1 1)">${d}</g>`;
  const put = (d) => `<g transform="translate(${MID} 0)">${d}</g>`;
  const { outline, face: pull, edge, ridged } = TRIGGERS[kind];
  const trigger = `<path class="btn trig" d="${outline}"/><path class="pull" d="${pull}"/>${ridged ? `<path class="ridges" d="${pull}"/>` : ''}<path class="shine" d="${edge}"/>`;
  const bumper =
    '<path class="btn bump" d="M58 122 L63 102 C66 95 74 93 88 93 C118 92 146 97 161 109 C172 118 180 132 186 150Z"/><path class="shine" d="M72 100 C104 96 140 100 157 113"/>';
  const half =
    'L70 112 C100 110 140 114 160 128 C186 146 200 186 210 232 C220 280 230 330 222 368 C216 398 192 411 172 400 C150 388 134 352 116 330 C104 315 90 308 68 308 L0 308';
  const pts = half.match(/-?\d+(\.\d+)? -?\d+(\.\d+)?/g).map((q) => q.split(' ').map(Number));
  const m = ([x, y]) => `${-x} ${y}`;
  const [, c1, c2, e1, c3, c4, e2, c5, c6, e3, c7, c8, e4, c9, c10, e5, c11, c12, e6] = pts;
  const body = `M0 112 ${half} L${m(e6)} C${m(c12)} ${m(c11)} ${m(e5)} C${m(c10)} ${m(c9)} ${m(e4)} C${m(c8)} ${m(c7)} ${m(e3)} C${m(c6)} ${m(c5)} ${m(e2)} C${m(c4)} ${m(c3)} ${m(e1)} C${m(c2)} ${m(c1)} -70 112Z`;
  const stick = (k, [x, y]) =>
    `<g data-b="${k}"><circle class="well" cx="${X(x)}" cy="${y}" r="37"/><g data-s="${k}"><circle class="btn cap" cx="${X(x)}" cy="${y}" r="27"/><circle class="knurl" cx="${X(x)}" cy="${y}" r="24.5"/><circle class="dish" cx="${X(x)}" cy="${y}" r="18"/></g></g>`;
  const [dx, dy] = P.dpad;
  const arm = (k, d) =>
    `<g${k ? ` data-b="${k}"` : ''}><path class="btn arm" transform="translate(${X(dx)} ${dy}) rotate(${d})" d="M-9 -9 L-9 -28 Q-9 -31 -6 -31 L6 -31 Q9 -31 9 -28 L9 -9 L0 0Z"/><path class="tick" transform="translate(${X(dx)} ${dy}) rotate(${d})" d="M-4 -20 L0 -25 L4 -20Z"/></g>`;
  const face = Object.entries(FACE)
    .map(
      ([k, [x, y]]) =>
        `<g data-b="${k}"><circle class="btn face" cx="${X(x)}" cy="${y}" r="15"/><text class="glyph" style="fill:${P.tint[k]}" x="${X(x)}" y="${y + 6}">${P.caps[k]}</text></g>`,
    )
    .join('');
  const small = (k, [x, y]) =>
    `<g data-b="${k}">${sony ? `<rect class="btn face" x="${X(x) - 4.5}" y="${y - 10}" width="9" height="20" rx="4.5"/>` : `<circle class="btn face" cx="${X(x)}" cy="${y}" r="9.5"/><path class="icon" d="${k === 'start' ? `M${X(x) - 4.5} ${y - 3.5}h9M${X(x) - 4.5} ${y}h9M${X(x) - 4.5} ${y + 3.5}h9` : `M${X(x) - 4.5} ${y - 4}h6v5h-6zM${X(x) - 1.5} ${y + 1}v3h6v-5h-3`}"/>`}</g>`;
  const centre = sony
    ? `<rect class="touch" x="${X(-64)}" y="118" width="128" height="56" rx="9"/><circle class="home" cx="${MID}" cy="214" r="10"/>`
    : `<circle class="home" cx="${MID}" cy="146" r="17"/><circle class="mark" cx="${MID}" cy="146" r="7.5"/><rect class="share" x="${X(-8)}" y="203" width="16" height="9" rx="4.5"/>`;
  // Leads: where each line leaves its control, then its label height
  const [lx, ly] = P.ls;
  const from = {
    lt: [[-163, 84]],
    lb: [[-168, 122]],
    back: sony
      ? [
          [-80, 128],
          [-80, 126],
        ]
      : [
          [-34, 172],
          [-34, 128],
        ],
    ls: [[lx - 27, sony ? ly + 14 : ly]],
    map: [[dx - 9, dy - 21]],
    order: [[dx - 9, dy + 21]],
    rt: [[163, 84]],
    rb: [[168, 122]],
    start: sony
      ? [
          [80, 128],
          [80, 126],
        ]
      : [
          [34, 172],
          [34, 128],
        ],
    y: [[133, 151]],
    b: [[162, 180]],
    a: [[132, 215]],
    x: [
      [95, 194],
      [101, 236],
    ],
    rs: [[83, 262]],
  };
  const at = {
    lt: 62,
    lb: 106,
    back: 150,
    rt: 62,
    rb: 106,
    start: 150,
    y: 194,
    b: 238,
    a: 282,
    x: 326,
    rs: 370,
  };
  P.order.forEach((k, i) => {
    at[k] = 200 + i * 52;
  });
  const lead = Object.entries(from)
    .map(([k, start]) => {
      if (!does[k]) {
        return '';
      }
      const s = start[0][0] < 0 ? -1 : 1;
      const y0 = start[start.length - 1][1];
      const y = at[k];
      const turn = y0 < 135 ? 172 : 214;
      const line = [
        ...start,
        ...(Math.abs(start[start.length - 1][0]) < turn ? [[s * turn, y0]] : []),
        [s * 252, y],
        [s * 272, y],
      ]
        .map(([x, v]) => `${X(x)},${v}`)
        .join(' ');
      const tx = X(s * 280);
      const side = s < 0 ? 'end' : 'start';
      return `<g data-b="${k}"><polyline class="lead" points="${line}"/><circle class="dot" cx="${X(start[0][0])}" cy="${start[0][1]}" r="3"/><text class="does" x="${tx}" y="${y - 1}" text-anchor="${side}">${does[k]}</text><text class="key" x="${tx}" y="${y + 16}" text-anchor="${side}">${known ? NAMES[k].split(' / ')[sony ? 1 : 0] || NAMES[k] : NAMES[k]}</text></g>`;
    })
    .join('');
  return `<svg viewBox="-60 30 1020 392" role="img" aria-label="${sony ? 'PlayStation' : 'Xbox'} controller with the job of each button">
  <defs><linearGradient id="shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f7f9"/><stop offset=".55" stop-color="#d8dce0"/><stop offset="1" stop-color="#a5acb3"/></linearGradient><linearGradient id="grey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a838b"/><stop offset="1" stop-color="#434b52"/></linearGradient><radialGradient id="ink" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#4a5158"/><stop offset="1" stop-color="#14181c"/></radialGradient><radialGradient id="dish" cx=".5" cy=".65" r=".7"><stop offset="0" stop-color="#484f56"/><stop offset="1" stop-color="#191d21"/></radialGradient>
  <pattern id="grip" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r=".9" fill="#7c858c"/></pattern><pattern id="ridge" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3" cy="3" r="1.1" fill="#9aa3ab"/></pattern><linearGradient id="pull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#343b41"/><stop offset="1" stop-color="#6d767e"/></linearGradient><clipPath id="hull"><path d="${body}"/></clipPath></defs>
  <g data-b="rt">${put(trigger)}</g><g data-b="lt">${flip(trigger)}</g><g data-b="rb">${put(bumper)}</g><g data-b="lb">${flip(bumper)}</g>
  ${put(`<path class="shell" d="${body}"/><g clip-path="url(#hull)"><path class="grip" d="M196 236 C188 290 176 330 150 372 L170 430 L250 430 L250 236Z"/><path class="grip" d="M-196 236 C-188 290 -176 330 -150 372 L-170 430 L-250 430 L-250 236Z"/><path class="rim" d="${body}"/></g>`)}
  ${centre}${stick('ls', P.ls)}${stick('rs', RS)}<circle class="well" cx="${X(dx)}" cy="${dy}" r="37"/>${arm('map', 0)}${arm('', 90)}${arm('order', 180)}${arm('', 270)}${small('back', P.back)}${small('start', P.start)}${face}${lead}</svg>`;
}
