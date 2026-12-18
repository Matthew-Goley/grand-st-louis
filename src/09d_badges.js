// ---------- badges ----------
// Thirty-odd badges for things done round the region, each paying a reward once (BADGES.LIST): money in the bank,
// flying under the Arch and the Eads Bridge, top speeds, buying cars, flying the jets, the
// sky rings, wanted levels, climbing, rooftops, home life and a secret or two. save.badges lists the ones earned (by
// their place in BADGES.LIST, so add new ones at the end); save.stats keeps the running counts some of them need
// (fences climbed, things broken at home, miles driven, places seen). Most are checked a few times a second
// (BADGES.frame, from frameLogic); a few are given where they happen (BADGES.award: buying a car, downing the
// helicopter, sleeping at home). Earning one shows a banner with its reward and chimes; the Badges page (the pause
// menu, or the apartment's computer) shows them all, the secret ones hidden until earned.
//   id, name, desc, pay (the reward), tag (the few letters on its medal), secret, test() (true once earned), gone
//   (retired with the thing it asked for: the stunt jumps and the jobs are gone from the game; it keeps its place in
//   the list so later badges keep theirs, and it is never shown or tested)
const BADGES = { t: 0, archS: null, eadsS: null, hot: false };
const kmiles = u => u / 16090; // (units to miles: 10 units a metre)
BADGES.LIST = [
  { id: 'cash1k', name: 'Pocket Change', desc: 'Have $1,000 in the bank', pay: 100, tag: '$1K', test: () => save.cash >= 1000 },
  { id: 'cash100k', name: 'High Roller', desc: 'Have $100,000 in the bank', pay: 5000, tag: '$100K', test: () => save.cash >= 1e5 },
  { id: 'cash1m', name: 'Millionaire', desc: 'Have $1,000,000 in the bank', pay: 50000, tag: '$1M', test: () => save.cash >= 1e6 },
  { id: 'arch', name: 'Under the Arch', desc: 'Fly a plane under the Gateway Arch', pay: 5000, tag: 'ARCH' },
  { id: 'archjet', name: 'Arch Threader', desc: 'Fly the F/A-18 under the Gateway Arch', pay: 10000, tag: 'JET' },
  { id: 'archfoot', name: 'Gateway', desc: 'Walk or drive under the Gateway Arch', pay: 500, tag: 'GATE' },
  { id: 'eads', name: 'Under the Eads', desc: 'Fly under the Eads Bridge', pay: 7500, tag: 'EADS' },
  { id: 'ton', name: 'Ton Up', desc: 'Reach 100 mph in a car', pay: 500, tag: '100', test: () => player.car && Math.abs(player.car.u) * 0.2237 >= 100 },
  { id: 'speed200', name: 'Speed Demon', desc: 'Reach 200 mph in a car', pay: 10000, tag: '200', test: () => player.car && Math.abs(player.car.u) * 0.2237 >= 200 },
  { id: 'jump1', name: 'Airborne', desc: 'Find a stunt jump', pay: 250, tag: 'JMP', gone: true },
  { id: 'jump10', name: 'Stunt Master', desc: 'Find ten stunt jumps', pay: 5000, tag: 'x10', gone: true },
  { id: 'buycar', name: 'New Wheels', desc: 'Buy a car at a car store', pay: 1000, tag: 'NEW' },
  { id: 'exotic', name: 'Exotic Taste', desc: 'Buy an exotic at a car store', pay: 25000, tag: 'EXO' },
  { id: 'garage10', name: 'Collector', desc: 'Keep ten cars in your garage', pay: 10000, tag: 'x10', test: () => save.garage.length >= 10 },
  { id: 'tank', name: 'Tank Commander', desc: 'Drive a tank', pay: 1000, tag: 'TNK', test: () => player.car && player.car.type === 'tank' },
  { id: 'job1', name: 'First Shift', desc: 'Finish a job', pay: 250, tag: 'JOB', gone: true },
  { id: 'job25', name: 'Workaholic', desc: 'Finish 25 jobs', pay: 5000, tag: 'x25', gone: true },
  { id: 'fly', name: 'Wheels Up', desc: 'Take off in a plane', pay: 500, tag: 'FLY', test: () => player.plane && player.plane.air },
  { id: 'topgun', name: 'Top Gun', desc: 'Take off in the F/A-18 at Lambert', pay: 2500, tag: 'F18', test: () => fjIn() && player.plane.air },
  { id: 'mach', name: 'Supersonic', desc: 'Fly faster than sound in the F/A-18', pay: 5000, tag: 'M1', test: () => fjIn() && player.plane.v * 0.1 / 340.3 >= 1 },
  { id: 'rings', name: 'Ring Master', desc: 'Fly through every sky ring', pay: 5000, tag: 'O', test: () => save.rings === (1 << RING_N) - 1 },
  { id: 'skydive', name: 'Skydiver', desc: 'Open your parachute', pay: 500, tag: 'SKY', test: () => !!player.chute },
  { id: 'star5', name: 'Most Wanted', desc: 'Reach five stars', pay: 2500, tag: '5★', test: () => heatLevel() >= 5 },
  { id: 'escape', name: 'Getaway Artist', desc: 'Lose the police at four stars or more', pay: 5000, tag: 'ESC' },
  { id: 'heli', name: 'Chopper Down', desc: 'Shoot down the police helicopter', pay: 2500, tag: 'HELI' },
  { id: 'climb10', name: 'Free Runner', desc: 'Climb over ten fences or walls', pay: 1000, tag: 'RUN', test: () => (save.stats.climbs || 0) >= 10 },
  { id: 'roof', name: 'Rooftops', desc: 'Stand on a rooftop', pay: 500, tag: 'TOP', test: () => !player.car && !player.plane && !INT.on && player.z > 15 && roofAt(player.x, player.y, player.z) > player.z - 1.5 },
  { id: 'sleep', name: 'Home Sweet Home', desc: 'Sleep in your own bed', pay: 250, tag: 'ZZZ' },
  { id: 'smash', name: 'Interior Decorator', desc: 'Break 20 things in your apartment', pay: 500, tag: '20', test: () => (save.stats.smashed || 0) >= 20 },
  { id: 'guns', name: 'Fully Loaded', desc: 'Own every gun in the gun store', pay: 5000, tag: 'GUN', test: () => WEAPONS.every((w, i) => !w.price || hasGun(i)) },
  { id: 'tuned', name: 'Fully Tuned', desc: 'Max out the engine, tyres and armour', pay: 5000, tag: 'MAX', test: () => save.eng >= 3 && save.tire >= 3 && save.armor >= 3 },
  { id: 'sights', name: 'Sightseer', desc: 'Visit the Arch, Busch Stadium, Forest Park, The Hill and Lambert', pay: 2500, tag: 'STL', test: () => (save.stats.seen || 0) === 31 },
  { id: 'miles', name: 'Road Trip', desc: 'Drive 25 miles', pay: 2500, tag: '25MI', test: () => kmiles(save.stats.dist || 0) >= 25 },
  { id: 'nuke', name: 'Nuclear Option', desc: 'Find the F/A-18\'s secret weapon, and use it', pay: 100000, tag: '☢', secret: true },
  { id: 'gsup', name: 'Spooky', desc: 'Take off in the AC-130J gunship at Lambert', pay: 2500, tag: 'AC', test: () => gsIn() && player.plane.air },
  { id: 'ghost', name: 'Ghostrider', desc: 'Land a 105 mm shell from the AC-130J', pay: 5000, tag: '105' },
];
BADGES.byId = id => BADGES.LIST.findIndex(b => b.id === id);
BADGES.has = id => save.badges.includes(BADGES.byId(id));
// earns a badge (once): its reward, a banner and a chime
BADGES.award = id => {
  const i = BADGES.byId(id), B = BADGES.LIST[i];
  if (!B || save.badges.includes(i)) return false;
  save.badges.push(i); save.cash += B.pay; persist();
  bigBanner('Badge: ' + B.name, B.desc + '. Plus ' + money(B.pay), '#ffd86b', 3.6);
  sfxBadge();
  return true;
};
// adds to a running count in save.stats
BADGES.count = (key, n) => { save.stats[key] = (save.stats[key] || 0) + (n === undefined ? 1 : n); };
// where a point is against the Arch: how far along the line between its legs (from the middle) and how far off it
const archFrame = (x, y) => { const A = world.arch, ca = Math.cos(A.a), sa = Math.sin(A.a), dx = x - A.x, dy = y - A.y; return [dx * ca + dy * sa, -dx * sa + dy * ca]; };
// the Eads Bridge's stretch of the main line (FILL.main): from the first pier to the last, its deck heights and a box
// round it, worked out the first time
BADGES.eadsBox = () => {
  if (BADGES._eads !== undefined) return BADGES._eads;
  BADGES._eads = null;
  const M = FILL.main; if (!M) return null;
  const u = M.ups.find(q => q[3] === 'river'); if (!u) return null;
  const A0 = u[0] + 62, A1 = u[1] - 62, L = M.line, zr = M.zAt((A0 + A1) / 2);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let s = A0; s <= A1; s += 20) { const q = L.at(s); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  BADGES._eads = { A0, A1, zr, x0: x0 - 200, y0: y0 - 200, x1: x1 + 200, y1: y1 + 200 };
  return BADGES._eads;
};
// a few times a second in play: every badge's test, and the ones that watch for something happening
BADGES.frame = dt => {
  if (game.state !== 'play') return;
  // (miles driven: every frame, in any car)
  if (player.car && !player.car.dead) save.stats.dist = (save.stats.dist || 0) + Math.abs(player.car.u) * dt;
  // under the Arch: crossing the line between its legs, below its curve (a plane in the air, or you on the ground)
  if (world.arch) {
    const A = world.arch, [al, ac] = archFrame(PP.x, PP.y), pl = player.plane, z = pl ? pl.z : player.car ? player.car.z : player.z;
    const under = Math.abs(al) < A.span / 2 * 0.86 && z < A.h * (1 - (2 * al / A.span) ** 2) - 25;
    if (BADGES.archS !== null && Math.sign(ac) !== Math.sign(BADGES.archS) && Math.abs(ac) < 120 && under) {
      if (pl && pl.air) { BADGES.award('arch'); if (pl.type === 'fighter') BADGES.award('archjet'); }
      else if (!pl) BADGES.award('archfoot');
    }
    BADGES.archS = Math.abs(ac) < 400 ? ac : null;
  }
  // under the Eads Bridge: a plane crossing its line between its first and last piers, below the railway deck
  const E = BADGES.eadsBox(), pl = player.plane;
  if (E && pl && pl.air && PP.x > E.x0 && PP.x < E.x1 && PP.y > E.y0 && PP.y < E.y1) {
    const [s, off] = FILL.main.line.near(PP.x, PP.y);
    if (BADGES.eadsS !== null && Math.sign(off) !== Math.sign(BADGES.eadsS) && s > E.A0 && s < E.A1 && pl.z < E.zr - 8) BADGES.award('eads');
    BADGES.eadsS = Math.abs(off) < 300 ? off : null;
  } else BADGES.eadsS = null;
  // the places seen (each a bit in save.stats.seen): the Arch's grounds, Busch Stadium, Forest Park, The Hill, Lambert
  {
    const Z = GEO.plan.zones, u = PP.x / WORLD, v = PP.y / WORLD, inZ = n => Z.some(z => z[0] === n && u > z[1][0] && u < z[1][2] && v > z[1][1] && v < z[1][3]);
    let seen = save.stats.seen || 0;
    if (inZ('Gateway Arch')) seen |= 1; if (inZ('Busch Stadium') || inZ('Ballpark parking')) seen |= 2; if (inZ('Forest Park')) seen |= 4;
    if (game.district.name === 'The Hill') seen |= 8; if (inZ('Lambert Airport')) seen |= 16;
    save.stats.seen = seen;
  }
  // a getaway: four stars or more, then no stars at all without being caught (a fade is an arrest, a knockout or
  // going home)
  const lvl = heatLevel();
  if (lvl >= 4) BADGES.hot = true;
  if (game.fade) BADGES.hot = false;
  if (BADGES.hot && game.heat <= 0.01) { BADGES.hot = false; BADGES.award('escape'); }
  // the secret: the nuke going off (08zn_nuke.js)
  if (NUKE.list && NUKE.list.length) BADGES.award('nuke');
  BADGES.t -= dt;
  if (BADGES.t > 0) return;
  BADGES.t = 0.4;
  for (const B of BADGES.LIST) if (B.test && !B.gone && !save.badges.includes(BADGES.byId(B.id)) && B.test()) BADGES.award(B.id);
};
// a medal's chime
function sfxBadge() { if (!audio.ready) return; const t = audio.ctx.currentTime; [784, 988, 1175, 1568, 1976].forEach((f, k) => tone(t + k * 0.07, f, f, 0.5 - k * 0.05, 0.1, 'triangle')); }

// ---- the Badges page (#badges): every badge, earned in colour, the rest dim, the secret ones hidden ----
const badgeTier = B => B.secret ? '#b88cff' : B.pay >= 10000 ? '#ffd24a' : B.pay >= 2500 ? '#d8dde4' : '#e0995a';
function badgeCard(B, i) {
  const got = save.badges.includes(i), hide = B.secret && !got, card = document.createElement('div');
  card.className = 'badge' + (got ? '' : ' off');
  const m = document.createElement('div'); m.className = 'medal'; m.style.setProperty('--m', got ? badgeTier(B) : '#6c6478'); m.textContent = hide ? '?' : B.tag;
  const t = document.createElement('div'), b = document.createElement('b'), d = document.createElement('span'), r = document.createElement('i');
  b.textContent = hide ? 'Secret' : B.name; d.textContent = hide ? 'Keep exploring' : B.desc; r.textContent = (got ? 'Earned, ' : '') + money(B.pay);
  t.append(b, d, r); card.append(m, t);
  return card;
}
function renderBadges(box) {
  box.textContent = '';
  BADGES.LIST.forEach((B, i) => { if (!B.gone) box.append(badgeCard(B, i)); }); // (gone: retired with what they asked for)
}
let badgesFrom = 'play';
function openBadges() {
  if (game.state !== 'play' && game.state !== 'paused') return;
  badgesFrom = game.state; $('pause').classList.remove('on');
  game.state = 'badges';
  const live = BADGES.LIST.filter(B => !B.gone);
  $('bcount').textContent = live.filter(B => save.badges.includes(BADGES.LIST.indexOf(B))).length + ' of ' + live.length + ' earned';
  $('bcash').textContent = money(BADGES.LIST.reduce((a, B, i) => a + (save.badges.includes(i) ? B.pay : 0), 0)) + ' in rewards';
  renderBadges($('bgrid')); $('badges').classList.add('on'); sfxJob();
}
function closeBadges() {
  $('badges').classList.remove('on');
  if (badgesFrom === 'paused') { game.state = 'paused'; $('pause').classList.add('on'); } else { game.state = 'play'; lastT = 0; }
  try { canvas.focus({ preventScroll: true }); } catch (e) { /* optional */ }
}
