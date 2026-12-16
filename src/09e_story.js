// ---------- Story mode: Renny's story, told in missions ----------
// Story plays in the same city as Sandbox, on a save of its own (SAVE_KEY + '-story', 01_core.js), with the jobs,
// the tips and the apartment taken away (refillMarkers, updateTips, the tower's door) and a home of its own on the
// north side. Everything it changes in the city (a gutted house, the people it draws, its truck) is set up when
// Story starts (STORY.start), and a mode is chosen once a page load (Main menu reloads the page), so Sandbox always
// gets the city untouched.
//
// This file is the machinery every mission uses; the missions themselves are in their own files (09f_mission1.js):
//   subtitles     STORY.say(who, text) queues a line; lines play one after another, timed by the game's clock,
//                 so they wait while the game is paused. STORY.talking() says whether any are left
//   objective     STORY.obj = { text, sub }, drawn at the top of the screen
//   markers       STORY.marks: points with a label, drawn as a bouncing arrow over them (or at the screen's edge)
//   prompt        STORY.prompt = [key, words], drawn where the game's own prompts go
//   cutscenes     STORY.cine(): the controls are held, the HUD hides behind black bars, and STORY.shot(...) places
//                 the camera (cam3.fixed), moving it from one place to another over a shot's length
//   checkpoints   STORY.save(cp, data) keeps how far a mission has got in save.story; a failure (knocked out,
//                 arrested, the truck wrecked: STORY.fail) and a reload both pick up from the last one
//   the cast      STORY.cast: people the story draws itself (drawPeds), apart from the crowd (game.peds), so no
//                 crowd logic, car or police ever moves them; each plays the clip its mission forces on it
//   the clock     a mission runs on its own slow clock (STORY.clock: one game hour every six real minutes)
// Each mission is an object with begin(cp), frame(dt), keys(has), hud(L), draw(M), shadow(P), drawCast and the
// rest are optional. Every hook is called only while the game is being played (frameLogic stops when it is
// paused, on the map or in a menu), so a mission is pausable at any moment and carries on where it stopped.
const STORY = {
  on: false,        // Story is being played (game.mode === 'story')
  ready: false,     // its places are set up (the mission's setup ran)
  m: null,          // the mission running, or null in free roam
  q: [], line: null, // subtitles waiting, and the one showing { who, text, t, dur, radio }
  obj: null,        // the objective { text, sub }
  marks: [],        // markers { x, y, z, label }
  prompt: null,     // [key, words]
  cineOn: false, cineK: 0, cam: null, // a cutscene: its black bars (cineK 0 to 1) and the camera's shot
  lock: false,      // the controls held (in a cutscene)
  cast: [],         // people the story draws itself
  clock: null,      // the mission's own time of day (hours), or null for the game's clock
  holdPolice: false, // no police sent (a small town's chief has the road to himself)
  card: null,       // a place's name card { title, sub, t }
  pops: [],         // floating words over the world { x, y, z, text, col, t }
  overlay: null,    // a paper or card drawn over the picture: a function of the HUD's layout
  skipT: 0,
  lift: 0,         // how far up the subtitles go, over a mission's own panel
  yaw: null,       // the way walking goes, when a mission's camera is not the chase camera (camYaw)
};
// who speaks, and in what colour their name shows
const ST_WHO = {
  renny: ['Renny', '#ffb347'], junior: ['Junior', '#7fd8ff'], ophelia: ['Miss Ophelia', '#ff9ec7'], cal: ['Cal', '#c9e07a'],
  pruett: ['Chief Pruett', '#e9c46a'], radio: ['Radio', '#b9a7e8'], host: ['Late Shift Sports', '#b9a7e8'], caller: ['Caller', '#b9a7e8'],
};

// ---------------------------------------------------------------- the flatbed ----------------------------------------------------------------
// Renny's work truck: the Hauler's cab and chassis with an open bed of weathered planks on a steel frame, short
// stakes and a rail down each side, and a headache rack of pipe behind the cab. Only Story has one (never in
// traffic, never parked, never in the car stores: CAR_SHOP was made before it).
CAR_TYPES.flatbed = { name: 'Flatbed', len: 66, wid: 25, mass: 3600, accel: 58, vmax: 360, grip: 0.9, steer: 0.48, hp: 260, drive: 'rwd' };
CAR_DEF.flatbed = Object.assign({}, CAR_DEF.truck, {
  roofTop: 24.0,
  more(K) {
    const T = K.top, { mb, xF } = K;
    // the cab, as the Hauler's
    K.glass({ spans: [[24.6, 17.0]], pw: 1.0, cw: 1.0, rear: false });
    K.lamp('front', [[6.6, 9.4], [9.4, 9.4], [9.4, 11.0], [6.6, 11.0]], 5, null, 0.4);
    K.front(K.rr(0, 9.6, 10.4, 2.6, 0.3), CK.dlo, 0, 0.08, 0, 1);
    for (let y = 8.6; y < 10.8; y += 0.7) K.front(K.rr(0, y, 10.0, 0.18, 0.05), CK.chr, 3, 0.11, 0, 1);
    carBox(mb, xF - 1.6, 4.2, -10.6, xF + 0.6, 6.8, 10.6, 0.4, [60, 62, 66], 0);
    K.plateF(5.4, 4.2);
    K.doors([24.8, 15.6]);
    K.handles([17.6], q => T(q) - 1.6);
    K.mirror(23.4, K.base(23.4) + 1.6, CK.blk, 0);
    for (const z of [-4.2, 4.2]) mb.box(-31, 3.6, z - 0.6, 16, 5.4, z + 0.6, [40, 40, 44], 0);
    // the bed: a steel frame, oak planks gone grey and brown, stake pockets with short stakes and a rail
    const st = [54, 55, 58], wd = k => [Math.round(118 * k), Math.round(92 * k), Math.round(66 * k)];
    carBox(mb, -33, 8.4, -12.4, 14.0, 10.0, 12.4, 0.2, st, 0);
    for (let i = 0; i < 8; i++) { const z0 = -12.1 + i * 3.04; mb.box(-32.8, 10.0, z0, 13.6, 10.6, z0 + 2.86, wd(0.78 + 0.07 * ((i * 5) % 4)), 0); }
    for (const sd of [-1, 1]) {
      for (let x = -31.6; x <= 12.5; x += 8.8) mb.box(x - 0.55, 10.6, sd * 11.9 - 0.55, x + 0.55, 15.6, sd * 11.9 + 0.55, wd(0.62), 0);
      mb.box(-32.4, 14.2, sd * 11.9 - 0.42, 12.9, 15.3, sd * 11.9 + 0.42, wd(0.74), 0);
      carBox(mb, -33.4, 6.2, sd > 0 ? 7.6 : -10.6, -32.4, 8.0, sd > 0 ? 10.6 : -7.6, 0.15, [200, 30, 30], 6);
    }
    // the headache rack: two posts, two rails and bars between them, behind the cab's back window
    const rk = [70, 72, 76];
    for (const z of [-11.2, 11.2]) carTube(mb, [[14.2, 10.6, z], [14.2, 25.4, z]], 0.5, rk, 0, 6);
    for (const y of [17.6, 25.2]) carTube(mb, [[14.2, y, -11.2], [14.2, y, 11.2]], 0.45, rk, 0, 6);
    for (let z = -7.5; z <= 7.6; z += 3.75) carTube(mb, [[14.2, 10.6, z], [14.2, 25.2, z]], 0.22, rk, 0, 5);
    // the rear bumper, a fuel tank, the lamps' places
    carBox(mb, -33.6, 4.6, -11.8, -32.0, 6.2, 11.8, 0.2, [40, 40, 44], 0);
    carTube(mb, [[3, 6.4, 8.6], [12, 6.4, 8.6]], 1.6, [170, 174, 180], 0, 10);
    K.lamps.rear = [9.1, 7.1];
  },
});
{ const D = CAR_DEF.flatbed; C3.flatbed = [carCurve(D.top)(0), D.roofTop, 1.6, D.wr]; }

// ---------------------------------------------------------------- starting and saving ----------------------------------------------------------------
// called by startGame('story') (10_main.js): Story's own save, its places in the city, and its first mission (or,
// once that is done, free roam from Renny's home)
STORY.start = () => {
  STORY.on = true;
  const had = loadSlot('-story');
  if (!had || !save.story || !save.story.m) STORY.fresh();
  player.weapon = 0;
  // (Sandbox's car waiting in the apartment tower's bay is not Renny's)
  if (game.startCar) { const k = game.cars.indexOf(game.startCar); if (k >= 0) game.cars.splice(k, 1); game.startCar = null; }
  Object.assign(player, { shirt: '#5b4a3a', skin: '#7a4e33', pants: '#2e3340', hair: '#120d0a' });
  if (player.an) player.an = null;
  let ok = false;
  try { ok = M1.setup(); } catch (err) { console.error('story setup failed', err); }
  STORY.ready = ok;
  if (!ok) { toast('Story could not find its street on this map. Free roam for now.', 6); return; }
  if (!save.story.done1) { STORY.m = M1; M1.begin(save.story.cp || 0); }
  else STORY.freeRoam(true);
};
// a new Story: Renny's few dollars, his truck, and the first mission from its start
STORY.fresh = () => {
  save.cash = 60; save.garage = [{ t: 'flatbed', c: M1_TRUCK, h: 1 }]; save.homeCar = 0; save.tips = 99;
  save.story = { m: 1, cp: 0 };
  persist();
};
// Reset progress (the pause menu): back to the very start of the first mission
STORY.reset = () => {
  STORY.fresh();
  if (!STORY.ready) return;
  STORY.end(); STORY.m = M1; M1.begin(0);
};
// keep a checkpoint: cp is the mission's own checkpoint number, data what it needs to pick up from there
STORY.save = (cp, data) => {
  save.story = Object.assign({ m: 1 }, data || {}, { cp });
  persist();
};
// whether a mission is running (the garage and Go home wait until it is over)
STORY.busy = () => STORY.on && !!STORY.m;
// free roam: no mission, Renny at home on the north side with his truck at the kerb
STORY.freeRoam = (start) => {
  STORY.m = null; STORY.clock = null; STORY.obj = null; STORY.holdPolice = false; player.tool = null;
  game.trafficTarget = 32; game.pedTarget = 52; // (the city's usual numbers)
  M1.roam();
  if (start) {
    respawnAt(world.places.spawn); player.dir = world.places.spawn.dir || 0;
    parkHomeCar();
    game.clock = 9.2; cam3.trans = 0;
  }
};
// the end of a mission's own things: talk, cutscene, markers, overlays
STORY.end = () => {
  STORY.q.length = 0; STORY.line = null; STORY.obj = null; STORY.marks.length = 0; STORY.prompt = null;
  STORY.overlay = null; STORY.pops.length = 0; STORY.cineOn = false; STORY.cam = null; cam3.fixed = null; STORY.lock = false;
  STORY.holdPolice = false; STORY.card = null; STORY.yaw = null; STORY.lift = 0;
  if (NAV.on) { NAV.on = false; NAV.dest = null; NAV.goal = null; NAV.pts = null; NAV.cum = null; NAV.turns = []; NAV.search = null; }
};
// a quiet route (NAV.set without its own sound and toast), and its end
STORY.route = (x, y) => { NAV.on = true; NAV.dest = { x, y }; NAV.arrived = false; NAV.fail = false; NAV.pts = null; NAV.turns = []; NAV.route(); };
STORY.unroute = () => { if (NAV.on) { NAV.on = false; NAV.dest = null; NAV.goal = null; NAV.pts = null; NAV.cum = null; NAV.turns = []; NAV.search = null; } };

// ---------------------------------------------------------------- failing ----------------------------------------------------------------
// a mission failed: the wasted moment with its reason, then back to the last checkpoint
STORY.fail = (why) => {
  if (game.fade || !STORY.m) return;
  const m = STORY.m;
  STORY.lock = false;
  startFade('Mission failed', why + '. Back to the last checkpoint.', () => { clearPolice(); STORY.end(); STORY.m = m; m.begin(save.story.cp || 0); }, true);
  sfxFail();
};
// knockOut and doArrest (06_systems.js) ask first: true when the mission has dealt with it
STORY.onKnockOut = () => { if (!STORY.busy()) return false; STORY.fail(STORY.m.koWhy || 'You were knocked out'); return true; };
STORY.onArrest = () => { if (!STORY.busy()) return false; if (STORY.m.arrested && STORY.m.arrested()) return true; STORY.fail('You were arrested'); return true; };
// Go home: Renny's place on the north side (during a mission it waits)
STORY.goHome = () => {
  if (game.fade) return;
  if (STORY.busy()) { toast('Not now. Finish the job first', 3); return; }
  startFade('Home', 'Back at your place on the north side.', () => {
    clearPolice(); respawnAt(world.places.spawn); player.dir = world.places.spawn.dir || 0;
    const s = world.places.startCar, c = game.startCar;
    if (!c || c.dead || !game.cars.includes(c) || Math.hypot(c.x - s.x, c.y - s.y) > 60) parkHomeCar();
  });
};

// ---------------------------------------------------------------- talk ----------------------------------------------------------------
// queue a line: who is a key of ST_WHO; o.radio marks a line heard over the walkie-talkie or the truck's radio,
// o.dur sets how long it shows (else long enough to read), o.then runs when it is done
STORY.say = (who, text, o) => {
  o = o || {};
  STORY.q.push({ who, text, radio: !!o.radio, dur: o.dur || clamp(1.5 + text.length * 0.056, 2.2, 7), then: o.then || null, t: 0 });
};
STORY.talking = () => !!STORY.line || STORY.q.length > 0;
STORY.hush = () => { STORY.q.length = 0; STORY.line = null; };
STORY.talkFrame = dt => {
  if (STORY.line) {
    STORY.line.t += dt;
    if (STORY.line.t >= STORY.line.dur) { const f = STORY.line.then; STORY.line = null; if (f) f(); }
  }
  if (!STORY.line && STORY.q.length) { STORY.line = STORY.q.shift(); STORY.line.t = 0; }
};
// in a cutscene Space or Enter moves on to the next line
STORY.skipLine = () => { if (STORY.line && STORY.line.t > 0.35) STORY.line.t = STORY.line.dur; };

// ---------------------------------------------------------------- cutscenes and the camera ----------------------------------------------------------------
// points are [x, y on the map, height]; the camera's own are [x, height, y] (cam3.eye)
STORY.cine = on => {
  STORY.cineOn = on; STORY.lock = on;
  // (out of a cutscene the camera eases back behind you when the shot was close by, and cuts when it was not)
  if (!on) { const E = cam3.eye; STORY.cam = null; cam3.fixed = null; cam3.trans = Math.hypot(E[0] - PP.x, E[2] - PP.y) < 300 ? 0.8 : 0; if (player.car) cam3.yaw = player.car.a; else cam3.yaw = player.dir; cam3.orbit = 0; }
};
// a shot: the camera at eye looking at tgt; with eye2 and tgt2 it moves there over dur seconds (eased), fov in degrees
STORY.shot = (eye, tgt, o) => {
  o = o || {};
  STORY.cam = { eye, tgt, eye2: o.eye2 || eye, tgt2: o.tgt2 || tgt, dur: o.dur || 4, t: 0, fov: o.fov || 50, fov2: o.fov2 || o.fov || 50, follow: o.follow || null };
};
STORY.camFrame = dt => {
  const S = STORY.cam;
  if (!S) return;
  S.t += dt;
  const k = smooth01(S.t / S.dur), L = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  let e = L(S.eye, S.eye2), g = L(S.tgt, S.tgt2);
  if (S.follow) { const f = S.follow(); e = [e[0] + f[0], e[1] + f[1], e[2] + f[2]]; g = [g[0] + f[0], g[1] + f[1], g[2] + f[2]]; }
  cam3.fixed = { eye: [e[0], e[2], e[1]], tgt: [g[0], g[2], g[1]], fov: lerp(S.fov, S.fov2, k), fog: 5200 };
};
// a point beside and behind something at heading a: back along it, to its side (+ right), up
STORY.off = (x, y, a, back, side, up) => [x - Math.cos(a) * back - Math.sin(a) * side, y - Math.sin(a) * back + Math.cos(a) * side, up];

// ---------------------------------------------------------------- every frame ----------------------------------------------------------------
// from frameLogic (10_main.js), only while the game is being played
STORY.frame = dt => {
  if (!STORY.on) return;
  STORY.talkFrame(dt);
  STORY.cineK = clamp(STORY.cineK + (STORY.cineOn ? dt * 2.2 : -dt * 3), 0, 1);
  if (STORY.clock !== null) STORY.clock = (STORY.clock + dt / 360) % 24;
  if (STORY.card) { STORY.card.t += dt; if (STORY.card.t > 7) STORY.card = null; }
  for (let i = STORY.pops.length - 1; i >= 0; i--) { const p = STORY.pops[i]; p.t += dt; p.z += dt * 14; if (p.t > 1.6) STORY.pops.splice(i, 1); }
  if (STORY.m && STORY.m.frame) STORY.m.frame(dt);
  else if (STORY.ready) M1.roamFrame(dt);
  STORY.camFrame(dt);
  // the cast stands where the story puts it, and you do not walk through anyone
  if (!player.car && !player.plane) for (const p of STORY.cast) {
    if (p.hide) continue;
    const dx = player.x - p.x, dy = player.y - p.y, d = Math.hypot(dx, dy), r = 9;
    if (d < r && d > 0.01 && Math.abs((player.z || 0) - (p.z || 0)) < 10) { player.x = p.x + dx / d * r; player.y = p.y + dy / d * r; }
  }
};
// the mission's clock instead of the game's (frameLogic, before the sky is worked out)
STORY.clockNow = () => STORY.on && STORY.clock !== null ? STORY.clock : null;
// the controls held in a cutscene (readControls, 01_core.js)
STORY.controls = () => {
  if (!STORY.on) return;
  if (STORY.lock) { ctl.up = ctl.down = ctl.steer = ctl.mx = ctl.my = 0; ctl.hand = ctl.boost = ctl.horn = ctl.fire = false; }
  if (STORY.m && STORY.m.controls) STORY.m.controls();
};
// keys (handleEdges, 10_main.js, after pause, map, camera and debug): true when the story used them, so the game
// does nothing else with them this frame
STORY.keys = has => {
  if (!STORY.on) return false;
  if (STORY.cineOn) {
    if (has('Space') || has('Enter')) STORY.skipLine();
    if (STORY.m && STORY.m.keys) STORY.m.keys(has);
    return true;
  }
  if (STORY.m && STORY.m.keys && STORY.m.keys(has)) return true;
  if (STORY.busy() && has('KeyI')) { toast('Your garage can wait. Finish the job first', 3); return true; }
  return false;
};
STORY.usesE = () => STORY.on && STORY.prompt && STORY.prompt[0] === 'E';
STORY.promptText = () => STORY.on && !STORY.cineOn && STORY.prompt && game.state === 'play' && !game.fade ? STORY.prompt : null;
// a place's name card, low on the left: title over sub
STORY.where = (title, sub) => { STORY.card = { title, sub, t: 0 }; };
// floating words over the world (a brick lost off the truck, a pay)
STORY.pop = (x, y, z, text, col) => { STORY.pops.push({ x, y, z, text, col: col || '#ffffff', t: 0 }); };

// ---------------------------------------------------------------- drawing ----------------------------------------------------------------
// the cast: written into the people's instance buffer after the crowd (drawPeds, 08y_people.js)
STORY.drawCast = (d, n) => {
  if (!STORY.on) return n;
  const E = cam3.eye;
  for (const p of STORY.cast) {
    if (p.hide || n >= PED_MAX) continue;
    const dx = p.x - E[0], dz = p.y - E[2];
    if (dx * dx + dz * dz > 1500 * 1500 || !onScreen(p.x, p.y, 20)) continue;
    animate(p);
    writePed(d, n * PED_F, p, p.z || 0);
    n++;
  }
  return n;
};
// a person the story draws: o gives their place, heading, clothes and build (flags as animVary's)
STORY.person = o => {
  const p = Object.assign({ x: 0, y: 0, z: 0, dir: 0, vx: 0, vy: 0, state: 'idle', skin: '#8a5a3c', shirt: '#555', pants: '#333', hair: '#111', animForce: 'idle', hide: false, story: true }, o);
  p.av = Object.assign(animVary(p), { limp: 0, idle: 0 }, o.av || {});
  STORY.cast.push(p);
  return p;
};
// a person walks toward (x, y) at speed sp; true once there
STORY.walk = (p, x, y, sp, dt) => {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d < 2) { p.animForce = p.restClip || 'idle'; p.animSpd = 0; p.vx = p.vy = 0; return true; }
  const st = Math.min(d, sp * dt);
  p.x += dx / d * st; p.y += dy / d * st; p.vx = dx / d * sp; p.vy = dy / d * sp;
  p.dir = turnToward(p.dir, Math.atan2(dy, dx), dt * 8); p.animForce = 'move'; p.animSpd = sp;
  p.z = Math.max(0, groundAt(p.x, p.y, (p.z || 0) + 4));
  return false;
};
// the 3D things: from renderMain after the cars (M the mesh program, set up), and the sun's shadow pass (P)
STORY.draw = M => { if (STORY.on && STORY.ready && STORY.m !== undefined) M1.draw(M); };
STORY.shadow = P => { if (STORY.on && STORY.ready) M1.shadow(P); };
// light columns and glows (collectSprites, 08d_render.js)
STORY.sprites = (G, D, B) => { if (STORY.on && STORY.ready) M1.sprites(G, D, B); };
// a matrix: M moved by (x, y, z) in its own frame (y up), into out
STORY.mt = (out, M, x, y, z) => { out.set(M); out[12] = M[0] * x + M[4] * y + M[8] * z + M[12]; out[13] = M[1] * x + M[5] * y + M[9] * z + M[13]; out[14] = M[2] * x + M[6] * y + M[10] * z + M[14]; return out; };
STORY.dm = (u, mesh, m) => { gl.uniformMatrix4fv(u.uModel, false, m); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0); };

// ---------------------------------------------------------------- the HUD ----------------------------------------------------------------
// wraps words into lines no wider than w (in the current font)
STORY.wrap = (text, w) => {
  const out = []; let cur = '';
  for (const word of text.split(' ')) { const t = cur ? cur + ' ' + word : word; if (ctx.measureText(t).width > w && cur) { out.push(cur); cur = word; } else cur = t; }
  if (cur) out.push(cur);
  return out;
};
// the objective, at the top in the middle (drawHUD, under the jobs' own when there is one); its height
STORY.drawObj = (cx, y, maxW) => {
  const O = STORY.obj;
  if (!STORY.on || !O || STORY.cineOn) return 0;
  ctx.font = hudFont(800, 16);
  const sub = O.sub || '', w = Math.min(maxW, Math.max(300, ctx.measureText(O.text).width + 40, (ctx.font = hudFont(600, 13), ctx.measureText(sub).width + 40))), h = sub ? 56 : 38, x = cx - w / 2;
  ctx.fillStyle = 'rgba(14,10,22,0.78)'; rrect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.fillStyle = '#c0392b'; rrect(ctx, x, y, 5, h, 2.5); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = hudFont(800, 16); ctx.fillStyle = '#fff4e6'; ctx.fillText(fitText(O.text, w - 30), x + 18, y + 25);
  if (sub) { ctx.font = hudFont(600, 13); ctx.fillStyle = '#d9cbb8'; ctx.fillText(fitText(sub, w - 30), x + 18, y + 45); }
  return h;
};
// everything else the story shows: subtitles, markers, the name card, floating words, the mission's own panels,
// and in a cutscene the black bars (drawHUD calls STORY.hud last; in a cutscene it is all that is drawn)
STORY.hud = L => {
  if (!STORY.on) return;
  const W = L.W, H = L.H, k = STORY.cineK;
  if (k > 0.001) {
    const bh = Math.round(H * 0.11 * smooth01(k));
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
  }
  if (!STORY.cineOn && game.state === 'play') {
    STORY.drawMarks(L);
    for (const p of STORY.pops) {
      const q = w2s(p.x, p.z, p.y); if (q[2] <= 0) continue;
      ctx.globalAlpha = clamp(1.6 - p.t, 0, 1); ctx.font = hudFont(900, 18); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,6,14,0.8)'; ctx.strokeText(p.text, q[0] / L.hs, q[1] / L.hs); ctx.fillStyle = p.col; ctx.fillText(p.text, q[0] / L.hs, q[1] / L.hs);
      ctx.globalAlpha = 1;
    }
    if (STORY.card) STORY.drawCard(L);
  }
  if (STORY.m && STORY.m.hud) STORY.m.hud(L);
  STORY.drawLine(L);
  if (STORY.overlay) STORY.overlay(L);
};
// the subtitle showing: the speaker's name in their colour, then the words, low in the middle
STORY.drawLine = L => {
  const ln = STORY.line;
  if (!ln) return;
  const W = L.W, H = L.H, who = ST_WHO[ln.who] || [ln.who, '#ffffff'], name = who[0] + (ln.radio && (ln.who === 'junior' || ln.who === 'renny') ? ' (radio)' : '');
  const a = clamp(Math.min(ln.t * 6, (ln.dur - ln.t) * 6 + 0.2, 1), 0, 1), maxW = Math.min(780, W - 60);
  ctx.font = (ln.radio && !(ln.who === 'junior' || ln.who === 'renny') ? 'italic ' : '') + hudFont(600, 19);
  const lines = STORY.wrap(ln.text, maxW - 40), lh = 25, h = 34 + lines.length * lh, by = (STORY.cineOn ? H - H * 0.11 - h - 14 : H - 150 - h) - (STORY.lift || 0);
  let w = 0; for (const s of lines) w = Math.max(w, ctx.measureText(s).width);
  ctx.font = hudFont(800, 14); w = Math.max(w, ctx.measureText(name).width) + 40;
  const x = W / 2 - w / 2;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,6,12,0.66)'; rrect(ctx, x, by, w, h, 12); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = hudFont(800, 14); ctx.fillStyle = who[1]; ctx.fillText(name.toUpperCase(), W / 2, by + 22);
  ctx.font = (ln.radio && !(ln.who === 'junior' || ln.who === 'renny') ? 'italic ' : '') + hudFont(600, 19); ctx.fillStyle = '#fbf5ec';
  lines.forEach((s, i) => ctx.fillText(s, W / 2, by + 46 + i * lh));
  ctx.globalAlpha = 1;
};
// markers: a bouncing arrow over each point with its label, or an arrow at the screen's edge pointing to it
STORY.drawMarks = L => {
  for (const m of STORY.marks) {
    const z = (m.z || 0) + 26 + Math.sin(game.time * 4) * 2.5, q = w2s(m.x, z, m.y), x = q[0] / L.hs, y = q[1] / L.hs, mg = 40;
    if (q[2] > 0 && x > mg && x < L.W - mg && y > mg && y < L.H - mg) {
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = 'rgba(20,12,6,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x - 11, y - 4); ctx.lineTo(x - 4, y - 4); ctx.lineTo(x - 4, y - 16); ctx.lineTo(x + 4, y - 16); ctx.lineTo(x + 4, y - 4); ctx.lineTo(x + 11, y - 4); ctx.closePath(); ctx.stroke(); ctx.fill();
      if (m.label) {
        ctx.font = hudFont(800, 13); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(m.label).width + 18; ctx.fillStyle = 'rgba(12,8,16,0.78)'; rrect(ctx, x - tw / 2, y - 42, tw, 22, 8); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.fillText(m.label, x, y - 30.5);
      }
    } else {
      const s = screenToward(m.x, m.y), sx = s.x / L.hs, sy = s.y / L.hs, cx = L.W / 2, cy = L.H / 2, dx = sx - cx, dy = sy - cy;
      const t = Math.min((L.W / 2 - 50) / Math.max(1e-6, Math.abs(dx)), (L.H / 2 - 50) / Math.max(1e-6, Math.abs(dy)));
      const ax = cx + dx * t, ay = cy + dy * t;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = 'rgba(20,12,6,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-9, -12); ctx.lineTo(-3, 0); ctx.lineTo(-9, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
};
// a place's name card, low on the left over the minimap: fades in, holds, fades out
STORY.drawCard = L => {
  const c = STORY.card, a = clamp(Math.min(c.t * 1.5, (7 - c.t) * 1.2, 1), 0, 1), x = 22, y = L.radar.y - L.radar.r - 92;
  ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'italic ' + hudFont(900, 30); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineJoin = 'round';
  ctx.strokeText(c.title, x, y + 30); ctx.fillStyle = '#f4ead8'; ctx.fillText(c.title, x, y + 30);
  ctx.font = hudFont(700, 15); ctx.strokeText(c.sub, x + 2, y + 54); ctx.fillStyle = '#e0a458'; ctx.fillText(c.sub, x + 2, y + 54);
  ctx.globalAlpha = 1;
};
// a clock time for the HUD: 2:04 AM
STORY.time = h => { h = ((h % 24) + 24) % 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return ((hh + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' AM' : ' PM'); };
