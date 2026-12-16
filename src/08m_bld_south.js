// ---------- the city's buildings: south city and the Hill (designs for 08k_bld_kit.js; helper object, if any: STL_BS) ----------
// South city (Soulard, Lafayette Square, Benton Park, Tower Grove, Bevo, Dutchtown, Carondelet): red brick flats a
// gangway apart on deep narrow lots, parapet fronts with corbelled cornices, Second Empire rows, shotgun houses,
// corner stores and taverns. The Hill and the southwest city: small brick shotgun cottages and bungalows, 1930s
// brick cottages with steep gables (St. Louis Hills), neat lawns.
// Every design is drawn at the origin with its front (+z) toward the street, x across the front, y up, at 2.6
// units to a foot (a storey about 26 to 30, a door about 21 tall and 9 wide). Parts tagged 'wall', 'trim' and
// 'roof' take each copy's own colours from the area's palette.

// The lot rules (BLD_AREA in 08k_bld_kit.js), tuned to the research (tools/area_styles.md):
// south city: lots 25 to 40 feet wide (a four-family is about 40), only a 2 to 4 foot gangway between buildings
// (the owner: "only a few feet of space between each building, and they go back pretty far"), fronts at the
// sidewalk to 8 feet back.
Object.assign(BLD_AREA.southcity, { lot: [62, 116], gap: [5, 11], set: [6, 20], deep: 110 });
// the Hill and the southwest city: the Hill's 25 to 30 foot lots 3 to 6 feet apart, and St. Louis Hills' 35 to 45
// foot lots with wider side yards; front lawns 8 to 18 feet deep
Object.assign(BLD_AREA.hill, { lot: [60, 112], gap: [9, 20], set: [20, 46], deep: 100,
  // red-brown and dark tapestry brick, a little buff; trim cream, white, green and the Hill's red; grey or brown
  // asphalt and red clay tile roofs
  palette: { wall: ['#8b4a35', '#9c4a35', '#a65a3e', '#5e3b2e', '#7a4a36', '#b06b4c', '#c08a6a', '#a88a6c', '#6e4436'], trim: ['#e8e0cc', '#efe8da', '#f4f0e6', '#3a5a3a', '#7a2a24'], roof: ['#4a4744', '#55504b', '#6b4a3a', '#8a4a32', '#5a5c60'] } });

const STL_BS = {
  // fixed colours for what does not change from copy to copy
  GLASS: '#1e2a36', STONE: '#cfc4ae', FOUND: '#b2a790', IRON: '#26282a', CONC: '#b9b5ab', WOOD: '#8e8576', TAR: '#3c3b3a',
  // raise the building's highest point (the kit does this itself for its own pieces)
  up(K, y) { if (y > K.top) K.top = y; },
  // a direction in the model's own frame, turned the way the kit turns the model
  dir(K, w) { return [K.F * w[0], w[1], K.F * w[2]]; },
  // one triangle, facing toward want
  tri(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = STL_BS.dir(K, want);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
    STL_BS.up(K, Math.max(a[1], b[1], c[1]));
  },
  // one flat four-cornered piece (corners in order round it), facing toward want
  quad(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), STL_BS.dir(K, want), K.c(col), mat || 0);
    STL_BS.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // a flat outline of any number of corners (convex), filled as a fan from its first corner
  // (its corners are shared by its triangles, so a many-sided outline stays cheap)
  poly(K, pts, col, want, mat) {
    const L = K.L, c = K.c(col), w = STL_BS.dir(K, want), l = Math.hypot(w[0], w[1], w[2]) || 1, Q = pts.map(p => K.P(p[0], p[1], p[2])), k0 = L.n;
    for (const q of Q) L.v(q[0], q[1], q[2], w[0] / l, w[1] / l, w[2] / l, c, mat || 0);
    for (let i = 1; i + 1 < Q.length; i++) {
      const a = Q[0], b = Q[i], d = Q[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) L.i3(k0, k0 + i, k0 + i + 1); else L.i3(k0, k0 + i + 1, k0 + i);
    }
    for (const p of pts) STL_BS.up(K, p[1]);
  },
  // a wall face running from plan point a toward plan point b: at(u, o) is the plan point u along it and o out
  // from it, n its outward direction
  face(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, n = [-uz, ux];
    return { len, n, u: [ux, uz], at: (u, o) => [a[0] + ux * u + n[0] * o, a[1] + uz * u + n[1] * o] };
  },
  // the faces of a box-shaped block: the front (+z) at z, where u is x; the back at z, where u is -x; the right
  // side (+x) at x, where u is -z; the left side at x, where u is z
  fr(z) { return STL_BS.face([0, z], [1, z]); },
  bk(z) { return STL_BS.face([0, z], [-1, z]); },
  rt(x) { return STL_BS.face([x, 0], [x, -1]); },
  lf(x) { return STL_BS.face([x, 0], [x, 1]); },
  // a flat panel on face f: centre u, from y up h, w wide, standing out o. arch: true a round top, 'seg' a
  // shallow segmental top, 'gab' a pointed top
  pan(K, f, u, y, w, h, col, mat, arch, o) {
    o = o == null ? 0.6 : o; const pts = [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h]];
    if (arch === 'seg') for (let k = 1; k < 8; k++) { const t = k / 8; pts.push([u + w / 2 - w * t, y + h + w * 0.17 * Math.sin(Math.PI * t)]); }
    else if (arch === 'gab') pts.push([u, y + h + w * 0.5]);
    else if (arch) for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; pts.push([u + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2]); }
    pts.push([u - w / 2, y + h]);
    STL_BS.poly(K, pts.map(([uu, yy]) => { const p = f.at(uu, o); return [p[0], yy, p[1]]; }), col, [f.n[0], 0, f.n[1]], mat);
  },
  // a block on face f, from u0 to u1 along it, y0 to y1 up and o0 to o1 out (a sill, a lintel, a pier); the
  // faces used are square to the plan, so this is a plain box
  slab(K, f, u0, u1, y0, y1, o0, o1, col, mat, skip) {
    // (on a slanting face, such as a cut-off corner, a block along a line instead)
    if (Math.abs(f.u[0]) > 0.01 && Math.abs(f.u[1]) > 0.01) { const om = (o0 + o1) / 2, a = f.at(u0, om), b = f.at(u1, om); K.seg(a[0], a[1], b[0], b[1], (o1 - o0) / 2, y0, y1, col); return; }
    const a = f.at(u0, o0), b = f.at(u1, o1);
    // (a block standing on the wall leaves out its hidden back)
    if (skip == null && o0 > -0.01) skip = f.n[1] > 0.5 ? 'n' : f.n[1] < -0.5 ? 's' : f.n[0] > 0.5 ? 'w' : 'e';
    K.box(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), col, mat, skip);
  },
  // a window on face f: glass w by h from y, centre u, in a frame (o.frame, default the trim colour), with a
  // stone sill and a head: o.head 'flat' a stone lintel, 'seg' a segmental brick arch, 'arch' a round brick arch,
  // 'hood' a moulded hood with a cap, 'stoneseg' a segmental stone hood, 'none'. o.shut: shutters of that colour;
  // o.rail false leaves out the meeting rail; o.sill false the sill; o.lites: panes across (a muntin each)
  win(K, f, u, y, w, h, o) {
    o = o || {}; const S = STL_BS, fc = o.frame || 'trim', hd = o.head || 'flat', st = o.stone || S.STONE;
    const ar = hd === 'arch' ? true : (hd === 'seg' || hd === 'stoneseg') ? 'seg' : 0;
    if (hd === 'arch' || hd === 'seg') S.pan(K, f, u, y + h * 0.4, w + 6, h * 0.6 + 1.6, o.arc || 'wall:0.72', 0, ar, 0.6);
    if (hd === 'stoneseg') S.pan(K, f, u, y + h * 0.4, w + 7, h * 0.6 + 2.2, st, 0, 'seg', 0.6);
    S.pan(K, f, u, y - 1.2, w + 2.4, h + (ar ? 1.2 : 2.4), fc, 0, ar, 1.2);
    S.pan(K, f, u, y, w, h, S.GLASS, 3, ar, 1.8);
    if (o.rail !== false) S.slab(K, f, u - w / 2, u + w / 2, y + h * 0.52 - 0.6, y + h * 0.52 + 0.6, 0, 2.4, fc);
    if (o.lites) for (let k = 1; k < o.lites; k++) { const x = u - w / 2 + w * k / o.lites; S.slab(K, f, x - 0.35, x + 0.35, y, y + h, 0, 2.2, fc); }
    if (o.sill !== false) S.slab(K, f, u - w / 2 - 2, u + w / 2 + 2, y - 2.8, y - 1.2, 0, 2.6, st);
    if (hd === 'flat') S.slab(K, f, u - w / 2 - 2.4, u + w / 2 + 2.4, y + h + 1.2, y + h + 4.6, 0, 1.6, st);
    if (hd === 'hood') {
      S.slab(K, f, u - w / 2 - 2.6, u + w / 2 + 2.6, y + h + 1.2, y + h + 5.4, 0, 2, o.hoodC || fc);
      S.slab(K, f, u - w / 2 - 3.8, u + w / 2 + 3.8, y + h + 5.4, y + h + 6.8, 0, 3.2, o.hoodC || fc);
    }
    if (o.shut) for (const s of [-1, 1]) S.pan(K, f, u + s * (w / 2 + 3.4), y, 4.6, h, o.shut, 0, 0, 1.2);
  },
  // a front door on face f: the door w by h from y, centre u, with a glass transom over it and a head like a
  // window's (o.head), a frame of trim, panels on the door and a light (glass) in its upper half
  door(K, f, u, y, w, h, o) {
    o = o || {}; const S = STL_BS, fc = o.frame || 'trim', col = o.col || '#4a3326', hd = o.head || 'flat', tr = o.transom == null ? 5 : o.transom;
    const ar = hd === 'arch' ? true : hd === 'seg' ? 'seg' : 0, H = h + (tr ? tr + 1.2 : 0);
    if (ar) S.pan(K, f, u, y + H * 0.5, w + 6, H * 0.5 + 1.6, o.arc || 'wall:0.72', 0, ar, 0.6);
    S.pan(K, f, u, y, w + 3, H + (ar ? 0.6 : 1.6), fc, 0, ar, 1.2);
    S.pan(K, f, u, y, w, h, col, 0, 0, 1.8);
    S.pan(K, f, u, y + h * 0.55, w * 0.6, h * 0.34, S.GLASS, 3, 0, 2.3);
    S.pan(K, f, u, y + h * 0.1, w * 0.6, h * 0.32, K.shade(col, 0.8), 0, 0, 2.3);
    if (tr) S.pan(K, f, u, y + h + 1.2, w, tr, S.GLASS, 3, ar, 1.8);
    if (hd === 'flat') S.slab(K, f, u - w / 2 - 3, u + w / 2 + 3, y + H + 1.4, y + H + 5, 0, 1.8, o.stone || S.STONE);
    if (hd === 'hood') {
      S.slab(K, f, u - w / 2 - 3, u + w / 2 + 3, y + H + 1.4, y + H + 5.6, 0, 2.2, fc);
      S.slab(K, f, u - w / 2 - 4.2, u + w / 2 + 4.2, y + H + 5.6, y + H + 7, 0, 3.4, fc);
    }
  },
  // steps up to a door: from the threshold height y at the wall line z out toward the street, n steps each run
  // deep, w wide round x; rails: the colour of iron handrails either side
  steps(K, x, w, z, y, n, run, col, rails) {
    for (let k = 0; k < n; k++) K.box(x - w / 2, 0, z + k * run, x + w / 2, y * (n - k) / n, z + (k + 1) * run, col);
    if (rails) for (const s of [-1, 1]) {
      const xr = x + s * (w / 2 - 0.7), zt = z + n * run - 0.8;
      K.strut([xr, y + 13, z + run * 0.6], [xr, y / n + 13, zt], 0.5, rails);
      K.box(xr - 0.6, y / n, zt - 0.6, xr + 0.6, y / n + 13.6, zt + 0.6, rails);
      K.box(xr - 0.6, y, z + run * 0.6 - 0.6, xr + 0.6, y + 13.6, z + run * 0.6 + 0.6, rails);
    }
  },
  // a gable roof over a w by d rectangle (half sizes) round (cx, cz), eaves at y, ridge h higher, the ridge
  // running along x ('x') or along z ('z'); the triangular gable ends are walls of colour endC (null: none);
  // ov is how far the roof overhangs
  gable(K, cx, cz, w, d, y, h, along, roofC, endC, ov) {
    const S = STL_BS, ax = along === 'x';
    const M = (u, yy, v) => ax ? [cx + u, yy, cz + v] : [cx + v, yy, cz + u], MW = (u, yy, v) => ax ? [u, yy, v] : [v, yy, u];
    const W = ax ? w : d, D = ax ? d : w, e = ov == null ? 3 : ov, s = h / D, yl = y - e * s, t = 1.4, under = K.shade(roofC, 0.5);
    for (const sd of [-1, 1]) {
      S.quad(K, M(-W - e, yl, sd * (D + e)), M(W + e, yl, sd * (D + e)), M(W + e, y + h, 0), M(-W - e, y + h, 0), roofC, MW(0, 1, sd * s));
      S.quad(K, M(-W - e, yl - t, sd * (D + e)), M(W + e, yl - t, sd * (D + e)), M(W + e, y + h - t, 0), M(-W - e, y + h - t, 0), under, MW(0, -1, -sd * s));
      if (endC) S.tri(K, M(sd * W, y, -D), M(sd * W, y, D), M(sd * W, y + h, 0), endC, MW(sd, 0, 0));
      S.quad(K, M(-W - e, yl, sd * (D + e)), M(W + e, yl, sd * (D + e)), M(W + e, yl - t, sd * (D + e)), M(-W - e, yl - t, sd * (D + e)), under, MW(0, 0, sd));
      for (const su of [-1, 1]) S.quad(K, M(su * (W + e), yl, sd * (D + e)), M(su * (W + e), y + h, 0), M(su * (W + e), y + h - t, 0), M(su * (W + e), yl - t, sd * (D + e)), K.shade(roofC, 0.7), MW(su, 0, 0));
    }
  },
  // a hipped roof over a w by d rectangle round (cx, cz): eaves at y (overhanging by ov), rising h to a ridge
  // along the longer side (or a point on a square)
  hip(K, cx, cz, w, d, y, h, roofC, ov) {
    const e = ov == null ? 3 : ov, W = w + e, D = d + e, m = Math.min(w, d), yl = y - e * h / m;
    const r = Math.abs(W - D), rid = W >= D ? [[cx - r, cz], [cx + r, cz], [cx + r, cz], [cx - r, cz]] : [[cx, cz + r], [cx, cz + r], [cx, cz - r], [cx, cz - r]];
    K.loft(K.rect(W, D, cx, cz), yl, rid, y + h, roofC);
    K.ring(K.rect(W, D, cx, cz), yl - 1.4, yl, K.shade(roofC, 0.6), 0);
    K.cap(K.rect(W, D, cx, cz), yl - 1.4, K.shade(roofC, 0.5), false);
  },
  // a flat roof that slopes from the front (z1, height yF) down to the back (z0, yB) over walls ending at y,
  // with the side walls carried up under it (c the wall colour)
  slopeTop(K, x0, x1, z0, z1, y, yF, yB, c, roofC) {
    const S = STL_BS;
    S.quad(K, [x1, y, z1], [x1, yF, z1], [x1, yB, z0], [x1, y, z0], c, [1, 0, 0]);
    S.quad(K, [x0, y, z1], [x0, yF, z1], [x0, yB, z0], [x0, y, z0], c, [-1, 0, 0]);
    if (yB > y + 0.2) S.quad(K, [x0, y, z0], [x1, y, z0], [x1, yB, z0], [x0, yB, z0], c, [0, 0, -1]);
    S.quad(K, [x0, yF, z1], [x1, yF, z1], [x1, yB, z0], [x0, yB, z0], roofC || S.TAR, [0, 1, 0]);
  },
  // the four walls of a block from x0 to x1 and z0 to z1, y0 to y1: the front, sides and back each with its own
  // facade (a negative number leaves that wall out); Hw how high the painted windows may reach
  walls(K, x0, x1, z0, z1, y0, y1, c, fF, fS, fB, Hw) {
    if (fF >= 0) K.wall([x0, z1], [x1, z1], y0, y1, c, fF, Hw);
    if (fS >= 0) { K.wall([x1, z1], [x1, z0], y0, y1, c, fS, Hw); K.wall([x0, z0], [x0, z1], y0, y1, c, fS, Hw); }
    if (fB >= 0) K.wall([x1, z0], [x0, z0], y0, y1, c, fB, Hw);
  },
  // the back of a parapet standing on the front wall (z) from y0 to y1, t thick, from x0 to x1: its inner face,
  // its ends and its flat top
  parapetBack(K, x0, x1, z, y0, y1, t, c, capC) {
    const S = STL_BS;
    S.quad(K, [x0, y0, z - t], [x1, y0, z - t], [x1, y1, z - t], [x0, y1, z - t], K.shade(c, 0.85), [0, 0, -1]);
    S.quad(K, [x0, y0, z - t], [x0, y1, z - t], [x0, y1, z], [x0, y0, z], c, [-1, 0, 0]);
    S.quad(K, [x1, y0, z - t], [x1, y1, z - t], [x1, y1, z], [x1, y0, z], c, [1, 0, 0]);
    S.quad(K, [x0, y1, z - t], [x1, y1, z - t], [x1, y1, z], [x0, y1, z], capC || c, [0, 1, 0]);
  },
  // a corbelled brick cornice across a front wall at z from x0 to x1, its bottom at y: a row of dentils (n of
  // them) under three courses that step out, capped with a stone coping. Returns its top
  corbel(K, x0, x1, z, y, c, n, capC) {
    const S = STL_BS, f = typeof z === 'object' ? z : S.fr(z), sh = K.shade(c, 0.92);
    n = n || Math.round((x1 - x0) / 5);
    for (let k = 0; k < n; k++) { const x = x0 + 2 + (x1 - x0 - 4) * (k + 0.5) / n; S.slab(K, f, x - 1.1, x + 1.1, y, y + 2.6, 0, 1.6, sh, 0, 'n'); }
    S.slab(K, f, x0, x1, y + 2.6, y + 4.4, 0, 1.4, c, 0, 'n');
    S.slab(K, f, x0, x1, y + 4.4, y + 6.4, 0, 2.6, K.shade(c, 1.04), 0, 'n');
    S.slab(K, f, x0, x1, y + 6.4, y + 8.4, 0, 3.8, c, 0, 'n');
    S.slab(K, f, x0 - 0.5, x1 + 0.5, y + 8.4, y + 10, -3, 4.6, capC || S.STONE);
    return y + 10;
  },
  // (z may also be a face from S.face, S.rt and the like, x0 and x1 then running along it)
  // a sheet-metal cornice (painted trim) across a front wall at z: a frieze, n brackets and a deep moulded top,
  // its bottom at y, h tall, standing out out. Returns its top
  metalCornice(K, x0, x1, z, y, h, out, c, n) {
    const S = STL_BS, f = typeof z === 'object' ? z : S.fr(z);
    S.slab(K, f, x0, x1, y, y + h * 0.45, 0, 1.4, K.shade(c, 0.95), 0, 'n');
    for (let k = 0; k <= n; k++) { const x = x0 + 1.5 + (x1 - x0 - 3) * k / n; S.slab(K, f, x - 1.2, x + 1.2, y - h * 0.25, y + h * 0.7, 0, out * 0.8, c, 0, 'n'); }
    S.slab(K, f, x0 - 1, x1 + 1, y + h * 0.7, y + h * 0.85, -2, out, c, 0);
    S.slab(K, f, x0 - 1.6, x1 + 1.6, y + h * 0.85, y + h, -2, out + 1.2, K.shade(c, 1.08), 0);
    return y + h;
  },
  // a railing from plan point a to b on a floor at y, h tall: a top and a bottom rail and balusters about
  // every step
  railing(K, a, b, y, h, col, step) {
    K.seg(a[0], a[1], b[0], b[1], 0.7, y + h - 1.6, y + h, col);
    K.seg(a[0], a[1], b[0], b[1], 0.45, y + 1.6, y + 2.6, col);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(len / (step || 4)));
    for (let k = 1; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; K.box(x - 0.4, y + 2.6, z - 0.4, x + 0.4, y + h - 1.6, z + 0.4, col, 0, 'tb'); }
  },
  // a slim round porch column from y0 to y1 at (x, z), radius r: a square base, an eight-sided shaft and a cap
  col(K, x, z, r, y0, y1, c) {
    K.box(x - r * 1.4, y0, z - r * 1.4, x + r * 1.4, y0 + 1.6, z + r * 1.4, c, 0, 'b');
    K.cyl(x, y0 + 1.6, z, r, y1 - y0 - 3.2, c, 8, 0, false);
    K.box(x - r * 1.5, y1 - 1.6, z - r * 1.5, x + r * 1.5, y1, z + r * 1.5, c, 0, 'b');
  },
  // a chimney from y0 to y1, w by d round (x, z), with a projecting cap
  chimney(K, x, z, w, d, y0, y1, c) {
    K.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, c || 'wall:0.9', 0, 'b');
    K.box(x - w / 2 - 1, y1, z - d / 2 - 1, x + w / 2 + 1, y1 + 1.8, z + d / 2 + 1, STL_BS.CONC, 0, 'b');
  },
  // the stacked wooden porches on the back of a city flat: a deck at each height in levels across x0 to x1,
  // from the back wall at z out dep, posts up to a roof at top, railings round each deck and a stair down to
  // the yard at one end
  backPorch(K, x0, x1, z, dep, levels, top, col) {
    const S = STL_BS, zb = z - dep, sh = K.shade(col, 0.8);
    for (const y of levels) {
      K.box(x0, y - 1.6, zb, x1, y, z, sh);
      S.railing(K, [x0 + 1, zb + 1], [x1 - 1, zb + 1], y, 10, col, 7);
      S.railing(K, [x0 + 1, z - 1], [x0 + 1, zb + 1], y, 10, col, 7);
    }
    const nx = Math.max(1, Math.round((x1 - x0) / 22));
    for (let k = 0; k <= nx; k++) { const x = x0 + 1.2 + (x1 - x0 - 2.4) * k / nx; K.box(x - 1.2, 0, zb, x + 1.2, top, zb + 2.4, col); }
    K.box(x0 - 0.8, top, zb - 1.6, x1 + 0.8, top + 1.6, z, 'roof:0.8');
    // the stair: a flight down from the lowest deck to the yard along the back, at the right end
    const y1 = levels[0], n = Math.max(2, Math.round(y1 / 3.2)), xs = x1 - 1, run = 3.4;
    for (let k = 0; k < n; k++) K.box(xs - (k + 1) * run, y1 * (n - k) / n - 2.2, zb - 8, xs - k * run, y1 * (n - k) / n - 1, zb - 0.6, sh, 0, 'b');
    for (const z of [zb - 8.6, zb - 0.6]) K.strut([xs, y1 - 1, z], [xs - n * run, 0, z], 0.7, col);
  },
  // a gabled dormer facing the front on a roof slope: w wide round x, its front wall at z, from y up h to its
  // eaves and a gable rising rh, dep deep back into the roof, with a window
  dormer(K, x, z, w, dep, y, h, rh, roofC, wallC, o) {
    const S = STL_BS;
    S.walls(K, x - w / 2, x + w / 2, z - dep, z, y, y + h, wallC, 0, 0, -1);
    S.gable(K, x, z - dep / 2, w / 2, dep / 2, y + h, rh, 'z', roofC, wallC, 1.6);
    S.win(K, S.fr(z), x, y + 2.6, w - 6.5, h - 5, Object.assign({ sill: false, head: 'none' }, o || {}));
  },
  // a porch: a floor at fy over x0..x1 and z0..z1 on a base of colour baseC, posts (n of them, r half thick,
  // colour postC, or round columns if round) up to py, a beam and a roof: 'hip', 'shed' (sloping down to the
  // front) or 'flat'; rail: a railing between the posts at the front and sides
  porch(K, x0, x1, z0, z1, fy, py, o) {
    const S = STL_BS, n = o.n || 2, r = o.r || 1.4, pc = o.postC || 'trim', baseC = o.baseC || S.CONC;
    K.box(x0, 0, z0, x1, fy, z1, baseC, 0, 'n');
    const xs = []; for (let k = 0; k < n; k++) xs.push(x0 + r + 0.8 + (x1 - x0 - 2 * r - 1.6) * (n > 1 ? k / (n - 1) : 0.5));
    for (const x of xs) {
      if (o.pier) { K.box(x - o.pier, fy, z1 - 1.6 - 2 * o.pier, x + o.pier, fy + o.pierH, z1 - 1.6, o.pierC || 'wall', 0, 'b'); K.box(x - o.pier - 0.8, fy + o.pierH, z1 - 2.4 - 2 * o.pier, x + o.pier + 0.8, fy + o.pierH + 1.4, z1 - 0.8, S.CONC, 0, 'b'); }
      const yb = o.pier ? fy + o.pierH + 1.4 : fy, zc = o.pier ? z1 - 1.6 - o.pier : z1 - r - 1;
      if (o.round) S.col(K, x, zc, r, yb, py, pc); else if (o.taper) K.loft(K.rect(r * 1.35, r * 1.35, x, zc), yb, K.rect(r * 0.9, r * 0.9, x, zc), py, pc);
      else K.box(x - r, yb, zc - r, x + r, py, zc + r, pc, 0, 'tb');
    }
    if (o.rail) {
      const rc = o.railC || pc, yr = fy, zr = z1 - r - 1;
      for (let k = 0; k + 1 < xs.length; k++) if (!o.gapAt || !o.gapAt.includes(k)) S.railing(K, [xs[k] + r, zr], [xs[k + 1] - r, zr], yr, 11, rc, 4);
      if (o.sides) for (const x of [xs[0], xs[xs.length - 1]]) S.railing(K, [x, zr - r], [x, z0 + 1], yr, 11, rc, 4);
    }
    // the beam over the posts
    K.box(x0 + 0.4, py, z1 - 2 * r - 2.2, x1 - 0.4, py + 3.2, z1 + 0.2, pc);
    if (o.roof === 'hip') S.hip(K, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, py + 3.2, o.rh || 8, o.roofC || 'roof', 2.4);
    else if (o.roof === 'shed') {
      const yb = py + 3.2, yt = yb + (o.rh || 6), e = 2.4;
      S.quad(K, [x0 - e, yb - 0.6, z1 + e], [x1 + e, yb - 0.6, z1 + e], [x1 + e, yt, z0], [x0 - e, yt, z0], o.roofC || 'roof', [0, 1, 0.3]);
      S.quad(K, [x0 - e, yb - 2, z1 + e], [x1 + e, yb - 2, z1 + e], [x1 + e, yt - 1.4, z0], [x0 - e, yt - 1.4, z0], K.shade(o.roofC || 'roof', 0.5), [0, -1, -0.3]);
      S.quad(K, [x0 - e, yb - 0.6, z1 + e], [x1 + e, yb - 0.6, z1 + e], [x1 + e, yb - 2, z1 + e], [x0 - e, yb - 2, z1 + e], pc, [0, 0, 1]);
      for (const s of [-1, 1]) { const x = s < 0 ? x0 - e : x1 + e; S.quad(K, [x, yb - 0.6, z1 + e], [x, yt, z0], [x, yt - 1.4, z0], [x, yb - 2, z1 + e], K.shade(o.roofC || 'roof', 0.7), [s, 0, 0]); }
    } else if (o.roof === 'flat') K.box(x0 - 1.2, py + 3.2, z0, x1 + 1.2, py + 5, z1 + 1.2, pc);
  },
  // ---- the plain far-off models ----
  // a block with its walls' windows painted (facade f) and a flat roof
  lowBox(K, x0, x1, z0, z1, y0, y1, c, f, roofC) {
    K.ring(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), y0, y1, c, f, y1 + 12);
    if (roofC !== null) K.cap(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), y1, roofC || 'roof:0.75');
  },
  // a gable roof with its ends in the wall colour, no underside (for the far-off models)
  lowGable(K, cx, cz, w, d, y, h, along, roofC, endC, e) {
    const S = STL_BS, ax = along === 'x', W = (ax ? w : d) + (e || 2), D = (ax ? d : w) + (e || 2);
    const M = (u, yy, v) => ax ? [cx + u, yy, cz + v] : [cx + v, yy, cz + u], MW = (u, yy, v) => ax ? [u, yy, v] : [v, yy, u];
    for (const sd of [-1, 1]) {
      S.quad(K, M(-W, y, sd * D), M(W, y, sd * D), M(W, y + h, 0), M(-W, y + h, 0), roofC || 'roof', MW(0, 1, sd));
      S.tri(K, M(sd * (W - (e || 2)), y, -D + (e || 2)), M(sd * (W - (e || 2)), y, D - (e || 2)), M(sd * (W - (e || 2)), y + h, 0), endC || 'wall', MW(sd, 0, 0));
    }
  },
};

// ======================================================= SOUTH CITY =======================================================

// A two-family flat (Benton Park, Tower Grove South, about 1890 to 1910): two storeys of red brick on a raised
// limestone base, a pair of front doors side by side under one stone lintel up a short stoop, a parapet front
// with a corbelled brick cornice, a flat roof sloping back to the alley, and two wooden porches stacked on the back.
bldDesign('sc_two_family', {
  area: 'southcity', w: 64, d: 106, h: 76, weight: 4,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 16, fl = 10, f2 = 40, top = 64;
    // the raised limestone base, standing a little proud of the brick
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    // the brick walls: the front plain (its windows are modelled), the sides and back with painted windows
    S.walls(K, -hw, hw, zb, zf, fl - 2, top, 'wall', 0, FACADE.house, FACADE.house, top + 6);
    K.wall([-hw, zf], [hw, zf], top, top + 10, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 10, 3, 'wall');
    S.slopeTop(K, -hw, hw, zb, zf - 3, top, top + 3, top - 3, 'wall', 'roof:0.7');
    S.corbel(K, -hw, hw, zf, top + 0.5, 'wall', 13);
    // the front: two doors side by side under one long stone lintel, a window beside them, four windows above
    const f = S.fr(zf), dx = -hw + 15;
    S.door(K, f, dx - 5.5, fl, 9, 21, { head: 'none', col: '#3e2a20' });
    S.door(K, f, dx + 5.5, fl, 9, 21, { head: 'none', col: '#3e2a20' });
    S.slab(K, f, dx - 13, dx + 13, fl + 28.6, fl + 32.6, 0, 2, S.STONE);
    for (const x of [8, 22]) S.win(K, f, x, fl + 6, 9, 20, { head: 'flat' });
    for (const x of [-21, -7, 8, 22]) S.win(K, f, x, f2 + 5, 9, 19, { head: 'flat' });
    // a stone belt course at the second floor
    S.slab(K, f, -hw, hw, f2 - 1, f2 + 1, 0, 1, S.STONE, 0, 'n');
    S.steps(K, dx, 24, zf, fl, 3, 2.6, S.STONE, S.IRON);
    // the stacked back porches and a chimney on one side
    S.backPorch(K, -hw + 2, hw - 2, zb, 14, [fl, f2], top - 2, S.WOOD);
    S.chimney(K, hw - 5, -6, 6, 9, top, top + 14);
    S.chimney(K, -hw + 5, -30, 6, 9, top - 2, top + 9);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 16;
    S.lowBox(K, -hw, hw, zb, zf, 0, 64, 'wall', FACADE.house);
    K.box(-hw, 64, zf - 3, hw, 76, zf + 2, 'wall');
    K.box(-hw + 2, 0, zb - 14, hw - 2, 62, zb, S.WOOD, 0, 'b');
  },
});

// A two-family flat with a two-storey angled bay (Tower Grove South, Bevo, about 1905 to 1915): the doors paired
// at one side under a bracketed hood, a bay of three windows a floor on the other, a deep bracketed sheet-metal
// cornice across the top and over it a short false mansard of slate with a gabled dormer.
bldDesign('sc_flat_bay', {
  area: 'southcity', w: 66, d: 106, h: 86, weight: 2.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 9, zb = -hd + 16, fl = 9, f2 = 39, top = 64;
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, top, 'wall', 0, FACADE.house, FACADE.house, top + 6);
    S.slopeTop(K, -hw, hw, zb, zf - 10, top, top + 2, top - 3, 'wall', 'roof:0.7');
    // the angled bay on the right, from the base up to the cornice, three windows a floor
    const bx0 = 2, bx1 = hw - 5, bo = 7, bc = 4.5, bay = [[bx0, zf], [bx0 + bc, zf + bo], [bx1 - bc, zf + bo], [bx1, zf]];
    for (let i = 0; i < 3; i++) {
      K.wall(bay[i], bay[i + 1], 0, fl - 2, S.FOUND, 0); K.wall(bay[i], bay[i + 1], fl - 2, top - 2, 'wall', 0);
      const f = S.face(bay[i], bay[i + 1]), ww = i === 1 ? 12 : 5.5;
      for (const y of [fl + 6, f2 + 5]) S.win(K, f, f.len / 2, y, ww, 19, { head: 'none', sill: i === 1, rail: i === 1 });
      S.slab(K, f, 0.4, f.len - 0.4, f2 - 2, f2 + 1, 0, 1, 'trim');
    }
    K.cap(bay, top - 2, 'wall:0.8');
    // the doors at the left, side by side under a hood on two brackets
    const f = S.fr(zf), dx = -hw + 14;
    S.door(K, f, dx - 5.2, fl, 9, 21, { head: 'none', col: '#33402f' });
    S.door(K, f, dx + 5.2, fl, 9, 21, { head: 'none', col: '#33402f' });
    S.slab(K, f, dx - 12, dx + 12, fl + 28, fl + 30.5, 0, 5, 'trim');
    S.slab(K, f, dx - 12.6, dx + 12.6, fl + 30.5, fl + 31.8, 0, 6, 'trim:1.08');
    for (const s of [-1, 1]) S.slab(K, f, dx + s * 11 - 1, dx + s * 11 + 1, fl + 22, fl + 28, 0, 4.4, 'trim');
    for (const x of [dx - 6, dx + 6]) S.win(K, f, x, f2 + 5, 9, 19, { head: 'flat' });
    S.steps(K, dx, 23, zf, fl, 3, 2.6, S.STONE, S.IRON);
    // the deep cornice, standing out over the bay, and the false mansard above it with its dormer
    const ct = S.metalCornice(K, -hw, hw, zf, top - 2, 8, bo + 2, 'trim', 7);
    K.loft(K.rect(hw, 6, 0, zf - 4), ct, K.rect(hw, 2, 0, zf - 8), 86, 'roof', 0, 'roof:0.8');
    S.dormer(K, dx, zf + 1, 13, 9, ct + 0.5, 11, 6, 'roof', 'trim');
    // a stripe of fish-scale slate across the mansard
    S.quad(K, [-hw - 0.2, ct + 5, zf + 2 - 5 * 8 / 16 + 0.5], [hw + 0.2, ct + 5, zf + 2 - 5 * 8 / 16 + 0.5], [hw + 0.2, ct + 8, zf + 2 - 8 * 8 / 16 + 0.5], [-hw - 0.2, ct + 8, zf + 2 - 8 * 8 / 16 + 0.5], 'roof:0.78', [0, 0.5, 1]);
    S.backPorch(K, -hw + 2, hw - 2, zb, 14, [fl, f2], top - 2, S.WOOD);
    S.chimney(K, -hw + 4.5, -12, 6, 9, top, top + 12);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 9, zb = -hd + 16;
    S.lowBox(K, -hw, hw, zb, zf, 0, 64, 'wall', FACADE.house);
    K.box(2, 0, zf, hw - 5, 62, zf + 7, 'wall', 0, 'b');
    K.loft(K.rect(hw, 7, 0, zf - 3), 62, K.rect(hw, 2, 0, zf - 8), 86, 'roof', 0, 'roof:0.8');
    K.box(-hw + 2, 0, zb - 14, hw - 2, 62, zb, S.WOOD, 0, 'b');
  },
});

// A four-family flat (Dutchtown, Bevo, about 1910 to 1925): a mirror pair of two-family flats under one front,
// a pair of doors at each end, segmental brick arches over the windows, brick pilasters, a corbelled cornice
// with a raised centre panel holding a stone plaque, and two sets of porches stacked on the back.
bldDesign('sc_four_family', {
  area: 'southcity', w: 104, d: 106, h: 84, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 16, fl = 9, f2 = 39, top = 64;
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, top, 'wall', 0, FACADE.house, FACADE.house, top + 6);
    K.wall([-hw, zf], [hw, zf], top, top + 10, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 10, 3, 'wall');
    S.slopeTop(K, -hw, hw, zb, zf - 3, top, top + 3, top - 3, 'wall', 'roof:0.7');
    const f = S.fr(zf);
    // pilasters at the corners and in the middle
    for (const x of [-hw + 2, 0, hw - 2]) S.slab(K, f, x - 2.2, x + 2.2, fl - 2, top, 0, 1.4, 'wall:1.04', 0, 'n');
    S.slab(K, f, -hw, hw, f2 - 1.2, f2 + 1, 0, 1.6, S.STONE, 0, 'n');
    for (const s of [-1, 1]) {
      // each half: its pair of doors toward the outer end, two windows inward, four windows upstairs
      const dx = s * (hw - 16);
      for (const k of [-1, 1]) S.door(K, f, dx + k * 5.3, fl, 9, 21, { head: 'none', col: '#4a2a22' });
      S.pan(K, f, dx, fl + 26.4, 27, 4, 'wall:0.72', 0, 'seg', 0.6);
      for (const x of [s * 25, s * 13]) S.win(K, f, x, fl + 6, 9, 19, { head: 'seg' });
      for (const x of [s * 43, s * 32, s * 21, s * 10]) S.win(K, f, x, f2 + 5, 8.5, 18, { head: 'seg' });
      S.steps(K, dx, 24, zf, fl, 3, 2.6, S.STONE, S.IRON);
      S.chimney(K, s * (hw - 4.5), -14, 6, 9, top, top + 12);
    }
    // the cornice, and the raised panel over the middle with a stone plaque (the builder's name and date)
    S.corbel(K, -hw, hw, zf, top + 0.5, 'wall', 16);
    K.box(-18, top + 10, zf - 3, 18, top + 16, zf, 'wall', 0, 'b');
    K.box(-19, top + 16, zf - 3.5, 19, top + 18, zf + 1.2, S.STONE);
    S.pan(K, f, 0, top + 10.5, 22, 4.5, S.STONE, 0, 0, 0.6);
    S.backPorch(K, -hw + 2, -2, zb, 14, [fl, f2], top - 2, S.WOOD);
    S.backPorch(K, 2, hw - 2, zb, 14, [fl, f2], top - 2, S.WOOD);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 16;
    S.lowBox(K, -hw, hw, zb, zf, 0, 64, 'wall', FACADE.house);
    K.box(-hw, 64, zf - 3, hw, 76, zf + 2, 'wall');
    K.box(-18, 76, zf - 3, 18, 84, zf + 1, 'wall');
    K.box(-hw + 2, 0, zb - 14, hw - 2, 62, zb, S.WOOD, 0, 'b');
  },
});

// A Second Empire row house (Lafayette Square, 1870s and 1880s): tall and narrow, a high stoop with cast-iron
// railings to a raised entry, tall windows under moulded hoods, a bracketed cornice and a steep slate mansard with
// two dormers, between brick fire walls that carry the chimneys. Often painted.
bldDesign('sc_mansard_row', {
  area: 'southcity', w: 58, d: 100, h: 112, weight: 1.5,
  palette: { wall: ['#9c4a35', '#a65a3e', '#8c4130', '#c9b48f', '#7f8f7a', '#b9a27e', '#d3c7ae', '#6f7f8c', '#a0705a'], trim: ['#efe8da', '#e8e0cc', '#2f3a2f', '#3a3a38', '#d8cfb8'], roof: ['#4e5357', '#55504b', '#5a5f66', '#4a4744'] },
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 7, zb = -hd + 2, fl = 15, f2 = 48, ct = 82;
    K.box(-hw, 0, zb, hw, fl - 2, zf + 1, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, ct + 4, 'wall', 0, FACADE.house, FACADE.house, ct + 4);
    const f = S.fr(zf);
    // the entry at the left with a tall door and a heavy hood, two tall windows beside it, three above
    S.door(K, f, -hw + 12, fl, 10, 24, { head: 'hood', col: '#2e241e', transom: 6 });
    for (const x of [2, 17]) S.win(K, f, x, fl + 3, 9, 27, { head: 'hood' });
    for (const x of [-hw + 12, 2, 17]) S.win(K, f, x, f2 + 4, 9, 24, { head: 'hood' });
    // the high stoop of stone with iron railings
    S.steps(K, -hw + 12, 15, zf, fl, 5, 2.4, S.STONE, S.IRON);
    // basement windows in the raised base
    for (const x of [2, 17]) S.pan(K, f, x, 4, 8, 6, S.GLASS, 3, 0, 1.6);
    // the cornice on its brackets, and the mansard: steep at the front, between the fire walls
    const top = S.metalCornice(K, -hw, hw, zf, ct - 4, 8, 4.5, 'trim', 6);
    K.loft(K.rect(hw - 2.5, (zf - zb) / 2 + 1, 0, (zf + zb) / 2 + 1), top - 0.5, [[-hw + 2.5, zf - 7], [hw - 2.5, zf - 7], [hw - 2.5, zb + 6], [-hw + 2.5, zb + 6]], 108, 'roof', 0, 'roof:0.75');
    // bands of patterned slate across the front slope
    for (const y of [top + 7, top + 15]) {
      const z0 = zf + 2 - (y - top) * 9 / (108 - top), z1 = zf + 2 - (y + 2.5 - top) * 9 / (108 - top);
      S.quad(K, [-hw + 2.5, y, z0 + 0.5], [hw - 2.5, y, z0 + 0.5], [hw - 2.5, y + 2.5, z1 + 0.5], [-hw + 2.5, y + 2.5, z1 + 0.5], 'roof:0.72', [0, 0.4, 1]);
    }
    for (const x of [-12, 12]) {
      S.walls(K, x - 6, x + 6, zf - 10, zf + 0.5, top, top + 15, 'trim', 0, 0, -1);
      S.pan(K, S.fr(zf + 0.5), x, top + 1.5, 7, 12, S.GLASS, 3, true, 1.2);
      S.pan(K, S.fr(zf + 0.5), x, top + 0.5, 9.5, 13, 'trim:0.9', 0, true, 0.6);
      K.loft(K.rect(7.2, 6, x, zf - 4.5), top + 15, K.rect(5, 4, x, zf - 5.5), top + 20, 'roof', 0, 'roof:0.85');
    }
    // the fire walls at each side, stepping up to the chimneys, and iron cresting along the top of the roof
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -hw : hw - 2.7, x1 = s < 0 ? -hw + 2.7 : hw;
      K.box(x0, top - 1, zb, x1, 104, zf - 1, 'wall', 0, 'b');
      K.box(x0 - 0.6, 104, zb - 0.6, x1 + 0.6, 105.4, zf - 0.4, S.STONE);
      S.chimney(K, s * (hw - 4), -8, 8, 10, 104, 116, 'wall');
    }
    S.railing(K, [-hw + 3, zf - 7.5], [hw - 3, zf - 7.5], 108, 5, S.IRON, 3);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 7, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 82, 'wall', FACADE.house, null);
    K.loft(K.rect(hw, (zf - zb) / 2 + 1, 0, (zf + zb) / 2 + 1), 82, [[-hw, zf - 7], [hw, zf - 7], [hw, zb + 6], [-hw, zb + 6]], 108, 'roof', 0, 'roof:0.75');
  },
});

// A Soulard Federal row house (1840s to 1860s): two storeys and a half right at the sidewalk, three bays, a
// side-gabled roof of low pitch with two small dormers and a chimney at each brick gable end, a dentilled brick
// cornice, six-over-six windows with stone sills and lintels, and an arched carriageway through to the yard.
// A two-storey ell runs back behind it.
bldDesign('sc_federal_row', {
  area: 'southcity', w: 54, d: 92, h: 84, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 2, zm = hd - 46, zb = -hd, fl = 5, f2 = 33, ey = 61;
    S.walls(K, -hw, hw, zm, zf, 0, ey, 'wall', 0, FACADE.house, -1, ey + 4);
    S.gable(K, 0, (zf + zm) / 2, hw, (zf - zm) / 2, ey, 15, 'x', 'roof', 'wall', 2.5);
    // the ell behind: narrower, its flat roof sloping to one side
    const ex = hw - 18;
    S.walls(K, -hw, ex, zb, zm, 0, 54, 'wall', -1, FACADE.house, FACADE.house, 58);
    S.slopeTop(K, -hw, ex, zb, zm, 54, 56, 53, 'wall', 'roof:0.7');
    K.wall([ex, zm], [hw, zm], 0, ey, 'wall', FACADE.house, ey + 4);
    // the front: the door at the left with a fanlight, the carriageway on the right, three windows upstairs
    const f = S.fr(zf);
    S.door(K, f, -hw + 10, fl, 9, 21, { head: 'flat', col: '#2f3a2f', transom: 4 });
    S.win(K, f, -1, fl + 7, 9, 19, { head: 'flat', lites: 2 });
    S.pan(K, f, hw - 11, 0, 13, 17, '#2a2522', 0, true, 0.6);
    S.pan(K, f, hw - 11, 0, 18, 17, S.STONE, 0, true, 0.3);
    S.pan(K, f, hw - 11, 0, 20, 17.5, 'wall:0.7', 0, true, -0.4);
    for (const x of [-hw + 10, -1, hw - 11]) S.win(K, f, x, f2 + 4, 9, 18, { head: 'flat', lites: 2 });
    // dentils under the eaves
    S.corbel(K, -hw, hw, zf, ey - 9.5, 'wall', 11, 'wall:0.95');
    S.steps(K, -hw + 10, 13, zf, fl, 2, 2.6, S.STONE);
    // dormers and the gable-end chimneys
    for (const x of [-12, 12]) S.dormer(K, x, (zf + zm) / 2 + 16, 10, 12, ey + 1, 9, 5, 'roof', 'trim');
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 4), (zf + zm) / 2, 7, 12, ey + 8, ey + 22, 'wall');
    S.chimney(K, ex - 4, zb + 10, 6, 8, 52, 64, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 2, zm = hd - 46, zb = -hd;
    S.lowBox(K, -hw, hw, zm, zf, 0, 61, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zm) / 2, hw, (zf - zm) / 2, 61, 15, 'x');
    S.lowBox(K, -hw, hw - 18, zb, zm, 0, 54, 'wall', FACADE.house);
  },
});

// A Soulard flounder house (1850s to 1870s): two storeys under a single roof sloping one way across the house,
// as if half a gable. The high side is a blank brick wall; the door and the windows face the street and the
// low side. A small wooden stoop with a hood at the door.
bldDesign('sc_flounder', {
  area: 'southcity', w: 46, d: 84, h: 72, weight: 1,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, fl = 5, f2 = 33, yH = 70, yL = 57;
    // walls: the left (high) side blank, the right (low) side with windows; the front and back gable-shaped
    K.wall([-hw, zb], [-hw, zf], 0, yH, 'wall', 0);
    K.wall([hw, zf], [hw, zb], 0, yL, 'wall', FACADE.house, yL + 6);
    K.wall([-hw, zf], [hw, zf], 0, yL, 'wall', 0);
    K.wall([hw, zb], [-hw, zb], 0, yL, 'wall', FACADE.house, yL + 6);
    S.tri(K, [-hw, yL, zf], [hw, yL, zf], [-hw, yH, zf], 'wall', [0, 0, 1]);
    S.tri(K, [-hw, yL, zb], [hw, yL, zb], [-hw, yH, zb], 'wall', [0, 0, -1]);
    // the one-way roof with a stone coping along its high edge and an overhang on the low side
    const e = 3, s = (yH - yL) / (2 * hw);
    S.quad(K, [-hw, yH, zf + 1], [hw + e, yL - e * s, zf + 1], [hw + e, yL - e * s, zb - 1], [-hw, yH, zb - 1], 'roof', [s, 1, 0]);
    S.quad(K, [-hw, yH - 1.4, zf + 1], [hw + e, yL - e * s - 1.4, zf + 1], [hw + e, yL - e * s - 1.4, zb - 1], [-hw, yH - 1.4, zb - 1], 'roof:0.5', [-s, -1, 0]);
    for (const z of [zf + 1, zb - 1]) S.quad(K, [-hw, yH, z], [hw + e, yL - e * s, z], [hw + e, yL - e * s - 1.4, z], [-hw, yH - 1.4, z], 'roof:0.6', [0, 0, z > 0 ? 1 : -1]);
    K.box(-hw - 0.6, yH - 1, zb - 1.4, -hw + 3, yH + 2, zf + 1.4, S.STONE);
    // the front: door at the right, one window beside it and two above, all under stone lintels
    const f = S.fr(zf);
    S.door(K, f, hw - 10, fl, 9, 21, { head: 'flat', col: '#3a2a22', transom: 4 });
    S.win(K, f, -6, fl + 7, 9, 19, { head: 'flat', lites: 2 });
    for (const x of [-6, hw - 10]) S.win(K, f, x, f2 + 4, 9, 17, { head: 'flat', lites: 2 });
    S.steps(K, hw - 10, 13, zf, fl, 2, 2.8, S.STONE);
    // a little gabled hood over the door on brackets
    S.gable(K, hw - 10, zf + 2.5, 8, 3, fl + 30, 4, 'z', 'roof', 'trim', 0.5);
    // a chimney rising off the high wall, and a wooden stair up the low side at the back
    S.chimney(K, -hw + 3.5, -6, 7, 9, yH, yH + 10, 'wall');
    for (let k = 0; k < 8; k++) K.box(hw - 7, k * 3.6, zb + 20 - k * 3, hw - 0.6, k * 3.6 + 1.2, zb + 22 - k * 3, S.WOOD);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, yH = 70, yL = 57;
    S.lowBox(K, -hw, hw, zb, zf, 0, yL, 'wall', FACADE.house, null);
    S.quad(K, [-hw, yH, zf], [hw, yL, zf], [hw, yL, zb], [-hw, yH, zb], 'roof', [0.3, 1, 0]);
    S.tri(K, [-hw, yL, zf], [hw, yL, zf], [-hw, yH, zf], 'wall', [0, 0, 1]);
    S.tri(K, [-hw, yL, zb], [hw, yL, zb], [-hw, yH, zb], 'wall', [0, 0, -1]);
    K.wall([-hw, zb], [-hw, zf], yL, yH, 'wall', 0);
  },
});

// A brick shotgun house (Carondelet, south Dutchtown, 1880s to 1900s): one storey and one room wide, running far
// back under a front-facing gable, the door at one side and a tall window beside it under segmental brick arches,
// a round vent in the gable, two or three stone steps. A small stoop at the back.
bldDesign('sc_shotgun', {
  area: 'southcity', w: 44, d: 104, h: 50, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 7, zb = -hd + 6, fl = 7, ey = 33;
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 17, 'z', 'roof', 'wall', 3);
    const f = S.fr(zf);
    S.door(K, f, hw - 10, fl, 9, 21, { head: 'seg', col: '#4a2a22' });
    S.win(K, f, -8, fl + 5, 9, 21, { head: 'seg' });
    // a brick band at the eaves line across the gable, and the round vent
    S.slab(K, f, -hw, hw, ey - 0.5, ey + 1.5, 0, 1.4, 'wall:1.05', 0, 'n');
    S.pan(K, f, 0, ey + 5, 7, 2, 'wall:0.7', 0, true, 0.6);
    S.pan(K, f, 0, ey + 5.6, 5, 1.6, S.GLASS, 3, true, 1.2);
    S.steps(K, hw - 10, 13, zf, fl, 3, 2.3, S.STONE);
    S.chimney(K, 0, -10, 6, 7, ey + 8, ey + 24, 'wall');
    K.box(-hw + 6, 0, zb - 5, -hw + 18, fl - 1, zb, S.CONC);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 7, zb = -hd + 6;
    S.lowBox(K, -hw, hw, zb, zf, 0, 33, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 33, 17, 'z');
  },
});

// A one-storey house with a shaped parapet (Dutchtown, Bevo, 1900 to 1920, like 5355 Tennessee): a brick front
// that steps up to a curved crown, bands and diamonds of glazed brick, paired windows either side of the door,
// a little porch with a hipped roof on two posts, and a flat roof behind.
bldDesign('sc_shaped_parapet', {
  area: 'southcity', w: 60, d: 100, h: 54, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 14, zb = -hd + 4, fl = 7, top = 34, gl = '#e6dcc6';
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, top, 'wall', 0, FACADE.house, FACADE.house, top + 10);
    S.slopeTop(K, -hw, hw, zb, zf - 3, top, top + 2, top - 2, 'wall', 'roof:0.7');
    // the shaped parapet: three steps up to a round crown, each step capped with stone
    const steps = [[hw, top, top + 7], [17, top + 7, top + 12], [8, top + 12, top + 16]];
    for (const [x, y0, y1] of steps) {
      K.box(-x, y0, zf - 3, x, y1, zf, 'wall', 0, 'b');
      K.box(-x - 0.8, y1, zf - 3.6, x + 0.8, y1 + 1.4, zf + 1.2, S.STONE, 0, 'b');
    }
    const f = S.fr(zf);
    // (the round crown: a stone half disc behind a brick one, and its back)
    S.pan(K, f, 0, top + 17.4, 17, 0.1, S.STONE, 0, true, 0);
    S.pan(K, f, 0, top + 17.4, 14, 0.1, 'wall', 0, true, 0.6);
    S.pan(K, S.bk(zf - 3), 0, top + 17.4, 17, 0.1, S.STONE, 0, true, 0);
    // the glazed brick: a band under the parapet and a diamond in the crown
    S.slab(K, f, -hw, hw, top - 4, top - 1.5, 0, 0.8, gl, 0, 'n');
    S.poly(K, [[0, top + 6, zf + 0.7], [4.5, top + 10.5, zf + 0.7], [0, top + 15, zf + 0.7], [-4.5, top + 10.5, zf + 0.7]], gl, [0, 0, 1]);
    // the door in the middle, a pair of windows either side under one stone lintel
    S.door(K, f, 0, fl, 9, 21, { head: 'none', col: '#3a4a3a' });
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) S.win(K, f, s * 17 + k * 5.2, fl + 6, 8.5, 18, { head: 'none' });
      S.slab(K, f, s * 17 - 13, s * 17 + 13, fl + 25.2, fl + 28.6, 0, 1.6, S.STONE, 0, 'n');
    }
    S.porch(K, -10, 10, zf, zf + 10, fl - 0.5, fl + 25, { n: 2, r: 1.2, roof: 'hip', rh: 5, postC: 'trim' });
    S.steps(K, 0, 14, zf + 10, fl - 0.5, 2, 2.2, S.CONC);
    S.chimney(K, hw - 4, -20, 6, 8, top, top + 9, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 14, zb = -hd + 4;
    S.lowBox(K, -hw, hw, zb, zf, 0, 34, 'wall', FACADE.house);
    K.box(-hw, 34, zf - 3, hw, 41, zf + 1, 'wall');
    K.box(-17, 41, zf - 3, 17, 46, zf + 1, 'wall');
    K.box(-8, 46, zf - 3, 8, 54, zf + 1, 'wall');
    K.box(-10, 0, zf, 10, 32, zf + 10, 'wall:0.55', 0, 'b');
  },
});

// A front-gambrel cottage (Bevo, Tower Grove South, about 1900 to 1915, like 5835 Lotus): a storey and a half of
// brick in Flemish bond under a gambrel roof facing the street, a pair of windows in the gambrel, and a porch
// across the front on brick piers with a shed roof.
bldDesign('sc_gambrel', {
  area: 'southcity', w: 62, d: 96, h: 68, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 18, zb = -hd + 4, fl = 6, ey = 32, kx = hw - 9, ky = 54, ry = 68, e = 3;
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    // the gambrel: steep lower slopes and shallow upper ones, overhanging the front and back
    const prof = [[-hw - e, ey - 4], [-kx, ky], [0, ry], [kx, ky], [hw + e, ey - 4]];
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = prof[i], [x1, y1] = prof[i + 1], nx = -(y1 - y0), ny = x1 - x0;
      S.quad(K, [x0, y0, zf + 4], [x1, y1, zf + 4], [x1, y1, zb - 2], [x0, y0, zb - 2], 'roof', [nx, ny, 0]);
      S.quad(K, [x0, y0 - 1.4, zf + 4], [x1, y1 - 1.4, zf + 4], [x1, y1 - 1.4, zb - 2], [x0, y0 - 1.4, zb - 2], 'roof:0.5', [-nx, -ny, 0]);
      for (const z of [zf + 4, zb - 2]) S.quad(K, [x0, y0, z], [x1, y1, z], [x1, y1 - 1.4, z], [x0, y0 - 1.4, z], 'roof:0.65', [0, 0, z > 0 ? 1 : -1]);
    }
    // the gambrel ends: brick walls, set in under the overhang
    for (const z of [zf, zb]) S.poly(K, [[-hw, ey, z], [-kx + 1.5, ky - 1.4, z], [0, ry - 1.8, z], [kx - 1.5, ky - 1.4, z], [hw, ey, z]], 'wall', [0, 0, z > 0 ? 1 : -1]);
    const f = S.fr(zf);
    for (const x of [-6, 6]) S.win(K, f, x, ey + 4, 8, 15, { head: 'flat', lites: 2 });
    S.slab(K, f, -hw, hw, ey - 1, ey + 1.5, 0, 1, S.STONE, 0, 'n');
    S.door(K, f, -hw + 13, fl, 9, 21, { head: 'flat', col: '#5a2a22' });
    for (const x of [6, 19]) S.win(K, f, x, fl + 6, 9, 18, { head: 'flat' });
    S.porch(K, -hw + 1, hw - 1, zf, zf + 14, fl - 0.5, fl + 24, { n: 3, r: 1.4, roof: 'shed', rh: 4, postC: 'trim', pier: 3, pierH: 10, pierC: 'wall', taper: true, rail: true, gapAt: [0] });
    S.steps(K, -hw + 13, 13, zf + 14, fl - 0.5, 2, 2.2, S.CONC);
    S.chimney(K, kx - 6, -16, 6, 8, ky - 6, ry + 4, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 18, zb = -hd + 4, kx = hw - 9;
    S.lowBox(K, -hw, hw, zb, zf, 0, 32, 'wall', FACADE.house, null);
    K.loft(K.rect(hw + 2, (zf - zb) / 2 + 2, 0, (zf + zb) / 2), 30, K.rect(kx, (zf - zb) / 2 + 2, 0, (zf + zb) / 2), 54, 'roof');
    S.lowGable(K, 0, (zf + zb) / 2, kx, (zf - zb) / 2, 54, 14, 'z', 'roof', 'roof', 0.01);
    K.box(-hw + 1, 0, zf, hw - 1, 33, zf + 14, 'wall:0.55', 0, 'b');
  },
});

// A Romanesque Revival house (Compton Hill, Shaw, Lafayette Square, 1885 to 1900): two storeys and a half of red
// brick with a steep front gable, a round turret on the front corner under a cone, a wide entrance under a heavy
// round arch of rough limestone, arched windows, and a triple window in the gable.
bldDesign('sc_romanesque', {
  area: 'southcity', w: 64, d: 106, h: 104, weight: 1,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 12, zb = -hd + 16, fl = 11, f2 = 42, ey = 72, rough = '#b9ab90';
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, rough, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 6);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 30, 'z', 'roof', 'wall', 2.5);
    const f = S.fr(zf);
    // the stone bands at the floors and the sills
    for (const y of [fl - 2, f2 - 1]) S.slab(K, f, -hw, hw, y, y + 2.4, 0, 1.2, rough, 0, 'n');
    // the turret: round, at the front left corner, from the second floor's base up past the eaves, under a cone
    const tx = -hw + 11, tz = zf + 1, tr = 10;
    K.cyl(tx, 0, tz, tr, fl - 2, rough, 14);
    K.cyl(tx, fl - 2, tz, tr - 0.4, ey + 12 - fl + 2, 'wall', 14, 0, false);
    K.cyl(tx, ey + 12, tz, tr + 1.2, 2, 'trim', 14);
    K.cone(tx, ey + 14, tz, tr + 1.5, 30, 'roof', 14);
    K.cyl(tx, ey + 43, tz, 0.6, 7, S.IRON, 6);
    for (const y of [fl + 7, f2 + 6, ey - 4]) for (const a of [-0.5, 0.35, 1.2]) {
      const ax = tx + Math.sin(a) * (tr - 0.2), az = tz + Math.cos(a) * (tr - 0.2), fa = S.face([ax - Math.cos(a), az + Math.sin(a)], [ax + Math.cos(a), az - Math.sin(a)]);
      S.pan(K, fa, 1, y, 5.5, y > ey - 5 ? 9 : 17, S.GLASS, 3, false, 0.9);
      S.pan(K, fa, 1, y - 1, 7.5, y > ey - 5 ? 11 : 19, 'trim', 0, false, 0.5);
    }
    // the entrance under a heavy rough stone arch, and arched windows
    S.pan(K, f, 10, fl, 20, 16, rough, 0, true, 0.6);
    S.pan(K, f, 10, fl, 14, 16, '#2a2420', 0, true, 1.2);
    S.door(K, f, 10, fl, 9, 20, { head: 'none', col: '#4a3020', transom: 0, frame: '#4a3020' });
    S.win(K, f, 0, f2 + 5, 9, 18, { head: 'arch', arc: rough });
    S.win(K, f, 16, f2 + 5, 9, 18, { head: 'arch', arc: rough });
    // a triple window in the gable
    for (const x of [-7, 0, 7]) S.win(K, f, x, ey + 5, 5.5, x ? 11 : 14, { head: 'none', sill: x === 0, rail: false });
    S.slab(K, f, -12, 12, ey + 2, ey + 3.8, 0, 2.4, rough, 0, 'n');
    S.steps(K, 10, 16, zf, fl, 4, 2.8, rough);
    S.backPorch(K, -hw + 2, hw - 2, zb, 14, [fl, f2], ey - 4, S.WOOD);
    S.chimney(K, hw - 6, -18, 7, 9, ey + 10, ey + 34, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 12, zb = -hd + 16;
    S.lowBox(K, -hw, hw, zb, zf, 0, 72, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 72, 30, 'z');
    K.cyl(-hw + 11, 0, zf + 1, 10, 84, 'wall', 8); K.cone(-hw + 11, 84, zf + 1, 11.5, 30, 'roof', 8);
  },
});

// An Italianate town house (the "walking city", Soulard and Lafayette Square, 1860s and 1870s): a side-hall front
// of three bays, high ceilings over a raised stone base, a stone stoop with iron railings, tall windows under
// moulded hoods, a frieze and a bracketed cornice, and a narrower two-storey ell behind.
bldDesign('sc_italianate', {
  area: 'southcity', w: 56, d: 106, h: 94, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 11, zm = -hd + 50, zb = -hd + 8, fl = 13, f2 = 47, ct = 82;
    K.box(-hw, 0, zm, hw, fl - 2, zf + 0.8, S.STONE, 0, 'b');
    S.walls(K, -hw, hw, zm, zf, fl - 2, ct, 'wall', 0, FACADE.house, -1, ct + 4);
    K.cap(K.rect(hw, (zf - zm) / 2, 0, (zf + zm) / 2), ct - 0.5, 'roof:0.7');
    // the ell behind, narrower
    const ex = hw - 16;
    S.walls(K, -hw, ex, zb, zm, 0, 70, 'wall', -1, FACADE.house, FACADE.house, 74);
    S.slopeTop(K, -hw, ex, zb, zm, 70, 72, 68, 'wall', 'roof:0.7');
    K.wall([ex, zm], [hw, zm], fl - 2, ct, 'wall', FACADE.house, ct + 4);
    K.wall([ex, zm], [hw, zm], 0, fl - 2, S.STONE, 0);
    const f = S.fr(zf);
    S.door(K, f, -hw + 11, fl, 10, 25, { head: 'hood', col: '#2e241e', transom: 6 });
    for (const x of [3, 17]) S.win(K, f, x, fl + 3, 9, 28, { head: 'hood', lites: 2 });
    for (const x of [-hw + 11, 3, 17]) S.win(K, f, x, f2 + 4, 9, 25, { head: 'hood', lites: 2 });
    for (const x of [3, 17]) S.pan(K, f, x, 3, 8, 6, S.GLASS, 3, 0, 1.6);
    S.steps(K, -hw + 11, 15, zf, fl, 5, 2.3, S.STONE, S.IRON);
    S.metalCornice(K, -hw, hw, zf, ct - 4, 12, 5, 'trim', 8);
    S.parapetBack(K, -hw, hw, zf, ct, ct + 8, 3, 'wall');
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 4), -6, 7, 10, ct, ct + 14, 'wall');
    S.backPorch(K, -hw + 2, ex - 2, zb, 8, [fl], 40, S.WOOD);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 11, zm = -hd + 50, zb = -hd + 8;
    S.lowBox(K, -hw, hw, zm, zf, 0, 90, 'wall', FACADE.house);
    S.lowBox(K, -hw, hw - 16, zb, zm, 0, 70, 'wall', FACADE.house);
  },
});

// A two-family flat with stacked front porches (Dutchtown, Gravois Park, 1905 to 1920): a plain brick front set
// back behind porches on both floors, round columns and railings, the lower porch reached up a stoop, two doors
// below and a door onto the upper porch, a corbelled parapet, and the usual porches at the back too.
bldDesign('sc_porch_flat', {
  area: 'southcity', w: 64, d: 106, h: 76, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 22, zb = -hd + 14, fl = 8, f2 = 38, top = 64, pz = zf + 14;
    K.box(-hw, 0, zb, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 2, top, 'wall', 0, FACADE.house, FACADE.house, top + 6);
    K.wall([-hw, zf], [hw, zf], top, top + 9, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 9, 3, 'wall');
    S.slopeTop(K, -hw, hw, zb, zf - 3, top, top + 3, top - 3, 'wall', 'roof:0.7');
    S.corbel(K, -hw, hw, zf, top - 1, 'wall', 12);
    const f = S.fr(zf);
    S.door(K, f, -hw + 10, fl, 9, 21, { head: 'flat', col: '#3e2a20' });
    S.door(K, f, -hw + 21, fl, 9, 21, { head: 'flat', col: '#3e2a20' });
    for (const x of [6, 20]) S.win(K, f, x, fl + 6, 9, 19, { head: 'flat' });
    S.door(K, f, -hw + 14, f2, 9, 21, { head: 'flat', col: '#3e2a20', transom: 0 });
    for (const x of [6, 20]) S.win(K, f, x, f2 + 5, 9, 18, { head: 'flat' });
    // the porches: a floor at each level on round columns, railings round both, a flat roof with a cornice
    K.box(-hw + 0.5, 0, zf, hw - 0.5, fl - 1, pz, S.CONC, 0, 'n');
    K.box(-hw + 0.5, f2 - 2, zf, hw - 0.5, f2, pz, S.WOOD);
    for (const x of [-hw + 3, 0, hw - 3]) { S.col(K, x, pz - 2.5, 1.5, fl - 1, f2 - 2, 'trim'); S.col(K, x, pz - 2.5, 1.3, f2, top - 6, 'trim'); }
    S.railing(K, [-hw + 4.5, pz - 2.5], [-1.5, pz - 2.5], f2, 11, 'trim', 5);
    S.railing(K, [1.5, pz - 2.5], [hw - 4.5, pz - 2.5], f2, 11, 'trim', 5);
    S.railing(K, [1.5, pz - 2.5], [hw - 4.5, pz - 2.5], fl - 1, 11, 'trim', 5);
    for (const x of [-hw + 3, hw - 3]) S.railing(K, [x, pz - 4], [x, zf + 1], f2, 11, 'trim', 6);
    K.box(-hw + 0.2, top - 6, zf, hw - 0.2, top - 3, pz + 0.5, 'trim');
    K.box(-hw - 0.4, top - 3, zf - 0.5, hw + 0.4, top - 1.6, pz + 1.6, 'trim:1.08');
    S.steps(K, -hw + 15.5, 24, pz, fl - 1, 2, 2.6, S.CONC);
    S.backPorch(K, -hw + 2, hw - 2, zb, 12, [fl, f2], top - 2, S.WOOD);
    S.chimney(K, hw - 5, -14, 6, 9, top, top + 12, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 22, zb = -hd + 14;
    S.lowBox(K, -hw, hw, zb, zf, 0, 64, 'wall', FACADE.house);
    K.box(-hw, 64, zf - 3, hw, 74, zf + 2, 'wall');
    K.box(-hw + 0.5, 0, zf, hw - 0.5, 61, zf + 14, 'wall:0.55', 0, 'b');
  },
});

// A Carondelet brick cottage (1850s to 1880s): one storey with a side-gabled roof, the door in the middle between
// two shuttered six-over-six windows, brick chimneys at the gable ends, and a lean-to kitchen behind.
bldDesign('sc_cottage', {
  area: 'southcity', w: 56, d: 82, h: 52, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zm = hd - 40, zb = -hd + 2, fl = 5, ey = 31;
    K.box(-hw, 0, zm, hw, fl - 2, zf + 0.8, S.FOUND, 0, 'b');
    S.walls(K, -hw, hw, zm, zf, fl - 2, ey, 'wall', 0, FACADE.house, -1, ey + 12);
    S.gable(K, 0, (zf + zm) / 2, hw, (zf - zm) / 2, ey, 16, 'x', 'roof', 'wall', 2.5);
    // the lean-to behind, its roof sloping down to the back
    const lx = hw - 6;
    S.walls(K, -lx, lx, zb, zm, 0, 24, 'wall', -1, FACADE.house, FACADE.house, 34);
    S.quad(K, [-lx - 2, 30, zm], [lx + 2, 30, zm], [lx + 2, 22, zb - 2], [-lx - 2, 22, zb - 2], 'roof', [0, 1, -0.3]);
    for (const s of [-1, 1]) S.quad(K, [s * lx, 24, zm], [s * lx, 30, zm], [s * lx, 22.6, zb], [s * lx, 24, zb], 'wall', [s, 0, 0]);
    K.wall([lx, zm], [hw, zm], 0, ey, 'wall', 0); K.wall([-hw, zm], [-lx, zm], 0, ey, 'wall', 0);
    const f = S.fr(zf);
    S.door(K, f, 0, fl, 9, 21, { head: 'flat', col: '#2f4a3a', transom: 4 });
    for (const x of [-15, 15]) S.win(K, f, x, fl + 6, 9, 18, { head: 'flat', lites: 2, shut: '#2f4a3a' });
    S.corbel(K, -hw, hw, zf, ey - 9, 'wall', 10, 'wall:0.95');
    S.steps(K, 0, 13, zf, fl, 2, 2.6, S.STONE);
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 3.5), (zf + zm) / 2, 6, 9, ey + 6, ey + 22, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zm = hd - 40, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zm, zf, 0, 31, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zm) / 2, hw, (zf - zm) / 2, 31, 16, 'x');
    S.lowBox(K, -hw + 6, hw - 6, zb, zm, 0, 26, 'wall', FACADE.house);
  },
});

// ---- corner buildings (the end lot of a block; the cut-off corner and the side with shop windows are on the right) ----

// A corner store with flats above (Cherokee St, Meramec, South Grand, 1890 to 1915): two storeys, the corner cut
// off at an angle for the shop door between two cast-iron columns, big shop windows with transoms on the front
// and round the corner under an awning, a round sheet-metal oriel turret on the corner above, a bracketed metal
// cornice along both streets, and porches stacked behind.
bldDesign('sc_corner_store', {
  area: 'southcity', role: 'corner', w: 80, d: 104, h: 76, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 14, f2 = 36, top = 68, c = 12, zs = zf - c - 46;
    const A = [-hw, zf], B = [hw - c, zf], C = [hw, zf - c], D = [hw, zb], E = [-hw, zb];
    // walls: the front, the corner and the first part of the side street plain (their windows are modelled)
    K.wall(A, B, 0, top, 'wall', 0); K.wall(B, C, 0, top, 'wall', 0); K.wall(C, [hw, zs], 0, top, 'wall', 0);
    K.wall([hw, zs], D, 0, top, 'wall', FACADE.house, top + 6);
    K.wall(D, E, 0, top, 'wall', FACADE.house, top + 6); K.wall(E, A, 0, top, 'wall', FACADE.house, top + 6);
    K.cap([A, B, C, D, E], top - 1, 'roof:0.7');
    const f = S.fr(zf), fc = S.face(B, C), fs = S.rt(hw);
    // the shop windows: a panelled bulkhead, plate glass and a row of transom lights, between brick piers
    const shop = (ff, u0, u1) => {
      const w = u1 - u0, m = (u0 + u1) / 2, n = Math.max(1, Math.round(w / 15));
      S.slab(K, ff, u0, u1, 0, 7, 0, 1.2, 'trim:0.85');
      S.pan(K, ff, m, 7, w, 26, 'trim', 0, 0, 0.6);
      S.pan(K, ff, m, 8, w - 2, 18, S.GLASS, 3, 0, 1.2);
      S.pan(K, ff, m, 27.6, w - 2, 5, S.GLASS, 3, 0, 1.2);
      S.slab(K, ff, u0, u1, 26, 27.6, 0, 2, 'trim');
      for (let k = 1; k < n; k++) { const u = u0 + w * k / n; S.slab(K, ff, u - 0.6, u + 0.6, 7, 33, 0, 2, 'trim'); }
      S.slab(K, ff, u0 - 1, u1 + 1, 33, 35.6, 0, 2.6, 'trim');
    };
    shop(f, -hw + 18, hw - c - 3);
    shop(fs, -(zf - c - 3), -(zs + 4));
    // a side door to the flats upstairs at the left of the front
    S.door(K, f, -hw + 9, 1, 9, 21, { head: 'flat', col: '#3a2a22', transom: 4 });
    // the corner door between two cast-iron columns, a step up
    S.door(K, fc, fc.len / 2, 1.5, 10, 22, { head: 'none', col: '#2e2a26', transom: 6 });
    for (const u of [1.6, fc.len - 1.6]) { const p = fc.at(u, 1.6); K.cyl(p[0], 0, p[1], 1.3, f2 - 2, S.IRON, 8); }
    { const p = fc.at(fc.len / 2, 3); K.box(p[0] - 6, 0, p[1] - 6, p[0] + 6, 1.4, p[1] + 6, S.STONE); }
    // an awning over the front shop windows
    const ax0 = -hw + 17, ax1 = hw - c - 2;
    S.quad(K, [ax0, 35, zf + 0.5], [ax1, 35, zf + 0.5], [ax1, 28, zf + 9], [ax0, 28, zf + 9], '#6e2a26', [0, 1, 1]);
    S.quad(K, [ax0, 28, zf + 9], [ax1, 28, zf + 9], [ax1, 25, zf + 9], [ax0, 25, zf + 9], '#6e2a26', [0, 0, 1]);
    for (const x of [ax0, ax1]) S.tri(K, [x, 35, zf + 0.5], [x, 28, zf + 9], [x, 25, zf + 9], '#5e2420', [x > 0 ? 1 : -1, 0, 0]);
    // the flats' windows upstairs, along both streets
    for (const x of [-hw + 9, -hw + 24, -6, 10]) S.win(K, f, x, f2 + 6, 9, 19, { head: 'seg' });
    for (const u of [-(zf - c - 12), -(zf - c - 28), -(zf - c - 44)]) S.win(K, fs, u, f2 + 6, 9, 19, { head: 'seg' });
    // the oriel turret on the corner: a bracket, a round body of sheet metal with windows, a cone
    const tx = hw - 8, tz = zf - 8, tr = 8;
    K.loft(K.ngon(2, 10, tx, tz), f2 - 6, K.ngon(tr, 10, tx, tz), f2, 'trim:0.9');
    K.cyl(tx, f2, tz, tr, top + 4 - f2, 'trim', 10, 0, false);
    for (const a of [-0.2, 0.785, 1.77]) {
      const ax = tx + Math.sin(a + 0.0) * tr, az = tz + Math.cos(a) * tr, fa = S.face([ax - Math.cos(a), az + Math.sin(a)], [ax + Math.cos(a), az - Math.sin(a)]);
      S.pan(K, fa, 1, f2 + 7, 4.4, 17, S.GLASS, 3, false, 0.6);
    }
    K.cyl(tx, top + 4, tz, tr + 1.2, 2.2, 'trim:1.08', 10);
    K.cone(tx, top + 6.2, tz, tr + 1, 20, 'roof', 10);
    K.cyl(tx, top + 25, tz, 0.5, 6, S.IRON, 6);
    // the cornice on brackets along the front, the corner and the side street
    S.metalCornice(K, -hw, hw - c, zf, top - 6, 10, 4, 'trim', 8);
    S.metalCornice(K, 0, fc.len, fc, top - 6, 10, 4, 'trim', 1);
    S.metalCornice(K, -(zf - c), -zb, fs, top - 6, 10, 4, 'trim', 9);
    S.backPorch(K, -hw + 2, hw - 2, zb, 14, [f2 - 26, f2], top - 4, S.WOOD);
    S.chimney(K, -hw + 5, -10, 7, 9, top - 1, top + 10, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 14, top = 68, c = 12;
    const pl = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(pl, 0, top + 4, 'wall', FACADE.house, top + 10); K.cap(pl, top + 4, 'roof:0.7');
    K.cyl(hw - 8, 36, zf - 8, 8, 36, 'trim', 6); K.cone(hw - 8, 72, zf - 8, 9, 20, 'roof', 6);
    K.box(-hw + 2, 0, zb - 14, hw - 2, 64, zb, S.WOOD, 0, 'b');
  },
});

// A brewery's corner tavern, a "tied house" (built by Lemp or Anheuser-Busch, 1890 to 1910): two storeys of ornate
// red brick, tall round-arched saloon windows below, the door on the cut-off corner under a raised gable bearing
// the brewery's stone cartouche, an arched brick corbel table under a stone-capped parapet, flats upstairs.
bldDesign('sc_tavern', {
  area: 'southcity', role: 'corner', w: 72, d: 100, h: 72, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 12, f2 = 34, top = 62, c = 11, zs = zf - c - 40;
    const A = [-hw, zf], B = [hw - c, zf], C = [hw, zf - c], D = [hw, zb], E = [-hw, zb];
    K.wall(A, B, 0, top, 'wall', 0); K.wall(B, C, 0, top, 'wall', 0); K.wall(C, [hw, zs], 0, top, 'wall', 0);
    K.wall([hw, zs], D, 0, top, 'wall', FACADE.house, top + 6);
    K.wall(D, E, 0, top, 'wall', FACADE.house, top + 6); K.wall(E, A, 0, top, 'wall', FACADE.house, top + 6);
    K.cap([A, B, C, D, E], top - 1, 'roof:0.7');
    const f = S.fr(zf), fc = S.face(B, C), fs = S.rt(hw), st = S.STONE;
    // a stone water table round the street sides
    for (const [ff, u0, u1] of [[f, -hw, hw - c], [fc, 0, fc.len], [fs, -(zf - c), -zs]]) {
      S.slab(K, ff, u0, u1, 0, 4, 0, 1.2, st);
      S.slab(K, ff, u0, u1, f2 - 2, f2, 0, 1.4, st);
    }
    // the saloon windows: tall round arches with stone keystones, on both streets
    const arch = (ff, u) => {
      S.win(K, ff, u, 8, 12, 16, { head: 'arch', arc: 'wall:0.7', rail: false });
      S.slab(K, ff, u - 1.6, u + 1.6, 30, 33.6, 0, 1.8, st);
    };
    for (const u of [-hw + 13, -hw + 30, -1]) arch(f, u);
    for (const u of [-(zf - c - 13), -(zf - c - 30)]) arch(fs, u);
    // the corner door under a stone lintel, and the side door to the flats
    S.door(K, fc, fc.len / 2, 1, 10, 22, { head: 'flat', col: '#33261e', transom: 6 });
    S.door(K, f, hw - c - 9, 1, 9, 21, { head: 'flat', col: '#33261e', transom: 4 });
    // upstairs: segmental windows with stone sills
    for (const u of [-hw + 13, -hw + 30, -1, hw - c - 9]) S.win(K, f, u, f2 + 6, 9, 17, { head: 'seg' });
    for (const u of [-(zf - c - 13), -(zf - c - 30)]) S.win(K, fs, u, f2 + 6, 9, 17, { head: 'seg' });
    // the arched corbel table under the parapet, along both streets
    const table = (ff, u0, u1) => { const n = Math.round((u1 - u0) / 6); for (let k = 0; k < n; k++) S.pan(K, ff, u0 + (u1 - u0) * (k + 0.5) / n, top - 9, 4.4, 2, 'wall:0.74', 0, true, 0.6); S.slab(K, ff, u0, u1, top - 4.2, top - 2.4, 0, 1.8, 'wall:1.05'); };
    table(f, -hw + 1, hw - c - 1); table(fs, -(zf - c - 1), -zb - 1);
    K.wall(A, B, top, top + 6, 'wall', 0); K.wall(C, D, top, top + 6, 'wall', 0); K.wall(E, A, top, top + 6, 'wall', 0);
    S.parapetBack(K, -hw, hw - c, zf, top, top + 6, 2.5, 'wall', st);
    K.box(hw - 2.5, top, zb, hw, top + 6, zf - c, 'wall', 0, 'b');
    for (const [ff, u0, u1] of [[f, -hw - 0.5, hw - c], [fs, -(zf - c), -zb + 0.5]]) S.slab(K, ff, u0, u1, top + 6, top + 7.6, -2.5, 1.4, st);
    // the raised gable over the corner with the brewery's cartouche (a stone disc on a panel) and a finial
    const m = fc.at(fc.len / 2, 0), gw = fc.len / 2 + 1;
    S.pan(K, fc, fc.len / 2, top - 4, gw * 2, 10, 'wall', 0, 'gab', 0);
    S.pan(K, fc, fc.len / 2, top - 4, gw * 2 + 2, 10, st, 0, 'gab', -0.6);
    S.pan(K, S.face(C, B), fc.len / 2, top - 4, gw * 2, 10, 'wall', 0, 'gab', 2.5);
    S.pan(K, fc, fc.len / 2, top - 2, 10, 9, st, 0, 0, 0.6);
    S.pan(K, fc, fc.len / 2, top + 1, 6, 3, 'trim', 0, true, 1.2);
    K.cyl(m[0] - 1.8, top + 6 + gw, m[1] - 1.8, 1.2, 6, st, 6);
    S.backPorch(K, -hw + 2, hw - 2, zb, 12, [f2], top - 4, S.WOOD);
    S.chimney(K, -hw + 5, -12, 7, 9, top + 2, top + 12, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 12, c = 11;
    const pl = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(pl, 0, 68, 'wall', FACADE.house, 74); K.cap(pl, 68, 'roof:0.7');
    K.box(-hw + 2, 0, zb - 12, hw - 2, 58, zb, S.WOOD, 0, 'b');
  },
});

// ---- big buildings ----

// A German Catholic parish (St. Anthony of Padua, SS. Peter and Paul, 1870 to 1910): a Gothic Revival church of red
// brick with buttresses between tall pointed windows, a steep slate roof, and a tower in the middle of the front
// rising through a belfry to a tall slate spire; beside it the rectory, a brick house with a hipped roof.
bldDesign('sc_church', {
  area: 'southcity', role: 'big', w: 150, d: 110, h: 106, weight: 1, spacing: 4000,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, st = S.STONE;
    const cx = -hw + 38, nw = 32, zn = hd - 16, zb = -hd + 16, ey = 66, rh = 40;
    // the nave: brick walls, a steep roof, and a narrower sanctuary behind with its own lower roof
    S.walls(K, cx - nw, cx + nw, zb, zn, 0, ey, 'wall', 0, 0, -1);
    S.gable(K, cx, (zn + zb) / 2, nw, (zn - zb) / 2, ey, rh, 'z', 'roof', 'wall', 3);
    S.walls(K, cx - 22, cx + 22, -hd + 2, zb, 0, ey - 10, 'wall', -1, 0, 0);
    S.hip(K, cx, (zb - hd + 2) / 2, 22, (zb + hd - 2) / 2, ey - 10, 24, 'roof', 2);
    K.wall([cx + nw, zb], [cx + 22, zb], 0, ey, 'wall', 0); K.wall([cx - 22, zb], [cx - nw, zb], 0, ey, 'wall', 0);
    // the sides: buttresses stepping out, tall pointed windows between them
    for (const s of [-1, 1]) {
      const ff = s > 0 ? S.rt(cx + nw) : S.lf(cx - nw), uz = z => s > 0 ? -z : z;
      const n = 4;
      for (let k = 0; k <= n; k++) {
        const z = zb + 3 + (zn - zb - 6) * k / n;
        S.slab(K, ff, uz(z) - 2.4, uz(z) + 2.4, 0, ey - 10, 0, 6, 'wall:0.95');
        S.slab(K, ff, uz(z) - 2.4, uz(z) + 2.4, ey - 10, ey - 2, 0, 3, 'wall:0.95');
        S.slab(K, ff, uz(z) - 2.8, uz(z) + 2.8, ey - 12, ey - 10, 0, 6.6, st);
        if (k < n) { const zm = z + (zn - zb - 6) / n / 2; S.win(K, ff, uz(zm), 14, 9, 34, { head: 'none', frame: st, rail: false }); S.pan(K, ff, uz(zm), 48, 11.4, 0.1, st, 0, 'gab', 1.2); S.pan(K, ff, uz(zm), 48, 9, 0.1, S.GLASS, 3, 'gab', 1.8); }
      }
    }
    // the front: pointed windows beside the tower, stone coping up the gable, pinnacles at the corners
    const f = S.fr(zn);
    for (const s of [-1, 1]) {
      S.win(K, f, cx + s * 22, 16, 9, 30, { head: 'none', frame: st, rail: false });
      S.pan(K, f, cx + s * 22, 46, 11.4, 0.1, st, 0, 'gab', 1.2); S.pan(K, f, cx + s * 22, 46, 9, 0.1, S.GLASS, 3, 'gab', 1.8);
      K.box(cx + s * nw - 3, 0, zn - 3, cx + s * nw + 3, ey + 6, zn + 3, 'wall:0.95');
      K.cone(cx + s * nw, ey + 6, zn, 4.2, 16, st, 4);
    }
    S.quad(K, [cx - nw - 1, ey, zn + 1.8], [cx, ey + rh + 1.5, zn + 1.8], [cx, ey + rh + 1.5, zn - 2], [cx - nw - 1, ey, zn - 2], st, [-1, 1, 0]);
    S.quad(K, [cx + nw + 1, ey, zn + 1.8], [cx, ey + rh + 1.5, zn + 1.8], [cx, ey + rh + 1.5, zn - 2], [cx + nw + 1, ey, zn - 2], st, [1, 1, 0]);
    // the tower: brick to the belfry, with the doorway, a rose window and the clock, then the spire
    const tw = 13, tz0 = zn - 10, tz1 = hd - 2, tc = (tz0 + tz1) / 2, by = 132, sy = 168;
    S.walls(K, cx - tw, cx + tw, tz0, tz1, 0, by, 'wall', 0, 0, 0);
    for (const s of [-1, 1]) K.box(cx + s * tw - 2.5, 0, tz1 - 4, cx + s * tw + 2.5, by - 8, tz1 + 1, 'wall:0.95');
    const ft = S.fr(tz1 + 1);
    S.pan(K, ft, cx, 0, 16, 22, st, 0, 'gab', 0.6);
    S.pan(K, ft, cx, 0, 11, 20, '#3a2a20', 0, 'gab', 1.2);
    S.pan(K, ft, cx, 50, 15, 0.1, st, 0, true, 0.6); S.pan(K, ft, cx, 42.5, 15, 7.5, st, 0, 0, 0.6);
    S.pan(K, ft, cx, 50 - 6, 12, 6, S.GLASS, 3, true, 1.2);
    S.pan(K, ft, cx, 96, 12, 0.1, 'trim:1.1', 0, true, -0.4); S.pan(K, ft, cx, 90, 12, 6, 'trim:1.1', 0, true, -0.4);
    K.box(cx - tw - 1, by - 2, tz0 - 1, cx + tw + 1, by, tz1 + 1, st);
    // the belfry: a pointed louvred opening in each face, corner pinnacles, then the eight-sided spire
    for (const ff of [S.fr(tz1), S.bk(tz0), S.rt(cx + tw), S.lf(cx - tw)]) {
      const um = ff === undefined ? 0 : (ff.u[0] === 1 ? cx : ff.u[0] === -1 ? -cx : ff.u[1] === -1 ? -tc : tc);
      S.pan(K, ff, um, by + 6, 10, 18, '#2a2622', 0, 'gab', 0.6);
      for (let k = 0; k < 5; k++) S.slab(K, ff, um - 4.4, um + 4.4, by + 8 + k * 3.6, by + 9, 0, 1.4, 'wall:0.7');
    }
    S.walls(K, cx - tw, cx + tw, tz0, tz1, by, sy, 'wall', 0, 0, 0);
    K.box(cx - tw - 1.4, sy, tz0 - 1.4, cx + tw + 1.4, sy + 2.4, tz1 + 1.4, st);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { K.box(cx + sx * tw - 2.4, sy, tc + sz * (tz1 - tc) - 2.4, cx + sx * tw + 2.4, sy + 10, tc + sz * (tz1 - tc) + 2.4, 'wall:0.95'); K.cone(cx + sx * tw, sy + 10, tc + sz * (tz1 - tc), 3, 16, st, 4); }
    K.pyramid(K.ngon(tw + 0.5, 8, cx, tc, Math.PI / 8), sy + 2.4, 160, 'roof');
    K.cyl(cx, sy + 160, tc, 0.7, 8, '#b89a52', 6); K.box(cx - 3, sy + 164, tc - 0.6, cx + 3, sy + 165.2, tc + 0.6, '#b89a52');
    S.steps(K, cx, 22, tz1, 4, 2, 3, st);
    // the rectory beside it, set back behind a lawn
    const rx0 = cx + nw + 16, rx1 = hw - 4, rz0 = -24, rz1 = hd - 30, ry = 58, rc = (rx0 + rx1) / 2;
    K.box(rx0, 0, rz0, rx1, 6, rz1 + 0.8, st, 0, 'b');
    S.walls(K, rx0, rx1, rz0, rz1, 6, ry, 'wall', 0, FACADE.house, FACADE.house, ry + 6);
    S.hip(K, rc, (rz0 + rz1) / 2, (rx1 - rx0) / 2, (rz1 - rz0) / 2, ry, 22, 'roof', 3.5);
    const fr = S.fr(rz1);
    S.door(K, fr, rc, 8, 9, 21, { head: 'flat', col: '#3a2a22' });
    for (const x of [rc - 17, rc + 17]) S.win(K, fr, x, 14, 9, 19, { head: 'flat' });
    for (const x of [rc - 17, rc, rc + 17]) S.win(K, fr, x, 40, 9, 16, { head: 'flat' });
    S.steps(K, rc, 14, rz1, 8, 3, 2.6, st, S.IRON);
    S.chimney(K, rx1 - 8, -6, 7, 9, ry + 6, ry + 26, 'wall');
    S.dormer(K, rc, rz1 - 6, 12, 10, ry + 1, 10, 6, 'roof', 'trim');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, cx = -hw + 38, nw = 32, zn = hd - 16, zb = -hd + 16, tc = (zn - 10 + hd - 2) / 2;
    S.lowBox(K, cx - nw, cx + nw, -hd + 2, zn, 0, 66, 'wall', 0, null);
    S.lowGable(K, cx, (zn - hd + 2) / 2, nw, (zn + hd - 2) / 2, 66, 40, 'z');
    S.lowBox(K, cx - 13, cx + 13, zn - 10, hd - 2, 0, 168, 'wall', 0, null);
    K.pyramid(K.ngon(13.5, 8, cx, tc, Math.PI / 8), 168, 160, 'roof');
    const rx0 = cx + nw + 16, rx1 = hw - 4;
    S.lowBox(K, rx0, rx1, -24, hd - 30, 0, 58, 'wall', FACADE.house, null);
    S.hip(K, (rx0 + rx1) / 2, (-24 + hd - 30) / 2, (rx1 - rx0) / 2, (hd - 30 + 24) / 2, 58, 22, 'roof', 3.5);
  },
});

// ---- alley garages (drawn facing the alley, +z) ----

// A brick alley garage (1920s): flat roof sloping back, a stepped parapet capped with stone over a wide pair of
// panelled wooden doors.
bldDesign('sc_garage_brick', {
  area: 'southcity', role: 'garage', w: 48, d: 44, h: 31, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 1, zb = -hd;
    S.walls(K, -hw, hw, zb, zf, 0, 22, 'wall', 0, 0, 0);
    S.slopeTop(K, -hw, hw, zb, zf - 2.5, 22, 24, 20.5, 'wall', 'roof:0.7');
    K.box(-hw, 22, zf - 2.5, hw, 26, zf, 'wall', 0, 'b');
    K.box(-10, 26, zf - 2.5, 10, 29.4, zf, 'wall', 0, 'b');
    K.box(-hw - 0.6, 26, zf - 3, hw + 0.6, 27.2, zf + 0.8, S.STONE, 0, 'b');
    K.box(-10.6, 29.4, zf - 3, 10.6, 30.8, zf + 0.8, S.STONE, 0, 'b');
    const f = S.fr(zf);
    S.pan(K, f, 0, 0, 36, 20, 'trim', 0, 0, 0.6);
    for (const s of [-1, 1]) {
      S.pan(K, f, s * 8.6, 0.5, 16, 18.6, 'trim:0.86', 0, 0, 1.2);
      for (const y of [3, 11]) S.pan(K, f, s * 8.6, y, 12, 6, 'trim:0.75', 0, 0, 1.8);
      S.pan(K, f, s * 8.6, 15.4, 12, 2.6, S.GLASS, 3, 0, 1.8);
    }
    S.slab(K, f, -19.5, 19.5, 20, 21.6, 0, 1.4, S.STONE);
    S.win(K, S.rt(hw), 0, 9, 8, 9, { head: 'none', rail: false });
  },
  low: K => { const S = STL_BS, hw = K.hw, hd = K.hd; S.lowBox(K, -hw, hw, -hd, hd - 1, 0, 24, 'wall', 0); K.box(-hw, 24, hd - 3.5, hw, 27, hd - 1, 'wall'); },
});

// A wooden alley garage (1910s to 1930s): clapboard painted white under a front gable, a pair of board doors with
// diagonal braces, a small window in the side.
bldDesign('sc_garage_frame', {
  area: 'southcity', role: 'garage', w: 46, d: 48, h: 34, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 2, zb = -hd + 1, sid = '#d8d2c4', door = '#5a6a52';
    S.walls(K, -hw, hw, zb, zf, 0, 20, sid, 0, 0, 0);
    // clapboard lines
    for (let y = 3; y < 20; y += 3.4) for (const ff of [S.fr(zf), S.rt(hw), S.lf(-hw)]) {
      const L = ff.u[0] ? [-hw, hw] : ff.u[1] < 0 ? [-zf, -zb] : [zb, zf]; S.slab(K, ff, L[0], L[1], y, y + 0.5, 0, 0.6, '#bdb7aa', 0, 'n');
    }
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 20, 13, 'z', 'roof', sid, 2.5);
    const f = S.fr(zf);
    for (const s of [-1, 1]) {
      S.pan(K, f, s * 8.6, 0.4, 16.4, 17.6, door, 0, 0, 1.2);
      S.slab(K, f, s * 8.6 - 8, s * 8.6 + 8, 8.4, 9.8, 1, 2.2, '#4a5844');
      const a = f.at(s * 8.6 - 7.4, 2), b = f.at(s * 8.6 + 7.4, 2);
      K.strut([a[0], s > 0 ? 1.4 : 16.4, a[1]], [b[0], s > 0 ? 16.4 : 1.4, b[1]], 0.6, '#4a5844');
    }
    S.slab(K, f, -18, 18, 18, 19.6, 0, 1.4, '#efebe2');
    S.win(K, S.lf(-hw), 0, 8, 8, 8, { head: 'none', frame: '#efebe2', rail: false, sill: false });
  },
  low: K => { const S = STL_BS, hw = K.hw, hd = K.hd; S.lowBox(K, -hw, hw, -hd + 1, hd - 2, 0, 20, '#d8d2c4', 0, null); S.lowGable(K, 0, 0.5, hw, hd - 1.5, 20, 13, 'z', 'roof', '#d8d2c4'); },
});

// A brick carriage house on the alley (1870s to 1890s): two storeys under a front gable, a wide carriage door
// under a segmental brick arch, a hayloft door above it with a hoist beam, small windows.
bldDesign('sc_carriage_house', {
  area: 'southcity', role: 'garage', w: 56, d: 50, h: 58, weight: 1,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 2, zb = -hd + 1, ey = 40;
    S.walls(K, -hw, hw, zb, zf, 0, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 6);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 17, 'z', 'roof', 'wall', 2);
    const f = S.fr(zf);
    S.pan(K, f, -6, 12, 28, 10, 'wall:0.72', 0, 'seg', 0.6);
    S.pan(K, f, -6, 0, 23, 19, '#4a3a2e', 0, 'seg', 1.2);
    S.slab(K, f, -6 - 0.5, -6 + 0.5, 0, 19, 0, 2, '#3a2c22');
    S.win(K, f, 17, 8, 7, 11, { head: 'seg', rail: false });
    S.pan(K, f, -6, 24, 13, 16, 'trim', 0, 0, 0.6);
    S.pan(K, f, -6, 25, 10.6, 14.6, '#4a3a2e', 0, 0, 1.2);
    S.slab(K, f, -6.5, -5.5, 25, 39.6, 0, 1.8, '#3a2c22');
    S.slab(K, f, -7.5, -4.5, ey + 6, ey + 8.5, -2, 9, '#4a3a2e');
    K.box(-6.4, ey - 2, zf + 7.5, -5.6, ey + 6, zf + 8.3, S.IRON);
    S.win(K, f, 17, 27, 7, 9, { head: 'seg', rail: false });
  },
  low: K => { const S = STL_BS, hw = K.hw, hd = K.hd; S.lowBox(K, -hw, hw, -hd + 1, hd - 2, 0, 40, 'wall', FACADE.house, null); S.lowGable(K, 0, 0.5, hw, hd - 1.5, 40, 17, 'z'); },
});

// ======================================================= THE HILL AND THE SOUTHWEST CITY =======================================================

// (a metal awning over a door or window on face f: w wide round u, its top at y, sloping out o; striped if
// stripe is a second colour)
STL_BS.awning = (K, f, u, y, w, o, col, stripe) => {
  const S = STL_BS, n = stripe ? Math.max(3, Math.round(w / 3)) : 1;
  for (let k = 0; k < n; k++) {
    const u0 = u - w / 2 + w * k / n, u1 = u - w / 2 + w * (k + 1) / n, c = stripe && k % 2 ? stripe : col;
    const a = f.at(u0, 0.4), b = f.at(u1, 0.4), a2 = f.at(u0, o), b2 = f.at(u1, o);
    S.quad(K, [a[0], y, a[1]], [b[0], y, b[1]], [b2[0], y - o * 0.55, b2[1]], [a2[0], y - o * 0.55, a2[1]], c, [f.n[0], 1.6, f.n[1]]);
    S.quad(K, [a2[0], y - o * 0.55, a2[1]], [b2[0], y - o * 0.55, b2[1]], [b2[0], y - o * 0.55 - 3, b2[1]], [a2[0], y - o * 0.55 - 3, a2[1]], c, [f.n[0], 0, f.n[1]]);
  }
  for (const uu of [u - w / 2, u + w / 2]) { const a = f.at(uu, 0.4), a2 = f.at(uu, o); S.tri(K, [a[0], y, a[1]], [a2[0], y - o * 0.55, a2[1]], [a2[0], y - o * 0.55 - 3, a2[1]], col, [f.u[0] * (uu - u), 0, f.u[1] * (uu - u)]); }
};
// (a garage door on face f: w by h round u, with a frame, the grooves of its sections and a row of lights)
STL_BS.garageDoor = (K, f, u, w, h, col) => {
  const S = STL_BS;
  S.pan(K, f, u, 0, w + 2.4, h + 1.2, 'trim', 0, 0, 0.6);
  S.pan(K, f, u, 0.2, w, h, col, 0, 0, 1.2);
  for (let k = 1; k < 4; k++) S.slab(K, f, u - w / 2, u + w / 2, h * k / 4 - 0.3, h * k / 4 + 0.3, 1.2, 1.7, K.shade(col, 0.8));
  for (let k = 0; k < 4; k++) S.pan(K, f, u - w / 2 + w * (k + 0.5) / 4, h * 0.78, w / 4 - 2, h * 0.12, S.GLASS, 3, 0, 1.8);
};
// (a concrete front stoop with a pipe railing on one side: w wide round x, from the wall at z, y high)
STL_BS.stoop = (K, x, w, z, y, n) => {
  const S = STL_BS, run = 2.6;
  K.box(x - w / 2, 0, z, x + w / 2, y, z + 5, S.CONC, 0, 'n');
  S.steps(K, x, w - 2, z + 5, y, n, run, S.CONC);
  const xr = x + w / 2 - 1;
  K.strut([xr, y + 12, z + 0.6], [xr, y + 12, z + 5], 0.4, S.IRON);
  K.strut([xr, y + 12, z + 5], [xr, y / n + 12, z + 5 + n * run - 0.6], 0.4, S.IRON);
  for (const zz of [z + 5, z + 5 + n * run - 0.6]) { const yy = zz > z + 5 ? y / n : y; K.box(xr - 0.45, yy, zz - 0.45, xr + 0.45, yy + 12, zz + 0.45, S.IRON, 0, 'b'); }
};

// A Hill shotgun cottage (1890 to 1930, Daggett, Marconi, Wilson Aves): one storey of red brick close to its
// neighbours, a front gable, the door to one side with a striped metal awning, two windows under soldier-course
// lintels, a small concrete stoop with a pipe rail.
bldDesign('hl_shotgun', {
  area: 'hill', w: 46, d: 96, h: 46, weight: 3,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 10, zb = -hd + 2, fl = 5, ey = 29;
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 15, 'z', 'roof', 'wall', 2.5);
    const f = S.fr(zf);
    S.door(K, f, hw - 9, fl, 8.6, 20, { head: 'none', col: '#5a2a22', transom: 0 });
    for (const x of [-12, 1]) S.win(K, f, x, fl + 6, 8.5, 15, { head: 'none' });
    S.slab(K, f, -18, 6.5, fl + 22.4, fl + 25, 0, 0.9, 'wall:0.86');
    S.slab(K, f, hw - 14, hw - 4, fl + 22.4, fl + 25, 0, 0.9, 'wall:0.86');
    // a vent in the gable, the awning and the stoop
    S.pan(K, f, 0, ey + 4, 6, 5, 'trim', 0, 'gab', 0.6);
    S.awning(K, f, hw - 9, fl + 27, 14, 6, 'trim', '#3a5a3a');
    S.stoop(K, hw - 9, 13, zf, fl, 2);
    S.chimney(K, -hw + 4, -6, 6, 7, ey - 2, ey + 18, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 10, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 29, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 29, 15, 'z');
  },
});

// A flat-fronted Hill shotgun (1900 to 1925): one storey under a flat roof hidden by a brick parapet with a
// corbelled band and a stone cap, a little red tile hood on brackets over the door, a pair of windows.
bldDesign('hl_shotgun_flat', {
  area: 'hill', w: 44, d: 94, h: 38, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 10, zb = -hd + 2, fl = 5, top = 30, tile = '#8a4a32';
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, top, 'wall', 0, FACADE.house, FACADE.house, top + 12);
    K.wall([-hw, zf], [hw, zf], top, top + 6, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 6, 2.5, 'wall');
    S.slopeTop(K, -hw, hw, zb, zf - 2.5, top, top + 2, top - 2, 'wall', 'roof:0.7');
    const f = S.fr(zf);
    S.slab(K, f, -hw, hw, top + 6, top + 7.4, -3, 1.6, S.STONE);
    for (let k = 0; k < 8; k++) { const x = -hw + 3 + (2 * hw - 6) * (k + 0.5) / 8; S.slab(K, f, x - 1.5, x + 1.5, top - 1, top + 2.5, 0, 1.2, 'wall:0.9'); }
    S.slab(K, f, -hw, hw, top + 2.5, top + 4, 0, 1.8, 'wall:1.04');
    S.door(K, f, -hw + 9, fl, 8.6, 20, { head: 'none', col: '#2f4a3a', transom: 0 });
    for (const k of [-1, 1]) S.win(K, f, 8 + k * 5, fl + 6, 8.4, 16, { head: 'none', sill: false });
    S.slab(K, f, -1.5, 17.5, fl + 3, fl + 4.6, 0, 2.6, S.STONE);
    S.slab(K, f, -1.5, 17.5, fl + 23, fl + 25.6, 0, 1.4, S.STONE);
    // the tile hood over the door
    S.quad(K, [-hw + 2, fl + 27, zf + 0.5], [-hw + 16, fl + 27, zf + 0.5], [-hw + 16, fl + 24, zf + 5], [-hw + 2, fl + 24, zf + 5], tile, [0, 1, 0.6]);
    S.quad(K, [-hw + 2, fl + 24, zf + 5], [-hw + 16, fl + 24, zf + 5], [-hw + 16, fl + 22.6, zf + 5], [-hw + 2, fl + 22.6, zf + 5], K.shade(tile, 0.8), [0, 0, 1]);
    for (const x of [-hw + 3, -hw + 15]) S.slab(K, f, x - 0.8, x + 0.8, fl + 18, fl + 24, 0, 4, 'trim');
    S.stoop(K, -hw + 9, 13, zf, fl, 2);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 10, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 30, 'wall', FACADE.house);
    K.box(-hw, 30, zf - 2.5, hw, 37, zf + 1, 'wall');
  },
});

// A Hill double shotgun (two-family cottage): one storey, twice as wide, under a hipped roof, two doors side by
// side in the middle with an awning each, two windows at either side, a shared concrete porch.
bldDesign('hl_double_shotgun', {
  area: 'hill', w: 76, d: 96, h: 50, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 12, zb = -hd + 2, fl = 5, ey = 29;
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    S.hip(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 20, 'roof', 3);
    const f = S.fr(zf);
    for (const s of [-1, 1]) {
      S.door(K, f, s * 6.5, fl, 8.6, 20, { head: 'none', col: '#5a2a22', transom: 0 });
      S.awning(K, f, s * 6.5, fl + 27, 11, 5, 'trim', '#7a2a24');
      for (const x of [s * 19, s * 30]) S.win(K, f, x, fl + 6, 8.5, 15, { head: 'flat', stone: S.CONC });
    }
    K.box(-16, 0, zf, 16, fl - 0.5, zf + 6, S.CONC, 0, 'n');
    S.steps(K, 0, 26, zf + 6, fl - 0.5, 2, 2.6, S.CONC);
    S.dormer(K, 0, zf - 10, 13, 10, ey + 3, 8, 5, 'roof', 'trim');
    for (const s of [-1, 1]) S.chimney(K, s * 14, -14, 6, 7, ey + 8, ey + 24, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 12, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 29, 'wall', FACADE.house, null);
    S.hip(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 29, 20, 'roof', 3);
  },
});

// A Hill brick bungalow (1915 to 1930): a storey and a half under a low front gable with deep eaves, a porch across
// the front on brick piers with short tapered columns, under its own gable, and an awning on the side window.
bldDesign('hl_bungalow', {
  area: 'hill', w: 62, d: 94, h: 52, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 20, zb = -hd + 2, fl = 6, ey = 30;
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 21, 'z', 'roof', 'wall', 5);
    const f = S.fr(zf);
    S.door(K, f, -10, fl, 9, 21, { head: 'none', col: '#5a3a26', transom: 0 });
    S.win(K, f, 12, fl + 6, 18, 15, { head: 'none', lites: 3, rail: false });
    S.win(K, f, 0, ey + 5, 12, 8, { head: 'none', lites: 3, rail: false });
    // the porch under its own lower gable, on brick piers and tapered columns, with a brick railing wall
    S.porch(K, -hw + 1, hw - 1, zf, zf + 16, fl - 1, ey - 2, { n: 2, r: 1.8, taper: true, pier: 3.4, pierH: 11, pierC: 'wall', postC: 'trim' });
    for (const [x0, x1] of [[-hw + 8.4, -17], [-3, hw - 8.4]]) K.box(x0, fl - 1, zf + 11, x1, fl + 9, zf + 14.4, 'wall', 0, 'b');
    S.gable(K, 0, zf + 8, hw - 1, 8, ey + 1.2, 13, 'z', 'roof', 'trim', 3);
    S.stoop(K, -11, 12, zf + 16, fl - 1, 2);
    S.awning(K, S.rt(hw), -10, fl + 24, 14, 5, '#3a5a3a', '#e8e0cc');
    S.chimney(K, hw - 3.5, -14, 6, 9, 0, ey + 26, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 20, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 30, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 30, 21, 'z', 'roof', 'wall', 5);
    K.box(-hw + 1, 0, zf, hw - 1, 29, zf + 16, 'wall', 0, 'b');
    S.lowGable(K, 0, zf + 8, hw - 1, 8, 29, 13, 'z', 'roof', 'trim', 3);
  },
});

// A front-gabled brick cottage (Southampton, 1925 to 1940, Nottingham, Sutherland, Bancroft Aves): a storey and a
// half under a steep front gable, an arched front door in a smaller steep gable of its own, a big picture window,
// and a brick chimney up the front wall.
bldDesign('hl_gable_cottage', {
  area: 'hill', w: 70, d: 86, h: 62, weight: 2.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, fl = 6, ey = 28, gx0 = -hw, gx1 = 14, zm = zf - 12;
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    // the main body under a side-to-side gable, the tall front gable over its left part
    S.walls(K, -hw, hw, zb, zm, fl - 1.5, ey, 'wall', -1, FACADE.house, FACADE.house, ey + 12);
    S.gable(K, 0, (zm + zb) / 2, hw, (zm - zb) / 2, ey, 22, 'x', 'roof', 'wall', 2.5);
    K.wall([gx1, zm], [hw, zm], fl - 1.5, ey, 'wall', 0);
    const gw = (gx1 - gx0) / 2, gc = (gx0 + gx1) / 2;
    S.walls(K, gx0, gx1, zm - 20, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, -1, ey + 12);
    S.gable(K, gc, (zf + zm - 20) / 2, gw, (zf - zm + 20) / 2, ey, gw * 1.05, 'z', 'roof', 'wall', 2);
    // the entry gable: a small steep gable at the right of the front gable with an arched door
    const ex = gx1 + 8;
    S.walls(K, ex - 7, ex + 7, zm, zm + 6, fl - 1.5, ey - 2, 'wall', 0, 0, -1);
    S.gable(K, ex, zm + 3, 7, 3, ey - 2, 12, 'z', 'roof', 'wall', 1.2);
    S.door(K, S.fr(zm + 6), ex, fl, 9, 17, { head: 'arch', col: '#5a3a26', transom: 0, arc: S.STONE });
    K.box(ex - 7, 0, zm + 6, ex + 7, fl - 1, zm + 12, S.CONC, 0, 'n');
    S.steps(K, ex, 12, zm + 12, fl - 1, 2, 2.5, S.CONC);
    S.win(K, S.fr(zm), hw - 7, fl + 6, 8, 15, { head: 'flat', stone: S.CONC });
    const f = S.fr(zf);
    // the picture window with narrow side lights, a small arched window up in the gable, the chimney on the front
    S.win(K, f, gc + 4, fl + 6, 22, 15, { head: 'flat', lites: 3, rail: false, stone: S.CONC });
    S.win(K, f, gc + 4, ey + 6, 8, 10, { head: 'arch', rail: false });
    S.chimney(K, gx0 + 7, zf + 2.5, 8, 5, 0, ey + 34, 'wall');
    S.slab(K, f, gx0 + 3, gx0 + 11, 30, 31.5, 0, 6, S.STONE);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, zm = zf - 12;
    S.lowBox(K, -hw, hw, zb, zm, 0, 28, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zm + zb) / 2, hw, (zm - zb) / 2, 28, 22, 'x');
    S.lowBox(K, -hw, 14, zm - 20, zf, 0, 28, 'wall', FACADE.house, null);
    S.lowGable(K, (14 - hw) / 2, (zf + zm - 20) / 2, (14 + hw) / 2, (zf - zm + 20) / 2, 28, (14 + hw) / 2 * 1.05, 'z');
  },
});

// A neo-Tudor cottage (St. Louis Hills, 1930s, like 5450 Walsh): a steep front gable whose roof sweeps down in a
// long catslide over the entry, rough stone round the arched door, a tall false chimney, a many-paned window.
bldDesign('hl_tudor', {
  area: 'hill', w: 74, d: 88, h: 68, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, fl = 6, ey = 28, zm = zf - 16, stone = '#a89a82';
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zm, fl - 1.5, ey, 'wall', -1, FACADE.house, FACADE.house, ey + 12);
    S.gable(K, 0, (zm + zb) / 2, hw, (zm - zb) / 2, ey, 26, 'x', 'roof', 'wall', 2.5);
    // the front gable at the right, very steep
    const gx0 = -2, gx1 = hw, gc = (gx0 + gx1) / 2, gw = (gx1 - gx0) / 2, gh = gw * 1.5;
    S.walls(K, gx0, gx1, zm - 16, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, -1, ey + 12);
    S.gable(K, gc, (zf + zm - 16) / 2, gw, (zf - zm + 16) / 2, ey, gh, 'z', 'roof', 'wall', 2);
    K.wall([-hw, zm], [gx0, zm], fl - 1.5, ey, 'wall', 0);
    const f = S.fr(zf), fm = S.fr(zm);
    // the catslide: a long roof slope sweeping down from the front gable over the entry, low over the door
    const sl = 0.75, xL = gx0 - 15, yAt = x => ey + 1 + (x - gx0) * sl, yL = yAt(xL);
    S.quad(K, [xL, yL, zf + 2], [gx0 + 0.5, yAt(gx0 + 0.5), zf + 2], [gx0 + 0.5, yAt(gx0 + 0.5), zm - 1], [xL, yL, zm - 1], 'roof', [-1, 1 / sl, 0]);
    S.quad(K, [xL, yL - 1.4, zf + 2], [gx0 + 0.5, yAt(gx0 + 0.5) - 1.4, zf + 2], [gx0 + 0.5, yAt(gx0 + 0.5) - 1.4, zm - 1], [xL, yL - 1.4, zm - 1], 'roof:0.5', [1, -1 / sl, 0]);
    S.quad(K, [xL, yL, zf + 2], [gx0 + 0.5, yAt(gx0 + 0.5), zf + 2], [gx0 + 0.5, yAt(gx0 + 0.5) - 1.4, zf + 2], [xL, yL - 1.4, zf + 2], 'roof:0.6', [0, 0, 1]);
    S.poly(K, [[xL + 1.5, fl - 1.5, zf], [gx0, fl - 1.5, zf], [gx0, yAt(gx0) - 1, zf], [xL + 1.5, yAt(xL + 1.5) - 1.5, zf]], 'wall', [0, 0, 1]);
    S.quad(K, [xL + 1.5, fl - 1.5, zf], [xL + 1.5, yAt(xL + 1.5) - 1.5, zf], [xL + 1.5, yAt(xL + 1.5) - 1.5, zm], [xL + 1.5, fl - 1.5, zm], 'wall', [-1, 0, 0]);
    // the arched door in rough stone in the catslide's wall
    const dx = (xL + gx0) / 2 + 0.5;
    S.pan(K, f, dx, fl - 1.5, 15, 11, stone, 0, true, 0.6);
    for (const [u, y] of [[-6.4, 4], [5.8, 9], [-5.6, 11], [6.2, 2]]) S.pan(K, f, dx + u, fl + y, 3.6, 2.6, K.shade(stone, 0.85), 0, 0, 1.2);
    S.door(K, f, dx, fl, 9, 13, { head: 'arch', col: '#4a3020', transom: 0, arc: stone, frame: '#4a3020' });
    // windows: a many-paned window in the gable, a small one up top, the false chimney on the gable's corner
    S.win(K, f, gc + 3, fl + 6, 18, 15, { head: 'flat', lites: 4, rail: false, stone: stone });
    for (let k = 1; k < 4; k++) S.slab(K, f, gc + 3 - 9, gc + 3 + 9, fl + 6 + 15 * k / 4 - 0.3, fl + 6 + 15 * k / 4 + 0.3, 1.4, 2.2, 'trim');
    S.win(K, f, gc + 1, ey + 10, 7, 10, { head: 'none', lites: 2, rail: false });
    S.chimney(K, gx0 + 4, zf + 2, 7, 4, 0, ey + gh + 4, 'wall:0.9');
    K.box(gx0 + 1.8, 0, zf + 3.8, gx0 + 6.2, fl + 18, zf + 4.8, stone);
    S.win(K, fm, -hw + 9, fl + 6, 9, 15, { head: 'flat', lites: 2, stone: stone });
    S.steps(K, dx, 12, zf, fl - 1.5, 2, 2.5, S.CONC);
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, zm = zf - 16, gw = (hw + 2) / 2, gc = (hw - 2) / 2;
    S.lowBox(K, -hw, hw, zb, zm, 0, 28, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zm + zb) / 2, hw, (zm - zb) / 2, 28, 26, 'x');
    S.lowBox(K, -2, hw, zm - 16, zf, 0, 28, 'wall', FACADE.house, null);
    S.lowGable(K, gc, (zf + zm - 16) / 2, gw, (zf - zm + 16) / 2, 28, gw * 1.5, 'z');
  },
});

// A St. Louis brick bungalow (1915 to 1930, like 5909 Hampton): one storey on a stone foundation, two broad front
// gables, the house's own and a lower one over a full-width porch on square brick piers.
bldDesign('hl_stl_bungalow', {
  area: 'hill', w: 84, d: 92, h: 50, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 22, zb = -hd + 2, fl = 7, ey = 29, stone = '#a89a82';
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, stone, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 21, 'z', 'roof', 'wall', 4);
    const f = S.fr(zf);
    S.door(K, f, 0, fl, 9, 21, { head: 'none', col: '#5a3a26', transom: 0 });
    for (const s of [-1, 1]) S.win(K, f, s * 22, fl + 6, 16, 15, { head: 'none', lites: 2, rail: false });
    // the porch: square brick piers with stone caps, a low brick wall, under a broad gable of its own
    K.box(-hw + 1, 0, zf, hw - 1, fl - 1, zf + 18, stone, 0, 'n');
    for (const x of [-hw + 5, -10, 10, hw - 5]) { K.box(x - 3.4, fl - 1, zf + 11, x + 3.4, ey - 3, zf + 17.8, 'wall', 0, 'b'); K.box(x - 4, ey - 3, zf + 10.4, x + 4, ey - 1.6, zf + 18.4, S.STONE, 0, 'b'); }
    for (const [x0, x1] of [[-hw + 8.4, -13.4], [13.4, hw - 8.4]]) { K.box(x0, fl - 1, zf + 12, x1, fl + 8, zf + 16.8, 'wall', 0, 'b'); K.box(x0, fl + 8, zf + 11.6, x1, fl + 9.2, zf + 17.2, S.STONE, 0, 'b'); }
    K.box(-hw + 1.4, ey - 1.6, zf + 10.4, hw - 1.4, ey + 1.2, zf + 18.4, 'trim');
    S.gable(K, 0, zf + 9.5, hw - 1, 9.5, ey + 1.2, 15, 'z', 'roof', 'trim', 3);
    S.win(K, S.fr(zf + 19), 0, ey + 3, 12, 6, { head: 'none', lites: 4, rail: false, sill: false });
    S.steps(K, 0, 14, zf + 18, fl - 1, 2, 2.4, S.CONC);
    S.chimney(K, -hw + 3.5, -10, 6, 9, 0, ey + 24, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 22, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 29, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 29, 21, 'z', 'roof', 'wall', 4);
    K.box(-hw + 1, 0, zf, hw - 1, 29, zf + 18, 'wall', 0, 'b');
    S.lowGable(K, 0, zf + 9.5, hw - 1, 9.5, 30, 15, 'z', 'roof', 'trim', 3);
  },
});

// A bungaloid house (1915 to 1930, like 700 Bellerive): a storey and a half under a low side gable whose front
// slope carries on over a deep porch on brick piers, with a wide shed dormer.
bldDesign('hl_bungaloid', {
  area: 'hill', w: 74, d: 90, h: 58, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 4, zw = zf - 16, zb = -hd + 2, fl = 6, ey = 27;
    K.box(-hw, 0, zb, hw, fl - 1.5, zw + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zw, fl - 1.5, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 12);
    // the roof: its ridge over the middle of the whole depth, the front slope reaching out over the porch
    const zc = (zf + zb) / 2, D = (zf - zb) / 2, rh = 30, y0 = ey - 3, yz = z => y0 + rh * (1 - Math.abs(z - zc) / D);
    S.gable(K, 0, zc, hw, D, y0, rh, 'x', 'roof', null, 3);
    for (const s of [-1, 1]) S.poly(K, [[s * hw, ey, zb], [s * hw, ey, zw], [s * hw, yz(zw), zw], [s * hw, y0 + rh, zc], [s * hw, yz(zb) + 0.1, zb]], 'wall', [s, 0, 0]);
    // the porch: the floor, brick piers and stout tapered posts carrying the roof's edge, low brick walls
    K.box(-hw + 1, 0, zw, hw - 1, fl - 1, zf, S.CONC, 0, 'n');
    for (const x of [-hw + 4, -12, 12, hw - 4]) {
      K.box(x - 3, fl - 1, zf - 6.6, x + 3, fl + 10, zf - 0.6, 'wall', 0, 'b');
      K.loft(K.rect(2.2, 2.2, x, zf - 3.6), fl + 10, K.rect(1.5, 1.5, x, zf - 3.6), yz(zf - 3.6) - 1, 'trim');
    }
    K.box(-hw + 1, yz(zf - 1) - 3, zf - 6, hw - 1, yz(zf - 1) - 0.8, zf - 1.2, 'trim');
    for (const [x0, x1] of [[-hw + 7, -15], [15, hw - 7]]) K.box(x0, fl - 1, zf - 5.6, x1, fl + 7, zf - 1.6, 'wall', 0, 'b');
    const f = S.fr(zw);
    S.door(K, f, 0, fl, 9, 21, { head: 'none', col: '#3a4a3a', transom: 0 });
    for (const x of [-24, -12, 14, 26]) S.win(K, f, x, fl + 6, 9, 15, { head: 'none' });
    // the shed dormer
    // (its front wall rises out of the main roof, its own roof slopes gently back to just under the ridge)
    const dz = zc + 14, dy = yz(dz) - 1.5, dt = y0 + rh - 1.5;
    S.walls(K, -18, 18, zc - 2, dz, dy, dt, 'wall', 0, 0, -1);
    S.quad(K, [-20, dt, dz + 2.5], [20, dt, dz + 2.5], [20, dt + 1, zc - 2], [-20, dt + 1, zc - 2], 'roof', [0, 1, 0]);
    S.quad(K, [-20, dt - 1.2, dz + 2.5], [20, dt - 1.2, dz + 2.5], [20, dt, dz + 2.5], [-20, dt, dz + 2.5], 'roof:0.6', [0, 0, 1]);
    S.quad(K, [-20, dt - 1.2, dz + 2.5], [20, dt - 1.2, dz + 2.5], [20, dt - 1.2, dz], [-20, dt - 1.2, dz], 'roof:0.45', [0, -1, 0]);
    for (const x of [-10, 0, 10]) S.win(K, S.fr(dz), x, dy + 2.5, 7, dt - dy - 5, { head: 'none', sill: false, rail: false });
    S.steps(K, 0, 12, zf, fl - 1, 2, 2.4, S.CONC);
    S.chimney(K, hw - 6, zc - 8, 6, 8, ey + 10, y0 + rh + 6, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 2, zw = zf - 16;
    S.lowBox(K, -hw, hw, zb, zw, 0, 27, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 24, 30, 'x');
    K.box(-hw + 1, 0, zf - 6, hw - 1, 22, zf - 1, 'wall', 0, 'b');
  },
});

// A Colonial Revival house (Pernod, Itaska, 1930s and 1940s): two storeys of brick under a side gable, the door in
// the middle under a pediment on pilasters, shuttered windows either side, a chimney at one end.
bldDesign('hl_colonial', {
  area: 'hill', w: 74, d: 78, h: 70, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 6, fl = 5, f2 = 32, ey = 57, shut = '#2f3a2f', wh = '#f4f0e6';
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, ey, 'wall', 0, FACADE.house, FACADE.house, ey + 4);
    S.gable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 18, 'x', 'roof', 'wall', 2.5);
    const f = S.fr(zf);
    // the entry: a door between pilasters under an entablature and a pediment
    S.door(K, f, 0, fl, 9, 21, { head: 'none', col: '#1f2a3a', transom: 0, frame: wh });
    for (const s of [-1, 1]) S.slab(K, f, s * 7 - 1.2, s * 7 + 1.2, fl, fl + 24, 0, 1.6, wh);
    S.slab(K, f, -8.4, 8.4, fl + 24, fl + 26, 0, 2.4, wh);
    K.pediment(0, zf + 2.6, 9.4, fl + 26, 6, 2.6, wh);
    for (const s of [-1, 1]) for (const x of [s * 17, s * 29]) {
      S.win(K, f, x, fl + 6, 8.5, 16, { head: 'flat', lites: 2, shut, stone: S.CONC });
      S.win(K, f, x, f2 + 5, 8.5, 15, { head: 'flat', lites: 2, shut, stone: S.CONC });
    }
    S.win(K, f, 0, f2 + 5, 8.5, 15, { head: 'flat', lites: 2, stone: S.CONC });
    // a white frieze under the eaves, the front step, the end chimney
    S.slab(K, f, -hw, hw, ey - 2.5, ey, 0, 1.6, wh);
    K.box(-9, 0, zf, 9, fl - 1.5, zf + 5, S.CONC, 0, 'n');
    S.steps(K, 0, 16, zf + 5, fl - 1.5, 1, 2.6, S.CONC);
    S.chimney(K, hw - 3, (zf + zb) / 2, 6, 9, 0, ey + 25, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 6;
    S.lowBox(K, -hw, hw, zb, zf, 0, 57, 'wall', FACADE.house, null);
    S.lowGable(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 57, 18, 'x');
  },
});

// A Southampton brick four-family (1925 to 1940): two storeys under a flat roof behind a parapet with a stone cap,
// stacked sunrooms with bands of windows at each end, the two entries in the middle in one stone surround under a
// flat canopy, and panels of patterned brick.
bldDesign('hl_four_family', {
  area: 'hill', w: 100, d: 94, h: 66, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 2, fl = 6, f2 = 33, top = 58, sx = hw - 22;
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf - 6, fl - 1.5, top, 'wall', -1, FACADE.house, FACADE.house, top + 4);
    // the middle stands forward 6; the sunrooms are the outer bays, set back
    S.walls(K, -sx, sx, zf - 6, zf, fl - 1.5, top, 'wall', 0, 0, -1);
    K.wall([-hw, zf - 6], [-sx, zf - 6], fl - 1.5, top, 'wall', 0); K.wall([sx, zf - 6], [hw, zf - 6], fl - 1.5, top, 'wall', 0);
    K.wall([-sx, zf], [sx, zf], top, top + 6, 'wall', 0);
    S.parapetBack(K, -sx, sx, zf, top, top + 6, 2.5, 'wall');
    K.cap(K.rect(hw, (zf - 6 - zb) / 2, 0, (zf - 6 + zb) / 2), top - 0.5, 'roof:0.7');
    K.cap(K.rect(sx, 3, 0, zf - 3), top - 0.5, 'roof:0.7');
    const f = S.fr(zf), fs = S.fr(zf - 6);
    S.slab(K, f, -sx - 0.5, sx + 0.5, top + 6, top + 7.4, -3, 1.6, S.STONE);
    S.slab(K, fs, -hw, -sx, top, top + 1.6, -1, 1.6, S.STONE); S.slab(K, fs, sx, hw, top, top + 1.6, -1, 1.6, S.STONE);
    // the sunrooms: a band of four windows on each floor between brick piers
    for (const s of [-1, 1]) for (const y of [fl + 6, f2 + 5]) {
      const c = s * (hw + sx) / 2;
      S.slab(K, fs, c - 10, c + 10, y - 2.6, y - 1, 0, 2, S.STONE);
      for (let k = 0; k < 4; k++) S.win(K, fs, c - 7.5 + k * 5, y, 4.4, 16, { head: 'none', sill: false, rail: false });
    }
    // the entries in the middle, the windows of the main flats, the brick panels with stone diamonds
    S.pan(K, f, 0, fl - 1.5, 26, 27, S.STONE, 0, 0, 0.6);
    for (const k of [-1, 1]) S.door(K, f, k * 5.6, fl, 8.6, 20, { head: 'none', col: '#4a3020', transom: 0 });
    S.slab(K, f, -15, 15, fl + 25, fl + 27, 0, 7, 'trim');
    for (const s of [-1, 1]) {
      S.win(K, f, s * 20, fl + 6, 14, 15, { head: 'flat', lites: 3, stone: S.CONC, rail: false });
      S.win(K, f, s * 7, f2 + 5, 8, 15, { head: 'flat', stone: S.CONC, rail: false });
      S.win(K, f, s * 20, f2 + 5, 14, 15, { head: 'flat', lites: 3, stone: S.CONC, rail: false });
      S.pan(K, f, s * 20, top - 6, 14, 5, 'wall:0.8', 0, 0, 0.6);
      S.poly(K, [[s * 20 - 3, top - 3.5, zf + 1.2], [s * 20, top - 5.5, zf + 1.2], [s * 20 + 3, top - 3.5, zf + 1.2], [s * 20, top - 1.5, zf + 1.2]], S.STONE, [0, 0, 1]);
    }
    K.box(-13, 0, zf, 13, fl - 1, zf + 4, S.CONC, 0, 'n');
    S.steps(K, 0, 22, zf + 4, fl - 1, 2, 2.6, S.CONC);
    S.chimney(K, 0, -16, 7, 9, top, top + 8, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 2, sx = hw - 22;
    S.lowBox(K, -hw, hw, zb, zf - 6, 0, 58, 'wall', FACADE.house);
    K.box(-sx, 0, zf - 6, sx, 64, zf, 'wall', 0, 'b');
  },
});

// A Spanish-style two-family flat (Southampton, 1920s): two storeys of brick with a pent roof of red clay tile
// across the top of the front on brackets, round-arched windows below, two doors under a tile hood.
bldDesign('hl_spanish_flat', {
  area: 'hill', w: 64, d: 96, h: 66, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 2, fl = 6, f2 = 33, top = 58, tile = '#9a4e34';
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl - 1.5, top, 'wall', 0, FACADE.house, FACADE.house, top + 4);
    K.wall([-hw, zf], [hw, zf], top, top + 8, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 8, 2.5, 'wall', S.STONE);
    S.slopeTop(K, -hw, hw, zb, zf - 2.5, top, top + 2, top - 2, 'wall', 'roof:0.7');
    const f = S.fr(zf);
    // a pent roof of tile on the front: from x0 to x1, its lower edge at y standing out o, rising h; the tiles'
    // ridges as thin rolls down the slope
    const pent = (x0, x1, y, o, h) => {
      S.quad(K, [x0, y + h, zf + 0.5], [x1, y + h, zf + 0.5], [x1, y, zf + o], [x0, y, zf + o], tile, [0, 1, 0.5]);
      const n = Math.round((x1 - x0) / 3);
      for (let k = 1; k < n; k++) { const x = x0 + (x1 - x0) * k / n; K.strut([x, y + h + 0.4, zf + 0.6], [x, y + 0.4, zf + o], 0.4, K.shade(tile, 0.82)); }
      S.quad(K, [x0, y, zf + o], [x1, y, zf + o], [x1, y - 1.4, zf + o], [x0, y - 1.4, zf + o], K.shade(tile, 0.8), [0, 0, 1]);
      S.quad(K, [x0, y, zf + o], [x1, y, zf + o], [x1, y - 1.4, zf + 0.5], [x0, y - 1.4, zf + 0.5], K.shade(tile, 0.5), [0, -1, 0]);
      for (const x of [x0, x1]) S.tri(K, [x, y + h, zf + 0.5], [x, y, zf + o], [x, y - 1.4, zf + o], K.shade(tile, 0.8), [x - (x0 + x1) / 2, 0, 0]);
    };
    pent(-hw - 1, hw + 1, top - 1, 6, 6);
    for (let k = 0; k < 7; k++) { const x = -hw + 4 + (2 * hw - 8) * k / 6; S.slab(K, f, x - 1, x + 1, top - 5, top - 1.4, 0, 4.4, 'trim'); }
    for (const s of [-1, 1]) S.door(K, f, s * 5.4 - 15, fl, 8.6, 20, { head: 'none', col: '#4a3020', transom: 0 });
    pent(-27, -3, fl + 24, 5, 4);
    for (const x of [7, 21]) S.win(K, f, x, fl + 5, 10, 14, { head: 'arch', lites: 2, rail: false, stone: S.CONC });
    for (const x of [-21, -8, 7, 21]) S.win(K, f, x, f2 + 5, 9, 15, { head: 'flat', lites: 2, stone: S.CONC });
    K.box(-28, 0, zf, -2, fl - 1, zf + 4, S.CONC, 0, 'n');
    S.steps(K, -15, 24, zf + 4, fl - 1, 2, 2.4, S.CONC);
    S.chimney(K, hw - 4.5, -18, 6, 8, top, top + 10, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 66, 'wall', FACADE.house);
    S.quad(K, [-hw, 63, zf + 0.5], [hw, 63, zf + 0.5], [hw, 57, zf + 6], [-hw, 57, zf + 6], '#9a4e34', [0, 1, 0.5]);
  },
});

// A hipped brick cottage (the Hill and Southampton, 1910 to 1930): one storey, nearly square, under a hipped roof
// with a little hipped dormer, the front porch tucked into one corner under the main roof on a single column.
bldDesign('hl_hip_cottage', {
  area: 'hill', w: 62, d: 82, h: 50, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2, fl = 6, ey = 29, px = 6, pz = zf - 13;
    K.box(-hw, 0, zb, hw, fl - 1.5, zf + 0.6, S.CONC, 0, 'b');
    // the walls, with the front right corner cut back for the porch
    K.wall([-hw, zf], [px, zf], fl - 1.5, ey, 'wall', 0); K.wall([px, zf], [px, pz], fl - 1.5, ey, 'wall', 0);
    K.wall([px, pz], [hw, pz], fl - 1.5, ey, 'wall', 0); K.wall([hw, pz], [hw, zb], fl - 1.5, ey, 'wall', FACADE.house, ey + 12);
    K.wall([hw, zb], [-hw, zb], fl - 1.5, ey, 'wall', FACADE.house, ey + 12); K.wall([-hw, zb], [-hw, zf], fl - 1.5, ey, 'wall', FACADE.house, ey + 12);
    // (the porch ceiling)
    K.cap(K.rect((hw - px) / 2, (zf - pz) / 2, (hw + px) / 2, (zf + pz) / 2), ey - 0.4, 'trim:0.8', false);
    S.hip(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, ey, 21, 'roof', 3);
    // the corner porch: one column and a short railing
    S.col(K, hw - 3, zf - 3, 1.8, fl - 1, ey - 0.4, 'trim');
    S.railing(K, [px + 1, zf - 3], [hw - 5, zf - 3], fl - 1, 10, 'trim', 4);
    S.door(K, S.fr(pz), (px + hw) / 2 - 2, fl, 9, 21, { head: 'none', col: '#7a2a24', transom: 0 });
    S.win(K, S.rt(px), -(pz + zf) / 2, fl + 6, 8, 15, { head: 'none' });
    const f = S.fr(zf);
    S.win(K, f, -hw + 12, fl + 6, 9, 15, { head: 'flat', stone: S.CONC });
    S.win(K, f, -5, fl + 6, 9, 15, { head: 'flat', stone: S.CONC });
    S.awning(K, f, -5, fl + 25, 13, 5, '#3a5a3a', '#e8e0cc');
    // the hipped dormer
    const dz = zf - 12;
    S.walls(K, -8, 8, dz - 8, dz, ey + 2, ey + 12, 'wall', 0, 0, -1);
    S.hip(K, 0, dz - 4, 8, 4, ey + 12, 4, 'roof', 1.5);
    S.win(K, S.fr(dz), 0, ey + 4, 10, 6, { head: 'none', sill: false, rail: false, lites: 2 });
    K.box((px + hw) / 2 - 10, 0, zf, (px + hw) / 2 + 10, fl - 1, zf + 0.6, S.CONC, 0, 'n');
    S.steps(K, (px + hw) / 2, 18, zf, fl - 1, 2, 2.4, S.CONC);
    K.box(px + 0.5, 0, pz, hw - 0.5, fl - 1, zf, S.CONC, 0, 'b');
    S.chimney(K, -hw + 12, -14, 6, 8, ey + 4, ey + 25, 'wall');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 29, 'wall', FACADE.house, null);
    S.hip(K, 0, (zf + zb) / 2, hw, (zf - zb) / 2, 29, 21, 'roof', 3);
  },
});

// ---- corner buildings ----

// A corner Italian deli or tavern on the Hill (Shaw and Marconi): one storey of brick on the corner lot, shop
// windows along both streets under a red, white and green striped awning, a door on the cut-off corner, a sign band
// and a stone-capped parapet.
bldDesign('hl_deli', {
  area: 'hill', role: 'corner', w: 74, d: 90, h: 40, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 2, top = 32, c = 10, zs = zf - c - 40;
    const A = [-hw, zf], B = [hw - c, zf], C = [hw, zf - c], D = [hw, zb], E = [-hw, zb];
    K.wall(A, B, 0, top + 6, 'wall', 0); K.wall(B, C, 0, top + 6, 'wall', 0); K.wall(C, D, 0, top + 6, 'wall', 0);
    K.wall(D, E, 0, top + 6, 'wall', FACADE.house, top + 10); K.wall(E, A, 0, top + 6, 'wall', 0);
    K.cap([A, B, C, D, E], top, 'roof:0.7');
    for (const [p, q] of [[A, B], [B, C], [C, D]]) { const ff = S.face(p, q); S.slab(K, ff, 0, ff.len, top + 6, top + 7.4, -2.5, 1.4, S.STONE); }
    const f = S.fr(zf), fc = S.face(B, C), fs = S.rt(hw);
    const shop = (ff, u0, u1) => {
      const w = u1 - u0, m = (u0 + u1) / 2, n = Math.max(1, Math.round(w / 13));
      S.slab(K, ff, u0, u1, 0, 6, 0, 1.2, 'trim');
      S.pan(K, ff, m, 6, w, 18, 'trim', 0, 0, 0.6);
      S.pan(K, ff, m, 7, w - 2, 16, S.GLASS, 3, 0, 1.2);
      for (let k = 1; k < n; k++) { const u = u0 + w * k / n; S.slab(K, ff, u - 0.6, u + 0.6, 6, 24, 0, 2, 'trim'); }
      // the sign band, and the striped awning
      S.slab(K, ff, u0 - 1, u1 + 1, 25, 31, 0, 1.2, '#efe8da');
      S.awning(K, ff, m, 25, w + 2, 7, '#b02a24', '#f4f0e6');
      S.slab(K, ff, u0, u1, 22.6, 24, 5, 7.4, '#2f6a3a');
    };
    shop(f, -hw + 14, hw - c - 3);
    shop(fs, -(zf - c - 3), -(zs + 4));
    S.door(K, fc, fc.len / 2, 0.8, 10, 21, { head: 'none', col: '#2f6a3a', transom: 3 });
    S.door(K, f, -hw + 7, 0.8, 8.6, 20, { head: 'none', col: '#7a2a24', transom: 3 });
    S.slab(K, fc, 0, fc.len, 25, 31, 0, 1.2, '#efe8da');
    // the lettering on the sign bands (dark blocks reading as letters from the street)
    for (const [ff, u0, u1] of [[f, -hw + 18, hw - c - 8], [fs, -(zf - c - 8), -(zs + 10)]]) {
      const n = Math.round((u1 - u0) / 4.2);
      for (let k = 0; k < n; k++) if ((k * 7) % 5 !== 3) S.pan(K, ff, u0 + (u1 - u0) * (k + 0.5) / n, 26.6, 2.6, 2.8, '#2f6a3a', 0, 0, 1.8);
    }
    // a bench by the door, a light over it, and the rooftop unit
    { const p = fc.at(fc.len / 2, 6); K.cyl(p[0], 0, p[1], 0.9, 3, S.IRON, 6); }
    K.box(-hw + 12, 0, zf + 2, -hw + 26, 4, zf + 5, '#2f6a3a', 0, 'b');
    K.box(-12, top, -20, 8, top + 7, -6, '#a8acae', 0, 'b');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 2, c = 10;
    const pl = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(pl, 0, 38, 'wall', 0); K.cap(pl, 38, 'roof:0.7');
    S.quad(K, [-hw + 13, 25, zf + 0.4], [hw - c - 2, 25, zf + 0.4], [hw - c - 2, 21, zf + 7], [-hw + 13, 21, zf + 7], '#b02a24', [0, 1, 1]);
  },
});

// A neighbourhood storefront (Hampton, Chippewa, Kingshighway Hills, 1925 to 1940): two storeys with two shops
// below and flats above, an Art Deco front of brick piers rising above the parapet in stepped caps, bands of
// cast stone, glass block beside the stair door, and a sign band over the shops.
bldDesign('hl_storefront', {
  area: 'hill', role: 'corner', w: 90, d: 96, h: 70, weight: 1.5,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 4, f2 = 32, top = 58, cs = '#d8cdb4';
    S.walls(K, -hw, hw, zb, zf, 0, top, 'wall', 0, FACADE.house, FACADE.house, top + 4);
    K.wall([-hw, zf], [hw, zf], top, top + 5, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 5, 2.5, 'wall', cs);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), top - 0.5, 'roof:0.7');
    const f = S.fr(zf), fs = S.rt(hw);
    // two shops with the stair door between them
    for (const s of [-1, 1]) {
      const u0 = s < 0 ? -hw + 3 : 8, u1 = s < 0 ? -8 : hw - 3, m = (u0 + u1) / 2, w = u1 - u0;
      S.slab(K, f, u0, u1, 0, 5, 0, 1.2, cs);
      S.pan(K, f, m, 5, w, 20, '#2a2a2a', 0, 0, 0.6);
      S.pan(K, f, m, 6, w - 2, 18, S.GLASS, 3, 0, 1.2);
      S.slab(K, f, m - 0.6, m + 0.6, 5, 25, 0, 2, '#2a2a2a');
      S.slab(K, f, u0, u1, 25, 30, 0, 1.4, 'trim');
      S.awning(K, f, m, 25, w, 6, 'trim');
    }
    S.door(K, f, 0, 0.6, 8.6, 20, { head: 'none', col: '#2a2a2a', transom: 3 });
    for (const s of [-1, 1]) S.pan(K, f, s * 6.4, 2, 3, 22, '#c9d6d8', 0, 0, 0.6);
    // the side street: shop windows round the corner, then plain wall with windows above
    S.slab(K, fs, -(zf - 3), -(zf - 40), 0, 5, 0, 1.2, cs);
    S.pan(K, fs, -(zf - 21.5), 6, 35, 18, S.GLASS, 3, 0, 1.2);
    S.slab(K, fs, -(zf - 3), -(zf - 40), 25, 30, 0, 1.4, 'trim');
    // upstairs: paired windows between brick piers, stone bands, the piers rising past the parapet
    S.slab(K, f, -hw, hw, f2 - 1, f2 + 1.4, 0, 1.4, cs, 0, 'n');
    for (const x of [-30, -12, 12, 30]) S.win(K, f, x, f2 + 5, 11, 15, { head: 'none', lites: 2, stone: cs, rail: false });
    for (const u of [-(zf - 14), -(zf - 32), -(zf - 50)]) S.win(K, fs, u, f2 + 5, 9, 15, { head: 'none', stone: cs });
    for (const x of [-hw + 2, -21, 0, 21, hw - 2]) {
      const t = x === 0 ? top + 14 : top + 8;
      S.slab(K, f, x - 2.2, x + 2.2, f2 + 1.4, t, 0, 1.6, 'wall:1.06');
      S.slab(K, f, x - 2.8, x + 2.8, t, t + 1.6, -1, 2.2, cs);
      if (x === 0) S.slab(K, f, -1.6, 1.6, t + 1.6, t + 4, 0, 1.6, cs);
    }
    S.slab(K, f, -hw, hw, top - 4, top - 2.6, 0, 1.2, cs, 0, 'n');
    // a flat panel with a stepped top in the middle of the parapet
    K.box(-9, top + 5, zf - 2.5, 9, top + 9, zf, 'wall', 0, 'b');
    K.box(-9.5, top + 9, zf - 3, 9.5, top + 10, zf + 0.6, cs, 0, 'b');
    K.box(-12, top, -16, 6, top + 8, -2, '#a8acae', 0, 'b');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 4;
    S.lowBox(K, -hw, hw, zb, zf, 0, 63, 'wall', FACADE.house);
    K.box(-9, 63, zf - 2.5, 9, 72, zf, 'wall');
  },
});

// ---- big buildings ----

// An Art Moderne apartment building (St. Louis Hills, 1939, like 5845 Nottingham): three storeys of variegated
// brick, a half-round stair tower in the middle lit by a tall strip of glass block, windows wrapping round the
// corners, thin stone bands running across ("speed lines"), a flat canopy over the entrance.
bldDesign('hl_moderne', {
  area: 'hill', role: 'big', w: 160, d: 92, h: 82, weight: 1,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 16, zb = -hd + 2, fl = 4, fh = 25, top = fl + 3 * fh + 2, cs = '#e2d8c2', gb = '#c9d6d8';
    K.box(-hw, 0, zb, hw, fl, zf + 0.6, cs, 0, 'b');
    S.walls(K, -hw, hw, zb, zf, fl, top, 'wall', 0, FACADE.house, FACADE.house, top + 6);
    K.wall([-hw, zf], [hw, zf], top, top + 4, 'wall', 0);
    S.parapetBack(K, -hw, hw, zf, top, top + 4, 2, 'wall', cs);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), top - 0.5, 'roof:0.7');
    const f = S.fr(zf);
    S.slab(K, f, -hw - 0.6, hw + 0.6, top + 4, top + 5.2, -2.6, 1.2, cs);
    // the stair tower: half a cylinder standing out from the middle, rising above the roof
    const tr = 13;
    K.cyl(0, 0, zf, tr + 0.6, fl, cs, 16, 0, false);
    K.cyl(0, fl, zf, tr, top + 8 - fl, 'wall', 16, 0, false);
    K.cyl(0, top + 8, zf, tr + 1, 1.6, cs, 16);
    // the glass block strip up its front, with thin mullions
    S.pan(K, S.fr(zf + tr), 0, fl + 26, 6, top - fl - 28, gb, 0, 0, 0.4);
    for (let y = fl + 30; y < top - 2; y += 4) S.slab(K, S.fr(zf + tr), -3, 3, y, y + 0.5, 0, 0.8, '#aab6b8');
    // the entrance at its foot under a flat round-ended canopy
    S.door(K, S.fr(zf + tr), 0, fl, 12, 21, { head: 'none', col: '#2a2a2a', transom: 0, frame: '#9a9a9a' });
    K.box(-10, fl + 24, zf + tr - 2, 10, fl + 25.6, zf + tr + 8, cs);
    K.cyl(0, fl + 24, zf + tr + 8, 10, 1.6, cs, 12);
    K.box(-8, 0, zf + tr, 8, fl, zf + tr + 6, S.CONC, 0, 'n');
    // the speed lines: thin stone bands round the front at each floor's sill and head
    for (let k = 0; k < 3; k++) {
      const y = fl + k * fh;
      S.slab(K, f, -hw, -tr, y + 6, y + 7.2, 0, 1, cs, 0, 'n'); S.slab(K, f, tr, hw, y + 6, y + 7.2, 0, 1, cs, 0, 'n');
      S.slab(K, f, -hw, -tr, y + 21, y + 22.2, 0, 1, cs, 0, 'n'); S.slab(K, f, tr, hw, y + 21, y + 22.2, 0, 1, cs, 0, 'n');
      // windows: two wide ones each side and a corner window wrapping round each end
      for (const s of [-1, 1]) {
        for (const x of [s * 30, s * 50]) S.win(K, f, x, y + 8, 14, 12, { head: 'none', sill: false, rail: false, lites: 3, frame: '#d8d8d4' });
        S.win(K, f, s * (hw - 7), y + 8, 13, 12, { head: 'none', sill: false, rail: false, lites: 2, frame: '#d8d8d4' });
        S.win(K, s > 0 ? S.rt(hw) : S.lf(-hw), -s * (zf - 7), y + 8, 13, 12, { head: 'none', sill: false, rail: false, lites: 2, frame: '#d8d8d4' });
        S.pan(K, f, s * (tr + 6), y + 9, 3, 10, gb, 0, 0, 0.6);
      }
    }
    // a rooftop stair house
    K.box(30, top - 0.5, -24, 46, top + 12, -8, 'wall', 0, 'b');
    K.box(29, top + 12, -25, 47, top + 13.4, -7, cs, 0, 'b');
  },
  low: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 16, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 85, 'wall', FACADE.house);
    K.cyl(0, 0, zf, 13, 89, 'wall', 8);
  },
});

// ---- garages (drawn facing the alley, +z) ----

// A one-car brick garage on the alley (1925 to 1940): a little front gable over a panelled overhead door.
bldDesign('hl_garage', {
  area: 'hill', role: 'garage', w: 34, d: 52, h: 30, weight: 2,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 1, zb = -hd + 1;
    S.walls(K, -hw, hw, zb, zf, 0, 19, 'wall', 0, 0, 0);
    S.gable(K, 0, 0, hw, (zf - zb) / 2, 19, 10, 'z', 'roof', 'wall', 1.8);
    S.garageDoor(K, S.fr(zf), 0, 24, 16, 'trim');
    S.slab(K, S.fr(zf), -14, 14, 17.2, 18.6, 0, 1.4, 'wall:0.86');
    S.win(K, S.rt(hw), 0, 8, 8, 8, { head: 'none', rail: false });
  },
  low: K => { const S = STL_BS, hw = K.hw, hd = K.hd; S.lowBox(K, -hw, hw, -hd + 1, hd - 1, 0, 19, 'wall', 0, null); S.lowGable(K, 0, 0, hw, hd - 1, 19, 10, 'z'); },
});

// A two-car garage of concrete block on the alley (1940s and 1950s): flat roof, two overhead doors.
bldDesign('hl_garage_block', {
  area: 'hill', role: 'garage', w: 54, d: 48, h: 22, weight: 1,
  make: K => {
    const S = STL_BS, hw = K.hw, hd = K.hd, zf = hd - 1, zb = -hd + 1, blk = '#b4aea2';
    S.walls(K, -hw, hw, zb, zf, 0, 19, blk, 0, 0, 0);
    for (let y = 3; y < 19; y += 3) S.slab(K, S.fr(zf), -hw, hw, y, y + 0.4, 0, 0.5, '#9e988c');
    S.slopeTop(K, -hw, hw, zb, zf, 19, 21, 18.5, blk, 'roof:0.7');
    K.box(-hw - 0.5, 21, zf - 1.5, hw + 0.5, 22, zf + 0.5, '#9e988c');
    for (const s of [-1, 1]) S.garageDoor(K, S.fr(zf), s * 12.5, 21, 15, 'trim');
  },
  low: K => { const S = STL_BS, hw = K.hw, hd = K.hd; S.lowBox(K, -hw, hw, -hd + 1, hd - 1, 0, 21, '#b4aea2', 0); },
});
