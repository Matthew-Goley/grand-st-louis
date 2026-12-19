// ---------- game state and main loop ----------
// the time of day (game.clock, hours 0 to 24): CYCLE.run lets it run, a whole day in DAY_MINUTES real minutes,
// at half speed from 17:00 to 19:30 so the sunset and dusk last; CYCLE.speed multiplies that (the debug panel).
// The title screen holds at SUNSET_HOUR; play starts at START_HOUR, a little before it
const SUNSET_HOUR = 17.95, START_HOUR = 17.4, DAY_MINUTES = 24;
const CYCLE = { run: true, speed: 1 };
const game = {
  state: 'title', mode: 'sandbox', time: 0, cars: [], peds: [], bodies: [], decals: [],
  heat: 0, seen: false, seenNow: false, arrest: 0, boost: 1, clock: 17.95, sky: null,
  policeT: 0, mgrT: 0, flowT: 0, saveT: 10, tipT: 2, shopArmed: false, fade: null,
  attract: { car: null }, trafficTarget: 32, pedTarget: 52, fx: 0, fy: 0,
  crime: null, starPop: 0, roadT: 6, district: { name: '', t: 0, max: 1, chk: 0 },
  // police dispatch: eta until the first unit, nextT until the next backup, backupT holds backup up, heliT the helicopter
  disp: { eta: -1, nextT: 0, backupT: 0, heliT: -1, heli2T: -1, footT: 0, chasing: 0, freshT: 0, sent: 0, lvl: 0, pullT: 0 }, startCar: null,
  police: POL, // (the police's state: none, reported, pursuit or search, the stars and meter, what they know; 06p_police.js)
};
const $ = id => document.getElementById(id);
function addParked(type, s, color) { const c = new Car(type, s.x, s.y, s.a, color); c.parked = true; c.sleep = true; game.cars.push(c); return c; }
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  const dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (w * h)), view.dprCap));
  view.w = w; view.h = h; view.dpr = dpr;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  view.base = clamp(Math.hypot(w, h) / 1650, 0.5, 1.7);
  view.hud = clamp(Math.min(w, h) / 760, 0.62, 1.12);
  if (gl) glResize();
}
// start-up, in steps behind the loading screen (loadStep): the map (genWorld), then the 3D city, then the
// first ground textures; once it is all ready the loading screen fades and the title screen takes over
async function boot(data) {
  data = data || {};
  await loadStep('start');
  loadSave(data);
  initSprites();
  await genWorld(SEED);
  resize();
  await loadStep('city3d');
  // the 3D engine: shaders, the city's models and the first ground textures (08_gl.js to 08d_render.js)
  let ok = false;
  try { ok = glSetup(); } catch (e) { console.error(e); window.__phErr = window.__phErr || String(e.stack || e); gl = null; }
  if (!ok) { gl = null; $('nogl').hidden = false; bldSolidTops(); } // (without the 3D models the buildings' own sizes)
  // (WebGL 2 is there but the 3D engine still failed, a shader this graphics card refused: say so, with the error)
  if (!ok && window.__phErr && typeof WebGL2RenderingContext !== 'undefined') $('nogl').textContent = 'The 3D graphics could not start on this graphics card. Please report this: ' + String(window.__phErr).split('\n')[0].slice(0, 200);
  try { const m = localStorage.getItem(SAVE_KEY + '-cam'); if (CAM_MODES.includes(m)) cam3.mode = m; else if (m === 'close') cam3.mode = 'low'; } catch (e) { /* storage unavailable */ } // (the old Close camera became Close low)
  loadSettings(); applySettings(); syncSettings();
  // parked cars come and go near the player (manageWorld); your home car (the orange Kestrel to begin with)
  // waits on the driveway
  parkHomeCar();
  spawnPlanes(); initRings();
  const sp = world.places.spawn;
  player.x = sp.x; player.y = sp.y; player.dir = sp.dir !== undefined ? sp.dir : -Math.PI / 2;
  if (typeof data.px === 'number' && typeof data.py === 'number' && isFinite(data.px) && isFinite(data.py)) {
    const t = tileAt(data.px, data.py);
    if (t !== SOLID && t !== WATER && !circleVsTiles(data.px, data.py, 6, true, _o)) { player.x = data.px; player.y = data.py; game.outside = true; }
  }
  updatePP();
  const pz = world.places.plaza || { x: WORLD / 2, y: WORLD / 2 };
  cam.x = pz.x; cam.y = pz.y; cam.sz = 0.82; cam.z = view.base * cam.sz; cam.F = 1100 / cam.sz;
  game.fx = cam.x; game.fy = cam.y;
  game.sky = computeSky(game.clock);
  updateCamera(0); computeView();
  await loadStep('ground');
  if (gl) primeGround();
  for (let k = 0; k < 30; k++) spawnTraffic(cam.x, cam.y, true);
  for (let k = 0; k < 44; k++) spawnPed(cam.x, cam.y, true);
  if (window.claude && window.claude.hot && typeof window.claude.hot.snapshot === 'function') {
    window.claude.hot.snapshot(() => game.mode === 'story' ? {} : { save: JSON.parse(JSON.stringify(save)), px: Math.round(PP.x), py: Math.round(PP.y) }); // (Story's progress is its own)
  }
  requestAnimationFrame(frame);
  // ready: the loading screen fades away, the title screen's Play works, and the tests may begin (__phReady)
  await loadStep('ready');
  game.ready = true; window.__phReady = true;
  const LS = $('loading'); if (LS) { LS.classList.add('done'); setTimeout(() => { LS.hidden = true; }, 700); }
  try { $('play').focus(); } catch (e) { /* optional */ }
}
// ---------- the title screen ----------
// The logo (LOGO_URI, 01a_logo.js) over the live city, and a menu chosen with the mouse or the arrow keys.
// A painted sunset skyline covers the city while its first frames draw (the ground fills in over a second
// or two), then fades away; without WebGL it simply stays.
const TITLE_ITEMS = ['play', 'setb', 'ctlb'];
const title = { sel: 0, t: 0 };
// the highlighted item also takes the keyboard focus, so Enter always chooses what is highlighted
function titleSelect(i, focus) {
  title.sel = (i + TITLE_ITEMS.length) % TITLE_ITEMS.length;
  TITLE_ITEMS.forEach((id, k) => $(id).classList.toggle('sel', k === title.sel));
  if (focus) try { $(TITLE_ITEMS[title.sel]).focus({ preventScroll: true }); } catch (e) { /* optional */ }
}
function startTitle() {
  $('logo').src = LOGO_URI; $('loadlogo').src = LOGO_URI;
  $('mimgs').src = CARD_URI.story; $('mimgo').src = CARD_URI.online || CARD_URI.sandbox; $('mimgb').src = CARD_URI.sandbox; // (the mode picker's pictures, 01b_cards.js)
  const sh = $('tshine'); sh.style.webkitMaskImage = sh.style.maskImage = 'url(' + LOGO_URI + ')';
  TITLE_ITEMS.forEach((id, k) => $(id).addEventListener('mouseenter', () => titleSelect(k, true)));
  titleSelect(0);
  // up and down (or W and S) move through the menu; Enter or Space choose (a focused button clicks itself)
  addEventListener('keydown', e => {
    if (game.state !== 'title' || menuOpen || !$('title').classList.contains('on')) return;
    // (the Online panel and the lobby: their own buttons and boxes; Esc goes back)
    if (!$('online').hidden || !$('lobby').hidden || !$('netload').hidden) {
      if (e.code === 'Escape' && $('netload').hidden) { e.preventDefault(); if (!$('lobby').hidden) $('lleave').click(); else closeOnline(); }
      return;
    }
    if (modes.open) {
      // (the mode picker: left and right, or A and D, move; Enter or Space choose; Esc goes back)
      const d = e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : 0;
      if (d) { e.preventDefault(); modeSelect(modes.sel + d, true); }
      else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); closeModes(); }
      else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !(e.target && e.target.tagName === 'BUTTON')) { e.preventDefault(); $(MODE_ITEMS[modes.sel]).click(); }
      return;
    }
    const d = e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : 0;
    if (d) { e.preventDefault(); titleSelect(title.sel + d, true); }
    else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !(e.target && e.target.tagName === 'BUTTON')) { e.preventDefault(); $(TITLE_ITEMS[title.sel]).click(); }
  });
}
// called every frame on the title screen: once the city has drawn for a while, uncover it
function updateTitle(dt) {
  if (!gl || !$('title').classList.contains('loading')) return;
  title.t += dt;
  if (title.t > 2.2) $('title').classList.remove('loading');
}
// ---------- the mode picker ----------
// Play opens three cards side by side over the title's live city: Story (Renny's story, told in missions, on a save
// of its own: 09e_story.js), Online (the city with friends, in a lobby made or joined by its code: 09g_net.js) and
// Sandbox (the game as it always was: the whole city, $300 to start, your apartment, and your progress
// kept). Each card carries a picture taken from the game (CARD_URI, 01b_cards.js); left and right (or A and D) move
// between them, Enter or Space or a click choose, Esc goes back to the title's menu. (The tests skip it:
// window.__phQuickPlay starts Sandbox at once, or Story when it is 'story', tests/common.py.)
const MODE_ITEMS = ['mstory', 'monline', 'msandbox'], MODE_OF = { mstory: 'story', monline: 'online', msandbox: 'sandbox' };
const modes = { open: false, sel: 0 };
function modeSelect(i, focus) {
  modes.sel = (i + MODE_ITEMS.length) % MODE_ITEMS.length;
  MODE_ITEMS.forEach((id, k) => $(id).classList.toggle('sel', k === modes.sel));
  if (focus) try { $(MODE_ITEMS[modes.sel]).focus({ preventScroll: true }); } catch (e) { /* optional */ }
}
function openModes() {
  if (game.state !== 'title' || !game.ready || menuOpen) return; // (not until the loading screen is done)
  if (window.__phQuickPlay) { startGame(window.__phQuickPlay === 'story' ? 'story' : 'sandbox'); return; }
  modes.open = true; $('title').classList.add('modes'); $('modes').hidden = false;
  modeSelect(modes.sel, true);
}
function closeModes() {
  modes.open = false; $('title').classList.remove('modes'); $('modes').hidden = true;
  titleSelect(0, true);
}
function startGame(mode) {
  if (game.state !== 'title' || !game.ready) return; // (not until the loading screen is done)
  // the mode: Sandbox plays on the progress loaded at start, as the game always did; Story swaps to its own save
  // and sets the city up for its mission (STORY.start, 09e_story.js); Online plays on Sandbox's progress (your money,
  // cars and guns) in the city a lobby shares (NET.begin starts it, 09g_net.js). A mode is chosen once a page load:
  // Main menu in the pause menu reloads the page, so the city Story changed never reaches Sandbox
  if (mode === 'online' && !NET.code) return;
  game.mode = mode === 'story' ? 'story' : mode === 'online' ? 'online' : 'sandbox';
  modes.open = false;
  initAudio();
  // the title fades out over half a second (it no longer takes clicks meanwhile)
  const T = $('title'); T.classList.add('out');
  setTimeout(() => T.classList.remove('on', 'out'), 500);
  game.state = 'play'; game.clock = START_HOUR;
  if (game.mode === 'story') STORY.start();
  // online, everyone begins on the street by the apartment tower, their home car beside them (09h_sync.js)
  else if (game.mode === 'online') SYNC.start();
  // you begin at home, in your apartment high over Ballpark Village (08df_apartment.js)
  else if (!game.outside) INT.enter('apt', INT.ROOMS.apt.start, true);
  updatePP();
  game.fx = PP.x; game.fy = PP.y;
  cam3.yaw = player.car ? player.car.a : player.dir; cam3.orbit = 0; cam3.trans = 1.4;
  computeView();
  // (Story opens at two in the morning: hardly anyone about)
  const few = game.mode === 'story';
  if (game.mode !== 'online' || NET.host) { // (online, only the host's game makes the city)
    for (let k = 0; k < (few ? 3 : 10); k++) spawnTraffic(PP.x, PP.y, true);
    for (let k = 0; k < (few ? 4 : 24); k++) spawnPed(PP.x, PP.y, true);
  }
  game.tipT = 1.2; lastT = 0;
  try { canvas.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ }
}
let resetArmed = 0, homeArmed = 0, menuArmed = 0;
function pauseGame() {
  game.state = 'paused';
  resetArmed = 0; $('reset').textContent = 'Reset progress'; menuArmed = 0; $('menub').textContent = NET.on ? (NET.host ? 'Close the lobby' : 'Leave the lobby') : 'Main menu';
  $('plobby').hidden = !NET.on; if (NET.on) $('plobby').textContent = 'Online: lobby ' + NET.code + '. The game goes on while you are in this menu.';
  $('pause').classList.add('on');
  try { $('resume').focus({ preventScroll: true }); } catch (e) { /* optional */ }
}
function resumeGame() { closeMenu(); $('pause').classList.remove('on'); game.state = 'play'; lastT = 0; }

// ---------- settings and controls menus ----------
// opened from the title screen or the pause menu; Back (or Esc) returns to whichever opened them.
// Settings save under their own key, apart from the progress save.
// bld: Building detail, how far round the camera the city's buildings are drawn in full detail (BLD_LOD:
// Low, Medium, High, Ultra), or -1 Auto, which follows the graphics level
// rd: Render distance, how far the haze is pushed back (RD_MUL: Normal is the game as it always was, Stupid far
// sees most of the map; spawning of traffic and people stays at the normal distance)
// tex: Building textures, the materials the shader paints on the buildings (brick, stone, concrete, siding, roofs,
// weathering; TEX in 08_gl.js): -1 Auto (follows the graphics level), 0 Off, 1 Low, 2 Medium, 3 High, 4 Ultra
// aim: 0 lock-on (the red dot, K and L pick a target, J shoots), 1 mouse (aim with the mouse, click to shoot: MOUSE)
const SETTINGS = { vol: 80, gfx: -1, post: 1, spd: 1, bld: -1, rd: 0, tex: -1, aim: 0 };
const TEX_NAMES = ['Off', 'Low', 'Medium', 'High', 'Ultra'];
const RD_NAMES = ['Normal', 'Far', 'Very far', 'Extreme', 'Stupid far'], RD_MUL = [1, 1.7, 2.8, 5, 12];
// (Stupid far sees the whole region from anywhere: the haze ends past the far corner of the map, RD_ALL, and the
// city's lamps show as points of light to the horizon at night, drawFarLights)
const RD_ALL = 60000;
// push the haze (and so everything drawn) out by the render distance; called right after the camera is placed
function applyRenderDist() {
  const C = cam3; C.fogBase = gsGunner() ? 2000 : C.fogE; // (the gunship's long view: things still spawn round what it looks at, not out to its far haze)
  const k = RD_MUL[SETTINGS.rd] || 1;
  if (k === 1 || C.fixed) return;
  // the haze starts later and thins slower, so far off reads as distance, not fog
  C.fogS = C.fogS * (1 + (k - 1) * 0.6); C.fogE *= k;
  if (SETTINGS.rd === RD_MUL.length - 1) { C.fogS = RD_ALL * 0.3; C.fogE = RD_ALL; }
}
const GFX_NAMES = ['Low', 'Medium', 'High', 'Ultra'];
let menuOpen = null, menuFrom = null;
function loadSettings() {
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY + '-set') || '{}'); for (const k of Object.keys(SETTINGS)) if (typeof o[k] === 'number') SETTINGS[k] = o[k]; } catch (e) { /* storage unavailable */ }
  SETTINGS.vol = clamp(SETTINGS.vol, 0, 100); if (!(SETTINGS.gfx >= -1 && SETTINGS.gfx <= 3)) SETTINGS.gfx = -1; if (!(SETTINGS.bld >= -1 && SETTINGS.bld <= 3)) SETTINGS.bld = -1; if (!(SETTINGS.rd >= 0 && SETTINGS.rd < RD_MUL.length)) SETTINGS.rd = 0;
  if (!(SETTINGS.tex >= -1 && SETTINGS.tex <= 4)) SETTINGS.tex = -1;
  SETTINGS.aim = SETTINGS.aim === 1 ? 1 : 0;
}
function saveSettings() { try { localStorage.setItem(SAVE_KEY + '-set', JSON.stringify(SETTINGS)); } catch (e) { /* storage unavailable */ } }
function applySettings() {
  GQ.post = !!SETTINGS.post;
  if (gl && SETTINGS.gfx >= 0 && GQ.level !== SETTINGS.gfx) { GQ.level = SETTINGS.gfx; GQ.px = 1; applyQuality(); }
}
function syncSettings() {
  $('snd').textContent = save.sound ? 'On' : 'Off';
  $('vol').value = SETTINGS.vol;
  $('gfxb').textContent = SETTINGS.gfx < 0 ? 'Auto' : GFX_NAMES[SETTINGS.gfx];
  $('bldb').textContent = SETTINGS.bld < 0 ? 'Auto' : GFX_NAMES[SETTINGS.bld];
  $('rdb').textContent = RD_NAMES[SETTINGS.rd];
  $('texb').textContent = SETTINGS.tex < 0 ? 'Auto' : TEX_NAMES[SETTINGS.tex];
  $('postb').textContent = SETTINGS.post ? 'On' : 'Off';
  $('spdb').textContent = SETTINGS.spd ? 'On' : 'Off';
  $('aimb').textContent = SETTINGS.aim ? 'Mouse' : 'Lock-on';
  syncCamButton();
}
function openMenu(id) {
  if (menuOpen) closeMenu();
  menuFrom = game.state === 'title' ? 'title' : 'pause';
  $(menuFrom).classList.remove('on');
  menuOpen = id; if (id === 'settings') syncSettings();
  $(id).classList.add('on');
  try { $(id === 'settings' ? 'setback' : 'ctlback').focus({ preventScroll: true }); } catch (e) { /* optional */ }
}
function closeMenu() {
  if (!menuOpen) return;
  $(menuOpen).classList.remove('on'); menuOpen = null;
  if (menuFrom === 'title' && game.state === 'title') $('title').classList.add('on');
  else if (menuFrom === 'pause' && game.state === 'paused') $('pause').classList.add('on');
}

// ---------- tune shop ----------
const UPG = [
  { key: 'eng', name: 'Engine', desc: 'More power and a higher top speed', costs: [600, 1400, 3000] },
  { key: 'tire', name: 'Tires', desc: 'More grip through the corners', costs: [450, 1100, 2400] },
  { key: 'armor', name: 'Armor', desc: 'Every car takes less damage', costs: [400, 1000, 2200] },
];
function shopItems() {
  const c = player.car, items = [];
  if (!c) return items;
  const dmg = 1 - c.health / c.maxHp, rep = dmg > 0.001 ? Math.max(10, Math.ceil(dmg * 180)) : 0;
  items.push({ name: 'Repair', desc: dmg > 0.001 ? 'Body at ' + Math.round(c.health / c.maxHp * 100) + '%' : 'Body is like new', price: rep, label: dmg > 0.001 ? money(rep) : 'Like new', can: dmg > 0.001 && save.cash >= rep, apply: () => { c.health = c.maxHp; c.fire = 0; } });
  for (const u of UPG) {
    const lvl = save[u.key], max = lvl >= 3, price = max ? 0 : u.costs[lvl];
    items.push({ name: u.name, desc: u.desc, lvl, price, label: max ? 'Maxed' : money(price), can: !max && save.cash >= price, apply: () => { save[u.key] = Math.min(3, save[u.key] + 1); } });
  }
  items.push({ name: 'Repaint', desc: 'A fresh color for this car', price: 80, label: money(80), can: save.cash >= 80, apply: () => { const k = PAINTS.indexOf(c.color); c.repaint(PAINTS[(k + 1) % PAINTS.length]); } });
  return items;
}
function renderShop() {
  const c = player.car;
  $('scar').textContent = c ? c.spec.name : '';
  $('scash').textContent = money(save.cash);
  const box = $('sitems');
  box.textContent = '';
  shopItems().forEach((it, k) => {
    const row = document.createElement('div'); row.className = 'item';
    const left = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span');
    b.textContent = (k + 1) + '. ' + it.name;
    if (it.lvl !== undefined) { const pips = document.createElement('i'); pips.className = 'pips'; for (let n = 0; n < 3; n++) { const p = document.createElement('i'); if (n < it.lvl) p.className = 'on'; pips.append(p); } b.append(pips); }
    sp.textContent = it.desc; left.append(b, sp);
    const btn = document.createElement('button'); btn.className = 'btn buy'; btn.id = 'buy' + k; btn.textContent = it.label; btn.disabled = !it.can;
    btn.addEventListener('click', () => buyItem(k));
    row.append(left, btn); box.append(row);
  });
}
function openShop() {
  const c = player.car;
  if (!c) return;
  c.vx = c.vy = c.w = 0; c.inThr = 0; c.flat = false; // (the shop changes a flat tyre)
  game.boost = 1; game.state = 'shop';
  renderShop(); $('shop').classList.add('on'); sfxJob();
}
function closeShop() { $('shop').classList.remove('on'); game.state = 'play'; lastT = 0; }
function buyItem(k) {
  const it = shopItems()[k];
  if (!it || !it.can) return;
  save.cash -= it.price; it.apply(); persist(); sfxBuy(); renderShop();
}

// ---------- your garage ----------
// save.garage lists the cars you keep (model, paint, condition); you start with the orange Kestrel. Drive any
// car except a police car home onto your driveway and stop: it goes into the garage. Open the garage (I, or
// Garage in the pause menu) to take one out: at home it rolls out onto the driveway, anywhere else it is
// brought to the nearest street. Each garage car exists once, so taking it out again moves it to you.
// Tune shop upgrades apply to whichever car you drive; each car keeps its own damage.
const GARAGE_MAX = 40, GARAGE_NO = { police: 1, riot: 1, interceptor: 1, swat: 1, tank: 1 };
// where cars go into your garage and come out of it: your apartment's parking bay (world.places.startCar, where the
// home car waits) and your house's driveway in St. Charles (world.places.houseCar); the nearest of them to x, y
const garageSpots = () => [world.places.startCar, world.places.houseCar].filter(Boolean);
const nearSpot = (x, y) => { let best = garageSpots()[0], bd = 1e18; for (const s of garageSpots()) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } } return [best, bd]; };
const garageOut = i => game.cars.find(c => c.garage === i && !c.dead);
function makeGarageCar(i, s) {
  const r = save.garage[i], c = new Car(CAR_TYPES[r.t] ? r.t : 'sedan', s.x, s.y, s.a, r.c);
  c.parked = true; c.sleep = true; c.garage = i; c.health = Math.max(1, Math.round(c.maxHp * r.h));
  game.cars.push(c);
  return c;
}
// the home car on the driveway, moved there if it is out somewhere else
function parkHomeCar() {
  const s = world.places.startCar, i = save.homeCar;
  const old = garageOut(i);
  if (old && old === player.car) return old;
  if (old) game.cars.splice(game.cars.indexOf(old), 1);
  for (let k = game.cars.length - 1; k >= 0; k--) { const o = game.cars[k]; if (o !== player.car && Math.hypot(o.x - s.x, o.y - s.y) < 50) game.cars.splice(k, 1); }
  game.startCar = makeGarageCar(i, s);
  return game.startCar;
}
function updateGarage(dt) {
  const c = player.car;
  // a garage car that is wrecked goes back to the garage, badly damaged
  for (const o of game.cars) if (o.garage !== undefined && o.dead && !o.garageLost) {
    o.garageLost = true; save.garage[o.garage].h = 0.25; persist();
    toast('Your ' + o.spec.name + ' was towed home. It needs repairs', 4);
  }
  if (!c || c.dead || c.story) { game.garT = 0; return; } // (Story's truck in a mission is the mission's)
  const d = nearSpot(c.x, c.y)[1];
  if (d > 160) c.awayHome = true;
  if (d > 70 || !c.awayHome) { game.garT = 0; return; }
  if (GARAGE_NO[c.type]) { toastOnce(c.type === 'tank' ? 'A tank will not fit in your garage' : 'Your garage will not take a police car', 4); return; }
  if (c.garage === undefined && save.garage.length >= GARAGE_MAX) { toastOnce('Your garage is full (' + GARAGE_MAX + ' cars)', 4); return; }
  if (c.speed > 45) { toastOnce('Stop here to put this car in your garage', 4); game.garT = 0; return; }
  game.garT = (game.garT || 0) + dt;
  if (game.garT > 1) { game.garT = 0; storeCar(c); }
}
function storeCar(c) {
  const h = clamp(c.health / c.maxHp, 0.05, 1);
  let i = c.garage;
  if (i === undefined) { save.garage.push({ t: c.type, c: c.color, h }); i = save.garage.length - 1; }
  else save.garage[i].h = h;
  toggleVehicle();
  if (player.car) return;
  const k = game.cars.indexOf(c); if (k >= 0) game.cars.splice(k, 1);
  if (c === game.startCar) game.startCar = null;
  persist(); sfxJob();
  bigBanner('In the garage', c.spec.name + ' is home. ' + save.garage.length + ' of ' + GARAGE_MAX + ' spaces used.', '#7fe3ff', 3);
  toastOnce('Press I, or Garage in the pause menu, to take a car out', 8);
}
// takes garage car i out: onto the driveway at home, or to the nearest street anywhere else
// what taking a car out costs: it is brought out serviced, at full health. Dearer cars cost more, on a log scale of
// their store price, from $20 for the cheapest to $100 for the Chiron, never more
const GARAGE_FEE_MIN = 20, GARAGE_FEE_MAX = 100;
function garageFee(t) {
  const P = Object.values(CAR_SHOP).map(o => o.price), lo = Math.min(...P), hi = Math.max(...P), pr = CAR_SHOP[t] ? CAR_SHOP[t].price : lo;
  return Math.round(clamp(GARAGE_FEE_MIN + (GARAGE_FEE_MAX - GARAGE_FEE_MIN) * Math.log(pr / lo) / Math.log(hi / lo), GARAGE_FEE_MIN, GARAGE_FEE_MAX));
}
function takeOut(i) {
  const r = save.garage[i];
  if (!r) return;
  const old = garageOut(i);
  if (old && old === player.car) { toast('You are already driving it', 2.5); return; }
  // (the fee: paid, it comes out at full health; short of it, it comes out as it went in)
  const fee = garageFee(r.t), paid = save.cash >= fee;
  if (paid) { save.cash -= fee; r.h = 1; persist(); toast('Serviced for ' + money(fee) + ': full health', 2.5); }
  else toast('Not enough cash for the ' + money(fee) + ' service: it comes out as it is', 3);
  if (old) game.cars.splice(game.cars.indexOf(old), 1);
  const [home, hd] = nearSpot(PP.x, PP.y);
  let at = null;
  if (hd > 700) {
    const ne = nearestEdge(PP.x, PP.y, 700, e => !e.z && !e.oneway);
    if (ne) { const o = lanePoint(ne.e, true, 0, clamp(ne.s, 20, ne.e.len - 20), [0, 0, 0, 0, 0]); at = { x: o[0], y: o[1], a: Math.atan2(o[3], o[2]) }; }
  }
  closeGarage();
  if (!at && home === world.places.startCar) { save.homeCar = i; persist(); parkHomeCar(); toast(CAR_TYPES[r.t].name + ' is in your parking bay', 3); return; }
  if (!at) { for (let k = game.cars.length - 1; k >= 0; k--) { const o = game.cars[k]; if (o !== player.car && Math.hypot(o.x - home.x, o.y - home.y) < 50) game.cars.splice(k, 1); } makeGarageCar(i, home); toast(CAR_TYPES[r.t].name + ' is on your driveway', 3); return; }
  makeGarageCar(i, at);
  toast(CAR_TYPES[r.t].name + ' is waiting on the street nearby', 3);
}
const pips = (v, a, b) => clamp(Math.round(1 + 4 * (v - a) / (b - a)), 1, 5);
function renderGarage() {
  $('gacount').textContent = save.garage.length + ' of ' + GARAGE_MAX + ' spaces';
  const box = $('gaitems');
  box.textContent = '';
  save.garage.forEach((r, k) => {
    const s = CAR_TYPES[r.t] || CAR_TYPES.sedan, out = garageOut(k), mine = out && out === player.car, hm = nearSpot(PP.x, PP.y)[0];
    const onDrive = out && !mine && Math.hypot(out.x - hm.x, out.y - hm.y) < 60, atHome = Math.hypot(PP.x - hm.x, PP.y - hm.y) < 700;
    const row = document.createElement('div'); row.className = 'item';
    const left = document.createElement('div'), b = document.createElement('b'), sw = document.createElement('i'), sp = document.createElement('span');
    sw.className = 'swatch'; sw.style.background = r.c;
    b.append(sw, document.createTextNode((k + 1) + '. ' + s.name));
    if (out) { const tag = document.createElement('i'); tag.className = 'tag own'; tag.textContent = mine ? 'DRIVING' : onDrive ? 'AT HOME' : 'OUT'; b.append(tag); }
    sp.textContent = 'Condition ' + Math.round(r.h * 100) + '%. Taking it out services it to full health for ' + money(garageFee(r.t)) + '. ' + (s.drive || '').toUpperCase() + (s.offroad ? ', good off road' : '') + '.';
    const stats = document.createElement('div'); stats.className = 'stats';
    [['Speed', pips(s.vmax, 365, 585)], ['Pick-up', pips(s.accel, 58, 118)], ['Grip', pips(s.grip, 0.88, 1.12)], ['Toughness', pips(s.hp, 90, 170)]].forEach(([label, n]) => {
      const g = document.createElement('div'), pp = document.createElement('i');
      g.textContent = label; pp.className = 'pips';
      for (let m = 0; m < 5; m++) { const p = document.createElement('i'); if (m < n) p.className = 'on'; pp.append(p); }
      g.append(pp); stats.append(g);
    });
    left.append(b, sp, stats);
    const btn = document.createElement('button'); btn.className = 'btn buy'; btn.id = 'gatake' + k; btn.textContent = mine ? 'Driving' : onDrive && atHome ? 'Ready' : (out ? 'Bring it here ' : 'Take out ') + money(garageFee(r.t)); btn.disabled = !!mine || (onDrive && atHome);
    btn.addEventListener('click', () => takeOut(k));
    row.append(left, btn); box.append(row);
  });
}
function openGarage() {
  if ((game.state !== 'play' && game.state !== 'paused') || game.fade) return;
  if (STORY.busy()) { toast('Your garage can wait. Finish the job first', 3); return; }
  $('pause').classList.remove('on');
  game.state = 'garage';
  renderGarage(); $('garage').classList.add('on'); sfxJob();
}
function closeGarage() {
  $('garage').classList.remove('on'); game.state = 'play'; lastT = 0;
  try { canvas.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ }
}

// ---------- gun store ----------
// Opens from the Gun store button or B, anywhere in the city. The game waits while it is open.
// Every gun in WEAPONS with a price is for sale; once you own it, its row sells ammo packs instead.
function gunItems() {
  const items = [];
  WEAPONS.forEach((w, i) => {
    if (!w.price) return;
    const fill = () => { save.ammo[i] = Math.min(w.max, (save.ammo[i] || 0) + w.pickup); };
    if (!hasGun(i)) {
      items.push({ w, own: false, desc: w.desc + '. Comes with ' + w.pickup + ' rounds.', price: w.price, label: money(w.price), can: save.cash >= w.price,
        apply: () => { save.guns |= 1 << i; fill(); player.weapon = i; } });
    } else {
      const a = ammoOf(i), full = a >= w.max;
      items.push({ w, own: true, desc: 'Ammo ' + a + ' of ' + w.max + '. A pack adds ' + w.pickup + '.', price: w.ammoPrice, label: full ? 'Full' : money(w.ammoPrice) + ' ammo', can: !full && save.cash >= w.ammoPrice, apply: fill });
    }
  });
  return items;
}
function renderGuns() {
  $('gcash').textContent = money(save.cash);
  const box = $('gitems');
  box.textContent = '';
  gunItems().forEach((it, k) => {
    const row = document.createElement('div'); row.className = 'item';
    const left = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span');
    b.textContent = (k + 1) + '. ' + it.w.name;
    if (it.own) { const tag = document.createElement('i'); tag.className = 'tag own'; tag.textContent = 'OWNED'; b.append(tag); }
    sp.textContent = it.desc;
    const stats = document.createElement('div'); stats.className = 'stats';
    ['Power', 'Speed', 'Reach'].forEach((label, n) => {
      const g = document.createElement('div'), pips = document.createElement('i');
      g.textContent = label; pips.className = 'pips';
      for (let m = 0; m < 5; m++) { const p = document.createElement('i'); if (m < it.w.stats[n]) p.className = 'on'; pips.append(p); }
      g.append(pips); stats.append(g);
    });
    left.append(b, sp, stats);
    const btn = document.createElement('button'); btn.className = 'btn buy'; btn.id = 'gbuy' + k; btn.textContent = it.label; btn.disabled = !it.can;
    btn.addEventListener('click', () => buyGun(k));
    row.append(left, btn); box.append(row);
  });
}
function openGuns() {
  if (game.state !== 'play' || game.fade) return;
  game.state = 'guns';
  renderGuns(); $('guns').classList.add('on'); sfxJob();
}
function closeGuns() {
  $('guns').classList.remove('on'); game.state = 'play'; lastT = 0;
  try { canvas.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ }
}
function buyGun(k) {
  const it = gunItems()[k];
  if (!it || !it.can) return;
  save.cash -= it.price; it.apply(); persist(); sfxBuy(); renderGuns();
}
// the Gun store and Garage buttons stand on the left under the cash panel, with their keys, and scale with
// the HUD; they work by click too
const gunBtn = $('gunbtn'), garBtn = $('garbtn');
let gunBtnKey = '';
function syncGunButton() {
  const on = game.state === 'play' && !game.fade && !STORY.cineOn && !gsGunner(), L = hudLayout(), y = L.btnY; // (not over the gunship's sensor screen)
  const key = on ? L.hs.toFixed(3) + ',' + y : 'off';
  if (key === gunBtnKey) return;
  gunBtnKey = key;
  gunBtn.classList.toggle('on', on); garBtn.classList.toggle('on', on);
  if (on) {
    gunBtn.style.transform = 'translate(' + (14 * L.hs).toFixed(1) + 'px,' + (y * L.hs).toFixed(1) + 'px) scale(' + L.hs.toFixed(3) + ')';
    garBtn.style.transform = 'translate(' + (14 * L.hs).toFixed(1) + 'px,' + ((y + 44) * L.hs).toFixed(1) + 'px) scale(' + L.hs.toFixed(3) + ')';
  }
}

// ---------- input edges ----------
function handleEdges() {
  const has = k => pressed.has(k);
  if (menuOpen) { if (has('Escape') || has('Backspace')) closeMenu(); return; }
  if (game.state === 'title') return; // the title menu has its own keys (startTitle)
  if (game.state === 'dealer') { DEALER.keys(has); return; } // (the car store's menu, 08dd_dealers.js)
  if (game.state === 'pc') { if (has('Escape') || has('Backspace') || has('KeyP')) INT.closePC(); return; } // (the apartment's computer)
  if (game.state === 'badges') { if (has('Escape') || has('Backspace') || has('KeyP')) closeBadges(); return; } // (the Badges page)
  if (game.state === 'shop') {
    if (has('Escape') || has('KeyP') || has('Backspace')) closeShop();
    for (let k = 1; k <= 5; k++) if (has('Digit' + k) || has('Numpad' + k)) buyItem(k - 1);
    return;
  }
  if (game.state === 'garage') {
    if (has('Escape') || has('KeyP') || has('Backspace') || has('KeyI')) closeGarage();
    for (let k = 1; k <= 9; k++) if (has('Digit' + k) || has('Numpad' + k)) takeOut(k - 1);
    return;
  }
  if (game.state === 'guns') {
    if (has('Escape') || has('KeyP') || has('Backspace') || has('KeyB')) closeGuns();
    for (let k = 1; k <= 9; k++) if (has('Digit' + k) || has('Numpad' + k)) buyGun(k - 1);
    return;
  }
  // (the Esc that let the mouse go has paused the game already: it does not also resume it)
  if (has('Escape') && game.state === 'paused' && performance.now() - (MOUSE.unlockT || 0) < 400) return;
  if (has('Escape') || has('KeyP')) { if (game.state === 'play') pauseGame(); else if (game.state === 'paused') resumeGame(); else if (game.state === 'map') game.state = 'play'; return; }
  if (has('Backquote') && game.state !== 'title') { toggleDebug(); return; }
  if (has('KeyM')) { if (game.state === 'play') openMap(); else if (game.state === 'map') game.state = 'play'; return; }
  if (has('KeyV') && (game.state === 'play' || game.state === 'paused')) { if (NKCAM.on) NKCAM.cancel(); else if (fjIn()) fjToggleView(); else if (gsIn()) gsToggleView(); else { setCamMode(); syncCamButton(); toast('Camera: ' + CAM_NAME[cam3.mode], 1.5); } }
  if (game.state !== 'play' || game.fade) return;
  if (STORY.keys(has)) return; // (a Story mission's own keys: prying, loading, choosing; 09e_story.js)
  gsKeys(has); // (in the gunship: its weapons, the sensor's track, zoom and picture, the autopilot; 06e_gunship.js)
  // E uses a door you stand at (a car store, the apartment tower's lobby: DOORS in 08dc_own.js), else gets in or out
  // (indoors, E uses the thing in front of you)
  if (has('KeyE') || has('KeyF') || has('Enter')) { const d = DOORS.near(); if (d) d.act(); else if (INT.on) INT.use(); else toggleVehicle(); }
  if (has('KeyR')) { if (player.car) radioNext(); else toastOnce('Get in a car to use the radio', 3); }
  if (has('KeyX') && !fjIn() && !gsIn()) c4Detonate(); // (sets off every C4 charge you have thrown, 06f_c4.js)
  if (has('KeyN') && NAV.on) NAV.end(); // (end the route)
  if (has('KeyY')) polSurrender(); // (give yourself up at one or two stars, 06p_police.js)
  if (has('F8')) { POL.debug = !POL.debug; toast('Police debug ' + (POL.debug ? 'on' : 'off'), 1.5); }
  if (has('KeyG')) {
    // G twice goes home to St. Charles
    if (performance.now() - homeArmed < 3000) { homeArmed = 0; goHome(); } else { homeArmed = performance.now(); toast('Press G again to go home', 3); }
  }
  if (has('KeyQ')) { if (fjIn()) fjNext(1); else cycleWeapon(1); }
  if (has('KeyB')) { openGuns(); return; }
  if (has('KeyI')) { openGarage(); return; }
  if (has('KeyK')) cycleTarget(1);
  if (has('KeyL')) cycleTarget(-1);
  // (in the fighter, 1 to 4 pick its gun, rockets, bombs and missiles)
  if (fjIn()) { for (let i = 0; i < FJ_W.length; i++) if (has('Digit' + (i + 1)) || has('Numpad' + (i + 1))) fjSelect(i); }
  else if (!gsIn()) {
    for (let i = 0; i < WEAPONS.length && i < 9; i++) if (has('Digit' + (i + 1)) || has('Numpad' + (i + 1))) selectWeapon(i);
    if (has('Digit0') || has('Numpad0')) selectWeapon(10); // (0: the C4)
  }
}

// ---------- simulation ----------
function update(dt) {
  game.time += dt;
  updatePP();
  // (online the game goes on behind the pause menu, the map and the shops: you just let go of the controls)
  const hold = NET.on && game.state !== 'play';
  if (game.state === 'play' || NET.on) {
    const c = player.car;
    if (hold) { ctl.up = ctl.down = ctl.steer = ctl.mx = ctl.my = 0; ctl.hand = ctl.boost = ctl.fire = false; }
    if (c) {
      if (game.fade || hold) { c.inThr = 0; c.inRev = 0; c.inSteer = 0; c.inHand = false; c.inBoost = false; c.inBrake = 0.5; }
      else { c.inThr = ctl.up; c.inRev = ctl.down; c.inSteer = ctl.steer; c.inHand = ctl.hand; c.inBoost = ctl.boost; c.inBrake = 0; }
      if (c.boosting) game.boost = Math.max(0, game.boost - dt / 3.2);
      else game.boost = Math.min(1, game.boost + dt * (0.045 + (c.z <= 0 && c.speed > 120 ? c.slip * 0.22 : 0)));
    } else if (INT.on) INT.update(dt); // (in your apartment or its lobby, 08df_apartment.js)
    else if (!player.plane) updatePlayerFoot(dt);
    updatePlanes(dt);
    updateGarage(dt);
  }
  for (const c of game.cars) if (c.ai) c.ai.update(dt);
  FP.update(dt); // (people out walking and jogging in Forest Park, 08zp_forest.js)
  FILL.update(dt); // (the trains and the crossing gates, 08z_fill.js)
  physicsStep(dt);
  for (const p of game.peds) p.update(dt);
  if (game.state === 'play' || NET.on) updateHeli(dt);
  updatePP();
}
function frameLogic(dt) {
  if (game.state === 'title') game.clock = SUNSET_HOUR;
  if ((DBG.open || DBG.tab !== (game.state !== 'title')) && (DBG.t = (DBG.t || 0) + dt) > 0.2) { DBG.t = 0; DBG.tab = game.state !== 'title'; syncDebug(); }
  else if (CYCLE.run) { const slow = game.clock > 17 && game.clock < 19.5 ? 0.5 : 1; game.clock = (game.clock + dt * 24 / (DAY_MINUTES * 60) * slow * CYCLE.speed) % 24; }
  { const sc = STORY.clockNow(); if (sc !== null) game.clock = sc; } // (a Story mission's own slow night)
  game.sky = computeSky(game.clock);
  if (game.state === 'title') { updateAttract(); updateTitle(dt); }
  else if (gsGunner()) { game.fx = GS.sx; game.fy = GS.sy; } // (from the gunship's sensor, the city fills in round where it looks)
  else { game.fx = PP.x; game.fy = PP.y; }
  manageWorld(dt);
  civicFrame(dt); // buses and their stops, the police stations (08y_transit.js)
  // (fire, smoke and sparks slow down with the rest in the wasted moment)
  const fxDt = dt * (wastedK() >= 0 ? WASTED_SLOW : 1);
  for (const c of carsAll()) carEffects(c, fxDt); // (online, other players' cars smoke, skid and burn here too)
  updateParts(fxDt); updateFx(fxDt);
  NUKE.update(fxDt); // (a nuke going off, 08zn_nuke.js)
  updateMessages(dt);
  if (game.state !== 'play' && !NET.on) return;
  pedDanger();
  updatePeople(dt); // people reacting to you: hold-ups, crowds, chats (05c_people.js)
  updateWeapons(dt);
  polFlow(dt); // (the police's path field, from where they think you are, 06p_police.js)
  managePolice(dt);
  policeFrame(dt); // (reported, pursuit, search, escape)
  updateArrest(dt);
  polRadioFrame(dt); // (the radio's lines, 06q_police_ui.js)
  if (game.state !== 'play') return; // (online, behind a menu: the rest waits for you to come back)
  STORY.frame(dt); // (Story's mission: only while playing, so a pause holds it where it is; 09e_story.js)
  checkShop();
  BADGES.frame(dt); // (badges, 09d_badges.js)
  DEALER.update(dt); // (a car stopped in a car store's bay opens it)
  updateFade(dt);
  updateTips(dt);
  game.saveT -= dt;
  if (game.saveT <= 0) { persist(); game.saveT = 10; }
}
function updateAttract() {
  const A = game.attract;
  if (!A.car || A.car.dead || !(A.car.ai instanceof TrafficAI) || !game.cars.includes(A.car)) {
    let best = null, bd = 1e9;
    for (const c of game.cars) if (c.ai instanceof TrafficAI) { const d = Math.hypot(c.x - cam.x, c.y - cam.y); if (d < bd) { bd = d; best = c; } }
    A.car = best;
  }
  if (A.car) { game.fx = A.car.x; game.fy = A.car.y; }
}
function updateCamera(dt) {
  let tx = cam.x, ty = cam.y, vx = 0, vy = 0, szT = 1;
  if (game.state === 'title') { const c = game.attract.car; if (c) { tx = c.x; ty = c.y; vx = c.vx; vy = c.vy; } szT = 0.82; }
  else if (player.car) {
    // close in when stopped or crawling, opening up quickly once the car gets going
    const c = player.car, f = clamp((Math.hypot(c.vx, c.vy) - 30) / 490, 0, 1), e = 1 - (1 - f) * (1 - f);
    tx = c.x; ty = c.y; vx = c.vx; vy = c.vy;
    szT = lerp(1.8, 0.6, e) - (c.boosting ? 0.06 : 0) - (c.z > 0.5 ? 0.05 : 0);
  } else { tx = player.x; ty = player.y; szT = player.aimT > 0 ? 1.62 : 1.95; }
  const k = 1 - Math.exp(-dt * 4.5);
  cam.x += (tx + vx * 0.42 - cam.x) * k; cam.y += (ty + vy * 0.42 - cam.y) * k;
  cam.sz += (szT - cam.sz) * (1 - Math.exp(-dt * (szT < cam.sz ? 1.5 : 0.85)));
  // very large screens already show a lot of city, so cap how far out the camera goes
  cam.z = Math.max(view.base * cam.sz, Math.hypot(view.w, view.h) / 3000); cam.F = 1100 * view.base / cam.z;
  if (cam.shake > 0.05) { cam.sx = rr(-1, 1) * cam.shake; cam.sy = rr(-1, 1) * cam.shake; cam.shake *= Math.exp(-dt * 9); }
  else { cam.sx = cam.sy = 0; cam.shake = 0; }
  // the 3D camera (08d_render.js) works from the zoom above: zoomed out means further back and wider
  updateCam3(dt); applyRenderDist(); crashCam();
}
// the wasted moment after a crash (knocked out in a car or plane that blew up): the camera pulls back and up from
// where it was to show the whole explosion, circling the wreck slowly, over the first part of the two seconds
function crashCam() {
  const f = game.fade, k = wastedK();
  if (!f || !f.crash || k < 0 || cam3.fixed) return;
  const C = cam3, w = f.crash, s = w.size || 1.3;
  if (!f.cam0) { const dx = C.eye[0] - w.x, dz = C.eye[2] - w.y; f.cam0 = { a: Math.atan2(dz, dx), d: Math.max(60, Math.hypot(dx, dz)), h: C.eye[1] - w.z }; }
  const e = 1 - Math.pow(1 - Math.min(1, k * 3), 3), c0 = f.cam0;
  const a = c0.a + k * 0.5, d = lerp(c0.d, 150 + 95 * s, e), h = lerp(c0.h, 80 + 55 * s, e);
  const gz = groundAt(w.x + Math.cos(a) * d, w.y + Math.sin(a) * d, w.z + h);
  C.eye[0] = w.x + Math.cos(a) * d; C.eye[2] = w.y + Math.sin(a) * d; C.eye[1] = Math.max(w.z + h, gz + 20);
  C.tgt[0] = w.x; C.tgt[2] = w.y; C.tgt[1] = w.z + 30 * s;
  C.upv = null; C.fov = lerp(C.fov, 55 * Math.PI / 180, e);
}
const TIPS = [
  'Walk to your front door and press E to ride down to the lobby. Your car is parked beside the building',
  'W and S drive, A and D steer, Space slides the back out',
  'Shift boosts. Drifting refills the blue bar',
  'M opens the city map. Click a place on it to set a route',
  'J shoots whatever has the red dot. K and L switch targets, Q switches weapons',
  'Highways are yellow on the map. Traffic there moves fast',
  'B opens the gun store. Keys 1 to 9 pick a gun',
  'Car stores ($ on the map) sell every car. Drive into the open bay and stop, or press E at the door',
];
function updateTips(dt) {
  if (save.tips >= TIPS.length || game.fade || game.mode !== 'sandbox') return; // (Story teaches as it goes; online starts out on the street)
  game.tipT -= dt;
  if (game.tipT > 0) return;
  if (save.tips === 1 && !player.car) return;
  toast(TIPS[save.tips], 4.8);
  save.tips++; game.tipT = 6; persist();
}

// ---------- frame loop ----------
let lastT = 0, acc = 0;
// frame timing: when frames run slow the 3D quality steps down (smaller picture, then no sun shadows)
const perf = { t: 0, n: 0, wait: 2.5 };
function frame(now) {
  requestAnimationFrame(frame);
  runFrame(now);
}
// one frame of the game; the tests can also call it through __ph.tick when the page gets no animation frames
function runFrame(now, bg) {
  try {
    if (!lastT) lastT = now;
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (!(dt > 0)) dt = 0;
    const raw = Math.min(dt, 0.5);
    // a slow frame still moves the game on by up to 0.1 s, so slow machines play at the right speed
    dt = Math.min(dt, 0.1);
    readControls();
    handleEdges();
    syncGunButton();
    NAV.frame(dt); NAV.syncButton(); // (the route: its search, progress, arrival and End route button)
    SYNC.frame(dt); // (online: the other players and everything of theirs moved to where they are, 09h_sync.js)
    if (game.state === 'play' || game.state === 'title' || NET.on) {
      // judge the frame rate over about a second and a half, after a settling-in pause
      if (bg) { /* (a hidden tab's frames are not judged) */ } else if (perf.wait > 0) perf.wait -= raw;
      else { perf.t += raw; perf.n++; }
      if (perf.n >= 90 || (perf.t >= 1.5 && perf.n >= 4)) {
        const avg = perf.t / perf.n;
        if (SETTINGS.gfx >= 0) { /* a fixed graphics level: leave it */ }
        else if (avg > 0.024 && gl && GQ.level > 0) { GQ.level = Math.max(0, GQ.level - (avg > 0.06 ? 2 : 1)); applyQuality(); perf.wait = 1; }
        else if (avg > 0.034 && gl && GQ.px > 0.3) { GQ.px *= 0.7; glResize(); perf.wait = 1; }
        else if (avg > 0.027 && view.dprCap > 1 && view.dpr > 1) { view.dprCap = Math.max(1, Math.min(view.dprCap, view.dpr) - 0.25); resize(); }
        perf.t = 0; perf.n = 0;
      }
      wastedTick(dt);
      // (the wasted moment plays in slow motion, and a PIT for a moment; online the city cannot wait)
      const pitSlow = POL.slowT > 0 && !NET.on && game.state === 'play';
      if (POL.slowT > 0) POL.slowT -= dt;
      acc += dt * (wastedK() >= 0 && !NET.on ? WASTED_SLOW : pitSlow ? POLICE.pit.slow : 1);
      let n = 0;
      while (acc >= STEP && n < 14) { update(STEP); acc -= STEP; n++; }
      if (n >= 14) acc = 0;
      frameLogic(dt);
    }
    NET.tick(dt); SYNC.listHud(); // (online: sending what we have and do, and the list of players while Tab is held)
    if (bg) { pressed.clear(); return; } // (a hidden tab online: the city runs on for the others, nothing is drawn)
    DEALER.frame(dt); // (the store's turntable and showroom camera while its menu is open)
    MOUSE.frame(dt);
    updateCamera(dt);
    updateAudio(dt);
    render();
  } catch (err) {
    if (!window.__phErr) { window.__phErr = String((err && err.stack) || err); console.error(err); }
  }
  pressed.clear();
}

// ---------- mouse ----------
// dragging with the mouse looks around in the chase view; the camera swings back once you drive off.
// With the city map open, the mouse drags the map and clicks its buttons instead.
// ---------- mouse aiming (Settings, Aiming: Mouse) ----------
// A click on the game takes the mouse (pointer lock); then moving it turns the camera and tilts it up and down, a
// crosshair sits in the middle of the picture, the left button shoots whatever is under it (MOUSE.pick, which the
// red dot marks: updateLock) or straight ahead, and the right button brings the camera in to aim. Esc lets the mouse
// go and pauses the game. In the overhead view, a plane or the fighter jet the mouse works as before.
const MOUSE = { locked: false, fire: false, aim: false, aimK: 0, pitch: -0.02, idle: 9, sens: 0.0026 };
MOUSE.on = () => SETTINGS.aim === 1;
MOUSE.active = () => MOUSE.on() && MOUSE.locked && game.state === 'play' && cam3.mode !== 'top' && !player.plane;
MOUSE.firing = () => MOUSE.fire && MOUSE.active();
MOUSE.frame = dt => {
  MOUSE.idle += dt;
  MOUSE.aimK += ((MOUSE.aim && MOUSE.active() ? 1 : 0) - MOUSE.aimK) * (1 - Math.exp(-dt * 10));
  if (!MOUSE.locked) { MOUSE.fire = false; MOUSE.aim = false; }
  // (a menu, the map or the overhead view needs the cursor back)
  else if (game.state !== 'play' || (!gsGunner() && (cam3.mode === 'top' || !MOUSE.on()))) try { document.exitPointerLock(); } catch (e) { /* optional */ }
};
// what is under the crosshair: of everything the red dot could go on (in range, in sight), the one nearest the middle
// of the picture, within a small circle round it (nearer things first where two are about as close)
MOUSE.pick = () => {
  const [ox, oy] = shooterPos(), cx = view.w / 2, cy = view.h / 2, R = Math.max(30, view.h * 0.06);
  let best = null, bs = 1e9;
  for (const o of lockCandidates(ox, oy, lockRange())) {
    const [x, y] = lockPos(o), q = w2s(x, lockHeight(o), y);
    if (q[2] <= 0) continue;
    const d = Math.hypot(q[0] - cx, q[1] - cy); if (d > R) continue;
    const s = d + Math.hypot(x - ox, y - oy) * 0.01;
    if (s < bs) { bs = s; best = o; }
  }
  return best;
};
document.addEventListener('pointerlockchange', () => {
  MOUSE.locked = document.pointerLockElement === canvas; MOUSE.unlockT = performance.now();
  // (Esc lets the mouse go: the game pauses, as a shooter does)
  if (!MOUSE.locked && game.state === 'play' && (MOUSE.on() || gsGunner()) && !game.fade) pauseGame();
  if (!MOUSE.locked) GS.trigger = false;
});
document.addEventListener('mousemove', e => {
  if (!MOUSE.locked || game.state !== 'play') return;
  const dx = (e.movementX || 0) * MOUSE.sens, dy = (e.movementY || 0) * MOUSE.sens;
  if (Math.abs(dx) + Math.abs(dy) > 0) MOUSE.idle = 0;
  if (fjIn()) { if (FJ.view === 'cockpit') { FJ.ckYaw = clamp(FJ.ckYaw + dx, -1.9, 1.9); FJ.ckPitch = clamp(FJ.ckPitch - dy, -0.6, 0.9); } else cam3.orbit = angNorm(cam3.orbit + dx); return; }
  if (gsGunner()) { gsSlew(dx, dy); return; } // (the gunship's sensor: the mouse moves the crosshair)
  if (player.car || player.plane) { cam3.orbit = angNorm(cam3.orbit + dx); MOUSE.pitch = clamp(MOUSE.pitch - dy, -0.9, 0.6); return; }
  cam3.yaw = angNorm(cam3.yaw + dx);
  if (INT.on) INT.pitch = clamp(INT.pitch - dy, -1.0, 0.75); else MOUSE.pitch = clamp(MOUSE.pitch - dy, -0.9, 0.6);
});
addEventListener('mouseup', e => { if (e.button === 0) { MOUSE.fire = false; GS.trigger = false; } if (e.button === 2) MOUSE.aim = false; });
canvas.addEventListener('pointerdown', e => {
  if (game.state === 'map') { e.preventDefault(); mapPointer('down', e); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* optional */ } return; }
  // the gunship's sensor: the first click takes the mouse; then the left button fires and the right zooms in (06e_gunship.js)
  if (gsGunner() && game.state === 'play') {
    e.preventDefault();
    if (!MOUSE.locked) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) { /* optional */ } toastOnce('Move the mouse to aim, left click fires, right click or the wheel zooms. Esc lets go', 5); return; }
    if (e.button === 0) { GS.trigger = true; GS.click = true; } if (e.button === 2) gsZoom(GS.zoom >= GS_FOV.length - 1 ? -9 : 1);
    return;
  }
  // mouse aiming: the first click takes the mouse; after that the left button shoots and the right aims
  if (MOUSE.on() && game.state === 'play' && cam3.mode !== 'top') {
    if (!MOUSE.locked) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) { /* optional */ } toastOnce('Mouse aiming: move to aim, left click shoots, right click zooms. Esc lets go', 5); return; }
    if (e.button === 0) MOUSE.fire = true; if (e.button === 2) MOUSE.aim = true;
    e.preventDefault(); return;
  }
  if (e.button === 0 && game.state === 'play' && (cam3.mode !== 'top' || fjIn() || gsIn())) { cam3.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* optional */ } }
});
canvas.addEventListener('pointermove', e => {
  if (MAPV.ptr.has(e.pointerId)) { mapPointer('move', e); return; }
  const D = cam3.drag;
  if (D && D.id === e.pointerId) {
    const dx = (e.clientX - D.x) * 0.006, dy = (e.clientY - D.y) * 0.006; D.x = e.clientX; D.y = e.clientY;
    // in the fighter: look round the cockpit (a little), or swing the chase camera round the jet
    if (fjIn()) { if (FJ.view === 'cockpit') { FJ.ckYaw = clamp(FJ.ckYaw + dx, -1.9, 1.9); FJ.ckPitch = clamp(FJ.ckPitch - dy, -0.6, 0.9); } else cam3.orbit = angNorm(cam3.orbit + dx); }
    else if (gsGunner()) gsSlew(dx * 0.45, dy * 0.45);
    else if (player.car) cam3.orbit = angNorm(cam3.orbit + dx); else { cam3.yaw = angNorm(cam3.yaw + dx); if (INT.on) INT.pitch = clamp(INT.pitch - dy, -1.0, 0.75); } // (indoors the mouse also looks up and down)
  }
});
const endPointer = e => {
  if (MAPV.ptr.has(e.pointerId)) { mapPointer('up', e); return; }
  if (cam3.drag && cam3.drag.id === e.pointerId) cam3.drag = null;
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());
let wheelT = 0;
canvas.addEventListener('wheel', e => {
  if (game.state === 'map') { e.preventDefault(); mapZoomAt(e.deltaY > 0 ? 1 / 1.2 : 1.2, e.clientX / view.hud, e.clientY / view.hud); return; }
  if (game.state !== 'play') return;
  e.preventDefault();
  const now = performance.now();
  if (now - wheelT < 150 || Math.abs(e.deltaY) < 1) return;
  wheelT = now; if (fjIn()) fjNext(e.deltaY > 0 ? 1 : -1); else if (gsGunner()) gsZoom(e.deltaY > 0 ? -1 : 1); else if (gsIn()) gsNext(e.deltaY > 0 ? 1 : -1); else cycleWeapon(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

// ---------- cheat codes ----------
// Typed as letters during play: g u n gives the Golden Gun (type it again to take it away), t a n k
// puts a tank right beside you. The letters still do their normal jobs as you type them.
const GOLDEN = WEAPONS.findIndex(w => w.cheat);
const cheat = { buf: '' };
function toggleGoldenGun() {
  if (save.guns & (1 << GOLDEN)) { save.guns &= ~(1 << GOLDEN); if (player.weapon === GOLDEN) player.weapon = 0; toast('Cheat off: Golden Gun gone', 2.5); }
  else { save.guns |= 1 << GOLDEN; player.weapon = GOLDEN; toast('Cheat: Golden Gun', 2.5); }
  persist(); sfxPickup();
}
// Puts the tank on the nearest stretch of street beside you where it fits, lined up with the street: never on a
// ramp, never at another height from you (up on a bridge when you are under it), and clear all round of buildings,
// walls, water, trees, street lamps, other cars and people, with the ground flat under it.
function tankFits(x, y, a, z, lamps) {
  const S = CAR_TYPES.tank, ca = Math.cos(a), sa = Math.sin(a), L = S.len, W = S.wid;
  // (its footprint as ten circles a little bigger than the hull, at its own height)
  for (let k = -2; k <= 2; k++) {
    const px = x + ca * L * 0.2 * k, py = y + sa * L * 0.2 * k;
    if (Math.abs(groundAt(px, py, z + 10) - z) > 3) return false;
    for (const s of [-1, 1]) {
      const qx = px - sa * s * W * 0.25, qy = py + ca * s * W * 0.25;
      if (circleVsTiles(qx, qy, W * 0.32, true, _o, z)) return false;
      if (z < 30 && z > -20 && circleVsTrees(qx, qy, W * 0.32, _o)) return false;
    }
  }
  const lx = (o, m) => { const dx = o.x - x, dy = o.y - y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca; return Math.abs(u) < L / 2 + m && Math.abs(v) < W / 2 + m; };
  if (lamps.some(l => lx(l, 6))) return false;
  if (game.cars.some(o => Math.hypot(o.x - x, o.y - y) < (o.len + L) / 2 + 4 && Math.abs(o.z - z) < 20)) return false;
  if (game.peds.some(p => lx(p, 8))) return false;
  if (!player.car && !player.plane && lx(player, 10)) return false;
  return true;
}
function spawnTank() {
  INT.check();
  // (from your apartment, it waits on the street outside your building's door)
  const out = INT.on && world.places.spawn, c0 = player.car;
  const ox = out ? out.x : c0 ? c0.x : player.x, oy = out ? out.y : c0 ? c0.y : player.y, oz = out ? 0 : c0 ? c0.z : player.z || 0, face = out ? out.dir || 0 : c0 ? c0.a : player.dir;
  const lamps = (world.lamps || []).filter(l => Math.abs(l.x - ox) < 420 && Math.abs(l.y - oy) < 420);
  // look outward from you, ring by ring, for street centre lines it fits on; take the closest to 60 away
  for (let r = 40; r <= 330; r += 15) {
    let best = null, bs = 1e9;
    for (let k = 0; k < 32; k++) {
      const an = k / 32 * TAU, px = ox + Math.cos(an) * r, py = oy + Math.sin(an) * r;
      const hit = nearestEdge(px, py, 40, e => e.kind !== 'ramp');
      if (!hit) continue;
      // (the closest point on that street, and a little either way along it)
      for (const ds of [0, -30, 30, -60, 60]) {
        const s = hit.s + ds;
        if (s < 0 || s > hit.e.len) continue;
        const o = edgeSample(hit.e, s, new Array(5)), z = Math.max(-200, o[4] || 0);
        if (Math.abs(z - oz) > 12) continue;
        let a = Math.atan2(o[3], o[2]);
        if (Math.cos(a - face) < 0) a = angNorm(a + Math.PI); // (facing the way you face)
        const d = Math.hypot(o[0] - ox, o[1] - oy), sc = Math.abs(d - 60);
        if (sc >= bs || !tankFits(o[0], o[1], a, z, lamps)) continue;
        best = { x: o[0], y: o[1], z, a }; bs = sc;
      }
    }
    if (best) {
      const t = new Car('tank', best.x, best.y, best.a); t.z = best.z; t.turret = best.a;
      game.cars.push(t); toast('Cheat: tank', 2.5); sfxPickup();
      return t;
    }
  }
  toastOnce('No room for a tank here', 2);
  return null;
}
addEventListener('keydown', e => {
  if (game.state !== 'play' || e.repeat || !/^Key[A-Z]$/.test(e.code)) return;
  cheat.buf = (cheat.buf + e.code[3].toLowerCase()).slice(-8);
  if (cheat.buf.endsWith('gun')) {
    // the g that began the cheat also armed Go home: take that back
    cheat.buf = ''; homeArmed = 0;
    for (let k = toasts.length - 1; k >= 0; k--) if (toasts[k].text.startsWith('Press G again')) toasts.splice(k, 1);
    if (NET.on) toastOnce('No Golden Gun online', 2.5); // (online play has no Golden Gun, hasGun in 06b_combat.js)
    else toggleGoldenGun();
  }
  else if (cheat.buf.endsWith('tank')) { cheat.buf = ''; spawnTank(); }
});

// ---------- page wiring ----------
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play') pauseGame(); if (!document.hidden && NET.on) lastT = 0; });
$('play').addEventListener('click', openModes);
MODE_ITEMS.forEach((id, k) => { $(id).addEventListener('click', () => MODE_OF[id] === 'online' ? openOnline() : startGame(MODE_OF[id])); $(id).addEventListener('mouseenter', () => modeSelect(k, true)); });
// (online, a hidden tab gets no animation frames: a worker's timer runs the game on, undrawn, so the city does not
// stop for the others; Tab shows who is in the lobby instead of moving the keyboard's focus)
NET.bg = (() => { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); w.onmessage = () => { if (document.hidden && NET.on) runFrame(performance.now(), true); }; return w; } catch (e) { return null; } })();
addEventListener('keydown', e => { if (e.code === 'Tab' && NET.on && game.state === 'play') e.preventDefault(); });
$('mback').addEventListener('click', closeModes);
netWire(); // (the Online panel's and the lobby's buttons, 09g_net.js)
$('resume').addEventListener('click', resumeGame);
$('snd').addEventListener('click', () => { save.sound = save.sound ? 0 : 1; persist(); syncSettings(); });
$('vol').addEventListener('input', () => { SETTINGS.vol = clamp(+$('vol').value || 0, 0, 100); saveSettings(); });
// ---------- the debug panel (backquote, or its tab on the right edge): the time of day for now ----------
const DBG = { open: false };
function toggleDebug(on) { DBG.open = on == null ? !DBG.open : on; $('dbg').classList.toggle('open', DBG.open); syncDebug(); }
function syncDebug() {
  const h = ((game.clock % 24) + 24) % 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  $('dbgtime').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  if (document.activeElement !== $('dbgclock')) $('dbgclock').value = h.toFixed(2);
  $('dbgrun').textContent = CYCLE.run ? 'Cycle on' : 'Cycle off'; $('dbgrun').classList.toggle('on', CYCLE.run);
  $('dbgspd').textContent = 'Speed ' + CYCLE.speed + 'x';
  $('dbgtab').classList.toggle('on', game.state !== 'title' && !DBG.open);
}
$('dbgtab').addEventListener('click', () => toggleDebug(true));
$('dbgclock').addEventListener('input', e => { game.clock = +e.target.value; syncDebug(); });
// (the slider gives the keyboard back to the game once let go, so W and the arrows drive again)
$('dbgclock').addEventListener('change', e => e.target.blur());
$('dbgrun').addEventListener('click', e => { CYCLE.run = !CYCLE.run; e.target.blur(); syncDebug(); });
$('dbgspd').addEventListener('click', e => { CYCLE.speed = CYCLE.speed === 1 ? 10 : CYCLE.speed === 10 ? 60 : 1; e.target.blur(); syncDebug(); });
for (const b of document.querySelectorAll('#dbg [data-h]')) b.addEventListener('click', e => { game.clock = +b.dataset.h; e.target.blur(); syncDebug(); });
// teleports: each place is worked out when clicked (some, like Lambert's, come from the map as built), and you land
// on the nearest street to it (never a highway), in the car you are driving if you are in one
const TELEPORTS = [
  ['Home', () => world.places.spawn],
  ['Your house', () => world.places.houseSpawn || world.places.spawn],
  ['Car store, Midtown', () => { const s = DEALER.stores.find(q => q.id === 'midtown'); return s && s.door; }],
  ['Lambert terminal', () => { const j = world.places.jets; return j && j.length ? j[0] : { x: 0.52 * WORLD, y: 0.286 * WORLD }; }, true],
  ['Lambert fighter', () => world.places.fighter || null, true],
  ['Lambert gunship', () => world.places.gunship || null, true],
  // (on runway 12R's west end, lined up for take-off: LAM in 08s_lambert.js)
  ['Lambert runways', () => { const R = LAM.RUNWAYS[1], a = R.a0 + 160, c = Math.cos(LAM.TH), s = Math.sin(LAM.TH); return { x: LAM.O[0] + c * a - s * R.n, y: LAM.O[1] + s * a + c * R.n, a: LAM.TH, road: true }; }, true],
  ['Gateway Arch', () => world.arch ? { x: world.arch.x - 600, y: world.arch.y } : { x: 0.84 * WORLD, y: 0.42 * WORLD }],
  ['Downtown', () => ({ x: 0.8 * WORLD, y: 0.425 * WORLD })],
  ['Busch Stadium', () => ({ x: 0.8 * WORLD, y: 0.468 * WORLD })],
  ['Forest Park', () => ({ x: 0.66 * WORLD, y: 0.47 * WORLD })],
  ['Central West End', () => ({ x: 0.72 * WORLD, y: 0.457 * WORLD })],
  ['The Hill', () => ({ x: 0.71 * WORLD, y: 0.545 * WORLD })],
  ['Clayton', () => ({ x: 0.61 * WORLD, y: 0.515 * WORLD })],
  ['South City', () => ({ x: 0.763 * WORLD, y: 0.6 * WORLD })],
  ['North City', () => ({ x: 0.73 * WORLD, y: 0.35 * WORLD })],
  // (on the upper deck itself, in the eastbound lanes: the highest carriageway point at its deck height)
  ['I-64 double-deck', () => { for (const e of world.edges) { if (e.kind !== 'carriage' || !e.z) continue; const k = e.z.findIndex(v => v > 70); if (k > 0 && k < e.pts.length - 1) { const o = edgeSample(e, e.cum[k], new Array(5)); return { x: o[0], y: o[1], a: Math.atan2(o[3], o[2]), z: o[4], road: true }; } } return null; }, true],
  ['East St. Louis', () => ({ x: 0.91 * WORLD, y: 0.43 * WORLD })],
  ['Creve Coeur Airport', () => { const p = world.places.planes; return p && p.length ? p[0] : null; }, true],
];
function teleport(i) {
  INT.leave(); // (out of the apartment first)
  const [name, where, exact] = TELEPORTS[i], P = where();
  if (!P) { toast(name + ' is not on the map yet'); return; }
  let x = P.x, y = P.y, a = P.a || 0, z = P.z || 0;
  // land on a street next to it (an airfield's spot is used as it is: it is paving already)
  if (!exact) {
    const hit = nearestEdge(x, y, 1500, e => e.kind !== 'carriage' && e.kind !== 'ramp');
    if (hit) { const o = edgeSample(hit.e, hit.s, new Array(5)); x = o[0]; y = o[1]; a = Math.atan2(o[3], o[2]); z = Math.max(0, o[4]); }
  }
  clearPolice();
  const c = player.car;
  if (c) {
    c.x = x; c.y = y; c.a = a; c.z = z; c.vx = c.vy = c.w = 0; c.vz = 0;
    if (exact && !P.road) { c.x += Math.cos(a + Math.PI / 2) * 160; c.y += Math.sin(a + Math.PI / 2) * 160; } // (beside the plane, not in it)
    player.x = c.x; player.y = c.y;
  } else {
    if (player.plane) respawnAt({ x, y }); // (out of the plane first)
    const off = exact && !P.road ? 120 : 0; player.x = x + Math.cos(a + Math.PI / 2) * off; player.y = y + Math.sin(a + Math.PI / 2) * off;
    player.z = z; player.vx = player.vy = player.vz = 0;
  }
  updatePP(); cam.x = player.x; cam.y = player.y;
  toast(name);
}
for (let i = 0; i < TELEPORTS.length; i++) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = TELEPORTS[i][0];
  b.addEventListener('click', e => { e.target.blur(); if (game.state === 'title') return; teleport(i); });
  $('dbgtp').appendChild(b);
}
$('rdb').addEventListener('click', () => { SETTINGS.rd = (SETTINGS.rd + 1) % RD_MUL.length; saveSettings(); syncSettings(); });
$('bldb').addEventListener('click', () => { SETTINGS.bld = SETTINGS.bld >= 3 ? -1 : SETTINGS.bld + 1; saveSettings(); syncSettings(); });
$('texb').addEventListener('click', () => { SETTINGS.tex = SETTINGS.tex >= 4 ? -1 : SETTINGS.tex + 1; saveSettings(); syncSettings(); });
$('gfxb').addEventListener('click', () => { SETTINGS.gfx = SETTINGS.gfx >= 3 ? -1 : SETTINGS.gfx + 1; saveSettings(); applySettings(); perf.t = perf.n = 0; perf.wait = 2; syncSettings(); });
$('postb').addEventListener('click', () => { SETTINGS.post = SETTINGS.post ? 0 : 1; saveSettings(); applySettings(); syncSettings(); });
$('spdb').addEventListener('click', () => { SETTINGS.spd = SETTINGS.spd ? 0 : 1; saveSettings(); syncSettings(); });
$('aimb').addEventListener('click', () => { SETTINGS.aim = SETTINGS.aim ? 0 : 1; saveSettings(); syncSettings(); if (!SETTINGS.aim && document.pointerLockElement) document.exitPointerLock(); });
for (const [b, m] of [['setb', 'settings'], ['psetb', 'settings'], ['ctlb', 'controls'], ['pctlb', 'controls']]) $(b).addEventListener('click', () => openMenu(m));
$('setback').addEventListener('click', closeMenu);
$('ctlback').addEventListener('click', closeMenu);
$('reset').addEventListener('click', () => {
  if (!resetArmed || performance.now() - resetArmed > 3000) { resetArmed = performance.now(); $('reset').textContent = 'Click again to reset'; return; }
  Object.assign(save, SAVE_NEW()); player.weapon = 0;
  if (game.mode === 'story') STORY.reset(); // (Story starts again from its first mission)
  persist(); resetArmed = 0; $('reset').textContent = 'Progress reset';
});
// Main menu: back to the title screen. The page loads again, its progress saved first, so each mode starts from the
// city as it was built (Story's changes never reach Sandbox); in the middle of a Story mission a second click is
// asked for, since it picks up again at the mission's last checkpoint
$('menub').addEventListener('click', () => {
  if (NET.on) { persist(); game.state = 'leaving'; $('pause').classList.remove('on'); netLoad(NET.host ? 'Closing the lobby' : 'Leaving the lobby', true, true); NET.leave(); return; } // (online: out of the lobby, then the title)
  if (STORY.busy() && (!menuArmed || performance.now() - menuArmed > 3000)) { menuArmed = performance.now(); $('menub').textContent = 'Click again: back to the last checkpoint'; return; }
  persist(); game.state = 'leaving'; $('pause').classList.remove('on');
  const LS = $('loading'); if (LS) { LS.hidden = false; LS.classList.remove('done'); }
  try { location.reload(); } catch (e) { /* (nothing more to do) */ }
});
$('camb').addEventListener('click', () => { setCamMode(); syncCamButton(); });
$('homeb').addEventListener('click', () => { resumeGame(); goHome(); });
$('garb').addEventListener('click', () => openGarage());
$('badgeb').addEventListener('click', () => openBadges());
$('bleave').addEventListener('click', () => closeBadges());
$('galeave').addEventListener('click', () => closeGarage());
function syncCamButton() { $('camb').textContent = CAM_NAME[cam3.mode] || 'Chase'; }
$('sleave').addEventListener('click', closeShop);
$('gleave').addEventListener('click', closeGuns);
// the car store's menu: its tabs and Back; its buttons never take the keyboard from the game
$('dbuyb').addEventListener('click', () => DEALER.setTab('buy'));
$('dmodb').addEventListener('click', () => DEALER.setTab('mod'));
$('dleave').addEventListener('click', () => DEALER.close());
$('dealer').addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('button')) e.preventDefault(); });
addEventListener('keydown', e => { if (game.state === 'dealer' && (e.code === 'Tab' || e.code.startsWith('Arrow'))) e.preventDefault(); });
// the apartment's computer: its pages and Log off
for (const b of document.querySelectorAll('#pc .dt')) b.addEventListener('click', () => { INT.page = b.dataset.pg; INT.renderPC(); });
$('pcoff').addEventListener('click', () => INT.closePC());
$('pc').addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('button')) e.preventDefault(); });
$('dbgcash').addEventListener('click', e => { save.cash += 1e6; persist(); e.target.blur(); toast('Debug: plus ' + money(1e6)); });
// (puts the city back where a nuke went off: its crater, rubble and everything it knocked down, 08zo_ruin.js)
$('dbgruin').addEventListener('click', e => { const n = RUIN.n; RUIN.clear(); e.target.blur(); toast(n ? 'Debug: the city is rebuilt' : 'Debug: no nuke damage to clear'); });
gunBtn.addEventListener('mousedown', e => e.preventDefault()); // keep the keyboard on the game
gunBtn.addEventListener('click', openGuns);
garBtn.addEventListener('mousedown', e => e.preventDefault());
garBtn.addEventListener('click', () => openGarage());
$('navbtn').addEventListener('mousedown', e => e.preventDefault());
$('navbtn').addEventListener('click', () => NAV.end());
window.__ph = { POL, POLICE, polPatrol, polPatrolWant, polRespond, ceilingAt, WITNESSED, polEscape, unitSees, polScan, policeFrame, polReport, polRespray, polSurrender, polAddSpike, polSpikes, polFlatten, polPitApply, polPitFrame, polRoute, polEnterCar, polNoise, polArmed, polCoverAt, polTarget, polBox, polYield, managePolice, HELIS, heli2, SwatCop, RADIO, polRadio, isHeli, audio, ENGINE_WORKLET, ENGINE_PROFILES, ENGINE_VOL, engineProfile, CAR_PIPES, NKCAM, garageFee, shotAtMe, SHOT, NET, SYNC, FB, carsAll, pedsAll, persist, STORY, M1, loadSlot, CAR_DEF, buildCarMesh, TYPE_COLORS, carFingerprint: t => { const m = buildCarMesh(t, true); let a = 0, b = 0; for (let i = 0; i < m.n * 11; i++) { const v = m.f[i]; if (isFinite(v)) { a += v * ((i % 97) + 1); b += Math.abs(v); } } return [m.n, m.ni, Math.round(a * 100) / 100, Math.round(b * 100) / 100]; }, RIVER, bedAt, waterDepth, RUIN, NKR, ruinGround, ruinDead, ruinCut, BADGES, openBadges, closeBadges, roofAt, climbProbe, MOUSE, INT, APT, DEALER, OWN, DOORS, NEON3, CAR_SHOP, SHOP_ORDER, SHOP_PAINTS, EXO, makeGarageCar, bldSurf, SMAT, texLevel, openness, openStats, SC, crashCam, wastedK, CHUTE, chuteCan, NAV, spawnPedNear: () => spawnPed(PP.x, PP.y, true), PEO, pedMind, pedThreat, startReact, pedDive, animate, PEDL, CLIP, playerPointing, RIG, fkLowest, FILL, CIVIC, BusAI, FP, BUS_LIVERIES, stationSpawn, game, player, world, save, cam, view, keys, ctl, heli, flow, PP, parts, toggleVehicle, startGame, addHeat, explode, knockOut, doArrest, openShop, closeShop, buyItem, pauseGame, resumeGame, spawnPolice, heatLevel, CAR_TYPES, crime, WEAPONS, lock, cycleTarget, lockPos, tracers, spawnRoadblock, shoot, cycleWeapon, selectWeapon, hurtPlayer, viewR, hudLayout, lineOfSight, MAPV, openMap, mapAct, mapRect, mapScale, tileAt, Car, PoliceAI, copSeesPlayer, clearPolice, nodePos, lanePoint, edgeSample, nearestEdge, groundAt, lightState, districtAt, spawnTraffic, goHome, footCops, CopPed, TrafficAI, Ped, openGarage, closeGarage, takeOut, storeCar, parkHomeCar, enterPlane, exitPlane, crashPlane, PL, openGuns, closeGuns, spawnTank, tankFits, tankFire, STL_M1, toggleGoldenGun, cheat, SETTINGS, openMenu, closeMenu, applySettings, buyGun, gunItems, grenades, blast, hasGun, ammoOf, C4, c4Throw, c4Detonate, c4Clear, weaponText, tick: (n, ms) => { for (let k = 0; k < n; k++) runFrame((lastT || performance.now()) + (ms || 16.7)); }, cam3, setCamMode, CAM_MODES, GQ, w2s, onScreen, computeView, GT, W3, MESH, R3, LT, GEO, underRoof, hwRoofAt, offsetPoly, STL, lmTop: b => b && (b.top3 || b.H), STL_DEF, C3, CAR_LAMP, BLD, BLD_AREA, BLDR, bldShowroom, CYCLE, LT, fxBoom, fxImpact, FXP, teleport, TELEPORTS,
  // the fighter jet (06d_fighter.js, 09b_fighter_hud.js)
  FJ, FJ_W, FJ_SPEC, fjIn, fjPlace, fjPredict, fjGunSolution, fjSelect, fjToggleView, fjAxes, fjSweep, fjRoundAt, fjEyeB, fjRunway, fjZone, fjRearm, fjHome, fjLaunchZone, fjCockpit, Plane, PLT,
  fighter: () => (game.planes || []).find(p => p.type === 'fighter'),
  GS, GS_W, GS_SPEC, GS_FOV, GS_MODES, gsIn, gsGunner, gsSetTarget, gsSlew, gsTrack, gsSelect, gsToggleView, gsZoom, gsCast, gsSolve, gsHome, gsRearm, gsKeys, gsAngles, gsLook, gunship: () => (game.planes || []).find(p => p.type === 'gunship'),
  LAM, STL_AC130, buildGunshipMesh, buildGunshipStores, GUNSHIP_STATIONS, GUNSHIP_GUNS, GUNSHIP_SENSORS, GUNSHIP_PROPS,
  STL_F18, buildFighterMesh, buildFighterStores, buildCockpitMesh, buildFighterFlame, FIGHTER_STATIONS, FIGHTER_EYE, FIGHTER_GUN, FIGHTER_NOZZLES };
{
  startTitle();
  const hot = window.claude && window.claude.hot;
  // (if start-up fails the loading screen says so, instead of sitting there forever)
  const go = d => boot(d).catch(e => { console.error(e); window.__phErr = window.__phErr || String(e.stack || e); const t = document.getElementById('loadtxt'); if (t) t.textContent = 'Something went wrong while loading. Try reloading the page.'; });
  if (hot && typeof hot.ready === 'function') hot.ready(go); else go((hot && hot.data) || {});
}
