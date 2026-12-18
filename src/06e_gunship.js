// ---------- the AC-130J Ghostrider gunship: flight, the orbit autopilot, the gunner's sensor, weapons, sounds ----------
// One gunship waits at the west end of Lambert's north runway, 12L (world.places.gunship, 08s_lambert.js), lined up
// to take off. It is a Plane (05_actors.js) of type 'gunship' that flies with its own model here (gsUpdate).
//
// How you use it, in plain words:
//   - E boards it. W and S throttle, A and D bank, the arrows climb and dive, as in any plane.
//   - M opens the city map; a click on it (instead of setting a route) picks the place to circle. The autopilot then
//     flies there (taking off first if it is on the ground) and holds a left-hand orbit round it, GS.R out at GS.H over
//     the ground, the way the real gunship works: its guns all point out of the left side, so it circles with the
//     target off its left wing. O switches the autopilot on and off (on with no target, it circles where you are).
//   - V switches between the pilot's chase camera and the gunner's sensor (the TV/infrared camera in a ball under the
//     flight deck, GUNSHIP_SENSORS[0] in 08ta_ac130.js). In the sensor view the mouse (or the arrows, or WASD) moves
//     the crosshair over the ground, the wheel or Z zooms (four fields of view), X changes the picture (white hot,
//     black hot, TV), K locks the sensor onto the car or person nearest the crosshair so it follows them, and the left
//     button, Space or J fires the selected weapon at whatever the crosshair is on.
//   - Q, or 1 to 4, picks the weapon (GS_W). The fire control works out the shot so it lands under the crosshair
//     (the plane's own speed, the shell's fall, and a locked target's motion are all allowed for).
//
// The sensor's aim is kept as a point on the world, the spot (GS.sx, GS.sy, GS.sz): what the crosshair is on. As the
// plane circles, the camera stays on the spot, so the picture holds still. Moving the mouse turns the line of sight a
// little (by how wide the view is, so the crosshair moves the same on screen at any zoom), and the new line is traced
// out to where it first meets the ground or a building (gsCast), which becomes the new spot.

const GS_SPEC = {
  thrust: 105,     // full throttle's push (units/s/s); four turboprops
  cd: 1.9e-4,      // drag: cd * speed squared (top speed about 740)
  ind: 70,         // extra drag in a turn: for each g of load over 1, squared
  vs1: 270,        // the 1 g stall speed
  rotate: 320,     // take-off speed
  cruise: 430,     // the speed the autopilot holds
  roll: 0.55,      // how fast it rolls into a bank, radians a second
  bankMax: 0.72,   // the steepest bank: about 41 degrees
  gamMax: 0.2,     // the steepest climb, as the flight path's angle
  gearT: 3,        // seconds for the wheels to come up or down
};
PLT.gunship = { name: 'AC-130J Ghostrider', thrust: GS_SPEC.thrust, drag: 0, climbCost: 0, stall: GS_SPEC.vs1, rotate: GS_SPEC.rotate, hp: 6000, reach: 210, side: 92, cam: [560, 150, 260], shadow: 300 };

// The weapons (overpowered, a little: faster firing, bigger bursts and more of them than the real ones).
//   gun  the GAU-23/A 30 mm Bushmaster cannon, high explosive rounds (each a small blast): rate a second, muzzle speed
//   how  the M102 105 mm howitzer: one shell a press (or every `gap` seconds held), a big blast where it lands
//   grf  AGM-176 Griffin missiles from the launch tubes in the ramp door, riding the sensor's laser to the spot
//   sdb  GBU-39 Small Diameter Bombs from the wing racks, gliding to the spot as it was when dropped
// R and dmg are each blast's reach and damage, size how big it looks; reload the seconds an empty one takes to come
// back on its own (stopping at Lambert rearms everything at once).
const GS_W = [
  { k: 'gun', hud: '30MM', name: 'GAU-23/A 30 mm cannon', rate: 5, muz: 10800, R: 44, dmg: 260, size: 0.6, spread: 0.0009, ammo: 600, reload: 25 },
  { k: 'how', hud: '105MM', name: 'M102 105 mm howitzer', gap: 1.1, muz: 4940, R: 220, dmg: 2200, size: 2.4, spread: 0.0011, ammo: 100, reload: 35 },
  { k: 'grf', hud: 'GRIFFIN', name: 'AGM-176 Griffin', gap: 1.2, acc: 2600, top: 2100, turn: 3.2, R: 150, dmg: 1700, size: 1.7, ammo: 10, reload: 40 },
  { k: 'sdb', hud: 'GBU-39', name: 'GBU-39 Small Diameter Bomb', gap: 0.9, R: 270, dmg: 2600, size: 2.9, reload: 45 },
];
// the sensor's four fields of view (degrees high) and their names on the screen
const GS_FOV = [38, 13, 4.4, 1.5], GS_FOVN = ['WFOV', 'MFOV', 'NFOV', 'UFOV'];
const GS_MODES = ['WHOT', 'BHOT', 'TV'];
const GS = {
  view: 'gunner', zoom: 1, mode: 0, R: 2400, H: 2000,
  sx: 0, sy: 0, sz: 0, wx: 0, wy: 0, wz: 0, spotOK: false, az: 0, el: -0.6, trk: null, limit: false, laseT: 0,
  ap: false, tx: 0, ty: 0, tz: 0, has: false,
  shots: [], msl: [], bombs: [], trigger: false, acc: 0, hitT: 0, tof: 0, ent: 0,
};
try { GS.view = localStorage.getItem(SAVE_KEY + '-gcam') === 'pilot' ? 'pilot' : 'gunner'; } catch (e) { /* storage unavailable */ }
const gsIn = () => !!(player.plane && player.plane.type === 'gunship' && !player.plane.dead);
const gsGunner = () => gsIn() && GS.view === 'gunner' && game.state !== 'title' && !cam3.fixed;

// where things are on the model (08ta_ac130.js), or stand-ins until it is there
const gsSensorB = () => (typeof GUNSHIP_SENSORS !== 'undefined' && GUNSHIP_SENSORS[0]) || [78, 22, -34];
const gsGunB = k => {
  const G = typeof GUNSHIP_GUNS !== 'undefined' && GUNSHIP_GUNS ? GUNSHIP_GUNS[k === 'gun' ? 'gun30' : 'how105'] : null;
  return G ? G.m : k === 'gun' ? [52, 30, -40] : [-40, 26, -40];
};
const gsProps = () => (typeof GUNSHIP_PROPS !== 'undefined' && GUNSHIP_PROPS) || [[30, 72, -132], [32, 72, -70], [32, 72, 70], [30, 72, 132]];
function gsStations() {
  if (typeof GUNSHIP_STATIONS !== 'undefined' && Array.isArray(GUNSHIP_STATIONS) && GUNSHIP_STATIONS.length) return GUNSHIP_STATIONS;
  const S = [];
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) S.push({ type: 'sdb', x: 18 - (k % 2) * 9, y: 66, z: sd * (100 + (k >> 1) * 7) });
  for (let k = 0; k < 10; k++) S.push({ type: 'griffin', x: -100, y: 28 + (k % 2) * 4, z: (k - 4.5) * 4 });
  return S;
}

// ---------- a fresh gunship: fuelled, armed, wheels down ----------
function gsReset(p) {
  p.gam = 0; p.thr = 0; p.gear = 1; p.spool = 0; p.rearmT = 0; p.smokeT = 0; p.treeT = 0; p.armMsg = false; p.sel = 0; p.gunT = 0; p.cd = { gun: 0, how: 0, grf: 0, sdb: 0 }; p.firing = 0;
  gsRearm(p, true);
}
function gsRearm(p, quiet) {
  p.st = gsStations().map(s => ({ type: s.type, x: s.x, y: s.y, z: s.z, n: 1 }));
  const count = t => p.st.filter(s => s.type === t).length;
  p.max = { gun: GS_W[0].ammo, how: GS_W[1].ammo, grf: count('griffin'), sdb: count('sdb') };
  p.am = Object.assign({}, p.max);
  p.rl = { gun: 0, how: 0, grf: 0, sdb: 0 };
  p.hp = p.T.hp;
  if (!quiet) { toast('Rearmed and repaired', 2.4); sfxPickup(); }
}
const gsRlLeft = (p, i) => Math.max(0, Math.ceil(GS_W[i].reload - p.rl[GS_W[i].k]));
function gsHome() {
  const s = world.places.gunship;
  if (s && isFinite(s.x)) return s;
  const r = typeof fjRunway === 'function' ? fjRunway() : null;
  if (!r) return null;
  const back = r.len / 2 - 240;
  return { x: r.x - Math.cos(r.a) * back, y: r.y - Math.sin(r.a) * back, a: r.a };
}
function gsSpawn() {
  const s = gsHome();
  if (!s) return;
  const p = new Plane({ x: s.x, y: s.y, a: s.a }, (typeof STL_AC130 !== 'undefined' && STL_AC130.paintHex) || '#5d6166', 'gunship');
  game.planes.push(p);
}
const gsNeedsRearm = p => p.hp < p.T.hp || Object.keys(p.max).some(k => p.am[k] < p.max[k]);

// ---------- flying ----------
function gsUpdate(p, dt) {
  if (p.dead) {
    p.deadT += dt;
    if (p.deadT > 30 && Math.hypot(p.home.x - PP.x, p.home.y - PP.y) > 1500) p.reset();
    return;
  }
  const S = GS_SPEC, flying = player.plane === p;
  let thrIn = 0, pitchIn = 0, rollIn = 0;
  // the pilot's keys work only in the pilot's view (in the sensor view the same keys move the crosshair), and any of
  // them takes over from the autopilot
  if (flying && !game.fade && GS.view === 'pilot') {
    thrIn = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    pitchIn = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
    rollIn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (GS.ap && (thrIn || pitchIn || rollIn)) { GS.ap = false; toast('Autopilot off. O puts it back on', 2.5); }
  }
  const ap = flying && GS.ap && !game.fade ? gsAutopilot(p) : null;
  if (ap) p.thr += (ap.thr - p.thr) * Math.min(1, dt * 1.5);
  else if (flying) p.thr = clamp(p.thr + thrIn * dt * 0.6, 0, 1);
  else if (p.air) p.thr = Math.max(0.35, p.thr - dt * 0.05); // (left alone in the air it keeps flying a while)
  else p.thr = 0;
  // the engines spool up and down; the propellers turn with them (uRotor, part kind 4 in 08ta_ac130.js)
  p.spool += (p.thr - p.spool) * Math.min(1, dt * 0.9);
  p.prop += dt * (14 + p.spool * 40);
  const thrust = S.thrust * (0.15 + 0.85 * p.spool) * (p.thr > 0.02 || p.air ? 1 : 0) * clamp(1.2 - p.z / 12000, 0.2, 1);
  const gz = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y));
  if (!p.air) {
    // ---- on the ground: rolling on the wheels, A and D steer the nose wheel ----
    p.z = gz;
    const rough = tileAt(p.x, p.y) !== PAVE && tileAt(p.x, p.y) !== ROAD;
    const brake = flying && thrIn < 0 && p.thr === 0 && !ap;
    const acc = thrust * p.thr - S.cd * p.v * p.v - (brake ? 200 : 10) - (rough ? 60 : 0);
    if (brake && p.v <= 2) p.v = Math.max(-20, p.v - 25 * dt);
    else if (p.v < 0) p.v = Math.min(0, p.v + 35 * dt);
    else p.v = Math.max(0, p.v + acc * dt);
    const steer = ap ? 0 : rollIn;
    p.a += steer * dt * 0.8 * Math.min(1, Math.abs(p.v) / 25) / (1 + Math.abs(p.v) / 220) * Math.sign(p.v || 1);
    const lift = (pitchIn > 0.2 || (ap && ap.go)) && p.v > S.rotate * 0.92;
    if (lift) p.pitch = Math.min(0.16, p.pitch + dt * 0.35); else p.pitch += -p.pitch * Math.min(1, dt * 3);
    p.roll += -p.roll * Math.min(1, dt * 6);
    p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
    p.vz = 0; p.gam = 0;
    if (p.v >= S.rotate && p.pitch > 0.08 && lift) { p.air = true; p.gam = 0.06; if (flying) toastOnce('Airborne', 2); }
    // stopped at Lambert: the ground crew rearms and repairs it
    if (flying && fjAtBase(p) && Math.abs(p.v) < 40 && gsNeedsRearm(p)) { p.rearmT += dt; if (p.rearmT > 2) { gsRearm(p); p.rearmT = 0; } }
    else p.rearmT = 0;
  } else {
    // ---- in the air: bank to turn, the flight path's angle (gam) for climbing and diving ----
    let V = Math.max(60, p.v);
    const bankT = ap ? ap.bank : rollIn * S.bankMax * 0.85;
    p.roll += clamp(bankT - p.roll, -S.roll * dt, S.roll * dt);
    p.a = angNorm(p.a + FG * Math.tan(p.roll) / Math.max(150, V) * dt);
    if (ap) p.gam += clamp(ap.gam - p.gam, -0.12 * dt, 0.12 * dt);
    else p.gam = clamp(p.gam + pitchIn * 0.2 * dt, -0.35, S.gamMax);
    // too slow and the wings stop holding it up: the nose drops and it sinks
    const lift = clamp((V - (S.vs1 - 50)) / 70, 0, 1);
    if (lift < 1) p.gam = Math.max(-0.5, p.gam - (1 - lift) * 0.45 * dt);
    const n = 1 / Math.max(0.3, Math.cos(p.roll));
    V += (thrust * p.thr - S.cd * V * V - S.ind * (n * n - 1) - FG * Math.sin(p.gam)) * dt;
    V = Math.max(60, V);
    p.v = V; p.vz = V * Math.sin(p.gam);
    // the nose sits a little above the flight path, more when slow or turning hard
    p.pitch = p.gam + clamp(0.03 + 0.05 * (S.vs1 / V) * (S.vs1 / V) * n, 0, 0.2);
    const hv = V * Math.cos(p.gam);
    p.x += Math.cos(p.a) * hv * dt; p.y += Math.sin(p.a) * hv * dt; p.z += p.vz * dt;
    // the edge of the map turns it back
    const m = 500;
    if (p.x < m || p.y < m || p.x > WORLD - m || p.y > WORLD - m) { p.x = clamp(p.x, 60, WORLD - 60); p.y = clamp(p.y, 60, WORLD - 60); p.a += Math.PI * dt * 0.5; if (flying) toastOnce('That is the edge of the map', 3); }
    // the wheels: up once clear and fast, down again low and slow
    const hgt = p.z - groundAt(p.x, p.y, p.z + 5);
    if (hgt > 70 && V > S.rotate) p.gear = Math.max(0, p.gear - dt / S.gearT);
    else if (hgt < 220 && V < 560 && p.gam < 0.03) p.gear = Math.min(1, p.gear + dt / S.gearT);
    // touching down: gently, wings level, wheels down; anything else is a crash
    const g2 = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y));
    if (p.z <= g2) {
      const sink = -p.vz, wet = g2 === RIVER.WL && waterTop(p.x, p.y) > groundAt(p.x, p.y, p.z + 5), hard = sink > 190 || Math.abs(p.roll) > 0.3 || p.pitch < -0.08;
      if (wet || hard || p.gear < 0.9) { crashPlane(p, wet, wet && !hard); return; }
      if (flying) toastOnce('Touchdown', 2);
      p.air = false; p.z = g2; p.roll = 0; p.pitch = Math.max(0, p.pitch); p.vz = 0; p.gam = 0; p.v = hv;
    }
    // buildings in the way: a crash; trees scratch it
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    if (tx >= 0 && ty >= 0 && tx < MAP && ty < MAP) {
      const hg = world.hgt[ty * MAP + tx];
      if (hg > 0 && p.z < hg - 2) { crashPlane(p); return; }
      p.treeT -= dt;
      if (p.treeT <= 0 && p.z < 160) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const L = world.tGrid.get((ty + dy) * MAP + tx + dx);
        if (L) for (const t of L) if (t.kind && !t.gone && p.z < t.h * 0.85 && Math.hypot(t.x - p.x, t.y - p.y) < t.r * 0.7 + 40) { fjDamage(p, 120); p.treeT = 0.6; addShake(5); }
      }
    }
  }
  // smoke trailing from a badly hit gunship
  if (p.hp < p.T.hp * 0.4 && (p.smokeT -= dt) <= 0) {
    p.smokeT = 0.05; PZ = p.z + 70;
    const pr = gsProps()[Math.floor(Math.random() * 4)], q = fjPoint(p, pr, [0, 0, 0]);
    addPart('smoke', q[0], q[1], rr(-10, 10), rr(-10, 10), 1.6, 14, '#3a3633', false, 18, 0.5); PZ = null;
  }
  if (flying) { player.x = p.x; player.y = p.y; player.z = p.z; player.dir = p.a; }
}
// the orbit autopilot: { bank, gam, thr, go } to fly with. A left-hand orbit round (GS.tx, GS.ty): a heading that runs
// along the circle, turned in toward it the further out it is (or out, the further in), and on the circle a bank that
// holds the turn; the height GS.H over the ground at the middle, climbing first over anything in the way ahead
function gsAutopilot(p) {
  const S = GS_SPEC, R = GS.R;
  if (!GS.has) { const L = gsLeftOf(p, R); GS.tx = L[0]; GS.ty = L[1]; GS.tz = Math.max(0, groundAt(L[0], L[1], 400)); GS.has = true; }
  const dx = p.x - GS.tx, dy = p.y - GS.ty, d = Math.hypot(dx, dy) || 1, th = Math.atan2(dy, dx);
  const want = th - Math.PI / 2 - clamp(Math.atan(2 * (d - R) / R), -1.3, 1.3);
  const err = angNorm(want - p.a);
  const on = clamp(1 - Math.abs(d - R) / (R * 0.6), 0, 1), V = Math.max(150, p.v);
  const ff = -Math.atan(V * V / (FG * R)) * on;
  const out = { bank: clamp(ff + err * 1.3, -S.bankMax, S.bankMax), gam: 0, thr: clamp(0.62 + (S.cruise - p.v) * 0.012, 0.15, 1), go: true };
  // the height: over the orbit's middle, and never lower than what lies ahead (a building, a hill) plus a margin
  let floor = 0;
  for (let t = 0.5; t <= 6; t += 0.5) {
    const x = p.x + Math.cos(p.a) * V * t, y = p.y + Math.sin(p.a) * V * t;
    if (x < 0 || y < 0 || x >= WORLD || y >= WORLD) continue;
    floor = Math.max(floor, world.hgt[Math.floor(y / T) * MAP + Math.floor(x / T)] || 0, groundAt(x, y, 4000));
  }
  const want_z = Math.max(GS.tz + GS.H, floor + 260);
  out.gam = clamp((want_z - p.z) / (V * 7), -0.09, S.gamMax * 0.85);
  if (!p.air) out.bank = 0;
  // (climbing out from the runway: wings level until clear of the ground)
  if (p.air && p.z - groundAt(p.x, p.y, p.z + 5) < 180) { out.bank = clamp(out.bank, -0.12, 0.12); out.gam = Math.max(out.gam, 0.1); }
  return out;
}
// a point R off the plane's left wing (where it circles with no target picked)
function gsLeftOf(p, R) { return [p.x + Math.sin(p.a) * R, p.y - Math.cos(p.a) * R]; }
// sets the place to circle (a click on the city map, or the tests): the autopilot goes there, the sensor looks there
function gsSetTarget(x, y) {
  GS.tx = clamp(x, 0, WORLD); GS.ty = clamp(y, 0, WORLD); GS.tz = Math.max(0, groundAt(GS.tx, GS.ty, 400)); GS.has = true; GS.ap = true;
  GS.trk = null; GS.sx = GS.wx = GS.tx; GS.sy = GS.wy = GS.ty; GS.sz = GS.wz = GS.tz; GS.spotOK = true;
  const p = player.plane, km = p ? Math.hypot(p.x - GS.tx, p.y - GS.ty) / 10000 : 0;
  toast('Orbit set ' + km.toFixed(1) + ' km away. V switches to the sensor', 3.2);
  sfxCheck();
}

// ---------- the sensor ----------
const _gsE = [0, 0, 0];
const gsEye = p => fjPoint(p, gsSensorB(), _gsE);
// from (x, y, z) along (dx, dy, dz) (a unit vector, map axes, z up) to the first thing solid: ground, a deck or a
// building. Gives [x, y, z], or the point at the far end if nothing is met.
function gsCast(x, y, z, dx, dy, dz, far) {
  far = far || 14000;
  let px = x, py = y, pz = z, s = 0;
  while (s < far) {
    const st = s < 400 ? 40 : 30, nx = x + dx * (s + st), ny = y + dy * (s + st), nz = z + dz * (s + st);
    if (fjSolid(nx, ny, nz)) {
      let lo = s, hi = s + st;
      for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (fjSolid(x + dx * m, y + dy * m, z + dz * m)) hi = m; else lo = m; }
      return [x + dx * hi, y + dy * hi, z + dz * hi];
    }
    s += st; px = nx; py = ny; pz = nz;
  }
  return [px, py, Math.max(0, groundAt(px, py, 30))];
}
// the line of sight to the spot, as an angle round (az, map angle) and up (el, below 0 looking down)
function gsAngles(p) {
  const e = gsEye(p), dx = GS.sx - e[0], dy = GS.sy - e[1], dz = GS.sz - e[2];
  GS.az = Math.atan2(dy, dx); GS.el = Math.atan2(dz, Math.hypot(dx, dy));
  GS.slant = Math.hypot(dx, dy, dz);
}
// looks along (az, el) from the sensor and makes what it meets the new spot; aim too (the default) makes it the point
// the gunner wants, which the sensor goes back to whenever it is within the ball's reach
function gsLook(p, az, el, aim) {
  const e = gsEye(p), ce = Math.cos(el);
  const q = gsCast(e[0], e[1], e[2], Math.cos(az) * ce, Math.sin(az) * ce, Math.sin(el));
  GS.sx = q[0]; GS.sy = q[1]; GS.sz = q[2]; GS.spotOK = true;
  if (aim !== false) { GS.wx = q[0]; GS.wy = q[1]; GS.wz = q[2]; }
}
// the ball's limits: it looks out of the left side and down (it cannot see through the fuselage or up at the sky)
function gsGimbal(p, az, el) {
  let rel = angNorm(az - p.a), lim = false;
  if (rel > -0.08) { rel = rel > Math.PI / 2 ? -Math.PI + 0.08 : -0.08; lim = true; }
  if (rel < -Math.PI + 0.08) { rel = -Math.PI + 0.08; lim = true; }
  if (el > -0.06) { el = -0.06; lim = true; }
  if (el < -1.5) el = -1.5;
  return [p.a + rel, el, lim];
}
// moves the crosshair: dx, dy as the mouse gives them (radians at the widest view; less the narrower it is)
function gsSlew(dx, dy) {
  const p = player.plane;
  if (!gsIn()) return;
  if (GS.trk) { GS.trk = null; toast('Track dropped', 1); }
  gsAngles(p);
  const k = GS_FOV[GS.zoom] / GS_FOV[0];
  const g = gsGimbal(p, GS.az + dx * k, GS.el - dy * k);
  gsLook(p, g[0], g[1]);
}
// the zoom: the four fields of view, by the wheel or Z
function gsZoom(d) { GS.zoom = clamp(GS.zoom + d, 0, GS_FOV.length - 1); sfxEmpty(); }
// locks onto whatever is nearest the crosshair on the screen (a car, a person, the helicopter, a plane), or lets go
function gsTrack() {
  if (GS.trk) { GS.trk = null; toast('Track dropped', 1); return; }
  const cx = view.w / 2, cy = view.h / 2, R = Math.max(60, view.h * 0.22);
  let best = null, bd = 1e9;
  const consider = o => {
    const tp = fjTgtPos(o, _gsT), q = w2s(tp[0], tp[2], tp[1]);
    if (q[2] <= 0) return;
    const d = Math.hypot(q[0] - cx, q[1] - cy);
    if (d < R && d < bd) { bd = d; best = o; }
  };
  for (const c of carsAll()) if (!c.dead && c !== player.car) consider(c);
  for (const q of pedsAll()) if (q.state !== 'down') consider(q);
  for (const h of HELIS) if (h.on) consider(h);
  for (const q of game.planes || []) if (!q.dead && q !== player.plane) consider(q);
  if (!best) { toastOnce('Nothing to track near the crosshair', 1.5); return; }
  GS.trk = best; sfxCheck(); toast('Tracking', 1);
}
const _gsT = [0, 0, 0], _gsTV = [0, 0, 0];
// every frame: the point the gunner wants (GS.wx, wy, wz: picked on the map, moved with the mouse, or a tracked
// target) is the spot, unless it is out of the ball's reach (ahead of the plane on its way to the orbit, say): then
// the sensor looks as near it as it can (the spot) and comes back to it once it can
function gsSensor(p, dt) {
  if (!GS.spotOK) gsLook(p, p.a - Math.PI / 2, -0.62);
  if (GS.trk) {
    if (!lockAliveFor(GS.trk)) { GS.trk = null; toast('Target lost', 1.2); }
    else { const tp = fjTgtPos(GS.trk, _gsT); GS.wx = tp[0]; GS.wy = tp[1]; GS.wz = tp[2] - (isHeli(GS.trk) || GS.trk instanceof Plane ? 0 : 6); }
  }
  GS.sx = GS.wx; GS.sy = GS.wy; GS.sz = GS.wz;
  gsAngles(p);
  const g = gsGimbal(p, GS.az, GS.el);
  GS.limit = g[2];
  if (g[2]) {
    // (traced again only every tenth of a second: the line changes slowly)
    if ((GS.castT = (GS.castT || 0) - dt) <= 0 || !GS.lim) { GS.castT = 0.1; gsLook(p, g[0], g[1], false); GS.lim = [GS.sx, GS.sy, GS.sz]; }
    else { GS.sx = GS.lim[0]; GS.sy = GS.lim[1]; GS.sz = GS.lim[2]; }
    gsAngles(p);
  } else GS.lim = null;
  // the arrows and WASD move the crosshair too, at a steady rate across the picture
  if (gsGunner() && game.state === 'play' && !game.fade) {
    const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (kx || ky) gsSlew(kx * dt * 0.45, ky * dt * 0.45);
  }
}

// ---------- weapons ----------
function gsSelect(i) {
  const p = player.plane;
  if (!gsIn() || !GS_W[i]) return;
  if (p.sel !== i) { p.sel = i; sfxEmpty(); }
  toastOnce(GS_W[i].name + ': ' + p.am[GS_W[i].k] + (i < 2 ? ' rounds' : ' left'), 1.2);
}
function gsNext(dir) { const p = player.plane; if (gsIn()) gsSelect((p.sel + dir + GS_W.length) % GS_W.length); }
// the aim: the velocity to give a round leaving the muzzle m (the plane moving at va) so that, falling as it flies, it
// reaches T (a target moving at tv) at the same moment. Worked out a few times over; out gets the velocity, out.t the
// time of flight
function gsSolve(m, va, T, tv, muz, out) {
  let t = Math.hypot(T[0] - m[0], T[1] - m[1], T[2] - m[2]) / muz;
  let ax = 0, ay = 0, az = 0;
  for (let k = 0; k < 5; k++) {
    ax = T[0] + tv[0] * t - va[0] * t - m[0]; ay = T[1] + tv[1] * t - va[1] * t - m[1]; az = T[2] + tv[2] * t - va[2] * t + 0.5 * FG * t * t - m[2];
    t = Math.hypot(ax, ay, az) / muz;
  }
  const L = Math.hypot(ax, ay, az) || 1;
  out[0] = va[0] + ax / L * muz; out[1] = va[1] + ay / L * muz; out[2] = va[2] + az / L * muz; out.t = t;
  return out;
}
const _gsM = [0, 0, 0], _gsV = [0, 0, 0], _gsS = [0, 0, 0], _gsVel = [0, 0, 0];
function gsVel(p, out) { const hv = p.air ? p.v * Math.cos(p.gam || 0) : p.v; out[0] = Math.cos(p.a) * hv; out[1] = Math.sin(p.a) * hv; out[2] = p.air ? p.vz : 0; return out; }
function gsCrime() { if (game.time - shotCrimeT > 1.5) { shotCrimeT = game.time; crime('shots'); } }
// a gun round (30 mm or 105 mm) on its way to the spot
function gsFire(p, W) {
  const m = fjPoint(p, gsGunB(W.k), _gsM), va = gsVel(p, _gsV), T = [GS.sx, GS.sy, GS.sz];
  const tv = GS.trk ? fjTgtVel(GS.trk, _gsTV) : [0, 0, 0];
  gsSolve(m, va, T, tv, W.muz, _gsS);
  const sp = Math.hypot(_gsS[0] - va[0], _gsS[1] - va[1], _gsS[2] - va[2]) || 1, e = W.spread * sp;
  const r = { x: m[0], y: m[1], z: m[2], vx: _gsS[0] + rr(-1, 1) * e, vy: _gsS[1] + rr(-1, 1) * e, vz: _gsS[2] + rr(-1, 1) * e, t: 0, W };
  GS.shots.push(r); GS.tof = _gsS.t;
  p.am[W.k]--; p.firing = 0.12;
  // the muzzle's flash and smoke out of the left side
  PZ = m[2]; addPart('flash', m[0], m[1], va[0], va[1], W.k === 'how' ? 0.12 : 0.06, W.k === 'how' ? 34 : 14, '', true, 0, 0);
  if (W.k === 'how') { addPart('smoke', m[0], m[1], va[0] * 0.8 + rr(-20, 20), va[1] * 0.8 + rr(-20, 20), 1.4, 22, '#bdb8ae', false, 20, 0.8); if (p === player.plane) addShake(gsGunner() ? 3.5 : 2); }
  PZ = null;
  sfxGsGun(W.k, p);
  gsCrime();
}
function gsFireGriffin(p) {
  const st = p.st.find(s => s.type === 'griffin' && s.n > 0);
  if (!st) return;
  st.n = 0; p.am.grf--;
  const A = fjAxes(p), m = fjPoint(p, [st.x, st.y, st.z], _gsM), va = gsVel(p, _gsV);
  GS.msl.push({ x: m[0], y: m[1], z: m[2], vx: va[0] - A.F[0] * 30 - A.U[0] * 35, vy: va[1] - A.F[1] * 30 - A.U[1] * 35, vz: va[2] - A.F[2] * 30 - A.U[2] * 35, t: 0, W: GS_W[2], trail: 0 });
  GS.laseT = 12; sfxRocket(m[0], m[1], true); gsCrime();
}
function gsDropSdb(p) {
  const list = p.st.filter(s => s.type === 'sdb' && s.n > 0);
  if (!list.length) return;
  list.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
  const st = list[(p.am.sdb % 2) && list.length > 1 ? 1 : 0];
  st.n = 0; p.am.sdb--;
  const A = fjAxes(p), m = fjPoint(p, [st.x, st.y, st.z], _gsM), va = gsVel(p, _gsV);
  GS.bombs.push({ x: m[0], y: m[1], z: m[2] - 2, vx: va[0] - A.U[0] * 30, vy: va[1] - A.U[1] * 30, vz: va[2] - A.U[2] * 30, t: 0, W: GS_W[3], tx: GS.sx, ty: GS.sy, tz: GS.sz });
  sfxThud(0.5, p.x, p.y); gsCrime();
}
// the trigger and the reloads, every frame
function gsWeapons(dt) {
  const p = player.plane;
  gsAudio(dt);
  if (!gsIn()) { GS.trigger = false; return; }
  gsSensor(p, dt);
  GS.laseT = Math.max(0, GS.laseT - dt); GS.hitT = Math.max(0, GS.hitT - dt); p.firing = Math.max(0, p.firing - dt);
  for (const W of GS_W) if (p.am[W.k] <= 0) {
    p.rl[W.k] += dt;
    if (p.rl[W.k] >= W.reload) { p.am[W.k] = p.max[W.k]; p.rl[W.k] = 0; for (const s of p.st) if ((W.k === 'grf' && s.type === 'griffin') || (W.k === 'sdb' && s.type === 'sdb')) s.n = 1; toast(W.name + ' reloaded', 2); sfxPickup(); }
  }
  if (game.fade || game.state !== 'play') { GS.trigger = false; return; }
  const W = GS_W[p.sel], held = GS.trigger || !!keys.Space || ctl.fire, press = pressed.has('Space') || pressed.has('KeyJ') || GS.click;
  GS.click = false;
  if ((held || press) && !p.air) { if (!p.armMsg) { toastOnce('The guns are safe on the ground. Take off first (M, then a click on the map, flies you there)', 3.5); p.armMsg = true; } return; }
  p.armMsg = false;
  // (each weapon has its own cooldown: the 105's crew reloading does not hold up the cannon or the missiles)
  for (const k in p.cd) p.cd[k] = Math.max(-dt, p.cd[k] - dt);
  if (!held && !press) return;
  if (p.am[W.k] <= 0) { if (press) toastOnce(W.name + ' empty, reloading. Stop at Lambert to rearm at once', 2.5); return; }
  if (W.k === 'gun') { while (p.cd.gun <= 0 && p.am.gun > 0) { p.cd.gun += 1 / W.rate; gsFire(p, W); } }
  else if (p.cd[W.k] <= 0) {
    p.cd[W.k] = W.gap;
    if (W.k === 'how') gsFire(p, W);
    else if (W.k === 'grf') gsFireGriffin(p);
    else gsDropSdb(p);
  }
}
// moves every round, missile and bomb in flight (called every frame)
function gsProjectiles(dt) {
  for (let i = GS.shots.length - 1; i >= 0; i--) {
    const r = GS.shots[i], x1 = r.x + r.vx * dt, y1 = r.y + r.vy * dt, z1 = r.z + r.vz * dt - 0.5 * FG * dt * dt;
    const h = fjSweep(r.x, r.y, r.z, x1, y1, z1, player.plane);
    // the 30 mm's tracer, every round; the 105's shell glows on its way down (drawn by drawGunships)
    if (r.W.k === 'gun') fjTracer(r.x, r.y, r.z, h ? r.x + (x1 - r.x) * h.f : x1, h ? r.y + (y1 - r.y) * h.f : y1, h ? r.z + (z1 - r.z) * h.f : z1);
    if (h) {
      const x = r.x + (x1 - r.x) * h.f, y = r.y + (y1 - r.y) * h.f, z = r.z + (z1 - r.z) * h.f;
      gsImpact(r.W, h, x, y, z, r.vx, r.vy);
      GS.shots[i] = GS.shots[GS.shots.length - 1]; GS.shots.pop(); continue;
    }
    r.x = x1; r.y = y1; r.z = z1; r.vz -= FG * dt; r.t += dt;
    if (r.t > 8) { GS.shots[i] = GS.shots[GS.shots.length - 1]; GS.shots.pop(); }
  }
  // the Griffins: a short drop out of the tube, then the motor lights and it steers for the laser spot (wherever the
  // sensor is looking now: it rides the laser, so you can walk it onto a moving target)
  for (let i = GS.msl.length - 1; i >= 0; i--) {
    const m = GS.msl[i], W = m.W, x0 = m.x, y0 = m.y, z0 = m.z;
    m.t += dt;
    let sp = Math.hypot(m.vx, m.vy, m.vz) || 1;
    if (m.t > 0.35) {
      const tx = GS.sx - m.x, ty = GS.sy - m.y, tz = GS.sz - m.z, tl = Math.hypot(tx, ty, tz) || 1;
      let ux = m.vx / sp, uy = m.vy / sp, uz = m.vz / sp;
      const wx = tx / tl, wy = ty / tl, wz = tz / tl, ang = Math.acos(clamp(ux * wx + uy * wy + uz * wz, -1, 1)), maxA = W.turn * dt;
      if (ang > 1e-5) { const f = Math.min(1, maxA / ang); ux += (wx - ux) * f; uy += (wy - uy) * f; uz += (wz - uz) * f; const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l; }
      sp = Math.min(W.top, sp + W.acc * dt);
      m.vx = ux * sp; m.vy = uy * sp; m.vz = uz * sp;
      if ((m.trail -= dt) <= 0) { m.trail = 0.02; PZ = m.z; addPart('smoke', m.x, m.y, rr(-5, 5), rr(-5, 5), 1.2, 4, '#e8e4de', false, 8, 1.5); PZ = null; }
    } else m.vz -= FG * dt;
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    const h = fjSweep(x0, y0, z0, m.x, m.y, m.z, player.plane);
    if (h || m.t > 12) {
      const f = h ? h.f : 1;
      GS.msl.splice(i, 1); gsImpact(W, h || { kind: 'ground' }, x0 + (m.x - x0) * f, y0 + (m.y - y0) * f, z0 + (m.z - z0) * f, m.vx, m.vy);
    }
  }
  // the SDBs: they fall away, then their wings unfold and they glide for the point the spot was on when dropped
  for (let i = GS.bombs.length - 1; i >= 0; i--) {
    const b = GS.bombs[i], x0 = b.x, y0 = b.y, z0 = b.z;
    b.t += dt;
    let sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
    if (b.t > 0.6) {
      const tx = b.tx - b.x, ty = b.ty - b.y, tz = b.tz - b.z, tl = Math.hypot(tx, ty, tz) || 1;
      let ux = b.vx / sp, uy = b.vy / sp, uz = b.vz / sp;
      const wx = tx / tl, wy = ty / tl, wz = tz / tl, ang = Math.acos(clamp(ux * wx + uy * wy + uz * wz, -1, 1)), maxA = 1.4 * dt;
      if (ang > 1e-5) { const f = Math.min(1, maxA / ang); ux += (wx - ux) * f; uy += (wy - uy) * f; uz += (wz - uz) * f; const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l; }
      // (gliding: diving gains speed, and the wings' drag holds it to a few hundred a second)
      sp = clamp(sp - FG * uz * dt - 1.2e-4 * sp * sp * dt, 420, 1300);
      b.vx = ux * sp; b.vy = uy * sp; b.vz = uz * sp;
    } else b.vz -= FG * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const h = fjSweep(x0, y0, z0, b.x, b.y, b.z, player.plane);
    if (h || b.t > 30) {
      const f = h ? h.f : 1;
      GS.bombs.splice(i, 1); gsImpact(b.W, h || { kind: 'ground' }, x0 + (b.x - x0) * f, y0 + (b.y - y0) * f, z0 + (b.z - z0) * f, b.vx, b.vy);
    }
  }
}
// what a round, missile or bomb does where it lands: a direct hit on what it struck, then its blast
function gsImpact(W, h, x, y, z, vx, vy) {
  const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp;
  if (h.kind === 'car' && h.o) hitThing(h.o, 'car', W.dmg * 0.5, ux, uy, x, y, false, FJ_GUN_HIT);
  else if (h.kind === 'ped' && h.o) hitThing(h.o, 'ped', W.dmg, ux, uy, x, y, false, null);
  else if (h.kind === 'air') hitHeli(W.dmg, x, y);
  else if (h.kind === 'plane' && h.o) hitThing(h.o, 'plane', W.dmg, ux, uy, x, y, false, null);
  if (W.k === 'gun') { fxImpact(x, y, z, 'ground'); blast(x, y, W.R, W.dmg, z, W.size); }
  else fjBlast(x, y, z, W);
  GS.hitT = 0.35; GS.lastHit = { x, y, z, k: W.k, on: h.kind }; // (where the last one landed: the tests check the aim with it)
  if (W.k === 'how' && player.plane && player.plane.type === 'gunship') BADGES.award('ghost');
}

// ---------- sounds: the four turboprops' drone, the guns ----------
const GSA = { on: false };
function gsAudioInit() {
  const ac = audio.ctx, out = audio.master, g = () => { const x = ac.createGain(); x.gain.value = 0; x.connect(out); return x; };
  // the propellers: six blades turning about seventeen times a second, a buzz of about a hundred a second with its
  // harmonics, through a low pass; the turbines' whine high over it
  GSA.droneG = g(); GSA.lp = ac.createBiquadFilter(); GSA.lp.type = 'lowpass'; GSA.lp.frequency.value = 700; GSA.lp.Q.value = 0.7; GSA.lp.connect(GSA.droneG);
  GSA.o1 = ac.createOscillator(); GSA.o1.type = 'sawtooth'; GSA.o1.frequency.value = 102; GSA.o1.connect(GSA.lp); GSA.o1.start();
  GSA.o2 = ac.createOscillator(); GSA.o2.type = 'sawtooth'; GSA.o2.frequency.value = 103.3; GSA.o2.connect(GSA.lp); GSA.o2.start(); // (two engines a little apart: the beat)
  GSA.whG = g(); GSA.wh = ac.createOscillator(); GSA.wh.type = 'triangle'; GSA.wh.frequency.value = 2400; GSA.wh.connect(GSA.whG); GSA.wh.start();
  GSA.on = true;
}
function gsAudio(dt) {
  if (!audio.ready) return;
  const p = (game.planes || []).find(q => q.type === 'gunship' && !q.dead);
  if (!GSA.on) { if (!p || p.spool < 0.01) return; gsAudioInit(); }
  const t = audio.ctx.currentTime, live = game.state === 'play';
  let k = 0;
  if (p) k = p === player.plane ? (GS.view === 'gunner' ? 0.6 : 1) : clamp(1 - Math.hypot(p.x - cam.x, p.y - cam.y) / 4000, 0, 1) * (p.spool > 0.02 ? 1 : 0);
  const sp = p ? p.spool : 0;
  GSA.o1.frequency.setTargetAtTime(70 + sp * 32, t, 0.3); GSA.o2.frequency.setTargetAtTime(70.8 + sp * 32.4, t, 0.3);
  GSA.lp.frequency.setTargetAtTime(400 + sp * 500, t, 0.3);
  GSA.droneG.gain.setTargetAtTime(live ? k * (0.02 + sp * 0.06) : 0, t, 0.15);
  GSA.wh.frequency.setTargetAtTime(1800 + sp * 1400, t, 0.3);
  GSA.whG.gain.setTargetAtTime(live ? k * sp * 0.006 : 0, t, 0.15);
}
// a gun going off: the 30 mm a sharp thump, the 105 a deep boom that shakes the airframe
function sfxGsGun(k, p) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime, v = p === player.plane ? 1 : vol3d(p.x, p.y);
  if (k === 'gun') { tone(t, 130, 60, 0.11, 0.3 * v, 'square'); noiseBurst(t, 0.09, 2200, 500, 0.22 * v); }
  else { tone(t, 75, 32, 0.55, 0.55 * v); noiseBurst(t, 0.6, 900, 120, 0.45 * v); noiseBurst(t + 0.02, 0.25, 3000, 800, 0.2 * v); }
}

// ---------- keys (from handleEdges): each one used here is taken out of `pressed`, so nothing else acts on it ----------
function gsKeys(has) {
  if (!gsIn()) return;
  const take = k => { if (has(k)) { pressed.delete(k); return true; } return false; };
  const p = player.plane;
  if (take('KeyQ')) gsNext(1);
  for (let i = 0; i < GS_W.length; i++) if (take('Digit' + (i + 1)) || take('Numpad' + (i + 1))) gsSelect(i);
  if (gsGunner()) {
    if (take('KeyK') || take('KeyL')) gsTrack();
    if (take('KeyZ')) GS.zoom = (GS.zoom + 1) % GS_FOV.length;
    if (take('KeyX')) { GS.mode = (GS.mode + 1) % GS_MODES.length; toast(GS_MODES[GS.mode] === 'TV' ? 'TV' : GS_MODES[GS.mode] === 'WHOT' ? 'Infrared, white hot' : 'Infrared, black hot', 1.2); }
  }
  if (take('KeyO')) {
    // O: the autopilot on (circling the target picked, or where you are) or off
    if (GS.ap) { GS.ap = false; toast('Autopilot off', 1.5); }
    else { if (!GS.has) { const L = gsLeftOf(p, GS.R); GS.tx = L[0]; GS.ty = L[1]; GS.tz = Math.max(0, groundAt(L[0], L[1], 400)); GS.has = true; } GS.ap = true; toast('Autopilot on: orbiting', 1.8); }
  }
}
function gsToggleView() {
  GS.view = GS.view === 'gunner' ? 'pilot' : 'gunner';
  try { localStorage.setItem(SAVE_KEY + '-gcam', GS.view); } catch (e) { /* storage unavailable */ }
  toast(GS.view === 'gunner' ? 'Sensor' : 'Pilot', 1);
  if (GS.view === 'pilot' && document.pointerLockElement && !MOUSE.on()) try { document.exitPointerLock(); } catch (e) { /* optional */ }
}

// ---------- the cameras: the gunner's sensor, or the pilot's chase camera ----------
function gsCamera(C, dt) {
  const p = player.plane;
  C.ph = p.z + 20; C.trans = 0;
  if (GS.view === 'gunner') {
    if (!GS.spotOK) gsSensor(p, 0);
    const e = gsEye(p), S = GS.slant || 2000;
    // (a little jitter in the narrowest view, from the airframe's vibration, and a jolt when the 105 fires)
    let jx = 0, jy = 0;
    if (cam.shake > 0.05) { jx = cam.sx * 0.02 * S / 1000; jy = cam.sy * 0.02 * S / 1000; }
    C.eye[0] = e[0]; C.eye[1] = e[2]; C.eye[2] = e[1];
    C.tgt[0] = GS.sx + jx; C.tgt[1] = GS.sz + jy; C.tgt[2] = GS.sy;
    C.upv = [0, 1, 0]; C.fov = GS_FOV[GS.zoom] * Math.PI / 180; C.speedFx = 0;
    // (the haze far past the spot, so the picture is clear however far it looks; the near plane out, a long lens)
    C.fogS = S + 2500; C.fogE = S + 7000; C.near = clamp(S * 0.04, 6, 120);
    C.yaw = Math.atan2(GS.sy - e[1], GS.sx - e[0]); C.orbit = 0;
    C.lodK = Math.tan(C.fov / 2) / Math.tan(30 * Math.PI / 180);
    return;
  }
  C.lodK = 1;
  // the pilot's chase camera: behind and above, following the heading and some of the bank
  const A = fjAxes(p), cm = p.T.cam;
  if (!C.drag) C.orbit *= Math.exp(-dt * 1.2);
  const yaw = p.a + C.orbit, cy = Math.cos(yaw), sy = Math.sin(yaw);
  let ex = p.x - cy * cm[0], ey = p.y - sy * cm[0], ez = p.z + cm[1] + 40;
  ez = Math.max(ez, groundAt(ex, ey, ez) + 8);
  if (cam.shake > 0.05) { ex += cam.sx * 0.35; ez += cam.sy * 0.35; }
  C.eye[0] = ex; C.eye[1] = ez; C.eye[2] = ey;
  C.tgt[0] = p.x + Math.cos(p.a) * cm[2]; C.tgt[1] = p.z + 40; C.tgt[2] = p.y + Math.sin(p.a) * cm[2];
  const wu = 0.6, ux = A.U[0] * (1 - wu), uy = A.U[1] * (1 - wu), uz = A.U[2] * (1 - wu) + wu;
  C.upv = [ux, uz, uy]; C.fov = 60 * Math.PI / 180; C.speedFx = 0;
  const up = clamp(p.z / 800, 0, 1);
  C.fogS = 700 + up * 1400; C.fogE = (GQ.soft ? 1500 : 2400) + up * (GQ.soft ? 2500 : 5500);
  C.yaw = yaw;
}
// the infrared picture: on in the sensor view unless it is on TV (the shaders' uIR, set by setCommon); and the page's
// filter over the 3D picture, which turns it grey (and black hot turned over), with more contrast
function gsIR() { GS.irOn = gsGunner() && GS_MODES[GS.mode] !== 'TV'; return GS.irOn ? 1 : 0; }
function gsFilter() {
  const m = GS_MODES[GS.mode];
  return m === 'WHOT' ? 'grayscale(1) contrast(1.35) brightness(1.05)' : m === 'BHOT' ? 'grayscale(1) invert(1) brightness(0.72) contrast(1.45)' : 'grayscale(0.92) contrast(1.22) brightness(1.04) sepia(0.08)';
}
// what the map shows while in the gunship: the circle it flies and the point in its middle (drawBigMap and the radar)
function gsMapDraw(P, s) {
  if (!gsIn() || !GS.has) return;
  const [cx, cy] = P(GS.tx, GS.ty), r = GS.R * s;
  ctx.save();
  ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.strokeStyle = GS.ap ? 'rgba(255,90,78,0.9)' : 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff5a4e'; ctx.beginPath(); ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 9, cy); ctx.moveTo(cx, cy - 9); ctx.lineTo(cx, cy + 9); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.stroke();
  ctx.restore();
}
