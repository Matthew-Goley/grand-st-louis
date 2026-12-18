// ---------- the car stores: where they stand, driving in, the door, and the Buy and Modify menu ----------
// Three stores in different parts of the region, each its own building (DEALER.DEF, filled in by 08de_dealer_*.js
// with its model), sell every car in CAR_SHOP (08bx_exotics.js). Each stands on a lot facing a street (main roads
// preferred) near where its DEF puts it, its forecourt in front with cars on show, and a neon sign by the road.
// Drive into its open service bay and stop, or walk up to its door and press E, and the store's menu opens: on the
// left, Buy (every car, its real numbers, a paint, Buy) and Modify (repair, engine, tyres, armour, paint, like the
// tune shop); in the middle, the store's own showroom with the car on its turntable, which the mouse turns.
// A bought car goes straight into your garage (save.garage), with Drive it out to take it away at once.
//
// A store's DEF, in the building's own frame (x across its front, y up, z toward the street; the front wall at
// z = d / 2, the forecourt from there to d / 2 + lot), people's scale (10 units to a metre: a car is about 45 long,
// a person 17 tall):
//   name, neon (the sign's words), col (its neon colour), at [u, v] (map fractions), main (wants a main road),
//   reach; w (frontage), d (depth), lot (the forecourt's depth), H (roof height), wall, roof (colours)
//   bay { x, w, d, h }: the service bay's opening in the front wall (its middle across the front, width, how deep
//     it runs in, the door's height); a car stopped in it opens the menu. Inside the building the camera stays
//     under the ceiling at h + 4 (DEALER.ceil)
//   door { x }: the customer door in the front wall; E there opens the menu
//   turn { x, z, r, y }: the showroom turntable (its top at y); cam [x, y, z]: the menu's camera, looking at it
//   walls [[x0, z0, x1, z1, h], ...]: what is solid (the outside walls with the bay left open, partitions); by
//     default the four outside walls with the bay's opening
//   posts [[x, z, r, h], ...]: other solid things (the sign's pylon, columns, a canopy's posts)
//   slots [[x, z, a, type], ...]: cars on show on the forecourt (a in radians in the frame, 0 along +x)
//   feature: the car on the turntable while nobody is shopping
//   room [r, g, b, k]: the inside's fill light; lights [[x, y, z, reach, [r, g, b]], ...]: its lamps
//   shell(K), inside(K): the models (the landmark kit); material 20 is see-through glass, 21 neon
// (the part of the region each store is in, for the apartment computer's car finder)
const DEALER_AREA = { midtown: 'Midtown', westco: 'West County', stcharles: 'St. Charles' };
const DEALER = { AREA: DEALER_AREA, DEF: {}, stores: [], cur: null, how: '', tab: 'buy', sel: 0, msel: 0, paint: SHOP_PAINTS[0], rot: 0, spinT: 0, armT: 0, bayT: 0, bought: -1, saved: null };

// ---- placing them (genWorld's landmarks stage, after the civic buildings) ----
DEALER.place = (W, H) => {
  W.dealers = [];
  const t = [0, 0, 0, 0, 0];
  for (const e of W.edges) if (!e._bb) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of e.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } e._bb = [x0, y0, x1, y1]; }
  for (const [id, D] of Object.entries(DEALER.DEF)) {
    const X = D.at[0] * WORLD, Y = D.at[1] * WORLD, reach = D.reach || 1200, cands = [];
    for (const e of W.edges) {
      if (e.kind === 'carriage' || e.kind === 'ramp' || e.z || !e.walk) continue;
      const bb = e._bb; if (X < bb[0] - reach || X > bb[2] + reach || Y < bb[1] - reach || Y > bb[3] + reach) continue;
      const na = W.nodes[e.a], nb = W.nodes[e.b], m0 = na.r + 30 + D.w / 2, m1 = e.len - nb.r - 30 - D.w / 2;
      for (let s = m0; s <= m1; s += 30) {
        edgeSample(e, s, t);
        const d = Math.hypot(t[0] - X, t[1] - Y);
        if (d > reach) continue;
        const cost = d + (D.main && e.kind !== 'avenue' ? 900 : 0) + (e.kind === 'local' ? 300 : 0);
        for (const side of [1, -1]) cands.push([cost, e, s, side]);
      }
    }
    cands.sort((p, q) => p[0] - q[0]);
    let Q = null;
    for (const [, e, s, side] of cands.slice(0, 6000)) { const q = H.placeAt(e, s, side, D.w, D.d + D.lot, 8, 'lm'); if (H.canPlace(q, 6)) { Q = q; break; } }
    if (!Q) { console.warn('car store not placed:', D.name); continue; }
    const fx = Q.fx, fy = Q.fy, F = Math.sign(fx * -Q.sa + fy * Q.ca) || 1;
    // (the building stands at the back of the lot, its forecourt in front toward the street)
    const sc = [Q.x - fx * D.lot / 2, Q.y - fy * D.lot / 2];
    const b = H.addB({ x: sc[0], y: sc[1], hw: D.w / 2, hd: D.d / 2, a: Q.a, ca: Q.ca, sa: Q.sa, kind: 'lm' },
      { name: D.name, H: D.H, wall: D.wall, roof: D.roof, front: [fx, fy], hollow: true, noFlood: true, dealer: id });
    H.claim(Q);
    const lc = OWN.toMap(b, 0, D.d / 2 + D.lot / 2), lot = { x: lc[0], y: lc[1], hw: D.w / 2, hd: D.lot / 2, a: Q.a, type: 'park' };
    W.lots.push(lot);
    H.obbFill(lot.x, lot.y, lot.hw, lot.hd, lot.a, k => { if (H.tiles[k] === GRASS) H.tiles[k] = PAVE; });
    H.mark(b, D.name);
    const st = { id, D, b, x: b.x, y: b.y, name: D.name, lot };
    DEALER.stores.push(st); W.dealers.push(st);
    // the shop window's light on the forecourt at night, and the neon's glow by the sign
    W.spills.push({ x: lc[0], y: lc[1], r: Math.min(260, D.w * 0.62), c: [1.0, 0.96, 0.9], a: 0.8 });
    const nc = hex2rgb(D.col).map(v => v / 255), sp = D.pylon ? OWN.toMap(b, D.pylon[0], D.pylon[1]) : lc;
    W.spills.push({ x: sp[0], y: sp[1], r: 150, c: nc, a: 0.9 });
    OWN.add(b, { shell: D.shell, inside: D.inside, room: D.room || [1, 0.96, 0.9, 0.55], lights: D.lights || [], near: 1600, extra: M => DEALER.drawShow(M, st) });
  }
};
// once the buildings, trees and lamps are all in place (just before the lookup grids): clears the generator's trees,
// lamps, spots and parking off the store's ground, opens up its service bay (paving instead of a building's solid
// tiles), and puts up its walls, posts and cars on show
DEALER.after = (W, tiles, obbFill) => {
  for (const st of DEALER.stores) {
    const { D, b } = st, on = (x, y, m) => { const [lx, lz] = OWN.toLocal(b, x, y); return Math.abs(lx) < D.w / 2 + m && lz > -D.d / 2 - m && lz < D.d / 2 + D.lot + m; };
    for (let k = W.trees.length - 1; k >= 0; k--) {
      const tr = W.trees[k]; if (!on(tr.x, tr.y, tr.r || 8)) continue;
      W.trees.splice(k, 1);
      const key = Math.floor(tr.y / T) * MAP + Math.floor(tr.x / T), a = W.tGrid.get(key);
      if (a) { a.splice(a.indexOf(tr), 1); if (!a.length) W.tGrid.delete(key); }
    }
    W.lamps = W.lamps.filter(l => !on(l.x, l.y, -2));
    W.ramps = W.ramps.filter(r => !on(r.x, r.y, 40)); W.ramps.forEach((r, i) => { r.id = i; });
    W.spots = W.spots.filter(s => !on(s[0], s[1], 10));
    W.parkSlots = W.parkSlots.filter(s => !on(s.x, s.y, 20));
    // the bay: paving, so it can be driven into, and seen through
    const B = D.bay, bc = OWN.toMap(b, B.x, D.d / 2 - B.d / 2);
    obbFill(bc[0], bc[1], B.w / 2 - 6, B.d / 2 - 2, b.a, k => { tiles[k] = PAVE; });
    // walls: the four outside walls with the bay left open, unless it lists its own
    const walls = D.walls || [[-D.w / 2, D.d / 2, B.x - B.w / 2, D.d / 2, D.H], [B.x + B.w / 2, D.d / 2, D.w / 2, D.d / 2, D.H], [D.w / 2, D.d / 2, D.w / 2, -D.d / 2, D.H], [D.w / 2, -D.d / 2, -D.w / 2, -D.d / 2, D.H], [-D.w / 2, -D.d / 2, -D.w / 2, D.d / 2, D.H]];
    for (const [x0, z0, x1, z1, h] of walls) { const a = OWN.toMap(b, x0, z0), e = OWN.toMap(b, x1, z1); W.walls.push([a[0], a[1], e[0], e[1], 0, h, 3, 'post']); }
    for (const [x, z, r, h] of D.posts || []) { const p = OWN.toMap(b, x, z); W.walls.push([p[0], p[1], p[0] + 0.01, p[1], 0, h, r, 'post']); }
    // cars on show on the forecourt (parked cars come and go near you, like any car park's)
    for (const [x, z, a, type] of D.slots || []) { const p = OWN.toMap(b, x, z); W.parkSlots.push({ x: p[0], y: p[1], a: OWN.heading(b, a), type }); }
    // its door: E there opens the store
    const dp = OWN.toMap(b, D.door.x, D.d / 2 + 16);
    st.door = { x: dp[0], y: dp[1] };
    DOORS.list.push({ x: dp[0], y: dp[1], r: 32, label: 'Enter ' + D.name, ok: () => game.state === 'play' && !RUIN.wrecked(b, 40), act: () => DEALER.open(st, 'foot') });
  }
};

// ---- driving in ----
// in the bay: a point inside it, in the building's frame (with a margin m)
DEALER.inBay = (st, x, y, m) => { const [lx, lz] = OWN.toLocal(st.b, x, y), B = st.D.bay; return Math.abs(lx - B.x) < B.w / 2 - (m || 0) && lz < st.D.d / 2 - (m || 0) && lz > st.D.d / 2 - B.d + (m || 0); };
// how high the ceiling is over a point inside a store (the chase camera stays under it), or a long way up
DEALER.ceil = (x, y) => {
  for (const st of DEALER.stores) {
    if (Math.abs(x - st.x) > 400 || Math.abs(y - st.y) > 400) continue;
    const [lx, lz] = OWN.toLocal(st.b, x, y), D = st.D;
    if (Math.abs(lx) < D.w / 2 - 2 && Math.abs(lz) < D.d / 2 - 2) return D.bay.h + 4;
  }
  return 1e9;
};
// every frame in play: a car in a bay for half a second, at any speed, opens that store (once: drive out and back in
// to open it again)
DEALER.update = dt => {
  const c = player.car;
  if (!c || c.dead || game.fade) { DEALER.bayT = 0; return; }
  let st = null;
  for (const s of DEALER.stores) if (Math.abs(c.x - s.x) < 400 && Math.abs(c.y - s.y) < 400 && DEALER.inBay(s, c.x, c.y, 4) && !RUIN.wrecked(s.b, 40)) st = s;
  if (!st) { DEALER.bayT = 0; if (DEALER.armT > 0) DEALER.armT -= dt; else DEALER.armed = true; return; }
  if (!DEALER.armed) return;
  // (wanted: the bay only resprays, once a visit, 06p_police.js)
  if (heatLevel() >= 1) { DEALER.armed = false; DEALER.armT = 1; polRespray(); return; }
  DEALER.bayT += dt; // (at any speed: half a second in the bay is enough, and opening the store stops the car)
  if (DEALER.bayT > 0.5) DEALER.open(st, 'car');
};

// ---- the car on the turntable ----
// while you shop it is the car you have chosen in the paint you have chosen; the rest of the time the store's own
// show car, turning slowly
DEALER.showCar = st => {
  const shopping = DEALER.cur === st && game.state === 'dealer';
  let type = st.D.feature || 'chiron', color = EXO_COLORS[type] || '#c4162a';
  if (shopping) { const p = DEALER.previewSpec(); type = p.t; color = p.c; }
  if (!st.car || st.car.type !== type) { st.car = new Car(type, 0, 0, 0, color); st.car.parked = true; }
  st.car.color = color;
  const T0 = st.D.turn, p = OWN.toMap(st.b, T0.x, T0.z);
  st.car.x = p[0]; st.car.y = p[1]; st.car.z = T0.y || 1.5; st.car.u = 0; st.car.vx = st.car.vy = 0;
  st.car.a = shopping ? DEALER.rot : OWN.heading(st.b, 0) + performance.now() / 1000 * 0.22;
  return st.car;
};
DEALER.drawShow = (M, st) => {
  if (!MESH.cars) return;
  const c = DEALER.showCar(st), u = M.u, m = MESH.cars[c.type];
  if (!m) return;
  if (c._col !== c.color) { c._col = c.color; c._rgb = colOf(c.color); const s = hex2rgb(c.color); c._str = s[0] + s[1] + s[2] > 420 ? [0.08, 0.08, 0.08] : [0.96, 0.96, 0.94]; }
  carMatrix(c); M4.model(R3.m, c.x, c.z, c.y, c.a, 0, 0);
  gl.uniformMatrix4fv(u.uModel, false, R3.m); gl.uniform3fv(u.uPaint, c._rgb); gl.uniform3fv(u.uStripe, c._str);
  gl.uniform1f(u.uDmg, 0); gl.uniform1f(u.uWreck, 0); gl.uniform1f(u.uBrake, 0); gl.uniform1f(u.uSiren, 0); gl.uniform1f(u.uSteer, 0); gl.uniform1f(u.uSpin, 0);
  gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
};

// ---- the menu ----
const dealerUI = () => $('dealer');
// what the turntable shows: the car chosen in Buy, or in Modify the car you are working on
DEALER.previewSpec = () => {
  if (DEALER.tab === 'buy') return { t: SHOP_ORDER[DEALER.sel], c: DEALER.paint };
  const c = player.car, g = save.garage[save.homeCar];
  const t = c ? c.type : g ? g.t : 'rally';
  return { t: CAR_TYPES[t] && !CAR_TYPES[t].tracked ? t : 'rally', c: DEALER.paint };
};
DEALER.open = (st, how) => {
  if (game.state !== 'play' || game.fade) return;
  if (heatLevel() >= 1) { toastOnce('The store is closed while the police are on you', 4); return; }
  const c = player.car;
  if (c && how === 'car') c.flat = false; // (the store's bay changes a flat tyre)
  if (c) { c.vx = c.vy = c.w = 0; c.inThr = 0; c.inRev = 0; }
  game.boost = Math.max(game.boost, 0.5);
  DEALER.cur = st; DEALER.how = how; DEALER.armed = false; DEALER.armT = 1; DEALER.bayT = 0; DEALER.bought = -1;
  DEALER.tab = 'buy'; DEALER.paint = c ? c.color : SHOP_PAINTS[0];
  if (!(DEALER.sel >= 0 && DEALER.sel < SHOP_ORDER.length)) DEALER.sel = 0;
  DEALER.rot = OWN.heading(st.b, -2.4); DEALER.spinT = 0;
  game.state = 'dealer';
  DEALER.saved = cam3.fixed || null;
  DEALER.camera();
  DEALER.render(); dealerUI().classList.add('on'); sfxJob();
};
DEALER.close = () => {
  if (game.state !== 'dealer') return;
  dealerUI().classList.remove('on'); game.state = 'play'; lastT = 0;
  cam3.fixed = DEALER.saved; DEALER.saved = null; cam3.trans = 0.6;
  DEALER.cur = null;
  try { canvas.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ }
};
// the showroom camera: from the DEF's spot toward the turntable, turned a little so the car sits in the middle of
// the picture to the right of the menu
DEALER.camera = () => {
  const st = DEALER.cur; if (!st) return;
  const D = st.D, T0 = D.turn, e = OWN.toMap(st.b, D.cam[0], D.cam[2]), t = OWN.toMap(st.b, T0.x, T0.z), ey = D.cam[1], ty = (T0.y || 1.5) + 7;
  const fov = D.fov || 46, dx = t[0] - e[0], dz = t[1] - e[1], dist = Math.hypot(dx, ty - ey, dz) || 1, asp = Math.max(1, view.w) / Math.max(1, view.h);
  const rx = -dz / (Math.hypot(dx, dz) || 1), rz = dx / (Math.hypot(dx, dz) || 1), panel = Math.min(0.42, 440 / Math.max(1, view.w));
  const sh = dist * Math.tan(fov / 2 * Math.PI / 180) * asp * panel;
  cam3.fixed = { eye: [e[0], ey, e[1]], tgt: [t[0] - rx * sh, ty, t[1] - rz * sh], fov, fog: 4000 };
};
// every frame while the menu is open: the turntable turns slowly when the mouse leaves it be
DEALER.frame = dt => {
  if (game.state !== 'dealer') return;
  DEALER.spinT += dt;
  if (DEALER.spinT > 2.5 && !DEALER.drag) DEALER.rot += dt * 0.35;
  DEALER.camera();
};
const owned = t => save.garage.filter(r => r.t === t).length;
DEALER.modItems = () => {
  const c = player.car, items = [];
  if (c && !c.dead) {
    const dmg = 1 - c.health / c.maxHp, rep = dmg > 0.001 ? Math.max(10, Math.ceil(dmg * 180)) : 0;
    items.push({ name: 'Repair', desc: dmg > 0.001 ? 'Body at ' + Math.round(c.health / c.maxHp * 100) + '%' : 'Body is like new', price: rep, label: dmg > 0.001 ? money(rep) : 'Like new', can: dmg > 0.001 && save.cash >= rep, apply: () => { c.health = c.maxHp; c.fire = 0; } });
  } else items.push({ name: 'Repair', desc: 'Drive a car into the bay to repair it', price: 0, label: 'No car', can: false });
  for (const u of UPG) {
    const lvl = save[u.key], max = lvl >= 3, price = max ? 0 : u.costs[lvl];
    items.push({ name: u.name, desc: u.desc, lvl, price, label: max ? 'Maxed' : money(price), can: !max && save.cash >= price, apply: () => { save[u.key] = Math.min(3, save[u.key] + 1); } });
  }
  const same = c && c.color === DEALER.paint;
  items.push({ name: 'Paint', desc: c ? (same ? 'Pick a new colour below' : 'Respray it in the colour picked below') : 'Drive a car into the bay to respray it', price: 80, label: c ? (same ? 'Pick a colour' : money(80)) : 'No car', can: !!c && !same && save.cash >= 80, paint: true,
    apply: () => { c.repaint(DEALER.paint); if (c.garage !== undefined && save.garage[c.garage]) save.garage[c.garage].c = DEALER.paint; } });
  return items;
};
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
DEALER.render = () => {
  const st = DEALER.cur; if (!st) return;
  const D = st.D, buy = DEALER.tab === 'buy';
  $('dname').textContent = D.name; $('dtag').textContent = D.tag || 'MOTORS';
  $('dcash').textContent = money(save.cash);
  $('dsub').textContent = buy ? save.garage.length + ' of ' + GARAGE_MAX + ' garage spaces used' : player.car ? 'Working on your ' + player.car.spec.name : 'Upgrades work in every car you drive';
  $('dbuyb').classList.toggle('on', buy); $('dmodb').classList.toggle('on', !buy);
  const list = $('dlist'); list.textContent = '';
  if (buy) {
    let group = null;
    SHOP_ORDER.forEach((t, k) => {
      const P = CAR_SHOP[t];
      if (P.exotic !== group) { group = P.exotic; list.append(el('div', 'dgroup', P.exotic ? 'Exotics' : 'Everyday')); }
      const row = el('button', 'item drow' + (k === DEALER.sel ? ' sel' : '')); row.type = 'button'; row.id = 'dcar' + k;
      const left = el('div'), b = el('b'), n = owned(t);
      b.append(document.createTextNode(shopName(t)));
      if (n) b.append(el('i', 'tag own', n > 1 ? 'OWNED x' + n : 'OWNED'));
      left.append(b, el('span', null, (CAR_SHOP[t].hp) + ' hp, ' + CAR_SHOP[t].mph + ' mph'));
      row.append(left, el('span', 'dprice' + (save.cash >= P.price ? '' : ' no'), money(P.price)));
      row.addEventListener('click', () => { DEALER.sel = k; DEALER.bought = -1; DEALER.render(); });
      list.append(row);
    });
  } else {
    DEALER.modItems().forEach((it, k) => {
      const row = el('div', 'item' + (k === DEALER.msel ? ' sel' : ''));
      const left = el('div'), b = el('b', null, it.name);
      if (it.lvl !== undefined) { const pp = el('i', 'pips'); for (let n = 0; n < 3; n++) pp.append(el('i', n < it.lvl ? 'on' : '')); b.append(pp); }
      left.append(b, el('span', null, it.desc));
      const btn = el('button', 'btn buy', it.label); btn.type = 'button'; btn.id = 'dmod' + k; btn.disabled = !it.can;
      btn.addEventListener('click', () => { DEALER.msel = k; DEALER.applyMod(k); });
      row.addEventListener('click', () => { DEALER.msel = k; DEALER.render(); });
      row.append(left, btn); list.append(row);
    });
  }
  // the chosen car's numbers and paint, and the Buy button (or, in Modify, the paint for a respray)
  const det = $('ddetail'); det.textContent = '';
  if (buy) {
    const t = SHOP_ORDER[DEALER.sel], P = CAR_SHOP[t], s = CAR_TYPES[t];
    det.append(el('div', 'dmake', (s.make || '').toUpperCase()), el('h3', null, s.name));
    const spec = el('div', 'dspec');
    for (const [k, v] of [['Power', P.hp + ' hp'], ['0 to 60', P.t60.toFixed(1) + ' s'], ['Top speed', P.mph + ' mph'], ['Weight', P.lb.toLocaleString('en-US') + ' lb'], ['Drive', s.drive.toUpperCase()], ['Price', money(P.price)]]) { const d = el('div'); d.append(el('span', null, k), el('b', null, v)); spec.append(d); }
    det.append(spec);
  } else det.append(el('div', 'dmake', 'PAINT'), el('h3', null, player.car ? player.car.spec.name : 'No car in the bay'));
  const sw = el('div', 'swatches');
  SHOP_PAINTS.forEach((c, k) => { const b = el('button', c === DEALER.paint ? 'on' : ''); b.type = 'button'; b.id = 'dpaint' + k; b.style.background = c; b.setAttribute('aria-label', 'Paint ' + (k + 1)); b.addEventListener('click', () => { DEALER.paint = c; DEALER.render(); }); sw.append(b); });
  det.append(sw);
  if (buy) {
    const t = SHOP_ORDER[DEALER.sel], P = CAR_SHOP[t], full = save.garage.length >= GARAGE_MAX, row = el('div', 'row');
    const btn = el('button', 'btn', full ? 'Garage full' : save.cash >= P.price ? 'Buy for ' + money(P.price) : 'Not enough cash'); btn.type = 'button'; btn.id = 'dbuy';
    btn.disabled = full || save.cash < P.price; btn.addEventListener('click', () => DEALER.buy());
    row.append(btn);
    if (DEALER.bought >= 0 && save.garage[DEALER.bought]) { const go = el('button', 'btn alt', 'Drive it out'); go.type = 'button'; go.id = 'ddrive'; go.addEventListener('click', () => DEALER.driveOut()); row.append(go); }
    det.append(row);
  }
};
DEALER.buy = () => {
  const t = SHOP_ORDER[DEALER.sel], P = CAR_SHOP[t];
  if (!P || save.cash < P.price || save.garage.length >= GARAGE_MAX) return;
  save.cash -= P.price; save.garage.push({ t, c: DEALER.paint, h: 1 }); DEALER.bought = save.garage.length - 1;
  persist(); sfxCash();
  toast('The ' + shopName(t) + ' is in your garage. Press I to take it out, or drive it out now', 5);
  BADGES.award('buycar'); if (P.exotic) BADGES.award('exotic');
  DEALER.render();
};
// takes the car just bought out onto the forecourt, facing the street, with you at the wheel
DEALER.driveOut = () => {
  const st = DEALER.cur, i = DEALER.bought;
  if (!st || !save.garage[i]) return;
  const D = st.D, p = OWN.toMap(st.b, D.bay.x, D.d / 2 + D.lot * 0.55), a = OWN.heading(st.b, Math.PI / 2);
  DEALER.close();
  if (player.car) exitCar();
  if (player.car) return;
  for (let k = game.cars.length - 1; k >= 0; k--) { const o = game.cars[k]; if (Math.hypot(o.x - p[0], o.y - p[1]) < 40) game.cars.splice(k, 1); }
  const c = makeGarageCar(i, { x: p[0], y: p[1], a });
  player.x = c.x; player.y = c.y; player.z = 0; enterCar(c);
  DEALER.armed = false; DEALER.armT = 2;
};
DEALER.applyMod = k => {
  const it = DEALER.modItems()[k];
  if (!it || !it.can) return;
  save.cash -= it.price; it.apply(); persist(); sfxBuy(); DEALER.render();
};
DEALER.setTab = tab => { DEALER.tab = tab; if (tab === 'mod' && player.car) DEALER.paint = player.car.color; DEALER.render(); };
// keys while the menu is open (from handleEdges): Esc leaves, up and down choose, Enter buys, Tab or Q swaps tabs,
// A and D turn the car
DEALER.keys = has => {
  if (has('Escape') || has('Backspace') || has('KeyP')) { DEALER.close(); return; }
  if (has('Tab') || has('KeyQ')) { DEALER.setTab(DEALER.tab === 'buy' ? 'mod' : 'buy'); return; }
  const d = has('ArrowUp') || has('KeyW') ? -1 : has('ArrowDown') || has('KeyS') ? 1 : 0;
  if (d) {
    if (DEALER.tab === 'buy') { DEALER.sel = clamp(DEALER.sel + d, 0, SHOP_ORDER.length - 1); DEALER.bought = -1; }
    else DEALER.msel = clamp(DEALER.msel + d, 0, DEALER.modItems().length - 1);
    DEALER.render();
    const r = $(DEALER.tab === 'buy' ? 'dcar' + DEALER.sel : 'dmod' + DEALER.msel); if (r) r.scrollIntoView({ block: 'nearest' });
  }
  if (has('Enter')) { if (DEALER.tab === 'buy') DEALER.buy(); else DEALER.applyMod(DEALER.msel); }
  if (keys.KeyA || keys.ArrowLeft) { DEALER.rot -= 0.04; DEALER.spinT = 0; }
  if (keys.KeyD || keys.ArrowRight) { DEALER.rot += 0.04; DEALER.spinT = 0; }
};
// dragging anywhere outside the panel turns the car on its turntable
{
  const ov = () => dealerUI();
  addEventListener('pointerdown', e => { if (game.state !== 'dealer' || e.target !== ov()) return; DEALER.drag = { x: e.clientX, id: e.pointerId }; try { ov().setPointerCapture(e.pointerId); } catch (er) { /* optional */ } });
  addEventListener('pointermove', e => { const D = DEALER.drag; if (!D || D.id !== e.pointerId) return; DEALER.rot += (e.clientX - D.x) * 0.012; D.x = e.clientX; DEALER.spinT = 0; });
  const up = e => { if (DEALER.drag && DEALER.drag.id === e.pointerId) DEALER.drag = null; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

// ---- a plain store, for a DEF without its own model yet: walls with the bay open, a glass shop window, the neon
// name over it and on a pylon by the road; inside, a floor, ceiling lights, the turntable and a lift in the bay ----
DEALER.basicShell = D => K => {
  const w = D.w / 2, d = D.d / 2, H = D.H, B = D.bay, c = D.wall, bx0 = B.x - B.w / 2, bx1 = B.x + B.w / 2;
  K.wall([w, d], [w, -d], 0, H, c); K.wall([w, -d], [-w, -d], 0, H, c); K.wall([-w, -d], [-w, d], 0, H, c);
  // the front: wall either side of the bay, the shop window in the wall to its left, a header over the bay
  const win = [-w + 14, bx0 - 30];
  K.wall([-w, d], [win[0], d], 0, H, c); K.wall([win[1], d], [bx0, d], 0, H, c); K.wall([win[0], d], [win[1], d], 34, H, c);
  K.box(win[0], 0, d - 1, win[1], 34, d + 0.5, [190, 220, 235], 20);
  K.wall([bx0, d], [bx1, d], B.h, H, c); K.wall([bx1, d], [w, d], 0, H, c);
  K.cap(K.rect(w, d), H, D.roof);
  NEON3.text(K, D.neon, { x: (win[0] + win[1]) / 2, y: H - 22, z: d + 1.2, h: 12, col: D.col, board: [28, 24, 30] });
  if (D.pylon) { const [px, pz] = D.pylon; K.box(px - 2, 0, pz - 2, px + 2, 70, pz + 2, [60, 62, 66]); NEON3.text(K, D.neon, { x: px, y: 74, z: pz + 2.5, h: 10, col: D.col, board: [28, 24, 30] }); NEON3.text(K, D.neon, { x: px, y: 74, z: pz - 2.5, h: 10, col: D.col, face: 'back' }); }
};
DEALER.basicInside = D => K => {
  const w = D.w / 2 - 1, d = D.d / 2 - 1, H = D.H - 6, B = D.bay, T0 = D.turn;
  K.box(-w, -0.5, -d, w, 0.3, d, [178, 176, 172]);
  // the inside of the outside walls and the ceiling, facing in
  K.wall([w, -d], [w, d], 0, H, [226, 222, 214]); K.wall([-w, -d], [w, -d], 0, H, [226, 222, 214]); K.wall([-w, d], [-w, -d], 0, H, [226, 222, 214]);
  K.wall([w, d], [B.x + B.w / 2, d], 0, H, [226, 222, 214]); K.wall([B.x - B.w / 2, d], [-w, d], 34, H, [226, 222, 214]);
  K.cap(K.rect(w, d), H, [200, 198, 194], false);
  for (let x = -w + 20; x < w - 10; x += 40) for (let z = -d + 20; z < d - 10; z += 40) K.box(x - 8, H - 0.6, z - 3, x + 8, H, z + 3, [255, 250, 236], 16);
  // the turntable and the partition between the showroom and the bay
  K.cyl(T0.x, 0, T0.z, T0.r, T0.y || 1.5, [70, 72, 78], 28);
  const px = B.x - B.w / 2 - 4; K.box(px - 1.5, 0, -d, px + 1.5, H, d - 10, [214, 210, 202]);
  // a two-post lift in the bay
  for (const sd of [-1, 1]) K.box(B.x + sd * (B.w / 2 - 6) - 2, 0, d - B.d + 20, B.x + sd * (B.w / 2 - 6) + 2, 36, d - B.d + 26, [220, 60, 40]);
};
