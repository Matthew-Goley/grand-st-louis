// ---------- the F/A-18 Hornet: flight, weapons, rearming and its sounds ----------
// One fighter waits at Lambert (world.places.fighter, or the end of a runway). It is a Plane (05_actors.js) of
// type 'fighter', but it flies with its own model here (fjUpdate), because it can loop, roll and climb straight up,
// which the Cessna's simple heading-pitch-roll model cannot.
//
// How the flight model works, in plain words:
//   The jet keeps a "flight path frame": three arrows in map coordinates (x east, y south, z up). fv points the
//   way it is actually moving, rv out of the right wing, uv out of the canopy (always fv x rv). Every physics step:
//   - A and D roll the frame about fv.
//   - The arrows ask for a load factor n (how many g the wings pull). Lift n * FG pulls along uv, gravity pulls
//     down, and the part of both that is sideways to fv bends the flight path (that is what turning is).
//     With the stick let go, n is whatever keeps the path from sagging, so the jet holds where it points.
//   - Speed changes with thrust, drag (more at high g) and climbing or diving.
//   - The nose sits a little above the flight path: that angle is the angle of attack (alpha), bigger when
//     slow or pulling hard. The heading, pitch and roll the rest of the game uses come from the nose.
// FG is the game's gravity for flying and for everything the jet drops or fires (units a second, per second).
const FG = 150, FJ_STEP = 1 / 120;
const FJ_SPEC = {
  mil: 125,        // thrust at full throttle without afterburner (units/s/s)
  ab: 160,         // extra thrust in afterburner
  cd: 6.2e-5,      // drag: cd * speed squared (top speed about 1400 on military power, 2100 in afterburner)
  ind: 2.4,        // extra drag for each g squared (a hard turn bleeds speed)
  sb: 1.6e-4,      // the speed brake's extra drag
  vs1: 300,        // the 1 g stall speed: below it the wings cannot hold the jet up
  nMax: 10, nMin: -3.5,  // the g it can pull (an overpowered 10 g) and push
  qMax: 1.45,      // fastest the nose can come round, radians a second
  roll: 4.3,       // roll rate, radians a second (about 250 degrees a second)
  alphaS: 0.42,    // angle of attack at the stall
  rotate: 430,     // take-off speed
  gearT: 1.6,      // seconds for the wheels to fold away or come down
  lockR: 7000,     // how far away a target can be locked
};
PLT.fighter = { name: 'F/A-18 Hornet', thrust: FJ_SPEC.mil, drag: 0, climbCost: 0, stall: FJ_SPEC.vs1, rotate: FJ_SPEC.rotate, hp: 2500, reach: 130, side: 46, cam: [300, 72, 220], shadow: 150 };

// The weapons, in the order Q steps through them and keys 1 to 4 pick them (overpowered on purpose).
//   gun   the M61A2 rotary cannon: 6000 rounds a minute, muzzle speed muz, every round explodes a little (HEI)
//   rkt   unguided rockets from the two pods, fired in ripples of `ripple`; the motor burns for `burn` seconds
//   bomb  Mk 84 2000 lb bombs, dropped one a press (hold J to drop a stick)
//   aim9  AIM-9X Sidewinders, which chase the locked target (K and L pick it)
//   nuke  the secret fifth weapon: one B61 nuclear bomb on the centreline. `secret` keeps it out of the Q and mouse
//         wheel cycle and off the cards until it is picked, which only the 5 key does. It falls exactly like a
//         Mk 84 (the same drag, so the same steps and the same CCIP pipper), and where it lands NUKE.boom
//         (08zn_nuke.js) sets off the blast, the fireball, the mushroom cloud and the shockwave.
// R and dmg are each explosion's reach and damage, size how big it looks; reload is the seconds a weapon that has
// run dry takes to come back on its own (landing at Lambert reloads everything at once).
const FJ_W = [
  { k: 'gun', hud: 'GUN', name: 'M61A2 20 mm cannon', rate: 100, muz: 10500, dmg: 60, spread: 0.0032, life: 0.42, reload: 20 },
  { k: 'rkt', hud: 'RKT', name: 'Rockets', ripple: 4, gap: 0.055, acc: 5200, burn: 0.8, R: 115, dmg: 320, size: 1.15, reload: 30 },
  { k: 'bomb', hud: 'MK84', name: 'Mk 84 bombs', drag: 1.6e-5, R: 290, dmg: 1600, size: 3.2, reload: 35 },
  { k: 'aim9', hud: '9X', name: 'AIM-9X Sidewinder', acc: 2600, burn: 2.2, turn: 7000, R: 95, dmg: 900, size: 1.4, rmax: 7000, rmin: 250, reload: 30 },
  { k: 'nuke', hud: 'NUKE', name: 'B61 nuclear bomb', secret: true, drag: 1.6e-5, reload: 150 },
];
const FJ_NUKE = 4; // (where the nuke is in FJ_W)
const FJ_GUN_HIT = { kick: 45 }; // (what a cannon round counts as in hitThing: it shoves the car it hits)
const FJ = { rounds: [], bombs: [], rockets: [], msl: [], acc: 0, view: 'chase', ckYaw: 0, ckPitch: 0, warn: '', pullT: 0 };
try { FJ.view = localStorage.getItem(SAVE_KEY + '-fcam') === 'cockpit' ? 'cockpit' : 'chase'; } catch (e) { /* storage unavailable */ }
const fjIn = () => !!(player.plane && player.plane.type === 'fighter' && !player.plane.dead);
const fjCockpit = () => fjIn() && FJ.view === 'cockpit' && game.state !== 'title' && !cam3.fixed;

// ---------- little vector helpers (arrays of 3 numbers) ----------
const fjDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function fjCross(a, b, o) { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; }
function fjNorm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; }

// the jet's own directions in map coordinates, from its heading, pitch and roll exactly as M4.model draws it:
// F out of the nose, U out of the canopy, R out of the right wing
const FJ_AX = { F: [1, 0, 0], U: [0, 0, 1], R: [0, 1, 0] };
function fjAxes(p, o) {
  o = o || FJ_AX;
  const ca = Math.cos(p.a), sa = Math.sin(p.a), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), cr = Math.cos(p.roll), sr = Math.sin(p.roll);
  o.F[0] = cp * ca; o.F[1] = cp * sa; o.F[2] = sp;
  o.U[0] = -sp * cr * ca - sr * sa; o.U[1] = -sp * cr * sa + sr * ca; o.U[2] = cp * cr;
  o.R[0] = sp * sr * ca - cr * sa; o.R[1] = sp * sr * sa + cr * ca; o.R[2] = -cp * sr;
  return o;
}
// a point given in the jet's own coordinates (x forward, y up, z right, as the model is built) to the map
function fjPoint(p, b, out, ax) {
  const A = ax || fjAxes(p);
  out[0] = p.x + A.F[0] * b[0] + A.U[0] * b[1] + A.R[0] * b[2];
  out[1] = p.y + A.F[1] * b[0] + A.U[1] * b[1] + A.R[1] * b[2];
  out[2] = p.z + A.F[2] * b[0] + A.U[2] * b[1] + A.R[2] * b[2];
  return out;
}
// the jet's velocity in map coordinates
function fjVel(p, out) {
  if (p.air) { out[0] = p.fv[0] * p.V; out[1] = p.fv[1] * p.V; out[2] = p.fv[2] * p.V; }
  else { out[0] = Math.cos(p.a) * p.v; out[1] = Math.sin(p.a) * p.v; out[2] = 0; }
  return out;
}
// where the pilot's eye and the gun's muzzle are on the model (from 08t_fighter.js once it is there)
const fjEyeB = () => (typeof FIGHTER_EYE !== 'undefined' && FIGHTER_EYE) || [38, 21, 0];
const fjGunB = () => (typeof FIGHTER_GUN !== 'undefined' && FIGHTER_GUN) || [80, 13, 0];
// the stations under the wings and body: from the model's list, or a stand-in until it exists
function fjStations() {
  if (typeof FIGHTER_STATIONS !== 'undefined' && Array.isArray(FIGHTER_STATIONS) && FIGHTER_STATIONS.length) return FIGHTER_STATIONS;
  return [
    { type: 'aim9', x: -30, y: 12, z: -62 }, { type: 'aim9', x: -30, y: 12, z: 62 },
    { type: 'pod', x: -16, y: 6, z: -44 }, { type: 'pod', x: -16, y: 6, z: 44 },
    { type: 'bomb', x: -12, y: 5, z: -28 }, { type: 'bomb', x: -12, y: 5, z: 28 },
    { type: 'bomb', x: -6, y: 4, z: -11 }, { type: 'bomb', x: -6, y: 4, z: 11 },
  ];
}
const FJ_POD = 19; // rockets in each pod

// ---------- a fresh jet: fuelled, armed, wheels down ----------
function fjReset(p) {
  p.V = 0; p.fv = [Math.cos(p.a), Math.sin(p.a), 0]; p.rv = [-Math.sin(p.a), Math.cos(p.a), 0]; p.uv = [0, 0, 1];
  p.alpha = 0; p.n = 1; p.pk = 0; p.rk = 0; p.spool = 0; p.ab = 0; p.abOn = false; p.sb = 0; p.peakG = 1; p.gear = 1;
  fjRearm(p, true);
  p.sel = 0; p.gunT = 0; p.firing = 0; p.rq = 0; p.ripT = 0; p.podK = 0; p.relT = 0; p.mslT = 0; p.rearmT = 0; p.smokeT = 0; p.treeT = 0;
  p.armMsg = false; p.shk = null;
}
function fjRearm(p, quiet) {
  p.st = fjStations().map(s => ({ type: s.type, x: s.x, y: s.y, z: s.z, n: s.type === 'pod' ? FJ_POD : 1 }));
  const count = t => p.st.filter(s => s.type === t).reduce((a, s) => a + s.n, 0);
  p.max = { gun: 578, rkt: count('pod'), bomb: count('bomb'), aim9: count('aim9') };
  p.am = Object.assign({}, p.max);
  p.rl = { gun: 0, rkt: 0, bomb: 0, aim9: 0 };
  // the secret nuke is counted on its own (nk, nkMax, nkRl), apart from the four everyday weapons in am, max and rl
  p.nkMax = count('nuke'); p.nk = p.nkMax; p.nkRl = 0;
  p.hp = p.T.hp; p.peakG = 1;
  if (!quiet) { toast('Rearmed and repaired', 2.4); sfxPickup(); }
}
// how many of a weapon are left (by its key in FJ_W), and how many seconds until an empty one reloads
const fjAmmo = (p, k) => (k === 'nuke' ? p.nk || 0 : p.am[k]);
const fjRlLeft = (p, i) => Math.max(0, Math.ceil(FJ_W[i].reload - (FJ_W[i].k === 'nuke' ? p.nkRl || 0 : p.rl[FJ_W[i].k])));
// Lambert's longest runway: its middle, heading and length (from the airport's own plan, 08s_lambert.js)
function fjRunway() {
  if (typeof LAM !== 'undefined' && LAM.RUNWAYS && LAM.W) {
    const r = LAM.RUNWAYS.reduce((a, b) => (b.a1 - b.a0 > a.a1 - a.a0 ? b : a)), [x, y] = LAM.W((r.a0 + r.a1) / 2, r.n);
    return { x, y, a: LAM.TH, len: r.a1 - r.a0, w: r.w };
  }
  const Z = fjZone(), cx = Z ? (Z[0] + Z[2]) / 2 : 0, cy = Z ? (Z[1] + Z[3]) / 2 : 0;
  let best = null, bd = 1e18;
  for (const r of (world.runways || []).filter(r => r.run)) { const d = Math.hypot(r.x - cx, r.y - cy); if (d < bd) { bd = d; best = r; } }
  return best && { x: best.x, y: best.y, a: best.a, len: best.w, w: best.h };
}
// the spot it waits at: the airport's own spot for it, or else the end of Lambert's longest runway
function fjHome() {
  const s = world.places.fighter;
  if (s && isFinite(s.x)) return s;
  const r = fjRunway();
  if (!r) return null;
  const back = r.len / 2 - 170;
  return { x: r.x - Math.cos(r.a) * back, y: r.y - Math.sin(r.a) * back, a: r.a };
}
// Lambert's grounds as [x0, y0, x1, y1] on the map
function fjZone() {
  if (world.airfield && world.airfield.box) return world.airfield.box;
  const Z = ((GEO.plan && GEO.plan.zones) || []).find(z => z[0] === 'Lambert Airport');
  return Z ? Z[1].map(v => v * WORLD) : null;
}
function fjSpawn() {
  const s = fjHome();
  if (!s) return;
  game.planes.push(new Plane({ x: s.x, y: s.y, a: s.a }, STL_F18.paintHex, 'fighter')); // (the Hornet's darker upper grey: 08t_fighter.js)
}
// Lambert's grounds, where landing and stopping rearms the jet
function fjAtBase(p) {
  const Z = fjZone();
  if (Z) return p.x > Z[0] && p.x < Z[2] && p.y > Z[1] && p.y < Z[3];
  return Math.hypot(p.x - p.home.x, p.y - p.home.y) < 2500;
}
const fjNeedsRearm = p => p.hp < p.T.hp || Object.keys(p.max).some(k => p.am[k] < p.max[k]) || (p.nk || 0) < (p.nkMax || 0);
function fjDamage(p, dmg) {
  if (p.dead) return;
  p.hp -= dmg;
  if (p === player.plane && dmg > 5) { addShake(Math.min(10, dmg / 20)); player.hurtT = 0.25; }
  if (p.hp <= 0) crashPlane(p);
}

// ---------- flying ----------
function fjUpdate(p, dt) {
  if (p.dead) {
    p.deadT += dt;
    if (p.deadT > 30 && Math.hypot(p.home.x - PP.x, p.home.y - PP.y) > 1500) p.reset();
    return;
  }
  const S = FJ_SPEC, flying = player.plane === p;
  let thrIn = 0, pitchIn = 0, rollIn = 0, yawIn = 0, ab = false;
  if (flying && !game.fade) {
    thrIn = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    pitchIn = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
    rollIn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    yawIn = (keys.KeyC ? 1 : 0) - (keys.KeyZ ? 1 : 0);
    // the afterburner: Shift, or keep holding W once the throttle is at full (pushed through the detent, as in the
    // real jet), after a quarter of a second so tapping W never lights it by accident
    p.wHold = keys.KeyW && p.thr > 0.995 ? (p.wHold || 0) + dt : 0;
    ab = !!(keys.ShiftLeft || keys.ShiftRight) || p.wHold > 0.25;
  }
  // (the nuke's camera is away from the jet: it pulls itself up if it is about to fly into the ground)
  if (flying && p.air && NKCAM.on) { const ap = fjAutoPull(p); if (ap) { pitchIn = ap[0]; rollIn = ap[1]; } }
  else p.apull = false;
  if (flying) p.thr = clamp(p.thr + thrIn * dt * 0.8, 0, 1);
  else if (p.air) p.thr = Math.max(0, p.thr - dt * 0.1);
  else p.thr = 0;
  // the engines take a moment to spool up and down; the afterburner lights with Shift
  p.abOn = flying && ab && !game.fade;
  const want = p.abOn ? 1 : p.thr;
  p.spool += (want - p.spool) * Math.min(1, dt * (want > p.spool ? 1.6 : 2.2));
  p.ab += ((p.abOn ? 1 : 0) - p.ab) * Math.min(1, dt * 5);
  if (p.ab > 0.05) {
    // the burner lights the ground, the runway and anything close behind it orange (a light of the explosions'
    // kind, FX_LIGHTS in 06c_fx.js, renewed every frame while it burns)
    const A = fjAxes(p), bx = p.x - A.F[0] * 70, by = p.y - A.F[1] * 70, bz = p.z - A.F[2] * 70;
    const fl = 0.85 + Math.sin(game.time * 41) * 0.08 + Math.sin(game.time * 67) * 0.07;
    if (FX_LIGHTS.length < 5) FX_LIGHTS.push({ x: bx, y: bz + 10, z: by, r: 340, c: [2.3 * p.ab * fl, 1.05 * p.ab * fl, 0.32 * p.ab * fl], t: 0, life: 0.012, steady: true });
    // lighting up: a flash at the nozzles and a kick
    if (!p.abLit && p.ab > 0.35) { p.abLit = true; for (const nz of fjNozzles()) { const q = fjPoint(p, nz, [0, 0, 0], A); PZ = q[2]; addPart('flash', q[0] - A.F[0] * 10, q[1] - A.F[1] * 10, 0, 0, 0.16, 46, '', true, 0, 0); PZ = null; } if (flying) addShake(2.5); }
  } else p.abLit = false;
  p.prop += dt * (6 + p.spool * 45);
  // thinner air up high: less thrust (a soft ceiling)
  const thrust = (S.mil * p.spool + S.ab * p.ab) * clamp(1.15 - p.z / 9000, 0.12, 1);
  const gz = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y)); // (over water: its surface, 02c_river.js)
  if (!p.air) {
    // ---- on the ground: rolling on the wheels, steering the nose wheel with A and D ----
    p.z = gz;
    const rough = tileAt(p.x, p.y) !== PAVE && tileAt(p.x, p.y) !== ROAD;
    const brake = flying && thrIn < 0 && p.thr === 0;
    const acc = thrust - S.cd * p.v * p.v - (brake ? 320 : 12) - (rough ? 70 : 0);
    if (brake && p.v <= 2) p.v = Math.max(-22, p.v - 30 * dt);
    else if (p.v < 0) p.v = Math.min(0, p.v + 40 * dt);
    else p.v = Math.max(0, p.v + acc * dt);
    p.a += rollIn * dt * 1.15 * Math.min(1, Math.abs(p.v) / 25) / (1 + Math.abs(p.v) / 260) * Math.sign(p.v || 1);
    // past take-off speed the up arrow lifts the nose, and once it is up the jet flies
    if (pitchIn > 0.2 && p.v > S.rotate * 0.9) p.pitch = Math.min(0.26, p.pitch + dt * 0.6);
    else p.pitch += -p.pitch * Math.min(1, dt * 3);
    p.roll += -p.roll * Math.min(1, dt * 6);
    p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
    p.fv[0] = Math.cos(p.a); p.fv[1] = Math.sin(p.a); p.fv[2] = 0; p.rv[0] = -Math.sin(p.a); p.rv[1] = Math.cos(p.a); p.rv[2] = 0; p.uv[0] = 0; p.uv[1] = 0; p.uv[2] = 1;
    p.V = p.v; p.vz = 0; p.n = 1; p.alpha = p.pitch;
    if (p.v >= S.rotate && p.pitch > 0.1 && pitchIn > 0.2) {
      const g = p.pitch * 0.45;
      p.fv = [Math.cos(p.a) * Math.cos(g), Math.sin(p.a) * Math.cos(g), Math.sin(g)];
      p.rv = [-Math.sin(p.a), Math.cos(p.a), 0]; fjCross(p.fv, p.rv, p.uv);
      p.V = p.v; p.alpha = p.pitch - g; p.air = true; p.pk = Math.max(p.pk, 0.3);
      if (flying) toastOnce('Airborne. The wheels fold away on their own', 3);
    }
    if (p.shk && (p.shk.t += dt) >= p.shk.dur) p.shk = null; // (a shockwave on the ground only rattles it)
    // stopped at Lambert: the ground crew rearms and repairs it in two seconds
    if (flying && fjAtBase(p) && Math.abs(p.v) < 40 && fjNeedsRearm(p)) { p.rearmT += dt; if (p.rearmT > 2) { fjRearm(p); p.rearmT = 0; } }
    else p.rearmT = 0;
  } else {
    // ---- in the air ----
    p.pk += (pitchIn - p.pk) * Math.min(1, dt * 7);
    p.rk += (rollIn - p.rk) * Math.min(1, dt * 10);
    const fv = p.fv, rv = p.rv, uv = p.uv;
    let V = Math.max(40, p.V);
    const fz = fv[2], uz = uv[2], nAero = (V / S.vs1) * (V / S.vs1);
    // the load factor that keeps the flight path from sagging, banked or not (1 g in level flight)
    const c2 = 1 - fz * fz, hold = Math.min(3.3, c2 / Math.max(uz, 0.3));
    const n0 = uz >= 0.3 ? hold : 1 + (hold - 1) * Math.max(0, uz / 0.3);
    let n = p.pk >= 0 ? lerp(n0, S.nMax, p.pk) : lerp(n0, S.nMin, -p.pk);
    n = clamp(n, -0.5 * nAero, Math.min(nAero, S.nMax));
    const gU = -FG * uz, gR = -FG * rv[2];
    const q = clamp((n * FG + gU) / V, -S.qMax * 0.8, S.qMax);
    n = (q * V - gU) / FG;
    // rolling: A and D; let go with the wings nearly level and they level themselves
    const bank = Math.atan2(-rv[2], uz);
    let pr = p.rk * S.roll;
    if (Math.abs(rollIn) < 0.01 && Math.abs(bank) < 0.5 && uz > 0) pr += -bank * 1.8;
    let yr = gR / V + yawIn * 0.35, qk = 0;
    // a nuke's shockwave slamming into the jet (fjShock): it tumbles it for a moment, rising and dying away
    const K = p.shk, ke = K ? Math.sin(Math.PI * clamp(K.t / K.dur, 0, 1)) : 0;
    if (K) { pr += K.roll * ke; qk = K.pitch * ke; yr += K.yaw * ke; }
    // turn the frame: roll about fv, pitch about rv, yaw about uv
    let c = Math.cos(pr * dt), s = Math.sin(pr * dt);
    for (let k = 0; k < 3; k++) { const r = rv[k], u = uv[k]; rv[k] = r * c - u * s; uv[k] = u * c + r * s; }
    c = Math.cos((q + qk) * dt); s = Math.sin((q + qk) * dt);
    for (let k = 0; k < 3; k++) { const f = fv[k], u = uv[k]; fv[k] = f * c + u * s; uv[k] = u * c - f * s; }
    c = Math.cos(yr * dt); s = Math.sin(yr * dt);
    for (let k = 0; k < 3; k++) { const f = fv[k], r = rv[k]; fv[k] = f * c + r * s; rv[k] = r * c - f * s; }
    // the edge of the map turns you back
    const m = 400;
    if (p.x < m || p.y < m || p.x > WORLD - m || p.y > WORLD - m) {
      const tc = Math.cos(Math.PI * dt * 0.6), ts = Math.sin(Math.PI * dt * 0.6);
      for (const v of [fv, rv]) { const x = v[0], y = v[1]; v[0] = x * tc - y * ts; v[1] = x * ts + y * tc; }
      p.x = clamp(p.x, 50, WORLD - 50); p.y = clamp(p.y, 50, WORLD - 50);
      if (flying) toastOnce('That is the edge of the map', 3);
    }
    // ...and shoves it away from the blast: the push is added to the jet's velocity, which bends the flight path
    if (K) {
      const vx = fv[0] * V + K.ax * ke * dt, vy = fv[1] * V + K.ay * ke * dt, vz = fv[2] * V + K.az * ke * dt;
      V = Math.max(40, Math.hypot(vx, vy, vz)); fv[0] = vx / V; fv[1] = vy / V; fv[2] = vz / V;
      if ((K.t += dt) >= K.dur) p.shk = null;
    }
    fjNorm(fv); const d = fjDot(rv, fv); for (let k = 0; k < 3; k++) rv[k] -= fv[k] * d; fjNorm(rv); fjCross(fv, rv, uv);
    // speed: thrust against drag, and climbing costs speed (diving gains it)
    p.sb += ((flying && thrIn < 0 && p.thr === 0 ? 1 : 0) - p.sb) * Math.min(1, dt * 3);
    V += (thrust - S.cd * V * V - S.ind * n * n - S.sb * p.sb * V * V - FG * fv[2]) * dt;
    if (p.z > 12000) V -= 200 * dt;
    V = Math.max(40, V);
    p.V = V; p.n = n; p.v = V; p.vz = fv[2] * V;
    if (flying) p.peakG = Math.max(p.peakG, n);
    const al = clamp(S.alphaS * n / Math.max(nAero, 0.08), -0.15, 0.62);
    p.alpha += (al - p.alpha) * Math.min(1, dt * 8);
    p.x += fv[0] * V * dt; p.y += fv[1] * V * dt; p.z += fv[2] * V * dt;
    fjAttitude(p);
    // the wheels fold away once clear of the ground and fast, and come down again low and slow
    const hgt = p.z - groundAt(p.x, p.y, p.z + 5);
    if (hgt > 60 && V > S.rotate) p.gear = Math.max(0, p.gear - dt / S.gearT);
    else if (hgt < 160 && V < 800 && fv[2] < 0.1) p.gear = Math.min(1, p.gear + dt / S.gearT);
    // touching the ground: a gentle landing on the wheels, anything else is a crash
    const g2 = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y));
    if (p.z <= g2 || (p.z <= g2 + 0.5 && fv[2] <= 0)) {
      const sink = -fv[2] * V, wet = g2 === RIVER.WL && waterTop(p.x, p.y) > groundAt(p.x, p.y, p.z + 5), hard = sink > 260 || Math.abs(bank) > 0.42 || p.pitch < -0.15;
      if (wet || hard || p.gear < 0.9) { crashPlane(p, wet, wet && !hard); return; } // (in a river: ditched, 02c_river.js)
      if (flying) toastOnce('Touchdown', 2);
      p.air = false; p.z = g2; p.v = V * Math.hypot(fv[0], fv[1]); p.a = Math.atan2(fv[1], fv[0]); p.roll = 0; p.pitch = Math.max(0, p.pitch); p.vz = 0;
    }
    // buildings in the way: a crash; trees only scratch it (it is overpowered)
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    if (tx >= 0 && ty >= 0 && tx < MAP && ty < MAP) {
      const hg = world.hgt[ty * MAP + tx];
      if (hg > 0 && p.z < hg - 2) { crashPlane(p); return; }
      p.treeT -= dt;
      if (p.treeT <= 0 && p.z < 160) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const L = world.tGrid.get((ty + dy) * MAP + tx + dx);
        if (L) for (const t of L) if (t.kind && !t.gone && p.z < t.h * 0.85 && Math.hypot(t.x - p.x, t.y - p.y) < t.r * 0.7 + 14) { fjDamage(p, 60); p.treeT = 0.6; addShake(6); }
      }
    }
  }
  // smoke trails from a badly damaged jet
  if (p.hp < p.T.hp * 0.4 && (p.smokeT -= dt) <= 0) {
    p.smokeT = 0.05; PZ = p.z + 12;
    addPart('smoke', p.x - Math.cos(p.a) * 60, p.y - Math.sin(p.a) * 60, rr(-10, 10), rr(-10, 10), 1.4, 10, '#3a3633', false, 14, 0.5); PZ = null;
  }
  if (flying) { player.x = p.x; player.y = p.y; player.z = p.z; player.dir = p.a; }
}
// a nuke's shockwave reaching the jet (NUKE.update, 08zn_nuke.js): (ux, uy, uz) is the way from the blast to the jet,
// k how hard it hits, from 0 far off (a bump) to 1 right over it. For a moment (dur) the jet is pushed away from
// the blast (its speed changes by up to about 900) and thrown into a tumble: roll, pitch and yaw rates that rise and die away.
function fjShock(p, ux, uy, uz, k) {
  const dur = 0.35 + 0.4 * k, dv = 120 + 780 * k, a = dv / (dur * 2 / Math.PI), sg = () => (Math.random() < 0.5 ? -1 : 1);
  p.shk = { t: 0, dur, ax: ux * a, ay: uy * a, az: uz * a, roll: sg() * rr(0.8, 1.4) * (0.5 + 3.2 * k), pitch: sg() * rr(0.5, 1) * (0.3 + 1.9 * k), yaw: sg() * rr(0.2, 0.6) * (0.2 + 0.9 * k) };
}
// heading, pitch and roll of the nose (the flight path tipped up by the angle of attack), for drawing and the HUD
function fjAttitude(p) {
  const fv = p.fv, uv = p.uv, rv = p.rv, ca = Math.cos(p.alpha), sa = Math.sin(p.alpha);
  const F0 = fv[0] * ca + uv[0] * sa, F1 = fv[1] * ca + uv[1] * sa, F2 = clamp(fv[2] * ca + uv[2] * sa, -1, 1);
  p.pitch = Math.asin(F2);
  const cp = Math.cos(p.pitch);
  if (cp > 1e-4) p.a = Math.atan2(F1, F0);
  const a = p.a, sp = Math.sin(p.pitch), sa2 = Math.sin(a), ca2 = Math.cos(a);
  // roll: how far the right wing is turned from level (R0 is level right, U0 level up for this heading and pitch)
  const rR0 = -rv[0] * sa2 + rv[1] * ca2, rU0 = rv[0] * -sp * ca2 + rv[1] * -sp * sa2 + rv[2] * cp;
  p.roll = Math.atan2(-rU0, rR0);
}
// starts the jet flying straight at a point (the tests use this to set up a gun run or a bombing run)
function fjPlace(p, x, y, z, a, pitch, V) {
  p.x = x; p.y = y; p.z = z; p.a = a; p.air = true; p.V = V; p.v = V; p.gear = 0; p.alpha = 0.02; p.pk = 0; p.rk = 0;
  p.spool = 0.6; p.thr = 0.6; p.dead = false;
  p.fv = [Math.cos(a) * Math.cos(pitch), Math.sin(a) * Math.cos(pitch), Math.sin(pitch)];
  p.rv = [-Math.sin(a), Math.cos(a), 0]; p.uv = fjCross(p.fv, p.rv, [0, 0, 0]);
  fjAttitude(p);
}

// ---------- weapons ----------
function fjSelect(i) {
  const p = player.plane;
  if (!fjIn() || !FJ_W[i]) return;
  if (p.sel !== i) { p.sel = i; sfxEmpty(); }
  if (FJ_W[i].secret) { NUKE.prepare(); toastOnce('B61 selected. Release high and fast, then turn away', 3); return; } // (the blast's noise is made ready while you line up)
  toastOnce(FJ_W[i].name + ': ' + fjCount(p, i) + (FJ_W[i].k === 'gun' ? ' rounds' : ' left'), 1.2); // (once, however often it is picked)
}
// Q and the mouse wheel step to the next (or last) weapon, passing over the secret one: only the 5 key picks it
function fjNext(dir) {
  const p = player.plane;
  if (!fjIn()) return;
  let i = p.sel;
  for (let k = 0; k < FJ_W.length; k++) { i = (i + dir + FJ_W.length) % FJ_W.length; if (!FJ_W[i].secret) break; }
  fjSelect(i);
}
const fjCount = (p, i) => fjAmmo(p, FJ_W[i].k);
// the station a store leaves from next: the loaded one of that kind furthest out, left and right in turn
function fjTakeStore(p, type) {
  const list = p.st.filter(s => s.type === type && s.n > 0);
  if (!list.length) return null;
  list.sort((a, b) => Math.abs(b.z) - Math.abs(a.z) || (p.podK % 2 ? a.z - b.z : b.z - a.z));
  return list[0];
}
// where a store sits on the jet, on the map
const _fjS = [0, 0, 0], _fjV = [0, 0, 0], _fjT = [0, 0, 0], _fjU = [0, 0, 0];
function fjStorePos(p, st, out) { return fjPoint(p, [st.x, st.y, st.z], out); }

// the trigger (Space, or J with the gun picked) and the pickle button (J) for the rest
function fjWeapons(dt) {
  const p = player.plane;
  if (fjIn()) fjWarnings(p); else FJ.warn = '';
  fjAudio(dt);
  if (!fjIn() || game.fade) return;
  for (const w of FJ_W) if (!w.secret && p.am[w.k] <= 0) { p.rl[w.k] += dt; if (p.rl[w.k] >= w.reload) { p.am[w.k] = p.max[w.k]; p.rl[w.k] = 0; for (const s of p.st) if ((w.k === 'rkt' && s.type === 'pod') || s.type === w.k) s.n = s.type === 'pod' ? FJ_POD : 1; toast(w.name + ' reloaded', 2); sfxPickup(); } }
  // the nuke takes much longer to come back on its own (landing at Lambert brings a new one at once)
  if (p.nkMax > 0 && p.nk <= 0) { p.nkRl += dt; if (p.nkRl >= FJ_W[FJ_NUKE].reload) { p.nk = p.nkMax; p.nkRl = 0; for (const s of p.st) if (s.type === 'nuke') s.n = 1; if (p.sel === FJ_NUKE) toast(FJ_W[FJ_NUKE].name + ' reloaded', 2); } }
  const pickle = ctl.fire, trigger = !!keys.Space || (pickle && p.sel === 0);
  const armed = p.air;
  if ((pickle || trigger) && !armed) { if (!p.armMsg) { toastOnce('Master arm is safe on the ground. Weapons work once you are airborne', 3); p.armMsg = true; } return; }
  p.armMsg = false;
  // the cannon: 100 rounds a second, carrying the part of a frame the last round overshot
  p.firing = Math.max(0, p.firing - dt);
  if (trigger && p.am.gun > 0) {
    p.gunT = Math.max(p.gunT - dt, -dt);
    while (p.gunT <= 0 && p.am.gun > 0) { p.gunT += 1 / FJ_W[0].rate; fjFireRound(p); }
    p.firing = 0.08;
    fjCrime();
  } else p.gunT = Math.max(0, p.gunT - dt);
  // rockets: each press (or each 0.4 s held) fires a ripple, the pods taking turns
  p.ripT -= dt; p.relT -= dt; p.mslT -= dt;
  const w = FJ_W[p.sel];
  if (pickle && w.k === 'rkt' && p.ripT <= 0 && p.am.rkt > 0) { p.rq += w.ripple; p.ripT = 0.4; fjCrime(); }
  if (p.rq > 0) {
    p.rkT = (p.rkT || 0) - dt;
    while (p.rq > 0 && p.rkT <= 0 && p.am.rkt > 0) { p.rkT += FJ_W[1].gap; p.rq--; fjFireRocket(p); }
    if (p.am.rkt <= 0) p.rq = 0;
  } else p.rkT = 0;
  if (pickle && w.k === 'bomb' && p.relT <= 0 && p.am.bomb > 0) { p.relT = 0.28; fjDropBomb(p); fjCrime(); }
  if (pickle && w.k === 'aim9' && p.mslT <= 0 && p.am.aim9 > 0) { p.mslT = 1; fjFireMissile(p); fjCrime(); }
  if (pickle && w.k === 'nuke' && p.relT <= 0 && p.nk > 0) { p.relT = 1.5; fjDropNuke(p); fjCrime(); }
  if (pickle && w.k !== 'gun' && fjAmmo(p, w.k) <= 0 && pressed.has('KeyJ')) toastOnce(w.name + ' empty, reloading. Land at Lambert to rearm at once', 2.5);
}
function fjCrime() { if (game.time - shotCrimeT > 1.5) { shotCrimeT = game.time; crime('shots'); } }
function fjFireRound(p) {
  const W = FJ_W[0], A = fjAxes(p), m = fjPoint(p, fjGunB(), _fjS, A), v = fjVel(p, _fjV);
  p.am.gun--;
  const sx = rr(-1, 1) * W.spread, sy = rr(-1, 1) * W.spread;
  const dx = A.F[0] + A.R[0] * sx + A.U[0] * sy, dy = A.F[1] + A.R[1] * sx + A.U[1] * sy, dz = A.F[2] + A.R[2] * sx + A.U[2] * sy;
  // (the round starts a little way along, as if it had already left the barrel this frame)
  const lead = rr(0, 1) / W.rate;
  const r = { x: m[0], y: m[1], z: m[2], vx: v[0] + dx * W.muz, vy: v[1] + dy * W.muz, vz: v[2] + dz * W.muz, t: 0, tr: (p.am.gun % 3) === 0 };
  r.x += r.vx * lead; r.y += r.vy * lead; r.z += r.vz * lead;
  if (FJ.rounds.length < 260) FJ.rounds.push(r);
  if (p.am.gun % 6 === 0) { PZ = m[2]; addPart('flash', m[0] + A.F[0] * 6, m[1] + A.F[1] * 6, v[0], v[1], 0.05, 9, '', true, 0, 0); PZ = null; }
}
function fjFireRocket(p) {
  const W = FJ_W[1], st = fjTakeStore(p, 'pod');
  if (!st) { p.rq = 0; return; }
  st.n--; p.am.rkt--; p.podK++;
  const A = fjAxes(p), m = fjStorePos(p, st, _fjS), v = fjVel(p, _fjV);
  FJ.rockets.push({ x: m[0] + A.F[0] * 14, y: m[1] + A.F[1] * 14, z: m[2] + A.F[2] * 14, vx: v[0] + A.F[0] * 60, vy: v[1] + A.F[1] * 60, vz: v[2] + A.F[2] * 60, t: 0, trail: 0, W });
  sfxRocket(m[0], m[1]);
}
function fjDropBomb(p) {
  const st = fjTakeStore(p, 'bomb');
  if (!st) return;
  st.n = 0; p.am.bomb--; p.podK++;
  const s = fjBombStart(p, st, {});
  s.W = FJ_W[2]; FJ.bombs.push(s);
  sfxThud(0.5, p.x, p.y);
}
// the nuke: it leaves the centreline like a Mk 84 and falls the same way (FJ.bombs), and goes off where it lands
function fjDropNuke(p) {
  const st = p.st.find(s => s.type === 'nuke' && s.n > 0);
  if (!st) return;
  const hit = fjPredict(p, 'nuke'), tti = hit ? hit.t : null; // (how long it will fall, for the HUD's countdown)
  st.n = 0; p.nk--;
  const s = fjBombStart(p, st, {});
  s.W = FJ_W[FJ_NUKE]; s.tti = tti; FJ.bombs.push(s);
  if (p === player.plane) NKCAM.watch(s); // (the camera that cuts to the blast two seconds before it, below)
  sfxThud(0.8, p.x, p.y);
  NUKE.prepare();
  toast('Weapon away. Get clear of the blast', 3);
}
// where a bomb already falling will land and when (its own t at the moment it lands): the same fixed steps it falls
// by (fjBombStep), stepped ahead on a copy until it reaches something solid, so this is where it really goes off
// (unless something flying gets in its way first)
function fjBombImpact(b) {
  const s = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, t: b.t }, h = FJ_STEP * 2;
  let px = s.x, py = s.y, pz = s.z;
  while (s.t < 40) {
    px = s.x; py = s.y; pz = s.z;
    fjBombStep(s, h, b.W);
    if (fjSolid(s.x, s.y, s.z)) {
      let lo = 0, hi = 1;
      for (let k = 0; k < 7; k++) { const f = (lo + hi) / 2; if (fjSolid(px + (s.x - px) * f, py + (s.y - py) * f, pz + (s.z - pz) * f)) hi = f; else lo = f; }
      return { x: px + (s.x - px) * hi, y: py + (s.y - py) * hi, z: pz + (s.z - pz) * hi, t: s.t - h * (1 - hi) };
    }
  }
  return { x: s.x, y: s.y, z: Math.max(0, groundAt(s.x, s.y, s.z + 5)), t: s.t };
}
// ---------- the nuke's camera ----------
// About two seconds (LEAD) before a nuke you dropped goes off, the camera leaves the jet for a view of ground zero
// from far off (DIST across, so the fireball, the cloud and the shockwave are all in it), circling it slowly, and
// stays until two seconds (HOLD) after the blast, then cuts back to the jet. V ends it at once. Meanwhile, if the
// jet is heading into the ground, it pulls itself up (fjAutoPull in fjUpdate); if not, it flies on as you fly it.
// It is the hand-placed camera (cam3.fixed, which also leaves the cockpit and its HUD for the chase view's while it
// is on), and never starts while something else (a test, the story, a store) has placed the camera; enabled false
// turns it off (the tests).
const NKCAM = { enabled: true, on: false, b: null, x: 0, y: 0, z: 0, ang: 0, t: 0, boomT: -1, LEAD: 2, HOLD: 2, DIST: 5200, UP: 650, LOOK: 1000, SPIN: 0.1,
  F: { eye: [0, 0, 0], tgt: [0, 0, 0], fov: 52, fog: 17000, near: 8 } };
NKCAM.watch = b => { NKCAM.end(); NKCAM.b = b; b.imp = fjBombImpact(b); };
NKCAM.start = (x, y, z) => {
  const p = player.plane;
  NKCAM.on = true; NKCAM.x = x; NKCAM.y = y; NKCAM.z = z; NKCAM.t = 0; NKCAM.boomT = -1;
  // (from the side the jet is on, so the cut keeps you roughly where you were)
  NKCAM.ang = p ? Math.atan2(p.y - y, p.x - x) : 0;
  cam3.fixed = NKCAM.F; NKCAM.place();
};
// the camera's place: DIST out from ground zero at the angle it has turned to, UP over the ground (never in a hill or
// a building), looking at a point LOOK over ground zero
NKCAM.place = () => {
  const F = NKCAM.F, ex = NKCAM.x + Math.cos(NKCAM.ang) * NKCAM.DIST, ey = NKCAM.y + Math.sin(NKCAM.ang) * NKCAM.DIST;
  let ez = NKCAM.z + NKCAM.UP;
  if (ex > 0 && ey > 0 && ex < WORLD && ey < WORLD) ez = Math.max(ez, (world.hgt[Math.floor(ey / T) * MAP + Math.floor(ex / T)] || 0) + 60, groundAt(ex, ey, ez) + 60);
  F.eye[0] = ex; F.eye[1] = ez; F.eye[2] = ey; F.tgt[0] = NKCAM.x; F.tgt[1] = NKCAM.z + NKCAM.LOOK; F.tgt[2] = NKCAM.y;
};
NKCAM.end = () => {
  if (NKCAM.on && cam3.fixed === NKCAM.F) { cam3.fixed = null; cam3.trans = 0; }
  NKCAM.on = false; NKCAM.b = null; NKCAM.boomT = -1;
};
NKCAM.cancel = () => { NKCAM.end(); toast('Back to the jet', 1); };
// (where it really went off: it may have hit something flying on the way down)
NKCAM.boom = (b, x, y, z) => {
  if (b !== NKCAM.b) return;
  if (!NKCAM.on && NKCAM.enabled && fjIn() && !cam3.fixed && !game.fade) NKCAM.start(x, y, z);
  if (!NKCAM.on) { NKCAM.b = null; return; }
  NKCAM.x = x; NKCAM.y = y; NKCAM.z = z; NKCAM.boomT = game.time;
};
NKCAM.update = dt => {
  const b = NKCAM.b;
  if (b && !NKCAM.on && NKCAM.boomT < 0) {
    if (!FJ.bombs.includes(b)) NKCAM.b = null;
    else if (NKCAM.enabled && fjIn() && !cam3.fixed && !game.fade && b.imp && b.imp.t - b.t <= NKCAM.LEAD) NKCAM.start(b.imp.x, b.imp.y, b.imp.z);
  }
  if (!NKCAM.on) return;
  // (something else took the camera, you left the jet or it went down: back to the game's own camera at once)
  if (cam3.fixed !== NKCAM.F) { NKCAM.on = false; NKCAM.b = null; NKCAM.boomT = -1; return; }
  if (!fjIn() || game.fade || (NKCAM.boomT >= 0 && game.time - NKCAM.boomT > NKCAM.HOLD) || NKCAM.t > NKCAM.LEAD + NKCAM.HOLD + 4) { NKCAM.end(); return; }
  NKCAM.t += dt; NKCAM.ang += dt * NKCAM.SPIN;
  NKCAM.place();
};
// while the nuke's camera is away from the jet: if the way it is flying meets the ground (or a building) within the
// next five seconds, pull up: roll the wings level, then the stick right back, until it is climbing clear again.
// Gives [pitch, roll] to fly with instead of the keys, or null to leave it to you.
function fjAutoPull(p) {
  const V = Math.max(40, p.V), F = p.fv;
  let hit = false;
  for (let t = 0.25; t <= 5 && !hit; t += 0.25) hit = fjSolid(p.x + F[0] * V * t, p.y + F[1] * V * t, p.z + F[2] * V * t - 120);
  if (hit) p.apull = true;
  else if (F[2] > 0.08) p.apull = false;
  if (!p.apull) return null;
  const bank = Math.atan2(-p.rv[2], p.uv[2]);
  return [Math.abs(bank) < 1.0 ? 1 : 0.15, clamp(-bank * 2.5, -1, 1)];
}
// a bomb's start: where it hangs, with the jet's speed and the ejector's push away from the jet
function fjBombStart(p, st, s) {
  const A = fjAxes(p), m = fjStorePos(p, st, _fjS), v = fjVel(p, _fjV);
  s.x = m[0]; s.y = m[1]; s.z = m[2] - 2; s.vx = v[0] - A.U[0] * 35; s.vy = v[1] - A.U[1] * 35; s.vz = v[2] - A.U[2] * 35; s.t = 0;
  return s;
}
function fjRocketStart(p, st, s) {
  const A = fjAxes(p), m = fjStorePos(p, st, _fjS), v = fjVel(p, _fjV);
  s.x = m[0] + A.F[0] * 14; s.y = m[1] + A.F[1] * 14; s.z = m[2] + A.F[2] * 14; s.vx = v[0] + A.F[0] * 60; s.vy = v[1] + A.F[1] * 60; s.vz = v[2] + A.F[2] * 60; s.t = 0;
  return s;
}
function fjFireMissile(p) {
  const st = fjTakeStore(p, 'aim9');
  if (!st) return;
  st.n = 0; p.am.aim9--;
  const A = fjAxes(p), m = fjStorePos(p, st, _fjS), v = fjVel(p, _fjV);
  FJ.msl.push({ x: m[0], y: m[1], z: m[2] - 2, vx: v[0] + A.F[0] * 40, vy: v[1] + A.F[1] * 40, vz: v[2] + A.F[2] * 40 - 20, t: 0, tgt: lock.t && lockAlive(lock.t) ? lock.t : null, W: FJ_W[3], trail: 0 });
  sfxRocket(m[0], m[1], true);
  if (!lock.t) toastOnce('No target locked: the missile flies straight. K and L pick a target', 2.5);
}

// ---------- the weapons in flight: one shared step for the real thing and for the HUD's predictions ----------
// a bomb: gravity and a little air drag
function fjBombStep(s, h, W) {
  const sp = Math.hypot(s.vx, s.vy, s.vz), k = W.drag * sp * h;
  s.vx -= s.vx * k; s.vy -= s.vy * k; s.vz -= s.vz * k + FG * h;
  s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; s.t += h;
}
// a rocket: its motor pushes along the way it flies (the fins keep it pointed there) until it burns out
function fjRocketStep(s, h, W) {
  const sp = Math.hypot(s.vx, s.vy, s.vz) || 1, push = s.t < W.burn ? W.acc * h / sp : 0, k = 2.5e-5 * sp * h;
  s.vx += s.vx * (push - k); s.vy += s.vy * (push - k); s.vz += s.vz * (push - k) - FG * h;
  s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; s.t += h;
}
// is a point inside the ground, a road deck or a building?
function fjSolid(x, y, z) {
  if (x < 0 || y < 0 || x >= WORLD || y >= WORLD) return z <= 0;
  const hg = world.hgt[Math.floor(y / T) * MAP + Math.floor(x / T)];
  if (hg > 0 && z < hg - 1) return true;
  return z < 170 && z <= groundAt(x, y, z + 5);
}
// where a bomb or rocket let go now would land: { x, y, z, t } or null (the HUD's CCIP pipper)
const FJ_PRED = { x: 0, y: 0, z: 0, t: 0 }, _fjPS = {};
function fjPredict(p, kind) {
  // (the nuke falls as a bomb does, from its own station on the centreline)
  const drop = kind === 'bomb' || kind === 'nuke', stT = kind === 'rkt' ? 'pod' : kind;
  const W = kind === 'nuke' ? FJ_W[FJ_NUKE] : kind === 'bomb' ? FJ_W[2] : FJ_W[1], st = fjTakeStore(p, stT) || p.st.find(s => s.type === stT);
  if (!st) return null;
  const s = drop ? fjBombStart(p, st, _fjPS) : fjRocketStart(p, st, _fjPS);
  const step = drop ? fjBombStep : fjRocketStep, h = FJ_STEP * 2, maxT = drop ? 30 : 12;
  let px = s.x, py = s.y, pz = s.z;
  while (s.t < maxT) {
    px = s.x; py = s.y; pz = s.z;
    step(s, h, W);
    if (fjSolid(s.x, s.y, s.z)) {
      // close in on the exact point between the last two steps
      let lo = 0, hi = 1;
      for (let k = 0; k < 7; k++) { const f = (lo + hi) / 2; if (fjSolid(px + (s.x - px) * f, py + (s.y - py) * f, pz + (s.z - pz) * f)) hi = f; else lo = f; }
      FJ_PRED.x = px + (s.x - px) * hi; FJ_PRED.y = py + (s.y - py) * hi; FJ_PRED.z = pz + (s.z - pz) * hi; FJ_PRED.t = s.t - h * (1 - hi);
      return FJ_PRED;
    }
  }
  return null;
}
// where a cannon round fired now is after t seconds (it starts with the jet's speed and falls under gravity)
function fjRoundAt(p, t, out) {
  const A = fjAxes(p), m = fjPoint(p, fjGunB(), _fjS, A), v = fjVel(p, _fjV), M = FJ_W[0].muz;
  out[0] = m[0] + (v[0] + A.F[0] * M) * t; out[1] = m[1] + (v[1] + A.F[1] * M) * t; out[2] = m[2] + (v[2] + A.F[2] * M) * t - 0.5 * FG * t * t;
  return out;
}
// a lock target's middle and its velocity, in 3D
function fjTgtPos(o, out) {
  if (o === heli) { out[0] = heli.x; out[1] = heli.y; out[2] = heli.alt || 300; }
  else if (o instanceof Plane) { out[0] = o.x; out[1] = o.y; out[2] = o.z + 14; }
  else if (o instanceof Car) { out[0] = o.x; out[1] = o.y; out[2] = (o.z || 0) + 8; }
  else { out[0] = o.x; out[1] = o.y; out[2] = 9; }
  return out;
}
function fjTgtVel(o, out) {
  if (o === heli) { out[0] = heli.vx || 0; out[1] = heli.vy || 0; out[2] = 0; }
  else if (o instanceof Plane) { if (o.type === 'fighter') fjVel(o, out); else { out[0] = Math.cos(o.a) * o.v; out[1] = Math.sin(o.a) * o.v; out[2] = o.vz || 0; } }
  else { out[0] = o.vx || 0; out[1] = o.vy || 0; out[2] = o.vz || 0; }
  return out;
}
// the gun's aiming solution on a target: when the round reaches the target's range, and where to put the pipper
// (where the round will be, less how far the target moves meanwhile: lay the pipper on the target and it hits)
const _fjM = [0, 0, 0], _fjTP = [0, 0, 0], _fjTV = [0, 0, 0];
function fjGunSolution(p, o, out) {
  const tp = fjTgtPos(o, _fjTP), tv = fjTgtVel(o, _fjTV), A = fjAxes(p), m = fjPoint(p, fjGunB(), _fjM, A), v = fjVel(p, _fjV), M = FJ_W[0].muz;
  // how fast the rounds go over the ground (the jet's speed plus the muzzle's), then the time to reach the target
  // where it will be by then, worked out a few times over
  const vs = Math.hypot(v[0] + A.F[0] * M, v[1] + A.F[1] * M, v[2] + A.F[2] * M);
  let t = Math.hypot(tp[0] - m[0], tp[1] - m[1], tp[2] - m[2]) / vs;
  for (let k = 0; k < 4; k++) t = Math.hypot(tp[0] + tv[0] * t - m[0], tp[1] + tv[1] * t - m[1], tp[2] + tv[2] * t - m[2]) / vs;
  fjRoundAt(p, t, out);
  out[0] -= tv[0] * t; out[1] -= tv[1] * t; out[2] -= tv[2] * t;
  out.t = t;
  return out;
}

// ---------- hits: where a short straight path first meets something ----------
let _sl0 = 0, _sl1 = 1;
function fjSlab(o, u, lo, hi) {
  if (Math.abs(u) < 1e-9) return o >= lo && o <= hi;
  let a = (lo - o) / u, b = (hi - o) / u;
  if (a > b) { const t = a; a = b; b = t; }
  if (a > _sl0) _sl0 = a;
  if (b < _sl1) _sl1 = b;
  return _sl1 >= _sl0;
}
// a path from (x0, y0, z0) by (dx, dy, dz) against a box turned to heading a: the fraction along where it enters, or -1
function fjSegBox(x0, y0, z0, dx, dy, dz, cx, cy, a, hx, hy, zb0, zb1) {
  const ca = Math.cos(a), sa = Math.sin(a), rx = x0 - cx, ry = y0 - cy;
  _sl0 = 0; _sl1 = 1;
  if (!fjSlab(rx * ca + ry * sa, dx * ca + dy * sa, -hx, hx)) return -1;
  if (!fjSlab(-rx * sa + ry * ca, -dx * sa + dy * ca, -hy, hy)) return -1;
  if (!fjSlab(z0, dz, zb0, zb1)) return -1;
  return _sl0;
}
function fjSegBall(x0, y0, z0, dx, dy, dz, cx, cy, cz, r) {
  const fx = x0 - cx, fy = y0 - cy, fz = z0 - cz, A = dx * dx + dy * dy + dz * dz, B = fx * dx + fy * dy + fz * dz, C = fx * fx + fy * fy + fz * fz - r * r;
  if (C <= 0) return 0;
  const disc = B * B - A * C;
  if (disc < 0 || A < 1e-9) return -1;
  const t = (-B - Math.sqrt(disc)) / A;
  return t >= 0 && t <= 1 ? t : -1;
}
// the first thing on the path from (x0, y0, z0) to (x1, y1, z1): people, cars, the helicopter, other planes, then
// the ground and buildings. Fills FJ_HIT and returns it, or null. skip is a plane to leave out (the shooter).
const FJ_HIT = { f: 0, kind: '', o: null };
function fjSweep(x0, y0, z0, x1, y1, z1, skip, things) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, mx0 = Math.min(x0, x1) - 160, mx1 = Math.max(x0, x1) + 160, my0 = Math.min(y0, y1) - 160, my1 = Math.max(y0, y1) + 160;
  let best = 2, kind = '', obj = null;
  if (things !== false) {
    if (Math.min(z0, z1) < 200) {
      for (const c of carsAll()) {
        if (c.x < mx0 || c.x > mx1 || c.y < my0 || c.y > my1 || c === player.car) continue;
        const h = (typeof C3 !== 'undefined' && C3[c.type] ? C3[c.type][1] : 16) + 2, f = fjSegBox(x0, y0, z0, dx, dy, dz, c.x, c.y, c.a, c.len / 2 + 1, c.wid / 2 + 1, c.z || 0, (c.z || 0) + h);
        if (f >= 0 && f < best) { best = f; kind = 'car'; obj = c; }
      }
      for (const q of pedsAll()) {
        if (q.state === 'down' || q.x < mx0 || q.x > mx1 || q.y < my0 || q.y > my1) continue;
        const f = fjSegBox(x0, y0, z0, dx, dy, dz, q.x, q.y, 0, 5, 5, -2, 19);
        if (f >= 0 && f < best) { best = f; kind = 'ped'; obj = q; }
      }
    }
    if (heli.on) { const f = fjSegBall(x0, y0, z0, dx, dy, dz, heli.x, heli.y, heli.alt || 300, 36); if (f >= 0 && f < best) { best = f; kind = 'air'; obj = heli; } }
    for (const q of game.planes || []) {
      if (q.dead || q === skip || q === player.plane || q.x < mx0 - 150 || q.x > mx1 + 150 || q.y < my0 - 150 || q.y > my1 + 150) continue;
      const big = q.type === 'jet', gs = q.type === 'gunship', ftr = q.type === 'fighter', f = fjSegBox(x0, y0, z0, dx, dy, dz, q.x, q.y, q.a, gs ? 125 : big ? 140 : ftr ? 82 : 40, gs ? 150 : big ? 60 : ftr ? 34 : 45, q.z, q.z + (gs ? 95 : big ? 70 : ftr ? 32 : 36));
      if (f >= 0 && f < best) { best = f; kind = 'plane'; obj = q; }
    }
  }
  // the ground and buildings, checked every 22 units along
  const len = Math.hypot(dx, dy, dz), n = Math.min(90, Math.max(1, Math.ceil(len / 22)));
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    if (f - 1 / n >= best) break;
    if (fjSolid(x0 + dx * f, y0 + dy * f, z0 + dz * f)) {
      let lo = f - 1 / n, hi = f;
      for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (fjSolid(x0 + dx * m, y0 + dy * m, z0 + dz * m)) hi = m; else lo = m; }
      if (hi < best) { best = hi; kind = 'ground'; obj = null; }
      break;
    }
  }
  if (best > 1) return null;
  FJ_HIT.f = best; FJ_HIT.kind = kind; FJ_HIT.o = obj;
  return FJ_HIT;
}
// what one cannon round does to what it struck (cartoon style: people fall over and get back up)
function fjRoundHit(h, x, y, z, ux, uy) {
  const W = FJ_W[0];
  if (h.kind === 'car') { hitThing(h.o, 'car', W.dmg, ux, uy, x, y, false, FJ_GUN_HIT); fxImpact(x, y, z, 'metal'); }
  else if (h.kind === 'ped') { hitThing(h.o, 'ped', W.dmg, ux, uy, x, y, false, null); fxImpact(x, y, z, 'body'); }
  else if (h.kind === 'air') { hitHeli(W.dmg * 0.7, x, y); fxImpact(x, y, z, 'metal'); }
  else if (h.kind === 'plane') { hitThing(h.o, 'plane', W.dmg, ux, uy, x, y, false, null); fxImpact(x, y, z, 'metal'); }
  else {
    if (Math.random() < 0.6) fxImpact(x, y, z, 'ground');
    // each round is high explosive: a little burst knocks over anyone right beside it and scuffs cars
    if (z < 120) {
      for (const q of pedsAll()) if (q.state !== 'down' && Math.abs(q.x - x) < 11 && Math.abs(q.y - y) < 11) hitThing(q, 'ped', W.dmg, ux, uy, q.x, q.y, false, null);
      for (const c of carsAll()) if (!c.dead && Math.abs(c.x - x) < c.len / 2 + 8 && Math.abs(c.y - y) < c.len / 2 + 8 && Math.hypot(c.x - x, c.y - y) < c.len / 2 + 6) hitThing(c, 'car', W.dmg * 0.3, ux, uy, x, y, false, null);
    }
  }
  if (game.time - lastPing > 0.05 && h.kind !== 'ground') { lastPing = game.time; sfxPing(x, y); }
}
// an explosion from the jet's weapons: blast() (06b_combat.js) does the damage on the ground and the look; it
// leaves planes out, so they are done here (the jet's own pilot gets a jolt when too close to his own bomb)
function fjBlast(x, y, z, W) {
  blast(x, y, W.R, W.dmg, z, W.size);
  for (const q of game.planes || []) {
    if (q.dead) continue;
    const d = Math.hypot(q.x - x, q.y - y, q.z + 12 - z), R = W.R * 1.1;
    if (d > R) continue;
    const dm = W.dmg * (1 - d / R);
    if (q.type === 'fighter') fjDamage(q, dm * (q === player.plane ? 0.2 : 1));
    else hitThing(q, 'plane', dm, (q.x - x) / Math.max(1, d), (q.y - y) / Math.max(1, d), q.x, q.y, false, null);
  }
}
// moves every round, rocket, bomb and missile in flight; called every frame
function fjProjectiles(dt) {
  NKCAM.update(dt);
  // cannon rounds: a straight path (falling a little) each frame, checked for what it hits on the way
  for (let i = FJ.rounds.length - 1; i >= 0; i--) {
    const r = FJ.rounds[i], x1 = r.x + r.vx * dt, y1 = r.y + r.vy * dt, z1 = r.z + r.vz * dt - 0.5 * FG * dt * dt;
    const h = fjSweep(r.x, r.y, r.z, x1, y1, z1, null);
    if (h) {
      const x = r.x + (x1 - r.x) * h.f, y = r.y + (y1 - r.y) * h.f, z = r.z + (z1 - r.z) * h.f, sp = Math.hypot(r.vx, r.vy) || 1;
      fjRoundHit(h, x, y, z, r.vx / sp, r.vy / sp);
      if (r.tr) fjTracer(r.x, r.y, r.z, x, y, z);
      FJ.rounds[i] = FJ.rounds[FJ.rounds.length - 1]; FJ.rounds.pop(); continue;
    }
    if (r.tr) fjTracer(r.x, r.y, r.z, x1, y1, z1);
    r.x = x1; r.y = y1; r.z = z1; r.vz -= FG * dt; r.t += dt;
    if (r.t > FJ_W[0].life) { FJ.rounds[i] = FJ.rounds[FJ.rounds.length - 1]; FJ.rounds.pop(); }
  }
  // the rest move in fixed small steps, the same steps the HUD's predictions use
  FJ.acc += dt;
  let n = Math.floor(FJ.acc / (FJ_STEP * 2));
  FJ.acc -= n * FJ_STEP * 2;
  n = Math.min(n, 30);
  const h = FJ_STEP * 2;
  for (let i = FJ.bombs.length - 1; i >= 0; i--) {
    const b = FJ.bombs[i], x0 = b.x, y0 = b.y, z0 = b.z;
    for (let k = 0; k < n; k++) fjBombStep(b, h, b.W);
    const hit = n ? fjSweep(x0, y0, z0, b.x, b.y, b.z, null) : null;
    if (hit || b.t > 40) {
      const f = hit ? hit.f : 1, x = x0 + (b.x - x0) * f, y = y0 + (b.y - y0) * f, z = Math.max(groundAt(x, y, z0 + (b.z - z0) * f + 5), z0 + (b.z - z0) * f);
      FJ.bombs.splice(i, 1);
      if (b.W.k === 'nuke') { NUKE.boom(x, y, z); NKCAM.boom(b, x, y, z); } // (the blast, the cloud and the shockwave: 08zn_nuke.js)
      else fjBlast(x, y, z, b.W);
    }
  }
  for (let i = FJ.rockets.length - 1; i >= 0; i--) {
    const r = FJ.rockets[i], x0 = r.x, y0 = r.y, z0 = r.z;
    for (let k = 0; k < n; k++) {
      fjRocketStep(r, h, r.W);
      // a smoke trail while the motor burns, thinner after
      if ((r.trail -= h) <= 0) { r.trail = r.t < r.W.burn ? 0.012 : 0.05; PZ = r.z; addPart('smoke', r.x, r.y, rr(-6, 6), rr(-6, 6), r.t < r.W.burn ? 1.5 : 0.8, r.t < r.W.burn ? 5 : 3, '#d9d4cc', false, 9, 1.5); PZ = null; }
    }
    const hit = n ? fjSweep(x0, y0, z0, r.x, r.y, r.z, null) : null;
    if (hit || r.t > 7) {
      const f = hit ? hit.f : 1;
      FJ.rockets.splice(i, 1); fjBlast(x0 + (r.x - x0) * f, y0 + (r.y - y0) * f, z0 + (r.z - z0) * f, r.W);
    }
  }
  for (let i = FJ.msl.length - 1; i >= 0; i--) {
    const m = FJ.msl[i], W = m.W, x0 = m.x, y0 = m.y, z0 = m.z;
    let boom = false;
    if (m.tgt && !lockAliveFor(m.tgt)) m.tgt = null;
    for (let k = 0; k < n && !boom; k++) {
      const sp = Math.hypot(m.vx, m.vy, m.vz) || 1;
      let ux = m.vx / sp, uy = m.vy / sp, uz = m.vz / sp;
      // steering: toward where the target will be when the missile gets there, turning no faster than W.turn allows
      if (m.tgt && m.t > 0.15) {
        const tp = fjTgtPos(m.tgt, _fjT), tv = fjTgtVel(m.tgt, _fjU), dist = Math.hypot(tp[0] - m.x, tp[1] - m.y, tp[2] - m.z);
        if (dist < 34) { boom = true; break; }
        const tgo = dist / Math.max(400, sp);
        let wx = tp[0] + tv[0] * tgo - m.x, wy = tp[1] + tv[1] * tgo - m.y, wz = tp[2] + tv[2] * tgo - m.z;
        const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
        const ang = Math.acos(clamp(ux * wx + uy * wy + uz * wz, -1, 1)), maxA = W.turn / sp * h;
        if (ang > 1e-5) { const f = Math.min(1, maxA / ang); ux += (wx - ux) * f; uy += (wy - uy) * f; uz += (wz - uz) * f; const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l; }
      }
      const nsp = Math.max(200, sp + (m.t < W.burn ? W.acc * h : 0) - 3e-5 * sp * sp * h);
      m.vx = ux * nsp; m.vy = uy * nsp; m.vz = uz * nsp - (m.tgt ? 0 : FG * h);
      m.x += m.vx * h; m.y += m.vy * h; m.z += m.vz * h; m.t += h;
      if ((m.trail -= h) <= 0) { m.trail = 0.015; PZ = m.z; addPart('smoke', m.x, m.y, rr(-5, 5), rr(-5, 5), m.t < W.burn ? 1.6 : 0.6, 4, '#e8e4de', false, 8, 1.5); PZ = null; }
    }
    const hit = !boom && n ? fjSweep(x0, y0, z0, m.x, m.y, m.z, null) : null;
    if (boom || hit || m.t > 9) {
      const f = hit ? hit.f : 1, x = x0 + (m.x - x0) * f, y = y0 + (m.y - y0) * f, z = z0 + (m.z - z0) * f;
      // a direct hit on what it chased, then the warhead
      const o = boom ? m.tgt : hit && hit.o;
      if (o === heli) hitHeli(W.dmg, x, y);
      else if (o instanceof Plane) { if (o.type === 'fighter') fjDamage(o, W.dmg); else hitThing(o, 'plane', W.dmg, 0, 0, x, y, false, null); }
      FJ.msl.splice(i, 1); fjBlast(x, y, z, W);
    }
  }
}
// a missile keeps chasing anything that is still there, even off the lock list
function lockAliveFor(o) {
  if (o === heli) return heli.on;
  if (o instanceof Plane) return !o.dead && (game.planes || []).includes(o);
  if (o instanceof Ped) return SYNC.alive(o);
  return !o.dead && SYNC.alive(o);
}
// a short glowing streak for every third round, drawn with the other tracers
function fjTracer(x0, y0, z0, x1, y1, z1) {
  if (tracers.length >= 120) return;
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, 160 / l);
  tracers.push({ x0: x1 - dx * k, y0: y1 - dy * k, z0: Math.max(0.05, z1 - dz * k), x1, y1, z1: Math.max(0.05, z1), t: 0.001, max: 0.001, col: '#ffcf6a', wid: 2.4 });
}

// ---------- lock-on from the jet: anything ahead within 7000, picked by how close it is to the nose ----------
function fjLockReach(o, range) {
  const p = player.plane, tp = fjTgtPos(o, _fjT), dx = tp[0] - p.x, dy = tp[1] - p.y, dz = tp[2] - p.z, d = Math.hypot(dx, dy, dz);
  if (d < 30 || d > range) return false;
  const A = fjAxes(p);
  return (dx * A.F[0] + dy * A.F[1] + dz * A.F[2]) / d > Math.cos(1.2);
}
function fjLockScore(o) {
  const p = player.plane, tp = fjTgtPos(o, _fjT), dx = tp[0] - p.x, dy = tp[1] - p.y, dz = tp[2] - p.z, d = Math.hypot(dx, dy, dz) || 1, A = fjAxes(p);
  const off = Math.acos(clamp((dx * A.F[0] + dy * A.F[1] + dz * A.F[2]) / d, -1, 1));
  // what the nose points at wins; things that matter (the helicopter, planes in the air, police) a little more
  return off * 5000 + d * 0.25 - (o === heli || (o instanceof Plane && o.z > 30) ? 900 : 0) - (o instanceof Car && o.cop ? 300 : 0) + (o instanceof Car && !o.ai && !o.siren ? 400 : 0);
}

// ---------- sounds: the engines' whine and roar, the afterburner's rumble, the cannon's buzz, the missile tone ----------
const FJA = { on: false, beepT: 0 };
function fjAudioInit() {
  const ac = audio.ctx, out = audio.master, nz = () => { const s = ac.createBufferSource(); s.buffer = audio.noise; s.loop = true; s.start(); return s; };
  const g = () => { const x = ac.createGain(); x.gain.value = 0; x.connect(out); return x; };
  FJA.whineG = g(); FJA.whine = ac.createOscillator(); FJA.whine.type = 'triangle'; FJA.whine.frequency.value = 900; FJA.whine.connect(FJA.whineG); FJA.whine.start();
  FJA.roarG = g(); FJA.roarF = ac.createBiquadFilter(); FJA.roarF.type = 'bandpass'; FJA.roarF.frequency.value = 700; FJA.roarF.Q.value = 0.6; nz().connect(FJA.roarF); FJA.roarF.connect(FJA.roarG);
  FJA.burnG = g(); const bf = ac.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 230; nz().connect(bf); bf.connect(FJA.burnG);
  FJA.gunG = g(); const gf = ac.createBiquadFilter(); gf.type = 'lowpass'; gf.frequency.value = 1500; gf.connect(FJA.gunG);
  const go = ac.createOscillator(); go.type = 'sawtooth'; go.frequency.value = 100; go.connect(gf); go.start();
  const gn = ac.createBiquadFilter(); gn.type = 'bandpass'; gn.frequency.value = 900; nz().connect(gn); const gnG = ac.createGain(); gnG.gain.value = 0.7; gn.connect(gnG); gnG.connect(gf);
  FJA.toneG = g(); FJA.tone = ac.createOscillator(); FJA.tone.type = 'square'; FJA.tone.frequency.value = 400; const tf = ac.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.value = 1600; FJA.tone.connect(tf); tf.connect(FJA.toneG); FJA.tone.start();
  FJA.on = true;
}
function fjAudio(dt) {
  if (!audio.ready) return;
  if (!FJA.on) fjAudioInit();
  const t = audio.ctx.currentTime, p = (game.planes || []).find(q => q.type === 'fighter' && !q.dead);
  let k = 0;
  if (p) k = p === player.plane ? 1 : clamp(1 - Math.hypot(p.x - cam.x, p.y - cam.y) / 2500, 0, 1) * (p.spool > 0.02 ? 1 : 0);
  const sp = p ? p.spool : 0, abk = p ? p.ab : 0, live = game.state === 'play';
  FJA.whine.frequency.setTargetAtTime(700 + sp * 2600, t, 0.12);
  FJA.whineG.gain.setTargetAtTime(live ? k * (0.012 + sp * 0.02) : 0, t, 0.1);
  FJA.roarF.frequency.setTargetAtTime(400 + sp * 900 + (p ? Math.min(800, p.V * 0.4) : 0), t, 0.1);
  FJA.roarG.gain.setTargetAtTime(live ? k * (0.03 + sp * 0.12) : 0, t, 0.1);
  FJA.burnG.gain.setTargetAtTime(live ? k * abk * 0.55 : 0, t, 0.08);
  FJA.gunG.gain.setTargetAtTime(live && p && p.firing > 0 && p === player.plane ? 0.2 : 0, t, 0.015);
  // the Sidewinder's tone: a low growl while it looks, a high steady tone once the seeker has the target
  let tg = 0, f = 380;
  if (live && fjIn() && player.plane.sel === 3 && player.plane.am.aim9 > 0) {
    const L = fjLaunchZone(player.plane);
    tg = 0.035; f = L && L.ok ? 1150 : L ? 820 : 380 + Math.random() * 60;
  }
  FJA.tone.frequency.setTargetAtTime(f, t, 0.02); FJA.toneG.gain.setTargetAtTime(tg, t, 0.03);
  // warning beeps: pull up, stall
  FJA.beepT -= dt;
  if (live && fjIn() && FJ.warn && FJA.beepT <= 0) { FJA.beepT = FJ.warn === 'PULL UP' ? 0.32 : 0.5; tone(t, FJ.warn === 'PULL UP' ? 1250 : 700, FJ.warn === 'PULL UP' ? 1250 : 650, 0.16, 0.08, 'square'); }
}
function sfxRocket(x, y, big) { if (!audio.ready) return; const v = player.plane ? 1 : vol3d(x, y), t = audio.ctx.currentTime; noiseBurst(t, big ? 1.1 : 0.55, 2600, 500, (big ? 0.5 : 0.32) * v); tone(t, 220, 90, 0.2, 0.18 * v, 'sawtooth'); }
// the Sidewinder's launch zone on the locked target: range, the most and least it can be fired at, and whether
// to shoot (in range and near the nose)
function fjLaunchZone(p) {
  const o = lock.t;
  if (!o || !lockAlive(o)) return null;
  const tp = fjTgtPos(o, _fjT), dx = tp[0] - p.x, dy = tp[1] - p.y, dz = tp[2] - p.z, d = Math.hypot(dx, dy, dz) || 1, A = fjAxes(p);
  const off = Math.acos(clamp((dx * A.F[0] + dy * A.F[1] + dz * A.F[2]) / d, -1, 1)), W = FJ_W[3];
  return { d, off, rmax: W.rmax, rmin: W.rmin, ok: d < W.rmax && d > W.rmin && off < 0.6 };
}

// ---------- the warnings the HUD shows and the beeps sound ----------
function fjWarnings(p) {
  FJ.warn = '';
  if (!p.air) return;
  const hgt = p.z - groundAt(p.x, p.y, p.z + 5), sink = -p.vz;
  // pull up: the ground less than 3 seconds away at this rate of descent (or a building dead ahead)
  let near = sink > 30 && hgt / sink < 3.2 && p.gear < 0.5;
  // (or something solid where the flight path will be in two seconds)
  if (!near && p.V > 300 && p.gear < 0.5) near = fjSolid(p.x + p.fv[0] * p.V * 2, p.y + p.fv[1] * p.V * 2, p.z + p.fv[2] * p.V * 2);
  if (near) FJ.warn = 'PULL UP';
  else if (p.V < FJ_SPEC.vs1 * 1.05 && p.alpha > FJ_SPEC.alphaS * 0.85) FJ.warn = 'STALL';
}

// ---------- the cockpit view: V switches between the chase camera and the cockpit ----------
function fjToggleView() {
  FJ.view = FJ.view === 'cockpit' ? 'chase' : 'cockpit'; FJ.ckYaw = 0; FJ.ckPitch = 0;
  try { localStorage.setItem(SAVE_KEY + '-fcam', FJ.view); } catch (e) { /* storage unavailable */ }
  toast(FJ.view === 'cockpit' ? 'Cockpit view' : 'Chase view', 1);
}
// the camera for the jet (called from updateCam3): sets the eye, where it looks, which way is up and the haze
const _fjE = [0, 0, 0], _fjCam = { F: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] };
function fjCamera(C, dt) {
  const p = player.plane, A = fjAxes(p, _fjCam), F = A.F, U = A.U, R = A.R;
  // the higher it flies the further it sees (a fighter needs to see its targets coming)
  const up = clamp(p.z / 600, 0, 1), hi = clamp((p.z - 200) / 1800, 0, 1);
  C.fogS = 520 + up * 600 + hi * (GQ.soft ? 1000 : 3200); C.fogE = (GQ.soft ? 1150 : GQ.level >= 2 ? 2000 : 1550) + up * (GQ.soft ? 500 : 1400) + hi * (GQ.soft ? 1600 : 5000);
  C.ph = p.z + 18; C.trans = 0;
  if (FJ.view === 'cockpit') {
    // the pilot's eye, looking a little below the nose (so the HUD sits high), turned by any mouse look
    if (!C.drag) { FJ.ckYaw *= Math.exp(-dt * 2.5); FJ.ckPitch *= Math.exp(-dt * 2.5); }
    // (a shake jolts the pilot's head: the whole view, cockpit and all, jerks a little)
    const jx = cam.shake > 0.05 ? cam.sx * 0.0011 : 0, jy = cam.shake > 0.05 ? cam.sy * 0.0011 : 0;
    const e = fjPoint(p, fjEyeB(), _fjE, A), lp = -0.07 + FJ.ckPitch + jy, cy = Math.cos(FJ.ckYaw + jx), sy = Math.sin(FJ.ckYaw + jx), cp = Math.cos(lp), spp = Math.sin(lp);
    const fx = (F[0] * cy + R[0] * sy) * cp + U[0] * spp, fy = (F[1] * cy + R[1] * sy) * cp + U[1] * spp, fz = (F[2] * cy + R[2] * sy) * cp + U[2] * spp;
    const ux = U[0] * cp - (F[0] * cy + R[0] * sy) * spp, uy = U[1] * cp - (F[1] * cy + R[1] * sy) * spp, uz = U[2] * cp - (F[2] * cy + R[2] * sy) * spp;
    let ex = e[0], ey = e[1], ez = e[2];
    // buffeting at high g and in the stall, a rumble in afterburner
    const bf = (Math.max(0, p.n - 6) * 0.05 + (FJ.warn === 'STALL' ? 0.25 : 0) + p.ab * 0.04) * (SETTINGS.spd ? 1 : 0.3);
    if (bf > 0) { const t = game.time; ez += Math.sin(t * 41) * bf; ex += Math.sin(t * 33.7) * bf * 0.5; }
    // (GL coordinates: X = map x, Y = height, Z = map y)
    C.eye[0] = ex; C.eye[1] = ez; C.eye[2] = ey;
    C.tgt[0] = ex + fx * 100; C.tgt[1] = ez + fz * 100; C.tgt[2] = ey + fy * 100;
    // (a wide view, about 100 degrees across on a 16:9 screen, so the canopy sides and the ground beside you show)
    C.upv = [ux, uz, uy]; C.fov = 68 * Math.PI / 180; C.speedFx = 0;
    C.yaw = Math.atan2(fy, fx); C.orbit = 0;
    return;
  }
  // the chase camera: behind and above, following the jet's nose and its roll smoothly (but not all the way)
  if (!C.fF || game.time - (C.fT || 0) > 0.5) { C.fF = F.slice(); C.fU = U.slice(); }
  C.fT = game.time;
  const kf = 1 - Math.exp(-dt * 4.5), ku = 1 - Math.exp(-dt * 3);
  for (let k = 0; k < 3; k++) { C.fF[k] += (F[k] - C.fF[k]) * kf; C.fU[k] += (U[k] - C.fU[k]) * ku; }
  fjNorm(C.fF); fjNorm(C.fU);
  const cm = p.T.cam, dist = cm[0] * (1 + p.ab * 0.08), hgt = cm[1], look = cm[2];
  // a drag of the mouse swings the camera round the jet
  if (!C.drag) C.orbit *= Math.exp(-dt * 1.2);
  const co = Math.cos(C.orbit), so = Math.sin(C.orbit);
  const bx = C.fF[0] * co + (C.fU[1] * C.fF[2] - C.fU[2] * C.fF[1]) * so, by = C.fF[1] * co + (C.fU[2] * C.fF[0] - C.fU[0] * C.fF[2]) * so, bz = C.fF[2] * co + (C.fU[0] * C.fF[1] - C.fU[1] * C.fF[0]) * so;
  let ex = p.x - bx * dist + C.fU[0] * hgt, ey = p.y - by * dist + C.fU[1] * hgt, ez = p.z + 16 - bz * dist + C.fU[2] * hgt;
  ez = Math.max(ez, groundAt(ex, ey, ez) + 6);
  const tx = p.x + C.fF[0] * look, ty = p.y + C.fF[1] * look, tz = p.z + 16 + C.fF[2] * look;
  if (cam.shake > 0.05) { ex += cam.sx * 0.35; ez += cam.sy * 0.35; }
  C.eye[0] = ex; C.eye[1] = ez; C.eye[2] = ey; C.tgt[0] = tx; C.tgt[1] = tz; C.tgt[2] = ty;
  const wu = 0.45, ux = C.fU[0] * (1 - wu), uy = C.fU[1] * (1 - wu), uz = C.fU[2] * (1 - wu) + wu;
  C.upv = [ux, uz, uy];
  const want = clamp((p.V - 500) / 1300, 0, 1) * 0.8 * (SETTINGS.spd ? 1 : 0) + p.ab * 0.25 * (SETTINGS.spd ? 1 : 0);
  C.speedFx = (C.speedFx || 0) + (Math.min(1, want) - (C.speedFx || 0)) * (1 - Math.exp(-dt * 3));
  C.fov = (62 + C.speedFx * 8) * Math.PI / 180;
  C.yaw = Math.atan2(C.fF[1], C.fF[0]);
}
