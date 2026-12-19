// Emberwing Run — canvas renderer. A small honest 3D projector: every polygon,
// ring, building and tree is a real world point projected through the chase camera.
import { RINGS, RUNWAY, SCENERY, riverX, terrainHeight } from './config.js';
import { clamp, feet, headingDeg, knots, ringTarget } from './world.js';

let W = 1280, H = 720;

function camera(g) {
  // Chase camera behind and above the aircraft, looking along its heading.
  const back = 34, up = 13;
  const cx = g.x - Math.sin(g.heading) * back;
  const cz = g.z - Math.cos(g.heading) * back;
  const cy = g.y + up - Math.sin(g.pitch) * 18;
  const yaw = g.heading, pitch = g.pitch * 0.72 - 0.055, roll = g.roll * 0.24;
  const sy = Math.sin(yaw), cyw = Math.cos(yaw);
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const sr = Math.sin(roll), cr = Math.cos(roll);
  return {
    project(x, y, z) {
      let dx = x - cx, dy = y - cy, dz = z - cz;
      // world -> heading frame
      let lx = dx * cyw - dz * sy;
      let lz = dx * sy + dz * cyw;
      // pitch
      let ly = dy * cp - lz * sp;
      let fz = dy * sp + lz * cp;
      // roll
      const rx = lx * cr - ly * sr;
      const ry = lx * sr + ly * cr;
      if (fz < 6) return null;
      const f = (H * 0.92) / fz;
      return { x: W / 2 + rx * f, y: H * 0.52 - ry * f, z: fz, f };
    },
  };
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function sky(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, '#1d3f7a');
  grad.addColorStop(0.42, '#4a7fc1');
  grad.addColorStop(0.68, '#e8906a');
  grad.addColorStop(0.86, '#ffb35c');
  grad.addColorStop(1, '#ffd98a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Low sun, ahead-left of the course.
  const sx = W * 0.72 - Math.sin(g.heading) * 160, sy = H * 0.40;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 240);
  glow.addColorStop(0, 'rgba(255,244,190,0.95)');
  glow.addColorStop(0.18, 'rgba(255,190,90,0.55)');
  glow.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 250, sy - 250, 500, 500);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
}

function mountains(ctx, cam, g) {
  // Far snowy ridge line on both shoulders, drawn as projected peaks.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const z = g.z - 300 + i * 260;
      const x = side * (1250 + Math.sin(i * 2.7 + side) * 190);
      const h = 470 + Math.sin(i * 1.9 + side * 3) * 150;
      const baseL = cam.project(x - 340, 0, z);
      const baseR = cam.project(x + 340, 0, z);
      const peak = cam.project(x, h, z);
      if (!baseL || !baseR || !peak) continue;
      poly(ctx, [baseL, peak, baseR], side < 0 ? '#5a6f9e' : '#6479a8');
      const snowL = cam.project(x - 105, h * 0.76, z);
      const snowR = cam.project(x + 105, h * 0.76, z);
      if (snowL && snowR) poly(ctx, [snowL, peak, snowR], '#f4f8ff');
    }
  }
}

const FIELD = ['#6fae4e', '#7fbc55', '#5d9c46', '#93c75f', '#c9b458', '#86b84f'];

function ground(ctx, cam, g) {
  // Base valley colour first, so cells clipped by the near plane never leave sky holes.
  ctx.fillStyle = '#63954c';
  ctx.fillRect(0, H * 0.46, W, H * 0.54);
  const step = 150;
  const zStart = Math.floor((g.z - 260) / step) * step;
  const cells = [];
  for (let zi = 0; zi < 26; zi++) {
    const z = zStart + zi * step;
    for (let xi = -9; xi < 9; xi++) {
      const x = xi * step;
      const pts = [
        cam.project(x, terrainHeight(x, z), z),
        cam.project(x + step, terrainHeight(x + step, z), z),
        cam.project(x + step, terrainHeight(x + step, z + step), z + step),
        cam.project(x, terrainHeight(x, z + step), z + step),
      ];
      if (pts.some((p) => !p)) continue;
      const shade = Math.abs(((xi * 73856093) ^ (Math.round(z / step) * 19349663)) % FIELD.length);
      let fill = FIELD[shade];
      if (Math.abs(x) > 600) fill = '#4d7a52';
      if (Math.abs(x) > 950) fill = '#5d7296';
      cells.push({ pts, fill, z: pts[0].z });
    }
  }
  cells.sort((a, b) => b.z - a.z);
  for (const c of cells) poly(ctx, c.pts, c.fill);
}

function river(ctx, cam, g) {
  ctx.lineCap = 'round';
  for (let i = 24; i >= 0; i--) {
    const z = g.z - 200 + i * 150;
    if (z > 3850) continue; // the river bends away before the airfield
    const a = cam.project(riverX(z), 1.5, z);
    const b = cam.project(riverX(z + 150), 1.5, z + 150);
    if (!a || !b) continue;
    ctx.strokeStyle = '#2e7fc2';
    ctx.lineWidth = clamp(42 * a.f, 2, 44);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(170,225,255,0.75)';
    ctx.lineWidth = clamp(14 * a.f, 1, 20);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function runway(ctx, cam) {
  const x0 = RUNWAY.x - RUNWAY.halfWidth, x1 = RUNWAY.x + RUNWAY.halfWidth;
  poly(ctx, [cam.project(x0, 1, RUNWAY.z0), cam.project(x1, 1, RUNWAY.z0),
             cam.project(x1, 1, RUNWAY.z1), cam.project(x0, 1, RUNWAY.z1)], '#333a44');
  // Threshold piano keys, centreline dashes, edge lights.
  for (let i = -3; i <= 3; i++) {
    const x = i * 8;
    poly(ctx, [cam.project(x - 2.4, 1.4, RUNWAY.z0 + 12), cam.project(x + 2.4, 1.4, RUNWAY.z0 + 12),
               cam.project(x + 2.4, 1.4, RUNWAY.z0 + 62), cam.project(x - 2.4, 1.4, RUNWAY.z0 + 62)], '#f5f7fa');
  }
  for (let z = RUNWAY.z0 + 110; z < RUNWAY.z1 - 40; z += 90) {
    poly(ctx, [cam.project(-2, 1.4, z), cam.project(2, 1.4, z),
               cam.project(2, 1.4, z + 42), cam.project(-2, 1.4, z + 42)], '#f5f7fa');
  }
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 100) {
    for (const x of [x0 - 5, x1 + 5]) {
      const p = cam.project(x, 3, z);
      if (!p) continue;
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3.2 * p.f, 1.4, 6), 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = cam.project(0, 2, RUNWAY.z0 + 150);
  if (label && label.z < 1500) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${clamp(44 * label.f, 10, 54)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', label.x, label.y);
  }
}

function buildings(ctx, cam, g) {
  const list = SCENERY.buildings
    .filter((b) => b.z > g.z + 130 && b.z < g.z + 2600)
    .sort((a, b) => b.z - a.z);
  for (const b of list) {
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
    const top = b.h;
    const warm = b.tone > 0.5;
    poly(ctx, [cam.project(x0, 0, z0), cam.project(x0, top, z0), cam.project(x1, top, z0), cam.project(x1, 0, z0)],
      warm ? '#a86a4e' : '#7d8aa0');
    poly(ctx, [cam.project(x0, top, z0), cam.project(x0, top, z1), cam.project(x1, top, z1), cam.project(x1, top, z0)],
      warm ? '#c9855c' : '#98a6ba');
    // Lit windows on the face toward the course.
    const faceX = b.x > 0 ? x0 : x1;
    for (let wy = 8; wy < top - 4; wy += 11) {
      const p = cam.project(faceX, wy, b.z);
      if (!p) continue;
      ctx.fillStyle = 'rgba(255,222,130,0.95)';
      const s = clamp(3.4 * p.f, 1, 5);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
  }
}

function trees(ctx, cam, g) {
  const list = SCENERY.trees
    .filter((t) => t.z > g.z + 70 && t.z < g.z + 2400)
    .sort((a, b) => b.z - a.z);
  for (const t of list) {
    const baseY = terrainHeight(t.x, t.z);
    const base = cam.project(t.x, baseY, t.z);
    const tip = cam.project(t.x, baseY + 30 * t.s, t.z);
    if (!base || !tip) continue;
    const w = clamp(15 * t.s * base.f, 1.5, 42);
    ctx.fillStyle = t.tone > 0.5 ? '#2e6b3e' : '#35784a';
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath(); ctx.fill();
  }
}

function clouds(ctx, cam, g) {
  for (const c of SCENERY.clouds) {
    if (c.z < g.z - 200 || c.z > g.z + 3600) continue;
    const p = cam.project(c.x, c.y, c.z);
    if (!p) continue;
    const w = clamp(c.s * p.f, 8, 340);
    ctx.fillStyle = 'rgba(255,238,224,0.88)';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.42, 0.08, 0.36], [0.42, 0.08, 0.38], [0.1, -0.16, 0.4]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function rings(ctx, cam, g) {
  // Far rings first so the next ring always draws on top.
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const r = RINGS[i];
    if (i < g.ring || i > g.ring + 3) continue; // next ring plus three previews, no clutter
    const centre = cam.project(r.x, r.y, r.z);
    if (!centre) continue;
    const radius = r.r * centre.f;
    if (radius < 3) continue;
    const next = i === g.ring;
    const pulse = next ? 1 + Math.sin(g.time * 5) * 0.035 : 1;
    ctx.save();
    if (next) { ctx.shadowColor = '#ffbe3c'; ctx.shadowBlur = 26; }
    ctx.strokeStyle = next ? '#ffb61e' : 'rgba(255,214,120,0.55)';
    ctx.lineWidth = clamp(radius * 0.16, 2.5, 26);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = next ? '#fff0b8' : 'rgba(255,240,200,0.5)';
    ctx.lineWidth = clamp(radius * 0.055, 1, 8);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (next) {
      // Beacon column + number so the target reads from far away.
      const top = cam.project(r.x, r.y + 190, r.z);
      if (top) {
        ctx.strokeStyle = 'rgba(255,200,70,0.4)';
        ctx.lineWidth = clamp(4 * centre.f, 1.5, 7);
        ctx.setLineDash([10, 12]);
        ctx.beginPath(); ctx.moveTo(centre.x, centre.y - radius); ctx.lineTo(top.x, top.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#fff7dd';
      ctx.font = `900 ${clamp(radius * 0.62, 15, 64)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), centre.x, centre.y - radius * 0.58);
    }
  }
}

function trail(ctx, cam, g) {
  if (g.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let started = false;
  for (const p of g.trail) {
    const s = cam.project(p.x, p.y - 2, p.z);
    if (!s) continue;
    if (!started) { ctx.moveTo(s.x, s.y); started = true; } else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
}

// The aircraft, seen from behind-above: big in frame, banking with the roll.
function aircraft(ctx, g) {
  const cx = W / 2, cy = H * 0.615;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.94, 0.94);
  ctx.rotate(g.roll * 0.68);
  const bob = Math.sin(g.time * 7) * 2;
  ctx.translate(0, bob);
  // Shadow-side wing, then lit wing.
  const wing = (dir, fill, tip) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(dir * 26, -6);
    ctx.lineTo(dir * 252, 34);
    ctx.lineTo(dir * 258, 58);
    ctx.lineTo(dir * 30, 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.moveTo(dir * 206, 22); ctx.lineTo(dir * 252, 34); ctx.lineTo(dir * 258, 58); ctx.lineTo(dir * 210, 48);
    ctx.closePath(); ctx.fill();
  };
  wing(-1, '#c23b2a', '#ffb61e');
  wing(1, '#e04a30', '#ffcf4d');
  // Tailplane and fin.
  ctx.fillStyle = '#c23b2a';
  ctx.beginPath();
  ctx.moveTo(-92, 96); ctx.lineTo(92, 96); ctx.lineTo(78, 118); ctx.lineTo(-78, 118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb61e';
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(7, 58); ctx.lineTo(10, 112); ctx.lineTo(-10, 112);
  ctx.closePath(); ctx.fill();
  // Fuselage: nose away from us (up-screen), tail toward us.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#a52f21'); body.addColorStop(0.45, '#f0563a'); body.addColorStop(1, '#b93424');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(30, -96, 36, -30, 30, 40);
  ctx.bezierCurveTo(26, 88, 16, 112, 0, 118);
  ctx.bezierCurveTo(-16, 112, -26, 88, -30, 40);
  ctx.bezierCurveTo(-36, -30, -30, -96, 0, -118);
  ctx.closePath(); ctx.fill();
  // Cream cheatline and canopy glass.
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath(); ctx.ellipse(0, 52, 19, 48, 0, 0, Math.PI * 2); ctx.fill();
  const glass = ctx.createLinearGradient(0, -86, 0, -6);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(1, '#2b6ea8');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -46, 21, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-7, -64, 6, 20, -0.25, 0, Math.PI * 2); ctx.fill();
  // Propeller blur disc at the nose.
  ctx.save();
  ctx.translate(0, -122);
  ctx.fillStyle = 'rgba(40,36,34,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(g.prop) * 0.1);
  ctx.fillStyle = 'rgba(40,36,34,0.55)';
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(0, -120, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(10,22,38,0.88)';
  ctx.strokeStyle = 'rgba(150,210,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function gauge(ctx, x, y, r, label, value, frac, colour) {
  ctx.fillStyle = '#0d1c2e';
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(220,240,255,0.8)';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11)); ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(value, x, y + r + 17);
}

function hud(ctx, g) {
  // Compass tape across the top.
  panel(ctx, W / 2 - 250, 14, 500, 46, 12);
  const hdg = headingDeg(g);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3.6;
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W'
      : String(Math.round(deg / 10) % 36).padStart(2, '0');
    ctx.fillStyle = d === 0 ? '#ffd34d' : '#cfe9ff';
    ctx.font = d === 0 ? '900 22px system-ui, sans-serif' : '700 15px system-ui, sans-serif';
    ctx.fillText(label, x, 38);
  }
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 62); ctx.lineTo(W / 2 + 8, 62); ctx.lineTo(W / 2, 72);
  ctx.closePath(); ctx.fill();

  // Big ALT / SPD / HDG readouts, top-left and top-right.
  panel(ctx, 16, 14, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fd0ff'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('ALTITUDE', 34, 40);
  ctx.fillText('AIRSPEED', 34, 82);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(feet(g).toLocaleString('en-US') + ' FT', 132, 42);
  ctx.fillText(knots(g) + ' KT', 132, 84);

  panel(ctx, W - 268, 14, 252, 104);
  ctx.fillStyle = '#8fd0ff'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('HEADING', W - 250, 40);
  ctx.fillText('RING', W - 250, 82);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(String(hdg).padStart(3, '0') + '°', W - 140, 42);
  ctx.fillText(Math.min(g.ring + 1, 12) + ' / 12', W - 140, 84);

  // Score, combo, timer under the compass.
  panel(ctx, W / 2 - 190, 74, 380, 44, 12);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif';
  const mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
  ctx.fillText(`SCORE ${g.score.toLocaleString('en-US')}   ${mm}:${String(ss).padStart(2, '0')}` +
    (g.combo > 1 ? `   COMBO ×${g.combo}` : ''), W / 2, 97);

  // Direction arrow to the next ring / runway.
  const t = ringTarget(g);
  const bearing = Math.atan2(t.x - g.x, t.z - g.z);
  let rel = bearing - g.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const dist = Math.round(Math.hypot(t.x - g.x, t.z - g.z));
  ctx.save();
  ctx.translate(W / 2, 158);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffb61e';
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff3cf'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(g.ring < 12 ? `RING ${g.ring + 1} · ${dist} m` : `RUNWAY 36 · ${dist} m`, W / 2, 184);

  // Lit instrument dash along the bottom.
  panel(ctx, W / 2 - 330, H - 128, 660, 116, 18);
  gauge(ctx, W / 2 - 238, H - 82, 40, 'ALT FT', feet(g).toLocaleString('en-US'), feet(g) / 2400, '#57c7ff');
  gauge(ctx, W / 2 - 118, H - 82, 40, 'SPD KT', String(knots(g)), knots(g) / 200, '#7be495');
  // Artificial horizon in the middle gauge.
  const hx = W / 2, hy = H - 82;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, 40, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-g.roll);
  ctx.fillStyle = '#3f8fd2'; ctx.fillRect(-60, -60 + g.pitch * 46, 120, 60);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-60, g.pitch * 46, 120, 60);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-60, g.pitch * 46 - 1.5, 120, 3);
  ctx.restore();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - 26, hy); ctx.lineTo(hx - 8, hy); ctx.lineTo(hx, hy + 7); ctx.lineTo(hx + 8, hy); ctx.lineTo(hx + 26, hy);
  ctx.stroke();
  ctx.fillStyle = '#cfe9ff'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HORIZON', hx, hy + 27);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(String(hdg).padStart(3, '0') + '°', hx, hy + 57);
  gauge(ctx, W / 2 + 118, H - 82, 40, 'HDG', String(hdg).padStart(3, '0') + '°', hdg / 360, '#ffb61e');
  gauge(ctx, W / 2 + 238, H - 82, 40, 'THR %', String(Math.round(g.throttle * 100)), g.throttle, '#ff8a5c');

  if (g.stall && g.mode === 'play') {
    ctx.fillStyle = 'rgba(180,20,20,0.88)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 130, 216, 260, 46, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — NOSE DOWN', W / 2, 240);
  }
  if (g.wind !== 0 && g.mode === 'play') {
    panel(ctx, W - 286, H - 178, 270, 38, 10);
    ctx.fillStyle = '#ffe9b8'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`CROSSWIND ${g.wind > 0 ? '→' : '←'} ${Math.abs(Math.round(g.wind * 1.944))} KT`, W - 151, H - 158);
  }
  if (g.flash > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(g.flash, 0, 1);
    ctx.fillStyle = '#ffd34d';
    ctx.font = '900 46px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10;
    ctx.fillText(g.flashText, W / 2, H * 0.318);
    ctx.restore();
  }
  if (g.messageT > 0 && g.mode === 'play') {
    panel(ctx, 16, H - 178, 470, 38, 10);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(g.message, 251, H - 158);
  }
}

function overlay(ctx, title, lines, accent = '#ffb61e') {
  ctx.fillStyle = 'rgba(8,18,34,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 400, H / 2 - 238, 800, 476, 24);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.fillText(title, W / 2, H / 2 - 168);
  ctx.fillStyle = '#eaf6ff';
  let y = H / 2 - 96;
  for (const line of lines) {
    ctx.font = line.startsWith('—') ? '700 19px system-ui, sans-serif' : '800 23px system-ui, sans-serif';
    ctx.fillStyle = line.startsWith('—') ? '#a9cdea' : '#eaf6ff';
    ctx.fillText(line, W / 2, y);
    y += 40;
  }
}

export function render(ctx, g, w, h) {
  W = w; H = h;
  const cam = camera(g);
  sky(ctx, g);
  mountains(ctx, cam, g);
  clouds(ctx, cam, g);
  ground(ctx, cam, g);
  river(ctx, cam, g);
  runway(ctx, cam);
  buildings(ctx, cam, g);
  trees(ctx, cam, g);
  rings(ctx, cam, g);
  trail(ctx, cam, g);
  aircraft(ctx, g);
  hud(ctx, g);

  if (g.mode === 'title') {
    overlay(ctx, 'EMBERWING RUN', [
      'Golden rings over the sunset valley',
      'Thread all 12 rings, then land on Runway 36',
      '— W / S or ↑ / ↓ pitch · A / D roll & turn · Q / E rudder',
      '— Mouse steers · Shift throttle up · Ctrl throttle down',
      '— Space boost · B air brake · P pause · R restart',
      'Dead-centre rings score most. Beware the crosswind.',
      '▶  Press ENTER or click to take off',
    ]);
  } else if (g.mode === 'pause') {
    overlay(ctx, 'PAUSED', ['Press P to keep flying', 'Press R to restart the run']);
  } else if (g.mode === 'crash') {
    overlay(ctx, 'DOWN IN THE VALLEY', [
      g.grade,
      `Rings ${g.ring} / 12 · Score ${g.score.toLocaleString('en-US')}`,
      'Keep speed above the stall and flare gently over the strip.',
      'Press R or Enter to fly again',
    ], '#ff7a5c');
  } else if (g.mode === 'finish') {
    const mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
    overlay(ctx, 'TOUCHDOWN!', [
      g.grade,
      `Rings ${g.ring} / 12 · Best combo ×${g.bestCombo} · Time ${mm}:${String(ss).padStart(2, '0')}`,
      `Final score ${g.score.toLocaleString('en-US')}`,
      '— Landing bonus + time bonus included',
      'Press R or Enter to fly the valley again',
    ], '#7be495');
  }
}
