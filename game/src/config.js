// Cliffside Grand Prix — tuning, palette and track layout.
// One file holds every magic number so the rest of the game reads cleanly.

export const WORLD = { width: 3600, height: 2600 };

export const RACE = {
  laps: 3,
  opponents: 3,
  countdownMs: 3000,
};

// The circuit: control points of a closed Catmull-Rom loop, y grows downwards.
// Start/finish sits on the long bottom straight; the loop runs clockwise on
// screen: bottom straight -> sweeping right side -> top straight -> tight
// hairpin at the top-left -> bridge over the cove -> back to the straight.
export const TRACK_POINTS = [
  [520, 2080],
  [1150, 2140],
  [1900, 2120],
  [2560, 2050],
  [3050, 1880],
  [3300, 1480],
  [3220, 1020],
  [2850, 660],
  [2250, 540],
  [1620, 560],
  [1120, 520],
  [760, 660],
  [700, 1060],
  [880, 1380],
  [680, 1700],
  [420, 1940],
];

export const TRACK = {
  halfWidth: 96,
  samplesPerSegment: 24,
  kerbEvery: 3, // draw a kerb block every Nth sample on corners
};

// The cove: a sea inlet on the west side that the bridge crosses.
export const COVE = { x: 720, y: 1550, rx: 260, ry: 230 };
// The open sea hugs the east edge; its coastline wobbles with a sine.
export const SEA = { baseX: 3440, wobble: 70, wobbleFreq: 0.004 };

export const CAR = {
  length: 46,
  width: 24,
  accel: 460,
  brake: 980,
  reverseMax: 220,
  maxSpeed: 640,
  offTrackMax: 300,
  turnRate: 2.9,
  gripRoad: 20.0,
  gripOff: 3.2,
  driftSlip: 130, // lateral speed above this leaves skid marks
};

// Player + 3 rivals: distinct colours and silhouettes (nose / wing shapes).
export const DRIVERS = [
  { name: 'YOU', colour: '#ffcf3d', dark: '#c78d00', nose: 'sharp', number: 7 },
  { name: 'MARINA', colour: '#ff4d5e', dark: '#a81f2e', nose: 'round', number: 12 },
  { name: 'KAI', colour: '#3da5ff', dark: '#155a9e', nose: 'wide', number: 23 },
  { name: 'PETRA', colour: '#7be36b', dark: '#2f7d24', nose: 'sharp', number: 44 },
];

export const AI = {
  steerLookBase: 8, // samples ahead for steering (short: follows the bend it is in)
  steerLookSpeed: 0.02,
  brakeLookBase: 25, // samples ahead for braking (long: sees the hairpin coming)
  brakeLookSpeed: 0.05,
  skill: [0.93, 0.965, 1.0], // per rival, slowest to fastest
  rubberBand: 0.09, // speed factor swung by distance to the player
  rubberBandRange: 900,
};

export const PALETTE = {
  grassA: '#58a34a',
  grassB: '#4c9240',
  sand: '#e8d39a',
  sea: '#2f7fc4',
  seaDeep: '#1f5f9e',
  cliff: '#b98a5a',
  cliffDark: '#8a5f36',
  asphalt: '#3c3f46',
  asphaltEdge: '#e8e8e8',
  kerbRed: '#e23b3b',
  kerbWhite: '#f5f2e8',
  bridgeWood: '#8a5a2e',
  bridgeRail: '#5d3c1c',
  tyre: '#1c1c20',
  tree: '#2e7d32',
  treeDark: '#1f5c24',
  standRoof: '#d8443c',
  hudBar: 'rgba(12, 16, 28, 0.88)',
  hudText: '#ffffff',
  hudAccent: '#ffcf3d',
};

export const AUDIO = {
  engineBaseHz: 62,
  engineTopHz: 240,
  musicNotes: [262, 330, 392, 523, 392, 330],
};
