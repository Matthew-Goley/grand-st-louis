// ---------- the city's buildings: Wildwood and the far west, and the Metro East (designs for 08k_bld_kit.js; helper object, if any: STL_BE) ----------
// Two areas at the far edges of the region, each with its own designs (research: tools/area_styles.md, 11 and 12):
//  - Wildwood (prefix ww_): the wooded hills and farms of far west St. Louis County (Wildwood, Eureka, Pacific) and
//    all the country (the map's 'farm' style). Big new houses, farmhouses, stone and log houses, barns, a church,
//    each one far from the next on a lot of an acre or more, with a garage, shed or chicken coop beside many.
//  - Metro East (prefix me_): the Illinois side (East St. Louis, Belleville, Granite City, Fairview Heights). Brick
//    cottages, frame shotguns and workers' cottages, post-war ranches, corner taverns, and in East St. Louis many
//    empty lots and boarded-up houses.
// Every design is drawn at the origin: x across its front, y up, z toward the street (+z is the front, the back is
// -z). 2.6 units to a foot: a storey is about 26 units, a door about 20 tall and 9 wide, a person 18 tall.

// The lot rules (BLD_AREA in 08k_bld_kit.js) tuned to the research. Wildwood: lots of one to five acres, so 260 to
// 600 units (100 to 230 feet) of woods or lawn between neighbours, houses set 65 to 140 feet back on long drives,
// lots of trees in the yards, and a detached garage, shed or coop beside many houses. Metro East: old 25 to 40
// foot lots a few feet apart and post-war 60 to 70 foot ones, set 10 to 25 feet back, and many empty lots.
Object.assign(BLD_AREA.wildwood, { lot: [640, 1000], gap: [260, 600], set: [150, 320], deep: 220, yard: 14, garage: 'detached', vacant: 0.15, corner: 0 });
Object.assign(BLD_AREA.metroeast, { lot: [72, 170], gap: [12, 40], set: [24, 66], deep: 125, yard: 1.4, garage: 'detached', vacant: 0.18, corner: 0.22 });

// The modelling helpers both areas share: sloping roof slabs, gable, hip and gambrel roofs, windows with frames and
// sills, doors, porches with posts and railings, steps, chimneys, and the plain far-off models. Each takes the kit
// (K) first. A face shows from one side only, so every piece here turns its faces outward itself.
const STL_BE = {
  GLASS: '#1e2a36', FOUND: '#8c877e', CONC: '#bab6ae', STONE: '#a39682', FIELD: '#8d8272', DECK: '#8a7660', DARK: '#2a2b2d', BRICK: '#8c4130',
  // colours each design's copies are painted in (wall, trim, roof), by the kind of building
  P: {
    estate: { wall: ['#a65a3e', '#9c4a35', '#b06b4c', '#8a5a44', '#c9b79c', '#d9cbb0', '#e8dcc4', '#8a7a66', '#b8a48a'], trim: ['#f8f4ec', '#f4f0e6', '#2f3234', '#ece6d8'], roof: ['#3f4044', '#4a4a4f', '#5a5550', '#6b5a4a', '#47433f'] },
    craft: { wall: ['#6e7a6a', '#5a6670', '#8a7a66', '#b8a48a', '#7a5a44', '#c9c2b0', '#4f5b4c', '#9a8f7c'], trim: ['#f4f0e6', '#e8e0cc', '#3a3a38', '#5a4a3c'], roof: ['#3f4044', '#4a4a4f', '#5a5550', '#55493e'] },
    farmW: { wall: ['#f4f2ec', '#eeece6', '#e6e4dc', '#f2efe6', '#d8d4ca'], trim: ['#1f2124', '#2a2c2e', '#24272a'], roof: ['#2a2c2f', '#34373a', '#44484c'] },
    ihouse: { wall: ['#f2f0ea', '#ece6d8', '#e8e0cc', '#9c4a35', '#d8d0c0', '#f0ead8'], trim: ['#f8f4ec', '#f4f0e6', '#ece6d8'], roof: ['#5a5c60', '#8a9093', '#4a4744', '#7a3a30', '#6a7276'] },
    stone: { wall: ['#b8aa92', '#a89a80', '#c4b8a0', '#9c8e78', '#b4a68c'], trim: ['#f2f0ea', '#e8e4da', '#3a4a3a', '#5a3a2a'], roof: ['#4a4744', '#5a5550', '#7a3a30', '#8a9093', '#5e4a3c'] },
    log: { wall: ['#7a5a3a', '#6a4a30', '#8a6a48', '#5e4a38', '#94704a'], trim: ['#e8dcc4', '#3a2a20', '#d8cbb0'], roof: ['#5a5c60', '#3f5a46', '#6b3a2a', '#3f4044'] },
    ranch: { wall: ['#9c4a35', '#a65a3e', '#b06b4c', '#8a5a44', '#c08a6a', '#a88a6c'], trim: ['#f4f0e6', '#e8e0cc', '#5a4a3c', '#3a3a38'], roof: ['#4a4a4f', '#5a5550', '#6e6965', '#3f4044'] },
    barn: { wall: ['#8e2f25', '#7d2a22', '#9a3a2c', '#8e2f25', '#7a7672', '#6e5a48', '#f0ede4'], trim: ['#f2f0ea', '#e8e4da', '#f2f0ea', '#2a2a2a'], roof: ['#9aa0a3', '#8a9093', '#5a5c60', '#7a3a30', '#3f4044'] },
    pole: { wall: ['#c9ccc8', '#b8bdb8', '#8a9a8c', '#a8a090', '#7a2a24', '#d8d4c8', '#5a6a5c'], trim: ['#f0f0ea', '#5a5c60', '#2f3234', '#7a2a24'], roof: ['#9aa0a3', '#a8adb0', '#6a7276', '#3f5a46', '#7a2a24'] },
    stable: { wall: ['#8e2f25', '#f0ede4', '#2e2c2a', '#7a7672', '#e8e2d4', '#5a3a2a'], trim: ['#f2f0ea', '#2a2a2a', '#f2f0ea'], roof: ['#3f4044', '#5a5c60', '#2a3a30', '#7a3a30'] },
    church: { wall: ['#f4f2ec', '#f0ece2', '#ece8dc'], trim: ['#f8f8f2', '#f4f2ea'], roof: ['#4a4a4f', '#5a5c60', '#8a9093', '#3f4044'] },
    shop: { wall: ['#9c4a35', '#8c4130', '#a65a3e', '#b06b4c', '#c9a98e', '#7d3b2d'], trim: ['#e8e0cc', '#2f3a2f', '#5a2a24', '#d8cfb8'], roof: ['#2f5a46', '#6a2a24', '#2f3a5a', '#5a4a3c', '#3a4a3a'] },
    farmOld: { wall: ['#f2f0ea', '#ece6d8', '#e8e0cc', '#d8d8cc', '#c9d3d8', '#e6dcc0'], trim: ['#f8f4ec', '#2f4a36', '#7a2a24', '#f4f0e6'], roof: ['#8a9093', '#5a5c60', '#4a4744', '#9aa0a3', '#7a3a30'] },
    meBrick: { wall: ['#9b4a32', '#8c4130', '#a65a3e', '#b06b4c', '#7d3b2d', '#93503c', '#a87454'], trim: ['#e8e0cc', '#d8cfb8', '#f4f0e6', '#3a3a38', '#5a4a3c'], roof: ['#4a4a4f', '#4a4744', '#5a5550', '#3f3c3a'] },
    meFrame: { wall: ['#f0ece2', '#e8dcc4', '#c9d3d8', '#bfcbb5', '#d9cbb0', '#e6d8a8', '#c4c8cc', '#d8b8a8', '#a8b8c4'], trim: ['#f4f0e6', '#f8f8f2', '#3a4a3a', '#5a4a3c', '#2f3a4a'], roof: ['#4a4a4f', '#6e6965', '#5a5550', '#7a6f66', '#3f4044'] },
    meRanch: { wall: ['#9c4a35', '#b06b4c', '#c08a6a', '#e8dcc4', '#c9d3d8', '#bfcbb5', '#d8d0c0'], trim: ['#f4f0e6', '#e8e0cc', '#3a4a3a', '#5a4a3c'], roof: ['#4a4a4f', '#6e6965', '#5a5550', '#3f4044'] },
    meBad: { wall: ['#7d3b2d', '#6e4436', '#8a4a36', '#5e3a30', '#93503c'], trim: ['#5a5550', '#4a4744', '#6e6860'], roof: ['#3a3836', '#4a4744', '#2f2e2c'] },
    meFaded: { wall: ['#b8b4a8', '#a8aca4', '#c4bca8', '#9ca4a8', '#b4a890'], trim: ['#d8d4c8', '#8a8680', '#6e6a64'], roof: ['#5a5854', '#4a4844', '#6a6660'] },
    meChurch: { wall: ['#9b4a32', '#8c4130', '#a65a3e', '#b8a48a'], trim: ['#d8d0bc', '#c9bda6'], roof: ['#4a4a50', '#3f4044', '#5a5c60'] },
    meRow: { wall: ['#a65a3e', '#b06b4c', '#c08a6a', '#9c4a35', '#b8a48a'], trim: ['#e8e0cc', '#d8cfb8', '#5a5550'], roof: ['#4a4744', '#55504b'] },
  },
  // the middle of a list of [x, y, z] points
  mid(ps) { const m = [0, 0, 0]; for (const p of ps) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; } return [m[0] / ps.length, m[1] / ps.length, m[2] / ps.length]; },
  // a solid from 4 corners at the bottom (B) and the 4 over them (T), every face turned outward: top colour cTop,
  // the sides cSide, the underside cBot (a sloping roof slab, a sagging porch roof)
  hull(K, B, T, cTop, cSide, cBot) {
    const W = p => K.P(p[0], p[1], p[2]), c0 = W(STL_BE.mid(B.concat(T)));
    const face = (q, col) => { const Q = q.map(W), m = STL_BE.mid(Q); quadFacing(K.L, Q[0], Q[1], Q[2], Q[3], [m[0] - c0[0], m[1] - c0[1], m[2] - c0[2]], K.c(col), 0); };
    face(T, cTop); face(B, cBot || cSide);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; face([B[k], B[j], T[j], T[k]], cSide); }
    for (const p of T) if (p[1] > K.top) K.top = p[1];
  },
  // a flat polygon (its corners in order round it, all in one plane) facing the way `want` points
  poly(K, pts, col, want, mat) {
    const Q = pts.map(p => K.P(p[0], p[1], p[2])), w = K.P(want[0], want[1], want[2]), c = K.c(col);
    for (let i = 1; i + 1 < Q.length; i++) {
      const a = Q[0], b = Q[i], e = Q[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(a, b, e, c, mat || 0); else K.L.tri(a, e, b, c, mat || 0);
    }
    for (const p of pts) if (p[1] > K.top) K.top = p[1];
  },
  // a sloping slab t thick running along x from xa to xb, from height ya at za to yb at zb (a roof plane with its
  // ridge or eave along x); its edges (fascia, rake boards) in `edge`, its underside (soffit) in `under`
  slabZ(K, xa, xb, za, ya, zb, yb, t, top, edge, under) {
    STL_BE.hull(K, [[xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb]], [[xa, ya + t, za], [xb, ya + t, za], [xb, yb + t, zb], [xa, yb + t, zb]], top || 'roof', edge || 'trim', under || 'trim:0.8');
  },
  // the same running along z, sloping across x
  slabX(K, za, zb, xa, ya, xb, yb, t, top, edge, under) {
    STL_BE.hull(K, [[xa, ya, za], [xa, ya, zb], [xb, yb, zb], [xb, yb, za]], [[xa, ya + t, za], [xa, ya + t, zb], [xb, yb + t, zb], [xb, yb + t, za]], top || 'roof', edge || 'trim', under || 'trim:0.8');
  },
  // a gable roof over x0..x1 by z0..z1: eaves at ye, ridge at yr. along 'x' (default): the ridge runs across the
  // front and the gables face the sides; along 'z': the gable faces the street. ov is how far the eaves overhang
  // (ovb at the back or the left, if different), rk the rakes over the gable ends (rk0 at x0 or z0, rk1 at x1 or
  // z1). The triangles of the gable ends are filled in `wall` (e0 false or e1 false leaves one out, for an end
  // buried in a bigger roof). t is the roof's thickness, cap false leaves off the ridge cap.
  gable(K, o) {
    const S = STL_BE, ov = o.ov == null ? 5 : o.ov, ovb = o.ovb == null ? ov : o.ovb, rk = o.rk == null ? 4 : o.rk, rk0 = o.rk0 == null ? rk : o.rk0, rk1 = o.rk1 == null ? rk : o.rk1;
    const t = o.t || 2, roof = o.roof || 'roof', edge = o.edge || 'trim', under = o.under || 'trim:0.8', wall = o.wall || 'wall';
    if (o.along === 'z') {
      const xm = (o.x0 + o.x1) / 2, s = (o.yr - o.ye) / ((o.x1 - o.x0) / 2);
      S.slabX(K, o.z0 - rk0, o.z1 + rk1, xm, o.yr, o.x1 + ov, o.ye - s * ov, t, roof, edge, under);
      S.slabX(K, o.z0 - rk0, o.z1 + rk1, xm, o.yr, o.x0 - ovb, o.ye - s * ovb, t, roof, edge, under);
      if (o.e1 !== false) S.poly(K, [[o.x0, o.ye, o.z1], [o.x1, o.ye, o.z1], [xm, o.yr, o.z1]], wall, [0, 0, 1]);
      if (o.e0 !== false) S.poly(K, [[o.x0, o.ye, o.z0], [o.x1, o.ye, o.z0], [xm, o.yr, o.z0]], wall, [0, 0, -1]);
      if (o.cap !== false) K.box(xm - 1.5, o.yr + t - 0.7, o.z0 - rk0, xm + 1.5, o.yr + t + 0.9, o.z1 + rk1, K.shade(roof, 0.85));
    } else {
      const zm = (o.z0 + o.z1) / 2, s = (o.yr - o.ye) / ((o.z1 - o.z0) / 2);
      S.slabZ(K, o.x0 - rk0, o.x1 + rk1, zm, o.yr, o.z1 + ov, o.ye - s * ov, t, roof, edge, under);
      S.slabZ(K, o.x0 - rk0, o.x1 + rk1, zm, o.yr, o.z0 - ovb, o.ye - s * ovb, t, roof, edge, under);
      if (o.e1 !== false) S.poly(K, [[o.x1, o.ye, o.z0], [o.x1, o.ye, o.z1], [o.x1, o.yr, zm]], wall, [1, 0, 0]);
      if (o.e0 !== false) S.poly(K, [[o.x0, o.ye, o.z0], [o.x0, o.ye, o.z1], [o.x0, o.yr, zm]], wall, [-1, 0, 0]);
      if (o.cap !== false) K.box(o.x0 - rk0, o.yr + t - 0.7, zm - 1.5, o.x1 + rk1, o.yr + t + 0.9, zm + 1.5, K.shade(roof, 0.85));
    }
  },
  // a hip roof over x0..x1 by z0..z1 (sloping on all four sides, a pyramid when square): eaves at ye, ridge at
  // yr, overhang ov, a fascia board fh tall round the eaves (low: only the roof faces, for the far-off models)
  hip(K, o) {
    const S = STL_BE, ov = o.ov == null ? 5 : o.ov, cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2, a = (o.x1 - o.x0) / 2, b = (o.z1 - o.z0) / 2;
    const s = (o.yr - o.ye) / Math.min(a, b), yl = o.ye - s * ov, A = a + ov, B = b + ov, r = Math.abs(A - B);
    const e = [[cx - A, yl, cz + B], [cx + A, yl, cz + B], [cx + A, yl, cz - B], [cx - A, yl, cz - B]];
    const R1 = A >= B ? [cx - r, o.yr, cz] : [cx, o.yr, cz + r], R2 = A >= B ? [cx + r, o.yr, cz] : [cx, o.yr, cz - r];
    const faces = A >= B ? [[e[0], e[1], R2, R1], [e[1], e[2], R2], [e[2], e[3], R1, R2], [e[3], e[0], R1]]
      : [[e[0], e[1], R1], [e[1], e[2], R2, R1], [e[2], e[3], R2], [e[3], e[0], R1, R2]];
    for (const f of faces) S.poly(K, f, o.roof || 'roof', [0, 1, 0]);
    if (o.low) return;
    // (the underside, the soffit seen from below, and the fascia board round the eaves)
    for (const f of faces) S.poly(K, f, o.under || 'trim:0.8', [0, -1, 0]);
    K.ring(K.rect(A, B, cx, cz), yl - (o.fh || 2.5), yl, o.edge || 'trim', 0);
  },
  // a gambrel (barn) roof with its ridge along z: steep lower slopes from the eaves (ye, at the walls x0 and x1) to
  // the knees (yk, kx in from the walls), then shallow upper slopes to the ridge (yr). Ends filled in `wall`
  gambrel(K, o) {
    const S = STL_BE, ov = o.ov == null ? 3 : o.ov, rk = o.rk == null ? 3 : o.rk, t = o.t || 2, roof = o.roof || 'roof', xm = (o.x0 + o.x1) / 2;
    const s1 = (o.yk - o.ye) / o.kx, yl = o.ye - s1 * ov, za = o.z0 - rk, zb = o.z1 + rk;
    S.slabX(K, za, zb, o.x0 + o.kx, o.yk, o.x0 - ov, yl, t, roof); S.slabX(K, za, zb, o.x1 - o.kx, o.yk, o.x1 + ov, yl, t, roof);
    S.slabX(K, za, zb, xm, o.yr, o.x0 + o.kx, o.yk, t, roof); S.slabX(K, za, zb, xm, o.yr, o.x1 - o.kx, o.yk, t, roof);
    const end = z => [[o.x0, o.ye, z], [o.x1, o.ye, z], [o.x1 - o.kx, o.yk, z], [xm, o.yr, z], [o.x0 + o.kx, o.yk, z]];
    S.poly(K, end(o.z1), o.wall || 'wall', [0, 0, 1]); S.poly(K, end(o.z0), o.wall || 'wall', [0, 0, -1]);
    if (o.cap !== false) K.box(xm - 1.5, o.yr + t - 0.7, za, xm + 1.5, o.yr + t + 0.9, zb, K.shade(roof, 0.85));
  },
  // a box on a wall: face 'front', 'back', 'left' or 'right', the wall's plane at pos (z for front and back, x for
  // the sides), u across the wall as K.panel counts it, n out from the wall. Its face against the wall is left out
  fb(K, face, pos, u0, y0, n0, u1, y1, n1, c, mat) {
    const m = (u, n) => face === 'front' ? [u, pos + n] : face === 'back' ? [-u, pos - n] : face === 'right' ? [pos + n, -u] : [pos - n, u];
    const a = m(u0, n0), b = m(u1, n1);
    K.box(a[0], y0, a[1], b[0], y1, b[1], c, mat || 0, { front: 'n', back: 's', right: 'w', left: 'e' }[face]);
  },
  // a window on a wall: glass w by h from y (a round top with arch), in a frame, with a meeting rail across the
  // middle (rail false: none; mull: a bar up the middle), a sill, a head (a lintel in colour head), shutters
  // (shut: their colour). glass: a colour instead of glass (plywood over a boarded-up window)
  win(K, face, pos, u, y, w, h, o) {
    o = o || {}; const S = STL_BE, fr = o.fr == null ? 1.6 : o.fr, tc = o.trim || 'trim', sg = face === 'front' || face === 'right' ? 1 : -1;
    const top = y + h + (o.arch ? w / 2 : 0);
    S.fb(K, face, pos, u - w / 2 - fr, y - fr, 0, u + w / 2 + fr, top + fr, 1, tc);
    K.panel(face, u, y, w, h, pos + sg * 1.0, o.glass || S.GLASS, o.glass ? 0 : 3, o.arch);
    if (o.rail !== false && !o.arch && !o.glass) S.fb(K, face, pos, u - w / 2, y + h * 0.5 - 0.6, 1, u + w / 2, y + h * 0.5 + 0.6, 2.2, tc);
    if (o.mull) S.fb(K, face, pos, u - 0.6, y, 1, u + 0.6, y + h, 2.2, tc);
    if (o.sill !== false) S.fb(K, face, pos, u - w / 2 - fr - 1.2, y - fr - 1.6, 0, u + w / 2 + fr + 1.2, y - fr, 2.8, o.sillC || tc);
    if (o.head) S.fb(K, face, pos, u - w / 2 - fr - 1.4, top + fr, 0, u + w / 2 + fr + 1.4, top + fr + (o.headH || 3), 1.8, o.head);
    if (o.shut) for (const sd of [-1, 1]) S.fb(K, face, pos, u + sd * (w / 2 + fr + 0.3), y - fr, 0, u + sd * (w / 2 + fr + 0.3 + w * 0.45), top + fr, 1.3, o.shut);
  },
  // a door w by h from y in a frame: col its colour, lite a small window in it, transom a window over it
  door(K, face, pos, u, y, w, h, o) {
    o = o || {}; const S = STL_BE, tc = o.trim || 'trim', sg = face === 'front' || face === 'right' ? 1 : -1;
    S.fb(K, face, pos, u - w / 2 - 2, y, 0, u + w / 2 + 2, y + h + (o.transom ? 6.5 : 2), 1, tc);
    S.fb(K, face, pos, u - w / 2, y, 1, u + w / 2, y + h, 1.7, o.col || '#5a3a2a');
    if (o.lite) K.panel(face, u, y + h * 0.58, w * 0.6, h * 0.3, pos + sg * 1.3, S.GLASS, 3);
    if (o.transom) K.panel(face, u, y + h + 1, w, 4, pos + sg * 0.6, S.GLASS, 3);
  },
  // an overhead garage door w by h with its panel grooves (col: its colour; lites: a row of small windows)
  gdoor(K, face, pos, u, w, h, o) {
    o = o || {}; const S = STL_BE, sg = face === 'front' || face === 'right' ? 1 : -1;
    S.fb(K, face, pos, u - w / 2 - 2, 0, 0, u + w / 2 + 2, h + 2, 1, o.trim || 'trim');
    S.fb(K, face, pos, u - w / 2, 0, 1, u + w / 2, h, 1.6, o.col || 'trim:1.05');
    for (let k = 1; k < 4; k++) S.fb(K, face, pos, u - w / 2, h * k / 4 - 0.4, 1.6, u + w / 2, h * k / 4 + 0.4, 2.0, o.groove || 'trim:0.8');
    if (o.lites) K.panels(face, u - w / 2 + w / 10, u + w / 2 - w / 10, 5, h * 0.78, w / 7, h * 0.12, pos + sg * 1.2, S.GLASS, 3);
  },
  // a railing from (ax, az) to (bx, bz) on a floor at y, h tall: top and bottom rails and balusters `step` apart
  rail(K, ax, az, bx, bz, y, h, c, step) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / (step || 4.5)));
    K.seg(ax, az, bx, bz, 0.9, y + h - 1.6, y + h, c); K.seg(ax, az, bx, bz, 0.7, y + 1.2, y + 2.4, c);
    for (let k = 1; k < n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; K.box(x - 0.55, y + 2.4, z - 0.55, x + 0.55, y + h - 1.6, z + 0.55, c, 0, 'tb'); }
  },
  // steps down from a floor at y to the ground, centred on x, w wide, starting at z and coming forward
  steps(K, x, w, z, y, c) {
    const n = Math.max(1, Math.round(y / 4) - 1), r = y / (n + 1), run = Math.min(4.5, 11 / n);
    for (let i = 1; i <= n; i++) K.box(x - w / 2, 0, z, x + w / 2, y - i * r, z + i * run, c || STL_BE.CONC, 0, 'nb');
  },
  // a front porch from x0 to x1, from the wall at z0 out to z1: a floor at y, n posts up to top, a beam, a roof
  // ('shed' sloping out from the wall, rise up at the wall; 'flat'; 'none'), railings between the posts and down
  // the sides (rail), steps ([x, width] each) where there is no railing
  porch(K, o) {
    const S = STL_BE, pw = o.pw || 3.2, y = o.y, top = o.top, pc = o.post || 'trim', n = o.n || 2, steps = o.steps || [];
    K.box(o.x0, 0, o.z0, o.x1, y, o.z1, o.floor || S.CONC, 0, 'nb');
    const xs = []; for (let k = 0; k < n; k++) xs.push(o.x0 + pw / 2 + 1 + (o.x1 - o.x0 - pw - 2) * (n > 1 ? k / (n - 1) : 0.5));
    const zc = o.z1 - 1 - pw / 2;
    for (const x of xs) K.box(x - pw / 2, y, zc - pw / 2, x + pw / 2, top, zc + pw / 2, pc);
    K.box(o.x0 + 0.5, top, zc - pw / 2 - 0.5, o.x1 - 0.5, top + 3.5, zc + pw / 2 + 0.5, pc);
    if (o.rail !== false) {
      for (let k = 0; k + 1 < xs.length; k++) {
        const a = xs[k] + pw / 2, b = xs[k + 1] - pw / 2;
        let open = false; for (const [sx, sw] of steps) if (sx + sw / 2 > a && sx - sw / 2 < b) open = true;
        if (!open) S.rail(K, a, zc, b, zc, y, 12, pc);
      }
      if (o.sides !== false) for (const x of [o.x0 + 0.9, o.x1 - 0.9]) if (!o.wallL || x > o.x0 + 1) S.rail(K, x, o.z0 + 0.5, x, zc - pw / 2, y, 12, pc);
    }
    for (const [sx, sw] of steps) S.steps(K, sx, sw, o.z1, y, o.stepC || o.floor || S.CONC);
    const rise = o.rise == null ? 5 : o.rise, b0 = top + 3.5;
    if (o.roof === 'shed' || !o.roof) S.slabZ(K, o.x0 - 2, o.x1 + 2, o.z0, b0 + rise, o.z1 + 3, b0 - 3 * rise / (o.z1 - o.z0), 1.6, o.rc || 'roof', 'trim', 'trim:0.85');
    else if (o.roof === 'flat') K.box(o.x0 - 1.5, b0, o.z0, o.x1 + 1.5, b0 + 2.5, o.z1 + 1.5, 'trim');
  },
  // a chimney w by d from y0 to y1, with its cap
  chim(K, x, z, w, d, y0, y1, c) { K.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, c); K.box(x - w / 2 - 0.9, y1, z - d / 2 - 0.9, x + w / 2 + 0.9, y1 + 2.2, z + d / 2 + 0.9, K.shade(c, 0.85)); },
  // the boards up each corner of a frame house
  corners(K, x0, x1, z0, z1, y0, y1, c) { for (const x of [x0, x1]) for (const z of [z0, z1]) { const sx = x > x0 ? -1 : 1, sz = z > z0 ? -1 : 1; K.box(x - sx * 0.8, y0, z - sz * 0.8, x + sx * 2.6, y1, z + sz * 2.6, c || 'trim'); } },
  // a water table: a ledge of stone (or brick) round the foot of the walls, h tall
  water(K, pts, h, c) { const g = K.grow(pts, 1); K.ring(g, 0, h, c, 0); K.cap(g, h, K.shade(c, 1.06)); },
  // a panel on a slanting wall from a to b (each [x, z]) whose outside is out ([x, z]), from t0 to t1 along it,
  // y0 to y1 up, standing off from it by off
  slant(K, a, b, out, t0, t1, y0, y1, off, c, mat) {
    const p = t => [a[0] + (b[0] - a[0]) * t + out[0] * off, a[1] + (b[1] - a[1]) * t + out[1] * off];
    const A = p(t0), B = p(t1);
    STL_BE.poly(K, [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], c, [out[0], 0, out[1]], mat);
  },
  // ---- the plain far-off models: a box of walls with painted windows, and its roof ----
  lowBox(K, x0, x1, z0, z1, y, fac) { K.ring(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), 0, y, 'wall', fac == null ? FACADE.house : fac); },
  lowG(K, x0, x1, z0, z1, ye, yr, along, ov, noWalls) {
    const S = STL_BE; ov = ov == null ? 3 : ov;
    if (!noWalls) S.lowBox(K, x0, x1, z0, z1, ye);
    if (along === 'z') {
      const xm = (x0 + x1) / 2, yl = ye - (yr - ye) / ((x1 - x0) / 2) * ov;
      S.poly(K, [[x0 - ov, yl, z0 - ov], [x0 - ov, yl, z1 + ov], [xm, yr, z1 + ov], [xm, yr, z0 - ov]], 'roof', [-1, 1, 0]);
      S.poly(K, [[x1 + ov, yl, z0 - ov], [x1 + ov, yl, z1 + ov], [xm, yr, z1 + ov], [xm, yr, z0 - ov]], 'roof', [1, 1, 0]);
      S.poly(K, [[x0, ye, z1], [x1, ye, z1], [xm, yr, z1]], 'wall', [0, 0, 1]); S.poly(K, [[x0, ye, z0], [x1, ye, z0], [xm, yr, z0]], 'wall', [0, 0, -1]);
    } else {
      const zm = (z0 + z1) / 2, yl = ye - (yr - ye) / ((z1 - z0) / 2) * ov;
      S.poly(K, [[x0 - ov, yl, z1 + ov], [x1 + ov, yl, z1 + ov], [x1 + ov, yr, zm], [x0 - ov, yr, zm]], 'roof', [0, 1, 1]);
      S.poly(K, [[x0 - ov, yl, z0 - ov], [x1 + ov, yl, z0 - ov], [x1 + ov, yr, zm], [x0 - ov, yr, zm]], 'roof', [0, 1, -1]);
      S.poly(K, [[x1, ye, z0], [x1, ye, z1], [x1, yr, zm]], 'wall', [1, 0, 0]); S.poly(K, [[x0, ye, z0], [x0, ye, z1], [x0, yr, zm]], 'wall', [-1, 0, 0]);
    }
  },
  lowH(K, x0, x1, z0, z1, ye, yr, ov) { STL_BE.lowBox(K, x0, x1, z0, z1, ye); STL_BE.hip(K, { x0, x1, z0, z1, ye, yr, ov: ov == null ? 3 : ov, low: true }); },
  lowF(K, x0, x1, z0, z1, y, fac) { STL_BE.lowBox(K, x0, x1, z0, z1, y, fac); K.cap(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), y, 'roof:0.8'); },
};

// ======================================================================================================
// Wildwood and the far west (and all the country)
// ======================================================================================================

// A large new house on a wooded lot (1990s to 2010s): two tall storeys of brick or stone on a stone water table,
// a two-storey entry bay with an arched window over the door, a big hip roof, a side-entry three-car garage wing
// and a stone chimney up the side
bldDesign('ww_estate', { area: 'wildwood', w: 190, d: 140, h: 96, weight: 3, palette: STL_BE.P.estate,
  make: K => {
    const S = STL_BE, ST = S.STONE;
    // the main block (x -87..40, z -62..40) and the entry bay in front of it (x -30..6, z 38..57)
    const main = K.rect(63.5, 51, -23.5, -11), bay = K.rect(18, 9.5, -12, 47.5), gar = K.rect(25, 42, 65, -8);
    K.ring(main, 0, 62, 'wall', 0); S.water(K, main, 10, ST);
    K.ring(bay, 0, 62, 'wall', 0); S.water(K, bay, 10, ST);
    // the garage wing on the right (x 40..90), its doors on its far side
    K.ring(gar, 0, 30, 'wall', 0); S.water(K, gar, 6, ST);
    // roofs: a big hip over the main block, a lower hip over the garage, a steep gable over the entry bay
    S.hip(K, { x0: -87, x1: 40, z0: -62, z1: 40, ye: 62, yr: 96, ov: 6 });
    S.hip(K, { x0: 40, x1: 90, z0: -50, z1: 34, ye: 30, yr: 47, ov: 5 });
    S.gable(K, { along: 'z', x0: -30, x1: 6, z0: 8, z1: 57, ye: 62, yr: 80, ov: 3, rk: 3, e0: false });
    // the entry: a tall door between side lights under an arched window, on a stone stoop with lanterns
    S.door(K, 'front', 57, -12, 5, 12, 23, { col: '#3a2a22' });
    for (const x of [-21.5, -2.5]) S.win(K, 'front', 57, x, 6, 3, 20, { rail: false, sill: false, fr: 1 });
    S.win(K, 'front', 57, -12, 35, 14, 15, { arch: true, mull: true, head: 'trim', headH: 2 });
    K.box(-28, 0, 57, 4, 4.5, 64, ST, 0, 'n'); K.box(-25, 0, 64, 1, 2.2, 68, ST, 0, 'n');
    for (const x of [-26.5, 2.5]) K.glow(x - 0.8, 17, 57, x + 0.8, 21, 59, '#f2d8a0');
    // the windows of the main block's front, both storeys, with keystone heads
    for (const x of [-76, -52, 23]) { S.win(K, 'front', 40, x, 12, 11, 17, { mull: true, head: 'trim' }); S.win(K, 'front', 40, x, 38, 11, 16, { mull: true, head: 'trim' }); }
    // the garage wing: two windows to the street, three doors on its side
    for (const x of [54, 76]) S.win(K, 'front', 34, x, 10, 10, 13, { mull: true });
    for (const u of [36, 12, -12]) S.gdoor(K, 'right', 90, u, 20, 19, { lites: true });
    // the sides and back: windows on both floors, and the upstairs windows over the garage roof
    for (const u of [24, -44]) for (const y of [12, 38]) S.win(K, 'left', -87, u, y, 10, 15);
    for (const u of [70, 40, 10, -20]) for (const y of [12, 38]) S.win(K, 'back', -62, u, y, 10, 15);
    for (const u of [30, 2]) S.win(K, 'right', 40, u, 40, 10, 13);
    S.win(K, 'back', -50, -65, 10, 10, 12);
    // the stone chimney up the left side, through the eaves
    S.chim(K, -91, -14, 8, 15, 0, 104, ST);
  },
  low: K => { const S = STL_BE; S.lowH(K, -87, 40, -62, 40, 62, 96, 6); S.lowH(K, 40, 90, -50, 34, 30, 47, 5); S.lowG(K, -30, 6, 20, 57, 62, 80, 'z', 3); K.box(-95, 0, -22, -87, 104, -6, STL_BE.STONE); },
});

// A contemporary craftsman: stone wainscot under painted siding, a front-facing gable wing with shingles and
// battens in its gable and knee braces under its eaves, a deep porch on stone piers with tapered columns, and a
// front-load two-car garage with carriage doors
bldDesign('ww_craftsman', { area: 'wildwood', w: 160, d: 124, h: 84, weight: 2, palette: STL_BE.P.craft,
  make: K => {
    const S = STL_BE, ST = '#8a7f70';
    const main = K.rect(51, 42, -23, -12), wing = K.rect(22, 27, -52, 27), gar = K.rect(24, 40, 52, 0);
    K.ring(main, 0, 58, 'wall', 0); S.water(K, main, 16, ST);
    K.ring(wing, 0, 58, 'wall', 0); S.water(K, wing, 16, ST);
    K.ring(gar, 0, 28, 'wall', 0); S.water(K, gar, 12, ST);
    S.gable(K, { x0: -74, x1: 28, z0: -54, z1: 30, ye: 58, yr: 84, ov: 7, rk: 6 });
    S.gable(K, { along: 'z', x0: -74, x1: -30, z0: 0, z1: 54, ye: 58, yr: 73, ov: 5, rk: 5, e0: false, wall: 'wall:0.85' });
    S.gable(K, { along: 'z', x0: 28, x1: 76, z0: -40, z1: 40, ye: 28, yr: 43, ov: 4, rk: 4, wall: 'wall:0.85' });
    // battens in the wing's gable, and knee braces under its eaves
    for (let x = -70; x <= -34; x += 4.5) { const yt = 73 - Math.abs(x + 52) * (15 / 22) - 1.5; if (yt > 61) K.box(x - 0.6, 58.5, 54, x + 0.6, yt, 55.1, 'trim'); }
    for (const [x0, x1] of [[-72, -78], [-32, -26]]) K.strut([x0, 50, 55.5], [x1, 56, 55.5], 0.8, 'trim');
    // the porch: stone piers, tapered columns, a beam, a low gable
    K.box(-30, 0, 30, 26, 6, 54, ST, 0, 'nb'); S.steps(K, -2, 16, 54, 6, ST);
    for (const x of [-25, 21]) {
      K.box(x - 4, 0, 46, x + 4, 15, 54, ST); K.box(x - 5, 15, 45, x + 5, 16.5, 55, S.CONC);
      K.loft(K.rect(3, 3, x, 50), 16.5, K.rect(2.1, 2.1, x, 50), 34, 'trim', 0, 'trim');
    }
    K.box(-30, 34, 46, 26, 38, 54.5, 'trim');
    S.gable(K, { along: 'z', x0: -30, x1: 26, z0: 22, z1: 54, ye: 38, yr: 48, ov: 3, rk: 3, e0: false, wall: 'wall:0.85' });
    // front windows and door: a triple window and a pair in the wing, the door and a window behind the porch
    for (const x of [-63, -52, -41]) S.win(K, 'front', 54, x, 19, 9, 15, { sill: x === -52 });
    K.box(-69, 17.4 - 1.6, 54, -35, 17.4, 56.8, 'trim'); K.box(-69.5, 35.6, 54, -34.5, 38, 55.8, 'trim');
    for (const x of [-58, -46]) S.win(K, 'front', 54, x, 40, 9, 13);
    S.win(K, 'front', 54, -52, 62, 7, 4, { rail: false, sill: false, glass: '#4a4038' });
    S.door(K, 'front', 30, -2, 6, 10, 21, { col: '#6a4a30', lite: true });
    S.win(K, 'front', 30, 14, 18, 10, 15);
    for (const x of [-24, 20]) S.win(K, 'front', 30, x, 44, 9, 11, { sill: false });
    // the garage: two carriage doors and a vent in its gable
    for (const x of [40, 64]) S.gdoor(K, 'front', 40, x, 19, 19, { lites: true, col: 'wall:0.7', groove: 'wall:0.6' });
    S.win(K, 'front', 40, 52, 32, 6, 5, { rail: false, sill: false, glass: '#4a4038' });
    // the sides and back
    for (const u of [-12, -40]) for (const y of [19, 40]) S.win(K, 'left', -74, u, y, 9, 14);
    for (const u of [60, 35, 10, -14]) for (const y of [19, 40]) S.win(K, 'back', -54, u, y, 9, 14);
    S.win(K, 'right', 28, 22, 40, 9, 12);
    S.win(K, 'right', 76, 0, 15, 9, 9); S.door(K, 'right', 76, 25, 0, 9, 20, { col: 'trim' });
    S.chim(K, -50, -30, 10, 10, 50, 94, ST);
  },
  low: K => { const S = STL_BE; S.lowG(K, -74, 28, -54, 30, 58, 84, 'x', 6); S.lowG(K, -74, -30, 0, 54, 58, 73, 'z', 4); S.lowG(K, 28, 76, -40, 40, 28, 43, 'z', 4); K.box(-30, 0, 30, 26, 38, 54, 'trim:0.7'); },
});

// A modern farmhouse (the 2010s look): white board-and-batten walls, black windows, steep 12/12 gables with
// standing-seam metal roofs, a full-width front porch on black posts and a one-and-a-half-storey gable wing
bldDesign('ww_modern_farm', { area: 'wildwood', w: 160, d: 116, h: 94, weight: 2, palette: STL_BE.P.farmW,
  make: K => {
    const S = STL_BE;
    const main = K.rect(52.5, 36, -22.5, -14), wing = K.rect(23, 47, 53, -3);
    K.ring(main, 0, 58, 'wall', 0); K.ring(wing, 0, 34, 'wall', 0);
    S.water(K, main, 3, S.CONC); S.water(K, wing, 3, S.CONC);
    S.gable(K, { x0: -75, x1: 30, z0: -50, z1: 22, ye: 58, yr: 94, ov: 3, rk: 3, edge: 'wall', under: 'wall:0.9' });
    S.gable(K, { along: 'z', x0: 30, x1: 76, z0: -50, z1: 44, ye: 34, yr: 59.3, ov: 3, rk: 3, edge: 'wall', under: 'wall:0.9' });
    // standing seams on the metal roofs
    for (let x = -73; x <= 31; x += 8) K.strut([x, 57.6, 25], [x, 96.4, -14], 0.45, 'roof:0.8');
    for (let z = -48; z <= 45; z += 8) { K.strut([79, 33.3, z], [53, 61.9, z], 0.45, 'roof:0.8'); if (z > 24) K.strut([27, 33.3, z], [53, 61.9, z], 0.45, 'roof:0.8'); }
    // the battens
    for (let x = -72; x <= 28; x += 6) K.box(x - 0.6, 3, 22, x + 0.6, 57.5, 22.8, 'wall:0.94');
    for (let x = 33; x <= 74; x += 6) { const yt = Math.min(57.5, 59.3 - Math.abs(x - 53) * 1.1 - 1); K.box(x - 0.6, 3, 44, x + 0.6, yt, 44.8, 'wall:0.94'); }
    // the porch: black posts and a metal shed roof
    S.porch(K, { x0: -75, x1: 30, z0: 22, z1: 44, y: 4, top: 30, n: 5, pw: 4, post: '#1f2124', rail: false, rise: 6, floor: '#9a9088', steps: [[-20, 18]] });
    // front: a wood door, tall black windows below, shorter ones above the porch roof
    S.door(K, 'front', 22, -20, 4, 11, 22, { col: '#7a5a3a', lite: true });
    for (const x of [-60, -44, 2, 18]) S.win(K, 'front', 22, x, 7, 11, 19, { rail: false, mull: true, sill: false });
    for (const x of [-60, -38, -5, 18]) S.win(K, 'front', 22, x, 44, 11, 11, { rail: false, mull: true, sill: false });
    K.glow(-28, 20, 22, -26.4, 24, 24, '#f2d8a0');
    // the wing: two tall windows and one up in its gable
    for (const x of [43, 63]) S.win(K, 'front', 44, x, 5, 12, 22, { rail: false, mull: true, sill: false });
    S.win(K, 'front', 44, 53, 38, 11, 10, { rail: false, mull: true, sill: false });
    // the sides and back
    for (const u of [-30, -5]) { S.win(K, 'left', -75, u, 10, 10, 16, { rail: false, sill: false }); S.win(K, 'left', -75, u, 40, 10, 13, { rail: false, sill: false }); }
    for (const u of [30, 5]) S.win(K, 'right', 30, u, 42, 10, 12, { rail: false, sill: false });
    for (const u of [60, 30, 0]) for (const y of [10, 40]) S.win(K, 'back', -50, u, y, 10, 14, { rail: false, sill: false });
    S.win(K, 'right', 76, 20, 8, 12, 16, { rail: false, sill: false }); S.win(K, 'right', 76, -10, 8, 12, 16, { rail: false, sill: false });
    S.chim(K, -50, -20, 8, 8, 70, 98, '#2a2c2e');
  },
  low: K => { const S = STL_BE; S.lowG(K, -75, 30, -50, 22, 58, 94, 'x', 3); S.lowG(K, 30, 76, -50, 44, 34, 59, 'z', 3); K.box(-75, 0, 22, 30, 34, 44, 'roof'); },
});

// An I-house farmhouse (1850s to 1900s): two storeys, one room deep and five bays wide, a side-gabled roof with
// a chimney at each end, a full-width front porch on turned posts, shutters, and a one-and-a-half-storey kitchen
// ell at the back
bldDesign('ww_ihouse', { area: 'wildwood', w: 112, d: 104, h: 72, weight: 1.5, palette: STL_BE.P.ihouse,
  make: K => {
    const S = STL_BE, SH = '#2f3a30';
    const main = K.rect(50, 21, 0, 9), ell = K.rect(22, 18, 2, -30);
    K.ring(main, 0, 58, 'wall', 0); S.water(K, main, 6, S.STONE);
    K.ring(ell, 0, 34, 'wall', 0); S.water(K, ell, 5, S.STONE);
    S.corners(K, -50, 50, -12, 30, 6, 58); S.corners(K, -20, 24, -48, -12, 5, 34);
    S.gable(K, { x0: -50, x1: 50, z0: -12, z1: 30, ye: 58, yr: 72, ov: 3, rk: 3 });
    S.gable(K, { along: 'z', x0: -20, x1: 24, z0: -48, z1: -12, ye: 34, yr: 50, ov: 3, rk: 3, e1: false });
    // a chimney inside each gable end, up through the roof
    for (const x of [-45, 45]) S.chim(K, x, 9, 7, 9, 52, 80, S.BRICK);
    // the porch: turned posts, a railing, a shed roof, steps up to the door
    S.porch(K, { x0: -40, x1: 40, z0: 30, z1: 48, y: 7, top: 30, n: 6, pw: 2.6, rise: 4, floor: '#9a9088', steps: [[0, 16]] });
    // five bays: four windows and the door below, five windows above, all with shutters
    S.door(K, 'front', 30, 0, 7, 10, 20, { col: '#3a4a3a', transom: true });
    for (const x of [-36, -18, 18, 36]) S.win(K, 'front', 30, x, 11, 8, 16, { shut: SH });
    for (const x of [-36, -18, 0, 18, 36]) S.win(K, 'front', 30, x, 42, 8, 13, { shut: SH, sill: false });
    // the gable ends: a window each side of the chimney on both floors and one in the attic
    for (const [face, pos, sg] of [['left', -50, 1], ['right', 50, -1]]) {
      for (const z of [-4, 22]) { S.win(K, face, pos, z * sg, 12, 8, 15); S.win(K, face, pos, z * sg, 40, 8, 13); }
      S.win(K, face, pos, 9 * sg, 60, 5, 5, { rail: false, sill: false });
    }
    // the ell's windows and back door, and the back of the main house beside it
    for (const z of [-24, -40]) S.win(K, 'left', -20, z, 10, 8, 14);
    S.win(K, 'right', 24, 30, 10, 8, 14);
    S.door(K, 'back', -48, 6, 5, 9, 19, { col: '#5a4a3a', lite: true }); S.win(K, 'back', -48, -10, 10, 8, 14);
    for (const u of [36, -38]) S.win(K, 'back', -12, u, 40, 8, 13);
  },
  low: K => { const S = STL_BE; S.lowG(K, -50, 50, -12, 30, 58, 72, 'x', 3); S.lowG(K, -20, 24, -48, -12, 34, 50, 'z', 3); K.box(-40, 0, 30, 40, 34, 48, 'trim:0.85'); },
});

// A German stone farmhouse (1840s to 1870s, as along the Missouri and the Meramec): one and a half storeys of
// limestone with dressed quoins at the corners, small windows with stone lintels and board shutters, a steep
// roof with a chimney in each gable, a stone stoop, and a whitewashed frame lean-to at the back
bldDesign('ww_stone_house', { area: 'wildwood', w: 100, d: 80, h: 56, weight: 1, palette: STL_BE.P.stone,
  make: K => {
    const S = STL_BE, Q = 'wall:1.14', SH = '#4a3a2c';
    const body = K.rect(46, 27, 0, -3);
    K.ring(body, 0, 34, 'wall', 0);
    S.gable(K, { x0: -46, x1: 46, z0: -30, z1: 24, ye: 34, yr: 56, ov: 2, rk: 2, edge: 'wall:0.9', under: 'wall:0.7' });
    for (const x of [-41, 41]) S.chim(K, x, -3, 8, 8, 44, 64, 'wall:0.9');
    // quoins: dressed stones up each corner, long and short in turn
    for (const [x, z] of [[-46, 24], [46, 24], [-46, -30], [46, -30]]) {
      const sx = Math.sign(x), sz = Math.sign(z);
      for (let j = 0; j < 6; j++) { const y0 = 0.6 + j * 5.6, lx = j % 2 ? 5 : 9, lz = j % 2 ? 9 : 5; K.box(x - sx * lx, y0, z - sz * lz, x + sx * 0.8, y0 + 5, z + sz * 0.8, Q); }
    }
    // the front: a plank door with a transom on a stone stoop, four small windows with lintels and shutters
    S.door(K, 'front', 24, 0, 4, 10, 20, { col: '#5a3a28', transom: true, trim: 'wall:1.1' });
    K.box(-9, 0, 24, 9, 4, 31, 'wall:0.95', 0, 'n');
    for (const x of [-32, -16, 16, 32]) S.win(K, 'front', 24, x, 10, 8, 13, { trim: '#e8e4da', head: Q, headH: 3.5, sillC: Q, shut: SH });
    // the gable ends: two windows below and two small ones in the attic
    for (const [face, pos, sg] of [['left', -46, 1], ['right', 46, -1]]) for (const z of [-15, 9]) { S.win(K, face, pos, z * sg, 10, 8, 13, { trim: '#e8e4da', head: Q, sillC: Q }); S.win(K, face, pos, z * sg, 38, 6, 7, { trim: '#e8e4da', rail: false, sillC: Q }); }
    // the back: windows, and the frame lean-to with its door
    for (const u of [34, -32]) S.win(K, 'back', -30, u, 10, 8, 13, { trim: '#e8e4da', head: Q, sillC: Q });
    K.ring(K.rect(25, 5, -5, -35), 0, 24, '#d8d0c0', 0);
    S.slabZ(K, -32, 22, -30, 30, -40, 24, 1.6, 'roof', '#c8c0b0', '#b8b0a0');
    S.door(K, 'back', -40, 5, 0, 9, 19, { col: '#6a5a48', trim: '#c8c0b0' }); S.win(K, 'back', -40, -10, 8, 7, 9, { trim: '#c8c0b0' });
  },
  low: K => { const S = STL_BE; S.lowG(K, -46, 46, -30, 24, 34, 56, 'x', 2); K.box(-30, 0, -40, 20, 26, -30, '#d8d0c0'); },
});

// A log cabin (the rustic houses near the Meramec): squared logs with pale chinking between them, their ends
// crossing at the notched corners, a green metal roof, a deep porch on log posts and a fieldstone chimney
bldDesign('ww_log_cabin', { area: 'wildwood', w: 88, d: 80, h: 52, weight: 0.8, palette: STL_BE.P.log,
  make: K => {
    const S = STL_BE, z1 = 14, z0 = -30, x1 = 34;
    K.ring(K.rect(34, 22, 0, -8), 0, 32, '#cfc6b0', 0);
    // the logs: each course a box along each wall, the courses of the front and back reaching past the corners
    // on even courses and those of the sides on odd ones, so their ends cross like a notched corner
    for (let j = 0; j < 9; j++) {
      const y0 = 0.8 + j * 3.5, y1 = y0 + 2.9, c = j % 2 ? 'wall:0.88' : 'wall', ef = j % 2 ? 1.6 : 4, es = j % 2 ? 4 : 1.6;
      for (const z of [z0, z1]) K.box(-x1 - ef, y0, z - 1.4, x1 + ef, y1, z + 1.4, c);
      for (const x of [-x1, x1]) K.box(x - 1.4, y0, z0 - es, x + 1.4, y1, z1 + es, c);
    }
    S.gable(K, { x0: -34, x1: 34, z0: -30, z1: 14, ye: 32, yr: 52, ov: 0, ovb: 4, rk: 5, wall: 'wall:0.8', edge: 'wall:0.7', under: 'wall:0.6' });
    // the porch: a plank floor, log posts and beam, and a shed roof from the eaves
    K.box(-34, 0, 15.4, 34, 5, 36, S.DECK, 0, 'nb'); S.steps(K, 0, 14, 36, 5, S.DECK);
    for (const x of [-30, -10, 10, 30]) K.cyl(x, 5, 33, 2.2, 20, 'wall:0.85', 8, 0, false);
    K.box(-34, 24, 31, 34, 27, 35, 'wall:0.85');
    S.slabZ(K, -36, 36, 14, 32, 38, 26.6, 1.6, 'roof', 'wall:0.7', 'wall:0.6');
    // the door and windows, set out over the logs
    S.door(K, 'front', 15.4, 0, 5, 10, 20, { col: '#5a3a28', trim: 'trim' });
    for (const x of [-20, 20]) S.win(K, 'front', 15.4, x, 11, 9, 13);
    S.win(K, 'left', -35.4, -8, 11, 9, 13); S.win(K, 'left', -34, -8, 37, 6, 6, { rail: false });
    S.win(K, 'right', 35.4, -8, 11, 9, 13);
    S.door(K, 'back', -31.4, -14, 0, 9, 19, { col: '#5a3a28' }); S.win(K, 'back', -31.4, 12, 11, 9, 13);
    // the fieldstone chimney outside the right gable, wide at the foot
    K.box(35.4, 0, -17, 43, 24, -1, S.FIELD); K.loft(K.rect(3.8, 8, 39.2, -9), 24, K.rect(3, 4, 39.2, -9), 30, S.FIELD);
    S.chim(K, 39.2, -9, 6, 8, 30, 58, S.FIELD);
  },
  low: K => { const S = STL_BE; S.lowG(K, -34, 34, -30, 14, 32, 52, 'x', 3); K.box(-34, 0, 14, 34, 28, 36, 'wall:0.8'); K.box(35, 0, -14, 43, 58, -4, S.FIELD); },
});

// A ranch house on acreage (the 1960s and 70s): long and low, brick, a hip roof over everything, a recessed
// entry porch on wrought-iron posts, a picture window with shutters and an attached two-car garage
bldDesign('ww_ranch', { area: 'wildwood', w: 172, d: 82, h: 41, weight: 1.5, palette: STL_BE.P.ranch,
  make: K => {
    const S = STL_BE;
    const out = [[-80, 32], [-30, 32], [-30, 24], [0, 24], [0, 32], [80, 32], [80, -34], [-80, -34]];
    K.ring(out, 0, 26, 'wall', 0);
    S.hip(K, { x0: -80, x1: 80, z0: -34, z1: 32, ye: 26, yr: 41, ov: 6 });
    // the entry porch let into the front: a concrete floor and two iron posts
    K.box(-30, 0, 24, 0, 2.5, 32, S.CONC, 0, 'nb');
    for (const x of [-28, -2]) K.box(x - 0.7, 2.5, 30.3, x + 0.7, 24.5, 31.7, '#2a2a2a');
    S.door(K, 'front', 24, -15, 2.5, 10, 20, { lite: true, col: '#6a2a24' });
    // a picture window with shutters, then a high bedroom window
    S.win(K, 'front', 32, -56, 8, 30, 14, { rail: false, shut: '#3a3a38' });
    for (const x of [-66, -46]) K.box(x - 0.6, 8, 33, x + 0.6, 22, 34.2, 'trim');
    S.win(K, 'front', 32, 14, 13, 13, 9, { mull: true, rail: false });
    S.win(K, 'front', 32, -38, 10, 8, 12, { shut: '#3a3a38' });
    S.gdoor(K, 'front', 32, 58, 34, 19);
    S.chim(K, -45, -5, 9, 9, 22, 50, 'wall:0.85');
    // the sides and back
    for (const u of [-15, 12]) S.win(K, 'left', -80, u, 11, 10, 11);
    S.win(K, 'right', 80, 15, 11, 9, 11); S.door(K, 'right', 80, -12, 0, 9, 19, { col: 'trim' });
    for (const u of [60, 30, 0, -25]) S.win(K, 'back', -34, u, 11, 10, 11);
    S.door(K, 'back', -34, -50, 0, 16, 19, { col: S.GLASS });
  },
  low: K => { STL_BE.lowH(K, -80, 80, -34, 32, 26, 41, 6); },
});

// A gambrel barn (a hay and livestock barn): board walls (the industrial facade paints the boards), a gambrel roof
// with a hay hood over the loft door, big sliding doors with white X-braced trim, small windows down the sides,
// and a louvered cupola on the ridge. Its gable end faces the road
bldDesign('ww_gambrel_barn', { area: 'wildwood', w: 112, d: 150, h: 92, weight: 1, palette: STL_BE.P.barn,
  make: K => {
    const S = STL_BE, body = K.rect(50, 70);
    K.ring(body, 0, 40, 'wall', FACADE.ind); S.water(K, body, 4, S.FIELD);
    S.gambrel(K, { x0: -50, x1: 50, z0: -70, z1: 70, ye: 40, yk: 70, kx: 18, yr: 90, ov: 4, rk: 4 });
    // a braced door: its boards, a trim frame and an X
    const xdoor = (face, pos, x0, x1, y0, y1) => {
      S.fb(K, face, pos, x0, y0, 0, x1, y1, 1.2, 'wall:0.92');
      S.fb(K, face, pos, x0, y1 - 2, 1.2, x1, y1, 2.2, 'trim'); S.fb(K, face, pos, x0, y0, 1.2, x1, y0 + 2, 2.2, 'trim');
      S.fb(K, face, pos, x0, y0 + 2, 1.2, x0 + 2, y1 - 2, 2.2, 'trim'); S.fb(K, face, pos, x1 - 2, y0 + 2, 1.2, x1, y1 - 2, 2.2, 'trim');
      const sg = face === 'front' ? 1 : -1, z = pos + sg * 1.7, X = u => face === 'front' ? u : -u;
      K.strut([X(x0 + 2), y0 + 2, z], [X(x1 - 2), y1 - 2, z], 0.8, 'trim'); K.strut([X(x1 - 2), y0 + 2, z], [X(x0 + 2), y1 - 2, z], 0.8, 'trim');
    };
    xdoor('front', 70, -24, 0, 0, 36); xdoor('front', 70, 0, 24, 0, 36);
    K.box(-27, 36, 70, 27, 38.5, 72.2, '#3a3a3a');
    xdoor('front', 70, -9, 9, 50, 66);
    // the hay hood over the loft door, and its beam for the hay track
    S.gable(K, { along: 'z', x0: -12, x1: 12, z0: 60, z1: 82, ye: 86, yr: 96, ov: 1, rk: 0, rk1: 0.5, e0: false });
    K.box(-1, 80, 70, 1, 83, 81, '#3a3a3a');
    // the back: one sliding door
    xdoor('back', -70, -14, 14, 0, 32);
    // small windows down each side
    for (const z of [-45, -15, 15, 45]) { S.win(K, 'left', -50, z, 24, 8, 8, { rail: false, mull: true }); S.win(K, 'right', 50, -z, 24, 8, 8, { rail: false, mull: true }); }
    // the cupola: louvers on four sides, a pyramid roof, a weather vane
    K.box(-6, 86, -6, 6, 100, 6, 'trim');
    for (const [f, p] of [['front', 6], ['back', -6], ['left', -6], ['right', 6]]) K.panel(f, 0, 92, 8, 6, p, '#3a3a3a');
    K.box(-7.5, 100, -7.5, 7.5, 101.5, 7.5, 'trim'); K.pyramid(K.rect(7.5, 7.5), 101.5, 8, 'roof');
    K.box(-0.4, 109, -0.4, 0.4, 116, 0.4, '#2a2a2a'); K.box(-5, 113, -0.3, 5, 114, 0.3, '#2a2a2a');
  },
  low: K => { const S = STL_BE; S.lowBox(K, -50, 50, -70, 70, 40, FACADE.ind); S.gambrel(K, { x0: -50, x1: 50, z0: -70, z1: 70, ye: 40, yk: 70, kx: 18, yr: 90, ov: 4, rk: 4, cap: false }); },
});

// A pole barn or machine shed: steel siding with a darker wainscot, a low-pitched ribbed metal roof, a big
// sliding equipment door, a roll-up door and a walk door. Its long side faces the road
bldDesign('ww_pole_barn', { area: 'wildwood', w: 164, d: 108, h: 53, weight: 1, palette: STL_BE.P.pole,
  make: K => {
    const S = STL_BE, body = K.rect(78, 50);
    K.ring(body, 0, 36, 'wall', FACADE.ind);
    const g = K.grow(body, 0.6); K.ring(g, 0, 8, 'trim', FACADE.ind); K.cap(g, 8, 'trim');
    S.corners(K, -78, 78, -50, 50, 8, 36, 'trim');
    S.gable(K, { x0: -78, x1: 78, z0: -50, z1: 50, ye: 36, yr: 52.7, ov: 2, rk: 3, t: 1.4, under: 'trim:0.9' });
    for (let x = -79; x <= 79; x += 8) { K.strut([x, 37.1, 52], [x, 54.5, 0], 0.45, 'roof:0.86'); K.strut([x, 37.1, -52], [x, 54.5, 0], 0.45, 'roof:0.86'); }
    // the sliding equipment door: a corrugated panel on a track
    K.wall([-60, 50.8], [-12, 50.8], 0, 32, 'trim:0.95', FACADE.ind);
    K.box(-62, 32, 50, -10, 34.5, 52.4, '#4a4a4a'); K.box(-37, 0, 50, -35, 32, 51.6, 'trim');
    K.box(-61.5, 0, 50, -60, 32, 51.6, 'trim'); K.box(-12, 0, 50, -10.5, 32, 51.6, 'trim');
    // the roll-up door, the walk door and a sliding window
    S.gdoor(K, 'front', 50, 22, 24, 24, { col: 'trim', groove: 'trim:0.82' });
    S.door(K, 'front', 50, 50, 0, 9, 20, { col: 'trim:0.9' });
    S.win(K, 'front', 50, 66, 18, 12, 8, { rail: false, mull: true });
    // the ends: a window each and a louvered vent up in the gable
    for (const [f, p] of [['left', -78], ['right', 78]]) { S.win(K, f, p, 20, 18, 12, 8, { rail: false, mull: true }); K.panel(f, 0, 40, 10, 6, p, '#3a3a3a'); }
    S.gdoor(K, 'back', -50, 30, 24, 24, { col: 'trim', groove: 'trim:0.82' });
  },
  low: K => { STL_BE.lowG(K, -78, 78, -50, 50, 36, 52.7, 'x', 2); },
});

// A horse stable (Wildwood's horse farms): a long monitor barn, its raised centre aisle lit by a row of clerestory
// windows, lower stall wings under shed roofs, a deep overhang on posts along the front over a row of Dutch
// stall doors, sliding aisle doors at the ends and two cupolas
bldDesign('ww_stable', { area: 'wildwood', w: 250, d: 104, h: 56, weight: 0.8, palette: STL_BE.P.stable,
  make: K => {
    const S = STL_BE;
    K.ring(K.rect(120, 44), 0, 23.2, 'wall', 0); K.ring(K.rect(120, 14), 22, 44, 'wall', 0);
    S.water(K, K.rect(120, 44), 3, S.CONC);
    // the ends of the stall wings up to their shed roofs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.poly(K, [[sx * 120, 23, sz * 14], [sx * 120, 23, sz * 44], [sx * 120, 33, sz * 14]], 'wall', [sx, 0, 0]);
    S.gable(K, { x0: -120, x1: 120, z0: -14, z1: 14, ye: 44, yr: 54, ov: 3, rk: 3 });
    S.slabZ(K, -122, 122, 14, 33, 50, 21, 1.8); S.slabZ(K, -122, 122, -14, 33, -48, 22, 1.8);
    // the clerestory windows over the aisle
    for (let x = -108; x <= 108; x += 24) { S.win(K, 'front', 14, x, 36, 10, 5, { rail: false, sill: false, fr: 1 }); K.panel('back', x, 36, 10, 5, -14, S.GLASS, 3); }
    // the posts and beam of the overhang
    for (let x = -116; x <= 116; x += 29) K.box(x - 1.8, 0, 46.2, x + 1.8, 21.6, 49.8, 'trim');
    K.box(-119.5, 19.5, 46, 119.5, 21, 50, 'trim');
    // a Dutch door for each stall: split in two, the bottom half X-braced
    for (let k = 0; k < 8; k++) {
      const u = -116 + 29 * (k + 0.5);
      S.fb(K, 'front', 44, u - 7.5, 0, 0, u + 7.5, 22, 1, 'trim');
      S.fb(K, 'front', 44, u - 5.5, 0.5, 1, u + 5.5, 10.5, 1.8, 'wall:0.8'); S.fb(K, 'front', 44, u - 5.5, 11, 1, u + 5.5, 20.5, 1.8, 'wall:0.8');
      K.strut([u - 4.6, 1.6, 46], [u + 4.6, 9.4, 46], 0.6, 'trim'); K.strut([u + 4.6, 1.6, 46], [u - 4.6, 9.4, 46], 0.6, 'trim');
    }
    // the aisle doors at both ends
    for (const [f, p] of [['left', -120], ['right', 120]]) {
      S.fb(K, f, p, -12, 0, 0, 12, 32, 1, 'trim'); S.fb(K, f, p, -10, 0, 1, 10, 30, 1.8, 'wall:0.85');
      S.fb(K, f, p, -14, 32, 0, 14, 34, 2.2, '#3a3a3a');
      for (const z of [-30, 30]) S.win(K, f, p, z, 10, 7, 7, { rail: false });
    }
    // two cupolas on the ridge
    for (const x of [-60, 60]) {
      K.box(x - 6, 52, -6, x + 6, 63, 6, 'trim');
      for (const [f, p] of [['front', 6], ['back', -6]]) K.panel(f, f === 'front' ? x : -x, 56, 8, 5, p, '#3a3a3a');
      K.pyramid(K.rect(7.5, 7.5, x, 0), 63, 7, 'roof');
    }
    // the back wall: small stall windows
    for (let k = 0; k < 8; k++) K.panel('back', -(-116 + 29 * (k + 0.5)), 12, 7, 6, -44, S.GLASS, 3);
  },
  low: K => { const S = STL_BE; S.lowBox(K, -120, 120, -44, 44, 23); S.lowG(K, -120, 120, -14, 14, 44, 54, 'x', 3); S.poly(K, [[-122, 33, 14], [122, 33, 14], [122, 21, 50], [-122, 21, 50]], 'roof', [0, 1, 1]); S.poly(K, [[-122, 33, -14], [122, 33, -14], [122, 22, -48], [-122, 22, -48]], 'roof', [0, 1, -1]); K.ring(K.rect(120, 14), 23, 33, 'wall', 0); },
});

// A dairy farmstead: a gable-front barn with a row of windows down each side, and beside it a concrete stave
// silo with steel hoops, a galvanised dome and an enclosed chute
bldDesign('ww_silo_farm', { area: 'wildwood', w: 140, d: 116, h: 58, weight: 0.7, palette: STL_BE.P.barn,
  make: K => {
    const S = STL_BE, body = K.rect(41, 45, -25, -5);
    K.ring(body, 0, 28, 'wall', FACADE.ind); S.water(K, body, 4, S.FIELD);
    S.gable(K, { along: 'z', x0: -66, x1: 16, z0: -50, z1: 40, ye: 28, yr: 58, ov: 3, rk: 3 });
    // the front: a big sliding door, a loft door, two windows
    S.fb(K, 'front', 40, -37, 0, 0, -13, 26, 1, 'trim'); S.fb(K, 'front', 40, -35, 0, 1, -15, 24, 1.8, 'wall:0.9');
    K.strut([-34, 1, 41.9], [-16, 23, 41.9], 0.8, 'trim'); K.strut([-16, 1, 41.9], [-34, 23, 41.9], 0.8, 'trim');
    K.box(-39, 26, 40, -11, 28, 42, '#3a3a3a');
    S.fb(K, 'front', 40, -32, 33, 0, -18, 47, 1, 'trim'); S.fb(K, 'front', 40, -30, 35, 1, -20, 45, 1.8, 'wall:0.9');
    for (const x of [-55, 5]) S.win(K, 'front', 40, x, 14, 8, 8, { rail: false, mull: true });
    // the row of windows down each side
    for (let z = -40; z <= 30; z += 14) { S.win(K, 'left', -66, z, 14, 7, 7, { rail: false, sill: false }); S.win(K, 'right', 16, -z, 14, 7, 7, { rail: false, sill: false }); }
    // a ventilator on the ridge
    K.box(-29, 55, -16, -21, 64, -8, 'trim'); K.pyramid(K.rect(5.5, 5.5, -25, -12), 64, 5, 'roof');
    // the silo, its hoops and dome, and the chute up its side
    K.cyl(44, 0, -12, 22, 120, '#cfc8b8', 16, 0, false);
    for (let j = 1; j <= 9; j++) K.cyl(44, j * 12, -12, 22.7, 1, '#8a8a88', 16, 0, false);
    K.dome(44, 120, -12, 23, 14, '#a8adb0', 16, null, 5);
    K.box(17.5, 0, -18, 25.5, 116, -6, '#b8bcbe'); K.box(16.5, 116, -19, 26.5, 118, -5, '#9aa0a3');
  },
  low: K => { const S = STL_BE; S.lowG(K, -66, 16, -50, 40, 28, 58, 'z', 3); K.cyl(44, 0, -12, 22, 120, '#cfc8b8', 8, 0, false); K.cone(44, 120, -12, 23, 12, '#a8adb0', 8); },
});

// A country church (frame, white, as at the crossroads of west county): a tall nave with pointed windows down
// both sides, a square tower in front with the door, a louvered belfry and an eight-sided spire with a cross
bldDesign('ww_church', { area: 'wildwood', role: 'big', w: 110, d: 170, h: 80, spacing: 3500, palette: STL_BE.P.church,
  make: K => {
    const S = STL_BE, nave = K.rect(38, 65, 0, -15), tw = K.rect(13, 13, 0, 63), bel = K.rect(11, 11, 0, 63);
    K.ring(nave, 0, 46, 'wall', 0); S.water(K, nave, 6, S.STONE); S.corners(K, -38, 38, -80, 50, 6, 46);
    S.gable(K, { along: 'z', x0: -38, x1: 38, z0: -80, z1: 50, ye: 46, yr: 80, ov: 4, rk: 3 });
    // the tower, its belfry and spire
    K.ring(tw, 0, 92, 'wall', 0); S.water(K, tw, 6, S.STONE);
    K.band(tw, 92, 3, 1.5, 'trim'); K.ring(bel, 95, 114, 'wall', 0); K.band(bel, 114, 2.5, 1.5, 'trim');
    for (const [f, p, u] of [['front', 74, 0], ['back', 52, 0], ['left', -11, 63], ['right', 11, -63]]) { K.panel(f, u, 99, 10, 8, p, 'trim', 0, true); K.panel(f, u, 99.5, 8, 7.5, p + (f === 'front' || f === 'right' ? 0.6 : -0.6), '#3a3a3a', 0, true); }
    K.pyramid(K.ngon(11.5, 8, 0, 63, Math.PI / 8), 116.5, 52, 'roof');
    K.box(-0.8, 167, 62.2, 0.8, 180, 63.8, '#d8c890'); K.box(-4, 174, 62.2, 4, 175.6, 63.8, '#d8c890');
    // the door with its round-topped transom, steps, and a pointed window over it
    S.door(K, 'front', 76, 0, 6, 14, 24, { col: '#6a2a24' });
    K.panel('front', 0, 31.5, 18, 0.1, 76.2, 'trim', 0, true); K.panel('front', 0, 32, 14, 0.1, 77, S.GLASS, 3, true);
    K.box(-14, 0, 76, 14, 4, 80, S.CONC, 0, 'n'); K.box(-14, 0, 80, 14, 2, 84, S.CONC, 0, 'n');
    S.win(K, 'front', 76, 0, 52, 8, 14, { arch: true });
    // the pointed windows down the nave, and two in its front beside the tower
    for (const z of [-66, -46, -26, -6, 14, 34]) { S.win(K, 'left', -38, z, 14, 9, 21, { arch: true, mull: true }); S.win(K, 'right', 38, -z, 14, 9, 21, { arch: true, mull: true }); }
    for (const x of [-26, 26]) S.win(K, 'front', 50, x, 18, 7, 18, { arch: true });
    S.win(K, 'back', -80, 0, 18, 12, 22, { arch: true, mull: true });
    S.chim(K, 20, -70, 5, 5, 60, 84, S.BRICK);
  },
  low: K => { const S = STL_BE; S.lowG(K, -38, 38, -80, 50, 46, 80, 'z', 4); K.ring(K.rect(13, 13, 0, 63), 0, 114, 'wall', 0); K.pyramid(K.ngon(11.5, 8, 0, 63, Math.PI / 8), 114, 54, 'roof'); },
});

// A small-town main street building (Eureka, Pacific): two storeys of brick, a cast-iron shop front with big
// display windows, a transom band, a sign board and a canvas awning, tall upstairs windows with arched hoods, a
// corbelled cornice on brackets and a flat roof behind a parapet
bldDesign('ww_main_street', { area: 'wildwood', w: 84, d: 124, h: 58, weight: 0.3, palette: STL_BE.P.shop,
  make: K => {
    const S = STL_BE, body = K.rect(40, 57, 0, -3);
    K.ring(body, 0, 55, 'wall', 0);
    K.cap(K.rect(39, 56, 0, -3), 53, '#4a4744');
    // the parapet walls (boxes, so their inner faces show from above)
    K.box(-40, 55, 52.8, 40, 58, 54, 'wall'); K.box(-40, 55, -60, 40, 57, -58.8, 'wall');
    for (const x of [-40, 38.8]) K.box(x, 55, -58.8, x + 1.2, 57, 52.8, 'wall');
    // the shop front: piers, kick plates under the display windows, the door, transoms, sign and awning
    for (const x of [-40, 35]) K.box(x, 0, 54, x + 5, 30, 55.6, 'trim');
    for (const [a, b] of [[-35, -8], [8, 35]]) { K.box(a, 0, 54, b, 5, 55.2, 'trim'); K.panel('front', (a + b) / 2, 5, b - a, 19, 54, S.GLASS, 3); K.box(a, 24, 54, b, 25.5, 55.4, 'trim'); }
    for (const x of [-8, 8]) K.box(x - 1, 0, 54, x + 1, 30, 55.4, 'trim');
    S.door(K, 'front', 54, 0, 0, 11, 21, { col: '#3a2a22', lite: true, transom: true });
    K.panel('front', -21.5, 25.8, 26, 3.6, 54, S.GLASS, 3); K.panel('front', 21.5, 25.8, 26, 3.6, 54, S.GLASS, 3);
    K.box(-36, 30, 54, 36, 35.5, 55.8, 'trim');
    S.slabZ(K, -34, 34, 55.8, 29, 64, 23.5, 1, 'roof', 'roof:0.85', 'roof:0.7');
    // three tall upstairs windows with arched hoods
    for (const x of [-24, 0, 24]) S.win(K, 'front', 54, x, 37, 10, 12, { arch: true, head: 'trim', headH: 2, sillC: 'trim' });
    // the cornice: a corbelled band and a top course on brackets
    K.box(-40.5, 51, 54, 40.5, 53.5, 56.5, 'trim'); K.box(-41.5, 55.6, 54, 41.5, 58.6, 58, 'trim');
    for (let x = -36; x <= 36; x += 12) K.box(x - 1.2, 53.5, 54, x + 1.2, 55.6, 57.2, 'trim');
    // the side and back: a few upstairs windows, a back door, a rooftop unit
    for (const z of [30, 0, -30]) S.win(K, 'right', 40, -z, 37, 9, 13, { head: 'wall:0.8' });
    S.door(K, 'back', -60, 18, 0, 9, 20, { col: '#4a4a4a' }); for (const u of [-20, 10]) S.win(K, 'back', -60, u, 36, 9, 13);
    K.box(-14, 53, -30, 6, 61, -16, '#9aa0a2');
    K.panel('left', -10, 30, 60, 16, -40, 'wall:1.35'); K.panel('left', -10, 34, 46, 7, -40.3, 'wall:0.75');
  },
  low: K => { const S = STL_BE; S.lowF(K, -40, 40, -60, 54, 56, FACADE.punched); K.box(-34, 23.5, 54, 34, 30, 62, 'roof'); K.box(-41, 55, 54, 41, 58.5, 58, 'trim'); },
});

// An A-frame (a 1960s and 70s weekend house in the woods): the steep roof runs down to the ground on both sides,
// the gable end is a wall of glass behind a raised deck with a railing, and a stovepipe comes out of the roof
bldDesign('ww_aframe', { area: 'wildwood', w: 80, d: 96, h: 74, weight: 0.6, palette: STL_BE.P.log,
  make: K => {
    const S = STL_BE;
    K.ring(K.rect(36, 37, 0, -7), 0, 4, S.FOUND, 0);
    S.gable(K, { along: 'z', x0: -36, x1: 36, z0: -44, z1: 30, ye: 4, yr: 74, ov: 2, rk: 2, edge: 'wall:0.7', under: 'wall:0.75' });
    // the glass front: a rectangle and a triangle over it, framed
    K.panel('front', 0, 6, 46, 20, 30.4, S.GLASS, 3);
    S.poly(K, [[-23, 26, 31.0], [23, 26, 31.0], [0, 70.6, 31.0]], S.GLASS, [0, 0, 1], 3);
    for (const x of [-23, -11.5, 0, 11.5, 23]) K.box(x - 0.8, 5, 30, x + 0.8, x === 0 ? 70.6 : 70.6 - Math.abs(x) * 1.94, 31.8, 'trim');
    K.box(-24, 25.3, 30, 24, 26.7, 31.8, 'trim'); K.box(-24, 4.5, 30, 24, 6, 31.8, 'trim');
    K.strut([-23, 26, 31.2], [0, 70.6, 31.2], 0.8, 'trim'); K.strut([23, 26, 31.2], [0, 70.6, 31.2], 0.8, 'trim');
    // the deck on posts, with railings and steps down in the middle
    K.box(-36, 6, 30, 36, 8, 46, S.DECK);
    for (const x of [-33, 33]) for (const z of [33, 43]) K.box(x - 1.2, 0, z - 1.2, x + 1.2, 6, z + 1.2, S.DECK);
    S.rail(K, -35.5, 45, -8, 45, 8, 12, 'wall:0.8'); S.rail(K, 8, 45, 35.5, 45, 8, 12, 'wall:0.8');
    for (const x of [-35.5, 35.5]) S.rail(K, x, 31, x, 45, 8, 12, 'wall:0.8');
    S.steps(K, 0, 15, 46, 8, S.DECK);
    // the stovepipe and the back door
    K.cyl(-14, 40, -20, 2, 42, '#2a2a2a', 8); K.cyl(-14, 82, -20, 3.2, 2, '#2a2a2a', 8);
    S.door(K, 'back', -44, 0, 4, 10, 20, { col: '#5a3a28', lite: true }); S.win(K, 'back', -44, 0, 36, 10, 12, { rail: false });
  },
  low: K => { const S = STL_BE; S.lowG(K, -36, 36, -44, 30, 4, 74, 'z', 2); K.box(-36, 0, 30, 36, 8, 46, S.DECK); },
});

// An old frame farmhouse (1880s to 1910s, a "gable-front-and-wing"): a two-storey front gable with a bay window,
// a lower side wing behind a porch with turned posts and brackets, a tin roof and a brick chimney
bldDesign('ww_farmhouse', { area: 'wildwood', w: 124, d: 108, h: 72, weight: 1.5, palette: STL_BE.P.farmOld,
  make: K => {
    const S = STL_BE;
    const up = K.rect(22, 37, -36, -3), wing = K.rect(35, 28, 21, -12);
    K.ring(up, 0, 54, 'wall', 0); S.water(K, up, 5, S.FOUND); S.corners(K, -58, -14, -40, 34, 5, 54);
    K.ring(wing, 0, 32, 'wall', 0); S.water(K, wing, 5, S.FOUND); S.corners(K, -14, 56, -40, 16, 5, 32);
    S.gable(K, { along: 'z', x0: -58, x1: -14, z0: -40, z1: 34, ye: 54, yr: 72, ov: 3, rk: 3 });
    S.gable(K, { x0: -22, x1: 56, z0: -40, z1: 16, ye: 32, yr: 50, ov: 1.5, rk: 3, e0: false });
    S.chim(K, 22, -12, 6, 6, 40, 60, S.BRICK);
    // the porch along the wing: turned posts with brackets, a railing, a shed roof
    S.porch(K, { x0: -14, x1: 56, z0: 16, z1: 38, y: 6, top: 24, n: 5, pw: 2.6, rise: 2, floor: S.DECK, steps: [[3, 14]], wallL: true });
    for (let k = 0; k < 5; k++) { const x = -14 + 2.3 + (70 - 4.6) * k / 4; for (const sd of [-1, 1]) K.strut([x + sd * 1.3, 21, 35.7], [x + sd * 5, 24, 35.7], 0.5, 'trim'); }
    // the bay window on the front gable
    const bay = [[-48, 34], [-24, 34], [-27, 41], [-45, 41]];
    K.ring(bay, 5, 28, 'wall', 0); K.ring(bay, 0, 5, S.FOUND, 0);
    K.loft(K.grow(bay, 1.2), 28, [[-47, 34.5], [-25, 34.5], [-27.5, 36.5], [-44.5, 36.5]], 32, 'roof', 0, 'roof');
    S.win(K, 'front', 41, -36, 9, 11, 15);
    for (const [a, b, o] of [[[-48, 34], [-45, 41], [-0.92, 0.39]], [[-27, 41], [-24, 34], [0.92, 0.39]]]) { S.slant(K, a, b, o, 0.12, 0.88, 7.4, 25.6, 0.5, 'trim'); S.slant(K, a, b, o, 0.24, 0.76, 9, 24, 0.9, S.GLASS, 3); }
    // the front gable: two windows upstairs and one in the attic
    for (const x of [-47, -25]) S.win(K, 'front', 34, x, 36, 8, 14);
    S.win(K, 'front', 34, -36, 58, 6, 6, { arch: true });
    // the wing behind the porch: the door and two windows
    S.door(K, 'front', 16, 3, 6, 10, 19, { col: '#5a3a2a', lite: true });
    for (const x of [22, 42]) S.win(K, 'front', 16, x, 9, 8, 14);
    // sides and back
    for (const u of [-25, 10]) { S.win(K, 'left', -58, u, 10, 8, 15); S.win(K, 'left', -58, u, 36, 8, 14); }
    S.win(K, 'right', 56, 12, 10, 8, 15); S.win(K, 'right', 56, 12, 36, 6, 7, { rail: false });
    for (const u of [46, 26]) { S.win(K, 'back', -40, u, 10, 8, 15); S.win(K, 'back', -40, u, 36, 8, 14); }
    S.door(K, 'back', -40, -10, 5, 9, 19, { col: '#5a3a2a' }); S.win(K, 'back', -40, -36, 10, 8, 15);
  },
  low: K => { const S = STL_BE; S.lowG(K, -58, -14, -40, 34, 54, 72, 'z', 3); S.lowG(K, -14, 56, -40, 16, 32, 50, 'x', 1.5); K.box(-14, 0, 16, 56, 28, 38, 'trim:0.85'); },
});

// ---- Wildwood's outbuildings, beside the houses (role 'garage': they stand beside a house, facing the road) ----

// a detached three-car garage with a cupola, in the house's colours
bldDesign('ww_garage', { area: 'wildwood', role: 'garage', w: 96, d: 60, h: 42, weight: 2,
  make: K => {
    const S = STL_BE;
    K.ring(K.rect(45, 27), 0, 26, 'wall', 0); S.water(K, K.rect(45, 27), 4, S.CONC); S.corners(K, -45, 45, -27, 27, 4, 26);
    S.gable(K, { x0: -45, x1: 45, z0: -27, z1: 27, ye: 26, yr: 42, ov: 3, rk: 3 });
    for (const x of [-28, 0, 28]) S.gdoor(K, 'front', 27, x, 21, 19, { lites: true });
    K.box(-5, 40, -5, 5, 50, 5, 'trim'); K.panel('front', 0, 43, 6, 4, 5, '#3a3a3a'); K.pyramid(K.rect(6.5, 6.5), 50, 5, 'roof');
    S.win(K, 'left', -45, 0, 9, 9, 10); S.door(K, 'right', 45, 8, 0, 9, 20, { col: 'trim' });
  },
  low: K => { STL_BE.lowG(K, -45, 45, -27, 27, 26, 42, 'x', 3); },
});

// a garden shed with a little gambrel roof and X-braced double doors
bldDesign('ww_shed', { area: 'wildwood', role: 'garage', w: 32, d: 38, h: 29, weight: 1.5,
  make: K => {
    const S = STL_BE;
    K.ring(K.rect(14, 17), 0, 16, 'wall', FACADE.ind); S.corners(K, -14, 14, -17, 17, 0, 16);
    S.gambrel(K, { x0: -14, x1: 14, z0: -17, z1: 17, ye: 16, yk: 24, kx: 5, yr: 29, ov: 1.5, rk: 1.5, t: 1.2 });
    S.fb(K, 'front', 17, -9, 0, 0, 9, 15, 1, 'trim'); S.fb(K, 'front', 17, -7.5, 0, 1, 7.5, 13.5, 1.6, 'wall:0.9');
    K.box(-0.4, 0, 18, 0.4, 13.5, 18.8, 'trim');
    for (const sx of [-1, 1]) { K.strut([sx * 7, 0.8, 18.4], [sx * 1, 12.7, 18.4], 0.5, 'trim'); K.strut([sx * 1, 0.8, 18.4], [sx * 7, 12.7, 18.4], 0.5, 'trim'); }
    S.win(K, 'right', 14, 0, 8, 7, 6, { rail: false, mull: true });
  },
  low: K => { const S = STL_BE; S.lowBox(K, -14, 14, -17, 17, 16); S.gambrel(K, { x0: -14, x1: 14, z0: -17, z1: 17, ye: 16, yk: 24, kx: 5, yr: 29, ov: 1.5, rk: 1.5, t: 1.2, cap: false }); },
});

// a chicken coop on short legs with a nesting box and a ramp, beside a run fenced with posts and rails
bldDesign('ww_coop', { area: 'wildwood', role: 'garage', w: 52, d: 36, h: 24, weight: 1,
  make: K => {
    const S = STL_BE;
    for (const x of [-23, -3]) for (const z of [-15, 15]) K.box(x - 1, 0, z - 1, x + 1, 5, z + 1, S.DECK);
    K.box(-24, 5, -16, -2, 19, 16, 'wall'); S.corners(K, -24, -2, -16, 16, 5, 19);
    S.slabZ(K, -25.5, -0.5, -18, 24, 18, 18.5, 1.2);
    K.box(-28, 8, -8, -24, 14, 8, 'wall:0.9'); K.box(-28.6, 14, -9, -23.5, 15, 9, 'roof');
    S.fb(K, 'front', 16, -16, 6, 0, -10, 15, 1, 'trim'); S.win(K, 'front', 16, -6, 12, 4, 4, { rail: false, sill: false, fr: 0.8 });
    K.strut([-13, 0.2, 26], [-13, 6, 17], 1.6, S.DECK);
    // the run: posts, a top rail, a low board and wire shown as thin rails
    for (const [x, z] of [[-1, -16], [24, -16], [24, 16], [-1, 16], [12, 16], [12, -16]]) K.box(x - 0.9, 0, z - 0.9, x + 0.9, 16, z + 0.9, S.DECK);
    for (const y of [5, 10, 15]) { K.seg(-1, 16, 24, 16, 0.3, y, y + 0.6, '#9a9a98'); K.seg(24, -16, 24, 16, 0.3, y, y + 0.6, '#9a9a98'); K.seg(-1, -16, 24, -16, 0.3, y, y + 0.6, '#9a9a98'); }
    K.seg(-1, 16, 24, 16, 0.6, 0, 3, S.DECK); K.seg(24, -16, 24, 16, 0.6, 0, 3, S.DECK); K.seg(-1, -16, 24, -16, 0.6, 0, 3, S.DECK);
  },
  low: K => { K.box(-24, 0, -16, -2, 20, 16, 'wall'); },
});

// ======================================================================================================
// The Metro East (East St. Louis, Belleville, Granite City, Fairview Heights)
// ======================================================================================================

// A Belleville German brick cottage (1860s to 1890s, the "Belleville plain" or Rhenish cottage): one and a half
// storeys of brick close to the sidewalk, a steep side-gabled roof, two front doors with transoms side by side
// between two windows, segmental brick arches, stone sills and steps, a dentil cornice, a frame summer kitchen
// at the back
bldDesign('me_rhenish', { area: 'metroeast', w: 66, d: 100, h: 64, weight: 2, palette: STL_BE.P.meBrick,
  make: K => {
    const S = STL_BE, body = K.rect(31, 41, 0, 3);
    K.ring(body, 0, 34, 'wall', 0); S.water(K, body, 5, S.STONE);
    S.gable(K, { x0: -31, x1: 31, z0: -38, z1: 44, ye: 34, yr: 64, ov: 2.5, rk: 1.5 });
    // the cornice: a corbelled band and a row of dentils under the eaves
    K.box(-31, 31.8, 44, 31, 34, 45.6, 'wall:0.9');
    for (let x = -28.6; x <= 28.7; x += 4.4) K.box(x - 1, 29.8, 44, x + 1, 31.8, 45.2, 'wall:0.9');
    // two doors in the middle with transoms and stone steps, a window either side with an arch and a sill
    for (const [x, c] of [[-8, '#4a2e22'], [8, '#2f3a4a']]) {
      S.door(K, 'front', 44, x, 5, 8.5, 18, { col: c, transom: true, lite: true });
      K.box(x - 6, 0, 44, x + 6, 5, 50, S.STONE, 0, 'n'); K.box(x - 6, 0, 50, x + 6, 2.5, 53, S.STONE, 0, 'n');
    }
    for (const x of [-22, 22]) S.win(K, 'front', 44, x, 8, 8.5, 16, { head: 'wall:0.72', headH: 3, sillC: S.STONE });
    // the gable ends: two windows each and one in the attic
    for (const [face, pos, sg] of [['left', -31, 1], ['right', 31, -1]]) {
      for (const z of [-20, 26]) S.win(K, face, pos, z * sg, 8, 8.5, 16, { head: 'wall:0.72', sillC: S.STONE });
      S.win(K, face, pos, 3 * sg, 40, 7, 9, { head: 'wall:0.72', sillC: S.STONE });
    }
    S.chim(K, -24, 3, 6, 8, 50, 70, S.BRICK);
    // the frame summer kitchen at the back under its own shed roof
    K.ring(K.rect(24, 6, 2, -44), 0, 22, '#d6cfc0', 0);
    S.slabZ(K, -23.5, 27.5, -38, 27.5, -50, 21.5, 1.5, 'roof', '#c8c0b0', '#b8b0a0');
    S.door(K, 'back', -50, -14, 0, 8.5, 18, { col: '#6a5a48', trim: '#c8c0b0' }); S.win(K, 'back', -50, 4, 8, 8, 10, { trim: '#c8c0b0' });
    S.win(K, 'back', -38, 25, 8, 8, 14, { head: 'wall:0.72' });
  },
  low: K => { const S = STL_BE; S.lowG(K, -31, 31, -38, 44, 34, 64, 'x', 2.5); K.box(-22, 0, -50, 26, 24, -38, '#d6cfc0'); },
});

// A frame shotgun house (one room wide, three or four deep): a front gable, a door and a tall window under a
// porch with two turned posts and brackets, windows all down both sides
bldDesign('me_shotgun', { area: 'metroeast', w: 46, d: 116, h: 41, weight: 2, palette: STL_BE.P.meFrame,
  make: K => {
    const S = STL_BE, body = K.rect(20, 43.5, 0, -11.5);
    K.ring(body, 0, 28, 'wall', 0); S.water(K, body, 5, S.FOUND); S.corners(K, -20, 20, -55, 32, 5, 28);
    S.gable(K, { along: 'z', x0: -20, x1: 20, z0: -55, z1: 32, ye: 28, yr: 41, ov: 3, rk: 2, rk1: 0.5 });
    S.porch(K, { x0: -20, x1: 20, z0: 32, z1: 54, y: 5, top: 23, n: 2, pw: 2.8, rise: 2, floor: '#9a9088', steps: [[8, 12]] });
    for (const x of [-20 + 2.4, 20 - 2.4]) for (const sd of [-1, 1]) if (Math.abs(x + sd * 5) < 20) K.strut([x + sd * 1.4, 19, 51.6], [x + sd * 5, 23, 51.6], 0.5, 'trim');
    S.door(K, 'front', 32, 8, 5, 8.5, 18, { col: '#5a3a2a', lite: true });
    S.win(K, 'front', 32, -8, 8, 8, 15);
    // a louvered vent up in the gable
    S.win(K, 'front', 32, 0, 30.5, 6, 4, { rail: false, sill: false, glass: '#4a4a48', fr: 1 });
    for (const z of [18, -6, -36]) S.win(K, 'left', -20, z, 9, 8, 14);
    for (const z of [14, -20, -44]) S.win(K, 'right', 20, -z, 9, 8, 14);
    S.door(K, 'back', -55, 8, 5, 8.5, 18, { col: '#5a3a2a' });
    K.box(-14, 0, -60, -2, 5, -55, S.CONC, 0, 's');
    S.chim(K, 0, -14, 5, 6, 30, 46, S.BRICK);
  },
  low: K => { const S = STL_BE; S.lowG(K, -20, 20, -55, 32, 28, 41, 'z', 3); K.box(-20, 0, 32, 20, 26, 54, 'trim:0.85'); },
});

// A two-storey brick "double" (a two-family house side by side): a flat roof behind a front parapet with a
// bracketed cornice, two doors in the middle under a full-width porch with a railed flat roof, stone lintels
bldDesign('me_double', { area: 'metroeast', w: 92, d: 106, h: 60, weight: 1.5, palette: STL_BE.P.meBrick,
  make: K => {
    const S = STL_BE, body = K.rect(44, 43, 0, -7);
    K.ring(body, 0, 54, 'wall', 0); S.water(K, body, 6, S.STONE);
    K.cap(K.rect(43, 42, 0, -7), 53, '#4a4744');
    // the parapet and cornice on the front, low parapets round the rest
    K.box(-44, 54, 34.8, 44, 59, 36, 'wall');
    K.box(-45.5, 54.5, 36, 45.5, 57, 38.5, 'trim'); K.box(-46, 57, 36, 46, 59.5, 39.5, 'trim');
    for (const x of [-42, -26, -9, 9, 26, 42]) K.box(x - 1.2, 50, 36, x + 1.2, 54.5, 38.3, 'trim');
    K.box(-44, 54, -50, 44, 56, -48.8, 'wall'); for (const x of [-44, 42.8]) K.box(x, 54, -48.8, x + 1.2, 56, 34.8, 'wall');
    // the porch: square posts, a flat roof with a railing round it, steps in the middle
    S.porch(K, { x0: -40, x1: 40, z0: 36, z1: 52, y: 6, top: 27, n: 4, pw: 3.6, roof: 'flat', floor: S.CONC, steps: [[0, 18]] });
    S.rail(K, -40, 52.5, 40, 52.5, 33, 8, 'trim', 6);
    // two doors, windows below and above with stone lintels
    for (const [x, c] of [[-7, '#4a2e22'], [7, '#3a4a3a']]) S.door(K, 'front', 36, x, 6, 9, 19, { col: c, lite: true });
    for (const x of [-32, -20, 20, 32]) S.win(K, 'front', 36, x, 9, 8.5, 16, { sillC: S.STONE });
    for (const x of [-32, -14, 14, 32]) S.win(K, 'front', 36, x, 35, 8.5, 14, { head: S.STONE, sillC: S.STONE });
    // the sides and back
    for (const [face, pos, sg] of [['left', -44, 1], ['right', 44, -1]]) for (const z of [-28, 12]) { S.win(K, face, pos, z * sg, 9, 8, 15, { head: S.STONE }); S.win(K, face, pos, z * sg, 35, 8, 14, { head: S.STONE }); }
    for (const u of [24, -24]) { S.win(K, 'back', -50, u, 9, 8, 14); S.win(K, 'back', -50, u, 35, 8, 14); }
    for (const x of [-30, 30]) S.chim(K, x, -30, 6, 6, 53, 63, 'wall:0.9');
  },
  low: K => { const S = STL_BE; S.lowF(K, -44, 44, -50, 36, 56); K.box(-46, 55, 36, 46, 59.5, 39.5, 'trim'); K.box(-40, 0, 36, 40, 30, 52, 'trim:0.8'); },
});

// A frame workers' cottage (1890s to 1920s, the steel and rail towns): one and a half storeys, the gable to the
// street with an attic window, a door to one side, and a porch across the front under a shed roof
bldDesign('me_worker', { area: 'metroeast', w: 60, d: 98, h: 49, weight: 2, palette: STL_BE.P.meFrame,
  make: K => {
    const S = STL_BE, body = K.rect(26, 36, 0, -10);
    K.ring(body, 0, 27, 'wall', 0); S.water(K, body, 4, S.FOUND); S.corners(K, -26, 26, -46, 26, 4, 27);
    S.gable(K, { along: 'z', x0: -26, x1: 26, z0: -46, z1: 26, ye: 27, yr: 49, ov: 3, rk: 2.5, rk1: 0.5 });
    S.porch(K, { x0: -26, x1: 26, z0: 26, z1: 46, y: 4, top: 22, n: 3, pw: 3, rise: 3, floor: '#9a9088', steps: [[-12, 12]] });
    S.door(K, 'front', 26, -12, 4, 8.5, 19, { col: '#5a3a2a', lite: true });
    S.win(K, 'front', 26, 9, 8, 13, 14, { mull: true });
    S.win(K, 'front', 26, 0, 33, 7, 9);
    for (const [face, pos, sg] of [['left', -26, 1], ['right', 26, -1]]) for (const z of [10, -14, -36]) S.win(K, face, pos, z * sg, 8, 8, 14);
    S.door(K, 'back', -46, -10, 4, 8.5, 18, { col: '#5a3a2a' }); S.win(K, 'back', -46, 10, 9, 8, 12);
    K.box(-16, 0, -51, -4, 4, -46, S.CONC, 0, 's');
    S.chim(K, 6, -20, 5, 6, 34, 50, S.BRICK);
  },
  low: K => { const S = STL_BE; S.lowG(K, -26, 26, -46, 26, 27, 49, 'z', 3); K.box(-26, 0, 26, 26, 26, 46, 'trim:0.85'); },
});

// A post-war ranch (Fairview Heights, the 1950s): one long storey of brick under a low side gable, a picture
// window with shutters, a stoop with an iron railing and a flat-roofed carport on thin steel posts
bldDesign('me_ranch', { area: 'metroeast', w: 124, d: 78, h: 37, weight: 1.6, palette: STL_BE.P.meRanch,
  make: K => {
    const S = STL_BE, body = K.rect(44, 30, -14, -2);
    K.ring(body, 0, 24, 'wall', 0); S.water(K, body, 2.5, S.CONC);
    S.gable(K, { x0: -58, x1: 30, z0: -32, z1: 28, ye: 24, yr: 36.5, ov: 4, rk: 3 });
    // the carport: a flat roof on posts, a concrete floor
    K.box(30.5, 0, -30, 60, 0.6, 34, S.CONC);
    K.box(30.5, 21.5, -30, 60, 24, 34, 'trim'); K.box(31, 21, -29.5, 59.5, 21.5, 33.5, 'trim:0.85');
    for (const z of [-28, 3, 32]) K.box(57.5, 0.6, z - 1, 59.5, 21.5, z + 1, '#e8e8e4');
    // the front: picture window with shutters, the door on a stoop with a railing, two high bedroom windows
    S.win(K, 'front', 28, -38, 8, 24, 13, { rail: false, shut: 'trim:0.6' });
    for (const x of [-46, -30]) K.box(x - 0.6, 8, 29, x + 0.6, 21, 30.2, 'trim');
    S.door(K, 'front', 28, -14, 2.5, 9, 19, { col: '#8a3a2a', lite: true });
    K.box(-21, 0, 28, -7, 2.5, 34, S.CONC, 0, 'n'); K.box(-6.9, 2.5, 33, -6.3, 13, 33.6, '#2a2a2a'); K.box(-21, 12, 33, -6.3, 13, 33.6, '#2a2a2a');
    for (const x of [4, 20]) S.win(K, 'front', 28, x, 13, 11, 8, { rail: false, mull: true });
    S.chim(K, -40, -6, 7, 7, 20, 44, S.BRICK);
    S.win(K, 'left', -58, 0, 12, 10, 9, { rail: false }); S.door(K, 'right', 30, 10, 2.5, 8.5, 19, { col: 'trim' });
    for (const u of [40, 14, -14]) S.win(K, 'back', -32, u, 12, 10, 9, { rail: false });
  },
  low: K => { const S = STL_BE; S.lowG(K, -58, 30, -32, 28, 24, 36.5, 'x', 4); K.box(30.5, 21.5, -30, 60, 24, 34, 'trim'); },
});

// A brick bungalow (1910s to 1930s): one storey under a broad side-gabled roof that sweeps forward over a deep
// porch on brick piers, a shed dormer with three windows, a chimney up the side
bldDesign('me_bungalow', { area: 'metroeast', w: 80, d: 112, h: 48, weight: 1.6, palette: STL_BE.P.meBrick,
  make: K => {
    const S = STL_BE, body = K.rect(36, 40, 0, -12);
    K.ring(body, 0, 26, 'wall', 0); S.water(K, body, 5, S.STONE);
    S.gable(K, { x0: -36, x1: 36, z0: -52, z1: 52, ye: 26, yr: 48, ov: 3, rk: 3, under: 'trim:0.85' });
    // the porch: a concrete floor, brick piers with stone caps, low brick walls, the beams under the roof
    K.box(-36, 0, 28, 36, 5, 52, S.CONC, 0, 'nb'); S.steps(K, 0, 18, 52, 5, S.CONC);
    for (const x of [-32, -13, 13, 32]) { K.box(x - 3, 0, 46, x + 3, 21.5, 52, 'wall'); K.box(x - 3.8, 21.5, 45.2, x + 3.8, 23, 52.8, S.STONE); }
    for (const [a, b] of [[-29, -16], [16, 29]]) { K.box(a, 5, 47.5, b, 12, 50.5, 'wall'); K.box(a, 12, 47, b, 13, 51, S.STONE); }
    K.box(-36, 23, 46, 36, 26, 52.5, 'trim'); for (const x of [-36, 33]) K.box(x, 23, 28, x + 3, 26, 46, 'trim');
    // the shed dormer
    K.box(-16, 37, 2, 16, 45, 20, 'wall:0.85');
    S.slabZ(K, -18, 18, 3, 48, 22, 45.2, 1.5);
    for (const x of [-9, 0, 9]) S.win(K, 'front', 20, x, 39.5, 6.5, 4, { rail: false, sill: false, fr: 1 });
    // the door and two wide windows behind the porch
    S.door(K, 'front', 28, 0, 5, 10, 19, { col: '#5a3a2a', lite: true });
    for (const x of [-21, 21]) S.win(K, 'front', 28, x, 8, 14, 13, { mull: true, rail: false, sillC: S.STONE });
    // the sides, the back, the chimney outside the left gable
    for (const z of [-36, -6]) S.win(K, 'left', -36, z, 9, 9, 13, { sillC: S.STONE });
    for (const z of [-36, -14, 10]) S.win(K, 'right', 36, -z, 9, 9, 13, { sillC: S.STONE });
    K.box(-40, 0, -28, -36, 54, -20, S.BRICK); K.box(-40.8, 54, -28.8, -35.6, 56, -19.2, '#6e3428');
    S.door(K, 'back', -52, -12, 5, 8.5, 18, { col: '#5a3a2a' }); S.win(K, 'back', -52, 14, 9, 9, 12);
  },
  low: K => { const S = STL_BE; S.lowBox(K, -36, 36, -52, 28, 26); S.lowG(K, -36, 36, -52, 52, 26, 48, 'x', 3, true); S.poly(K, [[-36, 26, -52], [-36, 26, 52], [-36, 48, 0]], 'wall', [-1, 0, 0]); S.poly(K, [[36, 26, -52], [36, 26, 52], [36, 48, 0]], 'wall', [1, 0, 0]); K.box(-16, 37, 2, 16, 46, 20, 'wall'); },
});

// An American foursquare (1900s to 1920s, Granite City and Belleville): a two-storey box under a hip roof with a
// hipped dormer, a belt course between the floors, and a full-width porch under its own hip roof
bldDesign('me_foursquare', { area: 'metroeast', w: 76, d: 90, h: 70, weight: 1.2, palette: STL_BE.P.meFrame,
  make: K => {
    const S = STL_BE, body = K.rect(34, 31, 0, -9);
    K.ring(body, 0, 52, 'wall', 0); S.water(K, body, 5, S.FOUND); S.corners(K, -34, 34, -40, 22, 5, 52);
    K.band(body, 26, 1.6, 0.9, 'trim');
    S.hip(K, { x0: -34, x1: 34, z0: -40, z1: 22, ye: 52, yr: 70, ov: 4 });
    // the hipped dormer on the front
    K.box(-10, 53, 2, 10, 63, 16, 'wall');
    S.hip(K, { x0: -10, x1: 10, z0: 2, z1: 16, ye: 63, yr: 67.5, ov: 2 });
    for (const x of [-4.5, 4.5]) S.win(K, 'front', 16, x, 55.5, 6, 5.5, { rail: false, sill: false, fr: 1 });
    // the porch: square columns, a railing, a hip roof
    S.porch(K, { x0: -34, x1: 34, z0: 22, z1: 42, y: 6, top: 26, n: 4, pw: 4, roof: 'none', floor: '#9a9088', steps: [[-16, 14]] });
    S.hip(K, { x0: -34, x1: 34, z0: 22, z1: 42, ye: 30, yr: 36, ov: 2 });
    // front: the door to one side, a wide window, two windows upstairs
    S.door(K, 'front', 22, -16, 6, 9, 19, { col: '#5a3a2a', lite: true });
    S.win(K, 'front', 22, 12, 9, 16, 15, { mull: true, rail: false });
    for (const x of [-16, 16]) S.win(K, 'front', 22, x, 36, 9, 13, { sill: false });
    for (const [face, pos, sg] of [['left', -34, 1], ['right', 34, -1]]) for (const z of [8, -24]) { S.win(K, face, pos, z * sg, 9, 9, 14); S.win(K, face, pos, z * sg, 34, 9, 13); }
    S.win(K, 'right', 34, 8, 20, 6, 6, { rail: false });
    for (const u of [18, -18]) { S.win(K, 'back', -40, u, 9, 9, 14); S.win(K, 'back', -40, u, 34, 9, 13); }
    S.chim(K, 20, -20, 6, 7, 50, 76, S.BRICK);
  },
  low: K => { const S = STL_BE; S.lowH(K, -34, 34, -40, 22, 52, 70, 4); K.box(-34, 0, 22, 34, 30, 42, 'roof'); K.box(-10, 53, 2, 10, 64, 16, 'wall'); },
});

// An abandoned, burnt-out brick house (East St. Louis): two storeys under a front gable whose roof has fallen
// in on one side, showing the charred rafters and the dark attic, plywood over most windows and the door, soot
// over the empty ones, a porch roof hanging off one post, vines climbing the walls
bldDesign('me_abandoned', { area: 'metroeast', w: 66, d: 98, h: 68, weight: 1.2, palette: STL_BE.P.meBad,
  make: K => {
    const S = STL_BE, body = K.rect(30, 40, 0, -4), PLY = '#a08c66', PLY2 = '#8c7a5a', SOOT = '#2a2420', VINE = '#4a5a32';
    K.ring(body, 0, 50, 'wall', 0); S.water(K, body, 5, S.FOUND);
    // the dark inside, seen through the hole in the roof
    K.cap(K.rect(29.4, 39.4, 0, -4), 48, '#161412');
    // the roof: the left slope whole, the right one in two pieces with rafters across the gap
    const s = 17.5 / 30, yl = 50 - s * 2, t = 2;
    S.slabX(K, -46, 38, 0, 67.5, -32, yl, t, 'roof', 'trim', '#2a2622');
    S.slabX(K, -46, -12, 0, 67.5, 32, yl, t, 'roof', 'trim', '#2a2622'); S.slabX(K, 16, 38, 0, 67.5, 32, yl, t, 'roof', 'trim', '#2a2622');
    for (const z of [-8, -2, 4, 10]) K.strut([1.5, 66.5, z], [29, 51, z], 0.9, '#3a2e26');
    K.strut([8, 63, 13], [24, 49, 3], 0.9, '#3a2e26');
    S.poly(K, [[-30, 50, 36], [30, 50, 36], [0, 67.5, 36]], 'wall', [0, 0, 1]); S.poly(K, [[-30, 50, -44], [30, 50, -44], [0, 67.5, -44]], 'wall', [0, 0, -1]);
    // windows: plywood over most, two empty and blackened with soot above them
    S.win(K, 'front', 36, -16, 9, 9, 15, { glass: PLY }); S.win(K, 'front', 36, 16, 9, 9, 15, { glass: PLY2 });
    S.win(K, 'front', 36, -16, 32, 9, 14, { glass: '#0e0e10' }); S.win(K, 'front', 36, 16, 32, 9, 14, { glass: PLY });
    K.panel('front', -16, 47.6, 13, 6, 36, SOOT); K.panel('front', 8, 51, 22, 12, 36, SOOT);
    S.door(K, 'front', 36, 0, 5, 9, 19, { col: PLY2 });
    for (const [face, pos, sg] of [['left', -30, 1], ['right', 30, -1]]) for (const z of [12, -24]) { S.win(K, face, pos, z * sg, 9, 8, 14, { glass: z > 0 ? PLY : '#0e0e10' }); S.win(K, face, pos, z * sg, 32, 8, 13, { glass: sg > 0 ? '#0e0e10' : PLY2 }); }
    K.panel('right', 24, 46, 12, 8, 30, SOOT);
    for (const u of [16, -16]) S.win(K, 'back', -44, u, 9, 8, 14, { glass: PLY });
    // the porch: a cracked slab, one post standing and one leaning, the roof hanging down on the right
    K.box(-26, 0, 36, -1, 5, 49, '#9a968e', 0, 'n'); K.box(0, 0, 36, 26, 4.2, 49, '#8e8a82', 0, 'n');
    K.box(-25, 5, 45, -22, 27, 48, 'trim'); K.strut([22, 4.2, 46], [16, 21, 47], 1.4, 'trim');
    S.hull(K, [[-28, 27.5, 36.4], [28, 24, 36.4], [28, 9, 50], [-28, 23, 50]], [[-28, 29.1, 36.4], [28, 25.6, 36.4], [28, 10.6, 50], [-28, 24.6, 50]], 'roof', 'trim', '#3a3430');
    // vines up the walls, weeds by the steps
    K.box(-30.8, 0, 10, -30, 24, 24, VINE); K.box(-30, 0, 36, -23, 30, 36.8, VINE); K.box(30, 0, -36, 30.8, 18, -20, VINE);
    K.box(-12, 0, 49, 12, 3, 52, '#5a6a3a');
  },
  low: K => { const S = STL_BE; S.lowG(K, -30, 30, -44, 36, 50, 67.5, 'z', 2); },
});

// A boarded-up frame cottage: a hip-roofed box, faded siding with patches torn off, plywood windows and door, a
// blue tarp over a hole in the roof and a sagging porch with a post gone
bldDesign('me_boarded', { area: 'metroeast', w: 56, d: 90, h: 44, weight: 1, palette: STL_BE.P.meFaded,
  make: K => {
    const S = STL_BE, body = K.rect(25, 31, 0, -9), PLY = '#a08c66', PLY2 = '#8c7a5a';
    K.ring(body, 0, 25, 'wall', 0); S.water(K, body, 4, S.FOUND); S.corners(K, -25, 25, -40, 22, 4, 25);
    S.hip(K, { x0: -25, x1: 25, z0: -40, z1: 22, ye: 25, yr: 43.75, ov: 3 });
    S.poly(K, [[-10, 28.6, 18], [8, 28.6, 18], [8, 36.1, 8], [-10, 36.1, 8]], '#2f5a8a', [0, 1, 0]);
    // where the siding is torn off, and the plywood
    K.panel('front', 14, 14, 10, 8, 22, '#7a7468'); K.panel('left', -20, 6, 14, 10, -25, '#7a7468');
    S.win(K, 'front', 22, -12, 7, 9, 14, { glass: PLY }); S.win(K, 'front', 22, 14, 7, 9, 14, { glass: PLY2 });
    S.door(K, 'front', 22, 1, 4, 8.5, 18, { col: PLY });
    for (const [face, pos, sg] of [['left', -25, 1], ['right', 25, -1]]) for (const z of [6, -26]) S.win(K, face, pos, z * sg, 7, 8, 13, { glass: z > 0 ? PLY2 : PLY });
    S.win(K, 'back', -40, 10, 7, 8, 13, { glass: PLY });
    // the sagging porch: one post left, one leaning, the roof low on the right
    K.box(-25, 0, 22, 25, 4, 42, '#8e8a82', 0, 'nb');
    K.box(-24, 4, 38, -21, 22, 41, 'trim'); K.strut([20, 4, 40], [16, 18, 39], 1.3, 'trim');
    S.hull(K, [[-27, 27, 22.4], [27, 25, 22.4], [27, 15, 44], [-27, 22, 44]], [[-27, 28.5, 22.4], [27, 26.5, 22.4], [27, 16.5, 44], [-27, 23.5, 44]], 'roof', 'trim', '#4a4440');
    K.box(-8, 0, 42, 8, 2, 46, '#9a968e');
  },
  low: K => { STL_BE.lowH(K, -25, 25, -40, 22, 25, 43.75, 3); },
});

// Public housing rows (1940s to 1960s): two storeys of plain brick, four homes in a row, a flat roof behind a
// low parapet with a stone coping, concrete canopies over the paired doors, steel windows and pipe railings
bldDesign('me_rowhouse', { area: 'metroeast', w: 150, d: 64, h: 46, weight: 0.5, palette: STL_BE.P.meRow,
  make: K => {
    const S = STL_BE, body = K.rect(73, 25, 0, -1);
    K.ring(body, 0, 44, 'wall', 0); S.water(K, body, 3, S.CONC);
    K.cap(K.rect(72, 24, 0, -1), 43, '#55504b');
    K.box(-73, 44, 22.8, 73, 46, 24, 'wall'); K.box(-73, 44, -26, 73, 46, -24.8, 'wall');
    for (const x of [-73, 71.8]) K.box(x, 44, -24.8, x + 1.2, 46, 22.8, 'wall');
    K.box(-73.6, 46, 22.4, 73.6, 47.2, 24.8, S.STONE);
    // the units' doors in pairs under concrete canopies, with stoops and railings
    for (const c of [-36.5, 36.5]) {
      K.box(c - 14, 24, 24, c + 14, 26, 31, S.CONC); K.box(c - 12, 0, 24, c + 12, 3, 30, S.CONC, 0, 'n');
      for (const sd of [-1, 1]) { S.door(K, 'front', 24, c + sd * 5.5, 3, 8.5, 19, { col: '#5a6a7a', lite: true }); K.box(c + sd * 12 - 0.3, 3, 29, c + sd * 12 + 0.3, 12, 29.6, '#3a3a3a'); K.box(c + sd * 12 - 0.3, 11.4, 24, c + sd * 12 + 0.3, 12, 29.6, '#3a3a3a'); }
    }
    // windows: two each downstairs, three upstairs
    for (const x of [-64, -54, -18, -8, 8, 18, 54, 64]) S.win(K, 'front', 24, x, 9, 9, 11, { rail: false, mull: true, sillC: S.CONC });
    for (const x of [-64, -54, -42, -31, -18, -8, 8, 18, 31, 42, 54, 64]) S.win(K, 'front', 24, x, 31, 8, 10, { rail: false, sillC: S.CONC });
    // the back: windows and doors painted on plain, a downspout at each end
    K.panels('back', -64, 64, 12, 31, 8, 10, -26, S.GLASS, 3); K.panels('back', -60, 60, 8, 9, 9, 11, -26, S.GLASS, 3);
    for (const x of [-70, 70]) K.box(x - 0.8, 0, 24, x + 0.8, 44, 25.6, '#8a8a86');
  },
  low: K => { const S = STL_BE; S.lowF(K, -73, 73, -26, 24, 46, FACADE.punched); K.box(-50.5, 24, 24, -22.5, 26, 31, S.CONC); K.box(22.5, 24, 24, 50.5, 26, 31, S.CONC); },
});

// A minimal traditional cottage (the 1940s): one and a half storeys, a steep side gable with two little gabled
// dormers, a door between two shuttered windows and a chimney outside one gable
bldDesign('me_minimal', { area: 'metroeast', w: 68, d: 86, h: 55, weight: 1.3, palette: STL_BE.P.meFrame,
  make: K => {
    const S = STL_BE, body = K.rect(30, 29, 0, -7);
    K.ring(body, 0, 26, 'wall', 0); S.water(K, body, 3, S.FOUND); S.corners(K, -30, 30, -36, 22, 3, 26);
    S.gable(K, { x0: -30, x1: 30, z0: -36, z1: 22, ye: 26, yr: 55, ov: 2, rk: 2 });
    for (const c of [-14, 14]) {
      K.box(c - 6, 35, -4, c + 6, 44, 12, 'wall');
      S.gable(K, { along: 'z', x0: c - 6, x1: c + 6, z0: -4, z1: 12, ye: 44, yr: 50, ov: 1, rk: 1.5, e0: false });
      S.win(K, 'front', 12, c, 36.5, 6, 6, { sill: false, fr: 1 });
    }
    S.door(K, 'front', 22, 0, 3, 9, 19, { col: '#3a4a5a', lite: true });
    for (const x of [-6.8, 6.8]) K.box(x - 0.8, 3, 22, x + 0.8, 23, 23.4, 'trim');
    K.box(-7, 0, 22, 7, 3, 28, S.CONC, 0, 'n');
    for (const x of [-18, 18]) S.win(K, 'front', 22, x, 8, 10, 13, { shut: 'trim:0.55' });
    K.box(-34, 0, -12, -30, 58, -4, S.BRICK); K.box(-34.8, 58, -12.8, -29.6, 60, -3.2, '#6e3428');
    S.win(K, 'right', 30, 10, 8, 9, 12); S.win(K, 'right', 30, -10, 8, 9, 12); S.win(K, 'right', 30, 7, 34, 6, 8);
    S.win(K, 'left', -30, 10, 8, 9, 12);
    S.door(K, 'back', -36, 14, 3, 8.5, 18, { col: '#3a4a5a' }); S.win(K, 'back', -36, -12, 8, 9, 12);
  },
  low: K => { const S = STL_BE; S.lowG(K, -30, 30, -36, 22, 26, 55, 'x', 2); K.box(-20, 35, -4, -8, 46, 12, 'wall'); K.box(8, 35, -4, 20, 46, 12, 'wall'); },
});

// A pyramid-roofed cottage (Granite City's steel-mill houses): a square box under a pyramid roof with the
// chimney at its peak, a porch let into one front corner on a single post
bldDesign('me_pyramid', { area: 'metroeast', w: 62, d: 70, h: 51, weight: 1.3, palette: STL_BE.P.meFrame,
  make: K => {
    const S = STL_BE, out = [[-28, 25], [4, 25], [4, 5], [28, 5], [28, -31], [-28, -31]];
    K.ring(out, 0, 28, 'wall', 0); K.ring(out, 0, 4, S.FOUND, 0); S.corners(K, -28, 28, -31, 25, 4, 28);
    S.hip(K, { x0: -28, x1: 28, z0: -31, z1: 25, ye: 28, yr: 49, ov: 3 });
    S.chim(K, 0, -3, 6, 6, 40, 55, S.BRICK);
    // the corner porch: a floor, one post, a railing on two sides, steps
    K.box(4, 0, 5, 28, 4, 25, '#9a9088', 0, 'nb');
    K.box(24.5, 4, 21.5, 27.5, 24.5, 24.5, 'trim');
    S.rail(K, 5, 23, 23, 23, 4, 12, 'trim'); S.rail(K, 26, 6, 26, 21, 4, 12, 'trim');
    S.steps(K, 14, 12, 25, 4);
    S.door(K, 'front', 5, 16, 4, 8.5, 19, { col: '#5a3a2a', lite: true });
    S.win(K, 'right', 4, -15, 8, 8, 13);
    S.win(K, 'front', 25, -13, 8, 16, 14, { mull: true, rail: false });
    for (const z of [12, -18]) S.win(K, 'left', -28, z, 8, 8, 13);
    S.win(K, 'right', 28, 18, 8, 8, 13);
    S.door(K, 'back', -31, -10, 4, 8.5, 18, { col: '#5a3a2a' }); S.win(K, 'back', -31, 12, 8, 8, 12);
  },
  low: K => { STL_BE.lowH(K, -28, 28, -31, 25, 28, 49, 3); },
});

// A frame Victorian (1880s to 1900s, Belleville and East St. Louis): two storeys, a front gable with a bay window
// and fish-scale shingles, a side wing behind a porch on turned posts
bldDesign('me_victorian', { area: 'metroeast', w: 86, d: 104, h: 70, weight: 1, palette: STL_BE.P.meFrame,
  make: K => {
    const S = STL_BE, up = K.rect(20, 39, -20, -5), wing = K.rect(20, 29, 20, -15);
    K.ring(up, 0, 50, 'wall', 0); S.water(K, up, 5, S.FOUND); S.corners(K, -40, 0, -44, 34, 5, 50);
    K.ring(wing, 0, 50, 'wall', 0); S.water(K, wing, 5, S.FOUND); S.corners(K, 0, 40, -44, 14, 5, 50);
    K.band(up, 26, 1.4, 0.8, 'trim'); K.band(wing, 26, 1.4, 0.8, 'trim');
    S.gable(K, { along: 'z', x0: -40, x1: 0, z0: -44, z1: 34, ye: 50, yr: 70, ov: 3, rk: 3, wall: 'wall:0.88' });
    S.gable(K, { x0: -20, x1: 40, z0: -44, z1: 14, ye: 50, yr: 68, ov: 3, rk: 3, e0: false, wall: 'wall:0.88' });
    K.box(-33, 55.5, 34, -7, 57, 35.4, 'trim');
    // the bay window
    const bay = [[-34, 34], [-6, 34], [-10, 41], [-30, 41]];
    K.ring(bay, 5, 25, 'wall', 0); K.ring(bay, 0, 5, S.FOUND, 0);
    K.loft(K.grow(bay, 1.2), 25, [[-33, 34.5], [-7, 34.5], [-9, 36], [-31, 36]], 30, 'roof', 0, 'roof');
    S.win(K, 'front', 41, -20, 8, 12, 14);
    for (const [a, b, o] of [[[-34, 34], [-30, 41], [-0.87, 0.5]], [[-10, 41], [-6, 34], [0.87, 0.5]]]) { S.slant(K, a, b, o, 0.12, 0.88, 6.4, 23.6, 0.5, 'trim'); S.slant(K, a, b, o, 0.24, 0.76, 8, 22, 0.9, S.GLASS, 3); }
    for (const x of [-30, -10]) S.win(K, 'front', 34, x, 32, 8, 14);
    S.win(K, 'front', 34, -20, 58, 6, 3, { arch: true });
    // the porch on the wing
    S.porch(K, { x0: 0, x1: 40, z0: 14, z1: 36, y: 6, top: 26, n: 3, pw: 2.6, rise: 3, floor: S.DECK, steps: [[12, 12]], wallL: true });
    for (let k = 0; k < 3; k++) { const x = 2.3 + 35.4 * k / 2; for (const sd of [-1, 1]) K.strut([x + sd * 1.3, 23, 33.7], [x + sd * 5, 26, 33.7], 0.5, 'trim'); }
    S.door(K, 'front', 14, 12, 6, 9, 19, { col: '#4a2e22', lite: true, transom: true });
    S.win(K, 'front', 14, 29, 9, 8, 15);
    for (const x of [12, 29]) S.win(K, 'front', 14, x, 35, 8, 12, { sill: false });
    for (const z of [-30, 10]) { S.win(K, 'left', -40, z, 9, 8, 15); S.win(K, 'left', -40, z, 32, 8, 14); }
    for (const z of [-30, 0]) { S.win(K, 'right', 40, -z, 9, 8, 15); S.win(K, 'right', 40, -z, 32, 8, 14); }
    for (const u of [28, -12, -28]) S.win(K, 'back', -44, u, 9, 8, 14);
    S.chim(K, 22, -22, 6, 6, 56, 74, S.BRICK);
  },
  low: K => { const S = STL_BE; S.lowG(K, -40, 0, -44, 34, 50, 70, 'z', 3); S.lowG(K, 0, 40, -44, 14, 50, 68, 'x', 3); K.box(0, 0, 14, 40, 30, 36, 'trim:0.85'); },
});

// ---- the Metro East's corner buildings ----

// A corner tavern: two storeys of brick with the corner cut off for the bar's door, glass-block windows and a
// lit beer sign downstairs, a flat upstairs with lintels, and a bracketed cornice round the two street sides
bldDesign('me_tavern', { area: 'metroeast', role: 'corner', w: 72, d: 100, h: 56, weight: 1.2, palette: STL_BE.P.meBrick,
  make: K => {
    const S = STL_BE, out = [[-36, 46], [26, 46], [36, 36], [36, -50], [-36, -50]], dg = [0.7071, 0.7071];
    K.ring(out, 0, 52, 'wall', 0); S.water(K, out, 4, S.STONE);
    K.cap([[-35, 45], [25.6, 45], [35, 35.6], [35, -49], [-35, -49]], 51, '#4a4744');
    // the parapets, and the cornice round the street sides and the cut corner
    K.box(-36, 52, 44.8, 26, 55, 46, 'wall'); K.box(34.8, 52, -50, 36, 55, 36, 'wall'); K.seg(26, 46, 36, 36, 0.6, 52, 55, 'wall');
    K.box(-36, 52, -50, -34.8, 54, 44.8, 'wall'); K.box(-34.8, 52, -50, 34.8, 54, -48.8, 'wall');
    K.box(-36.5, 49, 46, 26, 52, 48.5, 'trim'); K.box(36, 49, -50.5, 38.5, 52, 36, 'trim'); K.seg(26.9, 47.3, 37.3, 36.9, 1.3, 49, 52, 'trim');
    K.box(-37, 52, 46, 26, 53.5, 49.5, 'trim'); K.box(36, 52, -51, 39.5, 53.5, 36, 'trim'); K.seg(27.2, 47.8, 37.8, 37.2, 1.8, 52, 53.5, 'trim');
    for (const x of [-30, -14, 2, 18]) K.box(x - 1, 45, 46, x + 1, 49, 48, 'trim');
    for (const z of [26, 6, -14, -34]) K.box(36, 45, z - 1, 38, 49, z + 1, 'trim');
    // the corner door and the window over it, on the cut corner
    S.slant(K, [26, 46], [36, 36], dg, 0.14, 0.86, 0, 27, 0.4, 'trim'); S.slant(K, [26, 46], [36, 36], dg, 0.22, 0.78, 0, 22, 0.8, '#3a2a22');
    S.slant(K, [26, 46], [36, 36], dg, 0.22, 0.78, 23, 26, 0.8, S.GLASS, 3);
    S.slant(K, [26, 46], [36, 36], dg, 0.2, 0.8, 30, 45, 0.4, 'trim'); S.slant(K, [26, 46], [36, 36], dg, 0.28, 0.72, 31.5, 43.5, 0.8, S.GLASS, 3);
    K.box(23, 0, 44, 39, 1.5, 49, S.CONC);
    // downstairs: glass-block windows and the lit sign on the front, a door to the flat upstairs on the side
    for (const x of [-26, -8]) S.win(K, 'front', 46, x, 9, 12, 11, { glass: '#b4c4c8', rail: false, sillC: S.STONE });
    for (const x of [-30, -8]) K.glow(x - 6, 22, 46, x + 6, 26, 47.2, '#e05a3a', true);
    K.box(-36, 0, 46, 22, 4, 46.8, S.STONE);
    S.win(K, 'right', 36, -18, 9, 12, 11, { glass: '#b4c4c8', rail: false, sillC: S.STONE });
    S.door(K, 'right', 36, 12, 1.5, 8.5, 19, { col: '#4a3a2a', transom: true });
    // upstairs: windows with stone lintels on both street sides
    for (const x of [-28, -12, 6]) S.win(K, 'front', 46, x, 31, 8, 13, { head: S.STONE, sillC: S.STONE });
    for (const z of [22, 2, -18, -38]) S.win(K, 'right', 36, -z, 31, 8, 13, { head: S.STONE, sillC: S.STONE });
    for (const u of [-20, 10]) S.win(K, 'back', -50, u, 31, 8, 13);
    S.door(K, 'back', -50, 24, 0, 9, 19, { col: '#4a4a4a' });
  },
  low: K => { const S = STL_BE; K.ring([[-36, 46], [26, 46], [36, 36], [36, -50], [-36, -50]], 0, 54, 'wall', FACADE.punched); K.cap([[-36, 46], [26, 46], [36, 36], [36, -50], [-36, -50]], 54, 'roof:0.8'); K.box(-37, 49, 46, 26, 53.5, 49.5, 'trim'); },
});

// A brick commercial block (Main Street in Belleville, Collinsville Avenue in East St. Louis): a cast-iron shop
// front with display windows, a striped awning and a door up to the offices, four tall upstairs windows with
// arched hoods, a bracketed cornice with a name block on top, a faded painted sign on its side wall
bldDesign('me_commerce', { area: 'metroeast', role: 'corner', w: 80, d: 120, h: 62, weight: 1, palette: STL_BE.P.shop,
  make: K => {
    const S = STL_BE, body = K.rect(40, 56, 0, -4);
    K.ring(body, 0, 60, 'wall', 0);
    K.cap(K.rect(39, 55, 0, -4), 57, '#4a4744');
    K.box(-40, 60, 50.8, 40, 64, 52, 'wall'); K.box(-14, 64, 50.8, 14, 69, 52, 'wall'); K.box(-15, 69, 50.4, 15, 70.5, 53, 'trim');
    K.box(-40, 60, -60, 40, 62, -58.8, 'wall'); for (const x of [-40, 38.8]) K.box(x, 60, -58.8, x + 1.2, 62, 50.8, 'wall');
    // the cornice on brackets
    K.box(-41, 55, 52, 41, 57.5, 54.5, 'trim'); K.box(-42, 57.5, 52, 42, 60, 56, 'trim');
    for (let x = -36; x <= 36; x += 9) K.box(x - 1, 51.5, 52, x + 1, 55, 54.6, 'trim');
    // the shop front
    for (const x of [-40, 35]) K.box(x, 0, 52, x + 5, 31, 53.6, 'trim');
    for (const [a, b] of [[-35, -12], [0, 26]]) { K.box(a, 0, 52, b, 5, 53.2, 'trim'); K.panel('front', (a + b) / 2, 5, b - a, 19, 52, S.GLASS, 3); K.box(a, 24, 52, b, 25.5, 53.4, 'trim'); K.panel('front', (a + b) / 2, 25.8, b - a, 3.8, 52, S.GLASS, 3); }
    for (const x of [-12, 0, 26]) K.box(x - 1, 0, 52, x + 1, 30, 53.4, 'trim');
    S.door(K, 'front', 52, -6, 0, 9, 21, { col: '#3a2a22', lite: true });
    S.door(K, 'front', 52, 30.5, 0, 7.5, 21, { col: '#4a3a2a' });
    K.box(-36, 30, 52, 36, 35, 53.8, 'trim');
    S.slabZ(K, -34, 26, 53.8, 29, 62, 23.5, 1, 'roof', 'roof:0.85', 'roof:0.7');
    for (let x = -32; x <= 24; x += 8) K.box(x, 23.2, 61.6, x + 4, 24.6, 62.4, '#e8e4da');
    // four tall upstairs windows with arched hoods
    for (const x of [-27, -9, 9, 27]) S.win(K, 'front', 52, x, 36, 9, 13, { arch: true, head: 'trim', headH: 2, sillC: 'trim' });
    // the side: a faded painted sign and a few windows; the back
    K.panel('right', 10, 30, 60, 22, 40, 'wall:1.3'); K.panel('right', 10, 35, 46, 10, 40.3, 'wall:0.7');
    for (const z of [-20, -45]) S.win(K, 'right', 40, -z, 36, 9, 13, { head: 'wall:0.8' });
    for (const u of [-20, 0, 20]) S.win(K, 'back', -60, u, 36, 9, 13);
    S.door(K, 'back', -60, -28, 0, 9, 20, { col: '#4a4a4a' });
    K.box(-20, 57, -40, -4, 63, -26, '#9aa0a2');
  },
  low: K => { const S = STL_BE; S.lowF(K, -40, 40, -60, 52, 62, FACADE.punched); K.box(-34, 23.5, 52, 26, 30, 60, 'roof'); K.box(-42, 57, 52, 42, 60, 56, 'trim'); },
});

// ---- the Metro East's big building ----

// A German Catholic brick church: a tall nave with buttresses between pointed windows, a square brick tower in
// front with stone bands, a belfry, corner pinnacles and a tall slate spire, a rose window over the doors, and a
// small apse at the back
bldDesign('me_church', { area: 'metroeast', role: 'big', w: 104, d: 124, h: 88, spacing: 3500, palette: STL_BE.P.meChurch,
  make: K => {
    const S = STL_BE, nave = K.rect(38, 45, 0, -11), tw = K.rect(16, 13, 0, 47), SL = '#4a4a50';
    K.ring(nave, 0, 54, 'wall', 0); S.water(K, nave, 6, S.STONE);
    S.gable(K, { along: 'z', x0: -38, x1: 38, z0: -56, z1: 34, ye: 54, yr: 88, ov: 3, rk: 3, roof: SL, edge: 'trim', under: 'trim:0.7' });
    // buttresses down the sides, pointed windows between them
    for (const sx of [-1, 1]) for (const z of [-46, -24, -2, 20]) {
      K.box(Math.min(sx * 38, sx * 44), 0, z - 2.5, Math.max(sx * 38, sx * 44), 32, z + 2.5, 'wall'); K.box(Math.min(sx * 38, sx * 44.5), 32, z - 3, Math.max(sx * 38, sx * 44.5), 33.5, z + 3, 'trim');
      K.box(Math.min(sx * 38, sx * 42), 33.5, z - 2, Math.max(sx * 38, sx * 42), 46, z + 2, 'wall'); K.box(Math.min(sx * 38, sx * 42.5), 46, z - 2.5, Math.max(sx * 38, sx * 42.5), 47.5, z + 2.5, 'trim');
    }
    for (const z of [-35, -13, 9, 28]) { S.win(K, 'left', -38, z, 14, 9, 24, { arch: true, mull: true, sillC: 'trim' }); S.win(K, 'right', 38, -z, 14, 9, 24, { arch: true, mull: true, sillC: 'trim' }); }
    for (const x of [-27, 27]) S.win(K, 'front', 34, x, 14, 7, 20, { arch: true });
    // the tower: stone bands, a belfry with louvered openings, a cornice, pinnacles and the spire with its cross
    K.ring(tw, 0, 118, 'wall', 0); S.water(K, tw, 6, S.STONE);
    K.band(tw, 54, 1.6, 1, 'trim'); K.band(tw, 92, 1.6, 1, 'trim'); K.band(tw, 118, 3, 1.6, 'trim');
    for (const [f, p, u] of [['front', 60, 0], ['back', 34, 0], ['left', -16, 47], ['right', 16, -47]]) { K.panel(f, u, 97, 12, 9, p, 'trim', 0, true); K.panel(f, u, 97.5, 10, 8.5, p + (f === 'front' || f === 'right' ? 0.6 : -0.6), '#3a3a3a', 0, true); }
    K.pyramid(K.ngon(14.5, 8, 0, 47, Math.PI / 8), 121, 90, SL);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * 13.5, z = 47 + sz * 10.5; K.box(x - 2.5, 121, z - 2.5, x + 2.5, 128, z + 2.5, 'trim'); K.pyramid(K.rect(2.5, 2.5, x, z), 128, 12, SL); }
    K.box(-1, 210, 46, 1, 224, 48, '#d8c890'); K.box(-5, 217, 46, 5, 219, 48, '#d8c890');
    // the doors under a pointed arch, the rose window and a tall window over them, the steps
    S.door(K, 'front', 60, 0, 6, 14, 26, { col: '#5a2a22' });
    K.panel('front', 0, 33.5, 18, 0.1, 60.2, 'trim', 0, true); K.panel('front', 0, 34, 14, 0.1, 61, S.GLASS, 3, true);
    S.poly(K, K.ngon(8, 12, 0, 0).map(p => [p[0], 70 + p[1], 60.3]), 'trim', [0, 0, 1]);
    S.poly(K, K.ngon(6.3, 12, 0, 0).map(p => [p[0], 70 + p[1], 60.8]), S.GLASS, [0, 0, 1], 3);
    for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) K.strut([Math.cos(a) * 6, 70 + Math.sin(a) * 6, 61.2], [-Math.cos(a) * 6, 70 - Math.sin(a) * 6, 61.2], 0.5, 'trim');
    S.win(K, 'front', 60, 0, 80, 6, 8, { arch: true });
    K.box(-16, 0, 60, 16, 4, 64, S.CONC, 0, 'n'); K.box(-16, 0, 64, 16, 2, 68, S.CONC, 0, 'n');
    // the apse at the back
    const apse = [[-22, -56], [22, -56], [15, -62], [-15, -62]];
    K.ring(apse, 0, 40, 'wall', 0); K.pyramid(K.grow(apse, 1.2), 40, 12, SL);
    S.win(K, 'back', -62, 0, 14, 7, 16, { arch: true });
  },
  low: K => { const S = STL_BE; S.lowG(K, -38, 38, -56, 34, 54, 88, 'z', 3); K.ring(K.rect(16, 13, 0, 47), 0, 121, 'wall', 0); K.pyramid(K.ngon(14.5, 8, 0, 47, Math.PI / 8), 121, 90, '#4a4a50'); },
});

// ---- the Metro East's garages and sheds (at the end of the driveway, beside the house) ----

// a single frame garage with its gable to the drive and an overhead door
bldDesign('me_garage_frame', { area: 'metroeast', role: 'garage', w: 34, d: 50, h: 30, weight: 2,
  make: K => {
    const S = STL_BE;
    K.ring(K.rect(15, 23), 0, 20, 'wall', 0); S.water(K, K.rect(15, 23), 2, S.CONC); S.corners(K, -15, 15, -23, 23, 2, 20);
    S.gable(K, { along: 'z', x0: -15, x1: 15, z0: -23, z1: 23, ye: 20, yr: 30, ov: 2, rk: 2 });
    S.gdoor(K, 'front', 23, 0, 22, 17);
    S.win(K, 'left', -15, 0, 8, 7, 7, { rail: false });
  },
  low: K => { STL_BE.lowG(K, -15, 15, -23, 23, 20, 30, 'z', 2); },
});

// a two-car concrete block garage with a flat roof sloping to the back
bldDesign('me_garage_block', { area: 'metroeast', role: 'garage', w: 52, d: 50, h: 22, weight: 1.5,
  make: K => {
    const S = STL_BE, B = '#cfcabe';
    K.ring(K.rect(25, 24), 0, 19.5, B, 0);
    for (let y = 2.6; y < 19; y += 2.6) K.box(-25.4, y - 0.2, 23.8, 25.4, y + 0.2, 24.4, '#b8b4a8');
    S.slabZ(K, -26, 26, 25, 21, -25, 19.5, 1.2, 'roof', 'trim', 'trim:0.8');
    S.gdoor(K, 'front', 24.4, 0, 40, 17, { trim: B });
    S.door(K, 'right', 25, 10, 0, 8.5, 18, { col: 'trim:0.9' });
  },
  low: K => { STL_BE.lowF(K, -25, 25, -24, 24, 21, 0); },
});

// a small metal garden shed with sliding doors
bldDesign('me_shed', { area: 'metroeast', role: 'garage', w: 26, d: 22, h: 20, weight: 1,
  make: K => {
    const S = STL_BE, M = '#c8ccc8';
    K.ring(K.rect(12, 10), 0, 14, M, FACADE.ind);
    S.gable(K, { x0: -12, x1: 12, z0: -10, z1: 10, ye: 14, yr: 19.5, ov: 1, rk: 1, t: 1, roof: '#b8bcbc', edge: '#a8acac', under: '#a0a4a4', wall: M });
    K.wall([-9, 10.6], [9, 10.6], 0, 12, '#b0b6b4', FACADE.ind); K.box(-0.4, 0, 10, 0.4, 12, 11.2, '#8a908e');
  },
  low: K => { K.box(-12, 0, -10, 12, 18, 10, '#c8ccc8'); },
});
