// Neon Coast Rush — shared tuning constants.
// One place for every number that shapes how the race feels.

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

// The road is built from short slices; each slice is this long in world units.
export const SEGMENT_LENGTH = 200;
export const ROAD_HALF_WIDTH = 2200;
export const RUMBLE_LENGTH = 3;
export const DRAW_DISTANCE = 220;

// How many slices the whole coastal loop holds, and how many laps a race runs.
export const SEGMENTS_PER_LAP = 420;
export const TOTAL_LAPS = 3;

// Speeds are in world units per second; the HUD converts to km/h.
export const TOP_SPEED = SEGMENT_LENGTH * 62;
export const OFFROAD_TOP_SPEED = SEGMENT_LENGTH * 26;
export const ACCELERATION = TOP_SPEED / 4.5;
export const BRAKING = -TOP_SPEED * 0.9;
export const NATURAL_DECEL = -TOP_SPEED / 6;
export const OFFROAD_DECEL = -TOP_SPEED / 1.6;
export const CENTRIFUGAL = 0.24;
export const BOOST_MULTIPLIER = 1.55;
export const BOOST_DRAIN_PER_SECOND = 0.45;
export const BOOST_PAD_REFILL = 0.55;

// Steering: how far the car slides sideways per second at full lock.
export const STEER_SPEED = 2.6;

// The seeded coastal course, so every run of the game drives the same road.
export const TRACK_SEED = 20261202;

// Camera height above the road and how far ahead the camera sits.
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 1 / Math.tan(((100 / 2) * Math.PI) / 180);

// Colours for the alternating road slices, the sand and the sea.
export const COLORS = {
  lightRoad: '#4a4a58',
  darkRoad: '#444452',
  lightRumble: '#ff5e7a',
  darkRumble: '#f2f2f2',
  lightSand: '#e8c98f',
  darkSand: '#dfc184',
  sea: '#1e7fa8',
  deepSea: '#14648c',
  skyTop: '#1b2a5e',
  skyMid: '#ff7e5f',
  skyLow: '#feb47b',
};

// The three AI rivals: name, car colour and cruising pace (fraction of top speed).
export const RIVALS = [
  { name: 'MARA', color: '#ffcf3d', pace: 0.86 },
  { name: 'KAI', color: '#37c8ff', pace: 0.82 },
  { name: 'LUNA', color: '#c86bff', pace: 0.78 },
];

export const PLAYER_COLOR = '#ff2e63';
export const TRAFFIC_COLORS = ['#e8e8e8', '#9fb4c7', '#ff9f43', '#7ee081'];
