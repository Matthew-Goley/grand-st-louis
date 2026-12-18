// ---------- Online play (2 of 2): sharing the city ----------
// Who runs what. Everything in the world is simulated by exactly one player's game, its owner; every other game draws a
// copy of it (a mirror), moved to where its owner last said it was:
//  - The host owns the city: traffic, parked cars, the people in the street, the buses, the station officers, the
//    trains and the clock. Its game spawns them round every player, not just round the host (SYNC.foci), and only
//    where nobody is looking (SYNC.sees asks each player's camera), so everyone shares one set and sees the same things.
//  - Each player owns themselves and what is theirs: the car or plane they drive, their garage cars and the tank, and
//    the police after them (patrol cars, officers on foot, roadblocks, the helicopter), so each wanted level is its own.
//  - A player who does something to one of the host's things takes it over (SYNC.claim): getting into a traffic car,
//    bumping it, shooting it, aiming at someone, knocking them down. From then on that player's game runs it, so it
//    reacts at once on their screen, and everyone else's copy follows the new owner. Each thing carries an ownership
//    number (ep) that goes up by one every time it changes hands; the highest number wins, and on a tie the larger uid.
//  - What cannot be taken over (another player's car while they drive it, someone's police, another player) is hit by
//    message instead (events): its owner is told, and does it.
//  - Explosions, shots and the nuke are told to everyone, and each game applies them to what it owns.
// Mirrors live apart from the game's own lists (game.cars, game.peds) in SYNC.cars and SYNC.peds, so the game only
// ever simulates its own; drawing, collisions, traffic looking ahead, lock-on and shooting see both (carsAll, pedsAll).
// Mirrors are drawn a moment in the past (SYNC.DELAY), between the last two things their owner said, so they move
// smoothly; past the newest they carry on along their speed for a quarter of a second.
// Records are arrays of rounded numbers, to keep the packets small (Firebase's free plan counts the bytes):
//  car  [nid, type, paint, x, y, z*10, angle*1000, vx, vy, spin*100, steer*100, flags (CF), health*1000, stripe, ep, tank?]
//  ped  [nid, x, y, z*10, dir*100, clip, upper+1, speed, k*100, up*100, prop, colours, build, flags (PF), ep, words,
//        vx, vy, state, dog]
//  me   [x, y, z*10, dir*1000, vx, vy, clip, upper+1, speed, k*100, up*100, prop, weapon, flags (MF), car nid, plane,
//        health, stars, camera x, camera y, camera yaw*1000, haze distance, punches]
//  plane [index, x, y, z*10, angle*1000, pitch*1000, roll*1000, speed, flags, prop, gear*100, throttle*100, health, ep, spool*100, ab*100]
const CF = { dead: 1, siren: 2, brake: 4, boost: 8, fire: 16, drown: 32, amb: 64, drv: 128, park: 256, slip: 512, cop: 1024, bus: 2048, tr: 4096, sleep: 8192, pol: 16384 };
const PF = { cop: 1, down: 2, amb: 4, say: 8, jog: 16 };
const MF = { car: 1, plane: 2, inside: 4, down: 8, swim: 16, chute: 32, out: 64, top: 128 };
const PED_ST = ['walk', 'flee', 'down', 'react', 'idle', 'chase', 'busstop', 'return', 'cross', 'wait'];
const SYNC = {
  cars: new Map(), peds: new Map(), rps: new Map(), helis: new Map(), carArr: [], pedArr: [], dirty: false,
  pre: 100000, ser: 0, ev: [], evSeq: 0, wN: 0, remote: false, shotT: 0, shotN: 0, mine: new Map(), clockAt: null,
  // how far in the past mirrors are drawn, by what sent them (p: a player's packets, ten a second; w: the host's world,
  // seven a second, its people in every other one)
  DELAY: { p: 150, w: 240, wp: 420 },
};
const carsAll = () => SYNC.carArr.length ? game.cars.concat(SYNC.carArr) : game.cars;
const pedsAll = () => SYNC.pedArr.length ? game.peds.concat(SYNC.pedArr) : game.peds;
// the tables that turn names into numbers (the same on every copy of the same version of the game)
SYNC.tables = () => {
  if (SYNC.T) return;
  SYNC.T = Object.keys(CAR_TYPES); SYNC.TI = new Map(SYNC.T.map((k, i) => [k, i]));
  SYNC.CL = Object.keys(CLIP); SYNC.CLI = new Map(SYNC.CL.map((k, i) => [k, i]));
  SYNC.UP = Object.keys(UPPER); SYNC.UPI = new Map(SYNC.UP.map((k, i) => [k, i]));
  const pal = [], add = c => { if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) && !pal.includes(c.toLowerCase())) pal.push(c.toLowerCase()); };
  for (const L of [CAR_COLORS, PAINTS, SKIN, SHIRT, PANTS, HAIR, SLOT_COLS]) L.forEach(add);
  for (const k in TYPE_COLORS) TYPE_COLORS[k].forEach(add);
  [POLICE_COLOR, TAXI_COLOR, PLAYER_COLOR, COP_SHIRT, COP_PANTS, COP_CAP, '#262a33', '#c2ab80', player.skin, player.pants, player.hair].forEach(add);
  [...Object.values(COP_COLORS), POLICE.swat.shirt, POLICE.swat.pants, POLICE.swat.cap].forEach(add); // (the police revamp's cars and SWAT, 06p_police.js)
  if (typeof BUS_LIVERIES !== 'undefined') for (const L of BUS_LIVERIES) { add(L.paint); add(L.stripe); }
  if (typeof SHOP_PAINTS !== 'undefined') for (const x of SHOP_PAINTS) add(typeof x === 'string' ? x : x && (x.c || x.col || x.hex));
  SYNC.PAL = pal; SYNC.PALI = new Map(pal.map((c, i) => [c, i]));
};
SYNC.col = c => { const i = SYNC.PALI.get(String(c).toLowerCase()); return i === undefined ? String(c) : i; };
SYNC.uncol = v => typeof v === 'number' ? SYNC.PAL[v] || '#888888' : String(v || '#888888');
// a thing's network id, made the first time it is sent: this player's prefix (their slot and a random digit, so two
// players can never make the same id) and a running number
SYNC.nid = o => { if (!o.nid) { SYNC.ser = (SYNC.ser + 1) % 100000; o.nid = SYNC.pre + SYNC.ser; o.ep = o.ep || 1; } return o.nid; };
// may another player take this over? (traffic, parked and empty cars, wrecks and people in the street, but not a car
// someone is driving, garage cars, the tank, the police, Story's truck)
SYNC.ambient = c => !c.player && !c.story && c.garage === undefined && c !== game.startCar && c.type !== 'tank' && !(c.ai instanceof PoliceAI);
SYNC.ambientPed = p => !p.cop;

// ---------- starting an online game ----------
SYNC.start = () => {
  SYNC.tables();
  SYNC.pre = ((NET.slot % 8) * 10 + Math.floor(Math.random() * 10) + 1) * 100000;
  player.shirt = SLOT_COLS[NET.slot % SLOT_COLS.length];
  if (!hasGun(player.weapon)) player.weapon = 0; // (no Golden Gun online: hasGun, 06b_combat.js)
  if (!NET.host) {
    // (the city comes from the host: what the title screen had spawned for its own camera goes)
    game.cars.length = 0; game.peds.length = 0; game.startCar = null;
    CYCLE.run = true;
  }
  // everyone starts on the street by the apartment tower, a few steps apart, their home car parked beside them
  const sp = world.places.spawn, s = SYNC.homeSpot(NET.slot);
  const ux = Math.cos(s.a), uy = Math.sin(s.a);
  player.x = sp.x + ux * (NET.slot - 1.5) * 34; player.y = sp.y + uy * (NET.slot - 1.5) * 34;
  if (circleVsTiles(player.x, player.y, 6, true, _o)) { player.x = sp.x; player.y = sp.y; }
  player.z = groundAt(player.x, player.y, 20); player.dir = sp.dir !== undefined ? sp.dir : -Math.PI / 2;
  if (game.startCar) { const i = game.cars.indexOf(game.startCar); if (i >= 0) game.cars.splice(i, 1); }
  for (let k = game.cars.length - 1; k >= 0; k--) { const o = game.cars[k]; if (Math.hypot(o.x - s.x, o.y - s.y) < 60) game.cars.splice(k, 1); }
  if (save.garage[save.homeCar]) game.startCar = makeGarageCar(save.homeCar, s);
  game.outside = true;
};
// where each player's home car waits: the host's in the tower's parking bay, the others along the nearest street
SYNC.homeSpot = slot => {
  const b = world.places.startCar;
  if (!slot) return b;
  const sp = world.places.spawn, ne = nearestEdge(sp.x, sp.y, 900, e => !e.z && e.kind !== 'carriage' && e.kind !== 'ramp');
  if (!ne) return { x: b.x + Math.cos(b.a + Math.PI / 2) * 40 * slot, y: b.y + Math.sin(b.a + Math.PI / 2) * 40 * slot, a: b.a };
  const o = lanePoint(ne.e, true, 0, clamp(ne.s + (slot - 2) * 80, 30, ne.e.len - 30), [0, 0, 0, 0, 0]);
  return { x: o[0], y: o[1], a: Math.atan2(o[3], o[2]) };
};

// ---------- what this game sends ----------
SYNC.packCar = c => {
  SYNC.nid(c);
  let f = 0;
  if (c.dead) f |= CF.dead; if (c.siren) f |= CF.siren; if (c.braking) f |= CF.brake; if (c.boosting) f |= CF.boost;
  if (c.fire > 0) f |= CF.fire; if (c.drowned) f |= CF.drown; if (SYNC.ambient(c)) f |= CF.amb; if (c.player) f |= CF.drv;
  if (c.parked) f |= CF.park; if (c.slip > 0.28 && c.speed > 40) f |= CF.slip; if (c.cop) f |= CF.cop; if (c.bus) f |= CF.bus;
  if (c.ai instanceof TrafficAI && !c.bus) f |= CF.tr; if (c.sleep) f |= CF.sleep; if (c.ai instanceof PoliceAI) f |= CF.pol;
  const r = [c.nid, SYNC.TI.get(c.type), SYNC.col(c.color), Math.round(c.x), Math.round(c.y), Math.round(c.z * 10), Math.round(angNorm(c.a) * 1000), Math.round(c.vx), Math.round(c.vy),
    Math.round(c.w * 100), Math.round(c.steer * 100), f, Math.round(clamp(c.health / c.maxHp, 0, 1) * 1000), c.stripe ? SYNC.col(c.stripe) : -1, c.ep || 1];
  if (c.type === 'tank' || c.crush) r.push([Math.round(angNorm(c.turret === undefined ? c.a : c.turret) * 1000), Math.round((c.elev || 0) * 1000), Math.round((c.recoil || 0) * 100), Math.round((c.crush || 0) * 100)]);
  return r;
};
// a person's colours: four numbers from the palette in one, or the four colours themselves if one is not in it
SYNC.pcols = p => {
  const a = [p.skin, p.shirt, p.pants, p.hair].map(c => SYNC.PALI.get(String(c).toLowerCase()));
  return a.every(i => i !== undefined && i < 256) ? a[0] + a[1] * 256 + a[2] * 65536 + a[3] * 16777216 : [p.skin, p.shirt, p.pants, p.hair];
};
SYNC.anim = o => {
  const a = o.an || (o.an = animState(o)), v = o.av || (o.av = animVary(o));
  // (what animate() chose when it drew them this frame; if nobody here has drawn them, choose now)
  if (a.lt !== game.time && o !== player) animChoose(o, a, v, 0);
  const aim = a.wantUp === 'aim' || a.wantUp === 'rifle' || a.wantUp === 'aim1';
  return [SYNC.CLI.has(a.want) ? SYNC.CLI.get(a.want) : 0, a.wantUp && SYNC.UPI.has(a.wantUp) ? SYNC.UPI.get(a.wantUp) + 1 : 0, Math.round(a.spd || 0), Math.round((a.k || 0) * 100), Math.round((a.up || 0) * 100), (a.wantProp || 0) * 10 + (aim ? 0 : 1), v];
};
SYNC.packPed = p => {
  SYNC.nid(p);
  const [cl, up, spd, k, upk, prop, v] = SYNC.anim(p);
  let f = 0;
  if (p.cop) f |= PF.cop; if (p.state === 'down') f |= PF.down; if (SYNC.ambientPed(p)) f |= PF.amb; if (p.say > 0) f |= PF.say; if (p.jogger) f |= PF.jog;
  const g = p.dog, st = PED_ST.indexOf(p.state);
  return [p.nid, Math.round(p.x), Math.round(p.y), Math.round((p.z || 0) * 10), Math.round(angNorm(p.dir) * 100), cl, up, spd, k, upk, prop, SYNC.pcols(p),
    Math.round(v.hs * 100) * 100000 + Math.round(v.girth * 100) * 100 + (v.flags | 0), f, p.ep || 1, p.say > 0 ? String(p.sayText || '').slice(0, 40) : 0,
    Math.round(p.vx || 0), Math.round(p.vy || 0), st < 0 ? 0 : st, g ? (g.ci || 0) + 1 + Math.round((g.hs || 1) * 100) * 10 : 0];
};
SYNC.packMe = () => {
  const P = player, [cl, up, spd, k, upk, prop] = SYNC.anim(P), c = P.car, pl = P.plane;
  let f = 0;
  if (c) f |= MF.car; if (pl) f |= MF.plane; if (INT.on) f |= MF.inside; if (P.down > 0) f |= MF.down; if (P.swim) f |= MF.swim;
  if (P.chute) f |= MF.chute; if (game.fade) f |= MF.out; if (cam3.mode === 'top') f |= MF.top;
  return [Math.round(P.x), Math.round(P.y), Math.round((P.z || 0) * 10), Math.round(angNorm(P.dir) * 1000), Math.round(P.vx), Math.round(P.vy), cl, up, spd, k, upk, prop,
    P.tool === 'bar' ? -1 : P.weapon, f, c ? SYNC.nid(c) : 0, pl ? game.planes.indexOf(pl) : -1, Math.round(P.hp), heatLevel(),
    Math.round(cam3.eye[0]), Math.round(cam3.eye[2]), Math.round(angNorm(cam3.yaw + cam3.orbit) * 1000), Math.round(cam3.fogE), P.punchN || 0];
};
SYNC.packPlane = (p, i) => [i, Math.round(p.x), Math.round(p.y), Math.round(p.z * 10), Math.round(angNorm(p.a) * 1000), Math.round(p.pitch * 1000), Math.round(p.roll * 1000), Math.round(p.v),
  (p.dead ? 1 : 0) | (p.air ? 2 : 0) | (player.plane === p ? 4 : 0) | (p.abLit ? 8 : 0), Math.round(((p.prop || 0) % 100) * 100) / 100, Math.round((p.gear === undefined ? 1 : p.gear) * 100),
  Math.round((p.thr || 0) * 100), Math.round(p.hp || 0), p.ep || 1, Math.round((p.spool || 0) * 100), Math.round((p.ab || 0) * 100)];
// this player's packet: themselves, everything they own (the host: all but the city, which goes in the world), their
// planes and helicopter, and the last second and a half of what they did (events; each is sent several times over,
// and taken once)
SYNC.packP = () => {
  SYNC.tables();
  const now = NET.now(), C = [], H = [], L = [];
  for (const c of game.cars) if (!NET.host || !SYNC.ambient(c)) C.push(SYNC.packCar(c));
  for (const p of game.peds) if (!NET.host || !SYNC.ambientPed(p)) H.push(SYNC.packPed(p));
  (game.planes || []).forEach((p, i) => { if (p.own) L.push(SYNC.packPlane(p, i)); });
  SYNC.ev = SYNC.ev.filter(x => now - x.t < 1500);
  const pk = { t: Math.round(now), s: NET.sid, n: NET.name, P: SYNC.packMe(), C, H, L, E: SYNC.ev.slice(-60).map(x => x.e) };
  if (heli.on) pk.X = [Math.round(heli.x), Math.round(heli.y), Math.round(heli.alt || 230), Math.round(angNorm(heli.a) * 1000), Math.round(heli.rot * 10) % 6283];
  SYNC.remember();
  return pk;
};
// the host's world: the city's things near any other player (nobody needs the rest), the clock, the trains. Cars
// every time; people every other time; things standing still every sixth time
SYNC.packW = () => {
  SYNC.tables();
  const now = NET.now(), n = ++SYNC.wN, all = n % 6 === 0, people = n % 2 === 0, C = [], H = [];
  const near = (x, y) => { for (const rp of SYNC.rps.values()) { const R = Math.max(1600, (rp.fog || 1900) + 500); if (Math.abs(x - rp.ex) < R && Math.abs(y - rp.ey) < R) return true; if (Math.abs(x - rp.x) < R && Math.abs(y - rp.y) < R) return true; } return false; };
  for (const c of game.cars) if (SYNC.ambient(c) && (all || !c.sleep) && near(c.x, c.y)) C.push(SYNC.packCar(c));
  if (people) for (const p of game.peds) if (SYNC.ambientPed(p) && near(p.x, p.y)) H.push(SYNC.packPed(p));
  const R = FILL.trains ? FILL.trains.map(t => [Math.round(t.s0 * 10) / 10, t.dir, Math.round(t.v * 10) / 10, Math.round((t.wait || 0) * 10) / 10]) : [];
  SYNC.remember();
  return { t: Math.round(now), s: NET.sid, K: Math.round(game.clock * 10000) / 10000, Y: CYCLE.run ? 1 : 0, S: CYCLE.speed, C, H: people ? H : null, R };
};
// every thing of ours with a network id, by its id (so a packet about one of them is found quickly)
SYNC.remember = () => {
  const M = SYNC.mine; M.clear();
  for (const c of game.cars) if (c.nid) M.set(c.nid, c);
  for (const p of game.peds) if (p.nid) M.set(p.nid, p);
};

// ---------- what this game hears ----------
SYNC.take = (uid, P, pk, ch) => {
  SYNC.tables();
  const t = pk.t;
  if (ch === 'w') {
    if (typeof pk.K === 'number') SYNC.clockAt = { k: pk.K, at: NET.now(), run: pk.Y, sp: pk.S || 1 };
    if (pk.R) SYNC.trains = { R: pk.R, at: NET.now() };
    for (const r of pk.C || []) SYNC.carRec(uid, r, t, 'w');
    if (pk.H) for (const r of pk.H) SYNC.pedRec(uid, r, t, 'wp');
    if (!NET.synced) { NET.synced = true; netLoadHide(); }
    return;
  }
  for (const r of pk.C || []) SYNC.carRec(uid, r, t, 'p');
  for (const r of pk.H || []) SYNC.pedRec(uid, r, t, 'p');
  for (const r of pk.L || []) SYNC.planeRec(uid, r, t);
  if (pk.P) SYNC.meRec(uid, pk.P, t, pk.n);
  const h = SYNC.helis.get(uid);
  if (pk.X) { const H = h || { s: [] }; SYNC.helis.set(uid, H); SYNC.sample(H.s, t, [pk.X[0], pk.X[1], pk.X[2], pk.X[3] / 1000]); H.rotv = pk.X[4] / 10; H.seen = NET.now(); }
  else if (h) SYNC.helis.delete(uid);
  // events, oldest first, each once
  for (const e of pk.E || []) {
    if (!Array.isArray(e) || e[0] <= P.ev) continue;
    P.ev = e[0];
    if (e[2] && e[2] !== NET.uid) continue;
    try { SYNC.onEvent(uid, e[1], e.slice(3)); } catch (er) { console.warn('online event', e[1], er); }
  }
};
SYNC.sample = (S, t, v) => {
  if (S.length && t <= S[S.length - 1].t) return;
  S.push({ t, v });
  if (S.length > 8) S.shift();
};
// a car someone sent: theirs now (if it was ours, they have taken it: we let it go), a new mirror, or news of one
SYNC.carRec = (uid, r, t, ch) => {
  const nid = r[0], ep = r[14] || 1;
  const own = SYNC.mine.get(nid);
  if (own && game.cars.includes(own)) {
    if (ep > (own.ep || 1) || (ep === (own.ep || 1) && uid > NET.uid)) SYNC.yield(own, uid, ep);
    else return;
  }
  let m = SYNC.cars.get(nid);
  const type = SYNC.T[r[1]] || 'sedan';
  if (m && m.net.o !== uid) {
    if (ep < m.net.ep || (ep === m.net.ep && uid < m.net.o)) return;
    m.net.o = uid; m.net.s.length = 0; m.net.tk = NET.now();
  }
  if (m && m.type !== type) { SYNC.cars.delete(nid); m = null; }
  if (!m) {
    m = new Car(type, r[3], r[4], r[6] / 1000, SYNC.uncol(r[2]));
    m.nid = nid; m.z = r[5] / 10; m.net = { o: uid, ep, s: [], seen: 0, ch, f: r[11], tk: -1e9 };
    SYNC.cars.set(nid, m); SYNC.dirty = true;
  }
  const N = m.net;
  N.ep = ep; N.ch = ch; N.seen = NET.now(); N.f = r[11];
  SYNC.sample(N.s, t, [r[3], r[4], r[5] / 10, r[6] / 1000, r[7], r[8], r[9] / 100, r[10] / 100]);
  const col = SYNC.uncol(r[2]); if (m.color !== col) m.repaint(col);
  m.stripe = r[13] === -1 ? undefined : SYNC.uncol(r[13]);
  const f = r[11];
  m.health = r[12] / 1000 * m.maxHp;
  if ((f & CF.dead) && !m.dead) { m.dead = true; m.deadAt = game.time; m.siren = false; }
  else if (!(f & CF.dead) && m.dead) { m.dead = false; m.deadAt = 0; }
  m.siren = !!(f & CF.siren); m.braking = !!(f & CF.brake); m.boosting = !!(f & CF.boost); m.fire = f & CF.fire ? 1 : 0;
  m.drowned = !!(f & CF.drown); m.parked = !!(f & CF.park); m.slip = f & CF.slip ? 0.5 : 0; m.cop = !!(f & CF.cop); m.bus = !!(f & CF.bus); m.sleep = !!(f & CF.sleep);
  const x = r[15];
  if (x) { m.turret = x[0] / 1000; m.elev = x[1] / 1000; m.recoil = x[2] / 100; m.crush = x[3] / 100; }
};
SYNC.pedRec = (uid, r, t, ch) => {
  const nid = r[0], ep = r[14] || 1;
  const own = SYNC.mine.get(nid);
  if (own && game.peds.includes(own)) {
    if (ep > (own.ep || 1) || (ep === (own.ep || 1) && uid > NET.uid)) SYNC.yield(own, uid, ep);
    else return;
  }
  let m = SYNC.peds.get(nid);
  if (m && m.net.o !== uid) {
    if (ep < m.net.ep || (ep === m.net.ep && uid < m.net.o)) return;
    m.net.o = uid; m.net.s.length = 0; m.net.tk = NET.now();
  }
  if (!m) {
    m = new Ped(clamp(Math.floor(r[1] / T), 0, MAP - 1), clamp(Math.floor(r[2] / T), 0, MAP - 1));
    m.x = r[1]; m.y = r[2]; m.dir = r[4] / 100; m.nid = nid;
    m.net = { o: uid, ep, s: [], seen: 0, ch, f: r[13], tk: -1e9 };
    const cols = typeof r[11] === 'number' ? [r[11] % 256, Math.floor(r[11] / 256) % 256, Math.floor(r[11] / 65536) % 256, Math.floor(r[11] / 16777216) % 256].map(i => SYNC.PAL[i] || '#888888') : r[11];
    [m.skin, m.shirt, m.pants, m.hair] = cols;
    const v = m.av = animVary(m), b = r[12];
    v.hs = Math.floor(b / 100000) / 100; v.girth = (Math.floor(b / 100) % 1000) / 100; v.flags = b % 100;
    SYNC.peds.set(nid, m); SYNC.dirty = true;
  }
  const N = m.net;
  N.ep = ep; N.ch = ch; N.seen = NET.now(); N.f = r[13];
  SYNC.sample(N.s, t, [r[1], r[2], r[3] / 10, r[4] / 100, r[16], r[17]]);
  m.cop = !!(r[13] & PF.cop);
  m.state = PED_ST[r[18]] || 'walk';
  m.animForce = SYNC.CL[r[5]] || 'idle'; m.animUp = r[6] ? SYNC.UP[r[6] - 1] : null; m.animSpd = r[7]; m.animK = r[8] / 100; m.animUpK = r[9] / 100;
  m.animProp = Math.floor(r[10] / 10); m.animDroop = r[10] % 10;
  m.say = r[15] ? 0.5 : 0; if (r[15]) m.sayText = r[15];
  // (a dog on a lead: its coat and size from its owner's game; here it simply follows)
  if (r[19] && !m.dog) {
    const ci = (r[19] % 10) - 1, s = Math.floor(r[19] / 10) / 100, c = DOG_COLS[clamp(ci, 0, DOG_COLS.length - 1)];
    m.dog = { x: m.x - Math.cos(m.dir) * 9, y: m.y - Math.sin(m.dir) * 9, dir: m.dir, vx: 0, vy: 0, seed: nid % 9, hs: s || 1, girth: s || 1, ci, cols: [packCol(c[0]), packCol(c[0]), packCol(c[1]), packCol(c[1])] };
  } else if (!r[19]) m.dog = null;
};
// another player: their figure (when on foot), and what they are in
SYNC.meRec = (uid, r, t, name) => {
  let o = SYNC.rps.get(uid);
  const pl = (NET.info && NET.info.pl && NET.info.pl[uid]) || {};
  if (!o) {
    o = { uid, x: r[0], y: r[1], z: r[2] / 10, dir: r[3] / 1000, vx: 0, vy: 0, skin: player.skin, pants: player.pants, hair: player.hair, shirt: '#ffffff', s: [], name: '' };
    o.av = animVary(player); o.av.flags = 16;
    SYNC.rps.set(uid, o);
  }
  o.name = name || pl.n || 'Player'; o.slot = pl.s || 0; o.shirt = SLOT_COLS[o.slot % SLOT_COLS.length]; o.seen = NET.now();
  SYNC.sample(o.s, t, [r[0], r[1], r[2] / 10, r[3] / 1000, r[4], r[5]]);
  o.animForce = SYNC.CL[r[6]] || 'idle'; o.animUp = r[7] ? SYNC.UP[r[7] - 1] : null; o.animSpd = r[8]; o.animK = r[9] / 100; o.animUpK = r[10] / 100;
  o.animProp = Math.floor(r[11] / 10); o.animDroop = r[11] % 10;
  o.weapon = r[12]; o.f = r[13]; o.carId = r[14]; o.planeI = r[15]; o.hp = r[16]; o.stars = r[17];
  o.ex = r[18]; o.ey = r[19]; o.yaw = r[20] / 1000; o.fog = r[21];
  if ((r[22] || 0) !== o.punchN) { o.punchN = r[22] || 0; if (o.an && o.animForce === 'punch') o.an.clip = ''; }
  o.state = o.f & MF.down ? 'down' : 'walk';
};
SYNC.planeRec = (uid, r, t) => {
  const p = (game.planes || [])[r[0]];
  if (!p) return;
  const ep = r[13] || 1;
  if (p.own) {
    if (ep > (p.ep || 1) || (ep === (p.ep || 1) && uid > NET.uid)) { p.own = false; if (player.plane === p) SYNC.kick(); }
    else return;
  }
  if (p.net && p.net.o !== uid && (ep < p.net.ep || (ep === p.net.ep && uid < p.net.o))) return;
  if (!p.net || p.net.o !== uid) p.net = { o: uid, ep, s: [], seen: 0 };
  const N = p.net;
  N.ep = ep; N.seen = NET.now(); N.f = r[8];
  SYNC.sample(N.s, t, [r[1], r[2], r[3] / 10, r[4] / 1000, r[5] / 1000, r[6] / 1000, r[7]]);
  p.dead = !!(r[8] & 1); p.air = !!(r[8] & 2); p.abLit = !!(r[8] & 8); p.prop = r[9]; p.gear = r[10] / 100; p.thr = r[11] / 100; p.hp = r[12];
  if (p.type === 'fighter') { p.spool = r[14] / 100; p.ab = r[15] / 100; }
};

// ---------- every frame: the mirrors moved to where their owners say ----------
// (interp: the samples around render time t, blended; past the newest, carried on along the speed in slots vx, vy)
const _iv = new Float64Array(8);
SYNC.interp = (S, t, n, ang, vx) => {
  if (!S.length) return null;
  let i = S.length - 1;
  while (i > 0 && S[i - 1].t > t) i--;
  const b = S[i], a = i > 0 ? S[i - 1] : null;
  if (a && t >= a.t && t <= b.t) {
    const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
    for (let k = 0; k < n; k++) _iv[k] = ang && ang.includes(k) ? a.v[k] + angNorm(b.v[k] - a.v[k]) * f : a.v[k] + (b.v[k] - a.v[k]) * f;
    return _iv;
  }
  for (let k = 0; k < n; k++) _iv[k] = b.v[k];
  const last = S[S.length - 1];
  if (t > last.t && vx >= 0) { const dt = Math.min(250, t - last.t) / 1000; _iv[0] = last.v[0] + last.v[vx] * dt; _iv[1] = last.v[1] + last.v[vx + 1] * dt; }
  return _iv;
};
const ANG_CAR = [3], ANG_PED = [3], ANG_PL = [3, 4, 5];
SYNC.frame = dt => {
  if (!NET.on) return;
  const now = NET.now();
  for (const P of NET.peers.values()) if (P.off !== null) P.off -= dt * 0.5; // (half a millisecond a second: following a slow clock)
  const rt = (uid, d) => { const P = NET.peers.get(uid); return P && P.off !== null ? now + P.off - d : -1e12; };
  for (const [nid, c] of SYNC.cars) {
    const ttl = c.net.f & CF.sleep ? 4000 : c.net.ch === 'w' ? 1600 : 1200;
    if (now - c.net.seen > ttl || !NET.peers.has(c.net.o)) { SYNC.drop(SYNC.cars, nid); continue; }
    const v = SYNC.interp(c.net.s, rt(c.net.o, SYNC.DELAY[c.net.ch]), 8, ANG_CAR, 4);
    if (!v) continue;
    c.x = v[0]; c.y = v[1]; c.z = v[2]; c.a = v[3]; c.vx = v[4]; c.vy = v[5]; c.w = v[6]; c.steer = v[7];
    c.u = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a); c.vz = 0;
  }
  for (const [nid, p] of SYNC.peds) {
    if (now - p.net.seen > (p.net.ch === 'wp' ? 2200 : 1400) || !NET.peers.has(p.net.o)) { SYNC.drop(SYNC.peds, nid); continue; }
    const v = SYNC.interp(p.net.s, rt(p.net.o, SYNC.DELAY[p.net.ch]), 6, ANG_PED, 4);
    if (!v) continue;
    p.x = v[0]; p.y = v[1]; p.z = v[2]; p.dir = v[3]; p.vx = v[4]; p.vy = v[5];
    if (p.dog) dogFollow(p, dt);
  }
  for (const [uid, o] of SYNC.rps) {
    if (now - o.seen > 6000) { SYNC.rps.delete(uid); continue; }
    const v = SYNC.interp(o.s, rt(uid, SYNC.DELAY.p), 6, ANG_PED, 4);
    if (v) { o.x = v[0]; o.y = v[1]; o.z = v[2]; o.dir = v[3]; o.vx = v[4]; o.vy = v[5]; }
    o.car = o.f & MF.car ? SYNC.cars.get(o.carId) || null : null;
    o.plane = o.f & MF.plane ? (game.planes || [])[o.planeI] || null : null;
  }
  for (const p of game.planes || []) {
    if (!p.net) continue;
    if (now - p.net.seen > 3000 || !NET.peers.has(p.net.o)) { p.net = null; continue; }
    const v = SYNC.interp(p.net.s, rt(p.net.o, SYNC.DELAY.p), 7, ANG_PL, -1);
    if (v) { p.x = v[0]; p.y = v[1]; p.z = v[2]; p.a = v[3]; p.pitch = v[4]; p.roll = v[5]; p.v = v[6]; p.vz = 0; }
  }
  for (const [uid, h] of SYNC.helis) {
    if (now - h.seen > 3000) { SYNC.helis.delete(uid); continue; }
    const v = SYNC.interp(h.s, rt(uid, SYNC.DELAY.p), 4, [3], -1);
    if (v) { h.x = v[0]; h.y = v[1]; h.alt = v[2]; h.a = v[3]; }
    h.rot = (h.rot || 0) + dt * 32;
  }
  if (SYNC.dirty) { SYNC.dirty = false; SYNC.carArr = [...SYNC.cars.values()]; SYNC.pedArr = [...SYNC.peds.values()]; }
  // the host's clock and trains (here, between the host's packets, they run on by themselves)
  if (!NET.host && SYNC.clockAt) {
    const C = SYNC.clockAt, slow = C.k > 17 && C.k < 19.5 ? 0.5 : 1, since = (now - C.at) / 1000;
    game.clock = (C.k + (C.run ? since * 24 / (DAY_MINUTES * 60) * slow * C.sp : 0) + 24) % 24; CYCLE.run = false;
  }
};
SYNC.drop = (M, nid) => {
  const o = M.get(nid);
  M.delete(nid); SYNC.dirty = true;
  if (o && lock.t === o) { lock.t = null; lock.manual = false; }
  if (o && game.attract && game.attract.car === o) game.attract.car = null;
};
// a player left: everything of theirs goes
SYNC.dropPeer = uid => {
  for (const [nid, c] of SYNC.cars) if (c.net.o === uid) SYNC.drop(SYNC.cars, nid);
  for (const [nid, p] of SYNC.peds) if (p.net.o === uid) SYNC.drop(SYNC.peds, nid);
  for (const p of game.planes || []) if (p.net && p.net.o === uid) p.net = null;
  SYNC.rps.delete(uid); SYNC.helis.delete(uid); NET.peers.delete(uid);
};
// the trains on the host's timetable (FILL.update calls this instead of running them here)
SYNC.trainsHere = dt => {
  const S = SYNC.trains;
  if (!S || !FILL.trains) return;
  FILL.trains.forEach((t, i) => {
    const r = S.R[i]; if (!r) return;
    if (S.used !== S.at) { // (a fresh word from the host: jump there if far off, else ease toward it)
      const ds = r[0] - t.s0;
      t.s0 = Math.abs(ds) > 60 ? r[0] : t.s0 + ds * 0.5; t.dir = r[1]; t.v = r[2]; t.wait = r[3];
    }
    if (t.wait <= 0) t.s0 += (t.main ? -1 : t.dir) * t.v * dt;
    FILL.placeTrain(t);
    if (t.main && t.v > 4) FILL.trainHits(t);
  });
  S.used = S.at;
};

// ---------- taking things over ----------
SYNC.canClaim = (o, why) => {
  const N = o.net;
  if (!N) return true;
  const car = o instanceof Car, amb = car ? N.f & CF.amb : N.f & PF.amb;
  if (!amb) return false;
  if (car && (N.f & CF.drv)) return false;
  if (why === 'enter') return true;
  if (car && (N.f & CF.bus)) return false;
  return NET.now() - (N.tk || -1e9) > 1500;
};
// o, a mirror, becomes ours: into the game's own list, run from here on (traffic finds its lane again, people pick up
// where they were), and its old owner is told
SYNC.claim = (o, why) => {
  if (!o || !o.net) return true;
  if (!NET.on || !SYNC.canClaim(o, why)) return false;
  const N = o.net, car = o instanceof Car, ep = (N.ep || 1) + 1;
  (car ? SYNC.cars : SYNC.peds).delete(o.nid); SYNC.dirty = true;
  delete o.net; o.ep = ep;
  if (car) {
    game.cars.push(o);
    o.parked = !!(N.f & CF.park); o.sleep = false; o.touched = true; o.ai = null; o.fire = N.f & CF.fire ? 3 : 0;
    if (o.dead) o.deadAt = game.time;
    else if (N.f & CF.tr) SYNC.lane(o);
  } else {
    game.peds.push(o);
    for (const k of ['animForce', 'animUp', 'animSpd', 'animK', 'animUpK', 'animProp', 'animDroop']) delete o[k];
    { const dog = o.dog; pedMind(o); o.dog = dog; } // (a character of their own from here; their dog, or none, as they were)
    o.rx = null; o.cross = null; o.rt = null;
    if (o.state === 'down') o.t = 0;
    else if (o.state === 'flee') { o.fvx = o.vx || 60; o.fvy = o.vy || 0; o.t = 2; }
    else { o.state = 'return'; o.t = 0; }
  }
  SYNC.mine.set(o.nid, o);
  SYNC.emit('tk', N.o, o.nid, ep);
  return true;
};
// ours, but someone else has taken it: into the mirrors (out of it first if we were driving it)
SYNC.yield = (o, uid, ep) => {
  const car = o instanceof Car, L = car ? game.cars : game.peds, i = L.indexOf(o);
  if (i >= 0) L.splice(i, 1);
  if (car && player.car === o) SYNC.kick();
  if (car) { o.ai = null; o.player = false; }
  else o.rx = null;
  o.net = { o: uid, ep, s: [], seen: NET.now(), ch: 'p', f: 0, tk: NET.now() };
  (car ? SYNC.cars : SYNC.peds).set(o.nid, o); SYNC.dirty = true; SYNC.mine.delete(o.nid);
  if (game.attract && game.attract.car === o) game.attract.car = null;
};
// out of a car (or plane) that has just become someone else's
SYNC.kick = () => {
  const c = player.car, pl = player.plane;
  if (c) {
    exitCar();
    if (player.car === c) { player.car = null; c.player = false; player.x = c.x + Math.sin(c.a) * (c.wid / 2 + 9); player.y = c.y - Math.cos(c.a) * (c.wid / 2 + 9); player.z = c.z; }
  }
  if (pl) { player.plane = null; pl.pilot = false; player.x = pl.x; player.y = pl.y; player.z = pl.z; }
  toast('Someone else took it', 2.5);
};
// a traffic car taken over: the nearest lane going its way, at its height, and a driver to drive it on
SYNC.lane = c => {
  const W = world, gx = Math.floor(c.x / W.EG), gy = Math.floor(c.y / W.EG), ca = Math.cos(c.a), sa = Math.sin(c.a), q = [0, 0, 0, 0, 0];
  // (out to 90 away: a car taken in the middle of a junction is off every lane, and drives on into the nearest)
  let best = null, bd = 90;
  for (let cy = gy - 1; cy <= gy + 1; cy++) for (let cx = gx - 1; cx <= gx + 1; cx++) {
    if (cx < 0 || cy < 0 || cx >= W.EGN || cy >= W.EGN) continue;
    for (const id of W.eGrid[cy * W.EGN + cx]) {
      const e = W.edges[id], P = e.pts;
      for (let i = 0; i + 1 < P.length; i++) {
        const [d, t] = segDist(c.x, c.y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
        if (d > e.lanes * e.laneW + 90) continue;
        const s = e.cum[i] + (e.cum[i + 1] - e.cum[i]) * t;
        edgeSample(e, s, q);
        if (Math.abs(q[4] - c.z) > 10) continue;
        const fwd = q[2] * ca + q[3] * sa > 0;
        if (!canDrive(e, fwd)) continue;
        const sd = fwd ? s : e.len - s;
        for (let lane = 0; lane < e.lanes; lane++) {
          lanePoint(e, fwd, lane, sd, q);
          const dd = Math.hypot(q[0] - c.x, q[1] - c.y);
          if (dd < bd) { bd = dd; best = { e, fwd, lane, s: sd }; }
        }
      }
    }
  }
  if (!best) { c.ai = null; return; }
  const ra = W.nodes[best.fwd ? best.e.a : best.e.b].r;
  c.ai = new TrafficAI(c, best.e, best.fwd, best.lane, clamp(best.s, Math.min(ra, best.e.len - 1), Math.max(0, best.e.len - 1)));
};
// what to take along with a person someone has pointed a gun at: those standing close by take it badly too
SYNC.claimNear = (x, y, r) => { for (const p of SYNC.pedArr.slice()) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r && SYNC.canClaim(p, 'near')) SYNC.claim(p, 'near'); };
SYNC.claimPlane = p => {
  const i = game.planes.indexOf(p);
  if (p.net) { p.ep = Math.max(p.ep || 1, p.net.ep || 1) + 1; SYNC.emit('tp', p.net.o, i, p.ep); p.net = null; }
  else if (!p.own) p.ep = (p.ep || 1) + 1;
  p.own = true;
};
SYNC.planeBusy = p => !!(p.net && (p.net.f & 4));

// ---------- events: what a player did, told to the others ----------
SYNC.emit = (type, to, ...a) => {
  if (!NET.on || SYNC.remote) return;
  SYNC.ev.push({ t: NET.now(), e: [++SYNC.evSeq, type, to || 0, ...a] });
};
// a shot's tracer, told to everyone (at most a dozen a second: past that the others see most of them)
SYNC.shot = (x0, y0, x1, y1, z0, z1, wi, cop) => {
  if (!NET.on || SYNC.remote) return;
  const s = Math.floor(game.time);
  if (s !== SYNC.shotT) { SYNC.shotT = s; SYNC.shotN = 0; }
  if (++SYNC.shotN > 12) return;
  SYNC.emit('sh', 0, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), Math.round(z0), Math.round(z1), wi, cop ? 1 : 0);
};
SYNC.onEvent = (uid, type, a) => {
  SYNC.remote = true;
  try {
    switch (type) {
      case 'tk': { // something of ours taken over
        const o = SYNC.mine.get(a[0]) || game.cars.find(c => c.nid === a[0]) || game.peds.find(p => p.nid === a[0]);
        if (o && (a[1] > (o.ep || 1) || (a[1] === (o.ep || 1) && uid > NET.uid))) SYNC.yield(o, uid, a[1]);
        break;
      }
      case 'tp': { const p = game.planes[a[0]]; if (p && p.own && a[1] >= (p.ep || 1)) { p.own = false; if (player.plane === p) SYNC.kick(); p.net = { o: uid, ep: a[1], s: [], seen: NET.now() }; } break; }
      case 'ph': { const p = game.planes[a[0]]; if (p && p.net && p.net.o === uid) { p.net = null; p.reset(); } break; }
      case 'hc': { // one of our cars hit by someone else's shot
        const c = SYNC.mine.get(a[0]);
        if (!(c instanceof Car) || !game.cars.includes(c) || c.dead) break;
        c.damage(a[1]);
        if (a[4]) { const k = a[4] * 1300 / c.mass; c.vx += a[2] / 100 * k; c.vy += a[3] / 100 * k; c.sleep = false; }
        if (a[5]) { c.vx *= 0.3; c.vy *= 0.3; c.w *= 0.3; }
        if (a[1] * CAR_DMG >= c.maxHp) explode(c);
        break;
      }
      case 'hp': { // one of our people hit
        const p = SYNC.mine.get(a[0]);
        if (!(p instanceof Ped) || !game.peds.includes(p)) break;
        const dx = a[2] / 100, dy = a[3] / 100;
        if (a[1] === 'knock') { p.vx = dx * 120; p.vy = dy * 120; p.knock(null, a[4]); }
        else if (a[1] === 'punch' && (p.hp === undefined ? PED_HP : p.hp) - a[4] > 0) { p.hp = (p.hp === undefined ? PED_HP : p.hp) - a[4]; p.vx = dx * 90; p.vy = dy * 90; }
        else { p.hp = PED_HP; p.shot(dx, dy, false); }
        break;
      }
      case 'hu': { // we were hit (a shot, a punch, a car)
        if (game.fade || player.plane) break;
        if (a[3] && !player.car) { player.vx += a[1] / 100 * 90; player.vy += a[2] / 100 * 90; knockPlayer(null, 200); }
        hurtPlayer(a[0]);
        break;
      }
      case 'hpl': { const p = game.planes[a[0]]; if (p && p.own && !p.dead) { p.hp = (p.hp === undefined ? 70 : p.hp) - a[1]; if (p.hp <= 0) crashPlane(p); } break; }
      case 'hh': if (HELIS.some(h => h.on)) hitHeli(a[0], a[1] === undefined ? PP.x : a[1], a[2] === undefined ? PP.y : a[2]); break;
      case 'bo': explodeArea(a[0], a[1], a[2], a[3], null); break;
      case 'bl': blast(a[0], a[1], a[2], a[3], a[4], a[5], a[6]); break;
      case 'fx': fxBoom(a[0], a[1], a[2], a[3]); sfxExplosion(a[0], a[1]); break;
      case 'sh': {
        const w = WEAPONS[a[6]] || null;
        if (tracers.length < 80) tracers.push({ x0: a[0], y0: a[1], x1: a[2], y1: a[3], z0: a[4], z1: a[5], t: (w && w.tt) || 0.07, max: (w && w.tt) || 0.07, cop: !!a[7], col: w && w.tc, wid: w && w.tw });
        addPart('flash', a[0], a[1], 0, 0, 0.06, (w && w.flash) || 8, '', true, 0, 0);
        if (game.time - lastShotSnd > 0.035) { lastShotSnd = game.time; sfxShot(w ? w.snd : 0, a[0], a[1]); }
        for (const p of game.peds) if (p.state !== 'down' && p.state !== 'flee' && Math.abs(p.x - a[2]) < 220 && Math.abs(p.y - a[3]) < 220) p.scare(a[2], a[3], rr(2, 3.5));
        break;
      }
      case 'gr': grenades.push({ ghost: true, x: a[0], y: a[1], vx: a[2], vy: a[3], t: 0, T: a[4], h: 0, z: a[5] || 0, vz: a[6] || 0, shell: !!a[7], w: WEAPONS[6] || WEAPONS[0] }); break;
      case 'nk': NUKE.boom(a[0], a[1], a[2], true); break;
      case 'tf': { const c = SYNC.cars.get(a[0]); if (c) { const ang = a[1] / 1000; tankBlastFx(c, STL_M1.muzzle(c), ang); sfxShot(TANK_GUN.snd, c.x, c.y); } break; }
    }
  } finally { SYNC.remote = false; }
};

// ---------- the host: spawning round every player ----------
// where the players are: you, and everyone else (on foot, or their car or plane)
SYNC.foci = () => {
  const F = [{ x: game.fx, y: game.fy, rp: null }];
  if (NET.on && NET.host) for (const o of SYNC.rps.values()) if (!(o.f & MF.inside)) { const v = o.car || o.plane || o; F.push({ x: v.x, y: v.y, rp: o }); }
  return F;
};
// how near the nearest player is
SYNC.nearD = (x, y) => { let d = Math.hypot(x - game.fx, y - game.fy); for (const o of SYNC.rps.values()) { const v = o.car || o.plane || o; d = Math.min(d, Math.hypot(x - v.x, y - v.y)); } return d; };
// could another player see this point? (their camera: where it is, which way it looks, how far its haze reaches)
SYNC.sees = (o, x, y, m) => {
  m = m || 0;
  const dx = x - o.ex, dy = y - o.ey, d = Math.hypot(dx, dy), far = (o.fog || 1900) * 0.88 + m;
  if (d > far) return false;
  if (o.f & MF.top) return true;
  if (d < 60 + m) return true;
  const da = Math.abs(angNorm(Math.atan2(dy, dx) - o.yaw));
  return da < 1.15 + Math.atan2(m + 22, d);
};
// seen by anyone at all: you, or another player
SYNC.seenAny = (x, y, m) => { if (onScreen(x, y, m)) return true; for (const o of SYNC.rps.values()) if (SYNC.sees(o, x, y, m)) return true; return false; };
// run fn as if the player at F were the one it is all round
// (and while it runs, "out of sight" means out of everyone's sight: SEE.any makes onScreen ask SYNC.seenAny)
SYNC.withFocus = (F, fn) => {
  const fx = game.fx, fy = game.fy, px = PP.x, py = PP.y;
  game.fx = F.x; game.fy = F.y; SEE.any = true;
  if (F.rp) { PP.x = F.x; PP.y = F.y; }
  try { fn(); } finally { game.fx = fx; game.fy = fy; SEE.any = false; PP.x = px; PP.y = py; }
};
// how many of a kind are near a point (the host's own, and what other players have taken over)
SYNC.countNear = (x, y, R, own, mirror) => {
  let n = 0;
  for (const o of own) if (Math.abs(o.x - x) < R && Math.abs(o.y - y) < R) n++;
  for (const o of mirror) if (Math.abs(o.x - x) < R && Math.abs(o.y - y) < R) n++;
  return n;
};

// ---------- the mirrors in the game's own workings ----------
// collisions: our cars against the mirrors. A thing that can be taken over is taken at the first touch, so both cars
// are run here and the crash is the same for everyone; anything else (another player's car, someone's police) pushes
// only our car, and its owner's game pushes theirs. Mirrors run into us on foot; our cars knock mirror people down.
SYNC.collide = (cars, foot) => {
  const M = SYNC.carArr, n = cars.length;
  if (M.length) for (const m of M.slice()) {
    if (!m.net) continue;
    for (let k = 0; k < n; k++) {
      const c = cars[k];
      if (!m.net) break;
      const R = (c.len + m.len) * 0.5 + 2, dx = m.x - c.x, dy = m.y - c.y;
      if (dx * dx + dy * dy > R * R || Math.abs(c.z - m.z) > 22) continue;
      if (c.speed > 25 && SYNC.canClaim(m, 'bump') && SYNC.claim(m, 'bump')) { carCar(c, m); break; }
      const s = [m.x, m.y, m.vx, m.vy, m.w];
      carCar(c, m);
      [m.x, m.y, m.vx, m.vy, m.w] = s;
    }
    if (m.net && foot && !(m === player.bailCar && game.time - player.bailT < 1.2)) { const hit = carHitsBody(m, player); if (hit > 90) { if (player.fling) flingHit(hit); else knockPlayer(m, hit); } }
    if (m.net) for (const p of game.peds) { const hit = carHitsBody(m, p); if (hit) p.knock(m, hit); }
  }
  if (SYNC.pedArr.length) for (const p of SYNC.pedArr.slice()) {
    for (let k = 0; k < n; k++) {
      const c = cars[k];
      if (Math.abs(p.x - c.x) > c.len || Math.abs(p.y - c.y) > c.len || p.state === 'down') continue;
      const s = [p.x, p.y, p.vx, p.vy], hit = carHitsBody(c, p);
      if (!hit) continue;
      if (SYNC.claim(p, 'hit')) { p.knock(c, hit); break; }
      [p.x, p.y, p.vx, p.vy] = s;
      const d = Math.hypot(c.vx, c.vy) || 1;
      SYNC.emit('hp', p.net.o, p.nid, 'knock', Math.round(c.vx / d * 100), Math.round(c.vy / d * 100), Math.round(hit));
      if (c.player) crime(p.cop ? 'rampolice' : 'hitrun');
      break;
    }
  }
};
// traffic looking ahead (scanAhead's test) sees the mirrors and the other players on foot too
SYNC.scan = test => {
  for (const o of SYNC.carArr) if (o.z < 20) test(o.x, o.y, o.wid * 0.5 + 4, o.net && (o.net.f & CF.drv) ? 'player' : 'car');
  for (const p of SYNC.pedArr) if (p.state !== 'flee' && p.state !== 'down') test(p.x, p.y, 6, 'ped');
  for (const o of SYNC.rps.values()) if (!o.car && !o.plane && !(o.f & MF.inside)) test(o.x, o.y, 6, 'player');
};
// the other players on foot, as targets and for shots (not inside, not in a vehicle)
SYNC.figures = () => { const L = []; for (const o of SYNC.rps.values()) if (!(o.f & (MF.car | MF.plane | MF.inside | MF.out))) L.push(o); return L; };
SYNC.isRp = o => !!o && SYNC.rps.get(o.uid) === o;
SYNC.alive = o => {
  if (o instanceof Car) return game.cars.includes(o) || (!!o.net && SYNC.cars.get(o.nid) === o);
  if (o instanceof Ped) return game.peds.includes(o) || (!!o.net && SYNC.peds.get(o.nid) === o);
  return SYNC.isRp(o) && !(o.f & (MF.car | MF.plane | MF.inside | MF.out));
};
// a hit on something of someone else's: tell its owner, and do what our side of it does (sparks, the crime)
SYNC.hit = (o, kind, dmg, dx, dy, w) => {
  if (kind === 'car') {
    SYNC.emit('hc', o.net.o, o.nid, Math.round(dmg), Math.round(dx * 100), Math.round(dy * 100), w && w.kick ? Math.round(w.kick) : 0, w && w.stall ? 1 : 0);
    if (o.cop && !o.dead && game.time - copShotT > 0.6) { copShotT = game.time; crime('shootcop'); }
  } else if (kind === 'ped') {
    SYNC.emit('hp', o.net.o, o.nid, w && w.melee ? 'punch' : 'shot', Math.round(dx * 100), Math.round(dy * 100), Math.round(dmg));
    crime(o.cop ? 'shootcop' : 'assault');
  } else if (kind === 'rp') {
    SYNC.emit('hu', o.uid, Math.round(dmg * (w && w.melee ? 1.2 : 0.6)), Math.round(dx * 100), Math.round(dy * 100), w && (w.melee || w.kick) ? 1 : 0);
    crime('assault');
  } else if (kind === 'plane') SYNC.emit('hpl', o.net.o, game.planes.indexOf(o), Math.round(dmg));
};

// ---------- drawing the other players ----------
// their figures (drawPeds), each with the gun in their own hand
SYNC.drawFigures = (P) => {
  const E = cam3.eye;
  for (const o of SYNC.figures()) {
    const dx = o.x - E[0], dz = o.y - E[2];
    if (dx * dx + dz * dz > 1500 * 1500 || !onScreen(o.x, o.y, 20)) continue;
    const w = o.weapon === -1 ? 'bar' : clamp(o.weapon | 0, 0, WEAPONS.length - 1);
    if (!MESH.player[w]) MESH.player[w] = buildPedMesh(w === 'bar' ? PED_BAR : w, R3.plInst);
    animate(o);
    writePed(R3.plData, 0, o, o.z);
    gl.bindBuffer(gl.ARRAY_BUFFER, R3.plInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, R3.plData);
    const W = w === 'bar' ? PED_BAR : WEAPONS[w], gc = colOf(W.col || '#1b1d22'), tc = colOf(W.tc || W.col || '#1b1d22');
    gl.uniform3fv(P.u.uGunCol, gc); gl.uniform3fv(P.u.uGunTip, tc);
    gl.bindVertexArray(MESH.player[w].vao); gl.drawElementsInstanced(gl.TRIANGLES, MESH.player[w].count, gl.UNSIGNED_INT, 0, 1);
  }
};
// their helicopters
SYNC.drawHelis = (u, shadow) => {
  for (const h of SYNC.helis.values()) {
    if (h.x === undefined) continue;
    M4.model(R3.m, h.x, h.alt || 230, h.y, h.a || 0, 0, 0);
    gl.uniformMatrix4fv(u.uModel, false, R3.m); if (!shadow && u.uRotor) gl.uniform1f(u.uRotor, h.rot || 0);
    gl.bindVertexArray(MESH.heli.vao); gl.drawElements(gl.TRIANGLES, MESH.heli.count, gl.UNSIGNED_INT, 0);
  }
  if (!shadow && u.uRotor) gl.uniform1f(u.uRotor, 0);
};
// their names over them, in their colour, with their stars when wanted
SYNC.drawNames = () => {
  if (!NET.on) return;
  const s = clamp(view.hud * 1.15, 0.8, 1.2), E = cam3.eye;
  ctx.font = '800 ' + Math.round(13 * s) + 'px Overpass, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const o of SYNC.rps.values()) {
    if (o.f & MF.inside) continue;
    const v = o.plane || o.car || o, h = o.plane ? (v.z || 0) + 36 : o.car ? (v.z || 0) + (C3[v.type] ? C3[v.type][1] : 16) + 6 : (o.z || 0) + 22;
    const d = Math.hypot(v.x - E[0], v.y - E[2]);
    if (d > 2600 || !onScreen(v.x, v.y, 40)) continue;
    const q = w2s(v.x, h, v.y);
    if (q[2] <= 0) continue;
    q[1] -= 14 * s; // (just over their head, or the car's roof)
    const label = o.name + (o.stars ? '  ' + '\u2605'.repeat(o.stars) : ''), w = ctx.measureText(label).width + 16 * s, hh = 20 * s;
    ctx.globalAlpha = clamp(1.4 - d / 2200, 0.45, 1);
    ctx.fillStyle = 'rgba(14,10,26,0.72)'; rrect(ctx, q[0] - w / 2, q[1] - hh / 2, w, hh, 7 * s); ctx.fill();
    ctx.fillStyle = SLOT_COLS[o.slot % SLOT_COLS.length]; rrect(ctx, q[0] - w / 2, q[1] - hh / 2, 4 * s, hh, 2 * s); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, q[0] + 2 * s, q[1] + 0.5);
    ctx.globalAlpha = 1;
  }
};
// on the radar (blip from drawRadar) and the city map
SYNC.radar = blip => { for (const o of SYNC.rps.values()) { const v = o.plane || o.car || o; blip(v.x, v.y, SLOT_COLS[o.slot % SLOT_COLS.length], 4.5, true); } };
// Tab held: who is in the lobby, their stars, and its code
SYNC.listHud = () => {
  const el = $('onlinehud');
  const want = NET.on && game.state === 'play' && !!keys.Tab;
  if (el.hidden === !want) { if (!want) return; } else el.hidden = !want;
  if (!want || (SYNC.listT = (SYNC.listT || 0) + 1) % 15 !== 1) return;
  const rows = NET.players().map(p => {
    const o = SYNC.rps.get(p.uid), stars = p.uid === NET.uid ? heatLevel() : o ? o.stars : 0;
    return '<div><span class="ldot" style="background:' + SLOT_COLS[(p.s || 0) % SLOT_COLS.length] + '"></span>' + p.n.replace(/[<>&]/g, '') + (p.uid === NET.uid ? ' (you)' : '') + (NET.isHost(p.uid) ? ' (host)' : '') + '<i>' + '\u2605'.repeat(stars || 0) + '</i></div>';
  });
  el.innerHTML = '<h4>Lobby ' + NET.code + '</h4>' + rows.join('');
};
