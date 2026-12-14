// ---------- explosions and impacts: what every explosion in the game looks like ----------
// fxBoom(x, y, z, size): the sight of an explosion at map x, y and height z; size 1 is a car blowing up, 0.6 a
// grenade, 2 a bomb, 3 a big bomb. fxImpact(x, y, z, kind): a bullet striking something: kind 'ground', 'metal' or
// 'body'. (blast() in 06b_combat.js does the damage and calls fxBoom; explode() for a car does too.)
//
// An explosion is built in layers, as in a film effect: a white flash and, for a moment, a real light in the
// world (FX_LIGHTS, handed to the shader with the floodlights) that lights the street round it; a fireball of
// many billowing puffs that start white-hot, cool through orange and deep red into black smoke (FXP, drawn by the
// FX shader in 08_gl.js: each puff is a ball of churning noise lit by the sun on one side and its own fire within);
// a column of dark smoke rising and spreading for several seconds; a ring of dust racing out along the ground with
// the shock ring; debris, sparks and burning embers trailing smoke; and the screen shaking, more the nearer and
// bigger it is. Burning cars smoke and flicker with the same puffs (fxBurn).
const FXP = [], FX_LIGHTS = [], FX_MAX = 1500;
// a puff: kind 0 fire that cools into smoke, 1 dust, 2 dark smoke, 3 an ember (a hot fleck that falls, trailing
// smoke). size grows by grow a second (slowing as it ages); heat falls by cool a second; drag slows it; rise lifts it
function fxAdd(kind, x, y, z, vx, vy, vz, size, grow, life, heat, cool, drag, rise, delay) {
  if (FXP.length >= FX_MAX) return null;
  const p = { kind, x, y, z, vx, vy, vz, size, grow, life, max: life, heat, cool, drag, rise, delay: delay || 0, seed: Math.random(), rot: rr(0, TAU), vr: rr(-0.35, 0.35), trail: 0 };
  FXP.push(p);
  return p;
}
function updateFx(dt) {
  for (let i = FXP.length - 1; i >= 0; i--) {
    const p = FXP[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.life -= dt;
    if (p.life <= 0) { FXP[i] = FXP[FXP.length - 1]; FXP.pop(); continue; }
    const k = Math.exp(-p.drag * dt);
    p.vx *= k; p.vy *= k; p.vz = p.vz * k + p.rise * dt;
    if (p.kind === 3) {
      // an ember falls like a stone and leaves smoke behind it
      p.vz -= 380 * dt;
      p.trail -= dt;
      if (p.trail <= 0 && p.z > 2) { p.trail = 0.06; const q = fxAdd(1, p.x, p.y, p.z, 0, 0, 5, 2 + p.size * 0.35, 7, rr(0.45, 0.8), 0, 0, 1, 5); if (q) q.wisp = true; }
    }
    p.x += (p.vx + 7) * dt; p.y += (p.vy + 3) * dt; p.z += p.vz * dt; // (a light wind drifts it east)
    if (p.z < p.size * 0.3 && p.kind !== 3) { p.z = p.size * 0.3; p.vz = Math.max(p.vz, 0); }
    if (p.kind === 3 && p.z < 1) { p.life = Math.min(p.life, 0.3); p.z = 1; p.vx *= 0.3; p.vy *= 0.3; p.vz = 0; }
    p.size += p.grow * dt; p.grow *= Math.exp(-0.55 * dt);
    p.heat = Math.max(0, p.heat - p.cool * dt);
    p.rot += p.vr * dt;
  }
  for (let i = FX_LIGHTS.length - 1; i >= 0; i--) { const L = FX_LIGHTS[i]; L.t += dt; if (L.t >= L.life) FX_LIGHTS.splice(i, 1); }
}
// a random direction, mostly outward and a little up
function fxDir(up) { const a = rr(0, TAU), e = Math.asin(rr(-0.25, 1)) * up; return [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)]; }
function fxBoom(x, y, z, size) {
  const s = size || 1, R = 110 * s, gz = Math.max(0, groundAt(x, y, z + 5)), low = z - gz < 30 * s;
  z = Math.max(z, gz + 4);
  // the flash, and its light on everything round it
  addPart('flash', x, y, 0, 0, 0.22, R * 1.5, '', true, 0, 0);
  FX_LIGHTS.push({ x, y: z + 40 * s, z: y, r: 520 * s, c: [3.2, 1.7, 0.6], t: 0, life: 0.5 + 0.25 * s });
  // the fireball: hot puffs flung out and up, swelling, cooling into smoke
  const n = Math.round(14 + 16 * s);
  for (let k = 0; k < n; k++) {
    const d = fxDir(low ? 0.9 : 1), sp = rr(50, 170) * s, r0 = rr(3, 15) * s;
    fxAdd(0, x + d[0] * r0, y + d[1] * r0, z + Math.abs(d[2]) * r0 + 6 * s, d[0] * sp, d[1] * sp, (low ? Math.abs(d[2]) : d[2]) * sp + 30 * s,
      rr(16, 28) * s, rr(20, 38) * s, rr(1.7, 2.8) * (0.85 + 0.15 * s), rr(0.8, 1.15), rr(0.5, 0.8) / (0.8 + 0.2 * s), 3.0, 40, k < 4 ? 0 : rr(0, 0.08));
  }
  // the white-hot heart
  for (let k = 0; k < 4; k++) fxAdd(0, x + rr(-6, 6) * s, y + rr(-6, 6) * s, z + 10 * s, rr(-20, 20), rr(-20, 20), 40 * s, rr(20, 30) * s, 70 * s, 0.7, 1.5, 2.6, 3, 20);
  // the smoke column rising out of it, slowly, for seconds
  const m = Math.round(8 + 10 * s);
  for (let k = 0; k < m; k++) fxAdd(2, x + rr(-10, 10) * s, y + rr(-10, 10) * s, z + 12 * s, rr(-12, 12), rr(-12, 12), rr(70, 140) * Math.sqrt(s),
    rr(16, 26) * s, rr(9, 16) * s, rr(2.4, 3.8), rr(0.25, 0.5), 0.22, 0.45, 14, rr(0.3, 1.2));
  // the column's stem: slower smoke that stays tied to the ground where it went off, leaning with the wind
  for (let k = 0; k < Math.round(6 + 6 * s); k++) fxAdd(2, x + rr(-8, 8) * s, y + rr(-8, 8) * s, z + 6 * s, rr(-6, 6), rr(-6, 6), rr(18, 55) * Math.sqrt(s),
    rr(12, 20) * s, rr(6, 11) * s, rr(2, 3.2), rr(0.3, 0.55), 0.2, 0.6, 5, rr(0.4, 1.8));
  // the shock: a ring on the ground and the dust it throws out along it
  if (low) {
    addPart('ring', x, y, 0, 0, 0.5, 12, 'rgba(255,236,200,1)', false, R * 3.2, 0);
    const kd = Math.round(14 + 10 * s);
    for (let k = 0; k < kd; k++) { const a = k / kd * TAU + rr(-0.1, 0.1), sp = rr(170, 270) * s; fxAdd(1, x + Math.cos(a) * 10, y + Math.sin(a) * 10, gz + 5, Math.cos(a) * sp, Math.sin(a) * sp, rr(4, 14), rr(10, 16) * s, rr(32, 48) * s, rr(1.4, 2.4), 0, 0, 2.3, 3); }
  }
  // debris, sparks and burning embers
  PZ = z;
  for (let k = 0; k < Math.round(10 + 8 * s); k++) { const a = rr(0, TAU), sp = rr(120, 360) * s, p = addPart('debris', x, y, Math.cos(a) * sp, Math.sin(a) * sp, rr(0.7, 1.4), rr(2, 4.5) * Math.sqrt(s), '#2a2624', false, 0, 1.6); if (p) { p.vr = rr(-14, 14); p.vz = rr(120, 300) * s; } }
  for (let k = 0; k < Math.round(18 * s); k++) { const a = rr(0, TAU), sp = rr(160, 460) * s, p = addPart('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, rr(0.25, 0.6), 1, '#ffd890', true, 0, 1.2); if (p) p.vz = rr(80, 320) * s; }
  PZ = null;
  for (let k = 0; k < Math.round(6 * s); k++) { const d = fxDir(1), sp = rr(180, 380) * s; fxAdd(3, x, y, z + 8 * s, d[0] * sp, d[1] * sp, Math.abs(d[2]) * sp + 160 * s, rr(4, 7), 0, rr(1.2, 2.2), 1.2, 0.35, 0.6, 0); }
  // the screen shakes: hard close by, a rumble further off
  const dc = Math.hypot(x - cam.x, y - cam.y);
  if (dc < 1400 * s) addShake(clamp(22 * s - dc / 70, 3, 28));
}
function fxImpact(x, y, z, kind) {
  PZ = Math.max(1, z || 1);
  if (kind === 'metal') {
    for (let k = 0; k < 5; k++) { const a = rr(0, TAU), sp = rr(80, 220), p = addPart('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, rr(0.12, 0.3), 1, '#ffe7a8', true, 0, 1.5); if (p) p.vz = rr(40, 160); }
    addPart('flash', x, y, 0, 0, 0.06, 14, '', true, 0, 0);
  } else {
    for (let k = 0; k < 3; k++) { const a = rr(0, TAU), sp = rr(40, 120), p = addPart('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, rr(0.1, 0.22), 1, '#fff0c8', true, 0, 2); if (p) p.vz = rr(30, 110); }
  }
  PZ = null;
  // a puff of dust (or, for a person, only a little: the game has no blood)
  fxAdd(1, x, y, Math.max(2, z || 2), rr(-15, 15), rr(-15, 15), rr(15, 35), kind === 'body' ? 4 : 6, kind === 'body' ? 10 : 22, rr(0.5, 0.9), 0, 0, 2.5, 8);
}
// a burning wreck: flickering flames and thick smoke rising off it (called a few times a second while it burns)
function fxBurn(x, y, z, k) {
  fxAdd(0, x + rr(-8, 8), y + rr(-8, 8), z + 6, rr(-10, 10), rr(-10, 10), rr(30, 55), rr(7, 11) * k, rr(10, 18) * k, rr(0.9, 1.5), rr(0.8, 1.05), rr(1.1, 1.6), 1.5, 26);
  if (Math.random() < 0.6) fxAdd(2, x + rr(-6, 6), y + rr(-6, 6), z + 14, rr(-8, 8), rr(-8, 8), rr(45, 75), rr(10, 15) * k, rr(12, 20) * k, rr(2, 3.2), 0.2, 0.5, 0.5, 9);
}
