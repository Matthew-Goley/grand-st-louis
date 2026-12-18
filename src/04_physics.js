// ---------- vehicles ----------
const CAR_TYPES = {
  compact: { name: 'Pip', len: 38, wid: 19, mass: 950, accel: 82, vmax: 400, grip: 1, steer: 0.62, hp: 90, drive: 'fwd' },
  sedan: { name: 'Meridian', len: 44, wid: 21, mass: 1300, accel: 76, vmax: 430, grip: 0.98, steer: 0.58, hp: 110, drive: 'fwd' },
  sports: { name: 'Vireo GT', len: 44, wid: 21, mass: 1250, accel: 118, vmax: 585, grip: 1.12, steer: 0.56, hp: 90, drive: 'rwd' },
  muscle: { name: 'Thunderhead', len: 47, wid: 22, mass: 1550, accel: 112, vmax: 545, grip: 0.92, steer: 0.55, hp: 125, drive: 'rwd' },
  rally: { name: 'Kestrel RS', len: 41, wid: 20, mass: 1200, accel: 106, vmax: 525, grip: 1.08, steer: 0.6, hp: 115, drive: 'awd', offroad: true },
  pickup: { name: 'Prairie', len: 50, wid: 23, mass: 1900, accel: 72, vmax: 425, grip: 0.92, steer: 0.52, hp: 150, drive: 'rwd', offroad: true },
  van: { name: 'Boxcar', len: 54, wid: 24, mass: 2300, accel: 58, vmax: 365, grip: 0.88, steer: 0.5, hp: 170, drive: 'rwd' },
  taxi: { name: 'Meridian Cab', len: 44, wid: 21, mass: 1320, accel: 76, vmax: 440, grip: 0.98, steer: 0.58, hp: 115, drive: 'fwd' },
  police: { name: 'Patrol', len: 46, wid: 22, mass: 1500, accel: 108, vmax: 555, grip: 1.06, steer: 0.56, hp: 150, drive: 'awd', cop: true },
  // the police's pursuit cars from three stars (06p_police.js): the Interceptor, a near-black patrol car that is
  // quicker than most, and the SWAT van, heavy and tough, carrying four officers in armour
  interceptor: { name: 'Interceptor', len: 46, wid: 22, mass: 1450, accel: 130, vmax: 680, grip: 1.2, steer: 0.58, hp: 170, drive: 'awd', cop: true },
  swat: { name: 'SWAT van', len: 54, wid: 25, mass: 3000, accel: 78, vmax: 480, grip: 1.0, steer: 0.5, hp: 380, drive: 'awd', cop: true },
  riot: { name: 'Riot truck', len: 58, wid: 26, mass: 3600, accel: 74, vmax: 470, grip: 1, steer: 0.48, hp: 420, drive: 'awd', cop: true },
  suv: { name: 'Ozark', len: 47, wid: 22, mass: 1900, accel: 74, vmax: 440, grip: 0.95, steer: 0.53, hp: 145, drive: 'awd', offroad: true },
  wagon: { name: 'Lakeshore', len: 46, wid: 21, mass: 1450, accel: 74, vmax: 440, grip: 0.98, steer: 0.57, hp: 115, drive: 'fwd' },
  luxury: { name: 'Regalia', len: 49, wid: 22, mass: 1850, accel: 92, vmax: 520, grip: 1.0, steer: 0.54, hp: 135, drive: 'rwd' },
  minivan: { name: 'Homestead', len: 50, wid: 22, mass: 1950, accel: 66, vmax: 410, grip: 0.94, steer: 0.52, hp: 140, drive: 'fwd' },
  truck: { name: 'Hauler', len: 66, wid: 25, mass: 4200, accel: 52, vmax: 340, grip: 0.88, steer: 0.46, hp: 230, drive: 'rwd' },
  classic: { name: 'Duchess', len: 52, wid: 22, mass: 1700, accel: 80, vmax: 470, grip: 0.86, steer: 0.5, hp: 120, drive: 'rwd' },
  // the cheat tank (type t a n k), an M1A2 Abrams: enormously heavy and tough, on tracks (tracked: it drives by
  // tankDrive below, turning on the spot at up to turn radians a second), with a 120 mm gun (TANK_GUN in 06b_combat.js)
  tank: { name: 'M1A2 Abrams', len: 66, wid: 31, mass: 14000, accel: 140, vmax: 290, grip: 1.6, steer: 0.42, hp: 4000, drive: 'awd', offroad: true, tracked: true, turn: 1.2 },
};
// the cars in traffic, each as often as it is listed
const TRAFFIC_MIX = ['sedan', 'sedan', 'sedan', 'sedan', 'sedan', 'compact', 'compact', 'compact', 'suv', 'suv', 'suv', 'pickup', 'pickup', 'van', 'minivan', 'minivan',
  'wagon', 'wagon', 'luxury', 'truck', 'taxi', 'taxi', 'sports', 'muscle', 'rally', 'classic', 'police'];
// the cars parked in driveways and car parks (no box trucks: they do not fit a driveway)
const PARKED_MIX = ['sedan', 'sedan', 'compact', 'compact', 'suv', 'suv', 'pickup', 'van', 'minivan', 'wagon', 'luxury', 'sports', 'muscle', 'rally', 'taxi', 'classic'];
const CAR_COLORS = ['#e9e9e4', '#e9e9e4', '#1c1d20', '#1c1d20', '#9ea4aa', '#9ea4aa', '#5c636b', '#24406b', '#a3262a', '#6b1e24', '#c9b99a', '#2f4f3a', '#7fa6c9', '#e2b23b', '#d9621f', '#3d6e8f'];
const PAINTS = ['#ff6a1f', '#1f8fff', '#e8e8e2', '#1c1d20', '#c4162a', '#2fae5f', '#ffd23f', '#8a4fff'];
const POLICE_COLOR = '#1d2a44', COP_COLORS = { police: POLICE_COLOR, riot: '#262a33', interceptor: '#17181c', swat: '#23262c' }, TAXI_COLOR = '#f2c230', PLAYER_COLOR = '#ff6a1f';
// paints a type is more often seen in (any other type picks from CAR_COLORS)
const TYPE_COLORS = {
  classic: ['#8fc6c0', '#e8a0a8', '#f0e2b6', '#b8302c', '#2f4f7a', '#e9e9e4', '#1c1d20'],
  luxury: ['#1c1d20', '#1c1d20', '#2a2c30', '#9ea4aa', '#e9e9e4', '#3a2f2a', '#24406b'],
  truck: ['#e9e9e4', '#e9e9e4', '#c4162a', '#24406b', '#2f4f3a', '#e2b23b'],
  van: ['#e9e9e4', '#e9e9e4', '#e9e9e4', '#9ea4aa', '#1c1d20', '#24406b'],
};
let carSerial = 0;
// how much of each hit a car takes (Car.damage): a quarter, so cars last four times as long; their health is unchanged
const CAR_DMG = 0.25;
class Car {
  constructor(type, x, y, a, color) {
    const s = CAR_TYPES[type];
    this.id = ++carSerial; this.type = type; this.spec = s;
    this.color = color || (COP_COLORS[type] ? COP_COLORS[type] : type === 'tank' ? '#c2ab80' : type === 'taxi' ? TAXI_COLOR : pick(TYPE_COLORS[type] || CAR_COLORS));
    this.x = x; this.y = y; this.a = a; this.vx = 0; this.vy = 0; this.w = 0; this.z = 0; this.vz = 0; this.gv = 0;
    this.len = s.len; this.wid = s.wid; this.mass = s.mass;
    this.inertia = s.mass * (s.len * s.len + s.wid * s.wid) / 12;
    this.health = s.hp; this.maxHp = s.hp;
    this.steer = 0; this.inThr = 0; this.inRev = 0; this.inBrake = 0; this.inSteer = 0; this.inHand = false; this.inBoost = false;
    this.u = 0; this.slip = 0; this.boosting = false; this.braking = false;
    this.ai = null; this.player = false; this.parked = false;
    this.cop = !!s.cop; this.siren = false; this.playerHitT = -99;
    this.dead = false; this.fire = 0; this.sleep = false; this.idle = 0;
    this.rear = null; this.lastHit = -9; this.copHitT = -9; this.smokeT = 0;
  }
  get speed() { return Math.hypot(this.vx, this.vy); }
  repaint(color) { this.color = color; }
  // (every knock, crash, bullet and blast a car takes is cut to a quarter, CAR_DMG; a car's health itself is as it
  // always was. raw: a share of the car's whole health given on purpose (the nuke), not cut)
  damage(n, raw) {
    if (this.dead || !(n > 0)) return;
    if (!raw) n *= CAR_DMG;
    if (this.player) n *= 1 - 0.16 * save.armor;
    this.health -= n;
    if (this.health <= 0) { this.health = 0; if (this.fire <= 0) { this.fire = 4.5; if (this.player) toastOnce('Engine on fire. Get out!', 3); } }
  }
  physics(dt) {
    if (this.sleep) return;
    const s = this.spec, m = this.mass;
    // the road surface may be raised here (an overpass or its ramp): drive on it, or fly and fall back to it
    const gz = groundAt(this.x, this.y, this.z);
    if (this.z > gz + 3 || this.vz > 0) {
      const z0 = this.z;
      this.vz -= 600 * dt; this.z += this.vz * dt;
      // (falling into a river: a splash, and the water takes most of the speed, 02c_river.js)
      if (z0 >= RIVER.WL && this.z < RIVER.WL && this.vz < -40 && bedAt(this.x, this.y) < RIVER.WL - 2) { RIVER.splash(this.x, this.y, clamp(-this.vz / 300, 0.5, 1.8)); this.vz *= 0.25; this.vx *= 0.5; this.vy *= 0.5; this.w *= 0.5; }
      // (under the surface it sinks slowly instead of falling: the water holds it up and drags at it, and over its
      // roof it drowns, 02c_river.js)
      if (RIVER.built && this.z < RIVER.WL && bedAt(this.x, this.y) < this.z) { this.vz += 540 * dt; this.vz *= 1 - Math.min(0.9, dt * 3); RIVER.car(this, RIVER.WL - this.z, dt); }
      this.x += this.vx * dt; this.y += this.vy * dt; this.a += this.w * dt;
      this.slip = 0;
      const g2 = groundAt(this.x, this.y, this.z);
      if (this.z <= g2) { const imp = -this.vz; this.z = g2; this.vz = 0; onLand(this, imp); }
      return;
    }
    // on the ground the car follows the road surface; gv is how fast the road is lifting it. Over a crest
    // taken fast the road drops away quicker than gravity pulls the car down, and it flies for a moment.
    const rise = clamp((gz - this.z) / dt, -300, 300), fast = this.vx * this.vx + this.vy * this.vy > 280 * 280;
    if (fast && this.gv > 60 && rise < this.gv - 75) { this.vz = this.gv * 0.85; this.gv = 0; return this.physics(dt); }
    this.gv += (rise - this.gv) * 0.25;
    this.z = gz;
    // in a river: the water drags at it, and over its roof it drowns (02c_river.js)
    // (only where there is a river: a highway's cut can be as low as the water, and is dry)
    if (RIVER.built && this.z < RIVER.WL - 0.5 && bedAt(this.x, this.y) < RIVER.WL - 0.2) RIVER.car(this, RIVER.WL - this.z, dt);
    const ca = Math.cos(this.a), sa = Math.sin(this.a);
    const u = this.vx * ca + this.vy * sa, v = -this.vx * sa + this.vy * ca;
    // up on a bridge or overpass the surface is road, whatever the tile underneath is (grass, water)
    const sf = Math.abs(this.z) > 2 ? SURF[ROAD] : SURF[tileAt(this.x, this.y)];
    let gripM = sf.grip, dragS = sf.drag;
    if (s.offroad && sf.loose) { gripM = Math.min(1, gripM * 1.45); dragS *= 0.45; }
    if (s.tracked) { tankDrive(this, dt, u, v, dragS); return; }
    const P = this.player, alive = this.health > 0 && !this.dead;
    this.boosting = P && alive && this.inBoost && this.inThr > 0 && game.boost > 0.01;
    // (a load on the back makes it slower to pick up, slower at the top and looser in the corners: c.load, Story's flatbed)
    const ld = this.load || 0;
    const accel = s.accel * (P ? 1 + 0.12 * save.eng : 1) * (this.boosting ? 1.6 : 1) * (1 - 0.38 * ld);
    // (flat tyres from a spike strip: less grip, a lower top speed and a wobble, 06p_police.js; vmaxK: a police car
    // catching up out of sight may go a little past its top speed)
    const fl = this.flat ? POLICE.flat : null;
    const vmax = s.vmax * (P ? 1 + 0.07 * save.eng : 1) * (this.boosting ? 1.18 : 1) * (1 - 0.16 * ld) * (fl ? fl.vmax : 1) * (this.vmaxK || 1);
    const grip = s.grip * gripM * (P ? 1 + 0.07 * save.tire : 1) * (1 - 0.14 * ld) * (fl ? fl.grip : 1);
    if (fl && Math.abs(u) > 40) this.w += rr(-1, 1) * fl.wobble * dt * Math.min(1, Math.abs(u) / 300) * 6;
    // steering, softer at speed
    const lim = s.steer / (1 + Math.abs(u) / 210);
    const rate = 3 + 2.5 * (1 - Math.min(1, Math.abs(u) / 300));
    this.steer += clamp(this.inSteer * lim - this.steer, -rate * dt, rate * dt);
    // longitudinal forces
    let Fd = 0, brake = this.inBrake;
    const thr = alive ? this.inThr : 0;
    if (thr > 0) { if (u < -25) brake = Math.max(brake, thr); else Fd += m * accel * thr * Math.max(-0.3, 1 - (Math.max(0, u) / vmax) ** 2); }
    if (this.inRev > 0) {
      if (u > 25) brake = Math.max(brake, this.inRev);
      else if (alive) Fd -= m * accel * 0.62 * this.inRev * Math.max(-0.3, 1 - (Math.max(0, -u) / (vmax * 0.3)) ** 2);
    }
    const sgn = u > 0 ? 1 : u < 0 ? -1 : 0, cap = m * G_TIRE * grip;
    let res = m * (Math.abs(u) * (0.02 + dragS) + ((thr === 0 && this.inRev === 0) ? 22 : 0));
    if (brake > 0) res += cap * 0.92 * brake;
    if (this.inHand) res += cap * 0.38;
    const Fx = Fd - sgn * Math.min(res, Math.abs(u) * m / dt + Math.max(0, Fd * sgn));
    // lateral tyre forces (bicycle model with friction circle)
    const wb = this.len * 0.6, a = wb * 0.5, b = wb * 0.5;
    const rearShare = s.drive === 'rwd' ? 1 : s.drive === 'fwd' ? 0 : 0.5;
    const baseF = cap * 0.5, baseR = cap * 0.52, FxR = Fd * rearShare, FxF = Fd - FxR;
    let FfMax = Math.sqrt(Math.max(baseF * baseF * 0.05, baseF * baseF - FxF * FxF));
    let FrMax = Math.sqrt(Math.max(baseR * baseR * 0.05, baseR * baseR - FxR * FxR));
    if (brake > 0.3 && Math.abs(u) > 60) { FfMax *= 0.8; FrMax *= 0.8; }
    if (this.inHand) FrMax *= 0.36;
    const Cf = baseF / 0.14, Cr = baseR / 0.12 * (this.inHand ? 0.5 : 1), V0 = 40;
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
    const fvy = v + a * this.w, fLong = u * cs + fvy * sn, fLat = -u * sn + fvy * cs;
    const Ffy = clamp(-Cf * fLat / Math.max(Math.abs(fLong), V0), -FfMax, FfMax);
    const Fry = clamp(-Cr * (v - b * this.w) / Math.max(Math.abs(u), V0), -FrMax, FrMax);
    const FxB = Fx - sn * Ffy, FyB = cs * Ffy + Fry, tq = a * cs * Ffy - b * Fry;
    this.vx += (FxB * ca - FyB * sa) / m * dt;
    this.vy += (FxB * sa + FyB * ca) / m * dt;
    this.w += tq / this.inertia * dt;
    this.w *= 1 - 0.6 * dt;
    if (thr === 0 && this.inRev === 0 && Math.abs(u) < 3 && Math.abs(v) < 3 && Math.abs(this.w) < 0.05) { this.vx = 0; this.vy = 0; this.w = 0; }
    this.x += this.vx * dt; this.y += this.vy * dt; this.a += this.w * dt;
    if (this.a > Math.PI) this.a -= TAU; else if (this.a < -Math.PI) this.a += TAU;
    this.u = u;
    let sl = clamp((Math.abs(v) - 32) / 110, 0, 1);
    if (this.inHand && Math.abs(u) > 70) sl = Math.max(sl, 0.65);
    if (brake > 0.6 && Math.abs(u) > 160) sl = Math.max(sl, 0.4);
    if (P && thr > 0.8 && rearShare > 0 && u > -5 && u < 140 && accel > 75) sl = Math.max(sl, 0.4 * (1 - u / 140));
    this.slip = sl;
    this.braking = brake > 0.1;
  }
}

// ---------- the tank on its tracks ----------
// A tracked vehicle has no steering wheels: it turns by running one track faster than the other, so it can turn
// on the spot. W and S drive it forward and back (S brakes first when it is rolling forward, and W when it is
// rolling back), Space brakes, A and D turn it at up to spec.turn radians a second when it is stopped and less the
// faster it goes (backing up, the other way round, as a car does). The tracks grip hard sideways, so it does not
// slide about like a car, and they drag, so it slows quickly with the pedals up. u and v are its speed forward and
// sideways; dragS is how much the ground under it drags (grass more than road).
function tankDrive(c, dt, u, v, dragS) {
  const s = c.spec, P = c.player, alive = c.health > 0 && !c.dead;
  c.boosting = P && alive && c.inBoost && c.inThr > 0 && game.boost > 0.01;
  const up = P ? 1 + 0.08 * save.eng : 1, vmax = s.vmax * up * (c.boosting ? 1.15 : 1), acc = s.accel * up * (c.boosting ? 1.4 : 1);
  const thr = alive ? c.inThr : 0, rev = alive ? c.inRev : 0;
  let a = 0, brake = Math.max(c.inBrake, c.inHand ? 1 : 0);
  if (thr > 0) { if (u < -10) brake = Math.max(brake, thr); else a += acc * thr * Math.max(0, 1 - (Math.max(0, u) / vmax) ** 3); }
  if (rev > 0) { if (u > 10) brake = Math.max(brake, rev); else a -= acc * 0.75 * rev * Math.max(0, 1 - (Math.max(0, -u) / (vmax * 0.42)) ** 2); }
  // what slows it: the tracks' rolling drag, more with the pedals up, and the brakes (they never push it backward)
  const res = Math.abs(u) * (0.08 + dragS * 2) + (thr === 0 && rev === 0 ? 70 : 0) + brake * 420;
  let u2 = u + a * dt;
  u2 -= Math.sign(u2) * Math.min(Math.abs(u2), res * dt);
  // sideways the tracks dig in (up to a limit, so a hard knock can still shove it)
  const lat = 1400 * dt, v2 = v - clamp(v, -lat, lat);
  // turning: the turn rate it is steered toward eases in and out, as the heavy hull swings round
  const dir = 1 - 2 * clamp(-u2 / 40, 0, 1), wT = alive ? c.inSteer * s.turn / (1 + Math.abs(u2) / 260) * dir : 0;
  c.w += clamp(wT - c.w, -3.2 * dt, 3.2 * dt);
  // (a turn scrubs the tracks sideways over the ground, which holds the speed down a little)
  u2 *= 1 - Math.min(0.5, Math.abs(c.w) * 0.25) * dt;
  const ca = Math.cos(c.a), sa = Math.sin(c.a);
  c.vx = u2 * ca - v2 * sa; c.vy = u2 * sa + v2 * ca;
  if (thr === 0 && rev === 0 && wT === 0 && Math.abs(u2) < 2 && Math.abs(v2) < 2 && Math.abs(c.w) < 0.02) { c.vx = 0; c.vy = 0; c.w = 0; }
  c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;
  if (c.a > Math.PI) c.a -= TAU; else if (c.a < -Math.PI) c.a += TAU;
  c.u = u2; c.steer = 0; c.slip = 0;
  c.braking = brake > 0.1;
}
// The tank meets another car (T the tank, O the car; nx, ny points from the car toward the tank, pen is how far
// they overlap, cx, cy where they touch). Nothing a car can do moves the tank much: the car is shoved out of its
// way, picks up the tank's speed and some spin (thrown up a little when hit hard), and is hurt the harder it is
// hit. Pinned against something while the tank keeps pushing, it is crushed until it gives out. A wreck the tank
// just drives over, squashing it flat (crush, drawn by carMatrix).
function tankCar(T, O, nx, ny, pen, cx, cy) {
  if (O.dead) {
    if (Math.hypot(T.vx, T.vy) > 8 && (O.crush || 0) < 1) { O.crush = Math.min(1, (O.crush || 0) + 0.025); T._kp = (T._kp || 0) + rr(-0.004, 0.004); T._kr = (T._kr || 0) + rr(-0.006, 0.006); }
    return;
  }
  const mx = -nx, my = -ny; // (from the tank toward the car)
  O.x += mx * pen * 0.92; O.y += my * pen * 0.92; T.x -= mx * pen * 0.08; T.y -= my * pen * 0.08;
  O.sleep = false; O.idle = 0;
  const vrel = (T.vx - O.vx) * mx + (T.vy - O.vy) * my;
  if (vrel > 0) {
    const kick = vrel * 1.25, rn = (cx - O.x) * my - (cy - O.y) * mx;
    O.vx += mx * kick; O.vy += my * kick;
    O.w += clamp(rn * kick * O.mass / O.inertia * 0.6, -4, 4);
    T.vx -= mx * vrel * 0.05; T.vy -= my * vrel * 0.05;
    if (vrel > 110 && O.z <= 0.5) { O.vz = Math.max(O.vz, vrel * 0.3); O.z = 0.1; }
    onImpact(O, vrel * 1.5, T, cx, cy, true); onImpact(T, vrel * 0.25, O, cx, cy, false);
    if (T.player) { O.playerHitT = game.time; playerCrash(O, vrel, true); }
  }
  // still pushing into it after the shove: it is pinned, and the tank crushes it
  if (T.vx * mx + T.vy * my > 6) O.damage(O.maxHp * 0.9 * STEP);
}

// ---------- collisions ----------
const _o = { pen: 0, nx: 0, ny: 0 };
// deepest overlap of a circle with an axis-aligned box, kept in these accumulators
let _cb = 0, _cnx = 0, _cny = 0;
function rectPen(px, py, r, x0, y0, x1, y1) {
  const qx = clamp(px, x0, x1), qy = clamp(py, y0, y1);
  const dx = px - qx, dy = py - qy, d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  let pen, ux, uy;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); pen = r - d; ux = dx / d; uy = dy / d; }
  else {
    const l = px - x0, rt = x1 - px, tp = py - y0, bt = y1 - py, mn = Math.min(l, rt, tp, bt);
    if (mn === l) { ux = -1; uy = 0; } else if (mn === rt) { ux = 1; uy = 0; } else if (mn === tp) { ux = 0; uy = -1; } else { ux = 0; uy = 1; }
    pen = mn + r;
  }
  if (pen > _cb) { _cb = pen; _cnx = ux; _cny = uy; }
}
// Pushes a circle (a car corner, a person) out of what it overlaps: water tiles (when waterSolid), the
// buildings (boxes turned to face their street) and the walls (highway barriers, guardrails, railings),
// which are thin segments at a height. z is the height of the circle, so a car on an overpass passes over
// the guardrails of the highway below it.
let wallStamp = 0;
function circleVsTiles(px, py, r, waterSolid, out, z) {
  _cb = 0; _cnx = 0; _cny = 0; z = z || 0;
  // (the water is no wall: you walk, swim and drive into it, down its bank onto its bed, 02c_river.js)
  void waterSolid;
  const W = world, CG = W.CG, n = W.CGN, gx0 = Math.floor((px - r) / CG), gx1 = Math.floor((px + r) / CG), gy0 = Math.floor((py - r) / CG), gy1 = Math.floor((py + r) / CG);
  wallStamp++;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
    if (gx < 0 || gy < 0 || gx >= n || gy >= n) continue;
    const k = gy * n + gx, LB = W.cB[k], LW = W.cW[k];
    if (LB) for (const i of LB) {
      const b = W.buildings[i];
      // (solid all the way up to its real top, b.cTop; on its roof, b.roofZ, you walk or drive freely: bldSolidTops)
      if (b.stamp === wallStamp || z > (b.cTop || b.H) + 4 || z >= b.roofZ - 3) continue;
      b.stamp = wallStamp;
      const dx = px - b.x, dy = py - b.y, lx = dx * b.ca + dy * b.sa, ly = -dx * b.sa + dy * b.ca;
      if (Math.abs(lx) > b.hw + r || Math.abs(ly) > b.hd + r) continue;
      const before = _cb;
      rectPen(lx, ly, r, -b.hw, -b.hd, b.hw, b.hd);
      if (_cb > before) { const nx = _cnx, ny = _cny; _cnx = nx * b.ca - ny * b.sa; _cny = nx * b.sa + ny * b.ca; }
    }
    if (LW) for (const i of LW) {
      const w = W.walls[i];
      if (w.stamp === wallStamp) continue;
      w.stamp = wallStamp;
      if (w.gone || z < w[4] - 6 || z > w[4] + w[5]) continue; // (gone: taken by a nuke, 08zo_ruin.js)
      const ax = w[0], ay = w[1], ex = w[2] - ax, ey = w[3] - ay, l2 = ex * ex + ey * ey;
      const t = l2 > 0 ? clamp(((px - ax) * ex + (py - ay) * ey) / l2, 0, 1) : 0, qx = ax + ex * t, qy = ay + ey * t;
      const ddx = px - qx, ddy = py - qy, d = Math.hypot(ddx, ddy), rr2 = r + w[6];
      if (d >= rr2 || d < 1e-6) continue;
      const pen = rr2 - d;
      if (pen > _cb) { _cb = pen; _cnx = ddx / d; _cny = ddy / d; }
    }
  }
  // planes standing on the ground: the fuselage is a long box and an airliner's engines hang low enough to hit
  // (its wings and a Cessna's are high enough to pass under)
  for (const p of game.planes || []) {
    if (p.air || p === player.plane || Math.abs(z - p.z) > 50) continue;
    const jet = p.type === 'jet' || p.type === 'gunship', ftr = p.type === 'fighter', reach = jet ? 160 : ftr ? 95 : 45;
    if (Math.abs(px - p.x) > reach + r || Math.abs(py - p.y) > reach + r) continue;
    const ca = Math.cos(p.a), sa = Math.sin(p.a), dx = px - p.x, dy = py - p.y, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    const before = _cb;
    rectPen(lx, ly, r, jet ? -140 : ftr ? -84 : -42, jet ? -15 : ftr ? -9 : -5, jet ? 140 : ftr ? 86 : 28, jet ? 15 : ftr ? 9 : 5);
    if (jet) for (const sd of [-1, 1]) rectPen(lx, ly, r, -24, sd * 52 - 12, 28, sd * 52 + 12);
    if (_cb > before) { const nx = _cnx, ny = _cny; _cnx = nx * ca - ny * sa; _cny = nx * sa + ny * ca; }
  }
  fillTrainPen(px, py, r, z); // (the trains, 08z_fill.js)
  if (_cb > 0) { out.pen = _cb; out.nx = _cnx; out.ny = _cny; return true; }
  return false;
}
// Each building's real top and its roof, worked out once the 3D models exist (glSetup, or boot without them): the
// drawn model's top (a designed building's crown, D.top; a landmark's spire, b.top3) is how high it is solid
// (b.cTop, circleVsTiles) and how high planes crash into it (world.hgt), and its roof (b.roofZ: a flat roof's
// height, half way up a pitched one) is a surface you can land, walk and drive on (roofAt, used by groundAt). The
// stadium's open bowl, the Arch's legs and fountains have no roof to stand on.
function bldSolidTops() {
  const W = world;
  for (const b of W.buildings) {
    const D = b.proto && typeof BLD !== 'undefined' && BLD[b.proto];
    let top, roof;
    if (D) { const k = b.H / D.h; top = (D.top || D.h) * k; roof = (D.eave ? (D.eave + D.h) / 2 : D.h) * k; }
    else if (b.top3) { top = b.top3; roof = b.H; }
    else { top = b.H + (b.ridge || 0) + (b.spire || 0); roof = b.H + (b.ridge || 0) * 0.5; }
    b.cTop = Math.max(b.H, top);
    b.roofZ = b.kind === 'stadium' || b.kind === 'leg' || b.kind === 'fountain' || b.kind === 'reserve' || b.hollow ? 1e9 : roof;
    if (b.kind === 'reserve') continue;
    // (the height map over it, for planes and the camera: its real top)
    const r = Math.hypot(b.hw, b.hd), h = Math.round(b.cTop);
    for (let ty = Math.max(0, Math.floor((b.y - r) / T)); ty <= Math.min(MAP - 1, Math.floor((b.y + r) / T)); ty++) for (let tx = Math.max(0, Math.floor((b.x - r) / T)); tx <= Math.min(MAP - 1, Math.floor((b.x + r) / T)); tx++) {
      const dx = (tx + 0.5) * T - b.x, dy = (ty + 0.5) * T - b.y, lx = dx * b.ca + dy * b.sa, ly = -dx * b.sa + dy * b.ca;
      if (Math.abs(lx) < b.hw - 4 && Math.abs(ly) < b.hd - 4 && W.hgt[ty * MAP + tx] < h) W.hgt[ty * MAP + tx] = h;
    }
  }
}
// the highest roof under x, y that something at height z can be on (no higher than it can step up, 14), or -1e9
function roofAt(x, y, z) {
  const W = world; if (!W.cB) return -1e9;
  const CG = W.CG, n = W.CGN, gx = Math.floor(x / CG), gy = Math.floor(y / CG);
  if (gx < 0 || gy < 0 || gx >= n || gy >= n) return -1e9;
  const L = W.cB[gy * n + gx]; if (!L) return -1e9;
  let best = -1e9;
  for (const i of L) {
    const b = W.buildings[i], rz = b.roofZ;
    if (!(rz > 0) || rz > z + 14 || rz <= best) continue;
    const dx = x - b.x, dy = y - b.y, lx = dx * b.ca + dy * b.sa, ly = -dx * b.sa + dy * b.ca;
    if (Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hd) best = rz;
  }
  return best;
}
function circleVsTrees(px, py, r, out) {
  let best = 0, nx = 0, ny = 0;
  const x0 = Math.floor((px - r - 6) / T), x1 = Math.floor((px + r + 6) / T), y0 = Math.floor((py - r - 6) / T), y1 = Math.floor((py + r + 6) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) continue;
    const arr = world.tGrid.get(ty * MAP + tx);
    if (!arr) continue;
    for (const t of arr) {
      if (t.gone) continue; // (knocked down by a nuke)
      const dx = px - t.x, dy = py - t.y, rs = r + (t.tr || 5), d2 = dx * dx + dy * dy;
      if (d2 < rs * rs && d2 > 1e-6) { const d = Math.sqrt(d2), pen = rs - d; if (pen > best) { best = pen; nx = dx / d; ny = dy / d; } }
    }
  }
  if (best > 0) { out.pen = best; out.nx = nx; out.ny = ny; return true; }
  return false;
}
function impulseStatic(c, rx, ry, nx, ny, e) {
  const vpx = c.vx - c.w * ry, vpy = c.vy + c.w * rx, vn = vpx * nx + vpy * ny;
  if (vn >= 0) return 0;
  const rn = rx * ny - ry * nx, invM = 1 / c.mass, invI = 1 / c.inertia;
  const j = -(1 + e) * vn / (invM + rn * rn * invI);
  c.vx += j * nx * invM; c.vy += j * ny * invM; c.w += rn * j * invI;
  const tx = -ny, ty = nx, vt = (c.vx - c.w * ry) * tx + (c.vy + c.w * rx) * ty, rt = rx * ty - ry * tx;
  const jt = clamp(-vt / (invM + rt * rt * invI), -0.35 * j, 0.35 * j);
  c.vx += jt * tx * invM; c.vy += jt * ty * invM; c.w += rt * jt * invI;
  return -vn;
}
function carWorld(c) {
  if (c.sleep) return;
  // (a long vehicle, a bus, is covered by five circles along it instead of three, so nothing slips between them)
  const ca = Math.cos(c.a), sa = Math.sin(c.a), r = c.wid * 0.5, nk = c.len > 80 ? 2 : 1, off = c.len * 0.3 / nk * (nk > 1 ? 1.3 : 1), ground = c.z <= 3;
  let hit = 0, hx = 0, hy = 0;
  for (let it = 0; it < 2; it++) for (let k = -nk; k <= nk; k++) {
    const px = c.x + ca * off * k, py = c.y + sa * off * k;
    let got = circleVsTiles(px, py, r, ground, _o, c.z);
    if (!got && c.z < 30 && c.z > -20) got = circleVsTrees(px, py, r, _o); // (a car down in a highway tunnel passes under the trees on the ground)
    if (!got) continue;
    c.x += _o.nx * _o.pen; c.y += _o.ny * _o.pen;
    const imp = impulseStatic(c, px - _o.nx * r - c.x, py - _o.ny * r - c.y, _o.nx, _o.ny, 0.22);
    if (imp > hit) { hit = imp; hx = px - _o.nx * r; hy = py - _o.ny * r; }
  }
  if (hit > 0) onImpact(c, hit, null, hx, hy, true);
}
function carCar(c1, c2) {
  const R = (c1.len + c2.len) * 0.5 + 2, dx = c2.x - c1.x, dy = c2.y - c1.y;
  if (dx * dx + dy * dy > R * R || Math.abs(c1.z - c2.z) > 22) return;
  const a1c = Math.cos(c1.a), a1s = Math.sin(c1.a), a2c = Math.cos(c2.a), a2s = Math.sin(c2.a);
  const n1 = c1.len > 80 ? 2 : 1, n2 = c2.len > 80 ? 2 : 1, r1 = c1.wid * 0.5, r2 = c2.wid * 0.5, o1 = c1.len * 0.3 / n1 * (n1 > 1 ? 1.3 : 1), o2 = c2.len * 0.3 / n2 * (n2 > 1 ? 1.3 : 1), rs = r1 + r2;
  let best = 0, nx = 0, ny = 0, cx = 0, cy = 0;
  for (let k1 = -n1; k1 <= n1; k1++) {
    const p1x = c1.x + a1c * o1 * k1, p1y = c1.y + a1s * o1 * k1;
    for (let k2 = -n2; k2 <= n2; k2++) {
      const p2x = c2.x + a2c * o2 * k2, p2y = c2.y + a2s * o2 * k2;
      const ddx = p1x - p2x, ddy = p1y - p2y, d2 = ddx * ddx + ddy * ddy;
      if (d2 >= rs * rs) continue;
      const d = Math.sqrt(d2) || 0.001, pen = rs - d;
      if (pen > best) { best = pen; nx = ddx / d; ny = ddy / d; cx = p2x + nx * r2; cy = p2y + ny * r2; }
    }
  }
  if (!best) return;
  // (the tank shoves cars aside and drives over wrecks: tankCar)
  if (!c1.spec.tracked !== !c2.spec.tracked) { if (c1.spec.tracked) tankCar(c1, c2, nx, ny, best, cx, cy); else tankCar(c2, c1, -nx, -ny, best, cx, cy); return; }
  const im1 = c1.sleep && !c2.sleep ? 1 / (c1.mass * 1.6) : 1 / c1.mass, im2 = 1 / c2.mass, sum = im1 + im2;
  c1.x += nx * best * im1 / sum; c1.y += ny * best * im1 / sum; c2.x -= nx * best * im2 / sum; c2.y -= ny * best * im2 / sum;
  let fault = false;
  if (c1.player || c2.player) {
    const pc = c1.player ? c1 : c2, o = c1.player ? c2 : c1, ux = o.x - pc.x, uy = o.y - pc.y, ul = Math.hypot(ux, uy) || 1;
    fault = (pc.vx * ux + pc.vy * uy) / ul > -(o.vx * ux + o.vy * uy) / ul + 15;
    if (fault) o.playerHitT = game.time;
  }
  const r1x = cx - c1.x, r1y = cy - c1.y, r2x = cx - c2.x, r2y = cy - c2.y;
  const v1x = c1.vx - c1.w * r1y, v1y = c1.vy + c1.w * r1x, v2x = c2.vx - c2.w * r2y, v2y = c2.vy + c2.w * r2x;
  const vn = (v1x - v2x) * nx + (v1y - v2y) * ny;
  if (vn >= 0) return;
  const rn1 = r1x * ny - r1y * nx, rn2 = r2x * ny - r2y * nx;
  const j = -1.2 * vn / (im1 + im2 + rn1 * rn1 / c1.inertia + rn2 * rn2 / c2.inertia);
  c1.vx += j * nx * im1; c1.vy += j * ny * im1; c1.w += rn1 * j / c1.inertia;
  c2.vx -= j * nx * im2; c2.vy -= j * ny * im2; c2.w -= rn2 * j / c2.inertia;
  const imp = -vn;
  onImpact(c1, imp, c2, cx, cy, true); onImpact(c2, imp, c1, cx, cy, false);
  if (c1.player || c2.player) playerCrash(c1.player ? c2 : c1, imp, fault);
}
// pushes a walking body out of a car; returns impact speed when it gets knocked over
function carHitsBody(c, p) {
  if (c.z > 18 || Math.abs(c.z - (p.z || 0)) > 18) return 0; // (or in a tunnel under them)
  if (p.state === 'down') return 0; // (someone knocked out, lying in the road: driven over, not shoved along)
  const dx = p.x - c.x, dy = p.y - c.y;
  const reach = c.len / 2 + 18;
  if (Math.abs(dx) > reach || Math.abs(dy) > reach) return 0;
  const ca = Math.cos(c.a), sa = Math.sin(c.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
  const hl = c.len / 2 + 5, hw = c.wid / 2 + 5;
  if (Math.abs(lx) > hl || Math.abs(ly) > hw) return 0;
  const px = hl - Math.abs(lx), py = hw - Math.abs(ly);
  let nxL = 0, nyL = 0;
  if (px < py) nxL = Math.sign(lx) || 1; else nyL = Math.sign(ly) || 1;
  const nx = nxL * ca - nyL * sa, ny = nxL * sa + nyL * ca, pen = Math.min(px, py);
  p.x += nx * pen; p.y += ny * pen;
  if (circleVsTiles(p.x, p.y, 5, true, _o)) { p.x += _o.nx * _o.pen; p.y += _o.ny * _o.pen; }
  const vpx = c.vx - c.w * dy, vpy = c.vy + c.w * dx;
  const rel = (vpx - (p.vx || 0)) * nx + (vpy - (p.vy || 0)) * ny;
  if (rel > 70) { p.vx = vpx * 0.7 + nx * 60; p.vy = vpy * 0.7 + ny * 60; c.vx *= 0.97; c.vy *= 0.97; return rel; }
  return 0;
}
function onImpact(c, imp, other, x, y, fx) {
  if (c.net) return; // (another player's car, a mirror: its owner's game does its side of the crash, 09h_sync.js)
  if (c.sleep) c.sleep = false;
  c.idle = 0;
  if (imp < 25) return;
  c.touched = true;
  if (imp > 65) c.damage((imp - 65) * 0.11 * (c.player && other && other.cop ? 0.5 : 1));
  if (c.ai && c.ai.crash && imp > 110) c.ai.crash(imp);
  if (fx && imp > 85 && game.time - c.lastHit > 0.12) {
    c.lastHit = game.time;
    const n = Math.min(14, Math.floor(imp / 22));
    for (let k = 0; k < n; k++) addPart('spark', x, y, rr(-1, 1) * imp * 0.9, rr(-1, 1) * imp * 0.9, rr(0.15, 0.35), 1, k % 2 ? '#ffd27a' : '#fff4d0', true);
    sfxCrash(clamp(imp / 420, 0.1, 1), x, y);
    if (c.player || (other && other.player)) addShake(clamp(imp / 45, 2, 12));
  }
}
function physicsStep(dt) {
  // (a car can leave the list part way through, one towed away or wrecked by a train: the list is copied first)
  const cars = game.cars.slice(), n = cars.length;
  for (let k = 0; k < n; k++) cars[k].physics(dt);
  for (let k = 0; k < n; k++) carWorld(cars[k]);
  for (let a = 0; a < n; a++) {
    const c1 = cars[a];
    for (let b = a + 1; b < n; b++) { const c2 = cars[b]; if (c1.sleep && c2.sleep) continue; carCar(c1, c2); }
  }
  const foot = !player.car && !player.plane && player.z < 20 && game.state !== 'title';
  for (let k = 0; k < n; k++) {
    const c = cars[k];
    for (const p of game.peds) { const hit = carHitsBody(c, p); if (hit) p.knock(c, hit); }
    if (foot && !(c === player.bailCar && game.time - player.bailT < 1.2)) { const hit = carHitsBody(c, player); if (hit > 90) { if (player.fling) flingHit(hit); else knockPlayer(c, hit); } }
  }
  // (online: our cars against other players' cars and people, and theirs against us: 09h_sync.js)
  if (SYNC.carArr.length || SYNC.pedArr.length) SYNC.collide(cars, foot);
}
