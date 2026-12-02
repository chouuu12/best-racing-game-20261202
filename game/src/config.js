// config.js — every number that tunes Velocity Rush: view, physics, cars, tracks.
// One job: hold the constants. Nothing here draws, simulates or listens.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const RACE_LAPS = 3;

export const PHYSICS = {
  accel: 560, // px/s^2, full throttle
  brake: 980, // px/s^2
  reverseAccel: 330,
  maxSpeed: 660, // px/s at the top end
  maxReverse: 210,
  drag: 0.32, // 1/s, air drag at speed
  offTrackDrag: 1.7, // extra drag on grass / sand
  grip: 8.0, // 1/s, how fast velocity lines up with the nose
  offTrackGrip: 3.0,
  steerRate: 2.9, // rad/s at crawl speed
  steerAtSpeed: 1.5, // rad/s at top speed
  driftGrip: 2.1, // grip while sliding on purpose
  driftMinSpeed: 330, // px/s before a slide can start
  carRadius: 17, // collision circle
};

// Six cars, told apart by silhouette as well as colour. The player picks one;
// the other five fill the grid. topSpeed / accel / handling are small multipliers.
export const CARS = [
  { name: 'Comet', shape: 'dart', color: '#ff4757', accent: '#ffd32a', topSpeed: 1.0, accel: 1.0, handling: 1.0 },
  { name: 'Vortex', shape: 'coupe', color: '#2ed573', accent: '#1e90ff', topSpeed: 0.99, accel: 1.04, handling: 1.05 },
  { name: 'Falcon', shape: 'f1', color: '#ffa502', accent: '#2f3542', topSpeed: 1.04, accel: 0.96, handling: 0.95 },
  { name: 'Manta', shape: 'wagon', color: '#5352ed', accent: '#70a1ff', topSpeed: 0.97, accel: 1.02, handling: 1.08 },
  { name: 'Rhino', shape: 'pickup', color: '#eccc68', accent: '#57606f', topSpeed: 0.96, accel: 1.08, handling: 1.0 },
  { name: 'Sprite', shape: 'kart', color: '#ff6b81', accent: '#ffffff', topSpeed: 1.01, accel: 0.99, handling: 1.12 },
];

// Three original circuits. points are the Catmull-Rom control points of the
// centreline in world pixels; width is the asphalt width; palette is per-track.
export const TRACKS = [
  {
    id: 'sunset',
    name: 'Sunset Loop',
    tagline: 'Fast, flowing, forgiving — learn the car here.',
    difficulty: 'Easy',
    lengthLabel: '2.4 km',
    width: 124,
    points: [
      [520, 430], [1080, 300], [1750, 310], [2190, 560], [2280, 980],
      [2030, 1330], [1480, 1440], [1180, 1180], [900, 1380], [470, 1160], [370, 760],
    ],
    palette: {
      ground: '#3f7a3a', groundAlt: '#386b34', asphalt: '#3a3f4a', asphaltEdge: '#2c303a',
      kerbA: '#e84118', kerbB: '#f5f6fa', line: '#f5f6fa', decor: 'palms',
      sky: '#2b1055', sun: '#ff9f43',
    },
  },
  {
    id: 'harbor',
    name: 'Harbor Hairpins',
    tagline: 'Tight 180s between the containers. Brake early, win late.',
    difficulty: 'Medium',
    lengthLabel: '2.1 km',
    width: 108,
    points: [
      [520, 480], [900, 320], [1350, 420], [1620, 300], [2050, 380],
      [2220, 720], [1900, 900], [2100, 1180], [1650, 1350], [1350, 1080],
      [950, 1350], [560, 1180], [700, 900], [420, 780],
    ],
    palette: {
      ground: '#5d6d7e', groundAlt: '#546474', asphalt: '#33373f', asphaltEdge: '#26292f',
      kerbA: '#fdcb6e', kerbB: '#2d3436', line: '#dfe6e9', decor: 'containers',
      sky: '#0c2461', sun: '#e58e26',
    },
  },
  {
    id: 'alpine',
    name: 'Alpine Switchbacks',
    tagline: 'S-curves and a plunging hairpin. One mistake costs a lap.',
    difficulty: 'Hard',
    lengthLabel: '2.8 km',
    width: 100,
    points: [
      [480, 520], [820, 300], [1150, 560], [1500, 320], [1850, 540],
      [2210, 420], [2280, 820], [1950, 980], [2150, 1300], [1680, 1420],
      [1450, 1120], [1080, 1380], [760, 1120], [980, 860], [560, 900], [400, 780],
    ],
    palette: {
      ground: '#2f5d3a', groundAlt: '#2a5233', asphalt: '#343a44', asphaltEdge: '#272b33',
      kerbA: '#ffffff', kerbB: '#0984e3', line: '#f5f6fa', decor: 'pines',
      sky: '#1b2a4a', sun: '#dfe6e9',
    },
  },
];
