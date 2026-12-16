// ---------- the city's buildings: south county and west county (designs for 08k_bld_kit.js; helper object, if any: STL_BY) ----------
// South county (Affton, Lemay, Mehlville, Oakville, Sunset Hills, Fenton) is the 1950s to 1980s suburb: brick
// ranches with low hip roofs, raised ranches and split-levels, 1980s colonials, small brick houses in Lemay and
// Affton, and brick apartment blocks. West county (Chesterfield, Town and Country, Ladue, Frontenac, Creve Coeur,
// Ballwin, Manchester) is the rich one: Ladue's Georgian and French estates, 1960s ranches, 1970s colonials and
// mansards, 1990s houses with tall entries and three-car garages, villas, condos and office parks.
// Scale: 2.6 units to a foot, so a storey is about 26 and a door about 20 by 9. Every design is drawn with its
// front toward +z, x across the front from left (-x) to right (+x). A driveway's car parks in front of the
// right-hand side (+x), so attached garages are mostly on the right.

// The lot rules, from the research (tools/area_styles.md sections 9 and 10).
// South county: lots 70 to 80 ft (182 to 208), side gaps 12 to 25 ft (31 to 65), front yards 25 to 35 ft.
Object.assign(BLD_AREA.southcounty, { lot: [172, 212], gap: [32, 62], set: [62, 92], deep: 120, yard: 1.5 });
// West county: lots 80 to 110 ft (208 to 286) and Ladue's wider ones, gaps 15 to 40 ft (39 to 104), front
// yards 30 to 50 ft (78 to 130), more in Ladue. Deep enough for the 50 ft deep estates and 1990s houses.
Object.assign(BLD_AREA.westcounty, { lot: [215, 340], gap: [42, 105], set: [84, 160], deep: 180, yard: 3 });

// ---- the helper object: small drawing tools shared by the designs below ----
const STL_BY = {
  // raise the building's highest point (the kit does this itself for its own pieces)
  up(K, y) { if (y > K.top) K.top = y; },
  // a direction in the model's own frame, turned the way the kit turns the model
  dir(K, w) { return [K.F * w[0], w[1], K.F * w[2]]; },
  // one triangle, facing toward want
  tri(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = STL_BY.dir(K, want);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
    STL_BY.up(K, Math.max(a[1], b[1], c[1]));
  },
  // one flat four-cornered piece (corners in order round it), facing toward want
  quad(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), STL_BY.dir(K, want), K.c(col), mat || 0);
    STL_BY.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // a wall face running from plan point a to plan point b (left to right seen from outside): at(u, o) is the
  // plan point u along it and o out from it, n its outward direction
  face(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, n = [-uz, ux];
    return { len, n, u: [ux, uz], at: (u, o) => [a[0] + ux * u + n[0] * o, a[1] + uz * u + n[1] * o] };
  },
  // the four faces of a box from x0 to x1 and z0 (back) to z1 (front): f front, r right, b back, l left.
  // Along the front u is x - x0; along the right side u runs from the front corner backward
  faces(x0, x1, z0, z1) {
    const F = STL_BY.face;
    return { f: F([x0, z1], [x1, z1]), r: F([x1, z1], [x1, z0]), b: F([x1, z0], [x0, z0]), l: F([x0, z0], [x0, z1]) };
  },
  // a flat rectangle on a face: centre u along it, from y up h, w wide, standing out o (a window pane, a door)
  pan(K, f, u, y, w, h, o, col, mat) {
    const a = f.at(u - w / 2, o), b = f.at(u + w / 2, o);
    STL_BY.quad(K, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], col, [f.n[0], 0, f.n[1]], mat);
  },
  // a solid block on a face: from u0 to u1 along it, y0 to y1 up, o0 to o1 out (sills, steps, lintels). The
  // faces here all run along x or z, so it is an ordinary box
  blk(K, f, u0, u1, y0, y1, o0, o1, col, mat, skip) {
    const a = f.at(u0, o0), b = f.at(u1, o1);
    K.box(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), col, mat, skip);
  },
  // a window on face f: its glass w by h from y, centre u. o: fr frame colour, mu 'dh' a double-hung sash (one
  // bar across), 'col' colonial panes (a grid), 'pic' a picture window (two side lights), 0 none; sh shutter
  // colour; si sill colour (0 for none); hd a lintel or soldier course colour over it; gr a grille count
  win(K, f, u, y, w, h, o) {
    const Y = STL_BY; o = o || {};
    const fr = o.fr || '#efece4', gl = o.gl || '#26323d';
    Y.pan(K, f, u, y - 1.4, w + 2.8, h + 2.8, 0.5, fr);
    Y.pan(K, f, u, y, w, h, 1.0, gl, 3);
    const mu = o.mu == null ? 'dh' : o.mu;
    if (mu === 'dh' || mu === 'col') Y.pan(K, f, u, y + h * 0.5 - 0.5, w, 1.0, 1.4, fr);
    if (mu === 'col') {
      // (colonial panes: thin bars up each sash and across each)
      const nx = w > 14 ? 3 : 2;
      for (let k = 1; k < nx; k++) Y.pan(K, f, u - w / 2 + w * k / nx, y, 0.6, h, 1.5, fr);
      for (const t of [0.25, 0.75]) Y.pan(K, f, u, y + h * t - 0.3, w, 0.6, 1.5, fr);
    }
    if (mu === 'pic') for (const s of [-1, 1]) Y.pan(K, f, u + s * w * 0.3, y, 1.0, h, 1.4, fr);
    if (mu === 'dh' && w > 22) Y.pan(K, f, u, y, 1.0, h, 1.4, fr);
    if (o.si !== 0) Y.blk(K, f, u - w / 2 - 2.6, u + w / 2 + 2.6, y - 2.8, y - 1.2, 0, 2.2, o.si || fr);
    if (o.hd) Y.blk(K, f, u - w / 2 - 2.4, u + w / 2 + 2.4, y + h + 1.4, y + h + 4.2, 0, 1.0, o.hd);
    if (o.sh) { const sw = Math.min(w * 0.45, 7.5); for (const s of [-1, 1]) Y.pan(K, f, u + s * (w / 2 + 1.8 + sw / 2), y - 1, sw, h + 2, 0.7, o.sh); }
  },
  // a front door on face f, centre u, its sill at y0: w by h. o: c door colour, fr frame, sl side lights,
  // fan a fan light (glass half circle) over it, ped 'flat' an entablature or 'gable' a pediment over it
  door(K, f, u, y0, w, h, o) {
    const Y = STL_BY; o = o || {};
    const fr = o.fr || '#efece4', sl = o.sl ? 5 : 0, W = w + 2 * sl;
    Y.pan(K, f, u, y0, W + 4, h + 2.5, 0.5, fr);
    Y.pan(K, f, u, y0, w, h, 1.0, o.c || '#5a2e22');
    // (the door's raised panels: two tall over two short, a shade lighter)
    const pc = K.shade(o.c || '#5a2e22', 1.18);
    for (const s of [-1, 1]) { Y.pan(K, f, u + s * w * 0.22, y0 + h * 0.5, w * 0.32, h * 0.38, 1.4, pc); Y.pan(K, f, u + s * w * 0.22, y0 + h * 0.1, w * 0.32, h * 0.3, 1.4, pc); }
    if (sl) for (const s of [-1, 1]) Y.pan(K, f, u + s * (w / 2 + sl / 2 + 0.5), y0 + 2, sl - 1.2, h - 3, 1.0, '#2b3843', 3);
    if (o.fan) {
      // a half-round glass fan over the door and its frame
      const r = W / 2 + 1, pts = [], pf = [];
      for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; pts.push([u + Math.cos(a) * (r - 1.6), y0 + h + 2.5 + Math.sin(a) * (r - 1.6)]); pf.push([u + Math.cos(a) * (r + 1.2), y0 + h + 2.5 + Math.sin(a) * (r + 1.2)]); }
      const P = (q, oo) => { const p = f.at(q[0], oo); return [p[0], q[1], p[1]]; }, c0 = P([u, y0 + h + 2.5], 0.5), c1 = P([u, y0 + h + 2.5], 1.0);
      for (let k = 0; k < 8; k++) { Y.tri(K, c0, P(pf[k], 0.5), P(pf[k + 1], 0.5), fr, [f.n[0], 0, f.n[1]]); Y.tri(K, c1, P(pts[k], 1.0), P(pts[k + 1], 1.0), '#2b3843', [f.n[0], 0, f.n[1]], 3); }
      Y.up(K, y0 + h + 2.5 + r + 1.2);
    }
    if (o.ped === 'flat') Y.blk(K, f, u - W / 2 - 4, u + W / 2 + 4, y0 + h + 2.5, y0 + h + 5.5, 0, 2.4, fr);
    if (o.ped) for (const s of [-1, 1]) Y.blk(K, f, u + s * (W / 2 + 2.2) - 1.6, u + s * (W / 2 + 2.2) + 1.6, y0, y0 + h + 2.5, 0, 1.6, fr);
    if (o.ped === 'gable') {
      const a = f.at(u - W / 2 - 5, 0), b = f.at(u + W / 2 + 5, 0), yb = y0 + h + (o.fan ? W / 2 + 4 : 2.5);
      Y.blk(K, f, u - W / 2 - 5, u + W / 2 + 5, yb, yb + 2.4, 0, 2.6, fr);
      const m = f.at(u, 2.6), a2 = f.at(u - W / 2 - 5, 2.6), b2 = f.at(u + W / 2 + 5, 2.6), ht = (W / 2 + 5) * 0.42;
      Y.tri(K, [a2[0], yb + 2.4, a2[1]], [b2[0], yb + 2.4, b2[1]], [m[0], yb + 2.4 + ht, m[1]], fr, [f.n[0], 0, f.n[1]]);
      const m0 = f.at(u, 0);
      Y.quad(K, [a[0], yb + 2.4, a[1]], [a2[0], yb + 2.4, a2[1]], [m[0], yb + 2.4 + ht, m[1]], [m0[0], yb + 2.4 + ht, m0[1]], K.shade(fr, 0.9), [-f.u[0] * ht, 1, -f.u[1] * ht]);
      Y.quad(K, [b2[0], yb + 2.4, b2[1]], [b[0], yb + 2.4, b[1]], [m0[0], yb + 2.4 + ht, m0[1]], [m[0], yb + 2.4 + ht, m[1]], K.shade(fr, 0.9), [f.u[0] * ht, 1, f.u[1] * ht]);
    }
  },
  // a round-topped window on face f: its glass w wide from y, the straight part h tall, then a half circle, in
  // a frame of colour fr, with a bar across where the arch springs and one up the middle
  arch(K, f, u, y, w, h, fr) {
    const Y = STL_BY, want = [f.n[0], 0, f.n[1]], P = (uu, yy, oo) => { const p = f.at(uu, oo); return [p[0], yy, p[1]]; };
    Y.pan(K, f, u, y - 1.5, w + 3, h + 1.5, 0.5, fr); Y.pan(K, f, u, y, w, h, 1.0, '#26323d', 3);
    const r = w / 2, yc = y + h;
    for (let k = 0; k < 10; k++) {
      const a0 = k / 10 * Math.PI, a1 = (k + 1) / 10 * Math.PI;
      Y.tri(K, P(u, yc, 0.5), P(u + Math.cos(a0) * (r + 1.5), yc + Math.sin(a0) * (r + 1.5), 0.5), P(u + Math.cos(a1) * (r + 1.5), yc + Math.sin(a1) * (r + 1.5), 0.5), fr, want);
      Y.tri(K, P(u, yc, 1.0), P(u + Math.cos(a0) * r, yc + Math.sin(a0) * r, 1.0), P(u + Math.cos(a1) * r, yc + Math.sin(a1) * r, 1.0), '#26323d', want, 3);
    }
    Y.pan(K, f, u, yc - 0.5, w, 1.0, 1.4, fr); Y.pan(K, f, u, y, 0.9, h + r * 0.96, 1.4, fr);
  },
  // vertical boards and battens (or half-timbering posts) across a face from u0 to u1, every step, y0 to y1
  battens(K, f, u0, u1, y0, y1, col, step, wd) {
    for (let u = u0 + step / 2; u < u1; u += step) STL_BY.pan(K, f, u, y0, wd || 0.9, y1 - y0, 0.3, col);
  },
  // a garage door on face f, centre u: w by h, with its frame, the panel grooves across and (lite) a row of
  // small windows along its top
  gdoor(K, f, u, w, h, col, lite) {
    const Y = STL_BY;
    Y.pan(K, f, u, 0, w + 4, h + 2, 0.4, '#e6e2d8');
    Y.pan(K, f, u, 0.2, w, h - 0.2, 0.9, col || '#ece8de');
    const gc = K.shade(col || '#ece8de', 0.8);
    for (let k = 1; k < 4; k++) Y.pan(K, f, u, h * k / 4 - 0.35, w - 0.6, 0.7, 1.3, gc);
    if (lite) { const n = Math.max(2, Math.round(w / 10)); for (let k = 0; k < n; k++) Y.pan(K, f, u - w / 2 + (k + 0.5) * w / n, h * 0.78, w / n - 3, h * 0.13, 1.3, '#2b3843', 3); }
  },
  // a gable roof over a 2w by 2d rectangle round (cx, cz): eaves at y, the ridge h higher, running along x
  // ('x') or z ('z'). end: the colour of the triangular gable walls (null for none); ov how far the eaves
  // overhang, rk how far the ends (rakes) do; fa the fascia board colour. nb: leave out the end at the low u
  // (back or left) end, where it runs into another roof
  gable(K, o) {
    const Y = STL_BY, ax = o.al !== 'z', cx = o.cx || 0, cz = o.cz || 0;
    const M = (u, yy, v) => ax ? [cx + u, yy, cz + v] : [cx + v, yy, cz + u], MW = (u, yy, v) => ax ? [u, yy, v] : [v, yy, u];
    const W = ax ? o.w : o.d, D = ax ? o.d : o.w, e = o.ov == null ? 4 : o.ov, rk = o.rk == null ? 3 : o.rk, y = o.y, h = o.h;
    const s = h / D, yl = y - e * s, t = 1.6, under = o.so || K.shade(o.fa || 'trim', 0.75), fa = o.fa || 'trim';
    for (const sd of [-1, 1]) {
      // the slope, its underside and its fascia board along the eave
      Y.quad(K, M(-W - rk, yl, sd * (D + e)), M(W + rk, yl, sd * (D + e)), M(W + rk, y + h, 0), M(-W - rk, y + h, 0), o.roof, MW(0, 1, sd * s));
      Y.quad(K, M(-W - rk, yl - t, sd * (D + e)), M(W + rk, yl - t, sd * (D + e)), M(W + rk, y + h - t, 0), M(-W - rk, y + h - t, 0), under, MW(0, -1, -sd * s));
      Y.quad(K, M(-W - rk, yl, sd * (D + e)), M(W + rk, yl, sd * (D + e)), M(W + rk, yl - t - 1.2, sd * (D + e)), M(-W - rk, yl - t - 1.2, sd * (D + e)), fa, MW(0, 0, sd));
      // the gable end walls and the boards up each rake
      const skip = (o.nb && sd < 0) || (o.nf && sd > 0);
      if (o.end && !skip) Y.tri(K, M(sd * W, y, -D), M(sd * W, y, D), M(sd * W, y + h - t * 0.5, 0), o.end, MW(sd, 0, 0));
      if (!skip) for (const sv of [-1, 1]) Y.quad(K, M(sd * (W + rk), yl, sv * (D + e)), M(sd * (W + rk), y + h, 0), M(sd * (W + rk), y + h - t - 1.2, 0), M(sd * (W + rk), yl - t - 1.2, sv * (D + e)), fa, MW(sd, 0, 0));
    }
    // a ridge cap
    Y.quad(K, M(-W - rk, y + h + 0.6, -1.2), M(W + rk, y + h + 0.6, -1.2), M(W + rk, y + h + 0.6, 1.2), M(-W - rk, y + h + 0.6, 1.2), K.shade(o.roof, 0.8), [0, 1, 0]);
    for (const sd of [-1, 1]) Y.quad(K, M(-W - rk, y + h + 0.6, sd * 1.2), M(W + rk, y + h + 0.6, sd * 1.2), M(W + rk, y + h - 0.4, sd * 2.4), M(-W - rk, y + h - 0.4, sd * 2.4), K.shade(o.roof, 0.85), MW(0, 1, sd));
  },
  // a hip roof over a 2w by 2d rectangle round (cx, cz): eaves at y, rising h; ov the overhang; fa the fascia
  hip(K, o) {
    const cx = o.cx || 0, cz = o.cz || 0, e = o.ov == null ? 4 : o.ov, s = o.h / Math.min(o.w, o.d), yl = o.y - e * s;
    const W = o.w + e, D = o.d + e, out = K.rect(W, D, cx, cz), i = Math.min(W, D);
    const ridge = W >= D ? [[cx - W + i, cz], [cx + W - i, cz], [cx + W - i, cz], [cx - W + i, cz]] : [[cx, cz + D - i], [cx, cz + D - i], [cx, cz - D + i], [cx, cz - D + i]];
    K.loft(out, yl, ridge, yl + i * s, o.roof);
    K.ring(out, yl - 2.8, yl, o.fa || 'trim', 0);
    K.cap(out, yl - 2.8, o.so || K.shade(o.fa || 'trim', 0.75), false);
  },
  // a lean-to (shed) roof slab from its low edge along z1 (at y0) up to its high edge along z0 (at y1), x0 to x1
  shed(K, x0, x1, z0, z1, y0, y1, roof, fa) {
    const Y = STL_BY, t = 1.6, d = z1 - z0, k = (y1 - y0) / d;
    Y.quad(K, [x0, y0, z1], [x1, y0, z1], [x1, y1, z0], [x0, y1, z0], roof, [0, d, y1 - y0]);
    Y.quad(K, [x0, y0 - t, z1], [x1, y0 - t, z1], [x1, y1 - t, z0], [x0, y1 - t, z0], K.shade(fa || 'trim', 0.7), [0, -d, -(y1 - y0)]);
    Y.quad(K, [x0, y0, z1], [x1, y0, z1], [x1, y0 - t - 1, z1], [x0, y0 - t - 1, z1], fa || 'trim', [0, 0, 1]);
    for (const [x, s] of [[x0, -1], [x1, 1]]) Y.quad(K, [x, y0, z1], [x, y1, z0], [x, y1 - t - 1, z0], [x, y0 - t - 1, z1], fa || 'trim', [s, 0, 0]);
    Y.up(K, y1 + k * 0);
  },
  // a parapet's coping round a flat roof: a cap h tall standing out by out over the wall tops and in by inw,
  // open in the middle so the roof shows, with the parapet's inner face below it
  coping(K, pts, y, h, out, inw, c) {
    const Y = STL_BY, g = K.grow(pts, out), gi = K.grow(pts, -inw), top = K.shade(c, 1.06), s = K.area(gi) > 0;
    K.ring(g, y, y + h, c, 0); K.cap(g, y, K.shade(c, 0.7), false);
    for (let i = 0; i < gi.length; i++) { const p = gi[i], q = gi[(i + 1) % gi.length]; if (s) K.wall(p, q, y - 4, y + h, c, 0); else K.wall(q, p, y - 4, y + h, c, 0); }
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; Y.quad(K, [g[i][0], y + h, g[i][1]], [g[j][0], y + h, g[j][1]], [gi[j][0], y + h, gi[j][1]], [gi[i][0], y + h, gi[i][1]], top, [0, 1, 0]); }
  },
  // a brick chimney from y0 up to y1 with a stone cap and a flue pot
  chim(K, x, z, w, d, y0, y1, col) {
    K.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, col || '#8c4130', 0, 'b');
    K.box(x - w / 2 - 1, y1, z - d / 2 - 1, x + w / 2 + 1, y1 + 1.6, z + d / 2 + 1, '#8f8a82', 0, 'b');
    K.box(x - 1.4, y1 + 1.6, z - 1.4, x + 1.4, y1 + 4.5, z + 1.4, '#3a3634', 0, 'b');
  },
  // a square post from y0 to y1 with a small base and cap (porch posts)
  post(K, x, z, r, y0, y1, col) {
    K.box(x - r, y0, z - r, x + r, y1, z + r, col, 0, 'tb');
    K.box(x - r - 0.8, y0, z - r - 0.8, x + r + 0.8, y0 + 2, z + r + 0.8, col, 0, 'b');
    K.box(x - r - 0.8, y1 - 1.6, z - r - 0.8, x + r + 0.8, y1, z + r + 0.8, col, 0, 'b');
  },
  // a round column (8 sides) with a square base and cap
  col(K, x, z, r, y0, y1, col) {
    K.cyl(x, y0 + 2, z, r, y1 - y0 - 4, col, 8, 0, false);
    K.box(x - r - 1.2, y0, z - r - 1.2, x + r + 1.2, y0 + 2, z + r + 1.2, col, 0, 'b');
    K.box(x - r - 1.2, y1 - 2, z - r - 1.2, x + r + 1.2, y1, z + r + 1.2, col, 0, 'b');
  },
  // a railing along x or z from (x0, z0) to (x1, z1) (one of them the same), from y, h tall: top and bottom rails
  // and n balusters
  rail(K, x0, z0, x1, z1, y, h, col, n) {
    const r = 0.7, ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const bx = (a, b, y0, y1, rr) => ax ? K.box(Math.min(x0, x1), y0, z0 - rr, Math.max(x0, x1), y1, z0 + rr, col, 0, 'b') : K.box(x0 - rr, y0, Math.min(z0, z1), x0 + rr, y1, Math.max(z0, z1), col, 0, 'b');
    bx(0, 0, y + h - 1.4, y + h, r + 0.3); bx(0, 0, y + 1.6, y + 2.6, r);
    for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; K.box(x - 0.5, y + 2.6, z - 0.5, x + 0.5, y + h - 1.4, z + 0.5, col, 0, 'tb'); }
  },
  // plain walls round a box, a colour for each face (front, right, back, left): brick front, sided sides
  walls(K, x0, x1, z0, z1, y0, y1, cf, cr, cb, cl) {
    const S = STL_BY.faces(x0, x1, z0, z1), Y = STL_BY;
    Y.pan(K, S.f, (x1 - x0) / 2, y0, x1 - x0, y1 - y0, 0, cf); Y.pan(K, S.b, (x1 - x0) / 2, y0, x1 - x0, y1 - y0, 0, cb || cr);
    Y.pan(K, S.r, (z1 - z0) / 2, y0, z1 - z0, y1 - y0, 0, cr); Y.pan(K, S.l, (z1 - z0) / 2, y0, z1 - z0, y1 - y0, 0, cl || cr);
    return S;
  },
  // a gable dormer on a roof: its front wall at zf, w either side of x, from yb (down inside the roof) up to its
  // eaves at ye, with a small gable roof h high running back to zb, and a window in it
  dormer(K, x, zf, zb, w, yb, ye, h, wallC, roofC, winO, wh) {
    const Y = STL_BY;
    K.ring(K.rect(w, (zf - zb) / 2, x, (zf + zb) / 2), yb, ye, wallC, 0);
    Y.gable(K, { al: 'z', cx: x, cz: (zf + zb) / 2 + 1, w: w, d: (zf - zb) / 2 + 1, y: ye, h, roof: roofC, end: wallC, ov: 2, rk: 2, fa: '#efece4', nb: 1 });
    wh = wh || 12.5;
    Y.win(K, Y.face([x - w, zf], [x + w, zf]), w, ye - wh - 2.5, w * 1.1, wh, winO || { mu: 'col', si: 0 });
  },
  // lap siding: thin shadow lines across a face every step, from u0 to u1 and y0 to y1
  lap(K, f, u0, u1, y0, y1, col, step) {
    step = step || 4.2;
    for (let y = y0 + step; y < y1 - 0.8; y += step) STL_BY.pan(K, f, (u0 + u1) / 2, y, u1 - u0, 0.6, 0.25, col);
  },
  // a foundation shrub: a low rounded clump (two boxes) of green
  bush(K, x, z, r, h, v) {
    const c = v ? '#4a6634' : '#3c5a30';
    K.box(x - r, 0, z - r * 0.8, x + r, h * 0.7, z + r * 0.8, c, 0, 'b');
    K.box(x - r * 0.7, h * 0.7, z - r * 0.6, x + r * 0.7, h, z + r * 0.6, K.shade(c, 1.12), 0, 'b');
  },
  // the plain far-off models: walls with a gable roof (ridge along x or z), or with a hip roof
  lowG(K, cx, cz, w, d, ye, h, al, wall, roof) {
    K.ring(K.rect(w, d, cx, cz), 0, ye, wall, 0);
    const e = 3, W = w + e, D = d + e, s = h / (al === 'z' ? w : d), yl = ye - e * s;
    const ridge = al === 'z' ? [[cx, cz + D], [cx, cz + D], [cx, cz - D], [cx, cz - D]] : [[cx - W, cz], [cx + W, cz], [cx + W, cz], [cx - W, cz]];
    K.loft(K.rect(W, D, cx, cz), yl, ridge, ye + h, roof);
    // (the gable ends: walls up into the roof's triangle)
    if (al === 'z') { STL_BY.tri(K, [cx - w, ye, cz + d], [cx + w, ye, cz + d], [cx, ye + h - 1, cz + d], wall, [0, 0, 1]); STL_BY.tri(K, [cx - w, ye, cz - d], [cx + w, ye, cz - d], [cx, ye + h - 1, cz - d], wall, [0, 0, -1]); }
    else { STL_BY.tri(K, [cx + w, ye, cz - d], [cx + w, ye, cz + d], [cx + w, ye + h - 1, cz], wall, [1, 0, 0]); STL_BY.tri(K, [cx - w, ye, cz - d], [cx - w, ye, cz + d], [cx - w, ye + h - 1, cz], wall, [-1, 0, 0]); }
  },
  lowH(K, cx, cz, w, d, ye, h, wall, roof) {
    K.ring(K.rect(w, d, cx, cz), 0, ye, wall, 0);
    const e = 3, W = w + e, D = d + e, i = Math.min(W, D), s = h / Math.min(w, d);
    const ridge = W >= D ? [[cx - W + i, cz], [cx + W - i, cz], [cx + W - i, cz], [cx - W + i, cz]] : [[cx, cz + D - i], [cx, cz + D - i], [cx, cz - D + i], [cx, cz - D + i]];
    K.loft(K.rect(W, D, cx, cz), ye - e * s, ridge, ye - e * s + i * s, roof);
  },
  // the palettes: brick fronts (wall) with vinyl siding (trim) on the sides and dark shingles; all brick; painted
  // frame and siding; and west county's richer brick, stone and stucco
  P: {
    scBrick: { wall: ['#94452f', '#a5533a', '#6e4a36', '#8a3e2c', '#b06b4c', '#7d4a38', '#c49a72', '#9c5a40'], trim: ['#d8cdb3', '#c9c6bd', '#e6e0d0', '#b9b2a0', '#d2c4a4', '#cfd2cc'], roof: ['#3a3a3c', '#4a4440', '#55504b', '#5e5a55', '#3f3a36', '#4c4f52'] },
    scSiding: { wall: ['#d8cdb3', '#c9c6bd', '#e6e0d0', '#b9b2a0', '#d2c4a4', '#bcc6bc', '#c4cdd2', '#e3d6b4'], trim: ['#f4f1ea', '#efece4', '#e8e2d2'], roof: ['#3a3a3c', '#4a4440', '#55504b', '#5e5a55', '#3f3a36'] },
    scFrame: { wall: ['#f0ece2', '#e8e2d2', '#c9d0cf', '#e3d6b4', '#bcc6bc', '#d6c4a6', '#c7d1dc'], trim: ['#f8f6f0', '#ffffff', '#2f3a2f', '#3a4a5a'], roof: ['#3a3a3c', '#55504b', '#6b6058', '#5a4a44'] },
    wcBrick: { wall: ['#86443a', '#94452f', '#7a3c30', '#a05a42', '#b49270', '#9c6a50', '#6e4436'], trim: ['#d6c9ad', '#e0d6c0', '#c9c2b0', '#ece6d8', '#bfb6a6'], roof: ['#3d3d3d', '#45444a', '#4a4440', '#353638', '#55504b'] },
    wcEstate: { wall: ['#86443a', '#7a3c30', '#94452f', '#6e4436', '#a05a42'], trim: ['#f4f0e6', '#ece6d8', '#f8f4ec'], roof: ['#4a4f58', '#3f444c', '#55585e', '#4a4744'] },
    wcFarm: { wall: ['#f4f2ec', '#eceae2', '#e6e4dc', '#dcdcd8', '#f0ece2'], trim: ['#26282a', '#2f3234'], roof: ['#2f3234', '#3a3c3e', '#45474a'] },
    wcCedar: { wall: ['#8a6a4c', '#7a5a40', '#9a7a58', '#6e5440', '#a08060'], trim: ['#e8e4da', '#4a4a44', '#3a3a36'], roof: ['#4a4a4f', '#55504b', '#3f4044'] },
    wcStucco: { wall: ['#e2d6c0', '#d6c9ad', '#e8dcc4', '#c9bca4', '#d8c8a8', '#e6dccc'], trim: ['#f4f0e6', '#4a3a2c', '#ece6d8'], roof: ['#3d3d3d', '#45444a', '#4a4440', '#55504b'] },
    wcOffice: { wall: ['#d8d0c0', '#cfc8bb', '#c2bcb0', '#e0d8c8', '#b8b0a2'], trim: ['#3a4a55', '#4a5f6a', '#2f3f4a', '#5f7f88', '#3f4a52'], roof: ['#7a7c7e', '#6e7072'] },
    wcStone: { wall: ['#b8ab92', '#a89a80', '#c7bca4', '#9c907c', '#d0c4ac'], trim: ['#f0ebe0', '#e4dccb', '#3a3a38'], roof: ['#4a4f58', '#3f444c', '#55585e', '#5a4a44'] },
  },
};

// ======================================================================================================
// SOUTH COUNTY
// ======================================================================================================

// 1960s brick ranch: one long storey under a low hip roof, the two-car garage at the right end under the same
// roof, a picture window with shutters, high bedroom windows, and a small recessed porch with iron posts
bldDesign('sco_brick_ranch', {
  area: 'southcounty', w: 160, d: 80, h: 42, weight: 3, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -78, x1 = 78, z0 = -36, z1 = 32, ye = 27, pz = 21, px0 = -28, px1 = -6;
    // the walls: brick all round, the porch a notch in the front
    K.ring([[x0, z1], [px0, z1], [px0, pz], [px1, pz], [px1, z1], [x1, z1], [x1, z0], [x0, z0]], 0, ye, 'wall', 0);
    K.cap(K.rect((px1 - px0) / 2, (z1 + 4 - pz) / 2, (px0 + px1) / 2, (z1 + 4 + pz) / 2), ye - 0.8, 'trim:0.8', false);
    // a concrete foundation strip showing under the brick
    K.ring(K.rect(78.6, 34.6, 0, -2), 0, 2.5, '#a8a196', 0);
    Y.hip(K, { w: 78, d: 34, cz: -2, y: ye, h: 12, roof: 'roof', ov: 5, fa: '#ece8de' });
    Y.chim(K, -34, -14, 8, 6, 20, 46, '#8c4130');
    const f = Y.faces(x0, x1, z0, z1).f, pf = Y.face([px0, pz], [px1, pz]);
    // bedroom windows high in the wall at the left end, a picture window right of the porch
    for (const x of [-68, -46]) Y.win(K, f, x - x0, 14, 15, 10, { sh: 'roof:0.8', mu: 'dh' });
    Y.win(K, f, 10 - x0, 9, 32, 15, { sh: 'roof:0.8', mu: 'pic' });
    // the porch: a concrete stoop, the front door with a storm door look, iron posts and a carriage lamp
    Y.door(K, pf, 11, 3, 9, 20, { c: '#6a2c24' });
    K.box(px0, 0, pz, px1, 3, z1 + 6, '#b8b2a6');
    K.box(px0 + 4, 0, z1 + 6, px1 - 4, 1.5, z1 + 10, '#b0aa9e');
    for (const x of [px0 + 1.5, px1 - 1.5]) { K.box(x - 0.7, 3, z1 + 2.3, x + 0.7, ye - 1, z1 + 3.7, '#2a2a2a', 0, 'tb'); for (const y of [8, 16]) K.box(x - 0.4, y, z1 + 0.6, x + 0.4, y + 0.8, z1 + 2.3, '#2a2a2a'); }
    K.box(px1 - 6, 14, pz + 0.6, px1 - 4, 18, pz + 2, '#d8c88a', 16);
    // the garage: a wide door at the right end and a lamp beside it
    Y.gdoor(K, f, 52 - x0, 42, 18, '#ece8de');
    K.box(28.5, 15, z1, 30.5, 19, z1 + 1.6, '#d8c88a', 16);
    // a side window on each end and the back: kitchen windows, a back door and a patio
    const S = Y.faces(x0, x1, z0, z1);
    Y.win(K, S.l, 34, 13, 14, 11, { mu: 'dh' }); Y.win(K, S.r, 30, 12, 10, 8, { mu: 0 });
    for (const x of [-52, -20, 0]) Y.win(K, S.b, x1 - x, 14, 15, 10, { mu: 'dh' });
    Y.door(K, S.b, x1 - 22, 3, 9, 20, { c: '#e8e4da' });
    K.box(-30, 0, z0 - 1, 10, 1.5, z0 + 0.5, '#b0aa9e');
    // foundation shrubs under the windows
    for (const [x, v] of [[-72, 0], [-62, 1], [-50, 0], [-40, 1], [-2, 0], [10, 1], [22, 0]]) Y.bush(K, x, z1 + 4, 4.5, 7, v);
  },
  low: K => {
    STL_BY.lowH(K, 0, -2, 78, 34, 27, 12, 'wall', 'roof');
    const f = STL_BY.face([-78, 32], [78, 32]);
    STL_BY.pan(K, f, 130, 0, 42, 18, 0.8, '#ece8de'); STL_BY.pan(K, f, 88, 9, 32, 15, 0.8, '#26323d');
  },
});

// Raised ranch (split foyer): the lower level half in the ground with the garage in it, brick; the main floor
// up a half flight, sided, standing out a little over the lower level; the front door between the two at the
// landing, under a small gable hood; a deck on posts at the back
bldDesign('sco_raised_ranch', {
  area: 'southcounty', w: 124, d: 100, h: 60, weight: 2, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -60, x1 = 60, z0 = -28, zl = 38, zu = 43, ym = 20, ye = 44, ex0 = -16, ex1 = 4;
    // the lower level: brick, its front at zl
    K.ring(K.rect(60, (zl - z0) / 2, 0, (zl + z0) / 2), 0, ym, 'wall', 0);
    // the main floor: sided, standing out to zu except over the entry bay
    const up = [[x0, zu], [ex0, zu], [ex0, zl], [ex1, zl], [ex1, zu], [x1, zu], [x1, z0], [x0, z0]];
    K.ring(up, ym, ye, 'trim', 0);
    K.cap(K.rect((ex0 - x0) / 2, (zu - zl) / 2, (x0 + ex0) / 2, (zu + zl) / 2), ym, 'trim:0.7', false);
    K.cap(K.rect((x1 - ex1) / 2, (zu - zl) / 2, (x1 + ex1) / 2, (zu + zl) / 2), ym, 'trim:0.7', false);
    K.band(K.rect(60, (zu - z0) / 2, 0, (zu + z0) / 2), ye - 2.5, 2.5, 0.4, '#efece4');
    // lap lines on the siding, front and sides
    const fu = Y.face([x0, zu], [ex0, zu]), fu2 = Y.face([ex1, zu], [x1, zu]), S = Y.faces(x0, x1, z0, zu);
    Y.lap(K, fu, 0, ex0 - x0, ym, ye - 2.5, 'trim:0.82'); Y.lap(K, fu2, 0, x1 - ex1, ym, ye - 2.5, 'trim:0.82');
    Y.lap(K, S.l, 0, zu - z0, ym, ye - 2.5, 'trim:0.82'); Y.lap(K, S.r, 0, zu - z0, ym, ye - 2.5, 'trim:0.82');
    Y.gable(K, { cz: (zu + z0) / 2, w: 60, d: (zu - z0) / 2, y: ye, h: 15, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    Y.chim(K, -44, -6, 7, 6, ye - 6, ye + 16, '#8c4130');
    // the front windows: the main floor's, with shutters; a small window low in the lower level
    for (const x of [-48, -30]) Y.win(K, fu, x - x0, 26, 15, 13, { sh: '#2f3434', mu: 'col' });
    for (const x of [22, 46]) Y.win(K, fu2, x - ex1, 26, 15, 13, { sh: '#2f3434', mu: 'col' });
    const fl = Y.face([x0, zl], [x1, zl]);
    Y.win(K, fl, -38 - x0, 7, 20, 8, { mu: 0 });
    // the entry: the door at the half landing, a concrete stoop with steps, a hood over it and a lamp
    const fe = Y.face([ex0, zl], [ex1, zl]);
    Y.door(K, fe, 10, 9, 9, 20, { c: '#2e3a4a', sl: 1 });
    K.box(ex0 - 2, 0, zl, ex1 + 2, 9, zl + 10, '#b8b2a6');
    for (let k = 0; k < 3; k++) K.box(ex0 + 1, 0, zl + 10 + k * 3, ex1 - 1, 9 - (k + 1) * 3, zl + 13 + k * 3, '#b0aa9e');
    Y.gable(K, { al: 'z', cx: (ex0 + ex1) / 2, cz: zl + 2.5, w: 11, d: 7, y: 31, h: 5, roof: 'roof', end: '#efece4', ov: 1.5, rk: 2, fa: '#efece4', nb: 1 });
    for (const s of [-1, 1]) Y.rail(K, (ex0 + ex1) / 2 + s * 11, zl + 1, (ex0 + ex1) / 2 + s * 11, zl + 18, 9, 9, '#2a2a2a', 3);
    // the garage door in the lower level, at the right
    Y.gdoor(K, fl, 35 - x0, 38, 17.5, '#ece8de', 1);
    // sides and back: windows, the back door onto a deck on posts
    Y.win(K, S.l, 30, 26, 13, 12, { mu: 'dh' }); Y.win(K, S.r, 26, 26, 13, 12, { mu: 'dh' });
    for (const x of [-46, 28, 46]) Y.win(K, S.b, x1 - x, 26, 15, 12, { mu: 'dh' });
    Y.door(K, S.b, x1 + 8, ym, 12, 20, { c: '#e8e4da' });
    const dz0 = -48, dz1 = z0;
    K.box(-34, ym - 2, dz0, 6, ym, dz1, '#8a6a4c');
    for (const [x, z] of [[-33, dz0 + 1], [5, dz0 + 1], [-33, dz1 - 2], [5, dz1 - 2]]) K.box(x - 1, 0, z - 1, x + 1, ym - 2, z + 1, '#7a5a40', 0, 'tb');
    Y.rail(K, -34, dz0 + 0.8, 6, dz0 + 0.8, ym, 9, '#8a6a4c', 10); Y.rail(K, -33.2, dz0, -33.2, dz1, ym, 9, '#8a6a4c', 5); Y.rail(K, 5.2, dz0, 5.2, dz1 - 8, ym, 9, '#8a6a4c', 3);
    for (let k = 0; k < 6; k++) K.box(5 + k * 3, 0, dz1 - 8, 8 + k * 3, ym - 2 - k * 3, dz1 - 1, '#7a5a40');
    for (const [x, v] of [[-54, 0], [-44, 1], [-26, 0], [10, 1]]) Y.bush(K, x, zl + 4, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, 7.5, 60, 35.5, 44, 15, 'x', 'trim', 'roof');
    Y.pan(K, Y.face([-60, 43], [60, 43]), 60, 0, 120, 20, 0.4, 'wall');
    Y.pan(K, Y.face([-60, 43], [60, 43]), 95, 0, 38, 17.5, 0.8, '#ece8de');
  },
});

// Split-level: a one-storey living wing at the left with a bay window, and a two-storey wing at the right a half
// level up and down from it: brick below with the garage, sided above, standing out a little over the brick
bldDesign('sco_split_level', {
  area: 'southcounty', w: 150, d: 92, h: 62, weight: 2, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, z0 = -42, tx0 = -8, tx1 = 73, zl = 34, zu = 39, ym = 22, yt = 46, lx0 = -73, lz1 = 40, lye = 28;
    const tc = (tx0 + tx1) / 2, tw = (tx1 - tx0) / 2;
    // the two-storey wing
    K.ring(K.rect(tw, (zl - z0) / 2, tc, (zl + z0) / 2), 0, ym, 'wall', 0);
    K.ring(K.rect(tw, (zu - z0) / 2, tc, (zu + z0) / 2), ym, yt, 'trim', 0);
    K.cap(K.rect(tw, (zu - zl) / 2, tc, (zu + zl) / 2), ym, 'trim:0.7', false);
    const TU = Y.faces(tx0, tx1, z0, zu), TL = Y.face([tx0, zl], [tx1, zl]);
    Y.lap(K, TU.f, 0, tx1 - tx0, ym, yt, 'trim:0.82'); Y.lap(K, TU.r, 0, zu - z0, ym, yt, 'trim:0.82'); Y.lap(K, TU.b, 0, tx1 - tx0, ym, yt, 'trim:0.82');
    Y.gable(K, { cx: tc, cz: (zu + z0) / 2, w: tw, d: (zu - z0) / 2, y: yt, h: 17, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    for (const x of [8, 32, 56]) Y.win(K, TU.f, x - tx0, 27, 15, 12, { sh: 'roof:0.7', mu: 'col' });
    Y.gdoor(K, TL, 46, 36, 17.5, '#ece8de');
    Y.win(K, TL, 12, 6, 18, 10, { mu: 'dh' });
    Y.win(K, TU.r, 30, 27, 13, 12, { mu: 'dh' }); Y.win(K, TU.b, 40, 27, 15, 12, { mu: 'dh' });
    // the living wing: brick, its gable end to the left, a bay window to the street
    const lc = (lx0 + tx0) / 2, lw = (tx0 - lx0) / 2;
    K.ring(K.rect(lw, (lz1 - z0) / 2, lc, (lz1 + z0) / 2), 0, lye, 'wall', 0);
    K.ring(K.rect(lw + 0.6, (lz1 - z0) / 2 + 0.6, lc, (lz1 + z0) / 2), 0, 5, '#a8a196', 0);
    Y.gable(K, { cx: lc, cz: (lz1 + z0) / 2, w: lw, d: (lz1 - z0) / 2, y: lye, h: 17, roof: 'roof', end: 'wall', ov: 4, rk: 3, fa: '#efece4', nf: 1 });
    Y.chim(K, -56, -22, 8, 7, 30, 52, '#8c4130');
    const LF = Y.faces(lx0, tx0, z0, lz1);
    // (the bay: a box standing out from the wall, glass on three sides over a brick base, with its own roof)
    const bx0 = -62, bx1 = -32, bz = lz1 + 6;
    K.ring(K.rect((bx1 - bx0) / 2, 3, (bx0 + bx1) / 2, lz1 + 3), 0, 9, 'wall', 0);
    K.ring(K.rect((bx1 - bx0) / 2, 3, (bx0 + bx1) / 2, lz1 + 3), 9, 24, '#efece4', 0);
    const BF = Y.faces(bx0, bx1, lz1, bz);
    Y.pan(K, BF.f, 15, 10.5, 26, 12, 0.5, '#26323d', 3); for (const u of [6.5, 15, 23.5]) Y.pan(K, BF.f, u, 10.5, 0.9, 12, 1.0, '#efece4');
    Y.pan(K, BF.l, 3, 10.5, 4, 12, 0.5, '#26323d', 3); Y.pan(K, BF.r, 3, 10.5, 4, 12, 0.5, '#26323d', 3);
    K.box(bx0 - 1, 24, lz1, bx1 + 1, 25, bz + 1, '#efece4');
    Y.quad(K, [bx0 - 1, 25, bz + 1], [bx1 + 1, 25, bz + 1], [bx1 + 1, 29, lz1], [bx0 - 1, 29, lz1], 'roof', [0, 1, 0.6]);
    for (const s of [-1, 1]) Y.tri(K, [s < 0 ? bx0 - 1 : bx1 + 1, 25, bz + 1], [s < 0 ? bx0 - 1 : bx1 + 1, 25, lz1], [s < 0 ? bx0 - 1 : bx1 + 1, 29, lz1], 'roof:0.8', [s, 0, 0]);
    // the front door at the corner where the wings meet, up two steps
    Y.door(K, LF.f, tx0 - lx0 - 14, 5, 9, 20, { c: '#6a2c24' });
    K.box(tx0 - 24, 0, lz1, tx0 - 4, 5, lz1 + 8, '#b8b2a6'); K.box(tx0 - 22, 0, lz1 + 8, tx0 - 6, 2.5, lz1 + 11, '#b0aa9e');
    K.box(tx0 - 3, 14, lz1, tx0 - 1.5, 18, lz1 + 1.4, '#d8c88a', 16);
    Y.win(K, LF.l, 40, 10, 14, 11, { mu: 'dh' }); Y.win(K, LF.b, 20, 11, 18, 10, { mu: 'dh' }); Y.win(K, LF.b, 48, 12, 12, 9, { mu: 'dh' });
    for (const [x, v] of [[-70, 0], [-26, 1], [0, 0], [8, 1]]) Y.bush(K, x, x < -20 ? lz1 + 4 : zl + 4, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 32.5, -1.5, 40.5, 40.5, 46, 17, 'x', 'trim', 'roof');
    Y.pan(K, Y.face([-8, 39], [73, 39]), 0, 0, 81, 22, 0.4, 'wall');
    Y.lowG(K, -40.5, -1, 32.5, 41, 28, 17, 'x', 'wall', 'roof');
    Y.pan(K, Y.face([-8, 39], [73, 39]), 46, 0, 36, 17.5, 0.8, '#ece8de');
  },
});

// 1980s two-storey colonial: brick front with black shutters and a pedimented door, vinyl siding on the sides and
// back, a brick chimney up the left gable end, and a side-entry two-car garage wing at the right
bldDesign('sco_colonial', {
  area: 'southcounty', w: 176, d: 92, h: 78, weight: 2, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -80, x1 = 34, z0 = -38, z1 = 36, y1 = 30, ye = 56, gx1 = 86, gz0 = -32, gz1 = 30;
    const S = Y.walls(K, x0, x1, z0, z1, 0, ye, 'wall', 'trim', 'trim', 'trim');
    for (const [f, l] of [[S.l, z1 - z0], [S.b, x1 - x0]]) Y.lap(K, f, 0, l, 4, ye, 'trim:0.84');
    K.band(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z1 + z0) / 2), 0, 3.5, 0.5, '#a8a196');
    // a frieze board under the eaves and a corner board at each end of the brick
    Y.blk(K, S.f, 0, x1 - x0, ye - 4, ye, 0, 0.8, '#efece4');
    for (const u of [0, x1 - x0]) Y.blk(K, S.f, u - (u ? 2.4 : 0), u + (u ? 0 : 2.4), 0, ye - 4, 0, 1.0, 'wall:0.9');
    Y.gable(K, { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: (x1 - x0) / 2, d: (z1 - z0) / 2, y: ye, h: 22, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    // the chimney: brick, up the outside of the left gable end, stepping in at the shoulders
    K.box(x0 - 7, 0, -7, x0, 46, 7, '#8c4130', 0, 'b'); K.box(x0 - 6, 46, -5, x0 - 0.5, 84, 5, '#8c4130', 0, 'b');
    Y.quad(K, [x0 - 7, 46, -7], [x0 - 7, 46, 7], [x0 - 6, 48, 5], [x0 - 6, 48, -5], '#7d3a2a', [-1, 1, 0]);
    K.box(x0 - 7, 84, -6, x0 + 0.5, 85.6, 6, '#8f8a82', 0, 'b'); K.box(x0 - 5, 85.6, -2, x0 - 2, 89, 2, '#3a3634', 0, 'b');
    // five bays across the front: the door in the middle bay, windows with black shutters and brick lintels
    const xs = [-68, -45, -23, 0, 22];
    xs.forEach((x, k) => { if (k !== 2) Y.win(K, S.f, x - x0, 9, 13, 15, { sh: '#22262a', mu: 'col', hd: 'wall:0.8' }); Y.win(K, S.f, x - x0, 36, 13, 13, { sh: '#22262a', mu: 'col', hd: 'wall:0.8' }); });
    Y.door(K, S.f, -23 - x0, 3.5, 9.5, 20.5, { c: '#24303a', sl: 1, ped: 'gable' });
    K.box(-38, 0, z1, -8, 3.5, z1 + 8, '#b8b2a6'); K.box(-34, 0, z1 + 8, -12, 1.8, z1 + 11, '#b0aa9e');
    K.box(-8, 14, z1, -6.5, 18, z1 + 1.4, '#d8c88a', 16);
    // sides and back
    for (const u of [20, 52]) { Y.win(K, S.l, u, 36, 12, 13, { mu: 'col' }); }
    Y.win(K, S.l, 52, 9, 12, 14, { mu: 'col' });
    for (const x of [-60, -30, 10]) { Y.win(K, S.b, x1 - x, 36, 13, 13, { mu: 'col' }); }
    Y.win(K, S.b, x1 + 60, 9, 13, 14, { mu: 'col' }); Y.door(K, S.b, x1 + 24, 3, 18, 20, { c: '#26323d' });
    // the garage wing: one storey, its gable over the two doors on its right side, brick front with two windows
    const G = Y.walls(K, x1, gx1, gz0, gz1, 0, 26, 'wall', 'trim', 'trim', 'trim');
    Y.lap(K, G.r, 0, gz1 - gz0, 2, 26, 'trim:0.84'); Y.lap(K, G.b, 0, gx1 - x1, 2, 26, 'trim:0.84');
    Y.gable(K, { cx: (x1 + gx1) / 2 + 1.5, cz: (gz0 + gz1) / 2, w: (gx1 - x1) / 2 + 1.5, d: (gz1 - gz0) / 2, y: 26, h: 18, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4', nb: 1 });
    Y.gdoor(K, G.r, 17, 22, 17.5, '#ece8de', 1); Y.gdoor(K, G.r, 46, 22, 17.5, '#ece8de', 1);
    for (const x of [48, 72]) Y.win(K, G.f, x - x1, 9, 12, 12, { sh: '#22262a', mu: 'col' });
    for (const [x, v] of [[-74, 0], [-62, 1], [-50, 0], [-6, 1], [6, 0], [18, 1], [44, 0], [60, 1], [76, 0]]) Y.bush(K, x, (x > x1 ? gz1 : z1) + 4, 4.5, 7, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, -23, -1, 57, 37, 56, 22, 'x', 'trim', 'roof');
    Y.pan(K, Y.face([-80, 36], [34, 36]), 57, 0, 114, 56, 0.4, 'wall');
    Y.lowG(K, 60, -1, 26, 31, 26, 18, 'x', 'trim', 'roof');
    K.box(-87, 0, -7, -80, 86, 7, '#8c4130');
  },
});

// Lemay and Affton brick bungalow (1920s to 1940s): a narrow brick house with its gable to the street, the gable
// sided, a front porch under its own small gable on brick piers, a side chimney
bldDesign('sco_bungalow', {
  area: 'southcounty', w: 80, d: 110, h: 52, weight: 1.6, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -37, x1 = 37, z0 = -52, z1 = 36, ye = 26, pz1 = 54, px0 = -37, px1 = 9;
    const S = Y.faces(x0, x1, z0, z1);
    K.ring(K.rect(37, 44, 0, -8), 0, ye, 'wall', 0);
    K.ring(K.rect(37.6, 44.6, 0, -8), 0, 5, 'wall:0.8', 0);
    Y.gable(K, { al: 'z', cz: -8, w: 37, d: 44, y: ye, h: 24, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    // the front gable: sided, with a louvred attic vent
    for (let y = ye + 4; y < ye + 20; y += 4) { const hw = 37 * (1 - (y - ye) / 24) - 1; Y.pan(K, S.f, 37, y, hw * 2, 0.6, 0.25, 'trim:0.82'); }
    Y.pan(K, S.f, 37, ye + 7, 10, 8, 0.6, '#efece4'); for (let k = 0; k < 4; k++) Y.pan(K, S.f, 37, ye + 8 + k * 1.7, 8, 0.7, 1.1, '#5a5650');
    // the porch: a concrete floor on a brick base, brick piers with short white posts, a small gable roof
    K.box(px0, 0, z1, px1, 5, pz1 - 2, 'wall:0.85');
    K.box(px0 + 0.5, 5, z1, px1 - 0.5, 5.6, pz1 - 2.5, '#b8b2a6');
    for (let k = 0; k < 3; k++) K.box(-22 + k * 0, 0, pz1 - 2 + k * 0, -8, 5 - (k + 1) * 1.6, pz1 + 1 + k * 2.6 - 0, '#b0aa9e');
    for (const x of [px0 + 3, px1 - 3]) { K.box(x - 3, 5, pz1 - 6, x + 3, 13, pz1 - 2, 'wall:0.9'); K.box(x - 3.4, 13, pz1 - 6.4, x + 3.4, 14, pz1 - 1.6, '#b8b2a6'); Y.post(K, x, pz1 - 4, 1.6, 14, 25, '#efece4'); }
    Y.rail(K, px0 + 6, pz1 - 4, -22, pz1 - 4, 5, 9, '#efece4', 4); Y.rail(K, -8, pz1 - 4, px1 - 6, pz1 - 4, 5, 9, '#efece4', 4);
    K.box(px0, 24, pz1 - 6, px1, 26, pz1 - 2, '#efece4');
    Y.gable(K, { al: 'z', cx: (px0 + px1) / 2, cz: (z1 + pz1) / 2 - 1, w: (px1 - px0) / 2, d: (pz1 - z1) / 2 - 1, y: 26, h: 11, roof: 'roof', end: 'trim', ov: 2, rk: 2, fa: '#efece4', nb: 1 });
    Y.door(K, S.f, -16 - x0, 5, 9, 20, { c: '#5a3424' });
    Y.win(K, S.f, -28 - x0, 9, 10, 13, { mu: 'dh', si: 0 });
    // a pair of windows to the right of the porch, with a brick sill
    for (const x of [17, 28]) Y.win(K, S.f, x - x0, 9, 9, 14, { mu: 'dh', si: 'wall:0.8' });
    // the side chimney and the side and back windows
    K.box(x1, 0, -14, x1 + 3, 40, -4, '#8c4130', 0, 'b'); K.box(x1 - 4, 40, -14, x1 + 3, 58, -4, '#8c4130', 0, 'b'); K.box(x1 - 4.5, 58, -14.5, x1 + 3.5, 59.5, -3.5, '#8f8a82', 0, 'b');
    for (const u of [10, 30, 64, 78]) Y.win(K, S.r, u, 9, 9, 13, { mu: 'dh', si: 'wall:0.8' });
    for (const u of [12, 34, 56, 76]) Y.win(K, S.l, u, 9, 9, 13, { mu: 'dh', si: 'wall:0.8' });
    Y.win(K, S.b, 20, 12, 12, 10, { mu: 'dh' }); Y.door(K, S.b, 52, 3, 9, 20, { c: '#e8e4da' });
    for (const [x, v] of [[19, 0], [31, 1]]) Y.bush(K, x, z1 + 4, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -8, 37, 44, 26, 24, 'z', 'wall', 'roof');
    K.box(-37, 0, 36, 9, 5, 52, 'wall:0.85');
    Y.quad(K, [-38, 25, 54], [10, 25, 54], [10, 36, 36], [-38, 36, 36], 'roof', [0, 1, 1]);
  },
});

// Minimal traditional (1940s and early 50s, Affton): a small brick house under a side gable, a front-facing
// gable wing at the right, a big brick chimney on the front beside the door, a picture window
bldDesign('sco_min_traditional', {
  area: 'southcounty', w: 98, d: 80, h: 40, weight: 1.5, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -47, x1 = 47, z0 = -32, z1 = 24, ye = 24, bx0 = 9, bx1 = 41, bz1 = 34;
    const S = Y.faces(x0, x1, z0, z1);
    K.ring(K.rect(47, 28, 0, -4), 0, ye, 'wall', 0);
    K.ring(K.rect(47.6, 28.6, 0, -4), 0, 3, '#a8a196', 0);
    Y.gable(K, { cz: -4, w: 47, d: 28, y: ye, h: 14, roof: 'roof', end: 'trim', ov: 3, rk: 2.5, fa: '#efece4' });
    // the front wing, its gable to the street, sided in the gable
    K.ring(K.rect((bx1 - bx0) / 2, (bz1 - 16) / 2, (bx0 + bx1) / 2, (bz1 + 16) / 2), 0, ye, 'wall', 0);
    Y.gable(K, { al: 'z', cx: (bx0 + bx1) / 2, cz: 17, w: (bx1 - bx0) / 2, d: 17, y: ye, h: 9, roof: 'roof', end: 'trim', ov: 3, rk: 2.5, fa: '#efece4', nb: 1 });
    const B = Y.faces(bx0, bx1, 16, bz1);
    Y.win(K, B.f, 16, 9, 18, 13, { mu: 'col', sh: 'roof:0.75' });
    Y.pan(K, B.f, 16, ye + 2.5, 6, 3.5, 0.6, '#5a5650');
    // the chimney on the front wall left of the door, wide at the bottom and stepping in
    K.box(-27, 0, z1, -15, 20, z1 + 5, '#8c4130', 0, 'b'); K.box(-25, 20, z1, -17, 44, z1 + 4, '#8c4130', 0, 'b');
    Y.quad(K, [-27, 20, z1 + 5], [-15, 20, z1 + 5], [-17, 23, z1 + 4], [-25, 23, z1 + 4], '#7d3a2a', [0, 1, 1]);
    K.box(-25.6, 44, z1 - 0.6, -16.4, 45.6, z1 + 4.6, '#8f8a82', 0, 'b'); K.box(-22.5, 45.6, z1 + 0.5, -19.5, 48, z1 + 3.5, '#3a3634', 0, 'b');
    // the door with a small stoop and an iron rail, the picture window at the left
    Y.door(K, S.f, -4 - x0, 3, 9, 20, { c: '#2e4a3a' });
    K.box(-12, 0, z1, 4, 3, z1 + 7, '#b8b2a6'); Y.rail(K, 3.5, z1 + 1, 3.5, z1 + 7, 3, 9, '#2a2a2a', 2);
    Y.win(K, S.f, -36 - x0, 8, 16, 14, { mu: 'pic', sh: 'roof:0.75' });
    for (const u of [14, 40]) Y.win(K, S.l, u, 10, 10, 12, { mu: 'dh' });
    for (const u of [12, 36]) Y.win(K, S.r, u, 10, 10, 12, { mu: 'dh' });
    for (const x of [-30, 20]) Y.win(K, S.b, x1 - x, 12, 12, 10, { mu: 'dh' });
    Y.door(K, S.b, x1 + 2, 3, 9, 20, { c: '#e8e4da' });
    for (const [x, v] of [[-42, 0], [-31, 1], [14, 0], [36, 1]]) Y.bush(K, x, (x > bx0 ? bz1 : z1) + 4, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -4, 47, 28, 24, 14, 'x', 'wall', 'roof');
    Y.lowG(K, 25, 25, 16, 9, 24, 9, 'z', 'wall', 'roof');
    K.box(-25, 0, 24, -17, 44, 28, '#8c4130');
  },
});

// 1970s brick apartment building (Mehlville, Oakville): eight flats over a half-sunk garden level, a glass stair
// hall in the middle under a little gable, wooden balconies with sliding doors, wall air conditioners, and a
// shingled mansard round a flat roof
bldDesign('sco_apartments', {
  area: 'southcounty', w: 176, d: 108, h: 74, weight: 1.1, palette: { wall: ['#94452f', '#6e4a36', '#8a3e2c', '#a5533a', '#7d4a38', '#b8916a'], trim: ['#e8e4da'], roof: ['#3a3a3c', '#4a4440', '#55504b', '#5e4636'] },
  make: K => {
    const Y = STL_BY, x0 = -86, x1 = 86, z0 = -50, z1 = 40, ye = 66, ez = 34, ex = 13;
    // the walls, the entry bay set back in the middle of the front
    K.ring([[x0, z1], [-ex, z1], [-ex, ez], [ex, ez], [ex, z1], [x1, z1], [x1, z0], [x0, z0]], 0, ye, 'wall', 0);
    K.ring(K.rect(86.6, 45.6, 0, -5), 0, 3, '#a8a196', 0);
    // the mansard: a shingled slope from the wall tops in to a flat roof, with a white fascia
    K.ring(K.rect(88.5, 47.5, 0, -5), ye - 2.5, ye, '#e8e4da', 0); K.cap(K.rect(88.5, 47.5, 0, -5), ye - 2.5, '#c8c4ba', false);
    K.loft(K.rect(88.5, 47.5, 0, -5), ye, K.rect(83, 42, 0, -5), ye + 9, 'roof');
    K.cap(K.rect(83, 42, 0, -5), ye + 9, '#5a5c60');
    K.box(-50, ye + 9, -30, -38, ye + 14, -20, '#9a9c98'); K.box(30, ye + 9, -10, 42, ye + 14, 0, '#9a9c98');
    const S = Y.faces(x0, x1, z0, z1), E = Y.face([-ex, ez], [ex, ez]);
    // the stair hall: tall glass, a door at the foot, a small gable canopy and steps
    Y.pan(K, E, ex, 26, 18, 34, 0.5, '#e8e4da'); Y.pan(K, E, ex, 27, 16, 32, 1.0, '#2b3843', 3);
    for (const y of [40]) Y.pan(K, E, ex, y, 16, 1.4, 1.5, '#e8e4da');
    Y.door(K, E, ex, 0, 12, 21, { c: '#3a3a3a', fr: '#e8e4da' });
    Y.gable(K, { al: 'z', cz: ez + 4, w: 12, d: 6, y: 23, h: 6, roof: 'roof', end: '#e8e4da', ov: 1, rk: 1.5, fa: '#e8e4da', nb: 1 });
    for (const s of [-1, 1]) K.box(s * 10.5 - 1, 0, ez + 8.5, s * 10.5 + 1, 23, ez + 10.5, '#e8e4da', 0, 'tb');
    K.box(-ex, 0, ez, ex, 1.2, z1 + 8, '#b8b2a6');
    // the flats: a window and a balcony with a sliding door for each, on two floors over the garden level
    for (const [y, fl] of [[14, 1], [40, 2]]) {
      for (const sx of [-1, 1]) {
        const bx = sx * 46;
        Y.pan(K, S.f, bx - x0, y + 1, 20, 21, 0.5, '#e8e4da'); Y.pan(K, S.f, bx - x0, y + 2, 18, 19, 1.0, '#2b3843', 3); Y.pan(K, S.f, bx - x0, y + 2, 1.0, 19, 1.5, '#e8e4da');
        K.box(bx - 17, y - 1.5, z1, bx + 17, y, z1 + 10, '#8a6a4c');
        Y.rail(K, bx - 17, z1 + 9.3, bx + 17, z1 + 9.3, y, 10, '#6a4a34', 7);
        for (const s of [-1, 1]) Y.rail(K, bx + s * 16.3, z1, bx + s * 16.3, z1 + 9.3, y, 10, '#6a4a34', 3);
        if (fl === 1) for (const s of [-1, 1]) K.box(bx + s * 16 - 1, 0, z1 + 8, bx + s * 16 + 1, y - 1.5, z1 + 10, '#6a4a34', 0, 'tb');
        for (const wx of [sx * 76, sx * 24]) {
          Y.win(K, S.f, wx - x0, y + 7, 15, 10, { mu: 'dh', fr: '#e8e4da', si: '#c8c2b6' });
          K.box(wx - 4, y + 2, z1, wx + 4, y + 5, z1 + 2.5, '#a4a6a2');
        }
      }
      // side and back windows
      for (const u of [16, 44, 72]) Y.win(K, S.l, u, y + 7, 13, 10, { mu: 'dh', fr: '#e8e4da' });
      for (const u of [16, 44, 72]) Y.win(K, S.r, u, y + 7, 13, 10, { mu: 'dh', fr: '#e8e4da' });
      for (const x of [-70, -40, -14, 14, 40, 70]) Y.win(K, S.b, x1 - x, y + 7, 13, 10, { mu: 'dh', fr: '#e8e4da', si: 0 });
    }
    // the garden flats' small high windows
    for (const x of [-76, -46, -24, 24, 46, 76]) Y.win(K, S.f, x - x0, 4, 14, 7, { mu: 0, fr: '#e8e4da', si: 0 });
    for (const x of [-70, -14, 40]) Y.win(K, S.b, x1 - x, 4, 14, 7, { mu: 0, fr: '#e8e4da', si: 0 });
    Y.door(K, S.b, x1, 0, 10, 20, { c: '#3a3a3a', fr: '#e8e4da' });
    for (const [x, v] of [[-80, 0], [-66, 1], [-26, 0], [-18, 1], [18, 0], [26, 1], [66, 0], [80, 1]]) Y.bush(K, x, z1 + 4, 4.5, 6, v);
  },
  low: K => {
    K.ring(K.rect(86, 45, 0, -5), 0, 66, 'wall', 0);
    K.loft(K.rect(88.5, 47.5, 0, -5), 66, K.rect(83, 42, 0, -5), 75, 'roof', 0, '#5a5c60');
    for (const sx of [-1, 1]) for (const y of [14, 40]) K.box(sx * 46 - 17, y - 1.5, 40, sx * 46 + 17, y + 8, 50, '#7a5a40');
  },
});

// Condominium townhouse row (1970s and 80s): four two-storey units under one long roof, brick and siding fronts
// taking turns, brick fire walls standing up through the roof between them, each door under a small hood, and
// fenced patios at the back
bldDesign('sco_townhouses', {
  area: 'southcounty', w: 176, d: 100, h: 70, weight: 0.8, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -88, x1 = 88, z0 = -38, z1 = 34, ye = 50, uw = 44;
    const S = Y.walls(K, x0, x1, z0, z1, 0, ye, 'trim', 'trim', 'trim', 'trim');
    Y.lap(K, S.l, 0, z1 - z0, 3, ye, 'trim:0.84'); Y.lap(K, S.r, 0, z1 - z0, 3, ye, 'trim:0.84'); Y.lap(K, S.b, 0, x1 - x0, 3, ye, 'trim:0.84');
    K.band(K.rect(88, 36, 0, -2), 0, 3, 0.5, '#a8a196');
    Y.gable(K, { cz: -2, w: 88, d: 36, y: ye, h: 20, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    for (let k = 0; k < 4; k++) {
      const ux0 = x0 + k * uw, uc = ux0 + uw / 2, brick = k % 2 === 0, mir = k % 2 ? 1 : -1;
      // the unit's front: brick, or siding with lap lines
      if (brick) Y.pan(K, S.f, uc - x0, 0, uw - 3, ye, 0.3, 'wall'); else Y.lap(K, S.f, ux0 - x0 + 1.5, ux0 - x0 + uw - 1.5, 3, ye, 'trim:0.84');
      const dx = uc + mir * 11;
      Y.door(K, S.f, dx - x0, 3, 9, 20, { c: ['#24303a', '#6a2c24', '#2e4a3a', '#3a3a3a'][k] });
      Y.shed(K, dx - 9, dx + 9, z1, z1 + 6, 26, 29, 'roof', '#efece4');
      for (const s of [-1, 1]) K.box(dx + s * 8.5 - 0.5, 24.5, z1 + 0.5, dx + s * 8.5 + 0.5, 26, z1 + 5.5, '#efece4');
      K.box(dx - 8, 0, z1, dx + 8, 3, z1 + 6, '#b8b2a6');
      Y.win(K, S.f, uc - mir * 9 - x0, 8, 16, 14, { mu: 'col', sh: brick ? '#22262a' : 0 });
      for (const s of [-1, 1]) Y.win(K, S.f, uc + s * 10 - x0, 34, 11, 11, { mu: 'col', sh: brick ? '#22262a' : 0 });
      K.box(dx + mir * 6.5 - 0.8, 13, z1, dx + mir * 6.5 + 0.8, 17, z1 + 1.4, '#d8c88a', 16);
      // the back: a patio door, a window up, a privacy fence round the patio
      Y.pan(K, S.b, x1 - uc, 3, 18, 20, 0.5, '#efece4'); Y.pan(K, S.b, x1 - uc, 4, 16, 18.5, 1.0, '#2b3843', 3);
      Y.win(K, S.b, x1 - uc, 34, 12, 11, { mu: 'col' });
      Y.bush(K, uc - mir * 9, z1 + 4, 5, 6, k % 2);
    }
    // the patio fences, one between each pair of units and at the ends
    for (let k = 0; k <= 4; k++) { const x = x0 + k * uw + (k === 0 ? 1 : k === 4 ? -1 : 0); K.box(x - 0.8, 0, -50, x + 0.8, 14, z0, '#9a7a58'); }
    K.box(x0 + 1, 0, -50.8, x1 - 1, 14, -49.2, '#9a7a58');
    for (let k = 0; k < 4; k++) K.box(x0 + k * uw + 18, 0, -51, x0 + k * uw + 26, 13, -50.6, '#8a6a4a');
    // the fire walls: brick, a little proud of the front and up through the roof with a cap following its slope
    for (let k = 1; k < 4; k++) {
      const x = x0 + k * uw;
      K.box(x - 1.5, 0, z0 - 0.6, x + 1.5, ye, z1 + 1.5, 'wall:0.9', 0, 'b');
      Y.gable(K, { cx: x, cz: -2, w: 1.5, d: 37.2, y: ye + 1.2, h: 20.6, roof: '#8f8a82', end: 'wall:0.9', ov: 0, rk: 0.5, fa: 'wall:0.9', so: 'wall:0.8' });
      Y.quad(K, [x - 1.5, ye, z1 + 1.5], [x + 1.5, ye, z1 + 1.5], [x + 1.5, ye + 1.2, z1 + 1.5], [x - 1.5, ye + 1.2, z1 + 1.5], 'wall:0.9', [0, 0, 1]);
    }
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -2, 88, 36, 50, 20, 'x', 'trim', 'roof');
    for (const x of [-66, 22]) Y.pan(K, Y.face([-88, 34], [88, 34]), x + 88, 0, 41, 50, 0.4, 'wall');
  },
});

// 1970s L-shaped ranch: a long side-gable wing with a covered front porch on wooden posts, a front-facing gable
// wing at the left and the two-car garage at the right; brick to the window sills, siding above
bldDesign('sco_l_ranch', {
  area: 'southcounty', w: 168, d: 100, h: 46, weight: 1.6, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, ye = 26, mx0 = -40, mx1 = 84, mz0 = -42, mz1 = 18, wx0 = -84, wx1 = -38, wz1 = 44;
    // (brick up to the sills, siding above, a little ledge between them)
    const twoTone = (x0, x1, z0, z1) => {
      K.ring(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), 0, 10, 'wall', 0);
      K.ring(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), 10, ye, 'trim', 0);
      K.band(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), 9.4, 1.2, 0.8, '#b8b2a6');
      const F = Y.faces(x0, x1, z0, z1);
      for (const [f, l] of [[F.f, x1 - x0], [F.r, z1 - z0], [F.b, x1 - x0], [F.l, z1 - z0]]) Y.lap(K, f, 0, l, 10.6, ye, 'trim:0.84');
      return F;
    };
    const M = twoTone(mx0, mx1, mz0, mz1), W = twoTone(wx0, wx1, mz0, wz1);
    Y.gable(K, { cx: (mx0 + mx1) / 2, cz: (mz0 + mz1) / 2, w: (mx1 - mx0) / 2, d: (mz1 - mz0) / 2, y: ye, h: 13, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4', nb: 1 });
    Y.gable(K, { al: 'z', cx: (wx0 + wx1) / 2, cz: (mz0 + wz1) / 2, w: (wx1 - wx0) / 2, d: (wz1 - mz0) / 2, y: ye, h: 15, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    Y.chim(K, -6, -26, 9, 7, 26, 46, '#8c4130');
    // the porch: a lean-to roof from under the main eave, four posts, a concrete floor
    Y.shed(K, mx0, 34, mz1, mz1 + 18, 22, 26, 'roof', '#efece4');
    K.box(mx0, 0, mz1, 34, 2.5, mz1 + 16, '#b8b2a6');
    for (const x of [-34, -12, 10, 31]) Y.post(K, x, mz1 + 14, 1.8, 2.5, 21, '#efece4');
    Y.door(K, M.f, -18 - mx0, 2.5, 9, 20, { c: '#6a2c24', sl: 1 });
    Y.win(K, M.f, 4 - mx0, 10.5, 24, 12, { mu: 'col', sh: 'roof:0.7', si: 0 });
    Y.win(K, M.f, -32 - mx0, 12, 8, 10, { mu: 'col', si: 0 });
    // the garage: a wide door at the right end of the long wing, a lamp and a side window
    Y.gdoor(K, M.f, 61 - mx0, 40, 18, '#ece8de');
    K.box(38, 15, mz1, 40, 19, mz1 + 1.6, '#d8c88a', 16);
    Y.win(K, M.r, 30, 13, 10, 9, { mu: 0 });
    // the bedroom wing: a pair of windows to the street, sided gable over them; side and back windows
    for (const x of [-70, -52]) Y.win(K, W.f, x - wx0, 12, 12, 11, { mu: 'col', sh: 'roof:0.7' });
    Y.pan(K, W.f, 23, ye + 4, 6, 6, 0.6, '#5a5650');
    for (const u of [20, 50, 70]) Y.win(K, W.l, u, 12, 12, 11, { mu: 'col' });
    for (const x of [-12, 14]) Y.win(K, M.b, mx1 - x, 13, 13, 10, { mu: 'col' });
    Y.door(K, M.b, mx1 + 26, 2, 16, 20, { c: '#26323d' });
    Y.win(K, W.b, 23, 13, 13, 10, { mu: 'col' });
    for (const [x, z, v] of [[-76, wz1, 0], [-64, wz1, 1], [-46, wz1, 0], [-28, mz1, 1], [0, mz1, 0], [24, mz1, 1]]) Y.bush(K, x, z + 4, 4.5, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 22, -12, 62, 30, 26, 13, 'x', 'trim', 'roof');
    Y.lowG(K, -61, 1, 23, 43, 26, 15, 'z', 'trim', 'roof');
    Y.quad(K, [-40, 22, 36], [34, 22, 36], [34, 26, 18], [-40, 26, 18], 'roof', [0, 1, 1]);
  },
});

// Frame cottage on the river bluffs (Lemay, the Meramec): an older, small one-and-a-half-storey house with a steep
// roof, lap siding, a full-width front porch with turned posts and a railing, on a low stone foundation
bldDesign('sco_frame_cottage', {
  area: 'southcounty', w: 74, d: 96, h: 52, weight: 0.7, palette: STL_BY.P.scFrame,
  make: K => {
    const Y = STL_BY, x0 = -35, x1 = 35, z0 = -44, z1 = 22, yf = 6, ye = 26, pz = 40;
    K.ring(K.rect(35.5, 33.5, 0, -11), 0, yf, '#8f8578', 0);
    K.ring(K.rect(35, 33, 0, -11), yf, ye, 'wall', 0);
    const S = Y.faces(x0, x1, z0, z1);
    for (const [f, l] of [[S.f, 70], [S.r, 66], [S.b, 70], [S.l, 66]]) Y.lap(K, f, 0, l, yf, ye, 'wall:0.84', 3.4);
    K.ring(K.rect(35.6, 33.6, 0, -11), ye - 3, ye, 'trim', 0);
    Y.gable(K, { cz: -11, w: 35, d: 33, y: ye, h: 26, roof: 'roof', end: 'wall', ov: 3, rk: 3, fa: 'trim' });
    for (const [x, s] of [[x0, -1], [x1, 1]]) for (let y = ye + 3.4; y < ye + 22; y += 3.4) { const hz = 33 * (1 - (y - ye) / 26) - 1; Y.quad(K, [x + s * 0.25, y, -11 - hz], [x + s * 0.25, y, -11 + hz], [x + s * 0.25, y + 0.6, -11 + hz], [x + s * 0.25, y + 0.6, -11 - hz], 'wall:0.84', [s, 0, 0]); }
    // windows in the gable ends upstairs
    Y.win(K, S.l, 33, ye + 4, 9, 11, { mu: 'dh', fr: 'trim' }); Y.win(K, S.r, 33, ye + 4, 9, 11, { mu: 'dh', fr: 'trim' });
    Y.chim(K, 0, -11, 7, 6, 44, 56, '#8c4130');
    // the porch: a wooden floor on stone piers, turned posts, a rail, and a lean-to roof
    K.box(x0, 0, z1, x1, yf, pz, '#8f8578'); K.box(x0 - 0.5, yf - 0.6, z1, x1 + 0.5, yf, pz + 0.5, '#9a8f80');
    for (let k = 0; k < 3; k++) K.box(-9, 0, pz + k * 2.6, 9, yf - (k + 1) * 2, pz + (k + 1) * 2.6, '#9a8f80');
    Y.shed(K, x0 - 1, x1 + 1, z1, pz + 3, 22, 27, 'roof', 'trim');
    for (const x of [x0 + 2, -10, 10, x1 - 2]) { Y.post(K, x, pz - 1.5, 1.4, yf, 21, 'trim'); K.box(x - 2, 9, pz - 3.5, x + 2, 11, pz + 0.5, 'trim'); }
    Y.rail(K, x0 + 2, pz - 1.5, -10, pz - 1.5, yf, 9, 'trim', 6); Y.rail(K, 10, pz - 1.5, x1 - 2, pz - 1.5, yf, 9, 'trim', 6);
    Y.door(K, S.f, 35, yf, 9, 20, { c: '#3a4a3a', fr: 'trim' });
    for (const x of [-23, 23]) Y.win(K, S.f, x - x0, 10, 10, 14, { mu: 'dh', fr: 'trim', sh: 'trim:0.6' });
    for (const u of [16, 46]) { Y.win(K, S.l, u, 10, 9, 13, { mu: 'dh', fr: 'trim' }); Y.win(K, S.r, u, 10, 9, 13, { mu: 'dh', fr: 'trim' }); }
    Y.win(K, S.b, 20, 11, 10, 11, { mu: 'dh', fr: 'trim' }); Y.door(K, S.b, 50, yf, 9, 19, { c: '#e8e4da', fr: 'trim' });
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -11, 35, 33, 26, 26, 'x', 'wall', 'roof');
    K.box(-35, 0, 22, 35, 6, 40, '#8f8578');
    Y.quad(K, [-36, 22, 43], [36, 22, 43], [36, 27, 22], [-36, 27, 22], 'roof', [0, 1, 1]);
  },
});

// Cape Cod (late 1940s and 50s, Affton and Lemay): a storey and a half of brick under a steep side gable, two gable
// dormers on the front, the door in the middle; a one-car garage with its gable to the street at the right
bldDesign('sco_cape_cod', {
  area: 'southcounty', w: 120, d: 84, h: 50, weight: 1.3, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -58, x1 = 18, z0 = -32, z1 = 26, ye = 22, gx1 = 58, gz1 = 20;
    K.ring(K.rect(38, 29, -20, -3), 0, ye, 'wall', 0);
    K.ring(K.rect(38.6, 29.6, -20, -3), 0, 3, '#a8a196', 0);
    const S = Y.faces(x0, x1, z0, z1);
    Y.gable(K, { cx: -20, cz: -3, w: 38, d: 29, y: ye, h: 26, roof: 'roof', end: 'trim', ov: 3, rk: 2.5, fa: '#efece4' });
    // the dormers: their fronts stand on the roof a third of the way up
    for (const x of [-40, 0]) Y.dormer(K, x, 13, -4, 8, 26, 44, 7, 'trim', 'roof', { mu: 'col', si: 0 });
    Y.chim(K, x0 + 4, -3, 8, 7, 38, 54, '#8c4130');
    Y.door(K, S.f, 38, 3, 9, 20, { c: '#24303a', ped: 'flat' });
    K.box(-28, 0, z1, -12, 3, z1 + 7, '#b8b2a6');
    for (const x of [-44, 4]) Y.win(K, S.f, x - x0, 7, 14, 13, { mu: 'col', sh: 'roof:0.75' });
    for (const u of [14, 42]) Y.win(K, S.l, u, 8, 10, 12, { mu: 'col' });
    Y.win(K, S.l, 29, ye + 6, 8, 9, { mu: 'col', si: 0 });
    for (const x of [-40, 0]) Y.win(K, S.b, x1 - x, 10, 12, 10, { mu: 'col' });
    // the garage: lower, set back a little, its gable to the street, sided
    const G = Y.walls(K, x1, gx1, z0 + 6, gz1, 0, 20, 'trim', 'trim', 'trim', 'trim');
    Y.lap(K, G.f, 0, gx1 - x1, 2, 20, 'trim:0.84'); Y.lap(K, G.r, 0, gz1 - z0 - 6, 2, 20, 'trim:0.84');
    Y.gable(K, { al: 'z', cx: (x1 + gx1) / 2, cz: (gz1 + z0 + 6) / 2, w: (gx1 - x1) / 2, d: (gz1 - z0 - 6) / 2, y: 20, h: 13, roof: 'roof', end: 'trim', ov: 3, rk: 2.5, fa: '#efece4' });
    Y.gdoor(K, G.f, 20, 26, 17, '#ece8de', 1);
    Y.pan(K, G.f, 20, 25, 5, 5, 0.6, '#5a5650');
    for (const [x, v] of [[-52, 0], [-36, 1], [-4, 0], [11, 1]]) Y.bush(K, x, z1 + 4, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, -20, -3, 38, 29, 22, 26, 'x', 'wall', 'roof');
    Y.lowG(K, 38, -6, 20, 26, 20, 13, 'z', 'trim', 'roof');
    for (const x of [-40, 0]) K.box(x - 8, 30, 4, x + 8, 44, 13, 'trim');
  },
});

// A single-wide mobile home (the few parks in south county): long and low on a skirt, metal siding, a shallow
// roof, a wooden deck with steps and a metal awning over it
bldDesign('sco_mobile_home', {
  area: 'southcounty', w: 160, d: 58, h: 30, weight: 0.35,
  palette: { wall: ['#e8e4d8', '#d8dcd6', '#e6dcc4', '#c9d6dc', '#f0ece0', '#d8d0bc'], trim: ['#8a5a3c', '#3a4a5a', '#6a6a64', '#5a3a2a'], roof: ['#c8c8c2', '#b8b6ae', '#a8aaa6'] },
  make: K => {
    const Y = STL_BY, x0 = -78, x1 = 78, z0 = -26, z1 = 10, ys = 6, ye = 26;
    K.ring(K.rect(77, 17.5, 0, -8), 0, ys, '#9a9890', 0);
    for (let x = -74; x < 76; x += 8) Y.pan(K, Y.face([x0, z1 - 0.5], [x1, z1 - 0.5]), x + 78, 0, 0.6, ys, 0.3, '#8a8880');
    K.ring(K.rect(78, 18, 0, -8), ys, ye, 'wall', 0);
    const S = Y.faces(x0, x1, z0, z1);
    // (a stripe along the side in the trim colour, the metal siding's seams)
    for (const [f, l] of [[S.f, 156], [S.b, 156]]) { Y.pan(K, f, l / 2, 15, l, 2.4, 0.3, 'trim'); for (let y = ys + 3; y < ye - 1; y += 3) if (Math.abs(y - 16) > 2) Y.pan(K, f, l / 2, y, l, 0.4, 0.2, 'wall:0.86'); }
    Y.gable(K, { cz: -8, w: 78, d: 18, y: ye, h: 4, roof: 'roof', end: 'wall', ov: 1.5, rk: 1.5, fa: 'roof:0.9' });
    for (const x of [-62, -40, 6, 42, 64]) Y.win(K, S.f, x - x0, 12, 13, 9, { mu: 'dh', fr: '#d8d8d4', si: 0, sh: 'trim' });
    Y.door(K, S.f, -16 - x0, ys, 8, 18, { c: '#e8e4da', fr: '#d8d8d4' });
    // the deck, its steps, a rail and the awning
    K.box(-34, 0, z1, 4, ys - 0.5, z1 + 16, '#8a6a4c');
    for (let k = 0; k < 2; k++) K.box(-6, 0, z1 + 16 + k * 3, 4, ys - 0.5 - (k + 1) * 2, z1 + 19 + k * 3, '#7a5a40');
    Y.rail(K, -34, z1 + 15.3, -6, z1 + 15.3, ys - 0.5, 9, '#7a5a40', 6); Y.rail(K, -33.3, z1, -33.3, z1 + 15.3, ys - 0.5, 9, '#7a5a40', 3);
    Y.quad(K, [-36, 25, z1 + 17], [6, 25, z1 + 17], [6, 27, z1], [-36, 27, z1], '#e8e8e2', [0, 1, 0.1]);
    Y.quad(K, [-36, 24.4, z1 + 17], [6, 24.4, z1 + 17], [6, 26.4, z1], [-36, 26.4, z1], '#b8b8b2', [0, -1, -0.1]);
    for (const x of [-35, 5]) K.box(x - 0.6, ys, z1 + 15.6, x + 0.6, 25, z1 + 16.8, '#d8d8d4', 0, 'tb');
    for (const x of [-20, 30]) Y.win(K, S.b, x1 - x, 13, 12, 8, { mu: 0, fr: '#d8d8d4', si: 0 });
    // a window air conditioner and the gas tank at the end
    K.box(42 - 5, 11, z1, 42 + 5, 16, z1 + 4, '#b8b8b2');
    K.cyl(x1 - 6, 0, -16, 3, 10, '#e8e4da', 8);
  },
  low: K => {
    STL_BY.lowG(K, 0, -8, 78, 18, 26, 4, 'x', 'wall', 'roof');
    K.box(-34, 0, 10, 4, 6, 26, '#8a6a4c');
  },
});

// 1950s brick ranch with a carport (Lemay, Affton): small, under one long side gable that runs on over an open
// carport on posts at the right, with a storage room at the back of the carport
bldDesign('sco_carport_ranch', {
  area: 'southcounty', w: 138, d: 78, h: 38, weight: 1.4, palette: STL_BY.P.scBrick,
  make: K => {
    const Y = STL_BY, x0 = -68, x1 = 28, z0 = -34, z1 = 26, ye = 24, cx1 = 68;
    K.ring(K.rect(48, 30, -20, -4), 0, ye, 'wall', 0);
    K.ring(K.rect(48.6, 30.6, -20, -4), 0, 3, '#a8a196', 0);
    const S = Y.faces(x0, x1, z0, z1);
    Y.gable(K, { cz: -4, w: 68, d: 30, y: ye, h: 13, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    // the carport: a beam along each eave on iron posts, a concrete floor, the storage room at its back
    for (const z of [z1 - 1, z0 + 1]) K.box(x1, ye - 4, z - 1.5, cx1 - 1, ye, z + 1.5, '#efece4', 0, '');
    for (const z of [z1 - 1, z0 + 1]) K.box(cx1 - 3, ye - 4, z - 1.5, cx1, ye, z + 1.5, '#efece4');
    K.box(cx1 - 3, ye - 4, z0 + 2.5, cx1, ye, z1 - 2.5, '#efece4');
    for (const x of [44, cx1 - 2]) K.box(x - 1, 0, z1 - 2, x + 1, ye - 4, z1, '#2a2a2a', 0, 'tb');
    K.box(x1, 0, -4, cx1, 1, z1 + 4, '#b8b2a6');
    K.cap(K.rect(20, 30, 48, -4), ye - 1.5, 'trim:0.8', false);
    K.ring(K.rect(20, 7, 48, -27), 0, ye - 4, 'wall', 0);
    Y.door(K, Y.face([28, -20], [68, -20]), 26, 1, 9, 19, { c: '#e8e4da' });
    // the front: the door with a little stoop, a picture window, bedroom windows; side and back
    Y.door(K, S.f, -14 - x0, 3, 9, 20, { c: '#2e4a3a' });
    K.box(-22, 0, z1, -6, 3, z1 + 7, '#b8b2a6'); Y.rail(K, -21.5, z1 + 1, -21.5, z1 + 7, 3, 9, '#2a2a2a', 2);
    Y.win(K, S.f, 10 - x0, 9, 28, 14, { mu: 'pic', sh: 'roof:0.75' });
    for (const x of [-56, -36]) Y.win(K, S.f, x - x0, 13, 13, 10, { mu: 'dh', sh: 'roof:0.75' });
    Y.door(K, S.r, 16, 3, 9, 20, { c: '#e8e4da' });
    for (const u of [16, 44]) Y.win(K, S.l, u, 12, 10, 11, { mu: 'dh' });
    for (const x of [-50, -20, 10]) Y.win(K, S.b, x1 - x, 13, 12, 10, { mu: 'dh' });
    for (const [x, v] of [[-60, 0], [-46, 1], [-30, 0], [4, 1], [18, 0]]) Y.bush(K, x, z1 + 4, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, -20, -4, 48, 30, 24, 13, 'x', 'wall', 'roof');
    K.loft(K.rect(20, 33, 48, -4), 22.7, [[28, -4], [68, -4], [68, -4], [28, -4]], 37, 'roof');
  },
});

// A 1960s Catholic parish (big): a brick church with a steep A-shaped roof and a tall coloured glass window in its
// front gable, a flat canopy over the doors, a separate brick bell tower with a cross, and the one-storey parish
// school beside it joined by a covered walk
bldDesign('sco_parish', {
  area: 'southcounty', w: 300, d: 118, h: 84, role: 'big', weight: 1, spacing: 3500,
  palette: { wall: ['#94452f', '#a5533a', '#8a5a44', '#b8916a', '#7d4a38'], trim: ['#e8e4da'], roof: ['#3a3a3c', '#4a4f58', '#55504b'] },
  make: K => {
    const Y = STL_BY, nx = 46, nz0 = -56, nz1 = 40, ye = 26, sx0 = -148, sx1 = -66, sz0 = -50, sz1 = 30;
    // the church: low brick side walls under a steep roof that runs almost to the ground
    K.ring(K.rect(nx, 48, 0, -8), 0, ye, 'wall', 0);
    Y.gable(K, { al: 'z', cz: -8, w: nx, d: 48, y: ye, h: 56, roof: 'roof', end: 'wall', ov: 6, rk: 3, fa: '#e8e4da' });
    const N = Y.faces(-nx, nx, nz0, nz1);
    // the front window: a tall strip of coloured glass in the gable, in panes, with a stone frame
    Y.pan(K, N.f, nx, 8, 26, 68, 0.5, '#d8d0bc');
    const cols = ['#3a4a8a', '#8a3a3a', '#3a6a5a', '#b8902a', '#4a3a7a'];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) Y.pan(K, N.f, nx - 8 + c * 8, 10 + r * 7.2, 7.2, 6.6, 1.0, cols[(r * 2 + c * 3) % 5], 2);
    // the canopy over the doors on four slim posts, the doors and steps
    K.box(-28, 22, nz1, 28, 24, nz1 + 14, '#e8e4da');
    for (const x of [-26, -9, 9, 26]) K.box(x - 1, 2, nz1 + 11, x + 1, 22, nz1 + 13, '#e8e4da', 0, 'tb');
    for (const x of [-16, 16]) Y.door(K, N.f, nx + x, 2, 12, 18, { c: '#6a3a24', fr: '#d8d0bc' });
    K.box(-30, 0, nz1, 30, 2, nz1 + 16, '#c8c2b6');
    // tall narrow windows down the sides between brick piers
    for (const z of [-46, -30, -14, 2, 18, 30]) for (const s of [-1, 1]) {
      const f = s > 0 ? N.r : N.l, u = s > 0 ? nz1 - z : z - nz0;
      Y.pan(K, f, u, 4, 6, 19, 1.0, cols[(z + 60) % 5], 2);
      K.box(s * nx - 1.5 + (s > 0 ? 0 : -0), 0, z + 6, s * nx + 1.5 * s, ye - 1, z + 9.5, 'wall:0.88');
    }
    // the bell tower: a tall brick shaft, an open belfry, a flat cap and a cross
    const tx = 82, tz = 18;
    K.ring(K.rect(9, 9, tx, tz), 0, 96, 'wall', 0);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(tx + dx * 9 - 2.5, 96, tz + dz * 9 - 2.5, tx + dx * 9 + 2.5, 114, tz + dz * 9 + 2.5, 'wall', 0, 'b');
    K.box(tx - 6.5, 96, tz - 6.5, tx + 6.5, 112, tz + 6.5, '#3a3634');
    K.box(tx - 12, 114, tz - 12, tx + 12, 117, tz + 12, '#d8d0bc');
    K.box(tx - 1, 117, tz - 1, tx + 1, 140, tz + 1, '#e8e0c0'); K.box(tx - 7, 130, tz - 1, tx + 7, 132.5, tz + 1, '#e8e0c0');
    for (const s of [-1, 1]) Y.pan(K, Y.face([tx - 9, tz + 9], [tx + 9, tz + 9]), 9, 70, 4, 20, 0.6, '#3a3634');
    // the school: one storey, flat roof with a stone coping, long bands of windows, its door under a canopy
    K.ring(K.rect((sx1 - sx0) / 2, (sz1 - sz0) / 2, (sx0 + sx1) / 2, (sz0 + sz1) / 2), 0, 30, 'wall', 0);
    K.cap(K.rect((sx1 - sx0) / 2, (sz1 - sz0) / 2, (sx0 + sx1) / 2, (sz0 + sz1) / 2), 27, '#5a5c60');
    Y.coping(K, K.rect((sx1 - sx0) / 2, (sz1 - sz0) / 2, (sx0 + sx1) / 2, (sz0 + sz1) / 2), 30, 2, 0.8, 1.5, '#d8d0bc');
    const SC = Y.faces(sx0, sx1, sz0, sz1);
    for (const f of [SC.f, SC.b]) { Y.pan(K, f, 41, 9, 74, 13, 0.5, '#e8e4da'); Y.pan(K, f, 41, 9.6, 72.6, 11.8, 1.0, '#2b3843', 3); for (let k = 1; k < 9; k++) Y.pan(K, f, 41 - 36.3 + k * 8.07, 9.6, 0.8, 11.8, 1.5, '#e8e4da'); }
    Y.door(K, SC.l, 40, 0, 14, 20, { c: '#3a3a3a' });
    // the covered walk from the school to the church's side door
    K.box(sx1, 20, 10, -nx, 22, 22, '#e8e4da');
    for (const x of [-60, -52]) K.box(x - 0.8, 0, 20, x + 0.8, 20, 21.6, '#e8e4da', 0, 'tb');
    K.flag(-150 + 160, 56, 0, 60, [190, 40, 50]);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -8, 46, 48, 26, 56, 'z', 'wall', 'roof');
    K.box(73, 0, 9, 91, 117, 27, 'wall');
    K.prism(K.rect(41, 40, -107, -10), 0, 31, 'wall', 0, '#5a5c60');
  },
});

// A 1970s fire station (Mehlville and Affton fire districts) (big): a brick engine house with three tall doors and
// a white sign band, a low hip-roofed office and crew wing, a tall hose drying tower at the back, a flagpole
bldDesign('sco_firehouse', {
  area: 'southcounty', w: 210, d: 112, h: 66, role: 'big', weight: 0.8,
  palette: { wall: ['#94452f', '#a5533a', '#b8916a', '#8a5a44'], trim: ['#e8e4da'], roof: ['#3a3a3c', '#4a4440', '#55504b'] },
  make: K => {
    const Y = STL_BY, bx0 = -10, bx1 = 102, bz0 = -50, bz1 = 44, by = 34, ox0 = -102, oz1 = 36;
    // the engine house: flat roof behind a parapet, three doors with windows, a sign band over them
    K.ring(K.rect((bx1 - bx0) / 2, (bz1 - bz0) / 2, (bx0 + bx1) / 2, (bz1 + bz0) / 2), 0, by, 'wall', 0);
    K.cap(K.rect((bx1 - bx0) / 2 - 1, (bz1 - bz0) / 2 - 1, (bx0 + bx1) / 2, (bz1 + bz0) / 2), by - 2.5, '#5a5c60');
    Y.coping(K, K.rect((bx1 - bx0) / 2, (bz1 - bz0) / 2, (bx0 + bx1) / 2, (bz1 + bz0) / 2), by, 1.8, 0.8, 1.5, '#d8d0bc');
    const B = Y.faces(bx0, bx1, bz0, bz1);
    for (const x of [8, 46, 84]) {
      Y.pan(K, B.f, x - bx0, 0, 30, 26, 0.4, '#d8d0bc');
      Y.pan(K, B.f, x - bx0, 0.2, 27, 25, 0.9, '#ece8de');
      for (let k = 1; k < 5; k++) Y.pan(K, B.f, x - bx0, k * 5 - 0.3, 26.4, 0.6, 1.3, '#c8c4ba');
      for (let k = 0; k < 4; k++) Y.pan(K, B.f, x - bx0 - 10.1 + k * 6.75, 15.6, 5.2, 3.2, 1.3, '#2b3843', 3);
    }
    Y.pan(K, B.f, (bx1 - bx0) / 2, 27.5, 104, 5, 0.6, '#efece4');
    for (let k = 0; k < 8; k++) Y.pan(K, B.f, (bx1 - bx0) / 2 - 28 + k * 8, 28.5, 5, 3, 1.1, '#a8352b');
    K.box(bx0, 0, bz1, bx1, 0.6, bz1 + 10, '#c8c2b6');
    for (const u of [20, 50, 76]) Y.win(K, B.r, u, 12, 14, 10, { mu: 0, fr: '#e8e4da' });
    // the office and crew wing: a low hip roof, windows in a row, a glass door
    const ow = (bx0 - ox0) / 2, oc = (ox0 + bx0) / 2;
    K.ring(K.rect(ow, (oz1 - bz0) / 2, oc, (oz1 + bz0) / 2), 0, 24, 'wall', 0);
    Y.hip(K, { cx: oc, cz: (oz1 + bz0) / 2, w: ow, d: (oz1 - bz0) / 2, y: 24, h: 12, roof: 'roof', ov: 4, fa: '#e8e4da' });
    const O = Y.faces(ox0, bx0, bz0, oz1);
    for (const x of [-90, -74, -26]) Y.win(K, O.f, x - ox0, 8, 12, 11, { mu: 0, fr: '#e8e4da' });
    Y.door(K, O.f, -50 - ox0, 0, 14, 20, { c: '#2b3843', fr: '#e8e4da', sl: 1 });
    Y.shed(K, -66, -34, oz1, oz1 + 10, 22, 24, '#e8e4da', '#e8e4da');
    for (const u of [20, 50, 70]) Y.win(K, O.l, u, 8, 12, 11, { mu: 0, fr: '#e8e4da' });
    // the hose tower at the back left
    K.ring(K.rect(11, 11, -88, -40), 0, 64, 'wall', 0); Y.coping(K, K.rect(11, 11, -88, -40), 64, 2, 0.8, 1.5, '#d8d0bc'); K.cap(K.rect(11, 11, -88, -40), 61, '#5a5c60');
    for (let k = 0; k < 3; k++) Y.pan(K, Y.face([-99, -29], [-77, -29]), 11, 28 + k * 11, 6, 8, 0.6, '#2b3843', 3);
    K.flag(-80, 50, 0, 66, [190, 40, 50]);
  },
  low: K => {
    K.prism(K.rect(56, 47, 46, -3), 0, 35, 'wall', 0, '#5a5c60');
    STL_BY.lowH(K, -56, -7, 46, 43, 24, 12, 'wall', 'roof');
    K.box(-99, 0, -51, -77, 66, -29, 'wall');
    STL_BY.pan(K, STL_BY.face([-10, 44], [102, 44]), 56, 0, 104, 26, 0.6, '#ece8de');
  },
});

// ======================================================================================================
// WEST COUNTY
// ======================================================================================================

// Ladue Georgian estate (1920s to 50s): a symmetrical two-and-a-half-storey brick house, five bays, a slate hip
// roof with three dormers, tall chimneys at both ends, a columned portico with a pediment over the fan-lit door,
// stone lintels and a belt course, and a one-storey wing each side
bldDesign('wc_georgian', {
  area: 'westcounty', w: 216, d: 112, h: 84, weight: 0.7, palette: STL_BY.P.wcEstate,
  make: K => {
    const Y = STL_BY, x0 = -66, x1 = 66, z0 = -46, z1 = 40, ye = 60, stone = '#d8cfbc';
    K.ring(K.rect(66, 43, 0, -3), 0, ye, 'wall', 0);
    K.band(K.rect(66, 43, 0, -3), 0, 5, 0.8, '#b8ab92');
    K.band(K.rect(66, 43, 0, -3), 32, 2, 0.8, stone);
    K.band(K.rect(66, 43, 0, -3), ye - 4, 4, 2.2, 'trim');
    Y.hip(K, { cz: -3, w: 66, d: 43, y: ye, h: 24, roof: 'roof', ov: 3, fa: 'trim' });
    for (const x of [-36, 0, 36]) Y.dormer(K, x, 37, 2, 7.5, 57, 76, 6, 'trim', 'roof', { mu: 'col', si: 0 }, 10);
    for (const x of [-56, 56]) { Y.chim(K, x, -3, 7, 16, 70, 98, 'wall:0.95'); }
    const S = Y.faces(x0, x1, z0, z1);
    // five bays: tall windows with stone lintels and black shutters; the door in the middle
    for (const x of [-50, -25, 0, 25, 50]) {
      if (x) Y.win(K, S.f, x - x0, 11, 12, 20, { mu: 'col', sh: '#1e2226', hd: stone, si: stone });
      Y.win(K, S.f, x - x0, 39, 12, 16, { mu: 'col', sh: '#1e2226', hd: stone, si: stone });
    }
    Y.door(K, S.f, 66, 5, 11, 22, { c: '#1e2a24', sl: 1, fan: 1 });
    // the portico: a stone floor and steps, four columns, an entablature and a pediment
    K.box(-22, 0, z1, 22, 5, z1 + 11, stone);
    for (let k = 0; k < 2; k++) K.box(-16 + k * 2, 0, z1 + 11 + k * 3, 16 - k * 2, 5 - (k + 1) * 1.7, z1 + 14 + k * 3, '#c8c0ae');
    for (const x of [-18, -10, 10, 18]) Y.col(K, x, z1 + 8, 1.8, 5, 33, 'trim');
    K.box(-21, 33, z1, 21, 37, z1 + 11, 'trim');
    Y.gable(K, { al: 'z', cz: z1 + 3, w: 21, d: 8, y: 37, h: 9, roof: 'roof', end: 'trim', ov: 0.5, rk: 1, fa: 'trim', nb: 1 });
    // the sides and back
    for (const u of [20, 66]) for (const f of [S.l, S.r]) { Y.win(K, f, u, 11, 12, 20, { mu: 'dh', si: 0 }); Y.win(K, f, u, 39, 12, 16, { mu: 'dh', si: 0 }); }
    for (const x of [-50, -25, 25, 50]) { Y.win(K, S.b, x1 - x, 11, 12, 20, { mu: 'dh', si: 0 }); Y.win(K, S.b, x1 - x, 39, 12, 16, { mu: 'dh', si: 0 }); }
    Y.door(K, S.b, 66, 5, 10, 21, { c: '#e8e4da' });
    // the wings: one storey of brick, hip roofs, French doors to the front
    for (const s of [-1, 1]) {
      const wx = s * 86, W = Y.faces(wx - 20, wx + 20, -34, 24);
      K.ring(K.rect(20, 29, wx, -5), 0, 30, 'wall', 0);
      K.band(K.rect(20, 29, wx, -5), 0, 5, 0.8, '#b8ab92'); K.band(K.rect(20, 29, wx, -5), 28, 2, 1.6, 'trim');
      Y.hip(K, { cx: wx, cz: -5, w: 20, d: 29, y: 30, h: 11, roof: 'roof', ov: 2, fa: 'trim' });
      for (const u of [10, 30]) Y.arch(K, W.f, u, 6, 10, 16, 'trim');
      Y.win(K, s > 0 ? W.r : W.l, 29, 9, 12, 16, { mu: 'col', hd: stone });
    }
    for (const [x, v] of [[-60, 0], [-40, 1], [-30, 0], [30, 1], [40, 0], [60, 1], [-96, 0], [-76, 1], [76, 0], [96, 1]]) Y.bush(K, x, (Math.abs(x) > 66 ? 24 : z1) + 5, 5, 8, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowH(K, 0, -3, 66, 43, 60, 24, 'wall', 'roof');
    for (const s of [-1, 1]) Y.lowH(K, s * 86, -5, 20, 29, 30, 11, 'wall', 'roof');
    K.box(-21, 0, 40, 21, 37, 51, 'trim');
    for (const x of [-56, 56]) K.box(x - 3.5, 60, -11, x + 3.5, 98, 5, 'wall');
  },
});

// Ladue French eclectic (1920s and 30s): stone walls, a steep slate hip roof, a round entry tower with a tall
// cone roof, wall dormers breaking the eaves, tall casement windows, a garage wing with arched carriage doors
bldDesign('wc_french', {
  area: 'westcounty', w: 200, d: 104, h: 86, weight: 0.5, palette: STL_BY.P.wcStone,
  make: K => {
    const Y = STL_BY, x0 = -60, x1 = 60, z0 = -44, z1 = 30, ye = 50, tc = [-8, 32], tr = 15, fr = 'trim';
    K.ring(K.rect(60, 37, 0, -7), 0, ye, 'wall', 0);
    K.band(K.rect(60, 37, 0, -7), ye - 3, 3, 1.2, 'wall:0.88');
    Y.hip(K, { cz: -7, w: 60, d: 37, y: ye, h: 36, roof: 'roof', ov: 2, fa: 'wall:0.85' });
    // the wall dormers: their fronts rise straight up from the wall through the eaves
    for (const x of [-42, 36]) Y.dormer(K, x, 31, 2, 9, 40, 70, 11, 'wall', 'roof', { mu: 'col', si: 0, fr }, 14);
    Y.chim(K, 34, -24, 10, 8, 60, 98, 'wall:0.9');
    const S = Y.faces(x0, x1, z0, z1);
    // tall casement windows in pairs, with stone sills and lintels
    for (const x of [-42, 36, 52]) Y.win(K, S.f, x - x0, 8, 13, 22, { mu: 'col', fr, hd: 'wall:1.15' });
    Y.win(K, S.f, 20 - x0, 30, 10, 14, { mu: 'col', fr });
    // the tower: round, stone, a cone roof with a finial, an arched door and small windows climbing the stair
    const ring = K.ngon(tr, 12, tc[0], tc[1]);
    K.ring(ring, 0, 70, 'wall', 0);
    K.band(ring, 68, 3, 1.5, 'wall:0.85');
    K.pyramid(K.grow(ring, 3), 71, 40, 'roof');
    K.cyl(tc[0], 111, tc[1], 0.8, 8, '#2a2a2a', 6);
    Y.arch(K, Y.face([tc[0] - 5, tc[1] + tr - 0.6], [tc[0] + 5, tc[1] + tr - 0.6]), 5, 3, 9, 16, '#5a3a26');
    Y.pan(K, Y.face([tc[0] - 5, tc[1] + tr - 0.5], [tc[0] + 5, tc[1] + tr - 0.5]), 5, 3, 8, 16, 1.6, '#5a3a26');
    K.box(tc[0] - 8, 0, tc[1] + tr - 2, tc[0] + 8, 3, tc[1] + tr + 6, '#a89a80');
    for (const [a, y] of [[0.3, 32], [-0.4, 48], [0.1, 60]]) { const ang = Math.PI / 2 + a, px = tc[0] + Math.cos(ang) * (tr - 0.5), pz = tc[1] + Math.sin(ang) * (tr - 0.5); Y.pan(K, Y.face([px - Math.sin(ang) * 3, pz + Math.cos(ang) * 3], [px + Math.sin(ang) * 3, pz - Math.cos(ang) * 3]), 3, y, 4.5, 8, 0.5, '#26323d', 3); }
    // sides and back
    for (const u of [18, 52]) { Y.win(K, S.l, u, 8, 12, 22, { mu: 'col', fr }); Y.win(K, S.r, u, 30, 10, 14, { mu: 'col', fr }); }
    for (const x of [-40, -14, 14, 40]) Y.win(K, S.b, x1 - x, 8, 12, 22, { mu: 'col', fr });
    // the sunroom at the left: tall French windows under a flat roof with a stone balustrade
    const sx0 = -96, sx1 = -60, sz0 = -30, sz1 = 14, SR = Y.faces(sx0, sx1, sz0, sz1);
    K.ring(K.rect(18, 22, -78, -8), 0, 26, 'wall', 0); K.cap(K.rect(18, 22, -78, -8), 25, '#6a6c6e');
    for (const u of [8, 18, 28]) Y.arch(K, SR.f, u, 3, 7, 14, fr);
    for (const u of [9, 22, 35]) Y.arch(K, SR.l, u, 3, 7, 14, fr);
    Y.rail(K, sx0 + 1, sz1 - 1, sx1, sz1 - 1, 26, 7, 'wall:1.1', 8); Y.rail(K, sx0 + 1, sz0 + 1, sx0 + 1, sz1 - 1, 26, 7, 'wall:1.1', 8);
    K.box(sx0, 26, sz0, sx1, 27.5, sz1, 'wall:1.1', 0, '');
    // the garage wing: lower, its own hip roof, two arched wooden carriage doors to the street
    const G = Y.faces(60, 100, -40, 22);
    K.ring(K.rect(20, 31, 80, -9), 0, 28, 'wall', 0);
    Y.hip(K, { cx: 80, cz: -9, w: 20, d: 31, y: 28, h: 16, roof: 'roof', ov: 2, fa: 'wall:0.85' });
    for (const u of [10.5, 29.5]) { Y.pan(K, G.f, u, 0, 17, 15, 0.5, 'wall:1.12'); Y.pan(K, G.f, u, 0, 15, 14, 1.0, '#6a4a30'); for (let k = 1; k < 5; k++) Y.pan(K, G.f, u - 7.5 + k * 3, 0, 0.5, 14, 1.4, '#4a3220'); }
    for (const [x, v] of [[-44, 0], [-30, 1], [20, 0], [48, 1], [-90, 0], [-66, 1]]) Y.bush(K, x, (x < -60 ? sz1 : z1) + 5, 5, 8, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowH(K, 0, -7, 60, 37, 50, 36, 'wall', 'roof');
    K.ring(K.ngon(15, 8, -8, 32), 0, 70, 'wall', 0); K.pyramid(K.ngon(18, 8, -8, 32), 71, 40, 'roof');
    Y.lowH(K, 80, -9, 20, 31, 28, 16, 'wall', 'roof');
    K.prism(K.rect(18, 22, -78, -8), 0, 27, 'wall', 0, '#6a6c6e');
  },
});

// 1960s west county ranch (Creve Coeur, Ballwin, Town and Country): long and low brick under a hip roof with
// deep eaves, slim white posts along a front walk, a big picture window, a brick planter, a two-car garage wing
// stepping forward at the right
bldDesign('wc_ranch', {
  area: 'westcounty', w: 204, d: 104, h: 44, weight: 2, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, x0 = -100, x1 = 44, z0 = -44, z1 = 26, ye = 26, gx0 = 44, gx1 = 100, gz1 = 46;
    K.ring(K.rect(72, 35, -28, -9), 0, ye, 'wall', 0);
    K.ring(K.rect(72.6, 35.6, -28, -9), 0, 2.5, '#a8a196', 0);
    Y.hip(K, { cx: -28, cz: -9, w: 72, d: 35, y: ye, h: 12, roof: 'roof', ov: 8, fa: '#efece4' });
    Y.chim(K, -40, -12, 14, 7, 30, 46, 'wall:0.9');
    const S = Y.faces(x0, x1, z0, z1);
    // the front: posts holding up the deep eave over the walk, the door with side lights, windows
    for (const x of [-70, -50, -30, -10, 10, 30]) Y.post(K, x, z1 + 6.5, 1.2, 0, ye - 2.5, '#efece4');
    K.box(-74, 0, z1, 40, 1.2, z1 + 9, '#b8b2a6');
    Y.door(K, S.f, -20 - x0, 1.2, 10, 21, { c: '#24303a', sl: 1 });
    Y.win(K, S.f, 8 - x0, 7, 38, 16, { mu: 'pic', sh: 0 });
    for (const x of [-88, -66, -46]) Y.win(K, S.f, x - x0, 14, 14, 10, { mu: 'dh', sh: '#2a2e32' });
    // (a low brick planter across the left end, with shrubs in it)
    K.box(-98, 0, z1 + 2, -76, 6, z1 + 10, 'wall:0.9'); K.box(-97, 6, z1 + 3, -77, 6.4, z1 + 9, '#3a2e24');
    for (const x of [-94, -87, -80]) Y.bush(K, x, z1 + 6, 3.2, 11, x === -87);
    // the garage wing, its hip roof joining the house's, two doors to the street
    K.ring(K.rect(28, 45, 72, 1), 0, 24, 'wall', 0);
    Y.hip(K, { cx: 72, cz: 1, w: 28, d: 45, y: 24, h: 12, roof: 'roof', ov: 6, fa: '#efece4' });
    const G = Y.faces(gx0, gx1, -44, gz1);
    Y.gdoor(K, G.f, 15, 22, 17.5, '#ece8de', 1); Y.gdoor(K, G.f, 41, 22, 17.5, '#ece8de', 1);
    K.box(gx0 + 27, 14, gz1, gx0 + 29, 18, gz1 + 1.6, '#d8c88a', 16);
    Y.win(K, G.l, 70, 12, 12, 10, { mu: 'dh' }); Y.win(K, G.r, 40, 12, 12, 10, { mu: 0 });
    for (const u of [20, 50]) Y.win(K, S.l, u, 13, 13, 10, { mu: 'dh' });
    for (const x of [-80, -50, -20, 20]) Y.win(K, S.b, x1 - x, 12, 14, 11, { mu: 'dh' });
    Y.pan(K, S.b, x1 + 2, 1, 20, 21, 0.5, '#efece4'); Y.pan(K, S.b, x1 + 2, 2, 18, 19, 1.0, '#2b3843', 3);
    K.box(-20, 0, z0 - 14, 20, 1.2, z0, '#b0aa9e');
    for (const [x, v] of [[-58, 0], [-40, 1], [-4, 0], [24, 1], [36, 0]]) Y.bush(K, x, z1 + 12, 4, 6, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowH(K, -28, -9, 72, 35, 26, 12, 'wall', 'roof');
    Y.lowH(K, 72, 1, 28, 45, 24, 12, 'wall', 'roof');
    Y.pan(K, Y.face([44, 46], [100, 46]), 28, 0, 50, 17.5, 0.8, '#ece8de');
  },
});

// 1970s and 80s west county colonial (Ballwin, Manchester, Chesterfield): two storeys, brick front and sided
// sides, a full-width front porch on square columns, black shutters; a garage wing with its gable to the street
// and a bonus room window in the gable
bldDesign('wc_colonial', {
  area: 'westcounty', w: 204, d: 106, h: 82, weight: 2, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, x0 = -100, x1 = 32, z0 = -40, z1 = 30, ye = 56, pz = 46;
    const S = Y.walls(K, x0, x1, z0, z1, 0, ye, 'wall', 'trim', 'trim', 'trim');
    Y.lap(K, S.l, 0, z1 - z0, 4, ye, 'trim:0.84'); Y.lap(K, S.b, 0, x1 - x0, 4, ye, 'trim:0.84');
    K.band(K.rect(66, 35, -34, -5), 0, 4, 0.5, '#a8a196');
    Y.blk(K, S.f, 0, x1 - x0, ye - 4, ye, 0, 0.8, '#efece4');
    Y.gable(K, { cx: -34, cz: -5, w: 66, d: 35, y: ye, h: 24, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    Y.chim(K, -66, -14, 9, 7, 60, 88, 'wall:0.92');
    // the porch: a floor of brick and concrete, six columns, a lean-to roof
    K.box(x0 + 4, 0, z1, x1 - 4, 4, pz, 'wall:0.9'); K.box(x0 + 4, 4, z1, x1 - 4, 4.6, pz - 0.5, '#c8c2b6');
    for (let k = 0; k < 2; k++) K.box(-48 + k * 2, 0, pz + k * 3, -24 - k * 2, 4 - (k + 1) * 1.8, pz + 3 + k * 3, '#b8b2a6');
    for (const x of [-92, -66, -48, -24, -2, 24]) Y.post(K, x, pz - 3, 2, 4.6, 27, '#efece4');
    Y.shed(K, x0 + 2, x1 - 2, z1, pz + 1, 27, 33, 'roof', '#efece4');
    K.box(x0 + 2, 25, pz - 5, x1 - 2, 27, pz - 1, '#efece4');
    // windows in five bays, the door in the middle
    for (const x of [-86, -61, -11, 14]) Y.win(K, S.f, x - x0, 11, 12, 17, { mu: 'col', sh: '#1e2226', hd: 'wall:0.82' });
    for (const x of [-86, -61, -36, -11, 14]) Y.win(K, S.f, x - x0, 37, 12, 14, { mu: 'col', sh: '#1e2226', hd: 'wall:0.82' });
    Y.door(K, S.f, -36 - x0, 4.6, 10, 21, { c: '#5a1e1e', sl: 1 });
    for (const u of [18, 50]) { Y.win(K, S.l, u, 11, 12, 15, { mu: 'col' }); Y.win(K, S.l, u, 37, 12, 13, { mu: 'col' }); }
    for (const x of [-80, -50, -20, 10]) Y.win(K, S.b, x1 - x, 37, 12, 13, { mu: 'col' });
    Y.pan(K, S.b, x1 + 50, 4, 22, 21, 0.5, '#efece4'); Y.pan(K, S.b, x1 + 50, 5, 20, 19, 1.0, '#2b3843', 3);
    // the garage: brick front, two doors, its front gable with a bonus room window
    const G = Y.walls(K, x1, 100, -34, 32, 0, 26, 'wall', 'trim', 'trim', 'trim');
    Y.lap(K, G.r, 0, 66, 2, 26, 'trim:0.84');
    Y.gable(K, { al: 'z', cx: 66, cz: -1, w: 34, d: 33, y: 26, h: 26, roof: 'roof', end: 'trim', ov: 3, rk: 3, fa: '#efece4' });
    Y.gdoor(K, G.f, 17, 24, 18, '#ece8de'); Y.gdoor(K, G.f, 51, 24, 18, '#ece8de');
    Y.win(K, G.f, 34, 30, 12, 13, { mu: 'col', sh: '#1e2226' });
    for (let y = 30; y < 48; y += 4.2) { const hw = 34 * (1 - (y - 26) / 26) - 1; if (hw > 8) for (const s of [-1, 1]) Y.pan(K, G.f, 34 + s * (hw + 9) / 2, y, hw - 9, 0.6, 0.25, 'trim:0.84'); }
    for (const [x, v] of [[-96, 0], [-78, 1], [-56, 0], [-16, 1], [4, 0], [28, 1]]) Y.bush(K, x, pz + 4, 4.5, 7, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, -34, -5, 66, 35, 56, 24, 'x', 'trim', 'roof');
    Y.pan(K, Y.face([-100, 30], [32, 30]), 66, 0, 132, 56, 0.4, 'wall');
    Y.lowG(K, 66, -1, 34, 33, 26, 26, 'z', 'trim', 'roof');
    Y.quad(K, [-98, 27, 47], [30, 27, 47], [30, 33, 30], [-98, 33, 30], 'roof', [0, 1, 1]);
  },
});

// 1990s and 2000s house (Chesterfield, Wildwood's edge): two storeys, a steep hip roof with front gables, a
// two-storey entry with a tall arched window over the door, a bay window, brick front and sided sides, and a
// three-car garage standing forward under its own front gable
bldDesign('wc_big_house', {
  area: 'westcounty', w: 206, d: 140, h: 92, weight: 2.6, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, x0 = -102, x1 = 30, z0 = -56, z1 = 34, ye = 58, ex0 = -50, ex1 = -18, ez = 44;
    const S = Y.walls(K, x0, x1, z0, z1, 0, ye, 'wall', 'trim', 'trim', 'trim');
    Y.lap(K, S.l, 0, z1 - z0, 4, ye, 'trim:0.84'); Y.lap(K, S.b, 0, x1 - x0, 4, ye, 'trim:0.84');
    K.band(K.rect(66, 45, -36, -11), 0, 4, 0.5, '#a8a196');
    Y.hip(K, { cx: -36, cz: -11, w: 66, d: 45, y: ye, h: 34, roof: 'roof', ov: 3, fa: '#efece4' });
    // a gable on the roof over the left end, with a half-round window
    Y.gable(K, { al: 'z', cx: -80, cz: 10, w: 21, d: 24, y: ye, h: 21, roof: 'roof', end: 'wall', ov: 3, rk: 2.5, fa: '#efece4', nb: 1 });
    Y.arch(K, Y.face([-101, 34.1], [-59, 34.1]), 21, ye + 3, 10, 2, '#efece4');
    Y.chim(K, -6, -36, 12, 8, 70, 96, 'wall:0.95');
    // the entry: a two-storey brick bay with its own steep gable, the door, and an arched window over it
    const E = Y.walls(K, ex0, ex1, z1 - 2, ez, 0, 64, 'wall', 'wall', 'wall', 'wall');
    Y.gable(K, { al: 'z', cx: (ex0 + ex1) / 2, cz: 22, w: (ex1 - ex0) / 2, d: 22, y: 64, h: 22, roof: 'roof', end: 'wall', ov: 3, rk: 2.5, fa: '#efece4', nb: 1 });
    Y.door(K, E.f, 16, 3, 10, 22, { c: '#3a2a20', sl: 1 });
    Y.arch(K, E.f, 16, 32, 18, 16, '#efece4');
    Y.pan(K, E.f, 16, 76, 8, 4, 0.6, '#efece4');
    for (const s of [-1, 1]) Y.blk(K, E.f, s < 0 ? 0 : 29.6, s < 0 ? 2.4 : 32, 0, 64, 0, 1, '#d8d0bc');
    K.box(ex0 - 4, 0, ez, ex1 + 4, 3, ez + 9, '#b8b2a6');
    for (const s of [-1, 1]) K.box((ex0 + ex1) / 2 + s * 10 - 1.5, 3, ez + 0.5, (ex0 + ex1) / 2 + s * 10 + 1.5, 6, ez + 2, '#d8c88a', 16);
    // the bay window at the left, under a little copper-coloured roof
    const bx0 = -94, bx1 = -64;
    K.ring(K.rect(15, 4, (bx0 + bx1) / 2, z1 + 4), 0, 26, 'wall', 0);
    const BF = Y.faces(bx0, bx1, z1, z1 + 8);
    for (const u of [6, 15, 24]) Y.win(K, BF.f, u, 7, 7, 15, { mu: 'col', si: 0 });
    K.box(bx0 - 1, 26, z1, bx1 + 1, 27, z1 + 9, '#efece4');
    Y.quad(K, [bx0 - 1, 27, z1 + 9], [bx1 + 1, 27, z1 + 9], [bx1 + 1, 31, z1], [bx0 - 1, 31, z1], '#6a5040', [0, 1, 0.5]);
    for (const s of [-1, 1]) Y.tri(K, [s < 0 ? bx0 - 1 : bx1 + 1, 27, z1 + 9], [s < 0 ? bx0 - 1 : bx1 + 1, 27, z1], [s < 0 ? bx0 - 1 : bx1 + 1, 31, z1], '#5a4030', [s, 0, 0]);
    for (const x of [-90, -68]) Y.win(K, S.f, x - x0, 36, 12, 15, { mu: 'col', hd: 'wall:0.82' });
    for (const x of [-6, 16]) { Y.win(K, S.f, x - x0, 9, 13, 18, { mu: 'col', hd: 'wall:0.82' }); Y.win(K, S.f, x - x0, 36, 12, 15, { mu: 'col', hd: 'wall:0.82' }); }
    for (const u of [22, 56, 76]) { Y.win(K, S.l, u, 9, 12, 17, { mu: 'col' }); Y.win(K, S.l, u, 36, 12, 14, { mu: 'col' }); }
    for (const x of [-84, -60, -30, 0]) Y.win(K, S.b, x1 - x, 36, 12, 14, { mu: 'col' });
    Y.pan(K, S.b, x1 + 40, 4, 34, 22, 0.5, '#efece4'); Y.pan(K, S.b, x1 + 40, 5, 32, 20, 1.0, '#2b3843', 3);
    // the three-car garage: forward of the house, a brick front, a double and a single door, a gable window
    const G = Y.walls(K, x1, 102, -40, 66, 0, 26, 'wall', 'trim', 'trim', 'trim');
    Y.lap(K, G.r, 0, 106, 2, 26, 'trim:0.84'); Y.lap(K, G.l, 74, 106, 2, 26, 'trim:0.84');
    Y.gable(K, { al: 'z', cx: 66, cz: 13, w: 36, d: 53, y: 26, h: 24, roof: 'roof', end: 'wall', ov: 3, rk: 3, fa: '#efece4' });
    Y.gdoor(K, G.f, 24, 38, 18.5, '#ece8de', 1); Y.gdoor(K, G.f, 58, 22, 18.5, '#ece8de', 1);
    Y.pan(K, G.f, 36, 33, 10, 7, 0.6, '#efece4'); Y.pan(K, G.f, 36, 34, 8.5, 5.5, 1.0, '#26323d', 3);
    for (const x of [x1 + 3, 99]) K.box(x - 1, 14, 66, x + 1, 18, 67.6, '#d8c88a', 16);
    Y.win(K, G.l, 92, 10, 12, 12, { mu: 'col' });
    for (const [x, v] of [[-98, 0], [-58, 1], [-12, 0], [0, 1], [12, 0], [24, 1]]) Y.bush(K, x, z1 + 4, 5, 8, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowH(K, -36, -11, 66, 45, 58, 34, 'trim', 'roof');
    Y.pan(K, Y.face([-102, 34], [30, 34]), 66, 0, 132, 58, 0.4, 'wall');
    Y.lowG(K, 66, 13, 36, 53, 26, 24, 'z', 'wall', 'roof');
    Y.lowG(K, -34, 22, 16, 22, 64, 22, 'z', 'wall', 'roof');
  },
});

// 1970s contemporary (Town and Country, west Ladue): vertical cedar siding, shed roofs pitched different ways
// at different heights, a band of clerestory windows between them, tall glass, a wooden deck behind
bldDesign('wc_contemporary', {
  area: 'westcounty', w: 176, d: 120, h: 70, weight: 0.45, palette: STL_BY.P.wcCedar,
  make: K => {
    const Y = STL_BY, ax0 = -86, ax1 = -4, az0 = -50, az1 = 22, bx0 = -4, bx1 = 86, bz0 = -42, bz1 = 38;
    // the tall block at the left: its roof climbs toward the street
    K.ring(K.rect(41, 36, -45, -14), 0, 46, 'wall', 0);
    const A = Y.faces(ax0, ax1, az0, az1);
    for (const [x, s] of [[ax0, -1], [ax1, 1]]) Y.quad(K, [x, 46, az0], [x, 46, az1], [x, 68, az1], [x, 54, az0], 'wall', [s, 0, 0]);
    Y.shed(K, ax0 - 3, ax1 + 3, az0 - 3, az1 + 4, 69.5, 53, 'roof', 'trim');
    // the low block at the right: its roof climbs away from the street, with clerestory glass where it meets the tall one
    K.ring(K.rect(45, 40, 41, -2), 0, 30, 'wall', 0);
    const B = Y.faces(bx0, bx1, bz0, bz1);
    // (the walls up under the sloping roofs: the right gable of the low block, its back, the back of the tall one)
    Y.tri(K, [bx1, 30, bz1], [bx1, 30, bz0], [bx1, 46, bz0], 'wall', [1, 0, 0]);
    Y.tri(K, [bx0, 30, bz1], [bx0, 30, az1], [bx0, 33, az1], 'wall', [-1, 0, 0]);
    Y.quad(K, [bx0, 30, bz0], [bx1, 30, bz0], [bx1, 46, bz0], [bx0, 46, bz0], 'wall', [0, 0, -1]);
    Y.quad(K, [ax0, 46, az0], [ax1, 46, az0], [ax1, 54, az0], [ax0, 54, az0], 'wall', [0, 0, -1]);
    Y.shed(K, bx0, bx1 + 3, bz0 - 3, bz1 + 4, 29, 47.5, 'roof', 'trim');
    // vertical boards on every face
    for (const [f, l, y1] of [[A.f, 82, 46], [A.b, 82, 46], [A.l, 72, 46], [B.f, 90, 30], [B.r, 80, 30], [B.b, 90, 30]]) Y.battens(K, f, 0, l, 0, y1, 'wall:0.8', 4.5, 0.7);
    // the tall block's glass: a two-storey window wall under the high eave, a door beside it
    Y.pan(K, A.f, 30, 4, 36, 58, 0.5, 'trim:0.6'); Y.pan(K, A.f, 30, 5, 34, 56, 1.0, '#26323d', 3);
    for (const u of [18.5, 30, 41.5]) Y.pan(K, A.f, u, 5, 0.9, 56, 1.4, 'trim:0.6');
    Y.pan(K, A.f, 30, 30, 34, 1.2, 1.4, 'trim:0.6');
    Y.door(K, A.f, 66, 0, 10, 21, { c: '#3a2a20', fr: 'trim:0.6' });
    K.box(-28, 0, az1, -10, 1.5, az1 + 12, '#b8b2a6');
    // the low block: a long narrow window, the garage door, clerestory windows on the high side
    Y.pan(K, B.f, 20, 10, 30, 10, 0.5, 'trim:0.6'); Y.pan(K, B.f, 20, 11, 28, 8, 1.0, '#26323d', 3);
    Y.gdoor(K, B.f, 64, 38, 18, '#6a5038');
    Y.pan(K, Y.face([ax1, -20], [ax1, -44]), 12, 32, 22, 9, 0.6, '#26323d', 3);
    for (const u of [16, 48]) Y.win(K, A.l, u, 12, 10, 18, { mu: 0, fr: 'trim:0.6' });
    for (const u of [20, 60]) Y.win(K, A.b, u, 30, 12, 10, { mu: 0, fr: 'trim:0.6' });
    // the deck behind the house
    K.box(-60, 6, -60, 40, 8, az0, '#8a6a4c');
    for (const x of [-58, -20, 20, 38]) K.box(x - 1, 0, -59, x + 1, 6, -57, '#6a4a34', 0, 'tb');
    Y.rail(K, -60, -59.3, 40, -59.3, 8, 9, '#7a5a40', 16);
    for (const [x, z, v] of [[-80, az1, 0], [-70, az1, 1], [6, bz1, 0], [40, bz1, 1]]) Y.bush(K, x, z + 5, 5, 8, v);
  },
  low: K => {
    K.ring(K.rect(41, 36, -45, -14), 0, 46, 'wall', 0);
    STL_BY.quad(K, [-89, 69.5, 26], [-1, 69.5, 26], [-1, 53, -53], [-89, 53, -53], 'roof', [0, 1, 0.3]);
    K.ring(K.rect(45, 40, 41, -2), 0, 30, 'wall', 0);
    STL_BY.quad(K, [-4, 29, 42], [89, 29, 42], [89, 47.5, -45], [-4, 47.5, -45], 'roof', [0, 1, -0.2]);
  },
});

// Villa or patio home (1990s and 2000s, Chesterfield, Town and Country): one storey under a hip roof, stucco and
// stone, a two-car garage under a front gable, the entry under its own gable on two stone-based columns
bldDesign('wc_villa', {
  area: 'westcounty', w: 140, d: 112, h: 50, weight: 1.1, palette: STL_BY.P.wcStucco,
  make: K => {
    const Y = STL_BY, x0 = -68, x1 = 68, z0 = -54, z1 = 22, ye = 26, stone = '#a89a80';
    K.ring(K.rect(68, 38, 0, -16), 0, ye, 'wall', 0);
    Y.hip(K, { cz: -16, w: 68, d: 38, y: ye, h: 18, roof: 'roof', ov: 4, fa: 'trim' });
    const S = Y.faces(x0, x1, z0, z1);
    Y.pan(K, S.f, 52, 0, 104, 9, 0.3, stone); Y.blk(K, S.f, 0, 104, 9, 10.2, 0, 1.2, '#c8bca4');
    // the garage: forward under a front gable, a stone base, one wide door
    const gx0 = 18, gx1 = 66, gz1 = 52, G = Y.faces(gx0, gx1, 0, gz1);
    K.ring(K.rect(24, 26, 42, 26), 0, 24, 'wall', 0);
    Y.gable(K, { al: 'z', cx: 42, cz: 26, w: 24, d: 26, y: 24, h: 16, roof: 'roof', end: 'wall', ov: 3, rk: 2.5, fa: 'trim', nb: 1 });
    Y.pan(K, G.f, 3.5, 0, 7, 9, 0.3, stone); Y.pan(K, G.f, 44.5, 0, 7, 9, 0.3, stone);
    Y.gdoor(K, G.f, 24, 38, 18, '#e8e2d6', 1);
    Y.pan(K, G.f, 24, 28, 9, 6, 0.6, 'trim'); for (let k = 0; k < 3; k++) Y.pan(K, G.f, 24, 29 + k * 1.6, 7, 0.6, 1.1, '#5a5650');
    Y.win(K, G.l, 36, 9, 12, 13, { mu: 'col', fr: 'trim' });
    // the entry porch: a front gable on two stone-based columns, the door with side lights
    const ex = -22;
    Y.gable(K, { al: 'z', cx: ex, cz: z1 + 3, w: 17, d: 14, y: 24, h: 14, roof: 'roof', end: 'wall', ov: 2, rk: 2, fa: 'trim', nb: 1 });
    K.box(ex - 17, 22, z1 + 13, ex + 17, 24, z1 + 16, 'trim');
    for (const s of [-1, 1]) { K.box(ex + s * 14 - 3, 0, z1 + 11.5, ex + s * 14 + 3, 10, z1 + 17.5, stone); Y.post(K, ex + s * 14, z1 + 14.5, 1.8, 10, 22, 'trim'); }
    K.box(ex - 12, 0, z1, ex + 12, 1.5, z1 + 15, '#b8b2a6');
    Y.door(K, S.f, ex - x0, 1.5, 10, 22, { c: '#4a3426', sl: 1 });
    Y.arch(K, S.f, -50 - x0, 10, 18, 11, 'trim');
    for (const u of [20, 52]) Y.win(K, S.l, u, 9, 12, 13, { mu: 'col', fr: 'trim' });
    for (const u of [24, 50]) Y.win(K, S.r, u, 9, 12, 13, { mu: 'col', fr: 'trim' });
    for (const x of [-46, -10, 30]) Y.win(K, S.b, x1 - x, 9, 14, 13, { mu: 'col', fr: 'trim' });
    K.box(-40, 0, z0 - 2, 10, 1.2, z0, '#b8a890');
    for (const [x, v] of [[-62, 0], [-52, 1], [-40, 0], [4, 1], [12, 0]]) Y.bush(K, x, z1 + 5, 4.5, 7, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowH(K, 0, -16, 68, 38, 26, 18, 'wall', 'roof');
    Y.lowG(K, 42, 26, 24, 26, 24, 16, 'z', 'wall', 'roof');
    Y.pan(K, Y.face([18, 52], [66, 52]), 24, 0, 38, 18, 0.8, '#e8e2d6');
  },
});

// Condominium building (1980s and 90s, Chesterfield, Creve Coeur): three storeys, brick on the ground floor and
// siding above, its two ends standing forward under front gables, stacked balconies in the middle, a glass entry
bldDesign('wc_condo', {
  area: 'westcounty', w: 268, d: 150, h: 100, weight: 0.5, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, cz0 = -60, cz1 = 44, ez1 = 54, ye = 78;
    // the middle: brick then siding, a long side gable over the whole building
    const M = Y.walls(K, -44, 44, cz0, cz1, 0, 26, 'wall', 'wall', 'wall', 'wall');
    Y.walls(K, -44, 44, cz0, cz1, 26, ye, 'trim', 'trim', 'trim', 'trim');
    Y.lap(K, M.f, 0, 88, 26, ye, 'trim:0.84'); Y.lap(K, M.b, 0, 88, 26, ye, 'trim:0.84');
    Y.gable(K, { cz: (cz0 + cz1) / 2, w: 132, d: (cz1 - cz0) / 2, y: ye, h: 22, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4' });
    for (const s of [-1, 1]) {
      const ex0 = s < 0 ? -132 : 44, ex1 = s < 0 ? -44 : 132, ec = (ex0 + ex1) / 2;
      const E = Y.walls(K, ex0, ex1, cz0, ez1, 0, 26, 'wall', 'wall', 'wall', 'wall');
      Y.walls(K, ex0, ex1, cz0, ez1, 26, ye, 'trim', 'trim', 'trim', 'trim');
      for (const [f, l] of [[E.f, 88], [s < 0 ? E.l : E.r, ez1 - cz0], [E.b, 88]]) Y.lap(K, f, 0, l, 26, ye, 'trim:0.84');
      K.band(K.rect(44, (ez1 - cz0) / 2, ec, (ez1 + cz0) / 2), 25.4, 1.6, 0.8, '#d8d0bc');
      Y.gable(K, { al: 'z', cx: ec, cz: ez1 / 2, w: 44, d: ez1 / 2, y: ye, h: 20, roof: 'roof', end: 'trim', ov: 4, rk: 3, fa: '#efece4', nb: 1 });
      Y.pan(K, E.f, 44, ye + 6, 10, 7, 0.6, '#efece4'); Y.pan(K, E.f, 44, ye + 7, 8, 5, 1.0, '#26323d', 3);
      for (const y of [6, 32, 58]) for (const u of [16, 44, 72]) Y.win(K, E.f, u, y, 14, 14, { mu: 'col', sh: u === 44 ? 0 : '#2a2e32' });
      for (const y of [6, 32, 58]) for (const u of [24, 64]) { Y.win(K, s < 0 ? E.l : E.r, u + 6, y, 13, 13, { mu: 'dh', si: 0 }); Y.win(K, E.b, u, y, 13, 13, { mu: 'dh', si: 0 }); }
      // (air conditioners on pads along the side)
      for (const z of [-20, 0, 20]) K.box(s * 132 + s * 0.5 - 4, 0, z - 4, s * 132 + s * 0.5 + 4, 8, z + 4, '#a4a6a2');
    }
    // the middle's balconies: two stacks of slabs on posts, with sliding doors behind them
    for (const bx of [-24, 24]) {
      for (const y of [0, 26, 52]) {
        Y.pan(K, M.f, bx + 44, y + 3, 20, 21, 0.5, '#efece4'); Y.pan(K, M.f, bx + 44, y + 4, 18, 19, 1.0, '#2b3843', 3);
        if (y) { K.box(bx - 15, y - 1.5, cz1, bx + 15, y, cz1 + 12, '#d8d0bc'); Y.rail(K, bx - 15, cz1 + 11.3, bx + 15, cz1 + 11.3, y, 10, '#efece4', 6); }
      }
      for (const s of [-1, 1]) { K.box(bx + s * 14 - 1, 0, cz1 + 10, bx + s * 14 + 1, 62, cz1 + 12, '#efece4', 0, 'b'); Y.rail(K, bx + s * 14.3, cz1, bx + s * 14.3, cz1 + 10, 26, 10, '#efece4', 3); Y.rail(K, bx + s * 14.3, cz1, bx + s * 14.3, cz1 + 10, 52, 10, '#efece4', 3); }
      K.box(bx - 15, 62, cz1, bx + 15, 63.5, cz1 + 12, '#d8d0bc');
    }
    // the entry: a glass door in the middle under a flat canopy
    Y.pan(K, M.f, 44, 0, 14, 22, 0.5, '#efece4'); Y.pan(K, M.f, 44, 0.5, 12, 20, 1.0, '#2b3843', 3); Y.pan(K, M.f, 44, 0.5, 0.9, 20, 1.4, '#efece4');
    K.box(-10, 23, cz1, 10, 25, cz1 + 10, '#efece4'); K.box(-10, 0, cz1, 10, 1, cz1 + 14, '#c8c2b6');
    for (const y of [32, 58]) Y.win(K, M.f, 44, y, 10, 13, { mu: 'col' });
    for (const y of [6, 32, 58]) for (const u of [14, 44, 74]) Y.win(K, M.b, u, y, 14, 13, { mu: 'dh', si: 0 });
    for (const [x, v] of [[-120, 0], [-100, 1], [-60, 0], [60, 1], [100, 0], [120, 1]]) Y.bush(K, x, ez1 + 5, 5, 8, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -8, 132, 52, 78, 22, 'x', 'trim', 'roof');
    for (const s of [-1, 1]) Y.lowG(K, s * 88, 27, 44, 27, 78, 20, 'z', 'trim', 'roof');
    for (const bx of [-24, 24]) K.box(bx - 15, 0, 44, bx + 15, 62, 56, '#d8d0bc');
  },
});

// Tudor revival (1920s and 30s, Ladue, Frontenac): brick with stucco and dark half-timbering in the steep front
// gable, a big front chimney with clay pots, an arched door under a little steep gable, groups of leaded
// casements, and a brick garage wing with arched wooden doors
bldDesign('wc_tudor', {
  area: 'westcounty', w: 184, d: 118, h: 88, weight: 0.6, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, x0 = -70, x1 = 50, z0 = -44, z1 = 26, ye = 54, st = '#e8dfc8', tb = '#4a3426', fr = '#d8cdb4';
    K.ring(K.rect(60, 35, -10, -9), 0, ye, 'wall', 0);
    Y.gable(K, { cx: -10, cz: -9, w: 60, d: 35, y: ye, h: 34, roof: 'roof', end: 'wall', ov: 2.5, rk: 2, fa: '#3a2c22' });
    const S = Y.faces(x0, x1, z0, z1);
    // timbers on a face from u0 to u1, y0 to y1: posts and a rail at the bottom and top; or (gh) posts in a
    // gable's triangle, under a roof rising gh to the middle
    const timber = (f, u0, u1, y0, y1, gh) => {
      const n = Math.round((u1 - u0) / 7), m = (u0 + u1) / 2, hw = (u1 - u0) / 2;
      for (let k = gh ? 1 : 0; k <= (gh ? n - 1 : n); k++) { const u = u0 + (u1 - u0) * k / n, top = gh ? y1 + gh * (1 - Math.abs(u - m) / hw) - 2 : y1; Y.pan(K, f, u, y0, 1.4, top - y0, 0.6, tb); }
      Y.pan(K, f, m, y0, u1 - u0, 1.4, 0.6, tb); if (!gh) Y.pan(K, f, m, y1 - 1.4, u1 - u0, 1.4, 0.6, tb);
    };
    // the front gable wing: brick below, stucco and timber above, its steep gable to the street
    const gx0 = -64, gx1 = -22, gz1 = 40, G = Y.faces(gx0, gx1, 0, gz1);
    K.ring(K.rect(21, 20, -43, 20), 0, 30, 'wall', 0);
    K.ring(K.rect(21, 20, -43, 20), 30, ye, st, 0);
    Y.gable(K, { al: 'z', cx: -43, cz: 8, w: 21, d: 32, y: ye, h: 28, roof: 'roof', end: st, ov: 2.5, rk: 2, fa: '#3a2c22', nb: 1 });
    timber(G.f, 0, 42, 30, ye); timber(G.f, 0, 42, ye, ye, 28);
    K.box(gx0 - 1, 29, gz1, gx1 + 1, 31, gz1 + 1.4, tb);
    for (const u of [12, 21, 30]) Y.win(K, G.f, u, 9, 7.5, 15, { mu: 'col', fr, si: '#b8ab92' });
    Y.win(K, G.f, 21, 36, 16, 11, { mu: 'col', fr: tb, si: 0 });
    // the main block: casement groups below, a stucco and timber band on the second floor
    const BF = Y.face([-22, z1], [50, z1]);
    Y.pan(K, BF, 36, 30, 72, ye - 30.5, 0.3, st);
    timber(BF, 0, 72, 30, ye - 0.5);
    for (const u of [36, 50]) Y.win(K, BF, u, 36, 9, 12, { mu: 'col', fr: tb, si: 0 });
    for (const x of [30, 40]) Y.win(K, S.f, x - x0, 9, 8, 15, { mu: 'col', fr, si: '#b8ab92' });
    // the entry: a small steep gable of brick round an arched door with stone round the arch
    const E = Y.faces(-16, 4, z1, 34);
    K.ring(K.rect(10, 4, -6, z1 + 4), 0, 30, 'wall', 0);
    Y.gable(K, { al: 'z', cx: -6, cz: z1 + 3, w: 10, d: 5, y: 30, h: 16, roof: 'roof', end: 'wall', ov: 1.5, rk: 1.5, fa: '#3a2c22', nb: 1 });
    Y.arch(K, E.f, 10, 1, 13, 16, '#b8ab92'); Y.pan(K, E.f, 10, 1, 11, 16, 1.6, '#5a3a24');
    K.box(-14, 0, 34, 2, 1.5, 40, '#9c907c');
    // the front chimney: wide and stepped, with two clay pots
    K.box(10, 0, z1, 22, 40, z1 + 6, 'wall:0.92', 0, 'b'); K.box(12, 40, z1, 20, 92, z1 + 5, 'wall:0.92', 0, 'b');
    Y.quad(K, [10, 40, z1 + 6], [22, 40, z1 + 6], [20, 43, z1 + 5], [12, 43, z1 + 5], 'wall:0.8', [0, 1, 1]);
    K.box(11, 92, z1 - 1, 21, 94, z1 + 6, '#9c907c', 0, 'b');
    for (const x of [14, 18]) K.cyl(x, 94, z1 + 2.5, 1.4, 6, '#a0583a', 8);
    // sides and back
    for (const u of [16, 50]) { Y.win(K, S.l, u, 9, 10, 15, { mu: 'col', fr }); Y.win(K, S.l, u, 34, 10, 13, { mu: 'col', fr }); }
    for (const x of [-50, -20, 10, 36]) Y.win(K, S.b, x1 - x, 34, 10, 13, { mu: 'col', fr });
    Y.door(K, S.b, x1 + 30, 1, 9, 20, { c: '#4a3426' });
    // the garage wing at the right: brick, a side gable, two arched wooden doors
    const W = Y.faces(50, 92, -40, 14);
    K.ring(K.rect(21, 27, 71, -13), 0, 26, 'wall', 0);
    Y.gable(K, { cx: 72, cz: -13, w: 22, d: 27, y: 26, h: 22, roof: 'roof', end: 'wall', ov: 2.5, rk: 2, fa: '#3a2c22', nb: 1 });
    for (const u of [11, 31]) { Y.arch(K, W.f, u, 0, 16, 10, '#b8ab92'); Y.pan(K, W.f, u, 0, 14.5, 10, 1.6, '#6a4a30'); for (let k = 1; k < 5; k++) Y.pan(K, W.f, u - 7.25 + k * 2.9, 0, 0.5, 16, 2.0, '#4a3220'); }
    for (const [x, v] of [[-60, 0], [-26, 1], [30, 0], [44, 1]]) Y.bush(K, x, (x < -20 ? gz1 : z1) + 5, 5, 8, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, -10, -9, 60, 35, 54, 34, 'x', 'wall', 'roof');
    Y.lowG(K, -43, 20, 21, 20, 54, 28, 'z', '#e8dfc8', 'roof');
    Y.lowG(K, 71, -13, 21, 27, 26, 22, 'x', 'wall', 'roof');
    K.box(12, 0, 26, 20, 94, 31, 'wall');
  },
});

// Modern farmhouse (2010s, Chesterfield): white board and batten, black window frames and gutters, a steep main
// roof and a steep front gable, a porch with a black standing-seam metal roof on cedar posts, a board-and-batten
// garage with dark carriage doors
bldDesign('wc_farmhouse', {
  area: 'westcounty', w: 196, d: 116, h: 84, weight: 0.9, palette: STL_BY.P.wcFarm,
  make: K => {
    const Y = STL_BY, x0 = -72, x1 = 40, z0 = -40, z1 = 26, ye = 52, bk = '#26282a', wood = '#a07a52', pz = 44;
    K.ring(K.rect(56, 33, -16, -7), 0, ye, 'wall', 0);
    const S = Y.faces(x0, x1, z0, z1);
    for (const [f, l] of [[S.f, 112], [S.l, 66], [S.b, 112]]) Y.battens(K, f, 0, l, 2, ye, 'wall:0.9', 6, 0.9);
    Y.gable(K, { cx: -16, cz: -7, w: 56, d: 33, y: ye, h: 32, roof: 'roof', end: 'wall', ov: 2, rk: 2, fa: bk, so: '#3a3c3e' });
    // the front gable over the left bay, steep, flush with the wall, with a small square window in it
    Y.gable(K, { al: 'z', cx: -52, cz: 0, w: 20, d: 26, y: ye, h: 26, roof: 'roof', end: 'wall', ov: 2, rk: 2, fa: bk, so: '#3a3c3e', nb: 1 });
    Y.win(K, S.f, 20, ye + 6, 8, 8, { mu: 0, fr: bk, si: 0 });
    for (const y of [8, 32]) Y.win(K, S.f, 20, y, 22, y < 20 ? 18 : 14, { mu: 'pic', fr: bk, si: 0 });
    for (const x of [-12, 16]) Y.win(K, S.f, x - x0, 32, 11, 14, { mu: 'dh', fr: bk, si: 0 });
    Y.win(K, S.f, 20 - x0, 10, 13, 16, { mu: 'dh', fr: bk, si: 0 });
    Y.door(K, S.f, -12 - x0, 3, 10, 22, { c: '#1e2022', fr: bk });
    Y.pan(K, S.f, -12 - x0, 15, 6, 8, 1.6, '#2b3843', 3);
    // the porch: a black standing-seam metal roof on cedar posts, a concrete floor, lamps by the door
    K.box(-32, 0, z1, x1, 3, pz, '#c8c2b6');
    for (const x of [-28, -4, 18, 37]) { K.box(x - 2, 3, pz - 4, x + 2, 25, pz, wood, 0, 'tb'); K.box(x - 2.5, 3, pz - 4.5, x + 2.5, 5, pz + 0.5, '#5a5650'); }
    K.box(-32, 25, pz - 4.5, x1, 28, pz + 0.5, wood);
    Y.shed(K, -33, x1 + 1, z1, pz + 3, 28, 34, '#2f3234', bk);
    for (let x = -30; x < x1; x += 4) Y.quad(K, [x, 28.4, pz + 3], [x + 0.7, 28.4, pz + 3], [x + 0.7, 34.4, z1], [x, 34.4, z1], '#45474a', [0, 21, 6]);
    for (const s of [-1, 1]) K.box(-12 + s * 9 - 1, 15, z1, -12 + s * 9 + 1, 19, z1 + 1.6, '#1e2022');
    for (const u of [16, 50]) { Y.win(K, S.l, u, 10, 11, 16, { mu: 'dh', fr: bk, si: 0 }); Y.win(K, S.l, u, 32, 11, 14, { mu: 'dh', fr: bk, si: 0 }); }
    for (const x of [-56, -30, 0, 24]) Y.win(K, S.b, x1 - x, 32, 11, 14, { mu: 'dh', fr: bk, si: 0 });
    Y.pan(K, S.b, x1 + 40, 3, 30, 22, 0.5, bk); Y.pan(K, S.b, x1 + 40, 4, 28, 20, 1.0, '#2b3843', 3);
    // the garage: board and batten, a steep front gable, two dark wooden carriage doors with windows
    const G = Y.faces(x1, 96, -36, 22);
    K.ring(K.rect(28, 29, 68, -7), 0, 24, 'wall', 0);
    for (const [f, l] of [[G.f, 56], [G.r, 58], [G.b, 56]]) Y.battens(K, f, 0, l, 2, 24, 'wall:0.9', 6, 0.9);
    Y.gable(K, { al: 'z', cx: 68, cz: -7, w: 28, d: 29, y: 24, h: 24, roof: 'roof', end: 'wall', ov: 2, rk: 2, fa: bk, so: '#3a3c3e' });
    for (const u of [15, 41]) { Y.gdoor(K, G.f, u, 21, 18, '#5a4030', 1); Y.pan(K, G.f, u, 9, 0.6, 8, 1.6, '#3a2a20'); }
    Y.win(K, G.f, 28, 30, 8, 8, { mu: 0, fr: bk, si: 0 });
    for (const s of [-1, 1]) K.box(68 + s * 27.5 - 1, 15, 22, 68 + s * 27.5 + 1, 19, 23.6, '#1e2022');
    for (const [x, v] of [[-68, 0], [-56, 1], [-42, 0]]) Y.bush(K, x, z1 + 5, 4.5, 7, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, -16, -7, 56, 33, 52, 32, 'x', 'wall', 'roof');
    Y.lowG(K, -52, 0, 20, 26, 52, 26, 'z', 'wall', 'roof');
    Y.lowG(K, 68, -7, 28, 29, 24, 24, 'z', 'wall', 'roof');
    Y.quad(K, [-33, 28, 47], [41, 28, 47], [41, 34, 26], [-33, 34, 26], '#2f3234', [0, 1, 1]);
  },
});

// Attached villas (2000s, Chesterfield, Ballwin): three one-storey homes in one building under a long hip roof,
// each with a front-gabled two-car garage (the middle and right ones in a pair) and a door under a little porch
bldDesign('wc_villas', {
  area: 'westcounty', w: 290, d: 108, h: 46, weight: 0.5, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, x0 = -144, x1 = 144, z0 = -52, z1 = 14, ye = 26, uw = 96;
    const S = Y.walls(K, x0, x1, z0, z1, 0, ye, 'wall', 'trim', 'trim', 'trim');
    Y.lap(K, S.l, 0, z1 - z0, 3, ye, 'trim:0.84'); Y.lap(K, S.r, 0, z1 - z0, 3, ye, 'trim:0.84'); Y.lap(K, S.b, 0, x1 - x0, 3, ye, 'trim:0.84');
    K.band(K.rect(144, 33, 0, -19), 0, 3, 0.5, '#a8a196');
    Y.hip(K, { cz: -19, w: 144, d: 33, y: ye, h: 16, roof: 'roof', ov: 4, fa: '#efece4' });
    for (let k = 0; k < 3; k++) {
      const uc = x0 + uw * (k + 0.5), m = k === 2 ? -1 : 1;
      // the garage, toward one side of the unit, under a front gable
      const gc = k === 0 ? uc + 20 : k === 1 ? uc + 25 : uc - 25;
      const gw = Y.walls(K, gc - 21, gc + 21, -4, 42, 0, 24, 'wall', 'trim', 'trim', 'trim');
      Y.gable(K, { al: 'z', cx: gc, cz: 19, w: 21, d: 23, y: 24, h: 14, roof: 'roof', end: 'wall', ov: 2.5, rk: 1.6, fa: '#efece4', nb: 1 });
      Y.gdoor(K, gw.f, 21, 36, 17.5, '#ece8de', 1);
      Y.pan(K, gw.f, 21, 27, 7, 5, 0.6, '#efece4');
      // the door and a window on the other side, under a little porch roof on two posts
      const dx = gc - m * 46, wx = gc - m * 30;
      Y.door(K, S.f, dx - x0, 2, 9.5, 21, { c: ['#24303a', '#5a1e1e', '#2e4a3a'][k], sl: 1 });
      Y.shed(K, dx - 12, dx + 12, z1, z1 + 12, 24, 28, 'roof', '#efece4');
      for (const s of [-1, 1]) Y.post(K, dx + s * 10.5, z1 + 10, 1.4, 2, 23.5, '#efece4');
      K.box(dx - 12, 0, z1, dx + 12, 2, z1 + 12, '#b8b2a6');
      Y.win(K, S.f, wx - x0, 8, 13, 14, { mu: 'col', sh: '#22262a' });
      Y.win(K, S.b, x1 - uc, 8, 16, 14, { mu: 'col' });
      Y.bush(K, wx, z1 + 5, 5, 7, k % 2);
    }
  },
  low: K => {
    const Y = STL_BY;
    Y.lowH(K, 0, -19, 144, 33, 26, 16, 'wall', 'roof');
    for (const gc of [-76, 25, 71]) Y.lowG(K, gc, 19, 21, 23, 24, 14, 'z', 'wall', 'roof');
  },
});

// 1970s mansard house (Chesterfield, Town and Country): brick below, the upper storey inside a steep shingled
// mansard with boxed dormers, double front doors with tall side lights under a little mansard canopy, a garage
// wing with its own mansard
bldDesign('wc_mansard', {
  area: 'westcounty', w: 194, d: 104, h: 62, weight: 0.8, palette: STL_BY.P.wcBrick,
  make: K => {
    const Y = STL_BY, x0 = -82, x1 = 40, z0 = -40, z1 = 30, yb = 30, ym = 58, bk = '#1e2226';
    K.ring(K.rect(61, 35, -21, -5), 0, yb, 'wall', 0);
    K.band(K.rect(61, 35, -21, -5), 0, 3, 0.5, '#a8a196');
    K.ring(K.rect(62.5, 36.5, -21, -5), yb - 2, yb, '#efece4', 0); K.cap(K.rect(62.5, 36.5, -21, -5), yb - 2, '#c8c4ba', false);
    K.loft(K.rect(62.5, 36.5, -21, -5), yb, K.rect(55, 29, -21, -5), ym, 'roof');
    K.ring(K.rect(55.6, 29.6, -21, -5), ym, ym + 2, '#efece4', 0);
    K.cap(K.rect(55.6, 29.6, -21, -5), ym + 2, 'roof:0.75');
    Y.chim(K, -48, -16, 10, 8, ym, ym + 14, 'wall:0.9');
    // the dormers: boxes standing out of the mansard, each with a window and a sloping hood
    for (const x of [-68, -46, 4, 26]) {
      K.box(x - 7.5, 34, 20, x + 7.5, 52, 31, 'roof:0.9', 0, 'b');
      Y.win(K, Y.face([x - 7.5, 31], [x + 7.5, 31]), 7.5, 37, 9, 11, { mu: 'col', si: 0 });
      Y.quad(K, [x - 8.5, 52, 32], [x + 8.5, 52, 32], [x + 8.5, 55, 24], [x - 8.5, 55, 24], 'roof', [0, 1, 0.4]);
    }
    const S = Y.faces(x0, x1, z0, z1);
    for (const x of [-68, -46, 4, 26]) Y.win(K, S.f, x - x0, 9, 13, 16, { mu: 'col', sh: bk });
    // the double doors with side lights and a canopy shaped like a small mansard
    Y.pan(K, S.f, -21 - x0, 3, 28, 23.5, 0.5, '#efece4');
    for (const s of [-1, 1]) { Y.pan(K, S.f, -21 - x0 + s * 5, 3, 9.6, 21, 1.0, '#5a2e22'); Y.pan(K, S.f, -21 - x0 + s * 5, 14, 7, 8, 1.4, '#6a3a2c'); Y.pan(K, S.f, -21 - x0 + s * 5, 5, 7, 7, 1.4, '#6a3a2c'); Y.pan(K, S.f, -21 - x0 + s * 12, 4, 3.5, 19, 1.0, '#2b3843', 3); }
    K.loft(K.rect(17, 5, -21, z1 + 5), 27, K.rect(15, 3, -21, z1 + 3), 33, 'roof'); K.cap(K.rect(15, 3, -21, z1 + 3), 33, 'roof:0.8');
    K.box(-36, 0, z1, -6, 3, z1 + 9, '#b8b2a6');
    for (const u of [20, 50]) Y.win(K, S.l, u, 9, 12, 15, { mu: 'col' });
    for (const x of [-60, -30, 0, 24]) Y.win(K, S.b, x1 - x, 9, 13, 15, { mu: 'col' });
    // the garage wing
    const G = Y.faces(x1, 96, -34, 26);
    K.ring(K.rect(28, 30, 68, -4), 0, 24, 'wall', 0);
    K.ring(K.rect(29.5, 31.5, 68, -4), 22, 24, '#efece4', 0); K.cap(K.rect(29.5, 31.5, 68, -4), 22, '#c8c4ba', false);
    K.loft(K.rect(29.5, 31.5, 68, -4), 24, K.rect(24, 26, 68, -4), 36, 'roof'); K.cap(K.rect(24, 26, 68, -4), 36, 'roof:0.75');
    Y.gdoor(K, G.f, 28, 40, 18, '#ece8de');
    for (const [x, v] of [[-76, 0], [-58, 1], [-36, 0], [-4, 1], [14, 0], [34, 1]]) Y.bush(K, x, z1 + 5, 4.5, 7, v);
  },
  low: K => {
    K.ring(K.rect(61, 35, -21, -5), 0, 30, 'wall', 0);
    K.loft(K.rect(62.5, 36.5, -21, -5), 30, K.rect(55, 29, -21, -5), 58, 'roof', 0, 'roof:0.75');
    K.ring(K.rect(28, 30, 68, -4), 0, 24, 'wall', 0);
    K.loft(K.rect(29.5, 31.5, 68, -4), 24, K.rect(24, 26, 68, -4), 36, 'roof', 0, 'roof:0.75');
  },
});

// Office building in an office park (big): Chesterfield Valley and Creve Coeur's Maryville Centre. Four storeys of
// precast bands and ribbon windows either side of a taller glass entrance hall, a canopy on round columns, plant
// on the roof, a low sign wall on the lawn
bldDesign('wc_office', {
  area: 'westcounty', w: 420, d: 176, h: 92, role: 'big', weight: 1, palette: STL_BY.P.wcOffice,
  make: K => {
    const Y = STL_BY, z1 = 60, yt = 84;
    // the two wings: precast with ribbon windows, a plain parapet and its coping
    for (const s of [-1, 1]) {
      const cx = s * 118, r = K.rect(88, 68, cx, -8);
      K.ring(r, 0, 4, 'wall:0.85', 0);
      K.ring(r, 4, yt, 'wall', FACADE.ribbon);
      K.ring(r, yt, yt + 6, 'wall', 0);
      Y.coping(K, r, yt + 6, 1.5, 0.8, 1.6, 'wall:1.08');
      K.cap(r, yt + 2, '#7a7c7e');
      for (const y of [24, 44, 64]) K.band(r, y - 1, 1.6, 0.6, 'wall:1.08');
    }
    // the entrance hall: glass, taller, between the wings
    const g = K.rect(30, 70, 0, -6);
    K.ring(g, 0, yt + 12, 'trim', FACADE.curtain); K.cap(g, yt + 10, '#6e7072');
    Y.coping(K, g, yt + 12, 1.5, 0.8, 1.6, 'wall:1.08');
    for (const x of [-30.5, 30.5]) K.box(x - 2, 0, -76, x + 2, yt + 13, 64.5, 'wall:1.05');
    // the canopy over the doors on round columns, the doors, the paving
    K.box(-34, 26, z1 + 4, 34, 29, z1 + 26, 'wall:1.05');
    for (const x of [-28, 28]) K.cyl(x, 0, z1 + 22, 2.2, 26, 'wall:1.05', 10);
    const F = Y.face([-30, 64], [30, 64]);
    for (const u of [20, 40]) { Y.pan(K, F, u, 0, 14, 21, 0.6, '#2a2c2e'); Y.pan(K, F, u, 0.5, 12, 20, 1.1, '#3a4a55', 3); }
    K.box(-40, 0, z1 + 4, 40, 0.8, 88, '#c8c4bc');
    // plant on the roof: air handlers
    for (const [x, z] of [[-130, -20], [100, -30], [140, 10]]) { K.box(x - 14, yt + 2, z - 10, x + 14, yt + 14, z + 10, '#9a9c98'); K.box(x - 6, yt + 14, z - 6, x + 6, yt + 16, z + 6, '#6a6c6a'); }
    // the sign wall on the lawn, and shrubs along the front
    K.box(-160, 0, 78, -110, 10, 84, 'wall:0.9'); Y.pan(K, Y.face([-160, 84], [-110, 84]), 25, 3, 40, 5, 0.6, 'trim');
    for (let x = -190; x <= 190; x += 22) if (Math.abs(x) > 44) Y.bush(K, x, 66, 5, 8, Math.round(x / 22) % 2);
  },
  low: K => {
    for (const s of [-1, 1]) K.prism(K.rect(88, 68, s * 118, -8), 0, 90, 'wall', FACADE.ribbon, '#7a7c7e');
    K.prism(K.rect(30, 70, 0, -6), 0, 96, 'trim', FACADE.curtain, '#6e7072');
    K.box(-34, 26, 64, 34, 29, 86, 'wall');
  },
});

// A brick colonial church with a white steeple (big): Ladue Chapel and the many like it. A tall brick nave with
// arched windows, a white portico of four columns under a pediment, a square tower stage, an open belfry and a
// tall spire; a one-storey fellowship hall behind at the side
bldDesign('wc_church', {
  area: 'westcounty', w: 224, d: 176, h: 76, role: 'big', weight: 1, spacing: 3500, palette: STL_BY.P.wcEstate,
  make: K => {
    const Y = STL_BY, nx = 44, z0 = -84, z1 = 44, ye = 44, wt = '#f2efe6';
    K.ring(K.rect(nx, 64, 0, -20), 0, ye, 'wall', 0);
    K.band(K.rect(nx, 64, 0, -20), ye - 4, 4, 2, wt);
    Y.gable(K, { al: 'z', cz: -20, w: nx, d: 64, y: ye, h: 30, roof: 'roof', end: 'wall', ov: 2, rk: 2, fa: wt });
    const N = Y.faces(-nx, nx, z0, z1);
    // tall arched windows down each side, the clear glass of a colonial church
    for (const u of [18, 42, 66, 90, 114]) { Y.arch(K, N.l, u, 8, 12, 22, wt); Y.arch(K, N.r, u, 8, 12, 22, wt); }
    // the portico: steps, four columns, an entablature and a pediment
    K.box(-34, 0, z1, 34, 4, z1 + 18, '#d8d0c0');
    for (let k = 0; k < 2; k++) K.box(-30 + k * 2, 0, z1 + 18 + k * 3, 30 - k * 2, 4 - (k + 1) * 1.5, z1 + 21 + k * 3, '#c8c0b0');
    for (const x of [-27, -9, 9, 27]) Y.col(K, x, z1 + 14, 2.6, 4, 42, wt);
    K.box(-33, 42, z1, 33, 47, z1 + 18, wt);
    Y.gable(K, { al: 'z', cz: z1 + 8, w: 33, d: 10, y: 47, h: 15, roof: 'roof', end: wt, ov: 0.5, rk: 1, fa: wt, nb: 1 });
    Y.door(K, N.f, nx, 4, 14, 26, { c: '#2a3a30', fr: wt, fan: 1 });
    for (const x of [-24, 24]) Y.arch(K, N.f, nx + x, 10, 9, 16, wt);
    // the steeple: a white square stage on the ridge, a belfry with arched openings, a tall spire
    const sz = 24;
    K.prism(K.rect(13, 13, 0, sz), 60, 96, wt, 0, wt);
    K.band(K.rect(13, 13, 0, sz), 96, 3, 1.5, wt);
    Y.pan(K, Y.face([-13, sz + 13], [13, sz + 13]), 13, 78, 10, 10, 0.6, '#2a2c2e');
    K.ring(K.rect(10, 10, 0, sz), 99, 124, wt, 0);
    for (const f of Object.values(Y.faces(-10, 10, sz - 10, sz + 10))) Y.arch(K, f, 10, 103, 9, 12, wt);
    K.band(K.rect(10, 10, 0, sz), 124, 3, 1.5, wt);
    K.ring(K.ngon(8.5, 8, 0, sz, Math.PI / 8), 127, 138, wt, 0);
    K.pyramid(K.ngon(8.5, 8, 0, sz, Math.PI / 8), 138, 66, wt);
    K.cyl(0, 204, sz, 0.8, 10, '#c8a44a', 6);
    // the fellowship hall: one storey of brick, a hip roof, a row of windows
    const hx0 = -110, hx1 = -44, hz0 = -84, hz1 = -4, H = Y.faces(hx0, hx1, hz0, hz1);
    K.ring(K.rect(33, 40, -77, -44), 0, 28, 'wall', 0);
    Y.hip(K, { cx: -77, cz: -44, w: 33, d: 40, y: 28, h: 13, roof: 'roof', ov: 3, fa: wt });
    for (const u of [12, 33, 54]) Y.win(K, H.f, u, 8, 12, 14, { mu: 'col', fr: wt });
    for (const u of [16, 40, 64]) Y.win(K, H.l, u, 8, 12, 14, { mu: 'col', fr: wt });
    for (const [x, v] of [[-40, 0], [40, 1], [-100, 0], [-60, 1]]) Y.bush(K, x, (x < -44 ? hz1 : z1) + 5, 5, 8, v);
  },
  low: K => {
    const Y = STL_BY;
    Y.lowG(K, 0, -20, 44, 64, 44, 30, 'z', 'wall', 'roof');
    K.box(-33, 0, 44, 33, 50, 62, '#f2efe6');
    K.prism(K.rect(13, 13, 0, 24), 60, 124, '#f2efe6', 0, '#f2efe6'); K.pyramid(K.rect(9, 9, 0, 24), 124, 80, '#f2efe6');
    Y.lowH(K, -77, -44, 33, 40, 28, 13, 'wall', 'roof');
  },
});
