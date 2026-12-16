// ---------- the city's buildings: the inner-ring suburbs and north county (designs for 08k_bld_kit.js; helper object, if any: STL_BI) ----------
// Two kinds of suburb. The inner ring (University City, Webster Groves, Kirkwood, Maplewood, Richmond Heights,
// Brentwood, Olivette) was built 1890 to 1940 along the railroads and streetcar lines: Queen Annes, foursquares,
// bungalows, Tudors and colonials with front porches, on deep lawns under old oaks, with a garage at the end of
// the driveway. North county (Florissant, Ferguson, Hazelwood, Spanish Lake, Berkeley, St. Ann, Overland) was
// mostly built 1945 to 1970: small brick and frame ranches, capes and split-levels on wide lots, carports,
// garden apartments. Sizes are 2.6 units to a foot: a storey about 26, a door 20 by 9.

// The lots. North county's real lots are 60 to 75 ft wide with 10 to 20 ft side yards, so they are wider than
// the area's first guess (and a ranch with its garage, 55 ft, must fit); the inner ring's houses stand 25 to 40 ft
// back behind deep lawns under a heavy canopy of old oaks and maples.
Object.assign(BLD_AREA.northcounty, { lot: [145, 190], gap: [36, 64], set: [62, 92] });
Object.assign(BLD_AREA.innerring, { set: [60, 100], yard: 2.8 });

// Shared helpers for this file's designs. Points are the model's own [x, y, z] (x across the front, y up, z toward
// the street); a "want" direction says which way a flat piece should face, so it is never culled from the side
// people see. A "face" is one side of a wall: at(u, o) is the plan point u along it from its middle and o out
// from it, n its outward direction.
const STL_BI = {
  // colours that are the same on every copy
  GLASS: '#1e2a36', CONC: '#bab5ab', STONE: '#8d867a', CHIM: '#8a4a36', DECK: '#8f8a82', CEIL: '#d8d2c4',
  // the colours copies are painted in, by material: frame houses (painted siding), brick, stucco, and north
  // county's post-war brick and siding
  pal: {
    frame: { wall: ['#f2efe6', '#e8dcc4', '#9aa58a', '#6f8190', '#c9d3d8', '#d9cbb0', '#bfcbb5', '#e6d9a3', '#a8b4a0', '#7d8c96', '#b9a27e'], trim: ['#f4f0e6', '#efe8da', '#f4f0e6', '#3a4a3a', '#5a4a3c', '#2f3a4a'], roof: ['#4a4a4f', '#3c3c40', '#5a5550', '#56667a', '#4f5a4a'] },
    brick: { wall: ['#8e4430', '#9c4a35', '#a65a3e', '#7d3b2d', '#b06b4c', '#8a5a44', '#93503c', '#a0533a'], trim: ['#f4f0e6', '#e8e0cc', '#2f3a2f', '#3a3a38', '#efe8da'], roof: ['#4a4a4f', '#3c3c40', '#55504b', '#5c4a3a'] },
    stucco: { wall: ['#d9cdb4', '#e2d6c0', '#ccbfa4', '#e8dcc4', '#d6c8a8', '#cbb894'], trim: ['#5a3a2a', '#3a2f28', '#4a3a30'], roof: ['#4a4a4f', '#3c3c40', '#55504b', '#4f4a46'] },
    tile: { wall: ['#e8dcc4', '#eadfca', '#d9cdb4', '#f0e6d2', '#e2c7a6'], trim: ['#5a3a2a', '#3a4a3a', '#2f3a4a'], roof: ['#a5502f', '#9a4a30', '#b4603a', '#8e4a34'] },
    ncBrick: { wall: ['#9a4a33', '#a65a3e', '#b78a5c', '#8c5a40', '#b06b4c', '#c49a70', '#93503c'], trim: ['#f4f0e6', '#efe8da', '#e8e0cc', '#3a3a38'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550', '#7a6f66'] },
    ncFrame: { wall: ['#f2efe6', '#bcc7a8', '#e6d9a3', '#b8c8d4', '#d8d0c0', '#c9c2b0', '#e8dcc4', '#a9b8c4'], trim: ['#f4f0e6', '#3a4a3a', '#2f3a4a', '#5a4a3c', '#f4f0e6'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550', '#7a6f66'] },
  },
  up(K, y) { if (y > K.top) K.top = y; },
  dir(K, w) { return [K.F * w[0], w[1], K.F * w[2]]; },
  // one triangle, facing toward want
  tri(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = STL_BI.dir(K, want);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
    STL_BI.up(K, Math.max(a[1], b[1], c[1]));
  },
  // one flat four-cornered piece (corners in order round it), facing toward want
  quad(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), STL_BI.dir(K, want), K.c(col), mat || 0);
    STL_BI.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // a flat outline of any number of corners (convex), filled as a fan from its first corner
  poly(K, pts, col, want, mat) { for (let i = 1; i + 1 < pts.length; i++) STL_BI.tri(K, pts[0], pts[i], pts[i + 1], col, want, mat); },
  // a wall face from plan point a to plan point b, left to right as seen from outside
  face(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, n = [-uz, ux], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    return { len, n, u: [ux, uz], at: (u, o) => [mx + ux * u + n[0] * o, mz + uz * u + n[1] * o] };
  },
  // the four faces of a box hw by hd (half sizes) round (cx, cz): f the front (+z, u along +x), r the right side
  // (+x, u toward the back), b the back, l the left side (u toward the front)
  faces(hw, hd, cx, cz) {
    const S = STL_BI; cx = cx || 0; cz = cz || 0;
    return { f: S.face([cx - hw, cz + hd], [cx + hw, cz + hd]), r: S.face([cx + hw, cz + hd], [cx + hw, cz - hd]), b: S.face([cx + hw, cz - hd], [cx - hw, cz - hd]), l: S.face([cx - hw, cz - hd], [cx - hw, cz + hd]) };
  },
  // a flat rectangle lying on face f: u0 to u1 along it, y0 to y1 up, standing out o
  rect(K, f, u0, u1, y0, y1, o, col, mat) {
    const a = f.at(u0, o), b = f.at(u1, o);
    STL_BI.quad(K, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, [f.n[0], 0, f.n[1]], mat);
  },
  // a ledge on face f (a sill, a lintel, a belt of trim): u0 to u1, y0 to y1, standing out o from the wall
  ledge(K, f, u0, u1, y0, y1, o, col) {
    const S = STL_BI, Q = (u, y, oo) => { const p = f.at(u, oo); return [p[0], y, p[1]]; };
    S.quad(K, Q(u0, y0, o), Q(u1, y0, o), Q(u1, y1, o), Q(u0, y1, o), col, [f.n[0], 0, f.n[1]]);
    S.quad(K, Q(u0, y1, 0), Q(u1, y1, 0), Q(u1, y1, o), Q(u0, y1, o), K.shade(col, 1.06), [0, 1, 0]);
    S.quad(K, Q(u0, y0, 0), Q(u1, y0, 0), Q(u1, y0, o), Q(u0, y0, o), K.shade(col, 0.7), [0, -1, 0]);
    for (const [u, s] of [[u0, -1], [u1, 1]]) S.quad(K, Q(u, y0, 0), Q(u, y0, o), Q(u, y1, o), Q(u, y1, 0), K.shade(col, 0.85), [s * f.u[0], 0, s * f.u[1]]);
  },
  // a window on face f: centre u, glass from y up h, w wide, in a trim frame with a sill. Options: sh a shutter
  // colour, hood a lintel over it (true for the trim colour, or a colour), bar 0 none, 1 the meeting rail (default),
  // 2 a cross of glazing bars, fr the frame colour, sill false for none, arch a round top of glass
  win(K, f, u, y, w, h, o) {
    o = o || {}; const S = STL_BI, fr = o.fr || 'trim', a = w / 2;
    S.rect(K, f, u - a - 1.8, u + a + 1.8, y - 0.5, y + h + 1.8, 0.5, fr);
    S.rect(K, f, u - a, u + a, y, y + h, 1.0, S.GLASS, 3);
    if (o.arch) { const pts = []; for (let k = 0; k <= 8; k++) { const t = Math.PI * k / 8, p = f.at(u + Math.cos(t) * (a + 1.8), 0.5); pts.push([p[0], y + h + 1.8 + Math.sin(t) * (a + 1.8), p[1]]); } S.poly(K, pts, fr, [f.n[0], 0, f.n[1]]);
      const pg = []; for (let k = 0; k <= 8; k++) { const t = Math.PI * k / 8, p = f.at(u + Math.cos(t) * a, 1.0); pg.push([p[0], y + h + Math.sin(t) * a, p[1]]); } S.poly(K, pg, S.GLASS, [f.n[0], 0, f.n[1]], 3); }
    if (o.bar !== 0) S.rect(K, f, u - a, u + a, y + h * 0.5 - 0.7, y + h * 0.5 + 0.7, 1.4, fr);
    if (o.bar === 2) S.rect(K, f, u - 0.6, u + 0.6, y, y + h, 1.8, fr);
    if (o.sill !== false) S.ledge(K, f, u - a - 3, u + a + 3, y - 2.4, y - 0.5, 2.4, o.sillC || fr);
    if (o.hood) S.ledge(K, f, u - a - 3, u + a + 3, y + h + 1.8, y + h + 4.2, 2.0, o.hood === true ? fr : o.hood);
    if (o.sh) for (const s of [-1, 1]) { const e = u + s * (a + 3), e2 = e + s * Math.min(6, w * 0.42); S.rect(K, f, Math.min(e, e2), Math.max(e, e2), y - 0.5, y + h + 1, 0.9, o.sh); }
  },
  // the same window at each u in us
  wins(K, f, us, y, w, h, o) { for (const u of us) STL_BI.win(K, f, u, y, w, h, o); },
  // a door on face f: centre u, from y up h, w wide, in a trim frame, with a little glass light; lite false for
  // none, side true for glass sidelights, top true for a transom
  door(K, f, u, y, w, h, col, o) {
    o = o || {}; const S = STL_BI, a = w / 2, sl = o.side ? 4.5 : 0;
    S.rect(K, f, u - a - 2 - sl, u + a + 2 + sl, y, y + h + 2 + (o.top ? 5 : 0), 0.5, o.fr || 'trim');
    S.rect(K, f, u - a, u + a, y, y + h, 1.0, col || '#5a3424');
    if (o.lite !== false) S.rect(K, f, u - a + 2, u + a - 2, y + h * 0.6, y + h - 2.5, 1.5, S.GLASS, 3);
    if (o.side) for (const s of [-1, 1]) S.rect(K, f, Math.min(u + s * (a + 1), u + s * (a + 4.5)), Math.max(u + s * (a + 1), u + s * (a + 4.5)), y + 2, y + h - 1, 1.0, S.GLASS, 3);
    if (o.top) S.rect(K, f, u - a - sl, u + a + sl, y + h + 1.2, y + h + 5.6, 1.0, S.GLASS, 3);
  },
  // a roof along a ridge. Its cross-section pr is a list of [v, y] points from one eave over the top to the other
  // (v across the ridge: toward the front for a ridge along x, toward +x for a ridge along z). It runs L either
  // side of (cx, cz) along the ridge plus ov past each end; t is its thickness. With D (half the width between the
  // walls under it) the ends listed in ends (+1, -1) get a wall (endC) closing the gable, from y0 up to the roof.
  roof(K, o) {
    const S = STL_BI, cx = o.cx || 0, cz = o.cz || 0, L = o.L, pr = o.pr, ax = o.along !== 'z', c = o.c || 'roof', ov = o.ov == null ? 3 : o.ov, t = o.t || 1.6;
    const M = (u, y, v) => ax ? [cx + u, y, cz + v] : [cx + v, y, cz + u], MW = (u, y, v) => ax ? [u, y, v] : [v, y, u];
    const E = L + ov, under = K.shade(c, 0.5), edge = K.shade(c, 0.72);
    for (let i = 0; i + 1 < pr.length; i++) {
      const [v0, y0] = pr[i], [v1, y1] = pr[i + 1], nv = y1 - y0, ny = v0 - v1;
      S.quad(K, M(-E, y0, v0), M(E, y0, v0), M(E, y1, v1), M(-E, y1, v1), c, MW(0, ny, nv));
      S.quad(K, M(-E, y0 - t, v0), M(E, y0 - t, v0), M(E, y1 - t, v1), M(-E, y1 - t, v1), under, MW(0, -ny, -nv));
      for (const s of [-1, 1]) S.quad(K, M(s * E, y0, v0), M(s * E, y1, v1), M(s * E, y1 - t, v1), M(s * E, y0 - t, v0), edge, MW(s, 0, 0));
    }
    // the fascia board along each eave
    if (o.fascia !== null) for (const k of [0, pr.length - 1]) { const [v, y] = pr[k], s = k ? -1 : 1; S.quad(K, M(-E, y - t - 2.2, v), M(E, y - t - 2.2, v), M(E, y - t + 0.2, v), M(-E, y - t + 0.2, v), o.fascia || 'trim', MW(0, 0, s)); }
    if (o.D) {
      const D = o.D, yAt = v => { for (let i = 0; i + 1 < pr.length; i++) { const [a, ya] = pr[i], [b, yb] = pr[i + 1]; if (v <= Math.max(a, b) + 1e-6 && v >= Math.min(a, b) - 1e-6) return a === b ? Math.max(ya, yb) : ya + (yb - ya) * (v - a) / (b - a); } return pr[0][1]; };
      const yf = yAt(D), yk = yAt(-D), yb = o.y0 == null ? Math.min(yf, yk) : o.y0, pts = [[D, yb]];
      if (yf > yb + 0.3) pts.push([D, yf]);
      for (const p of pr) if (Math.abs(p[0]) < D - 0.01) pts.push(p);
      if (yk > yb + 0.3) pts.push([-D, yk]);
      pts.push([-D, yb]);
      for (const s of (o.ends || [1, -1])) S.poly(K, pts.map(([v, y]) => M(s * L, y, v)), o.endC || 'wall', MW(s, 0, 0), o.endMat);
    }
  },
  // a plain gable roof over a box hw by hd round (cx, cz), eaves at y, ridge h higher, the ridge along x or z;
  // e how far the eaves overhang. Other options pass to roof (ends, endC, ov, c)
  gable(K, cx, cz, hw, hd, y, h, along, o) {
    o = o || {}; const ax = along !== 'z', L = ax ? hw : hd, D = ax ? hd : hw, e = o.e == null ? 4 : o.e, s = h / D;
    STL_BI.roof(K, Object.assign({ cx, cz, L, D, y0: y, along, pr: [[D + e, y - e * s], [0, y + h], [-D - e, y - e * s]] }, o));
  },
  // a hipped roof over a box hw by hd round (cx, cz): the soffit under its eaves at y (the visible top of the
  // walls), overhanging e, with a fascia t tall, rising to a ridge (or a point on a square) at y + h
  hip(K, cx, cz, hw, hd, y, h, o) {
    o = o || {}; const e = o.e == null ? 5 : o.e, c = o.c || 'roof', t = o.t || 2.4, yl = y + t;
    const base = K.rect(hw + e, hd + e, cx, cz), rx = Math.max(0, hw - hd), rz = Math.max(0, hd - hw);
    const top = rx >= rz ? [[cx - rx, cz], [cx + rx, cz], [cx + rx, cz], [cx - rx, cz]] : [[cx, cz + rz], [cx, cz + rz], [cx, cz - rz], [cx, cz - rz]];
    K.loft(base, yl, top, y + h, c);
    K.ring(base, y, yl, o.fascia || 'trim', 0);
    K.cap(base, y, K.shade(c, 0.5), false);
  },
  // the height of a hip's slope (as hip draws it) at distance q in from its eave edge
  hipY(hw, hd, y, h, e, t, q) { e = e == null ? 5 : e; t = t || 2.4; return y + t + (h - t) * q / (Math.min(hw, hd) + e); },
  // a chimney from y0 to y1 with a corbelled cap and a flue
  chim(K, x, z, w, d, y0, y1, c) {
    c = c || STL_BI.CHIM; K.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, c, 0, 'bt');
    K.box(x - w / 2 - 1.2, y1, z - d / 2 - 1.2, x + w / 2 + 1.2, y1 + 2.4, z + d / 2 + 1.2, K.shade(c, 0.85));
    K.box(x - 2, y1 + 2.4, z - 2, x + 2, y1 + 5, z + 2, '#4a3c34', 0, 'b');
  },
  // steps up to a floor at height fl, w wide round x, from the edge at z out toward the street (dir -1: toward the back)
  steps(K, x, w, z, fl, c, dir) {
    dir = dir || 1; const n = Math.max(1, Math.round(fl / 3.4)), tr = 3.3; c = c || STL_BI.CONC;
    for (let k = 1; k <= n; k++) { const top = fl * (n + 1 - k) / (n + 1), za = z + dir * (k - 1) * tr, zb = z + dir * k * tr; K.box(x - w / 2, 0, Math.min(za, zb), x + w / 2, top, Math.max(za, zb), c, 0, 'b'); }
  },
  // a porch post from y0 to y1 at (x, z): kind 'sq' a square post, 'round' a turned column, 'taper' a craftsman
  // post narrowing upward on a brick pier (pier: its height), 'iron' a thin metal post
  post(K, x, z, y0, y1, kind, c, pier) {
    c = c || 'trim';
    if (pier) { K.box(x - 4.5, y0, z - 4.5, x + 4.5, y0 + pier, z + 4.5, 'wall', 0, 'b'); K.box(x - 5.3, y0 + pier, z - 5.3, x + 5.3, y0 + pier + 1.6, z + 5.3, STL_BI.CONC, 0, 'b'); y0 += pier + 1.6; }
    if (kind === 'round') { K.cyl(x, y0, z, 2.6, 1.2, c, 8, 0, false); K.cyl(x, y0 + 1.2, z, 1.9, y1 - y0 - 3, c, 8, 0, false); K.box(x - 2.8, y1 - 1.8, z - 2.8, x + 2.8, y1, z + 2.8, c, 0, 'bt'); }
    else if (kind === 'taper') K.loft(K.rect(3.6, 3.6, x, z), y0, K.rect(2.2, 2.2, x, z), y1, c);
    else if (kind === 'iron') K.box(x - 0.8, y0, z - 0.8, x + 0.8, y1, z + 0.8, '#2e2e30', 0, 'bt');
    else K.box(x - 2.4, y0, z - 2.4, x + 2.4, y1, z + 2.4, c, 0, 'bt');
  },
  // a railing from (ax, az) to (bx, bz) on a floor at fl: a top and bottom rail with balusters, or (solid) a
  // low wall of the house's own material with a stone cap
  rail(K, ax, az, bx, bz, fl, solid, c) {
    c = c || 'trim';
    if (solid) { K.seg(ax, az, bx, bz, 3, fl, fl + 12, 'wall'); K.seg(ax, az, bx, bz, 3.8, fl + 12, fl + 14, STL_BI.CONC); return; }
    K.seg(ax, az, bx, bz, 1.2, fl + 11.5, fl + 13.5, c); K.seg(ax, az, bx, bz, 0.9, fl + 1.5, fl + 3, c);
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(len / 5.5));
    for (let k = 1; k < n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; K.box(x - 0.6, fl + 3, z - 0.6, x + 0.6, fl + 11.5, z + 0.6, c, 0, 'tb'); }
  },
  // a porch: a floor (fl high) from x0 to x1 and z0 to z1 on a skirt, a beam round its open sides under a ceiling
  // at top; posts and railings are added by the caller, and the roof
  deck(K, x0, x1, z0, z1, fl, top, o) {
    o = o || {}; const r = K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2);
    K.ring(r, 0, fl, o.skirt || 'wall:0.8', 0); K.cap(r, fl, o.floor || STL_BI.DECK);
    if (top) { K.box(x0 + 0.5, top - 4, z0, x1 - 0.5, top, z1 - 0.5, o.beam || 'trim', 0, 't'); K.cap(K.rect((x1 - x0) / 2 - 0.5, (z1 - z0) / 2 - 0.5, (x0 + x1) / 2, (z0 + z1) / 2), top - 4.3, STL_BI.CEIL, false); }
  },
  // walls of a box hw by hd round (cx, cz) from y0 to y1, plain (windows are modelled), with a stone foundation
  // band fh tall standing a little proud
  body(K, hw, hd, cx, cz, y0, y1, c, fh) {
    const r = K.rect(hw, hd, cx, cz); K.ring(r, y0, y1, c || 'wall', FACADE.plain);
    if (fh) K.ring(K.grow(r, 0.8), 0, fh, STL_BI.STONE, 0);
    return STL_BI.faces(hw, hd, cx, cz);
  },
  // frame-house corner boards: trim strips up each corner of a box from y0 to y1
  corners(K, hw, hd, cx, cz, y0, y1, c) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = cx + sx * hw, z = cz + sz * hd; K.box(x - (sx < 0 ? 0.8 : 2.2), y0, z - (sz < 0 ? 0.8 : 2.2), x + (sx < 0 ? 2.2 : 0.8), y1, z + (sz < 0 ? 2.2 : 0.8), c || 'trim', 0, 'tb'); }
  },
  // a thin flat strip lying on face f from (u0, y0) to (u1, y1), half width r, standing out o: a timber of a
  // half-timbered gable, a board, a brace
  bar(K, f, u0, y0, u1, y1, r, col, o) {
    const du = u1 - u0, dy = y1 - y0, l = Math.hypot(du, dy) || 1, pu = -dy / l * r, py = du / l * r, Q = (u, y) => { const p = f.at(u, o == null ? 0.8 : o); return [p[0], y, p[1]]; };
    STL_BI.quad(K, Q(u0 + pu, y0 + py), Q(u1 + pu, y1 + py), Q(u1 - pu, y1 - py), Q(u0 - pu, y0 - py), col, [f.n[0], 0, f.n[1]]);
  },
  // the wall over a round arch on face f between u0 and u1: the arch springs at yS, the wall reaches up to yT,
  // thick deep (back into the wall); the opening under it is left open (a loggia, an arcade)
  arch(K, f, u0, u1, yS, yT, thick, col) {
    const S = STL_BI, r = (u1 - u0) / 2, uc = (u0 + u1) / 2, n = 8, soff = K.shade(col, 0.72);
    const A = (i, o) => { const t = Math.PI - Math.PI * i / n, p = f.at(uc + Math.cos(t) * r, o); return [p[0], yS + Math.sin(t) * r, p[1]]; };
    const T = (i, o) => { const t = Math.PI - Math.PI * i / n, p = f.at(uc + Math.cos(t) * r, o); return [p[0], yT, p[1]]; };
    for (let i = 0; i < n; i++) {
      S.quad(K, A(i, 0), A(i + 1, 0), T(i + 1, 0), T(i, 0), col, [f.n[0], 0, f.n[1]]);
      S.quad(K, A(i, -thick), A(i + 1, -thick), T(i + 1, -thick), T(i, -thick), col, [-f.n[0], 0, -f.n[1]]);
      const tm = Math.PI - Math.PI * (i + 0.5) / n;
      S.quad(K, A(i, 0), A(i + 1, 0), A(i + 1, -thick), A(i, -thick), soff, [-Math.cos(tm) * f.u[0], -Math.sin(tm), -Math.cos(tm) * f.u[1]]);
    }
  },
  // a canted bay window on face f: centre u, w wide at the wall, standing out dep, from y0 to y1, with a window in
  // each of its three faces from wy up wh, and a little hipped roof (or, with flat, a flat top)
  bay(K, f, u, w, dep, y0, y1, wy, wh, flat) {
    const S = STL_BI, c = dep * 0.7, P2 = (uu, o) => f.at(uu, o);
    const pts = [P2(u - w / 2, 0), P2(u - w / 2 + c, dep), P2(u + w / 2 - c, dep), P2(u + w / 2, 0)];
    for (let i = 0; i < 3; i++) {
      const g = S.face(pts[i], pts[i + 1]);
      K.wall(pts[i], pts[i + 1], y0, y1, 'wall', 0);
      S.win(K, g, 0, wy, Math.min(g.len - 7, i === 1 ? 16 : 8), wh, { bar: 0, sill: i === 1 });
    }
    if (flat) { K.cap(pts, y1, 'roof'); K.band(pts, y1 - 2.5, 2.5, 0.8, 'trim'); return; }
    const e = 2, top = [P2(u - w / 2 + c, 0.1), P2(u - w / 2 + c, 0.1), P2(u + w / 2 - c, 0.1), P2(u + w / 2 - c, 0.1)];
    const out = [P2(u - w / 2 - e * 0.5, 0), P2(u - w / 2 + c - e * 0.4, dep + e), P2(u + w / 2 - c + e * 0.4, dep + e), P2(u + w / 2 + e * 0.5, 0)];
    K.loft(out, y1, top, y1 + dep * 0.8, 'roof'); K.cap(out, y1, K.shade('roof', 0.5), false);
  },
  // a flat roof behind a parapet: the roof at y0 (below the wall tops at y1) inside an outline, the parapet's
  // inner faces, and a stone coping along its top
  parapet(K, pts, y0, y1, cop) {
    const S = STL_BI, c = cop || S.CONC, g = K.grow(pts, 1.2), gi = K.grow(pts, -1.4), sg = K.area(gi) > 0;
    K.cap(pts, y0, '#5c5a58');
    for (let i = 0; i < gi.length; i++) { const p = gi[i], q = gi[(i + 1) % gi.length]; if (sg) K.wall(p, q, y0, y1 + 2, 'wall:0.8', 0); else K.wall(q, p, y0, y1 + 2, 'wall:0.8', 0); }
    K.ring(g, y1, y1 + 2, c, 0); K.cap(g, y1, K.shade(c, 0.7), false);
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; S.quad(K, [g[i][0], y1 + 2, g[i][1]], [g[j][0], y1 + 2, g[j][1]], [gi[j][0], y1 + 2, gi[j][1]], [gi[i][0], y1 + 2, gi[i][1]], K.shade(c, 1.06), [0, 1, 0]); }
  },
  // a 1960s television antenna on the roof: a thin mast from y with three cross bars
  antenna(K, x, z, y) {
    K.box(x - 0.5, y, z - 0.5, x + 0.5, y + 24, z + 0.5, '#6a6a6c', 0, 'b');
    for (const [h, w] of [[16, 9], [20, 7], [23.5, 5]]) K.box(x - w, y + h, z - 0.35, x + w, y + h + 0.7, z + 0.35, '#6a6a6c');
  },
  // a metal awning over a window on face f: centre u, w wide, its top at y, sloping out o
  awning(K, f, u, w, y, o, c) {
    const S = STL_BI, A = f.at(u - w / 2, 0.4), B = f.at(u + w / 2, 0.4), C = f.at(u + w / 2, o), D = f.at(u - w / 2, o), yl = y - o * 0.7;
    S.quad(K, [A[0], y, A[1]], [B[0], y, B[1]], [C[0], yl, C[1]], [D[0], yl, D[1]], c, [f.n[0], 1, f.n[1]]);
    S.quad(K, [A[0], y - 0.4, A[1]], [B[0], y - 0.4, B[1]], [C[0], yl - 0.4, C[1]], [D[0], yl - 0.4, D[1]], K.shade(c, 0.6), [-f.n[0], -1, -f.n[1]]);
    S.rect(K, f, u - w / 2, u + w / 2, yl - 3, yl, o, c);
    for (const s of [-1, 1]) { const P0 = f.at(u + s * w / 2, 0.4), P1 = f.at(u + s * w / 2, o); S.tri(K, [P0[0], y, P0[1]], [P1[0], yl, P1[1]], [P1[0], yl - 3, P1[1]], K.shade(c, 0.85), [s * f.u[0], 0, s * f.u[1]]); }
  },
  // the plain far-off model: a box hw by hd round (cx, cz) up to y with a gable (along 'x' or 'z'), a hip or a
  // flat roof up h more
  lowBox(K, hw, hd, cx, cz, y, h, kind, c) {
    const r = K.rect(hw, hd, cx, cz); K.ring(r, 0, y, c || 'wall', FACADE.plain);
    if (kind === 'flat' || !h) { K.cap(r, y, 'roof'); return; }
    if (kind === 'hip') { const rx = Math.max(0, hw - hd), rz = Math.max(0, hd - hw); K.loft(K.rect(hw + 3, hd + 3, cx, cz), y, rx >= rz ? [[cx - rx, cz], [cx + rx, cz], [cx + rx, cz], [cx - rx, cz]] : [[cx, cz + rz], [cx, cz + rz], [cx, cz - rz], [cx, cz - rz]], y + h, 'roof'); K.cap(K.rect(hw + 3, hd + 3, cx, cz), y, 'roof:0.5', false); return; }
    const ax = kind !== 'z', g = K.rect(hw + 2, hd + 2, cx, cz);
    K.loft(g, y - 1, ax ? [[cx - hw - 2, cz], [cx + hw + 2, cz], [cx + hw + 2, cz], [cx - hw - 2, cz]] : [[cx, cz + hd + 2], [cx, cz + hd + 2], [cx, cz - hd - 2], [cx, cz - hd - 2]], y + h, 'roof');
    const L = ax ? hw : hd, D = ax ? hd : hw, M = (u, yy, v) => ax ? [cx + u, yy, cz + v] : [cx + v, yy, cz + u], MW = (u, yy, v) => ax ? [u, yy, v] : [v, yy, u];
    for (const s of [-1, 1]) STL_BI.tri(K, M(s * L, y - 0.5, D), M(s * L, y - 0.5, -D), M(s * L, y + h - 1, 0), 'wall', MW(s, 0, 0));
  },
};

// ======================================================================================================
// The inner-ring suburbs
// ======================================================================================================

// American foursquare (1900 to 1930): a plain cube of two full storeys under a low hipped roof with one hipped
// dormer on the front, wide eaves, a porch across the whole front on square posts standing on brick piers, a
// belt of trim between the floors. In brick or in painted frame, all over Webster Groves, Kirkwood and Maplewood.
bldDesign('ir_foursquare', {
  area: 'innerring', w: 84, d: 104, h: 88, weight: 2.2,
  make: K => {
    const S = STL_BI, hw = 40, z0 = -52, z1 = 28, cz = (z0 + z1) / 2, hd = (z1 - z0) / 2, e1 = 36, e2 = 63, rh = 28, re = 9;
    const F = S.body(K, hw, hd, 0, cz, 0, e2, 'wall', 8);
    // the belt of trim at the second floor and the frieze board under the eaves
    K.band(K.rect(hw, hd, 0, cz), e1 - 1, 2.4, 1.2, 'trim');
    K.band(K.rect(hw, hd, 0, cz), e2 - 5, 3.5, 0.9, 'trim');
    S.hip(K, 0, cz, hw, hd, e2, rh, { e: re });
    // the hipped dormer on the front slope, just up from the eaves
    const zf = z1 - 3, yb = S.hipY(hw, hd, e2, rh, re, 2.4, re + 3) - 1.5;
    K.ring(K.rect(12, 12, 0, zf - 12), yb, yb + 11, 'wall', FACADE.plain);
    S.hip(K, 0, zf - 12, 12, 12, yb + 11, 6, { e: 2.5, t: 1.2 });
    S.wins(K, S.face([-12, zf], [12, zf]), [-5, 5], yb + 2.5, 7, 6.5, { bar: 0, sill: false });
    // windows: a wide front window and the door below, two windows above; two a floor down each side and at the back
    S.win(K, F.f, 15, 13, 22, 17, { bar: 2, hood: true });
    S.door(K, F.f, -15, 8, 10, 21, '#5a3424', { side: true });
    S.wins(K, F.f, [-17, 17], 40, 11, 14, { hood: true });
    for (const f of [F.l, F.r]) { S.wins(K, f, [-22, 18], 13, 10, 16); S.wins(K, f, [-22, 18], 40, 10, 14); }
    S.wins(K, F.b, [-18, 18], 13, 10, 16); S.wins(K, F.b, [-18, 18], 40, 10, 14);
    S.chim(K, hw - 4, cz - 8, 8, 9, e2 - 6, e2 + rh + 4);
    // the porch across the whole front: square posts on brick piers, a railing either side of the steps
    const pz0 = z1, pz1 = 51, fl = 8, top = 34;
    S.deck(K, -hw, hw, pz0, pz1, fl, top);
    for (const x of [-hw + 3, -12, 12, hw - 3]) S.post(K, x, pz1 - 3, fl, top - 4, 'sq', 'trim', 10);
    S.rail(K, -hw + 8, pz1 - 3, -17, pz1 - 3, fl); S.rail(K, 17, pz1 - 3, hw - 8, pz1 - 3, fl);
    for (const x of [-hw + 3, hw - 3]) S.rail(K, x, pz0 + 2, x, pz1 - 8, fl);
    S.hip(K, 0, (pz0 + pz1) / 2 - 1, hw + 1, (pz1 - pz0) / 2 + 1, top, 7, { e: 3, t: 1.6 });
    S.steps(K, 0, 22, pz1, fl);
  },
  low: K => {
    const S = STL_BI; S.lowBox(K, 40, 40, 0, -12, 63, 28, 'hip');
    K.box(-40, 0, 28, 40, 30, 51, 'wall:0.85', 0, 'b'); K.pyramid(K.rect(41, 12, 0, 39), 30, 8, 'roof');
  },
});

// Queen Anne (1885 to 1905): the big painted frame house of Webster Groves and Kirkwood. A tall main block under
// a steep hipped roof, a front wing ending in a gable of fish-scale shingles, a round-looking (eight-sided) corner
// tower with a tall pointed roof, and a porch that wraps round the tower and down the side on turned columns.
bldDesign('ir_queen_anne', {
  area: 'innerring', w: 108, d: 134, h: 104, weight: 0.9,
  palette: { wall: ['#7d8c96', '#9aa58a', '#c9a24a', '#8a5a6a', '#e6d9a3', '#b9a27e', '#6f8190', '#f2efe6', '#a8b4a0', '#b8746a'], trim: ['#f4f0e6', '#efe8da', '#e8dcc4', '#3a4a3a', '#5a2a2a'], roof: ['#4a4a4f', '#3c3c40', '#55504b', '#5a4a44'] },
  make: K => {
    const S = STL_BI, ez = 64, fl = 9;
    // the main block and its steep hipped roof
    const F = S.body(K, 40, 42.5, 0, -24.5, 0, ez, 'wall', fl);
    S.corners(K, 40, 42.5, 0, -24.5, fl, ez - 4);
    K.band(K.rect(40, 42.5, 0, -24.5), 36, 2.4, 1.0, 'trim');
    K.band(K.rect(40, 42.5, 0, -24.5), ez - 5, 4, 0.9, 'trim');
    S.hip(K, 0, -24.5, 40, 42.5, ez, 40, { e: 6 });
    // the front wing, its gable of fish-scale shingles over a band of trim, and its attic window
    const W = S.body(K, 15, 23, 23, 13, 0, ez, 'wall', fl);
    S.corners(K, 15, 23, 23, 13, fl, ez - 1);
    K.band(K.rect(15, 23, 23, 13), 36, 2.4, 1.0, 'trim');
    S.gable(K, 23, 13, 15, 23, ez, 30, 'z', { e: 3, ov: 5, ends: [1], endC: 'wall:0.82' });
    S.ledge(K, W.f, -16, 16, ez - 1, ez + 2, 2.4, 'trim');
    S.win(K, W.f, 0, ez + 8, 8, 11, { bar: 0, arch: true });
    S.wins(K, W.f, [-6, 6], 14, 9, 19, { hood: true }); S.wins(K, W.f, [-6, 6], 42, 9, 16, { hood: true });
    S.wins(K, W.r, [-14, 8], 14, 9, 19); S.wins(K, W.r, [-14, 8], 42, 9, 16);
    // the corner tower: eight sides, a band at each floor, a tall eight-sided roof with a finial
    const tw = K.ngon(13, 8, -40, 18, Math.PI / 8);
    K.ring(tw, 0, 78, 'wall', 0); K.ring(K.grow(tw, 0.8), 0, fl, S.STONE, 0);
    K.band(tw, 36, 2.4, 1.0, 'trim'); K.band(tw, 73, 5, 1.2, 'trim');
    K.pyramid(K.grow(tw, 3), 78, 36, 'roof'); K.cap(K.grow(tw, 3), 78, 'roof:0.5', false);
    K.cyl(-40, 113, 18, 0.8, 10, '#2e2e30', 6);
    for (let k = 0; k < 8; k++) {
      const g = S.face(tw[(k + 1) % 8], tw[k]);
      if (g.n[1] < -0.2 || g.n[0] > 0.2) continue;
      S.win(K, g, 0, 42, 6, 15, { bar: 0 }); S.win(K, g, 0, 57, 6, 11, { bar: 0, sill: false });
    }
    // the main block's windows and the front door, between the tower and the wing
    S.door(K, F.f, -14, fl, 10, 22, '#5a3424', { top: true });
    S.win(K, F.f, -15, 42, 8, 16, { hood: true });
    S.wins(K, F.r, [-32, -10, 14, 32], 14, 9, 19); S.wins(K, F.r, [-32, -10, 14, 32], 42, 9, 16);
    S.wins(K, F.l, [-30, -6, 18], 14, 9, 19); S.wins(K, F.l, [-30, -6, 18], 42, 9, 16);
    S.wins(K, F.b, [-22, 0, 22], 14, 9, 19); S.wins(K, F.b, [-22, 22], 42, 9, 16);
    S.chim(K, 33, -48, 8, 9, ez - 10, 104);
    // the wrap-round porch: across the front and down the left side, on turned columns with railings
    const top = 36, zf = 46;
    S.deck(K, -54, 8, 18, zf, fl, top); S.deck(K, -54, -40, -32, 18, fl, top);
    for (const x of [-51, -32, -9, 5]) S.post(K, x, zf - 3, fl, top - 4, 'round');
    for (const z of [-29, -8, 14]) S.post(K, -51, z, fl, top - 4, 'round');
    S.rail(K, -48, zf - 3, -35, zf - 3, fl); S.rail(K, -6, zf - 3, 2, zf - 3, fl);
    S.rail(K, -51, zf - 6, -51, 17, fl); S.rail(K, -51, 11, -51, -5, fl); S.rail(K, -51, -11, -51, -26, fl);
    S.steps(K, -20.5, 18, zf, fl);
    S.hip(K, -23, 32, 30.5, 14, top, 7, { e: 1.5, t: 1.6 }); S.hip(K, -47, -7, 7, 25, top + 0.6, 6, { e: 1.5, t: 1.6 });
  },
  low: K => {
    const S = STL_BI; S.lowBox(K, 40, 42.5, 0, -24.5, 64, 40, 'hip');
    S.lowBox(K, 15, 23, 23, 13, 64, 30, 'z');
    K.ring(K.ngon(13, 8, -40, 18, Math.PI / 8), 0, 78, 'wall', 0); K.pyramid(K.ngon(15, 8, -40, 18, Math.PI / 8), 78, 36, 'roof');
    K.box(-54, 0, 18, 8, 36, 46, 'wall:0.8', 0, 'b');
  },
});

// Craftsman bungalow (1910 to 1930): a storey and a half under one broad side-gabled roof that sweeps forward over
// a deep front porch, held on tapered posts standing on brick piers, with a wide shed dormer on the front slope,
// deep eaves with knee braces in the gables, and a brick chimney up the side. Shingle or siding, earth colours.
bldDesign('ir_craftsman', {
  area: 'innerring', w: 80, d: 120, h: 68, weight: 2,
  palette: { wall: ['#7a7a5a', '#8a6a4a', '#9aa58a', '#b9a27e', '#6e6a58', '#c2b48c', '#7d8c96', '#a0805a', '#d9cbb0'], trim: ['#efe8da', '#e8dcc4', '#3a3a2a', '#5a3a2a', '#f4f0e6'], roof: ['#4a4a4f', '#3c3c40', '#5a4a3a', '#4f5a4a'] },
  make: K => {
    const S = STL_BI, ez = 34, fl = 8, rh = 32, D = 59, cz = -1;
    const F = S.body(K, 37, 44, 0, -16, 0, ez, 'wall', fl);
    S.corners(K, 37, 44, 0, -16, fl, ez - 1);
    // the one roof over the house and the porch, its gable ends shingled, with knee braces under the verges
    S.roof(K, { cz, L: 37, D, y0: ez, ov: 7, pr: [[D + 6, ez - 6 * rh / D], [0, ez + rh], [-D - 6, ez - 6 * rh / D]], endC: 'wall:0.85' });
    for (const s of [-1, 1]) {
      const g = s > 0 ? F.r : F.l;
      for (const q of [-36, 0, 36]) { const z = cz + q, x = s * 37; K.strut([x, ez + 2 + (D - Math.abs(q)) * rh / D * 0.55, z], [x + s * 6, ez + 1 + (D - Math.abs(q) + 6) * rh / D * 0.5, z], 0.9, 'trim'); }
      S.win(K, s > 0 ? F.r : F.l, -15 * s, ez + 8, 12, 7, { bar: 0, sill: false });
      S.wins(K, g, [-30, -8, 20], 14, 9, 16);
    }
    // the shed dormer: a band of four windows under a roof sloping gently back into the main roof
    const vf = 24, yb = ez + (D - vf) * rh / D - 1.5, dc = (vf + -2) / 2, dd = (vf + 2) / 2;
    S.roof(K, { cz: cz + dc, L: 23, D: dd, y0: yb, ov: 2, pr: [[dd + 3, ez + rh - 3.5], [-dd, ez + rh - 1.2]], endC: 'wall:0.85' });
    const Fd = S.face([-23, cz + vf], [23, cz + vf]);
    S.rect(K, Fd, -23, 23, yb, ez + rh - 3.5, 0, 'wall');
    S.wins(K, Fd, [-14, -4.7, 4.7, 14], yb + 4, 7.5, 8, { bar: 0, sill: false });
    // the front: a wide window, the door, a small window
    S.win(K, F.f, 15, 13, 18, 15, { bar: 2 }); S.door(K, F.f, -8, fl, 10, 21, '#5a3424'); S.win(K, F.f, -26, 15, 8, 12);
    S.wins(K, F.b, [-20, 0, 20], 14, 9, 14);
    // the porch under the main roof: tapered posts on brick piers, brick knee walls, wide steps
    const pz1 = 58, top = 30;
    S.deck(K, -37, 37, 28, pz1, fl, top, { skirt: 'wall:0.7' });
    for (const x of [-32, -12, 12, 32]) S.post(K, x, pz1 - 5, fl, top - 4, 'taper', 'trim', 11);
    S.rail(K, -27, pz1 - 5, -17, pz1 - 5, fl, true); S.rail(K, 17, pz1 - 5, 27, pz1 - 5, fl, true);
    for (const x of [-32, 32]) S.rail(K, x, 31, x, pz1 - 10, fl, true);
    S.steps(K, 0, 20, pz1, fl, S.CONC);
    // the chimney up the left side
    K.box(-37, 0, -30, -31, ez + rh - 2, -22, S.CHIM, 0, 'bt'); S.chim(K, -34, -26, 6, 8, ez + rh - 2, ez + rh + 6);
  },
  low: K => {
    const S = STL_BI; K.ring(K.rect(37, 44, 0, -16), 0, 34, 'wall', 0);
    S.lowBox(K, 39, 59, 0, -1, 30, 34, 'x', 'wall:0.85');
    K.box(-23, 50, 12, 23, 64, 23, 'wall', 0, 'b'); K.cap(K.rect(25, 6, 0, 17), 64.5, 'roof');
  },
});

// Brick bungalow (1915 to 1935): one storey of red brick under a front-facing gable, with a smaller gabled porch
// to one side on square brick piers joined by low brick walls. Maplewood, Richmond Heights, Brentwood.
bldDesign('ir_brick_bungalow', {
  area: 'innerring', w: 72, d: 116, h: 60, weight: 2,
  palette: STL_BI.pal.brick,
  make: K => {
    const S = STL_BI, ez = 31, fl = 7;
    const F = S.body(K, 34, 42, 0, -16, 0, ez, 'wall', 0);
    K.band(K.rect(34, 42, 0, -16), 0, fl, 0.8, 'wall:0.8');
    K.band(K.rect(34, 42, 0, -16), ez - 3, 3, 0.8, 'trim');
    S.gable(K, 0, -16, 34, 42, ez, 27, 'z', { e: 4, ov: 4, endC: 'wall:0.95' });
    // the gable: a band of stone, a wide attic vent window
    S.win(K, F.f, 0, ez + 6, 14, 7, { bar: 2, sillC: S.CONC });
    S.win(K, F.b, 0, ez + 6, 10, 6, { bar: 0 });
    // the porch: its own lower gable on brick piers, a low brick wall round it
    const pz1 = 52, top = 30;
    S.deck(K, -34, 6, 26, pz1, fl, 0, { skirt: 'wall:0.8', floor: S.CONC });
    for (const x of [-30, 2]) { K.box(x - 4.5, fl, pz1 - 8.5, x + 4.5, top - 1, pz1 - 0.5, 'wall', 0, 'bt'); K.box(x - 5.5, top - 1, pz1 - 9.5, x + 5.5, top, pz1 + 0.5, S.CONC, 0, 'b'); }
    S.rail(K, -34 + 3, pz1 - 13, -34 + 3, 30, fl, true);
    S.rail(K, -25.5, pz1 - 4.5, -20, pz1 - 4.5, fl, true);
    K.box(-34, top, 28, 6, top + 4, pz1, 'wall', 0, 'b');
    S.gable(K, -14, 39, 20, 13, top + 4, 15, 'z', { e: 1.5, ov: 3, ends: [1], endC: 'wall:0.95' });
    S.arch(K, S.face([-26, pz1], [-2, pz1]), -12, 12, 16, top, 8, 'wall');
    S.steps(K, -11, 16, pz1, fl, S.CONC);
    // windows: a triple window by the porch, the door inside it; three a side
    S.win(K, F.f, 20, 12, 16, 15, { bar: 2, sillC: S.CONC }); S.door(K, F.f, -12, fl, 10, 21, '#6e2a24');
    S.wins(K, F.r, [-30, -8, 14, 32], 12, 9, 14, { sillC: S.CONC }); S.wins(K, F.l, [-30, -8, 14], 12, 9, 14, { sillC: S.CONC });
    S.wins(K, F.b, [-16, 16], 12, 9, 14, { sillC: S.CONC });
    S.chim(K, 30, -40, 7, 8, ez - 4, 58);
  },
  low: K => {
    const S = STL_BI; S.lowBox(K, 34, 42, 0, -16, 31, 27, 'z');
    K.box(-34, 0, 26, 6, 33, 52, 'wall:0.85', 0, 'b'); K.loft(K.rect(21, 14, -14, 39), 33, [[-14, 53], [-14, 53], [-14, 25], [-14, 25]], 49, 'roof');
  },
});

// Tudor revival (1920 to 1940): University City and Webster Groves. Red brick with steep, overlapping gables; the
// front gable's upper storey half-timbered in dark wood over pale stucco; a little steep-roofed entry porch with
// a round-arched door; a massive chimney on the front wall; groups of small casement windows.
bldDesign('ir_tudor', {
  area: 'innerring', w: 96, d: 96, h: 96, weight: 1.6,
  palette: { wall: ['#8e4430', '#9c4a35', '#7d3b2d', '#a65a3e', '#8a5a44', '#b06b4c', '#d9cdb4', '#6e4436'], trim: ['#3a2c24', '#4a3a30', '#2f3a2f'], roof: ['#4a4a4f', '#3c3c40', '#55504b', '#5a4a44'] },
  make: K => {
    const S = STL_BI, ez = 50, ST = '#e3d8bf', TB = '#3a2c24';
    // the main side-gabled block, its steep roof
    const F = S.body(K, 46, 31, 0, -17, 0, ez, 'wall', 0);
    S.gable(K, 0, -17, 46, 31, ez, 40, 'x', { e: 3, ov: 3 });
    // the front gable: brick below, stucco and timbers above, the gable projecting a little over the storey
    const W = S.body(K, 17, 23, 25, 10, 0, 28, 'wall', 0);
    K.ring(K.rect(17.8, 23.8, 25, 10.8), 28, ez + 1, ST, 0);
    S.gable(K, 25, 10.8, 17.8, 23.8, ez + 1, 42, 'z', { e: 3, ov: 3, ends: [1], endC: ST });
    const Wf = S.face([7.2, 34.6], [42.8, 34.6]);
    for (const u of [-17, -9, 9, 17]) S.bar(K, Wf, u, 28, u, ez + 1 + (17.8 - Math.abs(u)) * 42 / 17.8, 1.1, TB);
    S.bar(K, Wf, -17.8, 28.8, 17.8, 28.8, 1.2, TB); S.bar(K, Wf, -17.8, ez + 1, 17.8, ez + 1, 1.2, TB);
    S.bar(K, Wf, -9, 30, -1, ez, 0.9, TB); S.bar(K, Wf, 9, 30, 1, ez, 0.9, TB);
    S.bar(K, Wf, -9, ez + 2, 0, ez + 30, 0.9, TB); S.bar(K, Wf, 9, ez + 2, 0, ez + 30, 0.9, TB);
    S.win(K, Wf, 0, 34, 12, 12, { bar: 2, fr: TB, sill: false });
    S.win(K, W.f, 0, 8, 24, 14, { bar: 2, fr: TB, sillC: S.STONE, hood: S.STONE });
    S.win(K, Wf, 0, ez + 10, 6, 9, { bar: 0, fr: TB, sill: false });
    // the entry porch: a steep little gable with a round-arched doorway in stone
    K.ring(K.rect(8, 6, -4, 30), 0, 24, 'wall', 0);
    S.gable(K, -4, 30, 8, 6, 24, 17, 'z', { e: 1.5, ov: 2, ends: [1], endC: 'wall' });
    const Ef = S.face([-12, 36], [4, 36]);
    S.rect(K, Ef, -6.5, 6.5, 0, 21, 0.4, S.STONE); S.win(K, Ef, 0, 0, 9, 14, { bar: 0, sill: false, arch: true, fr: S.STONE });
    S.rect(K, Ef, -4.5, 4.5, 0, 14, 1.6, '#4a2e20');
    S.steps(K, -4, 16, 36, 3, S.STONE);
    // the big chimney on the front wall, stepped in halfway up
    K.box(-38, 0, 14, -24, 54, 20, S.CHIM, 0, 'b'); K.loft(K.rect(7, 3, -31, 17), 54, K.rect(5, 2.5, -31, 16.5), 60, S.CHIM);
    K.box(-36, 60, 13, -26, 94, 18, S.CHIM, 0, 'bt'); S.chim(K, -31, 15.5, 10, 5, 94, 96);
    // the other windows: casement pairs in dark frames with stone sills
    const o = { bar: 2, fr: TB, sillC: S.STONE };
    S.win(K, F.f, -42, 10, 6, 13, o); S.win(K, F.f, -15, 32, 9, 11, o); S.win(K, F.f, -42, 33, 6, 10, o);
    for (const f of [F.l, F.r]) { S.wins(K, f, [-12, 12], 10, 10, 13, o); S.wins(K, f, [-12, 12], 32, 9, 11, o); S.win(K, f, 0, ez + 10, 6, 9, { bar: 0, fr: TB }); }
    S.wins(K, F.b, [-28, -6, 18], 10, 10, 13, o); S.wins(K, F.b, [-28, 18], 32, 9, 11, o);
  },
  low: K => {
    const S = STL_BI; S.lowBox(K, 46, 31, 0, -17, 50, 40, 'x');
    S.lowBox(K, 17, 23, 25, 10, 50, 42, 'z'); K.box(-36, 0, 14, -26, 96, 19, S.CHIM, 0, 'b');
  },
});

// Colonial revival (1920 to 1950): two storeys under a side gable, five windows across the top, a centred door
// under a pedimented portico on columns, black or green shutters, a cornice under the eaves, a chimney on one
// end. White or pale frame, or red brick.
bldDesign('ir_colonial', {
  area: 'innerring', w: 100, d: 78, h: 84, weight: 1.5,
  palette: { wall: ['#f4f0e6', '#f2efe6', '#e8dcc4', '#8e4430', '#9c4a35', '#c9d3d8', '#e6d9a3', '#a0533a', '#d9d4c4'], trim: ['#2f4a35', '#34506a', '#6a2a2a', '#26292b', '#3a5a40', '#4a5a6a'], roof: ['#3c3c40', '#4a4a4f', '#55504b'] },
  make: K => {
    const S = STL_BI, ez = 56, fl = 6, WH = '#f4f0e6', hd = 31, cz = -8;
    const F = S.body(K, 44, hd, 0, cz, 0, ez, 'wall', fl);
    K.band(K.rect(44, hd, 0, cz), ez - 4, 4, 1.4, WH);
    S.gable(K, 0, cz, 44, hd, ez, 26, 'x', { e: 4, ov: 3, fascia: WH });
    S.corners(K, 44, hd, 0, cz, fl, ez - 4, WH);
    // windows with shutters: five across the top, four below, the door in the middle
    const o = { sh: 'trim', fr: WH, bar: 2 };
    S.wins(K, F.f, [-33, -16.5, 0, 16.5, 33], 34, 9, 15, o);
    S.wins(K, F.f, [-33, -16.5, 16.5, 33], 11, 9, 17, o);
    S.door(K, F.f, 0, fl, 10, 21, 'trim', { fr: WH, lite: false, top: true });
    for (const f of [F.l, F.r]) { S.wins(K, f, [-14, 14], 11, 9, 17, { fr: WH }); S.wins(K, f, [-14, 14], 34, 9, 15, { fr: WH }); S.win(K, f, 0, ez + 7, 6, 8, { fr: WH, bar: 0 }); }
    S.wins(K, F.b, [-30, -10, 10, 30], 11, 9, 16, { fr: WH }); S.wins(K, F.b, [-30, 0, 30], 34, 9, 15, { fr: WH });
    // the portico: two columns, an entablature and a pediment, over brick steps
    const pz = cz + hd, pf = pz + 12;
    K.box(-13, 0, pz, 13, fl, pf, S.CONC, 0, 'b');
    K.column(-10, pf - 3, 1.9, fl, 31, WH); K.column(10, pf - 3, 1.9, fl, 31, WH);
    K.box(-13, 31, pz, 13, 35, pf, WH, 0); K.pediment(0, pf + 0.5, 14, 35, 8, pf - pz + 0.5, WH);
    K.box(-14, 35, pz, 14, 36, pf + 0.5, K.shade(WH, 0.9), 0, 'b');
    S.steps(K, 0, 20, pf, fl, S.CONC);
    // the chimney on the right end
    K.box(44, 0, cz - 6, 50, ez + 26 + 6, cz + 6, S.CHIM, 0, 'bt'); S.chim(K, 47, cz, 6, 12, ez + 26 + 6, ez + 26 + 7);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 44, 31, 0, -8, 56, 26, 'x'); K.box(-13, 0, 23, 13, 36, 35, '#f4f0e6', 0, 'b'); K.box(44, 0, -14, 50, 88, -2, STL_BI.CHIM, 0, 'b'); },
});

// Dutch colonial (1910 to 1935): a broad side gambrel roof (steep below, shallow above) that comes down to the
// first floor, with one long shed dormer across the front holding the bedrooms, a door under a small hood on
// brackets, and windows with shutters. Painted frame or shingle.
bldDesign('ir_dutch_colonial', {
  area: 'innerring', w: 92, d: 80, h: 76, weight: 1,
  palette: { wall: ['#f2efe6', '#e8dcc4', '#c9d3d8', '#e6d9a3', '#9aa58a', '#b9a27e', '#d9cbb0', '#a8b4a0'], trim: ['#2f4a35', '#34506a', '#6a2a2a', '#26292b', '#3a5a40', '#4a5a6a'], roof: ['#3c3c40', '#4a4a4f', '#55504b', '#5a4a44'] },
  make: K => {
    const S = STL_BI, ez = 32, fl = 6, WH = '#f4f0e6', hd = 32, cz = -8, e = 4;
    const F = S.body(K, 43, hd, 0, cz, 0, ez, 'wall', fl);
    // the gambrel: steep lower slopes to a knee, shallow upper ones to the ridge
    const pr = [[hd + e, ez - 5], [hd - 13, ez + 33], [0, ez + 43], [-hd + 13, ez + 33], [-hd - e, ez - 5]];
    S.roof(K, { cz, L: 43, D: hd, y0: ez, ov: 3, pr, fascia: WH });
    // the long shed dormer across the front: its wall 8 back from the house front, its roof running back into the upper slope
    const vf = hd - 3, yb = ez + 9, vb = 10, dc = (vf + vb) / 2, dd = (vf - vb) / 2;
    S.roof(K, { cz: cz + dc, L: 35, D: dd, y0: yb, ov: 1.5, pr: [[dd + 3, ez + 30], [-dd - 0.5, ez + 34.5]], fascia: WH });
    const Fd = S.face([-35, cz + vf], [35, cz + vf]);
    S.rect(K, Fd, -35, 35, yb, ez + 30, 0, 'wall');
    S.wins(K, Fd, [-26, -9, 9, 26], ez + 14, 9, 12, { sh: 'trim', fr: WH, sill: false });
    // the ground floor: two windows each side of the door, the door under a small gabled hood
    S.wins(K, F.f, [-31, -16, 16, 31], 9, 9, 16, { sh: 'trim', fr: WH, bar: 2 });
    S.door(K, F.f, 0, fl, 10, 21, 'trim', { fr: WH, side: true });
    S.gable(K, 0, cz + hd + 4.5, 10, 4.5, 31, 6, 'z', { e: 1, ov: 1.5, ends: [1], endC: WH, fascia: WH });
    for (const s of [-1, 1]) K.strut([s * 8, 25, cz + hd + 0.2], [s * 8, 30.5, cz + hd + 7], 0.8, WH);
    S.steps(K, 0, 16, cz + hd, fl, S.CONC);
    // the gambrel ends: two windows below, two in the roof, a little one at the top
    for (const f of [F.l, F.r]) { S.wins(K, f, [-12, 12], 9, 9, 16, { fr: WH }); S.wins(K, f, [-10, 10], ez + 8, 8, 13, { fr: WH }); S.win(K, f, 0, ez + 30, 5, 6, { fr: WH, bar: 0 }); }
    S.wins(K, F.b, [-28, -8, 12, 30], 9, 9, 15, { fr: WH });
    K.box(-49, 0, cz - 5, -43, ez + 47, cz + 5, S.CHIM, 0, 'bt'); S.chim(K, -46, cz, 6, 10, ez + 47, ez + 48);
  },
  low: K => {
    const S = STL_BI; K.ring(K.rect(43, 32, 0, -8), 0, 32, 'wall', 0);
    S.roof(K, { cz: -8, L: 43, D: 32, y0: 32, ov: 3, pr: [[36, 27], [19, 65], [0, 75], [-19, 65], [-36, 27]], fascia: null });
    K.box(-35, 44, 12, 35, 62, 16, 'wall', 0, 'b');
  },
});

// Spanish revival (1920s): University City's stucco houses. A two-storey block under a low hipped roof of red
// clay tile, a one-storey wing ending in a tiled gable with a great arched window, an arcaded loggia across the
// front, arched windows, an iron balconette and a stucco chimney with a little tiled cap.
bldDesign('ir_spanish', {
  area: 'innerring', w: 86, d: 92, h: 66, weight: 0.6,
  palette: STL_BI.pal.tile,
  make: K => {
    const S = STL_BI, fl = 4;
    const F = S.body(K, 26, 29, -17, -17, 0, 52, 'wall', 0);
    S.hip(K, -17, -17, 26, 29, 52, 13, { e: 3, t: 1.6, fascia: 'wall:0.9' });
    const W = S.body(K, 17, 32, 26, -4, 0, 30, 'wall', 0);
    S.gable(K, 26, -4, 17, 32, 30, 11, 'z', { e: 2, ov: 2, endC: 'wall', fascia: 'wall:0.9' });
    S.win(K, W.f, 0, 8, 16, 12, { arch: true, bar: 2, fr: 'trim' });
    S.win(K, W.f, 0, 37, 4, 3, { bar: 0, sill: false, fr: 'wall:0.8' });
    S.wins(K, W.r, [-20, 0, 20], 9, 8, 13, { arch: true, bar: 0 });
    // the loggia: three round arches on piers, a tiled roof sloping back to the house
    const lz = 34, x0 = -40, x1 = 2, pw = 3, sp = (x1 - x0 - 4 * pw) / 3;
    for (let k = 0; k < 4; k++) { const x = x0 + k * (pw + sp); K.box(x, 0, lz - 3, x + pw, 17, lz, 'wall', 0, 'bt'); if (k < 3) S.arch(K, S.face([x + pw, lz], [x + pw + sp, lz]), -sp / 2, sp / 2, 17, 25, 3, 'wall'); }
    K.box(x0, 25, 12, x1, 28, lz, 'wall', 0, 'b');
    for (const x of [x0, x1 - pw]) K.box(x, 0, 12, x + pw, 25, lz - 3, 'wall', 0, 'bt');
    S.roof(K, { cx: (x0 + x1) / 2, cz: 23, L: (x1 - x0) / 2, pr: [[13, 28], [-11, 33]], ov: 1, fascia: 'wall:0.9' });
    K.box(x0, 0, 12, x1, 1.5, lz, '#9a5a44', 0, 'b');
    S.door(K, F.f, -26, fl, 10, 21, '#4a2e20', { lite: false });
    S.win(K, F.f, -6, 8, 12, 14, { arch: true, bar: 2 });
    // upstairs: three arched windows, the middle one with an iron balconette
    S.wins(K, F.f, [-34, -6], 32, 8, 12, { arch: true, bar: 0 }); S.win(K, F.f, -20, 30, 9, 15, { arch: true, bar: 2, sill: false });
    S.wins(K, F.l, [-16, 4, 20], 9, 8, 11, { arch: true, bar: 0 }); S.wins(K, F.l, [-16, 20], 35, 8, 9, { arch: true, bar: 0 });
    S.wins(K, F.b, [-14, 10], 9, 8, 11, { arch: true, bar: 0 }); S.wins(K, F.b, [-14, 10], 35, 8, 9, { arch: true, bar: 0 });
    S.win(K, F.r, 10, 35, 8, 9, { arch: true, bar: 0 });
    // the stucco chimney with its tiled cap
    K.box(-43, 0, -30, -36, 70, -22, 'wall', 0, 'bt'); K.pyramid(K.rect(5.5, 6, -39.5, -26), 70, 4, 'roof'); K.cap(K.rect(5.5, 6, -39.5, -26), 70, 'roof:0.5', false);
  },
  low: K => {
    const S = STL_BI; S.lowBox(K, 26, 29, -17, -17, 52, 13, 'hip'); S.lowBox(K, 17, 32, 26, -4, 30, 11, 'z');
    K.box(-40, 0, 12, 2, 28, 34, 'wall', 0, 'b');
  },
});

// Six-family apartment building (1915 to 1930): University City's three-storey brick flats near Delmar. A flat
// roof behind a parapet with a stone coping, a stone-framed entrance in the middle with the stair windows over it,
// a stack of glassed-in sun porches at each front corner, and wooden porches stacked up the back.
bldDesign('ir_apartments', {
  area: 'innerring', w: 124, d: 146, h: 92, weight: 0.6,
  palette: { wall: ['#8e4430', '#9c4a35', '#a65a3e', '#b78a5c', '#c8a878', '#7d3b2d', '#a07050'], trim: ['#e8e0cc', '#d8d0bc', '#efe8da'], roof: ['#4a4a4f', '#3c3c40'] },
  make: K => {
    const S = STL_BI, hd = 60.5, cz = -2.5, top = 90, flo = [6, 32, 58];
    const r = K.rect(58, hd, 0, cz), F = S.body(K, 58, hd, 0, cz, 0, top, 'wall', 0);
    K.band(r, 0, 6, 0.8, S.STONE); K.band(r, 30, 2, 0.8, 'trim'); K.band(r, 80, 3, 1.6, 'trim');
    S.parapet(K, r, 86, top);
    // the sun porches: three storeys of glass on each front corner, a band at each floor
    for (const sx of [-1, 1]) {
      const cx = sx * 43, rr = K.rect(13, 7.5, cx, 65.5), G = S.faces(13, 7.5, cx, 65.5);
      K.ring(rr, 0, 84, 'wall', 0); K.cap(rr, 84, '#5c5a58'); K.band(rr, 84, 4, 1.4, 'trim');
      for (const y of flo) {
        K.band(rr, y + 22, 3.4, 0.6, 'trim');
        S.rect(K, G.f, -11, 11, y + 6, y + 21, 0.6, S.GLASS, 3);
        for (const u of [-5.5, 0, 5.5]) S.rect(K, G.f, u - 0.7, u + 0.7, y + 6, y + 21, 1.2, 'trim');
        for (const g of [G.l, G.r]) S.rect(K, g, -5.5, 5.5, y + 6, y + 21, 0.6, S.GLASS, 3);
      }
    }
    // the entrance: a stone frame, a door with a transom, the stair windows half a floor up
    const Fe = F.f;
    S.rect(K, Fe, -10, 10, 0, 30, 0.5, S.CONC); S.door(K, Fe, 0, 6, 12, 22, '#4a2e20', { top: true, fr: '#d8d0bc' });
    K.box(-12, 28, 58, 12, 31, 64, S.CONC, 0); S.steps(K, 0, 20, 58, 6, S.CONC);
    for (const y of [44, 70]) S.win(K, Fe, 0, y - 8, 8, 13, { bar: 2, sillC: S.CONC });
    for (const y of flo) S.wins(K, Fe, [-20, 20], y + 6, 10, 16, { sillC: S.CONC, hood: S.CONC });
    const so = { bar: 0, sill: false };
    for (const g of [F.l, F.r]) for (const y of flo) S.wins(K, g, [-48, -28, -8, 12, 32, 48], y + 6, 9, 15, so);
    for (const y of flo) S.wins(K, F.b, [-42, -24, 0, 24, 42], y + 6, 9, 15, so);
    // the back porches: three floors of wooden decks on posts, with board railings, one at each back corner
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -50 : 16, x1 = sx < 0 ? -16 : 50, z0 = -73, z1 = -63;
      for (const x of [x0 + 1.5, x1 - 1.5]) K.box(x - 1.5, 0, z0, x + 1.5, 84, z0 + 3, 'trim', 0, 'b');
      for (const y of [26, 52, 78]) { K.box(x0, y, z0, x1, y + 2, z1, 'trim:0.8', 0); K.box(x0, y + 2, z0, x1, y + 12, z0 + 1, 'trim', 0, 'b'); }
      K.box(x0, 84, z0, x1, 86, z1 + 1, 'roof', 0);
    }
    // the stair house on the roof
    K.box(-8, 86, -20, 8, 100, -6, 'wall', 0, 'b'); K.box(-9, 100, -21, 9, 101.5, -5, S.CONC, 0, 'b');
  },
  low: K => {
    K.ring(K.rect(58, 60.5, 0, -2.5), 0, 92, 'wall', FACADE.punched); K.cap(K.rect(58, 60.5, 0, -2.5), 92, '#5c5a58');
    for (const sx of [-1, 1]) K.box(sx * 43 - 13, 0, 58, sx * 43 + 13, 88, 73, 'wall', 0, 'b');
    K.box(-50, 0, -73, 50, 86, -63, 'trim:0.8', 0, 'b');
  },
});

// Brick ranch (1948 to 1960): Olivette and Brentwood. Long and low under a shallow hipped roof with wide eaves,
// a big picture window over a brick planter, high bedroom windows, a concrete stoop with an iron railing, and a
// flat-roofed carport on thin iron posts at one end.
bldDesign('ir_ranch', {
  area: 'innerring', w: 124, d: 78, h: 40, weight: 1.1,
  palette: { wall: ['#9c4a35', '#a65a3e', '#b78a5c', '#8c5a40', '#c49a70', '#93503c', '#b06b4c', '#e8dcc4'], trim: ['#f4f0e6', '#efe8da', '#e8e0cc'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550'] },
  make: K => {
    const S = STL_BI, ez = 25, fl = 3;
    const F = S.body(K, 48, 32, -14, -7, 0, ez, 'wall', 0);
    S.hip(K, -14, -7, 48, 32, ez, 15, { e: 7 });
    // the picture window: one big pane between two narrow ones, a brick planter under it
    S.win(K, F.f, -10, 8, 36, 15, { bar: 0, sillC: S.CONC });
    for (const u of [-6, 6]) S.rect(K, F.f, u - 0.8, u + 0.8, 8, 23, 1.6, 'trim');
    K.box(-30, 0, 25, 10, 5, 31, 'wall:0.9', 0, 'b'); K.box(-30, 5, 25, 10, 5.8, 31, S.CONC, 0, 'b');
    K.box(-29, 5.8, 26, 9, 8, 30, '#4a6a3a', 0, 'b');
    // the door with its stoop and railing, the high bedroom windows
    S.door(K, F.f, 16, fl, 10, 21, '#2f3a4a', { lite: true });
    K.box(8, 0, 25, 24, fl, 33, S.CONC, 0, 'b'); S.steps(K, 16, 14, 33, fl, S.CONC);
    K.seg(8.8, 25.5, 8.8, 32.5, 0.4, fl, fl + 13, '#2a2a2c');
    S.wins(K, F.f, [-48], 14, 16, 8, { bar: 0 }); S.win(K, F.f, 28, 14, 10, 8, { bar: 0 });
    S.wins(K, F.l, [-14, 14], 10, 14, 11, { bar: 0 }); S.wins(K, F.b, [-38, -10, 16], 12, 12, 10, { bar: 0 }); S.win(K, F.r, 10, 12, 10, 10, { bar: 0 });
    // the carport: a flat roof on iron posts against the house's end wall
    K.box(34, 19.5, -32, 62, 22, 30, 'trim', 0); K.box(34.5, 19, -31.5, 61.5, 19.5, 29.5, S.CEIL, 0, 't');
    for (const z of [-28, 0, 27]) S.post(K, 59, z, 0, 19, 'iron');
    K.box(34, 0, -32, 62, 0.6, 30, '#9a958c', 0, 'b');
    S.chim(K, -30, -12, 9, 6, ez + 4, ez + 22);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 48, 32, -14, -7, 25, 15, 'hip'); K.box(34, 19.5, -32, 62, 22, 30, 'trim', 0); },
});

// Worker's cottage (1870 to 1900): a narrow frame house one storey high, its gable to the street, a porch across
// the front under a shed roof on slim turned posts. The older pockets of North Webster and Kirkwood.
bldDesign('ir_cottage', {
  area: 'innerring', w: 56, d: 112, h: 54, weight: 0.8,
  palette: STL_BI.pal.frame,
  make: K => {
    const S = STL_BI, ez = 31, fl = 8;
    const F = S.body(K, 25, 45, 0, -11, 0, ez, 'wall', fl);
    S.corners(K, 25, 45, 0, -11, fl, ez - 1);
    S.gable(K, 0, -11, 25, 45, ez, 22, 'z', { e: 3, ov: 3 });
    S.ledge(K, F.f, -26, 26, ez - 1, ez + 1.5, 2.2, 'trim');
    S.win(K, F.f, 0, ez + 6, 7, 9, { bar: 0 });
    S.door(K, F.f, -9, fl, 9, 21, '#5a3424', { top: true }); S.win(K, F.f, 10, 12, 9, 19, { hood: true });
    S.wins(K, F.l, [-34, -12, 10, 30], 12, 8, 17, { hood: true }); S.wins(K, F.r, [-30, -6, 20], 12, 8, 17, { hood: true });
    S.win(K, F.b, 10, 12, 8, 16); S.door(K, F.b, -10, fl, 9, 20, '#5a3424');
    // the porch: a shed roof sloping to the street on four turned posts with small brackets
    const pz1 = 54, top = 30;
    S.deck(K, -25, 25, 34, pz1, fl, top);
    S.roof(K, { cz: 44, L: 26, pr: [[12, top - 0.5], [-10, top + 4]], ov: 0, t: 1.4 });
    for (const x of [-22, -7, 7, 22]) { S.post(K, x, pz1 - 3, fl, top - 4, 'round'); K.strut([x - 4, top - 4, pz1 - 3], [x, top - 9, pz1 - 3], 0.5, 'trim'); K.strut([x + 4, top - 4, pz1 - 3], [x, top - 9, pz1 - 3], 0.5, 'trim'); }
    S.rail(K, -19, pz1 - 3, -10, pz1 - 3, fl); S.rail(K, 10, pz1 - 3, 19, pz1 - 3, fl);
    S.steps(K, 0, 12, pz1, fl);
    S.chim(K, 0, -30, 6, 6, ez + 14, ez + 24);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 25, 45, 0, -11, 31, 22, 'z'); K.box(-25, 0, 34, 25, 30, 54, 'wall:0.8', 0, 'b'); },
});

// Prairie school (1905 to 1920): a few in University City and Webster Groves. Two broad storeys of stucco or
// tan brick under a low hipped roof with very wide eaves, bands of casement windows, a stone sill course tying
// the house together, a one-storey sunroom wing and a broad entry porch on heavy square piers under a flat slab.
bldDesign('ir_prairie', {
  area: 'innerring', w: 108, d: 90, h: 70, weight: 0.6,
  palette: { wall: ['#d9cdb4', '#cbb894', '#b78a5c', '#e2d6c0', '#c49a70', '#8e4430', '#a88a6c'], trim: ['#5a4a3c', '#3a2f28', '#2f3a2f', '#6a4a30'], roof: ['#3c3c40', '#55504b', '#5a6a50', '#4a4a4f'] },
  make: K => {
    const S = STL_BI, ez = 56, fl = 6;
    const F = S.body(K, 36, 30, -10, -15, 0, ez, 'wall', 0);
    const r = K.rect(36, 30, -10, -15); K.band(r, 0, 6, 0.8, 'wall:0.8'); K.band(r, 30, 2.4, 1.4, S.CONC); K.band(r, ez - 5, 3, 1.0, 'trim');
    S.hip(K, -10, -15, 36, 30, ez, 14, { e: 8, t: 2 });
    const W = S.body(K, 12, 20, 38, -16, 0, 28, 'wall', 0);
    K.band(K.rect(12, 20, 38, -16), 0, 6, 0.8, 'wall:0.8');
    S.hip(K, 38, -16, 12, 20, 28, 6, { e: 3.5, t: 1.6 });
    S.rect(K, W.f, -10, 10, 10, 25, 0.6, S.GLASS, 3); S.rect(K, W.r, -16, 16, 10, 25, 0.6, S.GLASS, 3);
    for (const u of [-5, 0, 5]) S.rect(K, W.f, u - 0.7, u + 0.7, 10, 25, 1.2, 'trim');
    for (const u of [-8, 0, 8]) S.rect(K, W.r, u - 0.7, u + 0.7, 10, 25, 1.2, 'trim');
    // bands of casements, their mullions in the dark trim colour
    const band = (f, u, y, w, h) => { S.win(K, f, u, y, w, h, { bar: 0, sill: false }); for (let k = 1; k < Math.round(w / 7); k++) { const x = u - w / 2 + k * w / Math.round(w / 7); S.rect(K, f, x - 0.6, x + 0.6, y, y + h, 1.5, 'trim'); } };
    band(F.f, -24, 36, 24, 13); band(F.f, 10, 36, 16, 13); band(F.f, -28, 10, 16, 15); band(F.f, 12, 10, 14, 15);
    for (const f of [F.l, F.b]) { band(f, -12, 36, 18, 13); band(f, 14, 10, 14, 15); }
    band(F.r, 20, 36, 12, 13);
    // the entry porch: two heavy square piers with stone caps, a flat roof slab with wide eaves
    S.deck(K, -26, 6, 15, 36, fl, 0, { skirt: 'wall:0.85', floor: S.CONC });
    for (const x of [-22, 2]) { K.box(x - 5, fl, 30, x + 5, 24, 36, 'wall', 0, 'bt'); K.box(x - 6, 24, 29, x + 6, 26, 37, S.CONC, 0, 'b'); }
    K.box(-34, 26, 15, 14, 29, 44, 'trim', 0); K.box(-33.5, 25.6, 15, 13.5, 26, 43.5, S.CEIL, 0, 't');
    S.door(K, F.f, -10, fl, 11, 21, '#4a3424', { side: true });
    S.steps(K, -10, 18, 36, fl, S.CONC);
    S.chim(K, -10, -18, 16, 8, ez + 8, ez + 18, 'wall:0.85');
  },
  low: K => { const S = STL_BI; S.lowBox(K, 36, 30, -10, -15, 56, 14, 'hip'); S.lowBox(K, 12, 20, 38, -16, 28, 6, 'hip'); K.box(-34, 0, 15, 14, 29, 44, 'wall:0.85', 0, 'b'); },
});

// Gable-front-and-wing (1880 to 1910): the plain two-storey farmhouse type of old Kirkwood and Webster: a side
// wing and a front wing ending in a gable toward the street, a canted bay window in the front wing, a porch in
// the corner between them on turned posts with brackets.
bldDesign('ir_gable_wing', {
  area: 'innerring', w: 96, d: 100, h: 82, weight: 1.1,
  palette: STL_BI.pal.frame,
  make: K => {
    const S = STL_BI, ez = 58, fl = 8;
    const F = S.body(K, 44, 26, 0, -24, 0, ez, 'wall', fl);
    S.corners(K, 44, 26, 0, -24, fl, ez - 1);
    S.gable(K, 0, -24, 44, 26, ez, 24, 'x', { e: 4, ov: 3 });
    const W = S.body(K, 17, 27, 25, 7, 0, ez, 'wall', fl);
    S.corners(K, 17, 27, 25, 7, fl, ez - 1);
    S.gable(K, 25, 7, 17, 27, ez, 17, 'z', { e: 3.5, ov: 3, ends: [1], endC: 'wall:0.85' });
    S.ledge(K, W.f, -18, 18, ez - 1, ez + 1.5, 2.2, 'trim');
    S.bay(K, W.f, 0, 26, 7, 0, 32, 12, 16);
    K.ring(K.grow([W.f.at(-13, 0), W.f.at(-13 + 4.9, 7), W.f.at(13 - 4.9, 7), W.f.at(13, 0)], 0.8), 0, fl, S.STONE, 0);
    S.wins(K, W.f, [-6, 6], 39, 9, 15, { hood: true }); S.win(K, W.f, 0, ez + 5, 6, 7, { bar: 0 });
    S.wins(K, W.r, [-16, 10], 12, 9, 17, { hood: true }); S.wins(K, W.r, [-16, 10], 39, 9, 15, { hood: true });
    // the side wing: the door and a window under the porch, two windows upstairs
    S.door(K, F.f, -20, fl, 10, 22, '#5a3424', { top: true }); S.win(K, F.f, -36, 12, 9, 17);
    S.wins(K, F.f, [-34, -12], 39, 9, 15, { hood: true });
    S.wins(K, F.l, [-10, 12], 12, 9, 17); S.wins(K, F.l, [-10, 12], 39, 9, 15); S.win(K, F.l, 0, ez + 6, 6, 8, { bar: 0 });
    S.wins(K, F.b, [-30, -8, 16, 34], 12, 9, 17); S.wins(K, F.b, [-30, -8, 16, 34], 39, 9, 15);
    // the porch in the corner: a shed roof on turned posts with brackets, a railing
    const top = 34, pz1 = 30;
    S.deck(K, -44, 8, 2, pz1, fl, top);
    S.roof(K, { cx: -18, cz: 16, L: 26, pr: [[16, top - 0.5], [-14, top + 5]], ov: 0.5, t: 1.4 });
    for (const x of [-41, -26, -14, 5]) { S.post(K, x, pz1 - 3, fl, top - 4, 'round'); for (const s of [-1, 1]) if (x + s * 4 > -44 && x + s * 4 < 8) K.strut([x + s * 4, top - 4, pz1 - 3], [x, top - 9, pz1 - 3], 0.5, 'trim'); }
    S.rail(K, -38, pz1 - 3, -29, pz1 - 3, fl); S.rail(K, -11, pz1 - 3, 2, pz1 - 3, fl); S.rail(K, -41, 5, -41, pz1 - 6, fl);
    S.steps(K, -20, 10, pz1, fl);
    S.chim(K, -30, -30, 7, 7, ez + 10, ez + 28);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 44, 26, 0, -24, 58, 24, 'x'); S.lowBox(K, 17, 27, 25, 7, 58, 17, 'z'); K.box(-44, 0, 2, 8, 34, 30, 'wall:0.8', 0, 'b'); },
});

// The old downtowns (Kirkwood's Argonne Drive, Webster's Big Bend and Gore, Maplewood's Sutton Boulevard): a
// two-storey brick shop building at the end of a block, a shopfront of glass over a low panel with the door in
// the middle, a sign band and a striped awning, three tall windows upstairs under stone hoods, a corbelled
// brick cornice and a parapet.
bldDesign('ir_shop_block', {
  area: 'innerring', role: 'corner', w: 70, d: 140, h: 66,
  palette: { wall: ['#8e4430', '#9c4a35', '#a65a3e', '#7d3b2d', '#b78a5c', '#8a5a44', '#c8a878'], trim: ['#2f4a35', '#6a2a2a', '#1f3a5a', '#3a3a38', '#7a5a2a'], roof: ['#4a4a4f'] },
  make: K => {
    const S = STL_BI, top = 60, r = K.rect(35, 70), F = S.body(K, 35, 70, 0, 0, 0, top + 6, 'wall', 0);
    K.band(r, top - 6, 3, 1.0, 'wall:0.85'); K.band(r, top - 3, 3, 2.2, 'wall:0.9');
    S.parapet(K, r, top + 2, top + 6);
    // the shopfront: piers at each side, a low panel, plate glass, a recessed door, transoms, the sign band
    const f = F.f;
    S.rect(K, f, -30, 30, 0, 5, 0.6, 'trim'); S.rect(K, f, -30, -6, 5, 25, 1.0, S.GLASS, 3); S.rect(K, f, 6, 30, 5, 25, 1.0, S.GLASS, 3);
    S.rect(K, f, -30, 30, 25, 26.5, 1.4, 'trim'); S.rect(K, f, -30, 30, 26.5, 31, 1.0, S.GLASS, 3);
    for (const u of [-18, 18]) S.rect(K, f, u - 0.8, u + 0.8, 5, 31, 1.6, 'trim');
    S.rect(K, f, -6, 6, 0, 25, 0.3, '#3a3634'); S.door(K, f, 0, 0, 9, 22, 'trim', { fr: 'trim' });
    S.rect(K, f, -31, 31, 32, 39, 0.8, 'trim'); S.rect(K, f, -22, 22, 33.5, 37.5, 1.3, '#e8e0cc');
    // the awning: a sloping cloth over the shopfront with a hanging valance
    const aw = (u0, u1) => { const A = f.at(u0, 0.5), B = f.at(u1, 0.5), C = f.at(u1, 10), D = f.at(u0, 10);
      S.quad(K, [A[0], 31.5, A[1]], [B[0], 31.5, B[1]], [C[0], 26, C[1]], [D[0], 26, D[1]], 'trim:1.15', [0, 1, 0.6]);
      S.quad(K, [A[0], 31.5, A[1]], [B[0], 31.5, B[1]], [C[0], 26, C[1]], [D[0], 26, D[1]], 'trim:0.6', [0, -1, -0.6]);
      S.rect(K, f, u0, u1, 22.5, 26, 10, 'trim:1.15'); };
    aw(-30, -7); aw(7, 30);
    S.wins(K, f, [-20, 0, 20], 38, 10, 17, { hood: S.CONC, sillC: S.CONC });
    // the side on the cross street: tall windows upstairs, a side door, a painted sign
    S.wins(K, F.r, [-50, -30, -10, 10, 30, 50], 38, 9, 17, { hood: S.CONC, sillC: S.CONC });
    S.wins(K, F.l, [-30, 10, 50], 38, 9, 17, { sillC: S.CONC });
    S.door(K, F.r, 40, 0, 10, 22, '#3a3634', { lite: false }); S.wins(K, F.r, [-40, 10], 12, 12, 13, { bar: 0, sill: false });
    S.rect(K, F.r, -32, 18, 26, 32, 0.6, 'wall:1.15');
    S.wins(K, F.b, [-18, 18], 38, 9, 17, { sillC: S.CONC }); S.door(K, F.b, 0, 0, 10, 22, '#3a3634', { lite: false });
    S.chim(K, -26, -52, 6, 6, top + 2, top + 12);
  },
  low: K => { K.ring(K.rect(35, 70), 0, 66, 'wall', 0); K.cap(K.rect(35, 70), 66, '#5c5a58'); K.box(-31, 22.5, 70, 31, 31.5, 80, 'trim', 0, 'b'); },
});

// The neighbourhood church (1890 to 1930): a stone or brick nave under a steep gable, buttresses between tall
// pointed windows down its sides, a big window over the arched doors, and a square bell tower at the front corner
// with a belfry and a tall spire.
bldDesign('ir_church', {
  area: 'innerring', role: 'big', w: 150, d: 148, h: 96, spacing: 3500,
  palette: { wall: ['#8d867a', '#a39a88', '#9c4a35', '#8e4430', '#b8a990', '#7d7466'], trim: ['#d8d0bc', '#c8c0b0', '#e8e0cc'], roof: ['#3c3c40', '#4a4a4f', '#55504b', '#4a5a5a'] },
  make: K => {
    const S = STL_BI, ez = 52, cx = 12, hw = 32, cz = -14, hd = 60;
    const F = S.body(K, hw, hd, cx, cz, 0, ez, 'wall', 0);
    K.band(K.rect(hw, hd, cx, cz), 0, 5, 1.0, 'wall:0.85'); K.band(K.rect(hw, hd, cx, cz), ez - 3, 3, 1.2, 'trim');
    S.gable(K, cx, cz, hw, hd, ez, 44, 'z', { e: 3, ov: 3, endC: 'wall' });
    // buttresses down each side, pointed windows between them
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const z = cz - hd + 6 + k * 21.6, x = cx + s * hw;
      K.box(Math.min(x, x + s * 5), 0, z - 2.5, Math.max(x, x + s * 5), 34, z + 2.5, 'wall:0.92', 0, 'b');
      K.loft(K.rect(2.5, 2.5, x + s * 2.5, z), 34, K.rect(0.2, 2.5, x + s * 0.3, z), 42, 'wall:0.92');
      if (k < 5) S.win(K, s > 0 ? F.r : F.l, s * (z + 10.8 - cz) * (s > 0 ? -1 : 1), 14, 8, 22, { arch: true, bar: 0, fr: 'trim' });
    }
    // the front: double doors under an arch, the great window over them, a cross on the gable
    S.win(K, F.f, 0, 30, 18, 22, { arch: true, bar: 2, fr: 'trim' });
    S.rect(K, F.f, -12, 12, 0, 26, 0.4, 'trim'); S.win(K, F.f, 0, 0, 16, 18, { arch: true, bar: 0, sill: false, fr: 'trim' }); S.rect(K, F.f, -7.6, 7.6, 0, 18, 1.6, '#4a2e20');
    S.steps(K, cx, 30, cz + hd, 4, S.CONC);
    K.box(cx - 1, ez + 44, cz + hd - 1, cx + 1, ez + 58, cz + hd + 1, 'trim'); K.box(cx - 5, ez + 51, cz + hd - 1, cx + 5, ez + 53, cz + hd + 1, 'trim');
    // the bell tower: buttressed corners, a belfry with louvred openings, pinnacles, a tall spire
    const tx = -46, tz = 32, tr = K.rect(16, 16, tx, tz), T = S.faces(16, 16, tx, tz);
    K.ring(tr, 0, 112, 'wall', 0); K.band(tr, 0, 5, 1.0, 'wall:0.85'); K.band(tr, 70, 3, 1.2, 'trim'); K.band(tr, 108, 4, 1.6, 'trim');
    for (const g of [T.f, T.l, T.r, T.b]) { S.win(K, g, 0, 78, 12, 18, { arch: true, bar: 0, fr: 'trim', sill: false }); for (const y of [81, 85, 89, 93]) S.rect(K, g, -6, 6, y, y + 1.4, 1.6, '#5a5450'); S.win(K, g, 0, 36, 6, 18, { arch: true, bar: 0, fr: 'trim' }); }
    S.door(K, T.f, 0, 0, 12, 24, '#4a2e20', { lite: false });
    K.pyramid(K.ngon(16.5, 8, tx, tz, Math.PI / 8), 112, 74, 'roof'); K.cap(K.ngon(16.5, 8, tx, tz, Math.PI / 8), 112, 'roof:0.5', false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cone(tx + sx * 14, 112, tz + sz * 14, 2.6, 14, 'trim', 4);
    K.box(tx - 0.8, 186, tz - 0.8, tx + 0.8, 198, tz + 0.8, '#d8c890'); K.box(tx - 4, 192, tz - 0.8, tx + 4, 194, tz + 0.8, '#d8c890');
    // the vestry at the back
    const V = S.body(K, 18, 12, 50, -60, 0, 28, 'wall', 0); S.gable(K, 50, -60, 18, 12, 28, 10, 'x', { e: 2, ov: 2 });
    S.wins(K, V.f, [-8, 8], 8, 7, 12, { arch: true, bar: 0 }); S.door(K, V.r, 0, 0, 9, 20, '#4a2e20', { lite: false });
  },
  low: K => { const S = STL_BI; S.lowBox(K, 32, 60, 12, -14, 52, 44, 'z'); K.ring(K.rect(16, 16, -46, 32), 0, 112, 'wall', 0); K.pyramid(K.rect(17, 17, -46, 32), 112, 74, 'roof'); },
});

// Garden apartments (1925 to 1940): the U-shaped three-storey brick courtyard buildings of Parkview Gardens and
// the Delmar Loop edge, wrapped round a lawn open to the street, with stone-framed entrances in the court, a
// stone base, cornice and coping on a flat roof behind a parapet.
bldDesign('ir_garden_court', {
  area: 'innerring', role: 'big', w: 250, d: 148, h: 96,
  palette: { wall: ['#8e4430', '#9c4a35', '#a65a3e', '#b78a5c', '#7d3b2d', '#a07050', '#c8a878'], trim: ['#e8e0cc', '#d8d0bc'], roof: ['#4a4a4f'] },
  make: K => {
    const S = STL_BI, top = 92;
    const wings = [[0, -52, 125, 22], [-103, 15, 22, 45], [103, 15, 22, 45]];
    for (const [cx, cz, hw, hd] of wings) {
      const r = K.rect(hw, hd, cx, cz); K.ring(r, 0, top, 'wall', FACADE.house, 94);
      K.band(r, 0, 5, 0.9, S.STONE); K.band(r, 82, 3, 1.6, 'trim');
      S.parapet(K, r, 88, top);
    }
    // the courtyard: a walk up the middle, a lawn edged with clipped hedges, entrances in stone frames
    K.box(-7, 0, -30, 7, 0.5, 74, S.CONC, 0, 'b');
    for (const s of [-1, 1]) K.box(s * 12 - 3, 0, -24, s * 12 + 3, 5, 56, '#3e5a34', 0, 'b');
    const ent = (f) => { S.rect(K, f, -11, 11, 0, 34, 0.5, S.CONC); S.door(K, f, 0, 4, 12, 22, '#4a2e20', { top: true, fr: '#d8d0bc' }); for (const y of [40, 70]) S.win(K, f, 0, y, 8, 14, { bar: 2, sillC: S.CONC }); K.box(-13, 32, 0, 13, 35, 6, S.CONC, 0); };
    const fb = S.face([-81, -30], [81, -30]); ent(fb);
    const fl = S.face([-81, -30], [-81, 60]), fr = S.face([81, 60], [81, -30]);
    for (const f of [fl, fr]) ent(f);
    // the street ends of the side wings: entrances there too, with stone balconies
    for (const s of [-1, 1]) { const f = S.face([s * 103 - 22, 60], [s * 103 + 22, 60]); ent(f); }
    K.box(-81, 0, -30, 81, 0.3, 60, '#4a6a3a', 0, 'b');
  },
  low: K => {
    for (const [cx, cz, hw, hd] of [[0, -52, 125, 22], [-103, 15, 22, 45], [103, 15, 22, 45]]) { const r = K.rect(hw, hd, cx, cz); K.ring(r, 0, 94, 'wall', FACADE.house); K.cap(r, 94, '#5c5a58'); }
  },
});

// Detached garages at the end of the driveway: a single frame garage with a gable to the drive; a double brick
// garage under a hipped roof; an old two-storey carriage house with a hayloft door.
bldDesign('ir_garage', {
  area: 'innerring', role: 'garage', w: 34, d: 54, h: 34,
  make: K => {
    const S = STL_BI, F = S.body(K, 16, 26, 0, 0, 0, 24, 'wall', 0);
    S.corners(K, 16, 26, 0, 0, 0, 23); S.gable(K, 0, 0, 16, 26, 24, 10, 'z', { e: 2.5, ov: 2.5 });
    S.rect(K, F.f, -12, 12, 0, 19, 0.5, 'trim'); for (const y of [4.5, 9, 13.5]) S.rect(K, F.f, -11.5, 11.5, y, y + 0.8, 1.0, 'trim:0.8');
    S.win(K, F.r, 0, 9, 8, 8, { bar: 2 }); S.door(K, F.l, 12, 0, 8, 19, '#5a3424');
  },
  low: K => STL_BI.lowBox(K, 16, 26, 0, 0, 24, 10, 'z'),
});
bldDesign('ir_garage_double', {
  area: 'innerring', role: 'garage', w: 60, d: 56, h: 36,
  palette: STL_BI.pal.brick,
  make: K => {
    const S = STL_BI, F = S.body(K, 29, 27, 0, 0, 0, 24, 'wall', 0);
    S.hip(K, 0, 0, 29, 27, 24, 12, { e: 3, t: 1.6 });
    for (const u of [-14, 14]) { S.rect(K, F.f, u - 11, u + 11, 0, 19, 0.5, 'trim'); for (const y of [4.5, 9, 13.5]) S.rect(K, F.f, u - 10.5, u + 10.5, y, y + 0.8, 1.0, 'trim:0.8'); S.rect(K, F.f, u - 11.5, u + 11.5, 19, 21, 0.5, S.CONC); }
    S.win(K, F.r, 0, 9, 10, 8, { bar: 2, sillC: S.CONC }); S.door(K, F.l, 14, 0, 8, 19, '#3a3a38');
  },
  low: K => STL_BI.lowBox(K, 29, 27, 0, 0, 24, 12, 'hip'),
});
bldDesign('ir_carriage_house', {
  area: 'innerring', role: 'garage', w: 40, d: 58, h: 48,
  palette: STL_BI.pal.frame,
  make: K => {
    const S = STL_BI, F = S.body(K, 19, 28, 0, 0, 0, 32, 'wall', 0);
    S.corners(K, 19, 28, 0, 0, 0, 31); S.gable(K, 0, 0, 19, 28, 32, 16, 'z', { e: 3, ov: 3 });
    S.rect(K, F.f, -12, 12, 0, 20, 0.5, 'trim'); S.bar(K, F.f, -12, 0.8, 12, 19.2, 0.8, 'trim:0.8', 1.0); S.bar(K, F.f, -12, 19.2, 12, 0.8, 0.8, 'trim:0.8', 1.2);
    S.rect(K, F.f, -6, 6, 25, 38, 0.5, 'trim'); S.rect(K, F.f, -5, 5, 26, 37, 1.0, '#5a3424');
    K.box(-1, 38, 28, 1, 40, 36, '#3a3836');
    S.wins(K, F.r, [-12, 12], 9, 7, 10, { bar: 2 }); S.win(K, F.l, 0, 9, 7, 10, { bar: 2 });
  },
  low: K => STL_BI.lowBox(K, 19, 28, 0, 0, 32, 16, 'z'),
});

// ======================================================================================================
// North county
// ======================================================================================================

// Brick ranch (1950 to 1965): the commonest house of Florissant, Berkeley and Hazelwood. One long storey of
// red-orange or tan brick under a low hipped roof, a picture window over a brick planter, high small bedroom
// windows with shutters, a concrete stoop with an iron railing, a television antenna on the roof.
bldDesign('nco_brick_ranch', {
  area: 'northcounty', w: 108, d: 72, h: 38, weight: 3,
  palette: STL_BI.pal.ncBrick,
  make: K => {
    const S = STL_BI, ez = 23, fl = 3, WH = '#f4f0e6';
    const F = S.body(K, 52, 31, 0, -5, 0, ez, 'wall', 0);
    S.hip(K, 0, -5, 52, 31, ez, 14, { e: 6, fascia: WH });
    // the picture window: a big pane between two narrow ones, over a brick planter
    S.win(K, F.f, -14, 8, 30, 13, { bar: 0, sillC: S.CONC, fr: WH });
    for (const u of [-23, -5]) S.rect(K, F.f, u - 0.8, u + 0.8, 8, 21, 1.6, WH);
    K.box(-31, 0, 26, 3, 4.5, 31, 'wall:0.9', 0, 'b'); K.box(-31, 4.5, 26, 3, 5.2, 31, S.CONC, 0, 'b'); K.box(-30, 5.2, 27, 2, 7, 30, '#4a6a3a', 0, 'b');
    // the door, the stoop and its iron railing
    S.door(K, F.f, 12, fl, 10, 20, 'trim', { fr: WH });
    K.box(4, 0, 26, 20, fl, 34, S.CONC, 0, 'b'); S.steps(K, 12, 12, 34, fl, S.CONC);
    for (const x of [4.6, 19.4]) { K.box(x - 0.4, fl + 12, 26.5, x + 0.4, fl + 13, 33.4, '#2a2a2c'); K.box(x - 0.5, fl, 32.9, x + 0.5, fl + 12, 33.9, '#2a2a2c', 0, 'tb'); }
    // the high bedroom windows with shutters; plain windows round the sides and back
    const sh = { bar: 0, sh: 'trim', fr: WH };
    S.win(K, F.f, -42, 12, 14, 9, sh); S.win(K, F.f, 34, 12, 12, 9, sh);
    S.wins(K, F.l, [-14, 12], 10, 12, 11, { bar: 0, fr: WH }); S.wins(K, F.r, [-10, 14], 12, 10, 9, { bar: 0, fr: WH });
    S.wins(K, F.b, [-36, -6, 26], 12, 12, 9, { bar: 0, fr: WH }); S.door(K, F.b, 10, fl, 9, 20, WH);
    // the air conditioner out back, the chimney, the antenna
    K.box(36, 0, -42, 46, 8, -37, '#9a9c98', 0, 'b');
    S.chim(K, -18, -12, 8, 6, ez + 4, ez + 18); S.antenna(K, 20, -10, ez + 11);
  },
  low: K => STL_BI.lowBox(K, 52, 31, 0, -5, 23, 14, 'hip'),
});

// Frame ranch with a front gable (1950 to 1965): one storey in painted aluminium siding under a low side gable,
// a small front-facing gable over a bedroom wing, shutters at every window, a little gabled hood over the stoop
// on iron posts, louvred vents in the gables.
bldDesign('nco_frame_ranch', {
  area: 'northcounty', w: 104, d: 68, h: 38, weight: 2,
  palette: STL_BI.pal.ncFrame,
  make: K => {
    const S = STL_BI, ez = 23, fl = 3, WH = '#f4f0e6';
    const F = S.body(K, 50, 27, 0, -7, 0, ez, 'wall', 0);
    S.corners(K, 50, 27, 0, -7, 0, ez - 1, WH);
    S.gable(K, 0, -7, 50, 27, ez, 15, 'x', { e: 5, ov: 4, fascia: WH });
    for (const f of [F.l, F.r]) { S.rect(K, f, -5, 5, ez + 3, ez + 9, 0.6, WH); for (const y of [ez + 4, ez + 6, ez + 8]) S.rect(K, f, -4, 4, y, y + 0.7, 1.1, '#9a9890'); S.wins(K, f, [-12, 10], 10, 10, 11, { bar: 0, fr: WH }); }
    // the front gable over the bedroom wing
    const W = S.body(K, 14, 20, -34, 10, 0, ez, 'wall', 0);
    S.corners(K, 14, 20, -34, 10, 0, ez - 1, WH);
    S.gable(K, -34, 10, 14, 20, ez, 9, 'z', { e: 3, ov: 3, ends: [1], endC: 'wall:0.9', fascia: WH });
    S.win(K, W.f, 0, 9, 14, 11, { bar: 2, sh: 'trim', fr: WH });
    // the door under its hood, a picture window, a smaller window, all with shutters
    S.door(K, F.f, -6, fl, 10, 20, 'trim', { fr: WH });
    K.box(-14, 0, 20, 2, fl, 30, S.CONC, 0, 'b'); S.steps(K, -6, 12, 30, fl, S.CONC);
    S.gable(K, -6, 25, 8, 5, 24, 5, 'z', { e: 1, ov: 1, ends: [1], endC: WH, fascia: WH });
    for (const x of [-13, 1]) S.post(K, x, 29, fl, 23, 'iron');
    S.win(K, F.f, 18, 8, 22, 13, { bar: 0, sh: 'trim', fr: WH }); S.win(K, F.f, 40, 10, 10, 11, { bar: 0, sh: 'trim', fr: WH });
    S.wins(K, F.b, [-32, -6, 24], 12, 12, 9, { bar: 0, fr: WH });
    S.chim(K, 30, -14, 7, 6, ez + 4, ez + 18, '#8c5a40'); S.antenna(K, -20, -12, ez + 9);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 50, 27, 0, -7, 23, 15, 'x'); S.lowBox(K, 14, 20, -34, 10, 23, 9, 'z'); },
});

// Ranch with an attached garage (1955 to 1970): Hazelwood and north Florissant. A hipped brick house and a
// one-car garage with its own front-facing gable in siding, a wide panelled garage door, a lamp post by the drive.
bldDesign('nco_ranch_garage', {
  area: 'northcounty', w: 142, d: 72, h: 38, weight: 1.6,
  palette: { wall: ['#9a4a33', '#a65a3e', '#b78a5c', '#8c5a40', '#c49a70', '#93503c'], trim: ['#f2efe6', '#bcc7a8', '#e6d9a3', '#b8c8d4', '#d8d0c0', '#c9c2b0'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550', '#7a6f66'] },
  make: K => {
    const S = STL_BI, ez = 23, fl = 3, WH = '#f4f0e6';
    const F = S.body(K, 47, 31, -23, -5, 0, ez, 'wall', 0);
    S.hip(K, -23, -5, 47, 31, ez, 14, { e: 5, fascia: WH });
    // the garage, its door with a row of little windows
    const G = S.body(K, 23, 32, 47, -2, 0, 21, 'wall', 0);
    S.gable(K, 47, -2, 23, 32, 21, 11, 'z', { e: 3, ov: 3, endC: 'trim', fascia: WH });
    S.rect(K, G.f, -16, 16, 0, 18, 0.5, WH);
    for (let k = 1; k < 4; k++) S.rect(K, G.f, -15.5, 15.5, k * 4.5, k * 4.5 + 0.7, 1.0, '#d8d4c8');
    for (const u of [-8, 0, 8]) S.rect(K, G.f, u - 2.5, u + 2.5, 14.6, 16.6, 1.2, S.GLASS, 3);
    S.wins(K, G.r, [-12, 14], 11, 8, 7, { bar: 0, fr: WH }); S.door(K, G.r, 0, 0, 9, 19, WH, { lite: false });
    // the house: a picture window, the door on its stoop, a bedroom window with shutters
    S.win(K, F.f, -10, 8, 26, 13, { bar: 0, sillC: S.CONC, fr: WH }); for (const u of [-17, -3]) S.rect(K, F.f, u - 0.7, u + 0.7, 8, 21, 1.6, WH);
    S.door(K, F.f, 14, fl, 10, 20, 'trim', { fr: WH }); K.box(6, 0, 26, 22, fl, 33, S.CONC, 0, 'b'); S.steps(K, 14, 12, 33, fl, S.CONC);
    S.win(K, F.f, -36, 12, 14, 9, { bar: 0, sh: 'trim', fr: WH });
    S.wins(K, F.l, [-14, 12], 10, 12, 11, { bar: 0, fr: WH }); S.wins(K, F.b, [-30, -2, 26], 12, 12, 9, { bar: 0, fr: WH });
    // the lamp post by the drive
    K.cyl(30, 0, 40, 0.8, 16, '#2a2a2c', 6); K.box(28, 16, 38, 32, 21, 42, '#f0e8c0', 2);
    S.chim(K, -30, -10, 8, 6, ez + 4, ez + 18);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 47, 31, -23, -5, 23, 14, 'hip'); S.lowBox(K, 23, 32, 47, -2, 21, 11, 'z', 'trim'); },
});

// Split-level (1958 to 1970): two storeys on one side, the lower one of brick with the garage, the upper one in
// siding standing out a little over it under a front gable, and half a storey up beside it the living floor
// under a side gable, reached by a short flight of steps.
bldDesign('nco_split_level', {
  area: 'northcounty', w: 120, d: 78, h: 62, weight: 1.1,
  palette: { wall: ['#9a4a33', '#a65a3e', '#b78a5c', '#8c5a40', '#c49a70', '#93503c'], trim: ['#f2efe6', '#bcc7a8', '#e6d9a3', '#b8c8d4', '#d8d0c0', '#c9c2b0'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550'] },
  make: K => {
    const S = STL_BI, WH = '#f4f0e6';
    // the two-storey side: brick below with the garage door, siding above standing out 1.5 over it
    const T = S.body(K, 27, 31, -33, -7, 0, 21, 'wall', 0);
    const Tu = S.body(K, 27.5, 32.5, -33, -5.5, 21, 47, 'trim', 0);
    K.cap(K.rect(27.5, 32.5, -33, -5.5), 21, 'trim:0.6', false);
    S.gable(K, -33, -5.5, 27.5, 32.5, 47, 15, 'z', { e: 3, ov: 3, endC: 'trim', fascia: WH });
    S.rect(K, T.f, -13, 13, 0, 17, 0.5, WH); for (let k = 1; k < 4; k++) S.rect(K, T.f, -12.5, 12.5, k * 4.2, k * 4.2 + 0.7, 1.0, '#d8d4c8');
    S.wins(K, Tu.f, [-13, 13], 29, 12, 12, { bar: 0, sh: 'wall:0.7', fr: WH, sill: false });
    S.win(K, Tu.f, 0, 51, 6, 6, { bar: 0, fr: WH });
    S.wins(K, Tu.l, [-14, 12], 29, 11, 11, { bar: 0, fr: WH, sill: false }); S.win(K, T.l, 10, 6, 10, 8, { bar: 0, fr: WH });
    S.wins(K, Tu.b, [-10, 12], 29, 11, 11, { bar: 0, fr: WH, sill: false });
    // the living floor, half a storey up, under a side gable
    const fl = 11, ez = 37, L = S.body(K, 33, 28, 27, -8, 0, ez, 'wall', 0);
    S.gable(K, 27, -8, 33, 28, ez, 13, 'x', { e: 4, ov: 3, ends: [1], fascia: WH });
    S.win(K, L.f, 10, fl + 6, 28, 14, { bar: 0, sillC: S.CONC, fr: WH }); for (const u of [3, 17]) S.rect(K, L.f, u - 0.7, u + 0.7, fl + 6, fl + 20, 1.6, WH);
    S.door(K, L.f, -18, fl, 10, 20, 'trim', { fr: WH });
    K.box(1, 0, 20, 17, fl, 28, S.CONC, 0, 'b'); S.steps(K, 9, 12, 28, fl, S.CONC);
    for (const x of [1.4, 16.6]) { K.box(x - 0.4, fl + 12, 20.5, x + 0.4, fl + 13, 27.5, '#2a2a2c'); K.box(x - 0.5, fl, 27, x + 0.5, fl + 12, 28, '#2a2a2c', 0, 'tb'); }
    S.wins(K, L.r, [-12, 12], fl + 6, 12, 12, { bar: 0, fr: WH }); S.wins(K, L.b, [-16, 14], fl + 6, 12, 10, { bar: 0, fr: WH });
    S.antenna(K, -36, -10, 58);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 27.5, 32.5, -33, -5.5, 47, 15, 'z', 'trim'); K.ring(K.rect(27, 31, -33, -7), 0, 21, 'wall', 0); S.lowBox(K, 33, 28, 27, -8, 37, 13, 'x'); },
});

// Cape Cod (1940 to 1955): a storey and a half under a steep side gable with two gabled dormers, a centred door
// with a small pediment, shutters, a chimney on one end. Overland, St. Ann, Ferguson.
bldDesign('nco_cape', {
  area: 'northcounty', w: 80, d: 68, h: 54, weight: 1.6,
  palette: { wall: ['#f2efe6', '#e8dcc4', '#bcc7a8', '#e6d9a3', '#b8c8d4', '#9a4a33', '#b78a5c', '#d8d0c0'], trim: ['#2f4a35', '#34506a', '#6a2a2a', '#26292b', '#3a5a40'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550'] },
  make: K => {
    const S = STL_BI, ez = 24, fl = 4, WH = '#f4f0e6', rh = 30, D = 27, cz = -7;
    const F = S.body(K, 36, D, 0, cz, 0, ez, 'wall', 0);
    S.corners(K, 36, D, 0, cz, 0, ez - 1, WH);
    S.gable(K, 0, cz, 36, D, ez, rh, 'x', { e: 3, ov: 3, fascia: WH });
    // the two dormers on the front slope
    for (const x of [-16, 16]) {
      const vf = 19, yb = ez + (D - vf) * rh / D - 1.5;
      K.ring(K.rect(7, 9, x, cz + 10), yb, ez + 21, 'wall', 0);
      S.gable(K, x, cz + 10, 7, 9, ez + 21, 6, 'z', { e: 1.5, ov: 1.5, ends: [1], fascia: WH });
      S.win(K, S.face([x - 7, cz + vf], [x + 7, cz + vf]), 0, yb + 4, 7, 10, { bar: 2, fr: WH, sill: false });
    }
    // the front: two windows with shutters, the door under a little pediment on its stoop
    S.wins(K, F.f, [-22, 22], 8, 11, 13, { bar: 2, sh: 'trim', fr: WH });
    S.door(K, F.f, 0, fl, 10, 20, 'trim', { fr: WH });
    K.box(-7, 25, cz + D, 7, 26.5, cz + D + 3, WH); K.pediment(0, cz + D + 3, 7.5, 26.5, 4, 3, WH);
    K.box(-9, 0, cz + D, 9, fl, cz + D + 7, S.CONC, 0, 'b'); S.steps(K, 0, 12, cz + D + 7, fl, S.CONC);
    for (const f of [F.l, F.r]) { S.wins(K, f, [-10, 10], 32, 8, 11, { bar: 2, fr: WH }); S.win(K, f, 10, 8, 10, 12, { bar: 2, fr: WH }); }
    S.wins(K, F.b, [-20, 0, 20], 9, 10, 10, { bar: 0, fr: WH });
    K.box(36, 0, cz - 5, 42, ez + rh + 5, cz + 5, S.CHIM, 0, 'bt'); S.chim(K, 39, cz, 6, 10, ez + rh + 5, ez + rh + 6);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 36, 27, 0, -7, 24, 30, 'x'); for (const x of [-16, 16]) K.box(x - 7, 33, 0, x + 7, 47, 12, 'wall', 0, 'b'); },
});

// Small brick bungalow (1925 to 1945): Overland and St. Ann. One storey of brick under a front gable, a porch
// across the front under a shed roof on thin wrought iron posts (the wooden ones long since replaced), striped
// metal awnings over the side windows.
bldDesign('nco_bungalow', {
  area: 'northcounty', w: 74, d: 104, h: 52, weight: 1.2,
  palette: { wall: ['#9a4a33', '#a65a3e', '#8c5a40', '#93503c', '#b06b4c', '#7d3b2d'], trim: ['#2f6a4a', '#34506a', '#8a2a2a', '#5a6a3a', '#2f4a6a'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550'] },
  make: K => {
    const S = STL_BI, ez = 27, fl = 6, WH = '#f4f0e6';
    const F = S.body(K, 33, 38, 0, -14, 0, ez, 'wall', 0);
    K.band(K.rect(33, 38, 0, -14), 0, fl, 0.8, 'wall:0.85');
    S.gable(K, 0, -14, 33, 38, ez, 22, 'z', { e: 4, ov: 4, endC: '#e8e0cc', fascia: WH });
    S.win(K, F.f, 0, ez + 6, 12, 7, { bar: 2, fr: WH, sill: false });
    // the porch: a concrete floor, a shed roof on iron posts, an iron railing
    const pz1 = 48, top = 28;
    S.deck(K, -33, 33, 24, pz1, fl, 0, { skirt: 'wall:0.85', floor: S.CONC });
    S.roof(K, { cz: 36, L: 33, pr: [[13, top - 1], [-12, top + 3]], ov: 0.5, t: 1.4, fascia: WH });
    for (const x of [-30, -8, 8, 30]) S.post(K, x, pz1 - 2, fl, top - 1, 'iron');
    for (const [a, b] of [[-30, -8], [8, 30]]) { K.box(a, fl + 11, pz1 - 2.4, b, fl + 12, pz1 - 1.6, '#2a2a2c'); for (let x = a + 3; x < b - 1; x += 3) K.box(x - 0.25, fl, pz1 - 2.25, x + 0.25, fl + 11, pz1 - 1.75, '#2a2a2c', 0, 'tb'); }
    S.steps(K, 0, 14, pz1, fl, S.CONC);
    S.door(K, F.f, -14, fl, 10, 20, WH); S.win(K, F.f, 14, 10, 18, 13, { bar: 2, fr: WH });
    // the side windows with striped awnings
    for (const [f, us] of [[F.l, [-20, 6]], [F.r, [-26, 0, 22]]]) for (const u of us) { S.win(K, f, u, 10, 10, 12, { bar: 2, fr: WH }); S.awning(K, f, u, 15, 26, 8, 'trim'); }
    S.wins(K, F.b, [-14, 14], 10, 10, 11, { bar: 2, fr: WH });
    S.chim(K, 28, -30, 6, 7, ez + 4, ez + 22); S.antenna(K, -6, -40, ez + 12);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 33, 38, 0, -14, 27, 22, 'z'); K.box(-33, 0, 24, 33, 30, 48, 'wall:0.8', 0, 'b'); },
});

// Duplex (1955 to 1965): a long one-storey brick building for two families under one low hipped roof, two doors
// side by side on a shared stoop, a picture window for each home, two chimneys.
bldDesign('nco_duplex', {
  area: 'northcounty', w: 132, d: 72, h: 38, weight: 0.8,
  palette: STL_BI.pal.ncBrick,
  make: K => {
    const S = STL_BI, ez = 23, fl = 3, WH = '#f4f0e6';
    const F = S.body(K, 64, 30, 0, -6, 0, ez, 'wall', 0);
    S.hip(K, 0, -6, 64, 30, ez, 14, { e: 5, fascia: WH });
    for (const s of [-1, 1]) {
      S.door(K, F.f, s * 8, fl, 10, 20, 'trim', { fr: WH });
      S.win(K, F.f, s * 32, 8, 26, 13, { bar: 0, sillC: S.CONC, fr: WH }); for (const u of [-6, 6]) S.rect(K, F.f, s * 32 + u - 0.7, s * 32 + u + 0.7, 8, 21, 1.6, WH);
      S.win(K, F.f, s * 55, 12, 10, 9, { bar: 0, sh: 'trim', fr: WH });
      S.chim(K, s * 30, -14, 7, 6, ez + 4, ez + 17);
      S.wins(K, F.b, [s * 50, s * 20], 12, 12, 9, { bar: 0, fr: WH }); S.door(K, F.b, s * 34, fl, 9, 20, WH);
    }
    K.box(-16, 0, 24, 16, fl, 32, S.CONC, 0, 'b'); S.steps(K, 0, 24, 32, fl, S.CONC);
    K.box(-0.5, fl, 31, 0.5, fl + 13, 32, '#2a2a2c', 0, 'tb'); K.box(-0.4, fl + 12, 24.5, 0.4, fl + 13, 31.5, '#2a2a2c');
    for (const f of [F.l, F.r]) S.wins(K, f, [-12, 12], 12, 11, 9, { bar: 0, fr: WH });
    S.antenna(K, 40, -8, ez + 9);
  },
  low: K => STL_BI.lowBox(K, 64, 30, 0, -6, 23, 14, 'hip'),
});

// Old Ferguson (1890 to 1915): the frame houses round the old railroad town: two and a half storeys under a steep
// front gable with a king-post truss in its peak, a porch across the front on turned posts, a canted bay window
// on the side, tall narrow windows with hoods.
bldDesign('nco_victorian', {
  area: 'northcounty', w: 78, d: 104, h: 90, weight: 0.4,
  palette: { wall: ['#7d8c96', '#9aa58a', '#e6d9a3', '#f2efe6', '#b9a27e', '#6f8190', '#c9d3d8', '#a8b4a0'], trim: ['#f4f0e6', '#efe8da', '#3a4a3a', '#5a2a2a'], roof: ['#4a4a4f', '#3c3c40', '#55504b'] },
  make: K => {
    const S = STL_BI, ez = 58, fl = 9;
    const F = S.body(K, 33, 38, 0, -14, 0, ez, 'wall', fl);
    S.corners(K, 33, 38, 0, -14, fl, ez - 1);
    K.band(K.rect(33, 38, 0, -14), 35, 2.2, 1.0, 'trim');
    S.gable(K, 0, -14, 33, 38, ez, 32, 'z', { e: 3, ov: 4, endC: 'wall:0.85' });
    // the gable: a ledge of trim across its foot, a king-post truss in its peak, the attic window
    S.ledge(K, F.f, -34, 34, ez - 1, ez + 1.5, 2.4, 'trim');
    S.bar(K, F.f, 0, ez + 16, 0, ez + 30, 0.9, 'trim', 1.2); S.bar(K, F.f, -14, ez + 18, 0, ez + 27, 0.8, 'trim', 1.2); S.bar(K, F.f, 14, ez + 18, 0, ez + 27, 0.8, 'trim', 1.2);
    S.bar(K, F.f, -19, ez + 14, 19, ez + 14, 0.9, 'trim', 1.2);
    S.win(K, F.f, 0, ez + 3, 9, 8, { bar: 0 });
    S.wins(K, F.f, [-14, 14], 38, 9, 16, { hood: true });
    S.door(K, F.f, -14, fl, 10, 22, '#5a3424', { top: true }); S.win(K, F.f, 14, 13, 10, 19, { hood: true });
    // the bay window on the right side
    S.bay(K, F.r, 4, 24, 7, 0, 34, 13, 17);
    K.ring(K.grow([F.r.at(-8, 0), F.r.at(-8 + 4.9, 7), F.r.at(16 - 4.9, 7), F.r.at(16, 0)], 0.8), 0, fl, S.STONE, 0);
    S.wins(K, F.r, [-24, 26], 13, 9, 19); S.wins(K, F.r, [-24, 4, 26], 38, 9, 16);
    S.wins(K, F.l, [-24, 0, 24], 13, 9, 19); S.wins(K, F.l, [-24, 0, 24], 38, 9, 16);
    S.wins(K, F.b, [-14, 14], 13, 9, 19); S.wins(K, F.b, [-14, 14], 38, 9, 16);
    // the porch across the front on turned posts
    const pz1 = 48, top = 34;
    S.deck(K, -33, 33, 24, pz1, fl, top);
    for (const x of [-30, -6, 6, 30]) S.post(K, x, pz1 - 3, fl, top - 4, 'round');
    S.rail(K, -27, pz1 - 3, -9, pz1 - 3, fl); S.rail(K, 9, pz1 - 3, 27, pz1 - 3, fl);
    for (const x of [-30, 30]) S.rail(K, x, 26, x, pz1 - 6, fl);
    S.hip(K, 0, 35.5, 34, 12.5, top, 6, { e: 1.5, t: 1.6 });
    S.steps(K, 0, 10, pz1, fl);
    S.chim(K, 26, -40, 7, 7, ez + 10, ez + 30);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 33, 38, 0, -14, 58, 32, 'z'); K.box(-33, 0, 24, 33, 36, 48, 'wall:0.8', 0, 'b'); },
});

// Old Florissant's French colonial houses (1790 to 1850, rue St. Francois and rue St. Denis): a storey and a
// half of whitewashed brick or stucco under a steep side roof whose front slope kicks out over a gallery
// porch across the whole front on slender posts, two small dormers, board shutters, a chimney at each end.
bldDesign('nco_french_colonial', {
  area: 'northcounty', w: 96, d: 84, h: 62, weight: 0.3,
  palette: { wall: ['#f2efe6', '#e8dcc4', '#efe6d4', '#9c4a35', '#8e4430', '#d9cdb4'], trim: ['#3a4a3a', '#5a3a2a', '#2f3a4a', '#6a2a2a'], roof: ['#3c3c40', '#4a4a4f', '#5a4a3a', '#55504b'] },
  make: K => {
    const S = STL_BI, ez = 30, fl = 6, D = 26, cz = -10, WH = '#efe8da';
    const F = S.body(K, 40, D, 0, cz, 0, ez, 'wall', 0);
    // the roof: steep over the house, kicking out gently over the gallery
    S.roof(K, { cz, L: 40, D, y0: ez, ov: 3, pr: [[52, 23], [D, 34], [0, 62], [-D, 34], [-D - 5, 29.5]], fascia: WH });
    for (const x of [-18, 18]) {
      const vf = 20, yb = 34 + (D - vf) * 28 / D - 1.5;
      K.ring(K.rect(6, 8, x, cz + 12), yb, yb + 11, 'wall', 0);
      S.gable(K, x, cz + 12, 6, 8, yb + 11, 6, 'z', { e: 1.5, ov: 1.5, ends: [1], fascia: WH });
      S.win(K, S.face([x - 6, cz + vf], [x + 6, cz + vf]), 0, yb + 2.5, 6, 7.5, { bar: 2, fr: WH, sill: false });
    }
    // the gallery: a wooden floor, slender posts, a simple railing
    const pz0 = cz + D, pz1 = 40, top = 25;
    S.deck(K, -40, 40, pz0, pz1, fl, top, { skirt: 'wall:0.8' });
    for (let k = 0; k < 6; k++) { const x = -37 + k * 14.8; S.post(K, x, pz1 - 3, fl, top - 4, 'sq', WH); if (k < 5 && k !== 2) S.rail(K, x + 3, pz1 - 3, x + 11.8, pz1 - 3, fl, false, WH); }
    S.steps(K, 0, 12, pz1, fl);
    // tall windows with board shutters, the door in the middle
    S.door(K, F.f, 0, fl, 10, 22, 'trim', { fr: WH, top: true });
    S.wins(K, F.f, [-28, -14, 14, 28], 10, 8, 19, { bar: 2, sh: 'trim', fr: WH });
    for (const f of [F.l, F.r]) { S.wins(K, f, [-10, 10], 10, 8, 17, { bar: 2, sh: 'trim', fr: WH }); S.win(K, f, 0, ez + 10, 6, 9, { bar: 2, fr: WH }); }
    S.wins(K, F.b, [-22, 0, 22], 10, 8, 17, { bar: 2, sh: 'trim', fr: WH });
    for (const x of [-34, 34]) S.chim(K, x, cz - 2, 7, 7, 54, 68, 'wall:0.9');
  },
  low: K => { const S = STL_BI; K.ring(K.rect(40, 26, 0, -10), 0, 30, 'wall', 0); S.roof(K, { cz: -10, L: 40, D: 26, y0: 30, ov: 3, pr: [[52, 23], [26, 34], [0, 62], [-26, 34], [-31, 29.5]], fascia: null }); },
});

// Ranch with a carport (1952 to 1965): Spanish Lake and Berkeley. A low side-gabled house in siding over a brick
// base with a board-and-batten panel by the door, and a flat aluminium carport on iron posts beside it.
bldDesign('nco_ranch_carport', {
  area: 'northcounty', w: 130, d: 70, h: 36, weight: 1.5,
  palette: STL_BI.pal.ncFrame,
  make: K => {
    const S = STL_BI, ez = 22, fl = 3, WH = '#f4f0e6';
    const F = S.body(K, 46, 29, -19, -6, 0, ez, 'wall', 0);
    K.band(K.rect(46, 29, -19, -6), 0, 4, 0.8, '#8c5a40');
    S.gable(K, -19, -6, 46, 29, ez, 13, 'x', { e: 5, ov: 3, fascia: WH });
    S.rect(K, F.f, -3, 15, 4, ez - 0.5, 0.5, 'trim:0.75');
    for (let u = -1; u <= 14; u += 3) S.rect(K, F.f, u - 0.5, u + 0.5, 4, ez - 0.5, 1.0, 'trim');
    S.door(K, F.f, -10, fl, 10, 20, 'trim', { fr: WH }); K.box(-18, 0, 23, -2, fl, 30, S.CONC, 0, 'b'); S.steps(K, -10, 12, 30, fl, S.CONC);
    S.win(K, F.f, 30, 8, 22, 12, { bar: 0, sh: 'trim', fr: WH }); S.win(K, F.f, -32, 10, 12, 10, { bar: 0, sh: 'trim', fr: WH });
    S.wins(K, F.l, [-12, 12], 10, 11, 10, { bar: 0, fr: WH }); S.wins(K, F.b, [-30, -4, 26], 12, 12, 8, { bar: 0, fr: WH });
    S.win(K, F.r, 12, 10, 10, 9, { bar: 0, fr: WH }); S.door(K, F.r, -10, 0, 9, 19, WH);
    // the carport: an aluminium roof on iron posts, a concrete floor
    K.box(27, 18, -31, 65, 20, 27, '#d8d8d4', 0); K.box(27, 20, 26, 65, 21.5, 27.5, WH, 0);
    for (const z of [-28, 0, 24]) S.post(K, 62, z, 0, 18, 'iron');
    K.box(27, 0, -31, 65, 0.6, 30, '#9a958c', 0, 'b');
    S.antenna(K, -30, -8, ez + 8);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 46, 29, -19, -6, 22, 13, 'x'); K.box(27, 18, -31, 65, 21, 27, '#d8d8d4', 0); },
});

// L-shaped ranch (1960 to 1970): a long brick ranch with a front-facing wing at one end whose gable is clad in
// board-and-batten, the front door tucked into the corner under a small roof on an iron post.
bldDesign('nco_ranch_l', {
  area: 'northcounty', w: 120, d: 86, h: 38, weight: 1.3,
  palette: { wall: ['#9a4a33', '#a65a3e', '#b78a5c', '#8c5a40', '#c49a70', '#93503c', '#b06b4c'], trim: ['#f2efe6', '#bcc7a8', '#e6d9a3', '#b8c8d4', '#d8d0c0'], roof: ['#4a4a4f', '#3c3c40', '#6e6965', '#5a5550', '#7a6f66'] },
  make: K => {
    const S = STL_BI, ez = 23, fl = 3, WH = '#f4f0e6';
    const F = S.body(K, 46, 28, -12, -15, 0, ez, 'wall', 0);
    S.gable(K, -12, -15, 46, 28, ez, 13, 'x', { e: 5, ov: 3, ends: [-1], fascia: WH });
    const W = S.body(K, 22, 32, 36, 8, 0, ez, 'wall', 0);
    S.gable(K, 36, 8, 22, 32, ez, 13, 'z', { e: 3, ov: 3, endC: 'trim', fascia: WH });
    for (let u = -18; u <= 18; u += 3) S.rect(K, W.f, u - 0.45, u + 0.45, ez + 0.5, ez + 12.3 - Math.abs(u) * 13 / 22, 1.0, 'trim:0.8');
    S.win(K, W.f, 0, 9, 22, 12, { bar: 2, sh: 'trim', fr: WH });
    S.wins(K, W.r, [-20, 4, 22], 11, 11, 10, { bar: 0, fr: WH });
    // the entry in the corner under a little shed roof on an iron post
    S.door(K, F.f, 18, fl, 10, 20, 'trim', { fr: WH, side: true });
    K.box(-4, 0, 13, 14, fl, 26, S.CONC, 0, 'b'); S.steps(K, 6, 10, 26, fl, S.CONC);
    S.roof(K, { cx: 2, cz: 19.5, L: 12, pr: [[7, 21.5], [-6.5, 24.5]], ov: 0, t: 1.2, fascia: WH });
    S.post(K, -8, 24, fl, 21.5, 'iron');
    S.win(K, F.f, -10, 8, 24, 13, { bar: 0, sillC: S.CONC, fr: WH }); for (const u of [-16, -4]) S.rect(K, F.f, u - 0.7, u + 0.7, 8, 21, 1.6, WH);
    S.win(K, F.f, -34, 12, 14, 9, { bar: 0, sh: 'trim', fr: WH });
    S.wins(K, F.l, [-12, 12], 10, 11, 10, { bar: 0, fr: WH }); S.wins(K, F.b, [-36, -10, 16], 12, 12, 9, { bar: 0, fr: WH });
    S.chim(K, -28, -20, 8, 6, ez + 4, ez + 17);
  },
  low: K => { const S = STL_BI; S.lowBox(K, 46, 28, -12, -15, 23, 13, 'x'); S.lowBox(K, 22, 32, 36, 8, 23, 13, 'z', 'trim'); },
});

// Minimal traditional (1938 to 1950): the small wartime and post-war house of Overland and Berkeley: steep side
// gable with almost no eaves, a smaller front-facing gable, a brick chimney on the front wall beside the door,
// asbestos-shingle siding in soft greens, greys and yellows.
bldDesign('nco_minimal', {
  area: 'northcounty', w: 84, d: 66, h: 44, weight: 1.3,
  palette: { wall: ['#d8d0c0', '#bcc7a8', '#e6d9a3', '#c9c2b0', '#a8b0a0', '#f2efe6', '#b8c8d4'], trim: ['#f4f0e6', '#2f4a35', '#3a3a38', '#6a2a2a'], roof: ['#4a4a4f', '#3c3c40', '#5a5550', '#4f5a4a'] },
  make: K => {
    const S = STL_BI, ez = 22, fl = 4, WH = '#f4f0e6';
    const F = S.body(K, 38, 27, 0, -6, 0, ez, 'wall', 0);
    S.corners(K, 38, 27, 0, -6, 0, ez - 1, WH);
    S.gable(K, 0, -6, 38, 27, ez, 19, 'x', { e: 1.5, ov: 1.5, fascia: WH });
    const W = S.body(K, 13, 15.5, -21, 11.5, 0, ez, 'wall', 0);
    S.corners(K, 13, 15.5, -21, 11.5, 0, ez - 1, WH);
    S.gable(K, -21, 11.5, 13, 15.5, ez, 12, 'z', { e: 1.5, ov: 1.5, ends: [1], fascia: WH });
    S.win(K, W.f, 0, 8, 14, 12, { bar: 2, sh: 'trim', fr: WH }); S.win(K, W.f, 0, ez + 3, 4, 5, { bar: 0, fr: WH, sill: false });
    // the front chimney, the door with its little hood
    K.box(-4, 0, 21, 4, ez + 26, 25, S.CHIM, 0, 'bt'); S.chim(K, 0, 23, 8, 4, ez + 26, ez + 27);
    S.door(K, F.f, 15, fl, 10, 20, 'trim', { fr: WH });
    S.roof(K, { cx: 15, cz: 24, L: 8, pr: [[3, 25.5], [-3, 27.5]], ov: 0, t: 1, fascia: WH });
    K.box(8, 0, 21, 22, fl, 28, S.CONC, 0, 'b'); S.steps(K, 15, 12, 28, fl, S.CONC);
    S.win(K, F.f, 31, 9, 9, 12, { bar: 2, sh: 'trim', fr: WH });
    for (const f of [F.l, F.r]) { S.wins(K, f, [-10, 10], 9, 9, 11, { bar: 2, fr: WH }); S.win(K, f, 0, ez + 5, 6, 7, { bar: 0, fr: WH }); }
    S.wins(K, F.b, [-22, 0, 22], 10, 9, 10, { bar: 0, fr: WH });
  },
  low: K => { const S = STL_BI; S.lowBox(K, 38, 27, 0, -6, 22, 19, 'x'); S.lowBox(K, 13, 15.5, -21, 11.5, 22, 12, 'z'); },
});

// Four-family flat (1950s): a two-storey brick block of four apartments under a low hipped roof, a centred
// entrance under a flat concrete canopy on iron posts, a tall glass-block stair window over it.
bldDesign('nco_fourplex', {
  area: 'northcounty', w: 112, d: 82, h: 70, weight: 0.5,
  palette: STL_BI.pal.ncBrick,
  make: K => {
    const S = STL_BI, ez = 54, fl = 4, WH = '#f4f0e6';
    const F = S.body(K, 54, 37, 0, -4, 0, ez, 'wall', 0);
    K.band(K.rect(54, 37, 0, -4), 28, 1.6, 0.8, S.CONC);
    S.hip(K, 0, -4, 54, 37, ez, 16, { e: 4, fascia: WH });
    for (const y of [10, 36]) { S.wins(K, F.f, [-40, -22, 22, 40], y, 12, 13, { bar: 0, fr: WH, sillC: S.CONC }); for (const f of [F.l, F.r]) S.wins(K, f, [-22, 0, 22], y, 11, 12, { bar: 0, fr: WH, sillC: S.CONC }); S.wins(K, F.b, [-40, -14, 14, 40], y, 11, 12, { bar: 0, fr: WH }); }
    // the entrance: the door, the glass-block stair window, the flat canopy on iron posts
    S.door(K, F.f, 0, fl, 11, 20, '#8a6a4a', { fr: WH, side: true });
    S.rect(K, F.f, -6, 6, 30, 50, 0.6, '#c8d4d8'); for (let k = 1; k < 5; k++) S.rect(K, F.f, -6, 6, 30 + k * 4 - 0.4, 30 + k * 4 + 0.4, 1.1, '#9aa8ae');
    for (const u of [-2, 2]) S.rect(K, F.f, u - 0.4, u + 0.4, 30, 50, 1.5, '#9aa8ae');
    K.box(-12, 25, 33, 12, 27, 45, S.CONC, 0); for (const x of [-10, 10]) S.post(K, x, 43, fl, 25, 'iron');
    K.box(-12, 0, 33, 12, fl, 45, S.CONC, 0, 'b'); S.steps(K, 0, 16, 45, fl, S.CONC);
    S.antenna(K, 20, -6, ez + 12);
  },
  low: K => STL_BI.lowBox(K, 54, 37, 0, -4, 54, 16, 'hip'),
});

// The corner strip shop (1955 to 1970): a one-storey brick building of three small shops at a corner on a main
// street, plate glass under a flat metal canopy, a lit sign over each shop, a brick parapet, units on the roof.
bldDesign('nco_corner_shop', {
  area: 'northcounty', role: 'corner', w: 132, d: 100, h: 36,
  palette: { wall: ['#9a4a33', '#b78a5c', '#a65a3e', '#c8b8a0', '#d8d0c0', '#8c5a40'], trim: ['#e8e4da', '#c8c4ba', '#3a3a38'], roof: ['#5a5c60'] },
  make: K => {
    const S = STL_BI, top = 30, r = K.rect(66, 43, 0, -7), F = S.body(K, 66, 43, 0, -7, 0, top + 6, 'wall', 0);
    S.parapet(K, r, top, top + 6);
    const signs = ['#c83a2a', '#2a5aa8', '#e8b830'];
    for (let k = 0; k < 3; k++) {
      const u = -44 + k * 44, f = F.f;
      S.rect(K, f, u - 20, u + 20, 0, 3, 0.6, 'wall:0.8'); S.rect(K, f, u - 20, u + 20, 3, 20, 1.0, S.GLASS, 3);
      for (const m of [-10, 10]) S.rect(K, f, u + m - 0.6, u + m + 0.6, 3, 20, 1.5, 'trim');
      S.rect(K, f, u + 2, u + 12, 0.2, 19, 1.8, '#4a5258');
      S.rect(K, f, u - 16, u + 16, 25, 31, 1.0, signs[k], 16);
    }
    // the flat metal canopy along the front, lit underneath
    K.box(-66, 21, 36, 66, 23.5, 48, 'trim', 0); K.box(-65.5, 20.6, 36, 65.5, 21, 47.5, S.CEIL, 0, 't');
    K.box(-66, 0, 36, 66, 0.5, 50, S.CONC, 0, 'b');
    S.wins(K, F.r, [-30, 0], 14, 14, 6, { bar: 0, sill: false }); S.door(K, F.r, 28, 0, 10, 20, '#5a5c60', { lite: false });
    S.door(K, F.b, -40, 0, 10, 20, '#5a5c60', { lite: false }); S.door(K, F.b, 10, 0, 10, 20, '#5a5c60', { lite: false });
    // rooftop units
    for (const [x, z] of [[-30, -20], [20, -10]]) { K.box(x - 8, top, z - 6, x + 8, top + 9, z + 6, '#a8aaa8', 0, 'b'); K.box(x - 5, top + 9, z - 3, x + 5, top + 10, z + 3, '#6a6c6a', 0, 'b'); }
  },
  low: K => { K.ring(K.rect(66, 43, 0, -7), 0, 36, 'wall', 0); K.cap(K.rect(66, 43, 0, -7), 36, '#5a5c60'); K.box(-66, 21, 36, 66, 23.5, 48, 'trim', 0); },
});

// The post-war church (1955 to 1965): a steep A-frame nave whose roof comes almost to the ground, its front gable
// all glass with a tall cross, a flat-roofed brick school wing beside it and a slender brick bell tower.
bldDesign('nco_church', {
  area: 'northcounty', role: 'big', w: 170, d: 120, h: 104, spacing: 3500,
  palette: { wall: ['#9a4a33', '#b78a5c', '#a65a3e', '#c8b8a0', '#8c5a40'], trim: ['#f4f0e6', '#e8e4da'], roof: ['#3c3c40', '#4a4a4f', '#4a5a6a', '#2f4a5a'] },
  make: K => {
    const S = STL_BI, cx = -25, cz = -2, L = 56, D = 40;
    // the A-frame: low brick side walls under a roof that reaches nearly to the ground; the ends glazed
    K.ring(K.rect(D, L, cx, cz), 0, 16, 'wall', 0);
    S.roof(K, { cx, cz, L, D, y0: 0, along: 'z', ov: 4, t: 2.4, pr: [[D + 6, 3], [0, 104], [-D - 6, 3]], endC: S.GLASS, endMat: 3 });
    const f = S.face([cx - D, cz + L], [cx + D, cz + L]), yR = x => 3 + 101 * (1 - Math.abs(x) / (D + 6));
    for (const u of [-26, -13, 13, 26]) S.bar(K, f, u, 0, u, yR(u) - 1, 0.8, 'trim', 1.2);
    for (const y of [30, 60]) { const w = (104 - y) * (D + 6) / 101 - 1; S.bar(K, f, -w, y, w, y, 0.7, 'trim', 1.2); }
    S.bar(K, f, 0, 30, 0, 92, 2, 'trim', 1.8); S.bar(K, f, -12, 76, 12, 76, 2, 'trim', 1.8);
    S.rect(K, f, -10, 10, 0, 22, 1.4, '#5a3424');
    K.box(cx - 14, 22, cz + L, cx + 14, 24.5, cz + L + 10, 'trim', 0); S.steps(K, cx, 28, cz + L + 0.5, 3, S.CONC);
    // the school wing: brick with a band of windows, a flat roof
    const wr = K.rect(32, 35, 52, -25), W = S.body(K, 32, 35, 52, -25, 0, 26, 'wall', 0);
    S.parapet(K, wr, 24, 26);
    for (const g of [W.f, W.r]) { S.rect(K, g, -28, 28, 9, 20, 0.6, S.GLASS, 3); for (let u = -21; u <= 21; u += 7) S.rect(K, g, u - 0.6, u + 0.6, 9, 20, 1.2, 'trim'); }
    S.door(K, W.f, -24, 0, 10, 20, '#5a5c60');
    // the bell tower: a brick shaft, an open frame at the top round the bell, a cross
    K.box(56, 0, 38, 66, 74, 48, 'wall', 0, 'b');
    for (const [x, z] of [[56, 38], [64, 38], [56, 46], [64, 46]]) K.box(x, 74, z, x + 2, 92, z + 2, 'trim', 0, 'bt');
    K.box(55, 92, 37, 67, 95, 49, 'trim'); K.cyl(61, 80, 43, 3, 6, '#a88a4a', 8);
    K.box(60.2, 95, 42.2, 61.8, 112, 43.8, 'trim'); K.box(57, 105, 42.2, 65, 106.6, 43.8, 'trim');
  },
  low: K => { const S = STL_BI; S.roof(K, { cx: -25, cz: -2, L: 56, D: 40, y0: 0, along: 'z', ov: 4, pr: [[46, 3], [0, 104], [-46, 3]], endC: S.GLASS, fascia: null }); K.ring(K.rect(32, 35, 52, -25), 0, 26, 'wall', 0); K.cap(K.rect(32, 35, 52, -25), 26, '#5c5a58'); K.box(56, 0, 38, 66, 95, 48, 'wall', 0, 'b'); },
});

// Garden apartments (1960s): Spanish Lake, Hazelwood and Ferguson's long two-storey brick buildings set round
// their parking lots: a low hipped roof, three stair entrances under flat canopies, little iron balconies,
// window air conditioners.
bldDesign('nco_garden_apts', {
  area: 'northcounty', role: 'big', w: 300, d: 104, h: 76,
  palette: STL_BI.pal.ncBrick,
  make: K => {
    const S = STL_BI, ez = 60, WH = '#f4f0e6';
    const r = K.rect(148, 40, 0, -10), F = S.faces(148, 40, 0, -10);
    K.ring(r, 0, ez, 'wall', FACADE.house, 64); K.band(r, 30, 1.6, 0.8, S.CONC);
    S.hip(K, 0, -10, 148, 40, ez, 16, { e: 4, fascia: WH });
    for (const u of [-96, 0, 96]) {
      S.rect(K, F.f, u - 12, u + 12, 0, ez - 2, 0.5, 'wall:0.8');
      S.rect(K, F.f, u - 6, u + 6, 26, 56, 1.0, '#c8d4d8'); for (let k = 1; k < 7; k++) S.rect(K, F.f, u - 6, u + 6, 26 + k * 4.3 - 0.4, 26 + k * 4.3 + 0.4, 1.5, '#9aa8ae');
      S.door(K, F.f, u, 0, 11, 20, '#5a5c60', { fr: WH });
      K.box(u - 14, 22, 30, u + 14, 24, 42, S.CONC, 0); for (const x of [u - 12, u + 12]) S.post(K, x, 40, 0, 22, 'iron');
      S.rect(K, F.b, -u - 12, -u + 12, 0, ez - 2, 0.5, 'wall:0.8'); S.door(K, F.b, -u, 0, 11, 20, '#5a5c60', { fr: WH });
    }
    // the balconies and the window air conditioners
    for (const u of [-130, -50, 50, 130]) { K.box(u - 14, 30, 30, u + 14, 31.5, 37, S.CONC, 0); K.box(u - 14, 31.5, 36.5, u + 14, 40, 37, '#2a2a2c', 0, 'b'); S.door(K, F.f, u, 31.5, 10, 20, '#e8e4da'); }
    for (const [u, y] of [[-70, 12], [-26, 42], [30, 12], [74, 42], [116, 12]]) K.box(u - 5, y, 30, u + 5, y + 6, 33.5, '#b8bab6');
  },
  low: K => { K.ring(K.rect(148, 40, 0, -10), 0, 60, 'wall', FACADE.house, 64); K.loft(K.rect(152, 44, 0, -10), 60, [[-108, -10], [108, -10], [108, -10], [-108, -10]], 76, 'roof'); },
});

// Behind north county's houses: a detached aluminium carport on iron posts with a storage closet at the back,
// and a plain single garage with its gable to the drive.
bldDesign('nco_carport', {
  area: 'northcounty', role: 'garage', w: 50, d: 56, h: 22,
  make: K => {
    const S = STL_BI;
    K.box(-25, 18.5, -28, 25, 20.5, 28, '#d8d8d4', 0); K.box(-25, 20.5, 27, 25, 22, 28.5, '#f4f0e6', 0);
    for (const [x, z] of [[-22, 25], [22, 25], [-22, 2], [22, 2]]) S.post(K, x, z, 0, 18.5, 'iron');
    const C = S.body(K, 24, 6, 0, -21.5, 0, 18.5, 'wall', 0); S.door(K, C.f, -10, 0, 9, 17, '#f4f0e6', { lite: false }); S.door(K, C.f, 10, 0, 9, 17, '#f4f0e6', { lite: false });
    K.box(-25, 0, -15, 25, 0.6, 28, '#9a958c', 0, 'b');
  },
  low: K => { K.box(-25, 18.5, -28, 25, 22, 28, '#d8d8d4', 0); K.box(-24, 0, -27.5, 24, 18.5, -15.5, 'wall', 0, 'b'); },
});
bldDesign('nco_garage', {
  area: 'northcounty', role: 'garage', w: 36, d: 52, h: 32,
  make: K => {
    const S = STL_BI, F = S.body(K, 17, 25, 0, 0, 0, 22, 'wall', 0);
    S.corners(K, 17, 25, 0, 0, 0, 21, '#f4f0e6'); S.gable(K, 0, 0, 17, 25, 22, 9, 'z', { e: 2.5, ov: 2.5, fascia: '#f4f0e6' });
    S.rect(K, F.f, -12, 12, 0, 18, 0.5, '#f4f0e6'); for (let k = 1; k < 4; k++) S.rect(K, F.f, -11.5, 11.5, k * 4.3, k * 4.3 + 0.7, 1.0, '#d8d4c8');
    S.win(K, F.r, 0, 9, 9, 7, { bar: 2, fr: '#f4f0e6' }); S.door(K, F.l, 10, 0, 8, 18, '#f4f0e6');
  },
  low: K => STL_BI.lowBox(K, 17, 25, 0, 0, 22, 9, 'z'),
});
