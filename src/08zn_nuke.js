// ---------- the F/A-18's secret fifth weapon: the nuke (NUKE) ----------
// The 5 key picks it in the fighter (06d_fighter.js, FJ_W's fifth entry, never reached with Q or the mouse wheel);
// J drops it; it falls exactly like a Mk 84 and where it lands NUKE.boom sets this file going. The rest of the game
// calls three hooks: NUKE.update every frame (frameLogic, 10_main.js), NUKE.draw in the main pass's see-through
// part (renderMain, 08d_render.js: blending on, depth writes off, culling off) and NUKE.overlay over the finished
// picture before the HUD (render). What it leaves behind, the crater and the city brought down, is 08zo_ruin.js (RUIN).
//
// What happens, in order (t is seconds since it went off):
//   t = 0    a white flash fills the screen (NUKE.overlay) and a light brighter than the sun lights the whole city
//            for a moment (FX_LIGHTS, 06c_fx.js), then follows the fireball's glow. You go straight to five stars.
//   0 to 2   the fireball grows to about 1500 across in a second, white-hot, cooling through yellow and orange as
//            soot forms on its skin. The shockwave leaves it: a thin bright dome of condensation (a Wilson cloud)
//            for the first few seconds, a ring of dust racing out along the ground, and a faint shimmer at its edge
//            that carries on out to R_FEEL. Everything on the ground inside R_KILL is wiped out as the front reaches
//            it: cars wrecked, burning and thrown outward, people knocked flat (no blood: they get up later),
//            planes and the helicopter brought down. When it reaches you it really hits: the camera shakes hard, the
//            jet is slammed (fjShock: a shove and a tumble, damage, destroyed if very close), on foot or in a car
//            you are thrown or knocked out, a wall of dust and grit streaks past and the air goes brown for a while.
//            Its sound arrives with it, not with the flash.
//   2 to 10  the fireball rises and rolls itself into a ring vortex: the cap of the mushroom cloud, a flattened dome
//            with a rolled rim underneath whose glowing core shows through the smoke; a stem of dust rises under
//            it; a base surge of dust rolls out across the ground.
//   to 90    the cap climbs to about 3400 and spreads to 4000 across, the glow dies away, the cloud is lit by the sun
//            and leans with the wind; fires burn round ground zero (flames glowing in low smoke inside the volume,
//            and the game's own flames and smoke, fxBurn); then it all thins out and is gone.
//
// How it is drawn (no billboards): the cloud is a volume ray-marched in a fragment shader. Each part is a shape
// with a distance function (the fireball a ball, the cap an ellipsoid smoothly joined to a torus, the stem a
// column, the base surge a flattened ring and a thin layer inside it, the fires a low disc), eroded into billows
// by 3D noise (a 64 cubed noise texture made once on the graphics card, NK_FS_NOISE: billowy Worley noise mixed
// with Perlin noise).
// The cap's noise is turned round the torus's core as time goes on, so the cap visibly rolls; the stem's rises and
// twists, the surge's rolls outward. Light: the sun's, through the cloud's own bulk toward the sun (its self
// shadow, from the shapes without their noise, two taps), scattered forward more than back (a silver lining toward
// the sun); the sky's and the ground's, less deep inside; the fire's own light on the smoke round its glowing core;
// and the glow itself, white through yellow and orange to dull red by temperature. It is drawn in two stages:
//   1. at a fraction of the screen's size (NUKE_Q: a half on a graphics card, a third without one) into four
//      textures at once: the cloud, the near and the far side of the shockwave (its dust ring and its dome), and
//      how deep each one is (the depth weighted by where its light came from),
//   2. onto the picture at full size, back to front, each layer at its own depth (gl_FragDepth), so buildings in
//      front of it hide it: the far layer, the cloud, the near layer. Then (with a graphics card) the cloud's thick
//      parts are written into the depth buffer, so the sparks and smoke drawn after it stay hidden behind it.
//   The condensation dome is worked out exactly where each ray crosses it, not marched, and goes into the near and
//   far layers with the dust ring (its near side in front of the near dust, its far side behind the far dust).
// The cloud is hazed far less than the city (its own fog range, NK_FOG times longer), and drawn past the far
// plane, so it stands out over the horizon from far away.
const NUKE = {
  list: [],          // blasts going on, the newest last (NUKE.boom)
  R_KILL: 2400,      // everything on the ground within this is wiped out as the shockwave reaches it
  R_FEEL: 11000,     // how far the shockwave carries before it is too weak to notice
  LIFE: 92,          // seconds until the cloud has gone
  ready: false,      // the noise volume is made
  g: null,           // the GL programs, textures and targets (nkGL)
  stats: { maxShake: 0, hitJet: 0, cars: 0, peds: 0, ms: 0 },
};
const NK_FOG = 3.2;  // how much further than the city the cloud's haze reaches
const NK_WIND = [0.92, 0.39]; // the way the wind leans the cloud (the same light wind that drifts smoke east, 06c_fx.js)

// ---------- the shockwave's front: how far it has got after t seconds ----------
// Fast at first (3750 a second), settling to 1250 a second: it reaches R_KILL in about a second, 6000 in 3.6 s and
// R_FEEL in 7.6 s. That catches a jet flying on after the release at any ordinary speed (only a jet that turns away
// at once in full afterburner outruns it), and is still slow enough to be seen racing in from the ground.
NUKE.front = t => 1250 * t + 1500 * (1 - Math.exp(-t / 0.6));
// when it reaches distance d (Newton's method on NUKE.front)
NUKE.timeAt = d => { let t = d / 2000; for (let k = 0; k < 24; k++) t = Math.max(0, t - (NUKE.front(t) - d) / (1250 + 2500 * Math.exp(-t / 0.6))); return t; };

// ---------- the shape of everything at time t: the numbers the shader draws with ----------
const nkS = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let NK_TFEEL = 0; // (when the front reaches R_FEEL, worked out once)
function nkShape(b) {
  const t = b.t, S = b.S || (b.S = {});
  // the fireball: grows to 760 across its radius in about a second, its middle a little above the ground (it touches it)
  const rF = 760 * Math.pow(1 - Math.exp(-t / 0.3), 0.42) + 8 * Math.max(0, t - 1);
  const m = nkS(1.1, 7, t); // (how far the ball has rolled itself into the mushroom's cap)
  // the cap's middle climbs fast at first, slowing toward 3400 up
  const rise = 3300 * (1 - Math.exp(-t / 13)) * (1 - Math.exp(-(t / 2.6) * (t / 2.6)));
  const hC = 0.42 * rF + rise;
  const RCm = 700 + 900 * (1 - Math.exp(-t / 12)) + 7 * t, RC = lerp(rF, RCm, m);
  const VC = lerp(rF, 0.4 * RCm, m);
  S.ball = [hC, rF, 0, m];
  // the core's heat: white-hot (above 1.2) for half a second, orange by 2 s, dull red by 12 s, gone by 30 s
  const H = 1.8 * Math.exp(-t / 0.8) + 0.8 * Math.exp(-t / 11);
  S.heat = H;
  S.ball[2] = H * (1 - m * 0.5);
  // (b.roll and b.sroll, how far the cap's ring vortex and the base surge have rolled, are added up in NUKE.update)
  S.cap = [hC, RC, VC, b.roll];
  S.cap2 = [0.6 * RC, 0.36 * RC, H * nkS(1.5, 5, t), 1];
  // the stem: grows in under the rising cap, wide at its foot
  const sk = nkS(1.4, 6, t);
  S.stem = [(320 + 280 * nkS(2, 22, t)) * sk, (150 + 150 * nkS(3, 30, t)) * sk, 0.3 * RC * sk, sk];
  // the base surge: a ring of dust rolling out across the ground, slowing as it goes
  const Rb = 2150 * (1 - Math.exp(-Math.max(0, t - 0.3) / 8.5));
  S.surge = [Rb, 80 + 230 * nkS(0, 12, t), b.sroll, nkS(0.3, 1.5, t)];
  // the shockwave: its dust ring (radius, how far its dust trails behind, how high it rises, how thick it is)
  const Rs = NUKE.front(t);
  S.Rs = Rs;
  S.ring = [Rs, 130 + 0.05 * Rs, 70 + 0.02 * Rs, 0.009 * Math.exp(-Rs / 5200) * nkS(0.15, 0.5, t) * (1 - nkS(7, 10, t))];
  // the condensation dome: strong for the first few seconds, then a faint shimmer at the front out to R_FEEL
  const tf = NK_TFEEL || (NK_TFEEL = NUKE.timeAt(NUKE.R_FEEL));
  S.shell = [nkS(0.2, 0.5, t) * (1 - nkS(1.1, 2.8, t)), 140 + 0.06 * Rs, nkS(0.3, 0.8, t) * (1 - nkS(tf - 3, tf, t)), t];
  // the wind leans the cloud over (the stem's top and the cap drift with it), and in the end it all thins away
  const lean = 11 * t + 160 * nkS(5, 40, t);
  S.misc = [NK_WIND[0] * lean, NK_WIND[1] * lean, 1 - nkS(NUKE.LIFE - 32, NUKE.LIFE, t), nkS(30, NUKE.LIFE, t)];
  // the fires left burning round ground zero: they catch as the dust settles, and burn for a minute
  S.fire = nkS(1.5, 4, t) * (1 - nkS(52, 82, t));
  S.top = hC + VC * 1.25 + 220;
  S.rad = Math.max(RC * 1.18 + 260, Rb + 320, rF * 1.2 + 80, S.fire > 0 ? 1560 : 0) + lean;
  return S;
}

// ---------- going off ----------
// x, y on the map and z the height it struck at (the ground, a road deck or a roof). remote: online, another player
// dropped it (09h_sync.js): it goes off here too, the same, but the stars and the crime are theirs
NUKE.boom = (x, y, z, remote) => {
  const gz = Math.max(0, Math.min(z || 0, groundAt(x, y, (z || 0) + 5) + 2));
  const b = { x, y, z: gz, t: 0, done: new Set(), fires: [], pops: [], heard: false, hitMe: false, roll: 0, sroll: 0, remote: !!remote };
  if (!remote) SYNC.emit('nk', 0, Math.round(x), Math.round(y), Math.round(z || 0));
  NUKE.list.push(b);
  if (NUKE.list.length > 2) NUKE.list.shift();
  NUKE.prepare();
  NUKE.stats.cars = 0; NUKE.stats.peds = 0; NUKE.stats.hitJet = 0; NUKE.stats.maxShake = 0;
  // the worst crime there is: straight to five stars
  if (game.state === 'play' && !game.fade && !remote) {
    addHeat(0, 5);
    game.crime = { label: 'Nuclear detonation', t: 5, rank: 99 };
  }
  // what it leaves behind: the crater, the scorched ground, the city brought down round it (08zo_ruin.js)
  b.ruin = RUIN.add(x, y);
  // the fires it leaves behind, starting a moment after the shockwave passes them
  for (let k = 0; k < 16; k++) {
    const a = rr(0, TAU), d = rr(160, NUKE.R_KILL * 0.55);
    b.fires.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, at: NUKE.timeAt(d) + rr(0.3, 2.5), end: rr(30, 70), k: rr(0.8, 1.7), e: 0 });
  }
  // the ground shakes at once (the shock through the ground is faster than through the air); the boom comes later
  nkDeep(b);
  return b;
};

// ---------- every frame ----------
NUKE.update = dt => {
  // (the tests reach the nuke through __ph, made at the end of 10_main.js, after this file)
  if (window.__ph && !window.__ph.NUKE) Object.assign(window.__ph, { NUKE, fjNext, fjShock, fjAmmo, fjDropNuke });
  for (let i = NUKE.list.length - 1; i >= 0; i--) {
    const b = NUKE.list[i], r0 = NUKE.front(b.t);
    b.t += dt;
    // the cap's ring vortex rolls quickly at first, then lazily; the base surge rolls outward as it spreads
    b.roll += dt * (0.05 + 0.32 * Math.exp(-b.t / 14)) * nkS(1.1, 7, b.t);
    b.sroll += dt * (0.08 + 0.4 * Math.exp(-b.t / 8));
    const r1 = NUKE.front(b.t);
    SYNC.remote = true; nkFront(b, r0, r1); SYNC.remote = false; // (online: each player's game does this to its own things; nobody is told)
    nkAfter(b, dt);
    if (b.t > NUKE.LIFE) NUKE.list.splice(i, 1);
  }
  RUIN.update(dt); // (the city coming down as the front reaches it, the fires in the ruins: 08zo_ruin.js)
};

// what the shockwave reaches this frame, between radius r0 and r1 (anything already behind the front when it
// arrived, like traffic that drives in afterwards, is left alone)
function nkFront(b, r0, r1) {
  if (r0 > NUKE.R_FEEL + 400) return;
  const R = NUKE.R_KILL, lo = r0 - 60, D = b.done;
  for (const c of game.cars) {
    if (D.has(c)) continue;
    const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy);
    if (d > r1 || d < lo) continue;
    D.add(c);
    const ux = d > 1 ? dx / d : 1, uy = d > 1 ? dy / d : 0;
    if (c === player.car) continue; // (you are done below)
    if (d < R) { nkWreck(b, c, d, ux, uy); NUKE.stats.cars++; }
    else if (d < R * 2) { const k = 1 - (d - R) / R; c.damage(c.maxHp * 0.5 * k, true); c.vx += ux * 160 * k; c.vy += uy * 160 * k; c.sleep = false; }
  }
  for (const q of game.peds) {
    if (D.has(q)) continue;
    const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy);
    if (d > r1 || d < lo) continue;
    D.add(q);
    const ux = d > 1 ? dx / d : 1, uy = d > 1 ? dy / d : 0;
    if (d < R) {
      // knocked flat and thrown (the game's cartoon rule: they get up again, later than usual)
      const k = 1 - d / R, sp = 150 + 380 * k;
      if (q.state !== 'down') q.shot(ux, uy, false);
      q.vx = ux * sp; q.vy = uy * sp; q.t = Math.max(q.t, 6 + 8 * k);
      NUKE.stats.peds++;
    } else if (d < R * 2.2) q.scare(b.x, b.y, rr(4, 7));
  }
  // the helicopter and planes: the shockwave is a dome, so their height counts
  for (const heli of HELIS) if (heli.on && !D.has(heli)) {
    const d = Math.hypot(heli.x - b.x, heli.y - b.y, (heli.alt || 300) - b.z);
    if (d <= r1) { D.add(heli); if (d < R * 1.5) hitHeli(heli.hp + 1e4, heli.x, heli.y, heli); }
  }
  for (const p of game.planes || []) {
    if (p.dead || D.has(p) || p === player.plane || p.net) continue; // (p.net: another player's, which their game brings down)
    const d = Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z);
    if (d > r1 || d < lo) continue;
    D.add(p);
    if (d < R * (p.air ? 1.5 : 1)) crashPlane(p);
  }
  // you
  if (!D.has(player)) {
    const P = player.plane || player.car || player, pz = player.plane ? player.plane.z : P.z || 0;
    const dx = P.x - b.x, dy = P.y - b.y, dz = player.plane ? pz - b.z : 0, d = Math.hypot(dx, dy, dz);
    if (d <= r1) { D.add(player); nkHitMe(b, d, dx / Math.max(1, d), dy / Math.max(1, d), dz / Math.max(1, d)); }
  }
}
// a car the front reaches: wrecked, burning, thrown outward and spun (not the whole explode(): there are dozens)
function nkWreck(b, c, d, ux, uy) {
  const k = 1 - d / NUKE.R_KILL, heavy = c.spec.tracked ? 0.25 : c.mass > 3000 ? 0.6 : 1;
  c.dead = true; c.fire = 0; c.health = 0; c.siren = false; c.ai = null; c.boosting = false; c.inBoost = false;
  c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.sleep = false;
  // (the nearer ones burn hard; most smoulder, so dozens of fires do not flood the smoke)
  c.deadAt = game.time - (k > 0.65 && Math.random() < 0.5 ? rr(0, 3) : rr(8, 17));
  const sp = (170 + 700 * k * k) * heavy;
  c.vx += ux * sp; c.vy += uy * sp; c.vz = Math.max(c.vz, (90 + 430 * k) * heavy); c.z += 0.1; c.w += rr(-1, 1) * (2 + 8 * k) * heavy;
  // now and then a fuel tank goes up a moment later
  if (b.pops.length < 7 && Math.random() < 0.22) b.pops.push({ c, at: b.t + rr(0.6, 7) });
}
// the shockwave reaching you: (ux, uy, uz) is the way from the blast to you
function nkHitMe(b, d, ux, uy, uz) {
  const R = NUKE.R_KILL;
  b.hitMe = true; b.meT = b.t;
  // its roar arrives with it (nkSound), and the camera takes the blow and keeps rumbling (nkAfter)
  nkSound(b, d);
  const k = clamp(1 - (d - 600) / (NUKE.R_FEEL - 600), 0, 1);
  b.shake = 6 + 46 * Math.pow(k, 1.4); addShake(b.shake);
  if (game.state !== 'play') return;
  const p = player.plane;
  if (!p) nkDustBurst(b, player.car ? player.car.x : player.x, player.car ? player.car.y : player.y, ux, uy, clamp(1 - d / (R * 3), 0, 1));
  if (p && p.type === 'fighter') {
    // the jet is slammed: a shove away from the blast and a tumble (06d_fighter.js), damage, destroyed if very close
    NUKE.stats.hitJet = 1;
    fjShock(p, ux, uy, uz, Math.pow(k, 1.2));
    if (d < 1300) { toast('The shockwave tore the jet apart', 3); crashPlane(p); return; }
    const dmg = 2300 * Math.pow(clamp((4800 - d) / 3500, 0, 1), 1.5);
    if (dmg > 0) fjDamage(p, dmg);
    toast(d < 4800 ? 'The shockwave slammed into the jet' : 'The shockwave rocks the jet', 2.6);
  } else if (p) {
    // a small plane or an airliner: down if close, thrown about if not
    if (d < R * 1.2) { crashPlane(p); return; }
    p.vz = (p.vz || 0) + uz * 260 * k; p.roll += rr(-0.8, 0.8) * k; p.pitch += rr(-0.3, 0.3) * k;
  } else if (player.car) {
    const c = player.car;
    if (d < R * 0.5) { explode(c); return; } // (you are knocked out in it: the wasted moment watches it burn)
    const heavy = c.spec.tracked ? 0.3 : 1, kk = clamp(1 - d / (R * 2.5), 0, 1);
    if (d < R) c.damage(c.maxHp * (0.45 + 0.5 * (1 - d / R)), true);
    c.vx += ux * (120 + 620 * kk) * heavy; c.vy += uy * (120 + 620 * kk) * heavy; c.w += rr(-2, 2) * kk * heavy;
    if (!c.spec.tracked && kk > 0.25) { c.vz = Math.max(c.vz, 260 * kk); c.z += 0.1; }
    c.sleep = false;
  } else if (INT.on) {
    if (d < R * 0.5) knockOut();
  } else {
    // on foot: knocked out close in, thrown flat further out, staggered beyond
    if (d < R * 0.5) { knockOut({ x: b.x, y: b.y, z: b.z, size: 3 }); return; }
    const kk = clamp(1 - d / (R * 2.2), 0, 1);
    if (kk <= 0) return;
    knockPlayer(null, 300);
    player.down = 1.2 + 1.6 * kk; player.vx = ux * (140 + 420 * kk); player.vy = uy * (140 + 420 * kk); player.vz = 110 * kk;
    if (d < R) hurtPlayer(25 + 45 * (1 - d / R));
  }
}
// on the ground, the front arriving: a wall of dust and grit streaks past you, and the air goes brown for a while
// (the game's own puffs and debris, 06c_fx.js; the brown is NUKE.overlay's)
function nkDustBurst(b, x, y, ux, uy, k) {
  if (k <= 0) return;
  const n = Math.round(10 + 26 * k), a0 = Math.atan2(uy, ux);
  for (let i = 0; i < n; i++) {
    const a = a0 + rr(-1.1, 1.1), back = rr(40, 420), side = rr(-260, 260), sp = rr(380, 820) * (0.5 + k);
    fxAdd(1, x - ux * back - uy * side, y - uy * back + ux * side, rr(4, 60), Math.cos(a) * sp, Math.sin(a) * sp, rr(10, 60), rr(18, 34), rr(40, 90), rr(1.2, 2.6), 0, 0, 1.3, 6, rr(0, 0.25));
  }
  PZ = 8;
  for (let i = 0; i < Math.round(14 * k); i++) {
    const a = a0 + rr(-0.8, 0.8), sp = rr(500, 900), q = addPart('debris', x - ux * rr(50, 300), y - uy * rr(50, 300), Math.cos(a) * sp, Math.sin(a) * sp, rr(0.6, 1.2), rr(2, 4), '#3a332c', false, 0, 1.2);
    if (q) { q.vr = rr(-12, 12); q.vz = rr(60, 220); }
  }
  PZ = null;
  b.dust = k; b.dustT = b.t;
}
// the rest of each frame: the fireball's light, the rumble, fuel tanks going up, the fires left behind
function nkAfter(b, dt) {
  const t = b.t, S = nkShape(b);
  // the light: blinding for a moment, then the fireball's glow, fading as it cools
  const fl = 16 * Math.exp(-t / 0.22), H = S.heat, glow = Math.min(4, 2.2 * H * H) * (1 - nkS(20, 40, t));
  if (fl + glow > 0.02) {
    const c = H > 1.1 ? [1, 0.93, 0.8] : H > 0.6 ? [1, 0.62, 0.28] : [1, 0.36, 0.12];
    FX_LIGHTS.unshift({ x: b.x + S.misc[0] * 0.3, y: b.z + S.ball[0], z: b.y + S.misc[1] * 0.3, r: 7000 + 8000 * Math.exp(-t / 0.5), c: [fl + glow * c[0], fl * 0.95 + glow * c[1], fl * 0.88 + glow * c[2]], t: 0, life: 0.001, steady: true }); // (renewed every frame)
  }
  // the ground trembles at first; then, once the front has passed you, a long rumble dying away
  const dc = Math.hypot(PP.x - b.x, PP.y - b.y);
  if (t < 1.2 && dc < 6000) addShake(4 * (1 - dc / 6000) * (1 - t / 1.2));
  if (b.hitMe) { const s = b.shake * Math.exp(-(t - b.meT) / 1.3) + 2.5 * Math.exp(-(t - b.meT) / 6); if (s > 0.3) addShake(s); }
  NUKE.stats.maxShake = Math.max(NUKE.stats.maxShake, cam.shake);
  // (if you were far beyond its reach, a faint far-off rumble when it would have got to you)
  if (!b.heard && b.t > 1 && NUKE.front(b.t) > Math.min(NUKE.R_FEEL + 4000, Math.hypot(PP.x - b.x, PP.y - b.y))) nkSound(b, Math.hypot(PP.x - b.x, PP.y - b.y));
  for (let i = b.pops.length - 1; i >= 0; i--) {
    const p = b.pops[i];
    if (t < p.at) continue;
    b.pops.splice(i, 1);
    if (game.cars.includes(p.c)) { fxBoom(p.c.x, p.c.y, (p.c.z || 0) + 6, 0.8); sfxExplosion(p.c.x, p.c.y); }
  }
  // fires burning round ground zero for a minute or so (the game's own flames and smoke, fxBurn)
  for (const f of b.fires) {
    if (t < f.at || t > f.at + f.end) continue;
    if ((f.e -= dt) > 0 || !onScreen(f.x, f.y, 160)) continue;
    f.e = rr(0.12, 0.22);
    fxBurn(f.x + rr(-20, 20), f.y + rr(-20, 20), groundAt(f.x, f.y, b.z + 40), f.k * (1 - nkS(f.end * 0.6, f.end, t - f.at)));
  }
}

// ---------- sound: a deep, long blast and a rolling rumble, arriving with the shockwave ----------
// (noise from the game's own buffer, looped: the bursts here last far longer than the buffer)
function nkNoise(t, dur, f0, f1, vol, att, type, q) {
  if (!(vol > 0.0005)) return;
  const ac = audio.ctx, s = ac.createBufferSource(); s.buffer = audio.noise; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.Q.value = q || 0.7;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(audio.master); s.start(t, Math.random() * 1.8); s.stop(t + dur + 0.1);
}
// the moment it goes off: a deep swell you feel more than hear (the light has come, the sound has not)
function nkDeep(b) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime, d = Math.hypot(PP.x - b.x, PP.y - b.y), v = clamp(1 - d / 16000, 0.15, 1);
  tone(t, 34, 24, 2.6, 0.32 * v, 'sine'); nkNoise(t, 2.2, 140, 50, 0.16 * v, 0.4);
}
// the blast reaching you from distance d
function nkSound(b, d) {
  if (b.heard) return;
  b.heard = true;
  if (!audio.ready) return;
  const t = audio.ctx.currentTime, v = clamp(1.15 - d / 13000, 0.12, 1), near = clamp(1 - d / 5000, 0, 1);
  // the crack of the front and its boom: a wall of noise falling from bright to dark over seconds
  nkNoise(t, 5.5, 2600 + 3000 * near, 90, 1.0 * v, 0.012);
  nkNoise(t, 1.2, 6000, 900, 0.5 * v * near, 0.005, 'bandpass', 0.6);
  // the deep heart of it: a falling sub tone and a long, low thunder
  tone(t, 62, 24, 3.2, 0.95 * v, 'sine'); tone(t + 0.02, 44, 21, 4.5, 0.6 * v, 'triangle');
  nkNoise(t + 0.15, 9, 420, 60, 0.85 * v, 0.25);
  // crackle and debris close in
  for (let k = 0; k < 6; k++) noiseBurst(t + rr(0.05, 1.4), rr(0.08, 0.3), rr(1500, 4000), 300, 0.25 * v * near, 'bandpass');
  // the rolling rumble that goes on, swelling and fading as the echoes come back
  for (let k = 0; k < 4; k++) nkNoise(t + 1 + k * rr(1.6, 2.6), rr(5, 8), 220, 45, (0.42 - k * 0.07) * v, rr(0.8, 1.6));
}

// ---------- drawing ----------
// a big triangle over the whole screen: the shaders work out each pixel's ray from the camera
const NK_VS = `#version 300 es
layout(location=0) in vec2 aP;
void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;
// the noise volume: each draw fills one layer of the 64 cubed texture. Everything repeats across the cube.
//   r  billows: Worley noise turned inside out (round domes), three octaves, with Perlin noise through it
//   g  finer billows for the edges (three higher octaves of Worley)
//   b  smooth Perlin turbulence (where the glow shows through, how the dust streaks)
//   a  small cells (the condensation dome's mottling)
const NK_FS_NOISE = `#version 300 es
precision highp float;
uniform float uZ, uN;
out vec4 o;
vec3 hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
float worley(vec3 p, float C, float s) {
  vec3 X = p * C, i = floor(X), f = X - i;
  float best = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = vec3(float(x), float(y), float(z));
    vec3 fp = c + hash3(mod(i + c, C) + s) - f;
    best = min(best, dot(fp, fp));
  }
  return clamp(sqrt(best), 0.0, 1.0);
}
float gnoise(vec3 p, float P, float s) {
  vec3 X = p * P, i = floor(X), f = X - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n[8];
  for (int k = 0; k < 8; k++) {
    vec3 c = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
    vec3 g = hash3(mod(i + c, P) + s) * 2.0 - 1.0;
    n[k] = dot(g, f - c);
  }
  return mix(mix(mix(n[0], n[1], u.x), mix(n[2], n[3], u.x), u.y), mix(mix(n[4], n[5], u.x), mix(n[6], n[7], u.x), u.y), u.z);
}
void main() {
  vec3 p = vec3(gl_FragCoord.xy, uZ + 0.5) / uN;
  float w1 = worley(p, 4.0, 1.0) * 0.6 + worley(p, 8.0, 2.0) * 0.27 + worley(p, 16.0, 3.0) * 0.13;
  float pf = gnoise(p, 4.0, 4.0) * 0.55 + gnoise(p, 8.0, 5.0) * 0.28 + gnoise(p, 16.0, 6.0) * 0.17;
  float r = (1.0 - w1) * 0.72 + pf * 0.45;
  float w2 = worley(p, 6.0, 7.0) * 0.6 + worley(p, 12.0, 8.0) * 0.27 + worley(p, 24.0, 9.0) * 0.13;
  float pb = gnoise(p, 2.0, 10.0) * 0.55 + gnoise(p, 4.0, 11.0) * 0.3 + gnoise(p, 8.0, 12.0) * 0.15;
  o = vec4(clamp((r - 0.18) / 0.7, 0.0, 1.0), clamp((1.0 - w2 - 0.25) / 0.6, 0.0, 1.0), clamp(pb * 1.1 + 0.5, 0.0, 1.0), 1.0 - worley(p, 16.0, 13.0));
}`;
// the volume, marched at low resolution into four targets: the cloud, the near and far side of the shockwave's
// dust ring, and their depths (packed into the bytes of the fourth, pack16 and pack8)
const NK_FS_MARCH = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec3 uEye, uFwd, uRight, uUp, uG;
uniform vec2 uTan, uRes;
uniform float uT, uSteps, uRSteps, uDetail, uFire;
uniform vec4 uBall, uCap, uCap2, uStem, uSurge, uRing, uMisc, uBound, uShell, uGlowL;
uniform vec3 uSunDir, uSunCol, uAmbSky, uAmbGnd, uFogCol;
uniform vec2 uFog;
layout(location=0) out vec4 oMain;
layout(location=1) out vec4 oNear;
layout(location=2) out vec4 oFar;
layout(location=3) out vec4 oDepth;
vec4 nz(vec3 p) { return textureLod(uNoise, p, 0.0); }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
// how far up the cloud a height is, for the lean of the wind
float leanK(float y) { float h = clamp(y / max(uCap.x, 1.0), 0.0, 1.4); return h * sqrt(h); }
// the cap (the fireball turning into a flattened dome joined to a ring vortex under it); c is leaned
float capSD(vec3 c) {
  float dB = length(c - vec3(0.0, uBall.x, 0.0)) - uBall.y;
  if (uBall.w <= 0.001) return dB;
  float dE = sdEll(c - vec3(0.0, uCap.x + 0.12 * uCap.z, 0.0), vec3(uCap.y * 0.8, uCap.z * 0.82, uCap.y * 0.8));
  vec3 tq = c - vec3(0.0, uCap.x - 0.3 * uCap.z, 0.0);
  float dT = length(vec2(length(tq.xz) - uCap2.x, tq.y * 1.2)) - uCap2.y;
  return mix(dB, smin(dE, dT, 0.28 * uCap.y), uBall.w);
}
// the stem: a column from the ground up into the cap, wide at its foot; c is leaned
float stemSD(vec3 c) {
  float top = uCap.x - 0.3 * uCap.z, y = clamp(c.y / max(top, 1.0), 0.0, 1.0);
  float r = mix(mix(uStem.x, uStem.y, smoothstep(0.0, 0.3, y)), uStem.z, smoothstep(0.6, 1.0, y));
  return max(length(c.xz) - r, c.y - top);
}
// the base surge: a rolling ring of dust at its edge (x) and a lower layer inside it (y)
vec2 surgeSD(vec3 q) {
  float R = uSurge.x, H = uSurge.y, w = 0.17 * R + 80.0, rr = length(q.xz);
  vec2 e = vec2((rr - (R - w)) / w, (q.y - 0.45 * H) / (0.7 * H));
  // (the layer inside the rolling front is thickest just behind it and thins toward ground zero)
  float top = H * (0.18 + 0.42 * smoothstep(0.0, R - w * 0.5, rr));
  return vec2((length(e) - 1.0) * min(w, 0.7 * H), max(rr - (R - w * 0.6), q.y - top));
}
// the cloud's bulk at a point without the noise (for its shadow and how much sky reaches it), as extinction
float bulk(vec3 q) {
  vec3 c = q; c.xz -= uMisc.xy * leanK(q.y);
  float e = clamp(-capSD(c) / (0.32 * max(uCap.y, 60.0)), 0.0, 1.0) * mix(0.016, 0.0095, uBall.w);
  if (uStem.w > 0.0) e += clamp(-stemSD(c) / (0.5 * uStem.y + 40.0), 0.0, 1.0) * 0.005 * uStem.w;
  if (uSurge.w > 0.0) { vec2 s = surgeSD(q); e += (clamp(-s.x / 160.0, 0.0, 1.0) * 0.0035 + clamp(-s.y / 120.0, 0.0, 1.0) * 0.0012) * uSurge.w; }
  return e * uMisc.z;
}
// how far the ray can safely jump: the distance to the nearest place any part could have some density
float reach(vec3 q) {
  vec3 c = q; c.xz -= uMisc.xy * leanK(q.y);
  float d = capSD(c) - 0.16 * max(uCap.y, 60.0);
  if (uStem.w > 0.0) d = min(d, stemSD(c) - 0.25 * uStem.y - 20.0);
  if (uSurge.w > 0.0) { vec2 s = surgeSD(q); d = min(d, min(s.x - 130.0, s.y - 110.0)); }
  if (uFire > 0.0) d = min(d, max(length(q.xz) - 1500.0, q.y - 170.0));
  return d;
}
// glow by temperature: dull red, orange, yellow, white
vec3 fireCol(float h) {
  vec3 c = mix(vec3(0.32, 0.03, 0.0), vec3(1.0, 0.24, 0.03), smoothstep(0.05, 0.4, h));
  c = mix(c, vec3(1.0, 0.56, 0.14), smoothstep(0.35, 0.75, h));
  c = mix(c, vec3(1.0, 0.86, 0.52), smoothstep(0.7, 1.15, h));
  return mix(c, vec3(1.0, 0.99, 0.94), smoothstep(1.1, 1.7, h));
}
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * c, 1.5); }
// noise rolled round a ring's core: w is the point's place round the core (out from it, up), r0 the ring's radius,
// dir which way it lies round the ring, ang how far the ring has rolled. Turning noise round a core moves points
// to other radii, which squeezes it round the ring more the further it turns, so two layers are used, each turned
// at most ROLLP and faded out as it starts again (a flow map), and the turn fades away from the core.
const float ROLLP = 0.9;
vec4 rolled(vec2 w, vec2 dir, float r0, float ang, float core, float sc, vec3 off) {
  float g = exp(-dot(w, w) / core), s = ang / ROLLP, f1 = fract(s), f2 = fract(s + 0.5), k = 1.0 - abs(2.0 * f1 - 1.0);
  vec4 n = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float f = i == 0 ? f1 : f2, a = f * ROLLP * g, ca = cos(a), sa = sin(a);
    vec2 wr = vec2(ca * w.x - sa * w.y, sa * w.x + ca * w.y);
    // (each fresh start of a layer gets fresh noise, so the restart never shows)
    float cyc = floor(i == 0 ? s : s + 0.5);
    n += nz(vec3(dir.x * (r0 + wr.x), wr.y, dir.y * (r0 + wr.x)) / sc + off + vec3(0.37, 0.61, 0.19) * cyc) * (i == 0 ? k : 1.0 - k);
  }
  // (two blended layers are flatter than one: stretch the result back out round its middle)
  return (n - 0.5) / sqrt(k * k + (1.0 - k) * (1.0 - k)) + 0.5;
}
// the volume at a point: extinction (how thick), and in F_* what it is
float F_heat, F_glow, F_dust, F_occ, F_bill, F_fire;
float field(vec3 q) {
  F_heat = 0.0; F_glow = 0.0; F_dust = 0.0; F_occ = 0.0; F_bill = 0.6; F_fire = 0.0;
  vec3 c = q; c.xz -= uMisc.xy * leanK(q.y);
  float ext = 0.0, fade = uMisc.z, ero = uMisc.w;
  // the fireball and the cap
  float soft = 0.32 * max(uCap.y, 60.0), dC = capSD(c), cv = clamp(0.5 - dC / soft, 0.0, 1.0);
  if (cv > 0.0) {
    vec3 tq = c - vec3(0.0, uCap.x - 0.3 * uCap.z, 0.0);
    float rho = length(tq.xz);
    vec2 dir = rho > 1e-3 ? tq.xz / rho : vec2(1.0, 0.0), w = vec2(rho - uCap2.x, tq.y);
    // (the ball's own noise swells with it and boils upward; the cap's rolls round the ring vortex's core)
    vec3 bq = c - vec3(0.0, uBall.x, 0.0), pb = bq / max(uBall.y, 1.0) * 0.95 + vec3(0.13, -uT * 0.11, 0.37);
    vec4 n0 = uBall.w < 0.999 ? nz(pb) : vec4(0.0), n1 = uBall.w > 0.001 ? rolled(w, dir, uCap2.x, uCap.w, 1.6 * uCap2.y * uCap2.y, 820.0, vec3(0.31, 0.07, 0.0)) : vec4(0.0);
    vec4 n = mix(n0, n1, uBall.w);
    // (the smooth channel adds big lumps, so the cap is never quite symmetrical)
    float bill = n.r + (n.b - 0.5) * 0.28 * uBall.w;
    if (uDetail > 0.5 && cv < 0.9) { vec4 d2 = nz((uBall.w > 0.5 ? c / 250.0 + vec3(0.0, -uT * 0.012, 0.0) : pb * 3.1) + vec3(0.5)); bill -= (1.0 - d2.g) * 0.22 * (1.0 - cv); }
    float cv2 = cv * (1.0 - 0.28 * ero);
    // (the billows: only the noise's domes survive toward the edge, and they firm up quickly, so their edges are
    // crisp and round like a cumulus's)
    float den = clamp((bill - (1.0 - cv2)) / max(cv2, 0.06) * mix(2.4, 1.1, ero), 0.0, 1.0) * (1.0 - 0.5 * ero);
    F_bill = bill;
    // heat: the whole ball at first, glowing right out to its skin; then the ring vortex's core, which shows
    // through the smoke under the cap and between its billows. As it cools, soot forms in patches over it.
    float rb = length(bq) / max(uBall.y, 1.0);
    float hb = uBall.z * (1.0 - 0.3 * smoothstep(0.3, 1.1, rb)) * (1.0 - uBall.w);
    float hc = uCap2.z * (exp(-dot(w, w) / (0.45 * uCap2.y * uCap2.y)) * 0.9 + 0.35 * smoothstep(0.2, 0.9, cv)) * uBall.w;
    float soot = smoothstep(0.6, 3.2, uT), pat = smoothstep(0.25, 0.75, n.b * 0.8 + n.r * 0.4);
    F_heat = max(hb, hc) * mix(0.82 + 0.36 * n.b, 0.15 + 1.1 * pat, soot);
    F_glow = uBall.z * (1.0 - uBall.w) * exp(-rb * 1.2) + uCap2.z * exp(-length(w) / (1.1 * uCap2.y)) * uBall.w;
    // (hot gas is thinner than cold smoke, so the glow reaches out from deeper inside)
    ext += den * mix(0.04, 0.026, uBall.w) * (1.0 - 0.55 * smoothstep(0.25, 0.9, F_heat));
    F_occ = cv;
  }
  // the stem
  if (uStem.w > 0.0) {
    float dS = stemSD(c), cs = clamp(0.5 - dS / (0.5 * uStem.y + 40.0), 0.0, 1.0);
    if (cs > 0.0) {
      float tw = c.y * 0.0007 + uT * 0.1, ct = cos(tw), st = sin(tw);
      vec4 n = nz(vec3(ct * c.x - st * c.z, c.y * 0.7 - uT * 30.0, st * c.x + ct * c.z) / 360.0 + vec3(0.7, 0.0, 0.2));
      float sb = n.r * 0.9 + n.g * 0.25;
      float den = clamp((sb - (1.0 - cs * (1.0 - 0.3 * ero))) / max(cs, 0.06) * 1.8, 0.0, 1.0) * uStem.w * (1.0 - 0.55 * ero);
      ext += den * 0.012;
      F_dust = max(F_dust, den);
      if (cv <= 0.0) F_bill = sb;
      F_occ = max(F_occ, cs * 0.8);
      F_glow += uCap2.z * 0.5 * smoothstep(0.5, 1.0, c.y / max(uCap.x, 1.0));
    }
  }
  // the base surge
  if (uSurge.w > 0.0) {
    vec2 s = surgeSD(q);
    float cr = clamp(0.5 - s.x / 260.0, 0.0, 1.0), cl = clamp(0.5 - s.y / 220.0, 0.0, 1.0);
    if (cr + cl > 0.0) {
      // its noise rolls outward round the ring's core
      float R = uSurge.x, H = uSurge.y, w0 = 0.17 * R + 80.0, rho = length(q.xz);
      vec2 dir = rho > 1e-3 ? q.xz / rho : vec2(1.0, 0.0), w = vec2(rho - (R - w0), q.y - 0.45 * H);
      vec4 n = rolled(vec2(w.x, -w.y), dir, R - w0, uSurge.z, 2.0 * w0 * w0, 760.0, vec3(0.2, 0.4, 0.9));
      // (thinner and wispier toward its top)
      float up = smoothstep(0.1, 1.0, q.y / max(H, 1.0));
      float den = clamp((n.r - (1.0 - cr) - up * 0.18) / max(cr, 0.06) * 1.8, 0.0, 1.0) + clamp((n.r * 0.75 + n.g * 0.4 - (1.0 - cl)) / max(cl, 0.06) * 1.5, 0.0, 1.0) * 0.3;
      ext += den * 0.0072 * uSurge.w * (1.0 - 0.45 * up);
      F_dust = max(F_dust, min(1.0, den * 1.4));
      if (cv <= 0.0) F_bill = n.r;
      F_occ = max(F_occ, max(cr, cl) * 0.6);
    }
  }
  // fires burning across the ground round ground zero: low, dark smoke with flames glowing in it here and there
  if (uFire > 0.0) {
    float rf = length(q.xz);
    if (rf < 1500.0 && q.y < 170.0) {
      vec4 n = nz(vec3(q.x, q.y * 3.0 - uT * 40.0, q.z) / 300.0 + vec3(0.5, 0.2, 0.8));
      float spot = smoothstep(0.62, 0.9, n.b * 0.7 + n.r * 0.5) * smoothstep(1500.0, 400.0, rf), low = smoothstep(170.0, 0.0, q.y);
      // (flames give out light by themselves, however thin the smoke round them)
      F_fire = spot * low * low * uFire;
      ext += (0.0005 + 0.004 * spot) * low * uFire;
      F_dust = max(F_dust, 0.35);
    }
  }
  return ext * fade;
}
// where the ray is inside a vertical cylinder round the blast between two heights: (in, out); in > out if never
vec2 cylT(vec3 ro, vec3 rd, float R, float y0, float y1) {
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - R * R, h = b * b - a * c;
  vec2 t = vec2(1e9, -1e9);
  if (a > 1e-9 && h > 0.0) { h = sqrt(h); t = vec2((-b - h) / a, (-b + h) / a); }
  else if (c < 0.0) t = vec2(-1e9, 1e9);
  if (abs(rd.y) > 1e-6) { float p = (y0 - ro.y) / rd.y, q = (y1 - ro.y) / rd.y; t = vec2(max(t.x, min(p, q)), min(t.y, max(p, q))); }
  else if (ro.y < y0 || ro.y > y1) t = vec2(1e9, -1e9);
  return t;
}
// a depth packed into 16 bits of two channels (rg), or 8 bits of one: log scaled so near ones are precise
vec2 pack16(float t) { float e = clamp(log2(1.0 + max(t, 0.0) / 8.0) / 13.0, 0.0, 1.0) * 255.0; return vec2(floor(e) / 255.0, fract(e)); }
float pack8(float t) { return clamp(log2(1.0 + max(t, 0.0) / 8.0) / 13.0, 0.0, 1.0); }
// the dust the shockwave's front raises, marched along one stretch of the ray. The dust is thickest right behind
// the front, so the steps bunch up toward the end of the stretch that touches the front (front: 0 its start, as
// on the near side, 1 its end, as on the far side) and spread out away from it.
vec4 ringSeg(vec3 ro, vec3 rd, vec2 s, float jit, float front, out float dep) {
  dep = 1e5;
  if (s.y <= s.x || uRing.w <= 0.0) return vec4(0.0);
  float n = uRSteps, len = s.y - s.x, T = 1.0, wd = 0.0, ws = 0.0;
  vec3 acc = vec3(0.0);
  vec3 lit = vec3(0.62, 0.55, 0.45) * (uSunCol * (0.45 + 0.4 * max(uSunDir.y, 0.0)) + mix(uAmbGnd, uAmbSky, 0.65) * 1.15);
  for (int i = 0; i < 10; i++) {
    if (float(i) >= n) break;
    // (u from 0 to 1 squared: fine steps at the front, longer ones further in)
    float u0 = float(i) / n, u1 = (float(i) + 1.0) / n, um = (float(i) + jit) / n;
    float dt = (u1 * u1 - u0 * u0) * len, t = front < 0.5 ? s.x + um * um * len : s.y - um * um * len;
    vec3 q = ro + rd * t;
    float behind = uRing.x - length(q.xz);
    float prof = exp(-max(behind, 0.0) / uRing.y) * smoothstep(-12.0, 40.0, behind);
    float hp = exp(-max(q.y, 0.0) / uRing.z);
    vec4 nn = nz(vec3(q.x, q.y * 2.2, q.z) / 600.0 + vec3(uT * 0.03, 0.0, 0.5));
    float den = uRing.w * prof * hp * (0.25 + 1.5 * nn.r * nn.g);
    float a = 1.0 - exp(-den * dt);
    acc += T * a * lit * (0.75 + 0.5 * nn.b);
    wd += T * a * t; ws += T * a; T *= 1.0 - a;
  }
  dep = ws > 1e-4 ? wd / ws : s.x;
  float f = 1.0 - smoothstep(uFog.x, uFog.y, dep);
  float al = 1.0 - T;
  return vec4(mix(uFogCol * al, acc, f), al * mix(0.5, 1.0, f));
}
// the condensation dome where the ray crosses it (the near crossing, or the far one), worked out exactly rather
// than marched: a thin shell at the front's radius, hazy and mottled, lit by the sky, the sun and the fireball
vec4 shellAt(vec3 ro, vec3 rd, bool far, out float dep) {
  dep = 1e5;
  float R = uRing.x, b = dot(ro, rd), c = dot(ro, ro) - R * R, h = b * b - c;
  if (h < 0.0) return vec4(0.0);
  h = sqrt(h);
  float t = far ? -b + h : -b - h;
  if (t < 0.0) return vec4(0.0);
  vec3 P = ro + rd * t, N = P / R;
  if (P.y < -4.0) return vec4(0.0);
  float mu = abs(dot(rd, N)), w = uShell.y;
  vec4 n = nz(P / 1700.0 + vec3(0.0, uShell.w * 0.02, 0.0));
  // (through a thin shell the path is longest where you look along it, so its edge is its brightest; the noise
  // breaks that edge up so it is never a clean line)
  float path = min(w / max(mu, 0.04 + 0.12 * n.g), 2.0 * sqrt(2.0 * R * w));
  float mott = smoothstep(0.25, 0.9, n.r) * (0.35 + 0.9 * n.a) * (1.0 - 0.6 * smoothstep(0.35, 1.0, P.y / R));
  float a = min(0.42, 1.0 - exp(-uShell.x * 0.0006 * mott * path * smoothstep(-4.0, 80.0, P.y)));
  // the shimmer of the front out to where it fades: a thin bright edge, broken up
  float sh = uShell.z * smoothstep(0.2, 0.0, mu - 0.05 * n.b) * smoothstep(0.3, 0.8, n.g * 0.7 + n.b * 0.5) * 0.12;
  if (a < 0.002 && sh < 0.002) return vec4(0.0);
  vec3 toB = normalize(vec3(0.0, uGlowL.w, 0.0) - P);
  vec3 col = vec3(0.92, 0.93, 0.95) * (uAmbSky * 1.25 + uSunCol * (0.55 + 0.45 * max(dot(N, uSunDir), 0.0)) + uGlowL.rgb * (0.45 + 0.55 * max(dot(-N, toB), 0.0)));
  float f = 1.0 - smoothstep(uFog.x, uFog.y, t);
  dep = t;
  return vec4(mix(uFogCol * a, col * a, f) + vec3(1.0, 0.98, 0.94) * sh * f, a * mix(0.4, 1.0, f) + sh * 0.25 * f);
}
// one premultiplied layer over another
vec4 over(vec4 a, vec4 b) { return a + b * (1.0 - a.a); }
void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 rd = normalize(uFwd + uRight * ndc.x * uTan.x + uUp * ndc.y * uTan.y), ro = uEye - uG;
  // (a fixed scatter of each pixel's first step, so the steps never show as bands)
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  oMain = vec4(0.0); oNear = vec4(0.0); oFar = vec4(0.0);
  float dMain = 1e5, dNear = 1e5, dFar = 1e5;
  // ---- the cloud ----
  vec2 tb = cylT(ro, rd, uBound.x, -6.0, uBound.y);
  if (rd.y < 0.0) tb.y = min(tb.y, (-6.0 - ro.y) / rd.y); // (it stops at the ground)
  tb.x = max(tb.x, 0.0);
  if (tb.y > tb.x) {
    // (steps a little longer further off, where a pixel covers more)
    float t = tb.x, T = 1.0, wd = 0.0, ws = 0.0, st0 = uBound.z * (1.0 + tb.x / 9000.0);
    vec3 acc = vec3(0.0), accE = vec3(0.0);
    float mu = dot(rd, uSunDir), ph = mix(hg(mu, 0.6), hg(mu, -0.25), 0.45);
    float l1 = 0.16 * max(uCap.y, 300.0), l2 = 0.55 * max(uCap.y, 300.0);
    vec3 smoke = mix(vec3(0.075, 0.066, 0.06), vec3(0.62, 0.5, 0.44), smoothstep(1.5, 12.0, uT));
    smoke = mix(smoke, vec3(0.86, 0.82, 0.78), smoothstep(10.0, 40.0, uT) * 0.7);
    vec3 dust = vec3(0.6, 0.5, 0.4), amb0 = mix(uAmbGnd, uAmbSky, 0.62);
    int maxI = int(uSteps);
    bool first = true;
    for (int i = 0; i < 160; i++) {
      if (i >= maxI || t > tb.y || T < 0.012) break;
      vec3 q = ro + rd * t;
      // empty space: jump to the nearest place there could be something
      float rch = reach(q);
      if (rch > st0) { t += rch * 0.9; continue; }
      if (first) { t += st0 * jit; q = ro + rd * t; first = false; }
      // inside: fine steps, but never so short that the ray runs out of steps before the far side
      float dt = max(st0, (tb.y - t) / float(maxI - i));
      float e = field(q);
      if (F_fire > 0.001) accE += T * fireCol(0.55 + 0.25 * F_fire) * F_fire * 0.006 * dt;
      if (e > 1e-6) {
        // the sun through the cloud's own bulk (two taps toward it), scattered forward more than back
        // (without a graphics card one tap, a little further out, stands in for the two)
        float sh = uDetail > -0.5 ? exp(-(bulk(q + uSunDir * l1) * l1 + bulk(q + uSunDir * l2) * (l2 - l1)) * 0.75) : exp(-bulk(q + uSunDir * l1 * 1.6) * l2 * 0.75);
        // (the noise's own hollows are darker: each billow is lit on its dome and shadowed in its creases)
        float cre = smoothstep(0.35, 0.95, F_bill);
        sh *= 0.7 + 0.3 * cre;
        vec3 alb = mix(smoke, dust, F_dust) * (0.84 + 0.26 * cre);
        // (light scattered many times inside a thick cloud keeps even its shaded parts from going black)
        vec3 sun = uSunCol * (sh * ph * 1.4 + 0.45 * sqrt(sh));
        vec3 amb = amb0 * (1.35 - 0.55 * F_occ) * (0.65 + 0.5 * cre) * (0.7 + 0.6 * clamp((q.y - uCap.x) / max(uCap.z, 100.0) + 0.5, 0.0, 1.0));
        vec3 fireL = fireCol(clamp(F_glow, 0.0, 1.2)) * min(F_glow, 1.6) * 1.8;
        vec3 col = alb * (sun + amb + fireL);
        float h = F_heat, em = h * (0.9 + 0.6 * h);
        float a = 1.0 - exp(-e * dt);
        acc += T * a * col;
        accE += T * a * fireCol(h) * em;
        wd += T * a * t; ws += T * a;
        T *= 1.0 - a;
      }
      t += dt;
    }
    float al = 1.0 - T;
    if (al > 0.002) {
      dMain = wd / max(ws, 1e-5);
      float f = 1.0 - smoothstep(uFog.x, uFog.y, dMain);
      oMain = vec4(mix(uFogCol * al, acc, f) + accE * mix(0.4, 1.0, f), al);
    }
  }
  // ---- the shockwave's dust ring: the stretch of ray before the inner cylinder (near), and after (far) ----
  if (uRing.w > 0.0) {
    float Ro = uRing.x, Ri = max(Ro - uRing.y * 3.5, 1.0), Hh = uRing.z * 3.5;
    vec2 o = cylT(ro, rd, Ro, -6.0, Hh), inn = cylT(ro, rd, Ri, -6.0, Hh);
    vec2 s1 = o, s2 = vec2(1e9, -1e9);
    if (inn.y > inn.x) { s1 = vec2(o.x, min(o.y, inn.x)); s2 = vec2(max(o.x, inn.y), o.y); }
    s1.x = max(s1.x, 0.0); s2.x = max(s2.x, 0.0);
    oNear = ringSeg(ro, rd, s1, jit, 0.0, dNear);
    oFar = ringSeg(ro, rd, s2, jit, 1.0, dFar);
  }
  // ---- the condensation dome: its near side goes over the near dust, its far side under the far dust ----
  if (uShell.x > 0.001 || uShell.z > 0.001) {
    float dn, df;
    vec4 sn = shellAt(ro, rd, false, dn), sf = shellAt(ro, rd, true, df);
    // (each layer's depth is its front-most part: what hides it must be in front of all of it)
    if (sn.a > 0.002) { oNear = over(sn, oNear); dNear = min(dNear, dn); }
    if (sf.a > 0.002) { if (oFar.a < 0.002) dFar = df; oFar = over(oFar, sf); }
  }
  oDepth = vec4(pack16(dMain), pack8(dNear), pack8(dFar));
}`;
// putting it on the picture, one layer per draw (uMode): 1 the far layer (the far side of the dome and of the dust
// ring), 2 the cloud, 3 the near layer (the near side of the dust ring and of the dome), 5 the cloud's thick parts
// into the depth buffer only. Each fragment's depth is where that layer is, so the city in front of it hides it.
const NK_FS_COMP = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler2D uMain, uNearT, uFarT, uDep;
uniform int uMode;
uniform vec2 uView, uPZ, uTan;
uniform vec3 uFwd, uRight, uUp;
out vec4 o;
float unpack16(vec2 v) { return 8.0 * (exp2((v.x + v.y / 255.0) * 13.0) - 1.0); }
uniform vec2 uLow; // (one low-resolution texel, in texture coordinates)
vec4 soft4(sampler2D s, vec2 uv) {
  vec2 d = uLow * 0.42;
  return (texture(s, uv + vec2(d.x, d.y)) + texture(s, uv + vec2(-d.x, d.y)) + texture(s, uv + vec2(d.x, -d.y)) + texture(s, uv - d)) * 0.25;
}
float unpack8(float v) { return 8.0 * (exp2(v * 13.0) - 1.0); }
// the depth buffer's value for a point t along the ray (past the far plane it sits just inside it)
float toDepth(float t, vec3 rd) { float d = max(t * dot(rd, uFwd), 0.01), z = (uPZ.x * -d + uPZ.y) / d; return clamp(z * 0.5 + 0.5, 0.0, 0.9999995); }
void main() {
  vec2 uv = gl_FragCoord.xy / uView, ndc = uv * 2.0 - 1.0;
  vec3 rd = normalize(uFwd + uRight * ndc.x * uTan.x + uUp * ndc.y * uTan.y);
  vec4 dv = texture(uDep, uv);
  if (uMode == 1 || uMode == 3) {
    vec4 c = uMode == 1 ? soft4(uFarT, uv) : soft4(uNearT, uv);
    if (c.a < 0.002) discard;
    o = c;
    gl_FragDepth = toDepth(unpack8(uMode == 1 ? dv.a : dv.b), rd);
    return;
  }
  vec4 c = uMode == 5 ? texture(uMain, uv) : soft4(uMain, uv);
  if (c.a < (uMode == 5 ? 0.9 : 0.002)) discard;
  o = c;
  gl_FragDepth = toDepth(unpack16(dv.rg), rd);
}`;

// the GL objects, made the first time they are needed (false if this graphics card cannot do them), and made
// again after the graphics card has been lost and given back (glSetup in 08d_render.js does the same for the rest)
glCanvas.addEventListener('webglcontextrestored', () => { NUKE.g = null; NUKE.ready = false; });
function nkGL() {
  if (NUKE.g) return NUKE.g.ok;
  const G = NUKE.g = { ok: false };
  try {
    G.march = glProgram(NK_VS, NK_FS_MARCH); G.comp = glProgram(NK_VS, NK_FS_COMP); G.gen = glProgram(NK_VS, NK_FS_NOISE);
    G.vao = gl.createVertexArray(); gl.bindVertexArray(G.vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    G.fb = gl.createFramebuffer(); G.w = 0; G.h = 0;
    G.ok = true;
  } catch (e) { console.warn('Nuke effect unavailable: ' + e); }
  return G.ok;
}
// the noise volume, made on the graphics card one layer at a time (only once)
const NK_N = 64;
NUKE.prepare = () => {
  if (NUKE.ready || !gl || !R3.ready || !nkGL()) return;
  const G = NUKE.g, prev = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
  G.noise = gl.createTexture();
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, G.noise);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, NK_N, NK_N, NK_N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_3D, null); gl.activeTexture(gl.TEXTURE0);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, NK_N, NK_N);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.useProgram(G.gen.p); gl.uniform1f(G.gen.u.uN, NK_N); gl.bindVertexArray(G.vao);
  for (let z = 0; z < NK_N; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, G.noise, 0, z);
    gl.uniform1f(G.gen.u.uZ, z); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, prev); gl.deleteFramebuffer(fb);
  gl.viewport(vp[0], vp[1], vp[2], vp[3]); gl.enable(gl.DEPTH_TEST);
  NUKE.ready = true;
};
// the low-resolution targets: four textures of the same size, remade when the picture's size changes
function nkTargets(w, h) {
  const G = NUKE.g;
  if (G.w === w && G.h === h) return;
  if (G.tex) for (const t of G.tex) gl.deleteTexture(t);
  G.tex = [];
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb);
  for (let i = 0; i < 4; i++) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    // (the depths must not be blended between pixels: they are packed)
    const f = i === 3 ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    G.tex.push(t);
  }
  G.w = w; G.h = h;
}
// how much of the screen it covers (pixels of the GL canvas: x0, y0, x1, y1), or null if none of it is in view
const _nkP = [0, 0, 0, 0];
function nkRect(b, S, W, H, wide) {
  if (wide) return [0, 0, W, H];
  const m = cam3.vp;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false;
  const cx = b.x + S.misc[0] * 0.5, cz = b.y + S.misc[1] * 0.5, R = S.rad;
  for (let k = 0; k < 16; k++) for (const hy of [b.z - 10, b.z + S.top]) {
    const a = k / 16 * TAU, x = cx + Math.cos(a) * R * 1.09, z = cz + Math.sin(a) * R * 1.09;
    for (let i = 0; i < 4; i++) _nkP[i] = m[i] * x + m[4 + i] * hy + m[8 + i] * z + m[12 + i];
    if (_nkP[3] <= 1) { behind = true; continue; }
    const sx = (_nkP[0] / _nkP[3] * 0.5 + 0.5) * W, sy = (_nkP[1] / _nkP[3] * 0.5 + 0.5) * H;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  if (behind) return [0, 0, W, H];
  x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(W, Math.ceil(x1) + 2); y1 = Math.min(H, Math.ceil(y1) + 2);
  return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
}
// the quality: the target's size against the picture's, and how many steps the march takes
// (s: the targets' size against the picture's; steps: the most steps a ray takes; st: a step inside the cloud;
// detail: 1 finer billows at the cloud's edge, 0 not, -1 not and one shadow tap instead of two)
const NUKE_Q = () => GQ.soft ? { s: 0.31, steps: 30, st: 50, ring: 4, detail: -1 } : [{ s: 0.4, steps: 48, st: 36, ring: 5, detail: 0 }, { s: 0.45, steps: 64, st: 28, ring: 6, detail: 0 }, { s: 0.5, steps: 90, st: 20, ring: 8, detail: 1 }, { s: 0.5, steps: 120, st: 15, ring: 8, detail: 1 }][GQ.level];
NUKE.forceQ = null; // (the photo tool sets a quality level here to show what a graphics card draws)
function nkCamera(P, b) {
  const C = cam3, u = P.u, L = LT;
  gl.uniform3f(u.uEye, C.eye[0], C.eye[1], C.eye[2]); gl.uniform3fv(u.uFwd, C.fwd); gl.uniform3fv(u.uRight, C.right); gl.uniform3fv(u.uUp, C.up);
  gl.uniform2f(u.uTan, C.tanX, C.tanY); gl.uniform3f(u.uG, b.x, b.z, b.y);
  gl.uniform3fv(u.uSunDir, L.sunDir); gl.uniform3fv(u.uSunCol, L.sunCol); gl.uniform3fv(u.uAmbSky, L.ambSky); gl.uniform3fv(u.uAmbGnd, L.ambGnd); gl.uniform3fv(u.uFogCol, L.fog);
  gl.uniform2f(u.uFog, C.fogS * NK_FOG, Math.max(C.fogE * NK_FOG, 9000));
}
NUKE.off = false; // (the photo tool turns the drawing off for a moment, to time what the volume itself costs)
NUKE.draw = () => {
  const b = NUKE.list[NUKE.list.length - 1];
  if (!b || !gl || NUKE.off || !nkGL()) return;
  const t0 = performance.now();
  if (!NUKE.ready) NUKE.prepare();
  if (!NUKE.ready) return;
  const G = NUKE.g, S = nkShape(b), Q = NUKE.forceQ || NUKE_Q(), W = glCanvas.width, H = glCanvas.height;
  // while the shockwave's dome and dust ring are about they can be anywhere on the screen
  const wide = S.shell[0] > 0.001 || (S.shell[2] > 0.001 && !GQ.soft) || S.ring[3] > 0;
  const rect = nkRect(b, S, W, H, wide);
  if (!rect) return;
  const lw = Math.max(8, Math.ceil(W * Q.s)), lh = Math.max(8, Math.ceil(H * Q.s));
  const prev = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
  // ---- 1. the volume at low resolution, into its four targets ----
  nkTargets(lw, lh);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2, gl.COLOR_ATTACHMENT3]);
  gl.viewport(0, 0, lw, lh);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 3, [1, 1, 1, 1]);
  gl.enable(gl.SCISSOR_TEST);
  const k = lw / W, kh = lh / H;
  gl.scissor(Math.floor(rect[0] * k), Math.floor(rect[1] * kh), Math.ceil((rect[2] - rect[0]) * k) + 2, Math.ceil((rect[3] - rect[1]) * kh) + 2);
  const M = G.march, u = M.u;
  gl.useProgram(M.p); nkCamera(M, b);
  gl.uniform2f(u.uRes, lw, lh); gl.uniform1f(u.uT, b.t);
  gl.uniform1f(u.uSteps, Q.steps); gl.uniform1f(u.uRSteps, Q.ring); gl.uniform1f(u.uDetail, Q.detail); gl.uniform1f(u.uFire, S.fire);
  gl.uniform4fv(u.uBall, S.ball); gl.uniform4fv(u.uCap, S.cap); gl.uniform4fv(u.uCap2, S.cap2); gl.uniform4fv(u.uStem, S.stem);
  gl.uniform4fv(u.uSurge, S.surge); gl.uniform4fv(u.uRing, S.ring); gl.uniform4fv(u.uMisc, S.misc); gl.uniform4f(u.uBound, S.rad, S.top, Q.st, 0);
  // (the dome: without a graphics card the faint shimmer that follows it out is left out, it keeps the whole
  // screen busy for seconds; and the fireball's light on it, its colour by how hot it is, and how high its middle is)
  gl.uniform4f(u.uShell, S.shell[0], S.shell[1], GQ.soft ? 0 : S.shell[2], S.shell[3]);
  const ht = S.heat, gc = ht > 1.1 ? [1, 0.93, 0.8] : ht > 0.6 ? [1, 0.62, 0.28] : [1, 0.36, 0.12], gk = Math.min(1.6, ht * 0.9);
  gl.uniform4f(u.uGlowL, gc[0] * gk, gc[1] * gk, gc[2] * gk, S.ball[0]);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, G.noise); gl.uniform1i(u.uNoise, 5);
  gl.bindVertexArray(G.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  // ---- 2. onto the picture, back to front, each layer at its own depth ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
  gl.viewport(0, 0, W, H);
  gl.scissor(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const C = G.comp, v = C.u;
  gl.useProgram(C.p); nkCamera(C, b);
  gl.uniform2f(v.uView, W, H); gl.uniform2f(v.uPZ, cam3.proj[10], cam3.proj[14]); gl.uniform2f(v.uLow, 1 / lw, 1 / lh);
  for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE6 + i); gl.bindTexture(gl.TEXTURE_2D, G.tex[i]); }
  gl.uniform1i(v.uMain, 6); gl.uniform1i(v.uNearT, 7); gl.uniform1i(v.uFarT, 8); gl.uniform1i(v.uDep, 9);
  // (the near and far layers only while the dome or the dust ring are about)
  const edge = wide;
  for (const mode of [1, 2, 3]) {
    if (mode !== 2 && !edge) continue;
    gl.uniform1i(v.uMode, mode); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // (the thick parts of the cloud go into the depth buffer, so the sparks and smoke drawn next stay behind it)
  if (!GQ.soft) {
    gl.colorMask(false, false, false, false); gl.depthMask(true);
    gl.uniform1i(v.uMode, 5); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.colorMask(true, true, true, true); gl.depthMask(false);
  }
  // ---- put back what the rest of the frame expects ----
  gl.disable(gl.SCISSOR_TEST);
  for (let i = 5; i < 10; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(i === 5 ? gl.TEXTURE_3D : gl.TEXTURE_2D, null); }
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  NUKE.stats.ms = performance.now() - t0;
};

// ---------- the heat haze where the shockwave's front crosses the ground ----------
// The finished 3D picture is drawn again into the overlay, shifted a few pixels and wavering, but only inside a
// band along the front (the ring where it meets the ground, as seen from the camera): what lies behind the front
// shimmers as if seen through hot air.
NUKE.hazeForce = false; NUKE.hazeK = 1; // (a tool can turn it on without a graphics card, and exaggerate it, to see it)
const _nkHP = [];
function nkHaze(b, W, H) {
  const S = b.S, Rs = S.Rs, dpr = view.dpr, n = 72, pts = _nkHP;
  pts.length = 0;
  for (let k = 0; k <= n; k++) {
    const a = k / n * TAU, x = b.x + Math.cos(a) * Rs, y = b.y + Math.sin(a) * Rs, q = w2s(x, b.z + 50, y);
    // (the band is as wide as about 70 units of the world where it is, but never less than 3 pixels)
    pts.push(q[2] > 1 ? [q[0] * dpr, q[1] * dpr, clamp(pxPerUnit(q[2]) * 70 * dpr, 3 * dpr, 60 * dpr)] : null);
  }
  const k0 = clamp(1.2 - Rs / 9000, 0, 1) * clamp((b.t - 0.25) / 0.3, 0, 1);
  if (k0 <= 0.02) return;
  ctx.save();
  ctx.beginPath();
  let any = false;
  // each stretch of the ring in front of the camera becomes a closed band: along one edge and back along the other
  for (let i = 0; i < pts.length; ) {
    if (!pts[i]) { i++; continue; }
    let j = i;
    while (j + 1 < pts.length && pts[j + 1]) j++;
    if (j > i) {
      const side = [];
      for (let k = i; k <= j; k++) {
        const a = pts[Math.max(i, k - 1)], c = pts[Math.min(j, k + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1;
        side.push([-dy / l * pts[k][2], dx / l * pts[k][2]]);
      }
      for (let k = i; k <= j; k++) { const p = pts[k], o = side[k - i]; if (k === i) ctx.moveTo(p[0] + o[0], p[1] + o[1]); else ctx.lineTo(p[0] + o[0], p[1] + o[1]); }
      for (let k = j; k >= i; k--) { const p = pts[k], o = side[k - i]; ctx.lineTo(p[0] - o[0], p[1] - o[1]); }
      ctx.closePath(); any = true;
    }
    i = j + 1;
  }
  if (any) {
    ctx.clip();
    const tt = game.time, kk = k0 * NUKE.hazeK, ox = (Math.sin(tt * 37) * 2.6 + Math.sin(tt * 23.3) * 1.6) * dpr * kk, oy = (-3 + Math.sin(tt * 29.1) * 1.8) * dpr * kk;
    ctx.globalAlpha = 0.8 * k0;
    try { ctx.drawImage(glCanvas, 0, 0, glCanvas.width, glCanvas.height, ox, oy, W, H); } catch (e) { /* the picture could not be read: no haze */ }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------- the flash, over the finished picture ----------
// Blinding white for a moment wherever you are looking, fading through warm yellow; and for a few seconds a glare
// round the fireball itself. Strongest close by, but even from far away it whites out the sky.
const _nkS = [0, 0, 0];
NUKE.overlay = () => {
  const b = NUKE.list[NUKE.list.length - 1];
  if (!b) return;
  const t = b.t, W = canvas.width, H = canvas.height;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  // (caught in the dust on the ground: the air goes brown, clearing over a few seconds)
  if (b.dust) {
    const a = b.dust * 0.55 * Math.exp(-(t - b.dustT) / 2.4) * clamp((t - b.dustT) / 0.15, 0, 1);
    if (a > 0.01) { ctx.globalAlpha = a; ctx.fillStyle = 'rgb(140,114,86)'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  // (the heat haze at the front, on a graphics card: copying the picture costs too much without one)
  if ((NUKE.hazeForce || !GQ.soft) && b.S && b.S.ring[3] > 0 && t > 0.25) nkHaze(b, W, H);
  if (t > 6) { ctx.restore(); return; }
  const E = cam3.eye, d = Math.hypot(E[0] - b.x, E[2] - b.y, E[1] - b.z), near = clamp(1.3 - d / 16000, 0.3, 1);
  const a = near * (t < 0.07 ? 1 : Math.exp(-(t - 0.07) / 0.42));
  if (a > 0.004) {
    const warm = clamp(t / 0.8, 0, 1);
    ctx.fillStyle = 'rgb(255,' + Math.round(255 - 18 * warm) + ',' + Math.round(255 - 70 * warm) + ')';
    ctx.globalAlpha = Math.min(1, a); ctx.fillRect(0, 0, W, H);
  }
  // the glare round the fireball, if it is in front of you
  const S = b.S;
  if (S) {
    const q = w2s(b.x, b.z + S.ball[0], b.y);
    if (q[2] > 0) {
      const g = near * Math.exp(-t / 1.1) * 0.85, r = Math.max(W, H) * (0.35 + 0.4 * Math.exp(-t / 0.6)), x = q[0] * view.dpr, y = q[1] * view.dpr;
      if (g > 0.01) {
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,248,230,' + g.toFixed(3) + ')'); gr.addColorStop(0.25, 'rgba(255,214,150,' + (g * 0.5).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,170,90,0)');
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      }
    }
  }
  ctx.restore();
};
