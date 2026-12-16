// ---------- building the St. Louis map ----------
// genWorld runs once at start-up. Steps: land and rivers, highways with their on and off ramps and the
// overpasses that carry streets over them, named main roads, each district's own street pattern, then all
// of it joined into one road graph (world.nodes, world.edges), drawn onto the tile grid, lined with
// buildings that face their street, and finished with trees, lamps, places, walls and lookup grids.
// The random generator is seeded, so the map is the same on every load.
const DEPTH_OVER = 34; // height of a street crossing over a highway; a highway over a highway goes higher
// on the map plan, of three diamond interchanges in a row along a highway the middle one goes when the outer
// two are closer than this
const PLAN_IX_GAP = 7000;
const TUNNEL_D = 44; // how far below the ground a road dips to pass under a highway in a tunnel
const ELEV_H = 40; // height of a raised highway (viaduct), the same as its bridge deck
const CARR_HALF = RK.carriage.lanes * RK.carriage.laneW / 2 + RK.carriage.shoulder; // half a carriageway's width
const NAR_SHIFT = RK.carriage.laneW / 2; // (how far a carriageway's line moves in where it narrows to two lanes over a river bridge)
// where a main road crosses a highway on the ground, the highway dips HW_DIP into a shallow cutting under it
// (its slopes DIP_SLOPE long) and the road climbs only DIP_OVER - HW_DIP over the ground
const HW_DIP = 12, DIP_OVER = 34, DIP_SLOPE = 340;
// the concrete strip down a highway's middle, out to just under each carriageway's deck; and how long each
// stretch is where its barrier stops so cars can cross (one every MED_GAP_EVERY or so)
const MED_HALF = HW_OFF - CARR_HALF + 2, MED_GAP = 700, MED_GAP_EVERY = 5500;
// the highway plan (GEO.hwPlan), built: how high each kind of stretch runs (a sunken stretch, a tunnel and a
// park lid all run SUNK_D down; a tunnel's and a lid's roof is the ground), and how steep the climb into one is
const HW_RT = -6; // the underside of a highway tunnel's roof
const PLAN_Z = { embankment: 22, elevated: ELEV_H, sunken: -32, tunnel: -44, lid: -44 }, PLAN_GRADE = 0.045;
async function genWorld(seed) {
  const R = mulberry32(seed);
  const Rr = (a, b) => a + R() * (b - a), Ri = (a, b) => Math.floor(a + R() * (b - a + 1)), Rp = a => a[Math.floor(R() * a.length)];
  const W = world, tiles = W.tiles, U = p => [p[0] * WORLD, p[1] * WORLD];
  // start-up timings in milliseconds for each stage of the map (world.genT), for checking load time
  const gt0 = performance.now(), gmark = k => { (W.genT = W.genT || {})[k] = Math.round(performance.now() - gt0); return loadStep(k); }; // (each stage hands the browser a moment: loadStep)
  const setT = (k, v) => { tiles[k] = v; };

  // ----- land: one coastline, with the two rivers cut out of it -----
  // a smooth wobble along a line, so shores and banks are not ruler straight
  const wobble = (P, amp, closed) => {
    const n1 = Array.from({ length: 37 }, () => R() * 2 - 1), n2 = Array.from({ length: 101 }, () => R() * 2 - 1);
    const nz = (arr, f) => { const n = arr.length, x = f * n, i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t); return arr[((i % n) + n) % n] * (1 - s) + arr[((i + 1) % n + n) % n] * s; };
    return P.map((p, i) => {
      const a = closed ? P[(i + P.length - 1) % P.length] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % P.length] : P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const o = (nz(n1, i / P.length) * 0.7 + nz(n2, i / P.length) * 0.3) * amp;
      return [p[0] - ty * o, p[1] + tx * o];
    });
  };
  W.lands = [{ name: 'land', poly: wobble(catmull(GEO.coast.map(U), 260, true), 700, true) }];
  // a river is a long polygon: one bank down, the other back up, each with its own wobble
  W.rivers = GEO.rivers.map(([name, pts, w]) => {
    const C = resample(catmull(pts.map(U), 120, false), 140), hw = w * WORLD / 2;
    const L = wobble(offsetPoly(C, -hw), hw * 0.22, false), Rb = wobble(offsetPoly(C, hw), hw * 0.22, false);
    return { name, mid: C, w: w * WORLD, poly: L.concat(Rb.reverse()) };
  });
  tiles.fill(WATER);
  const fillPoly = (poly, fn) => {
    let y0 = 1e9, y1 = -1e9;
    for (const p of poly) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(MAP - 1, Math.floor(y1 / T)); ty++) {
      const yc = (ty + 0.5) * T, xs = [];
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if ((a[1] > yc) !== (b[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let tx = Math.max(0, Math.ceil(xs[k] / T - 0.5)); tx <= Math.min(MAP - 1, Math.floor(xs[k + 1] / T - 0.5)); tx++) fn(ty * MAP + tx);
    }
  };
  for (const L of W.lands) fillPoly(L.poly, k => setT(k, GRASS));
  for (const r of W.rivers) fillPoly(r.poly, k => setT(k, WATER));
  // a sandy or rocky strip along every riverbank
  const bank = new Uint8Array(MAP * MAP);
  for (let y = 1; y < MAP - 1; y++) for (let x = 1; x < MAP - 1; x++) {
    const k = y * MAP + x;
    if (tiles[k] !== GRASS) continue;
    if (tiles[k - 1] === WATER || tiles[k + 1] === WATER || tiles[k - MAP] === WATER || tiles[k + MAP] === WATER) bank[k] = 1;
  }
  for (let k = 0; k < MAP * MAP; k++) if (bank[k]) tiles[k] = SAND;
  const isWater = (x, y) => tileAt(x, y) === WATER;
  W.districts = GEO.districts.map(([name, u, v, r, style, ang]) => ({ name, x: u * WORLD, y: v * WORLD, r: r * WORLD, style, ang }));
  const owner = (x, y) => { let best = null, bd = 1e9; for (const d of W.districts) { const q = Math.hypot(x - d.x, y - d.y) / d.r; if (q < bd) { bd = q; best = d; } } return bd < 2.4 ? best : null; };
  const dByName = n => W.districts.find(d => d.name === n);

  // ----- highways -----
  const arts = GEO.arterials.map(([name, pts, flag]) => ({ name, pts: resample(catmull(pts.map(U), 70, false), 48), bridge: flag === 'bridge' }));
  // a main road that stops just short of another (within ART_SNAP) lands on it: its end moves onto the other's
  // line and the other is cut there, so the two meet at a junction instead of leaving a dead end beside it.
  // Ends that already meet another road's end are left as they are.
  const ART_SNAP = 260, artJoins = [];
  for (const a of arts) for (const end of [0, a.pts.length - 1]) {
    const p = a.pts[end];
    if (arts.some(b => b !== a && [b.pts[0], b.pts[b.pts.length - 1]].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 120))) continue;
    let bd = ART_SNAP, bb = null, bi = 0;
    for (const b of arts) if (b !== a) b.pts.forEach((q, i) => { if (i === 0 || i === b.pts.length - 1) return; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bb = b; bi = i; } });
    if (bb && bd > 20) { a.pts[end] = bb.pts[bi].slice(); artJoins.push([bb, bi]); }
  }
  for (const [b, i] of artJoins) { b.cuts = b.cuts || []; b.cuts.push(cumLen(b.pts)[i]); }
  // ----- highways -----
  const sampleP = (pts, cum, s) => {
    s = clamp(s, 0, cum[cum.length - 1]);
    let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++;
    const t = cum[i + 1] > cum[i] ? (s - cum[i]) / (cum[i + 1] - cum[i]) : 0, a = pts[i], b = pts[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  // the same, with the direction taken across 100 units, so lines offset far to one side stay smooth where the
  // polyline bends from one piece to the next
  const sampleS = (pts, cum, s) => { const p = sampleP(pts, cum, s), a = sampleP(pts, cum, s - 50), b = sampleP(pts, cum, s + 50), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return l > 1 ? [p[0], p[1], dx / l, dy / l] : p; };
  const nearestS = (pts, cum, x, y) => { let bs = 0, bd = 1e9; for (let i = 0; i + 1 < pts.length; i++) { const [d, t] = segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); if (d < bd) { bd = d; bs = cum[i] + (cum[i + 1] - cum[i]) * t; } } return bs; };
  // where one line crosses another: [s on A, s on B, x, y]
  const crossings = (A, B) => {
    const out = [], ca = cumLen(A), cb = cumLen(B);
    for (let i = 0; i + 1 < A.length; i++) {
      const ax0 = Math.min(A[i][0], A[i + 1][0]), ax1 = Math.max(A[i][0], A[i + 1][0]), ay0 = Math.min(A[i][1], A[i + 1][1]), ay1 = Math.max(A[i][1], A[i + 1][1]);
      for (let j = 0; j + 1 < B.length; j++) {
        if (Math.max(B[j][0], B[j + 1][0]) < ax0 || Math.min(B[j][0], B[j + 1][0]) > ax1 || Math.max(B[j][1], B[j + 1][1]) < ay0 || Math.min(B[j][1], B[j + 1][1]) > ay1) continue;
        const r = segX(A[i], A[i + 1], B[j], B[j + 1]);
        if (r) out.push([ca[i] + (ca[i + 1] - ca[i]) * r[0], cb[j] + (cb[j + 1] - cb[j]) * r[1], lerp(A[i][0], A[i + 1][0], r[0]), lerp(A[i][1], A[i + 1][1], r[0])]);
      }
    }
    return out;
  };
  // within this distance of a river, a main road goes under a highway in a tunnel instead of over it
  const nearWater = (x, y, r) => { for (let k = 0; k < 24; k++) { const an = k / 24 * TAU; for (const f of [0.35, 0.7, 1]) if (isWater(x + Math.cos(an) * r * f, y + Math.sin(an) * r * f)) return true; } return false; };
  // the planned main roads and boulevards (GEO.plan) are built too, as main roads; a boulevard has three lanes
  // each way. A road that ends on another ends exactly on its line (it is moved onto it and the other is cut
  // there), and each end reaches 3 units past, so the junction is found
  const planArts = GEO.plan.roads.map(r => [r, 0]).concat(GEO.plan.boulevards.map(r => [r, 3])).map(([[name, pts], lanes]) => ({ name, pts: resample(catmull(pts.map(U), 70, false), 48), bridge: false, plan: true, lanes }));
  for (const a of planArts) for (const end of [0, 1]) {
    const P = a.pts, p = end ? P[P.length - 1] : P[0];
    if (arts.concat(planArts).some(b => b !== a && [b.pts[0], b.pts[b.pts.length - 1]].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 60))) continue;
    let bd = 260, bb = null, bs = 0, bq = null;
    for (const b of arts.concat(planArts)) { if (b === a) continue; const c = cumLen(b.pts), sq = nearestS(b.pts, c, p[0], p[1]), q = sampleP(b.pts, c, sq), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd && sq > 30 && sq < c[c.length - 1] - 30) { bd = d; bb = b; bs = sq; bq = q; } }
    if (!bb) continue;
    const q = end ? P[P.length - 2] : P[1], dx = bq[0] - q[0], dy = bq[1] - q[1], l = Math.hypot(dx, dy) || 1;
    const tip = [bq[0] + dx / l * 3, bq[1] + dy / l * 3];
    if (end) P[P.length - 1] = tip; else P[0] = tip;
    bb.cuts = bb.cuts || []; bb.cuts.push(bs);
  }
  for (const a of planArts) arts.push(a);
  const planLines = planArts.map(a => ({ name: a.name, P: a.pts, art: a }));
  // a highway end lands on a main road within reach (its nearest point), where it becomes a boulevard
  const snapToArt = (p, reach) => {
    let best = null, bd = reach, ba = null, bi = 0;
    for (const a of arts) a.pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; ba = a; bi = i; } });
    if (!ba) return p;
    ba.cuts = ba.cuts || []; ba.cuts.push(cumLen(ba.pts)[bi]);
    return best.slice();
  };
  // each highway's line, and where each of its ends goes: onto another highway (a junction with ramps, t0 or
  // t1; the highway stops T_GAP short of it and the ramps carry on), onto a main road, or onto a planned main
  // road, which gets a stub for it to land on
  const T_GAP = 1300;
  const raw = GEO.highways.map(([name, pts, opt]) => ({ name, P: resample(catmull(pts.map(U), 90, false), 60), opt: opt || {} }));
  for (const H of raw) for (const end of [0, 1]) {
    const p = end ? H.P[H.P.length - 1] : H.P[0];
    for (const O of raw) {
      if (O === H) continue;
      const c = cumLen(O.P), sO = nearestS(O.P, c, p[0], p[1]), q = sampleP(O.P, c, sO);
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 400 && sO > 2000 && sO < c[c.length - 1] - 2000) H['t' + end] = { O, X: [q[0], q[1]] };
    }
  }
  // a highway with opt.hand ends at a junction laid by hand (GEO.hwHand) on the highway it names: its end stays
  // where it is drawn, at full width, and nothing is generated there
  for (const H of raw) if (H.opt.hand) { const p = H.P[H.P.length - 1]; H.t1 = { O: raw.find(o => o.name === H.opt.hand), X: [p[0], p[1]], hand: true }; }
  await gmark('land');
  const highways = raw.map(R0 => {
    let P = R0.P, c = cumLen(P), L = c[c.length - 1];
    const g0 = R0.t0 && !R0.t0.hand ? T_GAP : 0, g1 = R0.t1 && !R0.t1.hand ? T_GAP : 0;
    if (g0 || g1) { const s0 = g0, s1 = L - g1, out = []; for (let q = s0; q < s1; q += 60) { const r = sampleP(P, c, q); out.push([r[0], r[1]]); } const r = sampleP(P, c, s1); out.push([r[0], r[1]]); P = out; }
    // an open end moves onto the main road it lands on; the move is spread over the last 900 units of the line,
    // so the end does not bend sharply
    const pull = (end, to) => { const n = P.length, i0 = end ? n - 1 : 0, ex = to[0] - P[i0][0], ey = to[1] - P[i0][1]; let d = 0; for (let k = 0; k < n; k++) { const i = end ? n - 1 - k : k; if (k) { const j = end ? i + 1 : i - 1; d += Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); } if (d > 900) break; const u = 1 - d / 900, w = u * u * (3 - 2 * u); P[i] = [P[i][0] + ex * w, P[i][1] + ey * w]; } };
    if (!R0.t0) pull(0, snapToArt(P[0], 400));
    if (!R0.t1) pull(1, snapToArt(P[P.length - 1], 400));
    return { name: R0.name, pts: resample(P, 60), closed: false, z: null, over: [], elevTo: R0.opt.elevatedTo ? U(R0.opt.elevatedTo) : null, t0: R0.t0, t1: R0.t1, raw: R0 };
  });
  for (const H of highways) { if (H.t0) H.t0.O = highways[raw.indexOf(H.t0.O)]; if (H.t1) H.t1.O = highways[raw.indexOf(H.t1.O)]; }
  // the highway junctions: where two cross, and where one ends on another
  const hwJ = [];
  for (let i = 0; i < highways.length; i++) for (let j = i + 1; j < highways.length; j++) for (const c of crossings(highways[i].pts, highways[j].pts)) hwJ.push({ A: highways[i], B: highways[j], x: c[2], y: c[3], cross: true });
  for (const H of highways) for (const end of [0, 1]) { const t = H['t' + end]; if (t) hwJ.push({ E: H, end, O: t.O, x: t.X[0], y: t.X[1], cross: false, hand: !!t.hand }); }
  W.hwJunctions = hwJ.map(j => ({ x: j.x, y: j.y, cross: j.cross }));
  // which crossings of a planned main road and a highway get a diamond interchange: the same ones the map has
  // always shown (not near a highway's ends, the water or a highway junction, and thinned: of three in a row
  // along a highway the middle one goes when the outer two are closer than PLAN_IX_GAP); the rest go over
  const keptIx = [];
  for (const H of highways) {
    const c = cumLen(H.pts), LH = c[c.length - 1], cand = [];
    for (const Ln of planLines) for (const x of crossings(Ln.P, H.pts)) {
      if (x[1] < 1500 || x[1] > LH - 1500 || nearWater(x[2], x[3], 1400) || hwJ.some(j => Math.hypot(j.x - x[2], j.y - x[3]) < 2800)) continue;
      cand.push({ sH: x[1], Ln, sA: x[0] });
    }
    cand.sort((p, q) => p.sH - q.sH);
    const kept = [];
    for (const q of cand) if (!kept.length || q.sH - kept[kept.length - 1].sH >= 1500) kept.push(q);
    for (let k = 1; k + 1 < kept.length; k++) if (kept[k + 1].sH - kept[k - 1].sH < PLAN_IX_GAP) kept.splice(k, 1);
    for (const q of kept) { const x = sampleP(q.Ln.P, cumLen(q.Ln.P), q.sA); keptIx.push({ H, x: x[0], y: x[1] }); }
  }
  // a height profile that rises to h around each crossing position
  // eased at both ends of the slope, so cars roll onto it and over its top smoothly
  const ease = t => t * t * (3 - 2 * t);
  // (an entry may be { s, flat, ramp, h } instead, for a crossing that needs its own: a slanting crossing has a
  // longer flat top, so the deck is still at full height over the far edge)
  const liftAt = (s, list, flat, ramp, h) => { let z = 0; for (const c0 of list) { const c = c0.s !== undefined ? c0 : { s: c0, flat, ramp, h }, d = Math.abs(s - c.s); z = Math.max(z, d < c.flat ? c.h : d < c.flat + c.ramp ? c.h * ease(1 - (d - c.flat) / c.ramp) : 0); } return z; };
  // how much longer a crossing is along one line than straight across: 1 / sine of the angle between them
  const skew = (P, sP, Q, sQ) => { const a = sampleP(P, cumLen(P), sP), b = sampleP(Q, cumLen(Q), sQ); return 1 / Math.max(0.4, Math.abs(a[2] * b[3] - a[3] * b[2])); };
  // bridges: over the rivers a road rises onto a deck, climbing from the bank
  const liftWater = (pts, z, h) => {
    const c = cumLen(pts), n = pts.length, dw = new Float32Array(n).fill(1e9);
    for (let i = 0; i < n; i++) if (isWater(pts[i][0], pts[i][1])) dw[i] = 0;
    for (let i = 1; i < n; i++) dw[i] = Math.min(dw[i], dw[i - 1] + c[i] - c[i - 1]);
    for (let i = n - 2; i >= 0; i--) dw[i] = Math.min(dw[i], dw[i + 1] + c[i + 1] - c[i]);
    // the approach is long and gentle: it starts climbing 900 units before the water
    return pts.map((p, i) => Math.max(z ? z[i] : 0, dw[i] === 0 ? h : dw[i] < 900 ? h * ease(1 - dw[i] / 900) : 0));
  };
  for (const H of highways) H.z = liftWater(H.pts, null, 40);
  // an open end lands on a main road on the ground, so a bridge approach near it comes down to meet it
  for (const H of highways) { const c = cumLen(H.pts), L = c[c.length - 1]; H.z = H.z.map((z, i) => z * Math.min(H.t0 ? 1 : ease(clamp(c[i] / 400, 0, 1)), H.t1 ? 1 : ease(clamp((L - c[i]) / 400, 0, 1)))); }
  // a raised highway (elevatedTo) stays up on its viaduct from the river it crosses before that point, and
  // comes back down to the ground just before it
  for (const H of highways) if (H.elevTo) {
    const P = H.pts, c = cumLen(P), sE = nearestS(P, c, H.elevTo[0], H.elevTo[1]);
    let iw = -1; for (let i = 0; i < P.length; i++) if (c[i] < sE && isWater(P[i][0], P[i][1])) iw = i;
    if (iw < 0) continue;
    for (let i = iw; i < P.length; i++) { const dE = sE - c[i]; if (dE <= 0) break; H.z[i] = Math.max(H.z[i], dE > 800 ? ELEV_H : ELEV_H * ease(dE / 800)); }
  }
  // ----- the highway plan, built (GEO.hwPlan): embankments, viaducts, open cuts, tunnels and park lids -----
  // Each stretch of a planned type gets its height (PLAN_Z); the climb in or out (PLAN_GRADE, then smoothed)
  // happens inside the stretch, so it never spills onto its neighbours. Where it would get in the way of flow it
  // gives way: round every diamond interchange (where one will be, worked out as the interchanges below do) a
  // cut, tunnel or lid comes back up to the ground, so the ramps meet the streets at street level; a bank or
  // viaduct carries on over an exit inside it (its ramps come down to the street) and stops short of one beside
  // it; and every highway junction and open end stays on the ground, as built before. Bridges keep their own
  // height (the higher of the two counts). Results per point: H.plan (the type it was built as), and in world:
  // tunSegs (roofed stretches of middle line, lid true for a park lid) and embSegs (stretches on a bank).
  W.tunSegs = []; W.embSegs = []; W.planZones = []; // (planZones: what made a stretch give way, for the tests)
  const exitsOf = H => {
    const c = cumLen(H.pts), LH = c[c.length - 1], out = [];
    for (const a of arts) for (const x of crossings(a.pts, H.pts)) {
      const sH = x[1], ca = cumLen(a.pts), La = ca[ca.length - 1];
      if (sH < 1100 || sH > LH - 1100 || x[0] < 620 || x[0] > La - 620 || isWater(x[2], x[3])) continue;
      if (nearWater(x[2], x[3], 1400) && skew(a.pts, x[0], H.pts, sH) < 1.35) continue;
      if (hwJ.some(j => Math.hypot(j.x - x[2], j.y - x[3]) < (j.cross ? 2600 : j.hand ? 3000 : 1200))) continue;
      if (a.plan && !keptIx.some(k => k.H === H && Math.hypot(k.x - x[2], k.y - x[3]) < 300)) continue;
      if (H.raw.opt.deck) { const D = H.raw.opt.deck, A = U(D.from), B = U(D.to), d0 = nearestS(H.pts, c, A[0], A[1]), d1 = nearestS(H.pts, c, B[0], B[1]) + D.hold + D.fall; if (sH > d0 - 900 && sH < d1 + 900) continue; }
      if (!out.some(q => Math.abs(q - sH) < 1500)) out.push(sH);
    }
    return out;
  };
  for (const H of highways) {
    const spec = GEO.hwPlan[H.name]; if (!spec) continue;
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], n = P.length, T = new Float32Array(n), kind = new Array(n).fill('');
    H.land = new Uint8Array(n); // a landmark bridge (a cable-stayed one, see W.arches)
    for (const [f0, f1, type] of spec) for (let i = 0; i < n; i++) if (c[i] >= f0 * L && c[i] <= f1 * L) { T[i] = PLAN_Z[type] || 0; kind[i] = type in PLAN_Z ? type : ''; if (type === 'landmark') H.land[i] = 1; }
    const flatZone = (s0, s1, keep, why) => { W.planZones.push({ name: H.name, s0: Math.round(s0), s1: Math.round(s1), why }); for (let i = 0; i < n; i++) if (c[i] >= s0 && c[i] <= s1) { if (keep && T[i] > 0) continue; T[i] = 0; kind[i] = ''; } };
    for (const sE of exitsOf(H)) {
      let i = 0; while (i < n - 1 && c[i] < sE) i++;
      if (T[i] > 0) { const h = T[i], k = kind[i]; for (let j = 0; j < n; j++) if (Math.abs(c[j] - sE) < 1150 + h / PLAN_GRADE) { T[j] = h; kind[j] = k; } }
      else flatZone(sE - 1150, sE + 1150, false, 'exit');
    }
    for (const j of hwJ) { const sq = nearestS(P, c, j.x, j.y), q = sampleP(P, c, sq); if (Math.hypot(q[0] - j.x, q[1] - j.y) < 400) { const R = j.cross ? 2600 : j.hand ? (j.E === H ? 1200 : 3000) : 2000; flatZone(sq - R, sq + R, false, 'junction'); } }
    if (!H.t0) flatZone(-1, 1200, false, 'end');
    if (!H.t1) flatZone(L - 1200, L + 1, false, 'end');
    // the climbs, kept inside each stretch: up = the lowest of (height there + the grade times the distance)
    const up = new Float32Array(n), dn = new Float32Array(n);
    for (let i = 0; i < n; i++) { let u = Math.max(0, T[i]), d = Math.min(0, T[i]); for (let j = 0; j < n; j++) { const g = PLAN_GRADE * Math.abs(c[i] - c[j]); if (g > 60) continue; u = Math.min(u, Math.max(0, T[j]) + g); d = Math.max(d, Math.min(0, T[j]) - g); } up[i] = u; dn[i] = d; }
    // eased: two passes of a running average over about 300 units
    const smooth = A => { for (let it = 0; it < 2; it++) { const B = A.slice(); for (let i = 0; i < n; i++) { let sum = 0, w = 0; for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { sum += B[j]; w++; } A[i] = sum / w; } } };
    smooth(up); smooth(dn);
    H.plan = kind; H.roof = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const base = H.z[i];
      H.z[i] = Math.max(base, up[i]) + (base < 1 ? dn[i] : 0);
      if ((kind[i] === 'tunnel' || kind[i] === 'lid') && dn[i] < PLAN_Z.tunnel + 3) H.roof[i] = 1;
    }
    for (let i = 0; i + 1 < n; i++) {
      const sg = [P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]];
      if (H.roof[i] && H.roof[i + 1]) W.tunSegs.push([...sg, kind[i] === 'lid' ? 1 : 0]);
      if (kind[i] === 'embankment' && kind[i + 1] === 'embankment' && up[i] > 2) W.embSegs.push(sg);
    }
  }
  const hzAt = (H, s) => { if (!H.z) return 0; const c = cumLen(H.pts); let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; return lerp(H.z[i], H.z[i + 1], clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1)); };
  // where two interstates cross, the later one in the list flies over the earlier one, unless the earlier one is
  // up on its viaduct there: then the later one passes under it on the ground
  highways.forEach((H, j) => {
    const ups = [];
    for (let i = 0; i < j; i++) for (const c of crossings(H.pts, highways[i].pts)) {
      H.over.push(c[0]); highways[i].over.push(c[1]);
      if (hzAt(highways[i], c[1]) < 20) ups.push({ s: c[0], flat: (HW_HALF + 40) * skew(H.pts, c[0], highways[i].pts, c[1]), ramp: 820, h: 52 });
    }
    if (ups.length) { const c2 = cumLen(H.pts); H.z = H.z.map((z, k) => { const l = liftAt(c2[k], ups, HW_HALF + 40, 820, 52); return l > 0 ? Math.max(z, l) : z; }); }
  });
  // a point under a highway that is on the ground (the roof of a tunnel under it)
  // the double-deck (GEO option deck): where each carriageway is and how high, point by point. dEB and dWB are
  // the offsets of the forward (eastbound, side 1) and reverse (westbound, side -1) carriageways from the middle
  // line, to the right of the highway's direction; normally +HW_OFF and -HW_OFF. On the deck westbound sits right
  // under eastbound (both at +HW_OFF). The middle height H.z becomes the lower of the two, which is what roads
  // crossing underneath must clear.
  for (const H of highways) {
    const D = H.raw.opt.deck; if (!D) continue;
    const P = H.pts, c = cumLen(P), n = P.length, A = U(D.from), B = U(D.to);
    const s0 = nearestS(P, c, A[0], A[1]), s1 = nearestS(P, c, B[0], B[1]), cl = v => clamp(v, 0, 1);
    H.deckS = [s0, s1, s1 + D.hold + D.fall];
    const dE = [], dW = [], zE = [], zW = [];
    for (let i = 0; i < n; i++) {
      const s = c[i], base = H.z[i];
      let de = HW_OFF, dw = -HW_OFF, ze = base, zw = base;
      if (s >= s0 && s < s0 + D.up) {
        // climbing on: eastbound up first, beside westbound; then westbound slides under it and climbs
        const u = (s - s0) / D.up;
        ze = Math.max(base, D.high * ease(cl(u / 0.6)));
        dw = -HW_OFF + 2 * HW_OFF * ease(cl((u - 0.35) / 0.65));
        zw = Math.max(base, D.low * ease(cl((u - 0.5) / 0.5)));
      } else if (s >= s0 + D.up && s < s1 - D.down) { dw = HW_OFF; ze = Math.max(base, D.high); zw = Math.max(base, D.low); }
      else if (s >= s1 - D.down && s < s1) {
        // coming off: westbound slides out from under first, then eastbound comes down to its level
        const u = (s1 - s) / D.down;
        dw = -HW_OFF + 2 * HW_OFF * ease(cl((u - 0.45) / 0.55));
        ze = Math.max(base, D.low + (D.high - D.low) * ease(cl(u / 0.45)));
        zw = Math.max(base, D.low);
      } else if (s >= s1 && s < s1 + D.hold + D.fall) {
        const h = s - s1, k = h < D.hold ? 1 : ease(cl(1 - (h - D.hold) / D.fall));
        ze = zw = Math.max(base, D.low * k);
      }
      dE.push(de); dW.push(dw); zE.push(ze); zW.push(zw);
      H.z[i] = Math.max(base, Math.min(ze, zw));
    }
    H.deckP = { dE, dW, zE, zW };
  }
  // a stretch of a highway that is on its double-deck (where there is no median between its carriageways)
  const onDeck = (H, s) => !!H.deckS && s >= H.deckS[0] && s <= H.deckS[1];
  // Where a main road crosses a highway that is on the ground, the highway dips into a shallow cutting under it
  // and the road only climbs a little over it (DIP_OVER - HW_DIP). Here the crossings that could dip are picked
  // (W.dipCand): not near a highway's end, the water, another interstate or the double-deck, where the highway
  // stays level for its bridges; the dips themselves are made once every ramp is laid (below), where no ramp
  // runs over the lanes too close by. world.hwDips lists the ones made, world.dipSkip the rest and why.
  W.hwDips = []; W.dipSkip = []; W.dipCand = [];
  for (const H of highways) {
    const c = cumLen(H.pts), LH = c[c.length - 1];
    for (const a of arts) {
      if (a.bridge) continue;
      for (const x of crossings(a.pts, H.pts)) {
        const sA = x[0], sH = x[1], sk = skew(a.pts, sA, H.pts, sH);
        if (sk > 1.6) { W.dipSkip.push({ why: 'skew', x: x[2], y: x[3], H, a }); continue; } // a shallow slanting crossing would need a very long dip
        // the highway stays right down wherever its lanes are under the road's deck: along the highway that is
        // both their widths times the skew, plus how far the slant carries the road across the highway
        const half = (a.lanes || 2) * RK.avenue.laneW + RK.avenue.median / 2, cot = Math.sqrt(Math.max(0, sk * sk - 1));
        const flat = (half + CARR_HALF + 10) * sk + (HW_OFF + CARR_HALF + 10) * cot + 10, core = (half + 14) * sk + (HW_OFF + CARR_HALF + 10) * cot, reach = flat + DIP_SLOPE;
        const why = sH < reach + (H.t0 ? 900 : 300) || sH > LH - reach - (H.t1 ? 900 : 300) ? 'end' : nearWater(x[2], x[3], 1400) ? 'water' : H.over.some(o => Math.abs(o - sH) < reach + 900) ? 'over' : H.deckS && sH > H.deckS[0] - reach - 900 && sH < H.deckS[2] + reach + 900 ? 'deck' : '';
        if (why) { W.dipSkip.push({ why, x: x[2], y: x[3], H, a }); continue; }
        W.dipCand.push({ H, a, sA, sH, flat, core, x: x[2], y: x[3] });
      }
    }
  }
  const nearDip = (H, s, m) => W.hwDips.some(q => q.H === H && Math.abs(q.sH - s) < q.flat + DIP_SLOPE + m);
  // the stretches where the median barrier stops, so a car can cross to the other side (H.gaps, [from, to]
  // along the highway): long ones, every MED_GAP_EVERY or so, on the ground or raised (the median has a floor
  // there), but never near an end, a highway junction, a road crossing (its pier stands in the median), a dip,
  // the water or the double-deck
  for (const H of highways) {
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], X = arts.flatMap(a => crossings(a.pts, P).map(x => x[1]));
    H.gaps = [];
    const okAt = s => {
      if (s < 1500 || s > L - 1500 || onDeck(H, s) || (H.deckS && s > H.deckS[0] - 600 && s < H.deckS[2] + 600) || nearDip(H, s, 250)) return false;
      if (X.some(x => Math.abs(x - s) < 650)) return false;
      const p = sampleP(P, c, s);
      if (hwJ.some(j => Math.hypot(j.x - p[0], j.y - p[1]) < 1800) || nearWater(p[0], p[1], 300)) return false;
      return true;
    };
    for (let s = 3000; s < L - 1500; s += MED_GAP_EVERY) {
      for (let d = 0; d <= 2000; d += 100) {
        const a = s + d - MED_GAP / 2, b = s + d + MED_GAP / 2;
        let ok = true; for (let q = a; q <= b && ok; q += 50) ok = okAt(q);
        if (ok) { H.gaps.push([a, b]); break; }
      }
    }
  }
  const inGap = (H, s) => H.gaps.some(g => s > g[0] && s < g[1]);
  // each interstate's middle line and what it is built as at each point, for the city map's highway layer:
  // 'bridge' (over a river or climbing to it), 'elevated' (a long raised run: the viaduct), 'flyover' (a short
  // raised run: over another interstate) or 'ground'; the dips under main roads become 'sunken' once they are made
  W.hwLines = highways.map(H => {
    const P = H.pts, c = cumLen(P), z = H.z || P.map(() => 0), n = P.length, cls = new Array(n).fill('ground');
    const wet = P.map(p => isWater(p[0], p[1]));
    for (let i = 0; i < n; ) {
      if (z[i] <= 1) { i++; continue; }
      let j = i; while (j + 1 < n && z[j + 1] > 1) j++;
      // within 900 of the water it is the bridge and its approach; the rest of the run by its length
      const kind = c[j] - c[i] > 2500 ? 'elevated' : 'flyover';
      for (let k = i; k <= j; k++) { let w = false; for (let m = i; m <= j && !w; m++) if (wet[m] && Math.abs(c[m] - c[k]) < 900) w = true; cls[k] = w ? 'bridge' : kind; }
      i = j + 1;
    }
    // what the plan built: a bank, a cut, a tunnel or a lid, a landmark bridge
    for (let i = 0; i < n; i++) {
      const k = H.plan ? H.plan[i] : '';
      if (z[i] < -1) cls[i] = H.roof && H.roof[i] ? (k === 'lid' ? 'lid' : 'tunnel') : 'sunken';
      else if (k === 'embankment' && z[i] > 1 && cls[i] !== 'bridge') cls[i] = 'embankment';
      if (H.land && H.land[i] && cls[i] === 'bridge') cls[i] = 'landmark';
    }
    if (H.deckS) for (let i = 0; i < n; i++) if (c[i] >= H.deckS[0] && c[i] <= H.deckS[1]) cls[i] = 'doubledeck';
    return { name: H.name, pts: P.map(p => [p[0], p[1]]), cls, deckS: H.deckS || null };
  });
  await gmark('hwProfile');
  // main roads go over the highways (or under a raised one, or through a tunnel beside a river); some
  // crossings get a full interchange with on and off ramps
  const inter = [];
  W.overX = []; // every main road crossing over a highway, for the pier in the median under it
  // where other main roads meet or cross a main road near s (within R): a slope over or under a highway has to
  // be back at ground level before it gets there, or the junction would have a step in it
  const artBox = new Map(); for (const b of arts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of b.pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } artBox.set(b, [x0, y0, x1, y1]); }
  const junctionsNear = (a, s, R) => {
    const ca = cumLen(a.pts), W0 = a.pts.filter((q, i) => Math.abs(ca[i] - s) < R + 60), out = (a.cuts || []).filter(c => Math.abs(c - s) < R);
    if (W0.length < 2) return out;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of W0) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    for (const b of arts) { if (b === a) continue; const B = artBox.get(b); if (B[0] > x1 + 10 || B[2] < x0 - 10 || B[1] > y1 + 10 || B[3] < y0 - 10) continue;
      for (const c of crossings(W0, b.pts)) out.push(nearestS(a.pts, ca, c[2], c[3]));
      for (const q of [b.pts[0], b.pts[b.pts.length - 1]]) if (q[0] > x0 - 10 && q[0] < x1 + 10 && q[1] > y0 - 10 && q[1] < y1 + 10) { const sq = nearestS(a.pts, ca, q[0], q[1]), r = sampleP(a.pts, ca, sq); if (Math.hypot(r[0] - q[0], r[1] - q[1]) < 12) out.push(sq); } }
    return out;
  };
  // a lift or dip at s with a flat top of fl: the longest slope (up to want, at least 140) that ends before a junction
  const slopeRoom = (a, s, fl, want) => { let r = want; for (const j of junctionsNear(a, s, fl + want + 60)) { const d = Math.abs(j - s); if (d > fl + 5) r = Math.min(r, d - fl - 40); } return Math.max(140, r); };
  for (const a of arts) {
    const ca = cumLen(a.pts), lifts = [], dips = [];
    for (const H of highways) {
      for (const c of crossings(a.pts, H.pts)) {
        const sA = c[0], sH = c[1], Lh = cumLen(H.pts), LH = Lh[Lh.length - 1];
        if (sH < 450 || sH > LH - 450) continue; // the highway's own end, where it joins this road
        const zH = hzAt(H, sH);
        // next to a river, where the highway is still on the ground: the road goes down into a tunnel under it
        // (only where it crosses at a fair angle: a cutting crossing at a shallow slant would run along under the
        // highway's lanes, so there the road goes over instead)
        // over a highway's tunnel or park lid the road just crosses on the ground (its roof)
        if (zH < -20) { let all = true; const ca0 = cumLen(a.pts); for (let k = -1; k <= 1.001 && all; k += 0.125) { const q = sampleP(a.pts, ca0, sA + k * (HW_HALF + 80) * skew(a.pts, sA, H.pts, sH)); for (const o of [-1, 0, 1]) if (!hwRoofAt(q[0] - q[3] * o * ((a.lanes || 2) * 36 + 10), q[1] + q[2] * o * ((a.lanes || 2) * 36 + 10))) all = false; } if (all) continue; }
        if (zH < 6 && zH > -3 && !a.bridge && nearWater(c[2], c[3], 1400) && skew(a.pts, sA, H.pts, sH) < 1.35) { const k = skew(a.pts, sA, H.pts, sH), fl = (HW_HALF + 80) * k; dips.push({ s: sA, k, fl, room: slopeRoom(a, sA, fl, 380) }); continue; }
        // under a raised highway the road stays on the ground; otherwise it goes up and over
        // the deck clears the highway by DEPTH_OVER even where the highway itself is climbing onto a bridge, all
        // the way across, however slanting the crossing; a higher deck gets a longer slope
        let lift = null, dipR = 0;
        // under a highway up on its embankment (too low to pass under on the ground) the road dips into a short
        // open cut, so the two still clear each other by DIP_OVER
        if (zH >= 14 && zH < DIP_OVER + 4 && !a.bridge) { const k = skew(a.pts, sA, H.pts, sH); let zLo = zH; for (let t = -1; t <= 1; t += 0.25) zLo = Math.min(zLo, hzAt(H, sH + t * (HW_HALF + 22) * k)); const d = Math.max(8, DIP_OVER + 2 - zLo), room = slopeRoom(a, sA, (HW_HALF + 40) * k, 380); dips.push({ s: sA, k, room, d }); dipR = (HW_HALF + 40) * k + room; }
        if (zH < 14) {
          const sk = skew(a.pts, sA, H.pts, sH); let zTop = zH; for (let k = -1; k <= 1; k += 0.25) zTop = Math.max(zTop, hzAt(H, sH + k * (HW_HALF + 22) * sk));
          const h = DEPTH_OVER + zTop, fl = (HW_HALF + 22) * sk; lift = { s: sA, flat: fl, ramp: slopeRoom(a, sA, fl, 268 * h / DEPTH_OVER), h }; lifts.push(lift);
        }
        if (lift) W.overX.push({ H, a, sA, sH, x: c[2], y: c[3] });
        if (H.over.some(o => Math.abs(o - sH) < 1100)) continue;
        const nearEnd = !H.closed && (sH < 1100 || sH > LH - 1100);
        // a highway junction is there; a cloverleaf needs room all round for its outer ramps
        if (hwJ.some(j => Math.hypot(j.x - c[2], j.y - c[3]) < (j.cross ? 2600 : j.hand ? 3000 : 1200))) continue;
        if (H.deckS && sH > H.deckS[0] - 900 && sH < H.deckS[2] + 900) continue; // no exits off the double-deck
        if (a.plan && !keptIx.some(k => k.H === H && Math.hypot(k.x - c[2], k.y - c[3]) < 300)) continue; // a planned road just goes over
        const nearArtEnd = sA < 620 || sA > ca[ca.length - 1] - 620;
        if (!nearEnd && !nearArtEnd && !isWater(c[2], c[3]) && !inter.some(q => q.H === H && Math.abs(q.sH - sH) < 1500 && (!H.closed || true))) inter.push({ H, sH, a, sA, x: c[2], y: c[3], reach: lift ? lift.flat + lift.ramp : dipR });
      }
    }
    // a tunnel's slopes are long and gentle, but short enough to be back at the ground before the road ends
    const La = ca[ca.length - 1], flatT = HW_HALF + 40;
    const dipAt = sq => { let z = 0; for (const { s: c0, k, room: jr, d: D0, fl: F0 } of dips) { const D = D0 || TUNNEL_D, fl = F0 || flatT * k, d = Math.abs(sq - c0), room = sq >= c0 ? La - c0 : c0, ramp = Math.min(jr, clamp(room - fl - 40, 120, 380)); z = Math.max(z, d < fl ? D : d < fl + ramp ? D * ease(1 - (d - fl) / ramp) : 0); } return z; };
    a.dz = a.pts.map((p, i) => dipAt(ca[i]));
    a.z = a.pts.map((p, i) => liftAt(ca[i], lifts, HW_HALF + 22, 268, DEPTH_OVER) - a.dz[i]);
    a.lifts = lifts;
  }
  // an interstate over a river gets a steel through-arch over the water: from just before one bank to
  // just past the other, for each river it crosses (world.arches: the highway's middle line over that stretch,
  // with its deck height)
  W.arches = [];
  for (const H of highways) {
    const P = H.pts, wet = P.map(p => isWater(p[0], p[1]));
    for (let i = 0; i < P.length; i++) {
      if (!wet[i] || (i > 0 && wet[i - 1])) continue;
      let k = i; while (k + 1 < P.length && (wet[k + 1] || (k + 3 < P.length && wet[k + 3]))) k++;
      const a = Math.max(0, i - 2), b = Math.min(P.length - 1, k + 2);
      // a landmark bridge in the plan (other than I-64's double-deck, whose arch is its landmark) is cable-stayed:
      // I-70's with two H-shaped towers, any other with one mast down the median
      const mid = (a + b) >> 1, style = H.land && H.land[mid] && H.name !== 'I-64' ? (H.name === 'I-70' ? 'cable2' : 'cable1') : 'arch';
      // (which real bridge it is: id, the key of its model in BRIDGE, 08b_models.js and the 08bz_br_*.js files)
      const pm = P[mid], river = W.rivers.reduce((b, r) => { const d = Math.min(...r.mid.map(q => Math.hypot(q[0] - pm[0], q[1] - pm[1]))); return d < b[1] ? [r.name, d] : b; }, ['', 1e18])[0];
      const id = { 'I-70 Missouri': 'blanchette', 'I-70 Mississippi': 'musial', 'I-270 Mississippi': 'chainrocks', 'I-64 Missouri': 'boone', 'I-64 Mississippi': 'poplar' }[H.name + ' ' + river] || null;
      const A = { pts: P.slice(a, b + 1).map(p => p.slice()), z: H.z.slice(a, b + 1), half: HW_OFF + RK.carriage.lanes * RK.carriage.laneW / 2 + RK.carriage.shoulder + 14, style, id, hw: H.name, river };
      // (on the double-deck: each deck's offset from the middle line, right of the way the highway runs, and its height)
      if (H.deckP) A.dd = { dE: H.deckP.dE.slice(a, b + 1), dW: H.deckP.dW.slice(a, b + 1), zE: H.deckP.zE.slice(a, b + 1), zW: H.deckP.zW.slice(a, b + 1) };
      W.arches.push(A);
      i = k;
    }
  }
  for (const a of arts) if (a.bridge) a.z = liftWater(a.pts, a.z, 36);
  // carriageways: one-way roads either side of each highway's middle; the open highway tapers in at its ends
  const polys = []; // every road before the graph is built: { pts, z, kind, name, cuts: [s], noX, cul0, cul1 }
  const carr = [];
  for (const H of highways) {
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], n = P.length;
    for (const side of [1, -1]) {
      const pts = [], zs = [];
      for (let i = 0; i < n; i++) {
        const a = H.closed ? P[(i - 1 + n - 1) % (n - 1)] : P[Math.max(0, i - 1)], b = H.closed ? P[(i + 1) % (n - 1)] : P[Math.min(n - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        // an end on another highway (t0, t1) keeps its full width: ramps carry on from it
        const d = H.closed ? HW_OFF : HW_OFF * Math.min(1, H.t0 ? 1 : ease(clamp(c[i] / 640, 0, 1)), H.t1 ? 1 : ease(clamp((L - c[i]) / 640, 0, 1)));
        // on the double-deck the carriageways follow their own offsets and heights
        const dd = H.deckP ? (side > 0 ? H.deckP.dE[i] : -H.deckP.dW[i]) * Math.min(1, d / HW_OFF) : d;
        pts.push([P[i][0] - ty * dd * side, P[i][1] + tx * dd * side]); zs.push(H.deckP ? (side > 0 ? H.deckP.zE[i] : H.deckP.zW[i]) : H.z ? H.z[i] : 0);
      }
      if (side < 0) { pts.reverse(); zs.reverse(); }
      if (H.closed) pts[pts.length - 1] = pts[0].slice();
      const cp = { pts, z: zs, kind: 'carriage', name: H.name, cuts: [], noX: true, H, side, closed: H.closed };
      polys.push(cp); carr.push(cp);
    }
  }
  // diamond interchanges. On each side the off ramp leaves the right lane well before the main road and
  // eases out sideways, staying beside the highway, until it meets the main road at a junction with lights;
  // the on ramp mirrors it after the main road. Ramps never cross the lanes they leave.
  const ramps = [];
  W.elevRamps = [];
  let exitNo = 1;
  const smooth = t => t * t * (3 - 2 * t);
  for (const q of inter) {
    const aCum = cumLen(q.a.pts), A = sampleP(q.a.pts, aCum, q.sA);
    for (const cp of carr) {
      if (cp.H !== q.H) continue;
      const cc = cumLen(cp.pts), Lc = cc[cc.length - 1], sC = nearestS(cp.pts, cc, q.x, q.y), Cm = sampleP(cp.pts, cc, sC);
      const nx = -Cm[3], ny = Cm[2]; // right of travel
      const sign = (A[2] * nx + A[3] * ny) >= 0 ? 1 : -1;
      // the junction on the main road is past the foot of its slope over the highway, on level road
      const sT = q.sA + sign * Math.max(470, q.reach + 50), Tp = sampleP(q.a.pts, aCum, sT);
      if (isWater(Tp[0], Tp[1])) continue;
      const sTp = nearestS(cp.pts, cc, Tp[0], Tp[1]), Cp = sampleP(cp.pts, cc, sTp);
      const lat = (Tp[0] - Cp[0]) * -Cp[3] + (Tp[1] - Cp[1]) * Cp[2];
      if (lat < 220) continue; // the main road crosses at too shallow an angle for ramps
      const s0 = sTp - 780, s1 = sTp + 780;
      if (s0 < 350 || s1 > Lc - 350) continue;
      // no ramps near the water or up on a raised stretch of the highway
      let bad = false;
      for (let sq = s0 - 200; sq <= s1 + 200 && !bad; sq += 60) { const P = sampleP(cp.pts, cc, sq); for (const d of [0, lat * 0.5, lat]) if (isWater(P[0] - P[3] * d, P[1] + P[2] * d)) bad = true; }
      // on a raised stretch (all of it up on the viaduct) the ramps come down to the ground; on a stretch that
      // is partly raised (a bridge approach) there are no ramps
      let elev = false;
      if (cp.z) { let lo = 1e9, hi = 0; for (let i = 0; i < cp.pts.length; i++) if (cc[i] > s0 - 100 && cc[i] < s1 + 100) { lo = Math.min(lo, cp.z[i]); hi = Math.max(hi, cp.z[i]); } if (hi > 1) { if (lo >= 20) elev = true; else bad = true; } }
      if (bad) continue;
      const zc = sq => { let i = 0; while (i < cc.length - 2 && cc[i + 1] < sq) i++; return lerp(cp.z[i], cp.z[i + 1], clamp((sq - cc[i]) / ((cc[i + 1] - cc[i]) || 1), 0, 1)); };
      const lw = RK.carriage.laneW, N = 30;
      const along = (sa, sb, la, lb) => { const out = []; for (let k = 0; k <= N; k++) { const t = k / N, P = sampleS(cp.pts, cc, lerp(sa, sb, t)), d = lerp(la, lb, smooth(clamp((t - 0.1) / 0.8, 0, 1))); out.push([P[0] - P[3] * d, P[1] + P[2] * d]); } return out; };
      const off = along(s0, sTp, 0, lat), on = along(sTp, s1, lat, 0); // from the lanes' middle line, so it leaves and joins along them
      const C0 = sampleP(cp.pts, cc, s0), C1 = sampleP(cp.pts, cc, s1);
      // land exactly on the main road's junction: the small miss is spread along the whole ramp, not put in
      // its last step, so there is no kink there
      const fix = (L, k0, k1, x, y) => { const ex = x - L[k1][0], ey = y - L[k1][1]; L.forEach((p, k) => { const w = smooth(clamp((k - k0) / (k1 - k0), 0, 1)); p[0] += ex * w; p[1] += ey * w; }); };
      off[0] = [C0[0], C0[1]]; fix(off, 0, N, Tp[0], Tp[1]); on[N] = [C1[0], C1[1]]; fix(on, N, 0, Tp[0], Tp[1]);
      // a ramp that would run across another main road (with no junction) is left out, and so is one that would
      // pass under this main road's own raised part (a very slanting crossing), where the deck is too low over it
      if (arts.some(b => b !== q.a && (crossings(off, b.pts).length || crossings(on, b.pts).length))) continue;
      const under = L => L.some(p => { if (Math.hypot(p[0] - Tp[0], p[1] - Tp[1]) < 140) return false; const sq = nearestS(q.a.pts, aCum, p[0], p[1]), r = sampleP(q.a.pts, aCum, sq); if (Math.hypot(r[0] - p[0], r[1] - p[1]) > 105) return false; let i = 0; while (i < aCum.length - 2 && aCum[i + 1] < sq) i++; const z = lerp(q.a.z[i], q.a.z[i + 1], clamp((sq - aCum[i]) / ((aCum[i + 1] - aCum[i]) || 1), 0, 1)); return z > 3 && z < 32; });
      if (under(off) || under(on)) continue;
      cp.cuts.push(s0, s1);
      cp.gaps = cp.gaps || []; cp.gaps.push([s0 - 60, s1 + 60]);
      q.a.cuts = q.a.cuts || []; q.a.cuts.push(sT);
      // off ramp: leaves at the highway's height and comes down to the main road; on ramp: the reverse
      // a ramp off a viaduct stays level with it until it is clear of the viaduct's deck (otherwise a car on it
      // would be held up at the deck's height and then drop), then comes down to the main road
      const offOf = t => lat * smooth(clamp((t - 0.1) / 0.8, 0, 1)), CLR = CARR_HALF + 34;
      let tOff = 0; while (tOff < 0.9 && offOf(tOff) < CLR) tOff += 0.01;
      const offZ = elev ? off.map((p, k) => zc(lerp(s0, sTp, k / N)) * (1 - smooth(clamp((k / N - tOff) / (0.97 - tOff), 0, 1)))) : null;
      const onZ = elev ? on.map((p, k) => zc(lerp(sTp, s1, k / N)) * smooth(clamp((k / N - 0.03) / (0.97 - tOff), 0, 1))) : null;
      if (elev) { offZ[N] = 0; onZ[0] = 0; W.elevRamps.push(off, on); }
      ramps.push({ pts: off, z: offZ, kind: 'ramp', name: q.a.name, cuts: [], noX: true, off: true }, { pts: on, z: onZ, kind: 'ramp', name: q.a.name, cuts: [], noX: true });
      // the green exit sign a little before the off ramp
      const sg = sampleP(cp.pts, cc, s0 - 380);
      if (W.signs.length < 32) W.signs.push({ x: sg[0], y: sg[1], dx: sg[2], dy: sg[3], len: RK.carriage.lanes * lw + 20, text: q.a.name, exit: 'EXIT ' + exitNo++, z: elev ? zc(s0 - 380) : 0, cp, s: s0 - 380 });
    }
  }
  for (const r of ramps) polys.push(r);
  await gmark('mainRoads');
  // ----- highway to highway interchanges -----
  // Every ramp is a one-way road from one carriageway to another, leaving and joining on the right. Where a
  // ramp crosses a carriageway or a ramp already laid, it rises over it (HW_CLEAR above it), easing up and
  // back down, so the ramps stack up like a real interchange. Where two highways cross: a cloverleaf, a loop
  // for each left turn and a long sweeping ramp for each right turn (laid after the loops, so it goes over
  // them where they meet). Where one ends on another: a ramp from its end to each direction of the other, and
  // from each direction of the other back onto it; the left turns fly over the other highway.
  const HW_CLEAR = 34, laid = [];
  for (const cp of carr) laid.push({ pts: cp.pts, z: cp.z || cp.pts.map(() => 0) });
  for (const r of ramps) laid.push({ pts: r.pts, z: r.z || r.pts.map(() => 0) });
  const czAt = (cp, sq) => { if (!cp.z) return 0; const cc = cp.cum || (cp.cum = cumLen(cp.pts)); let i = 0; while (i < cc.length - 2 && cc[i + 1] < sq) i++; return lerp(cp.z[i], cp.z[i + 1], clamp((sq - cc[i]) / ((cc[i + 1] - cc[i]) || 1), 0, 1)); };
  const carrAt = (cp, sq) => { const cc = cp.cum || (cp.cum = cumLen(cp.pts)); return sampleP(cp.pts, cc, sq); };
  const bez = (P0, P1, P2, P3, n) => { const o = []; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0], u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]]); } return o; };
  // opts (for the hand-laid ramps): zProf, the heights along it by hand as [[fraction, z]] (eased from one to
  // the next; the ends are always the heights of what it leaves and joins), and joinMax, how far from either
  // end it may be held level with what it leaves or joins
  const hwRamp = (pts, from, sFrom, to, sTo, name, opts) => {
    opts = opts || {};
    const P = resample(pts, 30), c = cumLen(P), L = c[c.length - 1], za = czAt(from, sFrom), zb = czAt(to, sTo);
    // the ends land exactly on the carriageways; the small miss is spread over 200 units, not put in one step
    const land = (k0, q) => { const ex = q[0] - P[k0][0], ey = q[1] - P[k0][1]; for (let k = 0; k < P.length; k++) { const d = k0 ? L - c[k] : c[k]; if (d > 200) continue; const w = ease(1 - d / 200); P[k] = [P[k][0] + ex * w, P[k][1] + ey * w]; } };
    land(0, carrAt(from, sFrom)); land(P.length - 1, carrAt(to, sTo));
    // the height: at least the straight blend from one end's height to the other's, at least HW_CLEAR over
    // everything it crosses (with a little flat top there), never steeper than RAMP_GRADE, and smoothed
    const RAMP_GRADE = 0.1, needs = [];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    for (const o of opts.zProf ? [] : laid) {
      for (let j = 0; j + 1 < o.pts.length; j++) {
        const A = o.pts[j], B = o.pts[j + 1];
        if (Math.max(A[0], B[0]) < x0 || Math.min(A[0], B[0]) > x1 || Math.max(A[1], B[1]) < y0 || Math.min(A[1], B[1]) > y1) continue;
        for (let i = 0; i + 1 < P.length; i++) {
          const r = segX(P[i], P[i + 1], A, B); if (!r) continue;
          const sc = c[i] + (c[i + 1] - c[i]) * r[0]; if (sc < 80 || sc > L - 80) continue; // where it leaves or joins
          needs.push([sc, lerp(o.z[j], o.z[j + 1], r[1]) + HW_CLEAR]);
        }
      }
    }
    // where it leaves or joins, the ramp still overlaps what it is joined to (the carriageway, or another ramp
    // fanning out from the same point): there it must be level with it, or a car on one would be lifted onto
    // the other. joinZ[k] is that height while it overlaps (null once clear); the climb starts after.
    const touches = (o, q) => o.pts.some((a, j) => j + 1 < o.pts.length && Math.abs(a[0] - q[0]) < 200 && Math.abs(a[1] - q[1]) < 200 && segDist(q[0], q[1], a[0], a[1], o.pts[j + 1][0], o.pts[j + 1][1])[0] < 6);
    // (only at about its own height there: on a double-deck both decks pass through the same point)
    const zOn = (o, q) => { let bd = 1e9, bz = 0; for (let j = 0; j + 1 < o.pts.length; j++) { const A = o.pts[j], B = o.pts[j + 1]; if (Math.abs(A[0] - q[0]) > 200 || Math.abs(A[1] - q[1]) > 200) continue; const [d, t] = segDist(q[0], q[1], A[0], A[1], B[0], B[1]); if (d < bd) { bd = d; bz = lerp(o.z[j], o.z[j + 1], t); } } return bz; };
    const touching = laid.filter(o => (touches(o, P[0]) && Math.abs(zOn(o, P[0]) - za) < 8) || (touches(o, P[P.length - 1]) && Math.abs(zOn(o, P[P.length - 1]) - zb) < 8));
    // (a carriageway is wide, so within 115 of its middle; another ramp only within 75)
    const joinZ = P.map(q => { let bd = 1e9, bz = null; for (const o of touching) for (let j = 0; j + 1 < o.pts.length; j++) { const A = o.pts[j], B = o.pts[j + 1]; if (Math.abs(A[0] - q[0]) > 200 || Math.abs(A[1] - q[1]) > 200) continue; const [d, t] = segDist(q[0], q[1], A[0], A[1], B[0], B[1]); if (d < (o.ramp ? 75 : 130) && d < bd) { bd = d; bz = lerp(o.z[j], o.z[j + 1], t); } } return bz; });
    const jm = opts.joinMax || L / 2;
    let kS = 0; while (kS + 1 < P.length && joinZ[kS + 1] !== null && c[kS + 1] < Math.min(L / 2, jm)) kS++;
    let kE = P.length - 1; while (kE - 1 > kS && joinZ[kE - 1] !== null && c[kE - 1] > Math.max(L / 2, L - jm)) kE--;
    const zS = joinZ[kS] ?? za, zE = joinZ[kE] ?? zb, cS = c[kS], cE = L - c[kE];
    let z = c.map(q => lerp(zS, zE, smooth(clamp((q - cS) / Math.max(1, L - cS - cE), 0, 1))));
    if (opts.zProf) {
      // heights by hand: the given points, with the ends at the heights of what it leaves and joins
      const pr = [[0, zS]].concat(opts.zProf.filter(q => q[0] > 0 && q[0] < 1), [[1, zE]]);
      z = c.map(q => { const t = q / L; let i = 0; while (i < pr.length - 2 && pr[i + 1][0] < t) i++; return lerp(pr[i][1], pr[i + 1][1], ease(clamp((t - pr[i][0]) / ((pr[i + 1][0] - pr[i][0]) || 1), 0, 1))); });
    } else {
      for (const [sc, need] of needs) z = z.map((v, k) => Math.max(v, need - RAMP_GRADE * Math.max(0, Math.abs(c[k] - sc) - 90)));
      z = z.map((v, k) => Math.min(v, zS + RAMP_GRADE * Math.max(0, c[k] - cS), zE + RAMP_GRADE * Math.max(0, L - c[k] - cE)));
    }
    for (let pass = 0; pass < 3; pass++) z = z.map((v, k) => (k === 0 || k === z.length - 1) ? v : (z[k - 1] + 2 * v + z[k + 1]) / 4);
    for (let k = 0; k < P.length; k++) if ((k <= kS || k >= kE) && joinZ[k] !== null) z[k] = joinZ[k];
    // round off the change from level to climbing where the overlap ends (still level where it truly overlaps)
    for (let pass = 0; pass < 8; pass++) { for (let k = kS + 1; k <= kS + 6; k++) if (k < kE && k < z.length - 1) z[k] = (z[k - 1] + 2 * z[k] + z[k + 1]) / 4; for (let k = kE - 1; k >= kE - 6; k--) if (k > kS && k > 0) z[k] = (z[k - 1] + 2 * z[k] + z[k + 1]) / 4; }
    z[0] = za; z[z.length - 1] = zb;
    from.cuts.push(sFrom); to.cuts.push(sTo);
    from.gaps = from.gaps || []; from.gaps.push([sFrom - 60, sFrom + 320]);
    to.gaps = to.gaps || []; to.gaps.push([sTo - 320, sTo + 60]);
    const zz = z.some(v => Math.abs(v) > 0.5) ? z : null;
    if (zz) W.elevRamps.push(P);
    const poly = { pts: P, z: zz, kind: 'ramp', name, cuts: [], noX: true, hwRamp: true };
    polys.push(poly); laid.push({ pts: P, z, ramp: true });
    return poly;
  };
  const right = d => [-d[1], d[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  // a point beside a carriageway (off to the right of travel), with the carriageway's direction
  const sideOf = (cp, sq, off) => { const q = sampleS(cp.pts, cp.cum || (cp.cum = cumLen(cp.pts)), sq); return [q[0] - q[3] * off, q[1] + q[2] * off, q[2], q[3]]; };
  // a line along a carriageway whose offset to the right eases from o0 to o1 (level at both ends): how a ramp
  // slides in beside the lanes or out from them
  const TAPER = 520, MERGE_OFF = 70, LEFT_OFF = 240;
  const taper = (cp, sa, sb, o0, o1) => { const out = []; for (let k = 0; k <= 20; k++) { const t = k / 20, q = sideOf(cp, lerp(sa, sb, t), lerp(o0, o1, smooth(t))); out.push([q[0], q[1]]); } return out; };
  // how far a cloverleaf's long ramps reach along each highway: as far as room allows before the next exit
  const roomAt = (H, x, y, d) => {
    let room = 3200; for (const q of inter) if (q.H === H && (q.x - x) * d[0] + (q.y - y) * d[1] > 0) room = Math.min(room, Math.hypot(q.x - x, q.y - y) - 780 - 220);
    for (const [end, p] of [[0, H.pts[0]], [1, H.pts[H.pts.length - 1]]]) if (!H['t' + end] && (p[0] - x) * d[0] + (p[1] - y) * d[1] > 0) room = Math.min(room, Math.hypot(p[0] - x, p[1] - y) - 900);
    return Math.max(560, room); }; // along H from (x, y) in direction d
  for (const J of hwJ.filter(j => j.cross)) {
    const cs = carr.filter(cp => cp.H === J.A || cp.H === J.B), loops = [], sweeps = [];
    for (const ca of cs) for (const cb of cs) {
      if (ca.H === cb.H) continue;
      // where the two carriageways cross, near the junction
      let best = null, bd = 1e9;
      for (const x of crossings(ca.pts, cb.pts)) { const d = Math.hypot(x[2] - J.x, x[3] - J.y); if (d < bd) { bd = d; best = x; } }
      if (!best || bd > 600) continue;
      const [sa, sb] = best, A = carrAt(ca, sa), B = carrAt(cb, sb), ta = [A[2], A[3]], tb = [B[2], B[3]];
      if (dot(tb, right(ta)) >= 0) continue; // only left turns here; each one's quadrant also holds a right turn
      // the loop for the left turn ca to cb: in the outer corner, right of both carriageways (after the crossing
      // along ca, before it along cb). A true circle of radius LR, its centre D from both carriageways' lines;
      // the ramp leaves ca along its line and curves smoothly onto the circle, and leaves the circle the same
      // way to join cb along its line, so there is no kink anywhere
      const sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]) || 1, na = right(ta), nb = right(tb);
      const clear = (CARR_HALF + 20) / sn + 10; // past the other carriageway's edge before the ramp leaves
      let LR = 200;
      const th = d => Math.atan2(d[1], d[0]), dir = h => [Math.cos(h), Math.sin(h)];
      let turn = th(tb) - th(ta); while (turn <= Math.PI) turn += 2 * Math.PI; while (turn > 2 * Math.PI) turn -= 2 * Math.PI; // right turn from ta to tb, 180 to 360 degrees
      let loop = null;
      // the lead-in turns through BETA on its way to the circle; its length is set so it is close to an arc
      // (length = sideways distance / tan(BETA / 2)), so it has no tight spot of its own
      // the circle's centre is Da from ca's line and Db from cb's (in an acute corner they differ): the smallest
      // pair that leaves room for both lead-ins after the crossing
      // tried from the gentlest: a loop of radius 200 with lead-ins turning 67 degrees, then steeper lead-ins and
      // smaller loops, as an acute corner needs
      const tries = []; for (let Da = 105; Da < 700; Da += 15) for (let Db = 105; Db < 700; Db += 15) tries.push([Da, Db]);
      tries.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
      for (const [LR0, BD] of [[200, 67], [200, 80], [200, 95], [200, 110], [180, 115], [160, 120], [150, 130]]) for (const [Da0, Db0] of tries) {
        if (loop) break;
        LR = LR0; const BETA = BD * Math.PI / 180, Da = LR + Da0, Db = LR + Db0;
        const al = (Db - Da * dot(na, nb)) / (dot(ta, nb) || 1e-6), C = [best[2] + ta[0] * al + na[0] * Da, best[3] + ta[1] * al + na[1] * Da];
        const onC = h => { const r = right(dir(h)); return [C[0] - r[0] * LR, C[1] - r[1] * LR]; };
        const h1 = th(ta) + BETA, h2 = th(ta) + turn - BETA, E1 = onC(h1), E2 = onC(h2);
        // where the ramp leaves ca and joins cb: far enough back that the lead-in is gentle
        const latA = dot([E1[0] - best[2], E1[1] - best[3]], na), latB = dot([E2[0] - best[2], E2[1] - best[3]], nb);
        const lf = 1 / Math.tan(BETA / 2), uA = dot([E1[0] - best[2], E1[1] - best[3]], ta) - latA * lf, uB = dot([E2[0] - best[2], E2[1] - best[3]], tb) + latB * lf;
        if (uA < clear || -uB < clear) continue;
        const A0 = carrAt(ca, sa + uA), B0 = carrAt(cb, sb + uB);
        const kA = Math.hypot(E1[0] - A0[0], E1[1] - A0[1]) * 0.42, kB = Math.hypot(E2[0] - B0[0], E2[1] - B0[1]) * 0.42, d1 = dir(h1), d2 = dir(h2);
        const pts = bez([A0[0], A0[1]], [A0[0] + A0[2] * kA, A0[1] + A0[3] * kA], [E1[0] - d1[0] * kA, E1[1] - d1[1] * kA], E1, 16);
        const nArc = Math.max(8, Math.ceil((h2 - h1) * LR / 25));
        for (let k = 1; k < nArc; k++) pts.push(onC(lerp(h1, h2, k / nArc)));
        for (const q of bez(E2, [E2[0] + d2[0] * kB, E2[1] + d2[1] * kB], [B0[0] - B0[2] * kB, B0[1] - B0[3] * kB], [B0[0], B0[1]], 16)) pts.push(q);
        loop = [pts, ca, sa + uA, cb, sb + uB];
      }
      if (loop) loops.push(loop);
      // the right turn cb to ca in the same corner: a long sweep from well before the crossing to well after
      // (each end reaches as far as there is room before the next exit on its side)
      const DfB = roomAt(cb.H, best[2], best[3], [-tb[0], -tb[1]]), DfA = roomAt(ca.H, best[2], best[3], ta);
      // It goes round the outside of the loop: it slides out to Lo beside cb, follows a true circular curve of
      // radius Rq round the corner, and slides back in onto ca. Of the shapes that fit the room on both sides and
      // keep 85 clear of the loop everywhere, the most compact is used.
      const X = [best[2], best[3]], tbN = [-tb[0], -tb[1]];
      let phi = th(ta) - th(tb); while (phi < 0) phi += 2 * Math.PI; while (phi > Math.PI) phi -= 2 * Math.PI; // right turn from tb to ta
      const det = ta[0] * -tb[1] + tb[0] * ta[1];
      let sweep = null, bestCost = 1e9;
      for (let Lo = 140; Lo <= 700 && phi > 0.2; Lo += 40) for (let Rq = 250; Rq <= 2400; Rq += 50) {
        // where the two offset lines meet, and where the curve touches each
        const rx = (nb[0] - na[0]) * Lo, ry = (nb[1] - na[1]) * Lo, u = (rx * -tb[1] + tb[0] * ry) / (det || 1e-6);
        const P0 = [X[0] + na[0] * Lo + ta[0] * u, X[1] + na[1] * Lo + ta[1] * u], tl = Rq * Math.tan(phi / 2);
        const alB = dot([P0[0] - tb[0] * tl - X[0], P0[1] - tb[1] * tl - X[1]], tb), alA = dot([P0[0] + ta[0] * tl - X[0], P0[1] + ta[1] * tl - X[1]], ta);
        const T = Lo * 2.5, needB = -alB + T, needA = alA + T;
        if (alB > -60 || alA < 60 || needB > DfB || needA > DfA || needB + needA >= bestCost) continue;
        const Pb = sideOf(cb, sb + alB, Lo), Pa = sideOf(ca, sa + alA, Lo), h = 4 / 3 * Math.tan(phi / 4) * Rq;
        const pts = taper(cb, sb + alB - T, sb + alB, 0, Lo).concat(bez([Pb[0], Pb[1]], [Pb[0] + Pb[2] * h, Pb[1] + Pb[3] * h], [Pa[0] - Pa[2] * h, Pa[1] - Pa[3] * h], [Pa[0], Pa[1]], 24).slice(1), taper(ca, sa + alA, sa + alA + T, Lo, 0).slice(1));
        if (loop) { let md = 1e9; for (const q of resample(pts, 30)) for (const w of loop[0]) md = Math.min(md, Math.abs(q[0] - w[0]) < 400 ? Math.hypot(q[0] - w[0], q[1] - w[1]) : 1e9); if (md < 85) continue; }
        sweep = [pts, cb, sb + alB - T, ca, sa + alA + T]; bestCost = needB + needA;
      }
      if (!sweep) { const S = carrAt(cb, sb - DfB), E = carrAt(ca, sa + DfA), kS = DfB * 0.62, kE = DfA * 0.62; sweep = [bez([S[0], S[1]], [S[0] + S[2] * kS, S[1] + S[3] * kS], [E[0] - E[2] * kE, E[1] - E[3] * kE], [E[0], E[1]], 40), cb, sb - DfB, ca, sa + DfA]; W.sweepFallback = (W.sweepFallback || 0) + 1; }
      sweeps.push(sweep);
    }
    for (const [pts, f, sf, t, st] of loops) hwRamp(pts, f, sf, t, st, f.H.name + ' to ' + t.H.name);
    for (const [pts, f, sf, t, st] of sweeps) hwRamp(pts, f, sf, t, st, f.H.name + ' to ' + t.H.name);
  }
  // one highway ending on another: from its end onto each direction of the other, and from each direction of
  // the other onto it; right turns first (they stay low), then the left turns over the top
  for (const J of hwJ.filter(j => !j.cross && !j.hand)) {
    const E = J.E, eIn = carr.find(cp => cp.H === E && cp.side === (J.end ? 1 : -1)), eOut = carr.find(cp => cp.H === E && cp.side === (J.end ? -1 : 1));
    // a right turn joins 1500 along; a left turn, which first has to climb over the other highway, joins 2800 along
    const os = carr.filter(cp => cp.H === J.O), todo = [];
    const inEnd = eIn.cum || (eIn.cum = cumLen(eIn.pts)), sIn = inEnd[inEnd.length - 1], Si = carrAt(eIn, sIn), So = carrAt(eOut, 0);
    for (const oc of os) {
      const oc2 = oc.cum || (oc.cum = cumLen(oc.pts)), sx = nearestS(oc.pts, oc2, J.x, J.y);
      // as far along as wanted, but only over dry, level highway (not out on a bridge or its approach)
      // and not into the reach of the next highway junction along it, whose own ramps need that stretch
      const fit = (dir, want) => { for (let d = want; d > 700; d -= 100) { let ok = true; for (let q = 0; q <= d + 300 && ok; q += 60) { const sq = sx + dir * q, pq = carrAt(oc, sq); if (sq < 700 || sq > oc2[oc2.length - 1] - 700) ok = false; if (q <= d && (isWater(pq[0], pq[1]) || czAt(oc, sq) > 1)) ok = false; if (hwJ.some(j => j !== J && Math.hypot(j.x - pq[0], j.y - pq[1]) < 1500)) ok = false; } if (ok) return d; } return 700; };
      const tO = carrAt(oc, sx), isRight = dot([tO[2], tO[3]], right([Si[2], Si[3]])) > 0, DJ = fit(1, isRight ? 1500 : 2800), DJ0 = fit(-1, dot([So[2], So[3]], right([tO[2], tO[3]])) > 0 ? 1500 : 2800);
      // onto the other highway, after the junction: the ramp comes alongside its right edge, then merges in
      // over TAPER (a gentle S, level with the lanes at both ends), so it never joins at an angle
      // A left turn, which crosses the highway on the way, comes down well out to the right of it (LEFT_OFF) and
      // slides in over a longer stretch, so it has crossed the lanes high up long before it meets them
      const T1 = carrAt(oc, sx + DJ), turn1 = dot([T1[2], T1[3]], right([Si[2], Si[3]])), o1 = turn1 < 0 ? LEFT_OFF : MERGE_OFF, tl1 = turn1 < 0 ? clamp(DJ - 500, TAPER, 1300) : TAPER;
      const M1 = sideOf(oc, sx + DJ - tl1, o1), k1 = Math.hypot(M1[0] - Si[0], M1[1] - Si[1]) * 0.42;
      todo.push({ turn: turn1, make: () => hwRamp(bez([Si[0], Si[1]], [Si[0] + Si[2] * k1, Si[1] + Si[3] * k1], [M1[0] - M1[2] * k1, M1[1] - M1[3] * k1], [M1[0], M1[1]], 50).concat(taper(oc, sx + DJ - tl1, sx + DJ, o1, 0).slice(1)), eIn, sIn, oc, sx + DJ, E.name + ' to ' + J.O.name) });
      // off the other highway, before the junction, onto this one: the mirror image, a taper out to beside it first
      const T0 = carrAt(oc, sx - DJ0), turn0 = dot([So[2], So[3]], right([T0[2], T0[3]])), o0 = turn0 < 0 ? LEFT_OFF : MERGE_OFF, tl0 = turn0 < 0 ? clamp(DJ0 - 500, TAPER, 1300) : TAPER;
      const M0 = sideOf(oc, sx - DJ0 + tl0, o0), k0 = Math.hypot(M0[0] - So[0], M0[1] - So[1]) * 0.42;
      todo.push({ turn: turn0, make: () => hwRamp(taper(oc, sx - DJ0, sx - DJ0 + tl0, 0, o0).concat(bez([M0[0], M0[1]], [M0[0] + M0[2] * k0, M0[1] + M0[3] * k0], [So[0] - So[2] * k0, So[1] - So[3] * k0], [So[0], So[1]], 50).slice(1)), oc, sx - DJ0, eOut, 0, J.O.name + ' to ' + E.name) });
    }
    todo.sort((p, q) => q.turn - p.turn); // right turns (positive) first
    for (const t of todo) t.make();
  }
  // ----- the hand-laid junctions (GEO.hwHand): every ramp placed by hand. A ramp leaves a highway's end ({ hw,
  // dir, end: true }) or its lanes at a point ({ hw, dir, at, side }: a taper out to the right or left), and
  // joins a highway's start ({ start: true }) or its lanes ({ at, side }: a taper in). dir: 'in' or 'out' for a
  // highway ending at the junction (its lanes arriving and leaving), 'EB' or 'WB' for the one it joins (the
  // way its points run, and back). via: points it passes through; z: its heights by hand. -----
  // a polyline with every corner rounded by an arc of radius r: each corner's arc is cut back to fit in half of
  // the shorter leg beside it, so neighbouring arcs never overlap; the result follows straight legs and true arcs
  const fillet = (Pl, r) => {
    // each corner wants the arc of radius r; where two corners' arcs would not both fit on the leg between them,
    // both are shrunk in proportion (a corner where the path barely turns needs almost none of the leg)
    const n = Pl.length, L = [], U = [], phi = [0], cr = [0], t = [0];
    for (let i = 0; i + 1 < n; i++) { const dx = Pl[i + 1][0] - Pl[i][0], dy = Pl[i + 1][1] - Pl[i][1], l = Math.hypot(dx, dy) || 1e-6; L.push(l); U.push([dx / l, dy / l]); }
    for (let i = 1; i + 1 < n; i++) {
      const u1 = U[i - 1], u2 = U[i];
      phi[i] = Math.acos(clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1)); cr[i] = u1[0] * u2[1] - u1[1] * u2[0];
      t[i] = phi[i] < 0.01 ? 0 : r * Math.tan(phi[i] / 2);
    }
    t.push(0);
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i + 1 < n; i++) {
      const need = t[i] + t[i + 1];
      if (need > L[i]) { const k = L[i] / need; t[i] *= k; t[i + 1] *= k; }
    }
    const out = [Pl[0]];
    for (let i = 1; i + 1 < n; i++) {
      const B = Pl[i];
      if (t[i] < 0.5) { out.push(B); continue; }
      const u1 = U[i - 1], rr = t[i] / Math.tan(phi[i] / 2), T1 = [B[0] - u1[0] * t[i], B[1] - u1[1] * t[i]];
      const nrm = cr[i] > 0 ? [-u1[1], u1[0]] : [u1[1], -u1[0]], Cc = [T1[0] + nrm[0] * rr, T1[1] + nrm[1] * rr];
      const a0 = Math.atan2(T1[1] - Cc[1], T1[0] - Cc[0]), m = Math.max(2, Math.ceil(phi[i] / 0.12));
      for (let k = 0; k <= m; k++) { const a = a0 + (cr[i] > 0 ? 1 : -1) * phi[i] * k / m; out.push([Cc[0] + Math.cos(a) * rr, Cc[1] + Math.sin(a) * rr]); }
    }
    out.push(Pl[n - 1]);
    return resample(out, 25);
  };
  const handCp = (hw, dir) => carr.find(cp => cp.H.name === hw && cp.side === (dir === 'in' || dir === 'EB' ? 1 : -1));
  for (const Rs of GEO.hwHand || []) {
    const fc = handCp(Rs.from.hw, Rs.from.dir), tc = handCp(Rs.to.hw, Rs.to.dir), fcc = fc.cum || (fc.cum = cumLen(fc.pts)), tcc = tc.cum || (tc.cum = cumLen(tc.pts));
    let head = [], tail = [], sF, sT, A0, A1;
    if (Rs.from.end) { sF = fcc[fcc.length - 1]; A0 = carrAt(fc, sF); head = [[A0[0], A0[1]]]; }
    else { const q = U(Rs.from.at), o = Rs.from.side === 'left' ? -MERGE_OFF : MERGE_OFF; sF = nearestS(fc.pts, fcc, q[0], q[1]); head = taper(fc, sF, sF + TAPER, 0, o); A0 = sideOf(fc, sF + TAPER, o); }
    if (Rs.to.start) { sT = 0; A1 = carrAt(tc, 0); tail = [[A1[0], A1[1]]]; }
    else { const q = U(Rs.to.at), o = Rs.to.side === 'left' ? -MERGE_OFF : MERGE_OFF; sT = nearestS(tc.pts, tcc, q[0], q[1]); tail = taper(tc, sT - TAPER, sT, o, 0); A1 = sideOf(tc, sT - TAPER, o); }
    // the path between: straight legs through the corner points (via), led in and out along the lanes' line
    // (k0, k1 long), every corner rounded with a true arc of radius r (as big as the legs either side allow)
    const k0 = Rs.k0 ?? 160, k1 = Rs.k1 ?? 160, mid = fillet([[A0[0], A0[1]], [A0[0] + A0[2] * k0, A0[1] + A0[3] * k0]].concat((Rs.via || []).map(U), [[A1[0] - A1[2] * k1, A1[1] - A1[3] * k1], [A1[0], A1[1]]]), Rs.r || 260);
    (W.handEnds = W.handEnds || []).push({ name: Rs.name, A0: [A0[0] / WORLD, A0[1] / WORLD, A0[2], A0[3]], A1: [A1[0] / WORLD, A1[1] / WORLD, A1[2], A1[3]] });
    hwRamp(head.slice(0, -1).concat(mid, tail.slice(1)), fc, sF, tc, sT, Rs.name, { zProf: Rs.z, joinMax: Rs.join || TAPER + 60 });
  }
  await gmark('hwRamps');
  // the dips: now that every ramp is laid, each candidate crossing dips if the highway is on the ground all
  // along it and no ramp runs over its lanes within the dip. On each side the highway is right down (HW_DIP)
  // under the road's middle (q.core), at least 4 down where the edge of its lanes passes under the edge of the
  // road's deck (q.flat), and still level (within 1) where a ramp is still over its lanes, leaving or joining;
  // the full-depth stretch (fl) and the slope (sl, DIP_SLOPE down to 240) are fitted to that on each side.
  const rampsAll = ramps.concat(polys.filter(p => p.hwRamp)), dipD = new Map();
  for (const q of W.dipCand) {
    const H = q.H, P = H.pts, c = cumLen(P), n = P.length;
    let bad = false;
    for (let i = 0; i < n && !bad; i++) if (Math.abs(c[i] - q.sH) < q.flat + DIP_SLOPE + 200 && Math.abs(H.z[i]) > 0.5) bad = true;
    const room = [1e9, 1e9];
    for (const r of rampsAll) for (const p of r.pts) {
      if (Math.abs(p[0] - q.x) > 1600 || Math.abs(p[1] - q.y) > 1600) continue;
      const sq = nearestS(P, c, p[0], p[1]), m = sampleP(P, c, sq);
      if (Math.hypot(m[0] - p[0], m[1] - p[1]) > HW_OFF + CARR_HALF + 30) continue;
      const k = sq < q.sH ? 0 : 1; room[k] = Math.min(room[k], Math.abs(sq - q.sH));
    }
    const fl = [0, 0], sl = [0, 0];
    for (const k of [0, 1]) for (let S = DIP_SLOPE; S >= 240 && !sl[k]; S -= 20) {
      const lo = Math.max(q.flat - 0.6 * S, q.core - 20), hi = Math.min(q.flat, room[k] - 0.85 * S);
      if (lo <= hi) { fl[k] = hi; sl[k] = S; }
    }
    const lf = (q.a.lifts || []).find(l => Math.abs(l.s - q.sA) < 2);
    if (bad || !lf || !sl[0] || !sl[1]) { q.why = bad ? 'raised' : !lf ? 'nolift' : 'ramps'; W.dipSkip.push(q); continue; }
    q.fl = fl; q.sl = sl;
    if (!dipD.has(H)) dipD.set(H, new Float32Array(n));
    const D = dipD.get(H);
    c.forEach((s, i) => { const u = Math.abs(s - q.sH), k = s < q.sH ? 0 : 1, S = sl[k], F = fl[k]; D[i] = Math.max(D[i], u < F ? HW_DIP : u < F + S ? HW_DIP * ease(1 - (u - F) / S) : 0); });
    // the road over it climbs only DIP_OVER - HW_DIP
    lf.h = DIP_OVER - HW_DIP; lf.ramp = slopeRoom(q.a, q.sA, lf.flat, 268);
    const ca = cumLen(q.a.pts); q.a.z = q.a.pts.map((p, i) => liftAt(ca[i], q.a.lifts, HW_HALF + 22, 268, DEPTH_OVER) - q.a.dz[i]);
    W.hwDips.push(q);
    H.gaps = H.gaps.filter(g => g[1] < q.sH - q.flat - DIP_SLOPE - 250 || g[0] > q.sH + q.flat + DIP_SLOPE + 250);
  }
  for (const [H, D] of dipD) {
    const n = H.pts.length;
    H.z = H.z.map((z, i) => z - D[i]);
    for (const cp of carr) if (cp.H === H) cp.z = cp.z.map((z, i) => z - D[cp.side > 0 ? i : n - 1 - i]);
    const HL = W.hwLines[highways.indexOf(H)]; for (let i = 0; i < n; i++) if (H.z[i] < -1 && HL.cls[i] === 'ground') HL.cls[i] = 'sunken';
  }
  // the highway at ground level, for the roof of a road's tunnel under it: never a dip, a cut, a tunnel or a lid
  // of its own, nor within 300 of one (those are open, or roofed by the ground over them)
  W.roofSegs = [];
  for (const H of highways) { const c = cumLen(H.pts), n = H.pts.length, Z = H.z || H.pts.map(() => 0); for (let i = 0; i + 1 < n; i++) { if (Z[i] >= 5 || Z[i + 1] >= 5 || nearDip(H, c[i], 300)) continue; let low = false; for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 6) && !low; j++) if (Z[j] < -0.5) low = true; if (!low) W.roofSegs.push([H.pts[i][0], H.pts[i][1], H.pts[i + 1][0], H.pts[i + 1][1]]); } }
  // a main road crossing a highway-to-highway ramp that is on the ground (or nearly) goes over it on a deck,
  // like it goes over the highway itself; a ramp flying higher was already lifted over the main road's height
  for (const a of arts) {
    const ca = cumLen(a.pts), extra = [];
    for (const r of polys) if (r.hwRamp) for (const c of crossings(a.pts, r.pts)) {
      const rc = cumLen(r.pts); let i = 0; while (i < rc.length - 2 && rc[i + 1] < c[1]) i++;
      const rz = r.z ? lerp(r.z[i], r.z[i + 1], clamp((c[1] - rc[i]) / ((rc[i + 1] - rc[i]) || 1), 0, 1)) : 0;
      if (rz < 20 && a.z[clamp(Math.round(c[0] / (ca[ca.length - 1] / (ca.length - 1))), 0, ca.length - 1)] > -1) { const h = DEPTH_OVER + rz, fl = 140 * skew(a.pts, c[0], r.pts, c[1]); extra.push({ s: c[0], flat: fl, ramp: slopeRoom(a, c[0], fl, 268 * h / DEPTH_OVER), h }); }
    }
    if (extra.length) a.z = a.z.map((z, i) => z < -0.5 ? z : Math.max(z, liftAt(ca[i], extra)));
  }
  // highway buffer: no ordinary street comes this close to a highway or a ramp
  const hwSegs = [];
  for (const H of highways) for (let i = 0; i + 1 < H.pts.length; i++) hwSegs.push([H.pts[i], H.pts[i + 1], HW_HALF + 70]);
  for (const r of ramps) for (let i = 0; i + 1 < r.pts.length; i++) hwSegs.push([r.pts[i], r.pts[i + 1], 80]);
  for (const r of polys) if (r.hwRamp) for (let i = 0; i + 1 < r.pts.length; i++) hwSegs.push([r.pts[i], r.pts[i + 1], 80]);
  for (const a of arts) for (let i = 0; i + 1 < a.pts.length; i++) if (Math.abs(a.z[i]) > 0.5 || Math.abs(a.z[i + 1]) > 0.5) hwSegs.push([a.pts[i], a.pts[i + 1], 110]);
  const HG = 512, HGN = Math.ceil(WORLD / HG), hGrid = Array.from({ length: HGN * HGN }, () => []);
  for (const s of hwSegs) {
    const x0 = Math.floor((Math.min(s[0][0], s[1][0]) - s[2]) / HG), x1 = Math.floor((Math.max(s[0][0], s[1][0]) + s[2]) / HG);
    const y0 = Math.floor((Math.min(s[0][1], s[1][1]) - s[2]) / HG), y1 = Math.floor((Math.max(s[0][1], s[1][1]) + s[2]) / HG);
    for (let y = Math.max(0, y0); y <= Math.min(HGN - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(HGN - 1, x1); x++) hGrid[y * HGN + x].push(s);
  }
  const nearHighway = (x, y, extra) => {
    const gx = Math.floor(x / HG), gy = Math.floor(y / HG);
    if (gx < 0 || gy < 0 || gx >= HGN || gy >= HGN) return false;
    for (const s of hGrid[gy * HGN + gx]) if (segDist(x, y, s[0][0], s[0][1], s[1][0], s[1][1])[0] < s[2] + (extra || 0)) return true;
    return false;
  };
  // a main road that ends without meeting another keeps its end (traffic turns round there)
  for (const a of arts) polys.push({ pts: a.pts, z: a.z, kind: 'avenue', name: a.name, cuts: a.cuts || [], allowWater: a.bridge, cul0: true, cul1: true, lanes: a.lanes || 0 });
  // Creve Coeur Airport: the runway, a taxiway beside it and an apron, with a road out to the nearest main road
  {
    const A = GEO.airport, c = U(A.at), ang = A.ang, ca = Math.cos(ang), sa = Math.sin(ang);
    const toW = (lx, ly) => [c[0] + lx * ca - ly * sa, c[1] + lx * sa + ly * ca];
    const tw = toW(0, 170), ap = toW(A.len * 0.18, 380);
    W.runways.push({ x: c[0], y: c[1], w: A.len, h: 90, a: ang, run: true }, { x: tw[0], y: tw[1], w: A.len * 0.86, h: 40, a: ang, run: false, taxi: true },
      { x: ap[0], y: ap[1], w: 560, h: 260, a: ang, run: false });
    // two short taxiways join the runway to the parallel one
    for (const lx of [-A.len * 0.4, A.len * 0.4]) { const q = toW(lx, 85); W.runways.push({ x: q[0], y: q[1], w: 40, h: 170, a: ang, run: false, taxi: true }); }
    W.places.airport = { x: ap[0], y: ap[1], a: ang, ca, sa, c, len: A.len, toW };
    // the airport road: from the apron's far side out to the closest main road
    const start = toW(A.len * 0.18 + 330, 430);
    let best = null, bd = 1e9;
    for (const a of arts) for (const q of a.pts) { const d = Math.hypot(q[0] - start[0], q[1] - start[1]); if (d < bd) { bd = d; best = q; } }
    if (best) polys.push({ pts: catmull(resample([start, [lerp(start[0], best[0], 0.5) + sa * 60, lerp(start[1], best[1], 0.5) - ca * 60], [best[0] + (best[0] - start[0]) * 0.02, best[1] + (best[1] - start[1]) * 0.02]], 40), 40, false), z: null, kind: 'street', name: A.road, cuts: [], cul0: true });
  }

  await gmark('highways');
  // ----- the neighbourhood streets beyond St. Charles (GEO.plan): laid out by hand or generated (planStreets),
  // then built like any other street. Each end that meets a road reaches 3 units past it, so the junction is found.
  W.plan = { edges: [], streets: [], towns: GEO.plan.towns.map(([name, u, v, big]) => ({ name, x: u * WORLD, y: v * WORLD, big: !!big })) };
  const planOut = planStreets(
    polys.filter(p => p.kind === 'avenue' || p.kind === 'street').map(p => ({ name: p.name, P: p.pts, w: 2 * (p.lanes || RK[p.kind].lanes) * RK[p.kind].laneW + RK[p.kind].median })),
    highways.map(H => ({ P: H.pts })),
    polys.filter(p => p.kind === 'ramp').map(p => p.pts));
  for (const st of planOut.streets) {
    const P = st.pts.map(q => q.slice()), n = P.length;
    const stretch = (i, j) => { const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], l = Math.hypot(dx, dy) || 1; P[i] = [P[i][0] + dx / l * 3, P[i][1] + dy / l * 3]; };
    if (n > 1 && !st.cul0) stretch(0, 1);
    if (n > 1 && !st.cul) stretch(n - 1, n - 2);
    polys.push({ pts: P, z: null, kind: st.kind, name: st.kind === 'rural' ? 'COUNTRY RD' : 'STREET', cuts: [], cul0: !!st.cul0, cul1: !!st.cul });
  }

  await gmark('planStreets');
  // ----- blocks: the land between the main roads and highways. Each block is filled in the style of the
  // nearest neighbourhood: streets of houses, an old town grid, shops, a campus, a park, woods or farms -----
  const inAirport = () => false, inPark = () => false;
  const RC = 64, RN = Math.ceil(WORLD / RC), reg = new Int32Array(RN * RN).fill(-1); // -1 free, -2 water or unbuilt, -3 main road, -4 left green
  const cellK = (x, y) => clamp(Math.floor(y / RC), 0, RN - 1) * RN + clamp(Math.floor(x / RC), 0, RN - 1);
  for (let cy = 0; cy < RN; cy++) for (let cx = 0; cx < RN; cx++) {
    const x = (cx + 0.5) * RC, y = (cy + 0.5) * RC;
    if (isWater(x, y) || tileAt(x, y) === SAND || !owner(x, y)) reg[cy * RN + cx] = -2;
    else if (nearHighway(x, y, 60)) reg[cy * RN + cx] = -3;
  }
  for (const a of arts) for (let i = 0; i + 1 < a.pts.length; i++) {
    const p = a.pts[i], q = a.pts[i + 1], rad = 150;
    for (let cy = Math.floor((Math.min(p[1], q[1]) - rad) / RC); cy <= Math.floor((Math.max(p[1], q[1]) + rad) / RC); cy++) for (let cx = Math.floor((Math.min(p[0], q[0]) - rad) / RC); cx <= Math.floor((Math.max(p[0], q[0]) + rad) / RC); cx++) {
      if (cx < 0 || cy < 0 || cx >= RN || cy >= RN) continue;
      const k = cy * RN + cx; if (reg[k] === -1 && segDist((cx + 0.5) * RC, (cy + 0.5) * RC, p[0], p[1], q[0], q[1])[0] < rad) reg[k] = -3;
    }
  }
  const blocks = [];
  for (let k0 = 0; k0 < RN * RN; k0++) {
    if (reg[k0] !== -1) continue;
    const id = blocks.length, st = [k0], cells = []; reg[k0] = id;
    while (st.length) {
      const k = st.pop(); cells.push(k);
      const cx = k % RN, cy = (k - cx) / RN;
      if (cx > 0 && reg[k - 1] === -1) { reg[k - 1] = id; st.push(k - 1); }
      if (cx < RN - 1 && reg[k + 1] === -1) { reg[k + 1] = id; st.push(k + 1); }
      if (cy > 0 && reg[k - RN] === -1) { reg[k - RN] = id; st.push(k - RN); }
      if (cy < RN - 1 && reg[k + RN] === -1) { reg[k + RN] = id; st.push(k + RN); }
    }
    let sx = 0, sy = 0; for (const k of cells) { sx += (k % RN + 0.5) * RC; sy += (Math.floor(k / RN) + 0.5) * RC; }
    const cx = sx / cells.length, cy = sy / cells.length;
    let ext = 0; for (const k of cells) ext = Math.max(ext, Math.hypot((k % RN + 0.5) * RC - cx, (Math.floor(k / RN) + 0.5) * RC - cy));
    const D = owner(cx, cy);
    blocks.push({ id, cells, x: cx, y: cy, ext: ext + RC, D, style: D ? D.style : 'woods' });
  }
  // small leftover blocks stay green; some small suburban blocks become little parks
  for (const bl of blocks) {
    if (bl.cells.length < 14) bl.style = 'green';
    else if ((bl.style === 'suburb' || bl.style === 'town') && bl.cells.length < 70 && R() < 0.35) bl.style = 'pocket';
  }
  const blockAt = (x, y) => { const r = reg[cellK(x, y)]; return r >= 0 ? blocks[r] : null; };
  // the style that decides what is built at a spot: its block's, or the nearest neighbourhood's
  W.styleAt = (x, y) => { const b = blockAt(x, y); if (b) return b.style; const D = owner(x, y); return D ? D.style : null; };
  // the direction of the main road nearest a point, for lining streets up with it
  const artAngle = (x, y) => {
    let bd = 1e9, ang = 0;
    for (const a of arts) for (let i = 0; i + 1 < a.pts.length; i++) { const d = segDist(x, y, a.pts[i][0], a.pts[i][1], a.pts[i + 1][0], a.pts[i + 1][1])[0]; if (d < bd) { bd = d; ang = Math.atan2(a.pts[i + 1][1] - a.pts[i][1], a.pts[i + 1][0] - a.pts[i][0]); } }
    return ang;
  };
  // a street is kept where it is inside its block; where it runs out into a main road's strip it is carried
  // on across that road, so the neighbourhood joins the road
  // the main roads' own junctions, ramp ends and highway ends: side streets keep clear of them
  const bigPts = [];
  for (let i = 0; i < arts.length; i++) {
    const A = arts[i], cA = cumLen(A.pts);
    bigPts.push(A.pts[0], A.pts[A.pts.length - 1]);
    for (const s0 of A.cuts || []) { const q = sampleP(A.pts, cA, s0); bigPts.push([q[0], q[1]]); }
    for (let j = i + 1; j < arts.length; j++) for (const c of crossings(A.pts, arts[j].pts)) bigPts.push([c[2], c[3]]);
  }
  const nearBig = (x, y, r) => bigPts.some(p => Math.abs(p[0] - x) < r && Math.abs(p[1] - y) < r && Math.hypot(p[0] - x, p[1] - y) < r);
  const addBlockStreet = (pts, bl, kind, name, cul1) => {
    const inB = p => reg[cellK(p[0], p[1])] === bl.id;
    const runs = []; let run = [];
    for (const p of pts) { if (inB(p)) run.push(p); else { if (run.length > 1) runs.push(run); run = []; } }
    if (run.length > 1) runs.push(run);
    for (const r of runs) {
      const L = cumLen(r)[r.length - 1];
      if (L < 120) continue;
      const lastIsEnd = r[r.length - 1] === pts[pts.length - 1];
      const extend = (pA, pB) => {
        // pB is the end, pA the point before it
        let dx = pB[0] - pA[0], dy = pB[1] - pA[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const out = [];
        for (let d = 40; d <= 800; d += 40) {
          const x = pB[0] + dx * d, y = pB[1] + dy * d, c = reg[cellK(x, y)];
          if (c === -2 || isWater(x, y) || nearBig(x, y, 260)) return [];
          out.push([x, y]);
          if (c !== -3 && c !== bl.id) {
            // it must meet the main road at a decent angle, not glance along it
            const aa = artAngle(pB[0] + dx * d * 0.5, pB[1] + dy * d * 0.5);
            return Math.abs(Math.sin(aa - Math.atan2(dy, dx))) > 0.62 ? out : [];
          }
          if (c === bl.id && d > 40) return [];
        }
        return [];
      };
      const tailOK = !(cul1 && lastIsEnd);
      const head = extend(r[1], r[0]).reverse(), tail = tailOK ? extend(r[r.length - 2], r[r.length - 1]) : [];
      polys.push({ pts: head.concat(r, tail), z: null, kind, name, cuts: [], cul1: cul1 && lastIsEnd });
    }
  };
  const STREETNAMES = ['OAK', 'MAPLE', 'ELM', 'CEDAR', 'PINE', 'LOCUST', 'WALNUT', 'CHESTNUT', 'CLARK', 'JEFFERSON', 'MADISON', 'BOONSLICK', 'DROSTE', 'RANDOLPH', 'KINGSBURY', 'SIBLEY', 'PERUQUE', 'DARDENNE', 'BELLEAU', 'TOWERS', 'MCCLAY', 'JUNGERMANN', 'SPENCER', 'OHMES'];
  const LN = ['WOODLAND', 'BRIARWOOD', 'MEADOW', 'HAWTHORN', 'WILLOW', 'SUNSET', 'CRESTWOOD', 'FAIRWAY', 'TIMBER', 'ASPEN', 'BIRCHWOOD', 'COUNTRY CLUB', 'LAKESIDE', 'HICKORY', 'FOXFIRE', 'QUAIL', 'PRAIRIE', 'SADDLE'];
  const loopIn = (bl, f, name) => {
    // a loop drive round the middle of a block, joined to the nearest main road
    const ang = artAngle(bl.x, bl.y), rx = bl.ext * f, ry = bl.ext * f * 0.7, loop = [];
    for (let k = 0; k <= 40; k++) { const t = k / 40 * TAU, lx = Math.cos(t) * rx, ly = Math.sin(t) * ry; loop.push([bl.x + lx * Math.cos(ang) - ly * Math.sin(ang), bl.y + lx * Math.sin(ang) + ly * Math.cos(ang)]); }
    addBlockStreet(loop, bl, 'local', name);
    let best = null, bd = 1e9;
    for (const a of arts) for (const q of a.pts) { const d = Math.hypot(q[0] - bl.x, q[1] - bl.y); if (d < bd) { bd = d; best = q; } }
    if (best) { const pts = resample([[bl.x, bl.y], best], 40); addBlockStreet(pts, bl, 'local', name.split(' ')[0] + ' ENTRANCE'); }
  };
  for (const bl of blocks) {
    const S = STYLE[bl.style];
    if (!S) continue;
    if (bl.style === 'park') {
      loopIn(bl, 0.45, bl.D.name.toUpperCase() + ' PARK DR');
      W.parks.push({ x: bl.x, y: bl.y, rx: bl.ext * 0.7, ry: bl.ext * 0.55, name: bl.D.name + ' Park' });
      W.ponds.push({ x: bl.x + Rr(-0.1, 0.1) * bl.ext, y: bl.y + Rr(-0.1, 0.1) * bl.ext, rx: bl.ext * 0.16, ry: bl.ext * 0.1, a: R() * TAU });
      continue;
    }
    if (bl.style === 'campus') { loopIn(bl, 0.5, bl.D.name.toUpperCase() + ' DR'); continue; }
    if (!S.along) continue;
    // streets line up with the nearest main road, or for suburbs often turn to a slant of their own
    const ang = bl.D && bl.D.ang !== undefined ? bl.D.ang : artAngle(bl.x, bl.y) + (bl.style === 'suburb' ? Rp([0, Math.PI / 2, Math.PI / 4, -Math.PI / 4, Math.PI / 6, -Math.PI / 6, Math.PI / 3]) : R() < 0.5 ? 0 : Math.PI / 2);
    const ca = Math.cos(ang), sa = Math.sin(ang), toW = (lx, ly) => [bl.x + lx * ca - ly * sa, bl.y + lx * sa + ly * ca];
    const gb = S.along * Rr(0.94, 1.06), ga = S.cross * Rr(0.9, 1.1), ext = bl.ext + 200;
    const A1 = S.wave * Rr(0.6, 1.2), F1 = Rr(0.0009, 0.0015), ph1 = R() * TAU, A2 = S.wave * Rr(0.3, 0.7), F2 = Rr(0.001, 0.0018), ph2 = R() * TAU;
    const o1 = R() * gb, o2 = R() * ga; // where the lines fall in the block
    const yAlong = (j, lx) => o1 + j * gb + A1 * Math.sin(lx * F1 + ph1 + j * 0.3);
    const xCross = (i, ly) => o2 + i * ga + A2 * Math.sin(ly * F2 + ph2 + i * 0.5);
    const nj = Math.ceil(ext / gb) + 1, ni = Math.ceil(ext / ga) + 1;
    const nm = () => S.kind === 'rural' ? 'RURAL RTE ' + 'ABCDEFGHJKMNPTUVWYZ'[Ri(0, 18)] : bl.style === 'suburb' ? Rp(LN) + ' DR' : Rp(STREETNAMES) + ' ST';
    for (let j = -nj; j <= nj; j++) {
      const pts = []; for (let lx = -ext; lx <= ext; lx += 40) pts.push(toW(lx, yAlong(j, lx)));
      addBlockStreet(pts, bl, S.kind, nm());
    }
    const meet = (i, j) => { let ly = o1 + j * gb; for (let k = 0; k < 5; k++) ly = yAlong(j, xCross(i, ly)); return ly; };
    for (let i = -ni; i <= ni; i++) for (let j = -nj; j < nj; j++) {
      const y0 = meet(i, j), y1 = meet(i, j + 1), r = R(), name = bl.style === 'suburb' ? Rp(LN) + Rp([' CT', ' LN', ' PL']) : Rp(STREETNAMES) + ' ST';
      const seg = (from, to, cul) => {
        const pts = [], st = to > from ? 40 : -40;
        for (let ly = from - Math.sign(st) * 24; Math.sign(st) * (to - ly) > 0; ly += st) pts.push(toW(xCross(i, ly), ly));
        if (!cul) pts.push(toW(xCross(i, to + Math.sign(st) * 24), to + Math.sign(st) * 24));
        addBlockStreet(pts, bl, S.kind, name, cul);
      };
      if (S.cul === 0 || (i % 3 === 0 && r < 0.75)) seg(y0, y1, false);
      else if (r < S.cul * 0.5) seg(y0, y0 + (y1 - y0) * 0.6, true);
      else if (r < S.cul) seg(y1, y1 - (y1 - y0) * 0.6, true);
      else if (r < S.cul + (1 - S.cul) * 0.6) seg(y0, y1, false);
    }
  }

  await gmark('districts');
  // ----- an ordinary street never crosses a highway or one of its ramps on the level: where one would (the
  // street layouts do not know every ramp), it is cut back clear of it on both sides, each new end a cul-de-sac,
  // and a leftover shorter than 120 goes. Under a viaduct high enough to pass beneath (34 or more) it carries on.
  {
    // (a main road's sunken stretches count too: a street must not run into its cut)
    const HWP = polys.filter(p => p.kind === 'carriage' || p.kind === 'ramp' || (p.kind === 'avenue' && p.z && p.z.some(v => v < -2)));
    // their pieces in a grid (each listed in every cell within reach of a street's width of it), for the
    // too-close test below
    const TG = 256, tGrid = new Map();
    for (const h of HWP) { const hh = h.kind === 'carriage' ? CARR_HALF : h.kind === 'avenue' ? (h.lanes || 2) * RK.avenue.laneW + 15 : RK.ramp.lanes * RK.ramp.laneW / 2 + RK.ramp.shoulder, r = hh + 120;
      for (let j = 0; j + 1 < h.pts.length; j++) { const A = h.pts[j], B = h.pts[j + 1];
        for (let gy = Math.floor((Math.min(A[1], B[1]) - r) / TG); gy <= Math.floor((Math.max(A[1], B[1]) + r) / TG); gy++) for (let gx = Math.floor((Math.min(A[0], B[0]) - r) / TG); gx <= Math.floor((Math.max(A[0], B[0]) + r) / TG); gx++) { const k = gy * 4096 + gx; let L = tGrid.get(k); if (!L) tGrid.set(k, L = []); L.push([h, j, hh]); } } }
    const zOn = (p, sq) => { if (!p.z) return 0; const c = p.cum2 || (p.cum2 = cumLen(p.pts)); let i = 0; while (i < c.length - 2 && c[i + 1] < sq) i++; return lerp(p.z[i], p.z[i + 1], clamp((sq - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1)); };
    for (let k = polys.length - 1; k >= 0; k--) {
      const p = polys[k];
      if (p.kind !== 'local' && p.kind !== 'street' && p.kind !== 'rural') continue;
      const K = RK[p.kind], half = (p.lanes || K.lanes) * K.laneW + (K.walk || 0), pc = cumLen(p.pts), L = pc[pc.length - 1], gaps = [];
      for (const h of HWP) if (h.kind !== 'avenue') for (const x of crossings(p.pts, h.pts)) {
        if (zOn(h, x[1]) >= 34) continue;
        const hh = h.kind === 'carriage' ? CARR_HALF : RK.ramp.lanes * RK.ramp.laneW / 2 + RK.ramp.shoulder, r = (hh + half + 40) * Math.min(2.5, skew(p.pts, x[0], h.pts, x[1]));
        gaps.push([x[0] - r, x[0] + r]);
      }
      // and where it only comes too close (an end or a bend running up against the highway's edge or its cut)
      for (let sq = 0; sq <= L; sq += 10) {
        const q = sampleP(p.pts, pc, sq);
        for (const [h, j, hh] of tGrid.get(Math.floor(q[1] / TG) * 4096 + Math.floor(q[0] / TG)) || []) {
          const A = h.pts[j], B = h.pts[j + 1], [d, t] = segDist(q[0], q[1], A[0], A[1], B[0], B[1]); if (d >= hh + half + 14) continue;
          const zh = h.z ? lerp(h.z[j], h.z[j + 1], t) : 0; if (zh >= 34 || (h.kind === 'avenue' && zh > -2)) continue;
          gaps.push([sq - 40, sq + 40]); break;
        }
      }
      if (!gaps.length) continue;
      gaps.sort((u, v) => u[0] - v[0]);
      const keep = []; let s0 = 0;
      for (const [g0, g1] of gaps) { if (g0 > s0) keep.push([s0, g0]); s0 = Math.max(s0, g1); }
      if (s0 < L) keep.push([s0, L]);
      const pieces = keep.filter(([u, v]) => v - u >= 120).map(([u, v]) => {
        const pts = [sampleP(p.pts, pc, u).slice(0, 2)]; for (let i = 0; i < p.pts.length; i++) if (pc[i] > u + 5 && pc[i] < v - 5) pts.push(p.pts[i]); pts.push(sampleP(p.pts, pc, v).slice(0, 2));
        return Object.assign({}, p, { pts, cuts: (p.cuts || []).filter(c => c > u && c < v).map(c => c - u), cul0: u > 0 ? true : p.cul0, cul1: v < L ? true : p.cul1, cum2: undefined });
      });
      polys.splice(k, 1, ...pieces);
    }
  }

  await gmark('streetTrim');
  // ----- what is built across the river (St. Louis city and county, and the Illinois side) -----
  // St. Charles builds by its neighbourhood seeds (GEO.districts, which also lay its streets out); the rest of
  // the region by a style grid (cityStyle, one cell every CSG units), worked out from how built up a spot is
  // (the same measure the plan's street grid uses: high downtown, falling away, with a bump at each town):
  // downtown towers, a mid-rise ring round downtown and round the big towns' centres, St. Louis brick rows
  // through the city, houses close together in the inner suburbs and further apart beyond, farms out in the
  // country, works along the riverfront, nothing in the marked-off zones and parks. W.styleAt asks the grid
  // wherever St. Charles has no style of its own. The plan's towns name the places (W.cityNames, districtAt).
  {
    const CSG = 256, CN = Math.ceil(WORLD / CSG), wet = new Uint8Array(CN * CN), side = new Uint8Array(CN * CN);
    for (let cy = 0; cy < CN; cy++) for (let cx = 0; cx < CN; cx++) wet[cy * CN + cx] = isWater((cx + 0.5) * CSG, (cy + 0.5) * CSG) ? 1 : 0;
    // St. Charles: the land reached from home without crossing a river; everything else is the plan's land
    const hm = U(GEO.spot.home), st0 = [Math.floor(hm[1] / CSG) * CN + Math.floor(hm[0] / CSG)];
    side[st0[0]] = 1;
    while (st0.length) { const k = st0.pop(), cx = k % CN; for (const n of [cx > 0 ? k - 1 : -1, cx < CN - 1 ? k + 1 : -1, k - CN, k + CN]) if (n >= 0 && n < CN * CN && !wet[n] && !side[n]) { side[n] = 1; st0.push(n); } }
    // how many cells from the water (up to 3)
    const wd = new Uint8Array(CN * CN).fill(9);
    for (let k = 0; k < CN * CN; k++) if (wet[k]) wd[k] = 0;
    for (let pass = 1; pass <= 3; pass++) for (let k = 0; k < CN * CN; k++) if (wd[k] === 9) { const cx = k % CN; for (const n of [cx > 0 ? k - 1 : -1, cx < CN - 1 ? k + 1 : -1, k - CN, k + CN]) if (n >= 0 && n < CN * CN && wd[n] === pass - 1) { wd[k] = pass; break; } }
    const DT = U(GEO.plan.downtown), loose = (GEO.plan.loose || []).map(([name, r]) => { const t = GEO.plan.towns.find(q => q[0] === name); return t ? [t[1] * WORLD, t[2] * WORLD, r * WORLD] : null; }).filter(Boolean);
    const towns = GEO.plan.towns.map(([name, u, v, big]) => ({ name, x: u * WORLD, y: v * WORLD, big: !!big, r: (big ? 0.05 : 0.035) * WORLD }));
    W.cityNames = towns.map(t => ({ name: t.name, x: t.x, y: t.y, r: t.r * 1.15 }));
    const zones = W.plan.zones || [], parks = W.plan.parks || [];
    const cityStyle = (x, y) => {
      if (zones.some(Z => x > Z.x0 && x < Z.x1 && y > Z.y0 && y < Z.y1)) return null;
      if (parks.some(P => ((x - P.x) / P.rx) ** 2 + ((y - P.y) / P.ry) ** 2 < 1.1)) return 'park';
      const dd = Math.hypot(x - DT[0], y - DT[1]) / WORLD;
      let u = Math.pow(clamp(1 - dd / 0.42, 0, 1), 1.3), sub = dd < GEO.plan.suburbs, core = false;
      // (a big town's centre is mid-rise; Clayton's business district reaches further)
      for (const t of towns) { const d = Math.hypot(x - t.x, y - t.y); u = Math.max(u, (t.big ? 0.6 : 0.5) * clamp(1 - d / t.r, 0, 1)); if (d < 0.08 * WORLD) sub = true; if (t.big && d < (t.name === 'Clayton' ? 0.02 : 0.009) * WORLD) core = true; }
      const k = Math.floor(y / CSG) * CN + Math.floor(x / CSG);
      // (downtown reaches west toward Union Station and north to the highway, as the real one does)
      if (dd < 0.046) return 'downtown';
      if (dd < 0.068 || core) return 'midrise';
      // (works line the rivers: a wider belt along the Mississippi, where the city's riverfront industry is)
      if ((wd[k] <= 1 || (wd[k] <= 2 && x > 0.74 * WORLD)) && u > 0.3) return 'industrial';
      if (u >= 0.62) return 'oldtown';
      if (u >= 0.36) return 'town';
      if (u >= 0.1 || sub || loose.some(l => Math.hypot(x - l[0], y - l[1]) < l[2])) return 'suburb';
      return 'farm';
    };
    const grid = new Array(CN * CN).fill(null);
    for (let cy = 0; cy < CN; cy++) for (let cx = 0; cx < CN; cx++) { const k = cy * CN + cx; if (!wet[k] && side[k] !== 1) grid[k] = cityStyle((cx + 0.5) * CSG, (cy + 0.5) * CSG); }
    const cellAt = (x, y) => clamp(Math.floor(y / CSG), 0, CN - 1) * CN + clamp(Math.floor(x / CSG), 0, CN - 1);
    W.planLandAt = (x, y) => { const k = cellAt(x, y); return side[k] !== 1 && !wet[k]; };
    // Illinois: the land reached from East St. Louis without crossing the Mississippi
    const estl = towns.find(t => t.name === 'East St. Louis');
    if (estl) {
      const s2 = [cellAt(estl.x, estl.y)]; side[s2[0]] = 2;
      while (s2.length) { const k = s2.pop(), cx = k % CN; for (const n of [cx > 0 ? k - 1 : -1, cx < CN - 1 ? k + 1 : -1, k - CN, k + CN]) if (n >= 0 && n < CN * CN && !wet[n] && !side[n]) { side[n] = 2; s2.push(n); } }
    }
    W.illinoisAt = (x, y) => side[cellAt(x, y)] === 2;
    // which of the city's building areas a point is in (BLD_AREA in 08k_bld_kit.js): downtown and industrial land by
    // style, Illinois as the Metro East, the country as Wildwood's, else the area of the nearest town or
    // neighbourhood of the plan (TOWN_AREA), with Clayton's mid-rise core its own and the rest of the city split
    // north and south of downtown
    const TOWN_AREA = { 'North City': 'northcity', 'Central West End': 'midtown', 'The Hill': 'hill', 'Tower Grove': 'southcity', 'Soulard': 'southcity', 'South City': 'southcity',
      'Earth City': 'industrial', 'Hazelwood': 'northcounty', 'Bridgeton': 'northcounty', 'Florissant': 'northcounty', 'Black Jack': 'northcounty', 'Spanish Lake': 'northcounty', 'Ferguson': 'northcounty',
      'Berkeley': 'northcounty', 'Jennings': 'northcounty', 'Bellefontaine Neighbors': 'northcounty', 'St. Ann': 'northcounty', 'Overland': 'northcounty',
      'Maryland Heights': 'westcounty', 'Creve Coeur': 'westcounty', 'Ladue': 'westcounty', 'Town and Country': 'westcounty', 'Frontenac': 'westcounty', 'Chesterfield': 'westcounty',
      'Ellisville': 'westcounty', 'Ballwin': 'westcounty', 'Manchester': 'westcounty', 'Des Peres': 'westcounty', 'Valley Park': 'westcounty',
      'Olivette': 'innerring', 'University City': 'innerring', 'Clayton': 'innerring', 'Kirkwood': 'innerring', 'Webster Groves': 'innerring', 'Brentwood': 'innerring', 'Maplewood': 'innerring', 'Shrewsbury': 'innerring',
      'Wildwood': 'wildwood', 'Eureka': 'wildwood', 'Pacific': 'wildwood',
      'Fenton': 'southcounty', 'Sunset Hills': 'southcounty', 'Crestwood': 'southcounty', 'Affton': 'southcounty', 'Mehlville': 'southcounty', 'Oakville': 'southcounty', 'Arnold': 'southcounty', 'Lemay': 'southcounty' };
    const areaGrid = new Array(CN * CN).fill(null), DTA = U(GEO.plan.downtown);
    for (let k = 0; k < CN * CN; k++) {
      const st = grid[k]; if (!st || side[k] === 1 || wet[k]) continue;
      const x = (k % CN + 0.5) * CSG, y = (Math.floor(k / CN) + 0.5) * CSG;
      let ar;
      if (st === 'industrial') ar = 'industrial';
      else if (side[k] === 2) ar = 'metroeast';
      else if (st === 'downtown') ar = 'downtown';
      else if (st === 'farm') ar = 'wildwood';
      else {
        let best = null, bd = 1e9;
        for (const t of towns) { const q = Math.hypot(x - t.x, y - t.y) / (t.big ? 1.25 : 1); if (q < bd) { bd = q; best = t; } }
        ar = best && TOWN_AREA[best.name] || (y < DTA[1] ? 'northcity' : 'southcity');
        if (best && best.name === 'St. Louis') ar = st === 'midrise' ? 'midtown' : y < DTA[1] - 0.012 * WORLD ? 'northcity' : 'southcity';
        if (best && best.name === 'Clayton' && st === 'midrise') ar = 'clayton';
      }
      areaGrid[k] = ar;
    }
    W.areaAt = (x, y) => areaGrid[cellAt(x, y)];
    // (downtown and Clayton's business district are painted paved from street to street, like St. Charles's old
    // town: a square of paving over every cell of theirs)
    W.pavedCity = [];
    for (let k = 0; k < CN * CN; k++) if (areaGrid[k] === 'downtown' || areaGrid[k] === 'clayton') W.pavedCity.push({ x: (k % CN + 0.5) * CSG, y: (Math.floor(k / CN) + 0.5) * CSG, r: CSG / 2 + 1, sq: true });
    const base = W.styleAt;
    W.blockStyleAt = base; // (St. Charles's own style only: its paved old town and its parks)
    W.styleAt = (x, y) => { const k = cellAt(x, y); return side[k] === 1 || wet[k] ? base(x, y) : grid[k]; };
  }
  // Lambert Airport (its GEO.plan.zones): its runways, taxiways and aprons are laid out in 08s_lambert.js
  // (W.airfield; the buildings and airliners are placed with the other landmarks)
  if (GEO.plan.zones.some(z => z[0] === 'Lambert Airport')) LAM.layout(W);
  // the hand-placed downtown fill round I-64's double-deck: the Mill Creek Valley railway, the drainage channel and
  // its park road, the small parks (08z_fill.js). Laid out now so the park road joins the graph and nothing is
  // built on any of it
  FILL.layout(W, polys);
  // Forest Park's own drives (Government, Fine Arts and Wells Dr), joined to the roads round and through it (08zp_forest.js)
  FP.layout(W, polys);

  // ----- the river bridges narrow to two lanes each way -----
  // At this scale three lanes and their shoulders make a bridge as wide as a city block, so every carriageway drops
  // its outer lane (the one away from the highway's middle) on the raised approach to a river bridge and takes it
  // back on the far side: NAR_TAPER units of taper at each end, all of it up on the raised road, and never where a
  // ramp runs alongside (the ramps were laid out against the full width). The carriageway's line moves in by half a
  // lane (NAR_SHIFT) while a flare the same size shrinks to nothing (e.fl, which the deck, its walls and the
  // surfaces already follow), so its edge on the middle's side stays straight and its lanes keep their places
  // (lanePoint); only the outer lane ends. cp.nar lists the stretches (s from, s to, the tapers, which way the
  // outer side is: tpS 1 the right of the way it runs, -1 the left, as on the double-deck's lower deck), cp.nb how
  // far narrowed each point is; the edges made from them get two lanes below. world.narrow keeps them for the tests.
  W.narrow = [];
  {
    const NAR_TAPER = 420, RG = 400, rGrid = new Map();
    for (const q of polys) if (q.kind === 'ramp') q.pts.forEach((p, i) => { const k = Math.floor(p[1] / RG) * 100000 + Math.floor(p[0] / RG); let L = rGrid.get(k); if (!L) rGrid.set(k, L = []); L.push(p[0], p[1], q.z ? q.z[i] : 0); });
    const rampNear = (x, y, z, r) => {
      const gx = Math.floor(x / RG), gy = Math.floor(y / RG);
      for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) {
        const L = rGrid.get(yy * 100000 + xx); if (!L) continue;
        for (let j = 0; j < L.length; j += 3) if (Math.abs(L[j + 2] - z) < 30 && Math.hypot(L[j] - x, L[j + 1] - y) < r) return true;
      }
      return false;
    };
    // (how far a point is from a highway's middle line)
    const midD = (H, x, y) => { let best = 1e9; const P = H.pts; for (let i = 0; i + 1 < P.length; i++) { if (Math.abs(P[i][0] - x) > 900 && Math.abs(P[i + 1][0] - x) > 900) continue; best = Math.min(best, segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1])[0]); } return best; };
    for (const cp of carr) {
      let P = cp.pts, Z = cp.z, n = P.length, c = cumLen(P);
      const wet = P.map(p => isWater(p[0], p[1])), busyS = [];
      P.forEach((p, i) => { if (rampNear(p[0], p[1], Z[i], CARR_HALF + 90)) busyS.push(c[i]); });
      const nearBusy = s => busyS.some(b => Math.abs(b - s) < 150);
      const st = [];
      for (let i = 0; i < n; i++) {
        if (!wet[i] || (i > 0 && wet[i - 1])) continue;
        let k = i; while (k + 1 < n && (wet[k + 1] || (k + 3 < n && wet[k + 3]))) k++;
        let a = i, b = k;
        while (a > 0 && Z[a - 1] > 2 && !nearBusy(c[a - 1]) && c[i] - c[a - 1] < 2400) a--;
        while (b < n - 1 && Z[b + 1] > 2 && !nearBusy(c[b + 1]) && c[b + 1] - c[k] < 2400) b++;
        // (a short way from the carriageway's own open end, with no ramp on the way: the taper runs the whole way from
        // that end, long and gentle, rather than short and sharp in the bend where it comes down to meet its main road;
        // the end itself stays where it was, where the two carriageways come together)
        let longA = false, longB = false;
        if (a > 0 && c[a] < 900 && !busyS.some(v => v <= c[a] + 150)) { a = 0; longA = true; }
        if (b < n - 1 && c[n - 1] - c[b] < 900 && !busyS.some(v => v >= c[b] - 150)) { b = n - 1; longB = true; }
        // (the taper needs room before the water; an end of the carriageway itself needs none)
        const tA = longA ? c[i] - 120 - c[a] : a === 0 ? 0 : Math.min(NAR_TAPER, c[i] - 120 - c[a]), tB = longB ? c[b] - c[k] - 120 : b === n - 1 ? 0 : Math.min(NAR_TAPER, c[b] - c[k] - 120);
        if (((a > 0 || longA) && tA < 200) || ((b < n - 1 || longB) && tB < 200)) { W.narrow.push({ name: cp.name, skip: true, at: P[i].slice(), roomA: c[i] - c[a], roomB: c[b] - c[k], za: Z[Math.max(0, a - 1)], zb: Z[Math.min(n - 1, b + 1)], busyA: a > 0 && nearBusy(c[a - 1]), busyB: b < n - 1 && nearBusy(c[b + 1]) }); i = k; continue; }
        // which side of the way it runs is the highway's middle (normally its left)
        const m = Math.floor((i + k) / 2), q0 = P[m], q1 = P[Math.min(n - 1, m + 1)], q2 = P[Math.max(0, m - 1)], tx = q1[0] - q2[0], ty = q1[1] - q2[1], tl = Math.hypot(tx, ty) || 1;
        const lx = ty / tl, ly = -tx / tl; // (its left, on the map)
        const tpS = midD(cp.H, q0[0] + lx * 10, q0[1] + ly * 10) < midD(cp.H, q0[0] - lx * 10, q0[1] - ly * 10) ? 1 : -1;
        st.push({ s0: c[a], s1: c[b], tA, tB, tpS });
        i = k;
      }
      if (!st.length) continue;
      // more points along the tapers, so they bend smoothly
      const want = new Set();
      for (const r of st) for (const [x0, x1] of [[r.s0, r.s0 + r.tA], [r.s1 - r.tB, r.s1]]) for (let s = x0; s <= x1 + 0.1; s += 35) want.add(Math.round(Math.min(s, x1) * 10) / 10);
      const np = [], nz = [];
      for (let i = 0; i < n; i++) {
        np.push(P[i]); nz.push(Z[i]);
        if (i + 1 < n) for (const s of [...want].filter(s => s > c[i] + 2 && s < c[i + 1] - 2).sort((x, y) => x - y)) {
          const t = (s - c[i]) / (c[i + 1] - c[i]); np.push([lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t)]); nz.push(lerp(Z[i], Z[i + 1], t));
        }
      }
      P = np; Z = nz; n = P.length; c = cumLen(P);
      const nbAt = s => { let v = 0; for (const r of st) if (s >= r.s0 - 0.5 && s <= r.s1 + 0.5) v = Math.min(r.tA ? ease(clamp((s - r.s0) / r.tA, 0, 1)) : 1, r.tB ? ease(clamp((r.s1 - s) / r.tB, 0, 1)) : 1); return v; };
      const nb = c.map(nbAt);
      // the line moves in toward the middle (normals from the line as it was)
      const moved = P.map((p, i) => {
        if (!nb[i]) return p;
        const r = st.find(r => c[i] >= r.s0 - 0.5 && c[i] <= r.s1 + 0.5), a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const lx = (b[1] - a[1]) / l, ly = -(b[0] - a[0]) / l, k = NAR_SHIFT * nb[i] * r.tpS;
        return [p[0] + lx * k, p[1] + ly * k];
      });
      // (moving the points changes the line's length a little: every junction already placed along it (cp.cuts, by
      // distance along the line) is carried over to the same point on the moved line, or every ramp past the bridge
      // would join a fraction of a unit off where it was laid out)
      const cM = cumLen(moved), remap = v => { let j = 0; while (j < n - 2 && c[j + 1] < v) j++; const t = clamp((v - c[j]) / ((c[j + 1] - c[j]) || 1), 0, 1); return cM[j] + (cM[j + 1] - cM[j]) * t; };
      cp.cuts = cp.cuts.map(remap);
      for (const r of st) { r.s0 = remap(r.s0); r.s1 = remap(r.s1); }
      cp.pts = moved; cp.z = Z; cp.nb = nb; cp.nar = st;
      for (const r of st) { cp.cuts.push(r.s0, r.s1); W.narrow.push({ name: cp.name, s0: r.s0, s1: r.s1, tA: r.tA, tB: r.tB, tpS: r.tpS, a: moved[cM.findIndex(s => s >= r.s0)].slice(), b: moved[cM.findIndex(s => s >= r.s1 - 0.5)].slice() }); }
    }
    // a bridge's steel (world.arches) stands round the two-lane width where its highway narrows over it
    for (const A of W.arches) {
      const m = A.pts[A.pts.length >> 1];
      A.narrow = carr.some(cp => cp.nar && cp.nar.some(r => { const cc = cumLen(cp.pts); return cp.pts.some((p, i) => cc[i] > r.s0 + r.tA && cc[i] < r.s1 - r.tB && Math.hypot(p[0] - m[0], p[1] - m[1]) < HW_OFF + 200); }));
      A.off = HW_OFF - (A.narrow ? NAR_SHIFT : 0); A.cHalf = (A.narrow ? 2 : RK.carriage.lanes) * RK.carriage.laneW / 2 + RK.carriage.shoulder;
      A.half = A.off + A.cHalf + 14;
    }
  }

  // ----- the road graph: split every road where it meets another, join the pieces at nodes -----
  for (const p of polys) { p.cum = cumLen(p.pts); p.L = p.cum[p.cum.length - 1]; p.hits = []; }
  const SG = 256, SGN = Math.ceil(WORLD / SG), sGrid = new Map();
  polys.forEach((p, pi) => {
    if (p.noX) return;
    for (let i = 0; i + 1 < p.pts.length; i++) {
      const a = p.pts[i], b = p.pts[i + 1];
      const x0 = Math.floor(Math.min(a[0], b[0]) / SG), x1 = Math.floor(Math.max(a[0], b[0]) / SG), y0 = Math.floor(Math.min(a[1], b[1]) / SG), y1 = Math.floor(Math.max(a[1], b[1]) / SG);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = y * SGN + x; let L = sGrid.get(k); if (!L) { L = []; sGrid.set(k, L); } L.push(pi, i); }
    }
  });
  const zAt = (p, i, t) => p.z ? lerp(p.z[i], p.z[i + 1], t) : 0;
  const seen = new Set();
  for (const L of sGrid.values()) {
    for (let m = 0; m < L.length; m += 2) for (let n = m + 2; n < L.length; n += 2) {
      const pa = L[m], ia = L[m + 1], pb = L[n], ib = L[n + 1];
      if (pa === pb && Math.abs(ia - ib) < 2) continue;
      const key = pa < pb || (pa === pb && ia < ib) ? pa * 1e7 + ia * 1e3 + pb * 7 + ib : pb * 1e7 + ib * 1e3 + pa * 7 + ia;
      if (seen.has(key)) continue;
      seen.add(key);
      const A = polys[pa], B = polys[pb];
      const r = segX(A.pts[ia], A.pts[ia + 1], B.pts[ib], B.pts[ib + 1]);
      if (!r) continue;
      if (zAt(A, ia, r[0]) > 3 || zAt(B, ib, r[1]) > 3) continue; // one passes over the other
      const x = lerp(A.pts[ia][0], A.pts[ia + 1][0], r[0]), y = lerp(A.pts[ia][1], A.pts[ia + 1][1], r[0]);
      A.hits.push(A.cum[ia] + (A.cum[ia + 1] - A.cum[ia]) * r[0]); B.hits.push(B.cum[ib] + (B.cum[ib + 1] - B.cum[ib]) * r[1]);
    }
  }
  // nodes: cut points closer than 30 units become one node
  const NG = new Map(), nodes = [];
  // (only at about the same height: on a double-deck a ramp joining the upper deck can be right over one
  // leaving the lower deck, and the two must stay apart)
  const nodeAt = (x, y, z) => {
    z = z || 0;
    const gx = Math.floor(x / 40), gy = Math.floor(y / 40);
    for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) {
      const L = NG.get(yy * 100000 + xx);
      if (L) for (const id of L) { const n = nodes[id]; if (Math.hypot(n.x - x, n.y - y) < 30 && Math.abs((n.z || 0) - z) < 8) return id; }
    }
    const id = nodes.length; nodes.push({ x, y, z, ends: [] });
    const k = gy * 100000 + gx; let L = NG.get(k); if (!L) { L = []; NG.set(k, L); } L.push(id);
    return id;
  };
  const rawEdges = [];
  for (const p of polys) {
    const cuts = [0, p.L, ...p.hits, ...p.cuts].filter(s => s >= 0 && s <= p.L).sort((a, b) => a - b);
    const ns = cuts.map(s => { const q = sampleP(p.pts, p.cum, s); let i = 0; while (i < p.cum.length - 2 && p.cum[i + 1] < s) i++; return nodeAt(q[0], q[1], p.z ? lerp(p.z[i], p.z[i + 1], clamp((s - p.cum[i]) / ((p.cum[i + 1] - p.cum[i]) || 1), 0, 1)) : 0); });
    for (let k = 0; k + 1 < cuts.length; k++) {
      const s0 = cuts[k], s1 = cuts[k + 1];
      if (s1 - s0 < 8 || ns[k] === ns[k + 1]) continue;
      const pts = [], zs = [], ss = []; // (ss: where along the road line each point is)
      const push = (s) => { const q = sampleP(p.pts, p.cum, s); pts.push([q[0], q[1]]); ss.push(s); let i = 0; while (i < p.cum.length - 2 && p.cum[i + 1] < s) i++; const t = p.cum[i + 1] > p.cum[i] ? (s - p.cum[i]) / (p.cum[i + 1] - p.cum[i]) : 0; zs.push(zAt(p, i, t)); };
      push(s0);
      for (let i = 0; i < p.pts.length; i++) if (p.cum[i] > s0 + 2 && p.cum[i] < s1 - 2) { pts.push(p.pts[i].slice()); zs.push(p.z ? p.z[i] : 0); ss.push(p.cum[i]); }
      push(s1);
      pts[0] = [nodes[ns[k]].x, nodes[ns[k]].y]; pts[pts.length - 1] = [nodes[ns[k + 1]].x, nodes[ns[k + 1]].y];
      rawEdges.push({ a: ns[k], b: ns[k + 1], pts, ss, z: zs.some(v => Math.abs(v) > 0.5) ? zs : null, kind: p.kind, name: p.name, cul: ((k === 0 && p.cul0 ? 'a' : '') + (k === cuts.length - 2 && p.cul1 ? 'b' : '')) || null, poly: p });
    }
  }
  // junctions only a few steps apart become one, so crossings do not pile up into tangles of lights
  {
    const par = nodes.map((_, i) => i), sx = nodes.map(n => n.x), sy = nodes.map(n => n.y), cnt = nodes.map(() => 1);
    const find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const order = rawEdges.map((e, k) => k).filter(k => { const e = rawEdges[k]; return e.kind !== 'carriage' && e.kind !== 'ramp' && !e.z; });
    order.sort((a, b) => cumLen(rawEdges[a].pts)[rawEdges[a].pts.length - 1] - cumLen(rawEdges[b].pts)[rawEdges[b].pts.length - 1]);
    // a ramp's junction never moves: shifting it would bend the ramp's last step into a kink
    const fixed = new Set(); for (const e of rawEdges) if (e.kind === 'ramp' || e.kind === 'carriage') { fixed.add(e.a); fixed.add(e.b); }
    for (const k of order) {
      const e = rawEdges[k], L = cumLen(e.pts)[e.pts.length - 1];
      if (L > 90) break;
      const a = find(e.a), b = find(e.b);
      if (a === b || fixed.has(e.a) || fixed.has(e.b)) continue;
      if (Math.hypot(sx[a] / cnt[a] - sx[b] / cnt[b], sy[a] / cnt[a] - sy[b] / cnt[b]) > 90) continue;
      par[b] = a; sx[a] += sx[b]; sy[a] += sy[b]; cnt[a] += cnt[b];
    }
    for (let i = 0; i < nodes.length; i++) if (find(i) === i && cnt[i] > 1) { nodes[i].x = sx[i] / cnt[i]; nodes[i].y = sy[i] / cnt[i]; }
    const pairs = new Map();
    for (const e of rawEdges) {
      e.a = find(e.a); e.b = find(e.b);
      if (e.a === e.b) { e.dead = true; continue; }
      const A = nodes[e.a], Bn = nodes[e.b];
      const inner = e.pts.slice(1, -1).filter(p => Math.hypot(p[0] - A.x, p[1] - A.y) > 34 && Math.hypot(p[0] - Bn.x, p[1] - Bn.y) > 34);
      const zs = e.z ? [e.z[0], ...e.z.slice(1, -1).filter((z, i) => inner.includes(e.pts[i + 1])), e.z[e.z.length - 1]] : null;
      e.pts = [[A.x, A.y], ...inner, [Bn.x, Bn.y]]; if (e.z) e.z = zs;
      const key = Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b), L = cumLen(e.pts)[e.pts.length - 1], o = pairs.get(key);
      if (o && Math.abs(o.L - L) < 60 && o.e.kind === e.kind) { e.dead = true; continue; }
      pairs.set(key, { e, L });
    }
    for (let k = rawEdges.length - 1; k >= 0; k--) if (rawEdges[k].dead) rawEdges.splice(k, 1);
  }
  // no junction of more than four roads, and none where two roads leave at a sharp angle: the least
  // important road is dropped there, and whatever is left hanging is cleared away by the pruning below
  {
    const rank = { carriage: 9, ramp: 8, avenue: 7, street: 5, rural: 4, local: 3 };
    const dirOf = (e, n) => {
      const P = e.a === n ? e.pts : e.pts.slice().reverse(), c = cumLen(P), L = c[c.length - 1], s = Math.min(45, L * 0.5);
      let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++;
      const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1), x = lerp(P[i][0], P[i + 1][0], t) - P[0][0], y = lerp(P[i][1], P[i + 1][1], t) - P[0][1], l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    const weak = k => { const e = rawEdges[k]; return e.kind !== 'carriage' && e.kind !== 'ramp'; };
    const worse = (a, b) => { const A = rawEdges[a], Bq = rawEdges[b]; return rank[A.kind] !== rank[Bq.kind] ? rank[A.kind] < rank[Bq.kind] : cumLen(A.pts)[A.pts.length - 1] < cumLen(Bq.pts)[Bq.pts.length - 1]; };
    for (let pass = 0; pass < 6; pass++) {
      const at = nodes.map(() => []);
      rawEdges.forEach((e, k) => { if (!e.dead) { at[e.a].push(k); at[e.b].push(k); } });
      let any = false;
      at.forEach((L, n) => {
        if (L.length < 3 && pass > 0) return;
        const live = L.filter(k => !rawEdges[k].dead);
        while (live.length > 4) {
          let w = -1; for (const k of live) if (weak(k) && (w < 0 || worse(k, w))) w = k;
          if (w < 0) break;
          rawEdges[w].dead = true; live.splice(live.indexOf(w), 1); any = true;
        }
        if (live.some(k => rawEdges[k].kind === 'carriage')) return; // highway merges are meant to be shallow
        const dirs = live.map(k => dirOf(rawEdges[k], n));
        for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
          if (rawEdges[live[i]].dead || rawEdges[live[j]].dead) continue;
          if (dirs[i][0] * dirs[j][0] + dirs[i][1] * dirs[j][1] < 0.8) continue; // more than about 37 degrees apart
          const a = live[i], b = live[j], w = !weak(a) ? b : !weak(b) ? a : worse(a, b) ? a : b;
          if (!weak(w) || (rawEdges[a].kind === 'avenue' && rawEdges[b].kind === 'avenue')) continue;
          rawEdges[w].dead = true; any = true;
        }
      });
      if (!any) break;
    }
    // a side road meeting a main road where the main road is on a slope (over or under a highway) would meet it
    // with a step: it is cut off there instead, and the pruning below trims what is left
    {
      const zEnd = (e, n) => e.z ? (e.a === n ? e.z[0] : e.z[e.z.length - 1]) : 0, at = nodes.map(() => []);
      rawEdges.forEach((e, k) => { if (!e.dead) { at[e.a].push(k); at[e.b].push(k); } });
      at.forEach((L, n) => { const big = L.filter(k => rawEdges[k].kind === 'avenue' || rawEdges[k].kind === 'ramp' || rawEdges[k].kind === 'carriage'); if (!big.length) return;
        const zb = zEnd(rawEdges[big[0]], n); for (const k of L) if (!big.includes(k) && Math.abs(zEnd(rawEdges[k], n) - zb) > 1.5) rawEdges[k].dead = true; });
    }
    for (let k = rawEdges.length - 1; k >= 0; k--) if (rawEdges[k].dead) rawEdges.splice(k, 1);
  }
  // prune: dead-end stubs left by clipping are removed (cul-de-sacs stay), then small islands of road
  let alive = rawEdges.map(() => true);
  const deg = () => { const d = new Int32Array(nodes.length); rawEdges.forEach((e, k) => { if (alive[k]) { d[e.a]++; d[e.b]++; } }); return d; };
  for (let pass = 0; pass < 60; pass++) {
    const d = deg(); let any = false;
    rawEdges.forEach((e, k) => {
      if (!alive[k]) return;
      const da = d[e.a], db = d[e.b];
      const shortStub = e.kind === 'local' && cumLen(e.pts)[e.pts.length - 1] < 90 && (da === 1 || db === 1);
      if (((da === 1 && !(e.cul || '').includes('a')) || (db === 1 && !(e.cul || '').includes('b')) || shortStub) && !(e.kind === 'carriage' || e.kind === 'ramp')) { alive[k] = false; any = true; }
    });
    if (!any) break;
  }
  {
    // keep the network joined to the highways; drop any piece that cannot be reached
    const adj = nodes.map(() => []);
    rawEdges.forEach((e, k) => { if (alive[k]) { adj[e.a].push(e.b); adj[e.b].push(e.a); } });
    const comp = new Int32Array(nodes.length).fill(-1), sizes = [];
    for (let s = 0; s < nodes.length; s++) {
      if (comp[s] >= 0 || !adj[s].length) continue;
      const c = sizes.length; let n = 0; const st = [s]; comp[s] = c;
      while (st.length) { const v = st.pop(); n++; for (const w of adj[v]) if (comp[w] < 0) { comp[w] = c; st.push(w); } }
      sizes.push(n);
    }
    rawEdges.forEach((e, k) => { if (alive[k] && sizes[comp[e.a]] < 40) alive[k] = false; });
  }
  // compact into world.nodes and world.edges
  const remap = new Int32Array(nodes.length).fill(-1);
  W.nodes = []; W.edges = []; let roadNo = 0; // road: which original line an edge came from
  rawEdges.forEach((e, k) => {
    if (!alive[k]) return;
    for (const v of [e.a, e.b]) if (remap[v] < 0) { remap[v] = W.nodes.length; W.nodes.push({ x: nodes[v].x, y: nodes[v].y, ends: [], sig: 0, r: 0, off: R() * 16, grp: [], masts: [], stops: [], cul: false }); }
    const K = RK[e.kind];
    if (!e.poly.road) e.poly.road = ++roadNo;
    const E = { id: W.edges.length, road: e.poly.road, a: remap[e.a], b: remap[e.b], pts: e.pts, z: e.z, kind: e.kind, name: e.name, lanes: e.poly.lanes || K.lanes, laneW: K.laneW, walk: K.walk, median: K.median, oneway: K.oneway, speed: K.speed, hwy: e.kind === 'carriage' };
    // (a carriageway's stretch over a river bridge has two lanes, its tapers a flare: see the narrowing above)
    const nr = e.poly.nar && e.ss ? e.poly.nar.find(r => { const sm = (e.ss[0] + e.ss[e.ss.length - 1]) / 2; return sm > r.s0 && sm < r.s1; }) : null;
    if (nr) {
      const pc = e.poly.cum, nbA = e.poly.nb, nbAt = s => { let i = 0; while (i < pc.length - 2 && pc[i + 1] < s) i++; const t = pc[i + 1] > pc[i] ? clamp((s - pc[i]) / (pc[i + 1] - pc[i]), 0, 1) : 0; return lerp(nbA[i], nbA[i + 1], t); };
      E.lanes = 2; E.tpS = nr.tpS; E.fl = e.ss.map(s => NAR_SHIFT * (1 - nbAt(s)));
      if (E.fl.every(f => f < 0.05)) delete E.fl;
    }
    E.cum = cumLen(E.pts); E.len = E.cum[E.cum.length - 1]; E.w = roadW(E);
    if (e.cul) { if (e.cul.includes('a')) W.nodes[E.a].cul = true; if (e.cul.includes('b')) W.nodes[E.b].cul = true; }
    W.edges.push(E);
    W.nodes[E.a].ends.push(E.id); W.nodes[E.b].ends.push(E.id);
  });
  // the roads through Forest Park become two-lane park roads there, without sidewalks (08zp_forest.js)
  FP.roads(W);
  // junctions: lights where main roads meet, stop signs in quiet streets, plain merges on highways
  const tmp = [0, 0, 0, 0, 0];
  W.nodes.forEach((N, ni) => {
    const E = N.ends.map(id => W.edges[id]), d = E.length;
    const hw = E.some(e => e.kind === 'carriage'), rp = E.some(e => e.kind === 'ramp'), street = E.some(e => e.kind !== 'carriage' && e.kind !== 'ramp');
    if (d >= 3 && !street) { N.sig = 3; N.r = 0; }
    else if (d >= 3) {
      // lights where main roads meet each other; a side street joining a main road gets a stop sign of its
      // own (the main road does not stop); quiet streets meeting each other stop all ways
      const mains = E.filter(e => e.kind === 'street' || e.kind === 'avenue' || e.kind === 'ramp').length;
      N.sig = mains >= 3 || (mains === 2 && E.length - mains === 0) ? 1 : 2;
      N.minor = N.sig === 2 && mains > 0;
      N.r = Math.max(...E.filter(e => e.kind !== 'carriage').map(e => e.w / 2)) + 14;
    } else if (d === 2 && hw && street) { N.sig = 1; N.r = 40; } else { N.sig = 0; N.r = 0; }
    // the direction each road leaves the junction, and which light group it belongs to
    let ref = -1, refW = -1;
    N.dir = E.map(e => { edgeSample(e, e.a === ni ? Math.min(e.len, 30) : Math.max(0, e.len - 30), tmp); const dx = tmp[0] - N.x, dy = tmp[1] - N.y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; });
    E.forEach((e, k) => { if (e.w > refW && e.kind !== 'carriage') { refW = e.w; ref = k; } });
    N.grp = E.map((e, k) => { if (ref < 0) return 0; const a = N.dir[k], b = N.dir[ref], c = Math.abs(a[0] * b[0] + a[1] * b[1]); return c > 0.7 ? 0 : 1; });
    N.masts = []; N.stops = [];
    if (N.sig !== 1 && N.sig !== 2) return;
    // the junction's shape. Roads leaving in nearly the same direction (a highway's two sides at its end)
    // count as one arm. Between each arm and the next one round, the kerb corner is where their edges meet.
    const arms = [];
    E.forEach((e, k) => {
      const u = N.dir[k], a = arms.find(q => q.u[0] * u[0] + q.u[1] * u[1] > 0.94);
      const inc = !e.oneway || e.b === ni, hw0 = e.w / 2;
      if (a) { a.hw = Math.max(a.hw, hw0) + (e.kind === 'carriage' ? HW_OFF * 0.5 : 0); a.ks.push(k); a.inc = a.inc || inc; a.walk = Math.max(a.walk, e.walk || 0); }
      else arms.push({ u, l: [-u[1], u[0]], hw: hw0, walk: e.walk || 0, ks: [k], inc, e, ang: Math.atan2(u[1], u[0]), med: e.median || 0, lanes: e.oneway ? e.lanes : e.lanes, laneW: e.laneW, oneway: e.oneway });
    });
    arms.sort((a, b) => a.ang - b.ang);
    const n = arms.length;
    // corner between arm A and the next arm B (counter-clockwise), set back o from both kerbs
    const corner = (A, B, o) => {
      const p = [N.x + A.l[0] * (A.hw + o), N.y + A.l[1] * (A.hw + o)], q = [N.x - B.l[0] * (B.hw + o), N.y - B.l[1] * (B.hw + o)];
      const den = A.u[0] * B.u[1] - A.u[1] * B.u[0];
      let c = null;
      if (Math.abs(den) > 0.12) {
        const t = ((q[0] - p[0]) * B.u[1] - (q[1] - p[1]) * B.u[0]) / den;
        if (t > -40) c = [p[0] + A.u[0] * t, p[1] + A.u[1] * t];
      }
      if (!c) c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; // nearly straight on: halfway between the kerbs
      const lim = (Math.max(A.hw, B.hw) + o) * 2.2, dx = c[0] - N.x, dy = c[1] - N.y, d = Math.hypot(dx, dy);
      if (d > lim) { c[0] = N.x + dx / d * lim; c[1] = N.y + dy / d * lim; }
      return c;
    };
    if (n < 2) return;
    N.poly = arms.map((A, i) => corner(A, arms[(i + 1) % n], 0));
    const wo = Math.max(...arms.map(a => a.walk)) || 0;
    if (wo > 0) N.wpoly = arms.map((A, i) => corner(A, arms[(i + 1) % n], wo));
    // how far along each road the junction reaches: crosswalks and stop lines sit just beyond it
    arms.forEach((A, i) => {
      const c1 = N.poly[i], c0 = N.poly[(i - 1 + n) % n];
      A.r = clamp(Math.max((c1[0] - N.x) * A.u[0] + (c1[1] - N.y) * A.u[1], (c0[0] - N.x) * A.u[0] + (c0[1] - N.y) * A.u[1], 0) + 6, 16, 160);
    });
    N.rk = E.map((e, k) => arms.find(a => a.ks.includes(k)).r);
    N.r = Math.max(...arms.map(a => a.r));
    // the near-right kerb corner for traffic arriving on arm i (on its right as it comes in), set back o
    const nearRight = (i, o) => corner(arms[(i - 1 + n) % n], arms[i], o);
    arms.forEach((A, i) => {
      if (!A.inc) return;
      if (N.minor && (A.e.kind === 'street' || A.e.kind === 'avenue')) return;
      const k0 = A.ks[0], grp = N.grp[k0], so = A.walk ? A.walk * 0.55 : 14;
      if (N.sig === 2) {
        // a stop sign on the kerb at the right, beside the stop line
        const c = nearRight(i, so);
        N.stops.push({ x: c[0] + A.u[0] * 10, y: c[1] + A.u[1] * 10, e: A.e.id, fx: A.u[0], fy: A.u[1] });
        return;
      }
      // a signal mast: on the far-right corner across the junction, its arm reaching over the lanes coming
      // in. With nothing straight across, it stands on the near-right corner instead.
      let o = -1, best = -0.6;
      arms.forEach((B, j) => { const d = A.u[0] * B.u[0] + A.u[1] * B.u[1]; if (j !== i && d < best) { best = d; o = j; } });
      const lanesIn = A.oneway ? A.lanes : A.lanes, laneW = A.laneW, med = A.oneway ? -A.hw * 2 + 0 : A.med;
      let P, armDir, lat, along;
      if (o >= 0) {
        const B = arms[o];
        P = corner(B, arms[(o + 1) % n], so); armDir = [-B.l[0], -B.l[1]]; along = B;
      } else {
        P = nearRight(i, so); armDir = [A.l[0], A.l[1]]; along = null;
      }
      // the lanes that cars arriving on arm A use, measured from the mast inwards
      const poleLat = (along ? along.hw : A.hw) + so, heads = [];
      const first = A.oneway ? -A.hw + laneW * 0.5 : med / 2 + laneW * 0.5;
      for (let j = 0; j < lanesIn; j++) {
        const lat2 = first + laneW * j, dd = poleLat - lat2;
        if (dd < 8) continue;
        heads.push([P[0] + armDir[0] * dd, P[1] + armDir[1] * dd]);
      }
      if (!heads.length) heads.push([P[0] + armDir[0] * 24, P[1] + armDir[1] * 24]);
      const reach = Math.max(...heads.map(h => Math.hypot(h[0] - P[0], h[1] - P[1]))) + 10;
      N.masts.push({ x: P[0], y: P[1], ax: P[0] + armDir[0] * reach, ay: P[1] + armDir[1] * reach, heads, grp, fx: A.u[0], fy: A.u[1] });
    });
  });
  // edges too short to hold their junction space get no gap at the junction
  for (const e of W.edges) { const ra = W.nodes[e.a].r, rb = W.nodes[e.b].r; if (ra + rb > e.len - 20) { const k = Math.max(0, (e.len - 20) / Math.max(1, ra + rb)); W.nodes[e.a].r = Math.min(ra, ra * k + 0); W.nodes[e.b].r = Math.min(rb, rb * k); } }
  for (const N of W.nodes) if (N.rk) N.rk = N.rk.map(v => Math.min(v, N.r));

  await gmark('graph');
  // ----- draw the roads onto the tile grid -----
  const thick = (pts, zs, rad, fn) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      if (zs && (zs[i] > 3 || zs[i + 1] > 3)) continue;
      const a = pts[i], b = pts[i + 1];
      const x0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - rad) / T)), x1 = Math.min(MAP - 1, Math.floor((Math.max(a[0], b[0]) + rad) / T));
      const y0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - rad) / T)), y1 = Math.min(MAP - 1, Math.floor((Math.max(a[1], b[1]) + rad) / T));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (segDist((x + 0.5) * T, (y + 0.5) * T, a[0], a[1], b[0], b[1])[0] <= rad) fn(y * MAP + x);
    }
  };
  // the park and the airport ground first
  for (const pk of W.parks) fillPoly(Array.from({ length: 48 }, (_, k) => [pk.x + Math.cos(k / 48 * TAU) * pk.rx * 1.08, pk.y + Math.sin(k / 48 * TAU) * pk.ry * 1.08]), k => { if (tiles[k] === GRASS && W.blockStyleAt((k % MAP + 0.5) * T, (Math.floor(k / MAP) + 0.5) * T) === 'park') tiles[k] = PARK; });
  const obbFill = (cx, cy, hw, hh, a, fn, shrink) => {
    const ca = Math.cos(a), sa = Math.sin(a), r = Math.hypot(hw, hh);
    hw -= shrink || 0; hh -= shrink || 0;
    for (let y = Math.max(0, Math.floor((cy - r) / T)); y <= Math.min(MAP - 1, Math.floor((cy + r) / T)); y++) for (let x = Math.max(0, Math.floor((cx - r) / T)); x <= Math.min(MAP - 1, Math.floor((cx + r) / T)); x++) {
      const dx = (x + 0.5) * T - cx, dy = (y + 0.5) * T - cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) fn(y * MAP + x);
    }
  };
  for (const r of W.runways) obbFill(r.x, r.y, r.w / 2, r.h / 2, r.a, k => { if (tiles[k] !== WATER) tiles[k] = PAVE; });
  if (W.airfield) LAM.tiles(tiles, W); // (Lambert's runways, taxiways, aprons and car parks)
  FILL.tiles(tiles); // (the downtown fill's rail corridor, channel and parks, 08z_fill.js)
  FP.tiles(tiles); // (Forest Park's lakes, lagoon, basin, paths and car parks, 08zp_forest.js)
  for (const p of W.ponds) obbFill(p.x, p.y, p.rx, p.ry, p.a, k => { const x = (k % MAP + 0.5) * T - p.x, y = (Math.floor(k / MAP) + 0.5) * T - p.y, ca = Math.cos(p.a), sa = Math.sin(p.a), lx = x * ca + y * sa, ly = -x * sa + y * ca; if ((lx / p.rx) ** 2 + (ly / p.ry) ** 2 < 1) tiles[k] = WATER; });
  for (const e of W.edges) if (e.walk) thick(e.pts, e.z && e.z.map(z => z < -3 ? 99 : z), e.w / 2 + Math.max(e.walk, 44), k => { if (tiles[k] !== ROAD && tiles[k] !== MEDIAN) tiles[k] = WALK; });
  // (a highway in its tunnel or under its lid is not road on the map: the ground over it is)
  for (const e of W.edges) thick(e.pts, e.kind === 'carriage' && e.z ? e.z.map((z, i) => z < -20 && hwRoofAt(e.pts[i][0], e.pts[i][1]) ? 99 : z) : e.z, e.w / 2 + (e.kind === 'carriage' ? 4 : 0), k => { if (tiles[k] !== MEDIAN) tiles[k] = ROAD; if (e.hwy || e.kind === 'ramp') W.flags[k] |= 4; });
  for (const H of highways) {
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], mid = [];
    for (let i = 0; i < P.length; i++) if ((H.closed || (c[i] > 380 && c[i] < L - 380)) && !onDeck(H, c[i])) mid.push(i);
    for (let m = 0; m + 1 < mid.length; m++) { const i = mid[m]; if (mid[m + 1] !== i + 1) continue; thick([P[i], P[i + 1]], H.z ? [H.z[i], H.z[i + 1]] : null, 14, k => { tiles[k] = MEDIAN; W.flags[k] |= 4; }); }
  }

  // a sign or signal mast that still lands on the road (an odd-shaped junction) moves out to the kerb,
  // or is left out if there is none nearby
  for (const N of W.nodes) {
    const offRoad = (x, y) => { const t = tileAt(x, y); return t !== ROAD && t !== MEDIAN && t !== WATER; };
    const settle = o => {
      if (offRoad(o.x, o.y)) return true;
      let dx = o.x - N.x, dy = o.y - N.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (let d = 8; d <= 120; d += 8) if (offRoad(o.x + dx * d, o.y + dy * d)) { o.x += dx * (d + 8); o.y += dy * (d + 8); return true; }
      return false;
    };
    N.stops = N.stops.filter(settle); N.masts = N.masts.filter(settle);
  }
  // the old town is paved between its buildings
  W.paved = (W.pavedCity || []).slice();
  for (let k = 0; k < MAP * MAP; k++) if (tiles[k] === GRASS && W.blockStyleAt((k % MAP + 0.5) * T, (Math.floor(k / MAP) + 0.5) * T) === 'oldtown') tiles[k] = PAVE;
  // downtown and Clayton's business district are paved from building to building: no lawns left between them
  for (let k = 0; k < MAP * MAP; k++) if (tiles[k] === GRASS) { const ar = W.areaAt((k % MAP + 0.5) * T, (Math.floor(k / MAP) + 0.5) * T); if (ar === 'downtown' || ar === 'clayton') tiles[k] = PAVE; }
  // ----- buildings, lining every street and facing it -----
  const B = W.buildings, BG = 256, BGN = Math.ceil(WORLD / BG), bTmp = Array.from({ length: BGN * BGN }, () => []), reserves = [];
  const obbOverlap = (a, b) => {
    const axes = [[a.ca, a.sa], [-a.sa, a.ca], [b.ca, b.sa], [-b.sa, b.ca]], dx = b.x - a.x, dy = b.y - a.y;
    for (const [ax, ay] of axes) {
      const ra = Math.abs(a.hw * (a.ca * ax + a.sa * ay)) + Math.abs(a.hd * (-a.sa * ax + a.ca * ay));
      const rb = Math.abs(b.hw * (b.ca * ax + b.sa * ay)) + Math.abs(b.hd * (-b.sa * ax + b.ca * ay));
      if (Math.abs(dx * ax + dy * ay) > ra + rb) return false;
    }
    return true;
  };
  // city buildings stand right at the back of the sidewalk, so they may touch sidewalk tiles (never road)
  const okTile = (t, city) => t === GRASS || t === PAVE || (city && t === WALK);
  const CITYK = { tower: 1, mid: 1, row: 1, shop: 1, police: 1, hosp: 1, union: 1, dome: 1 };
  // raised road pieces (bridges, viaducts, overpasses and their slopes): the tiles under them are not road, so
  // buildings are kept clear of them here, or a car up on the deck would run into a building's wall
  const RRG = 256, rrGrid = new Map();
  for (const e of W.edges) if (e.z || e.kind === 'carriage' || e.kind === 'ramp') for (let i = 0; i + 1 < e.pts.length; i++) {
    // (raised or sunken: no building over a cut either; a highway or ramp on the ground counts too, since it has no
    // sidewalk for a building's corner to stand on)
    const flat = !e.z || (Math.abs(e.z[i]) < 1 && Math.abs(e.z[i + 1]) < 1);
    if (flat && e.kind !== 'carriage' && e.kind !== 'ramp') continue;
    // (a sunken road keeps buildings a little further back: the verge beside its walls)
    const a = e.pts[i], b = e.pts[i + 1], r = e.w / 2 + (flat ? 8 : 14) + (!flat && Math.min(e.z[i], e.z[i + 1]) < -1 ? 34 : 0);
    for (let gy = Math.floor((Math.min(a[1], b[1]) - r) / RRG); gy <= Math.floor((Math.max(a[1], b[1]) + r) / RRG); gy++) for (let gx = Math.floor((Math.min(a[0], b[0]) - r) / RRG); gx <= Math.floor((Math.max(a[0], b[0]) + r) / RRG); gx++) { const k = gy * 4096 + gx; if (!rrGrid.has(k)) rrGrid.set(k, []); rrGrid.get(k).push([a, b, r]); }
  }
  const underRaised = (x, y) => { for (const [a, b, r] of rrGrid.get(Math.floor(y / RRG) * 4096 + Math.floor(x / RRG)) || []) if (segDist(x, y, a[0], a[1], b[0], b[1])[0] < r) return true; return false; };
  // the plan's marked-off zones (Busch Stadium, the Arch grounds, Lambert, Forest Park, The Mansion) are built by
  // hand: no other building stands in one, only a landmark placed there on purpose (the mansion)
  const inZone = (x, y) => (W.plan.zones || []).some(Z => x > Z.x0 && x < Z.x1 && y > Z.y0 && y < Z.y1);
  const canPlace = (q, pad) => {
    const hw = q.hw + pad, hd = q.hd + pad, n1 = Math.max(2, Math.ceil(hw * 2 / 24)), n2 = Math.max(2, Math.ceil(hd * 2 / 24));
    for (let i = 0; i <= n1; i++) for (let j = 0; j <= n2; j++) {
      const lx = -hw + 2 * hw * i / n1, ly = -hd + 2 * hd * j / n2, x = q.x + lx * q.ca - ly * q.sa, y = q.y + lx * q.sa + ly * q.ca;
      if (!okTile(tileAt(x, y), CITYK[q.kind] || q.city) || underRaised(x, y) || (!q.zoneOk && inZone(x, y)) || FILL.taken(x, y)) return false;
    }
    const r = Math.hypot(hw, hd);
    for (let gy = Math.floor((q.y - r) / BG); gy <= Math.floor((q.y + r) / BG); gy++) for (let gx = Math.floor((q.x - r) / BG); gx <= Math.floor((q.x + r) / BG); gx++) {
      if (gx < 0 || gy < 0 || gx >= BGN || gy >= BGN) continue;
      for (const o of bTmp[gy * BGN + gx]) if (obbOverlap({ x: q.x, y: q.y, hw: hw - pad + 3, hd: hd - pad + 3, ca: q.ca, sa: q.sa }, o)) return false;
    }
    for (const z of reserves) if (Math.hypot(q.x - z.x, q.y - z.y) < z.r + r) return false;
    return true;
  };
  const PAL = {
    tower: { walls: ['#8ea1ae', '#7f93a2', '#a7b6bf', '#6f8796', '#b0a99a', '#5d7385', '#c2c7c9'], roofs: ['#4e5a66', '#56636e', '#3d4852'] },
    mid: { walls: ['#c3b6a2', '#b9aa98', '#a9b0ae', '#cbb9a5', '#9fb0b8', '#d0c4b0'], roofs: ['#6d7b84', '#7b888b', '#5f6b74'] },
    // (St. Louis brick: mostly reds and browns, some tan and buff brick and a few painted fronts)
    row: { walls: ['#9c4a35', '#a65a3e', '#8c4130', '#b06b4c', '#7d3b2d', '#c08a6a', '#93503c', '#6e4436', '#8a5a44', '#a88a6c', '#b9a284', '#8e8780', '#c8b79c'], roofs: ['#4a4744', '#3f3c3a', '#55504b'] },
    shop: { walls: ['#d9c8ad', '#c9a98e', '#b4c3c9', '#e0d2b8', '#c2b280', '#d6b9a0', '#a7c0a2'], roofs: ['#6f7275', '#7d7a74', '#5f6266'] },
    house: { walls: ['#e8dcc4', '#d9cbb0', '#e4d6c8', '#cfc4b1', '#f0e6d2', '#c9d3d8', '#d8d0c0', '#bfcbb5', '#e2c7a6'], roofs: ['#8b5b3e', '#6e6965', '#56667a', '#a46a43', '#7b4a3b', '#5d6f58', '#4a4a4f', '#7a6f66'] },
    ind: { walls: ['#7b8183', '#858b88', '#8f8a80', '#9aa0a2', '#6f7a80'], roofs: ['#a4a8a9', '#8f9597', '#9aa19b'] },
    farm: { walls: ['#e9e3d4', '#a8352b', '#d8d0bd'], roofs: ['#5a5550', '#6b3a2c'] },
  };
  // keeps later buildings off a piece of ground (a car park, a gas station's forecourt) without building on it
  const claim = q => { const r = Math.hypot(q.hw, q.hd), o = { x: q.x, y: q.y, hw: q.hw, hd: q.hd, ca: q.ca, sa: q.sa }; for (let gy = Math.floor((q.y - r) / BG); gy <= Math.floor((q.y + r) / BG); gy++) for (let gx = Math.floor((q.x - r) / BG); gx <= Math.floor((q.x + r) / BG); gx++) if (gx >= 0 && gy >= 0 && gx < BGN && gy < BGN) bTmp[gy * BGN + gx].push(o); };
  const addB = (q, extra) => {
    const pal = PAL[q.kind] || PAL.mid;
    const b = Object.assign({ x: q.x, y: q.y, w: q.hw * 2, d: q.hd * 2, hw: q.hw, hd: q.hd, a: q.a, ca: q.ca, sa: q.sa, H: 40, ridge: 0, kind: q.kind, roof: Rp(pal.roofs), wall: Rp(pal.walls), seed: R(), det: [] }, extra || {});
    b.roofRGB = hex2rgb(b.roof); b.wallRGB = hex2rgb(b.wall);
    B.push(b);
    const r = Math.hypot(b.hw, b.hd);
    for (let gy = Math.floor((b.y - r) / BG); gy <= Math.floor((b.y + r) / BG); gy++) for (let gx = Math.floor((b.x - r) / BG); gx <= Math.floor((b.x + r) / BG); gx++) if (gx >= 0 && gy >= 0 && gx < BGN && gy < BGN) bTmp[gy * BGN + gx].push(b);
    return b;
  };
  const roofBoxes = (b, n) => { for (let k = 0; k < n; k++) b.det.push([Rr(-0.6, 0.6) * b.hw, Rr(-0.6, 0.6) * b.hd, Rr(8, 18), Rr(8, 14), Rr(6, 12), Rp(['#c4c6c2', '#9a9c98', '#b7b2a8'])]); };
  // (tight: from the sidewalk's real edge; otherwise at least 44 is left for it, as St. Charles always had)
  const placeAt = (e, s, side, w, d, setback, kind, tight) => {
    edgeSample(e, s, tmp);
    const nx = -tmp[3] * side, ny = tmp[2] * side, off = e.w / 2 + (e.walk ? (tight ? e.walk + 2 : Math.max(e.walk, 44)) : 12) + setback + d / 2;
    const a = Math.atan2(tmp[3], tmp[2]);
    return { x: tmp[0] + nx * off, y: tmp[1] + ny * off, hw: w / 2, hd: d / 2, a, ca: Math.cos(a), sa: Math.sin(a), kind, fx: -nx, fy: -ny };
  };
  // landmark buildings first, at their real-world spots
  const special = (u, v, w, d, kind, extra, setback) => {
    const x = u * WORLD, y = v * WORLD;
    for (const ne of nearEdges0(x, y)) for (const trial of [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6]) for (const side of [ne.side > 0 ? 1 : -1, ne.side > 0 ? -1 : 1]) {
      const s = ne.s + trial * 70;
      if (s < 30 || s > ne.e.len - 30) continue;
      const q = placeAt(ne.e, s, side, w, d, setback || 24, kind);
      if (extra && extra.lm === 'mansion') q.zoneOk = true; // (The Mansion stands in its own grounds)
      if (canPlace(q, 4)) return addB(q, Object.assign({ front: [q.fx, q.fy] }, extra));
    }
    return null;
  };
  // a nearest-edge search before the edge grid exists
  // the closest streets to a point, nearest first
  const nearEdges0 = (x, y) => {
    const out = [];
    for (const e of W.edges) {
      if (e.kind === 'carriage' || e.kind === 'ramp' || e.z) continue;
      const P = e.pts;
      if (Math.abs(P[0][0] - x) > e.len + 1400 || Math.abs(P[0][1] - y) > e.len + 1400) continue;
      let bd = 1400, best = null;
      for (let i = 0; i + 1 < P.length; i++) { const [dd, t] = segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (dd < bd) { bd = dd; const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1]; best = { e, d: dd, s: e.cum[i] + (e.cum[i + 1] - e.cum[i]) * t, side: dx * (y - P[i][1]) - dy * (x - P[i][0]) }; } }
      if (best) out.push(best);
    }
    return out.sort((a, b) => a.d - b.d).slice(0, 8);
  };
  const nearestEdge0 = (x, y) => {
    let best = null, bd = 1400;
    for (const e of W.edges) {
      if (e.kind === 'carriage' || e.kind === 'ramp' || e.z) continue;
      const P = e.pts;
      if (Math.abs(P[0][0] - x) > e.len + 1400 || Math.abs(P[0][1] - y) > e.len + 1400) continue;
      for (let i = 0; i + 1 < P.length; i++) { const [dd, t] = segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (dd < bd) { bd = dd; const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1]; best = { e, s: e.cum[i] + (e.cum[i + 1] - e.cum[i]) * t, side: dx * (y - P[i][1]) - dy * (x - P[i][0]) }; } }
    }
    return best;
  };
  const SP = GEO.spot, at = (k, ...rest) => special(k[0], k[1], ...rest);
  // the big ones first, while there is room
  const mall = at(SP.mall, 560, 240, 'shop', { H: 64, roof: '#7d7a74', wall: '#d9c8ad' }, 220);
  const casino = at(SP.casino, 420, 220, 'mid', { H: 96, roof: '#3d4852', wall: '#c2a66a' }, 160);
  for (const b of [mall, casino]) if (b) { const fx = -b.sa, fy = b.ca, ne = nearestEdge0(b.x, b.y); let sd = 1; if (ne) { edgeSample(ne.e, ne.s, tmp); sd = Math.sign((tmp[0] - b.x) * fx + (tmp[1] - b.y) * fy) || 1; } b.lot = { x: b.x + fx * sd * (b.hd + 100), y: b.y + fy * sd * (b.hd + 100), hw: b.hw + 40, hd: 98, a: b.a, type: 'park' }; W.lots.push(b.lot); }
  const shopB = at(SP.shop, 230, 110, 'shop', { H: 58, roof: '#2b2f34', wall: '#8f8a80', tune: true }, 150);
  // (only St. Charles's: across the river the hospitals and police stations are the real ones, 08w_civic.js,
  // placed with the city's other real buildings below and added to these lists there)
  const stc = h => !W.planLandAt(h[0] * WORLD, h[1] * WORLD);
  const hosp = SP.hosp.filter(stc).map((h, i) => at(h, 300, 210, 'hosp', { H: i ? 130 : 160, roof: '#e6e8e3', wall: '#c9d2cf' })).filter(Boolean);
  const pol = SP.police.filter(stc).map((h, i) => at(h, 240, 160, 'police', { H: 80 + i * 10, roof: '#2e3b57', wall: '#c4c9d1' }, 100)).filter(Boolean);
  at(SP.courthouse, 170, 170, 'dome', { H: 100, roof: '#4f6f5c', wall: '#d8d0bd' });
  at(SP.watertower, 40, 40, 'column', { H: 300, roof: '#f2f2ea', wall: '#f2f2ea' });
  // landmarks: each at its spot facing the nearest street, most with a car park in front
  W.landmarks = [];
  GEO.landmarks.forEach(([name, u, v, type], i) => {
    const T0 = LANDMARK[type], b = special(u, v, T0[0], T0[1], 'lm', { lm: type, name, slot: 33 + i, H: T0[2], wall: T0[6], roof: T0[7] }, T0[3]);
    if (!b) { console.warn('landmark not placed:', name); return; }
    W.landmarks.push({ x: b.x, y: b.y, name, type, b });
    if (T0[3] >= 60 && type !== 'gas' && type !== 'drivein' && type !== 'mansion') { // (the mansion has a lawn)
      const fx = b.front[0], fy = b.front[1], dd = Math.min(T0[3] - 16, 150);
      b.lot = { x: b.x + fx * (b.hd + dd / 2 + 4), y: b.y + fy * (b.hd + dd / 2 + 4), hw: b.hw + 20, hd: dd / 2, a: b.a, type: 'park' }; W.lots.push(b.lot);
    }
  });
  // Busch Stadium (its GEO.plan.zones): the ballpark fills the square at the south end of its four blocks, an
  // open bowl of seats round the field, and its car park the rest to the north, rows of parked cars in it
  {
    const Z = n => (GEO.plan.zones.find(z => z[0] === n) || [null, null])[1], Zs = Z('Busch Stadium'), Zp = Z('Ballpark parking');
    if (Zs) {
      const [x0, y0, x1, y1] = Zs.map(v => v * WORLD), hw = (x1 - x0) / 2 - 24, hd = (y1 - y0) / 2 - 24;
      B.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: hw * 2, d: hd * 2, hw, hd, a: 0, ca: 1, sa: 0, H: 70, ridge: 0, kind: 'stadium', name: 'Busch Stadium', roof: '#b8bcc2', wall: '#c9c2b4', roofRGB: [184, 188, 194], wallRGB: [201, 194, 180], seed: 0.3, det: [] });
    }
    if (Zp) {
      const [x0, y0, x1, y1] = Zp.map(v => v * WORLD), lot = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2 - 20, hd: (y1 - y0) / 2 - 20, a: 0, type: 'park' };
      W.lots.push(lot);
      for (let ry = y0 + 70; ry < y1 - 60; ry += 110) for (let rx = x0 + 50; rx < x1 - 40; rx += 34) if (R() < 0.45) W.parkSlots.push({ x: rx, y: ry, a: Math.PI / 2 });
    }
  }
  // downtown's landmarks and the airport: the Gateway Arch on its grounds by the river (W.arch, its legs solid),
  // the real buildings of the city (STL_DEF), and Lambert's buildings and airliners at the gates (planes you can
  // fly, spawnPlanes). The Arch is named on the map by its zone and the airport by the map's own drawing of it
  // (LAM.map), so they get no landmark star of their own
  {
    const solid = (x, y, hw, hd, a) => B.push({ x, y, w: hw * 2, d: hd * 2, hw, hd, a, ca: Math.cos(a), sa: Math.sin(a), H: 30, ridge: 0, kind: 'leg', roof: '#888888', wall: '#888888', roofRGB: [136, 136, 136], wallRGB: [136, 136, 136], seed: 0, det: [] });
    const mark = (b, name) => { if (b) W.landmarks.push({ x: b.x, y: b.y, name, type: 'city', b }); };
    const AZ = (GEO.plan.zones.find(z => z[0] === 'Gateway Arch') || [null, null])[1];
    if (AZ) {
      // (630 ft tall and as wide at about 1.5 units a foot, like the other real buildings; span and height are
      // the centre line of its legs, 598 by 625 ft)
      const ax = (AZ[0] + AZ[2]) / 2 * WORLD, ay = AZ[3] * WORLD - 520, span = 898; // (its centre lined up with the Old Courthouse, as far south in its grounds as its south leg allows)
      W.arch = { x: ax, y: ay, a: Math.PI / 2, span, h: 938 };
      for (const sd of [-1, 1]) solid(ax, ay + sd * span / 2, 38, 38, 0);
    }
    // the real St. Louis buildings (STL_DEF, with their models in 08f to 08j): each faces its nearest street
    // from where it really stands (at, map fractions), or with exact set stands exactly there turned to that
    // heading (in a park, away from the streets)
    // (the nearest free spot to where it really stands, its front square to the street nearest that point, or
    // with exact its own heading; only one with zone set may stand inside a marked-off zone)
    for (const [type, D] of Object.entries(STL_DEF)) {
      const ex = { lm: type, name: D.name, H: D.H, wall: D.wall, roof: D.roof }, X = D.at[0] * WORLD, Y = D.at[1] * WORLD;
      let a = D.exact;
      if (a == null) {
        const ne = nearestEdge0(X, Y);
        if (ne) { edgeSample(ne.e, ne.s, tmp); let nx = tmp[0] - X, ny = tmp[1] - Y; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
          // square to the street: the street's own direction there, the front toward it
          const t = edgeSample(ne.e, Math.min(ne.e.len, ne.s + 5), []), t0 = edgeSample(ne.e, Math.max(0, ne.s - 5), []), tx = t[0] - t0[0], ty = t[1] - t0[1], tl = Math.hypot(tx, ty) || 1;
          let fx = -ty / tl, fy = tx / tl; if (fx * nx + fy * ny < 0) { fx = -fx; fy = -fy; }
          a = Math.atan2(-fx, fy); } else a = 0;
      }
      const ca = Math.cos(a), sa = Math.sin(a);
      // (where the block is smaller than the real footprint it is shrunk in steps, never below 60% (minFit); the
      // model is drawn to its footprint, so it keeps its shape, and b.fit says how much it was shrunk. A tower keeps
      // its real height; anything else shrinks in height too, so a hall keeps its proportions)
      // (the spots are tried cheapest first: every 5% of shrinking costs as much as moving 50 units)
      let bb = null;
      const cand = [];
      for (let fit = 1; fit >= (D.minFit || 0.6) - 1e-6; fit -= 0.05) for (let r = 0; r <= (D.reach || 300); r += 12) cand.push([r + (1 - fit) * 1000, fit, r]);
      cand.sort((p, q) => p[0] - q[0]);
      for (const [, fit, r] of cand) {
        for (let k = 0, n = r ? Math.max(8, Math.round(r / 10)) : 1; k < n && !bb; k++) {
          const an = k / n * TAU, q = { x: X + Math.cos(an) * r, y: Y + Math.sin(an) * r, hw: D.w / 2 * fit, hd: D.d / 2 * fit, a, ca, sa, kind: 'lm', zoneOk: !!D.zone, city: true }; // (on paving too, like the city's own towers)
          if (canPlace(q, 4)) bb = addB(q, Object.assign({ front: [-sa, ca], fit: Math.round(fit * 100) / 100 }, ex, D.tower ? {} : { H: Math.round(D.H * fit) }));
        }
        if (bb) break;
      }
      if (bb) mark(bb, D.name); else console.warn('landmark not placed:', D.name);
    }
    // the real hospitals, schools and police stations, and the gas stations (CIVIC, 08w to 08y): each on its own
    // lot facing a street near where it really stands; the hospitals and stations join the lists above, so you
    // wake up at a real hospital's door and are released at a real station
    CIVIC.place(W, { canPlace, addB, placeAt, claim, obbFill, mark, tiles, hosp, pol, R });
    // the car stores (08dd_dealers.js), each on its own lot facing a street, and the apartment tower you live in
    // at Ballpark Village (08df_apartment.js)
    DEALER.place(W, { canPlace, addB, placeAt, claim, obbFill, mark, tiles, R });
    APT.place(W, { canPlace, addB, placeAt, claim, obbFill, mark, tiles, R });
    // Forest Park's museums, theatre, pavilions, rink, zoo buildings and clubhouse, each in its own spot (08zp_forest.js)
    FP.place(W, { addB, mark });
    // Lambert: its terminals, concourses, tower, cargo buildings, hangars and the Boeing plant, the airliners at
    // their gates and the fighter's spot on the Boeing ramp (08s_lambert.js)
    if (W.airfield) LAM.place(W, B);
  }
  {
    // the town square on Main Street with its fountain, in the middle of a block clear of the streets
    let [px, py] = U(GEO.spot.plaza), best = 1e9, plazaAt = null;
    for (let ry = -700; ry <= 700; ry += 32) for (let rx = -700; rx <= 700; rx += 32) {
      const x = px + rx, y = py + ry, d = Math.hypot(rx, ry);
      if (d >= best) continue;
      let ok = true;
      for (let k = 0; k < 16 && ok; k++) { const a = k / 16 * TAU; for (const rr2 of [0, 60, 110]) { const t = tileAt(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); if (t !== PAVE && t !== GRASS) { ok = false; break; } } }
      if (ok) { best = d; plazaAt = [x, y]; }
    }
    if (plazaAt) { px = plazaAt[0]; py = plazaAt[1]; }
    reserves.push({ x: px, y: py, r: 150 });
    B.push({ x: px, y: py, w: 64, d: 64, hw: 32, hd: 32, a: 0, ca: 1, sa: 0, H: 9, ridge: 0, kind: 'fountain', cx: px, cy: py, roof: '#bfb6a4', wall: '#9e9584', roofRGB: [191, 182, 164], wallRGB: [158, 149, 132], seed: 0, det: [] });
    W.places.plaza = { x: px, y: py };
  }
  await gmark('landmarks');
  // ----- across the river: the city's designed buildings (08k_bld_kit.js), lot by lot along the street -----
  // Each area's rules (BLD_AREA) say how wide a lot is, how much room is left between neighbours, how far back the
  // front stands and how deep a building may go, so downtown fills its blocks wall to wall, south city's flats
  // stand a gangway apart on deep narrow lots, and Wildwood's houses sit far apart in the woods. A lot may be
  // left empty (north city's vacant lots), the end of a block may get a corner design, and now and then a wide
  // lot gets a church or a school; behind a house goes its garage, on the alley or at the end of the driveway.
  // In the suburbs a main road gets the commercial strip near its big junctions and nothing between them.
  const ROWS = { southcity: 1, northcity: 1, hill: 1, midtown: 1 }, DENSE = { downtown: 1, clayton: 1, midtown: 1, southcity: 1, northcity: 1 };
  const SUBURB = { innerring: 1, northcounty: 1, southcounty: 1, westcounty: 1, wildwood: 1, metroeast: 1 };
  const KIND_OF = { downtown: 'tower', clayton: 'tower', midtown: 'mid', southcity: 'row', northcity: 'row', hill: 'row', industrial: 'ind', strip: 'shop' };
  const RRng = r => Rr(r[0], r[1]);
  const garageJobs = [];
  const spaced = {}; // (where each design with a spacing stands so far)
  const placeCity = (e, side, s) => {
    edgeSample(e, s, tmp);
    let area = W.areaAt(tmp[0], tmp[1]);
    if (!area || !BLD_AREA[area]) return s + 120;
    if (e.kind === 'avenue' && SUBURB[area]) {
      const na = W.nodes[e.a], nb = W.nodes[e.b], nearBig = (na.sig === 1 && s < 900) || (nb.sig === 1 && s > e.len - 900);
      if (!nearBig) return s + 200;
      area = 'strip';
    }
    // (in the city's rows the lots face the long sides of a block, as in St. Louis, where the short ends are the
    // corner buildings' sides: a short street there gets no lots of its own)
    if (ROWS[area] && e.len < 560) return e.len;
    const A = BLD_AREA[area], lot = RRng(A.lot), gap = RRng(A.gap), set = RRng(A.set);
    // empty lots, clustered: some blocks lose many, others hardly any (a hash of where the lot is, by 600 units)
    const bh = hash2(Math.floor(tmp[0] / 600) * 1.7, Math.floor(tmp[1] / 600) * 2.3);
    // (the Metro East's empty lots are East St. Louis's: Belleville and Granite City keep theirs)
    const near = area !== 'metroeast' ? 1 : Math.hypot(tmp[0] - 0.91 * WORLD, tmp[1] - 0.43 * WORLD) < 0.05 * WORLD ? 1.9 : 0.25;
    if (R() < A.vacant * near * (bh < 0.3 ? 2.3 : bh < 0.7 ? 0.8 : 0.25)) return s + lot;
    // a corner design's corner door is on its right (+x): it goes only at the end of the block that side faces
    // (+x runs along the street on one side and against it on the other)
    const nearA = s < W.nodes[e.a].r + 34 + lot * 1.2, nearB = s > e.len - W.nodes[e.b].r - 34 - lot * 1.2;
    let role = 'main', room = lot - gap;
    if (((nearA && side > 0) || (nearB && side < 0)) && R() < A.corner && bldPool(area, 'corner').length) role = 'corner';
    else if (R() < (A.big == null ? 0.035 : A.big) && bldPool(area, 'big').length) { role = 'big'; room = lot * 3; }
    // (a design with a spacing, a big church with its spire, keeps that far from its other copies: a city has a parish
    // church every few neighbourhoods, not one on every other block)
    const apart = Dq => !Dq.spacing || !(spaced[Dq.id] || []).some(p => Math.hypot(p[0] - tmp[0], p[1] - tmp[1]) < Dq.spacing);
    const D = bldPick(area, role, room, A.deep, R, apart) || bldPick(area, 'main', room, A.deep, R);
    if (!D) return s + 30;
    const sx = clamp(room / D.w, 0.92, 1.08), w = D.w * sx, sy = Rr(0.94, 1.06);
    if (s + w > e.len - W.nodes[e.b].r - (DENSE[area] && area !== 'midtown' ? 8 : 34)) return e.len;
    // (in the dense city a building too deep for its half of the block is tried shallower: its back is against
    // the building behind it, so only its front shows)
    let q = null, d = 0;
    for (const dk of DENSE[area] ? [1, 0.82, 0.68] : [1]) {
      d = D.d * dk * Rr(0.95, 1.05);
      const t = placeAt(e, s + w / 2, side, w, d, set, KIND_OF[area] || 'house', true);
      t.city = A.set[0] < 12; // (built right up to the sidewalk)
      // a design's front (+z) comes out at (-sin a, cos a): turn it half round where that is not toward the street
      if (-t.sa * t.fx + t.ca * t.fy < 0) { t.a += Math.PI; t.ca = -t.ca; t.sa = -t.sa; }
      if (canPlace(t, 2)) { q = t; break; }
    }
    if (!q) return s + 16;
    const P = D.palette || A.palette, pick = L => L[Math.floor(R() * L.length)];
    const b = addB(q, { proto: D.id, area, H: Math.round(D.h * sy), wall: pick(P.wall), roof: pick(P.roof) });
    b.trimRGB = hex2rgb(pick(P.trim)); b.yard = A.yard;
    if (D.spacing) (spaced[D.id] || (spaced[D.id] = [])).push([q.x, q.y]); // (only once it really stands)
    // its light at night on the ground in front (world.spills, painted into the night light map): a shopfront's
    // glow on the sidewalk, a strip's lit car park, a works' yard light, or a porch light by the front door
    {
      const shop = D.role === 'corner' || area === 'downtown' || area === 'clayton' || (area === 'midtown' && R() < 0.5);
      const S = area === 'strip' ? [1, 120, [0.95, 0.95, 1.0], 0.55] : area === 'industrial' ? [0.4, 120, [1.0, 0.62, 0.3], 0.45]
        : shop ? [area === 'northcity' || area === 'metroeast' ? 0.5 : 0.8, 95, R() < 0.5 ? [1.0, 0.86, 0.62] : [0.92, 0.95, 1.0], 0.8]
        : [{ northcity: 0.08, metroeast: 0.15, southcity: 0.35, hill: 0.45, midtown: 0.3, wildwood: 0.4 }[area] ?? 0.45, 30, [1.0, 0.76, 0.46], 0.5];
      if (R() < S[0]) { const off = d / 2 + S[1] * 0.45; W.spills.push({ x: q.x + q.fx * off + q.ca * (R() - 0.5) * w * 0.3, y: q.y + q.fy * off + q.sa * (R() - 0.5) * w * 0.3, r: S[1], c: S[2], a: S[3] }); }
    }
    // what lies between the building and the street: a lawn, or paving
    const lotDepth = set + 2;
    b.lot = { x: q.x + q.fx * (d / 2 + lotDepth / 2), y: q.y + q.fy * (d / 2 + lotDepth / 2), hw: q.hw + 6, hd: lotDepth / 2, a: q.a, type: A.pave ? 'park' : 'yard' };
    W.lots.push(b.lot);
    // the garage: at the back of the lot on the alley, or at the end of a driveway beside the house (laid out
    // once every street's main buildings stand, so the garages never take the room of the next street's houses)
    if (A.garage && D.role !== 'big') garageJobs.push(() => {
      const G = bldPick(area, 'garage', w, 999, R);
      if (G) {
        const bx = -q.fx, by = -q.fy, alley = A.garage === 'alley', off = alley ? d / 2 + Rr(40, 70) + G.d / 2 : d / 2 - G.d / 2 + Rr(10, 40);
        const sideOff = alley ? Rr(-1, 1) * Math.max(0, (w - G.w) / 2) : (w / 2 + G.w / 2 + Rr(8, 20)) * (R() < 0.5 ? -1 : 1);
        const gq = { x: q.x + bx * off + q.ca * sideOff, y: q.y + by * off + q.sa * sideOff, hw: G.w / 2, hd: G.d / 2, a: q.a, ca: q.ca, sa: q.sa, kind: 'shed' };
        // (a garage beside the house faces the street too; one on the alley faces the alley)
        if (alley) { gq.a = q.a + Math.PI; gq.ca = -q.ca; gq.sa = -q.sa; }
        if (canPlace(gq, 2)) {
          const g = addB(gq, { proto: G.id, area, H: G.h, wall: b.wall, roof: b.roof }); g.trimRGB = b.trimRGB;
          // (a detached garage beside the house: the driveway runs from its door to the curb, the car on it)
          if (!alley && SUBURB[area]) {
            setDrive(sideOff, -off + G.d / 2);
            if (b.slot) { const dd = -off + G.d / 2 + 30; b.slot.x = b.driveway[0] = q.x + q.fx * dd + q.ca * sideOff; b.slot.y = b.driveway[1] = q.y + q.fy * dd + q.sa * sideOff; }
          }
        }
      }
    });
    // a suburban house's driveway: a concrete strip from its garage (on its right, +x) straight out to the curb,
    // across the sidewalk (b.drive, painted on the ground), and often a car on it, nose to the street
    const curb = d / 2 + set + (e.walk || 0) + 3;
    const setDrive = (lat, from) => { b.drive = [q.x + q.fx * from + q.ca * lat, q.y + q.fy * from + q.sa * lat, q.x + q.fx * curb + q.ca * lat, q.y + q.fy * curb + q.sa * lat]; };
    if (SUBURB[area] && !A.garage && area !== 'wildwood') setDrive(q.hw * 0.62, d / 2);
    if (SUBURB[area] && R() < 0.55) {
      const dd = d / 2 + Math.max(30, set * 0.5), dx = q.x + q.fx * dd + q.ca * q.hw * 0.62, dy = q.y + q.fy * dd + q.sa * q.hw * 0.62;
      const slot = { x: dx, y: dy, a: Math.atan2(q.fy, q.fx), house: b }; W.parkSlots.push(slot); b.driveway = [dx, dy]; b.slot = slot;
    }
    if (area === 'strip' || area === 'industrial') for (let k = -2; k <= 2; k++) if (R() < 0.5) W.parkSlots.push({ x: b.lot.x + q.ca * k * 32, y: b.lot.y + q.sa * k * 32, a: Math.atan2(q.fy, q.fx) });
    return s + w + gap;
  };
  // ordinary buildings along every street, styled by the district they stand in
  for (const e of W.edges) {
    if (e.kind === 'carriage' || e.kind === 'ramp') continue;
    // (the dense city builds right to the corner; elsewhere a little room is left at each junction)
    const em = e.pts[e.pts.length >> 1], ear = W.areaAt && W.areaAt(em[0], em[1]), cm = ear === 'downtown' || ear === 'clayton' || ear === 'southcity' || ear === 'northcity' ? 8 : 34;
    const ra = W.nodes[e.a].r + cm, rb = W.nodes[e.b].r + cm;
    for (const side of [1, -1]) {
      let s = ra + Rr(0, 30);
      while (s < e.len - rb) {
        edgeSample(e, s, tmp);
        if (Math.abs(tmp[4]) > 1) { s += 60; continue; }
        if (W.areaAt(tmp[0], tmp[1])) { s = placeCity(e, side, s); continue; } // (across the river: see placeCity)
        // what is built here: the block's style; along main roads only shops near the big junctions
        const st0 = W.styleAt(tmp[0], tmp[1]), S0 = STYLE[st0], art = e.kind === 'avenue';
        let kind = S0 ? S0.build : 'none', w, d, set, gap;
        if (art && kind !== 'farm' && kind !== 'none' && kind !== 'tower' && kind !== 'mid') { // (downtown's towers and the mid-rise ring line the main roads too)
          const na = W.nodes[e.a], nb = W.nodes[e.b], nearBig = (na.sig === 1 && s < 650) || (nb.sig === 1 && s > e.len - 650);
          kind = st0 === 'oldtown' ? 'row' : st0 === 'industrial' ? 'ind' : nearBig ? 'strip' : 'none';
        }
        if (kind === 'none') { s += 200; continue; }
        if (kind === 'tower') { w = Rr(130, 230); d = Rr(110, 160); set = 2; gap = Rr(6, 18); }
        else if (kind === 'mid') { w = Rr(110, 200); d = Rr(80, 115); set = 40; gap = Rr(60, 140); }
        else if (kind === 'row') { w = Rr(54, 80); d = Rr(58, 78); set = 6; gap = Rr(0, 6); }
        else if (kind === 'shop') { w = Rr(70, 150); d = Rr(60, 88); set = 6; gap = Rr(4, 20); }
        else if (kind === 'ind') { w = Rr(220, 420); d = Rr(140, 190); set = 30; gap = Rr(40, 90); }
        else if (kind === 'strip') { w = Rr(180, 340); d = Rr(110, 160); set = 110; gap = Rr(80, 180); }
        else if (kind === 'farm') { w = Rr(70, 100); d = Rr(60, 80); set = 90; gap = Rr(700, 1300); }
        else if (st0 === 'town') { w = Rr(54, 76); d = Rr(52, 70); set = Rr(48, 60); gap = Rr(26, 48); }
        else { w = Rr(68, 96); d = Rr(56, 76); set = Rr(64, 86); gap = Rr(50, 90); }
        const q = placeAt(e, s + w / 2, side, w, d, set, kind === 'strip' ? 'shop' : kind);
        if (canPlace(q, 3)) {
          const ex = {};
          if (kind === 'tower') {
            // downtown's skyline peaks at its core: taller the nearer, all below the real skyscrapers
            const DTc = U(GEO.plan.downtown), near = clamp(1 - Math.hypot(q.x - DTc[0], q.y - DTc[1]) / (0.03 * WORLD), 0, 1);
            ex.H = Math.round(lerp(140, 390, near) * Rr(0.72, 1.1)); if (ex.H > 300) ex.tiers = 1; // (no spires: the real towers (STL) have the skyline's crowns)
          }
          else if (kind === 'mid') ex.H = Math.round(Rr(60, 110));
          else if (kind === 'row') { ex.H = Math.round(Rr(48, 92)); ex.cornice = true; }
          else if (kind === 'shop' || kind === 'strip') ex.H = Math.round(Rr(38, 70));
          else if (kind === 'ind') ex.H = Math.round(Rr(50, 95));
          else if (kind === 'farm') { ex.H = 44; ex.ridge = 22; }
          else { ex.H = Math.round(Rr(34, 46)); ex.ridge = Rr(18, 26); }
          const b = addB(q, ex);
          if (kind === 'tower' || kind === 'mid' || kind === 'ind' || kind === 'shop' || kind === 'strip') roofBoxes(b, Ri(1, 3));
          // what lies between the building and the street: a lawn and driveway, a car park, or a concrete yard
          const lotDepth = set + 2;
          b.lot = { x: q.x + q.fx * (d / 2 + lotDepth / 2), y: q.y + q.fy * (d / 2 + lotDepth / 2), hw: q.hw + (kind === 'strip' || kind === 'ind' ? 30 : 6), hd: lotDepth / 2, a: q.a, type: kind === 'house' || kind === 'farm' ? 'yard' : kind === 'strip' || kind === 'ind' ? 'park' : 'none' };
          W.lots.push(b.lot);
          if (kind === 'house' && R() < 0.6) {
            // a car in the driveway
            // parked nose to the street, its back clear of the house
            const dd = d / 2 + Math.max(30, set * 0.5), dx = q.x + q.fx * dd + q.ca * q.hw * 0.55, dy = q.y + q.fy * dd + q.sa * q.hw * 0.55;
            W.parkSlots.push({ x: dx, y: dy, a: Math.atan2(q.fy, q.fx), house: b });
            b.driveway = [dx, dy];
          }
          if (kind === 'strip' || kind === 'ind') for (let k = -2; k <= 2; k++) if (R() < 0.6) W.parkSlots.push({ x: b.lot.x + q.ca * k * 32, y: b.lot.y + q.sa * k * 32, a: Math.atan2(q.fy, q.fx) });
          if (kind === 'farm' && R() < 0.7) {
            const bq = { x: q.x + q.ca * (w / 2 + 120), y: q.y + q.sa * (w / 2 + 120), hw: 60, hd: 50, a: q.a, ca: q.ca, sa: q.sa, kind: 'farm' };
            if (canPlace(bq, 6)) addB(bq, { H: 70, ridge: 34, wall: '#a8352b', roof: '#5a5550', barn: true });
          }
          s += w + gap;
        } else s += 24;
      }
    }
  }
  for (const job of garageJobs) job();
  // the airport's buildings: two hangars and the office (with a little control cab) behind the apron, facing it
  {
    const A = W.places.airport, front = [A.sa, -A.ca];
    const mk = (lx, ly, type, extra) => { const p = A.toW(lx, ly), T0 = LANDMARK[type]; return addB({ x: p[0], y: p[1], hw: T0[0] / 2, hd: T0[1] / 2, a: A.a, ca: A.ca, sa: A.sa, kind: 'lm' }, Object.assign({ lm: type, front, H: T0[2], wall: T0[6], roof: T0[7] }, extra)); };
    const lx0 = A.len * 0.18;
    mk(lx0 - 200, 600, 'hangar'); mk(lx0 - 20, 600, 'hangar');
    const fbo = mk(lx0 + 180, 590, 'fbo', { name: 'Creve Coeur Airport', slot: 33 + GEO.landmarks.length });
    W.landmarks.push({ x: fbo.x, y: fbo.y, name: 'Creve Coeur Airport', type: 'fbo', b: fbo });
    const ws = A.toW(lx0 + 520, 200); W.windsock = { x: ws[0], y: ws[1], a: A.a + 0.6 };
    // where the planes wait on the apron, noses toward the runway
    W.places.planes = [-160, 20, 200].map(k => { const p = A.toW(lx0 + k, 330); return { x: p[0], y: p[1], a: Math.atan2(-A.ca, A.sa) }; });
  }
  // police cars wait in front of each station; the tune shop's bay is in front of its door
  // (the real stations across the river lay out their own car parks, 08y_transit.js)
  for (const b of pol) if (!b.civic) for (let k = -1; k <= 1; k++) { const fx = -b.sa, fy = b.ca, side = 1; W.copSlots.push({ x: b.x + fx * (b.hd + 50) * side + b.ca * k * 60, y: b.y + fy * (b.hd + 50) * side + b.sa * k * 60, a: b.a }); }
  for (const b of B) {
    if (!b.lot) continue;
    if (b.lot.type === 'park') obbFill(b.lot.x, b.lot.y, b.lot.hw, b.lot.hd, b.lot.a, k => { if (tiles[k] === GRASS) tiles[k] = PAVE; });
  }
  // solid tiles under every building, and the tallest roof per tile
  for (const b of B) {
    if (b.kind === 'reserve') continue;
    const top = Math.round(b.H + (b.ridge || 0) + (b.spire || 0));
    obbFill(b.x, b.y, b.hw, b.hd, b.a, k => { tiles[k] = SOLID; W.hgt[k] = Math.max(W.hgt[k], top); }, 4);
  }
  if (shopB) {
    const fx = -shopB.sa, fy = shopB.ca;
    // the bay is on whichever side faces the road
    const ne = nearestEdge0(shopB.x, shopB.y), toRoad = ne ? (() => { edgeSample(ne.e, ne.s, tmp); return Math.sign((tmp[0] - shopB.x) * fx + (tmp[1] - shopB.y) * fy) || 1; })() : 1;
    W.places.shop = { x: shopB.x + fx * toRoad * (shopB.hd + 72), y: shopB.y + fy * toRoad * (shopB.hd + 72), r: 46 };
  } else { const [x, y] = U(GEO.spot.shop); W.places.shop = { x, y, r: 46 }; }
  const frontOf = b => { if (b.door) return { x: b.door[0], y: b.door[1] }; const ne = nearestEdge0(b.x, b.y); if (!ne) return { x: b.x, y: b.y + b.hd + 40 }; edgeSample(ne.e, ne.s, tmp); const dx = tmp[0] - b.x, dy = tmp[1] - b.y, l = Math.hypot(dx, dy) || 1; return { x: b.x + dx / l * (Math.hypot(b.hw, b.hd) * 0.7 + 30), y: b.y + dy / l * (Math.hypot(b.hw, b.hd) * 0.7 + 30) }; };
  W.places.hospitals = hosp.map(frontOf); W.places.polices = pol.map(frontOf);
  W.places.hospital = W.places.hospitals[0];
  W.places.police = W.places.polices[0];
  // home: a house with a driveway in St. Charles, nearest the old town centre
  {
    let best = null, bd = 1e18;
    const [hx, hy] = U(GEO.spot.home);
    for (const sl of W.parkSlots) if (sl.house) { const d = Math.hypot(sl.x - hx, sl.y - hy); if (d < bd) { bd = d; best = sl; } }
    if (best) {
      const b = best.house;
      W.places.home = b;
      // your house is the first landmark: a detailed model of its own
      b.lm = 'home'; b.front = [Math.cos(best.a), Math.sin(best.a)]; b.H = 44;
      W.landmarks.unshift({ x: b.x, y: b.y, name: 'Your House', type: 'home', b });
      W.places.startCar = { x: best.x, y: best.y, a: best.a };
      W.parkSlots.splice(W.parkSlots.indexOf(best), 1);
      const ox = Math.cos(best.a), oy = Math.sin(best.a), sx = -oy * 30, sy = ox * 30;
      W.places.spawn = { x: best.x + sx + ox * 10, y: best.y + sy + oy * 10, dir: best.a };
      if (tileAt(W.places.spawn.x, W.places.spawn.y) === SOLID) W.places.spawn = { x: best.x - sx, y: best.y - sy };
    } else { W.places.spawn = { x: hx, y: hy }; W.places.startCar = { x: hx + 40, y: hy, a: 0 }; }
  }

  await gmark('buildings');
  // ----- trees: street trees, yards, parks and the woods outside town -----
  const addTree = (x, y, r, kind) => {
    const palm = kind === 'palm', t = { x, y, r: r || Rr(9, 15), v: palm ? 4 : Ri(0, 3), h: palm ? 46 : Rr(26, 36), palm };
    W.trees.push(t);
    const key = Math.floor(y / T) * MAP + Math.floor(x / T);
    let a = W.tGrid.get(key); if (!a) { a = []; W.tGrid.set(key, a); } a.push(t);
    return t;
  };
  // driveways, from the parked spot out to the street, stay clear of trees
  const drive = new Set();
  for (const b of B) if (b.drive) { const [x0, y0, x1, y1] = b.drive, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 12); for (let k = 0; k <= n; k++) for (const sd of [-1, 0, 1]) { const x = lerp(x0, x1, k / n) + (y1 - y0) / (n * 12 || 1) * sd * 0, y = lerp(y0, y1, k / n); drive.add(Math.floor((y + sd * 14) / T) * MAP + Math.floor((x + sd * 14) / T)); } }
  for (const b of B) if (b.driveway) {
    const [dx, dy] = b.driveway, fx = dx - b.x, fy = dy - b.y, l = Math.hypot(fx, fy) || 1;
    for (let d = -40; d <= 160; d += 16) for (const sd of [-1, 0, 1]) { const x = dx + fx / l * d - fy / l * sd * 24, y = dy + fy / l * d + fx / l * sd * 24; drive.add(Math.floor(y / T) * MAP + Math.floor(x / T)); }
  }
  const freeT = (x, y) => { const t = tileAt(x, y), k = Math.floor(y / T) * MAP + Math.floor(x / T); return (t === GRASS || t === PARK) && !W.tGrid.has(k) && !drive.has(k); };
  for (const e of W.edges) {
    if (e.kind !== 'local' && e.kind !== 'street' && e.kind !== 'avenue') continue;
    const step = e.kind === 'local' ? 110 : 150;
    for (let s = W.nodes[e.a].r + 40; s < e.len - W.nodes[e.b].r - 40; s += step) {
      edgeSample(e, s + Rr(-20, 20), tmp);
      if (Math.abs(tmp[4]) > 1) continue;
      for (const side of [1, -1]) {
        const o = e.w / 2 + (e.walk || 10) + Rr(14, 26), x = tmp[0] - tmp[3] * o * side, y = tmp[1] + tmp[2] * o * side;
        if (freeT(x, y) && R() < (W.styleAt(x, y) ? 0.75 : 0.25)) addTree(x, y, Rr(9, 14)); // fewer beyond the towns
      }
    }
  }
  // the city's designed buildings: as many trees as their area's yards hold (b.yard on average), in the back
  // yard behind the building and along its sides, big shade trees in the suburbs and the woods
  for (const b of B) if (b.proto && b.yard > 0 && BLD[b.proto].role !== 'garage') {
    const n = Math.floor(b.yard * Rr(0.5, 1.5) + R()), bx = b.sa, by = -b.ca, big = b.yard >= 2;
    for (let k = 0; k < n; k++) {
      const back = b.hd + Rr(16, 30 + b.yard * 30), along = Rr(-1, 1) * (b.hw + b.yard * 10), fx = -b.sa * (R() < 0.75 ? 1 : -1);
      const x = b.x - fx * 0 + bx * back * (R() < 0.75 ? 1 : -0.6) + b.ca * along, y = b.y + by * back * 1 + b.sa * along;
      if (!freeT(x, y)) continue;
      const t = addTree(x, y, Rr(10, 16));
      // (in the suburbs and the woods, half of them big shade trees: oaks, and a few pines)
      if (big && R() < 0.5) { const pine = R() < 0.2, r = pine ? Rr(15, 20) : Rr(20, 30); Object.assign(t, { r, h: pine ? Rr(85, 120) : r * Rr(2.1, 2.5), v: pine ? 7 : R() < 0.25 ? Ri(4, 6) : Ri(0, 3), kind: pine ? 'pine' : 'oak', tr: pine ? 6 : 9 }); }
    }
  }
  for (const b of B) if (b.kind === 'house' && !b.proto) for (let k = Ri(0, 2); k > 0; k--) { const a = R() * TAU, r = Math.hypot(b.hw, b.hd) + Rr(18, 40), x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r; if (freeT(x, y)) addTree(x, y, Rr(10, 16)); }
  const fn1 = Array.from({ length: 64 }, () => R()), fnoise = (x, y) => { const u = x / 2600, v = y / 2600, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, h = (a, b) => fn1[((a * 7 + b * 13) % 64 + 64) % 64]; const s = t => t * t * (3 - 2 * t); return lerp(lerp(h(i, j), h(i + 1, j), s(fu)), lerp(h(i, j + 1), h(i + 1, j + 1), s(fu)), s(fv)); };
  // big trees where there is room: woods, parks, green leftovers, patches of woodland on the farms and the
  // empty land across the river. Their crowns overlap, so a wood is hard to see through. Each keeps its
  // crown clear of roads, paths, buildings and water, and a little apart from the next big tree.
  const BG2 = 128, bigCells = new Map();
  const roomFor = (x, y, r, gap) => {
    const n = Math.ceil(r * 0.55 / T), tx = Math.floor(x / T), ty = Math.floor(y / T);
    for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
      if (dx * dx + dy * dy > n * n + 1) continue;
      const q = tile(tx + dx, ty + dy);
      if (q !== GRASS && q !== PARK && q !== SAND) return false;
    }
    for (let gy = Math.floor((y - 90) / BG2); gy <= Math.floor((y + 90) / BG2); gy++) for (let gx = Math.floor((x - 90) / BG2); gx <= Math.floor((x + 90) / BG2); gx++) {
      const L = bigCells.get(gy * 1000 + gx); if (!L) continue;
      for (const o of L) if (Math.hypot(o.x - x, o.y - y) < gap * (o.r + r)) return false;
    }
    return true;
  };
  let nBig = 0;
  // no tree under a raised road (a viaduct, a bridge approach, an overpass): its crown would come up through the deck
  const DKG = 512, dkGrid = new Map();
  for (const e of W.edges) if (e.z) for (let i = 0; i + 1 < e.pts.length; i++) {
    if (e.z[i] < 5 && e.z[i + 1] < 5) continue;
    const sg = [e.pts[i], e.pts[i + 1], e.w / 2 + 8], k = Math.floor((e.pts[i][1] + e.pts[i + 1][1]) / 2 / DKG) * 1000 + Math.floor((e.pts[i][0] + e.pts[i + 1][0]) / 2 / DKG);
    let L = dkGrid.get(k); if (!L) { L = []; dkGrid.set(k, L); } L.push(sg);
  }
  const underDeck = (x, y, r) => {
    const gx = Math.floor(x / DKG), gy = Math.floor(y / DKG);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const [a, b, h] of dkGrid.get((gy + dy) * 1000 + gx + dx) || []) if (segDist(x, y, a[0], a[1], b[0], b[1])[0] < h + r + 6) return true;
    return false;
  };
  // no tall trees on the airport or under the climb out of either end of its runway
  const airClear = (x, y) => { const A = W.places.airport; if (!A) return false; const dx = x - A.c[0], dy = y - A.c[1], lx = dx * A.ca + dy * A.sa, ly = -dx * A.sa + dy * A.ca; return Math.abs(lx) < A.len / 2 + 1800 && ly > -250 - Math.max(0, Math.abs(lx) - A.len / 2) * 0.2 && ly < 750; };
  // most of the budget goes to the built part of the map; the empty land across the river gets a light scatter
  const BX0 = 0.02 * WORLD, BX1 = 0.47 * WORLD, BY0 = 0.02 * WORLD, BY1 = 0.45 * WORLD;
  for (let k = 0; k < 900000 && nBig < 60000; k++) {
    const far = k % 10 === 0, x = far ? R() * WORLD : Rr(BX0, BX1), y = far ? R() * WORLD : Rr(BY0, BY1), t = tileAt(x, y);
    if (t !== GRASS && t !== PARK) continue;
    // (St. Charles's own blocks take the near samples; the rest of the map the far ones, thinned by what is built
    // there: woodland patches in the country and the parks, a few big trees in the outer suburbs, none in the city)
    const bst = W.blockStyleAt(x, y), fz = fnoise(x, y);
    if (far === !!bst) continue;
    const st = far ? W.styleAt(x, y) : bst;
    const dens = far ? (!st || st === 'farm' ? (fz > 0.5 ? 0.5 : 0.03) : st === 'park' ? 0.5 : st === 'suburb' ? (fz > 0.6 ? 0.2 : 0) : 0)
      : st === 'woods' ? 1 : st === 'park' ? 0.5 : st === 'green' ? 0.8 : st === 'pocket' ? 0.45 : st === 'farm' ? (fz > 0.56 ? 0.95 : 0.04) : 0;
    if (!dens || R() > dens) continue;
    if (airClear(x, y)) continue;
    if (underDeck(x, y, 38)) continue;
    const pine = R() < (st === 'woods' ? 0.38 : 0.15), r = pine ? Rr(16, 24) : Rr(24, 38);
    if (!roomFor(x, y, r, st === 'woods' || (st === 'farm' && fz > 0.56) ? 0.58 : 0.7)) continue;
    const tr = { x, y, r, h: pine ? Rr(95, 140) : r * Rr(2.1, 2.6), v: pine ? 7 : R() < 0.25 ? Ri(4, 6) : Ri(0, 3), kind: pine ? 'pine' : 'oak', tr: pine ? 6 : 9 };
    W.trees.push(tr); nBig++;
    const key = Math.floor(y / T) * MAP + Math.floor(x / T);
    let tl = W.tGrid.get(key); if (!tl) { tl = []; W.tGrid.set(key, tl); } tl.push(tr);
    const ck = Math.floor(y / BG2) * 1000 + Math.floor(x / BG2);
    let cl = bigCells.get(ck); if (!cl) { cl = []; bigCells.set(ck, cl); } cl.push(tr);
  }
  // small trees dotted through town, where the yards and verges are too tight for the big ones
  for (let k = 0; k < 160000 && W.trees.length < nBig + 20000; k++) {
    const x = R() * WORLD, y = R() * WORLD, t = tileAt(x, y);
    if (t !== GRASS && t !== PARK) continue;
    const st = W.styleAt(x, y);
    if (!st || st === 'woods' || st === 'park' || st === 'green' || st === 'farm') continue;
    const dens = st === 'pocket' ? 0.2 : fnoise(x, y) - 0.62;
    if (R() > dens * 1.6) continue;
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    let nearRoad = false;
    for (let dy = -1; dy <= 1 && !nearRoad; dy++) for (let dx = -1; dx <= 1; dx++) { const q = tile(tx + dx, ty + dy); if (q === ROAD || q === WALK || q === SOLID || q === MEDIAN || q === PAVE) { nearRoad = true; break; } }
    if (!nearRoad && freeT(x, y) && !underDeck(x, y, 20)) addTree(x + Rr(-8, 8), y + Rr(-8, 8), Rr(10, 17));
  }
  for (let k = 0; k < 900; k++) { const x = R() * WORLD, y = R() * WORLD; if (tileAt(x, y) === SAND && freeT(x, y) && R() < 0.5) addTree(x, y, Rr(10, 14)); }
  // a park lid gets the park's trees: oaks in loose rows across it, clear of the roads that cross it
  for (const g of W.tunSegs) {
    if (!g[4]) continue;
    const l = Math.hypot(g[2] - g[0], g[3] - g[1]) || 1, ux = (g[2] - g[0]) / l, uy = (g[3] - g[1]) / l;
    for (let d = 0; d < l; d += 70) for (const o of [-150, -90, -30, 30, 90, 150]) {
      if (R() < 0.45) continue;
      const x = g[0] + ux * d - uy * (o + Rr(-15, 15)), y = g[1] + uy * d + ux * (o + Rr(-15, 15)), k = Math.floor(y / T) * MAP + Math.floor(x / T);
      let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const q = tiles[k + dy * MAP + dx]; if (q === ROAD || q === WALK || q === MEDIAN) { near = true; break; } }
      if (near || W.tGrid.has(k)) continue;
      const r = Rr(24, 34), tr = { x, y, r, h: r * Rr(2.1, 2.6), v: Ri(0, 3), kind: 'oak', tr: 9 };
      W.trees.push(tr); W.tGrid.set(k, [tr]);
    }
  }
  // Forest Park (its GEO.plan.zones) is woods and lawns: big oaks and a few pines scattered over it, kept off
  // the roads through it
  for (const z of GEO.plan.zones) {
    if (z[0] !== 'Forest Park') continue;
    const [x0, y0, x1, y1] = z[1].map(v => v * WORLD);
    for (let y = y0 + 40; y < y1 - 40; y += 80) for (let x = x0 + 40; x < x1 - 40; x += 80) {
      if (R() < 0.5) continue;
      const tx = x + Rr(-30, 30), ty = y + Rr(-30, 30), k = Math.floor(ty / T) * MAP + Math.floor(tx / T);
      let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const q = tiles[k + dy * MAP + dx]; if (q === ROAD || q === WALK || q === MEDIAN || q === SOLID || q === WATER) { near = true; break; } }
      if (near || W.tGrid.has(k) || FP.openAt(tx, ty)) continue; // (not on the park's lawns, fairways and plazas, 08zp_forest.js)
      const pine = R() < 0.18, r = pine ? Rr(17, 22) : Rr(24, 34), tr = { x: tx, y: ty, r, h: pine ? Rr(95, 140) : r * Rr(2.1, 2.6), v: pine ? 7 : R() < 0.25 ? Ri(4, 6) : Ri(0, 3), kind: pine ? 'pine' : 'oak', tr: pine ? 6 : 9 };
      W.trees.push(tr); W.tGrid.set(k, [tr]);
    }
  }
  // the small street and yard trees were placed before the decks were known: any under a raised road goes (a car
  // up on the deck would otherwise run into its trunk below, and its crown would come up through the deck)
  for (let k = W.trees.length - 1; k >= 0; k--) { const t = W.trees[k]; if (!underDeck(t.x, t.y, t.r || 12)) continue; W.trees.splice(k, 1); const a = W.tGrid.get(Math.floor(t.y / T) * MAP + Math.floor(t.x / T)); if (a) a.splice(a.indexOf(t), 1); }
  // no trees on Lambert's airfield, only along its own roads (08s_lambert.js)
  if (W.airfield) for (let k = W.trees.length - 1; k >= 0; k--) { const t = W.trees[k]; if (!LAM.noTree(W, t.x, t.y)) continue; W.trees.splice(k, 1); const a = W.tGrid.get(Math.floor(t.y / T) * MAP + Math.floor(t.x / T)); if (a) { a.splice(a.indexOf(t), 1); if (!a.length) W.tGrid.delete(Math.floor(t.y / T) * MAP + Math.floor(t.x / T)); } }

  // ----- the open grass: woods, groves, brush and rocks in the big empty lawns left over (08zr_scatter.js) -----
  fillGrass(W, tiles, { underDeck, airClear });

  // ----- street lamps -----
  for (const e of W.edges) {
    if (e.kind === 'rural' || e.kind === 'ramp') continue;
    const step = e.kind === 'carriage' ? 1e9 : e.kind === 'local' ? 330 : 240;
    for (let s = W.nodes[e.a].r + 50, k = 0; s < e.len - W.nodes[e.b].r - 30; s += step, k++) {
      edgeSample(e, s, tmp);
      if (Math.abs(tmp[4]) > 1) continue;
      const side = e.kind === 'local' ? (k % 2 ? 1 : -1) : 1;
      for (const sd of e.kind === 'local' ? [side] : [1, -1]) {
        const o = e.w / 2 + 6, x = tmp[0] - tmp[3] * o * sd, y = tmp[1] + tmp[2] * o * sd;
        if (e.kind !== 'avenue' && !W.styleAt(x, y)) continue; // beyond the towns only the main roads are lit
        const t = tileAt(x, y); if (t === WALK || t === GRASS || t === PAVE) W.lamps.push({ x, y });
      }
    }
  }
  for (const H of highways) { const c = cumLen(H.pts); for (let i = 0; i < H.pts.length; i += 6) { const p = H.pts[i]; if (tileAt(p[0], p[1]) === MEDIAN && !(H.z && Math.abs(H.z[i]) > 1) && !inGap(H, c[i]) && !nearDip(H, c[i], 60)) W.lamps.push({ x: p[0], y: p[1], hw: true }); } }

  await gmark('buildingsTrees');
  // ----- walls: the barrier down a highway's middle, parapets along raised roads, railings by the water.
  // Each is kept as a smooth run of points (world.wallRuns, drawn as one strip with sloping tops) and as
  // short pieces for collisions (world.walls) -----
  W.wallRuns = [];
  const wallRun = (pts, zs, h, r, kind) => {
    if (pts.length < 2) return;
    W.wallRuns.push({ pts, z: zs, h, r, kind });
    for (let i = 0; i + 1 < pts.length; i++) W.walls.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], (zs[i] + zs[i + 1]) / 2, h, r, kind]);
  };
  // runs of consecutive points that pass a test, as separate lines
  const runsOf = (P, Z, ok) => { const out = []; let cur = null; for (let i = 0; i + 1 < P.length; i++) { if (ok(i)) { if (!cur) { cur = { p: [P[i]], z: [Z[i]] }; out.push(cur); } cur.p.push(P[i + 1]); cur.z.push(Z[i + 1]); } else cur = null; } return out; };
  for (const H of highways) {
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], Z = H.z || P.map(() => 0);
    // (at an open end the carriageways come together over the last 640: the barrier starts once they are apart)
    const e0 = H.t0 ? 380 : 620, e1 = H.t1 ? 380 : 620;
    for (const r of runsOf(P, Z, i => c[i] >= e0 && c[i + 1] <= L - e1 && !onDeck(H, c[i]) && !onDeck(H, c[i + 1]) && !inGap(H, c[i]) && !inGap(H, c[i + 1]))) wallRun(r.p, r.z, 12, 4, 'jersey');
  }
  // the median's concrete floor (world.medians): wherever the two carriageways run side by side at the same
  // height, from one to the other under the barrier. On the ground it is painted (drawGroundStatic); raised or
  // sunken it is a strip of its own (buildCity) and a surface for groundAt, so a car crossing at a gap in the
  // barrier is held up by it
  W.medians = []; W.medGaps = []; // the gaps in the barrier, their middles, for the tests
  for (const H of highways) { const c = cumLen(H.pts); for (const g of H.gaps) { const p = sampleP(H.pts, c, (g[0] + g[1]) / 2); W.medGaps.push({ name: H.name, x: p[0], y: p[1], dx: p[2], dy: p[3], z: hzAt(H, (g[0] + g[1]) / 2) }); } }
  highways.forEach((H, hi) => {
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], Z = H.z || P.map(() => 0), D = H.deckP;
    const ok = i => (H.closed || (c[i] >= 300 && c[i] <= L - 300)) && !onDeck(H, c[i]) && (!D || (Math.abs(D.zE[i] - D.zW[i]) < 0.5 && Math.abs(D.dE[i] - HW_OFF) < 1 && Math.abs(D.dW[i] + HW_OFF) < 1));
    for (const r of runsOf(P, Z, i => ok(i) && ok(i + 1))) {
      W.medians.push({ pts: r.p, z: r.z });
      for (let i = 0; i + 1 < r.p.length; i++) if (Math.abs(r.z[i]) > 0.2 || Math.abs(r.z[i + 1]) > 0.2) W.decks.push([r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.z[i], r.z[i + 1], MED_HALF + 2, -1, -100 - hi, r.z[i] < -3 && hwRoofAt((r.p[i][0] + r.p[i + 1][0]) / 2, (r.p[i][1] + r.p[i + 1][1]) / 2) ? 1 : 0]);
    }
  });
  // a raised ramp flares out where it meets the highway (up to RAMP_FLARE wider each side, easing to its own
  // width RAMP_FLARE_LEN further on), so there is room to spare taking it at speed: e.fl, per point
  const RAMP_FLARE = 18, RAMP_FLARE_LEN = 300;
  for (const e of W.edges) {
    if (e.kind !== 'ramp' || !e.z || Math.max(...e.z) < 5) continue;
    e.fl = e.pts.map(q => {
      let d = 1e9;
      // (not off the last stretch of a highway that ends in a hand-laid junction: its ramps fork straight on
      // from its end rather than peeling off its side, so a flare there only makes a block of the fork)
      for (const H of highways) { const hc = H.hc || (H.hc = cumLen(H.pts)), HL = hc[hc.length - 1]; for (let k = 0; k + 1 < H.pts.length; k++) { if ((H.t1 && H.t1.hand && hc[k] > HL - 900) || (H.t0 && H.t0.hand && hc[k + 1] < 900)) continue; const a = H.pts[k], b = H.pts[k + 1]; if (Math.abs(a[0] - q[0]) < 900 && Math.abs(a[1] - q[1]) < 900) d = Math.min(d, segDist(q[0], q[1], a[0], a[1], b[0], b[1])[0]); } }
      return RAMP_FLARE * clamp(1 - (d - HW_OFF - CARR_HALF) / RAMP_FLARE_LEN, 0, 1);
    });
  }
  // every raised road surface, for the test below: a parapet never stands on another road's surface at about
  // its own height (two ramps fanning out side by side, a ramp merging into the lanes)
  const RSG = 256, rsGrid = new Map();
  for (const e of W.edges) { if (!e.z) continue; for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1], r = e.w / 2 + 4;
    for (let gy = Math.floor((Math.min(a[1], b[1]) - r) / RSG); gy <= Math.floor((Math.max(a[1], b[1]) + r) / RSG); gy++) for (let gx = Math.floor((Math.min(a[0], b[0]) - r) / RSG); gx <= Math.floor((Math.max(a[0], b[0]) + r) / RSG); gx++) { const k = gy * 4096 + gx; if (!rsGrid.has(k)) rsGrid.set(k, []); rsGrid.get(k).push([e, i]); } } }
  const onOther = (e, x, y, z) => { for (const [o, i] of rsGrid.get(Math.floor(y / RSG) * 4096 + Math.floor(x / RSG)) || []) { if (o === e) continue; const A = o.pts[i], B = o.pts[i + 1], [d, t] = segDist(x, y, A[0], A[1], B[0], B[1]); if (d < o.w / 2 - 3 && Math.abs(lerp(o.z[i], o.z[i + 1], t) - z) < 8) return true; } return false; };
  for (const e of W.edges) {
    const P = e.pts, Z = e.z || P.map(() => 0);
    // a highway side only gets its outer parapet (the middle already has the barrier), except on a double-deck,
    // where each deck is raised on its own and needs both
    const HL = e.kind === 'carriage' ? W.hwLines.find(h => h.name === e.name && h.deckS) : null;
    if (HL && !HL.cum) HL.cum = cumLen(HL.pts);
    const inDeck = i => { const m = [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2], sq = nearestS(HL.pts, HL.cum, m[0], m[1]); return sq >= HL.deckS[0] && sq <= HL.deckS[1]; };
    for (const side of e.kind === 'carriage' ? (HL ? [1, -1] : [1]) : [1, -1]) {
      // parapets sit on the deck's own edge (a deck has no sidewalk, so it is just the road's width)
      const OD = e.fl ? offsetPolyV(P, e.fl.map(f => side * (e.w / 2 + 1 + f))) : offsetPoly(P, side * (e.w / 2 + 1)), O = offsetPoly(P, side * (e.w / 2 + (e.walk ? e.walk : 6) + 3));
      // where a raised ramp leaves or joins the highway, neither may wall the other off: the highway's outer
      // parapet opens beside the ramp, and the ramp's parapets start once it is clear of the highway's lanes
      const mid = i => [(OD[i][0] + OD[i + 1][0]) / 2, (OD[i][1] + OD[i + 1][1]) / 2];
      const open = i => {
        const [x, y] = mid(i);
        if (onOther(e, x, y, (Z[i] + Z[i + 1]) / 2)) return true;
        // the low foot of a slope at a junction: a road turning in there must not meet the parapet's end
        if ((Z[i] + Z[i + 1]) / 2 < 12) for (const nd of [W.nodes[e.a], W.nodes[e.b]]) if (nd.ends && nd.ends.length >= 3 && Math.hypot(nd.x - x, nd.y - y) < 150) return true;
        if (e.kind === 'carriage') return W.elevRamps.some(R => R.some((q, k) => k + 1 < R.length && segDist(x, y, q[0], q[1], R[k + 1][0], R[k + 1][1])[0] < 72));
        if (e.kind === 'ramp') return highways.some(H => H.pts.some((q, k) => k + 1 < H.pts.length && Math.abs(q[0] - x) < 600 && segDist(x, y, q[0], q[1], H.pts[k + 1][0], H.pts[k + 1][1])[0] < HW_OFF + CARR_HALF + 20));
        return false;
      };
      // a carriageway's median side gets one too wherever there is a drop beside it: nothing at about its height
      // just past its edge (neither the median's floor nor the other carriageway, as where the two part at
      // different heights)
      const drop = i => {
        const [x, y] = mid(i), zi = (Z[i] + Z[i + 1]) / 2, dx = OD[i + 1][0] - OD[i][0], dy = OD[i + 1][1] - OD[i][1], l = Math.hypot(dx, dy) || 1;
        const qx = x - dy / l * side * 14, qy = y + dx / l * side * 14;
        if (onOther(e, qx, qy, zi)) return false;
        for (const m of W.medians) for (let k = 0; k + 1 < m.pts.length; k++) { const A = m.pts[k], B = m.pts[k + 1]; if (Math.abs(A[0] - qx) > 200 || Math.abs(A[1] - qy) > 200) continue; const [d, t] = segDist(qx, qy, A[0], A[1], B[0], B[1]); if (d < MED_HALF + 4 && Math.abs(lerp(m.z[k], m.z[k + 1], t) - zi) < 6) return false; }
        return true;
      };
      for (const r of runsOf(OD, Z, i => (Z[i] > 5 || Z[i + 1] > 5) && !open(i) && (side > 0 || e.kind !== 'carriage' || inDeck(i) || drop(i)))) wallRun(r.p, r.z, 9, 3, 'parapet');
      if (e.kind !== 'carriage') {
        const wet = i => Z[i] <= 5 && Z[i + 1] <= 5 && isWater((O[i][0] + O[i + 1][0]) / 2 + (O[i][0] - P[i][0]) * 0.6, (O[i][1] + O[i + 1][1]) / 2 + (O[i][1] - P[i][1]) * 0.6);
        for (const r of runsOf(O, Z, wet)) wallRun(r.p, r.z.map(() => 0), 10, 3, 'bridge');
      }
    }
    if (e.kind === 'carriage') {
      // over the rivers, the highway gets an outer railing too (the guardrail above covers it)
      let over = 0; for (let i = 0; i < P.length; i += 3) if (isWater(P[i][0], P[i][1])) over++;
      if (over) W.bridges.push(e.id);
    } else { let over = false; for (let i = 0; i < P.length; i += 2) if (isWater(P[i][0], P[i][1])) over = true; if (over) W.bridges.push(e.id); }
  }
  // every road's pieces in a grid (world units, RG cells), for roadHit: is there a road piece whose surface
  // (its sidewalk included) comes within pad of x, y and passes test(edge, distance from its middle line,
  // its height there)?
  const RG = 256, rGrid = new Map();
  for (const e of W.edges) { const r = e.w / 2 + (e.walk || 0) + 8; for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1];
    for (let gy = Math.floor((Math.min(a[1], b[1]) - r) / RG); gy <= Math.floor((Math.max(a[1], b[1]) + r) / RG); gy++) for (let gx = Math.floor((Math.min(a[0], b[0]) - r) / RG); gx <= Math.floor((Math.max(a[0], b[0]) + r) / RG); gx++) { const k = gy * 4096 + gx; let L = rGrid.get(k); if (!L) rGrid.set(k, L = []); L.push(e, i); } } }
  const roadHit = (x, y, pad, test) => {
    for (let gy = Math.floor((y - pad) / RG); gy <= Math.floor((y + pad) / RG); gy++) for (let gx = Math.floor((x - pad) / RG); gx <= Math.floor((x + pad) / RG); gx++) {
      const L = rGrid.get(gy * 4096 + gx); if (!L) continue;
      for (let k = 0; k < L.length; k += 2) {
        const e = L[k], i = L[k + 1], a = e.pts[i], b = e.pts[i + 1];
        if (Math.min(a[0], b[0]) > x + 300 || Math.max(a[0], b[0]) < x - 300) continue;
        const [d, t] = segDist(x, y, a[0], a[1], b[0], b[1]);
        if (d > e.w / 2 + (e.walk || 0) + pad) continue;
        if (test(e, d, e.z ? lerp(e.z[i], e.z[i + 1], t) : 0)) return true;
      }
    }
    return false;
  };
  // a raised ramp's deck is not drawn where it lies on the deck of the carriageway it leaves or joins, at about
  // the same height (e.ovl per piece, for addDeck): the carriageway's own surface carries through there and the
  // ramp's starts at its edge, so a ramp peeling off a climbing highway at an angle leaves no seam on it
  for (const e of W.edges) {
    if (e.kind !== 'ramp' || !e.z) continue;
    e.ovl = e.pts.slice(0, -1).map((q, i) => { const r = e.pts[i + 1], zi = (e.z[i] + e.z[i + 1]) / 2; let all = true;
      for (const [x, y] of [q, [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2], r]) if (!roadHit(x, y, -e.w / 2 - 6, (o, d, h) => o.kind === 'carriage' && Math.abs(h - zi) < 10)) all = false;
      return all; });
  }
  // the sides of a sunken road: walls from its floor up to a kerb just above the ground where it is open,
  // and up to the underside of the roof where it runs under the highway in its tunnel. A highway in its dip
  // under a main road has no wall on its median side (the median floor and the barrier are there), nor where a
  // ramp still runs alongside on the ground. e.trWall[side][i] says which pieces have a wall, for buildCity.
  for (const e of W.edges) {
    if (!e.z || !e.z.some(z => z < -0.5)) continue;
    const carr = e.kind === 'carriage', H = carr ? highways.find(q => q.name === e.name) : null, Hc = H && cumLen(H.pts);
    e.trWall = {}; e.trTop = {};
    for (const side of [1, -1]) {
      const O = offsetPoly(e.pts, side * (e.w / 2 + 4)), on = e.trWall[side] = [], tops = e.trTop[side] = [];
      for (let i = 0; i + 1 < O.length; i++) {
        const mx0 = (O[i][0] + O[i + 1][0]) / 2, my0 = (O[i][1] + O[i + 1][1]) / 2;
        let want = true;
        const zHere = (e.z[i] + e.z[i + 1]) / 2;
        if (carr) { const q = sampleP(H.pts, Hc, nearestS(H.pts, Hc, mx0, my0)); if (Math.hypot(q[0] - mx0, q[1] - my0) < HW_OFF) want = false; }
        // no wall stands on another road at about this one's height (a ramp leaving the lanes in the cutting)
        for (const [px, py] of [O[i], [mx0, my0], O[i + 1]]) if (want && roadHit(px, py, 2, (o, d, h) => o !== e && (o.kind === 'ramp' || o.kind === 'carriage') && h > zHere - 4 && h < zHere + 6)) want = false;
        // under a road crossing over the cut on a low deck, the wall stops at the deck's underside (no kerb there)
        let over = 1e9; for (const [px, py] of [O[i], [mx0, my0], O[i + 1]]) roadHit(px, py, 20, (o, d, h) => { if (o !== e && h > zHere + 10 && h < 24) over = Math.min(over, h); return false; });
        on.push(want); tops.push(over < 1e8 ? over - 8 : null);
        if (!want || (e.z[i] >= -3 && e.z[i + 1] >= -3)) continue;
        // in short pieces, each tested where it stands: under the highway's lanes (out to their edge and a car's
        // width more) a wall only rises to the roof's underside, so no kerb stands up in the lanes
        const zf = Math.min(e.z[i], e.z[i + 1]), n = Math.max(1, Math.ceil(Math.hypot(O[i + 1][0] - O[i][0], O[i + 1][1] - O[i][1]) / 12));
        for (let k = 0; k < n; k++) {
          const a = [lerp(O[i][0], O[i + 1][0], k / n), lerp(O[i][1], O[i + 1][1], k / n)], b = [lerp(O[i][0], O[i + 1][0], (k + 1) / n), lerp(O[i][1], O[i + 1][1], (k + 1) / n)];
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          if (carr && hwRoofAt(mx, my)) { W.walls.push([a[0], a[1], b[0], b[1], zf, HW_RT - zf, 3, 'trench']); continue; } // in a highway tunnel: up to the roof
          const roof = !carr && e.kind !== 'ramp' && underRoof(mx, my, ROOF_W + 20) || !carr && e.kind !== 'ramp' && highways.some(H => H.pts.some((q, j) => j + 1 < H.pts.length && Math.abs(q[0] - mx) < 300 && Math.abs(q[1] - my) < 300 && segDist(mx, my, q[0], q[1], H.pts[j + 1][0], H.pts[j + 1][1])[0] < ROOF_W + 20)); // the highway here may be a little raised
          W.walls.push([a[0], a[1], b[0], b[1], zf, roof ? -zf - 12 : tops[i] !== null ? tops[i] - zf : -zf + 8, 3, 'trench']);
        }
      }
    }
  }
  // raised road pieces, for groundAt and the 3D decks
  for (const e of W.edges) {
    if (!e.z) continue;
    for (let i = 0; i + 1 < e.pts.length; i++) if (Math.abs(e.z[i]) > 0.2 || Math.abs(e.z[i + 1]) > 0.2) {
      const d = [e.pts[i][0], e.pts[i][1], e.pts[i + 1][0], e.pts[i + 1][1], e.z[i], e.z[i + 1], e.w / 2 + 6 + (e.fl ? Math.max(e.fl[i], e.fl[i + 1]) : 0), e.id, e.road, 0];
      if (e.z[i] < -3 || e.z[i + 1] < -3) d[9] = (e.kind === 'carriage' ? hwRoofAt((d[0] + d[2]) / 2, (d[1] + d[3]) / 2) : underRoof((d[0] + d[2]) / 2, (d[1] + d[3]) / 2)) ? 1 : 0;
      W.decks.push(d);
    }
  }

  await gmark('walls');
  // ----- what holds the raised roads up: fills (e.fill), columns (world.cols) and overpass piers (world.piers) -----
  // A raised piece low enough stands on fill: a main road's approach on a grassy bank whose sides slope out
  // HILL to 1, a ramp's or a highway's on concrete walls straight down (below FILL_RAMP, FILL_HWY). Higher up it
  // stands on columns: a hammerhead (one column and a cross beam) under a carriageway or a ramp, and a portal
  // (a column each side and a beam under each deck) where one deck of a highway runs over the other. Nothing
  // stands on a road: a fill stops where its footprint would reach another road (an abutment wall closes it
  // off), and a column is moved along a little, or left out, until neither it nor its beam is on or over one.
  const FILL_RAMP = 20, FILL_HWY = 16, HILL = 1.5;
  W.cols = []; W.piers = [];
  const inArch = (x, y) => W.arches.some(A => A.pts.some((q, k) => k + 1 < A.pts.length && Math.abs(q[0] - x) < 500 && Math.abs(q[1] - y) < 500 && segDist(x, y, q[0], q[1], A.pts[k + 1][0], A.pts[k + 1][1])[0] < A.half + 30));
  const zOf = (e, c, s) => { let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; return lerp(e.z[i], e.z[i + 1], clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1)); };
  const fillSegs = [];
  for (const e of W.edges) {
    if (!e.z || !e.z.some(z => z > 2)) continue;
    const P = e.pts, Z = e.z, n = P.length, hw = e.kind === 'carriage' || e.kind === 'ramp';
    const lim = e.kind === 'carriage' ? FILL_HWY : e.kind === 'ramp' ? FILL_RAMP : 80, own = o => o === e || o.road === e.road;
    const O1 = offsetPoly(P, 1);
    e.fill = new Uint8Array(n); e.fillW = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // a highway on its embankment stands on an earth bank too (the bank under the other carriageway beside it
      // is the same bank)
      const bank = e.kind === 'carriage' && hwBankAt(P[i][0], P[i][1]), hill = !hw || bank, mine = o => own(o) || (bank && o.kind === 'carriage' && o.name === e.name);
      if (Z[i] <= 2 || (!bank && Z[i] >= lim) || isWater(P[i][0], P[i][1])) continue;
      const nx = O1[i][0] - P[i][0], ny = O1[i][1] - P[i][1], half = e.w / 2 + 4 + (e.fl ? e.fl[i] : 0), sp = hill ? Z[i] * HILL : 0;
      // the fill's cross-section, from toe to toe: clear of every other road that is not well above it
      let ok = true;
      for (let t = -1; t <= 1.001 && ok; t += 0.125) {
        const x = P[i][0] + nx * t * (half + sp), y = P[i][1] + ny * t * (half + sp);
        if (isWater(x, y) || roadHit(x, y, 4, (o, d, h) => !mine(o) && h < Z[i] + 2)) ok = false;
      }
      if (ok) { e.fill[i] = hill ? 1 : 2; e.fillW[i] = sp; }
    }
    // collisions with the sides, for something on the ground: a concrete fill's wall, an embankment part way up
    for (let i = 0; i + 1 < n; i++) {
      if (!e.fill[i] || !e.fill[i + 1]) continue;
      const half = e.w / 2 + 4, zz = Math.min(Z[i], Z[i + 1]), wall = e.fill[i] === 2;
      fillSegs.push([P[i], P[i + 1], half + Math.max(e.fillW[i], e.fillW[i + 1])]);
      if (zz < 6) continue;
      for (const sd of [1, -1]) {
        const off = wall ? half + 1 : half + (e.fillW[i] + e.fillW[i + 1]) / 2 * 0.55;
        const a = [P[i][0] + (O1[i][0] - P[i][0]) * off * sd, P[i][1] + (O1[i][1] - P[i][1]) * off * sd], b = [P[i + 1][0] + (O1[i + 1][0] - P[i + 1][0]) * off * sd, P[i + 1][1] + (O1[i + 1][1] - P[i + 1][1]) * off * sd];
        W.walls.push([a[0], a[1], b[0], b[1], 0, wall ? zz - 5 : zz * 0.4, 3, 'fill']);
      }
    }
  }
  // columns: every SP along a raised piece that is not on fill and high enough to need them
  const colAt = (x, y, r, top, skip) => !roadHit(x, y, r + 4, (o, d, h) => !skip(o) && h < top + 2) && !inArch(x, y);
  const beamAt = (ax, ay, bx, by, r, bot, top, skip) => { for (let k = 0; k <= 8; k++) { const x = lerp(ax, bx, k / 8), y = lerp(ay, by, k / 8); if (roadHit(x, y, r + 3, (o, d, h) => !skip(o) && h > bot - 30 && h < top + 2)) return false; } return true; };
  const putCol = (x, y, r, top, road) => { const z0 = isWater(x, y) ? -14 : -1; W.cols.push({ x, y, r, z0, z1: top, road }); W.walls.push([x, y, x + 0.01, y, z0, top - z0, r, 'pier']); };
  for (const e of W.edges) {
    if (!e.z || !e.z.some(z => z > 10)) continue;
    const P = e.pts, c = cumLen(P), L = c[c.length - 1], carr = e.kind === 'carriage', ramp = e.kind === 'ramp', zMin = carr || ramp ? 10 : 20;
    const SP = carr ? 320 : ramp ? 230 : 200, r = carr ? 10 : ramp ? 7 : 9, own = o => o === e || o.road === e.road;
    for (let s0 = SP / 2; s0 < L - 20; s0 += SP) {
      for (const dl of [0, 40, -40, 80, -80, 120, -120]) {
        const s = s0 + dl; if (s < 20 || s > L - 20) continue;
        let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++;
        if (e.fill && (e.fill[i] || e.fill[i + 1])) break; // on fill here
        const z = zOf(e, c, s); if (z <= zMin) break;
        const q = sampleP(P, c, s), nx = -q[3], ny = q[2], top = z - 8, half = e.w / 2 + 4 + (e.fl ? e.fl[i] : 0);
        // another deck of the same highway right above (the double-deck): its portals hold this one up
        let over = false; roadHit(q[0], q[1], 0, (o, d, h) => { if (o !== e && carr && o.kind === 'carriage' && o.name === e.name && h > z + 20 && d < o.w / 2 + half) over = true; return false; });
        if (over) break;
        // another deck of the same highway right below: a portal, its columns outside both decks and a beam under
        // the lower deck; the upper deck sits on the columns' heads (a beam under it would be in the way of the
        // traffic on the lower one)
        let low = null; roadHit(q[0], q[1], 0, (o, d, h) => { if (o !== e && carr && o.kind === 'carriage' && o.name === e.name && h < z - 20 && h > 10 && d < o.w / 2 + half) { const cc = o._c || (o._c = cumLen(o.pts)), sq = nearestS(o.pts, cc, q[0], q[1]), p2 = sampleP(o.pts, cc, sq); low = { o, h, lat: (p2[0] - q[0]) * nx + (p2[1] - q[1]) * ny }; } return false; });
        if (low) {
          const hl = low.o.w / 2 + 4, lo = Math.min(-half, low.lat - hl) - 12, hi = Math.max(half, low.lat + hl) + 12, sk = o => own(o) || o === low.o;
          const A = [q[0] + nx * lo, q[1] + ny * lo], B = [q[0] + nx * hi, q[1] + ny * hi];
          if (!colAt(A[0], A[1], 8, top, sk) || !colAt(B[0], B[1], 8, top, sk) || !beamAt(A[0], A[1], B[0], B[1], 8, low.h - 17, low.h - 8, sk)) continue;
          putCol(A[0], A[1], 8, top, e.road); putCol(B[0], B[1], 8, top, e.road);
          for (const Q of [A, B]) W.piers.push({ beam: [Q[0] - q[2] * 9, Q[1] - q[3] * 9, Q[0] + q[2] * 9, Q[1] + q[3] * 9, 11, top - 6, top], road: e.road });
          W.piers.push({ beam: [A[0], A[1], B[0], B[1], 8, low.h - 17, low.h - 8], road: low.o.road });
          break;
        }
        // a hammerhead: one column under the middle, its beam across under the deck
        const bh = carr ? 9 : 6, A = [q[0] - nx * (half - 8), q[1] - ny * (half - 8)], B = [q[0] + nx * (half - 8), q[1] + ny * (half - 8)];
        if (!colAt(q[0], q[1], r, top, own) || !beamAt(A[0], A[1], B[0], B[1], carr ? 8 : 6, top - bh, top, own)) continue;
        putCol(q[0], q[1], r, top - bh, e.road);
        W.piers.push({ beam: [A[0], A[1], B[0], B[1], carr ? 8 : 6, top - bh, top], road: e.road });
        break;
      }
    }
  }
  // the pier in the median under a main road crossing over a highway: a concrete wall along the median, up to
  // a cap under the road's deck (the barrier runs into it)
  for (const X of W.overX) {
    const H = X.H, hc = cumLen(H.pts);
    if (onDeck(H, X.sH) || inGap(H, X.sH) || (H.deckS && X.sH > H.deckS[0] - 200 && X.sH < H.deckS[2] + 200)) continue;
    const ca = cumLen(X.a.pts), zA = zOf(X.a, ca, X.sA), zM = hzAt(H, X.sH);
    if (zA - 8 - zM < 14) continue;
    const q = sampleP(H.pts, hc, X.sH), sk = skew(X.a.pts, X.sA, H.pts, X.sH), len = Math.max(20, ((X.a.lanes || 2) * RK.avenue.laneW - 10) * sk);
    const A = [q[0] - q[2] * len, q[1] - q[3] * len], B = [q[0] + q[2] * len, q[1] + q[3] * len];
    W.piers.push({ beam: [A[0], A[1], B[0], B[1], 6, zM - 1, zA - 14], road: -1 }, { beam: [A[0] - q[2] * 6, A[1] - q[3] * 6, B[0] + q[2] * 6, B[1] + q[3] * 6, 9, zA - 14, zA - 8], road: -1 });
    W.walls.push([A[0], A[1], B[0], B[1], zM, zA - 8 - zM, 6, 'pier']);
  }
  // nothing stands under a deck lower than itself or down in an open cut: lamps (64 high) and trees go there;
  // an exit sign's gantry (116 over its road) slides back along its carriageway until no deck is over it, and
  // stands at the carriageway's own height, its pole just inside the kerb where the carriageway is in a cut
  const deckOver = (x, y, z0, top, r) => roadHit(x, y, r, (o, d, h) => (h > z0 + 2 && h - 8 < top) || (h < z0 - 3 && d < o.w / 2 && !(o.kind === 'carriage' ? hwRoofAt(x, y) : underRoof(x, y))));
  W.lamps = W.lamps.filter(l => !deckOver(l.x, l.y, 0, 64, 2));
  for (const N of W.nodes) if (N.masts) N.masts = N.masts.filter(m => { for (let k = 0; k <= 4; k++) if (deckOver(m.x + (m.ax - m.x) * k / 4, m.y + (m.ay - m.y) * k / 4, 0, 82, 3)) return false; return true; });
  for (let k = W.trees.length - 1; k >= 0; k--) { const t = W.trees[k]; if (!deckOver(t.x, t.y, 0, t.h || 40, (t.r || 10) * 0.6)) continue; W.trees.splice(k, 1); const a = W.tGrid.get(Math.floor(t.y / T) * MAP + Math.floor(t.x / T)); if (a) { a.splice(a.indexOf(t), 1); if (!a.length) W.tGrid.delete(Math.floor(t.y / T) * MAP + Math.floor(t.x / T)); } }
  for (const g of W.signs) {
    if (!g.cp) continue;
    const cc = g.cp.cum || (g.cp.cum = cumLen(g.cp.pts)), zAtS = sq => { let i = 0; while (i < cc.length - 2 && cc[i + 1] < sq) i++; return g.cp.z ? lerp(g.cp.z[i], g.cp.z[i + 1], clamp((sq - cc[i]) / ((cc[i + 1] - cc[i]) || 1), 0, 1)) : 0; };
    for (let back = 0; back <= 900; back += 50) {
      const sq = Math.max(60, g.s - back), q = sampleP(g.cp.pts, cc, sq), z0 = zAtS(sq), ax = -q[3], ay = q[2];
      let bad = false; for (let k = -1; k <= 1.001 && !bad; k += 0.25) bad = roadHit(q[0] + ax * (g.len / 2 + 16) * k, q[1] + ay * (g.len / 2 + 16) * k, 3, (o, d, h) => o !== g.cp && o.name !== g.cp.name && h > z0 + 2 && h - 8 < z0 + 118);
      g.x = q[0]; g.y = q[1]; g.dx = q[2]; g.dy = q[3]; g.z = z0; if (z0 < -1) g.inCut = true;
      if (!bad) break;
    }
    delete g.cp;
  }
  // no tree or lamp grows out of an embankment's side
  const fGrid = new Map();
  for (const f of fillSegs) { const [a, b, h] = f; for (let gy = Math.floor((Math.min(a[1], b[1]) - h - 20) / RG); gy <= Math.floor((Math.max(a[1], b[1]) + h + 20) / RG); gy++) for (let gx = Math.floor((Math.min(a[0], b[0]) - h - 20) / RG); gx <= Math.floor((Math.max(a[0], b[0]) + h + 20) / RG); gx++) { const k = gy * 4096 + gx; let L = fGrid.get(k); if (!L) fGrid.set(k, L = []); L.push(f); } }
  const onFill = (x, y, r) => (fGrid.get(Math.floor(y / RG) * 4096 + Math.floor(x / RG)) || []).some(([a, b, h]) => segDist(x, y, a[0], a[1], b[0], b[1])[0] < h + r);
  for (let k = W.trees.length - 1; k >= 0; k--) { const t = W.trees[k]; if (!onFill(t.x, t.y, (t.r || 12) * 0.5)) continue; W.trees.splice(k, 1); const a = W.tGrid.get(Math.floor(t.y / T) * MAP + Math.floor(t.x / T)); if (a) a.splice(a.indexOf(t), 1); }
  W.lamps = W.lamps.filter(l => !onFill(l.x, l.y, 4) && !W.cols.some(c => Math.abs(c.x - l.x) < 16 && Math.abs(c.y - l.y) < 16));

  await gmark('supports');
  // the sloping ends of raised roads, where the deck is too high to step onto but too low to walk under:
  // solid to people on foot (world.bank)
  W.bank = new Uint8Array(MAP * MAP);
  for (const d of W.decks) {
    const r = d[6], x0 = Math.max(0, Math.floor((Math.min(d[0], d[2]) - r) / T)), x1 = Math.min(MAP - 1, Math.floor((Math.max(d[0], d[2]) + r) / T));
    const y0 = Math.max(0, Math.floor((Math.min(d[1], d[3]) - r) / T)), y1 = Math.min(MAP - 1, Math.floor((Math.max(d[1], d[3]) + r) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const [dd, t] = segDist((x + 0.5) * T, (y + 0.5) * T, d[0], d[1], d[2], d[3]);
      if (dd > r) continue;
      const h = d[4] + (d[5] - d[4]) * t;
      if ((h > 6 && h < 34) || (h < -3 && !d[9])) W.bank[y * MAP + x] = 1;
    }
  }

  // ----- crosswalks at junctions with lights or stop signs (people cross here) -----
  W.nodes.forEach((N, ni) => {
    if (N.sig !== 1 && N.sig !== 2) return;
    N.xw = [];
    N.ends.forEach((id, k) => {
      const e = W.edges[id];
      if (!e.walk || e.oneway) return;
      const u = N.dir[k], d = (N.rk ? N.rk[k] : N.r) + 10, cx = N.x + u[0] * d, cy = N.y + u[1] * d, half = e.w / 2 + e.walk * 0.6;
      const a = [cx + u[1] * half, cy - u[0] * half], b = [cx - u[1] * half, cy + u[0] * half];
      const ta = [Math.floor(a[0] / T), Math.floor(a[1] / T)], tb = [Math.floor(b[0] / T), Math.floor(b[1] / T)];
      N.xw.push({ x: cx, y: cy, ang: Math.atan2(u[1], u[0]), len: e.w });
      if (tile(ta[0], ta[1]) !== WALK || tile(tb[0], tb[1]) !== WALK) return;
      for (const [p, q] of [[ta, tb], [tb, ta]]) {
        const key = p[1] * MAP + p[0]; let L = W.cross.get(key); if (!L) { L = []; W.cross.set(key, L); }
        L.push({ tx: q[0], ty: q[1], node: ni, grp: N.grp[k] });
      }
    });
  });

  // ----- roadside spots for jobs, crates and stunt ramps -----
  for (const e of W.edges) {
    if (!e.walk || e.z) continue;
    for (let s = W.nodes[e.a].r + 80; s < e.len - W.nodes[e.b].r - 80; s += 260) {
      edgeSample(e, s, tmp);
      const o = e.w / 2 + e.walk * 0.5, x = tmp[0] - tmp[3] * o, y = tmp[1] + tmp[2] * o;
      if (tileAt(x, y) === WALK && W.styleAt(x, y)) W.spots.push([x, y]); // only in the towns, not the bare land
    }
  }
  {
    const cs = W.spots.slice();
    for (let i = cs.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = cs[i]; cs[i] = cs[j]; cs[j] = t; }
    for (const s of cs) { if (W.pickupSpots.length >= 60) break; if (W.pickupSpots.every(q => Math.hypot(q[0] - s[0], q[1] - s[1]) > 1500)) W.pickupSpots.push(s); }
  }
  {
    const treeIn = (tx, ty) => W.tGrid.has(ty * MAP + tx);
    const rampOK = (tx, ty, d) => {
      const px = -DY[d], py = DX[d];
      for (let k = -7; k <= 15; k++) for (let s = -1; s <= 1; s++) {
        const x = tx + DX[d] * k + px * s, y = ty + DY[d] * k + py * s, t = tile(x, y);
        if (t === SOLID || t === WATER || t === MEDIAN || treeIn(x, y)) return false;
        if (k <= 1 && t === ROAD) return false;
      }
      return true;
    };
    for (let k = 0; k < 60000 && W.ramps.length < 18; k++) {
      const tx = Ri(4, MAP - 5), ty = Ri(4, MAP - 5), t = tile(tx, ty);
      if (t !== PARK && t !== PAVE && t !== SAND && t !== GRASS) continue;
      if (t === GRASS && R() < 0.85) continue;
      const d = Ri(0, 3);
      if (!rampOK(tx, ty, d)) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
      // only in the built part of the map, near a road you can drive up
      const st = W.styleAt(x, y);
      if (!st || st === 'woods') continue;
      let road = false; for (let a = 0; a < 8 && !road; a++) for (const r of [120, 240, 360]) if (tileAt(x + Math.cos(a * TAU / 8) * r, y + Math.sin(a * TAU / 8) * r) === ROAD) { road = true; break; }
      if (!road || W.ramps.some(r => Math.hypot(r.x - x, r.y - y) < 1800)) continue;
      W.ramps.push({ x, y, a: DIR_A[d], id: W.ramps.length });
    }
  }

  // the bus stops along the main roads, now the trees and lamps stand (08y_transit.js)
  CIVIC.placeStops(W);
  // the downtown fill (08z_fill.js): clears trees, lamps, jumps and spots off it, then adds its own trees, lamps,
  // fences and walls, the channel's sunken floor and its buildings, and finds the level crossings
  FILL.after(W, tiles);
  FP.after(W, tiles); // (Forest Park's woods, groves, benches, lamps, fences and car parks, 08zp_forest.js)
  DEALER.after(W, tiles, obbFill); // (the car stores: their bays, walls, doors and cars on show)
  APT.after(W, tiles, obbFill); // (the apartment tower's doors and parking)

  // ----- the rivers' beds: every lake, pond and river lies below the land (02c_river.js) -----
  RIVER.build(tiles, FP.overWater, FP.formal, FP.shallow);
  // the river bridges' solid parts: towers, piers, portals (BRIDGE in 08b_models.js, each bridge's own file)
  for (const A of W.arches) { const B = A.id && BRIDGE[A.id]; if (B && B.solids) { try { B.solids(W, A); } catch (err) { console.error('bridge solids failed:', A.id, err); } } }
  // ----- lookup grids -----
  const GC = W.GC, GN = W.GN = Math.ceil(WORLD / GC);
  const mk = n => Array.from({ length: n * n }, () => []);
  W.bGrid = mk(GN); W.treeCells = mk(GN); W.lampCells = mk(GN);
  const CG = W.CG, CGN = W.CGN = Math.ceil(WORLD / CG);
  W.cB = new Array(CGN * CGN); W.cW = new Array(CGN * CGN);
  const add = (arr, n, cell, x0, y0, x1, y1, v) => {
    for (let y = Math.max(0, Math.floor(y0 / cell)); y <= Math.min(n - 1, Math.floor(y1 / cell)); y++) for (let x = Math.max(0, Math.floor(x0 / cell)); x <= Math.min(n - 1, Math.floor(x1 / cell)); x++) { const k = y * n + x; (arr[k] || (arr[k] = [])).push(v); }
  };
  B.forEach((b, i) => {
    const r = Math.hypot(b.hw, b.hd);
    add(W.bGrid, GN, GC, b.x - r, b.y - r, b.x + r, b.y + r, b);
    if (!b.hollow) add(W.cB, CGN, CG, b.x - r, b.y - r, b.x + r, b.y + r, i); // (a car store is solid only where its walls are, W.walls)
  });
  W.walls.forEach((w, i) => add(W.cW, CGN, CG, Math.min(w[0], w[2]) - 8, Math.min(w[1], w[3]) - 8, Math.max(w[0], w[2]) + 8, Math.max(w[1], w[3]) + 8, i));
  const DG = W.DG, DGN = W.DGN = Math.ceil(WORLD / DG);
  W.dGrid = new Array(DGN * DGN);
  for (const d of W.decks) add(W.dGrid, DGN, DG, Math.min(d[0], d[2]) - d[6], Math.min(d[1], d[3]) - d[6], Math.max(d[0], d[2]) + d[6], Math.max(d[1], d[3]) + d[6], d);
  const EG = W.EG, EGN = W.EGN = Math.ceil(WORLD / EG);
  W.eGrid = mk(EGN);
  for (const e of W.edges) { const seenC = new Set(); for (const p of e.pts) { const k = clamp(Math.floor(p[1] / EG), 0, EGN - 1) * EGN + clamp(Math.floor(p[0] / EG), 0, EGN - 1); if (!seenC.has(k)) { seenC.add(k); W.eGrid[k].push(e.id); } } }
  for (const t of W.trees) W.treeCells[clamp(Math.floor(t.y / GC), 0, GN - 1) * GN + clamp(Math.floor(t.x / GC), 0, GN - 1)].push(t);
  for (const l of W.lamps) W.lampCells[clamp(Math.floor(l.y / GC), 0, GN - 1) * GN + clamp(Math.floor(l.x / GC), 0, GN - 1)].push(l);
  for (const key of W.tGrid.keys()) if (key >= 0 && key < MAP * MAP) W.treeTile[key] = 1;
  // tiles a car cannot drive through: buildings, water, the highway median, trees, and every wall
  for (let k = 0; k < MAP * MAP; k++) { const t = tiles[k]; W.nogo[k] = (t === SOLID || t === WATER || t === MEDIAN || W.treeTile[k]) ? 1 : 0; }
  for (const w of W.walls) if (w[4] < 4) thick([[w[0], w[1]], [w[2], w[3]]], null, 10, k => { W.nogo[k] = 1; });

  await gmark('grids');
  // ----- the map picture, one pixel per tile -----
  const mc = document.createElement('canvas'); mc.width = MAP; mc.height = MAP;
  const mg = mc.getContext('2d', { willReadFrequently: true }), img = mg.createImageData(MAP, MAP);
  const MC = [[24, 66, 90], [150, 138, 104], [70, 104, 66], [176, 184, 192], [96, 102, 110], [104, 108, 114], [44, 48, 56], [62, 118, 66], [214, 196, 132]];
  for (let k = 0; k < MAP * MAP; k++) {
    let c = MC[tiles[k]];
    if (tiles[k] === ROAD && (W.flags[k] & 4)) c = [222, 196, 120];
    img.data[k * 4] = c[0]; img.data[k * 4 + 1] = c[1]; img.data[k * 4 + 2] = c[2]; img.data[k * 4 + 3] = 255;
  }
  mg.putImageData(img, 0, 0);
  mg.lineCap = 'round';
  for (const e of W.edges) if (e.z) {
    mg.strokeStyle = e.hwy || e.kind === 'ramp' ? 'rgb(222,196,120)' : 'rgb(176,184,192)'; mg.lineWidth = Math.max(1.5, e.w / T);
    mg.beginPath(); e.pts.forEach((p, i) => (i ? mg.lineTo(p[0] / T, p[1] / T) : mg.moveTo(p[0] / T, p[1] / T))); mg.stroke();
  }
  FILL.mini(mg); // (the main line's track, 08z_fill.js)
  W.minimap = mc;

  // ----- the map's own layer (W.planMap): the marked-off places and the parks; every road is built now -----
  const pc = document.createElement('canvas'); pc.width = MAP; pc.height = MAP;
  planOut.paint(pc.getContext('2d'));
  W.planMap = pc;

  // ---- the plan's neighbourhood streets: map only, never built ----
  // The planned land between the main roads and highways is split into blocks as in St. Charles, and each
  // block is filled with a grid of streets. Near downtown the grid is tight, straight and lined up with its
  // main road, on one lattice shared by its neighbours so streets carry on across the main roads; further
  // out the blocks grow longer (still straight), some streets end in cul-de-sacs and a few subdivisions sit
  // on a slant; the outer suburbs and the land round the loose towns (GEO.plan.loose, such as Wildwood) get
  // no streets for now; in the far country only a few rural roads, and
  // some blocks stay woods. A town has its own small grid round its centre (GEO.plan.downtown, suburbs,
  // towns). Streets end on the
  // road at their block's edge, never on a highway, and stop at parks and the water. W.plan.streets keeps
  // them for drawBigMap, bucketed in W.plan.sGrid. Returns paint(pass): 0 paints the kerbs into the plan
  // picture, 1 the road surface, so the caller can lay the main roads' kerbs between the two.
  function planStreets(roads, hws, ramps) {
    // its own random numbers, so the built map is untouched; each block starts its own sequence from where
    // it lies (blockSeed), so changing one block never reshuffles the streets of the others
    let PRS = mulberry32((seed ^ 0x5f3a7c1) >>> 0);
    const PR = () => PRS();
    const blockSeed = (x, y) => { PRS = mulberry32(((Math.floor(x / 64) * 73856093) ^ (Math.floor(y / 64) * 19349663) ^ seed ^ 0x5f3a7c1) >>> 0); };
    const Pr = (a, b) => a + PR() * (b - a), Pp = a => a[Math.floor(PR() * a.length)];
    const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // the plan's land: what can only be reached from home by crossing a river, so not St. Charles
    const land = new Uint8Array(MAP * MAP), stk = new Int32Array(MAP * MAP);
    for (const L of W.lands) fillPoly(L.poly, k => { land[k] = 1; });
    for (const r of W.rivers) fillPoly(r.poly, k => { land[k] = 0; });
    const hm = U(GEO.spot.home), h0 = Math.floor(hm[1] / T) * MAP + Math.floor(hm[0] / T);
    let sp = 0;
    if (land[h0] === 1) { land[h0] = 2; stk[sp++] = h0; }
    while (sp) {
      const k = stk[--sp], x = k % MAP;
      if (x > 0 && land[k - 1] === 1) { land[k - 1] = 2; stk[sp++] = k - 1; }
      if (x < MAP - 1 && land[k + 1] === 1) { land[k + 1] = 2; stk[sp++] = k + 1; }
      if (k >= MAP && land[k - MAP] === 1) { land[k - MAP] = 2; stk[sp++] = k - MAP; }
      if (k < MAP * MAP - MAP && land[k + MAP] === 1) { land[k + MAP] = 2; stk[sp++] = k + MAP; }
    }
    const tk = (x, y) => clamp(Math.floor(y / T), 0, MAP - 1) * MAP + clamp(Math.floor(x / T), 0, MAP - 1);
    // cells: -1 free, -2 not the plan's (St. Charles, water, the bank, anything built), -3 a road, -4 a highway, -5 a park,
    // -6 a marked-off zone
    const RC = 64, RN = Math.ceil(WORLD / RC), reg = new Int32Array(RN * RN).fill(-1);
    const cellOf = (x, y) => clamp(Math.floor(y / RC), 0, RN - 1) * RN + clamp(Math.floor(x / RC), 0, RN - 1);
    for (let cy = 0; cy < RN; cy++) for (let cx = 0; cx < RN; cx++) { const k = tk((cx + 0.5) * RC, (cy + 0.5) * RC); if (land[k] !== 1 || tiles[k] !== GRASS) reg[cy * RN + cx] = -2; }
    const parks = (GEO.plan.parks || []).map(([name, u, v, rx, ry]) => ({ name, x: u * WORLD, y: v * WORLD, rx: rx * WORLD, ry: ry * WORLD }));
    for (const P of parks) for (let cy = Math.floor((P.y - P.ry) / RC); cy <= Math.floor((P.y + P.ry) / RC); cy++) for (let cx = Math.floor((P.x - P.rx) / RC); cx <= Math.floor((P.x + P.rx) / RC); cx++) {
      const k = cy * RN + cx, dx = ((cx + 0.5) * RC - P.x) / P.rx, dy = ((cy + 0.5) * RC - P.y) / P.ry;
      if (reg[k] === -1 && dx * dx + dy * dy < 1) reg[k] = -5;
    }
    // every road and highway: a strip of cells either side, and its pieces in a bucket grid for nearRoad
    const SG = 512, SGN = Math.ceil(WORLD / SG), segs = Array.from({ length: SGN * SGN }, () => []);
    const addSegs = (P, hw) => { for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; segs[clamp(Math.floor((a[1] + b[1]) / 2 / SG), 0, SGN - 1) * SGN + clamp(Math.floor((a[0] + b[0]) / 2 / SG), 0, SGN - 1)].push([a[0], a[1], b[0], b[1], hw]); } };
    const strip = (P, rad, v, built) => {
      for (let i = 0; i + 1 < P.length; i++) {
        const p = P[i], q = P[i + 1];
        for (let cy = Math.max(0, Math.floor((Math.min(p[1], q[1]) - rad) / RC)); cy <= Math.min(RN - 1, Math.floor((Math.max(p[1], q[1]) + rad) / RC)); cy++)
          for (let cx = Math.max(0, Math.floor((Math.min(p[0], q[0]) - rad) / RC)); cx <= Math.min(RN - 1, Math.floor((Math.max(p[0], q[0]) + rad) / RC)); cx++) {
            const k = cy * RN + cx, r = reg[k], x = (cx + 0.5) * RC, y = (cy + 0.5) * RC;
            if (!(r === -1 || r === -5 || (v === -4 && r === -3) || (built && r === -2 && land[tk(x, y)] === 1))) continue;
            if (segDist(x, y, p[0], p[1], q[0], q[1])[0] < rad) reg[k] = v;
          }
      }
    };
    // the nearest road or highway within rr (only roads with `roadsOnly`): its distance, direction, nearest
    // point and whether it is a highway
    const nearRoad = (x, y, rr, roadsOnly) => {
      let bd = rr, best = null;
      const n = Math.ceil(rr / SG), cx = Math.floor(x / SG), cy = Math.floor(y / SG);
      for (let j = Math.max(0, cy - n); j <= Math.min(SGN - 1, cy + n); j++) for (let i = Math.max(0, cx - n); i <= Math.min(SGN - 1, cx + n); i++)
        for (const s of segs[j * SGN + i]) { if (roadsOnly && s[4]) continue; const [d, t] = segDist(x, y, s[0], s[1], s[2], s[3]); if (d < bd) { bd = d; best = { d, ang: Math.atan2(s[3] - s[1], s[2] - s[0]), x: lerp(s[0], s[2], t), y: lerp(s[1], s[3], t), hw: s[4] }; } }
      return best;
    };
    for (const H of hws) { strip(H.P, HW_OFF + CARR_HALF + 30, -4); addSegs(H.P, 1); }
    for (const Rm of ramps) { strip(Rm, (RK.ramp.lanes * RK.ramp.laneW + 2 * RK.ramp.shoulder) / 2 + 30, -4); addSegs(Rm, 1); }
    for (const r of roads) { strip(r.P, r.w / 2 + 70, -3); addSegs(r.P, 0); }
    // Creve Coeur Airport's runway, taxiways and apron stay clear
    for (const rw of W.runways) {
      const ca = Math.cos(rw.a), sa = Math.sin(rw.a), hx = rw.w / 2 + 200, hy = rw.h / 2 + 200, r = Math.hypot(hx, hy);
      for (let cy = Math.floor((rw.y - r) / RC); cy <= Math.floor((rw.y + r) / RC); cy++) for (let cx = Math.floor((rw.x - r) / RC); cx <= Math.floor((rw.x + r) / RC); cx++) {
        const dx = (cx + 0.5) * RC - rw.x, dy = (cy + 0.5) * RC - rw.y;
        if (Math.abs(dx * ca + dy * sa) < hx && Math.abs(-dx * sa + dy * ca) < hy && cx >= 0 && cy >= 0 && cx < RN && cy < RN) reg[cy * RN + cx] = -2;
      }
    }
    let out = []; const LW = RK.local.lanes * 2 * RK.local.laneW, RW = RK.rural.lanes * 2 * RK.rural.laneW;
    // drop the in-between points of a straight run
    const simplify = P => {
      if (P.length < 3) return P;
      const o = [P[0]]; let a = P[0];
      for (let i = 1; i < P.length - 1; i++) { const q = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; if (Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l > 1.5) { o.push(q); a = q; } }
      o.push(P[P.length - 1]); return o;
    };
    const byName = new Map();
    for (const r of roads) { if (!byName.has(r.name)) byName.set(r.name, []); byName.get(r.name).push(r.P); }
    // where the line through p along d first meets the named road (or, for a number, the line x = n or y = n)
    const hitRoad = (p, d, to, axis) => {
      if (typeof to === 'number') { const v = to * WORLD; return axis === 'x' ? [v, p[1] + d[1] * (v - p[0]) / (d[0] || 1e-9)] : [p[0] + d[0] * (v - p[1]) / (d[1] || 1e-9), v]; }
      let best = null, bt = 1e18;
      for (const P of byName.get(to) || []) for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex;
        if (Math.abs(den) < 1e-9) continue;
        const qx = a[0] - p[0], qy = a[1] - p[1], t = (qx * ey - qy * ex) / den, u = (qx * d[1] - qy * d[0]) / den;
        if (u >= 0 && u <= 1 && t > -1 && t < bt) { bt = t; best = [p[0] + d[0] * t, p[1] + d[1] * t]; }
      }
      if (!best) console.warn('hand street: no ' + to + ' from', p[0] / WORLD, p[1] / WORLD);
      return best;
    };
    // a street written by hand (GEO.plan.hand, or a zone's frame): its world points and end flags
    const resolveHand = H => {
      const [type, a, b, c, opt] = H;
      let P = null, o = opt;
      if (type === 'v' || type === 'h') {
        // a straight street along x = a (v) or y = a (h), from b to c: road names or numbers
        const v = a * WORLD, mid = type === 'v' ? [v, ((typeof b === 'number' ? b : 0.5) + (typeof c === 'number' ? c : 0.5)) / 2 * WORLD] : [((typeof b === 'number' ? b : 0.5) + (typeof c === 'number' ? c : 0.5)) / 2 * WORLD, v];
        const fw = type === 'v' ? [0, 1] : [1, 0], bw = [-fw[0], -fw[1]], ax = type === 'v' ? 'y' : 'x';
        // search from far off so either end is found whichever side the midpoint guess falls
        const s0 = [mid[0] - fw[0] * WORLD, mid[1] - fw[1] * WORLD], s1 = [mid[0] + fw[0] * WORLD, mid[1] + fw[1] * WORLD];
        const A = typeof b === 'number' ? (type === 'v' ? [v, b * WORLD] : [b * WORLD, v]) : hitRoad(s0, fw, b, ax);
        const B = typeof c === 'number' ? (type === 'v' ? [v, c * WORLD] : [c * WORLD, v]) : hitRoad(s1, bw, c, ax);
        if (A && B) P = resample([A, B], 40);
      } else if (type === 'p') {
        // a free street through the given points (smoothed); a road name at either end carries it on to that road
        const pts = a.filter(q => typeof q !== 'string').map(U);
        if (typeof a[0] === 'string') { const d = [pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]], l = Math.hypot(d[0], d[1]); const q = hitRoad(pts[0], [d[0] / l, d[1] / l], a[0]); if (q) pts.unshift(q); }
        if (typeof a[a.length - 1] === 'string') { const n = pts.length, d = [pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]], l = Math.hypot(d[0], d[1]); const q = hitRoad(pts[n - 1], [d[0] / l, d[1] / l], a[a.length - 1]); if (q) pts.push(q); }
        const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1;
        P = pts.length > 2 ? resample(catmull(closed ? pts.slice(0, -1) : pts, 40, closed), 40) : resample(pts, 40);
        if (closed) P.push(P[0]);
        o = b;
      }
      return P ? { P, o } : null;
    };
    // the marked-off areas (GEO.plan.zones: the airport, the Arch grounds, the ballpark, Forest Park): shaded
    // grey on the map with no streets inside. The streets framing them count as roads for the generator, so
    // the grid round them ends on them, and they do not keep the generator out of the blocks they border.
    const zones = (GEO.plan.zones || []).map(([name, r, frame]) => ({ name, x0: r[0] * WORLD, y0: r[1] * WORLD, x1: r[2] * WORLD, y1: r[3] * WORLD, frame: frame || [] }));
    for (const Z of zones) {
      for (let cy = Math.floor(Z.y0 / RC); cy <= Math.floor(Z.y1 / RC); cy++) for (let cx = Math.floor(Z.x0 / RC); cx <= Math.floor(Z.x1 / RC); cx++) {
        const k = cy * RN + cx; if (reg[k] === -1) reg[k] = -6;
      }
      for (const H of Z.frame) {
        const R = resolveHand(H); if (!R) continue;
        strip(R.P, LW / 2 + 40, -3); addSegs(R.P, 0);
        out.push({ pts: simplify(R.P), kind: 'local', w: LW, cul: R.o === 'c' || R.o === 'cc', cul0: R.o === 'c0' || R.o === 'cc', hand: true });
      }
    }
    W.plan.zones = zones.map(Z => ({ name: Z.name, x0: Z.x0, y0: Z.y0, x1: Z.x1, y1: Z.y1 }));
    // blocks: the free cells, flood filled
    const blocks = [];
    for (let k0 = 0; k0 < RN * RN; k0++) {
      if (reg[k0] !== -1) continue;
      const id = blocks.length, st = [k0], cells = []; reg[k0] = id;
      while (st.length) {
        const k = st.pop(); cells.push(k);
        const cx = k % RN;
        if (cx > 0 && reg[k - 1] === -1) { reg[k - 1] = id; st.push(k - 1); }
        if (cx < RN - 1 && reg[k + 1] === -1) { reg[k + 1] = id; st.push(k + 1); }
        if (k >= RN && reg[k - RN] === -1) { reg[k - RN] = id; st.push(k - RN); }
        if (k < RN * RN - RN && reg[k + RN] === -1) { reg[k + RN] = id; st.push(k + RN); }
      }
      // a block lying against a zone with no framing street between (a leftover strip beside the airport or
      // the park) stays empty
      const nextZone = cells.some(k => { const cx = k % RN; return (cx > 0 && reg[k - 1] === -6) || (cx < RN - 1 && reg[k + 1] === -6) || reg[k - RN] === -6 || reg[k + RN] === -6; });
      let sx = 0, sy = 0; for (const k of cells) { sx += (k % RN + 0.5) * RC; sy += (Math.floor(k / RN) + 0.5) * RC; }
      const x = sx / cells.length, y = sy / cells.length;
      let ext = 0; for (const k of cells) ext = Math.max(ext, Math.hypot((k % RN + 0.5) * RC - x, (Math.floor(k / RN) + 0.5) * RC - y));
      blocks.push({ id, n: cells.length, x, y, ext: ext + RC, nextZone });
    }
    // how built up a spot is, 0 to 1: high downtown, falling away from it, with a bump at each town's centre;
    // `sub` is false out in the country (far from downtown and from every town)
    const loose = (GEO.plan.loose || []).map(([name, r]) => { const t = GEO.plan.towns.find(q => q[0] === name); return t ? [t[1] * WORLD, t[2] * WORLD, r * WORLD, name] : null; }).filter(Boolean);
    const DT = U(GEO.plan.downtown), twn = GEO.plan.towns.filter(t => !loose.some(l => l[3] === t[0])).map(([, u, v, big]) => [u * WORLD, v * WORLD, big ? 0.6 : 0.5, (big ? 0.05 : 0.035) * WORLD]);
    const urban = (x, y) => {
      const dd = Math.hypot(x - DT[0], y - DT[1]) / WORLD;
      let u = Math.pow(clamp(1 - dd / 0.42, 0, 1), 1.3), sub = dd < GEO.plan.suburbs;
      for (const t of twn) { const d = Math.hypot(x - t[0], y - t[1]); u = Math.max(u, t[2] * clamp(1 - d / t[3], 0, 1)); if (d < 0.08 * WORLD) sub = true; }
      const lz = loose.some(l => Math.hypot(x - l[0], y - l[1]) < l[2]);
      return { u, sub: sub || lz, lz };
    };
    // carry a street's end out of its block to the middle of the road beyond (a T, or a crossing), if it
    // meets the road steeply enough; never onto a highway, into a park or the water
    const reach = (pA, pB) => {
      let dx = pB[0] - pA[0], dy = pB[1] - pA[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const o = [];
      for (let d = 30; d <= 720; d += 30) {
        const x = pB[0] + dx * d, y = pB[1] + dy * d, c = reg[cellOf(x, y)];
        if (c === -2 || c === -4 || c === -5 || c === -6) return [];
        const nr = nearRoad(x, y, 40);
        if (nr) return nr.hw || Math.abs(Math.sin(nr.ang - Math.atan2(dy, dx))) < 0.6 ? [] : (o.push([nr.x, nr.y]), o);
        if (c >= 0 && d > 30) return [];
        o.push([x, y]);
      }
      return [];
    };
    const addSt = (pts, bl, kind, cul1) => {
      const runs = []; let run = [];
      for (const p of pts) { if (reg[cellOf(p[0], p[1])] === bl.id) run.push(p); else { if (run.length > 1) runs.push(run); run = []; } }
      if (run.length > 1) runs.push(run);
      for (const r of runs) {
        if (cumLen(r)[r.length - 1] < 120) continue;
        const lastIsEnd = r[r.length - 1] === pts[pts.length - 1], cul = !!cul1 && lastIsEnd;
        const head = reach(r[1], r[0]).reverse(), tail = cul ? [] : reach(r[r.length - 2], r[r.length - 1]);
        out.push({ pts: simplify(head.concat(r, tail)), kind, w: kind === 'rural' ? RW : LW, cul, soft, bl: bl.id });
      }
    };
    let soft = false; // the block being filled is a suburb, where a loose end may become a cul-de-sac
    const near = (v, list) => list.reduce((b, q) => (Math.abs(q - v) < Math.abs(b - v) ? q : b));
    const QA = [290, 330, 380, 440], QC = [340, 420, 520, 650, 800];
    // the streets laid out by hand (GEO.plan.hand): each is resolved to world points, its ends landing on
    // the named roads, and every block holding one (or a GEO.plan.hand.empty spot) gets no generated streets
    const handBlocks = new Set(), HAND = GEO.plan.hand || { streets: [], empty: [] };
    for (const H of HAND.streets) {
      const R = resolveHand(H); if (!R) continue;
      const P = R.P, o = R.o;
      for (const q of P) { const id = reg[cellOf(q[0], q[1])]; if (id >= 0) handBlocks.add(id); }
      out.push({ pts: simplify(P), kind: 'local', w: LW, cul: o === 'c' || o === 'cc', cul0: o === 'c0' || o === 'cc', hand: true });
    }
    for (const q of HAND.empty || []) { const id = reg[cellOf(q[0] * WORLD, q[1] * WORLD)]; if (id >= 0) handBlocks.add(id); }
    W.plan.handBlocks = handBlocks.size;
    // GEO.plan.gridFix: inside its area every grid block laid out tighter than its spacing gets that spacing
    // instead (same lattice direction, no cul-de-sacs). Until build is set the city keeps its old streets and
    // the new ones are only worked out for the map (W.plan.gridNew, and gridOld for those they would replace),
    // so they can be looked at first. The blocks and the tidying run once per layout: each block draws its own
    // random numbers (blockSeed), so the second run lays out every other block exactly as the first.
    const GF = GEO.plan.gridFix, fixArea = GF && GF.area.map(v => v * WORLD), fixed = new Set();
    const handOut = out.slice();
    const layout = useFix => {
    out = handOut.map(st => Object.assign({}, st, { pts: st.pts.map(q => q.slice()) }));
    for (const bl of blocks) {
      if (bl.n < 10 || bl.nextZone || handBlocks.has(bl.id) || (HAND.area && pointInPoly(bl.x / WORLD, bl.y / WORLD, HAND.area))) continue;
      blockSeed(bl.x, bl.y);
      const { u, sub, lz } = urban(bl.x, bl.y), rural = !sub && u < 0.05, grid = !rural && !lz && u >= 0.35;
      // the outer suburbs and the loose towns: left without streets for now
      const estate = !rural && !grid && (lz || u < 0.15);
      if (rural && PR() < 0.3) continue; // left as woods and fields
      if (estate) continue; // no streets planned here yet
      let gb, ga, wave, cul;
      if (rural) { gb = 1700 * Pr(0.9, 1.1); ga = 3000 * Pr(0.9, 1.1); wave = 220; cul = 0; }
      else if (grid) { gb = near(lerp(460, 280, Math.pow(u, 0.8)), QA); ga = near(lerp(900, 340, Math.pow(u, 0.7)), QC); wave = 0; cul = 0;
        if (fixArea && bl.x > fixArea[0] && bl.x < fixArea[2] && bl.y > fixArea[1] && bl.y < fixArea[3] && (gb < GF.along || ga < GF.across)) { fixed.add(bl.id); if (useFix) { gb = GF.along; ga = GF.across; } } }
      else { gb = lerp(540, 420, (u - 0.15) / 0.2) * Pr(0.94, 1.06); ga = lerp(1000, 700, (u - 0.15) / 0.2) * Pr(0.9, 1.1); wave = 0; cul = 0.45 * (1 - u / 0.5); }
      // line up with the nearest main road, turned to within 45 degrees of it; the long side of the blocks runs
      // the same way across a neighbourhood. Out in the suburbs a few subdivisions slant.
      soft = !grid && !rural;
      const nr = nearRoad(bl.x, bl.y, 9000, true) || nearRoad(bl.x, bl.y, 9000);
      let ang = nr ? nr.ang : 0;
      ang = ((ang + Math.PI / 4) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 4;
      if (grid) ang = Math.round(ang / 0.035) * 0.035;
      else if (!rural && PR() < 0.25 * clamp(1 - u / 0.3, 0, 1)) ang += Pp([Math.PI / 4, -Math.PI / 4, Math.PI / 6, -Math.PI / 6]);
      if (hash(Math.floor(bl.x / 3000), Math.floor(bl.y / 3000)) < 0.5) ang += Math.PI / 2;
      const ca = Math.cos(ang), sa = Math.sin(ang), toW = (lx, ly) => [bl.x + lx * ca - ly * sa, bl.y + lx * sa + ly * ca];
      const ext = bl.ext + 200;
      // in the grid the lines fall on one lattice for the whole neighbourhood, so they meet across the roads
      const mod = (v, m) => ((v % m) + m) % m;
      const o1 = grid ? mod(-(-bl.x * sa + bl.y * ca), gb) : PR() * gb, o2 = grid ? mod(-(bl.x * ca + bl.y * sa), ga) : PR() * ga;
      const A1 = wave * Pr(0.6, 1.2), F1 = Pr(0.0009, 0.0015), ph1 = PR() * TAU, A2 = wave * Pr(0.3, 0.7), F2 = Pr(0.001, 0.0018), ph2 = PR() * TAU;
      const yAlong = (j, lx) => o1 + j * gb + A1 * Math.sin(lx * F1 + ph1 + j * 0.3);
      const xCross = (i, ly) => o2 + i * ga + A2 * Math.sin(ly * F2 + ph2 + i * 0.5);
      const nj = Math.ceil(ext / gb) + 1, ni = Math.ceil(ext / ga) + 1, kind = rural ? 'rural' : 'local';
      for (let j = -nj; j <= nj; j++) { const pts = []; for (let lx = -ext; lx <= ext; lx += 40) pts.push(toW(lx, yAlong(j, lx))); addSt(pts, bl, kind, false); }
      const meet = (i, j) => { let ly = o1 + j * gb; for (let k = 0; k < 5; k++) ly = yAlong(j, xCross(i, ly)); return ly; };
      for (let i = -ni; i <= ni; i++) for (let j = -nj; j < nj; j++) {
        const y0 = meet(i, j), y1 = meet(i, j + 1), r = PR();
        const seg = (from, to, c) => {
          const pts = [], stp = to > from ? 40 : -40;
          for (let ly = from - Math.sign(stp) * 24; Math.sign(stp) * (to - ly) > 0; ly += stp) pts.push(toW(xCross(i, ly), ly));
          if (!c) pts.push(toW(xCross(i, to + Math.sign(stp) * 24), to + Math.sign(stp) * 24));
          addSt(pts, bl, kind, c);
        };
        if (cul === 0 || (i % 3 === 0 && r < 0.75)) seg(y0, y1, false);
        else if (r < cul * 0.5) seg(y0, y0 + (y1 - y0) * 0.6, true);
        else if (r < cul) seg(y1, y1 - (y1 - y0) * 0.6, true);
        else if (r < cul + (1 - cul) * 0.6) seg(y0, y1, false);
      }
    }
    // tidy the loose ends: an end that meets no other street or road is cut back to the street's last
    // junction (in the suburbs a short leftover becomes a cul-de-sac instead), and a street left with no
    // junction at all goes. Twice, since a cut can leave another street's end loose.
    const cutP = (P, s0, s1) => {
      const c = cumLen(P), o = [];
      const at = v => { let i = 0; while (i < c.length - 2 && c[i + 1] < v) i++; const t = c[i + 1] > c[i] ? (v - c[i]) / (c[i + 1] - c[i]) : 0; return [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t)]; };
      o.push(at(s0)); for (let i = 0; i < P.length; i++) if (c[i] > s0 + 1 && c[i] < s1 - 1) o.push(P[i]); o.push(at(s1));
      return o;
    };
    for (let round = 0; round < 2; round++) {
      const SS = 256, SSN = Math.ceil(WORLD / SS), sb = new Map(), live = out.filter(st => !st.dead), old = live.map(st => st.pts); // cuts land in st.pts; the lookups use old
      live.forEach((st, n) => {
        for (let i = 0; i + 1 < st.pts.length; i++) {
          const a = st.pts[i], b = st.pts[i + 1];
          for (let j = Math.floor((Math.min(a[1], b[1]) - 40) / SS); j <= Math.floor((Math.max(a[1], b[1]) + 40) / SS); j++) for (let k = Math.floor((Math.min(a[0], b[0]) - 40) / SS); k <= Math.floor((Math.max(a[0], b[0]) + 40) / SS); k++) {
            const key = j * SSN + k; let L = sb.get(key); if (!L) sb.set(key, L = []); L.push(n, i);
          }
        }
      });
      for (let n = 0; n < live.length; n++) {
        const st = live[n], P = st.pts, c = cumLen(P), L = c[c.length - 1], J = [];
        if (st.hand) continue; // laid out by hand: left as drawn
        const touch = (q, sOf) => { // another street's end q on this street, or this street's end on another
          const j = Math.floor(q[1] / SS), k = Math.floor(q[0] / SS), seen = new Set();
          for (let i2 = 0; i2 < (sb.get(j * SSN + k) || []).length; i2 += 2) {
            const lst = sb.get(j * SSN + k), m = lst[i2], i = lst[i2 + 1];
            if (m === n || seen.has(m * 4096 + i)) continue; seen.add(m * 4096 + i);
            const A = old[m][i], B = old[m][i + 1], [d] = segDist(q[0], q[1], A[0], A[1], B[0], B[1]);
            if (d < 30) { J.push(sOf); return; }
          }
        };
        touch(P[0], 0); touch(P[P.length - 1], L);
        if (nearRoad(P[0][0], P[0][1], 45)) J.push(0);
        if (nearRoad(P[P.length - 1][0], P[P.length - 1][1], 45)) J.push(L);
        for (let i = 0; i + 1 < P.length; i++) {
          const a = P[i], b = P[i + 1], seen = new Set();
          for (let j = Math.floor((Math.min(a[1], b[1]) - 40) / SS); j <= Math.floor((Math.max(a[1], b[1]) + 40) / SS); j++) for (let k = Math.floor((Math.min(a[0], b[0]) - 40) / SS); k <= Math.floor((Math.max(a[0], b[0]) + 40) / SS); k++) {
            const lst = sb.get(j * SSN + k); if (!lst) continue;
            for (let i2 = 0; i2 < lst.length; i2 += 2) {
              const m = lst[i2], q = lst[i2 + 1]; if (m === n || seen.has(m * 4096 + q)) continue; seen.add(m * 4096 + q);
              const Q = old[m], A = Q[q], B = Q[q + 1], x = segX(a, b, A, B);
              if (x) J.push(c[i] + (c[i + 1] - c[i]) * x[0]);
              for (const E of (q === 0 ? [A] : []).concat(q + 2 === Q.length ? [B] : [])) { const [d, t] = segDist(E[0], E[1], a[0], a[1], b[0], b[1]); if (d < 30) J.push(c[i] + (c[i + 1] - c[i]) * t); }
            }
          }
        }
        if (!J.length) { st.dead = true; continue; }
        J.sort((p, q) => p - q);
        let s0 = 0, s1 = L;
        if (J[0] > 40) { const tail = J[0]; if (st.soft && tail > 120 && tail < 600) st.cul0 = true; else s0 = J[0]; }
        if (J[J.length - 1] < L - 40 && !st.cul) { const tail = L - J[J.length - 1]; if (st.soft && tail > 120 && tail < 600) st.cul = true; else s1 = J[J.length - 1]; }
        if (s1 - s0 < 80) { st.dead = true; continue; }
        if (s0 > 0 || s1 < L) st.pts = cutP(P, s0, s1);
      }
    }
    for (let i = out.length - 1; i >= 0; i--) if (out[i].dead) out.splice(i, 1);
    // a generated group of streets that joins no road (a little island left in a corner) goes too: the streets
    // reached from any road, through streets that touch or cross, are kept
    {
      const HG = 64, pts = new Map(), samples = out.map(() => []);
      out.forEach((st, n) => { for (let i = 0; i + 1 < st.pts.length; i++) { const a = st.pts[i], b = st.pts[i + 1], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30)); for (let j = 0; j <= m; j++) { const q = [lerp(a[0], b[0], j / m), lerp(a[1], b[1], j / m)]; samples[n].push(q); const k = Math.floor(q[0] / HG) * 100000 + Math.floor(q[1] / HG); let L = pts.get(k); if (!L) pts.set(k, L = []); L.push(n, q[0], q[1]); } } });
      const reached = new Uint8Array(out.length), queue = [];
      out.forEach((st, n) => { if (samples[n].some(q => { const r = nearRoad(q[0], q[1], 45); return r && !r.hw; })) { reached[n] = 1; queue.push(n); } });
      while (queue.length) {
        const n = queue.pop();
        for (const q of samples[n]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const L = pts.get((Math.floor(q[0] / HG) + dx) * 100000 + Math.floor(q[1] / HG) + dy); if (!L) continue;
          for (let i = 0; i < L.length; i += 3) { const m = L[i]; if (!reached[m] && Math.hypot(L[i + 1] - q[0], L[i + 2] - q[1]) < 40) { reached[m] = 1; queue.push(m); } }
        }
      }
      for (let i = out.length - 1; i >= 0; i--) if (!reached[i] && !out[i].hand) out.splice(i, 1);
    }
    return out;
    };
    if (!GF || GF.build) out = layout(!!GF);
    else {
      const now = layout(false), nu = layout(true);
      W.plan.gridOld = now.filter(st => fixed.has(st.bl)).map(st => st.pts);
      W.plan.gridNew = nu.filter(st => fixed.has(st.bl)).map(st => st.pts);
      W.plan.gridBlocks = fixed.size;
      out = now;
    }
    // a loop drive round each park, joined to the nearest road
    for (const P of parks) {
      const loop = []; for (let k = 0; k <= 48; k++) { const t = k / 48 * TAU; loop.push([P.x + Math.cos(t) * P.rx * 0.72, P.y + Math.sin(t) * P.ry * 0.72]); }
      out.push({ pts: loop, kind: 'local', w: LW, cul: false });
      const nr = nearRoad(P.x, P.y, 6000, true); // a road, never a highway
      if (nr) { const a = Math.atan2(nr.y - P.y, nr.x - P.x), s = 0.72 / Math.hypot(Math.cos(a) / P.rx, Math.sin(a) / P.ry); out.push({ pts: [[P.x + Math.cos(a) * s, P.y + Math.sin(a) * s], [nr.x, nr.y]], kind: 'local', w: LW, cul: false }); }
    }
    W.plan.parks = parks; // (the streets are built, so the map draws them as roads: W.plan.streets stays empty)
    // for laying out by hand: the blocks left without a street, with their box and whether they lie open to
    // the water, the map's edge or St. Charles (`open`) rather than closed in by roads
    {
      const has = new Set();
      for (const st of out) for (let i = 0; i + 1 < st.pts.length; i++) { const a = st.pts[i], b = st.pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30); for (let j = 0; j <= n; j++) { const id = reg[cellOf(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n))]; if (id >= 0) has.add(id); } }
      const cellsOf = new Map();
      for (let k = 0; k < RN * RN; k++) if (reg[k] >= 0) { let L = cellsOf.get(reg[k]); if (!L) cellsOf.set(reg[k], L = []); L.push(k); }
      W.plan.emptyBlocks = [];
      for (const bl of blocks) {
        if (has.has(bl.id) || bl.n < 40) continue;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, open = false;
        for (const k of cellsOf.get(bl.id) || []) {
          const cx = k % RN, cy = (k - cx) / RN; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
          for (const n of [k - 1, k + 1, k - RN, k + RN]) if (n < 0 || n >= RN * RN || reg[n] === -2) open = true;
        }
        const f = v => +(v * RC / WORLD).toFixed(4);
        W.plan.emptyBlocks.push({ id: bl.id, n: bl.n, c: [f(bl.x / RC), f(bl.y / RC)], box: [f(x0), f(y0), f(x1 + 1), f(y1 + 1)], open, zone: bl.nextZone });
      }
    }
    const SB = W.plan.sG = 2048, SBN = W.plan.sGN = Math.ceil(WORLD / SB);
    W.plan.sGrid = Array.from({ length: SBN * SBN }, () => []); // nothing to draw: the streets are built
    // the map paints the parks and the marked-off areas (grey over the land only, so a riverside one stops at
    // the water); the streets themselves are built
    return { streets: out, paint: pg => {
      pg.fillStyle = 'rgb(62,118,66)'; for (const P of parks) { pg.beginPath(); pg.ellipse(P.x / T, P.y / T, P.rx / T, P.ry / T, 0, 0, TAU); pg.fill(); }
      pg.fillStyle = 'rgb(128,133,140)';
      // (not Lambert or Forest Park: the map draws them itself, LAM.map, FP.mapUnder)
      for (const Z of zones) if (Z.name !== 'Lambert Airport' && Z.name !== 'Forest Park') for (let ty = Math.floor(Z.y0 / T); ty <= Math.floor(Z.y1 / T); ty++) for (let tx = Math.floor(Z.x0 / T); tx <= Math.floor(Z.x1 / T); tx++) if (tiles[ty * MAP + tx] !== WATER && tiles[ty * MAP + tx] !== SAND) pg.fillRect(tx, ty, 1, 1);
    } };
  }
}
