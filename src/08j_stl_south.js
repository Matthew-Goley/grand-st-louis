// ---------- St. Louis landmark buildings: south and north city (modelled with the kit in 08e_stl_kit.js) ----------
STL_DEF.climatron = { name: 'Climatron', at: [0.722, 0.5826], w: 270, d: 380, H: 105, set: 0, wall: '#c4ccd0', roof: '#a8b4ba', exact: 0.0, zone: true };
STL_DEF.comptontower = { name: 'Compton Hill Water Tower', at: [0.7565, 0.5655], w: 90, d: 90, H: 268, set: 30, wall: '#cdb084', roof: '#4e4744' };
STL_DEF.grandtower = { name: 'Grand Avenue Water Tower', at: [0.805, 0.333], w: 72, d: 72, H: 231, set: 20, wall: '#f2f0ea', roof: '#e8e6e0' };
STL_DEF.bevomill = { name: 'Bevo Mill', at: [0.7055, 0.6475], w: 150, d: 110, H: 105, set: 30, wall: '#7f786e', roof: '#4a3a32', reach: 600 };
STL_DEF.brewhouse = { name: 'Anheuser-Busch Brew House', at: [0.8115, 0.5485], w: 300, d: 220, H: 150, set: 30, wall: '#9a4430', roof: '#3f3c3a' };

// Shared helpers for this file's buildings. Points are the model's own [x, y, z] (x across the front, y up, z
// toward the street); a "want" direction says which way a flat piece should face, so it is never culled from
// the side people see.
const STL_SO = {
  // raise the building's highest point (the kit does this itself for its own pieces)
  up(K, y) { if (y > K.top) K.top = y; },
  // a direction in the model's own frame, turned the way the kit turns the model
  dir(K, w) { return [K.F * w[0], w[1], K.F * w[2]]; },
  // one triangle, facing toward want
  tri(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = STL_SO.dir(K, want);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
    STL_SO.up(K, Math.max(a[1], b[1], c[1]));
  },
  // one flat four-cornered piece (corners in order round it), facing toward want
  quad(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), STL_SO.dir(K, want), K.c(col), mat || 0);
    STL_SO.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // a flat outline of any number of corners (convex), filled as a fan from its first corner
  poly(K, pts, col, want, mat) { for (let i = 1; i + 1 < pts.length; i++) STL_SO.tri(K, pts[0], pts[i], pts[i + 1], col, want, mat); },
  // a wall face running from plan point a to plan point b (left to right as seen from outside): at(u, o) is the
  // plan point u along it and o out from it, n its outward direction
  face(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, n = [-uz, ux];
    // (K.rect's corners run this way round, so its edge k from corner k to k + 1 is a face seen from outside;
    // K.ngon's run the other way, so for an n-gon take face(corner k + 1, corner k))
    return { len, n, u: [ux, uz], at: (u, o) => [a[0] + ux * u + n[0] * o, a[1] + uz * u + n[1] * o] };
  },
  // a window, door or plaque on a wall face f: centre u along it, from y up h, w wide, standing out o; with arch
  // its top is a half circle
  win(K, f, u, y, w, h, col, mat, arch, o) {
    o = o == null ? 0.6 : o; const pts = [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h]];
    if (arch) for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; pts.push([u + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2]); }
    pts.push([u - w / 2, y + h]);
    STL_SO.poly(K, pts.map(([uu, yy]) => { const p = f.at(uu, o); return [p[0], yy, p[1]]; }), col, [f.n[0], 0, f.n[1]], mat);
  },
  // a round disc on a wall face (a clock dial, a roundel), radius r round (u, y)
  disc(K, f, u, y, r, col, o, n) {
    n = n || 16; const pts = [];
    for (let k = 0; k < n; k++) { const a = k / n * TAU, p = f.at(u + Math.cos(a) * r, o); pts.push([p[0], y + Math.sin(a) * r, p[1]]); }
    STL_SO.poly(K, pts, col, [f.n[0], 0, f.n[1]], 0);
  },
  // a thin bar lying on a wall face from (u0, y0) to (u1, y1), half width r, standing out o (a timber, a clock hand)
  bar(K, f, u0, y0, u1, y1, r, col, o) {
    const du = u1 - u0, dy = y1 - y0, l = Math.hypot(du, dy) || 1, pu = -dy / l * r, py = du / l * r, oo = o == null ? 0.9 : o;
    const Q = (u, y) => { const p = f.at(u, oo); return [p[0], y, p[1]]; };
    STL_SO.quad(K, Q(u0 + pu, y0 + py), Q(u1 + pu, y1 + py), Q(u1 - pu, y1 - py), Q(u0 - pu, y0 - py), col, [f.n[0], 0, f.n[1]]);
    // (its edges, so it reads as a raised timber at a glancing angle)
    const E = (u, y) => { const p = f.at(u, 0.1); return [p[0], y, p[1]]; };
    STL_SO.quad(K, E(u0 + pu, y0 + py), E(u1 + pu, y1 + py), Q(u1 + pu, y1 + py), Q(u0 + pu, y0 + py), K.shade(col, 0.8), [f.u[0] * pu, py, f.u[1] * pu]);
    STL_SO.quad(K, E(u0 - pu, y0 - py), E(u1 - pu, y1 - py), Q(u1 - pu, y1 - py), Q(u0 - pu, y0 - py), K.shade(col, 0.8), [-f.u[0] * pu, -py, -f.u[1] * pu]);
  },
  // the walls round an outline facing inward (the inside of a parapet or a railing)
  ringIn(K, pts, y0, y1, c) {
    const s = K.area(pts) > 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if (s) K.wall(p, q, y0, y1, c, 0); else K.wall(q, p, y0, y1, c, 0); }
  },
  // a parapet's coping round a flat roof: a stone cap h tall standing out by out and in by inw over the wall
  // tops, open in the middle so the roof shows
  coping(K, pts, y, h, out, inw, c) {
    const g = K.grow(pts, out), gi = K.grow(pts, -inw), top = K.shade(c, 1.06);
    K.ring(g, y, y + h, c, 0); STL_SO.ringIn(K, gi, y - 6, y + h, c);
    K.cap(g, y, K.shade(c, 0.7), false);
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; STL_SO.quad(K, [g[i][0], y + h, g[i][1]], [g[j][0], y + h, g[j][1]], [gi[j][0], y + h, gi[j][1]], [gi[i][0], y + h, gi[i][1]], top, [0, 1, 0]); }
  },
  // a gable roof over a w by d rectangle (half sizes) round (cx, cz), eaves at y, ridge h higher, the ridge
  // running along x ('x') or along z ('z'); the triangular gable ends are walls of colour endC; ov is how far the
  // roof overhangs
  gable(K, cx, cz, w, d, y, h, along, roofC, endC, ov) {
    const S = STL_SO, ax = along === 'x';
    const M = (u, yy, v) => ax ? [cx + u, yy, cz + v] : [cx + v, yy, cz + u], MW = (u, yy, v) => ax ? [u, yy, v] : [v, yy, u];
    const W = ax ? w : d, D = ax ? d : w, e = ov == null ? 3 : ov, s = h / D, yl = y - e * s, t = 1.2, under = K.shade(roofC, 0.45);
    for (const sd of [-1, 1]) {
      // the two slopes, with a dark underside where they overhang
      S.quad(K, M(-W - e, yl, sd * (D + e)), M(W + e, yl, sd * (D + e)), M(W + e, y + h, 0), M(-W - e, y + h, 0), roofC, MW(0, 1, sd * s));
      S.quad(K, M(-W - e, yl - t, sd * (D + e)), M(W + e, yl - t, sd * (D + e)), M(W + e, y + h - t, 0), M(-W - e, y + h - t, 0), under, MW(0, -1, -sd * s));
      // the gable end walls
      S.tri(K, M(sd * W, y, -D), M(sd * W, y, D), M(sd * W, y + h, 0), endC, MW(sd, 0, 0));
      // the roof's edge along each slope's eave and up each verge
      S.quad(K, M(-W - e, yl, sd * (D + e)), M(W + e, yl, sd * (D + e)), M(W + e, yl - t, sd * (D + e)), M(-W - e, yl - t, sd * (D + e)), under, MW(0, 0, sd));
      for (const su of [-1, 1]) S.quad(K, M(su * (W + e), yl, sd * (D + e)), M(su * (W + e), y + h, 0), M(su * (W + e), y + h - t, 0), M(su * (W + e), yl - t, sd * (D + e)), K.shade(roofC, 0.7), MW(su, 0, 0));
    }
  },
  // an arch over an opening between plan points a and b: the wall above a round arch springing at yS, up to yT,
  // thick deep (a bay of an arcade). The opening below is left open
  arch(K, a, b, yS, yT, thick, col) {
    const S = STL_SO, f = S.face(a, b), r = f.len / 2, n = 8, soff = K.shade(col, 0.7);
    const A = (i, o) => { const t = Math.PI - Math.PI * i / n, p = f.at(r + Math.cos(t) * r, o); return [p[0], yS + Math.sin(t) * r, p[1]]; };
    const T = (i, o) => { const t = Math.PI - Math.PI * i / n, p = f.at(r + Math.cos(t) * r, o); return [p[0], yT, p[1]]; };
    for (let i = 0; i < n; i++) {
      S.quad(K, A(i, 0), A(i + 1, 0), T(i + 1, 0), T(i, 0), col, [f.n[0], 0, f.n[1]]);
      S.quad(K, A(i, -thick), A(i + 1, -thick), T(i + 1, -thick), T(i, -thick), col, [-f.n[0], 0, -f.n[1]]);
      // the curved underside of the arch, facing in toward its middle
      const tm = Math.PI - Math.PI * (i + 0.5) / n;
      S.quad(K, A(i, 0), A(i + 1, 0), A(i + 1, -thick), A(i, -thick), soff, [-Math.cos(tm) * f.u[0], -Math.sin(tm), -Math.cos(tm) * f.u[1]]);
    }
  },
  // a fluted or plain round outline: n flutes, radius r, the grooves dg deep (dg 0 for a plain n-gon)
  flutes(r, n, dg, cx, cz) {
    const pts = [];
    for (let k = 0; k < n; k++) for (const [f, rr] of [[0.12, r], [0.5, r - dg], [0.88, r]]) { const a = (k + f) / n * TAU; pts.push([(cx || 0) + Math.cos(a) * rr, (cz || 0) + Math.sin(a) * rr]); }
    return pts;
  },
  // a steady pseudo-random number from two numbers (for small variations that must not change between loads)
  rnd(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); },
};

// The Climatron (1960): the Missouri Botanical Garden's great greenhouse, a geodesic dome a little less than a
// half sphere, 175 ft across and 70 ft high. Its aluminium frame makes a pattern of hexagons (and a few
// pentagons), each split into six glass triangles by thinner rods. A reflecting pool lies in front of it.
STL.climatron = K => {
  const S = STL_SO, hw = K.hw, hd = K.hd;
  // the dome stands at the back of the plot, the pool in front of it
  const rb = Math.min(hw * 0.97, hd * 0.72), zc = -hd + rb + 2, y0 = 4, h = K.H - y0;
  // (the sphere the dome is cut from: its middle is below the ground, so the dome is less than a half sphere)
  const R = (rb * rb + h * h) / (2 * h), cy = y0 + h - R;
  const FRAME = [192, 196, 199], GLASSC = [150, 174, 180], CONC = [196, 190, 178];
  // a low concrete ring that the dome sits on, and a paved apron round it
  K.cap(K.ngon(rb + 16, 48, 0, zc), 0.4, [178, 172, 160]);
  K.prism(K.ngon(rb + 2.5, 48, 0, zc), 0, y0 + 0.4, CONC, 0, CONC);
  // the geodesic sphere: an icosahedron with a corner at the top, each of its 20 faces split into a grid of
  // NF by NF small triangles, every point pushed out onto the sphere
  const NF = 9, la = Math.atan(0.5), ico = [[0, 1, 0]];
  for (let k = 0; k < 5; k++) { const a = k * TAU / 5; ico.push([Math.cos(la) * Math.cos(a), Math.sin(la), Math.cos(la) * Math.sin(a)]); }
  for (let k = 0; k < 5; k++) { const a = (k + 0.5) * TAU / 5; ico.push([Math.cos(la) * Math.cos(a), -Math.sin(la), Math.cos(la) * Math.sin(a)]); }
  ico.push([0, -1, 0]);
  const faces = [];
  for (let k = 0; k < 5; k++) { const u = 1 + k, u2 = 1 + (k + 1) % 5, l = 6 + k, l2 = 6 + (k + 1) % 5; faces.push([0, u2, u], [u, u2, l], [u2, l2, l], [l, l2, 11]); }
  // a point on the sphere (unit vector) to the model's frame, pushed out by o
  const toM = (p, o) => [p[0] * (R + o), cy + p[1] * (R + o), zc + p[2] * (R + o)];
  const edges = new Map();
  const key = p => p.map(v => Math.round(v * 1e4)).join(',');
  // cut a flat outline to the part above the dome's base (y0)
  const clip = pts => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], ip = p[1] >= y0, iq = q[1] >= y0;
      if (ip) out.push(p);
      if (ip !== iq) { const t = (y0 - p[1]) / (q[1] - p[1]); out.push([p[0] + (q[0] - p[0]) * t, y0, p[2] + (q[2] - p[2]) * t]); }
    }
    return out;
  };
  for (const [ia, ib, ic] of faces) {
    const A = ico[ia], B = ico[ib], C = ico[ic];
    if (Math.max(A[1], B[1], C[1]) * R + cy < y0) continue;
    const pt = (i, j) => { const k = NF - i - j, v = [0, 1, 2].map(m => A[m] * k + B[m] * i + C[m] * j), l = Math.hypot(...v); return v.map(q => q / l); };
    // (a point is a hexagon's middle when its grid numbers i, j and k are alike counted in threes; this works
    // the same from every face, so the hexagons line up across the big triangles' edges)
    const hub = (i, j) => (((i - j) % 3) + 3) % 3 === 0;
    const addE = (i0, j0, i1, j1) => {
      const p = pt(i0, j0), q = pt(i1, j1), kk = [key(p), key(q)].sort().join('|');
      if (!edges.has(kk)) edges.set(kk, { p, q, thin: hub(i0, j0) || hub(i1, j1) });
    };
    for (let i = 0; i < NF; i++) for (let j = 0; i + j < NF; j++) {
      const tris = [[[i, j], [i + 1, j], [i, j + 1]]];
      if (i + j + 1 < NF) tris.push([[i + 1, j], [i + 1, j + 1], [i, j + 1]]);
      for (const t of tris) {
        const vs = t.map(([a, b]) => pt(a, b));
        // a glass pane, each a slightly different shade, as real panes catch the light differently
        const poly = clip(vs.map(v => toM(v, 0)));
        if (poly.length >= 3) {
          const m = [0, 1, 2].map(q => (vs[0][q] + vs[1][q] + vs[2][q]) / 3), k = 0.9 + S.rnd(m[0] * 31, m[2] * 17 + m[1]) * 0.2;
          S.poly(K, poly, GLASSC.map(c => Math.min(255, c * k)), m, 3);
        }
        addE(...t[0], ...t[1]); addE(...t[1], ...t[2]); addE(...t[2], ...t[0]);
      }
    }
  }
  // the frame: thick tubes round each hexagon, thin rods from its middle out to its corners
  for (const { p, q, thin } of edges.values()) {
    const o = thin ? 0.7 : 1.5, r = thin ? 0.45 : 1.05;
    let a = toM(p, o), b = toM(q, o); const yl = y0 + 0.6;
    if (a[1] < yl && b[1] < yl) continue;
    if (a[1] < yl || b[1] < yl) { if (a[1] < yl) [a, b] = [b, a]; const t = (a[1] - yl) / (a[1] - b[1]); b = [a[0] + (b[0] - a[0]) * t, yl, a[2] + (b[2] - a[2]) * t]; }
    K.strut(a, b, r, thin ? K.shade(FRAME, 0.92) : FRAME);
  }
  // the entrance: a low glass vestibule with a concrete roof slab where the dome meets the front path
  const ez = zc + Math.sqrt(Math.max(0, rb * rb - 16 * 16));
  K.box(-15, 0, ez - 14, 15, 15, ez + 10, [70, 92, 100], 3);
  K.box(-17, 15, ez - 14, 17, 18.5, ez + 12, CONC);
  for (const x of [-15, -5, 5, 15]) K.box(x - 0.6, 0, ez + 9.8, x + 0.6, 15, ez + 10.8, [90, 92, 94]);
  K.box(-4.5, 0, ez + 10, 4.5, 12, ez + 10.7, [40, 52, 58], 3);
  // the reflecting pool in front: a stone kerb round dark still water with lily pads
  const pz0 = zc + rb + 26, pz1 = hd - 4, px = Math.min(hw * 0.72, 110);
  if (pz1 - pz0 > 24) {
    const kerb = [205, 198, 184];
    K.box(-px - 3, 0, pz0 - 3, px + 3, 3, pz0, kerb); K.box(-px - 3, 0, pz1, px + 3, 3, pz1 + 3, kerb);
    K.box(-px - 3, 0, pz0, -px, 3, pz1, kerb); K.box(px, 0, pz0, px + 3, 3, pz1, kerb);
    K.box(-px, 0, pz0, px, 1.6, pz1, [52, 78, 84], 3, 'b');
    for (let k = 0; k < 22; k++) {
      const x = (S.rnd(k, 3.1) * 2 - 1) * (px - 8), z = pz0 + 6 + S.rnd(k, 7.7) * (pz1 - pz0 - 12), r = 2.5 + S.rnd(k, 1.3) * 3;
      K.cyl(x, 1.6, z, r, 0.35, k % 5 ? [78, 118, 58] : [96, 134, 64], 8);
      if (k % 4 === 0) K.cyl(x + r * 0.3, 1.9, z, 1.1, 0.8, [236, 190, 214], 6);
    }
    // a walk from the pool to the vestibule
    K.box(-10, 0, ez + 10, 10, 0.6, pz0 - 3, [188, 182, 170]);
  }
};

// The Compton Hill Water Tower (1898, Harvey Ellis): 179 ft of buff brick and terra cotta hiding a standpipe,
// French Romanesque. A square stone base with round-arched doors, a tall round shaft with slit windows for the
// stair inside, a corbelled balcony under an open arcade (the observation deck), and a tall cone roof.
STL.comptontower = K => {
  const S = STL_SO, s = K.hw / 45, u = K.H / 268, col = K.col, stone = [214, 196, 160], roofC = K.roof;
  const dark = [44, 38, 36], glass = [46, 52, 60];
  // the hill top: a low stone terrace with steps up at the front
  const tw = K.hw * 0.9;
  K.prism(K.rect(tw, tw), 0, 4, [170, 160, 140], 0, [150, 142, 126]);
  for (let k = 0; k < 3; k++) K.box(-12 * s, 0, tw + (2 - k) * 3, 12 * s, 1.4 + k * 1.3, tw + (3 - k) * 3, [176, 166, 146]);
  // the square base: stone below, brick above, a strong corner buttress at each corner
  const bw = 22 * s, yb = 4, yb1 = 62 * u;
  K.prism(K.rect(bw, bw), yb, yb + 10, stone, 0);
  K.ring(K.rect(bw - 0.5, bw - 0.5), yb + 10, yb1, col, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * bw - 3.5 * s, yb, sz * bw - 3.5 * s, sx * bw + 3.5 * s, yb1 - 6, sz * bw + 3.5 * s, K.shade(col, 0.95)), K.box(sx * bw - 4 * s, yb1 - 6, sz * bw - 4 * s, sx * bw + 4 * s, yb1 - 3, sz * bw + 4 * s, stone);
  // a round-arched doorway on each side in a stone surround, with a small window over it
  const sides = [[[-bw, bw], [bw, bw]], [[bw, bw], [bw, -bw]], [[bw, -bw], [-bw, -bw]], [[-bw, -bw], [-bw, bw]]];
  for (const [a, b] of sides) {
    const f = S.face(a, b), m = f.len / 2;
    S.win(K, f, m, yb, 17 * s, 18 * u, stone, 0, true, 0.6);
    S.win(K, f, m, yb, 12 * s, 17 * u, dark, 0, true, 1.0);
    S.win(K, f, m, yb1 - 22 * u, 7 * s, 8 * u, stone, 0, true, 0.6);
    S.win(K, f, m, yb1 - 21 * u, 4.6 * s, 7 * u, glass, 3, true, 1.0);
  }
  K.band(K.rect(bw, bw), yb1 - 3, 3, 2, stone);
  // from square to round: the base's top slopes in to the shaft (a weathered stone collar)
  const NS = 16, rs = 17 * s, sq = Array.from({ length: NS }, (_, k) => { const a = k / NS * TAU, c = Math.cos(a), sn = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(sn)); return [c / m * bw, sn / m * bw]; });
  const ys = yb1 + 10 * u;
  K.loft(sq, yb1, K.ngon(rs + 1, NS), ys, stone);
  // the shaft, buff brick, a touch narrower at the top, with stone bands
  const yg = 176 * u;
  K.loft(K.ngon(rs + 1, NS), ys, K.ngon(rs, NS), yg, col);
  for (const y of [ys, ys + (yg - ys) * 0.36, ys + (yg - ys) * 0.7]) K.band(K.ngon(rs + 1 - (y - ys) / (yg - ys), NS), y, 2.2, 1.2, stone);
  // slit windows for the stair, climbing round the shaft in a spiral, each in a stone frame
  for (let k = 0; k < 14; k++) {
    const side = (k * 3 + 2) % NS, y = ys + 10 + k * (yg - ys - 26) / 13, r = rs + 1 - (y - ys) / (yg - ys);
    const a = K.ngon(r, NS)[side], b = K.ngon(r, NS)[(side + 1) % NS], f = S.face(b, a);
    S.win(K, f, f.len / 2, y, 3.6 * s, 9 * u, stone, 0, true, 0.4); S.win(K, f, f.len / 2, y + 0.6, 2 * s, 8 * u, glass, 3, true, 0.8);
  }
  // the corbelled balcony: a ring of stepped corbels carrying the observation deck's floor
  const rg = rs + 6 * s;
  for (let k = 0; k < 24; k++) {
    const a = (k + 0.5) / 24 * TAU, c = Math.cos(a), sn = Math.sin(a), t = 1.6 * s;
    K.strut([c * (rs - 1), yg - 12 * u, sn * (rs - 1)], [c * (rg - 1), yg - 1, sn * (rg - 1)], t, stone);
  }
  K.band(K.ngon(rs, 24), yg - 4 * u, 4 * u, 2 * s, stone);
  K.prism(K.ngon(rg, 24), yg - 1, yg + 2, stone, 0, [196, 180, 150]);
  // the observation deck: an open arcade of round arches on short columns, a dark room inside
  const ya = yg + 2, yc = ya + 13 * u, yt = yc + 15 * u, nA = 12, ra = rg - 1.5 * s;
  K.cyl(0, ya, 0, rs - 4 * s, yt - ya, dark, 16);
  // (a low railing between the columns)
  const outer = K.ngon(ra, nA, 0, 0, Math.PI / nA);
  for (let k = 0; k < nA; k++) {
    const a = outer[k], b = outer[(k + 1) % nA];
    K.seg(a[0], a[1], b[0], b[1], 0.6, ya, ya + 5, stone);
    K.column(a[0], a[1], 1.7 * s, ya, yc, [222, 206, 172]);
    S.arch(K, b, a, yc, yt, 3 * s, col);
  }
  K.cap(K.ngon(rs - 4 * s, 16), yt - 0.5, dark, false);
  // the cornice over the arcade and the cone roof with a small window (a lucarne) facing each way
  K.band(K.ngon(ra, nA, 0, 0, Math.PI / nA), yt, 3 * u, 2.5 * s, stone);
  const yr = yt + 3 * u, rr = ra + 3 * s, hr = K.H - yr - 8 * u;
  K.cap(K.ngon(rr, 24), yr, roofC, false);
  K.cone(0, yr, 0, rr, hr, roofC, 24);
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4 + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a), r0 = rr * 0.62, y1 = yr + hr * 0.3;
    // (a little gabled window poking out of the cone)
    // (a plan point r out from the middle and side across)
    const base = (r, side) => [c * r - sn * side, sn * r + c * side];
    const fl = base(r0 + 3, -3.5 * s), fr = base(r0 + 3, 3.5 * s), bl = base(r0 - 5, -3.5 * s), br = base(r0 - 5, 3.5 * s);
    const wall = [fl, fr, br, bl];
    K.ring(wall, y1 - 2, y1 + 8 * u, stone, 0);
    const ff = S.face(fr, fl); S.win(K, ff, ff.len / 2, y1, 3.6 * s, 4.5 * u, glass, 3, true, 0.5);
    const top = y1 + 8 * u, apex = (p, q) => [(p[0] + q[0]) / 2, top + 5 * u, (p[1] + q[1]) / 2];
    S.tri(K, [fl[0], top, fl[1]], [fr[0], top, fr[1]], apex(fl, fr), stone, [c, 0, sn]);
    const A1 = apex(fl, fr), A2 = apex(bl, br);
    S.quad(K, [fl[0], top, fl[1]], [bl[0], top, bl[1]], A2, A1, roofC, [sn, 1, -c]);
    S.quad(K, [fr[0], top, fr[1]], [br[0], top, br[1]], A2, A1, roofC, [-sn, 1, c]);
  }
  // the finial: a ball on a spike
  K.cyl(0, K.H - 8 * u - 1, 0, 1.4, 4 * u, [90, 82, 74], 8);
  K.cone(0, K.H - 4 * u - 1, 0, 1.6, 5 * u, [70, 64, 58], 8);
};

// The Grand Avenue Water Tower (1871, George I. Barnett): a 154 ft freestanding Corinthian column, painted
// white, the oldest of the city's three standpipe towers. It stands on a square pedestal in the middle of a
// traffic circle: a fluted shaft, a capital of curling acanthus leaves and corner scrolls, and on top a little
// railed platform with an open iron lantern.
STL.grandtower = K => {
  const S = STL_SO, s = K.hw / 36, u = K.H / 231, white = K.col, shade = K.shade(white, 0.9), iron = [58, 62, 64];
  // the traffic island: a round kerb with grass, and a path to the door
  K.prism(K.ngon(K.hw * 0.97, 32), 0, 1.4, [196, 192, 182], 0, [96, 128, 70]);
  K.box(-4 * s, 0, 15 * s, 4 * s, 1.6, K.hw * 0.95, [190, 184, 172]);
  // the pedestal: a stepped plinth, a square block with a round-arched door, a cornice
  const pw = 16 * s, yp = 34 * u;
  K.prism(K.rect(pw + 2.5, pw + 2.5), 1.4, 5 * u, shade, 0);
  K.ring(K.rect(pw, pw), 5 * u, yp - 4 * u, white, 0);
  K.band(K.rect(pw, pw), yp - 4 * u, 4 * u, 1.8, white);
  K.cap(K.rect(pw, pw), yp - 4 * u + 0.1, white);
  const sides = [[[-pw, pw], [pw, pw]], [[pw, pw], [pw, -pw]], [[pw, -pw], [-pw, -pw]], [[-pw, -pw], [-pw, pw]]];
  sides.forEach(([a, b], k) => {
    const f = S.face(a, b);
    // (a panel on each face; the door in front)
    S.win(K, f, f.len / 2, 8 * u, 15 * s, 13 * u, shade, 0, true, 0.4);
    if (k === 0) S.win(K, f, f.len / 2, 5 * u, 8 * s, 13 * u, [60, 52, 46], 0, true, 0.8);
    else S.win(K, f, f.len / 2, 14 * u, 4 * s, 6 * u, [58, 64, 70], 3, true, 0.8);
  });
  // the column's base: two round mouldings
  const yb = yp;
  K.cyl(0, yb, 0, 13.5 * s, 2.5 * u, white, 24);
  K.cyl(0, yb + 2.5 * u, 0, 12.6 * s, 2 * u, shade, 24);
  // the fluted shaft, swelling slightly and narrowing to the top
  const r0 = 11.5 * s, r1 = 10 * s, y0 = yb + 4.5 * u, y1 = 172 * u, NF = 20, NR = 4;
  for (let k = 0; k < NR; k++) {
    const ya = y0 + (y1 - y0) * k / NR, yz = y0 + (y1 - y0) * (k + 1) / NR;
    const ra = r0 + (r1 - r0) * Math.pow(k / NR, 1.6), rz = r0 + (r1 - r0) * Math.pow((k + 1) / NR, 1.6);
    K.loft(S.flutes(ra, NF, 1.1 * s), ya, S.flutes(rz, NF, 1.1 * s), yz, white);
  }
  // slit windows lighting the stair inside, one above another up the front and the back
  for (let k = 0; k < 6; k++) for (const sd of [1, -1]) {
    const y = y0 + 22 * u + k * 21 * u, r = r0 + (r1 - r0) * (y - y0) / (y1 - y0);
    K.box(-1.2 * s, y, sd * (r - 1.5) - 1, 1.2 * s, y + 7 * u, sd * (r - 1.5) + 1, [70, 74, 80], 3);
  }
  // the necking ring at the top of the shaft
  K.cyl(0, y1, 0, r1 + 0.8, 2 * u, shade, 24);
  // the Corinthian capital: a bell that flares out, wrapped in two rows of acanthus leaves that curl out at
  // their tips, with a scroll (volute) under each corner of the square slab on top
  const yc0 = y1 + 2 * u, yc1 = yc0 + 25 * u, rcb = r1 - 0.5, rct = r1 + 3.2 * s;
  K.loft(K.ngon(rcb, 24), yc0, K.ngon(rct, 24), yc1, K.shade(white, 0.84));
  const leaf = (a, yA, hgt, wid, curl) => {
    const c = Math.cos(a), sn = Math.sin(a), rAt = y => rcb + (rct - rcb) * ((y - yc0) / (yc1 - yc0));
    const pt = (rad, y, side) => [c * rad - sn * side, y, sn * rad + c * side];
    // (a solid wedge: its foot hugs the bell, its face leans out to the top, where the tip folds over and
    // droops; the sides close it so it never looks paper thin)
    const yT = yA + hgt, r0 = rAt(yA) + 0.3, rB = rAt(yT), rT = rB + 2.6 * s, w0 = wid * 0.7, w1 = wid;
    const fL = pt(r0, yA, -w0), fR = pt(r0, yA, w0), tL = pt(rT, yT, -w1), tR = pt(rT, yT, w1), bL = pt(rB, yT, -w1 * 0.8), bR = pt(rB, yT, w1 * 0.8);
    S.quad(K, fL, fR, tR, tL, white, [c, -0.3, sn]);
    S.tri(K, fL, tL, bL, shade, [-sn, 0, c]); S.tri(K, fR, tR, bR, shade, [sn, 0, -c]);
    S.quad(K, tL, tR, bR, bL, white, [0, 1, 0]);
    // (the folded tip, hanging out and down, light on top and shaded under)
    const dL = pt(rT + curl, yT - hgt * 0.3, -wid * 0.45), dR = pt(rT + curl, yT - hgt * 0.3, wid * 0.45);
    S.quad(K, tL, tR, dR, dL, white, [c, 0.8, sn]);
    S.quad(K, tL, tR, dR, dL, shade, [-c, -0.8, -sn]);
    // (its middle rib)
    K.strut(pt(r0 + 0.4, yA + 0.5, 0), pt(rT + 0.3, yT - 0.5, 0), 0.5, shade);
  };
  for (let k = 0; k < 8; k++) leaf(k / 8 * TAU, yc0 + 1, 9 * u, 3.8 * s, 2.6 * s);
  for (let k = 0; k < 8; k++) leaf((k + 0.5) / 8 * TAU, yc0 + 8 * u, 10 * u, 3.8 * s, 2.6 * s);
  // the corner scrolls: a tall stalk up to a rolled spiral under each corner of the slab
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) / 4 * TAU, c = Math.cos(a), sn = Math.sin(a), r = rct + 3 * s;
    K.strut([c * (rcb + 2), yc0 + 16 * u, sn * (rcb + 2)], [c * r, yc1 - 2 * u, sn * r], 1.1 * s, white);
    // (the scroll itself: a roll lying across the corner, its spiral end facing out, drawn as a boss with a
    // smaller boss in its middle)
    K.strut([c * (r - 4 * s), yc1 - 3.2 * u, sn * (r - 4 * s)], [c * (r + 0.5), yc1 - 3.2 * u, sn * (r + 0.5)], 2.6 * s, white);
    const fa = [c * (r + 0.5) + sn * 3, sn * (r + 0.5) - c * 3], fb = [c * (r + 0.5) - sn * 3, sn * (r + 0.5) + c * 3], fv = S.face(fa, fb);
    const fv2 = fv.n[0] * c + fv.n[1] * sn > 0 ? fv : S.face(fb, fa);
    S.disc(K, fv2, fv2.len / 2, yc1 - 3.2 * u, 3.4 * s, white, 0.2, 12);
    S.disc(K, fv2, fv2.len / 2, yc1 - 3.2 * u, 1.8 * s, shade, 0.5, 10);
  }
  // the square slab (abacus) on top, its sides curved in, a rosette in the middle of each side
  const ya = yc1, yA1 = ya + 5 * u, aw = rct + 2.4 * s, abacus = [], CR = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < 4; k++) {
    // (each side bows inward toward the middle of the column)
    const c0 = CR[k], c1 = CR[(k + 1) % 4], mx = (c0[0] + c1[0]) / 2, mz = (c0[1] + c1[1]) / 2;
    for (let j = 0; j < 4; j++) { const t = j / 4, dip = Math.sin(t * Math.PI) * 0.16; abacus.push([(c0[0] + (c1[0] - c0[0]) * t - mx * dip) * aw, (c0[1] + (c1[1] - c0[1]) * t - mz * dip) * aw]); }
  }
  K.ring(abacus, ya, yA1, white, 0);
  K.cap(abacus, yA1, shade); K.cap(abacus, ya, shade, false);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU, c = Math.cos(a), sn = Math.sin(a), r = aw * 0.84 + 1; K.cyl(c * r, ya - 1.5 * u, sn * r, 1.8 * s, 3 * u, shade, 8); }
  // the platform on top: an iron railing round the edge
  const rp = aw * 0.78;
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; K.cyl(Math.cos(a) * rp, yA1, Math.sin(a) * rp, 0.35, 5 * u, iron, 4, 0, false); }
  K.ring(K.ngon(rp + 0.4, 24), yA1 + 5 * u, yA1 + 5.6 * u, iron, 0);
  S.ringIn(K, K.ngon(rp - 0.4, 24), yA1 + 5 * u, yA1 + 5.6 * u, iron);
  // the lantern: a short drum, a cage of iron bars under a little dome, and a tall finial
  const yl = yA1, rl = 5.5 * s;
  K.cyl(0, yl, 0, rl + 1, 4 * u, white, 16);
  const yk = yl + 4 * u, yk1 = K.H - 15 * u;
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; K.cyl(Math.cos(a) * rl, yk, Math.sin(a) * rl, 0.55, yk1 - yk, iron, 6, 0, false); }
  K.cyl(0, yk, 0, 1.6, yk1 - yk, iron, 8);
  for (const y of [yk + (yk1 - yk) * 0.5]) { K.cyl(0, y, 0, rl + 0.4, 0.8, iron, 16, 0, true); }
  K.cyl(0, yk1, 0, rl + 1, 1.6 * u, iron, 16);
  K.dome(0, yk1 + 1.6 * u, 0, rl + 0.6, 5 * u, iron, 16, rl + 0.6, 4);
  K.cyl(0, yk1 + 7 * u, 0, 0.7, 4 * u, iron, 6);
  K.cyl(0, yk1 + 9 * u, 0, 1.4, 1.4, iron, 8);
  K.cone(0, yk1 + 10.4 * u, 0, 0.9, K.H - yk1 - 10.4 * u, iron, 6);
};

// The Bevo Mill (1916 to 1917): August Busch's Dutch windmill restaurant on Gravois. Rough fieldstone below,
// white plaster and dark half-timbering above, steep tiled roofs, and at its front corner a tapering eight-
// sided windmill tower with a rounded cap and four great lattice sails.
STL.bevomill = K => {
  const S = STL_SO, hw = K.hw, hd = K.hd, u = K.H / 105, sx = hw / 75;
  const stone = K.col, stoneL = K.shade(stone, 1.12), plaster = [232, 224, 206], timber = [62, 44, 34], roofC = K.roof, glass = [50, 58, 66];
  const ye = 30 * u, yst = 14 * u, rh = 34 * u;
  // the windmill tower stands at the front left corner, the restaurant to its right and behind it
  const tx = -hw + 36 * sx, tz = hd - 22 * u, tr0 = 19 * sx, tr1 = 14 * sx;
  // the main hall: long, with its ridge along the front
  const mx0 = tx + 6, mx1 = hw - 30 * sx, mz0 = -hd + 20, mz1 = hd - 30 * u, mcx = (mx0 + mx1) / 2, mcz = (mz0 + mz1) / 2, mw = (mx1 - mx0) / 2, md = (mz1 - mz0) / 2;
  // the cross wing at the right end, its gable to the street
  const wx0 = mx1 - 6, wx1 = hw - 2, wz0 = -hd + 14, wz1 = hd - 6, wcx = (wx0 + wx1) / 2, wcz = (wz0 + wz1) / 2, ww = (wx1 - wx0) / 2, wd = (wz1 - wz0) / 2;
  // rough fieldstone: odd-sized stones a shade lighter or darker scattered over a stone wall (outline pts)
  const fieldstone = (pts, y0, y1) => {
    for (let i = 0; i < pts.length; i++) {
      const f = S.face(pts[i], pts[(i + 1) % pts.length]), n = Math.round(f.len * (y1 - y0) / 30);
      for (let k = 0; k < n; k++) {
        const r1 = S.rnd(k + i * 7.3, f.len), r2 = S.rnd(k * 1.7, i + y1), r3 = S.rnd(k * 0.37, i * 3.1 + f.len);
        const w = 3 + r3 * 4, h = 2 + r1 * 2.4, uu = 3 + r1 * (f.len - 6), yy = y0 + 0.5 + r2 * (y1 - y0 - h - 1);
        S.win(K, f, uu, yy, w, h, K.shade(stone, 0.78 + r3 * 0.4), 0, false, 0.25 + r2 * 0.1);
      }
    }
  };
  const block = (cx, cz, w, d, ridge, rhh) => {
    const out = K.rect(w, d, cx, cz);
    // stone ground floor with lighter corner stones, plaster above
    K.ring(out, 0, yst, stone, 0);
    K.ring(K.grow(out, -0.4), yst, ye, plaster, 0);
    K.band(out, yst - 1, 1.6, 0.8, timber);
    fieldstone(out, 0, yst - 1);
    for (const [x, z] of out) for (let k = 0; k < 4; k++) K.box(x - 2.6, k * 4 * u, z - 2.6, x + 2.6, k * 4 * u + 3 * u, z + 2.6, stoneL);
    S.gable(K, cx, cz, w, d, ye, rhh, ridge, roofC, plaster, 3.5);
    return out;
  };
  block(mcx, mcz, mw, md, 'x', rh);
  block(wcx, wcz, ww, wd, 'z', rh * 0.9);
  // a low stone porch block between the tower and the wing, along the front, with a lean-to roof
  const px0 = tx + tr0 - 2, px1 = wx0, pz0 = mz1 - 2, pz1 = hd - 8;
  const porch = K.rect((px1 - px0) / 2, (pz1 - pz0) / 2, (px0 + px1) / 2, (pz0 + pz1) / 2);
  K.ring(porch, 0, 14 * u, stone, 0); fieldstone([porch[0], porch[1]], 0, 13 * u);
  S.quad(K, [px0, 14 * u, pz1 + 3], [px1, 14 * u, pz1 + 3], [px1, 22 * u, pz0], [px0, 22 * u, pz0], roofC, [0, 1, 0.4]);
  S.quad(K, [px0, 13 * u, pz1 + 3], [px1, 13 * u, pz1 + 3], [px1, 21 * u, pz0], [px0, 21 * u, pz0], K.shade(roofC, 0.45), [0, -1, -0.4]);
  S.quad(K, [px0, 14 * u, pz1 + 3], [px1, 14 * u, pz1 + 3], [px1, 13 * u, pz1 + 3], [px0, 13 * u, pz1 + 3], K.shade(roofC, 0.6), [0, 0, 1]);
  // the half-timbering on the plaster: posts, rails at sill and head height, and braces at the corners; also on
  // the gable ends. A face runs from a to b along a wall
  const timbers = (a, b, y0, y1, gableH) => {
    const f = S.face(a, b), n = Math.max(2, Math.round(f.len / (9 * sx)));
    for (let k = 0; k <= n; k++) S.bar(K, f, f.len * k / n, y0, f.len * k / n, y1, 0.9, timber);
    for (const y of [y0 + 1, y0 + (y1 - y0) * 0.36, y1 - 1]) S.bar(K, f, 0, y, f.len, y, 0.9, timber);
    for (const k of [0, n - 1]) { const ua = f.len * k / n, ub = f.len * (k + 1) / n; S.bar(K, f, ua, y0 + 1, ub, y1 - 1, 0.7, timber); }
    if (gableH) {
      // (the gable: a king post, rafters along the roof line and two collar rails)
      const m = f.len / 2; S.bar(K, f, m, y1, m, y1 + gableH - 2, 0.9, timber);
      for (const t of [0.35, 0.68]) S.bar(K, f, m * t, y1 + gableH * t, f.len - m * t, y1 + gableH * t, 0.8, timber);
      for (const t of [0.2, 0.5, 0.8]) { S.bar(K, f, m - m * t, y1, m - m * t, y1 + gableH * (1 - t) - 1, 0.7, timber); S.bar(K, f, m + m * t, y1, m + m * t, y1 + gableH * (1 - t) - 1, 0.7, timber); }
    }
  };
  // which faces carry timbers: the hall's front and back (long sides) and its gable end; the wing's sides and
  // its gable to the street and to the back
  const mR = K.rect(mw, md, mcx, mcz), wR = K.rect(ww, wd, wcx, wcz);
  timbers(mR[0], mR[1], yst, ye); timbers(mR[2], mR[3], yst, ye);
  timbers(mR[3], mR[0], yst, ye, rh);
  timbers(wR[0], wR[1], yst, ye, rh * 0.9); timbers(wR[2], wR[3], yst, ye, rh * 0.9);
  timbers(wR[1], wR[2], yst, ye);
  // windows: small leaded casements upstairs, wide arched ones in the stone below
  const windows = (a, b, upper, lower, skip) => {
    const f = S.face(a, b), n = Math.max(1, Math.round(f.len / (18 * sx)));
    for (let k = 0; k < n; k++) {
      const m = f.len * (k + 0.5) / n;
      if (skip && skip(m)) continue;
      if (upper) { S.win(K, f, m, yst + 5 * u, 6 * sx, 7 * u, glass, 3, false, 0.5); S.bar(K, f, m, yst + 5 * u, m, yst + 12 * u, 0.35, timber, 0.9); }
      if (lower) { S.win(K, f, m, 3 * u, 11 * sx, 7 * u, stoneL, 0, true, 0.4); S.win(K, f, m, 3.5 * u, 8.5 * sx, 6.5 * u, glass, 3, true, 0.8); }
    }
  };
  windows(mR[0], mR[1], true, false); windows(mR[2], mR[3], true, true);
  windows(wR[0], wR[1], true, true); windows(wR[1], wR[2], true, true); windows(wR[3], wR[0], true, false, m => wz0 + m < mz1 + 6);
  windows(mR[3], mR[0], true, true);
  // the porch front: arched openings and the main door
  { const f = S.face([px0, pz1], [px1, pz1]), n = Math.max(2, Math.round(f.len / (16 * sx)));
    for (let k = 0; k < n; k++) { const m = f.len * (k + 0.5) / n; S.win(K, f, m, 0, 10 * sx, 6 * u, stoneL, 0, true, 0.4); S.win(K, f, m, 0, 7.5 * sx, 5.6 * u, k === 0 ? [74, 48, 34] : glass, k === 0 ? 0 : 3, true, 0.8); } }
  // a dormer on each long slope of the hall and a stone chimney
  for (const sd of [-1, 1]) {
    const dz = mcz + sd * md * 0.5, yd = ye + rh * 0.5 - 2, fx = mcx + mw * 0.25;
    K.ring(K.rect(6 * sx, md * 0.25, fx, dz), yd - rh * 0.25, yd + 8 * u, plaster, 0);
    S.gable(K, fx, dz, 6 * sx, md * 0.25, yd + 8 * u, 6 * u, 'z', roofC, plaster, 1.5);
    const f = S.face(sd > 0 ? [fx - 6 * sx, dz + md * 0.25] : [fx + 6 * sx, dz - md * 0.25], sd > 0 ? [fx + 6 * sx, dz + md * 0.25] : [fx - 6 * sx, dz - md * 0.25]);
    S.win(K, f, f.len / 2, yd, 6 * sx, 6 * u, glass, 3, false, 0.5);
  }
  K.prism(K.rect(4 * sx, 4 * sx, mcx - mw * 0.35, mcz - md * 0.3), ye, ye + rh + 10 * u, stone, 0);
  K.box(mcx - mw * 0.35 - 5 * sx, ye + rh + 10 * u, mcz - md * 0.3 - 5 * sx, mcx - mw * 0.35 + 5 * sx, ye + rh + 12 * u, mcz - md * 0.3 + 5 * sx, stoneL);
  // the windmill tower: eight-sided and tapering, fieldstone up past the roofs, then dark wooden shingles,
  // with a stage (a balcony on brackets) where the stone ends
  const N8 = 8, rot = Math.PI / 8, yts = 50 * u, ytt = 80 * u;
  const oct = (r) => K.ngon(r, N8, tx, tz, rot);
  const rMid = tr0 + (tr1 - tr0) * (yts / ytt);
  K.loft(oct(tr0), 0, oct(rMid), yts, stone);
  K.loft(oct(rMid - 0.5), yts, oct(tr1), ytt, [84, 70, 58]);
  K.cap(oct(tr1), ytt, [84, 70, 58]);
  // (lighter stones at the tower's corners)
  const o0 = oct(tr0), o1 = oct(rMid);
  for (let k = 0; k < N8; k++) for (let j = 0; j < 7; j++) { const t = (j + 0.5) / 7, x = o0[k][0] + (o1[k][0] - o0[k][0]) * t, z = o0[k][1] + (o1[k][1] - o0[k][1]) * t; if (j % 2 === 0) K.box(x - 1.8, yts * t - 2 * u, z - 1.8, x + 1.8, yts * t + 1.5 * u, z + 1.8, stoneL); }
  // the stage: a ring of boards on brackets with a railing
  const rs = rMid + 6 * sx, so = oct(rs);
  K.prism(so, yts - 1.5, yts + 0.5, timber, 0, [110, 84, 62]);
  K.cap(so, yts - 1.5, K.shade(timber, 0.6), false);
  for (const [x, z] of so) { K.strut([tx + (x - tx) * 0.72, yts - 8 * u, tz + (z - tz) * 0.72], [x, yts - 1.5, z], 0.6, timber); K.cyl(x, yts, z, 0.6, 5 * u, timber, 4); }
  K.ring(so, yts + 4 * u, yts + 5 * u, timber, 0); S.ringIn(K, so, yts + 4 * u, yts + 5 * u, timber);
  // windows and a door up the tower, on the faces toward the street
  for (let k = 0; k < N8; k++) {
    const a = o0[(k + 1) % N8], b = o0[k], m = [(a[0] + b[0]) / 2 - tx, (a[1] + b[1]) / 2 - tz];
    if (m[1] < -2) continue;
    const f = S.face(a, b);
    if (k === 2) S.win(K, f, f.len / 2, 0, 7 * sx, 9 * u, [74, 48, 34], 0, true, 0.8);
    else S.win(K, f, f.len / 2, 10 * u, 4 * sx, 5 * u, glass, 3, true, 1.2);
    const p = oct(rMid - 0.5), g = oct(tr1), y = (yts + ytt) / 2, t = (y - yts) / (ytt - yts);
    const A = [p[(k + 1) % N8][0] + (g[(k + 1) % N8][0] - p[(k + 1) % N8][0]) * t, p[(k + 1) % N8][1] + (g[(k + 1) % N8][1] - p[(k + 1) % N8][1]) * t];
    const B = [p[k][0] + (g[k][0] - p[k][0]) * t, p[k][1] + (g[k][1] - p[k][1]) * t];
    const f2 = S.face(A, B); S.win(K, f2, f2.len / 2, y - 3 * u, 3.5 * sx, 5 * u, glass, 3, false, 1.2);
  }
  // the cap: a rounded wooden bonnet, a little longer front to back, on a curb
  const yc = ytt, capR = tr1 + 2.5 * sx;
  K.cyl(tx, yc, tz, capR, 2.5 * u, timber, 16);
  K.dome(tx, yc + 2.5 * u, tz + 1, capR, 13 * u, roofC, 16, capR * 1.15, 6);
  K.cyl(tx, yc + 15 * u, tz + 1, 1, 4 * u, timber, 6);
  // the windshaft poking out of the cap toward the street, tilted up a little, with the hub on its end
  const hubY = yc + 6 * u, hubZ = tz + capR * 1.15 + 5 * u;
  K.strut([tx, hubY - 1, tz], [tx, hubY, hubZ], 1.8 * sx, timber);
  const hub = [tx, hubY, hubZ];
  // the four sails, set as an X: each a long stock (the arm) with a lattice frame on one side, its bars across
  const L = 44 * u, sw = L * 0.2, sailC = [206, 194, 172], stockC = [86, 62, 46];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
    const at = (r, w) => [hub[0] + dx * r + px * w, hub[1] + dy * r + py * w, hub[2] + 1.2];
    K.strut([hub[0], hub[1], hub[2] + 1.2], at(L, 0), 1.1 * sx, stockC);
    const r0 = L * 0.18, nb = 16;
    // (the lattice: an outer rail, an inner rail along the stock, and bars across it)
    K.strut(at(r0, sw), at(L, sw), 0.5, sailC);
    K.strut(at(r0, sw * 0.08), at(L, sw * 0.08), 0.4, sailC);
    for (let j = 0; j <= nb; j++) { const r = r0 + (L - r0) * j / nb; K.strut(at(r, -1), at(r, sw), 0.35, sailC); }
    for (const t of [0.36, 0.68]) K.strut(at(r0, sw * t), at(L, sw * t), 0.25, sailC);
    // (a narrow board along the stock's other side, the leading edge)
    K.strut(at(r0, -sw * 0.18), at(L, -sw * 0.18), 0.3, sailC);
  }
  K.cyl(hub[0], hub[1] - 2.4, hub[2] + 1.2, 2.4 * sx, 4.8, timber, 8);
  // the lamps and the sign board over the door
  const f = S.face([px0, pz1], [px1, pz1]);
  S.win(K, f, f.len * 0.55, 11.3 * u, 30 * sx, 2.3 * u, [40, 30, 24], 0, false, 1.0);
};

// The Anheuser-Busch Brew House (1892, E. Jungenfeld and Co.): a towering Romanesque brewhouse of red brick
// with stone trim. Tall round-arched windows sit between brick piers, stone string courses mark the floors,
// an arcaded corbel table runs under the parapet, and at the street corner rises the square clock tower with
// a steep pointed roof, corner pinnacles and a gable over each clock face.
STL.brewhouse = K => {
  const S = STL_SO, hw = K.hw, hd = K.hd, H = K.H, u = H / 150, sx = hw / 150;
  const brick = K.col, brickD = K.shade(brick, 0.86), stone = [212, 196, 168], glass = [40, 48, 56], roofC = K.roof;
  // the corner tower's plan: square, at the front right, standing a little proud of both walls
  const tw = 27 * sx, tcx = hw - tw + 2, tcz = hd - tw + 2, tH = 1.34 * H;
  // the main block, and a lower stretch at the back
  const zb = -hd * 0.25, Hb = H * 0.84;
  const front = K.rect(hw, (hd - zb) / 2, 0, (hd + zb) / 2), back = K.rect(hw - 6 * sx, (zb + hd) / 2, 0, (zb - hd) / 2);
  const dress = (out, top, faceSkip) => {
    // a stone base, the brick walls, the stone string courses, the corbel table and parapet
    K.ring(out, 0, 12 * u, stone, 0);
    K.ring(K.grow(out, -0.5), 12 * u, top, brick, 0);
    K.cap(K.grow(out, -1), top - 5 * u, roofC);
    const yA = 12 * u, yB = 42 * u, yC = top * 0.66, yD = top * 0.86;
    for (const y of [yA, yB, yC]) K.band(out, y - 1.5, 3, 1.4, stone);
    K.band(out, yD + 6 * u, 2.4 * u, 2.2, stone);
    S.coping(K, out, top, 2 * u, 1.6, 2.5, stone);
    for (let i = 0; i < out.length; i++) {
      if (faceSkip && faceSkip(i)) continue;
      const a = out[i], b = out[(i + 1) % out.length];
      const f = S.face(a, b), n = Math.max(2, Math.round(f.len / (27 * sx)));
      const bay = f.len / n, hole = u0 => i === 0 && u0 > f.len - 2 * tw - 4 && top === H, hole2 = u0 => i === 1 && u0 < 2 * tw + 4 && top === H;
      for (let k = 0; k <= n; k++) {
        // the brick piers between the bays, stepping out
        const uu = bay * k, w = 3.2 * sx;
        if (hole(uu) || hole2(uu)) continue;
        const q0 = f.at(uu - w, 0), q1 = f.at(uu + w, 0), q2 = f.at(uu + w, 2.2), q3 = f.at(uu - w, 2.2);
        K.ring([q0, q1, q2, q3], yA, yD + 6 * u, brickD, 0);
      }
      for (let k = 0; k < n; k++) {
        const m = bay * (k + 0.5);
        if (hole(m) || hole2(m)) continue;
        // ground floor: a pair of segment-arched windows in stone surrounds
        for (const d of [-0.22, 0.22]) { S.win(K, f, m + d * bay, yA + 6 * u, 8 * sx, 13 * u, stone, 0, true, 0.4); S.win(K, f, m + d * bay, yA + 7 * u, 6 * sx, 12 * u, glass, 3, true, 0.8); }
        // the tall middle tier: one big round-arched window, two storeys high, with a stone mullion and transom
        const wh = yC - yB - 18 * u, ww = bay * 0.5;
        S.win(K, f, m, yB + 4 * u, ww + 3, wh, stone, 0, true, 0.4);
        S.win(K, f, m, yB + 5 * u, ww, wh - 1, glass, 3, true, 0.8);
        S.bar(K, f, m, yB + 5 * u, m, yB + 5 * u + wh - 1 + ww * 0.5, 0.7, stone, 1.0);
        S.bar(K, f, m - ww / 2, yB + 5 * u + wh * 0.5, m + ww / 2, yB + 5 * u + wh * 0.5, 0.7, stone, 1.0);
        // the upper tier: three small round-arched windows side by side
        for (const d of [-0.25, 0, 0.25]) { S.win(K, f, m + d * bay, yC + 5 * u, 5.5 * sx, (yD - yC) - 12 * u, stone, 0, true, 0.4); S.win(K, f, m + d * bay, yC + 5.6 * u, 4 * sx, (yD - yC) - 12.5 * u, glass, 3, true, 0.8); }
        // the corbel table: little round arches on corbels under the top cornice
        const nc = 4;
        for (let c = 0; c < nc; c++) {
          const uc = m - bay / 2 + 3.2 * sx + (bay - 6.4 * sx) * (c + 0.5) / nc, wc = (bay - 6.4 * sx) / nc;
          S.win(K, f, uc, yD + 1 * u, wc - 1.2, 2 * u, brickD, 0, true, 1.6);
          const cp = f.at(uc + wc / 2, 1); K.box(cp[0] - 0.9, yD - 1 * u, cp[1] - 0.9, cp[0] + 0.9, yD + 4 * u, cp[1] + 0.9, stone);
        }
      }
    }
  };
  dress(front, H);
  dress(back, Hb, i => i === 0);
  // the parapet's little stepped gables over the front's middle bays, and a stone panel lettered with the date
  { const f = S.face(front[0], front[1]), m = f.len * 0.42, x = -hw + m;
    K.box(x - 26 * sx, H, hd - 4, x + 26 * sx, H + 9 * u, hd + 0.5, brick);
    K.box(x - 27 * sx, H + 9 * u, hd - 5, x + 27 * sx, H + 10.5 * u, hd + 1.5, stone);
    K.box(x - 13 * sx, H + 10.5 * u, hd - 4, x + 13 * sx, H + 17 * u, hd + 0.5, brick);
    K.box(x - 14 * sx, H + 17 * u, hd - 5, x + 14 * sx, H + 18.5 * u, hd + 1.5, stone);
    S.win(K, f, m, H + 1.5 * u, 30 * sx, 6 * u, stone, 0, false, 0.8);
    S.disc(K, f, m, H + 13.7 * u, 2.6 * u, stone, 0.8, 12); }
  // a big arched entrance in the front
  { const f = S.face(front[0], front[1]), m = f.len * 0.42;
    S.win(K, f, m, 0, 26 * sx, 20 * u, stone, 0, true, 2.0);
    S.win(K, f, m, 0, 19 * sx, 18 * u, [70, 46, 32], 0, true, 2.6); }
  // on the roof: a brick stair and lift house with a hipped slate roof, and two louvred vents for the steam
  { const x = -hw * 0.45, z = -hd * 0.05, pw = 20 * sx, pd = 14 * sx, y0 = H - 5 * u, y1 = H + 16 * u;
    K.prism(K.rect(pw, pd, x, z), y0, y1, brick, 0, roofC);
    const f = S.face([x - pw, z + pd], [x + pw, z + pd]);
    for (const d of [-0.3, 0, 0.3]) S.win(K, f, f.len / 2 + d * f.len, y1 - 14 * u, 5 * sx, 7 * u, glass, 3, true, 0.6);
    K.band(K.rect(pw, pd, x, z), y1, 1.5 * u, 1.4, stone);
    K.pyramid(K.rect(pw + 1, pd + 1, x, z), y1 + 1.5 * u, 9 * u, roofC);
    for (const vx of [hw * 0.05, hw * 0.35]) {
      K.prism(K.rect(7 * sx, 7 * sx, vx, -hd * 0.1), y0, H + 9 * u, [150, 150, 146], FACADE.ind, roofC);
      K.pyramid(K.rect(8.5 * sx, 8.5 * sx, vx, -hd * 0.1), H + 9 * u, 5 * u, roofC);
    } }
  // the clock tower
  const tR = K.rect(tw, tw, tcx, tcz);
  K.ring(tR, 0, 12 * u, stone, 0);
  K.ring(K.grow(tR, -0.5), 12 * u, tH, brick, 0);
  for (const y of [12 * u, 42 * u, H * 0.66, H + 2 * u]) K.band(tR, y - 1.5, 3, 1.6, stone);
  // (stone quoins up the corners, alternately long and short)
  for (const [x, z] of tR) for (let y = 12 * u, j = 0; y < tH - 8 * u; y += 6 * u, j++) {
    const ix = x > tcx ? -1 : 1, iz = z > tcz ? -1 : 1, lx = j % 2 ? 7 : 2.4, lz = j % 2 ? 2.4 : 7;
    K.box(Math.min(x - ix * 1.2, x + ix * lx), y, Math.min(z - iz * 1.2, z + iz * lz), Math.max(x - ix * 1.2, x + ix * lx), y + 4.6 * u, Math.max(z - iz * 1.2, z + iz * lz), stone);
  }
  const yCl = H + 16 * u, yTop = tH;
  tR.forEach((a, i) => {
    const b = tR[(i + 1) % 4], f = S.face(a, b), m = f.len / 2;
    // tall narrow windows up the shaft, a pair of arched belfry openings, the clock
    for (const y of [20 * u, 52 * u, 84 * u]) { S.win(K, f, m, y, 6 * sx, 16 * u, stone, 0, true, 0.4); S.win(K, f, m, y + 0.6 * u, 4.4 * sx, 15 * u, glass, 3, true, 0.8); }
    for (const d of [-7, 7]) { S.win(K, f, m + d * sx, 112 * u, 9 * sx, 20 * u, stone, 0, true, 0.4); S.win(K, f, m + d * sx, 112.6 * u, 7 * sx, 19.4 * u, [30, 28, 28], 0, true, 0.8); }
    S.disc(K, f, m, yCl + 6 * u, 15 * sx, stone, 0.5, 24);
    S.disc(K, f, m, yCl + 6 * u, 12.5 * sx, [238, 232, 214], 1.0, 24);
    for (let h = 0; h < 12; h++) { const a2 = h / 12 * TAU, r1 = 11.5 * sx, r0 = 10 * sx; S.bar(K, f, m + Math.cos(a2) * r0, yCl + 6 * u + Math.sin(a2) * r0, m + Math.cos(a2) * r1, yCl + 6 * u + Math.sin(a2) * r1, 0.45, [40, 36, 32], 1.3); }
    S.bar(K, f, m, yCl + 6 * u, m + 5 * sx, yCl + 6 * u + 4 * sx, 0.7, [30, 28, 26], 1.5);
    S.bar(K, f, m, yCl + 6 * u, m - 1.5 * sx, yCl + 6 * u + 9 * sx, 0.55, [30, 28, 26], 1.6);
  });
  // the corbelled cornice at the top of the tower, and the steep pyramid roof flaring a little at its foot
  K.band(tR, yTop - 3 * u, 3 * u, 2.6, stone);
  const tR2 = K.rect(tw + 3, tw + 3, tcx, tcz), yR = yTop, hR = 0.52 * H;
  K.cap(tR2, yR, roofC, false);
  K.loft(tR2, yR, K.rect(tw - 1, tw - 1, tcx, tcz), yR + 6 * u, roofC);
  K.pyramid(K.rect(tw - 1, tw - 1, tcx, tcz), yR + 6 * u, hR - 6 * u, roofC);
  // a stone gable rising over each clock face, its little roof running back into the pyramid
  const gh = 22 * u, gw = 13 * sx;
  tR.forEach((a, i) => {
    const b = tR[(i + 1) % 4], f = S.face(a, b), m = f.len / 2, p0 = f.at(m - gw, 3.5), p1 = f.at(m + gw, 3.5), pt = f.at(m, 3.5);
    S.tri(K, [p0[0], yR - 2, p0[1]], [p1[0], yR - 2, p1[1]], [pt[0], yR + gh, pt[1]], stone, [f.n[0], 0, f.n[1]]);
    const q0 = f.at(m - gw, -tw * 0.9), q1 = f.at(m + gw, -tw * 0.9), qt = f.at(m, -tw * 0.9);
    S.quad(K, [p0[0], yR - 2, p0[1]], [pt[0], yR + gh, pt[1]], [qt[0], yR + gh, qt[1]], [q0[0], yR - 2, q0[1]], roofC, [f.n[0] - f.u[0], 1.2, f.n[1] - f.u[1]]);
    S.quad(K, [p1[0], yR - 2, p1[1]], [pt[0], yR + gh, pt[1]], [qt[0], yR + gh, qt[1]], [q1[0], yR - 2, q1[1]], roofC, [f.n[0] + f.u[0], 1.2, f.n[1] + f.u[1]]);
    // (a small round window in the gable)
    S.disc(K, f, m, yR + gh * 0.35, 3.2 * sx, glass, 3.9, 12);
    // the corner pinnacles: a short square post with a pointed cap
    const [cx, cz] = a, pr = 3 * sx;
    K.box(cx - pr, yTop - 3 * u, cz - pr, cx + pr, yTop + 10 * u, cz + pr, stone);
    K.pyramid(K.rect(pr + 0.6, pr + 0.6, cx, cz), yTop + 10 * u, 12 * u, roofC);
  });
  // the finial on the spire
  K.cyl(tcx, yR + hR - 2, tcz, 1.2, 10 * u, [70, 66, 60], 6);
  K.cyl(tcx, yR + hR + 4 * u, tcz, 2, 2, [180, 150, 70], 8);
};
