// ---------- wanted level: crimes and callouts ----------
const CRIMES = {
  hitrun: { label: 'Hit and run', add: 0.55 },
  carjack: { label: 'Carjacking', add: 0.6 },
  copcar: { label: 'Stealing a police car', add: 1, min: 2 },
  rampolice: { label: 'Ramming the police', add: 0.6, min: 1 },
  wreck: { label: 'Vehicle destroyed', add: 0.8 },
  copwreck: { label: 'Police car destroyed', add: 1, min: 3 },
  shots: { label: 'Shots fired', add: 0.3 },
  assault: { label: 'Assault', add: 0.7 },
  shootcop: { label: 'Shooting at police', add: 0.35, min: 2 },
  heli: { label: 'Helicopter shot down', add: 1, min: 5 },
  getaway: { label: 'Getaway driver', add: 0, min: 3.3 },
  reckless: { label: 'Reckless driving', add: 0.08, quiet: true },
  holdup: { label: 'Armed robbery', add: 0.45 },
};
// The more stars you already have, the less each crime adds, so five stars takes a long build-up.
// Read it by star level: at 0 stars a crime counts in full, at 3 stars a fifth, at 4 stars an eighth.
// The `min` values above still apply in full (stealing a cop car is always at least two stars).
// On top of that, the fourth and fifth stars only come once the police have sent WAVES_TO_CLIMB units
// after you at the star level you are on (addHeat), so three, four and five stars are each a real fight.
const HEAT_GAIN = [1, 0.7, 0.5, 0.2, 0.12, 0.12];
const WAVES_TO_CLIMB = [0, 0, 0, 5, 9];
function copSeesPlayer() {
  for (const c of game.cars) {
    if (!c.cop || c.dead || c.player) continue;
    const dx = c.x - PP.x, dy = c.y - PP.y;
    if (dx * dx + dy * dy > 520 * 520) continue;
    if (lineOfSight(c.x, c.y, PP.x, PP.y, false)) return true;
  }
  return heli.on && !heli.leave && Math.hypot(heli.sx - PP.x, heli.sy - PP.y) < 160;
}
function crime(key) {
  const C = CRIMES[key];
  if (!C || game.state !== 'play' || game.fade || SYNC.remote) return; // (not for what another player did, online)
  pedWitness(key); // someone nearby may phone it in (05c_people.js)
  const seen = copSeesPlayer();
  addHeat(C.add * HEAT_GAIN[heatLevel()], Math.max(C.min || 0, seen ? 1 : 0));
  if (seen) game.lastSeen = game.time;
  // a bigger crime's callout is not wiped by a lesser one until it has been on screen for a second
  const rank = (C.min || 0) + C.add, cur = game.crime;
  if (!C.quiet && (!cur || rank >= cur.rank || cur.t < 1.6)) game.crime = { label: C.label, t: 2.6, rank };
}

// ---------- elimination bounty ----------
// Every person the player knocks down, and every vehicle with someone in it that they destroy
// (helicopter included), pays BOUNTY and floats a "+$20" above the spot.
const BOUNTY = 20;
const cashPops = [];
function bounty(x, y) {
  if (game.state !== 'play' || game.fade || SYNC.remote) return;
  save.cash += BOUNTY;
  cashPops.push({ x, y, t: 1.2 });
  if (cashPops.length > 16) cashPops.shift();
}

// ---------- weapons ----------
// One row per weapon, in the order of the number keys 1 to 9 (fists are 1). The basics:
//   rate shots a second, dmg per bullet, spread aim wobble in radians, range in px, pellets per shot,
//   pickup rounds from a crate or a store pack, max rounds carried, snd shot sound (07_audio.js),
//   price to buy in the gun store (0 = not sold), ammoPrice for one pack, free = always owned with endless ammo,
//   endless = endless ammo once owned (the Golden Gun, unlocked by typing g u n).
//   melee  a punch: no bullet, tracer, flash or gunfire; people take a few to go down (PED_HP)
// Abilities, which shoot() and fireOnce() read:
//   pierce  the bullet goes through every person and car in its path
//   kick    shoves what it hits (cars by their weight)
//   chain   the bolt jumps on to this many more targets nearby; stall slows the cars it hits
//   blast   fires a grenade that explodes with this radius instead of a bullet
//   spin    the rate it starts at; it winds up to `rate` while the trigger is held
// Looks: glyph (HUD icon), len and gw (gun length and thickness in the player's hand), col (gun colour),
//   tc tw tt (tracer colour, width, seconds on screen), flash (muzzle flash size), shake (camera kick).
// stats are the Power, Speed and Reach bars in the store, out of 5.
const WEAPONS = [
  { name: 'Fists', rate: 2.6, dmg: 4, spread: 0, range: 20, pellets: 1, snd: 8, free: true, melee: true,
    glyph: 'fist', len: 0, stats: [1, 2, 1], desc: 'Always on hand' },
  { name: 'Pistol', rate: 3.4, dmg: 24, spread: 0.035, range: 440, pellets: 1, snd: 0, free: true,
    glyph: 'pistol', len: 9, stats: [1, 2, 3], desc: 'Never runs dry' },
  { name: 'SMG', rate: 16, dmg: 9, spread: 0.075, range: 400, pellets: 1, pickup: 180, max: 720, snd: 1, price: 350, ammoPrice: 120,
    glyph: 'smg', len: 11, stats: [1, 4, 2], desc: 'Sprays fast, hits light' },
  { name: 'Shotgun', rate: 1.15, dmg: 13, spread: 0.28, range: 270, pellets: 7, pickup: 16, max: 64, snd: 2, price: 500, ammoPrice: 90,
    glyph: 'shotgun', len: 14, stats: [3, 1, 1], flash: 14, shake: 3, desc: 'Seven pellets a blast, best up close' },
  { name: 'Hand Cannon', rate: 1.6, dmg: 70, spread: 0.02, range: 470, pellets: 1, pickup: 24, max: 96, snd: 3, price: 650, ammoPrice: 100,
    glyph: 'cannon', len: 11, gw: 2.8, kick: 260, stats: [4, 1, 3], flash: 13, shake: 2.5, desc: 'Big slugs that shove cars sideways' },
  { name: 'Zapper', rate: 2, dmg: 26, spread: 0, range: 320, pellets: 1, pickup: 30, max: 120, snd: 4, price: 1200, ammoPrice: 150,
    glyph: 'zapper', len: 12, col: '#3a5f8a', chain: 4, stall: true, tc: '#9fe8ff', tw: 2.4, tt: 0.16, flash: 8, noCase: true,
    stats: [2, 2, 2], desc: 'Lightning that jumps to four more targets and stalls engines' },
  { name: 'Minigun', rate: 30, spin: 7, dmg: 7, spread: 0.11, range: 380, pellets: 1, pickup: 300, max: 1200, snd: 1, price: 1600, ammoPrice: 200,
    glyph: 'minigun', len: 15, gw: 3.4, shake: 1.2, flash: 10, stats: [2, 5, 2], desc: 'Winds up while you hold the trigger, then shreds' },
  { name: 'Boom Tube', rate: 0.85, dmg: 130, blast: 95, spread: 0.02, range: 420, pellets: 1, pickup: 8, max: 32, snd: 5, price: 2000, ammoPrice: 250,
    glyph: 'launcher', len: 13, gw: 3.6, col: '#4f5a2e', flash: 12, shake: 2, noCase: true, stats: [5, 1, 3], desc: 'Lobs a grenade that blows up everything nearby' },
  { name: 'Rail Gun', rate: 0.7, dmg: 220, pierce: true, spread: 0.004, range: 900, pellets: 1, pickup: 6, max: 30, snd: 6, price: 2800, ammoPrice: 300,
    glyph: 'rail', len: 16, col: '#2c3d52', tc: '#8fe9ff', tw: 4, tt: 0.3, flash: 14, shake: 4, noCase: true,
    stats: [5, 1, 5], desc: 'One beam straight through every car and person in a line' },
  { name: 'Golden Gun', rate: 60, dmg: 1e9, pierce: true, spread: 0.02, range: 650, pellets: 1, snd: 7, endless: true, cheat: true,
    glyph: 'golden', len: 10, col: '#ffd23f', tc: '#ffd23f', tw: 2.2, flash: 9, stats: [5, 5, 5], desc: 'A cheat: type g u n' },
];
// the tank's 120 mm gun: fires whenever you shoot from inside the tank, whatever gun you hold, and never runs out.
// Its shell flies straight from the muzzle along the gun at speed (units a second) until it hits something or
// reaches range, then bursts (blast: its reach). tankFire and tankShell below.
const TANK_GUN = { name: '120 mm gun', rate: 0.9, dmg: 320, blast: 140, spread: 0.004, range: 1600, speed: 1700, pellets: 1, snd: 9, free: true,
  glyph: 'tank', flash: 30, shake: 12, noCase: true };
const inTank = () => !!(player.car && player.car.type === 'tank');
const tracers = [];
let lastPing = 0, shotCrimeT = -9, copShotT = -9, lastShotSnd = -9;
// (online, the Golden Gun is never yours, even when Sandbox's save, which online plays on, has it)
const hasGun = i => !!WEAPONS[i] && !(WEAPONS[i].cheat && NET.on) && (WEAPONS[i].free || (save.guns & (1 << i)) !== 0);
const ammoOf = i => WEAPONS[i].free || WEAPONS[i].endless ? Infinity : (save.ammo[i] || 0);
function cycleWeapon(dir, quiet) {
  const n = WEAPONS.length;
  for (let k = 1; k <= n; k++) {
    const i = (player.weapon + dir * k + n * 10) % n;
    if (!hasGun(i) || ammoOf(i) <= 0) continue;
    if (i !== player.weapon) { player.weapon = i; toast(WEAPONS[i].name, 1.1); sfxEmpty(); }
    else if (!quiet) toastOnce('Only your fists and the pistol so far. Crates and the gun store have more', 3);
    return;
  }
}
function selectWeapon(i) {
  if (!WEAPONS[i]) return;
  if (!hasGun(i)) { toastOnce('You do not have the ' + WEAPONS[i].name + ' yet. Try the gun store', 2); return; }
  if (ammoOf(i) <= 0) { toastOnce('The ' + WEAPONS[i].name + ' is out of ammo', 2); return; }
  if (i !== player.weapon) { player.weapon = i; toast(WEAPONS[i].name, 1.1); sfxEmpty(); }
}
// ---------- lock-on targeting ----------
// The nearest person, vehicle (a plane too) or helicopter that is in range and in sight carries a red dot.
// Targets close by count in every direction; further away they must be in view. The helicopter, and a plane
// up in the air, count anywhere in range.
// K and L step through the other targets and J fires at the one with the dot. Parked or empty cars
// rank behind people and moving traffic, otherwise the dot would sit on a kerbside car most of the time.
// lookT: after K or L picks a target the camera turns to face it, for a second or until the next shot
const lock = { t: null, manual: false, badT: 0, scanT: 0, list: [], lookT: 0 };
const shooterPos = () => player.car ? [player.car.x, player.car.y] : [player.x, player.y];
// (from the fighter jet the lock reaches much further, and picks what its nose points at: 06d_fighter.js)
const lockRange = () => fjIn() ? FJ_SPEC.lockR : inTank() ? 1000 : WEAPONS[player.weapon].range + 40; // (in the tank, its gun's reach)
// where a target is on the map; the helicopter is up in the air right above this point
function lockPos(o) { return [o.x, o.y]; }
function lockScore(o, ox, oy) {
  if (o.iobj) return INT.score(o, ox, oy); // (a thing in the apartment, 08df_apartment.js)
  if (fjIn()) return fjLockScore(o);
  const [x, y] = lockPos(o);
  // (empty cars come last; online, so do the other players: K and L still reach them, the dot just does not jump to them)
  return Math.hypot(x - ox, y - oy) + (o instanceof Car && !o.ai && !o.siren && !(o.net && (o.net.f & (CF.tr | CF.drv))) ? 260 : 0) + (SYNC.isRp(o) ? 240 : 0);
}
// a plane flying high enough that shots at it go up over the streets, like shots at the helicopter
const planeUp = o => o instanceof Plane && o.z > 30;
function lockAlive(o) {
  if (o.iobj) return INT.on && o.room === INT.room && !o.broken;
  if (o === heli) return heli.on;
  if (o instanceof Plane) return !o.dead && o !== player.plane && (game.planes || []).includes(o);
  if (o instanceof Ped) return o.state !== 'down' && SYNC.alive(o);
  if (o instanceof Car) return !o.dead && o !== player.car && o.z < 60 && SYNC.alive(o);
  return SYNC.alive(o); // (online: another player on foot)
}
function lockReach(o, ox, oy, range) {
  if (o.iobj) return INT.reach(o, ox, oy, Math.max(range, 60));
  if (fjIn()) return fjLockReach(o, range);
  const [x, y] = lockPos(o), d = Math.hypot(x - ox, y - oy);
  if (d < 8 || d > range) return false;
  if (o === heli || planeUp(o)) return true;
  if (d > 300 && !onScreen(x, y, -6)) return false;
  return lineOfSight(ox, oy, x, y, false);
}
function lockCandidates(ox, oy, range) {
  INT.check();
  if (INT.on) return INT.lockCandidates(ox, oy, range); // (indoors: only the rooms' things)
  const out = [];
  for (const p of pedsAll()) if (p.state !== 'down' && lockReach(p, ox, oy, range)) out.push(p);
  for (const c of carsAll()) if (!c.dead && c !== player.car && c.z < 60 && lockReach(c, ox, oy, range)) out.push(c);
  if (NET.on) for (const o of SYNC.figures()) if (o.state !== 'down' && lockReach(o, ox, oy, range)) out.push(o); // (other players on foot)
  if (heli.on && lockReach(heli, ox, oy, range)) out.push(heli);
  for (const p of game.planes || []) if (!p.dead && p !== player.plane && lockReach(p, ox, oy, range)) out.push(p);
  const sc = new Map(out.map(o => [o, lockScore(o, ox, oy)]));
  return out.sort((a, b) => sc.get(a) - sc.get(b));
}
function updateLock(dt) {
  if (game.fade || game.state !== 'play') { lock.t = null; lock.manual = false; return; }
  // with mouse aiming the dot is on whatever is under the crosshair (MOUSE.pick in 10_main.js), nothing else
  if (MOUSE.active() && !fjIn()) { lock.t = MOUSE.pick(); lock.manual = !!lock.t; lock.badT = 0; return; }
  const [ox, oy] = shooterPos(), range = lockRange();
  if (lock.t) {
    if (!lockAlive(lock.t)) { lock.t = null; lock.manual = false; }
    else if (!lockReach(lock.t, ox, oy, range)) {
      // a target picked by hand survives a moment out of sight; an automatic one lets go quickly
      lock.badT += dt;
      if (lock.badT > (lock.manual ? 0.7 : 0.15)) { lock.t = null; lock.manual = false; }
    } else lock.badT = 0;
  }
  lock.scanT -= dt;
  if (lock.scanT > 0) return;
  lock.scanT = 0.2;
  lock.list = lockCandidates(ox, oy, range);
  if (lock.manual && lock.t) return;
  const best = lock.list[0] || null;
  if (!lock.t) { lock.t = best; lock.badT = 0; return; }
  // stay put unless something is clearly closer, so the dot does not flicker between two targets
  if (best && best !== lock.t && lockScore(best, ox, oy) < lockScore(lock.t, ox, oy) - 40) lock.t = best;
}
function cycleTarget(dir) {
  const [ox, oy] = shooterPos();
  lock.list = lockCandidates(ox, oy, lockRange()); lock.scanT = 0.2;
  const L = lock.list;
  if (!L.length) { lock.t = null; lock.manual = false; toastOnce('No targets in range', 1.5); return; }
  let k = L.indexOf(lock.t);
  k = k < 0 ? (dir > 0 ? 0 : L.length - 1) : (k + dir + L.length) % L.length;
  lock.t = L[k]; lock.manual = true; lock.badT = 0; lock.lookT = 1;
  sfxLock();
}
// how far a shot goes before a wall or building stops it. With z0 (its height where it starts) and k (how much it
// rises per unit along), only what stands at its height stops it: it passes over a building lower than it is there
// (world.hgt) or a wall under it, and it stops where it would go into the ground or a deck (shooting up a ramp, out
// of a cut, at the underside of a deck). Without z0, flat, as walls always were.
function rayWall(x0, y0, dx, dy, maxD, z0, k) {
  let tx = Math.floor(x0 / T), ty = Math.floor(y0 / T);
  const tall = z0 !== undefined;
  // (a solid tile stops it unless it passes over: a building's height where there is one, else 30 for a wall)
  const stops = (i, j, t) => { if (tile(i, j) !== SOLID) return false; if (!tall) return true; const h = world.hgt[j * MAP + i] || 30; return z0 + k * t < h + 1; };
  const under = t => { if (!tall) return false; const h = z0 + k * t, x = x0 + dx * t, y = y0 + dy * t; return h < groundAt(x, y, h + 2) - 1; };
  if (stops(tx, ty, 0)) return 0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ax = Math.abs(dx), ay = Math.abs(dy);
  const tdx = ax > 1e-9 ? T / ax : 1e9, tdy = ay > 1e-9 ? T / ay : 1e9;
  let tmx = ax > 1e-9 ? (sx > 0 ? (tx + 1) * T - x0 : x0 - tx * T) / ax : 1e9;
  let tmy = ay > 1e-9 ? (sy > 0 ? (ty + 1) * T - y0 : y0 - ty * T) / ay : 1e9;
  for (let n = 0; n < 80; n++) {
    let t;
    if (tmx < tmy) { t = tmx; tmx += tdx; tx += sx; } else { t = tmy; tmy += tdy; ty += sy; }
    if (t > maxD) return under(maxD) ? Math.max(0, t - Math.max(tdx, tdy) * 0.5) : maxD;
    if (stops(tx, ty, t) || under(t)) return t;
  }
  return maxD;
}
function rayOBB(x0, y0, dx, dy, c) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), rx = x0 - c.x, ry = y0 - c.y;
  const o = [rx * ca + ry * sa, -rx * sa + ry * ca], u = [dx * ca + dy * sa, -dx * sa + dy * ca], h = [c.len / 2, c.wid / 2];
  let t0 = -Infinity, t1 = Infinity;
  for (let k = 0; k < 2; k++) {
    if (Math.abs(u[k]) < 1e-9) { if (o[k] < -h[k] || o[k] > h[k]) return -1; continue; }
    let a = (-h[k] - o[k]) / u[k], b = (h[k] - o[k]) / u[k];
    if (a > b) { const s = a; a = b; b = s; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
  }
  if (t1 < Math.max(t0, 0)) return -1;
  return t0 >= 0 ? t0 : 0;
}
function rayCircle(x0, y0, dx, dy, cx, cy, r) {
  const fx = x0 - cx, fy = y0 - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r, disc = b * b - c;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc), t = -b - s;
  if (t >= 0) return t;
  return -b + s >= 0 ? 0 : -1;
}
// one bullet: instant ray against walls, cars, people, the player and the helicopter.
// w is the player's gun (cops leave it out); its abilities are described above WEAPONS.
// where the player's shot starts: from the plane in the air it clears the walls below and starts up high
const shotFrom = { air: false, z: 0 };
// ---------- shots in 3D ----------
// The map is flat, but people, cars and the player stand at heights (decks, roofs, cuts, tunnels, a plane), so every
// shot has a height: it starts at the shooter's own (feet or seat plus the gun's height, shotZ) and flies level, or
// sloping straight at what it is aimed at (shotSlope), and only what it passes at that height stops it (shotPasses),
// with a margin that grows a little with distance. SHOT holds the shot being worked out: its starting height z and
// its rise per unit along k. Tracers, sparks and the muzzle flash use the same heights.
const SHOT = { z: 11, k: 0 };
const bodyZ = o => (o && typeof o.z === 'number' && isFinite(o.z) ? o.z : 0);
// the height a shot aimed at o goes for: the middle of a person, a car, a plane, the helicopter
function aimZ(o) {
  if (!o) return 11;
  if (o === heli) return heli.alt || 300;
  if (o === player) return (player.car ? player.car.z + 8 : player.plane ? player.plane.z + 14 : bodyZ(player) + 11);
  if (o instanceof Car) return o.z + 8;
  if (typeof Plane !== 'undefined' && o instanceof Plane) return o.z + 14;
  return bodyZ(o) + 11;
}
// the slope that brings a shot from height z0 to height tz, d along
const shotSlope = (z0, tz, d) => d > 1 ? clamp((tz - z0) / d, -3, 3) : 0;
function shotPasses(o, kind, t) {
  const h = SHOT.z + SHOT.k * t, lo = bodyZ(o), m = 3 + t * 0.03;
  const top = kind === 'car' ? (C3[o.type] ? C3[o.type][1] : 16) + (o.spec && o.spec.tracked ? 12 : 0) : kind === 'plane' ? 34 : 19;
  return h > lo - m && h < lo + top + m;
}
// z0: the shot's height where it starts (from shotZ; 11, the street's gun height, if left out), k: how much it rises
// per unit along (0, level, if left out)
function shoot(x0, y0, ang, dmg, range, cop, ignore, upward, w, z0, k) {
  const dx = Math.cos(ang), dy = Math.sin(ang), pierce = !!(w && w.pierce);
  SHOT.z = z0 !== undefined ? z0 : 11; SHOT.k = k || 0;
  // a shot aimed up at the helicopter passes over walls, cars and people on the street
  const wall = upward || (!cop && shotFrom.air) ? range : rayWall(x0, y0, dx, dy, range, SHOT.z, SHOT.k), hits = [];
  if (!upward) {
    for (const c of carsAll()) {
      if (c === ignore || Math.abs(c.x - x0) > wall + 40 || Math.abs(c.y - y0) > wall + 40) continue;
      const t = rayOBB(x0, y0, dx, dy, c);
      if (t >= 0 && t < wall && shotPasses(c, 'car', t)) hits.push({ t, o: c, kind: 'car' });
    }
    // (online: other players on foot; the police after you never shoot at them)
    if (!cop && NET.on) for (const o of SYNC.figures()) {
      if (o.state === 'down') continue;
      const t = rayCircle(x0, y0, dx, dy, o.x, o.y, 8);
      if (t >= 0 && t < wall && shotPasses(o, 'rp', t)) hits.push({ t, o, kind: 'rp' });
    }
    for (const p of pedsAll()) {
      if (p.state === 'down' || Math.abs(p.x - x0) > wall + 10 || Math.abs(p.y - y0) > wall + 10) continue;
      const t = rayCircle(x0, y0, dx, dy, p.x, p.y, 7);
      if (t >= 0 && t < wall && shotPasses(p, 'ped', t)) hits.push({ t, o: p, kind: 'ped' });
    }
  }
  if (cop && !player.car && !player.plane && player.down <= 0) {
    const t = rayCircle(x0, y0, dx, dy, player.x, player.y, 8);
    if (t >= 0 && t < wall && shotPasses(player, 'me', t)) hits.push({ t, o: player, kind: 'me' });
  }
  if (!cop && heli.on && upward) {
    const t = rayCircle(x0, y0, dx, dy, heli.x, heli.y, 34);
    if (t >= 0 && t < range) hits.push({ t, o: heli, kind: 'air' });
  }
  // the planes: one up in the air takes the shots aimed up at it, one on the ground the ones along the ground
  if (!cop) for (const p of game.planes || []) {
    if (p.dead || p === player.plane || planeUp(p) !== !!upward) continue;
    const t = rayCircle(x0, y0, dx, dy, p.x, p.y, upward ? 30 : 22);
    if (t >= 0 && t < (upward ? range : wall) && (upward || shotPasses(p, 'plane', t))) hits.push({ t, o: p, kind: 'plane' });
  }
  hits.sort((a, b) => a.t - b.t);
  // a normal bullet stops at the first thing it meets; a piercing one carries on to the wall
  const struck = pierce ? hits : hits.slice(0, 1);
  const end = struck.length ? Math.max(pierce ? wall : 0, struck[struck.length - 1].t) : wall;
  const ex = x0 + dx * end, ey = y0 + dy * end, zAt = t => SHOT.z + SHOT.k * t;
  const tr = addTracer(x0, y0, ex, ey, cop, w);
  if (tr) { tr.z0 = SHOT.z; tr.z1 = zAt(end); }
  if (tr && upward) tr.z1 = planeUp(lock.t) ? lock.t.z + 8 : heli.alt;
  if (tr) SYNC.shot(x0, y0, ex, ey, tr.z0, tr.z1, w ? WEAPONS.indexOf(w) : -1, cop); // (online: the others see the shot)
  // (each hit's sparks at the height the shot met it)
  for (const h of struck) { PZ = zAt(h.t); hitThing(h.o, h.kind, dmg, dx, dy, x0 + dx * h.t, y0 + dy * h.t, cop, w); PZ = null; }
  if (!struck.length && end < range - 1) {
    PZ = zAt(end);
    addPart('smoke', ex, ey, rr(-20, 20), rr(-20, 20), 0.35, 2.5, '#d8cfbd', false, 12, 3);
    addPart('spark', ex, ey, rr(-80, 80), rr(-80, 80), 0.12, 1, '#fff2c8', true);
    PZ = null;
  }
  if (w && w.chain && struck.length) { const h = struck[0]; chainZap(h.o, x0 + dx * h.t, y0 + dy * h.t, dmg, w); }
  for (const p of game.peds) if (p.state !== 'down' && p.state !== 'flee' && Math.abs(p.x - ex) < 220 && Math.abs(p.y - ey) < 220) p.scare(ex, ey, rr(2, 3.5));
}
function addTracer(x0, y0, x1, y1, cop, w, zap) {
  if (tracers.length >= 80) return null;
  // z0 and z1 are the heights of the two ends in the 3D view: gun height to about chest height
  // (from the shot being worked out, SHOT: its height at each end)
  const life = (w && w.tt) || 0.07, r = { x0, y0, x1, y1, z0: SHOT.z, z1: SHOT.z + SHOT.k * Math.hypot(x1 - x0, y1 - y0), t: life, max: life, cop, col: w && w.tc, wid: w && w.tw };
  if (zap) { // a jagged bolt: a few points knocked sideways off the straight line
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    r.pts = [x0, y0];
    for (let k = 1; k < 6; k++) { const f = k / 6, j = rr(-9, 9); r.pts.push(x0 + (x1 - x0) * f + nx * j, y0 + (y1 - y0) * f + ny * j); }
    r.pts.push(x1, y1);
  }
  tracers.push(r);
  return r;
}
// what happens to one thing a bullet, bolt or blast reaches; dx, dy is the direction it was travelling
function hitThing(o, kind, dmg, dx, dy, ex, ey, cop, w) {
  // online: another player, or something of someone else's that cannot be taken over (their car while they drive it,
  // their police): its owner is told and does it (09h_sync.js); a thing of the host's city becomes ours first
  if (kind === 'rp' || ((kind === 'car' || kind === 'ped') && o.net && !SYNC.claim(o, 'hit')) || (kind === 'plane' && o.net)) {
    if (!cop) SYNC.hit(o, kind, dmg, dx, dy, w);
    addPart('spark', ex, ey, -dx * 120 + rr(-60, 60), -dy * 120 + rr(-60, 60), 0.15, 1, '#ffe7a8', true);
    if (game.time - lastPing > 0.05) { lastPing = game.time; sfxPing(ex, ey); }
    return;
  }
  if (kind === 'car') {
    o.damage(dmg);
    addPart('spark', ex, ey, -dx * 120 + rr(-60, 60), -dy * 120 + rr(-60, 60), 0.15, 1, w && w.stall ? '#bff3ff' : '#ffe7a8', true);
    if (game.time - lastPing > 0.05) { lastPing = game.time; sfxPing(ex, ey); }
    if (cop) return;
    o.playerHitT = game.time;
    if (o.cop && !o.dead) {
      if (game.time - copShotT > 0.6) { copShotT = game.time; crime('shootcop'); }
      if (o.ai && !(o.ai instanceof PoliceAI)) o.ai = new PoliceAI(o);
    } else if (o.ai instanceof TrafficAI) o.ai.cruise = Math.min(260, o.ai.cruise * 1.2);
    if (w && w.kick) { const k = w.kick * 1300 / o.mass; o.vx += dx * k; o.vy += dy * k; o.w += rr(-1.5, 1.5) * k / 260; o.sleep = false; }
    if (w && w.stall) { o.vx *= 0.3; o.vy *= 0.3; o.w *= 0.3; }
    // a hit bigger than the whole car blows it up on the spot instead of setting it alight
    if (dmg * CAR_DMG >= o.maxHp && !o.dead) explode(o);
  } else if (kind === 'ped') {
    if (w && w.melee && !cop) {
      // a punch: people take a few before they go down
      o.hp = (o.hp === undefined ? PED_HP : o.hp) - dmg;
      if (o.hp > 0) { o.vx = dx * 90; o.vy = dy * 90; o.say = 1; o.sayText = pick(['Hey!', 'Ow!', 'Quit it!']); if (!o.cop) o.scare(ex - dx * 10, ey - dy * 10, 3); crime('assault'); return; }
      o.hp = PED_HP;
    }
    o.shot(dx, dy, !cop);
    if (w && w.kick && !cop) { o.vx = dx * w.kick; o.vy = dy * w.kick; }
  } else if (kind === 'me') hurtPlayer(dmg);
  else if (kind === 'air') hitHeli(dmg, ex, ey);
  else if (kind === 'plane') {
    // a plane: sparks, and enough hits bring it down in flames (or wreck it where it stands)
    addPart('spark', ex, ey, -dx * 120 + rr(-60, 60), -dy * 120 + rr(-60, 60), 0.15, 1, '#ffe7a8', true);
    if (game.time - lastPing > 0.05) { lastPing = game.time; sfxPing(ex, ey); }
    o.hp = (o.hp === undefined ? 70 : o.hp) - dmg;
    if (o.hp <= 0 && !o.dead) { crashPlane(o); if (!cop) crime('wreck'); }
  }
}
// Zapper: from the first target the bolt jumps to the nearest person or car not yet zapped
function chainZap(first, x, y, dmg, w) {
  const done = new Set([first]);
  let cx = x, cy = y;
  for (let k = 0; k < w.chain; k++) {
    let best = null, kind = null, bd = 150;
    for (const p of pedsAll()) {
      if (p.state === 'down' || done.has(p)) continue;
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < bd) { bd = d; best = p; kind = 'ped'; }
    }
    for (const c of carsAll()) {
      if (c.dead || c === player.car || Math.abs(c.z - SHOT.z + 8) > 40 || done.has(c)) continue;
      const d = Math.hypot(c.x - cx, c.y - cy);
      if (d < bd) { bd = d; best = c; kind = 'car'; }
    }
    if (!best) break;
    done.add(best);
    const d = Math.max(1, bd);
    addTracer(cx, cy, best.x, best.y, false, w, true);
    hitThing(best, kind, dmg * 0.8, (best.x - cx) / d, (best.y - cy) / d, best.x, best.y, false, w);
    cx = best.x; cy = best.y;
  }
}
// Boom Tube grenades fly to the spot they were aimed at, arcing over cars and people, and stop at buildings
const grenades = [];
// (z0: the floor it is thrown from, a deck, a roof, a cut: it arcs from there and goes off on whatever is under it)
function launchGrenade(x, y, ang, dist, w, z0) {
  const sp = 560, g = { x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, T: Math.max(0.12, dist / sp), h: 0, w, z0: z0 || 0 };
  grenades.push(g);
  SYNC.emit('gr', 0, Math.round(x), Math.round(y), Math.round(g.vx), Math.round(g.vy), Math.round(g.T * 100) / 100, Math.round(g.z0)); // (online: the others see it fly)
}
function updateGrenades(dt) {
  for (let k = grenades.length - 1; k >= 0; k--) {
    // (online: another player's grenade or shell, only to look at: where it goes off comes with its blast)
    if (grenades[k].ghost) {
      const g = grenades[k]; g.t += dt; g.x += g.vx * dt; g.y += g.vy * dt;
      if (g.shell) g.z += (g.vz || 0) * dt; else g.h = Math.sin(Math.PI * clamp(g.t / g.T, 0, 1)) * Math.min(60, 20 + g.T * 60);
      if (g.t >= g.T || tileAt(g.x, g.y) === SOLID) grenades.splice(k, 1);
      continue;
    }
    if (grenades[k].shell) { if (tankShell(grenades[k], dt)) grenades.splice(k, 1); continue; } // (the tank's shell)
    const g = grenades[k], nx = g.x + g.vx * dt, ny = g.y + g.vy * dt, wall = tileAt(nx, ny) === SOLID;
    g.t += dt;
    if (!wall) { g.x = nx; g.y = ny; }
    g.h = Math.sin(Math.PI * clamp(g.t / g.T, 0, 1)) * Math.min(60, 20 + g.T * 60);
    if (wall || g.t >= g.T) { grenades.splice(k, 1); blast(g.x, g.y, g.w.blast, g.w.dmg, groundAt(g.x, g.y, (g.z0 || 0) + g.h + 6)); }
  }
}
// a cartoon explosion: cars nearby take damage and get pushed, people fall over and get back up
// an explosion's damage (and its sight, fxBoom in 06c_fx.js): R the reach, dmg the damage at its middle, z the height
// it went off at (0 or left out: on the ground), size how big it looks (default from R), carK how much harder it hits
// cars (the tank's shell: 2, so it still wrecks a car outright now that cars take a quarter of each hit, CAR_DMG)
function blast(x, y, R, dmg, z, size, carK) {
  z = z || 0; carK = carK || 1;
  SYNC.emit('bl', 0, Math.round(x), Math.round(y), Math.round(R), Math.round(dmg), Math.round(z), size ? Math.round(size * 100) / 100 : 0, carK); // (online: everyone's own things feel it)
  fxBoom(x, y, z, size || clamp(R / 110, 0.5, 4));
  if (z < 20) { game.decals.push({ x, y, r: R * 0.32 }); if (game.decals.length > 30) game.decals.shift(); }
  sfxExplosion(x, y);
  // (only what is at about its height: a grenade on a deck leaves the street under it alone, and the other way round)
  const zTol = Math.max(40, R * 0.6), near = o => Math.abs(bodyZ(o) - z) < zTol;
  for (const c of game.cars.slice()) {
    if (c.dead || !near(c)) continue;
    const ddx = c.x - x, ddy = c.y - y, d = Math.hypot(ddx, ddy);
    if (d > R + c.len * 0.4) continue;
    const f = clamp(1 - d / (R + 20), 0.25, 1), ux = d > 1 ? ddx / d : 0, uy = d > 1 ? ddy / d : 0;
    // cars nearby also get bounced into the air
    if (c.z <= 0 && !c.spec.tracked) { c.vz = Math.max(c.vz, 170 * f); c.z = 0.1; c.sleep = false; } // (not the 60 tonne tank)
    if (c === player.car) { const kb = c.spec.tracked ? 0.1 : 1; c.damage(dmg * carK * 0.3 * f * kb); c.vx += ux * 120 * f * kb; c.vy += uy * 120 * f * kb; continue; }
    hitThing(c, 'car', dmg * carK * f, ux, uy, c.x, c.y, false, { kick: 240 * f });
  }
  for (const p of game.peds) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < R * 0.8 && p.state !== 'down' && near(p)) { const ux = (p.x - x) / Math.max(1, d), uy = (p.y - y) / Math.max(1, d); p.shot(ux, uy, true); p.vx = ux * 190; p.vy = uy * 190; }
    else if (d < R * 2.6) p.scare(x, y, rr(2.5, 4));
  }
  if (!player.car && !player.plane && player.down <= 0 && near(player)) {
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < R * 0.7) { hurtPlayer(30 * (1 - d / R)); knockPlayer(null, 200); }
  }
  if (heli.on && Math.hypot(heli.x - x, heli.y - y) < R) hitHeli(dmg, x, y);
}
function hurtPlayer(dmg) {
  player.hp -= dmg; player.lastHit = game.time; player.hurtT = 0.3;
  if (player.hp <= 0) { player.hp = 0; knockOut(); }
}
function hitHeli(dmg, x, y) {
  heli.hp -= dmg;
  PZ = heli.alt; addPart('spark', heli.x + rr(-14, 14), heli.y + rr(-14, 14), rr(-90, 90), rr(-90, 90), 0.15, 1, '#ffe7a8', true); PZ = null;
  if (game.time - lastPing > 0.05) { lastPing = game.time; sfxPing(heli.x, heli.y); }
  if (heli.hp <= 0 && heli.on) heliDown();
}
function heliDown() {
  const hx = heli.x, hy = heli.y;
  // the helicopter blows apart in the air (06c_fx.js): a big fireball where it was
  fxBoom(hx, hy, heli.alt, 1.8);
  sfxExplosion(heli.x, heli.y);
  heli.on = false; heli.cool = 50;
  crime('heli');
  bounty(hx, hy);
  SYNC.emit('fx', 0, Math.round(hx), Math.round(hy), Math.round(heli.alt || 230), 1.8);
  if (!SYNC.remote) BADGES.award('heli');
}
function updateWeapons(dt) {
  updateLock(dt);
  for (const c of game.cars) if (c.type === 'tank') tankAim(c, dt);
  player.fireT -= dt;
  if (player.hurtT > 0) player.hurtT -= dt;
  if (player.aimT > 0) player.aimT -= dt;
  if (!player.car && player.hp < 100 && game.time - player.lastHit > 6) player.hp = Math.min(100, player.hp + dt * 5);
  for (let k = tracers.length - 1; k >= 0; k--) { tracers[k].t -= dt; if (tracers[k].t <= 0) tracers.splice(k, 1); }
  for (let k = cashPops.length - 1; k >= 0; k--) { cashPops[k].t -= dt; if (cashPops[k].t <= 0) cashPops.splice(k, 1); }
  updateGrenades(dt);
  fjProjectiles(dt); // the fighter's rounds, rockets, bombs and missiles in flight
  // the minigun winds up while the trigger is held and winds down when it is let go
  const held = ctl.fire && !game.fade && player.down <= 0 && !!WEAPONS[player.weapon].spin;
  player.spin = clamp((player.spin || 0) + (held ? dt / 1.1 : -dt / 0.6), 0, 1);
  fjWeapons(dt); // (its engine sounds, and in the fighter its own weapons instead of the gun in your hand)
  if (fjIn()) return;
  if (game.fade || game.state !== 'play' || player.down > 0 || !ctl.fire || player.fireT > 0 || (player.swim && !player.car && !player.plane)) return; // (not while swimming, nor behind a menu online)
  const i = player.weapon, tank = inTank();
  if (!tank && ammoOf(i) <= 0) { cycleWeapon(1, true); if (ammoOf(player.weapon) <= 0) player.weapon = 0; player.fireT = 0.25; return; }
  const w = tank ? TANK_GUN : WEAPONS[i], rate = w.spin ? w.spin + (w.rate - w.spin) * player.spin : w.rate;
  // carry over the part of a frame the cooldown overshot, so guns hit their real rate even at low
  // frame rates; a gun faster than the frame rate fires more than once a frame (up to 6)
  player.fireT = Math.max(player.fireT, -dt);
  for (let n = 0; n < 6 && player.fireT <= 0 && (tank || ammoOf(i) > 0); n++) { player.fireT += 1 / rate; fireOnce(w, i); }
  player.aimT = 0.8;
}
// one pull of the trigger: spends a round, then fires the bullets, bolt or grenade
// the height your shots start at: the gun in your hands (11 over your feet), out of a car's window (12 over the
// car), from the plane's nose
function shotZ() { const c = player.car, pl = player.plane; return pl ? pl.z + 12 : c ? c.z + 12 : bodyZ(player) + 11; }
// someone shooting at you from (x, y) at height z0 (the gun's height): the slope that brings the shot to you
const shotAtMe = (x, y, z0) => shotSlope(z0, aimZ(player), Math.hypot(PP.x - x, PP.y - y));
function fireOnce(w, i) {
  if (!w.free && !w.endless) save.ammo[i]--;
  lock.lookT = 0; // (the camera stops turning to the target picked with K or L once you shoot)
  INT.check();
  if (w.melee) { punch(w); return; }
  if (INT.on) { INT.fire(w); player.aimT = 0.8; return; } // (indoors: at the rooms' things, 08df_apartment.js)
  if (w === TANK_GUN) { if (game.time - shotCrimeT > 1.5) { shotCrimeT = game.time; crime('shots'); } tankFire(player.car); return; }
  // from a car, on foot, or from the plane's nose (up in the air the shots pass over the buildings below)
  const c = player.car, pl = player.plane, ox = pl ? pl.x : c ? c.x : player.x, oy = pl ? pl.y : c ? c.y : player.y, face = pl ? pl.a : c ? (w === TANK_GUN ? c.turret : c.a) : player.dir;
  shotFrom.air = !!(pl && pl.z - groundAt(pl.x, pl.y, pl.z + 5) > 40); shotFrom.z = pl ? pl.z + 12 : 0;
  // (the shot's height: from where you are, on a deck, a roof, down in a cut, in the air; and the floor under you,
  // for the spent cases)
  const z0 = shotZ(), floor = pl ? groundAt(pl.x, pl.y, pl.z + 5) : c ? c.z : bodyZ(player);
  // (with mouse aiming, a shot with nothing under the crosshair goes the way the camera looks)
  let ang = MOUSE.active() && !pl ? camYaw() : face, dist = w.range;
  if (lock.t) { const [tx, ty] = lockPos(lock.t); ang = Math.atan2(ty - oy, tx - ox); dist = Math.min(w.range, Math.hypot(tx - ox, ty - oy)); }
  if (!c && !pl) player.dir = ang;
  const off = pl ? 34 : w === TANK_GUN ? 46 : c ? Math.max(c.wid * 0.62, 12) : 12, mx = ox + Math.cos(ang) * off, my = oy + Math.sin(ang) * off;
  // log the gunfire first so a hit (assault, shooting at police) shows as the callout
  if (game.time - shotCrimeT > 1.5) { shotCrimeT = game.time; crime('shots'); }
  // (level, or sloping straight at the locked target's height)
  const up = lock.t === heli || planeUp(lock.t), k = lock.t && !up ? shotSlope(z0, aimZ(lock.t), Math.hypot(lockPos(lock.t)[0] - mx, lockPos(lock.t)[1] - my)) : 0;
  if (w.blast) launchGrenade(mx, my, ang + rr(-w.spread, w.spread), Math.max(30, dist - off), w, floor);
  else for (let n = 0; n < w.pellets; n++) shoot(mx, my, ang + rr(-w.spread, w.spread), w.dmg, w.range, false, c, up, w, z0, k);
  const pzf = PZF; PZ = z0; PZF = floor + 0.6;
  addPart('flash', mx + Math.cos(ang) * 6, my + Math.sin(ang) * 6, 0, 0, 0.06, w.flash || 9, '', true, 0, 0);
  if (!w.noCase) {
    const pa = ang + Math.PI / 2, cs = addPart('debris', mx, my, Math.cos(pa) * rr(60, 110), Math.sin(pa) * rr(60, 110), 0.5, 1.3, w.col === '#ffd23f' ? '#ffe680' : '#d9a93f', false, 0, 4);
    if (cs) cs.vr = rr(-20, 20);
  }
  PZ = null; PZF = pzf;
  // very fast guns would stack dozens of sounds a second, so they share one every 35 ms
  if (game.time - lastShotSnd > 0.035) { lastShotSnd = game.time; sfxShot(w.snd, mx, my); }
  if (w.shake) addShake(w.shake);
}

// a punch: on foot only, at whatever is within arm's reach in front (or the locked target if it is that close)
const PED_HP = 12;
function punch(w) {
  player.punchT = 0.22; player.punchN = (player.punchN || 0) + 1;
  if (player.car || player.plane) return;
  if (INT.on) { INT.punch(); return; } // (indoors a punch uses what is in front of you)
  const ox = player.x, oy = player.y;
  let ang = player.dir;
  if (lock.t && !(lock.t === heli)) { const [tx, ty] = lockPos(lock.t); if (Math.hypot(tx - ox, ty - oy) < w.range + 16) ang = Math.atan2(ty - oy, tx - ox); }
  player.dir = ang;
  const dx = Math.cos(ang), dy = Math.sin(ang), hx = ox + dx * 12, hy = oy + dy * 12;
  let best = null, kind = null, bd = w.range;
  // (only someone at your height: not a person in the street under the deck you are on)
  for (const p of NET.on ? pedsAll().concat(SYNC.figures()) : game.peds) {
    if (p.state === 'down' || Math.abs(bodyZ(p) - bodyZ(player)) > 14) continue;
    const d = Math.hypot(p.x - hx, p.y - hy);
    if (d < bd && (p.x - ox) * dx + (p.y - oy) * dy > 0) { bd = d; best = p; kind = SYNC.isRp(p) ? 'rp' : 'ped'; }
  }
  for (const c of carsAll()) {
    if (c.dead || Math.abs(c.z - bodyZ(player)) > 20) continue;
    const t = rayOBB(ox, oy, dx, dy, c);
    if (t >= 0 && t < w.range + 4 && t < bd) { bd = t; best = c; kind = 'car'; }
  }
  sfxShot(w.snd, ox, oy);
  if (!best) return;
  hitThing(best, kind, w.dmg, dx, dy, best.x, best.y, false, w);
  addPart('spark', hx + dx * 6, hy + dy * 6, rr(-40, 40), rr(-40, 40), 0.1, 1, '#fff2c8', true);
}

// ---------- weapon and health crates ----------
const PICKUPS = {
  smg: { col: '#5aa8ff', name: 'SMG' },
  shotgun: { col: '#ff9f43', name: 'Shotgun' },
  ammo: { col: '#ffd23f', name: 'Ammo' },
  health: { col: '#5ee08a', name: 'Health' },
};
const PICK_ORDER = ['smg', 'health', 'shotgun', 'ammo'];
function initPickups() { game.pickups = world.pickupSpots.map((s, k) => ({ x: s[0], y: s[1], type: PICK_ORDER[k % 4], t: 0 })); }
function updatePickups(dt) {
  for (const p of game.pickups) {
    if (p.t > 0) { p.t -= dt; continue; }
    if (Math.hypot(PP.x - p.x, PP.y - p.y) <= (player.car ? 46 : 24)) collectPickup(p);
  }
}
function collectPickup(p) {
  let msg = '';
  if (p.type === 'smg' || p.type === 'shotgun') {
    const i = p.type === 'smg' ? 2 : 3, first = !hasGun(i);
    save.guns |= 1 << i; save.ammo[i] = Math.min(WEAPONS[i].max, save.ammo[i] + WEAPONS[i].pickup);
    if (first) player.weapon = i;
    msg = (first ? 'New weapon: ' : 'More ammo: ') + WEAPONS[i].name + ', ' + save.ammo[i] + ' rounds';
  } else if (p.type === 'ammo') {
    const takesAmmo = WEAPONS.map((w, i) => i).filter(i => !WEAPONS[i].free && !WEAPONS[i].endless && hasGun(i));
    if (!takesAmmo.length) { toastOnce('Find or buy a gun that takes ammo first', 5); return; }
    for (const i of takesAmmo) save.ammo[i] = Math.min(WEAPONS[i].max, (save.ammo[i] || 0) + Math.ceil(WEAPONS[i].pickup * 0.6));
    msg = 'Ammo restocked';
  } else {
    player.hp = 100;
    if (player.car) player.car.health = Math.min(player.car.maxHp, player.car.health + player.car.maxHp * 0.35);
    msg = player.car ? 'Patched up the car' : 'Patched up';
  }
  p.t = 45;
  SYNC.emit('pk', 0, game.pickups.indexOf(p), 45); // (online: gone for everyone until it comes back)
  toast(msg, 2.2); sfxPickup(); persist();
}

// ---------- roadblocks ahead of a fleeing car ----------
// Follows the road the car is on, straight on through junctions, to a point just past what the camera can
// see, and parks two police vehicles across it: both directions on a street, the car's side on a highway.
const _rb = [0, 0, 0, 0, 0];
function spawnRoadblock() {
  const c = player.car;
  if (!c || c.speed < 200) return false;
  const W = world, ne = nearestEdge(c.x, c.y, 160, e => e.kind !== 'ramp');
  if (!ne) return false;
  let e = ne.e;
  edgeSample(e, ne.s, _rb);
  let fwd = c.vx * _rb[2] + c.vy * _rb[3] >= 0;
  if (e.oneway && !fwd) return false;
  let s = fwd ? ne.s : e.len - ne.s, left = viewR() + 220, guard = 0;
  while (guard++ < 40) {
    if (left <= e.len - s) { s += left; break; }
    left -= e.len - s;
    const n = fwd ? e.b : e.a, N = W.nodes[n];
    lanePoint(e, fwd, 0, e.len, _rb);
    const tx = _rb[2], ty = _rb[3];
    let best = null, bd = 0.3;
    N.ends.forEach((id, k) => { const e2 = W.edges[id]; if (id === e.id || e2.kind === 'ramp' || !canDrive(e2, e2.a === n)) return; const u = N.dir[k], d = u[0] * tx + u[1] * ty; if (d > bd) { bd = d; best = e2; } });
    if (!best) return false;
    e = best; fwd = e.a === n; s = 0;
  }
  if (guard >= 40 || s < 40 || s > e.len - 40) return false;
  const spots = e.oneway ? [lanePoint(e, fwd, 0, s, [0, 0, 0, 0, 0]), lanePoint(e, fwd, e.lanes - 1, s, [0, 0, 0, 0, 0])]
    : [lanePoint(e, fwd, 0, s, [0, 0, 0, 0, 0]), lanePoint(e, !fwd, 0, e.len - s, [0, 0, 0, 0, 0])];
  for (const p of spots) {
    if (p[4] > 1 || tileAt(p[0], p[1]) !== ROAD || onScreen(p[0], p[1], 60)) return false;
    if (game.cars.some(o => Math.abs(o.x - p[0]) < 52 && Math.abs(o.y - p[1]) < 52)) return false;
  }
  for (const p of spots) {
    const pc = new Car(heatLevel() >= 5 && Math.random() < 0.5 ? 'riot' : 'police', p[0], p[1], Math.atan2(p[3], p[2]) + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1));
    pc.ai = new PoliceAI(pc); pc.ai.block = true; pc.ai.blockUntil = game.time + 25;
    game.cars.push(pc);
  }
  return true;
}

// ---------- the tank's turret and gun ----------
// The turret turns toward where you aim: the target locked with K or L, otherwise wherever the chase camera looks
// (drag the mouse to look round; in the overhead view, straight ahead). It speeds up and slows down smoothly and
// turns at most STL_M1.U.traverse radians a second (the real one's top speed), and it holds its aim in the world
// while the hull turns under it, as the real turret is stabilised. The gun lifts toward a locked target's height,
// within its limits. A tank nobody is in keeps its turret where it was left. c.turret is the turret's direction on
// the map, c.trel the same measured from the hull, c.tv how fast it is turning, c.elev the gun's elevation and
// c.recoil 1 just after a shot, running down to 0 as the gun runs back out.
function tankAim(c, dt) {
  const U = STL_M1.U;
  if (c.turret === undefined) { c.turret = c.a; c.tv = 0; c.elev = 0; c.trel = 0; c.recoil = 0; }
  const me = c === player.car && !c.dead;
  let want = c.a + (c.trel || 0), wantE = 0;
  if (me && lock.t) {
    const [tx, ty] = lockPos(lock.t), d = Math.hypot(tx - c.x, ty - c.y);
    want = Math.atan2(ty - c.y, tx - c.x);
    wantE = Math.atan2(lockHeight(lock.t) - (c.z + U.trn[1]), Math.max(30, d - U.trn[0]));
  } else if (me) want = cam3.mode !== 'top' ? camYaw() : c.a;
  // (the fastest it can turn and still stop on the aim: it brakes as it gets close, so it never overshoots)
  const err = angNorm(want - c.turret), acc = 2.4;
  const vT = Math.sign(err) * Math.min(U.traverse, Math.sqrt(2 * acc * Math.abs(err)) * 0.9, 8 * Math.abs(err));
  c.tv = (c.tv || 0) + clamp(vT - (c.tv || 0), -acc * dt, acc * dt);
  c.turret = angNorm(c.turret + c.tv * dt);
  c.trel = angNorm(c.turret - c.a);
  // the gun: down 9 degrees over the front, only 2 over the sides and back (the deck is in the way), up 20
  const lo = Math.abs(c.trel) < 0.6 ? U.elevMin : U.elevMinSide;
  c.elev = (c.elev || 0) + clamp(clamp(wantE, lo, U.elevMax) - (c.elev || 0), -0.45 * dt, 0.45 * dt);
  c.recoil = Math.max(0, (c.recoil || 0) - dt / 0.9);
}
// fires the main gun of tank c: a shell from the muzzle along the gun (or, with a target locked and the gun laid
// within about 7 degrees of it, straight at the target: the fire control does the rest), the gun recoiling, the
// hull rocking back, and the muzzle blast
function tankFire(c) {
  if (!c) return;
  const w = TANK_GUN, m = STL_M1.muzzle(c);
  let ang = m.ang, el = m.el;
  if (lock.t) {
    const [tx, ty] = lockPos(lock.t), b = Math.atan2(ty - m.y, tx - m.x);
    if (Math.abs(angNorm(b - ang)) < 0.12) { ang = b; el = Math.atan2(lockHeight(lock.t) - m.z, Math.max(10, Math.hypot(tx - m.x, ty - m.y))); }
  }
  ang += rr(-w.spread, w.spread);
  const ce = Math.cos(el), sp = w.speed;
  grenades.push({ shell: true, x: m.x, y: m.y, z: m.z, vx: Math.cos(ang) * ce * sp, vy: Math.sin(ang) * ce * sp, vz: Math.sin(el) * sp, t: 0, T: w.range / sp, h: 0, w, from: c });
  // (online: the others see the muzzle blast and the shell; where it lands comes with its blast)
  SYNC.emit('tf', 0, SYNC.nid(c), Math.round(ang * 1000)); SYNC.emit('gr', 0, Math.round(m.x), Math.round(m.y), Math.round(Math.cos(ang) * ce * sp), Math.round(Math.sin(ang) * ce * sp), 0.6, Math.round(m.z), Math.round(Math.sin(el) * sp), 1);
  c.recoil = 1;
  // (the shot pushes back high up on the turret: the hull tips nose up away from the gun and rolls away from it)
  const rel = angNorm(ang - c.a);
  c._kp = (c._kp || 0) + Math.cos(rel) * 0.38; c._kr = (c._kr || 0) - Math.sin(rel) * 0.3;
  c.vx -= Math.cos(ang) * 14; c.vy -= Math.sin(ang) * 14;
  tankBlastFx(c, m, ang);
  sfxShot(w.snd, m.x, m.y);
  addShake(w.shake);
}
// the muzzle blast: a white flash that lights the street, a fireball blown out ahead of the muzzle with a ring of
// flame round it, grey smoke that hangs in the air, and a ring of dust kicked up off the ground all round the tank
// by the blast's pressure, with a shock ring racing out along the ground
function tankBlastFx(c, m, ang) {
  const fx = Math.cos(ang), fy = Math.sin(ang), gz = (c.z || 0) + 2;
  PZ = m.z; addPart('flash', m.x + fx * 12, m.y + fy * 12, 0, 0, 0.1, 80, '', true, 0, 0); PZ = null;
  FX_LIGHTS.push({ x: m.x, y: m.z + 8, z: m.y, r: 520, c: [3.4, 2.0, 0.8], t: 0, life: 0.25 });
  for (let k = 0; k < 16; k++) {
    const f = rr(0, 1), sp = rr(320, 820) * (1 - 0.55 * f), s = rr(-1, 1) * (40 + 140 * f), lx = -fy, ly = fx;
    fxAdd(0, m.x + fx * (4 + f * 10), m.y + fy * (4 + f * 10), m.z + rr(-2, 2), fx * sp + lx * s, fy * sp + ly * s, rr(-30, 50) + 60 * f,
      rr(7, 13) * (1 - 0.4 * f), rr(26, 40), rr(0.45, 0.9), rr(1.1, 1.4), rr(2.8, 3.8), 4.5, 12, 0);
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2, lx = -fy * Math.cos(a), ly = fx * Math.cos(a), vz = Math.sin(a), sp = rr(90, 170);
    fxAdd(0, m.x + fx * 3, m.y + fy * 3, m.z, lx * sp + fx * 120, ly * sp + fy * 120, vz * sp, rr(5, 8), rr(20, 30), rr(0.35, 0.6), 1.2, 3.6, 5, 8, 0);
  }
  for (let k = 0; k < 12; k++) {
    const d = rr(0, 90);
    fxAdd(2, m.x + fx * d, m.y + fy * d, m.z + rr(-3, 5), fx * rr(20, 70) + rr(-15, 15), fy * rr(20, 70) + rr(-15, 15), rr(4, 16),
      rr(9, 15), rr(12, 20), rr(2.6, 4.4), 0, 0, 0.9, 6, rr(0.05, 0.3));
  }
  const ox = (c.x * 0.4 + m.x * 0.6), oy = (c.y * 0.4 + m.y * 0.6);
  for (let k = 0; k < 34; k++) {
    const a = k / 34 * Math.PI * 2 + rr(-0.08, 0.08), r0 = rr(14, 30), sp = rr(170, 330) * (0.75 + 0.35 * Math.max(0, Math.cos(a - ang)));
    fxAdd(1, ox + Math.cos(a) * r0, oy + Math.sin(a) * r0, gz + 3, Math.cos(a) * sp, Math.sin(a) * sp, rr(6, 22), rr(9, 15), rr(34, 52), rr(1.6, 2.8), 0, 0, 2.4, 4, rr(0, 0.06));
  }
  addPart('ring', ox, oy, 0, 0, 0.45, 16, 'rgba(255,236,200,1)', false, 1100, 0);
}
// moves the tank's shell along for dt seconds (in small steps, it is fast); true once it has burst. It bursts on
// the ground, a building, a car, a person, the helicopter or a plane, or at the end of its range, and leaves a
// glowing streak behind it as it flies
function tankShell(g, dt) {
  const n = 4, h = dt / n, x0 = g.x, y0 = g.y, z0 = g.z;
  for (let s = 0; s < n; s++) {
    g.x += g.vx * h; g.y += g.vy * h; g.z += g.vz * h; g.vz -= 40 * h; g.t += h;
    const hit = shellHit(g);
    if (hit || g.t >= g.T) {
      addTracer3(x0, y0, z0, g.x, g.y, g.z, 0.08);
      const gz = groundAt(g.x, g.y, g.z + 5), up = g.z - gz;
      if (hit && hit.o && hit.kind === 'plane') hitThing(hit.o, 'plane', g.w.dmg, g.vx, g.vy, g.x, g.y, false, g.w);
      if (up > 60) {
        // (bursting high in the air: a fireball up there, and it reaches only what is up there with it)
        fxBoom(g.x, g.y, g.z, 1.3); sfxExplosion(g.x, g.y);
        if (heli.on && Math.hypot(heli.x - g.x, heli.y - g.y) < g.w.blast && Math.abs((heli.alt || 300) - g.z) < g.w.blast) hitHeli(g.w.dmg, g.x, g.y);
      } else blast(g.x, g.y, g.w.blast, g.w.dmg, Math.max(0, up), 1.5, 2);
      return true;
    }
  }
  addTracer3(x0, y0, z0, g.x, g.y, g.z, 0.05);
  return false;
}
// a glowing streak from one point to another in the air (the shell's tracer)
function addTracer3(x0, y0, z0, x1, y1, z1, life) {
  if (tracers.length >= 80) return;
  tracers.push({ x0, y0, z0: Math.max(0.5, z0), x1, y1, z1: Math.max(0.5, z1), t: life, max: life, col: '#ffd890', wid: 3.4 });
}
// what the shell has flown into at its point, if anything: { kind, o }
function shellHit(g) {
  const x = g.x, y = g.y, z = g.z;
  if (z < groundAt(x, y, z + 5) + 0.5) return { kind: 'ground' };
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && tile(tx, ty) === SOLID && z < world.hgt[ty * MAP + tx] + 2) return { kind: 'building' };
  for (const c of game.cars) {
    if (c === g.from) continue;
    const dx = x - c.x, dy = y - c.y;
    if (Math.abs(dx) > 70 || Math.abs(dy) > 70) continue;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca, top = (c.z || 0) + (C3[c.type] ? C3[c.type][1] : 16) + 3;
    if (Math.abs(lx) < c.len / 2 + 2 && Math.abs(ly) < c.wid / 2 + 2 && z > (c.z || 0) - 2 && z < top) return { kind: 'car', o: c };
  }
  if (heli.on && Math.hypot(heli.x - x, heli.y - y) < 36 && Math.abs((heli.alt || 300) - z) < 30) return { kind: 'heli', o: heli };
  for (const p of game.planes || []) {
    if (p === player.plane) continue;
    const r = p.type === 'jet' ? 120 : p.type === 'fighter' ? 70 : 45;
    if (Math.hypot(p.x - x, p.y - y) < r && Math.abs(p.z + 12 - z) < 26) return { kind: p.air ? 'plane' : 'car', o: p };
  }
  if (z < 24) for (const p of game.peds) if (p.state !== 'down' && Math.abs(p.x - x) < 9 && Math.abs(p.y - y) < 9) return { kind: 'ped', o: p };
  return null;
}
// the tank's dust and exhaust (called from carEffects): dust thrown up behind the tracks when it goes fast or on
// loose ground, and a heat-hazed puff from the turbine's grille at the back when the throttle opens
function tankEffects(c, dt, vis) {
  if (!vis || c.dead || c.z > 2) return;
  const ca = Math.cos(c.a), sa = Math.sin(c.a), sp = Math.abs(c.u), loose = SURF[tileAt(c.x, c.y)].loose;
  const rate = (loose ? 26 : 9) * clamp((sp - 30) / 220, 0, 1) + (loose ? 10 : 0) * clamp(Math.abs(c.w) - 0.3, 0, 1);
  if (Math.random() < rate * dt) for (const sd of [-1, 1]) {
    const bx = c.x - ca * c.len * 0.46 - sa * sd * STL_M1.U.tz, by = c.y - sa * c.len * 0.46 + ca * sd * STL_M1.U.tz;
    fxAdd(1, bx, by, 3, -ca * sp * 0.15 + rr(-12, 12), -sa * sp * 0.15 + rr(-12, 12), rr(6, 18), rr(5, 9), rr(18, 30), rr(1.0, 1.9), 0, 0, 1.8, 4, 0);
  }
  const thr = c.player ? c.inThr : 0;
  if (thr > 0.5 && sp < 160 && Math.random() < dt * 8) {
    const rx = c.x - ca * c.len * 0.5, ry = c.y - sa * c.len * 0.5;
    fxAdd(2, rx, ry, 11, -ca * 50 + rr(-8, 8), -sa * 50 + rr(-8, 8), rr(6, 14), rr(3, 5), rr(8, 12), rr(0.6, 1.1), 0, 0, 1.2, 8, 0);
  }
}
