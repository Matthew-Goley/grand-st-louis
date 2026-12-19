// ---------- the police: wanted states, seeing you, dispatch, the chase ----------
// Every number is in POLICE (04p_police_cfg.js). The radio, the music, the radar's and the map's marks and the
// debug overlay are in 06q_police_ui.js.
//
// The wanted level is POL (game.police): stars (0 to 5) and a meter toward the next star, and a state:
//   none      nobody is after you
//   reported  a witness phoned it in: one star, blinking; units go to where the crime was (POL.report), not to you
//   pursuit   a unit has seen you: they know where you are (POL.lkp, the last known place) while they see you
//             and for POLICE.scent seconds after; then
//   search    they look for you round where they lost you (POL.searchC, POL.searchR). Out of the circle or
//             hidden, POL.escapeT counts up; at POLICE.escapeTime[stars] every star goes at once.
// A crime only adds stars if a unit sees it (unitSees) or a witness phones it in (pedWitness, 05c_people.js).
// game.heat is kept as stars + meter * 0.99 every frame for everything that reads it; anything that writes
// game.heat straight (the tests, the debug panel) is taken up as if by addHeat (polSync).
const POL = {
  state: 'none', stars: 0, meter: 0, lkp: { x: 0, y: 0 }, lkpCar: null, lostT: 0, searchC: { x: 0, y: 0 }, searchR: 0, escapeT: 0, report: null,
  heatW: 0, seenNow: false, seenT: -99, noiseF: false, shotT: -99, hitCopT: -99, cover: null, hidden: false, alley: false, disguised: false, closeT: 0,
  spikes: [], pitT: -99, slowT: 0, slowAt: -99, boxT: 0, boxed: false, flowX: 1e9, flowY: 1e9, flowT: 0, surrender: null, debug: false, crimeAt: {},
};
const CRIMES = POLICE.crimes;

// ---- the stars, kept in step with game.heat ----
function polWrite() { game.heat = POL.stars >= 1 ? POL.stars + Math.min(1, POL.meter) * 0.99 : Math.min(0.99, POL.meter * 0.99); POL.heatW = game.heat; }
function polSync() {
  if (game.heat === POL.heatW) return;
  const h = clamp(+game.heat || 0, 0, 5.99);
  if (h < 1) { if (POL.stars >= 1) polReset(); POL.meter = h / 0.99; }
  else { POL.stars = Math.floor(h); POL.meter = Math.min(1, (h - POL.stars) / 0.99); if (POL.state === 'none') polPursue(); }
  polWrite();
}
function polReset() {
  const S = POL;
  S.state = 'none'; S.stars = 0; S.meter = 0; S.report = null; S.lostT = 0; S.escapeT = 0; S.disguised = false; S.closeT = 0;
  S.boxT = 0; S.boxed = false; S.surrender = null; S.lkpCar = null;
}
// what the police have on your car: its type and paint (null on foot)
const polCarDesc = () => player.car ? { type: player.car.type, color: player.car.color } : null;
function polPursue() {
  const S = POL;
  S.state = 'pursuit'; S.lkp.x = PP.x; S.lkp.y = PP.y; S.lostT = 0; S.escapeT = 0; S.report = null; S.seenT = game.time; S.lkpCar = polCarDesc();
}
function heatLevel() { polSync(); return POL.stars; }
// stars went up from `before`: the star pops, a sound, and the first time a word on what to do
function polStarsUp(before) {
  if (POL.stars <= before) return;
  game.starPop = 1;
  if (before === 0) { sfxWhoop(); toastOnce('You are wanted. Break line of sight to lose the police', 6); }
  else sfxStarUp();
  if (POL.stars >= 3 && before < 3) toastOnce('Three stars: the police will open fire', 15);
}
// n more heat, and at least min: stars the whole part, the meter the rest. Any star puts the police on you.
function addHeat(n, min) {
  if (game.state === 'title' || game.fade) return;
  polSync();
  const S = POL, before = S.stars;
  const t = clamp(Math.max(game.heat + (n || 0), min || 0), 0, 5.99);
  S.stars = Math.floor(t); S.meter = (t - S.stars) / 0.99;
  if (S.stars >= 1) polPursue(); else if (before >= 1) polReset();
  polWrite(); polStarsUp(before);
}

// ---- seeing you ----
const HELIS = [];
const isHeli = o => !!o && o.isHeli === true;
const polZ = () => player.plane ? player.plane.z : player.car ? player.car.z : player.z || 0;
// cover: what is over you that hides you from the air: a deck or overpass, a tunnel's roof, a car store's bay,
// the apartment tower ('in'). The same kind of cover near a unit is the same space.
function polCoverAt(x, y, z, me) {
  if (me && INT.on) return 'in';
  if (ceilingAt(x, y, z) < z + POLICE.see.deckOver) return 'deck';
  if (z < -8 && (hwRoofAt(x, y) || underRoof(x, y))) return 'tunnel';
  for (const s of DEALER.stores || []) if (Math.abs(x - s.x) < 400 && Math.abs(y - s.y) < 400 && DEALER.inBay(s, x, y, 4)) return 'bay';
  return null;
}
// an alley: off the road with buildings close on both sides
function polAlley() {
  const tx = Math.floor(PP.x / T), ty = Math.floor(PP.y / T), t0 = tile(tx, ty);
  if (t0 === SOLID || t0 === ROAD || t0 === WATER) return false;
  const s = (x, y) => tile(x, y) === SOLID;
  return ((s(tx - 1, ty) || s(tx - 2, ty)) && (s(tx + 1, ty) || s(tx + 2, ty))) || ((s(tx, ty - 1) || s(tx, ty - 2)) && (s(tx, ty + 1) || s(tx, ty + 2)));
}
// every unit: cop cars (driven, in traffic or parked), officers on foot and at the stations, the helicopters
function polUnits(f) {
  // (while a mission holds the police, Pruett's chase, patrol cars in the traffic are not on the case: only his counts)
  const held = STORY.holdPolice;
  for (const c of game.cars) if (c.cop && !c.dead && !c.player && !(held && c.ai instanceof TrafficAI)) f(c);
  for (const p of game.peds) if (p.cop && p.state !== 'down') f(p);
  for (const h of HELIS) if (h.on && !h.leave) f(h);
}
// can this unit see you now? (its cone, range, cover, hiding, a switched car, and a clear line)
function unitSees(u) {
  const S = POL, C = POLICE.see;
  if (isHeli(u)) {
    if (!u.on || u.leave || S.cover) return false;
    return Math.hypot(u.sx - PP.x, u.sy - PP.y) < C.heli.spot && Math.hypot(u.x - PP.x, u.y - PP.y) < C.heli.range;
  }
  let cfg, face, uz;
  if (u instanceof Car) {
    if (!u.cop || u.dead || u.player) return false;
    cfg = u.parked || !u.ai ? C.parked : C.car; face = u.a; uz = u.z || 0;
  } else {
    if (!u.cop || u.state === 'down') return false;
    cfg = u.station ? C.station : C.foot; face = u.dir; uz = u.z || 0;
  }
  const dx = PP.x - u.x, dy = PP.y - u.y, d = Math.hypot(dx, dy);
  let k = 1;
  if (S.state === 'search' && S.hidden) k *= C.hiddenK;
  if (S.disguised) k *= C.disguiseK;
  const range = (cfg.range || 0) * k, near = S.disguised ? 0 : cfg.near * k;
  if (d > Math.max(range, near)) return false;
  if (Math.abs(polZ() - uz) > 160) return false; // (a jet overhead, a deck far above: not from the street)
  if (S.cover) { if (polCoverAt(u.x, u.y, uz) !== S.cover || d > C.coverNear) return false; }
  if (d > near) { if (!cfg.cone || Math.abs(angNorm(Math.atan2(dy, dx) - face)) > cfg.cone * Math.PI / 360) return false; }
  return lineOfSight(u.x, u.y, PP.x, PP.y, false);
}
// anyone at all, looked at afresh (for a crime: did a cop see it?)
function polWitnessed() {
  let seen = POL.noiseF;
  if (!seen) polUnits(u => { if (!seen && unitSees(u)) seen = true; });
  return seen;
}
// legacy name: does any unit see you right now?
function copSeesPlayer() { POL.cover = polCoverAt(PP.x, PP.y, polZ(), true); return polWitnessed(); }
// a shot you fired: a unit within earshot knows where you are (and you are armed for a while)
function polNoise() {
  POL.shotT = game.time;
  const r = POLICE.see.noise;
  polUnits(u => { if (!POL.noiseF && !isHeli(u) && !u.parked && Math.abs(u.x - PP.x) < r && Math.abs(u.y - PP.y) < r && Math.hypot(u.x - PP.x, u.y - PP.y) < r) POL.noiseF = true; });
}
// armed: a gun out (not fists), or you fired or hit a cop a moment ago
const polArmed = () => (player.weapon > 0 && player.tool !== 'bar') || game.time - POL.shotT < POLICE.see.armedT || game.time - POL.hitCopT < POLICE.see.armedT;
// every unit looks again every POLICE.see.every seconds, each at its own moment
function polScan(dt) {
  const S = POL, C = POLICE.see, spd = Math.hypot(PP.vx, PP.vy);
  S.cover = polCoverAt(PP.x, PP.y, polZ(), true);
  S.alley = !player.plane && !S.cover && polAlley();
  S.hidden = !player.plane && !!(S.cover || S.alley) && spd < C.hideSpeed;
  let any = false, close = false;
  polUnits(u => {
    if (u._seeT === undefined) u._seeT = Math.random() * C.every;
    u._seeT -= dt;
    if (u._seeT <= 0) {
      u._seeT += C.every;
      u._sees = unitSees(u);
      u._close = S.disguised && !isHeli(u) && Math.hypot(u.x - PP.x, u.y - PP.y) < C.closeLook && lineOfSight(u.x, u.y, PP.x, PP.y, false);
    }
    if (u._sees) any = true;
    if (u._close) close = true;
  });
  S.closeT = close ? S.closeT + dt : 0;
  if (S.closeT >= C.closeLookT) any = true;
  S.seenNow = any || S.noiseF;
  S.noiseF = false;
}
// getting into a car while nobody sees you: if it is not the car they are looking for, they lose track of you
function polEnterCar(c) {
  const S = POL;
  if (S.stars < 1 || S.seenNow) return;
  const L = S.lkpCar;
  if (!L || L.type !== c.type || L.color !== c.color) { S.disguised = true; S.closeT = 0; }
}

// ---- crimes ----
function crime(key) {
  const C = CRIMES[key];
  if (!C || game.state !== 'play' || game.fade || SYNC.remote) return; // (not for what another player did, online)
  polSync();
  const S = POL, th = POLICE.throttle[key];
  if (th && game.time - (S.crimeAt[key] === undefined ? -99 : S.crimeAt[key]) < th) return;
  S.crimeAt[key] = game.time;
  if (C.wanted && S.stars < 1) return; // (reckless driving only counts once you are wanted)
  S.disguised = false;
  const at = { x: PP.x, y: PP.y };
  if (C.always || polWitnessed()) {
    const before = S.stars;
    S.stars = Math.max(S.stars, C.min);
    if (S.stars >= 1) {
      S.meter += C.esc;
      if (S.meter >= 1) { if (S.stars < 5) { S.stars++; S.meter = 0; } else S.meter = 1; }
      polPursue(); S.seenT = game.time;
      if (before >= 1 && S.stars > before) polRadio('upgrade');
      else if (before === 0) polRadio('spotted');
    }
    polWrite(); polStarsUp(before);
  } else if (WITNESSED[key]) pedWitness(key, at); // someone nearby may phone it in (05c_people.js)
  // a bigger crime's callout is not wiped by a lesser one until it has been on screen for a moment
  const rank = C.min + C.esc, cur = game.crime;
  if (!C.quiet && (!cur || rank >= cur.rank || cur.t < POLICE.calloutHold)) game.crime = { label: C.label, t: POLICE.callout, rank };
}
// a witness's call went through (05c_people.js): at no stars the police come to where it happened; while they
// search, the circle moves there; in a chase it adds nothing
function polReport(x, y) {
  if (game.state !== 'play' || game.fade) return;
  polSync();
  const S = POL;
  if (S.stars === 0) {
    S.stars = 1; S.meter = 0; S.state = 'reported'; S.report = { x, y, t: game.time };
    game.starPop = 1; sfxWhoop(); toastOnce('A witness called the police', 6);
    polRadio('dispatch', { x, y });
  } else {
    // already wanted: another call adds to the meter, so a spree climbs toward the next star
    const before = S.stars;
    S.meter += POLICE.reportEsc;
    if (S.meter >= 1 && S.stars < 5) { S.stars++; S.meter = 0; polStarsUp(before); }
    if (S.state === 'search') { S.searchC.x = x; S.searchC.y = y; S.escapeT = 0; polRadio('witness', { x, y }); }
    else if (S.state === 'reported') S.report = { x, y, t: game.time };
  }
  polWrite();
}

// ---- every frame: the states ----
function policeFrame(dt) {
  polSync();
  const S = POL, C = POLICE;
  polScan(dt);
  const seen = S.seenNow;
  game.seenNow = seen; game.seen = false;
  polSpikes(dt);
  polSurrenderFrame(dt);
  if (S.stars < 1) {
    if (S.state !== 'none') polReset();
    S.meter = Math.max(0, S.meter - dt * C.idleDrain);
    polWrite();
    return;
  }
  if (seen) {
    S.seenT = game.time;
    if (S.disguised || S.closeT >= C.see.closeLookT) { S.disguised = false; S.closeT = 0; if (player.car) polRadio('switched'); }
  }
  if (S.state === 'none') polPursue();
  if (S.state === 'reported') {
    if (seen) { polPursue(); polRadio('spotted'); }
    else if (!S.report || game.time - S.report.t > C.reportExpire) { polReset(); polWrite(); toast('Police closed the call', 4); polRadio('closed'); polUnitsLeave(); return; }
  } else if (S.state === 'pursuit') {
    if (seen) { S.lkp.x = PP.x; S.lkp.y = PP.y; S.lostT = 0; S.lkpCar = polCarDesc(); }
    else {
      S.lostT += dt;
      if (S.lostT < C.scent) { S.lkp.x = PP.x; S.lkp.y = PP.y; } // (they still know roughly where you went)
      else { S.state = 'search'; S.searchC.x = S.lkp.x; S.searchC.y = S.lkp.y; S.searchR = C.searchR[S.stars]; S.escapeT = 0; polRadio('lost'); }
    }
  } else if (S.state === 'search') {
    S.searchR = C.searchR[S.stars];
    if (seen) { S.state = 'pursuit'; S.lkp.x = PP.x; S.lkp.y = PP.y; S.lostT = 0; S.escapeT = 0; S.lkpCar = polCarDesc(); polRadio('spotted'); }
    else {
      const out = Math.hypot(PP.x - S.searchC.x, PP.y - S.searchC.y) > S.searchR;
      if (out || S.hidden) S.escapeT += dt;
      if (S.escapeT >= C.escapeTime[S.stars]) { polEscape(); return; }
    }
  }
  polWrite();
}
// every star gone at once: the banner, the sting, and every unit leaves
function polEscape() {
  polReset(); polWrite();
  bigBanner('Lost them', 'The police gave up the chase.', '#7fe3ff', 2.4);
  polSting();
  polRadio('standdown');
  polUnitsLeave();
}
function polUnitsLeave() {
  for (const c of game.cars) if (c.ai instanceof PoliceAI && !c.ai.leave && !c.story) c.ai.goLeave();
  for (const p of game.peds) if (p.cop && p.state !== 'down' && !p.post && !p.station) p.leaving = true;
  for (const h of HELIS) if (h.on) h.leave = true;
}
// the point the police are making for: the crime's place, where they last saw you, or the search circle
function polTarget() { const S = POL; return S.state === 'reported' && S.report ? S.report : S.state === 'search' ? S.searchC : S.lkp; }

// ---- dispatch ----
function polPickType(lvl) {
  const D = POLICE.dispatch, r = Math.random();
  if (r < D.riot[lvl]) return 'riot';
  if (r < D.riot[lvl] + D.swat[lvl]) return 'swat';
  if (r < D.riot[lvl] + D.swat[lvl] + D.interceptor[lvl]) return 'interceptor';
  return 'police';
}
// ---- patrols: police cars in the ordinary traffic (from manageWorld's spawning, the host's game online) ----
function polPatrolAt(x, y) {
  const Q = POLICE.patrol, ar = world.areaAt && world.planLandAt && world.planLandAt(x, y) ? world.areaAt(x, y) : null;
  if (ar && Q.area[ar] != null) return Q.area[ar];
  const st = world.styleAt ? world.styleAt(x, y) : null;
  return st && Q.by[st] != null ? Q.by[st] : null;
}
// how many patrol cars round (x, y): by what is built there, or (in a park, a stadium's zone) the busiest spot round it
function polPatrolWant(x, y) {
  const Q = POLICE.patrol, here = polPatrolAt(x, y);
  if (here != null) return here;
  let best = null;
  for (let k = 0; k < 8; k++) { const v = polPatrolAt(x + Math.cos(k * TAU / 8) * Q.look, y + Math.sin(k * TAU / 8) * Q.look); if (v != null && (best == null || v > best)) best = v; }
  return best != null ? best : Q.other;
}
function polPatrol(fx, fy, net) {
  if (STORY.holdPolice || ruinDead(fx, fy)) return;
  const R = viewR() + POLICE.patrol.reach, near = c => c.cop && !c.dead && !c.parked && Math.abs(c.x - fx) < R && Math.abs(c.y - fy) < R;
  let n = 0;
  for (const c of game.cars) if (near(c) && (c.ai instanceof TrafficAI || c.ai instanceof PoliceAI)) n++;
  if (net) for (const c of SYNC.carArr) if (near(c)) n++;
  if (n < polPatrolWant(fx, fy)) { const c = spawnTraffic(fx, fy, false, 'police'); if (c) c.patrol = true; }
}
// the nearest patrol car near where the police are making for takes the call (its siren on, chasing from here)
function polRespond() {
  const tg = polTarget(), Q = POLICE.patrol;
  let best = null, bd = Q.respondR;
  for (const c of game.cars) {
    if (!c.cop || c.dead || c.parked || c.player || !(c.ai instanceof TrafficAI)) continue;
    const d = Math.hypot(c.x - tg.x, c.y - tg.y);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) return false;
  best.ai = new PoliceAI(best); best.siren = true;
  return true;
}
function managePolice(dt) {
  polCull(dt);
  polYield(dt);
  if (STORY.holdPolice) return; // (Story: Chief Pruett chases you alone, 09f_mission1.js)
  const S = POL, lvl = S.stars, D = game.disp, P = POLICE.dispatch;
  if (D.lvl !== lvl) { D.lvl = lvl; D.sent = 0; }
  // a patrol car in traffic that sees you joins in
  if (lvl >= 1 && S.state !== 'reported') for (const c of game.cars) {
    if (!c.cop || !(c.ai instanceof TrafficAI) || c.dead || !c._sees) continue;
    if (Math.abs(c.x - PP.x) < P.wakeR && Math.abs(c.y - PP.y) < P.wakeR) c.ai = new PoliceAI(c);
  }
  let chasing = 0;
  for (const c of game.cars) if (c.ai instanceof PoliceAI && !c.ai.leave && !c.ai.block && !c.dead) chasing++;
  D.chasing = chasing;
  D.backupT -= dt; D.freshT -= dt;
  if (lvl === 0) { D.eta = -1; D.nextT = 0; D.heliT = -1; D.heli2T = -1; return; }
  if (chasing === 0) {
    if (D.eta < 0) D.eta = P.first[lvl] * rr(P.firstVar[0], P.firstVar[1]);
    D.eta -= dt;
    // a patrol car nearby answers at once; otherwise one is sent once the delay is up
    if (D.backupT <= 0 && polRespond()) { D.eta = 0; D.freshT = P.freshFirst; D.nextT = P.every[lvl]; D.sent++; polRadio('enroute'); }
    else if (D.eta <= 0 && D.backupT <= 0 && spawnPolice(polPickType(lvl))) { D.eta = 0; D.freshT = P.freshFirst; D.nextT = P.every[lvl]; D.sent++; polRadio('enroute'); }
  } else {
    D.eta = 0;
    D.nextT -= dt;
    if (D.nextT <= 0 && chasing < P.cap[lvl] && D.backupT <= 0) {
      if (polRespond() || spawnPolice(polPickType(lvl))) { D.freshT = P.freshNext; D.nextT = P.every[lvl] / (1 + P.chaseK * chasing); D.sent++; }
      else D.nextT = P.retry;
    }
  }
  polBox(dt);
  // officers get out once a car has caught up with you standing or stopped (at 4 and 5 stars a car boxing you in
  // keeps its officers inside, shooting)
  const gentle = lvl <= 3, G = gentle ? P.dropGentle : P.dropHard, slow = !player.plane && (!player.car || player.car.speed < G.player);
  if (S.state === 'pursuit') for (const c of game.cars) {
    if (!(c.ai instanceof PoliceAI) || c.dead || c.ai.leave || c.ai.block || c.ai.dropped || c.type === 'riot' || c.story) continue;
    if (c.ai.slot && !gentle) continue;
    if (slow && c.speed < G.car && Math.hypot(c.x - PP.x, c.y - PP.y) < G.d) {
      c.ai.dropped = true; c.ai.wait = true;
      const ca = Math.cos(c.a), sa = Math.sin(c.a), swat = c.type === 'swat', n = swat ? P.dropSwat : P.dropPatrol;
      for (let k = 0; k < n; k++) {
        const s = k % 2 ? 1 : -1, along = n > 2 ? (k < 2 ? 8 : -10) : 0;
        const x = c.x - sa * s * (c.wid / 2 + 10) + ca * along, y = c.y + ca * s * (c.wid / 2 + 10) + sa * along;
        if (!circleVsTiles(x, y, 6, true, _o)) { const p = swat ? new SwatCop(x, y, c) : new CopPed(x, y, c); p.say = 1.2; p.sayText = pick(swat ? ['SWAT! Get down!', 'Hands where we can see them!'] : ['Police! Hands up!', 'Freeze!', 'Stop right there!']); game.peds.push(p); }
      }
    }
  }
  // officers on foot walk in round where the police are looking, once they have actually responded
  D.footT -= dt;
  if (!player.car && !player.plane && S.state !== 'reported' && D.footT <= 0 && (chasing > 0 || D.eta <= 0)) {
    D.footT = P.footEvery;
    if (footCops().filter(p => p.state !== 'down' && !p.leaving).length < P.foot[lvl]) {
      const tg = polTarget();
      for (let k = 0; k < 20; k++) {
        const a = rr(0, TAU), r = rr(P.footR[0], P.footR[1]), tx = Math.floor((tg.x + Math.cos(a) * r) / T), ty = Math.floor((tg.y + Math.sin(a) * r) / T);
        if (tile(tx, ty) !== WALK) continue;
        const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
        if (onScreen(x, y, 30) && Math.hypot(x - PP.x, y - PP.y) < P.footNear) continue;
        spawnFootCop(x, y, null); break;
      }
    }
  }
  game.roadT -= dt;
  const RB = POLICE.roadblock;
  if (lvl >= RB.stars && S.state === 'pursuit' && game.roadT <= 0) game.roadT = spawnRoadblock() ? RB.every[lvl] : RB.retry;
}
// units that have left, out of sight and far enough, go; officers walking back to their car get in
function polCull(dt) {
  const L = POLICE.leave;
  for (let k = game.cars.length - 1; k >= 0; k--) {
    const c = game.cars[k];
    if (!(c.ai instanceof PoliceAI) || !c.ai.leave || c.player || c.story) continue;
    const d = Math.hypot(c.x - PP.x, c.y - PP.y), gone = game.time - c.ai.leaveT > L.giveUp;
    if (!onScreen(c.x, c.y, 60) && (d > L.despawn || gone)) {
      game.cars.splice(k, 1);
      for (let j = game.peds.length - 1; j >= 0; j--) { const p = game.peds[j]; if (p.cop && p.car === c && p.state !== 'down') game.peds.splice(j, 1); }
    }
  }
  for (let k = game.peds.length - 1; k >= 0; k--) {
    const p = game.peds[k];
    if (!p.cop || !p.leaving || p.state === 'down') continue;
    const d = Math.hypot(p.x - PP.x, p.y - PP.y);
    const home = p.car && !p.car.dead && game.cars.includes(p.car) && Math.hypot(p.x - p.car.x, p.y - p.car.y) < p.car.wid / 2 + 16;
    if (home) { game.peds.splice(k, 1); if (p.car.ai instanceof PoliceAI) p.car.ai.dropped = false; continue; }
    if (!onScreen(p.x, p.y, 30) && d > 300) game.peds.splice(k, 1);
  }
}
// a patrol car on its way: from the nearest station when there is one, else from a junction out of sight round the
// point the police are making for, facing it
function spawnPolice(type) {
  type = type || 'police';
  const st = stationSpawn(type); // (08y_transit.js)
  if (st) return st;
  const tg = polTarget(), cands = [], R = viewR(), P = POLICE.dispatch;
  const ok = n => !onScreen(n.x, n.y, 60) && Math.hypot(n.x - PP.x, n.y - PP.y) > 300;
  for (const n of world.nodes) { const d = Math.hypot(n.x - tg.x, n.y - tg.y); if (d > Math.max(P.ring[0], R * 0.75) && d < R + P.ring[1] && ok(n)) cands.push({ n, d }); }
  // out in the country there may be no junction in that ring: look further out instead
  if (!cands.length) for (const n of world.nodes) { const d = Math.hypot(n.x - tg.x, n.y - tg.y); if (d > 450 && d < R * 2.5 + 2500 && ok(n)) cands.push({ n, d }); }
  cands.sort((a, b) => a.d - b.d);
  const near = cands.slice(0, 5).map(o => o.n);
  for (let k = 0; k < 6 && near.length; k++) {
    const n = pick(near);
    if (game.cars.some(c => Math.abs(c.x - n.x) < 60 && Math.abs(c.y - n.y) < 60)) continue;
    const a = Math.atan2(tg.y - n.y, tg.x - n.x), c = new Car(type, n.x, n.y, a);
    c.ai = new PoliceAI(c); c.vx = Math.cos(a) * 180; c.vy = Math.sin(a) * 180;
    game.cars.push(c);
    return c;
  }
  return null;
}
// the flow field (05_actors.js) runs from the point the police are making for, again only when it has moved
function polFlow(dt) {
  const S = POL, F = POLICE.flow;
  S.flowT -= dt;
  if (S.stars < 1 || S.flowT > 0) return;
  const tg = polTarget();
  if (Math.hypot(tg.x - S.flowX, tg.y - S.flowY) < F.move) return;
  S.flowT = F.every; S.flowX = tg.x; S.flowY = tg.y;
  updateFlow(tg.x, tg.y);
}

// ---- a route along the roads (A*, for searching and for driving away) ----
function polRoute(x, y, goal) {
  const W = world, ne = nearestEdge(x, y, 300, e => e.kind !== 'carriage' && e.kind !== 'ramp');
  if (!ne || goal === undefined || goal < 0) return null;
  const G = W.nodes[goal], g = new Map(), came = new Map(), heap = [];
  const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const h = n => Math.hypot(W.nodes[n].x - G.x, W.nodes[n].y - G.y);
  const e0 = ne.e;
  for (const [n, cost] of [[e0.a, ne.s], [e0.b, e0.len - ne.s]]) { if (!g.has(n) || g.get(n) > cost) { g.set(n, cost); came.set(n, null); push(n, cost + h(n)); } }
  let found = false, guard = 0;
  while (heap.length && guard++ < POLICE.search.maxNodes) {
    const [, n] = pop();
    if (n === goal) { found = true; break; }
    const gn = g.get(n), N = W.nodes[n];
    for (const id of N.ends) {
      const e = W.edges[id], fwd = e.a === n, m = fwd ? e.b : e.a;
      if (!canDrive(e, fwd) || e.kind === 'carriage') continue;
      const c = gn + e.len;
      if (!g.has(m) || c < g.get(m)) { g.set(m, c); came.set(m, { n, e, fwd }); push(m, c + h(m)); }
    }
  }
  if (!found) return null;
  const legs = [];
  for (let n = goal; came.get(n);) { const s = came.get(n); legs.push(s); n = s.n; }
  legs.reverse();
  const pts = [];
  for (const L of legs) { const P = L.fwd ? L.e.pts : L.e.pts.slice().reverse(); for (let i = 1; i < P.length; i++) pts.push([P[i][0], P[i][1]]); }
  pts.push([G.x, G.y]);
  return pts;
}
// a random junction inside the circle (or near the point)
function polNodeIn(cx, cy, r) {
  const W = world, out = [];
  for (let k = 0; k < W.nodes.length; k++) { const n = W.nodes[k]; if (Math.abs(n.x - cx) < r && Math.abs(n.y - cy) < r && Math.hypot(n.x - cx, n.y - cy) < r) out.push(k); }
  return out.length ? pick(out) : -1;
}

// ---- the patrol car's driver ----
class PoliceAI {
  constructor(car) {
    this.car = car; this.revT = 0; this.stuckT = 0; this.tgt = null; this.tgtT = 0; this.leave = false; this.leaveT = 0; this.fireT = rr(0.6, 1.6);
    this.block = false; this.blockUntil = 0; this.path = null; this.pathI = 0; this.pathT = 0; this.pit = null; this.pitCool = 0; this.slot = null;
    car.siren = true; car.cop = true;
  }
  tryShoot(dt, d) {
    const lvl = POL.stars, Sh = POLICE.shoot.car;
    if (game.fade) return;
    if (lvl < Sh.stars || d > Sh.range || (lvl < POLICE.shoot.armedBelow && !polArmed()) || POL.surrender) { this.fireT = Math.max(this.fireT, 0.4); return; }
    this.fireT -= dt;
    if (this.fireT > 0) return;
    const c = this.car;
    this.fireT = rr(Sh.rate[0], Sh.rate[1]) / (1 + Sh.perStar * (lvl - Sh.stars));
    const lead = d / Sh.leadV, inacc = Sh.inacc + d / Sh.inaccD + Math.hypot(PP.vx, PP.vy) / Sh.inaccV;
    const ang = Math.atan2(PP.y + PP.vy * lead - c.y, PP.x + PP.vx * lead - c.x) + rr(-inacc, inacc);
    const mx = c.x + Math.cos(ang) * 14, my = c.y + Math.sin(ang) * 14, z0 = c.z + 12;
    shoot(mx, my, ang, PP.foot ? Sh.dmgFoot : Sh.dmgCar, Sh.range, true, c, false, null, z0, shotAtMe(mx, my, z0));
    PZ = z0; addPart('flash', mx, my, 0, 0, 0.06, 8, '', true, 0, 0); PZ = null;
    sfxShot(0, mx, my);
  }
  avoid(c) {
    const ca = Math.cos(c.a), sa = Math.sin(c.a), L = 40 + Math.max(0, c.u) * 0.35;
    let best = 1e9, side = 0;
    const test = (ox, oy, hl, hw) => {
      const dx = ox - c.x, dy = oy - c.y;
      const df = dx * ca + dy * sa;
      if (df <= 0 || df > L + hl) return;
      const dl = -dx * sa + dy * ca;
      if (Math.abs(dl) > c.wid / 2 + hw + 6) return;
      if (df < best) { best = df; side = dl > 0 ? -1 : 1; }
    };
    for (const o of carsAll()) {
      if (o === c || o.player || o.z > 20) continue;
      if (Math.abs(o.x - c.x) > 180 || Math.abs(o.y - c.y) > 180) continue;
      test(o.x, o.y, o.len / 2, o.wid / 2);
    }
    // (and round their own spike strips)
    for (const s of POL.spikes) if (Math.abs(s.x - c.x) < 200 && Math.abs(s.y - c.y) < 200) test(s.x, s.y, 8, s.hl);
    return best < 1e9 ? side * clamp(1 - best / (L + 30), 0.3, 1) : 0;
  }
  // steer to (tx, ty) aiming for speed vT, backing out when stuck
  drive(tx, ty, vT, dt) {
    const c = this.car, da = angNorm(Math.atan2(ty - c.y, tx - c.x) - c.a);
    if (this.revT > 0) { this.revT -= dt; c.inThr = 0; c.inBrake = 0; c.inRev = 1; c.inSteer = da > 0 ? -1 : 1; c.inHand = false; return; }
    c.inRev = 0;
    c.inSteer = clamp(da * 2.5 + this.avoid(c) * 0.9, -1, 1);
    vT *= clamp(1 - Math.abs(da) / 1.5, 0.28, 1);
    const u = c.u;
    if (vT < 10) { c.inThr = 0; c.inBrake = 1; }
    else if (vT > u + 3) { c.inThr = clamp((vT - u) / 40, 0.25, 1); c.inBrake = 0; } else { c.inThr = 0; c.inBrake = clamp((u - vT) / 60, 0, 1); }
    c.inHand = Math.abs(da) > 1.1 && u > 170;
    if (c.inThr > 0.5 && Math.abs(u) < 22) { this.stuckT += dt; if (this.stuckT > 1) { this.revT = 0.85; this.stuckT = 0; } }
    else this.stuckT = Math.max(0, this.stuckT - dt * 0.5);
  }
  // follow this.path; false when there is none or it is done
  follow(dt, vT) {
    const c = this.car;
    if (!this.path) return false;
    while (this.pathI < this.path.length && Math.hypot(this.path[this.pathI][0] - c.x, this.path[this.pathI][1] - c.y) < 40) this.pathI++;
    if (this.pathI >= this.path.length) { this.path = null; return false; }
    let [tx, ty] = this.path[this.pathI];
    const nx = this.path[this.pathI + 1];
    if (nx && Math.hypot(tx - c.x, ty - c.y) < 70) { tx = (tx + nx[0]) / 2; ty = (ty + nx[1]) / 2; }
    this.drive(tx, ty, vT, dt);
    return true;
  }
  // stand down: sirens off, drive away to a junction out of sight (its station's if it has one), then go
  goLeave() {
    const c = this.car;
    this.leave = true; this.leaveT = game.time; this.wait = false; this.block = false; this.slot = null; this.pit = null; c.pitTel = false;
    c.siren = false;
    const L = POLICE.leave, ax = c.x - PP.x, ay = c.y - PP.y, ad = Math.hypot(ax, ay) || 1;
    let best = -1, bs = -1e9;
    for (let k = 0; k < world.nodes.length; k++) {
      const n = world.nodes[k], d = Math.hypot(n.x - c.x, n.y - c.y);
      if (d < 250 || d > L.far * 2) continue;
      const away = ((n.x - c.x) * ax + (n.y - c.y) * ay) / (d * ad), pd = Math.hypot(n.x - PP.x, n.y - PP.y);
      const s = away * 2 + Math.min(pd, L.far) / L.far - Math.abs(d - L.far) / L.far + Math.random() * 0.3;
      if (s > bs) { bs = s; best = k; }
    }
    this.path = best >= 0 ? polRoute(c.x, c.y, best) : null; this.pathI = 0;
  }
  leaving(dt) {
    const c = this.car;
    c.siren = false;
    if (this.follow(dt, c.spec.vmax * 0.5)) return;
    // no route (or at its end): carry straight on away from you
    const ax = c.x - PP.x, ay = c.y - PP.y, ad = Math.hypot(ax, ay) || 1;
    this.drive(c.x + Math.cos(c.a) * 80 + ax / ad * 40, c.y + Math.sin(c.a) * 80 + ay / ad * 40, c.spec.vmax * 0.4, dt);
  }
  // the PIT manoeuvre: alongside your back wheels at speed, a moment's warning (faster lights), then a nudge into
  // your rear quarter that spins you
  pitStep(dt) {
    const c = this.car, pc = player.car, P = POLICE.pit, S = POL;
    this.pitCool -= dt;
    if (!this.pit) {
      if (S.stars < P.stars || !pc || pc.dead || player.plane || !c._sees || this.pitCool > 0 || game.time - S.pitT < P.gcool || this.slot) return false;
      const ps = pc.speed, cs = c.speed;
      if (ps < P.minSpeed || cs < P.minSpeed || Math.abs(ps - cs) > P.dv) return false;
      const [lon, lat] = polPitFrame(c, pc);
      if (lon < P.lon[0] * pc.len || lon > P.lon[1] * pc.len || Math.abs(lat) < P.lat[0] * pc.wid || Math.abs(lat) > P.lat[1] * pc.wid) return false;
      this.pit = { t: 0, side: lat > 0 ? 1 : -1 }; c.pitTel = true; S.pitT = game.time;
      polRadio('pit');
    }
    const p = this.pit; p.t += dt;
    if (!pc || pc.dead || player.car !== pc || p.t > P.tel + P.run) { this.pit = null; c.pitTel = false; this.pitCool = P.cool; return false; }
    if (p.t < P.tel) return false; // (the warning: it keeps on chasing as it was)
    const ca = Math.cos(pc.a), sa = Math.sin(pc.a), rx = pc.x - ca * pc.len * 0.32 - sa * p.side * pc.wid * 0.45, ry = pc.y - sa * pc.len * 0.32 + ca * p.side * pc.wid * 0.45;
    const nx = c.x + Math.cos(c.a) * c.len / 2, ny = c.y + Math.sin(c.a) * c.len / 2;
    if (Math.hypot(nx - rx, ny - ry) < P.contact) { polPitApply(c, pc, p.side); this.pit = null; c.pitTel = false; this.pitCool = P.cool; return false; }
    this.drive(rx - sa * p.side * -4, ry + ca * p.side * -4, pc.speed + 60, dt);
    return true;
  }
  update(dt) {
    const c = this.car;
    if (c.dead || c.health <= 0) { c.siren = false; c.inThr = 0; c.inBrake = 1; c.inRev = 0; c.pitTel = false; return; }
    c.vmaxK = 1;
    if (POL.stars < 1 && !this.leave && !c.story) this.goLeave();
    if (this.leave) { this.leaving(dt); return; }
    if (this.wait) {
      // parked while its officers are out on foot; drives on if you get away from them
      c.siren = true; c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.inSteer = 0; c.inHand = false;
      if (Math.hypot(PP.x - c.x, PP.y - c.y) > 520) {
        this.wait = false;
        for (let k = game.peds.length - 1; k >= 0; k--) { const p = game.peds[k]; if (p.cop && p.car === c && p.state !== 'down' && Math.hypot(p.x - c.x, p.y - c.y) < 160) { game.peds.splice(k, 1); this.dropped = false; } }
      }
      if (c._sees) this.tryShoot(dt, Math.hypot(PP.x - c.x, PP.y - c.y));
      return;
    }
    if (this.block) {
      c.siren = true; c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.inSteer = 0; c.inHand = false;
      const d0 = Math.hypot(PP.x - c.x, PP.y - c.y);
      if (c._sees) this.tryShoot(dt, d0);
      if (d0 < 140 || game.time > this.blockUntil) this.block = false;
      return;
    }
    c.siren = true;
    const S = POL, lvl = S.stars, Sp = POLICE.speed, vmax = c.spec.vmax, pc = player.car;
    const dx = PP.x - c.x, dy = PP.y - c.y, d = Math.hypot(dx, dy), sees = !!c._sees;
    if (sees) this.tryShoot(dt, d);
    if (this.pitStep(dt)) return;
    // boxing you in: drive to its place round your car and stop there
    if (this.slot && pc) {
      const [sx, sy] = this.slot, sd = Math.hypot(sx - c.x, sy - c.y);
      this.drive(sx, sy, sd < 8 ? 0 : Math.min(vmax * 0.7, pc.speed + sd * 2.2), dt);
      return;
    }
    const onScr = onScreen(c.x, c.y, 40);
    let tx, ty, vT;
    if (sees || (S.state === 'pursuit' && S.lostT < POLICE.scent && d < 320)) {
      // they see you: straight at you, leading a moving target
      tx = PP.x; ty = PP.y;
      if (d < POLICE.lead.close && clearLine(c.x, c.y, PP.x, PP.y)) { const lead = PP.foot ? 0 : Math.min(POLICE.lead.maxT, d / POLICE.lead.perD); tx = PP.x + PP.vx * lead; ty = PP.y + PP.vy * lead; }
      else { this.tgtT -= dt; if (this.tgtT <= 0 || !this.tgt) { this.tgt = flowTarget(c.x, c.y); this.tgtT = 0.18; } if (this.tgt) { tx = this.tgt[0]; ty = this.tgt[1]; } }
      vT = vmax * (onScr ? Math.min(1, Sp.seenBase + Sp.seenPerStar * lvl) : Sp.unseenBase + Sp.unseenPerStar * lvl);
    } else if (S.state === 'search') {
      // searching: a junction in the circle at a time, sirens on, sweeping as it goes
      if (!this.path || game.time > this.pathT) {
        const n = polNodeIn(S.searchC.x, S.searchC.y, S.searchR);
        this.path = n >= 0 ? polRoute(c.x, c.y, n) : null; this.pathI = 0; this.pathT = game.time + POLICE.search.repick;
        if (!this.path) this.pathT = game.time + 1.5;
      }
      vT = vmax * Sp.searchK * (this.speedK || 1);
      if (!this.follow(dt, vT)) { this.path = null; const tg = polTarget(); this.tgtT -= dt; if (this.tgtT <= 0 || !this.tgt) { this.tgt = flowTarget(c.x, c.y); this.tgtT = 0.3; } this.drive(this.tgt ? this.tgt[0] : tg.x, this.tgt ? this.tgt[1] : tg.y, vT, dt); }
      return;
    } else {
      // where they last saw you, or the crime's place: along the flow field
      const tg = polTarget();
      tx = tg.x; ty = tg.y;
      this.tgtT -= dt;
      if (this.tgtT <= 0 || !this.tgt) { this.tgt = flowTarget(c.x, c.y); this.tgtT = 0.18; }
      if (this.tgt) { tx = this.tgt[0]; ty = this.tgt[1]; }
      vT = vmax * (S.state === 'reported' ? Sp.reportK : Sp.unseenBase + Sp.unseenPerStar * lvl);
    }
    // far behind and out of sight: it may go faster than it could, to catch up
    if (!onScr && d > Sp.catchupD && !this.speedK) { c.vmaxK = Sp.catchup; vT = vmax * Sp.catchup; }
    const pv = Math.hypot(PP.vx, PP.vy), Gn = POLICE.gentle, Rm = POLICE.ram;
    if (sees) {
      if (lvl <= 3) {
        // one to three stars: pull up a short way off and let the officers get out, rather than ram you
        if (PP.foot && d < Gn.foot[0]) vT = Math.min(vT, Math.max(0, (d - Gn.foot[1]) * Gn.foot[2]));
        else if (d < Gn.car[0]) vT = Math.min(vT, Math.max(0, pv * 0.95 + (d - Gn.car[1]) * Gn.car[2]));
      }
      else if (PP.foot && d < Rm.foot[0]) vT = Math.min(vT, Math.max(0, d * Rm.foot[2] - Rm.foot[1]));
      else if (d < Rm.stopped[0] && pv < Rm.stopped[1]) vT = Math.min(vT, Math.max(0, (d - Rm.stopped[2]) * Rm.stopped[3]));
      else if (d < Rm.hit[0]) vT = Math.max(vT, pv + Rm.hit[1]);
    }
    // (speedK: a slower driver than the rest, as a Story mission's small-town chief; no catching up for him)
    this.drive(tx, ty, vT * (this.speedK || 1), dt);
  }
}
// where a car's nose is in your car's frame: [along (forward +), across (right +)]
function polPitFrame(c, pc) {
  const nx = c.x + Math.cos(c.a) * c.len / 2 - pc.x, ny = c.y + Math.sin(c.a) * c.len / 2 - pc.y, ca = Math.cos(pc.a), sa = Math.sin(pc.a);
  return [nx * ca + ny * sa, -nx * sa + ny * ca];
}
// the nudge itself: your car spins away from the cop's side, slides a little, and the moment slows
function polPitApply(c, pc, side) {
  const P = POLICE.pit, S = POL, k = clamp(pc.speed / P.speedRef, P.yawK[0], P.yawK[1]), ca = Math.cos(pc.a), sa = Math.sin(pc.a);
  pc.w += side * P.yaw * k;
  pc.vx += sa * side * P.push; pc.vy -= ca * side * P.push;
  pc.sleep = false;
  addShake(P.shake); sfxCrash(0.6, pc.x, pc.y);
  if (game.time - S.slowAt > P.slowEvery) { S.slowAt = game.time; S.slowT = P.slowT; }
  S.pitN = (S.pitN || 0) + 1;
}
// boxing you in at three stars and up: the nearest few take places round your slow car, and once three are in place
// and you are all but stopped for a moment you are boxed in
function polBox(dt) {
  const S = POL, B = POLICE.box, pc = player.car;
  for (const c of game.cars) if (c.ai instanceof PoliceAI) c.ai.slot = null;
  if (S.stars < B.stars || !pc || pc.dead || player.plane || pc.speed > B.playerSpeed || S.state !== 'pursuit') { S.boxT = 0; S.boxed = false; return; }
  const cands = game.cars.filter(c => c.ai instanceof PoliceAI && !c.dead && !c.ai.leave && !c.ai.block && !c.ai.wait && !c.ai.pit && !c.story && Math.hypot(c.x - pc.x, c.y - pc.y) < B.reach)
    .sort((a, b) => Math.hypot(a.x - pc.x, a.y - pc.y) - Math.hypot(b.x - pc.x, b.y - pc.y)).slice(0, B.slots);
  const ca = Math.cos(pc.a), sa = Math.sin(pc.a);
  const at = (lon, lat) => [pc.x + ca * lon - sa * lat, pc.y + sa * lon + ca * lat];
  const free = [[B.front, 0, 0], [0, -1, 1], [0, 1, 1], [-B.front, 0, 0]].slice(0, Math.max(3, B.slots));
  let filled = 0;
  for (const c of cands) {
    let bi = -1, bd = 1e9;
    free.forEach((f, i) => { if (!f) return; const p = at(f[0], f[1] * (pc.wid / 2 + c.wid / 2 + B.gap)); const d = Math.hypot(p[0] - c.x, p[1] - c.y); if (d < bd) { bd = d; bi = i; } });
    if (bi < 0) break;
    const f = free[bi]; free[bi] = null;
    c.ai.slot = at(f[0], f[1] * (pc.wid / 2 + c.wid / 2 + B.gap));
    if (bd < B.fill) filled++;
  }
  S.boxT = filled >= 3 && pc.speed < B.still ? S.boxT + dt : 0;
  const was = S.boxed; S.boxed = S.boxT >= B.holdT;
  if (S.boxed && !was) polRadio('boxed');
}
// traffic pulls over for a siren coming up behind it or toward it
function polYield(dt) {
  const Y = POLICE.yield;
  for (const s of game.cars) {
    if (!s.siren || s.dead || s.speed < 30) continue;
    const sv = s.speed;
    for (const t of game.cars) {
      if (!(t.ai instanceof TrafficAI) || t.dead || t.cop) continue;
      const dx = s.x - t.x, dy = s.y - t.y;
      if (Math.abs(dx) > Y.r || Math.abs(dy) > Y.r || Math.hypot(dx, dy) > Y.r) continue;
      const ca = Math.cos(t.a), sa = Math.sin(t.a), along = dx * ca + dy * sa, lat = -dx * sa + dy * ca, sAlong = (s.vx * ca + s.vy * sa) / sv;
      if (Math.abs(lat) > 60) continue;
      if ((along < 0 && sAlong > Y.cone) || (along > 0 && sAlong < -Y.cone)) t.ai.yieldT = Y.t;
    }
  }
}

// ---- spike strips ----
// a strip across the road: its middle, the way it runs (a), its half length and half depth; it goes when its
// roadblock does
function polAddSpike(x, y, a, hl, cars) {
  const s = { x, y, a, hl, hd: POLICE.roadblock.spikeDepth / 2, cars: cars || [], until: game.time + POLICE.roadblock.hold + 20 };
  POL.spikes.push(s);
  return s;
}
function polSpikes(dt) {
  const S = POL, F = POLICE.flat;
  for (let k = S.spikes.length - 1; k >= 0; k--) {
    const s = S.spikes[k];
    const alive = !s.cars.length || s.cars.some(c => game.cars.includes(c) && !c.dead && c.ai instanceof PoliceAI && !c.ai.leave);
    if (game.time > s.until || !alive) S.spikes.splice(k, 1);
  }
  if (S.spikes.length) for (const c of game.cars) {
    if (c.flat || c.dead || c.cop || c.spec.tracked || c.z > 20 || c.speed < 10) continue;
    const ca = Math.cos(c.a), sa = Math.sin(c.a);
    for (const s of S.spikes) {
      if (Math.abs(s.x - c.x) > 80 || Math.abs(s.y - c.y) > 80) continue;
      const sc = Math.cos(s.a), ss = Math.sin(s.a);
      let hit = false;
      for (const [l, w] of [[0.32, 0.42], [0.32, -0.42], [-0.32, 0.42], [-0.32, -0.42]]) {
        const wx = c.x + ca * c.len * l - sa * c.wid * w - s.x, wy = c.y + sa * c.len * l + ca * c.wid * w - s.y;
        if (Math.abs(wx * sc + wy * ss) < s.hl && Math.abs(-wx * ss + wy * sc) < s.hd + c.speed * dt * 0.6) { hit = true; break; } // (a fast car is tested along the stretch it covered this frame)
      }
      if (hit) { polFlatten(c); break; }
    }
  }
  // a car on its rims throws sparks
  for (const c of game.cars) if (c.flat && !c.dead && c.speed > F.sparks && Math.random() < dt * 14 && onScreen(c.x, c.y, 30)) {
    const ca = Math.cos(c.a), sa = Math.sin(c.a), l = Math.random() < 0.5 ? 0.32 : -0.32, w = Math.random() < 0.5 ? 0.45 : -0.45;
    PZ = c.z + 1; addPart('spark', c.x + ca * c.len * l - sa * c.wid * w, c.y + sa * c.len * l + ca * c.wid * w, -c.vx * 0.2 + rr(-40, 40), -c.vy * 0.2 + rr(-40, 40), 0.18, 1, '#ffd27a', true); PZ = null;
  }
}
function polFlatten(c) {
  if (c.flat) return;
  c.flat = true;
  sfxBackfire(1, c.x, c.y); sfxPing(c.x, c.y);
  if (c.player) { toast('Flat tyres! Respray, the garage or the tune shop fixes them', 4); addShake(4); }
}

// ---- the helicopters ----
const heliMake = id => ({ isHeli: true, id, on: false, leave: false, x: 0, y: 0, vx: 0, vy: 0, a: 0, rot: 0, sx: 0, sy: 0, hp: POLICE.heli.hp, cool: 0, alt: 230, orb: 0, tel: 0, snT: -1, lx: 0, ly: 0, beepT: 0 });
const heli = heliMake(0), heli2 = heliMake(1);
HELIS.push(heli, heli2);
function heliSpawn(h) {
  const ang = rr(0, TAU), tg = polTarget();
  Object.assign(h, { on: true, leave: false, hp: POLICE.heli.hp, x: tg.x + Math.cos(ang) * 1100, y: tg.y + Math.sin(ang) * 1100, vx: 0, vy: 0, sx: tg.x + Math.cos(ang) * 300, sy: tg.y + Math.sin(ang) * 300, tel: 0, snT: -1, orb: ang });
  toastOnce(h === heli ? 'Helicopter overhead' : 'A second helicopter', 6);
  polRadio('air');
}
function updateHeli(dt) {
  const lvl = POL.stars, H = POLICE.heli, D = game.disp;
  for (const h of HELIS) if (h.cool > 0) h.cool -= dt;
  // the first takes a little while to get airborne at four stars; at five a second follows it
  if (!STORY.holdPolice) {
    if (lvl >= H.stars && !heli.on) { if (D.heliT < 0) D.heliT = rr(H.first[0], H.first[1]); D.heliT -= dt; }
    if (!heli.on && lvl >= H.stars && heli.cool <= 0 && D.heliT <= 0) { heliSpawn(heli); D.heli2T = H.second; }
    if (lvl >= H.secondStars && !heli2.on && heli2.cool <= 0 && (heli.on || D.heli2T >= 0)) { if (!(D.heli2T >= 0)) D.heli2T = H.second; D.heli2T -= dt; if (D.heli2T <= 0) { heliSpawn(heli2); D.heli2T = -1; } }
  }
  for (const h of HELIS) if (h.on) heliStep(h, dt);
}
function heliStep(h, dt) {
  const H = POLICE.heli, S = POL;
  if (S.stars < H.leaveStars) h.leave = true;
  const tg = polTarget();
  let tx = tg.x, ty = tg.y, spx = tg.x, spy = tg.y;
  if (h.leave) { tx = h.x + (h.x - PP.x) * 4; ty = h.y + (h.y - PP.y) * 4; }
  else if (S.state === 'search' || S.state === 'reported') {
    // circling slowly over where they are looking, the spotlight sweeping the ground
    h.orb += dt * H.orbitW * (h.id ? -1 : 1);
    tx = tg.x + Math.cos(h.orb) * H.orbitR; ty = tg.y + Math.sin(h.orb) * H.orbitR;
    const sw = game.time * H.sweepW + h.id * 2.1, r = S.state === 'search' ? Math.min(S.searchR, H.sweepR + S.searchR * 0.5) : H.sweepR;
    spx = tg.x + Math.cos(sw) * r * Math.sin(sw * 0.37 + h.id); spy = tg.y + Math.sin(sw * 1.3) * r * 0.8;
  }
  const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy) || 1, want = h.leave ? 330 : Math.min(330, d * 1.3);
  const k = Math.min(1, dt * 1.3);
  h.vx = lerp(h.vx, dx / d * want, k); h.vy = lerp(h.vy, dy / d * want, k);
  h.x += h.vx * dt; h.y += h.vy * dt;
  if (Math.hypot(h.vx, h.vy) > 30) h.a = turnToward(h.a, Math.atan2(h.vy, h.vx), dt * 1.6);
  h.rot += dt * 32;
  // height in the 3D view: cruise at 230, climbing over the tall towers downtown
  let top = 0;
  const htx = Math.floor((h.x + h.vx * 0.8) / T), hty = Math.floor((h.y + h.vy * 0.8) / T);
  for (let yy = hty - 4; yy <= hty + 4; yy += 2) for (let xx = htx - 4; xx <= htx + 4; xx += 2) if (xx >= 0 && yy >= 0 && xx < MAP && yy < MAP) top = Math.max(top, world.hgt[yy * MAP + xx]);
  h.alt += (Math.max(230 + h.id * 40, top + 90) - h.alt) * Math.min(1, dt * 1.2);
  const ks = Math.min(1, dt * 1.7);
  h.sx = lerp(h.sx, spx, ks); h.sy = lerp(h.sy, spy, ks);
  polSnipe(h, dt);
  if (h.leave && Math.hypot(h.x - PP.x, h.y - PP.y) > 1700) h.on = false;
}
// the sniper in the door at four stars and up: while the helicopter sees you, now and then a red laser finds you
// (lagging behind as you move) for a second and a half with a rising beep, then one shot. Moving fast makes it
// likely to miss; in cover when it fires, it always misses.
function polSnipe(h, dt) {
  const N = POLICE.heli.snipe, S = POL;
  if (S.stars < N.stars || h.leave || !h.on || S.surrender) { h.tel = 0; return; }
  if (h.tel > 0) {
    h.tel -= dt;
    const kk = Math.min(1, dt * N.lag);
    h.lx += (PP.x - h.lx) * kk; h.ly += (PP.y - h.ly) * kk;
    const z1 = polZ() + 8;
    if (tracers.length < 80) tracers.push({ x0: h.x, y0: h.y, z0: (h.alt || 230) - 12, x1: h.lx, y1: h.ly, z1, t: 0.03, max: 0.03, col: '#ff2a2a', wid: 1.4 });
    h.beepT -= dt;
    if (h.beepT <= 0) { const f = 1 - Math.max(0, h.tel) / N.tel; h.beepT = 0.32 - 0.22 * f; sfxSnipeBeep(f); }
    if (h.tel <= 0) {
      h.tel = 0; h.snT = rr(N.every[0], N.every[1]); h.shots = (h.shots || 0) + 1;
      const spd = Math.hypot(PP.vx, PP.vy), miss = S.cover ? 1 : Math.min(N.missMax, spd / N.missV);
      const hit = Math.random() >= miss;
      const ex = hit ? PP.x : h.lx + rr(-30, 30), ey = hit ? PP.y : h.ly + rr(-30, 30);
      if (tracers.length < 80) tracers.push({ x0: h.x, y0: h.y, z0: (h.alt || 230) - 12, x1: ex, y1: ey, z1: polZ() + 6, t: 0.12, max: 0.12, col: '#fff2c8', wid: 2.6 });
      sfxShot(0, h.x, h.y);
      if (hit) { h.hits = (h.hits || 0) + 1; if (player.car) { player.car.damage(N.carDmg); hurtPlayer(N.dmgCar); } else hurtPlayer(N.dmgFoot); }
      else { addPart('spark', ex, ey, rr(-60, 60), rr(-60, 60), 0.15, 1, '#ffe7a8', true); }
    }
    return;
  }
  if (h._sees) {
    if (h.snT < 0) h.snT = rr(N.every[0], N.every[1]);
    h.snT -= dt;
    if (h.snT <= 0) { h.tel = N.tel; h.beepT = 0; h.lx = PP.x + rr(-70, 70); h.ly = PP.y + rr(-70, 70); polRadio('sniper'); }
  }
}

// ---- SWAT officers ----
class SwatCop extends CopPed {
  constructor(x, y, car) {
    super(x, y, car);
    const W = POLICE.swat;
    this.swat = true; this.hits = 0; this.hp = PED_HP * W.hits; this.dmgK = W.dmg; this.rateK = W.rate;
    this.shirt = W.shirt; this.pants = W.pants; this.hair = W.cap;
  }
  shot(dx, dy, byPlayer) {
    if (this.state === 'down') return;
    this.hits++;
    if (this.hits < POLICE.swat.hits) {
      // the vest takes it: a stagger, sparks
      this.vx = dx * 40; this.vy = dy * 40; moveBody(this, dx * 4, dy * 4, 5);
      this.say = 1; this.sayText = pick(['Vest hit!', 'Still up!', 'Armor holding!']);
      addPart('spark', this.x, this.y, rr(-50, 50), rr(-50, 50), 0.12, 1, '#ffe7a8', true); sfxPing(this.x, this.y);
      if (byPlayer) { POL.hitCopT = game.time; crime('shootcop'); }
      return;
    }
    super.shot(dx, dy, byPlayer);
  }
}

// ---- respray ----
// in a car at the tune shop or a car store's bay, while they search for you (three stars at most, not seen):
// new paint, fixed tyres and body, and they have lost you
function polRespray() {
  const S = POL, R = POLICE.respray, c = player.car;
  polSync();
  if (!c || c.dead || S.stars < 1) return false;
  if (S.stars > R.stars) { toast('Too hot to respray', 3); return false; }
  if (S.state !== 'search' || game.time - S.seenT < 0.5) { toast('They saw you pull in', 3); polRadio('respray'); return false; }
  if (save.cash < R.cost) { toast('A respray costs ' + money(R.cost), 3); return false; }
  save.cash -= R.cost;
  const paints = PAINTS.concat(CAR_COLORS).filter(p => p !== c.color);
  c.repaint(pick(paints)); c.flat = false; c.health = c.maxHp; c.fire = 0;
  if (c.garage !== undefined && save.garage[c.garage]) save.garage[c.garage].c = c.color;
  polReset(); polWrite(); polUnitsLeave();
  bigBanner('Resprayed', 'New paint, fixed up. The police lost you.', '#7fe3ff', 2.4);
  sfxCash(); polRadio('standdown');
  S.resprays = (S.resprays || 0) + 1;
  persist();
  return true;
}

// ---- giving yourself up (Y) ----
function polSurrender() {
  const S = POL, R = POLICE.surrender;
  polSync();
  if (game.state !== 'play' || game.fade) return false;
  if (S.stars < 1) { toastOnce('Nobody is after you', 2); return false; }
  if (S.stars > R.stars) { toastOnce('Too late to give up now', 3); return false; }
  if (player.plane || (player.car && player.car.speed > R.stopped)) { toastOnce('Stop first to give yourself up', 3); return false; }
  if (player.car) exitCar();
  if (player.car) return false;
  S.surrender = { t: 0, x: PP.x, y: PP.y };
  S.state = 'pursuit'; S.lkp.x = PP.x; S.lkp.y = PP.y; S.lostT = 0; S.seenT = game.time;
  if (game.disp.eta > 3) game.disp.eta = 3;
  toast('Hands up. Wait for the officers', 3); polRadio('surrender');
  return true;
}
function polSurrenderFrame(dt) {
  const s = POL.surrender;
  if (!s) return;
  if (POL.stars < 1 || player.car || player.plane || Math.hypot(PP.x - s.x, PP.y - s.y) > 24) { POL.surrender = null; return; }
  POL.lkp.x = PP.x; POL.lkp.y = PP.y; POL.lostT = 0; POL.seenT = game.time;
  let near = false;
  for (const p of game.peds) if (p.cop && p.state !== 'down' && Math.hypot(p.x - PP.x, p.y - PP.y) < 40) { near = true; break; }
  if (!near) for (const c of game.cars) if (c.ai instanceof PoliceAI && !c.dead && !c.ai.leave && Math.hypot(c.x - PP.x, c.y - PP.y) < 60) { near = true; break; }
  if (near) s.t += dt;
  if (s.t >= POLICE.surrender.cuffT) {
    POL.surrender = null;
    const R = POLICE.surrender, fine = Math.min(R.fineMax, Math.round(save.cash * R.fine));
    const at = nearestPlace(world.places.polices || [world.places.police]);
    startFade('Arrested', 'You gave yourself up. Fined ' + money(fine) + '. You keep your guns.', () => { save.cash = Math.max(0, save.cash - fine); clearPolice(); respawnAt(at); }, true);
  }
}
