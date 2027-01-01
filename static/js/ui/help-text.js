// Words shown in Help: how to win and what each button does.

export const NAMES = {
  lt: 'LT / L2',
  lb: 'LB / L1',
  back: 'View / Share',
  ls: 'Left stick',
  map: 'D-pad up',
  order: 'D-pad down',
  rt: 'RT / R2',
  rb: 'RB / R1',
  start: 'Menu / Options',
  y: 'Y / △',
  b: 'B / ○',
  a: 'A / ✕',
  x: 'X / □',
  rs: 'Right stick',
};

/** What the game is about, shown in the lobby and here. */
const BRIEF = [
  [
    'Find and hack the radio tower',
    'The map is split into sectors, and your maps only show a small area around each player. Every sector has a guarded radio tower, a tall mast with red lights, that only shows on your map when you are close: 125 m for the tank and Ghost, 250 m for the helicopter. The Ghost, or the tank when two play, parks beside it, presses A / ✕ (F) and matches six coloured wires within 12 seconds. There is one try: a mistake costs every player half of their full health, but the tower is yours either way. From then on the whole sector stays visible on the map.',
  ],
  [
    'Destroy the jammers',
    'The laser only works in a sector once its tower is yours and all its jammers are gone, so until then use guns. Jammers also stop you seeing what your teammates spot, within 300 m and only inside their own sector. Guards patrol around each one. Some go looking for whoever shoots, the rest stay. While they are close to it, they shoot down small missiles fired from more than 150 m away. Every sector also has SAM launchers that shoot at the helicopter, and missile defences, with their own guards, that stop one missile every 7 seconds.',
  ],
  [
    'Capture the flag',
    'Clear every enemy out of the sector. Then the tank holds the ring around the flag for 15 seconds, with every living player in the sector. Everyone is then repaired and restocked, used spare lives come back, and you can return to that base. Like home, it also has a supply crate: hook it with the helicopter (X / □) and drop it beside a tank for missiles and repairs. Every minute another crate comes down on a parachute somewhere, marked on every map. Drive a tank to it within a minute of landing, or hook it.',
  ],
  [
    'Upgrades',
    'After each captured sector, every player picks one of three upgrades for their own vehicle. D-pad left or right opens and moves between the cards, D-pad down takes one. On the keyboard, press 1, 2 or 3 to open them, then again to take that card. You can pick at any time.',
  ],
  [
    'Bonus objectives',
    'Each sector has one, shown when you enter it: capture it in 8 minutes, lose no vehicle, see 5 enemies with both sensors, destroy 4 with guided missiles, or never let the flag slip. Meet it and everyone picks two upgrades there.',
  ],
  [
    'Marks and ping wheel',
    "Tap D-pad down (G) to mark what you are looking at. Hold it, choose with the right stick (mouse or arrows) and let go to send: attack this, help me, meet here or fall back. It shows on everyone's screen and map. The escort tank goes for what you call out first.",
  ],
  [
    'Laser and missile',
    'The helicopter holds its laser on a target. The tank fires missiles that fly to it, from right next to the tank up to 450 m away (the circle on the tank map). If both see the target, the hit is stronger.',
  ],
  [
    'Defend home base',
    'The enemy wants your home base. Each sector you capture sends one attack wave there, stronger every time. It comes in several pushes from different sides, the first after about a minute and a half, so go back and split up to stop them. Gun trucks and armoured cars chase you, the tanks go for home. While any of them is at home, nobody gets repairs there. If they stay there for 60 seconds, they capture it and you lose. Clear them out and the countdown runs back.',
  ],
  [
    'Destroy Goliath and its convoy to win',
    'Once every sector is yours and the last wave is beaten, this giant tank sets out 45 seconds later and needs about five minutes to reach your home base, less on Hard and above. Its convoy has guards, two missile defences and two jammers. The laser fails near the jammers, so destroy those first. With a Ghost in the match, only the Ghost can. If Goliath stays in the home ring for 10 seconds, you lose. You win when Goliath and everything that came with it is destroyed. The maps show whatever is left.',
  ],
  [
    'SAM missiles',
    'Flares (B / ○ or C) only work in the last moment, for 0.8 seconds. Wait until the warning says "Flares now" and the beeping gets faster. Even then, one missile in four ignores them. The surest way out is a hill between you and the missile, or leaving the sector.',
  ],
  [
    'Weather',
    'You get 20 seconds of warning before it changes. Fog cuts how far everyone sees, so you can sneak closer, but the laser only reaches 600 m. Rain makes tanks slower off the road. Storms push the helicopter around, and lightning hits it if it stays above 120 m. Thermal and tank radar help in all of them.',
  ],
  [
    'Day and night',
    'It gets dark during the match. At night you only spot enemies up close unless you switch on the thermal camera: Y / △ or R, the same for every player. It makes vehicles glow, and sees better through fog and trees. Enemies see a bit less in the dark too.',
  ],
  [
    'Supply trucks',
    'Trucks drive to the sector you are attacking, marked on the map. Stopping a run makes its enemies fire 4% slower, up to 12%. You can ignore them.',
  ],
  [
    'Sector twists',
    'Each sector has one: a minefield (a mine costs a tank 3 to 5% health), fuel tanks that blow up what is next to them, a drone nest, or decoy tanks.',
  ],
  [
    'Playing online',
    'Press Play online in the lobby and create a room, then send the link or the code. Everyone picks a vehicle and gets the whole screen. The match runs on the PC of the player who made the room, so it ends if they leave. Anyone else can drop out and come back.',
  ],
  [
    'Third player: the Ghost',
    'A fast stealth car that enemies cannot detect unless it gets near them: any ground enemy within 25 m detects it at once (red ring around the Ghost), within 35 m after 2 seconds (amber ring). When it hits an enemy, or an enemy detects it, that enemy and everyone within 20 m of it go after the Ghost for 10 seconds. All others still do not know it is there, so shoot enemies that stand alone. Locking on shows that 20 m ring around your target. With it in play, only the Ghost can hack towers and destroy jammers and SAM launchers. It floats, so it can cross rivers and lakes anywhere. It replaces the escort tank, so the stranded crew adds armour instead.',
  ],
  [
    'Hidden finds',
    'Look for thin blue smoke, or a ? on the map after a radar pulse. They give an escort tank, a drone that flies with the helicopter, full health, faster guns or more missiles.',
  ],
  [
    'Escorts',
    'You can have one escort tank and one drone. They follow and shoot by themselves. Pressing the right stick (V) tells the tank to wait or follow. Lost ones are replaced.',
  ],
  [
    'Stay in the fight',
    'Everyone has one spare life. When destroyed, choose a friendly base and you are back in 15 seconds. Without a spare life you wait until your team captures a flag, wins a side job or gets Goliath to half health. You lose if no tank is left, or if Goliath is in the home ring for 10 seconds.',
  ],
  ['Side jobs', 'Fly stranded scouts home or stop a convoy to win back spare lives and get repaired.'],
];

export const brief = () =>
  `<ul class="brief">${BRIEF.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>`;

export const TABS = {
  win: ['How to play'],
  hawk: [
    'Helicopter',
    {
      lt: 'Zoom and laser (hold)',
      lb: 'Fly down',
      back: 'Open map',
      ls: 'Fly',
      map: 'Open map',
      order: 'Mark (hold: ping wheel)',
      rt: 'Gun',
      rb: 'Fly up',
      start: 'Pause',
      y: 'Thermal camera',
      b: 'Flares',
      a: 'Lock on target',
      x: 'Hook crate or tank',
      rs: 'Aim (press: missile)',
    },
  ],
  hammer: [
    'Tank',
    {
      lt: 'Zoom (hold)',
      lb: 'Machine gun',
      back: 'Open map',
      ls: 'Drive',
      map: 'Open map',
      order: 'Mark (hold: ping wheel)',
      rt: 'Cannon',
      rb: 'Launch missile',
      start: 'Pause',
      y: 'Thermal camera',
      b: 'Smoke',
      a: 'Lock on, hack tower',
      x: 'Radar pulse',
      rs: 'Aim (press: escort waits)',
    },
  ],
  ghost: [
    'Ghost',
    {
      lt: 'Zoom (hold)',
      lb: 'Machine gun',
      back: 'Open map',
      ls: 'Drive',
      map: 'Open map',
      order: 'Mark (hold: ping wheel)',
      rt: 'Machine gun',
      rb: 'Small missile',
      start: 'Pause',
      y: 'Thermal camera',
      b: 'Smoke',
      a: 'Lock on, hack tower',
      x: 'Find jammers and SAMs',
      rs: 'Aim (press: missile)',
    },
  ],
  map: [
    'Full map',
    {
      lt: 'Zoom out',
      lb: 'Previous base',
      back: 'Close map',
      ls: 'Move around',
      map: 'Close map',
      rt: 'Zoom in',
      rb: 'Next base',
      start: 'Pause',
      b: 'Close map',
      a: 'Set target or mark',
      x: 'Find me',
      y: 'Legend',
      rs: 'Zoom (scrolls the legend)',
    },
  ],
  keys: ['Keyboard'],
  numbers: ['All numbers'],
};

export const KEYS = [
  ['', 'Helicopter', 'Tank', 'Ghost', 'Full map'],
  ['WASD', 'Fly', 'Drive', 'Drive', 'Move around'],
  ['Mouse or arrows', 'Look and aim', 'Look and aim', 'Look and aim', 'Mouse moves, up and down arrows zoom'],
  ['Space or left mouse', 'Gun', 'Cannon', 'Machine gun', 'Space zooms in, click selects'],
  ['Shift or right mouse', 'Zoom and laser', 'Zoom', 'Zoom', 'Zoom out'],
  ['E', 'Fly up', 'Launch missile', 'Small missile', 'Next base'],
  ['Q', 'Fly down', 'Machine gun', 'Machine gun', 'Previous base'],
  ['F', 'Lock on target', 'Lock on, hack tower', 'Lock on, hack tower', 'Set target or mark'],
  ['X', 'Hook crate or tank', 'Radar pulse', 'Find jammers', 'Find me'],
  ['C', 'Flares', 'Smoke', 'Smoke', 'Close map'],
  ['R', 'Thermal camera', 'Thermal camera', 'Thermal camera', 'Legend'],
  ['G', 'Mark a spot', 'Mark a spot', 'Mark a spot', ''],
  ['V', 'Small missile', 'Escort waits or follows', 'Small missile', ''],
  ['Hold G', 'Ping wheel', 'Ping wheel', 'Ping wheel', ''],
  ['1, 2, 3', 'Take an upgrade', 'Take an upgrade', 'Take an upgrade', ''],
  ['M', 'Open map', 'Open map', 'Open map', 'Close map'],
  ['Esc', 'Pause', 'Pause', 'Pause', 'Pause'],
];
