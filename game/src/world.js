// Emberwing Run — flight model and game rules. Pure logic, no DOM, so Node can test it.
import { RINGS, RUNWAY, START, terrainHeight } from './config.js';

const DEG = Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function newGame() {
  return {
    mode: 'title', // title | play | pause | crash | finish
    x: START.x, y: START.y, z: START.z,
    heading: START.heading, pitch: START.pitch, roll: START.roll,
    speed: START.speed, throttle: START.throttle, // speed in m/s, shown as knots
    ring: 0, score: 0, combo: 0, bestCombo: 0, time: 0,
    flash: 0, flashText: '', message: '', messageT: 0,
    stall: false, wind: 0, landed: false, grade: '', prop: 0,
    trail: [], prevZ: START.z,
  };
}

export function startRun(g) {
  const fresh = newGame();
  Object.assign(g, fresh, { mode: 'play', message: 'Fly through the golden ring!', messageT: 3 });
  return g;
}

export function knots(g) { return Math.round(g.speed * 1.944); }
export function feet(g) { return Math.round(g.y * 3.281); }
export function headingDeg(g) {
  let d = Math.round(g.heading / DEG) % 360;
  if (d < 0) d += 360;
  return d;
}

// input: {pitch:-1..1 (1 = nose up), roll:-1..1, yaw:-1..1, throttle:-1..1, boost:bool}
export function step(g, input, dt) {
  if (g.mode !== 'play') return g;
  dt = clamp(dt, 0, 0.05);
  g.time += dt;
  g.prop += dt * (18 + g.throttle * 40);
  if (g.flash > 0) g.flash -= dt;
  if (g.messageT > 0) g.messageT -= dt;

  // Wind grows after ring 6: a slow, readable push the pilot must correct for.
  g.wind = g.ring >= 6 ? Math.sin(g.time * 0.45) * 7 : 0;

  g.throttle = clamp(g.throttle + input.throttle * dt * 0.55, 0, 1);
  const targetSpeed = 44 + g.throttle * 52 + (input.boost ? 16 : 0) - (input.brake ? 13 : 0)
    - Math.sin(g.pitch) * 26;
  g.speed = lerp(g.speed, targetSpeed, clamp(dt * 0.55, 0, 1));

  g.stall = g.speed < 36;
  const authority = clamp(g.speed / 70, 0.35, 1.15);
  g.pitch = clamp(g.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.55);
  if (g.stall) g.pitch = clamp(g.pitch - dt * 0.55, -0.62, 0.55); // nose drops
  if (!input.pitch) g.pitch = lerp(g.pitch, 0, dt * 0.35);

  const targetRoll = input.roll * 1.05;
  g.roll = lerp(g.roll, targetRoll, clamp(dt * 4.2, 0, 1));
  g.heading += (Math.sin(g.roll) * 0.62 * authority + input.yaw * 0.32) * dt;

  g.prevZ = g.z;
  const vx = Math.sin(g.heading) * Math.cos(g.pitch) * g.speed + g.wind;
  const vz = Math.cos(g.heading) * Math.cos(g.pitch) * g.speed;
  let vy = Math.sin(g.pitch) * g.speed - (g.stall ? 13 : 0);
  // Ground effect over the strip: the last metres cushion the sink, so a
  // gentle flare lands instead of slamming — steep or fast still crashes.
  const overStrip = Math.abs(g.x - RUNWAY.x) <= RUNWAY.halfWidth + 26 && g.z > RUNWAY.z0 - 260 && g.z < RUNWAY.z1;
  if (overStrip && g.y < 26 && vy < 0) vy *= 0.42;
  g.x += vx * dt;
  g.z += vz * dt;
  g.y += vy * dt;
  g.y = Math.min(g.y, 720);
  g.x = clamp(g.x, -1500, 1500);

  g.trail.push({ x: g.x, y: g.y, z: g.z });
  if (g.trail.length > 46) g.trail.shift();

  checkRing(g);
  checkGround(g);
  return g;
}

function checkRing(g) {
  if (g.ring >= RINGS.length) return;
  const r = RINGS[g.ring];
  const crossed = (g.prevZ - r.z) * (g.z - r.z) <= 0 && Math.abs(g.z - r.z) < 90;
  const dx = g.x - r.x, dy = g.y - r.y;
  const dist = Math.hypot(dx, dy);
  if (crossed && dist <= r.r) {
    const centred = dist <= r.r * 0.38;
    g.combo += 1;
    g.bestCombo = Math.max(g.bestCombo, g.combo);
    const points = (centred ? 300 : 180) + g.combo * 25;
    g.score += points;
    g.flash = 1.15;
    g.flashText = (centred ? 'DEAD CENTRE  +' : 'RING CLEAR  +') + points;
    g.ring += 1;
    if (g.ring === RINGS.length) {
      g.message = 'All rings clear — land on Runway 36!';
      g.messageT = 4;
    } else if (g.ring === 6) {
      g.message = 'Crosswind rising — watch your drift!';
      g.messageT = 3.5;
    }
  } else if (g.z > r.z + 130 && Math.cos(g.heading) > 0.4) {
    // Flew well past the ring without threading it: combo lost, ring stays lit behind.
    if (g.combo > 0) { g.combo = 0; g.message = 'Ring missed — turn back for it!'; g.messageT = 3; }
  }
}

function checkGround(g) {
  const ground = terrainHeight(g.x, g.z);
  const onRunway = Math.abs(g.x - RUNWAY.x) <= RUNWAY.halfWidth && g.z >= RUNWAY.z0 - 60 && g.z <= RUNWAY.z1;
  const headingOk = Math.abs(((headingDeg(g) + 180) % 360) - 180) <= 26;
  // A low, aligned, gentle pass over the strip is a touchdown (flare capture),
  // so the player never has to thread the last metre exactly.
  if (onRunway && headingOk && g.y <= 15 && g.speed <= 82 && g.pitch >= -0.36 && g.ring >= 1) {
    g.y = 4;
    g.landed = true;
    g.mode = 'finish';
    const timeBonus = Math.max(0, Math.round(2400 - g.time * 14));
    const ringBonus = g.ring * 120;
    g.score += 1000 + timeBonus + ringBonus;
    g.grade = g.ring === RINGS.length && g.time < 95 ? 'S — Sunset Ace'
      : g.ring >= 10 ? 'A — Valley Pilot'
      : g.ring >= 7 ? 'B — Ring Runner'
      : 'C — Safe Arrival';
    g.flashText = 'TOUCHDOWN!';
    g.flash = 2;
  } else if (g.y <= ground + 4) {
    g.y = Math.max(ground + 2, 2);
    g.mode = 'crash';
    g.grade = onRunway ? 'Too fast or too steep for the strip' : 'The valley floor is unforgiving';
  }
}

export function ringTarget(g) {
  if (g.ring < RINGS.length) return RINGS[g.ring];
  return { x: RUNWAY.x, y: 26, z: RUNWAY.z0 + 220, r: 40 };
}
