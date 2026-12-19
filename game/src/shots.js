// Emberwing Run — screenshot states. Each ?shot= state is built by flying the
// real game logic to that moment, then freezing it for the render.
import { RINGS } from './config.js';
import { newGame, startRun, step } from './world.js';

const IDLE = { pitch: 0, roll: 0, yaw: 0, throttle: 0, boost: false };

function place(g, ringIndex, back, dy = 0, dx = 0) {
  const r = RINGS[ringIndex];
  g.ring = ringIndex;
  g.x = r.x + dx;
  g.y = r.y + dy;
  g.z = r.z - back;
  g.prevZ = g.z;
  return g;
}

export function shotState(name) {
  const g = newGame();
  if (name === 'title') {
    // Title over the valley, already airborne toward ring 1.
    place(g, 0, 300);
    g.speed = 64; g.throttle = 0.66; g.time = 4;
    g.mode = 'title';
    return g;
  }
  startRun(g);
  if (name === 'cover') {
    // The cover: ring 8 dead ahead, town and river below, runway beyond.
    place(g, 7, 265, 6, -14);
    g.heading = 0.045; g.roll = 0.34; g.pitch = 0.03;
    g.speed = 71; g.throttle = 0.78; g.time = 52.4;
    g.score = 2685; g.combo = 7; g.bestCombo = 7;
    g.flash = 0.9; g.flashText = 'DEAD CENTRE  +475';
    for (let i = 0; i < 30; i++) step(g, { ...IDLE, roll: 0.12 }, 1 / 60);
    g.flash = 0.9; g.flashText = 'DEAD CENTRE  +475';
    g.messageT = 0;
    return g;
  }
  if (name === 'bank') {
    // Hard bank over the river town, ring 4 ahead-left.
    place(g, 3, 360, 18, -55);
    g.heading = 0.14; g.roll = 0.52; g.pitch = 0.04;
    g.speed = 66; g.throttle = 0.7; g.time = 27.8;
    g.score = 940; g.combo = 3; g.bestCombo = 3;
    g.message = 'Bank onto Ring 4 — keep the nose up!';
    g.messageT = 3;
    for (let i = 0; i < 24; i++) step(g, { ...IDLE, roll: 0.5 }, 1 / 60);
    g.messageT = 3;
    return g;
  }
  if (name === 'finish') {
    g.ring = 12; g.x = -30; g.y = 46; g.z = 3840; g.prevZ = g.z;
    g.heading = 0.07; g.roll = 0.1; g.pitch = -0.05;
    g.speed = 52; g.throttle = 0.34; g.time = 88.2;
    g.score = 5210; g.combo = 12; g.bestCombo = 12;
    g.message = 'All rings clear — land on Runway 36!';
    g.messageT = 3;
    for (let i = 0; i < 20; i++) step(g, IDLE, 1 / 60);
    return g;
  }
  return g;
}
