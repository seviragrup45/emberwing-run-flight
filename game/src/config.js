// Emberwing Run — course data. One valley, twelve golden rings, one runway.
// Coordinates are metres: x east, y up, z north. The course runs north (+z).

export const TITLE = 'Emberwing Run';
export const SUBTITLE = 'Golden rings over the sunset valley';

export const RINGS = [
  { x: 0,    y: 150, z: 420,  r: 62 },
  { x: -90,  y: 175, z: 760,  r: 58 },
  { x: 70,   y: 205, z: 1100, r: 55 },
  { x: 150,  y: 165, z: 1440, r: 52 },
  { x: 40,   y: 230, z: 1780, r: 50 },
  { x: -120, y: 195, z: 2120, r: 47 },
  { x: -40,  y: 150, z: 2460, r: 45 },
  { x: 90,   y: 185, z: 2780, r: 43 },
  { x: 30,   y: 140, z: 3060, r: 41 },
  { x: -60,  y: 120, z: 3320, r: 39 },
  { x: 0,    y: 100, z: 3560, r: 37 },
  { x: 0,    y: 82,  z: 3780, r: 36 },
];

// Runway 36: threshold at z 4050, far end z 4750, centreline x 0, elevation 0.
export const RUNWAY = { x: 0, z0: 4050, z1: 4750, halfWidth: 34 };

export const START = { x: 0, y: 150, z: 40, heading: 0, pitch: 0, roll: 0, speed: 62, throttle: 0.62 };

// Terrain height: flat valley floor, rising shoulders, high snowy walls far out.
export function terrainHeight(x, z) {
  const ax = Math.abs(x);
  if (ax < 420) return 0;
  const t = (ax - 420) / 900;
  const ridge = Math.sin(z * 0.004 + ax * 0.002) * 40 + Math.sin(z * 0.011) * 18;
  return Math.min(520, t * t * 560 + Math.max(0, ridge) * t);
}

export function riverX(z) {
  return Math.sin(z * 0.0016) * 130 - 275;
}

// Deterministic pseudo-random from an integer seed (no Math.random in world gen).
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Town blocks on the east bank, farm plots west, pine stands on both shoulders.
export function buildScenery() {
  const rand = rng(20261219);
  const buildings = [];
  for (let i = 0; i < 90; i++) {
    const z = 500 + rand() * 3300;
    const x = 315 + rand() * 145;
    buildings.push({ x, z, w: 22 + rand() * 26, d: 22 + rand() * 26, h: 14 + rand() * 42, tone: rand() });
  }
  for (let i = 0; i < 26; i++) {
    const z = 700 + rand() * 2900;
    buildings.push({ x: -330 + rand() * 90, z, w: 20 + rand() * 20, d: 20 + rand() * 20, h: 12 + rand() * 26, tone: rand() });
  }
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (300 + rand() * 620);
    const z = -100 + rand() * 5200;
    if (Math.abs(x) < 430 && z > 3900) continue;
    trees.push({ x, z, s: 0.8 + rand() * 1.1, tone: rand() });
  }
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({ x: (rand() - 0.5) * 2600, y: 520 + rand() * 260, z: rand() * 5400, s: 70 + rand() * 130 });
  }
  return { buildings, trees, clouds };
}

export const SCENERY = buildScenery();
