// ---------- the Blanchette Memorial Bridge: I-70 over the Missouri River at St. Charles (BRIDGE.blanchette) ----------
// What the real one is (Wikipedia, Structurae, MoDOT, AISC Modern Steel Construction, July 2014):
//   - Twin steel through-truss bridges side by side, one for each direction of I-70, named for John Blanchette.
//     The pair is about 1244 m (4080 ft) long with its approach spans; the longest truss span is 146.3 m (480 ft).
//   - Westbound (north side): first opened in 1958-59. Its truss was replaced in 2012-13 (Walsh Construction,
//     designed by Jacobs) on the old piers and reopened on August 24, 2013: a continuous three-span steel through
//     truss 1360 ft long. Taken here as 440, 480 and 440 ft, which gives the 480 ft main span. A continuous truss
//     is deepest over its two river piers, so its top chord rises in a hump over each of them.
//   - Eastbound (south side): opened in 1978-79, a steel cantilever through truss over the same pier lines:
//     anchor arms from the end piers rising to tall posts over the river piers, cantilever arms reaching into the
//     main span, and a lower suspended span hung between their tips (the gaps in its top chord are the hinges).
//   - Both are Warren trusses with verticals, carried on concrete wall piers with rounded noses standing in the
//     river, with lattice portals at the ends, sway struts and lateral bracing overhead, floor beams and stringers
//     under the deck, and long steel girder approach spans on concrete column bents over the flood plain.
//   - Paint: the 2013 westbound truss is light grey, the 1978 eastbound one an older, warmer grey (the sources found
//     give no colour, so these follow photos of MoDOT's usual grey steel). Highway lights hang from the trusses'
//     overhead struts; a green light marks the middle of the navigation span and red lights the channel piers.
// How it fits the game:
//   - The map squeezes the river, so the 1360 ft of truss is fitted to the water (about 0.54 units to a foot
//     along it, against 10 units to a metre across it), keeping the 440 : 480 : 440 spans. Eight panels a span
//     keep the diagonals near their real slope; the real truss has more, shorter panels.
//   - The truss stays at least 60 units over the deck for traffic, so it is deeper for its length than the real
//     one. Each bridge's trusses stand just outside its carriageway: the outer one past the deck's edge, the inner
//     one on the median, so the two bridges' inner trusses stand side by side down the middle (the real bridges
//     have a gap between them there; the game's median floor fills it).
//   - The deck, its lines, parapets and the median barrier are the road system's; this draws everything else.
// The steel kit and the truss builder below (BRIDGE.blanchette.kit) are shared with the Daniel Boone Bridge
// (08bz_br_boone.js).
BRIDGE.blanchette = (() => {
  // ===================== the kit =====================
  // points are [x, height, y], the way MeshB takes them
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], addv = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1)), UP = [0, 1, 0];
  // a box centred at c with half axes X, Y, Z (any directions); noEnds leaves out the two faces across X
  const obox = (mb, c, X, Y, Z, col, mat, noEnds) => {
    const P = (i, j, k) => [c[0] + X[0] * i + Y[0] * j + Z[0] * k, c[1] + X[1] * i + Y[1] * j + Z[1] * k, c[2] + X[2] * i + Y[2] * j + Z[2] * k];
    const f = (a, b, d, e, w) => quadFacing(mb, a, b, d, e, w, col, mat || 0);
    if (!noEnds) { f(P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), X); f(P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1), mul(X, -1)); }
    f(P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), Y); f(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), mul(Y, -1));
    f(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), Z); f(P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), mul(Z, -1));
  };
  // the two directions square to a member from a to b: u as near the hint as it can be, v square to both
  const axes = (a, b, hint) => { const e = unit(sub(b, a)); let u = sub(hint, mul(e, dot(hint, e))); if (Math.hypot(u[0], u[1], u[2]) < 1e-4) u = Math.abs(e[1]) < 0.9 ? cross(e, UP) : [1, 0, 0]; u = unit(u); return [e, u, cross(e, u)]; };
  // a member of solid section from a to b: hu half its size along u, hv along v
  const bar = (mb, a, b, hint, hu, hv, col, mat, ends) => { const [, u, v] = axes(a, b, hint); obox(mb, mul(addv(a, b), 0.5), mul(sub(b, a), 0.5), mul(u, hu), mul(v, hv), col, mat, !ends); };
  // a rolled or built-up H: two flanges hu out each side along u (each hv wide along v) and a web between them
  const hbar = (mb, a, b, hint, hu, hv, col) => {
    const [, u, v] = axes(a, b, hint), X = mul(sub(b, a), 0.5), m = mul(addv(a, b), 0.5), tf = 0.5;
    for (const sd of [-1, 1]) obox(mb, addv(m, mul(u, sd * (hu - tf))), X, mul(u, tf), mul(v, hv), col, 0, true);
    obox(mb, m, X, mul(u, hu - tf * 2), mul(v, 0.35), shadeRGB(col, 0.86), 0, true);
  };
  // an I girder from a to b, its top at their heights: d deep, its bottom flange fw either side of the web
  const girder = (mb, a, b, d, fw, col, ends) => {
    const [, , v] = axes(a, b, UP), X = mul(sub(b, a), 0.5), m = mul(addv(a, b), 0.5);
    obox(mb, addv(m, [0, -0.4, 0]), X, [0, 0.4, 0], mul(v, fw * 0.85), col, 0, !ends);
    obox(mb, addv(m, [0, -d + 0.5, 0]), X, [0, 0.5, 0], mul(v, fw), col, 0, !ends);
    obox(mb, addv(m, [0, -d / 2, 0]), X, [0, d / 2 - 0.8, 0], mul(v, 0.3), shadeRGB(col, 0.9), 0, !ends);
  };
  // a triangle facing toward want
  const triF = (mb, a, b, c, want, col) => { const n = cross(sub(b, a), sub(c, a)); if (dot(n, want) >= 0) mb.tri(a, b, c, col, 0); else mb.tri(a, c, b, col, 0); };
  // ----- along a bridge: where it is, its deck's height, and past its ends (the highway's own line goes on) -----
  const nearS = (P, c, q) => { let best = 1e18, bs = 0; for (let i = 0; i + 1 < P.length; i++) { const [d, t] = segDist(q[0], q[1], P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < best) { best = d; bs = c[i] + (c[i + 1] - c[i]) * t; } } return bs; };
  const onLine = (P, c, s) => { const n = P.length; let i = 0; while (i < n - 2 && c[i + 1] < s) i++; const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1); return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]; };
  // F.at(s): the bridge s along (negative or past its length: on along the highway), { x, y, tx, ty (the way along),
  // nx, ny (to the right), z (the deck's height), o (the two carriageways' middles, left and right) }; F.pt(s, o, h)
  // a point there o out to the right and h high; F.onRoad(x, y): a road on the ground there
  const frame = (A, W) => {
    const P = A.pts, n = P.length, c = cumLen(P), L = c[n - 1];
    const HL = (W.hwLines || []).find(h => h.name === A.hw), hc = HL ? cumLen(HL.pts) : null;
    const hA = HL ? nearS(HL.pts, hc, P[0]) : 0, hB = HL ? nearS(HL.pts, hc, P[n - 1]) : 0, mid = P[n >> 1];
    const near = e => e.pts.some(q => Math.abs(q[0] - mid[0]) < L + 600 && Math.abs(q[1] - mid[1]) < L + 600);
    const carr = W.edges.filter(e => e.kind === 'carriage' && e.name === A.hw && e.z && near(e));
    const roads = W.edges.filter(e => e.kind !== 'carriage' && near(e));
    const pos = s => {
      if (s >= 0 && s <= L) return onLine(P, c, s);
      if (HL) { const hs = s < 0 ? hA + s : hB + s - L; if (hs >= 0 && hs <= hc[hc.length - 1]) return onLine(HL.pts, hc, hs); }
      const i = s < 0 ? 0 : n - 2, d = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]], l = Math.hypot(d[0], d[1]) || 1, e = s < 0 ? P[0] : P[n - 1], k = s < 0 ? s : s - L;
      return [e[0] + d[0] / l * k, e[1] + d[1] / l * k];
    };
    // the nearest point on a carriageway to (x, y): [distance, its height, x, y]
    const carrAt = (x, y) => { let best = [1e9, 0, x, y]; for (const e of carr) { const Q = e.pts; for (let i = 0; i + 1 < Q.length; i++) { if (Math.abs(Q[i][0] - x) > 400 && Math.abs(Q[i + 1][0] - x) > 400) continue; const [d, t] = segDist(x, y, Q[i][0], Q[i][1], Q[i + 1][0], Q[i + 1][1]); if (d < best[0]) best = [d, lerp(e.z[i], e.z[i + 1], t), lerp(Q[i][0], Q[i + 1][0], t), lerp(Q[i][1], Q[i + 1][1], t)]; } } return best; };
    const cache = new Map();
    const at = s => {
      const key = Math.round(s * 100); if (cache.has(key)) return cache.get(key);
      const p = pos(s), a = pos(s - 10), b = pos(s + 10), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, tx = dx / l, ty = dy / l;
      const q = { x: p[0], y: p[1], tx, ty, nx: -ty, ny: tx, z: 0, o: [-A.off, A.off] };
      if (s >= 0 && s <= L) { let i = 0; while (i < n - 2 && c[i + 1] < s) i++; q.z = lerp(A.z[i], A.z[i + 1], clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1)); }
      else {
        // past the ends: each carriageway's own line and height
        const zs = [];
        q.o = [-1, 1].map(sd => { const r = carrAt(p[0] + q.nx * A.off * sd, p[1] + q.ny * A.off * sd); if (r[0] > 60) return A.off * sd; zs.push(r[1]); return (r[2] - p[0]) * q.nx + (r[3] - p[1]) * q.ny; });
        q.z = zs.length ? zs.reduce((u, v) => u + v, 0) / zs.length : A.z[s < 0 ? 0 : n - 1];
      }
      cache.set(key, q);
      return q;
    };
    const pt = (s, o, h) => { const q = at(s); return [q.x + q.nx * o, h, q.y + q.ny * o]; };
    const onRoad = (x, y) => roads.some(e => { for (let i = 0; i + 1 < e.pts.length; i++) { const [d, t] = segDist(x, y, e.pts[i][0], e.pts[i][1], e.pts[i + 1][0], e.pts[i + 1][1]); if (d < e.w / 2 + (e.walk || 0) + 8 && (!e.z || Math.abs(lerp(e.z[i], e.z[i + 1], t)) < 20)) return true; } return false; });
    // where the river is along the middle line: [first, last] s over water
    let w0 = null, w1 = null;
    for (let s = 0; s <= L; s += 4) { const q = at(s); if (bedAt(q.x, q.y) < -0.5) { if (w0 === null) w0 = s; w1 = s; } }
    if (w0 === null) { w0 = L * 0.08; w1 = L * 0.92; }
    return { L, at, pt, onRoad, w0, w1, nrm: s => { const q = at(s); return [q.nx, 0, q.ny]; }, tan: s => { const q = at(s); return [q.tx, 0, q.ty]; } };
  };
  // the foot of anything standing at s from offset oA to oB: the lowest ground or riverbed under it, a little into it
  const footAt = (F, s, oA, oB) => { let f = 0; for (let k = 0; k <= 6; k++) { const q = F.pt(s, lerp(oA, oB, k / 6), 0); f = Math.min(f, bedAt(q[0], q[2])); } return f - 4; };
  // a concrete wall pier across the bridge at s, from offset oA to oB, with rounded ends of radius R, from y0 up to
  // y1, its top shrunk by k all round (a slight batter); topCol caps it
  const wallPier = (mbs, cid, F, s, oA, oB, R, y0, y1, k, col, topCol) => {
    const q = F.at(s), seg = 9, ring = (rr, a0, b0) => {
      const out = [];
      for (const [o, th0] of [[b0 - rr, -Math.PI / 2], [a0 + rr, Math.PI / 2]]) for (let i = 0; i <= seg; i++) {
        const th = th0 + Math.PI * i / seg, al = Math.sin(th), ac = Math.cos(th); // (along and across the bridge)
        out.push([q.x + q.nx * (o + rr * ac) + q.tx * rr * al, q.y + q.ny * (o + rr * ac) + q.ty * rr * al]);
      }
      return out;
    };
    const lo = ring(R, oA, oB), hi = ring(R - k, oA + k, oB - k), n = lo.length, cx = q.x + q.nx * (oA + oB) / 2, cy = q.y + q.ny * (oA + oB) / 2, mb = mbs[cid(cx, cy)];
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n, w = [(lo[i][0] + lo[i2][0]) / 2 - cx, 0, (lo[i][1] + lo[i2][1]) / 2 - cy];
      quadFacing(mb, [lo[i][0], y0, lo[i][1]], [lo[i2][0], y0, lo[i2][1]], [hi[i2][0], y1, hi[i2][1]], [hi[i][0], y1, hi[i][1]], w, col, 0);
      if (topCol) triF(mb, [cx, y1, cy], [hi[i][0], y1, hi[i][1]], [hi[i2][0], y1, hi[i2][1]], UP, topCol);
    }
  };
  // ----- a through truss (two trusses either side of a carriageway and everything between them) -----
  // T: nodes (s of each panel point), zb (the deck's height at each), tops (the top chord's middle at each, null
  // where there is none), links (false where the top chord stops between node j and j + 1: a hinge), posts (the
  // panels whose diagonal is a heavy inclined end post), heavy (nodes with a heavy vertical, over the piers),
  // bear (nodes on piers, with bearings), nav (the node under the navigation span's middle, or -1), oI and oO (the
  // inner and outer trusses' offsets), edge (the deck's outer edge), sd (which side), col (paint), floor (the floor
  // steel's paint), capTop (the piers' caps), lightEvery (lights under every so many struts)
  const truss = (mbs, cid, F, T) => {
    const { nodes, zb, tops, links, oI, oO, sd, col } = T, N = nodes.length - 1, M = p => mbs[cid(p[0], p[2])];
    const yb = j => zb[j] - 1.5, gus = shadeRGB(col, 0.95);
    for (const o of [oI, oO]) {
      const B = j => F.pt(nodes[j], o, yb(j)), Tp = j => F.pt(nodes[j], o, tops[j]);
      for (let j = 0; j < N; j++) {
        const h = F.nrm((nodes[j] + nodes[j + 1]) / 2);
        // the bottom chord, a box girder at the deck's edge, and a steel ledge closing the gap between them
        bar(M(B(j)), B(j), B(j + 1), h, 2.6, 3.6, col, 0, j === 0 || j === N - 1);
        if (o === oO && T.edge) { const w = (Math.abs(oO) - 2.6 - Math.abs(T.edge)) / 2 + 0.3, oc = T.edge + sd * (w - 0.3), a = F.pt(nodes[j], oc, zb[j] - 0.8), b = F.pt(nodes[j + 1], oc, zb[j + 1] - 0.8); bar(M(a), a, b, UP, 0.6, w, T.floor, 0, false); }
        // the top chord, where both ends have one and no hinge is between them
        if (tops[j] !== null && tops[j + 1] !== null && links[j]) bar(M(Tp(j)), Tp(j), Tp(j + 1), h, 3.1, 2.9, col, 0, false);
        // the diagonals, alternating up and down (Warren); the inclined end posts are heavier box members
        const up = j % 2 === 0;
        if ((up && tops[j + 1] === null) || (!up && tops[j] === null)) continue;
        const a = up ? B(j) : Tp(j), b = up ? Tp(j + 1) : B(j + 1);
        if (T.posts.has(j)) bar(M(a), a, b, h, 3.0, 2.7, col, 0, false); else hbar(M(a), a, b, h, 2.3, 1.5, col);
      }
      for (let j = 1; j < N; j++) {
        if (tops[j] === null) continue;
        const h = F.nrm(nodes[j]), tg = F.tan(nodes[j]), b = F.pt(nodes[j], o, yb(j) + 3.6), t = F.pt(nodes[j], o, tops[j] - 2.9), hv = T.heavy.has(j);
        // the verticals, heavier over the piers
        hbar(M(b), b, t, h, hv ? 2.9 : 2.3, hv ? 2.6 : 1.4, col);
        // gusset plates on both faces where the members meet, top and bottom
        for (const f of [-1, 1]) {
          const off = mul(h, f * 3.35);
          obox(M(t), addv(F.pt(nodes[j], o, tops[j] - 3.4), off), mul(tg, hv ? 6 : 4.6), [0, hv ? 5 : 4, 0], mul(h, 0.25), gus, 0);
          obox(M(b), addv(F.pt(nodes[j], o, yb(j) + 1.6), off), mul(tg, hv ? 5.6 : 4.2), [0, hv ? 3.8 : 2.8, 0], mul(h, 0.25), shadeRGB(col, 0.9), 0);
        }
      }
      // the shoes under the bottom chord at the piers: a steel bearing on a concrete pedestal
      for (const j of T.bear) {
        const p = F.pt(nodes[j], o, 0), h = F.nrm(nodes[j]), tg = F.tan(nodes[j]), y0 = T.capTop + 2.4, y1 = yb(j) - 3.6;
        obox(M(p), [p[0], (y0 + y1) / 2, p[2]], mul(tg, 3.8), [0, (y1 - y0) / 2, 0], mul(h, 3.2), [86, 90, 94], 0);
        obox(M(p), [p[0], y0 - 0.6, p[2]], mul(tg, 4.8), [0, 0.6, 0], mul(h, 4.2), [96, 100, 104], 0);
        obox(M(p), [p[0], T.capTop + 0.9, p[2]], mul(tg, 5.6), [0, 0.9, 0], mul(h, 5), [188, 184, 174], 0);
      }
      // the green light under the middle of the navigation span, on the outer truss (facing the river)
      if (T.nav >= 0 && o === oO) { const p = F.pt(nodes[T.nav], o + sd * 1.5, yb(T.nav) - 4.6); obox(M(p), p, [1.1, 0, 0], [0, 1.1, 0], [0, 0, 1.1], [70, 255, 120], 16); }
    }
    // ----- between the two trusses -----
    for (let j = 0; j <= N; j++) {
      const s = nodes[j], h = F.nrm(s), tg = F.tan(s), zd = zb[j];
      // a floor beam at every panel point under the deck, and the stringers on to the next one
      const fa = F.pt(s, oI + sd * 2.6, zd - 11.5), fb = F.pt(s, oO - sd * 2.6, zd - 11.5);
      bar(M(fa), fa, fb, UP, 3.5, 1.3, T.floor, 0, false);
      if (j < N) {
        for (const k of [0.16, 0.34, 0.5, 0.66, 0.84]) { const o = lerp(oI, oO, k), a = F.pt(s, o, zd - 8), b = F.pt(nodes[j + 1], o, zb[j + 1] - 8); girder(M(a), a, b, 4.5, 1.1, T.floor); }
        // the lateral bracing under the floor: an X between the floor beams' ends in every panel
        const lI = oI + sd * 2.6, lO = oO - sd * 2.6;
        for (const [o1, o2] of [[lI, lO], [lO, lI]]) { const a = F.pt(s, o1, zd - 14.4), b = F.pt(nodes[j + 1], o2, zb[j + 1] - 14.4); bar(M(a), a, b, UP, 0.6, 0.6, T.floor, 0, false); }
        // the top lateral bracing: an X between the top chords
        if (tops[j] !== null && tops[j + 1] !== null && links[j]) for (const [o1, o2] of [[oI, oO], [oO, oI]]) { const a = F.pt(s, o1, tops[j] + 0.5), b = F.pt(nodes[j + 1], o2, tops[j + 1] + 0.5); bar(M(a), a, b, UP, 0.7, 0.7, col, 0, false); }
      }
      if (tops[j] === null) continue;
      // a sway strut across the top at every vertical, with knee braces down the posts; an X sway frame where the
      // truss is deep enough over the piers (all of it at least 60 over the deck)
      const yT = tops[j], a = F.pt(s, oI, yT - 1), b = F.pt(s, oO, yT - 1);
      bar(M(a), a, b, UP, 1.8, 1.4, col, 0, false);
      if (yT - zd > 82) {
        const lo = zd + 64, la = F.pt(s, oI, lo), lb = F.pt(s, oO, lo);
        bar(M(la), la, lb, UP, 1.0, 1.0, col, 0, false);
        bar(M(la), la, b, h, 0.7, 0.7, col, 0, false); bar(M(lb), lb, a, h, 0.7, 0.7, col, 0, false);
      } else for (const [o1, dir] of [[oI, sd], [oO, -sd]]) { const p = F.pt(s, o1, zd + 62), q = F.pt(s, o1 + dir * 14, yT - 2.4); bar(M(p), p, q, tg, 0.6, 0.9, col, 0, false); }
      // highway lights hung under the struts, over the middle of each lane
      if (T.lightEvery && j % T.lightEvery === T.lightEvery >> 1) for (const k of [0.33, 0.67]) {
        const o = lerp(oI, oO, k), p = F.pt(s, o, yT - 3.6), g = F.pt(s, o, yT - 4.95);
        obox(M(p), p, mul(tg, 2.2), [0, 1.2, 0], mul(h, 1.4), [70, 74, 78], 0);
        obox(M(g), g, mul(tg, 1.8), [0, 0.15, 0], mul(h, 1.1), [255, 228, 170], 2);
      }
    }
    // the portals at each end: a lattice girder between the end posts, and knee braces
    for (const [j0, j1] of [[0, 1], [N, N - 1]]) {
      const yT = tops[j1], zd = zb[j1], y0 = zd + 64, yhi = yT - 1.5;
      // (where the inclined end post passes a height)
      const sAt = y => lerp(nodes[j0], nodes[j1], clamp((y - zb[j0]) / (yT - zb[j0]), 0, 1)), tg = F.tan(sAt((y0 + yhi) / 2));
      const pa = F.pt(sAt(yhi), oI, yhi), pb = F.pt(sAt(yhi), oO, yhi), qa = F.pt(sAt(y0), oI, y0), qb = F.pt(sAt(y0), oO, y0);
      bar(M(pa), pa, pb, UP, 1.3, 1.6, col, 0, false); bar(M(qa), qa, qb, UP, 1.3, 1.6, col, 0, false);
      const lp = (p, q, u) => addv(mul(p, 1 - u), mul(q, u));
      for (let k = 0; k < 6; k++) { const a = k % 2 ? lp(pa, pb, k / 6) : lp(qa, qb, k / 6), b = k % 2 ? lp(qa, qb, (k + 1) / 6) : lp(pa, pb, (k + 1) / 6); bar(M(a), a, b, tg, 0.6, 0.8, col, 0, false); }
      // (the knee braces stay 60 over the deck where they reach over the lanes)
      for (const [o, dir] of [[oI, sd], [oO, -sd]]) { const kb = F.pt(sAt(zd + 58), o, zd + 58), kt = F.pt(sAt(y0), o + dir * 12, y0 + 0.5); bar(M(kb), kb, kt, tg, 0.6, 0.9, col, 0, false); }
    }
  };
  // its solid parts: a capsule along each truss a panel at a time, from under the deck to over the top chord;
  // and its lights' glow on the deck at night (world.spills)
  const trussSolids = (W, F, T) => {
    const { nodes, zb, tops } = T;
    for (const o of [T.oI, T.oO]) for (let j = 0; j + 1 < nodes.length; j++) {
      const a = F.pt(nodes[j], o, 0), b = F.pt(nodes[j + 1], o, 0), h = Math.max(tops[j] || zb[j] + 6, tops[j + 1] || zb[j + 1] + 6) + 3, z0 = zb[j] - 6;
      W.walls.push([a[0], a[2], b[0], b[2], z0, h - z0, 3.2, 'pier']);
    }
    if (T.lightEvery) for (let j = 0; j < nodes.length; j++) if (tops[j] !== null && j % T.lightEvery === T.lightEvery >> 1) for (const k of [0.33, 0.67]) { const p = F.pt(nodes[j], lerp(T.oI, T.oO, k), 0); W.spills.push({ x: p[0], y: p[2], r: 62, c: [1.0, 0.93, 0.8], a: 0.5 }); }
  };
  // ----- approach spans -----
  // a bent: a concrete cap beam across one carriageway at s (its middle oc, half wide hw) on round columns at
  // offsets cols from it, the cap's top capT
  const bent = (mbs, cid, F, s, oc, hw, capT, cols, r, con, cap) => {
    const a = F.pt(s, oc - hw, capT - 3.2), b = F.pt(s, oc + hw, capT - 3.2), M = p => mbs[cid(p[0], p[2])];
    bar(M(a), a, b, UP, 3.2, 4.4, cap, 0, true);
    for (const k of cols) { const p = F.pt(s, oc + k, 0), foot = Math.min(0, bedAt(p[0], p[2])) - 3; M(p).cyl(p[0], foot, p[2], r, capT - 6.4 - foot, 'y', 14, con, 0, false); }
  };
  const bentSolids = (W, F, s, oc, capT, cols, r) => { for (const k of cols) { const p = F.pt(s, oc + k, 0), foot = Math.min(0, bedAt(p[0], p[2])) - 3; W.walls.push([p[0], p[2], p[0] + 0.01, p[2], foot, capT - foot, r + 0.2, 'pier']); } };
  // steel girders under one carriageway from s0 to s1 (sd its side; offs the girders' offsets from its middle),
  // d deep under the deck's underside, with X cross frames between them every so often
  const spanGirders = (mbs, cid, F, s0, s1, sd, offs, d, col, xEvery) => {
    const q0 = F.at(s0), q1 = F.at(s1), o0 = q0.o[sd < 0 ? 0 : 1], o1 = q1.o[sd < 0 ? 0 : 1], M = p => mbs[cid(p[0], p[2])];
    for (const k of offs) { const a = F.pt(s0, o0 + k, q0.z - 8), b = F.pt(s1, o1 + k, q1.z - 8); girder(M(a), a, b, d, d > 9 ? 2.2 : 1.6, col, false); }
    const n = Math.max(1, Math.round((s1 - s0) / xEvery));
    for (let i = 1; i < n; i++) {
      const s = lerp(s0, s1, i / n), q = F.at(s), oc = q.o[sd < 0 ? 0 : 1], tg = [q.tx, 0, q.ty];
      for (let g = 0; g + 1 < offs.length; g++) {
        const ya = q.z - 9, yb = q.z - 8 - d + 1.2, a = F.pt(s, oc + offs[g], ya), b = F.pt(s, oc + offs[g + 1], yb), c = F.pt(s, oc + offs[g], yb), e = F.pt(s, oc + offs[g + 1], ya);
        bar(M(a), a, b, tg, 0.35, 0.45, col, 0, false); bar(M(c), c, e, tg, 0.35, 0.45, col, 0, false);
        bar(M(c), c, b, tg, 0.35, 0.45, col, 0, false);
      }
    }
  };
  // the height map a plane crashes into, over the bridge: fn(s, o) the height over a tile whose middle is s along
  // and o out to the right (0 for nothing)
  const hgtOver = (W, A, fn) => {
    const P = A.pts, c = cumLen(P);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of P) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    for (let ty = Math.floor((y0 - 200) / T); ty <= Math.floor((y1 + 200) / T); ty++) for (let tx = Math.floor((x0 - 200) / T); tx <= Math.floor((x1 + 200) / T); tx++) {
      if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) continue;
      const cx = (tx + 0.5) * T, cy = (ty + 0.5) * T;
      let best = 1e9, s = 0, o = 0;
      for (let i = 0; i + 1 < P.length; i++) { const [d, t] = segDist(cx, cy, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < best) { best = d; s = c[i] + (c[i + 1] - c[i]) * t; const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1; o = ((cx - P[i][0]) * -dy + (cy - P[i][1]) * dx) / l; } }
      const h = fn(s, o), k = ty * MAP + tx;
      if (h > W.hgt[k]) W.hgt[k] = Math.ceil(h);
    }
  };
  const kit = { sub, addv, mul, dot, cross, unit, UP, obox, axes, bar, hbar, girder, triF, frame, footAt, wallPier, truss, trussSolids, bent, bentSolids, spanGirders, hgtOver };

  // ===================== the Blanchette Memorial Bridge =====================
  const C = {
    wb: [172, 180, 186],     // the 2013 westbound truss: light grey
    eb: [150, 151, 146],     // the 1978 eastbound truss: an older, warmer grey
    gird: [128, 132, 134],   // approach girders and the floor steel under the deck
    con: [176, 172, 162],    // concrete piers and bents
    cap: [186, 182, 172],    // their caps
    stain: [116, 112, 102],  // the dark band the river leaves on the piers
    red: [255, 46, 36],
  };
  const CAP_TOP = 24.5; // the piers' caps, under the bearings (the deck's underside is 8 under its top, at 32)
  // where each bridge's trusses stand: the inner one on the median, the outer one just past the deck's edge
  const lines = (A, sd) => [sd * (A.off - A.cHalf - 5), sd * (A.off + A.cHalf + 9)];
  // how far across a bridge's piers reach: from beside the middle to just past its outer truss
  const pierEnds = (A, sd) => { const [oI, oO] = lines(A, sd), a = oI - sd * 6, b = oO + sd * 3.5; return [Math.min(a, b), Math.max(a, b)]; };
  // the plan: the truss's panel points, both trusses' outlines, the piers and the approach bents
  const PLAN = new WeakMap();
  const plan = (A, W) => {
    if (PLAN.has(A)) return PLAN.get(A);
    const F = frame(A, W), L = F.L;
    // the truss: from just inside the water at one bank to the other, three spans of 440, 480 and 440 ft, eight
    // panels each
    const t0 = F.w0 + 7, t1 = F.w1 - 18, sp = [440, 480, 440].map(v => v / 1360 * (t1 - t0)), NP = 8;
    const piers = [t0, t0 + sp[0], t0 + sp[0] + sp[1], t1], nodes = [];
    for (let k = 0; k < 3; k++) for (let j = 0; j < NP; j++) nodes.push(piers[k] + sp[k] * j / NP);
    nodes.push(t1);
    const N = nodes.length - 1, zb = nodes.map(s => F.at(s).z);
    // the westbound (2013) continuous truss: a hump over each river pier
    const hump = s => Math.max(...[piers[1], piers[2]].map(p => { const u = Math.abs(s - p) / (0.62 * sp[1]); return u < 1 ? Math.pow(1 - u, 1.7) : 0; }));
    const topW = nodes.map((s, j) => j === 0 || j === N ? null : zb[j] + 71 + 29 * hump(s));
    // the eastbound (1978) cantilever truss: anchor arms rising to tall posts over the river piers (nodes 8 and 16),
    // cantilever arms of two panels each, and a four-panel suspended span between their tips (nodes 10 and 14)
    const topE = nodes.map((s, j) => {
      if (j === 0 || j === N) return null;
      if (j <= 8) return zb[j] + 72 + 42 * Math.pow((j - 1) / 7, 1.45);
      if (j >= 16) return zb[j] + 72 + 42 * Math.pow((N - 1 - j) / 7, 1.45);
      return zb[j] + [114, 92, 76, 70, 72, 70, 76, 92, 114][j - 8];
    });
    const base = { nodes, zb, floor: C.gird, capTop: CAP_TOP, bear: [0, 8, 16, 24], heavy: new Set([8, 16]), nav: 12, lightEvery: 4 };
    const TR = {
      '-1': { ...base, sd: -1, col: C.wb, tops: topW, links: nodes.map(() => true), posts: new Set([0, N - 1]) },
      '1': { ...base, sd: 1, col: C.eb, tops: topE, links: nodes.map((s, j) => j !== 10 && j !== 13), posts: new Set([0, N - 1, 10, 13]) },
    };
    for (const sd of [-1, 1]) { [TR[sd].oI, TR[sd].oO] = lines(A, sd); TR[sd].edge = sd * (A.off + A.cHalf + 4); }
    // the approach bents: every ~62 out from each end pier, past the bridge's ends to where the highway's own
    // columns take over, while the deck is high enough over the ground for one and no road is under it
    const bents = [];
    for (const [from, dir] of [[t0, -1], [t1, 1]]) for (let k = 1; k < 5; k++) {
      const s = from + dir * 62 * k; if (s < -135 || s > L + 135) break;
      const q = F.at(s); if (q.z < 16) break;
      if ([q.o[0], 0, q.o[1]].some(o => F.onRoad(q.x + q.nx * o, q.y + q.ny * o))) continue;
      bents.push(s);
    }
    const sup = [...bents, t0, t1].sort((a, b) => a - b);
    const Q = { F, L, t0, t1, piers, nodes, N, zb, TR, bents, sup };
    PLAN.set(A, Q);
    return Q;
  };
  const BENT_COLS = [-34, 0, 34], GIRDERS = [-39, -13, 13, 39];

  function build(mbs, cid, top, A) {
    const Q = plan(A, world), F = Q.F, M = p => mbs[cid(p[0], p[2])];
    // the two through trusses: -1 the westbound (north side), +1 the eastbound (south side)
    for (const sd of [-1, 1]) truss(mbs, cid, F, Q.TR[sd]);
    // the piers: a wall with rounded noses on a footing in the river, dark where the water has stained it,
    // its cap under the bearings; red lights on the channel piers' outer noses
    const WL = RIVER.WL;
    for (const sd of [-1, 1]) {
      const [oA, oB] = pierEnds(A, sd);
      Q.piers.forEach((s, k) => {
        const foot = footAt(F, s, oA, oB), wet = foot < WL - 2, y0 = wet ? WL + 3 : foot;
        if (wet) wallPier(mbs, cid, F, s, oA - 1.5, oB + 1.5, 9.5, foot, WL + 3, 0, C.con, C.cap);
        wallPier(mbs, cid, F, s, oA, oB, 7, y0, wet ? WL + 8 : 2, 0, C.stain, null);
        wallPier(mbs, cid, F, s, oA, oB, 7, wet ? WL + 8 : 2, CAP_TOP - 6, 0.8, C.con, null);
        const cA = F.pt(s, oA - 0.5, CAP_TOP - 3), cB = F.pt(s, oB + 0.5, CAP_TOP - 3);
        bar(M(cA), cA, cB, UP, 3, 8.2, C.cap, 0, true);
        if (k === 1 || k === 2) { const p = F.pt(s, sd > 0 ? oB + 1.2 : oA - 1.2, CAP_TOP - 3); obox(M(p), p, [1, 0, 0], [0, 1, 0], [0, 0, 1], C.red, 16); }
      });
    }
    // the approach spans: four steel girders under each carriageway, on bents of three round columns
    for (const s of Q.bents) { const q = F.at(s); for (const i of [0, 1]) bent(mbs, cid, F, s, q.o[i], A.cHalf + 4, q.z - 14.4, BENT_COLS, 4.2, C.con, C.cap); }
    for (let i = 0; i + 1 < Q.sup.length; i++) {
      const s0 = Q.sup[i], s1 = Q.sup[i + 1];
      if (s0 >= Q.t0 && s1 <= Q.t1) continue; // (the truss)
      for (const sd of [-1, 1]) spanGirders(mbs, cid, F, s0, s1, sd, GIRDERS, 6.2, C.gird, 30);
    }
    // every chunk the bridge reaches is as tall as its trusses, for culling
    const hi = Math.max(...Q.TR['-1'].tops.concat(Q.TR['1'].tops).filter(v => v !== null)) + 10;
    for (let s = -140; s <= Q.L + 140; s += 40) for (const o of [-A.half, 0, A.half]) { const p = F.pt(s, o, 0), k = cid(p[0], p[2]); top[k] = Math.max(top[k], hi); }
  }

  function solids(W, A) {
    const Q = plan(A, W), F = Q.F;
    for (const sd of [-1, 1]) {
      trussSolids(W, F, Q.TR[sd]);
      // the piers, from the riverbed to the cap
      const [oA, oB] = pierEnds(A, sd);
      for (const s of Q.piers) { const a = F.pt(s, oA + 7, 0), b = F.pt(s, oB - 7, 0), foot = footAt(F, s, oA, oB); W.walls.push([a[0], a[2], b[0], b[2], foot, CAP_TOP - foot, 8, 'pier']); }
    }
    for (const s of Q.bents) { const q = F.at(s); for (const i of [0, 1]) bentSolids(W, F, s, q.o[i], q.z - 14.4, BENT_COLS, 4.2); }
    // the height map planes crash into: the tiles under the trusses (only those whose middle is well outside the
    // lanes, past the outer trusses or right on the middle line, so the chase camera driving over it is not pulled
    // in) and over the piers
    hgtOver(W, A, (s, o) => {
      if (s < Q.t0 - 6 || s > Q.t1 + 6) return 0;
      const sd = o < 0 ? -1 : 1, ao = Math.abs(o), [oI, oO] = lines(A, sd).map(Math.abs), tops = Q.TR[sd].tops;
      let h = 0;
      if ((ao >= oO && ao <= oO + 30) || ao <= 3) for (let j = 0; j <= Q.N; j++) if (Math.abs(Q.nodes[j] - s) < 40 && tops[j]) h = Math.max(h, tops[j] + 4);
      if (Q.piers.some(p => Math.abs(p - s) < 14) && ao <= oO + 6) h = Math.max(h, CAP_TOP);
      return h;
    });
  }
  return { build, solids, plan, kit };
})();
