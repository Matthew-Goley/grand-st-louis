// ---------- Story, Mission 1: "Load Bearing" ----------
// Teaches the core loop (strip bricks, haul, get paid), brings in Renny, Junior, Miss Ophelia, Cal and Chief Pruett,
// and ends on the hook that starts the story. Its beats, in order (M1.go steps):
//   1 cold open   2:00 AM in a gutted two-story on the north side, crowbar in hand, no cutscene first ('pull').
//                 Prying is a rhythm: Space pulls, and a pull in the green is steady; rush it and the brick cracks
//                 (worth less) and the wall takes the strain; strain it too far and a section caves in, and the
//                 bricks still in it are lost. Junior, Renny's nephew and lookout, talks over the radio.
//   2 Miss Ophelia  the first stack carried out to the flatbed turns her porch light on across the street ('oph'):
//                 a shotgun across her lap, a foil-covered plate beside her. She asks about his grandmother and
//                 hands him the plate anyway. Then two more stacks ('pull' again) and Junior climbs in ('load').
//   3 the haul    to Cal's yard on the Illinois side ('haul'): the load makes the truck slow and heavy, and a
//                 corner taken too hard throws bricks off the back, each one gone from the pay. The radio plays an
//                 ad for Project Keel and a caller still mad about the football team.
//   4 Pembrook    the way cuts through a tiny county town ('pullover', 'stop', 'choice'): Chief Pruett pulls you
//                 over for a suspected taillight. Comply: a ticket that keeps getting longer ('ticket'), out of the
//                 pay. Run: one star and a chase ('run') that ends at the town line, which he may not cross.
//   5 Cal's yard  cash counted on the hood, Houston "pays extra for a little history", tomorrow's list ('cal').
//                 Renny reads it anyway: one address is two doors from Miss Ophelia, and it is not empty.
//   6 the hook    driving home ('home') an orange glow over the north side ('glow'); the house on the list is
//                 already burning, a night early ('fire', 'hook'), Miss Ophelia in the street in her robe staring
//                 at the truck full of empty pallets. Hard cut to black: RED BRICK ('red'), then the summary.
// Checkpoints (save.story.cp): 0 pulling bricks (stacks loaded so far kept), 1 the load on, 2 past Pembrook,
// 3 paid at Cal's. Knocked out, arrested or the truck wrecked: back to the last one (STORY.fail). Nothing here
// moves while the game is paused: every timer runs on the frames the game is played.
const M1_TRUCK = '#6f8291';
const M1 = {
  BRICKS: 8, STACKS: 3, ZONES: 4,   // bricks to a stack, stacks to a load, patches of wall to pull them from
  PAY: [18, 6],                     // Cal pays for a clean brick, a cracked one
  BEAT: 1.05, GREEN: [0.6, 0.86],   // a pull's marker takes BEAT seconds across; GREEN is the steady part of it
  RUSH: 0.24,                       // the strain a rushed pull puts on the wall (it eases off by itself)
  P: null,                          // the places, worked out once (M1.setup)
  S: null,                          // the mission's state while it runs
  mesh: null,                       // its 3D pieces (M1.build3d)
};
// the names the list and the cards use (the house numbers and Kennerly Ave are the story's own)
const M1_ADDR = { street: 'Kennerly Ave', oph: 4419, list: 4423, shell: 4418, home: 'Greer Ave' };

// ---------------------------------------------------------------- the places ----------------------------------------------------------------
// The street: a gutted house (H, a north-city copy drawn instead as the story's own shell, which you can walk into),
// Miss Ophelia's house straight across the street from it (O), the house two doors from hers (L, the list's), the
// kerb in front of H for the truck, Junior's corner, Renny's home a few blocks away, Cal's yard in Illinois, the way
// there and the village of Pembrook on it.
M1.roadOk = e => e.kind !== 'carriage' && e.kind !== 'ramp' && !(e.z && e.z.some(v => Math.abs(v) > 1));
M1.isHouse = b => b.proto && BLD[b.proto] && b.area === 'northcity' && BLD[b.proto].role === 'main' && !/shell|church|storefront|four/.test(b.proto);
// the buildings within r of (x, y), from the lookup grid
M1.near = (x, y, r) => {
  const W = world, out = [], g0x = Math.floor((x - r) / W.GC), g1x = Math.floor((x + r) / W.GC), g0y = Math.floor((y - r) / W.GC), g1y = Math.floor((y + r) / W.GC);
  for (let gy = Math.max(0, g0y); gy <= Math.min(W.GN - 1, g1y); gy++) for (let gx = Math.max(0, g0x); gx <= Math.min(W.GN - 1, g1x); gx++) for (const b of W.bGrid[gy * W.GN + gx]) if (!out.includes(b) && Math.hypot(b.x - x, b.y - y) < r) out.push(b);
  return out;
};
// the way a building faces (toward the nearer street, across its front) and the street there: { f, s, e, es, d }
M1.facing = b => {
  let best = null;
  for (const sg of [1, -1]) {
    const f = [-b.sa * sg, b.ca * sg], px = b.x + f[0] * (b.hd + 26), py = b.y + f[1] * (b.hd + 26);
    const n = nearestEdge(px, py, 90, M1.roadOk);
    if (n && (!best || n.d < best.d)) best = { f, e: n.e, es: n.s, d: n.d };
  }
  if (!best) return null;
  best.s = [-best.f[1], best.f[0]];
  return best;
};
// the kerb in front of a building: the outermost lane on its side, eased toward the kerb; { x, y, a }
M1.kerb = (b, F) => {
  const e = F.e, tmp = [0, 0, 0, 0, 0], fx = b.x + F.f[0] * b.hd, fy = b.y + F.f[1] * b.hd;
  let best = null;
  for (const fwd of [true, false]) {
    lanePoint(e, fwd, Math.max(0, (e.lanes || 1) - 1), clamp(fwd ? F.es : e.len - F.es, 30, Math.max(31, e.len - 30)), tmp);
    const d = Math.hypot(tmp[0] - fx, tmp[1] - fy);
    if (!best || d < best.d) best = { d, x: tmp[0], y: tmp[1], a: Math.atan2(tmp[3], tmp[2]) };
  }
  const k = (e.laneW || 20) * 0.22, n = [Math.sin(best.a) * -1, Math.cos(best.a)], side = Math.sign((fx - best.x) * n[0] + (fy - best.y) * n[1]) || 1;
  return { x: best.x + n[0] * k * side, y: best.y + n[1] * k * side, a: best.a };
};
M1.setup = () => {
  if (M1.P) return true;
  const W = world, B = W.buildings, T0 = [0.73 * WORLD, 0.35 * WORLD];
  // across the street from H: a house facing back at it; and two doors along from that one, on its side
  const across = (H, F) => {
    let O = null, bo = 1e9;
    for (const b of M1.near(H.x, H.y, 340)) {
      if (b === H || !M1.isHouse(b)) continue;
      const vx = b.x - H.x, vy = b.y - H.y, al = vx * F.f[0] + vy * F.f[1], sd = vx * F.s[0] + vy * F.s[1];
      if (al < 110 || al > 300 || Math.abs(sd) > 40) continue;
      const G = M1.facing(b); if (!G || G.f[0] * F.f[0] + G.f[1] * F.f[1] > -0.85) continue;
      if (Math.abs(sd) < bo) { bo = Math.abs(sd); O = { b, F: G }; }
    }
    return O;
  };
  const twoDoors = (O) => {
    const f = O.F.f, s = O.F.s, row = M1.near(O.b.x, O.b.y, 320).filter(b => b !== O.b && M1.isHouse(b)).map(b => {
      const vx = b.x - O.b.x, vy = b.y - O.b.y; return { b, al: vx * f[0] + vy * f[1], sd: vx * s[0] + vy * s[1] };
    }).filter(q => Math.abs(q.al) < 30);
    for (const dir of [1, -1]) {
      const side = row.filter(q => q.sd * dir > 20).sort((p, q) => p.sd * dir - q.sd * dir);
      if (side.length >= 2 && side[0].sd * dir < 130 && (side[1].sd - side[0].sd) * dir < 130) {
        const G = M1.facing(side[1].b);
        if (G && G.f[0] * f[0] + G.f[1] * f[1] > 0.85) return { b: side[1].b, F: G, next: side[0].b };
      }
    }
    return null;
  };
  // try the gutted shells first, then any house; nearest the north side's heart first
  const cands = B.filter(b => b.area === 'northcity' && (b.proto === 'nc_shell' || M1.isHouse(b)) && b.hw <= 40 && b.hd <= 56 && Math.hypot(b.x - T0[0], b.y - T0[1]) < 12000)
    .map(b => ({ b, k: Math.hypot(b.x - T0[0], b.y - T0[1]) + (b.proto === 'nc_shell' ? 0 : 2500) })).sort((p, q) => p.k - q.k);
  let pick = null;
  for (const { b } of cands.slice(0, 900)) {
    const F = M1.facing(b); if (!F || F.d > 90) continue;
    if ((F.e.lanes || 1) > 1 || F.e.speed > 300) continue; // (a quiet side street)
    const O = across(b, F); if (!O) continue;
    const L = twoDoors(O); if (!L) continue;
    pick = { H: b, F, O, L }; break;
  }
  if (!pick) return false;
  const P = M1.P = { H: pick.H, HF: pick.F, O: pick.O.b, OF: pick.O.F, L: pick.L.b, LF: pick.L.F, Lnext: pick.L.next };
  P.kerb = M1.kerb(P.H, P.HF);
  // Junior's corner: the street's nearer junction, on the house's side
  {
    const e = P.HF.e, A = W.nodes[e.a], Bn = W.nodes[e.b], dA = Math.hypot(A.x - P.H.x, A.y - P.H.y), dB = Math.hypot(Bn.x - P.H.x, Bn.y - P.H.y), N = dA < dB ? A : Bn;
    const v = [N.x - P.kerb.x, N.y - P.kerb.y], l = Math.hypot(v[0], v[1]) || 1, k = Math.min(l, 420) - 40;
    // (on the house's side of the street, back from the kerb on the sidewalk)
    P.corner = { x: P.kerb.x + v[0] / l * k - P.HF.f[0] * 24, y: P.kerb.y + v[1] / l * k - P.HF.f[1] * 24 };
  }
  // Renny's home: a house a few blocks off, 1400 to 3000 away
  {
    let best = null;
    for (const b of B) {
      if (!M1.isHouse(b) || b === P.O || b === P.L) continue;
      const d = Math.hypot(b.x - P.H.x, b.y - P.H.y); if (d < 1400 || d > 3000) continue;
      const k = Math.abs(d - 2000); if (best && k >= best.k) continue;
      const F = M1.facing(b); if (!F || F.d > 90 || (F.e.lanes || 1) > 1) continue;
      best = { b, F, k };
    }
    if (!best) return false;
    P.home = best.b; P.homeF = best.F; P.homeKerb = M1.kerb(best.b, best.F);
    const f = best.F.f, s = best.F.s; P.homeDoor = { x: best.b.x + f[0] * (best.b.hd + 22), y: best.b.y + f[1] * (best.b.hd + 22), dir: Math.atan2(s[1], s[0]) };
  }
  // Cal's yard: a street in front of works on the Illinois side, near the riverfront
  {
    const C0 = [0.905 * WORLD, 0.405 * WORLD];
    let best = null;
    for (const b of B) {
      if (!W.illinoisAt(b.x, b.y) || (b.area !== 'industrial' && W.areaAt(b.x, b.y) !== 'industrial')) continue;
      const d = Math.hypot(b.x - C0[0], b.y - C0[1]); if (d > 5000 || (best && d >= best.d)) continue;
      const F = M1.facing(b); if (!F || F.d > 90 || (F.e.lanes || 1) > 1) continue;
      best = { b, F, d };
    }
    if (!best) {
      // (no works: any street in Illinois near the river)
      const n = nearestEdge(C0[0], C0[1], 3000, e => M1.roadOk(e) && W.illinoisAt(e.pts[0][0], e.pts[0][1]) && (e.lanes || 1) === 1);
      if (!n) return false;
      const tmp = edgeSample(n.e, n.s, [0, 0, 0, 0, 0]);
      best = { b: { x: tmp[0] + 60, y: tmp[1], hw: 30, hd: 30, ca: 1, sa: 0 }, F: { e: n.e, es: n.s, f: [-1, 0], s: [0, -1], d: 0 } };
    }
    P.calB = best.b; P.calF = best.F; P.cal = M1.kerb(best.b, best.F);
    const f = best.F.f;
    // the yard's stacks of brick on pallets along the front of the works, Cal's pickup ahead of you, his floodlight
    P.yard = { x: P.cal.x + f[0] * 34, y: P.cal.y + f[1] * 34, a: P.cal.a };
  }
  // the way from the house to the yard by road, and Pembrook on it, about 1700 short of the yard
  const route = M1.path(P.kerb.x, P.kerb.y, P.cal.x, P.cal.y);
  if (!route) return false;
  P.route = route;
  {
    const L = route.cum[route.cum.length - 1];
    let s = Math.max(0, L - 1750), pt = M1.along(route, s);
    for (let k = 0; k < 30 && (pt.hwy || !W.illinoisAt(pt.x, pt.y)); k++) { s = Math.min(L - 900, s + 60); pt = M1.along(route, s); }
    const dy = Math.hypot(pt.x - P.cal.x, pt.y - P.cal.y);
    let R = clamp(dy - 420, 650, 1150);
    // (only Illinois inside it, never the river or the bridge)
    for (let k = 0; k < 30; k++) {
      let wet = false;
      for (let a = 0; a < 24 && !wet; a++) for (const f of [0.5, 1]) { const x = pt.x + Math.cos(a / 24 * TAU) * R * f, y = pt.y + Math.sin(a / 24 * TAU) * R * f; if (!W.illinoisAt(x, y) || tileAt(x, y) === WATER) wet = true; }
      if (!wet) break; R *= 0.9;
    }
    P.town = { x: pt.x, y: pt.y, r: R, s };
    // where the way leaves the village toward the yard (the checkpoint after Pembrook), and where it comes in
    let sOut = s; while (sOut < L && Math.hypot(M1.along(route, sOut).x - pt.x, M1.along(route, sOut).y - pt.y) < R + 60) sOut += 20;
    let sIn = s; while (sIn > 0 && Math.hypot(M1.along(route, sIn).x - pt.x, M1.along(route, sIn).y - pt.y) < R) sIn -= 20;
    const po = M1.along(route, Math.min(L - 10, sOut));
    P.townOut = { x: po.x, y: po.y, a: po.a };
    P.townIn = M1.along(route, Math.max(0, sIn));
    // the village limit signs: where any road crosses its line (up to a dozen)
    P.signs = [];
    for (const e of W.edges) {
      if (!M1.roadOk(e) || P.signs.length >= 12) continue;
      const Q = e.pts;
      if (Math.hypot(Q[0][0] - pt.x, Q[0][1] - pt.y) > R + e.len + 50) continue;
      for (let i = 0; i + 1 < Q.length; i++) {
        const d0 = Math.hypot(Q[i][0] - pt.x, Q[i][1] - pt.y), d1 = Math.hypot(Q[i + 1][0] - pt.x, Q[i + 1][1] - pt.y);
        if ((d0 < R) === (d1 < R)) continue;
        const t = (R - d0) / (d1 - d0), x = lerp(Q[i][0], Q[i + 1][0], t), y = lerp(Q[i][1], Q[i + 1][1], t), a = Math.atan2(Q[i + 1][1] - Q[i][1], Q[i + 1][0] - Q[i][0]);
        const off = (e.median || 0) / 2 + (e.lanes || 1) * (e.laneW || 20) + (e.walk || 10) * 0.6 + 4;
        // (on the right as you come in)
        const inward = d1 < d0 ? 1 : -1, ia = a + (inward > 0 ? 0 : Math.PI);
        P.signs.push({ x: x - Math.sin(ia) * -off, y: y + Math.cos(ia) * -off, a: ia });
      }
    }
  }
  // Miss Ophelia's porch: her chair in front of her door, the light over it; the street in front of the list house
  {
    const O = P.O, f = P.OF.f, s = P.OF.s;
    P.chair = { x: O.x + f[0] * (O.hd + 6) + s[0] * 9, y: O.y + f[1] * (O.hd + 6) + s[1] * 9, a: Math.atan2(f[1], f[0]) };
    P.porch = { x: O.x + f[0] * (O.hd + 1), y: O.y + f[1] * (O.hd + 1), z: 21 };
    P.steps = { x: O.x + f[0] * (O.hd + 16), y: O.y + f[1] * (O.hd + 16) };
    const L = P.L, lf = P.LF.f, mid = [(L.x + lf[0] * (L.hd + 40) + P.kerb.x) / 2, (L.y + lf[1] * (L.hd + 40) + P.kerb.y) / 2];
    P.street = { x: mid[0], y: mid[1] };
    P.fire = { x: L.x, y: L.y, hw: L.hw, hd: L.hd, ca: L.ca, sa: L.sa, H: L.H || 70 };
  }
  M1.makeShell();
  // the story's home: Renny's place (spawn, the truck's kerb), not the apartment or the house in St. Charles
  W.places.spawn = { x: P.homeDoor.x, y: P.homeDoor.y, dir: P.homeDoor.dir };
  W.places.houseSpawn = W.places.spawn;
  W.places.startCar = { x: P.homeKerb.x, y: P.homeKerb.y, a: P.homeKerb.a };
  W.places.houseCar = null;
  W.landmarks.unshift({ x: P.home.x, y: P.home.y, name: "Renny's Place", type: 'home', b: P.home });
  M1.makeCast();
  return true;
};
// the way by road (as the city map's routes: driving time, one-way roads only forward) between two points: its
// points with running lengths { pts: [[x, y, hwy]], cum }, or null
M1.path = (x0, y0, x1, y1) => {
  const W = world, L = NAV.links(), n = W.nodes.length;
  const s0 = nearestEdge(x0, y0, 300, M1.roadOk), s1 = nearestEdge(x1, y1, 300, M1.roadOk);
  if (!s0 || !s1) return null;
  const g = new Float64Array(n).fill(Infinity), pe = new Int32Array(n).fill(-1), pn = new Int32Array(n).fill(-1), done = new Uint8Array(n), H = [];
  const cost = e => e.len / e.speed * (e.kind === 'local' || e.kind === 'rural' ? 1.18 : 1) + 0.35;
  const goal = W.nodes[s1.e.a], h = k => Math.hypot(W.nodes[k].x - goal.x, W.nodes[k].y - goal.y) / 330;
  const push = (k, c) => { if (c < g[k]) { g[k] = c; NAV.hpush(H, c + h(k), k); } };
  push(s0.e.a, 0); push(s0.e.b, 0);
  let end = -1;
  for (let it = 0; it < 200000 && H.length; it++) {
    const k = NAV.hpop(H);
    if (done[k]) continue; done[k] = 1;
    if (k === s1.e.a || k === s1.e.b) { end = k; break; }
    const Lk = L[k];
    for (let j = 0; j < Lk.length; j += 3) {
      const e = W.edges[Lk[j]], to = Lk[j + 1], fwd = Lk[j + 2] === 1;
      if (done[to] || (e.oneway && !fwd)) continue;
      const c = g[k] + cost(e);
      if (c < g[to]) { g[to] = c; pe[to] = Lk[j]; pn[to] = k; NAV.hpush(H, c + h(to), to); }
    }
  }
  if (end < 0) return null;
  const chain = []; let k = end;
  while (pn[k] >= 0) { chain.push([W.edges[pe[k]], pn[k]]); k = pn[k]; }
  chain.reverse();
  const pts = [], tmp = [0, 0, 0, 0, 0];
  for (const [e, from] of chain) {
    const fwd = e.a === from;
    for (let s = 0; s <= e.len; s += 40) { edgeSample(e, fwd ? s : e.len - s, tmp); pts.push([tmp[0], tmp[1], e.kind === 'carriage' || e.kind === 'ramp' ? 1 : 0]); }
  }
  pts.push([x1, y1, 0]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum };
};
// a point s along such a way: { x, y, a, hwy }
M1.along = (R, s) => {
  const c = R.cum, P = R.pts; let i = 0;
  while (i < c.length - 2 && c[i + 1] < s) i++;
  const t = clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1);
  return { x: lerp(P[i][0], P[i + 1][0], t), y: lerp(P[i][1], P[i + 1][1], t), a: Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), hwy: P[i][2] };
};

// ---------------------------------------------------------------- the gutted house ----------------------------------------------------------------
// The city's copy of the house is hidden and the story's own shell drawn in its place (OWN, 08dc_own.js): a brick
// front with its door torn out and its windows boarded or empty, side walls stepping down where the back has fallen
// in, a stub of back wall, no floors and no roof, rubble, fallen joists and a young tree inside. It is hollow: its
// walls collide where they stand (world.walls), so you walk in at the door. The patches of wall you pull bricks
// from are on the inside of its left wall (M1.zoneAt).
M1.makeShell = () => {
  const P = M1.P, H = P.H, W = world;
  H.front = [P.HF.f[0], P.HF.f[1]]; H._fr = null;
  // (the city's copy: hidden, and no longer solid)
  const D = BLD[H.proto];
  if (D && D.gl) for (let i = 0; i < D.gl.n; i++) { const o = i * BLD_N; if (Math.abs(D.gl.data[o] - H.x) < 0.01 && Math.abs(D.gl.data[o + 2] - H.y) < 0.01) { D.gl.data[o] = 1e9; D.gl.data[o + 2] = 1e9; } }
  const idx = W.buildings.indexOf(H);
  for (const cell of W.cB) if (cell) { const j = cell.indexOf(idx); if (j >= 0) cell.splice(j, 1); }
  H.hollow = true; H.roofZ = 1e9; H.cTop = 0;
  const hw = H.hw, hd = H.hd, t = 2.4, zf = hd - 8, zb = -hd + 4;
  M1.SH = { hw, hd, t, zf, zb, door: [-9, 8], left: [[zf - t, 66], [16, 60], [4, 52], [-8, 46], [-20, 34], [-32, 22], [zb, 0]], right: [[zf - t, 64], [20, 56], [6, 58], [-6, 40], [-18, 30], [-30, 16], [zb, 0]] };
  const S = M1.SH;
  // the walls that collide: the front each side of the door, the sides step by step, the low back
  const wall = (x0, z0, x1, z1, h) => { const a = OWN.toMap(H, x0, z0), b = OWN.toMap(H, x1, z1); M1.addWall([a[0], a[1], b[0], b[1], 0, h, t / 2 + 0.4, 'shell']); };
  wall(-hw, zf - t / 2, S.door[0], zf - t / 2, 66); wall(S.door[1], zf - t / 2, hw, zf - t / 2, 66);
  for (const [side, steps] of [[-1, S.left], [1, S.right]]) {
    const x = side * (hw - t / 2);
    for (let k = 0; k + 1 < steps.length; k++) wall(x, steps[k][0], x, steps[k + 1][0], steps[k][1]);
  }
  wall(-hw, zb + t / 2, hw, zb + t / 2, 9);
  // (drawn by its own code, in its own frame)
  const e = OWN.add(H, { shell: K => M1.shellModel(K), near: 1 });
  if (typeof gl !== 'undefined' && gl) ownBuildOne(e);
  H.own = true;
};
M1.addWall = w => {
  const W = world, i = W.walls.length, CG = W.CG, n = W.CGN;
  W.walls.push(w);
  for (let y = Math.max(0, Math.floor((Math.min(w[1], w[3]) - 8) / CG)); y <= Math.min(n - 1, Math.floor((Math.max(w[1], w[3]) + 8) / CG)); y++)
    for (let x = Math.max(0, Math.floor((Math.min(w[0], w[2]) - 8) / CG)); x <= Math.min(n - 1, Math.floor((Math.max(w[0], w[2]) + 8) / CG)); x++) { const k = y * n + x; (W.cW[k] || (W.cW[k] = [])).push(i); }
};
M1.shellModel = K => {
  const S = M1.SH, BN = STL_BN, hw = S.hw, t = S.t, zf = S.zf, zb = S.zb;
  const BR = '#8c4632', BR2 = '#74392a', IN = '#9d7b63', HOLE = '#140f0b', BD = '#8e7a5c', CO = '#a29d92';
  const f = BN.face('f', zf), fb = BN.face('b', zf - t);
  // the front: brick round the torn-out door, a corbelled cornice under a coped parapet
  K.box(-hw, 0, zf - t, S.door[0], 66, zf, BR); K.box(S.door[1], 0, zf - t, hw, 66, zf, BR); K.box(S.door[0], 23, zf - t, S.door[1], 66, zf, BR);
  K.box(-hw - 0.6, 60, zf - t - 0.4, hw + 0.6, 62.5, zf + 1.4, BR2); K.box(-hw - 0.4, 66, zf - t - 0.6, hw + 0.4, 67.4, zf + 0.8, CO);
  for (let x = -hw + 3; x < hw - 2; x += 5) K.box(x, 57.5, zf - 0.2, x + 2.6, 60, zf + 0.8, BR2);
  // the door's opening: dark round its edges, a stone lintel, a broken frame
  K.box(S.door[0] - 1.4, 22.6, zf - 0.2, S.door[1] + 1.4, 25, zf + 0.7, CO);
  K.box(S.door[0], 0, zf - t - 0.1, S.door[0] + 0.8, 23, zf + 0.1, '#3a2c22'); K.box(S.door[1] - 0.8, 0, zf - t - 0.1, S.door[1], 23, zf + 0.1, '#3a2c22');
  // the windows: boarded below, one boarded and two empty above (dark holes through to the sky behind)
  for (const u of [-21, 20]) { BN.pane(K, f, u, 9, 11, 20, 0.3, CO); BN.pane(K, f, u, 9.6, 9.4, 18.6, 0.6, BD); BN.pane(K, fb, -u, 9.6, 9.4, 18.6, 0.3, '#6e5c44'); for (const y of [13, 18.5, 24]) BN.pane(K, f, u, y, 9.8, 0.5, 0.8, '#5a4a36'); }
  [-21, -0.5, 20].forEach((u, k) => {
    BN.pane(K, f, u, 37.4, 11, 0.9, 0.5, CO); BN.pane(K, f, u, 56, 12, 1.8, 0.4, BR2);
    if (k === 0) { BN.pane(K, f, u, 38, 9.4, 18, 0.6, BD); BN.pane(K, fb, -u, 38, 9.4, 18, 0.3, '#6e5c44'); }
    else { BN.pane(K, f, u, 38, 9.4, 18, 0.3, HOLE); BN.pane(K, fb, -u, 38, 9.4, 18, 0.3, HOLE); }
  });
  // the stoop: two concrete steps up to the empty doorway
  K.box(S.door[0] - 2, 0, zf, S.door[1] + 2, 2.2, zf + 4, CO); K.box(S.door[0] - 2, 0, zf + 4, S.door[1] + 2, 1.1, zf + 8, CO);
  // the side walls, stepping down toward the back where the brick has come down, pale plaster still on the inside
  for (const [side, steps] of [[-1, S.left], [1, S.right]]) {
    const x0 = side < 0 ? -hw : hw - t, x1 = x0 + t;
    for (let k = 0; k + 1 < steps.length; k++) {
      const za = steps[k + 1][0], zz = steps[k][0], y = steps[k][1];
      K.box(x0, 0, za, x1, y, zz, BR);
      const fi = BN.face(side < 0 ? 'r' : 'l', side < 0 ? x1 : x0);
      // (plaster in patches above the waist, so the brick shows where you pull)
      if (y > 26) BN.pane(K, fi, (side < 0 ? 1 : -1) * (za + zz) / 2, 16, (zz - za) * 0.86, Math.min(y - 22, 34), 0.15, IN);
    }
    // the joist pockets where the floors were
    for (let z = zf - 8; z > -18; z -= 7) K.box(side < 0 ? x1 - 0.1 : x0 - 0.5, 33, z, side < 0 ? x1 + 0.5 : x0 + 0.1, 35.4, z + 2, HOLE);
  }
  // the stub of the back wall
  K.box(-hw + t, 0, zb, -12, 9, zb + t, BR); K.box(-12, 0, zb, 8, 4.5, zb + t, BR2); K.box(8, 0, zb, hw - t, 7, zb + t, BR);
  // inside: a floor of rubble and weeds, fallen joists, a heap of broken brick, a young tree
  K.cap(K.rect(hw - t, (zf - t - zb - t) / 2, 0, (zf - t + zb + t) / 2), 0.5, '#5c564a');
  K.box(6, 0.5, -30, 22, 3.6, -16, '#6d4a3a'); K.box(10, 3.6, -27, 19, 5.6, -19, '#7a5040'); K.box(-6, 0.5, -36, 8, 2.4, -26, '#665b4e');
  K.strut([hw - t, 33, 12], [4, 0.6, -2], 1.0, '#4a3a2c'); K.strut([hw - t, 28, -10], [10, 0.6, -24], 1.0, '#4a3a2c'); K.strut([-hw + t + 22, 0.6, 26], [12, 0.6, -8], 0.9, '#55432f');
  K.cyl(14, 0.5, -34, 1.1, 20, '#5a4632', 6); K.cone(14, 13, -34, 8, 20, '#4f6a34', 7); K.cone(-4, 0.5, 30, 5, 5, '#5a7036', 6);
};

// ---------------------------------------------------------------- the cast ----------------------------------------------------------------
M1.makeCast = () => {
  const P = M1.P;
  STORY.cast.length = 0;
  // Miss Ophelia: in her seventies, grey hair, a quilted housecoat over her nightgown
  M1.oph = STORY.person({ x: P.chair.x, y: P.chair.y, dir: P.chair.a, skin: '#5b3b29', shirt: '#9c5d7a', pants: '#8a5068', hair: '#c9c4bc', animForce: 'sit', restClip: 'sit', av: { flags: 1, hs: 0.94, girth: 1.12, post: 0.08 } });
  // Junior: nineteen, red hoodie, a cap on backwards, a walkie-talkie
  M1.jun = STORY.person({ x: P.corner.x, y: P.corner.y, dir: 0, skin: '#6b4630', shirt: '#b8262c', pants: '#2b3a55', hair: '#15100c', animForce: 'call', animProp: 2, av: { flags: 1 | 8 | 16, hs: 0.97, girth: 0.9, swag: 0.6 } });
  // Cal: a big man in an olive work coat and a cap
  M1.cal = STORY.person({ x: P.yard.x, y: P.yard.y, dir: 0, skin: '#e0b18f', shirt: '#5f6436', pants: '#3a3833', hair: '#8a7a66', av: { flags: 1 | 8, hs: 1.05, girth: 1.22, idle: 2 } });
  // Chief Pruett: a tan uniform, a campaign of a belly, a cap
  M1.pru = STORY.person({ x: 0, y: 0, dir: 0, skin: '#d9a37f', shirt: '#9b8556', pants: '#4a4030', hair: '#5a4a3a', hide: true, av: { flags: 1 | 8, hs: 1.0, girth: 1.26, idle: 2, swag: 0.7 } });
};
// after the mission (and in free roam): Miss Ophelia back on her porch in the daytime, the others gone
M1.roam = () => {
  if (!M1.P) return;
  if (save.story && save.story.done1) M1.burn();
  if (M1.oph) { Object.assign(M1.oph, { x: M1.P.chair.x, y: M1.P.chair.y, dir: M1.P.chair.a, animForce: 'sit', hide: false }); }
  if (M1.jun) M1.jun.hide = true; if (M1.cal) M1.cal.hide = true; if (M1.pru) M1.pru.hide = true;
  M1.S = null;
};
M1.roamFrame = () => {};
// the house on the list after the fire: its copy charred (soot-black brick, a scorched roof) and dark at night
M1.burn = () => {
  const L = M1.P && M1.P.L, D = L && BLD[L.proto];
  if (!L || L.burnt || !D || !D.gl || typeof bldInstance === 'undefined') return;
  L.burnt = true;
  L.wallRGB = L.wallRGB.map(v => Math.round(v * 0.26)); L.trimRGB = (L.trimRGB || L.wallRGB).map(v => Math.round(v * 0.3)); L.roofRGB = L.roofRGB.map(v => Math.round(v * 0.2));
  for (let i = 0; i < D.gl.n; i++) { const o = i * BLD_N; if (Math.abs(D.gl.data[o] - L.x) < 0.01 && Math.abs(D.gl.data[o + 2] - L.y) < 0.01) { const d = bldInstance(L); d[17] = 0; D.gl.data.set(d, o); } }
};

// ---------------------------------------------------------------- starting and checkpoints ----------------------------------------------------------------
// the truck, placed at s (its kerb, or a checkpoint's place), loaded as the state says
M1.placeTruck = (s) => {
  const S = M1.S;
  if (S.truck && game.cars.includes(S.truck)) game.cars.splice(game.cars.indexOf(S.truck), 1);
  for (let k = game.cars.length - 1; k >= 0; k--) { const o = game.cars[k]; if (o !== player.car && Math.hypot(o.x - s.x, o.y - s.y) < 70) game.cars.splice(k, 1); }
  const c = new Car('flatbed', s.x, s.y, s.a, M1_TRUCK);
  c.story = true; c.parked = true; c.sleep = true;
  game.cars.push(c);
  S.truck = c;
  return c;
};
// puts you in the truck (out of anything else)
M1.board = () => {
  const c = M1.S.truck;
  respawnAt({ x: c.x, y: c.y });
  c.parked = false; c.sleep = false; player.car = c; c.player = true; player.x = c.x; player.y = c.y;
  updatePP();
};
M1.begin = cp => {
  const P = M1.P, sv = save.story || {};
  STORY.end();
  clearPolice();
  M1.S = {
    step: '', t: 0, truck: null, stacks: [], hand: null, carry: false, pry: false, zone: 0, gone: sv.zg || 0,
    met: !!sv.op, porch: sv.op ? 1 : 0, lost: sv.lost || 0, fine: sv.fine || 0, ran: sv.ran || 0, paid: sv.paid || 0,
    fire: 0, empty: false, said: {}, lossT: 0, lastLat: 0, beat: 0, stress: 0, pulls: 0, crack: false, feed: null, junT: 14, rubble: [],
    cl: sv.cl || 0, cr: sv.cr || 0, st: sv.st || 0, pruett: null, choice: 0, ticket: [], tk: 0, pay: null,
  };
  const S = M1.S;
  if (cp <= 1) { S.fine = 0; S.ran = 0; } if (cp <= 0) S.lost = 0;
  // the stacks already on the truck (as many as were loaded, shared out evenly)
  for (let i = 0; i < S.st; i++) { const n = i < S.st - 1 ? Math.round((S.cl + S.cr) / S.st) : 0; S.stacks.push({ clean: 0, cracked: 0, n }); }
  M1.shareOut();
  // the wall's patches: those already pulled (one a stack loaded) and caved in are empty
  S.zones = [];
  for (let z = 0; z < M1.ZONES; z++) S.zones.push({ left: (z < S.st || (S.gone >> z) & 1) ? 0 : M1.BRICKS, caved: (S.gone >> z) & 1, got: [] });
  S.zone = S.zones.findIndex(z => z.left > 0);
  // (the street round the house cleared of cars and people)
  for (let k = game.cars.length - 1; k >= 0; k--) { const o = game.cars[k]; if (!o.player && !o.story && Math.hypot(o.x - P.H.x, o.y - P.H.y) < 900) game.cars.splice(k, 1); }
  for (let k = game.peds.length - 1; k >= 0; k--) { const o = game.peds[k]; if (Math.hypot(o.x - P.H.x, o.y - P.H.y) < 500) game.peds.splice(k, 1); }
  player.tool = cp <= 0 ? 'bar' : null;
  M1.placeTruck(P.kerb);
  M1.oph.hide = false; Object.assign(M1.oph, { x: P.chair.x, y: P.chair.y, dir: P.chair.a, animForce: 'sit', animLook: null });
  M1.jun.hide = false; Object.assign(M1.jun, { x: P.corner.x, y: P.corner.y, animForce: 'call', animProp: 2 });
  M1.jun.dir = Math.atan2(P.kerb.y - P.corner.y, P.kerb.x - P.corner.x);
  M1.cal.hide = false; Object.assign(M1.cal, { x: P.yard.x, y: P.yard.y, dir: P.yard.a + Math.PI, animForce: 'idle' });
  M1.pru.hide = true;
  M1.yardCar();
  player.weapon = 0; player.carry = false; player.load = 0;
  if (cp <= 0) {
    STORY.clock = 2.02 + S.st * 0.12;
    const z = M1.zoneStand(Math.max(0, S.zone));
    respawnAt(z); player.dir = z.dir; player.z = 0;
    if (S.st === 0) { STORY.where('THE VILLE', 'North St. Louis. ' + STORY.time(STORY.clock)); toastOnce('W A S D walk, Shift runs, drag the mouse to look. E uses things. Esc pauses', 7); }
    M1.go('pull');
  } else if (cp === 1) {
    STORY.clock = 2.45; S.st = M1.STACKS; S.met = true; S.porch = 1;
    M1.jun.hide = true; M1.board(); M1.go('haul');
  } else if (cp === 2) {
    STORY.clock = 2.95; S.st = M1.STACKS; S.met = true; S.porch = 1; M1.jun.hide = true;
    M1.placeTruck(P.townOut); M1.board(); M1.go('drive2');
  } else {
    STORY.clock = 3.4; S.st = M1.STACKS; S.met = true; S.porch = 1; S.empty = true; M1.jun.hide = true;
    const y = P.cal; M1.placeTruck({ x: y.x - Math.cos(y.a) * 10, y: y.y - Math.sin(y.a) * 10, a: y.a }); M1.board(); M1.go('home');
  }
  game.clock = STORY.clock;
  cam3.yaw = player.car ? player.car.a : player.dir; cam3.orbit = 0; cam3.trans = 0; // (a checkpoint cuts straight to you)
  updatePP(); game.district.name = districtAt(PP.x, PP.y); game.district.t = 0; // (the story's own name card instead)
};
// the clean and cracked bricks on the truck, shared out over its stacks (S.cl, S.cr, less what fell off: S.lost)
M1.shareOut = () => {
  const S = M1.S, n = S.stacks.length;
  if (!n) return;
  let cl = S.cl, cr = S.cr, lost = S.lost;
  const drop = Math.min(lost, cr); cr -= drop; lost -= drop; cl = Math.max(0, cl - lost);
  const tot = cl + cr;
  S.stacks.forEach((s, i) => { s.n = Math.floor(tot / n) + (i < tot % n ? 1 : 0); });
};
M1.onTruck = () => { const S = M1.S; return Math.max(0, S.cl + S.cr - S.lost); };
M1.save = cp => {
  const S = M1.S;
  STORY.save(cp, { st: S.stacks.length, cl: S.cl, cr: S.cr, op: S.met ? 1 : 0, zg: S.gone, lost: S.lost, fine: S.fine, ran: S.ran, paid: S.paid });
};
// steps: M1.go(name) starts one; M1.frame runs the one going
M1.go = step => { const S = M1.S; S.step = step; S.t = 0; S.k = 0; const f = M1.enter[step]; if (f) f(S); };

// ---------------------------------------------------------------- pulling bricks ----------------------------------------------------------------
// patch z of the wall: its middle in the house's frame, where to stand to pull it (and the way to face)
M1.zoneLocal = z => { const S = M1.SH; return { x: -S.hw + S.t, z: 20 - z * 16, y: 8.6 }; };
M1.zoneStand = z => { const Z = M1.zoneLocal(z), p = OWN.toMap(M1.P.H, Z.x + 8, Z.z); return { x: p[0], y: p[1], dir: OWN.heading(M1.P.H, Math.PI) }; };
M1.zoneAt = z => { const Z = M1.zoneLocal(z), p = OWN.toMap(M1.P.H, Z.x, Z.z); return { x: p[0], y: p[1], z: 10 }; };
// is a point inside the house's walls?
M1.inside = (x, y) => { const S = M1.SH, l = OWN.toLocal(M1.P.H, x, y); return Math.abs(l[0]) < S.hw && l[1] < S.zf && l[1] > S.zb; };
// where you load a stack: just behind the truck's tail
M1.tail = () => { const c = M1.S.truck; return { x: c.x - Math.cos(c.a) * (c.len / 2 + 9), y: c.y - Math.sin(c.a) * (c.len / 2 + 9) }; };
M1.enter = {};
M1.enter.pull = S => {
  M1.objPull();
  if (S.stacks.length === 0 && !S.said.open) {
    S.said.open = 1;
    STORY.say('junior', 'Unc. Unc. You on? Radio check. Radio check.', { radio: true });
    STORY.say('renny', "I'm on. Quit saying radio check.", { radio: true });
    STORY.say('junior', "Street's dead. Pull 'em slow, Unc. Cal don't pay for cracked ones.", { radio: true });
  }
  if (S.stacks.length === 1 && S.met && !S.said.fed) { S.said.fed = 1; STORY.say('junior', 'Did she just feed you? She pointed that thing at me last week.', { radio: true }); }
};
M1.objPull = () => {
  const S = M1.S, n = S.stacks.length + 1;
  if (S.carry) STORY.obj = { text: 'Carry the stack out to the truck', sub: 'Through the front door. E at the back of the truck loads it' };
  else STORY.obj = { text: 'Pull bricks off the wall (stack ' + n + ' of ' + M1.STACKS + ')', sub: S.pry ? 'Space pulls: wait for the green. Rush it and the brick cracks' : 'Stand at the marked patch of wall and press E' };
};
// the rhythm: the marker runs across in M1.BEAT seconds; Space in the green is a steady pull, before it a rushed
// one (the brick cracks, the wall strains), after it nothing (the marker starts again). Three pulls pop a brick.
M1.pryFrame = dt => {
  const S = M1.S, Z = S.zones[S.zone];
  S.beat += dt / M1.BEAT;
  if (S.beat > 1.12) { S.beat = 0; }
  S.stress = Math.max(0, S.stress - dt * 0.055);
  if (S.feed) { S.feed.t += dt; if (S.feed.t > 0.9) S.feed = null; }
  if (S.pullK > 0) S.pullK = Math.max(0, S.pullK - dt * 3.2);
  player.animForce = 'pry'; player.animK = S.pullK || 0; player.animProp = 1; player.animDroop = 0.05;
  if (!Z || Z.left <= 0) M1.stopPry();
};
M1.pull = () => {
  const S = M1.S, Z = S.zones[S.zone];
  if (!Z || Z.left <= 0) return;
  const b = S.beat, G = M1.GREEN, at = M1.zoneAt(S.zone);
  if (b > G[1]) { S.feed = { text: 'Too late', col: '#cbbfe2', t: 0 }; S.beat = 0; return; }
  const rushed = b < G[0];
  S.pulls++; S.pullK = 1; S.beat = 0;
  if (rushed) { S.crack = true; S.stress += M1.RUSH * (1 + 0.4 * (S.pulls > 1 ? 1 : 0)); S.feed = { text: 'Rushed! It cracked', col: '#ff6f61', t: 0 }; sfxCrash(0.25, at.x, at.y); }
  else { S.stress = Math.max(0, S.stress - 0.04); S.feed = { text: 'Steady', col: '#7ee08a', t: 0 }; sfxThud(0.18, at.x, at.y); }
  // a little grit off the wall with every pull
  for (let k = 0; k < 3; k++) addPart('debris', at.x + rr(-4, 4), at.y + rr(-4, 4), rr(-20, 20), rr(-20, 20), rr(0.4, 0.8), rr(0.6, 1.2), '#8a6a52', false, 0, 2);
  if (S.stress >= 1) { M1.caveIn(); return; }
  if (S.pulls >= 3) {
    // the brick pops out: clean or cracked, onto the stack at your feet
    const h = S.hand || (S.hand = { clean: 0, cracked: 0 });
    if (S.crack) h.cracked++; else h.clean++;
    Z.got.push(S.crack ? 1 : 0); Z.left--; S.pulls = 0; S.crack = false;
    sfxThud(0.5, at.x, at.y);
    addPart('debris', at.x, at.y, rr(-30, 30), rr(-30, 30), 0.8, 2.2, '#9b4a33', false, 0, 2);
    STORY.pop(at.x, at.y, 22, h.clean + h.cracked + ' of ' + M1.BRICKS, '#ffe9a8');
    if (Z.left <= 0) M1.stackDone();
  }
};
// too much strain: a section of wall comes down; the bricks still in this patch are lost, and you are knocked back
M1.caveIn = () => {
  const S = M1.S, Z = S.zones[S.zone], at = M1.zoneAt(S.zone);
  Z.caved = 1; Z.left = 0; S.gone |= 1 << S.zone; S.stress = 0; S.pulls = 0; S.crack = false;
  S.rubble.push(S.zone);
  for (let k = 0; k < 40; k++) addPart('debris', at.x + rr(-10, 10), at.y + rr(-10, 10), rr(-70, 70), rr(-70, 70), rr(0.6, 1.4), rr(1.2, 3.2), pick(['#9b4a33', '#7a3a28', '#a88a70']), false, 0, 1.2);
  for (let k = 0; k < 14; k++) fxAdd(2, at.x + rr(-14, 14), at.y + rr(-14, 14), rr(4, 30), rr(-20, 20), rr(-20, 20), rr(5, 20), rr(10, 18), rr(14, 26), rr(1.8, 3), 0, 0.5, 0.8, 4);
  sfxCrash(0.9, at.x, at.y); addShake(9);
  M1.stopPry(); player.down = 1.1; hurtPlayer(12); player.vx = Math.cos(player.dir) * -60; player.vy = Math.sin(player.dir) * -60;
  bigBanner('The wall caved in', 'You rushed it. The bricks in that patch are rubble now', '#ff6f61', 3.2);
  STORY.hush();
  STORY.say('junior', 'Unc? UNC. What was that?', { radio: true });
  STORY.say('renny', 'Wall came down.', { radio: true });
  STORY.say('junior', 'You rushed it. I could hear you rushing it.', { radio: true });
  if (S.hand && S.hand.clean + S.hand.cracked > 0) M1.stackDone(true);
  else { S.zone = S.zones.findIndex(z => z.left > 0); if (S.zone < 0) M1.wallSpent(); M1.objPull(); }
};
// the stack in your hands is done: carry it out
M1.stackDone = caved => {
  const S = M1.S;
  M1.stopPry();
  S.carry = true; player.carry = true; player.load = 1;
  S.zone = S.zones.findIndex(z => z.left > 0);
  M1.objPull();
  if (!caved) sfxJob();
};
M1.wallSpent = () => { STORY.say('renny', "That's all this wall's giving tonight.", { radio: true }); };
M1.startPry = () => {
  const S = M1.S;
  player.tool = 'bar';
  S.pry = true; S.beat = 0; S.pulls = 0; S.crack = false; S.feed = null;
  const st = M1.zoneStand(S.zone); player.x = st.x; player.y = st.y; player.dir = st.dir; player.vx = player.vy = 0;
  M1.objPull();
};
M1.stopPry = () => { const S = M1.S; S.pry = false; player.animForce = null; player.animK = 0; player.animProp = 0; player.animDroop = undefined; M1.objPull(); };
// loading the stack at the truck's tail
M1.load = () => {
  const S = M1.S, h = S.hand || { clean: 0, cracked: 0 };
  S.stacks.push({ n: h.clean + h.cracked }); S.cl += h.clean; S.cr += h.cracked; S.hand = null;
  S.carry = false; player.carry = false; player.load = 0;
  sfxThud(0.6, S.truck.x, S.truck.y);
  STORY.pop(S.truck.x, S.truck.y, 30, 'Stack ' + S.stacks.length + ' loaded', '#7ee08a');
  M1.save(0);
  if (S.stacks.length === 1 && !S.met) { M1.go('oph'); return; }
  if (S.stacks.length >= M1.STACKS || S.zone < 0) { M1.go('load'); return; }
  M1.objPull();
};
// Junior's chatter while you work: one line now and then when nobody else is talking
const M1_JUNIOR = [
  ['junior', 'Street is dead. Just a cat. Big cat, though.'],
  ['junior', "If a car comes I'll whistle. I can't whistle. I'll say whistle."],
  ['junior', 'My mama thinks I am at a lock-in at church.', 'renny', 'You are at a lock-in. Lock in.'],
  ['junior', 'Remember Labadie? Whole side came down on you.', 'renny', 'I remember Labadie.'],
  ['junior', "You hear they're tearing down Cote Brilliante for that Project Keel thing? Whole block."],
  ['junior', 'Slow is fast, Unc. Slow is fast. I read that somewhere.'],
];
M1.junFrame = dt => {
  const S = M1.S;
  if (STORY.talking()) return;
  S.junT -= dt;
  if (S.junT > 0) return;
  S.junT = rr(16, 26);
  const k = S.said.jun || 0;
  if (k >= M1_JUNIOR.length) return;
  S.said.jun = k + 1;
  const L = M1_JUNIOR[k];
  for (let i = 0; i < L.length; i += 2) STORY.say(L[i], L[i + 1], { radio: true });
};
M1.frame = dt => {
  const S = M1.S;
  if (!S) return;
  S.t += dt;
  // (a cutscene with the truck in it: it comes to a stop at once, so it stays in the shot)
  if (STORY.cineOn && S.truck && /^(stop|choice|ticket|cal|glow|hook)$/.test(S.step)) { const k = Math.exp(-dt * 5); S.truck.vx *= k; S.truck.vy *= k; S.truck.w *= k; }
  // (two in the morning: few cars and fewer people round the job; the city's usual numbers once you are driving)
  const quiet = S.step === 'pull' || S.step === 'oph' || S.step === 'load' || S.step === 'hook' || S.step === 'fire';
  game.trafficTarget = quiet ? 6 : 22; game.pedTarget = quiet ? 8 : 30;
  const f = M1.step[S.step];
  if (f) f(S, dt);
  M1.lights(dt);
  // the truck: wrecked or drowned and the mission is over
  if (S.truck && S.truck.dead && !game.fade && S.step !== 'red' && S.step !== 'done') STORY.fail(S.truck.drowned ? 'The truck went in the river' : 'The truck is wrecked');
  // Pruett's car, once he is done with you, goes when you are well away and cannot see it
  const pc = S.pruett;
  if (pc && !/^(pullover|stop|choice|ticket|run)$/.test(S.step) && Math.hypot(pc.x - PP.x, pc.y - PP.y) > 900 && !onScreen(pc.x, pc.y, 80)) { const k = game.cars.indexOf(pc); if (k >= 0) game.cars.splice(k, 1); S.pruett = null; }
};
M1.step = {};
M1.step.pull = (S, dt) => {
  const P = M1.P, c = S.truck;
  STORY.marks.length = 0; STORY.prompt = null;
  M1.junFrame(dt);
  if (S.pry) { M1.pryFrame(dt); M1.houseCam(dt, true); return; }
  M1.houseCam(dt, false);
  if (player.car) {
    // (in the truck: back out of it, the bricks are not done)
    STORY.prompt = ['E', 'Get out. The bricks are not loaded yet'];
    return;
  }
  if (S.carry) {
    const t = M1.tail(); STORY.marks.push({ x: t.x, y: t.y, z: 8, label: 'Load here' });
    if (Math.hypot(player.x - t.x, player.y - t.y) < 30) STORY.prompt = ['E', 'Load the stack onto the truck'];
  } else if (S.zone >= 0) {
    const z = M1.zoneAt(S.zone), st = M1.zoneStand(S.zone);
    STORY.marks.push({ x: z.x, y: z.y, z: 6, label: 'Pull here' });
    if (Math.hypot(player.x - st.x, player.y - st.y) < 16) STORY.prompt = ['E', 'Pry bricks'];
  } else if (S.stacks.length) { M1.go('load'); return; }
  // wandered off
  const d = Math.hypot(player.x - P.H.x, player.y - P.H.y);
  if (d > 1800 && !S.said.far) { S.said.far = 1; STORY.say('junior', 'Unc? Where you going? The wall is that way.', { radio: true }); }
  if (d > 3500) STORY.fail('You walked off the job');
  void c;
};
// the camera inside the house: from up over its front, looking down into the roofless shell; pulling bricks, over
// your shoulder at the wall
M1.houseCam = (dt, pry) => {
  const S = M1.S, H = M1.P.H, SH = M1.SH;
  if (STORY.cineOn) return;
  if (!pry && (player.car || !M1.inside(player.x, player.y))) { if (S.camIn) { S.camIn = false; STORY.cam = null; cam3.fixed = null; cam3.yaw = player.dir; STORY.yaw = null; } return; }
  S.camIn = true;
  const l = OWN.toLocal(H, player.x, player.y);
  let e, g;
  if (pry) {
    // (from along the wall, on whichever side has more room inside the house)
    const Z = M1.zoneLocal(Math.max(0, S.zone)), lo = SH.zb + 6, hi = SH.zf - SH.t - 5, sd = hi - Z.z > Z.z - lo ? 1 : -1, ez = clamp(Z.z + sd * 26, lo, hi);
    e = OWN.toMap(H, Z.x + 22, ez); g = OWN.toMap(H, Z.x + 3, Z.z - sd * 2); e = [e[0], e[1], 19]; g = [g[0], g[1], 10];
  }
  else { const a = OWN.toMap(H, l[0] * 0.5, SH.zb - 40), b = OWN.toMap(H, l[0], l[1] + 10); e = [a[0], a[1], 96]; g = [b[0], b[1], 4]; } // (from up over the fallen back, where the walls are low)
  const C = S.camP || (S.camP = { e: e.slice(), g: g.slice() }), k = 1 - Math.exp(-dt * 6);
  for (let i = 0; i < 3; i++) { C.e[i] += (e[i] - C.e[i]) * k; C.g[i] += (g[i] - C.g[i]) * k; }
  cam3.fixed = { eye: [C.e[0], C.e[2], C.e[1]], tgt: [C.g[0], C.g[2], C.g[1]], fov: pry ? 52 : 56, fog: 4200 };
  STORY.yaw = Math.atan2(C.g[1] - C.e[1], C.g[0] - C.e[0]); // (W walks the way this camera looks)
};
M1.keys = has => {
  const S = M1.S;
  if (!S || STORY.cineOn) { if (S && (S.step === 'choice') && STORY.cineOn) M1.choiceKeys(has); if (S && S.step === 'done') M1.doneKeys(has); return false; }
  const E = has('KeyE') || has('KeyF') || has('Enter');
  if (S.step === 'pull') {
    if (S.pry) {
      if (has('Space')) M1.pull();
      if (E || has('KeyQ')) M1.stopPry();
      return true;
    }
    if (E && !player.car) {
      if (S.carry) { const t = M1.tail(); if (Math.hypot(player.x - t.x, player.y - t.y) < 30) { M1.load(); return true; } toast('Take the stack to the back of the truck', 2.5); return true; }
      if (S.zone >= 0) { const st = M1.zoneStand(S.zone); if (Math.hypot(player.x - st.x, player.y - st.y) < 16) { M1.startPry(); return true; } }
    }
    if (S.carry && (has('KeyB') || has('KeyQ') || /^Digit/.test([...pressed].join(' ')))) return true;
  }
  if (S.step === 'choice') return M1.choiceKeys(has);
  if (S.step === 'done') { M1.doneKeys(has); return true; }
  return false;
};
// while pulling the controls do not walk you away from the wall, and Space is the pull, not a jump; carrying, you
// cannot run or shoot
M1.controls = () => {
  const S = M1.S;
  if (!S) return;
  if (S.pry) { ctl.up = ctl.down = ctl.steer = ctl.mx = ctl.my = 0; ctl.hand = false; ctl.fire = false; }
  if (S.carry) { ctl.boost = false; ctl.fire = false; ctl.hand = false; }
};

// ---------------------------------------------------------------- beat 2: Miss Ophelia ----------------------------------------------------------------
M1.enter.oph = S => {
  const P = M1.P;
  STORY.cine(true); STORY.obj = null; STORY.marks.length = 0; STORY.prompt = null;
  S.porch = 1; sfxCheck();
  // over Renny's shoulder at the truck, across the street to her porch
  const c = S.truck, a = Math.atan2(P.chair.y - player.y, P.chair.x - player.x);
  player.dir = a; player.animForce = 'idle';
  // (from down the street: Renny at the truck on one side, her porch on the other)
  const mx = (player.x + P.chair.x) / 2, my = (player.y + P.chair.y) / 2, s = P.HF.s;
  STORY.shot([mx + s[0] * 120, my + s[1] * 120, 26], [mx, my, 9], { eye2: [mx + s[0] * 96, my + s[1] * 96, 22], dur: 6, fov: 46 });
  M1.oph.animLook = [player.x, player.y, 0];
  STORY.hush();
  STORY.say('junior', 'Unc. Porch light. Across the street.', { radio: true });
  STORY.say('renny', 'I see it.', { radio: true });
  STORY.say('ophelia', 'That you, Renny?');
  STORY.say('renny', 'Evening, Miss Ophelia.');
  STORY.say('ophelia', "It's two in the morning. Your grandmother know what you do for a living?");
  STORY.say('renny', 'She knows I work nights.');
  STORY.say('ophelia', 'Mm-hm. Mr. Patterson laid every one of those bricks himself. Nineteen fifty-one.');
  STORY.say('renny', 'Nobody has lived there in twelve years.');
  STORY.say('ophelia', 'Somebody did, though.', { dur: 3.2 });
  STORY.say('ophelia', 'Come here.', { dur: 2.2, then: () => { S.k = 1; S.t = 0; } });
  void c;
};
M1.step.oph = (S, dt) => {
  const P = M1.P;
  // a second shot on her: low from the street, the shotgun across her lap and the plate beside her
  if (S.k === 0 && S.t > 6 && !S.k2) { S.k2 = 1; const a = P.chair.a; STORY.shot(STORY.off(P.chair.x, P.chair.y, a, -34, -14, 13), [P.chair.x, P.chair.y, 9], { eye2: STORY.off(P.chair.x, P.chair.y, a, -28, -11, 12), dur: 14, fov: 40 }); }
  // then a cut: Renny at the foot of her steps, the plate held out
  if (S.k === 1) {
    if (!S.cut) {
      S.cut = 1;
      startFade('', '', () => {
        const a = P.chair.a; player.x = P.steps.x; player.y = P.steps.y; player.dir = a + Math.PI; player.vx = player.vy = 0; updatePP();
        Object.assign(M1.oph, { animForce: 'stand', x: P.chair.x + Math.cos(a) * 4, y: P.chair.y + Math.sin(a) * 4 });
        M1.oph.dir = Math.atan2(player.y - M1.oph.y, player.x - M1.oph.x); M1.oph.animLook = null;
        // (from the side away from her chair and table)
        const s = P.OF.s, cs = Math.sign((P.chair.x - P.O.x) * s[0] + (P.chair.y - P.O.y) * s[1]) || 1, mx = (player.x + M1.oph.x) / 2, my = (player.y + M1.oph.y) / 2;
        STORY.shot([mx - s[0] * cs * 46 + Math.cos(a) * 10, my - s[1] * cs * 46 + Math.sin(a) * 10, 17], [mx, my, 12], { eye2: [mx - s[0] * cs * 38 + Math.cos(a) * 8, my - s[1] * cs * 38 + Math.sin(a) * 8, 16], dur: 12, fov: 46 });
        S.plateHand = 1;
        STORY.say('ophelia', 'Smothered pork chops. You look like you have not eaten since Easter.');
        STORY.say('renny', 'You gonna call somebody?');
        STORY.say('ophelia', "Who'd come?", { dur: 2.6 });
        STORY.say('ophelia', 'Bring my plate back. Washed.', { then: () => { S.k = 2; } });
      }, false, 2.2);
      game.fade.title = '';
    }
  }
  if (S.k === 2 && !S.cut2) {
    S.cut2 = 1;
    startFade('', '', () => {
      S.plateHand = 0; S.plate = 1; S.met = true;
      Object.assign(M1.oph, { x: P.chair.x, y: P.chair.y, dir: P.chair.a, animForce: 'sit' });
      const st = M1.tail(); player.x = st.x; player.y = st.y; player.dir = Math.atan2(P.H.y - st.y, P.H.x - st.x); updatePP();
      STORY.cine(false);
      M1.save(0);
      M1.go('pull');
    }, false, 2.2);
    game.fade.title = '';
  }
};

// ---------------------------------------------------------------- the load on: Junior climbs in ----------------------------------------------------------------
M1.enter.load = S => {
  player.tool = null;
  STORY.obj = { text: 'Get in the truck', sub: 'Junior is coming down from the corner' };
  STORY.say('junior', "That's a load! I'm coming down.", { radio: true });
  S.junIn = false;
  M1.save(0);
};
M1.step.load = (S, dt) => {
  const c = S.truck;
  STORY.marks.length = 0; STORY.prompt = null;
  M1.houseCam(dt, false);
  // Junior walks to the passenger door and climbs in
  if (!S.junIn) {
    const sx = c.x + Math.cos(c.a + Math.PI / 2) * (c.wid / 2 + 6), sy = c.y + Math.sin(c.a + Math.PI / 2) * (c.wid / 2 + 6);
    if (STORY.walk(M1.jun, sx, sy, 70, dt)) { S.junIn = true; M1.jun.hide = true; sfxDoor(); }
  }
  if (!player.car) STORY.marks.push({ x: c.x, y: c.y, z: 26, label: 'Your truck' });
  if (player.car === c && S.junIn) {
    S.st = S.stacks.length;
    M1.save(1);
    M1.go('haul');
  } else if (player.car === c && !S.junIn) STORY.prompt = [null, 'Wait for Junior'];
};
// Junior gets in whenever you are already sitting there
M1.controlsLoad = () => {};

// ---------------------------------------------------------------- beat 3: the haul ----------------------------------------------------------------
// the load: the truck is slow and heavy with it (04_physics.js reads c.load), and a corner taken too hard throws
// bricks off the back. The truck's sideways pull (its speed times its turn) is watched; over LOSS_G for a moment a
// brick goes, flying off the side it was thrown to, and the next one goes sooner if you keep at it. (Full lock at
// about 30 mph, or a highway ramp taken much over that, is enough: tests/story_load.py measured 66 at 20 mph,
// 114 at 29, 162 at 38 and 191 at 47.)
M1.LOSS_G = 110;
M1.loss = dt => {
  const S = M1.S, c = S.truck;
  if (!c || S.empty || M1.onTruck() <= 0) { if (c) c.load = 0; return; }
  c.load = clamp(M1.onTruck() / (M1.BRICKS * M1.STACKS), 0.35, 1);
  const lat = Math.abs(c.u * c.w);
  S.lat = lerp(S.lat || 0, lat, 1 - Math.exp(-dt * 10));
  S.lossT -= dt;
  if (S.lat > M1.LOSS_G && S.lossT <= 0 && c.z < 2) {
    S.lossT = clamp(1.1 - (S.lat - M1.LOSS_G) / 150, 0.4, 1.1);
    S.lost++; M1.shareOut();
    const side = Math.sign(c.w * c.u) || 1, ca = Math.cos(c.a), sa = Math.sin(c.a), x = c.x - ca * 12, y = c.y - sa * 12;
    for (let k = 0; k < 4; k++) addPart('debris', x, y, c.vx * 0.6 + sa * side * rr(60, 120), c.vy * 0.6 - ca * side * rr(60, 120), rr(0.8, 1.3), rr(1.6, 2.6), '#9b4a33', false, 0, 0.6);
    sfxThud(0.35, x, y);
    STORY.pop(c.x, c.y, 30, '-1 brick', '#ff6f61');
    if (!STORY.talking() && Math.random() < 0.6) STORY.say('junior', pick(['Unc! Bricks!', 'There goes the rent.', 'Corners, Unc. Corners!', "That's coming out of your pay. And mine.", 'You are feeding the street our money.']));
    if (M1.onTruck() <= 0) STORY.fail('You lost the whole load');
  }
};
M1.enter.haul = S => {
  const P = M1.P;
  STORY.route(P.cal.x, P.cal.y);
  M1.objHaul();
  STORY.hush();
  STORY.say('renny', "Cal's yard. Across the river.");
  STORY.say('junior', "East side. Cool. I'll navigate.");
  STORY.say('renny', 'The phone navigates.');
  STORY.say('junior', "I'll supervise the phone.");
  S.radioT = 16; S.radio = 0;
  toastOnce('W drives, S brakes and reverses, A and D steer. M opens the map', 6);
  STORY.where('THE HAUL', 'Cal pays by the brick. Lose one off the back and it is gone');
};
M1.objHaul = () => { STORY.obj = { text: "Drive the bricks to Cal's yard in Illinois", sub: 'The load is heavy. Take the corners slow or bricks fly off: ' + M1.onTruck() + ' on the truck' }; };
// the radio on the drive: the ad, then the sports talk
const M1_RADIO = [
  [['radio', 'Project Keel. New jobs. New homes. A new riverfront, right here at home.'], ['radio', 'Project Keel is building the St. Louis you were promised.'], ['radio', 'St. Louis. Comeback Season.', 2.8],
    ['radio', 'Project Keel is a partnership of Keel Development Group and its civic partners. Some neighborhoods may be affected.', 4.6], ['junior', 'Some neighborhoods. That is us.']],
  [['host', "You're on Late Shift Sports. Go ahead, caller."], ['caller', 'Yeah, Dwayne from Spanish Lake. First time, long time.'],
    ['caller', "I'm sorry, I'm still not over the football team. They packed up the whole team and left like we owed them money."],
    ['host', "Dwayne, it's been ten years."], ['caller', "And I'll be mad for ten more! Now there's billboards telling me it's Comeback Season? Comeback from what?"],
    ['host', 'Okay. Okay. Let us go back to the phones.'], ['renny', 'Turn that off.'], ['junior', 'No, I like Dwayne.']],
];
M1.radioFrame = dt => {
  const S = M1.S;
  if (S.radio >= M1_RADIO.length || STORY.talking() || !player.car) return;
  S.radioT -= dt;
  if (S.radioT > 0) return;
  for (const [who, text, dur] of M1_RADIO[S.radio]) STORY.say(who, text, { radio: who !== 'junior' && who !== 'renny', dur });
  S.radio++; S.radioT = 22;
};
// in or out of the truck on the way: get back in, and do not leave it far behind
M1.drive = (S, dt) => {
  const c = S.truck;
  STORY.marks.length = 0; STORY.prompt = null;
  if (player.car !== c) {
    STORY.marks.push({ x: c.x, y: c.y, z: 26, label: 'Your truck' });
    STORY.obj = { text: 'Get back in the truck', sub: 'Junior is waiting. So are the bricks' };
    if (Math.hypot(PP.x - c.x, PP.y - c.y) > 2600) STORY.fail('You left the load behind');
    return false;
  }
  return true;
};
M1.step.haul = (S, dt) => {
  const P = M1.P;
  M1.loss(dt);
  if (!M1.drive(S, dt)) return;
  M1.objHaul();
  M1.radioFrame(dt);
  if (!NAV.on) STORY.route(P.cal.x, P.cal.y);
  // into Pembrook: the chief
  if (Math.hypot(PP.x - P.town.x, PP.y - P.town.y) < P.town.r) { M1.go('pullover'); return; }
  if (Math.hypot(PP.x - P.cal.x, PP.y - P.cal.y) < 300) { S.said.noPru = 1; M1.save(2); M1.go('drive2'); }
};

// ---------------------------------------------------------------- beat 4: Chief Pruett ----------------------------------------------------------------
// his car: the village's one patrol car (a Patrol in Pembrook's tan), driven by a simple follower until you run
M1.pruCar = () => {
  const S = M1.S, c = S.truck, R = M1.P.route, ca = Math.cos(c.a), sa = Math.sin(c.a);
  let x = c.x - ca * 260, y = c.y - sa * 260, a = c.a;
  // (on the way you came, if you came the way the map said)
  let bi = 0, bd = 1e9; for (let i = 0; i < R.pts.length; i++) { const d = Math.hypot(R.pts[i][0] - c.x, R.pts[i][1] - c.y); if (d < bd) { bd = d; bi = i; } }
  if (bd < 120) { const q = M1.along(R, Math.max(0, R.cum[bi] - 300)); x = q.x; y = q.y; a = q.a; }
  else { const n = nearestEdge(x, y, 200, M1.roadOk); if (n) { const t = edgeSample(n.e, n.s, [0, 0, 0, 0, 0]); x = t[0]; y = t[1]; } }
  const p = new Car('police', x, y, a, '#d8cdb0');
  p.story = true; p.siren = true;
  game.cars.push(p);
  S.pruett = p;
  p.ai = { update: dt => M1.follow(p, dt) };
  return p;
};
// drive toward a point a little behind the truck, slowing to stop there
M1.follow = (p, dt) => {
  const c = M1.S.truck, ca = Math.cos(c.a), sa = Math.sin(c.a), gx = c.x - ca * (c.len / 2 + 42), gy = c.y - sa * (c.len / 2 + 42);
  const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy), want = Math.atan2(dy, dx), da = angNorm(want - p.a);
  const fwd = Math.cos(da) > 0;
  p.inSteer = clamp(da * 2.2, -1, 1) * (fwd ? 1 : -1);
  const vt = clamp(d * 1.6, 0, 380) * (fwd ? 1 : 0.3);
  if (d < 10 || !fwd && d < 40) { p.inThr = 0; p.inRev = 0; p.inBrake = 1; p.inSteer = 0; return; }
  if (p.u < vt - 10) { p.inThr = 1; p.inBrake = 0; p.inRev = 0; } else if (p.u > vt + 20) { p.inThr = 0; p.inBrake = 0.8; } else { p.inThr = 0.2; p.inBrake = 0; }
};
M1.enter.pullover = S => {
  const P = M1.P;
  STORY.where('PEMBROOK VILLAGE', 'Pop. 412. Chief of Police: G. Pruett');
  STORY.hush();
  STORY.say('junior', "Pembrook. Unc, go slow. This is Pruett's town.");
  STORY.holdPolice = true;
  S.k = 0;
  void P;
};
M1.step.pullover = (S, dt) => {
  const c = S.truck;
  M1.loss(dt);
  if (!M1.drive(S, dt)) return;
  if (S.k === 0 && S.t > 2.5) {
    S.k = 1; M1.pruCar(); sfxWhoop();
    STORY.obj = { text: 'Pull over', sub: 'Chief Pruett has his lights on. Stop the truck' };
    STORY.say('junior', "Unc. Unc, that's Pruett.");
    STORY.say('renny', 'I know who it is.');
    STORY.say('junior', 'Three streets and a chief. He pays for his boat with people like us.');
  }
  if (S.k === 1) {
    STORY.marks.length = 0;
    const near = Math.hypot(S.pruett.x - c.x, S.pruett.y - c.y) < c.len / 2 + 110;
    S.stopT = c.speed < 14 && near ? (S.stopT || 0) + dt : 0;
    S.waitT = c.speed < 14 && !near ? (S.waitT || 0) + dt : 0;
    if (S.waitT > 0) STORY.prompt = [null, 'Wait for him to pull up behind you'];
    // (held up somewhere: after a few seconds he is there all the same, a little way back along your road)
    if (S.waitT > 6) { const p = S.pruett, ca = Math.cos(c.a), sa = Math.sin(c.a); p.x = c.x - ca * (c.len / 2 + 46); p.y = c.y - sa * (c.len / 2 + 46); p.a = c.a; p.vx = p.vy = 0; S.waitT = 0; }
    if (Math.hypot(PP.x - M1.P.town.x, PP.y - M1.P.town.y) > M1.P.town.r + 25) { M1.go('run'); return; }
    if (S.stopT > 0.8) { M1.go('stop'); return; }
    // ignore him long enough and you are running
    S.ign = (S.ign || 0) + dt;
    if (S.ign > 26 && c.speed > 120) { M1.go('run'); return; }
    if (S.ign > 9 && !S.said.ign) { S.said.ign = 1; STORY.say('junior', 'Unc, he wants you to stop. Stop or go, pick one!'); }
  }
};
M1.enter.stop = S => {
  const c = S.truck, p = S.pruett, pr = M1.pru;
  p.ai = { update: () => { p.inThr = 0; p.inBrake = 1; p.inSteer = 0; } };
  // he gets out and walks up to your window
  const lx = Math.sin(p.a), ly = -Math.cos(p.a);
  Object.assign(pr, { hide: false, x: p.x + lx * (p.wid / 2 + 8), y: p.y + ly * (p.wid / 2 + 8), dir: p.a, z: 0 });
  sfxDoor();
  STORY.cine(true);
  const a = c.a;
  STORY.shot(STORY.off(c.x, c.y, a, -34, -40, 22), [c.x - Math.cos(a) * 30, c.y - Math.sin(a) * 30, 10], { eye2: STORY.off(c.x, c.y, a, -28, -34, 20), dur: 7, fov: 46 });
  STORY.obj = null;
  S.k = 0;
};
M1.step.stop = (S, dt) => {
  const c = S.truck, pr = M1.pru, a = c.a, wx = c.x + Math.cos(a) * 16 + Math.sin(a) * (c.wid / 2 + 8), wy = c.y + Math.sin(a) * 16 - Math.cos(a) * (c.wid / 2 + 8);
  c.inThr = 0; c.inBrake = 1;
  if (S.k === 0 && STORY.walk(pr, wx, wy, 34, dt)) {
    S.k = 1; pr.dir = a + Math.PI / 2; pr.animForce = 'idle'; pr.animLook = [c.x, c.y, -0.15];
    // (from out in front, by the driver's side: him at the window, the cab beside him)
    STORY.shot(STORY.off(c.x, c.y, a, -62, -44, 20), [wx - Math.sin(a) * -6, wy + Math.cos(a) * -6, 14], { eye2: STORY.off(c.x, c.y, a, -54, -40, 19), dur: 22, fov: 40 });
    STORY.say('pruett', 'Evening. Chief Pruett, Pembrook Police Department. Whole department, in fact.');
    STORY.say('pruett', 'You know why I stopped you?');
    STORY.say('renny', 'No, sir.');
    STORY.say('pruett', 'Suspected taillight.', { dur: 2.6 });
    STORY.say('renny', 'Suspected?');
    STORY.say('pruett', 'I suspect it is out.');
    STORY.say('junior', "It's not out.", { dur: 2 });
    STORY.say('pruett', 'Now. We can settle this right here, or we can make an evening of it.', { then: () => M1.go('choice') });
  }
};
// the choice: 1 comply (take the ticket), 2 run (floor it); left and right and Enter work too
M1.enter.choice = S => { S.choice = 0; S.k = 0; };
M1.step.choice = () => {};
M1.choiceKeys = has => {
  const S = M1.S;
  if (has('ArrowLeft') || has('KeyA')) S.choice = 0;
  if (has('ArrowRight') || has('KeyD')) S.choice = 1;
  let pickC = -1;
  if (has('Digit1') || has('Numpad1')) pickC = 0;
  if (has('Digit2') || has('Numpad2')) pickC = 1;
  if (has('Enter') || has('KeyE') || has('Space')) pickC = S.choice;
  if (pickC === 0) M1.go('ticket');
  if (pickC === 1) M1.go('run');
  return true;
};
// Comply: the ticket, a line at a time, each one worse
const M1_TICKET = [['Suspected taillight', 75], ['Hauling without a smile', 35], ['Excessive bricks', 30], ['Loitering, while moving', 20], ['Village improvement fee', 20], ["Use of the chief's pen", 5], ['Pen processing fee', 5]];
M1.enter.ticket = S => {
  S.ticket = []; S.tk = 0; S.k = 0;
  STORY.say('pruett', "Smart man. Let's see here.");
};
M1.step.ticket = (S, dt) => {
  S.tk += dt;
  const n = Math.min(M1_TICKET.length, Math.floor(Math.max(0, S.tk - 1.2) / 1.25));
  while (S.ticket.length < n) { S.ticket.push(M1_TICKET[S.ticket.length]); sfxCheck(); }
  if (S.ticket.length === 3 && !S.said.t3) { S.said.t3 = 1; STORY.say('renny', 'Excessive bricks is not a crime.'); STORY.say('pruett', 'Not in St. Louis.'); }
  if (S.ticket.length === 6 && !S.said.t6) { S.said.t6 = 1; STORY.say('junior', 'Is that a pen fee?'); STORY.say('pruett', "Pen don't buy itself."); }
  if (S.ticket.length >= M1_TICKET.length && !S.said.t7) {
    S.said.t7 = 1;
    S.fine = M1_TICKET.reduce((a, b) => a + b[1], 0);
    STORY.say('pruett', 'Pembrook takes cash. Pay it when you get paid. Drive safe now. Drive somewhere else.', { then: () => { S.k = 1; } });
  }
  if (S.k === 1) {
    S.k = 2;
    STORY.cine(false);
    M1.pruLeave();
    bigBanner('Ticket: ' + money(S.fine), 'Comply and the police fine you. It comes out of your pay at Cal\'s', '#e9c46a', 4.5);
    M1.save(2);
    M1.go('drive2');
  }
};
// he walks back and drives off the other way
M1.pruLeave = () => {
  const S = M1.S, p = S.pruett, pr = M1.pru;
  pr.hide = true; p.siren = false;
  p.ai = { update: () => { p.inThr = 0; p.inBrake = 1; p.inSteer = 0; } };
};
// Run: one star, and a chase that ends at the village line
M1.enter.run = S => {
  const p = S.pruett;
  STORY.cine(false);
  M1.pru.hide = true;
  STORY.say('renny', 'Hold on, Junior.');
  STORY.say('junior', 'Unc, no, no, no, no...');
  game.heat = Math.max(game.heat, 1.35); game.lastSeen = game.time; game.seen = true;
  p.siren = true; p.ai = new PoliceAI(p);
  STORY.holdPolice = true;
  S.ran = 1;
  STORY.obj = { text: 'Get out of Pembrook', sub: 'Cross the village line. Pruett cannot follow you past it' };
};
M1.step.run = (S, dt) => {
  const P = M1.P;
  M1.loss(dt);
  if (!M1.drive(S, dt)) return;
  STORY.obj = { text: 'Get out of Pembrook', sub: 'Cross the village line. Pruett cannot follow you past it' };
  game.lastSeen = game.time;
  if (Math.hypot(PP.x - P.town.x, PP.y - P.town.y) > P.town.r + 25) {
    // over the line: he has to stop there
    const p = S.pruett;
    p.ai = { update: () => { p.inThr = 0; p.inBrake = 1; p.inSteer = 0; } };
    clearPolice(); STORY.holdPolice = false; // (his car is no longer a chasing one, so it stays: he sits at the line)
    p.siren = false;
    bigBanner('Out of his jurisdiction', 'Every town has its own police and its own line. Cross it and a small-town cop has to stop', '#7fd8ff', 5.5);
    STORY.hush();
    STORY.say('pruett', "That's the line! You come back through Pembrook, I'll be right here!", { radio: true });
    STORY.say('junior', 'He wrote down the wrong plate. I watched him do it.');
    STORY.say('renny', 'Good.');
    M1.save(2);
    M1.go('drive2');
  }
};
// arrested by Pruett while running: the long ticket, and on your way (the mission goes on)
M1.arrested = () => {
  const S = M1.S;
  if (!S || S.step !== 'run' || game.fade) return false;
  startFade('Busted in Pembrook', 'Chief Pruett writes the long ticket. $380, out of your pay.', () => {
    S.fine = 380; S.ran = 1; clearPolice(); STORY.holdPolice = false;
    if (S.pruett) { const k = game.cars.indexOf(S.pruett); if (k >= 0) game.cars.splice(k, 1); S.pruett = null; }
    M1.placeTruck(M1.P.townOut); M1.board(); M1.save(2); M1.go('drive2');
  }, true);
  return true;
};
M1.enter.drive2 = S => {
  const P = M1.P;
  STORY.route(P.cal.x, P.cal.y);
  STORY.obj = { text: "Drive to Cal's yard", sub: M1.onTruck() + ' bricks on the truck' };
  if (S.said.noPru && !S.said.np2) { S.said.np2 = 1; STORY.say('junior', 'Huh. No Pruett tonight. Somebody else must be paying for the boat.'); }
};
M1.step.drive2 = (S, dt) => {
  const P = M1.P;
  M1.loss(dt);
  if (!M1.drive(S, dt)) return;
  STORY.obj = { text: "Drive to Cal's yard", sub: M1.onTruck() + ' bricks on the truck' };
  M1.radioFrame(dt);
  if (!NAV.on) STORY.route(P.cal.x, P.cal.y);
  const c = S.truck, d = Math.hypot(c.x - P.cal.x, c.y - P.cal.y);
  if (d < 220) STORY.marks.push({ x: P.cal.x, y: P.cal.y, z: 4, label: "Cal's yard" });
  if (d < 60 && c.speed < 30) M1.go('cal');
  else if (d < 60) STORY.prompt = [null, 'Stop in the yard'];
};

// ---------------------------------------------------------------- beat 5: Cal's yard ----------------------------------------------------------------
// Cal's pickup at the kerb ahead, his yard's stacks beside the street
M1.yardCar = () => {
  const S = M1.S, P = M1.P, y = P.cal, x = y.x + Math.cos(y.a) * 80, yy = y.y + Math.sin(y.a) * 80;
  if (S.calCar && game.cars.includes(S.calCar)) return;
  const c = new Car('pickup', x, yy, y.a, '#3d4a3c'); c.story = true; c.parked = true; c.sleep = true; game.cars.push(c); S.calCar = c;
};
M1.enter.cal = S => {
  const P = M1.P, c = S.truck, cc = S.calCar;
  STORY.unroute();
  STORY.cine(true); STORY.obj = null; STORY.marks.length = 0;
  c.inThr = 0; c.inBrake = 1;
  // Cal comes round to the hood of his pickup
  const hood = { x: cc.x - Math.cos(cc.a) * 6 + Math.sin(cc.a) * (cc.wid / 2 + 9), y: cc.y - Math.sin(cc.a) * 6 - Math.cos(cc.a) * (cc.wid / 2 + 9) };
  S.hood = hood;
  Object.assign(M1.cal, { x: hood.x + Math.cos(cc.a) * -40, y: hood.y + Math.sin(cc.a) * -40, hide: false });
  // you and Junior get out at the truck
  const out = { x: c.x + Math.sin(c.a) * (c.wid / 2 + 10), y: c.y - Math.cos(c.a) * (c.wid / 2 + 10) };
  respawnAt(out); player.dir = Math.atan2(hood.y - out.y, hood.x - out.x);
  c.parked = true;
  Object.assign(M1.jun, { hide: false, x: c.x - Math.sin(c.a) * (c.wid / 2 + 10), y: c.y + Math.cos(c.a) * (c.wid / 2 + 10), animForce: 'idle', animProp: 0 });
  M1.jun.dir = c.a;
  const a = cc.a;
  STORY.shot(STORY.off(hood.x, hood.y, a, -60, -40, 30), [hood.x, hood.y, 8], { eye2: STORY.off(hood.x, hood.y, a, -44, -30, 24), dur: 8, fov: 46 });
  // the pay: clean and cracked, less the ticket
  const left = M1.onTruck(), lostCl = Math.max(0, S.lost - S.cr), cr = Math.max(0, S.cr - S.lost), cl = Math.max(0, S.cl - lostCl);
  const gross = cl * M1.PAY[0] + cr * M1.PAY[1];
  S.pay = { cl, cr, lost: S.lost, gross, fine: S.fine, net: Math.max(0, gross - S.fine), shown: 0 };
  void left;
  STORY.hush();
  if (S.ran) STORY.say('cal', 'Heard Pruett on the scanner. You ran from Pembrook? In this?');
  else STORY.say('cal', 'Renny. You are late.');
  STORY.say('cal', cr > cl * 0.5 ? "What'd you do, chew them out of the wall?" : 'Clean. Mostly. That is real St. Louis red.', { then: () => { S.k = 1; S.cashT = 0; } });
};
M1.step.cal = (S, dt) => {
  const c = S.truck;
  c.inThr = 0; c.inBrake = 1;
  if (STORY.walk(M1.cal, S.hood.x, S.hood.y, 40, dt)) { M1.cal.dir = Math.atan2(player.y - M1.cal.y, player.x - M1.cal.x); M1.cal.animForce = S.k === 1 && S.pay.shown < S.pay.net ? 'talk' : 'idle'; }
  // the cash counted out on the hood
  if (S.k === 1) {
    if (!S.counting) {
      S.counting = 1;
      const h = S.hood;
      STORY.shot(STORY.off(h.x, h.y, S.calCar.a, -30, -62, 34), [h.x + Math.cos(S.calCar.a) * 6, h.y + Math.sin(S.calCar.a) * 6, 9], { eye2: STORY.off(h.x, h.y, S.calCar.a, -24, -54, 30), dur: 14, fov: 40 });
      STORY.overlay = M1.payCard;
      STORY.say('cal', 'Folks in Houston pay extra for a little history. Hundred-year-old brick on a kitchen wall. They tell their friends it came from a real neighborhood.');
      STORY.say('renny', 'It did.');
      STORY.say('cal', "That's what I'm selling.", { then: () => { S.k = 2; } });
    }
    S.cashT += dt;
    const step = Math.max(10, Math.round(S.pay.net / 12 / 10) * 10);
    if (S.pay.shown < S.pay.net && S.cashT > 0.32) { S.cashT = 0; S.pay.shown = Math.min(S.pay.net, S.pay.shown + step); sfxCash(); }
  }
  if (S.k === 2 && !S.listGiven) {
    S.listGiven = 1;
    save.cash += S.pay.net; S.paid = S.pay.net; S.empty = true; S.pay.shown = S.pay.net;
    STORY.say('cal', "Tomorrow's list. Don't read it. Just pull it.", { then: () => { S.k = 3; S.t = 0; STORY.overlay = M1.listCard; } });
  }
  if (S.k === 3 && !S.read) {
    S.read = 1;
    STORY.say('renny', 'Forty-four twenty-three Kennerly.', { dur: 3.4 });
    STORY.say('junior', "That's two doors from Miss Ophelia.");
    STORY.say('renny', "That house isn't empty.");
    STORY.say('junior', 'The Greens live there. Mrs. Green and the twins.');
    STORY.say('renny', 'Cal said vacant.');
    STORY.say('junior', 'Cal says a lot of things.', { then: () => { S.k = 4; } });
  }
  if (S.k === 4) {
    STORY.overlay = null;
    M1.jun.hide = true; M1.cal.animForce = 'idle';
    M1.board(); STORY.cine(false);
    M1.save(3);
    M1.go('home');
  }
};

// ---------------------------------------------------------------- beat 6: home, and the fire ----------------------------------------------------------------
M1.enter.home = S => {
  const P = M1.P;
  S.empty = true;
  STORY.route(P.homeKerb.x, P.homeKerb.y);
  STORY.obj = { text: 'Take Junior home', sub: 'Back over the river to the north side' };
  M1.jun.hide = true;
};
M1.step.home = (S, dt) => {
  const P = M1.P;
  if (!M1.drive(S, dt)) return;
  STORY.obj = { text: 'Take Junior home', sub: 'Back over the river to the north side' };
  if (!NAV.on) STORY.route(P.homeKerb.x, P.homeKerb.y);
  // close enough to see it over the rooftops: the glow
  if (Math.hypot(PP.x - P.fire.x, PP.y - P.fire.y) < 3000 && !world.illinoisAt(PP.x, PP.y)) M1.go('glow');
};
M1.enter.glow = S => {
  const P = M1.P, c = S.truck;
  S.fire = 1;
  STORY.cine(true); STORY.obj = null;
  const a = Math.atan2(P.fire.y - c.y, P.fire.x - c.x);
  STORY.shot(STORY.off(c.x, c.y, a, 70, 18, 40), [c.x + Math.cos(a) * 600, c.y + Math.sin(a) * 600, 120], { eye2: STORY.off(c.x, c.y, a, 60, 14, 46), dur: 6, fov: 50 });
  STORY.hush();
  STORY.say('junior', 'Unc. Look. Over there.');
  STORY.say('renny', "That's a fire.");
  STORY.say('junior', "That's Kennerly. Unc, that's Kennerly.", { then: () => { S.k = 1; } });
};
M1.step.glow = (S) => {
  const c = S.truck; c.inThr = 0; c.inBrake = 1;
  if (S.k === 1) {
    STORY.cine(false);
    M1.go('fire');
  }
};
M1.enter.fire = S => {
  const P = M1.P;
  STORY.route(P.street.x, P.street.y);
  STORY.obj = { text: 'Go to Kennerly Ave', sub: 'The house on the list is two doors from Miss Ophelia' };
  // she is out in the street in her robe
  Object.assign(M1.oph, { x: P.street.x, y: P.street.y, animForce: 'stand', hide: false, animLook: null });
};
M1.step.fire = (S, dt) => {
  const P = M1.P;
  if (!M1.drive(S, dt)) return;
  STORY.obj = { text: 'Go to Kennerly Ave', sub: 'The house on the list is two doors from Miss Ophelia' };
  if (!NAV.on) STORY.route(P.street.x, P.street.y);
  const c = S.truck;
  M1.oph.dir = Math.atan2(c.y - M1.oph.y, c.x - M1.oph.x);
  if (Math.hypot(c.x - P.street.x, c.y - P.street.y) < 320) M1.go('hook');
};
M1.enter.hook = S => {
  const P = M1.P, c = S.truck, o = M1.oph;
  STORY.unroute();
  STORY.cine(true); STORY.obj = null; STORY.marks.length = 0;
  STORY.hush();
  o.dir = Math.atan2(c.y - o.y, c.x - o.x); o.animForce = 'stand'; o.animLook = [c.x, c.y, 0];
  S.k = 0;
  // behind the truck, down the street: the fire, and her in the middle of the road
  const a = Math.atan2(o.y - c.y, o.x - c.x);
  STORY.shot(STORY.off(c.x, c.y, a, 64, 16, 30), [o.x, o.y, 16], { eye2: STORY.off(c.x, c.y, a, 50, 10, 26), dur: 4.5, fov: 48 });
  void P;
};
M1.step.hook = (S) => {
  const c = S.truck, o = M1.oph;
  c.inThr = 0; c.inBrake = 1;
  const a = Math.atan2(c.y - o.y, c.x - o.x);
  if (S.k === 0 && S.t > 4.5) { S.k = 1; STORY.shot(STORY.off(o.x, o.y, a, -30, 4, 16), [o.x, o.y, 15.5], { eye2: STORY.off(o.x, o.y, a, -18, 2, 16), dur: 4, fov: 34 }); }
  if (S.k === 1 && S.t > 8.5) { S.k = 2; STORY.shot(STORY.off(o.x, o.y, a, 22, 7, 15), [c.x, c.y, 12], { eye2: STORY.off(o.x, o.y, a, 16, 6, 15), dur: 4, fov: 38 }); STORY.say('junior', 'Unc...', { dur: 2.6 }); }
  if (S.k === 2 && S.t > 12.8) { S.k = 3; M1.go('red'); }
};
// the hard cut to black: RED BRICK
M1.enter.red = S => { S.red = 0; STORY.hush(); sfxThud(1, PP.x, PP.y); };
M1.step.red = (S) => { if (S.t > 5.2) M1.go('done'); };
// the summary, then free roam in the morning
M1.enter.done = S => {
  M1.burn();
  save.story = Object.assign({}, save.story, { done1: 1, cp: 0 }); persist();
  S.fire = 0;
  sfxJob();
};
M1.step.done = (S) => { if (S.t > 14) M1.finish(); };
M1.doneKeys = has => { const S = M1.S; if (S.t > 2 && (has('Space') || has('Enter') || has('KeyE'))) M1.finish(); };
M1.finish = () => {
  const S = M1.S;
  if (S.finished) return;
  S.finished = 1;
  STORY.cine(false); STORY.end();
  // the truck goes home with you, into your garage, at the kerb of your place
  if (S.truck) { const k = game.cars.indexOf(S.truck); if (player.car === S.truck) { S.truck.player = false; player.car = null; } if (k >= 0) game.cars.splice(k, 1); }
  if (S.pruett) { const k = game.cars.indexOf(S.pruett); if (k >= 0) game.cars.splice(k, 1); }
  save.garage = [{ t: 'flatbed', c: M1_TRUCK, h: 1 }].concat(save.garage.filter(r => r.t !== 'flatbed')); save.homeCar = 0; persist();
  STORY.freeRoam(true);
  bigBanner('Load Bearing', 'Mission complete. More of Renny\'s story is coming. The city is yours meanwhile', '#ff6f61', 6);
};

// ---------------------------------------------------------------- lights and fire ----------------------------------------------------------------
M1.lights = dt => {
  const S = M1.S, P = M1.P;
  if (!S) return;
  // the work lamp on the floor of the shell, pointed at the wall
  if (S.step === 'pull' || S.step === 'oph' || S.step === 'load') {
    const z = M1.zoneLocal(Math.max(0, S.zone)), p = OWN.toMap(P.H, z.x + 16, z.z - 14);
    FX_LIGHTS.push({ x: p[0], y: 10, z: p[1], r: 120, c: [1.4, 1.25, 0.95], t: 0, life: 0.001, steady: true });
  }
  // the truck's headlights on her, standing in the street
  if (S.step === 'hook' || S.step === 'fire') { const c = S.truck; if (c) FX_LIGHTS.push({ x: c.x + Math.cos(c.a) * 60, y: 14, z: c.y + Math.sin(c.a) * 60, r: 190, c: [1.5, 1.45, 1.3], t: 0, life: 0.001, steady: true }); }
  // Miss Ophelia's porch light
  if (S.porch && S.step !== 'fire' && S.step !== 'hook') FX_LIGHTS.push({ x: P.porch.x, y: P.porch.z, z: P.porch.y, r: 170, c: [1.5, 1.2, 0.72], t: 0, life: 0.001, steady: true });
  // the house on the list burning: flames through its windows and roof, smoke, and its glow on the street
  if (S.fire) {
    const F = P.fire, fl = 0.85 + 0.15 * Math.sin(game.time * 13) * Math.sin(game.time * 7.3);
    FX_LIGHTS.push({ x: F.x, y: F.H * 0.7, z: F.y, r: 900, c: [3.4 * fl, 1.45 * fl, 0.4 * fl], t: 0, life: 0.001, steady: true });
    S.fireT = (S.fireT || 0) - dt;
    if (S.fireT <= 0 && FXP.length < FX_MAX - 120) {
      S.fireT = 0.05;
      for (let k = 0; k < 3; k++) {
        const lx = rr(-F.hw, F.hw) * 0.85, ly = rr(-F.hd, F.hd) * 0.85, x = F.x + lx * F.ca - ly * F.sa, y = F.y + lx * F.sa + ly * F.ca;
        fxBurn(x, y, rr(0.3, 0.95) * F.H, rr(2.2, 3.4));
      }
      if (Math.random() < 0.5) fxAdd(2, F.x + rr(-20, 20), F.y + rr(-20, 20), F.H + 10, rr(-10, 10), rr(-10, 10), rr(60, 90), rr(30, 44), rr(30, 46), rr(5, 8), 0.35, 0.25, 0.3, 14);
    }
  }
};
// the fire's glow as a soft column over it, seen from far off
M1.sprites = (G, D, B) => {
  const S = M1.S;
  if (!S || !S.fire || !B) return;
  const F = M1.P.fire, d = Math.hypot(F.x - cam3.eye[0], F.y - cam3.eye[2]), k = clamp((d - 700) / 900, 0, 1);
  // (only from far off: close by, the flames and smoke are the fire)
  if (k > 0.01) B.push([F.x, F.y, 150, 520, [1.0, 0.42, 0.1], 0.5 * k]);
  void G; void D;
};

// ---------------------------------------------------------------- the 3D pieces ----------------------------------------------------------------
M1.build3d = () => {
  if (M1.mesh || typeof gl === 'undefined' || !gl) return;
  const mk = f => { const b = new MeshB(512); f(b); return b.upload(); };
  const BRK = [[156, 74, 52], [142, 66, 46], [168, 84, 60], [128, 60, 44]];
  M1.mesh = {
    // one course of bricks for a stack on the truck: 3 along by 9 across, centred
    course: mk(b => { for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) { const x0 = -5.4 + i * 3.6, z0 = -7.8 + j * 1.73; b.box(x0 + 0.05, 0, z0 + 0.05, x0 + 3.55, 1.1, z0 + 1.68, BRK[(i * 3 + j * 5) % 4], 0); } }),
    pallet: mk(b => { const w = [120, 96, 68]; for (const z of [-8.4, 0, 8.4]) b.box(-6.6, 0, z - 0.9, 6.6, 0.9, z + 0.9, [96, 76, 54], 0); for (let x = -6.2; x <= 6.3; x += 2.48) b.box(x - 0.9, 0.9, -9.4, x + 0.9, 1.4, 9.4, w, 0); }),
    // a carried stack: four bricks by two, four high
    hod: mk(b => { for (let y = 0; y < 4; y++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) b.box(-1.8 + i * 1.8 + 0.05, y * 1.1, -3.6 + j * 3.6 + 0.05, -1.8 + i * 1.8 + 1.75, y * 1.1 + 1.05, -3.6 + j * 3.6 + 3.55, BRK[(y + i * 2 + j) % 4], 0); }),
    brick: mk(b => b.box(-0.45, 0, -1.7, 0.45, 1.1, 1.7, [152, 72, 50], 0)),
    crack: mk(b => { b.box(-0.45, 0, -1.7, 0.45, 1.1, 1.7, [110, 52, 38], 0); b.box(0.46, 0.2, -1.1, 0.5, 0.35, 1.2, [30, 20, 16], 0); b.box(0.46, 0.35, 0.2, 0.5, 0.9, 0.35, [30, 20, 16], 0); }),
    hole: mk(b => b.box(-0.1, 0, -1.75, 0.12, 1.15, 1.75, [26, 20, 16], 0)),
    rubble: mk(b => { for (let k = 0; k < 26; k++) { const x = hash2(k, 1) * 12, z = (hash2(k, 2) - 0.5) * 20, s = 1 + hash2(k, 3) * 2.2; b.box(x, 0, z, x + s * 1.6, s * (1 - x / 16), z + s, BRK[k % 4], 0); } }),
    chair: mk(b => { const c = [214, 210, 198]; b.box(-2.6, 4.0, -3, 2.6, 4.8, 3, c, 0); for (const x of [-2.2, 2.2]) for (const z of [-2.6, 2.6]) b.box(x - 0.35, 0, z - 0.35, x + 0.35, 4.0, z + 0.35, c, 0); b.box(-3.0, 4.8, -3, -2.3, 11, 3, c, 0); for (const z of [-3, 2.6]) b.box(-2.6, 6.6, z, 2.4, 7.1, z + 0.4, c, 0); }),
    table: mk(b => { b.box(-1.6, 0, -1.6, 1.6, 4.4, 1.6, [88, 64, 46], 0); b.cyl(0, 4.4, 0, 1.9, 0.35, 'y', 10, [200, 204, 210], 3, true); b.ball(0, 4.9, 0, 1.6, 0.7, 1.6, [210, 214, 222], 3); }),
    plate: mk(b => { b.cyl(0, 0, 0, 1.9, 0.35, 'y', 10, [200, 204, 210], 3, true); b.ball(0, 0.5, 0, 1.6, 0.7, 1.6, [210, 214, 222], 3); }),
    shotgun: mk(b => { b.box(-1.0, -0.4, -6.6, 0.4, 0.5, 2.8, [40, 40, 44], 0); b.box(-1.1, -0.7, 2.6, 0.5, 0.5, 7.0, [92, 60, 38], 0); }),
    porch: mk(b => { b.box(-1.4, -1.6, -1.4, 1.4, 1.6, 1.4, [40, 38, 36], 0); b.ball(0, -0.4, 0, 0.75, 0.9, 0.75, [255, 236, 190], 16); }),
    lamp: mk(b => { b.box(-1.4, 0, -1.4, 1.4, 2.6, 1.4, [230, 180, 40], 0); b.box(-1.2, 2.6, -1.1, 1.3, 4.6, 1.1, [255, 244, 210], 16); b.box(-0.3, 4.6, -0.3, 0.3, 6.6, 0.3, [40, 40, 40], 0); }),
    sign: mk(b => { b.box(-0.5, 0, -0.5, 0.5, 22, 0.5, [160, 164, 170], 0); b.box(-0.3, 12, -7, 0.3, 22, 7, [36, 96, 58], 15); b.box(0.31, 12.5, -6.5, 0.36, 21.5, 6.5, [236, 238, 232], 15); b.box(0.37, 13, -6, 0.42, 21, 6, [36, 96, 58], 15); }),
    flood: mk(b => { b.box(-0.6, 0, -0.6, 0.6, 34, 0.6, [80, 82, 86], 0); b.box(-1.2, 32, -2.6, 2.6, 35, 2.6, [60, 60, 64], 0); b.box(1.6, 32.2, -2.2, 2.7, 34.6, 2.2, [255, 240, 200], 16); }),
  };
};
// the truck's load: three pallets on the bed, each with its stack of bricks (fewer as they fall off), or empty
M1.cargo = (u, shadow) => {
  const S = M1.S, c = S && S.truck;
  if (!c || !game.cars.includes(c)) return;
  const dx = c.x - cam3.eye[0], dz = c.y - cam3.eye[2];
  if (!shadow && (dx * dx + dz * dz > 1600 * 1600 || !onScreen(c.x, c.y, 60))) return;
  carMatrix(c);
  const base = new Float32Array(R3.m), m = new Float32Array(16), X = [-25.5, -10.5, 4.5];
  for (let i = 0; i < 3; i++) {
    STORY.dm(u, M1.mesh.pallet, STORY.mt(m, base, X[i], 10.6, 0));
    const st = S.stacks[i];
    if (S.empty || !st) continue;
    for (let k = 0; k < st.n; k++) STORY.dm(u, M1.mesh.course, STORY.mt(m, base, X[i], 12.0 + k * 1.15, 0));
  }
};
// everything else the mission puts in the world
M1.draw = Mp => {
  M1.build3d();
  const S = M1.S, P = M1.P, u = Mp.u, m = new Float32Array(16);
  if (!P || !M1.mesh) return;
  const E = cam3.eye, near = (x, y, r) => Math.hypot(x - E[0], y - E[2]) < (r || 1400);
  gl.uniform1f(u.uWreck, 0); gl.uniform1f(u.uDmg, 0);
  // Miss Ophelia's chair, the plate on its little table, the shotgun across her lap, the porch light
  if (near(P.chair.x, P.chair.y)) {
    const a = P.chair.a;
    if (M1.oph.animForce === 'sit' && !M1.oph.hide && Math.hypot(M1.oph.x - P.chair.x, M1.oph.y - P.chair.y) < 1) {
      const ca = Math.cos(a), sa = Math.sin(a);
      M4.model(m, P.chair.x + ca * -1.2, 0, P.chair.y + sa * -1.2, a, 0, 0); STORY.dm(u, M1.mesh.chair, m);
      M4.model(m, P.chair.x + ca * 3.4, 6.6, P.chair.y + sa * 3.4, a + Math.PI / 2 + 0.25, 0, 0.1); STORY.dm(u, M1.mesh.shotgun, m);
    } else { M4.model(m, P.chair.x, 0, P.chair.y, a, 0, 0); STORY.dm(u, M1.mesh.chair, m); }
    if (!S || !S.plate) { const t = STORY.off(P.chair.x, P.chair.y, a, 0, -7, 0); M4.model(m, t[0], 0, t[1], a, 0, 0); STORY.dm(u, M1.mesh.table, m); }
    else { const t = STORY.off(P.chair.x, P.chair.y, a, 0, -7, 0); M4.model(m, t[0], 0, t[1], a, 0, 0); gl.bindVertexArray(M1.mesh.table.vao); gl.uniformMatrix4fv(u.uModel, false, m); gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_INT, 0); }
    if (S && S.porch) { gl.uniform1f(u.uGlow, 0.9); M4.model(m, P.porch.x, P.porch.z, P.porch.y, 0, 0, 0); STORY.dm(u, M1.mesh.porch, m); gl.uniform1f(u.uGlow, 0); }
  }
  if (S && S.plateHand) { const a = player.dir; M4.model(m, player.x + Math.cos(a) * 4.5, 10.5, player.y + Math.sin(a) * 4.5, a, 0, 0); STORY.dm(u, M1.mesh.plate, m); }
  // the wall's patches: the bricks still in it, the current one lit, holes where they came out, rubble where it caved
  if (S && near(P.H.x, P.H.y, 900) && (S.step === 'pull' || S.step === 'oph' || S.step === 'load')) {
    const H = P.H, ha = OWN.heading(H, 0);
    for (let z = 0; z < S.zones.length; z++) {
      const Z = S.zones[z], L = M1.zoneLocal(z);
      if (Z.caved) { const p = OWN.toMap(H, L.x + 0.4, L.z + 8); M4.model(m, p[0], 0.4, p[1], OWN.heading(H, -Math.PI / 2), 0, 0); STORY.dm(u, M1.mesh.rubble, m); }
      for (let k = 0; k < M1.BRICKS; k++) {
        const row = k >> 2, col = k & 3, lz = L.z - 7.2 + col * 3.6 + 1.8, ly = L.y + row * 1.2;
        const gone = (M1.BRICKS - Z.left) > k || Z.caved, p = OWN.toMap(H, L.x + (gone ? 0.02 : 0.45), lz);
        M4.model(m, p[0], ly, p[1], ha, 0, 0);
        if (gone) { STORY.dm(u, M1.mesh.hole, m); continue; }
        const cur = S.pry && z === S.zone && k === M1.BRICKS - Z.left;
        if (cur) gl.uniform1f(u.uGlow, 0.18 + 0.12 * Math.sin(game.time * 8));
        STORY.dm(u, cur && S.crack ? M1.mesh.crack : M1.mesh.brick, m);
        if (cur) gl.uniform1f(u.uGlow, 0);
      }
    }
    const zl = M1.zoneLocal(Math.max(0, S.zone)), lp = OWN.toMap(H, zl.x + 16, zl.z - 14);
    gl.uniform1f(u.uGlow, 0.5); M4.model(m, lp[0], 0.5, lp[1], OWN.heading(H, Math.PI * 0.85), 0, 0); STORY.dm(u, M1.mesh.lamp, m); gl.uniform1f(u.uGlow, 0);
    // the stack at your feet while you pull, and the one in your hands
    if (S.hand && !S.carry) { const st = M1.zoneStand(S.zone >= 0 ? S.zone : 0), n = S.hand.clean + S.hand.cracked; const q = [st.x + Math.cos(st.dir + 1.9) * 9, st.y + Math.sin(st.dir + 1.9) * 9]; for (let k = 0; k < Math.ceil(n / 2); k++) { M4.model(m, q[0], k * 1.1 + 0.5, q[1], st.dir, 0, 0); STORY.dm(u, M1.mesh.brick, m); } }
  }
  if (S && S.carry && !player.car) { const a = player.dir; M4.model(m, player.x + Math.cos(a) * 4.8, (player.z || 0) + 8.8, player.y + Math.sin(a) * 4.8, a, 0, 0); STORY.dm(u, M1.mesh.hod, m); }
  M1.cargo(u, false);
  // Pembrook's village limit signs
  for (const s of P.signs || []) if (near(s.x, s.y, 1200)) { M4.model(m, s.x, Math.max(0, groundAt(s.x, s.y, 4)), s.y, s.a, 0, 0); STORY.dm(u, M1.mesh.sign, m); }
  // Cal's yard: stacks of salvaged brick on pallets along the front of his works, and his floodlight
  if (near(P.yard.x, P.yard.y, 1500)) {
    const a = P.yard.a, ca = Math.cos(a), sa = Math.sin(a), f = P.calF.f;
    for (let i = 0; i < 6; i++) {
      const al = -70 + i * 22, x = P.yard.x + ca * al + f[0] * 10, y = P.yard.y + sa * al + f[1] * 10;
      M4.model(m, x, 0, y, a, 0, 0); STORY.dm(u, M1.mesh.pallet, m);
      for (let k = 0; k < 5 + (i * 3) % 4; k++) { M4.model(m, x, 1.4 + k * 1.15, y, a, 0, 0); STORY.dm(u, M1.mesh.course, m); }
    }
    M4.model(m, P.yard.x + f[0] * 26 + ca * 60, 0, P.yard.y + f[1] * 26 + sa * 60, Math.atan2(-f[1], -f[0]), 0, 0); STORY.dm(u, M1.mesh.flood, m);
  }
};
M1.shadow = Pp => {
  if (!M1.mesh || !M1.S) return;
  M1.cargo(Pp.u, true);
};
// the yard's floodlight and the village names (the HUD: labels over the signs when close)
M1.hud = L => {
  const S = M1.S, P = M1.P;
  STORY.lift = S && S.pry && S.step === 'pull' ? 170 : 0;
  if (!S || !P) return;
  if (S.step === 'pull' && S.pry) M1.pryHud(L);
  // the load's gauge while you drive it: how hard the bricks are being thrown about, red where they start to go
  if (!S.empty && player.car && player.car === S.truck && !STORY.cineOn && /^(haul|pullover|run|drive2)$/.test(S.step)) {
    const w = 180, x = L.W / 2 - w / 2, y = L.H - 92, k = clamp((S.lat || 0) / (M1.LOSS_G * 1.5), 0, 1), over = (S.lat || 0) > M1.LOSS_G;
    ctx.fillStyle = 'rgba(12,8,16,0.7)'; rrect(ctx, x - 12, y - 20, w + 24, 34, 10); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = hudFont(800, 11); ctx.fillStyle = over ? '#ff6f61' : '#d9cbb8';
    ctx.fillText('LOAD  ' + M1.onTruck() + ' bricks', x, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; rrect(ctx, x, y, w, 7, 3.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,111,97,0.35)'; rrect(ctx, x + w / 1.5, y, w - w / 1.5, 7, 3.5); ctx.fill();
    ctx.fillStyle = over ? '#ff5a4e' : k > 0.5 ? '#ffd166' : '#7ee08a'; rrect(ctx, x, y, Math.max(7, w * k), 7, 3.5); ctx.fill();
  }
  if (S.step === 'choice') M1.choiceHud(L);
  if (S.step === 'ticket') M1.ticketHud(L);
  if (S.step === 'red') M1.redHud(L);
  if (S.step === 'done') { M1.redHud(L, true); M1.doneHud(L); }
  if (!STORY.cineOn && game.state === 'play') {
    for (const s of P.signs || []) {
      const d = Math.hypot(s.x - PP.x, s.y - PP.y); if (d > 420) continue;
      const q = w2s(s.x, 26, s.y); if (q[2] <= 0) continue;
      const x = q[0] / L.hs, y = q[1] / L.hs;
      ctx.globalAlpha = clamp((420 - d) / 120, 0, 1); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(24,70,40,0.9)'; rrect(ctx, x - 70, y - 22, 140, 40, 6); ctx.fill();
      ctx.strokeStyle = '#eef0ea'; ctx.lineWidth = 2; rrect(ctx, x - 66, y - 18, 132, 32, 4); ctx.stroke();
      ctx.fillStyle = '#eef0ea'; ctx.font = hudFont(900, 13); ctx.fillText('PEMBROOK', x, y - 6); ctx.font = hudFont(700, 10); ctx.fillText('VILLAGE LIMIT', x, y + 8);
      ctx.globalAlpha = 1;
    }
    if (Math.hypot(P.yard.x - PP.x, P.yard.y - PP.y) < 380 && S.step !== 'cal') {
      const q = w2s(P.yard.x, 44, P.yard.y);
      if (q[2] > 0) { const x = q[0] / L.hs, y = q[1] / L.hs; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = hudFont(900, 15); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText("CAL'S SALVAGE", x, y); ctx.fillStyle = '#ffd38a'; ctx.fillText("CAL'S SALVAGE", x, y); }
    }
  }
};
// the pulling rhythm: the marker running across, the green, the wall's strain, the stack so far
M1.pryHud = L => {
  const S = M1.S, w = Math.min(520, L.W - 60), x = L.W / 2 - w / 2, y = L.H - 210, Z = S.zones[S.zone];
  ctx.fillStyle = 'rgba(12,8,16,0.78)'; rrect(ctx, x - 16, y - 46, w + 32, 128, 14); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const h = S.hand || { clean: 0, cracked: 0 };
  ctx.font = hudFont(800, 15); ctx.fillStyle = '#fff4e6'; ctx.fillText('Stack ' + (S.stacks.length + 1) + ' of ' + M1.STACKS + ':  ' + (h.clean + h.cracked) + ' of ' + M1.BRICKS + ' bricks', x, y - 22);
  ctx.textAlign = 'right'; ctx.font = hudFont(700, 13); ctx.fillStyle = h.cracked ? '#ff9a8a' : '#cbbfe2'; ctx.fillText(h.cracked + ' cracked', x + w, y - 22);
  // the track
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; rrect(ctx, x, y - 8, w, 22, 11); ctx.fill();
  const G = M1.GREEN;
  ctx.fillStyle = 'rgba(126,224,138,0.55)'; rrect(ctx, x + w * G[0], y - 8, w * (G[1] - G[0]), 22, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,111,97,0.22)'; rrect(ctx, x, y - 8, w * G[0], 22, 11); ctx.fill();
  const bx = x + w * Math.min(1, S.beat);
  ctx.fillStyle = S.beat >= G[0] && S.beat <= G[1] ? '#7ee08a' : '#ffffff'; rrect(ctx, bx - 4, y - 14, 8, 34, 4); ctx.fill();
  // the three pulls of this brick
  for (let k = 0; k < 3; k++) { ctx.fillStyle = k < S.pulls ? (S.crack ? '#ff6f61' : '#7ee08a') : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(x + 10 + k * 18, y + 34, 6, 0, TAU); ctx.fill(); }
  // the strain on the wall
  ctx.textAlign = 'left'; ctx.font = hudFont(700, 12); ctx.fillStyle = '#cbbfe2'; ctx.fillText('Wall strain', x + 70, y + 38);
  const sw = w - 160; ctx.fillStyle = 'rgba(255,255,255,0.12)'; rrect(ctx, x + 150, y + 30, sw, 9, 4.5); ctx.fill();
  ctx.fillStyle = S.stress > 0.66 ? '#ff5a4e' : S.stress > 0.33 ? '#ffd166' : '#7ee08a'; rrect(ctx, x + 150, y + 30, Math.max(9, sw * Math.min(1, S.stress)), 9, 4.5); ctx.fill();
  ctx.textAlign = 'center'; ctx.font = hudFont(600, 13); ctx.fillStyle = '#d9cbb8';
  ctx.fillText('Space pulls when the marker is in the green.  E stops', L.W / 2, y + 66);
  if (S.feed) { ctx.globalAlpha = clamp(1.2 - S.feed.t * 1.2, 0, 1); ctx.font = 'italic ' + hudFont(900, 24); ctx.fillStyle = S.feed.col; ctx.fillText(S.feed.text, L.W / 2, y - 62); ctx.globalAlpha = 1; }
  void Z;
};
// the choice: two cards side by side
M1.choiceHud = L => {
  const S = M1.S, w = Math.min(280, (L.W - 80) / 2), h = 96, y = L.H * 0.5 - h / 2;
  const opts = [['1', 'Comply', 'Take the ticket. It comes out of your pay'], ['2', 'Run', 'Floor it. One star, until the village line']];
  ctx.textAlign = 'center'; ctx.font = 'italic ' + hudFont(900, 22); ctx.fillStyle = '#fff4e6'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText('What do you do?', L.W / 2, y - 22); ctx.fillText('What do you do?', L.W / 2, y - 22);
  opts.forEach((o, i) => {
    const x = L.W / 2 + (i ? 10 : -10 - w), sel = S.choice === i;
    ctx.fillStyle = sel ? 'rgba(40,26,18,0.92)' : 'rgba(12,8,16,0.8)'; rrect(ctx, x, y, w, h, 12); ctx.fill();
    if (sel) { ctx.strokeStyle = i ? '#ff6f61' : '#e9c46a'; ctx.lineWidth = 3; rrect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 11); ctx.stroke(); }
    ctx.fillStyle = '#f6f6f0'; rrect(ctx, x + 14, y + 16, 26, 24, 5); ctx.fill();
    ctx.fillStyle = '#101612'; ctx.font = hudFont(900, 14); ctx.fillText(o[0], x + 27, y + 33);
    ctx.textAlign = 'left'; ctx.font = hudFont(900, 20); ctx.fillStyle = i ? '#ff8a7a' : '#e9c46a'; ctx.fillText(o[1], x + 52, y + 35);
    ctx.font = hudFont(600, 13); ctx.fillStyle = '#d9cbb8';
    STORY.wrap(o[2], w - 30).forEach((s, k) => ctx.fillText(s, x + 16, y + 62 + k * 17));
    ctx.textAlign = 'center';
  });
};
// the ticket, getting longer
M1.ticketHud = L => {
  const S = M1.S, w = 300, n = S.ticket.length, h = 96 + n * 24 + (n >= M1_TICKET.length ? 36 : 0), x = L.W - w - 40, y = 90;
  ctx.save(); ctx.translate(x + w / 2, y); ctx.rotate(0.025);
  ctx.fillStyle = '#f4efe2'; ctx.fillRect(-w / 2, 0, w, h);
  ctx.fillStyle = '#c9b48a'; ctx.fillRect(-w / 2, 0, w, 36);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#2b2418'; ctx.font = hudFont(900, 14); ctx.fillText('VILLAGE OF PEMBROOK', 0, 16); ctx.font = hudFont(700, 11); ctx.fillText('UNIFORM CITATION No. 000412', 0, 30);
  ctx.font = hudFont(600, 14);
  S.ticket.forEach(([t, v], i) => { ctx.textAlign = 'left'; ctx.fillText(t, -w / 2 + 16, 64 + i * 24); ctx.textAlign = 'right'; ctx.fillText('$' + v, w / 2 - 16, 64 + i * 24); });
  if (n >= M1_TICKET.length) {
    ctx.strokeStyle = '#2b2418'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-w / 2 + 16, 56 + n * 24); ctx.lineTo(w / 2 - 16, 56 + n * 24); ctx.stroke();
    ctx.font = hudFont(900, 17); ctx.textAlign = 'left'; ctx.fillText('TOTAL', -w / 2 + 16, 80 + n * 24); ctx.textAlign = 'right'; ctx.fillText('$' + M1_TICKET.reduce((a, b) => a + b[1], 0), w / 2 - 16, 80 + n * 24);
  }
  ctx.font = 'italic ' + hudFont(600, 12); ctx.textAlign = 'center'; ctx.fillStyle = '#7a6a50'; ctx.fillText('G. Pruett, Chief', 0, h - 10);
  ctx.restore();
};
// Cal's cash on the hood: what the bricks came to, the ticket off it, your cut counting up
M1.payCard = L => {
  const S = M1.S, p = S.pay;
  if (!p) return;
  const w = 330, rows = [['Clean bricks', p.cl + ' x $' + M1.PAY[0], '$' + p.cl * M1.PAY[0]], ['Cracked bricks', p.cr + ' x $' + M1.PAY[1], '$' + p.cr * M1.PAY[1]]];
  if (p.lost) rows.push(['Lost on the road', p.lost + ' bricks', '$0']);
  if (p.fine) rows.push(['Pembrook ticket', '', '-$' + p.fine]);
  const h = 70 + rows.length * 26 + 48, x = L.W - w - 40, y = 90;
  ctx.fillStyle = 'rgba(16,12,10,0.86)'; rrect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = hudFont(900, 16); ctx.fillStyle = '#c9e07a'; ctx.fillText("CAL'S SALVAGE", x + 18, y + 28);
  ctx.font = hudFont(600, 14);
  rows.forEach(([a, b, c], i) => { const yy = y + 58 + i * 26; ctx.fillStyle = '#e9e1d2'; ctx.textAlign = 'left'; ctx.fillText(a, x + 18, yy); ctx.fillStyle = '#a99c88'; ctx.fillText(b, x + 150, yy); ctx.textAlign = 'right'; ctx.fillStyle = c[0] === '-' ? '#ff8a7a' : '#e9e1d2'; ctx.fillText(c, x + w - 18, yy); });
  const yy = y + 58 + rows.length * 26 + 14;
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 18, yy - 16, w - 36, 1.5);
  ctx.textAlign = 'left'; ctx.font = hudFont(900, 18); ctx.fillStyle = '#fff4e6'; ctx.fillText('Your cut', x + 18, yy + 12);
  ctx.textAlign = 'right'; ctx.fillStyle = '#7ee08a'; ctx.fillText(money(p.shown), x + w - 18, yy + 12);
};
// tomorrow's list: handwriting on a torn page; one address circled
M1.listCard = L => {
  const S = M1.S, w = 320, h = 230, x = L.W / 2 - w / 2, y = L.H * 0.2;
  const k = clamp(S.t * 2.5, 0, 1);
  ctx.save(); ctx.globalAlpha = k; ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.035);
  ctx.fillStyle = '#f1ead6'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(90,120,170,0.35)'; ctx.lineWidth = 1; for (let yy = -h / 2 + 40; yy < h / 2; yy += 30) { ctx.beginPath(); ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); ctx.stroke(); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#26324a';
  ctx.font = 'italic ' + hudFont(800, 17); ctx.fillText('Thurs.', -w / 2 + 20, -h / 2 + 30);
  const rows = ['3912 Cote Brilliante', '4510 Labadie', M1_ADDR.list + ' ' + M1_ADDR.street, '2716 N. Euclid'];
  ctx.font = 'italic ' + hudFont(700, 19);
  rows.forEach((r, i) => ctx.fillText(r, -w / 2 + 26, -h / 2 + 66 + i * 30));
  if (S.t > 1.2) { ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(-w / 2 + 120, -h / 2 + 60 + 2 * 30, 118, 16, -0.03, 0, TAU * clamp((S.t - 1.2) / 0.8, 0, 1)); ctx.stroke(); }
  ctx.restore(); ctx.globalAlpha = 1;
};
// the hard cut: black, and the title
M1.redHud = (L, held) => {
  const S = M1.S, t = held ? 99 : S.t;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, L.W, L.H);
  if (t > 1.0) {
    const a = clamp((t - 1.0) * 1.4, 0, 1), sz = Math.round(Math.min(120, L.W / 7));
    ctx.globalAlpha = held ? 0.35 : a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = hudFont(900, sz); ctx.fillStyle = '#b3201b';
    if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(sz * 0.16) + 'px';
    ctx.fillText('RED BRICK', L.W / 2, held ? L.H * 0.22 : L.H / 2);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }
};
// the summary
M1.doneHud = L => {
  const S = M1.S, p = S.pay || { cl: 0, cr: 0, lost: S.lost, net: S.paid, fine: S.fine };
  const a = clamp(S.t * 1.5, 0, 1), cx = L.W / 2, y = L.H * 0.36;
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'italic ' + hudFont(900, 30); ctx.fillStyle = '#fff4e6'; ctx.fillText('Mission complete: Load Bearing', cx, y);
  ctx.font = hudFont(600, 17); ctx.fillStyle = '#d9cbb8';
  const rows = [
    'Bricks pulled: ' + (S.cl + S.cr) + ' (' + S.cr + ' cracked)',
    'Lost on the road: ' + S.lost,
    S.ran ? 'Ran from Chief Pruett' + (S.fine ? ', and he caught you: $' + S.fine : '') : 'Ticket from Chief Pruett: $' + S.fine,
    "Cal paid you: " + money(S.paid),
  ];
  rows.forEach((r, i) => ctx.fillText(r, cx, y + 44 + i * 28));
  if (S.t > 2) { ctx.font = hudFont(700, 14); ctx.fillStyle = '#9b8fb0'; ctx.fillText('Press Space to go on', cx, y + 44 + rows.length * 28 + 30); }
  ctx.globalAlpha = 1;
  void p;
};
