// ---------- the city's buildings: north city and Midtown / the Central West End (designs for 08k_bld_kit.js; helper object, if any: STL_BN) ----------
// North city (Hyde Park, St. Louis Place, The Ville, College Hill, Walnut Park): red brick flats and row houses
// of 1860 to 1925, ornate mansions with turrets and stone arches, corner stores, churches, and many empty lots
// where houses have gone. Midtown and the Central West End: brick walk-ups with sun porches, courtyard
// apartments, private-place mansions, apartment hotels and 1960s condo towers, shop blocks on Euclid.
// Every design is drawn at its own size with its front (+z) toward the street; see the top of 08k_bld_kit.js.
// Scale: 2.6 units to a foot, a storey of these old brick buildings about 30 (their ceilings are high).

// The lot rules, tuned from the research (tools/area_styles.md):
// north city lots are 25 to 35 feet (65 to 91 units) with a few 45-foot four-family lots, a gangway of 0 to 6 feet
// between neighbours, front yards up to 20 feet; about a third of the lots are empty now (whole blocks in places
// keep only a few houses, others are nearly whole), and big untidy trees grow in the yards
Object.assign(BLD_AREA.northcity, { lot: [64, 118], gap: [3, 16], set: [6, 40], vacant: 0.32, yard: 1.3 });
// Midtown: apartment lots of 30 to 50 feet a gangway apart and private-place mansions on 75 to 100 foot lots far
// apart; front yards from a few steps (the apartment streets) to deep lawns (the private places)
Object.assign(BLD_AREA.midtown, { lot: [100, 236], gap: [6, 40], set: [10, 30], vacant: 0.03, yard: 1.4,
  palette: { wall: ['#8a4a36', '#7e3528', '#a65a3e', '#c2a27a', '#b8a48a', '#6b4a37', '#9c4a35', '#c8b79c', '#93503c'], trim: ['#e8e0cc', '#d9cfbb', '#efe8da', '#3f3c3a'], roof: ['#4a4744', '#5f6a6a', '#a54a35', '#3f3c3a', '#5a4a44'] } });

const STL_BN = {
  // fixed colours: glass, door wood, limestone, a darker rough stone, plywood boards, painted porch wood,
  // a grey porch floor, black iron, concrete, the dark of an empty window hole
  TAR: '#55514c', GL: '#1e2a36', WD: '#4b3324', ST: '#cfc6b0', STD: '#9a8b78', BD: '#9a8462', PW: '#dcd6c8', PF: '#7f776c', IR: '#2a2a2c', CO: '#a8a397', HOLE: '#17140f',
  up(K, y) { if (y > K.top) K.top = y; },
  // one triangle, facing toward want
  tri(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = [K.F * want[0], want[1], K.F * want[2]];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
    STL_BN.up(K, Math.max(a[1], b[1], c[1]));
  },
  // one flat four-cornered piece (corners in order round it), facing toward want
  quad(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), [K.F * want[0], want[1], K.F * want[2]], K.c(col), mat || 0);
    STL_BN.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // a flat outline (convex), filled as a fan from its first corner
  poly(K, pts, col, want, mat) { for (let i = 1; i + 1 < pts.length; i++) STL_BN.tri(K, pts[0], pts[i], pts[i + 1], col, want, mat); },
  // a wall face lying along an axis: 'f' the front at z = p, 'b' the back, 'r' the right side at x = p, 'l' the
  // left. at(u, o) is the plan point u along it (x on the front and back, z on the sides) and o out from it
  face(side, p) {
    if (side === 'f') return { n: [0, 1], s: 'n', at: (u, o) => [u, p + o] };
    if (side === 'b') return { n: [0, -1], s: 's', at: (u, o) => [u, p - o] };
    if (side === 'r') return { n: [1, 0], s: 'w', at: (u, o) => [p + o, u] };
    return { n: [-1, 0], s: 'e', at: (u, o) => [p - o, u] };
  },
  // a wall face from plan point a to plan point b, outside on the left of a to b seen from above with the
  // front toward you (as K.rect's edges run); u is measured from a
  face2(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, n = [-uz, ux];
    return { n, len, s: '', at: (u, o) => [a[0] + ux * u + n[0] * o, a[1] + uz * u + n[1] * o] };
  },
  // a flat piece on a face, its outline [u, y] points, standing out o
  flat(K, f, pts, o, col, mat) { STL_BN.poly(K, pts.map(([u, y]) => { const q = f.at(u, o); return [q[0], y, q[1]]; }), col, [f.n[0], 0, f.n[1]], mat); },
  // a rectangle on a face, centred at u, from y up h, w wide; arch puts a curved top on it (true a half circle,
  // a number squashes or stretches it: 0.4 a shallow segmental arch, 1.5 a pointed Gothic one)
  pane(K, f, u, y, w, h, o, col, mat, arch) {
    const pts = [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h]];
    if (arch) { const k = arch === true ? 1 : arch; for (let i = 1; i < 8; i++) { const a = i / 8 * Math.PI; pts.push([u + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2 * k]); } }
    pts.push([u - w / 2, y + h]);
    STL_BN.flat(K, f, pts, o, col, mat);
  },
  // a block standing out from a face: u0 to u1 along it, y0 to y1 up, o0 to o1 out (its face against the wall
  // is left out unless keep)
  bx(K, f, u0, u1, y0, y1, o0, o1, col, keep) { const a = f.at(u0, o0), b = f.at(u1, o1); K.box(a[0], y0, a[1], b[0], y1, b[1], col, 0, keep || o0 > 0.01 ? '' : f.s); },
  // a window on a face: its painted frame, the glass with a meeting rail across the middle (or boards over
  // it), a stone sill and a head over it. O: { fr frame colour, sill colour (null none), head 'flat' a stone
  // lintel, 'hood' a cast iron hood, 'arch' a brick or stone arch round a round-topped window, 'seg' a shallow
  // brick arch, 'none'; hc the head's colour, arch the glass's own curved top, board, hole (an empty opening),
  // mull (false: no meeting rail), split (vertical bars, for a wide window) }
  win(K, f, u, y, w, h, O) {
    const S = STL_BN; O = O || {};
    const fr = O.fr || 'trim', hc = O.hc || S.ST, ar = O.arch;
    if (O.head === 'arch' || O.head === 'seg') S.pane(K, f, u, y + h - 3, w + 7, 3, 0.15, hc, 0, O.head === 'seg' ? 0.45 : (ar || true));
    S.pane(K, f, u, y - 0.6, w + 2.6, h + 0.6, 0.35, O.hole ? S.HOLE : fr, 0, ar);
    if (O.board) S.pane(K, f, u, y + 0.4, w - 0.6, h - 0.8, 0.7, S.BD, 0, ar);
    else if (O.hole) S.pane(K, f, u, y + 0.4, w - 0.6, h - 0.8, 0.7, S.HOLE, 0, ar);
    else {
      S.pane(K, f, u, y + 0.4, w - 0.6, h - 0.8, 0.7, O.gl || S.GL, 3, ar);
      if (O.mull !== false) S.pane(K, f, u, y + h * 0.5 - 0.4, w - 0.6, 0.9, 1.0, fr);
      if (O.split) for (let k = 1; k < O.split; k++) S.pane(K, f, u - w / 2 + w * k / O.split - 0.4, y + 0.4, 0.8, h - 0.8, 1.0, fr);
    }
    if (O.sill !== null) S.bx(K, f, u - w / 2 - 1.6, u + w / 2 + 1.6, y - 2.2, y - 0.6, 0, 1.8, O.sill || S.ST);
    if (O.head === 'flat') S.bx(K, f, u - w / 2 - 1.8, u + w / 2 + 1.8, y + h + 0.3, y + h + 3.2, 0, 1.0, hc);
    else if (O.head === 'hood') {
      // (an Italianate cast iron hood: a moulded lintel with a little cap and ears)
      S.bx(K, f, u - w / 2 - 2.2, u + w / 2 + 2.2, y + h + 0.3, y + h + 3.6, 0, 1.6, hc);
      S.bx(K, f, u - w / 2 - 2.9, u + w / 2 + 2.9, y + h + 3.6, y + h + 4.6, 0, 2.4, hc);
    }
  },
  // a door: its frame, the wooden leaf with a glass light in it, a glass transom over it (arched with arch)
  door(K, f, u, y, w, h, O) {
    const S = STL_BN; O = O || {};
    const fr = O.fr || 'trim', ar = O.arch;
    S.pane(K, f, u, y, w + 3, h + 7, 0.35, fr, 0, ar);
    S.pane(K, f, u, y, w, h, 0.7, O.board ? S.BD : O.col || S.WD);
    if (!O.board && O.lite !== false) S.pane(K, f, u, y + h * 0.55, w * 0.55, h * 0.33, 1.0, S.GL, 3);
    S.pane(K, f, u, y + h + 1.2, w, 4.6, 0.7, O.board ? S.BD : S.GL, O.board ? 0 : 3, ar);
    if (O.head === 'flat') S.bx(K, f, u - w / 2 - 2.6, u + w / 2 + 2.6, y + h + 7, y + h + 10, 0, 1.2, O.hc || S.ST);
    else if (O.head === 'hood') { S.bx(K, f, u - w / 2 - 3.4, u + w / 2 + 3.4, y + h + 7, y + h + 10.5, 0, 2.2, O.hc || 'trim'); S.bx(K, f, u - w / 2 - 4, u + w / 2 + 4, y + h + 10.5, y + h + 11.6, 0, 3, O.hc || 'trim'); }
  },
  // steps up to a door: n steps rising to yTop, each run deep, w wide at u, out from the face; with cheek walls
  stoop(K, f, u, w, yTop, n, run, col, cheek) {
    const S = STL_BN;
    for (let k = 0; k < n; k++) S.bx(K, f, u - w / 2, u + w / 2, 0, yTop * (n - k) / n, 0, run * (k + 1), col);
    if (cheek) for (const s of [-1, 1]) { const a = u + s * w / 2, b = a + s * 2.2; S.bx(K, f, Math.min(a, b), Math.max(a, b), 0, yTop + 2.5, 0, run * n + 0.3, cheek); }
  },
  // the four walls of a block from x0 to x1 and z0 to z1 (z1 its front), from y0 to y1: the front with facade
  // ff, the others fs; skip names faces to leave out ('f', 'r', 'b', 'l')
  walls(K, x0, x1, z0, z1, y0, y1, c, ff, fs, Hw, skip) {
    const p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], nm = 'frbl';
    for (let i = 0; i < 4; i++) if (!skip || !skip.includes(nm[i])) K.wall(p[i], p[(i + 1) % 4], y0, y1, c, i === 0 ? ff : fs, Hw);
  },
  // a gable roof over x0..x1, z0..z1: eaves at y, the ridge h higher, running along 'x' or 'z'; ov how far the
  // eaves overhang, rk how far the roof runs past the gable ends; ends: the colour of the triangular gable walls
  // (null: none); lite leaves out the roof's underside and edges (for the far-off models)
  gable(K, x0, x1, z0, z1, y, h, along, rc, ends, ov, rk, lite) {
    const S = STL_BN, ax = along === 'x', M = (u, yy, v) => ax ? [u, yy, v] : [v, yy, u];
    const u0 = ax ? x0 : z0, u1 = ax ? x1 : z1, v0 = ax ? z0 : x0, v1 = ax ? z1 : x1, vc = (v0 + v1) / 2, hv = (v1 - v0) / 2, dr = ov * h / hv, t = 1.5;
    const under = K.shade(rc, 0.55);
    for (const sg of [-1, 1]) {
      const ve = sg > 0 ? v1 + ov : v0 - ov;
      const A = M(u0 - rk, y - dr, ve), B = M(u1 + rk, y - dr, ve), C = M(u1 + rk, y + h, vc), D = M(u0 - rk, y + h, vc);
      S.quad(K, A, B, C, D, rc, M(0, hv, sg * h));
      if (lite) continue;
      const lo = p => [p[0], p[1] - t, p[2]];
      S.quad(K, lo(A), lo(B), lo(C), lo(D), under, M(0, -hv, -sg * h));
      S.quad(K, A, B, lo(B), lo(A), K.shade(rc, 0.8), M(0, 0, sg));
      S.quad(K, A, D, lo(D), lo(A), K.shade(rc, 0.8), M(-1, 0, 0));
      S.quad(K, B, C, lo(C), lo(B), K.shade(rc, 0.8), M(1, 0, 0));
    }
    if (ends) for (const e of [u0, u1]) S.tri(K, M(e, y, v0), M(e, y, v1), M(e, y + h, vc), ends, M(e === u0 ? -1 : 1, 0, 0));
  },
  // a hipped roof over x0..x1, z0..z1 from eaves at y up h (to a ridge, or a point over a square), ov the
  // overhang; lite leaves out its underside
  hip(K, x0, x1, z0, z1, y, h, rc, ov, lite) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2, dr = ov * h / Math.min(w, d), r = Math.abs(w - d);
    const base = K.rect(w + ov, d + ov, cx, cz);
    const top = w >= d ? [[cx - r, cz], [cx + r, cz], [cx + r, cz], [cx - r, cz]] : [[cx, cz + r], [cx, cz + r], [cx, cz - r], [cx, cz - r]];
    K.loft(base, y - dr, top, y + h, rc);
    if (!lite && ov > 0.5) { K.ring(base, y - dr - 1.5, y - dr, K.shade(rc, 0.8), 0); K.cap(base, y - dr - 1.5, K.shade(rc, 0.55), false); }
  },
  // a mansard: steep slopes from the outline at y up h, stepping in by inset, with a flat top
  mansard(K, pts, y, h, inset, rc) { const g = K.grow(pts, -inset); K.loft(pts, y, g, y + h, rc); K.cap(g, y + h, K.shade(rc, 0.85)); },
  // a dormer standing on a roof: its front at zf, x wide w either side of x... from y up to its eaves at ye, back
  // dep into the roof; its roof 'gable' (hr high), 'hip', 'flat' or 'shed'; with a window
  dormer(K, x, zf, y, w, ye, hr, dep, wc, rc, kind, O) {
    const S = STL_BN, f = S.face('f', zf);
    K.box(x - w / 2, y, zf - dep, x + w / 2, ye, zf, wc, 0, 'b');
    if (kind === 'gable') S.gable(K, x - w / 2, x + w / 2, zf - dep, zf, ye, hr, 'z', rc, wc, 1.2, 1.2);
    else if (kind === 'hip') S.hip(K, x - w / 2, x + w / 2, zf - dep, zf, ye, hr, rc, 1.2);
    else { K.box(x - w / 2 - 1.2, ye, zf - dep, x + w / 2 + 1.2, ye + 1.8, zf + 1.4, rc); }
    const ww = Math.min(w - 4, (O && O.ww) || w * 0.55);
    S.win(K, f, x, y + 3, ww, ye - y - 6, Object.assign({ sill: null, head: 'none' }, O || {}));
  },
  // a corbelled brick cornice across a front at zf from x0 to x1, from y: brick courses stepping out, a row of
  // little blocks (dentils) between them and a cap (cap colour)
  corbel(K, x0, x1, zf, y, c, cap) {
    const S = STL_BN, f = S.face('f', zf), n = Math.max(3, Math.round((x1 - x0) / 5.2));
    S.bx(K, f, x0, x1, y, y + 2, 0, 1, c);
    for (let k = 0; k < n; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / n; S.bx(K, f, x - 1, x + 1, y + 2, y + 4.2, 0, 2.1, c); }
    S.bx(K, f, x0, x1, y + 4.2, y + 6, 0, 2.8, c);
    S.bx(K, f, x0, x1, y + 6, y + 7.6, 0, 3.6, cap || c);
  },
  // an Italianate bracketed cornice (wood or pressed tin): a frieze, n pairs of brackets and a moulded crown
  brackets(K, f, x0, x1, y, c, n) {
    const S = STL_BN;
    S.bx(K, f, x0, x1, y, y + 7, 0, 0.8, c);
    for (let k = 0; k < n; k++) { const x = x0 + 1.5 + (x1 - x0 - 3) * k / Math.max(1, n - 1); S.bx(K, f, x - 1.1, x + 1.1, y + 1.5, y + 9, 0, 4.4, K.shade(c, 0.92)); }
    S.bx(K, f, x0 - 0.5, x1 + 0.5, y + 9, y + 11.4, 0, 5.2, c);
    S.bx(K, f, x0 - 0.8, x1 + 0.8, y + 11.4, y + 12.4, 0, 5.8, K.shade(c, 1.05));
  },
  // a parapet round a flat roof's outline from y0 to y1 (its inside faces too) with a stone coping on top
  coping(K, pts, y0, y1, c, wc) {
    const S = STL_BN, g = K.grow(pts, 0.9), gi = K.grow(pts, -1.6), cc = c || S.ST, top = K.shade(cc, 1.06);
    K.ring(pts, y0, y1, wc || 'wall', 0); S.ringIn(K, gi, y0 - 1, y1, wc || 'wall:0.8');
    K.ring(g, y1, y1 + 1.5, cc, 0);
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; S.quad(K, [g[i][0], y1 + 1.5, g[i][1]], [g[j][0], y1 + 1.5, g[j][1]], [gi[j][0], y1 + 1.5, gi[j][1]], [gi[i][0], y1 + 1.5, gi[i][1]], top, [0, 1, 0]); }
    S.ringIn(K, gi, y1, y1 + 1.5, cc);
  },
  // the walls round an outline facing inward (the inside of a parapet)
  ringIn(K, pts, y0, y1, c) { const s = K.area(pts) > 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if (s) K.wall(p, q, y0, y1, c, 0); else K.wall(q, p, y0, y1, c, 0); } },
  // a thin bar lying flat on a face from (u0, y0) to (u1, y1), r either side, standing out o (a brace, a timber)
  bar(K, f, u0, y0, u1, y1, r, col, o) {
    const du = u1 - u0, dy = y1 - y0, l = Math.hypot(du, dy) || 1, pu = -dy / l * r, py = du / l * r;
    STL_BN.flat(K, f, [[u0 + pu, y0 + py], [u1 + pu, y1 + py], [u1 - pu, y1 - py], [u0 - pu, y0 - py]], o == null ? 0.9 : o, col);
  },
  // a little pseudo-random number from 0 to 1 for a whole number (the same every time)
  hash(x) { const s = Math.sin(x * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); },
  // painted lettering on a sign: a row of simple letter shapes (stems and bars) from u0 to u1, h tall at y
  letters(K, f, u0, u1, y, h, col, o, seed) {
    const S = STL_BN, n = Math.max(2, Math.round((u1 - u0) / (h * 0.85))), lw = (u1 - u0) / n, sw = Math.max(0.45, h * 0.15);
    for (let k = 0; k < n; k++) {
      const r = Math.floor(S.hash(k * 1.7 + (seed || 0)) * 7), a = u0 + k * lw + lw * 0.15, b = a + lw * 0.62, m = (a + b) / 2;
      if (r === 6 && k > 0 && k < n - 1) continue;
      S.pane(K, f, a + sw / 2, y, sw, h, o, col);
      if (r % 2 === 0) S.pane(K, f, m, y + h - sw, b - a, sw, o + 0.1, col);
      if (r === 1 || r === 4 || r === 5) S.pane(K, f, b - sw / 2, y, sw, h, o, col);
      if (r === 0 || r === 3 || r === 5) S.pane(K, f, m, y + h / 2 - sw / 2, b - a, sw, o + 0.1, col);
      if (r === 2 || r === 3 || r === 4) S.pane(K, f, m, y, b - a, sw, o + 0.1, col);
    }
  },
  // a pent roof of clay tile on brackets along a front at zf from x0 to x1: sloping down from y + h at the wall
  // to y at out in front, closed at its ends, with n brackets under it (the West End's false mansard)
  pent(K, x0, x1, zf, y, out, h, rc, n) {
    const S = STL_BN;
    S.quad(K, [x0, y, zf + out], [x1, y, zf + out], [x1, y + h, zf], [x0, y + h, zf], rc, [0, out, h]);
    S.quad(K, [x0, y - 1.4, zf + out], [x1, y - 1.4, zf + out], [x1, y, zf + out], [x0, y, zf + out], K.shade(rc, 0.75), [0, 0, 1]);
    S.quad(K, [x0, y - 1.4, zf + out], [x1, y - 1.4, zf + out], [x1, y + h - 1.4, zf], [x0, y + h - 1.4, zf], 'trim:0.8', [0, -out, -h]);
    for (const x of [x0, x1]) S.poly(K, [[x, y - 1.4, zf], [x, y - 1.4, zf + out], [x, y, zf + out], [x, y + h, zf]], K.shade(rc, 0.8), [x === x0 ? -1 : 1, 0, 0]);
    for (let k = 0; k < n; k++) { const x = x0 + 2 + (x1 - x0 - 4) * k / Math.max(1, n - 1); K.box(x - 1, y - 6, zf, x + 1, y - 1.4, zf + out - 1.2, 'trim'); }
  },
  // a stack of sun porches on the front: brick walls round each floor's porch from x0 to x1, standing out from
  // zf to z1, a low brick wall with a stone cap, then a ribbon of glass (glazed) or an open porch with a stone
  // balustrade and piers; floors is a list of [y0, y1]; a flat roof with a coping on top
  sunPorch(K, x0, x1, zf, z1, floors, glazed, col) {
    const S = STL_BN, c = col || 'wall', fr = S.face('f', z1), w = x1 - x0, top = floors[floors.length - 1][1];
    K.box(x0, 0, zf, x1, 4, z1, S.ST, 0, 'b');
    for (const s of [-1, 1]) { const x = s < 0 ? x0 : x1 - 4; K.box(x, 4, z1 - 4, x + 4, top, z1, c, 0, 'b'); K.box(x, 4, zf, x + 4, top, zf + 1.5, c, 0, 'b'); }
    for (const [y0, y1] of floors) {
      K.box(x0, y0, zf, x1, y0 + 2, z1, c);
      if (glazed) {
        K.box(x0 + 4, y0 + 2, z1 - 3, x1 - 4, y0 + 11, z1, c, 0, 'b');
        for (const s of [-1, 1]) K.box(s < 0 ? x0 : x1 - 3, y0 + 2, zf, s < 0 ? x0 + 3 : x1, y0 + 11, z1 - 4, c);
        K.box(x0 + 3.6, y0 + 11, z1 - 3.4, x1 - 3.6, y0 + 12.4, z1 + 0.6, S.ST);
        S.win(K, fr, (x0 + x1) / 2, y0 + 12.4, w - 9, y1 - y0 - 17, { sill: null, head: 'none', mull: false, split: Math.max(2, Math.round((w - 9) / 7)) });
        for (const s of [-1, 1]) S.win(K, S.face(s < 0 ? 'l' : 'r', s < 0 ? x0 : x1), (zf + z1) / 2 + 1, y0 + 12.4, z1 - zf - 8, y1 - y0 - 17, { sill: null, head: 'none', mull: false, split: 2 });
        K.box(x0 + 4, y1 - 4.6, z1 - 3, x1 - 4, y1, z1, c, 0, 'b');
      } else {
        K.box(x0 + 4, y0 + 9, z1 - 2.6, x1 - 4, y0 + 10.6, z1 - 0.2, S.ST);
        S.pickets(K, x0 + 6, x1 - 6, z1 - 1.4, y0 + 2, y0 + 9, 4.2, 0.8, S.ST);
        K.box(x0 + 4, y1 - 5, z1 - 3, x1 - 4, y1, z1, c, 0, 'b');
        S.pane(K, S.face('f', zf + 1.6), (x0 + x1) / 2, y0 + 3, w * 0.4, 20, 0.2, S.GL, 3);
      }
    }
    K.box(x0 - 0.8, top, zf, x1 + 0.8, top + 1.6, z1 + 0.8, S.ST);
  },
  // a stone coping along the top of a wall run from (x0, z0) to (x1, z1) at y (a parapet's cap)
  cope(K, x0, z0, x1, z1, y, c) { K.box(Math.min(x0, x1) - 0.8, y, Math.min(z0, z1) - 0.8, Math.max(x0, x1) + 0.8, y + 1.4, Math.max(z0, z1) + 0.8, c || STL_BN.ST); },
  // a brick chimney from y0 to y1 at (x, z), w by d, with a cap
  chimney(K, x, z, y0, y1, w, d, c) {
    K.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, c || 'wall:0.9', 0, 'b');
    K.box(x - w / 2 - 0.8, y1, z - d / 2 - 0.8, x + w / 2 + 0.8, y1 + 1.6, z + d / 2 + 0.8, c || 'wall:0.8');
    K.box(x - w / 2 + 1, y1 + 1.6, z - d / 2 + 1, x + w / 2 - 1, y1 + 3, z + d / 2 - 1, '#3a3532');
  },
  // a row of square posts or pickets along x from x0 to x1 at z, every step, r thick, from y0 to y1
  pickets(K, x0, x1, z, y0, y1, step, r, c) { const n = Math.max(1, Math.round((x1 - x0) / step)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n; K.box(x - r, y0, z - r, x + r, y1, z + r, c, 0, 'tb'); } },
  picketsZ(K, z0, z1, x, y0, y1, step, r, c) { const n = Math.max(1, Math.round(Math.abs(z1 - z0) / step)); for (let k = 0; k <= n; k++) { const z = z0 + (z1 - z0) * k / n; K.box(x - r, y0, z - r, x + r, y1, z + r, c, 0, 'tb'); } },
  // a railing along x (or z with alongZ) at height y: a top rail, a bottom rail and pickets
  rail(K, a0, a1, at, y, h, c, alongZ, step) {
    const S = STL_BN, st = step || 4.4;
    if (!alongZ) { K.box(a0, y + h - 1.4, at - 0.9, a1, y + h, at + 0.9, c); K.box(a0, y + 1.2, at - 0.6, a1, y + 2.2, at + 0.6, c); S.pickets(K, a0 + 2.5, a1 - 2.5, at, y + 2.2, y + h - 1.4, st, 0.4, c); }
    else { K.box(at - 0.9, y + h - 1.4, a0, at + 0.9, y + h, a1, c); K.box(at - 0.6, y + 1.2, a0, at + 0.6, y + 2.2, a1, c); S.picketsZ(K, a0 + 2.5, a1 - 2.5, at, y + 2.2, y + h - 1.4, st, 0.4, c); }
  },
  // a wooden back porch across the back of a city flat, from x0 to x1, between the porch's outer edge z0 and
  // the back wall z1: posts, a deck at each height in decks with a railing, a stair down to the yard at the
  // x1 end, and a roof at yTop
  backPorch(K, x0, x1, z0, z1, decks, yTop) {
    const S = STL_BN, W = S.PW, Wd = '#b9b2a2', zo = z0 + 1.4;
    for (const x of [x0 + 1.4, (x0 + x1) / 2, x1 - 1.4]) K.box(x - 1.3, 0, zo - 1.3, x + 1.3, yTop, zo + 1.3, W, 0, 'b');
    for (const y of decks) {
      K.box(x0, y - 1.8, z0, x1, y, z1 - 0.6, Wd);
      S.rail(K, x0 + 2.7, x1 - 2.7, z0 + 0.9, y, 11, W, false, 6.5);
      S.rail(K, z0 + 2.7, z1 - 1, x0 + 0.9, y, 11, W, true, 6.5);
      S.rail(K, z0 + 2.7, z1 - 1, x1 - 0.9, y, 11, W, true, 6.5);
    }
    // the stair: treads stepping down from the first deck toward the left, along the outer edge
    const y1 = decks[0], n = Math.max(3, Math.round(y1 / 5.5)), run = Math.min(3.4, (x1 - x0 - 8) / n), xs = x1 - 4;
    for (let k = 1; k <= n; k++) { const x = xs - k * run, yy = y1 * (1 - k / (n + 1)); K.box(x, yy - 1, z0 + 2.6, x + run + 0.6, yy, z0 + 9.4, Wd, 0, 'b'); }
    K.strut([xs, y1, z0 + 2.2], [xs - (n + 1) * run, 0, z0 + 2.2], 0.6, W); K.strut([xs, y1, z0 + 9.8], [xs - (n + 1) * run, 0, z0 + 9.8], 0.6, W);
    K.box(x0 - 0.6, yTop, z0 - 1.2, x1 + 0.6, yTop + 1.8, z1 - 0.6, 'roof:0.9');
  },
  // a shopfront on a face from u0 to u1, from y0 up to y1: a panelled base, big plate glass with mullions, a
  // glass transom band, and a door at du (null: none) set back in its own frame
  shop(K, f, u0, u1, y0, y1, c, du, O) {
    const S = STL_BN; O = O || {};
    const gl = O.gl || S.GL, n = Math.max(1, Math.round((u1 - u0) / 18));
    S.bx(K, f, u0, u1, y0, y0 + 5, 0, 1.2, c);
    S.pane(K, f, (u0 + u1) / 2, y0 + 5, u1 - u0, y1 - y0 - 5, 0.3, c);
    S.pane(K, f, (u0 + u1) / 2, y0 + 5.5, u1 - u0 - 2, y1 - y0 - 13, 0.7, gl, O.mat == null ? 3 : O.mat);
    S.pane(K, f, (u0 + u1) / 2, y1 - 6.5, u1 - u0 - 2, 5, 0.7, O.tgl || S.GL, 3);
    S.bx(K, f, u0, u1, y1 - 7.5, y1 - 6.5, 0, 1.2, c);
    for (let k = 0; k <= n; k++) { const u = u0 + 0.6 + (u1 - u0 - 1.2) * k / n; S.bx(K, f, u - 0.6, u + 0.6, y0 + 5, y1 - 1, 0, 1.2, c); }
    if (du != null) { S.pane(K, f, du, y0, 10, 21, 1.4, c); S.pane(K, f, du, y0 + 0.5, 8.4, 20, 1.8, O.dc || S.WD); S.pane(K, f, du, y0 + 6, 5.2, 12, 2.2, S.GL, 3); }
  },
  // the walls of a plain far-off block with its windows painted on, and a flat roof
  lowBox(K, x0, x1, z0, z1, y0, y1, c, fac, rc) { const p = K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2); K.ring(p, y0, y1, c, fac == null ? FACADE.house : fac, y1 + 8); if (rc) K.cap(p, y1, rc); },
};

// ================= north city =================

// The two-family flat: the commonest building of the old city. Two storeys of red brick on a narrow lot, two
// front doors side by side up a short stone stoop (one for each flat), segmental arched windows, a corbelled
// brick cornice under a parapet hiding a roof that slopes to the back, and a wooden two-level back porch.
bldDesign('nc_two_family', { area: 'northcity', w: 66, d: 104, h: 75, weight: 4,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 15, y1 = 36, y2 = 66;
    // the brick box (the sides' and back's windows painted on) and its roof, just under the wall tops
    S.walls(K, -hw, hw, zb, zf, 0, y2, 'wall', 0, FACADE.house, y2 + 8);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), y2 - 0.8, 'roof');
    const f = S.face('f', zf);
    // a rough stone foundation along the front, and a stone band at the upper floor
    S.bx(K, f, -hw, hw, 0, 5, 0, 0.8, S.STD);
    S.bx(K, f, -hw, hw, y1 - 1.6, y1, 0, 1, S.ST);
    // the front parapet and the low side parapets stepping back along the party walls
    S.bx(K, f, -hw, hw, y2, 74, -2, 0, 'wall');
    S.cope(K, -hw, zf - 2, hw, zf - 0.6, 74, 'trim');
    for (const s of [-1, 1]) K.box(s * hw - (s > 0 ? 1.6 : 0), y2, zb, s * hw + (s < 0 ? 1.6 : 0), y2 + 3.5, zf - 2, 'wall', 0, 'b');
    S.corbel(K, -hw, hw, zf, 64.5, 'wall', 'trim');
    // the ground floor: two doors in the middle under one stone lintel, a window each side
    for (const u of [-5.6, 5.6]) S.door(K, f, u, 5, 8.6, 21, { arch: false });
    S.bx(K, f, -13, 13, 33, 35, 0, 1.4, S.ST);
    for (const u of [-21, 21]) S.win(K, f, u, 10, 10.5, 20, { head: 'seg', hc: 'wall:0.82' });
    // the upper floor: four windows
    for (const u of [-21, -6.8, 6.8, 21]) S.win(K, f, u, 41, 9, 18.5, { head: 'seg', hc: 'wall:0.82' });
    S.stoop(K, f, 0, 22, 5, 2, 3, S.ST, S.ST);
    // chimneys on the party walls
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 3.5), -4, y2 - 2, 84, 5, 8);
    // the back porch and a back door
    S.backPorch(K, -hw + 1, hw - 1, -hd + 1, zb, [y1], y2 - 2);
    S.door(K, S.face('b', zb), 12, 4, 8, 20, { lite: false });
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 15;
    S.lowBox(K, -hw, hw, zb, zf, 0, 66, 'wall', FACADE.house, 'roof');
    K.box(-hw, 66, zf - 2, hw, 74, zf + 2.5, 'wall', 0, 'b');
    K.box(-hw + 1, 0, -hd + 1, hw - 1, 64, zb, STL_BN.PW, 0, 'bn');
  },
});

// The Romanesque mansion of St. Louis Place and Lewis Place: red brick over a rough stone base, a round turret
// with a steep cone at the front corner, a big front gable, a deep round stone arch over the entry, banded
// arched windows and a steep hipped slate roof with tall chimneys.
bldDesign('nc_romanesque', { area: 'northcity', w: 86, d: 112, h: 104, weight: 0.9,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 20, zb = -hd + 4, ye = 66, stone = '#a48d74', f = S.face('f', zf);
    // the main block: a rough stone base course, brick above, stone bands at the floors
    S.walls(K, -hw + 2, hw - 2, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(hw - 1.2, (zf - zb) / 2 + 0.8, 0, (zf + zb) / 2), 0, 9, stone, 0);
    K.band(K.rect(hw - 2, (zf - zb) / 2, 0, (zf + zb) / 2), 36, 2.2, 1, S.ST);
    S.hip(K, -hw + 2, hw - 2, zb, zf, ye, 40, 'roof', 2.4);
    // the front bay on the right with its own steep gable to the street
    const bx0 = 4, bx1 = hw - 2, bz = zf + 9, fb = S.face('f', bz);
    S.walls(K, bx0, bx1, zf - 1, bz, 0, ye, 'wall', 0, FACADE.plain, ye + 8, 'b');
    K.ring(K.rect((bx1 - bx0) / 2 + 0.8, 5.3, (bx0 + bx1) / 2, bz - 4.5), 0, 9, stone, 0);
    S.bx(K, fb, bx0, bx1, 36, 38.2, 0, 1, S.ST);
    S.gable(K, bx0, bx1, zf - 22, bz, ye, 34, 'z', 'roof', 'wall', 2, 2.5);
    // the gable's windows: three round-arched lights in a stone frame, and a stone band under them
    S.bx(K, fb, bx0, bx1, ye - 1, ye + 1.5, 0, 1.4, S.ST);
    for (const u of [-6.5, 0, 6.5]) S.win(K, fb, (bx0 + bx1) / 2 + u, ye + 6, 5, 11, { arch: true, sill: null, head: 'none' });
    S.bx(K, fb, (bx0 + bx1) / 2 - 11, (bx0 + bx1) / 2 + 11, ye + 4, ye + 5.6, 0, 1.6, S.ST);
    // the bay's windows: a wide arched window on the ground floor in a stone arch, a pair over it
    const bc = (bx0 + bx1) / 2;
    S.win(K, fb, bc, 13, 20, 14, { arch: true, head: 'arch', hc: stone, split: 2 });
    for (const u of [-7, 7]) S.win(K, fb, bc + u, 42, 9, 18, { head: 'flat' });
    // the round turret at the front left corner: eight sides, a window on each front face per floor, a steep
    // cone and a finial
    const tx = -hw + 15, tz = zf + 3, tr = 14.5, oct = K.ngon(tr, 8, tx, tz, Math.PI / 8);
    K.ring(oct, 0, 86, 'wall', 0);
    K.ring(K.grow(oct, 0.8), 0, 9, stone, 0);
    for (const y of [36, 66]) K.band(oct, y, 2.2, 1, S.ST);
    K.cone(tx, 86, tz, tr + 2.5, 44, 'roof', 8);
    K.band(oct, 84, 2.4, 2.4, 'trim');
    K.cyl(tx, 130, tz, 0.8, 9, S.IR, 6);
    for (let k = 0; k < 8; k++) {
      const a = oct[(k + 1) % 8], b = oct[k], mid = [(a[0] + b[0]) / 2 - tx, (a[1] + b[1]) / 2 - tz];
      if (mid[1] < -2) continue;
      const fo = S.face2(a, b), len = fo.len;
      for (const [y, h] of [[13, 17], [42, 17], [70, 9]]) S.win(K, fo, len / 2, y, 5.6, h, { sill: S.ST, head: 'none', mull: y < 60 });
    }
    // the entry between the turret and the bay: a deep round arch of rough stone with the door inside
    const ex = (-hw + 30 + bx0) / 2;
    S.pane(K, f, ex, 9, 24, 14, 0.2, stone, 0, true);
    S.pane(K, f, ex, 9, 17, 14, 0.5, '#2c2420', 0, true);
    S.door(K, f, ex, 9, 9, 20, { fr: '#2c2420', arch: true });
    S.stoop(K, f, ex, 22, 9, 4, 3, stone, stone);
    // the upper floor over the entry: a pair of windows
    for (const u of [-5, 5]) S.win(K, f, ex + u, 42, 7.5, 18, { head: 'flat' });
    // the hip roof's dormer over the entry, and tall chimneys
    S.dormer(K, ex, zf - 6, ye + 8, 14, ye + 22, 8, 16, 'wall', 'roof', 'gable');
    S.chimney(K, hw - 6, -16, 80, 124, 7, 9);
    S.chimney(K, -hw + 7, -30, 74, 116, 7, 9);
    // a small back porch with steps
    K.box(-12, 0, -hd, 12, 8, zb, S.STD); K.box(-12, 8, -hd, 12, 9.5, zb, S.PF);
    S.door(K, S.face('b', zb), 0, 9, 8.5, 20, {});
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 20, zb = -hd + 4;
    S.lowBox(K, -hw + 2, hw - 2, zb, zf + 9, 0, 66, 'wall', FACADE.house);
    S.hip(K, -hw + 2, hw - 2, zb, zf, 66, 40, 'roof', 2.4, true);
    S.gable(K, 4, hw - 2, zf - 22, zf + 9, 66, 34, 'z', 'roof', 'wall', 2, 2.5, true);
    const oct = K.ngon(14.5, 8, -hw + 15, zf + 3, Math.PI / 8); K.ring(oct, 0, 86, 'wall', 0); K.cone(-hw + 15, 86, zf + 3, 17, 44, 'roof', 8);
  },
});

// The Second Empire town house of Hyde Park: two tall storeys of brick over a raised stone basement, a side-hall
// door up a high stoop, tall narrow windows under cast iron hoods, a bracketed cornice, and a steep slate
// mansard with arched dormers; a lower two-storey ell behind.
bldDesign('nc_second_empire', { area: 'northcity', w: 68, d: 104, h: 104, weight: 1.4,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 10, zm = -18, yb = 9, ye = 68, f = S.face('f', zf);
    // the main block to the cornice, its stone basement, and the mansard on it
    S.walls(K, -hw, hw, zm, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(hw + 0.8, (zf - zm) / 2 + 0.8, 0, (zf + zm) / 2), 0, yb, S.ST, 0);
    for (let k = 0; k < 3; k++) S.win(K, f, -24 + k * 15, 2, 7, 5, { sill: null, head: 'none', mull: false });
    S.brackets(K, f, -hw, hw, ye, 'trim', 9);
    K.ring(K.rect(hw, (zf - zm) / 2, 0, (zf + zm) / 2), ye, ye + 7, 'trim', 0); K.band(K.rect(hw, (zf - zm) / 2, 0, (zf + zm) / 2), ye + 8.6, 3.2, 4.8, 'trim');
    S.mansard(K, K.rect(hw + 0.5, (zf - zm) / 2 + 0.5, 0, (zf + zm) / 2), ye + 12.4, 26, 7, 'roof');
    // ironwork cresting along the top of the mansard
    K.box(-hw + 7, ye + 38.4, zf - 6.6, hw - 7, ye + 41, zf - 6.2, S.IR);
    // the ell behind, lower, with its windows painted on
    S.walls(K, -hw, hw - 16, -hd + 2, zm, 0, 64, 'wall', 0, FACADE.house, 72, 'f');
    K.cap(K.rect((2 * hw - 16) / 2, (zm + hd - 2) / 2, -8, (zm - hd + 2) / 2), 63.4, 'roof');
    S.cope(K, -hw, -hd + 2, hw - 16, -hd + 3.2, 63.4, 'trim');
    // the front: a side-hall door on the right up a high stoop, two tall windows beside it; three above
    S.door(K, f, 22, yb, 9.5, 25, { arch: true, head: 'hood', hc: 'trim' });
    S.stoop(K, f, 22, 13, yb, 4, 2.6, S.ST, S.ST);
    K.box(14.4, yb + 2.5, zf, 15.2, yb + 13, zf + 10.4, S.IR); K.box(28.8, yb + 2.5, zf, 29.6, yb + 13, zf + 10.4, S.IR);
    for (const u of [-21, -5]) S.win(K, f, u, 14, 9.5, 26, { head: 'hood', hc: 'trim' });
    for (const u of [-21, -5, 22]) S.win(K, f, u, 44, 9, 20, { head: 'hood', hc: 'trim' });
    // the mansard's dormers: round-topped windows under curved hoods, standing out of the slope
    for (const u of [-18, 0, 18]) {
      const zd = zf + 1.5, fd = S.face('f', zd);
      K.box(u - 6, ye + 13, zd - 10, u + 6, ye + 26, zd, 'trim', 0, 'b');
      S.pane(K, fd, u, ye + 25, 13.4, 1, 0.3, 'trim:1.05', 0, 0.7);
      K.box(u - 6.8, ye + 26, zd - 10, u + 6.8, ye + 30, zd + 1.2, 'roof:0.9');
      S.win(K, fd, u, ye + 15, 6.4, 8, { arch: true, sill: null, head: 'none', fr: 'trim:0.85' });
    }
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 4), -6, ye + 20, ye + 52, 5, 9);
    S.door(K, S.face('b', -hd + 2), -18, 2, 8, 20, { lite: false });
    S.stoop(K, S.face('b', -hd + 2), -18, 10, 2, 1, 1.8, S.CO);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 10, zm = -18;
    S.lowBox(K, -hw, hw, zm, zf, 0, 68, 'wall', FACADE.house);
    K.box(-hw - 1, 68, zm - 1, hw + 1, 80, zf + 4, 'trim', 0, 'b');
    S.mansard(K, K.rect(hw + 0.5, (zf - zm) / 2 + 0.5, 0, (zf + zm) / 2), 80, 26, 7, 'roof');
    S.lowBox(K, -hw, hw - 16, -hd + 2, zm, 0, 64, 'wall', FACADE.house, 'roof');
  },
});

// A pair of attached row houses: two plain brick two-storey houses under one flat roof, each with its own door
// at its outer side up two steps, brick segmental arches over the windows and a shared corbelled cornice, a
// pilaster between them; one-storey kitchens behind.
bldDesign('nc_rowpair', { area: 'northcity', w: 82, d: 96, h: 66, weight: 1.6,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 5, zb = -hd + 22, ye = 60, f = S.face('f', zf);
    S.walls(K, -hw, hw, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), ye - 0.8, 'roof');
    S.bx(K, f, -hw, hw, ye, 66, -2, 0, 'wall');
    S.cope(K, -hw, zf - 2, hw, zf - 0.6, 66, 'wall:0.75');
    S.corbel(K, -hw, hw, zf, 57.5, 'wall', 'wall:0.85');
    S.bx(K, f, -hw, hw, 0, 3.5, 0, 0.8, S.STD);
    S.bx(K, f, -1.8, 1.8, 3.5, 57.5, 0, 1.2, 'wall:0.9');
    for (const s of [-1, 1]) {
      // each house: a door at its outer end, two windows on the ground floor and three above
      const u = (x) => s * x;
      S.door(K, f, u(32), 3.5, 8.4, 21, { head: 'none' });
      S.pane(K, f, u(32), 31, 13, 4, 0.15, 'wall:0.8', 0, 0.45);
      S.stoop(K, f, u(32), 12, 3.5, 2, 2.4, S.CO);
      for (const x of [19, 7]) S.win(K, f, u(x), 9, 8.5, 19, { head: 'seg', hc: 'wall:0.8' });
      for (const x of [32, 19, 7]) S.win(K, f, u(x), 37, 8.5, 17, { head: 'seg', hc: 'wall:0.8' });
      // the kitchen behind, one storey with a lean-to roof and a back door
      const x0 = s < 0 ? -hw + 2 : 3, x1 = s < 0 ? -3 : hw - 2;
      S.walls(K, x0, x1, -hd + 1, zb, 0, 28, 'wall', 0, FACADE.house, 36, 'f');
      S.quad(K, [x0 - 0.5, 28, -hd], [x1 + 0.5, 28, -hd], [x1 + 0.5, 34, zb], [x0 - 0.5, 34, zb], 'roof', [0, 1, -0.2]);
      S.poly(K, [[x0, 28, -hd + 1], [x0, 28, zb], [x0, 34, zb]], 'wall', [-1, 0, 0]); S.poly(K, [[x1, 28, -hd + 1], [x1, 28, zb], [x1, 34, zb]], 'wall', [1, 0, 0]);
      S.door(K, S.face('b', -hd + 1), (x0 + x1) / 2 + s * 6, 1, 8, 19, { lite: false });
      S.chimney(K, s * (hw - 3.5), zb + 10, ye - 2, 74, 5, 7);
    }
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 5, zb = -hd + 22;
    S.lowBox(K, -hw, hw, zb, zf, 0, 60, 'wall', FACADE.house, 'roof');
    K.box(-hw, 60, zf - 2, hw, 66, zf + 3, 'wall', 0, 'b');
    S.lowBox(K, -hw + 2, hw - 2, -hd + 1, zb, 0, 30, 'wall', FACADE.house, 'roof');
  },
});

// The brick bungalow of Walnut Park: one storey on a raised brick base, a side-gabled roof with a wide shed
// dormer, a full-width front porch on square brick piers under its own low hipped roof, a chimney up the side.
bldDesign('nc_bungalow', { area: 'northcity', w: 76, d: 104, h: 58, weight: 1.6,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 3, x1 = hw - 3, zf = hd - 30, zb = -hd + 4, ye = 34, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.7, (zf - zb) / 2 + 0.7, 0, (zf + zb) / 2), 0, 6, 'wall:0.8', 0);
    // the roof, ridge along the front; its slope, for the dormer
    const zc = (zf + zb) / 2, hv = (zf - zb) / 2, rh = 24, sl = rh / hv;
    S.gable(K, x0, x1, zb, zf, ye, rh, 'x', 'roof', 'wall', 2.6, 2.4);
    // the shed dormer: three windows in a row, its roof sloping back gently into the main roof
    const dz = zf - 12, dyb = ye + 12 * sl - 2, dyt = dyb + 14, dzb = zc + 2, fd = S.face('f', dz);
    K.box(-16, dyb, dzb, 16, dyt, dz, 'wall', 0, 'b');
    S.quad(K, [-17.5, dyt, dz + 2], [17.5, dyt, dz + 2], [17.5, ye + rh - 1, dzb], [-17.5, ye + rh - 1, dzb], 'roof', [0, 1, 0.2]);
    for (const s of [-1, 1]) S.poly(K, [[s * 16, dyt, dz], [s * 16, ye + rh - 1, dzb], [s * 16, dyt, dzb]], 'wall', [s, 0, 0]);
    for (const u of [-9, 0, 9]) S.win(K, fd, u, dyb + 3, 6.5, 8.5, { sill: null, head: 'none', mull: false });
    // the front: a door, and a wide window of three lights each side
    S.door(K, f, -6, 6, 9, 21, { head: 'none' });
    for (const u of [-23, 15]) S.win(K, f, u, 11, 18, 16, { split: 3, mull: false, head: 'flat' });
    // the porch: a brick base, four square piers, a beam, a low hipped roof, a few steps
    const pz = hd - 9, pf = 6;
    K.box(x0, 0, zf, x1, pf - 1.2, pz, 'wall:0.85', 0, 'b'); K.box(x0, pf - 1.2, zf, x1, pf, pz, S.PF);
    for (const x of [x0 + 3, -16, 4, x1 - 3]) { K.box(x - 3, pf, pz - 6, x + 3, pf + 9, pz, 'wall:0.9'); K.box(x - 3.4, pf + 9, pz - 6.4, x + 3.4, pf + 10.4, pz + 0.4, S.ST); K.box(x - 1.8, pf + 10.4, pz - 4.8, x + 1.8, 29, pz - 1.2, 'trim'); }
    K.box(x0 - 0.5, 29, pz - 6.5, x1 + 0.5, 32.5, pz + 0.5, 'trim');
    S.hip(K, x0 - 0.5, x1 + 0.5, zf - 1, pz + 0.5, 32.5, 7, 'roof', 2);
    S.rail(K, x0 + 6, -19, pz - 3, pf, 8, 'trim'); S.rail(K, 7, x1 - 6, pz - 3, pf, 8, 'trim');
    S.stoop(K, S.face('f', pz), -6, 16, pf, 3, 3, S.CO, 'wall:0.85');
    // the chimney up the right side wall, and a back door with steps
    K.box(x1, 0, zc - 4, x1 + 2.8, ye + rh + 6, zc + 4, 'wall:0.9'); K.box(x1 - 0.4, ye + rh + 6, zc - 4.6, x1 + 3.4, ye + rh + 7.6, zc + 4.6, 'wall:0.8');
    S.door(K, S.face('b', zb), 14, 6, 8, 19, { lite: false });
    S.stoop(K, S.face('b', zb), 14, 10, 6, 2, 1.9, S.CO);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 3, x1 = hw - 3, zf = hd - 30, zb = -hd + 4;
    S.lowBox(K, x0, x1, zb, zf, 0, 34, 'wall', FACADE.house);
    S.gable(K, x0, x1, zb, zf, 34, 24, 'x', 'roof', 'wall', 2.6, 2.4, true);
    K.box(x0, 0, zf, x1, 29, hd - 9, 'wall:0.85', 0, 'bn');
    S.hip(K, x0 - 0.5, x1 + 0.5, zf - 1, hd - 8.5, 29, 7, 'roof', 0, true);
  },
});

// The four-family flat: a wide two-storey brick building for four households, two entrances each with a pair
// of doors under a little columned portico with a railing on its roof, two-storey bays at the ends, stone
// bands, a corbelled cornice and a raised stepped panel in the middle of the parapet.
bldDesign('nc_four_family', { area: 'northcity', w: 112, d: 100, h: 76, weight: 1.1,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 12, zb = -hd + 15, ye = 66, f = S.face('f', zf);
    S.walls(K, -hw, hw, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), ye - 0.8, 'roof');
    S.bx(K, f, -hw, hw, 0, 5, 0, 0.8, S.STD);
    S.bx(K, f, -hw, hw, ye, 75, -2, 0, 'wall');
    S.cope(K, -hw, zf - 2, hw, zf - 0.6, 75, 'trim');
    // the stepped panel over the middle with a name stone
    S.bx(K, f, -16, 16, 75, 84, -2, 0, 'wall'); S.cope(K, -16, zf - 2, 16, zf - 0.6, 84, 'trim');
    S.bx(K, f, -8, 8, 84, 89, -2, 0, 'wall'); S.cope(K, -8, zf - 2, 8, zf - 0.6, 89, 'trim');
    S.pane(K, f, 0, 76, 16, 5, 0.5, S.ST);
    S.corbel(K, -hw, hw, zf, 65, 'wall', 'trim');
    // the end bays, standing out 5 with three windows on each floor
    for (const s of [-1, 1]) {
      const a = s < 0 ? -hw : hw - 26, b = a + 26, zbay = zf + 5, fb = S.face('f', zbay);
      S.walls(K, a, b, zf - 1, zbay, 0, 64.5, 'wall', 0, FACADE.plain, 70, 'b');
      K.cap(K.rect(13, 3, (a + b) / 2, zf + 2), 64.5, 'wall:0.8');
      S.bx(K, fb, a, b, 0, 5, 0, 0.8, S.STD);
      S.bx(K, fb, a, b, 34.5, 36.3, 0, 1, S.ST); S.bx(K, fb, a, b, 63, 65, 0, 1.6, 'trim');
      for (const x of [-8, 0, 8]) { S.win(K, fb, (a + b) / 2 + x, 10, 6.6, 20, { head: 'flat' }); S.win(K, fb, (a + b) / 2 + x, 41, 6.6, 18, { head: 'flat' }); }
    }
    S.bx(K, f, -hw + 26, hw - 26, 34.5, 36.3, 0, 1, S.ST);
    // the two entrances: paired doors, a portico of two columns with a flat roof and a railing on it
    for (const s of [-1, 1]) {
      const u = s * 15;
      for (const d of [-5.2, 5.2]) S.door(K, f, u + d, 5, 8, 20, { head: 'none' });
      const pz = zf + 9;
      K.box(u - 12, 0, zf, u + 12, 5, pz, S.ST, 0, 'b');
      for (const d of [-9.5, 9.5]) { K.box(u + d - 2.2, 5, pz - 4.2, u + d + 2.2, 7, pz + 0.2, '#e6e0d2'); K.box(u + d - 1.5, 7, pz - 3.5, u + d + 1.5, 29.5, pz - 0.5, '#e6e0d2', 0, 'tb'); K.box(u + d - 2.2, 29.5, pz - 4.2, u + d + 2.2, 31, pz + 0.2, '#e6e0d2'); }
      K.box(u - 12.5, 31, zf, u + 12.5, 35, pz + 0.5, 'trim'); K.box(u - 13, 35, zf, u + 13, 36.2, pz + 1, 'trim:1.05');
      S.rail(K, u - 11, u + 11, pz - 0.5, 36.2, 9, 'trim');
      S.stoop(K, S.face('f', pz), u, 14, 5, 2, 1.9, S.ST);
      // the upper floor over each entrance: a pair of windows (one opening onto the portico roof)
      for (const d of [-5, 5]) S.win(K, f, u + d, 41, 7, 18, { head: 'flat' });
    }
    S.win(K, f, 0, 10, 7, 18, { head: 'flat' }); S.win(K, f, 0, 41, 7, 18, { head: 'flat' });
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 4), -6, ye - 2, 86, 5, 8);
    S.backPorch(K, -hw + 1, hw - 1, -hd + 1, zb, [36], 64);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 12, zb = -hd + 15;
    S.lowBox(K, -hw, hw, zb, zf + 5, 0, 66, 'wall', FACADE.house, 'roof');
    K.box(-hw, 66, zf - 2, hw, 75, zf + 3, 'wall', 0, 'b');
    K.box(-16, 75, zf - 2, 16, 84, zf + 1, 'wall', 0, 'b');
    K.box(-hw + 1, 0, -hd + 1, hw - 1, 64, zb, STL_BN.PW, 0, 'bn');
  },
});

// The frame cottage: a small one-and-a-half storey wooden house with its gable to the street, lap siding painted
// a light colour, a shed-roofed front porch on turned posts, on a low brick foundation. Older parts of north
// city still have a few among the brick.
bldDesign('nc_frame_cottage', { area: 'northcity', w: 56, d: 92, h: 56, weight: 0.9,
  palette: { wall: ['#e8e4da', '#c9cbc6', '#e2d5a8', '#b9c4a6', '#b8c6cf', '#8f9ea8', '#d8c8b4'], trim: ['#f2efe6', '#f4f0e6', '#3a3a38'], roof: ['#5a5a5c', '#4a4744', '#6b5e52', '#4f5654'] },
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 2.5, x1 = hw - 2.5, zf = hd - 18, zb = -hd + 2, yb = 5, ye = 30, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, yb, ye, 'wall', 0, FACADE.plain);
    K.ring(K.rect(x1 + 0.4, (zf - zb) / 2 + 0.4, 0, (zf + zb) / 2), 0, yb, '#8c4130', 0);
    S.gable(K, x0, x1, zb, zf, ye, 25, 'z', 'roof', 'wall', 2.4, 2.4);
    // lap siding: thin shadow lines on the front (up into the gable) and the sides; corner boards
    for (let y = yb + 3.4; y < ye + 22; y += 3.4) {
      const half = y < ye ? x1 : x1 * (1 - (y - ye) / 25);
      if (half > 1.5) S.pane(K, f, 0, y, half * 2 - 1.4, 0.45, 0.15, 'wall:0.78');
      if (y < ye) for (const s of [-1, 1]) { const fs = S.face(s < 0 ? 'l' : 'r', s * x1); S.pane(K, fs, (zf + zb) / 2, y, zf - zb - 1.4, 0.45, 0.15, 'wall:0.78'); }
    }
    for (const x of [x0, x1]) for (const z of [zf, zb]) K.box(x - 1.1, yb, z - 1.1, x + 1.1, ye, z + 1.1, 'trim');
    // the front: a door on the right, a window on the left, a small window up in the gable
    S.door(K, f, 10, yb, 8.6, 20, { head: 'none' });
    S.win(K, f, -10, 10, 8.5, 16, { sill: 'trim', head: 'flat', hc: 'trim' });
    S.win(K, f, 0, 37, 7, 10, { sill: 'trim', head: 'flat', hc: 'trim' });
    for (const s of [-1, 1]) { const fs = S.face(s < 0 ? 'l' : 'r', s * x1); for (const z of [zf - 14, zf - 36, zb + 12]) S.win(K, fs, z, 10, 8, 15, { sill: 'trim', head: 'flat', hc: 'trim' }); }
    // the porch: a wooden floor on brick piers, three posts, a shed roof sloping to the street, steps
    const pz = hd - 7;
    K.box(x0, yb - 1.5, zf, x1, yb, pz, S.PF);
    for (const x of [x0 + 2, x1 - 2]) K.box(x - 2, 0, pz - 4, x + 2, yb - 1.5, pz, '#8c4130');
    for (const x of [x0 + 2, -1, x1 - 2]) K.box(x - 1.2, yb, pz - 2.6, x + 1.2, 25.5, pz - 0.2, 'trim');
    S.quad(K, [x0 - 1, 24.5, pz + 1.5], [x1 + 1, 24.5, pz + 1.5], [x1 + 1, 29, zf], [x0 - 1, 29, zf], 'roof', [0, 1, 0.3]);
    S.quad(K, [x0 - 1, 23, pz + 1.5], [x1 + 1, 23, pz + 1.5], [x1 + 1, 24.5, pz + 1.5], [x0 - 1, 24.5, pz + 1.5], 'trim', [0, 0, 1]);
    S.quad(K, [x0 - 1, 23, pz + 1.5], [x1 + 1, 23, pz + 1.5], [x1 + 1, 27.5, zf], [x0 - 1, 27.5, zf], 'trim:0.7', [0, -1, -0.3]);
    S.rail(K, x0 + 2, 4, pz - 1.4, yb, 8.5, 'trim');
    S.stoop(K, S.face('f', pz), 10, 11, yb, 2, 3.2, S.PF);
    S.chimney(K, 0, -16, 46, 64, 4.5, 5, '#8c4130');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 2.5, x1 = hw - 2.5, zf = hd - 18, zb = -hd + 2;
    S.lowBox(K, x0, x1, zb, zf, 0, 30, 'wall', FACADE.house);
    S.gable(K, x0, x1, zb, zf, 30, 25, 'z', 'roof', 'wall', 2.4, 2.4, true);
    K.box(x0, 0, zf, x1, 27, hd - 7, 'roof', 0, 'bn');
  },
});

// A storefront church: a one-storey brick shop of the 1920s taken over by a congregation, its display windows
// painted over in white with a cross, a hand-painted sign board, a stepped parapet and a little canopy on
// brackets over the double doors.
bldDesign('nc_storefront_church', { area: 'northcity', w: 70, d: 104, h: 40, weight: 0.7,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 2, ye = 34, f = S.face('f', zf), paint = '#ece6d6';
    S.walls(K, -hw, hw, zb, zf, 0, ye, 'wall', 0, FACADE.plain);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), ye - 0.8, 'roof');
    // the stepped parapet: higher in the middle, with stone coping, and a parapet along each side
    S.bx(K, f, -hw, hw, ye, 42, -2, 0, 'wall'); S.cope(K, -hw, zf - 2, hw, zf - 0.6, 42, 'trim');
    S.bx(K, f, -14, 14, 42, 48, -2, 0, 'wall'); S.cope(K, -14, zf - 2, 14, zf - 0.6, 48, 'trim');
    for (const s of [-1, 1]) K.box(s * hw - (s > 0 ? 1.6 : 0), ye, zb, s * hw + (s < 0 ? 1.6 : 0), ye + 3, zf - 2, 'wall', 0, 'b');
    // the sign board: dark blue with pale strokes for its painted lettering
    S.pane(K, f, 0, 35.5, 50, 6, 0.6, '#2c4468');
    S.letters(K, f, -22, 22, 37, 3.2, '#f0ead6', 0.9, 3);
    // a cross on the middle panel
    S.pane(K, f, 0, 42.5, 1.4, 5, 0.6, '#f4f0e6'); S.pane(K, f, 0, 45.4, 4, 1.2, 0.8, '#f4f0e6');
    // the old shop windows, painted over, each with a cross painted on, and the doors between them
    for (const s of [-1, 1]) {
      S.shop(K, f, s < 0 ? -hw + 3 : 7.5, s < 0 ? -7.5 : hw - 3, 0, 32, 'trim', null, { gl: paint, mat: 0 });
      const c = s * 21;
      S.pane(K, f, c, 10, 1.6, 15, 0.9, '#7a2a24'); S.pane(K, f, c, 19.5, 8, 1.6, 1.0, '#7a2a24');
    }
    S.pane(K, f, 0, 0, 14, 30, 0.3, 'trim');
    for (const u of [-3.4, 3.4]) S.pane(K, f, u, 0.5, 6.4, 22, 0.8, '#5a2e22');
    S.pane(K, f, 0, 23.5, 13, 5, 0.8, S.GL, 3);
    // the canopy over the doors on two iron brackets
    K.box(-9, 29, zf, 9, 30.8, zf + 7, 'trim'); for (const u of [-8, 8]) K.strut([u, 24, zf], [u, 29, zf + 6.5], 0.4, S.IR);
    K.box(-8, 0, zf, 8, 1.2, zf + 5, S.CO);
    // high windows along the sides, a back door
    for (const s of [-1, 1]) { const fs = S.face(s < 0 ? 'l' : 'r', s * hw); for (const z of [-28, 0, 26]) S.win(K, fs, z, 20, 10, 7, { mull: false, sill: S.ST, head: 'none' }); }
    S.door(K, S.face('b', zb), -16, 0, 8.6, 20, { lite: false, col: '#4c4f52' });
    K.box(16, ye - 0.8, -20, 28, ye + 6, -6, '#9aa0a3');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 2;
    S.lowBox(K, -hw, hw, zb, zf, 0, 34, 'wall', FACADE.plain, 'roof');
    K.box(-hw, 34, zf - 2, hw, 42, zf, 'wall', 0, 'b');
    K.box(-14, 42, zf - 2, 14, 48, zf, 'wall', 0, 'b');
    K.box(-hw + 3, 5, zf, hw - 3, 30, zf + 0.6, '#ece6d6', 0, 'bn');
  },
});

// A shell: a two-family flat that lost its roof to fire years ago. The front still stands with its cornice and
// boarded windows; the side walls step down where bricks have fallen, the back wall is mostly gone, and the
// empty floor inside is overgrown. North city has many of these between the lived-in houses.
bldDesign('nc_shell', { area: 'northcity', w: 66, d: 96, h: 70, weight: 0.45,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 4, t = 2, f = S.face('f', zf), inner = 'wall:0.72';
    // the front wall: thick brick, its parapet and cornice still there
    K.box(-hw, 0, zf - t, hw, 70, zf, 'wall', 0, 'b');
    S.cope(K, -hw, zf - t, hw, zf - 0.4, 70, 'trim:0.8');
    S.corbel(K, -hw, hw, zf, 60, 'wall', 'trim:0.8');
    S.bx(K, f, -hw, hw, 0, 5, 0, 0.8, S.STD);
    // its openings: the doors and most windows boarded, two upper ones open to the sky behind
    for (const u of [-5.6, 5.6]) S.door(K, f, u, 5, 8.6, 21, { board: true });
    for (const u of [-21, 21]) S.win(K, f, u, 10, 10.5, 20, { board: true, head: 'seg', hc: 'wall:0.8' });
    [-21, -6.8, 6.8, 21].forEach((u, k) => S.win(K, f, u, 39, 9, 18.5, { board: k === 0 || k === 3, hole: k === 1 || k === 2, head: 'seg', hc: 'wall:0.8' }));
    for (const u of [-6.8, 6.8]) S.pane(K, S.face('b', zf - t), -u, 39, 9, 18.5, 0.4, S.HOLE);
    S.stoop(K, f, 0, 22, 5, 2, 3, S.ST, S.ST);
    // the side walls, stepping down toward the back where the brick has fallen, and the stub of the back wall
    for (const s of [-1, 1]) {
      const steps = s < 0 ? [[zf - t, 63], [17, 58], [5, 46], [-3, 49], [-13, 33], [-25, 22], [-35, 12]] : [[zf - t, 61], [21, 53], [9, 55], [-1, 37], [-17, 30], [-29, 15]];
      const x0 = s < 0 ? -hw : hw - t, x1 = x0 + t;
      for (let k = 0; k < steps.length; k++) {
        const za = k + 1 < steps.length ? steps[k + 1][0] : zb, zz = steps[k][0], y = steps[k][1];
        K.box(x0, 0, za, x1, y, zz, 'wall');
        S.pane(K, S.face(s < 0 ? 'r' : 'l', s < 0 ? x1 : x0), (za + zz) / 2, 0, zz - za - 0.4, y - 0.4, 0.2, inner);
      }
      if (s < 0) for (const z of [24, -2]) { S.pane(K, S.face('l', x0), z, 12, 8, 16, 0.5, S.HOLE); S.pane(K, S.face('r', x1), -z, 12, 8, 16, 0.5, S.HOLE); }
    }
    K.box(-hw + t, 0, zb, -10, 10, zb + t, 'wall'); K.box(-10, 0, zb, 8, 5, zb + t, 'wall'); K.box(8, 0, zb, hw - t, 8, zb + t, 'wall');
    // inside: a floor of rubble and weeds, fallen joists, a young tree growing up through it
    K.cap(K.rect(hw - t, (zf - t - zb - t) / 2, 0, (zf + zb) / 2), 0.6, '#5f5a46');
    K.box(-16, 0.6, -30, 6, 4, -14, '#7a5540'); K.box(-24, 0.6, 2, -8, 3, 14, '#6f6a55');
    K.strut([-hw + t, 30, 18], [0, 1, 4], 0.9, '#4a3a2c'); K.strut([hw - t, 22, -6], [6, 1, -20], 0.9, '#4a3a2c');
    K.cyl(10, 0.6, -6, 1.2, 22, '#5a4632', 6); K.cone(10, 14, -6, 9, 22, '#4f6a34', 7); K.cone(4, 0.6, 18, 6, 6, '#5a7036', 6);
  },
  low: K => {
    const hw = K.hw, hd = K.hd, zf = hd - 6, zb = -hd + 4;
    K.box(-hw, 0, zf - 2, hw, 70, zf, 'wall', 0, 'b');
    K.box(-hw, 0, -20, -hw + 2, 48, zf - 2, 'wall', 0, 'b'); K.box(hw - 2, 0, -20, hw, 48, zf - 2, 'wall', 0, 'b');
    K.box(-hw, 0, zb, hw, 8, -20, 'wall', 0, 'b');
  },
});

// The Ville house of the 1910s: a two-and-a-half storey brick single house, square in plan, with a hipped roof
// and a hipped dormer, wide eaves, a full-width front porch on brick piers with a low brick parapet round it,
// a wide three-light window beside the door.
bldDesign('nc_ville_house', { area: 'northcity', w: 74, d: 104, h: 88, weight: 1.3,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 3, x1 = hw - 3, zf = hd - 28, zb = -hd + 4, yb = 5, ye = 62, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.6, (zf - zb) / 2 + 0.6, 0, (zf + zb) / 2), 0, yb, S.STD, 0);
    K.band(K.rect(x1, (zf - zb) / 2, 0, (zf + zb) / 2), 33.5, 1.8, 0.9, S.ST);
    S.hip(K, x0, x1, zb, zf, ye, 24, 'roof', 3.2);
    S.dormer(K, 0, zf - 4, ye + 2, 18, ye + 14, 6, 14, 'wall', 'roof', 'hip', { ww: 12, split: 2, mull: false });
    // the front: the door with a side light on the left, a wide window on the right; two windows and a small
    // one over the door upstairs
    S.door(K, f, -14, yb, 9, 21, { head: 'flat' });
    S.pane(K, f, -5.5, yb + 4, 4, 16, 0.6, S.GL, 3);
    S.win(K, f, 13, 11, 22, 18, { split: 3, mull: false, head: 'flat' });
    for (const u of [-18, 13]) S.win(K, f, u, 40, 10, 17, { head: 'flat' });
    S.win(K, f, -3, 44, 6, 10, { head: 'flat', mull: false });
    // the porch: brick piers and a brick parapet, a heavy flat roof with a wide fascia
    const pz = hd - 8;
    K.box(x0, 0, zf, x1, yb - 1.2, pz, 'wall:0.88', 0, 'b'); K.box(x0, yb - 1.2, zf, x1, yb, pz, S.PF);
    for (const x of [x0 + 3.5, x1 - 3.5, -24, 24]) K.box(x - 3.5, yb, pz - 7, x + 3.5, 30, pz, 'wall:0.95');
    for (const [a, b] of [[x0 + 7, -27.5], [-20.5, -6], [6, 20.5], [27.5, x1 - 7]]) if (b - a > 2) { K.box(a, yb, pz - 5, b, yb + 9, pz - 1, 'wall:0.95'); K.box(a - 0.4, yb + 9, pz - 5.6, b + 0.4, yb + 10.4, pz - 0.4, S.ST); }
    K.box(x0 - 1, 30, zf, x1 + 1, 34.5, pz + 1, 'trim'); K.box(x0 - 1.4, 34.5, zf, x1 + 1.4, 35.6, pz + 1.4, 'roof');
    S.stoop(K, S.face('f', pz), 0, 12, yb, 2, 3.2, S.CO, 'wall:0.88');
    S.chimney(K, x1 - 6, -14, ye + 8, ye + 34, 6, 8);
    S.door(K, S.face('b', zb), 12, yb, 8, 19, { lite: false }); S.stoop(K, S.face('b', zb), 12, 10, yb, 2, 1.9, S.CO);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 3, x1 = hw - 3, zf = hd - 28, zb = -hd + 4;
    S.lowBox(K, x0, x1, zb, zf, 0, 62, 'wall', FACADE.house);
    S.hip(K, x0, x1, zb, zf, 62, 24, 'roof', 3.2, true);
    K.box(x0, 0, zf, x1, 35, hd - 8, 'wall:0.9', 0, 'bn');
  },
});

// The old town house of Hyde Park and Old North (1850s to 1870s): two storeys and an attic of brick, a side-
// gabled roof between raised parapet gable walls with paired chimneys on top, plain stone lintels and sills,
// a side-hall door with a fanlight, two little gabled dormers; a narrower ell behind.
bldDesign('nc_townhouse', { area: 'northcity', w: 62, d: 100, h: 90, weight: 1,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 7, zm = -24, yb = 6, ye = 64, rh = 26, f = S.face('f', zf);
    S.walls(K, -hw, hw, zm, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(hw + 0.6, (zf - zm) / 2 + 0.6, 0, (zf + zm) / 2), 0, yb, S.ST, 0);
    // the roof runs between the two gable walls, which rise above it with a stone coping
    const zc = (zf + zm) / 2, hv = (zf - zm) / 2;
    S.gable(K, -hw + 2, hw - 2, zm, zf, ye, rh, 'x', 'roof', null, 1.6, 0);
    for (const s of [-1, 1]) {
      const xo = s * hw, xi = s * (hw - 2.2), top = rh + 2.4;
      S.poly(K, [[xo, ye, zm - 0.6], [xo, ye, zf + 0.6], [xo, ye + top, zc]], 'wall', [s, 0, 0]);
      S.poly(K, [[xi, ye, zm], [xi, ye, zf], [xi, ye + top, zc]], 'wall', [-s, 0, 0]);
      for (const sg of [-1, 1]) {
        const ze = sg > 0 ? zf + 0.6 : zm - 0.6, k = 1.4;
        S.quad(K, [xo + s * 0.6, ye + 0.4, ze], [xi - s * 0.6, ye + 0.4, ze], [xi - s * 0.6, ye + top + k, zc], [xo + s * 0.6, ye + top + k, zc], S.ST, [0, hv, sg * top]);
        S.quad(K, [xo + s * 0.6, ye - 1, ze], [xo + s * 0.6, ye + 0.4, ze], [xo + s * 0.6, ye + top + k, zc], [xo + s * 0.6, ye + top - 0.4, zc], S.ST, [s, 0, 0]);
      }
      for (const dz of [-5.5, 5.5]) K.box(s * (hw - 1.1) - 2.4, ye + 14, zc + dz - 3, s * (hw - 1.1) + 2.4, ye + rh + 12, zc + dz + 3, 'wall:0.92');
      K.box(s * (hw - 1.1) - 3, ye + rh + 12, zc - 9.2, s * (hw - 1.1) + 3, ye + rh + 13.6, zc + 9.2, 'wall:0.8');
    }
    // a plain wooden cornice along the eave
    S.bx(K, f, -hw + 2, hw - 2, ye - 4, ye, 0, 2, 'trim');
    // the front: three bays, the door on the left with a fanlight, plain stone lintels
    S.door(K, f, -18, yb, 9.5, 23, { arch: true });
    S.pane(K, f, -18, yb + 23, 16, 1.6, 0.9, S.ST); S.stoop(K, f, -18, 13, yb, 3, 2.3, S.ST);
    for (const u of [0, 18]) S.win(K, f, u, 12, 9.5, 23, { head: 'flat' });
    for (const u of [-18, 0, 18]) S.win(K, f, u, 41, 9, 19, { head: 'flat' });
    // the dormers on the front slope
    const sl = rh / hv;
    for (const u of [-12, 12]) S.dormer(K, u, zf - 8, ye + 8 * sl - 1, 10, ye + 8 * sl + 12, 6, 12, 'trim', 'roof', 'gable', { ww: 6 });
    // the ell behind: two storeys, a lean-to roof, its own chimney
    S.walls(K, -hw + 2, 12, -hd + 2, zm, 0, 58, 'wall', 0, FACADE.house, 66, 'f');
    S.quad(K, [-hw + 1.4, 60, -hd + 1.4], [12.6, 60, -hd + 1.4], [12.6, 64, zm], [-hw + 1.4, 64, zm], 'roof', [0, 1, -0.1]);
    for (const x of [-hw + 2, 12]) S.poly(K, [[x, 58, -hd + 2], [x, 58, zm], [x, 64, zm], [x, 60, -hd + 2]], 'wall', [x < 0 ? -1 : 1, 0, 0]);
    S.chimney(K, 8, -40, 58, 74, 5, 6);
    S.door(K, S.face('b', -hd + 2), -4, 2, 8, 19, { lite: false });
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 7, zm = -24;
    S.lowBox(K, -hw, hw, zm, zf, 0, 64, 'wall', FACADE.house);
    S.gable(K, -hw, hw, zm, zf, 64, 26, 'x', 'roof', 'wall', 1.6, 0, true);
    for (const s of [-1, 1]) K.box(s * (hw - 1.1) - 2.4, 80, (zf + zm) / 2 - 8, s * (hw - 1.1) + 2.4, 102, (zf + zm) / 2 + 8, 'wall:0.92', 0, 'b');
    S.lowBox(K, -hw + 2, 12, -hd + 2, zm, 0, 60, 'wall', FACADE.house, 'roof');
  },
});

// The gable-front flat of the 1890s: a two-family flat under a steep roof with its gable to the street, the
// gable's brick face crowned with a stone coping and a pair of arched attic windows, a three-sided bay two
// storeys high on one side, and on the other a porch with turned posts and a balcony on its roof.
bldDesign('nc_gable_flat', { area: 'northcity', w: 70, d: 104, h: 96, weight: 1.4,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 2, x1 = hw - 2, zf = hd - 22, zb = -hd + 15, yb = 5, ye = 64, rh = 32, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.7, (zf - zb) / 2 + 0.7, 0, (zf + zb) / 2), 0, yb, S.STD, 0);
    S.gable(K, x0, x1, zb, zf, ye, rh, 'z', 'roof', 'wall', 2, 0.5);
    // the front gable: a stone coping up its two edges, a band under it, and two arched windows
    for (const s of [-1, 1]) S.quad(K, [s * (x1 + 1.5), ye - 1, zf + 1.4], [0, ye + rh + 0.6, zf + 1.4], [0, ye + rh + 3, zf + 1.4], [s * (x1 + 1.5), ye + 1.6, zf + 1.4], 'trim', [0, 0, 1]);
    S.bx(K, f, x0, x1, ye - 1, ye + 1.5, 0, 1.5, S.ST);
    for (const u of [-6, 6]) S.win(K, f, u, ye + 5, 7, 12, { arch: true, head: 'arch', hc: S.ST });
    S.bx(K, f, x0, x1, 34, 35.8, 0, 1, S.ST);
    // the bay on the left: three faces with a window on each per floor, a tin cornice and a flat top
    const bay = [[-30, zf], [-8, zf], [-12, zf + 8], [-26, zf + 8]];
    K.ring(bay, 0, 60, 'wall', 0);
    K.band(bay, 56, 4.5, 1.6, 'trim'); K.cap(K.grow(bay, 1.6), 60.5, 'roof');
    K.ring(K.grow(bay, 0.6), 0, yb, S.STD, 0);
    for (let k = 0; k < 3; k++) {
      const a = bay[(k + 1) % 4], b = bay[(k + 2) % 4], fo = S.face2(b, a), w = k === 1 ? 9 : 4.6;
      S.win(K, fo, fo.len / 2, 11, w, 19, { head: 'flat', mull: k === 1 });
      S.win(K, fo, fo.len / 2, 40, w, 16, { head: 'flat', mull: k === 1 });
    }
    // the porch on the right: two doors, turned posts, a flat roof with a balcony railing over it
    const pz = hd - 9, px0 = -5, px1 = x1;
    for (const u of [5, 16]) S.door(K, f, u, yb, 8, 21, { head: 'none' });
    S.door(K, f, 10.5, 37, 8, 19, { head: 'none', lite: false });
    S.win(K, f, 25, 40, 7, 16, { head: 'flat' });
    K.box(px0, 0, zf, px1, yb, pz, S.PF, 0, 'b');
    for (const x of [px0 + 2, 10.5, px1 - 2]) { K.cyl(x, yb, pz - 2, 1.3, 25, 'trim', 8); K.box(x - 1.8, yb, pz - 3.8, x + 1.8, yb + 2, pz - 0.2, 'trim'); }
    K.box(px0 - 0.5, 30, zf, px1 + 0.5, 34, pz + 0.5, 'trim');
    S.rail(K, px0 + 0.5, px1 - 0.5, pz - 0.6, 34, 9, 'trim');
    S.rail(K, zf + 1, pz - 1.4, px0 + 0.6, 34, 9, 'trim', true);
    S.stoop(K, S.face('f', pz), 10.5, 12, yb, 2, 3.6, S.CO);
    S.chimney(K, x1 - 4, -16, ye + 4, ye + rh + 4, 5, 8);
    S.backPorch(K, x0, x1, -hd + 1, zb, [36], ye - 2);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 2, x1 = hw - 2, zf = hd - 22, zb = -hd + 15;
    S.lowBox(K, x0, x1, zb, zf, 0, 64, 'wall', FACADE.house);
    S.gable(K, x0, x1, zb, zf, 64, 32, 'z', 'roof', 'wall', 2, 0.5, true);
    K.box(-30, 0, zf, -8, 60, zf + 8, 'wall', 0, 'bn'); K.box(-5, 0, zf, x1, 34, hd - 9, 'trim', 0, 'bn');
    K.box(x0 + 1, 0, -hd + 1, x1 - 1, 62, zb, STL_BN.PW, 0, 'bn');
  },
});

// The mansard flat: a two-family flat whose front wears a false mansard of slate, a steep slope across the front
// only with two round-headed dormers, over a bracketed cornice; the doors share a little gabled hood on
// brackets.
bldDesign('nc_mansard_flat', { area: 'northcity', w: 66, d: 104, h: 88, weight: 1.5,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 7, zb = -hd + 15, yb = 5, ye = 62, f = S.face('f', zf);
    S.walls(K, -hw, hw, zb, zf, 0, ye + 6, 'wall', 0, FACADE.house, ye + 14);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), ye + 5.2, 'roof:0.85');
    S.bx(K, f, -hw, hw, 0, yb, 0, 0.8, S.STD);
    S.bx(K, f, -hw, hw, 33, 34.8, 0, 1, S.ST);
    S.brackets(K, f, -hw, hw, ye - 3, 'trim', 8);
    // the false mansard: a steep slate slope across the front, closed at its ends, flat on top
    const ya = ye + 6.4, yt = ye + 26, za = zf + 4.2, zt = zf - 3;
    S.quad(K, [-hw, ya, za], [hw, ya, za], [hw, yt, zt], [-hw, yt, zt], 'roof', [0, 0.4, 1]);
    for (const s of [-1, 1]) S.poly(K, [[s * hw, ya, za], [s * hw, yt, zt], [s * hw, yt, zt - 4], [s * hw, ya, zt - 4]], 'roof:0.8', [s, 0, 0]);
    S.quad(K, [-hw, yt, zt], [hw, yt, zt], [hw, yt, zt - 4], [-hw, yt, zt - 4], 'trim', [0, 1, 0]);
    S.quad(K, [-hw, ya, zt - 4], [hw, ya, zt - 4], [hw, yt, zt - 4], [-hw, yt, zt - 4], 'roof:0.7', [0, 0, -1]);
    for (const u of [-14, 14]) {
      const zd = za + 0.5, fd = S.face('f', zd);
      K.box(u - 5.5, ya, zd - 9, u + 5.5, yt - 3, zd, 'trim', 0, 'b');
      S.pane(K, fd, u, yt - 4.6, 12, 1, 0.3, 'trim', 0, 0.75);
      K.box(u - 6.4, yt - 3, zd - 9, u + 6.4, yt + 2, zd + 1, 'roof:0.9');
      S.win(K, fd, u, ya + 2.5, 6, 9, { arch: true, sill: null, head: 'none', fr: 'trim:0.85' });
    }
    // the ground floor: paired doors under a gabled hood on brackets, a window each side; four windows above
    for (const u of [-5.4, 5.4]) S.door(K, f, u, yb, 8.4, 21, { head: 'none' });
    S.gable(K, -12, 12, zf, zf + 6, 32, 6, 'x', 'roof', 'trim', 0.6, 0.6);
    for (const u of [-10.5, 10.5]) K.strut([u, 25, zf], [u, 31.5, zf + 5], 0.6, 'trim');
    for (const u of [-21, 21]) S.win(K, f, u, 10, 10.5, 19, { head: 'hood', hc: 'trim' });
    for (const u of [-21, -7, 7, 21]) S.win(K, f, u, 39, 8.6, 15, { head: 'hood', hc: 'trim' });
    S.stoop(K, f, 0, 22, yb, 2, 3.2, S.ST, S.ST);
    for (const s of [-1, 1]) S.chimney(K, s * (hw - 3.5), -10, ye + 4, ye + 24, 5, 8);
    S.backPorch(K, -hw + 1, hw - 1, -hd + 1, zb, [34], ye + 4);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 7, zb = -hd + 15;
    S.lowBox(K, -hw, hw, zb, zf, 0, 68, 'wall', FACADE.house, 'roof:0.85');
    S.quad(K, [-hw, 68, zf + 4], [hw, 68, zf + 4], [hw, 88, zf - 3], [-hw, 88, zf - 3], 'roof', [0, 0.4, 1]);
    K.box(-hw, 68, zf - 7, hw, 88, zf - 3, 'roof:0.8', 0, 'b');
    K.box(-hw + 1, 0, -hd + 1, hw - 1, 62, zb, STL_BN.PW, 0, 'bn');
  },
});

// The corner store with flats over it: two storeys of brick on the corner, the shop's glass wrapping round an
// angled corner door, a round oriel bay over the corner, a pressed tin cornice, a painted sign; some of the
// upper windows are boarded now, and a steel roll-down shutter covers half the shop glass.
bldDesign('nc_corner_store', { area: 'northcity', w: 78, d: 108, h: 76, role: 'corner', weight: 1.2,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 14, c = 12, ye = 66, y1 = 34;
    const out = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(out, 0, ye, 'wall', FACADE.plain);
    K.cap(out, ye - 0.8, 'roof');
    const f = S.face('f', zf), fr = S.face('r', hw), fc = S.face2(out[1], out[2]), cl = fc.len;
    // the shop front along the street and down the side street, and the door in the angled corner
    S.shop(K, f, -hw + 3, hw - c - 1, 0, y1 - 2, 'trim', -hw + 20);
    S.pane(K, f, -hw + 3 + (hw - c - 1 + hw - 3) * 0.72, 5, (hw - c - 1 + hw - 3) * 0.44, 25, 1.6, '#8b8f91');
    for (let k = 0; k < 9; k++) S.pane(K, f, -hw + 3 + (hw - c - 1 + hw - 3) * 0.72, 7 + k * 2.6, (hw - c - 1 + hw - 3) * 0.44, 0.5, 1.9, '#6e7173');
    S.shop(K, fr, zf - c - 1, zf - c - 38, 0, y1 - 2, 'trim', null);
    S.pane(K, fc, cl / 2, 0, 11, 26, 0.4, 'trim'); S.pane(K, fc, cl / 2, 0.5, 9, 21, 0.8, S.WD); S.pane(K, fc, cl / 2, 22, 9, 3.6, 0.8, S.GL, 3);
    // the sign band over the shop, a projecting sign at the corner
    for (const [fo, a, b] of [[f, -hw + 1, hw - c], [fr, zf - c, zb + 6]]) S.bx(K, fo, Math.min(a, b), Math.max(a, b), y1 - 2, y1 + 3, 0, 1.6, 'trim:0.9');
    S.pane(K, f, -4, y1 - 1.6, 34, 4, 1.8, '#f3efe2'); S.letters(K, f, -19, 11, y1 - 1, 2.8, '#a8352b', 2.0, 7);
    K.box(hw + 0.2, 38, zf - 24, hw + 1.4, 52, zf - 16, '#f3efe2'); K.box(hw + 1.4, 39, zf - 23, hw + 1.8, 51, zf - 17, '#2c5a8a');
    // the upper floor: windows along both streets (two boarded), the oriel at the corner with its own roof
    [-28, -14, 0, 14].forEach((u, k) => S.win(K, f, u, 41, 8.4, 18, { head: 'seg', hc: 'wall:0.8', board: k === 1 }));
    [zf - 26, zf - 44, zf - 62, zf - 80].forEach((z, k) => S.win(K, fr, z, 41, 8.4, 18, { head: 'seg', hc: 'wall:0.8', board: k === 2 }));
    const oc = fc.at(cl / 2, 0), ox = oc[0] - 3, oz = oc[1] - 3, o8 = K.ngon(9, 8, ox, oz, Math.PI / 8);
    K.ring(o8, y1 + 4, ye - 4, 'trim', 0); K.cap(o8, y1 + 4, 'trim:0.7', false);
    K.cone(ox, ye - 4, oz, 10.4, 12, 'roof', 8);
    for (let k = 0; k < 8; k++) { const a = o8[(k + 1) % 8], b = o8[k], fo = S.face2(a, b); if ((a[0] + b[0]) / 2 - ox + (a[1] + b[1]) / 2 - oz < 0) continue; S.win(K, fo, fo.len / 2, 41, 3.4, 16, { sill: null, head: 'none', mull: false }); }
    K.box(ox - 2, y1 + 1, oz - 2, ox + 2, y1 + 4, oz + 2, 'trim:0.8');
    // the tin cornice along both streets and a parapet
    S.brackets(K, f, -hw, hw - c, ye - 4, 'trim', 7);
    S.brackets(K, fr, zb + 6, zf - c, ye - 4, 'trim', 8);
    K.box(-hw, ye, zf - 2, hw - c, ye + 10, zf, 'wall', 0, 'b');
    // a back stair and door
    S.backPorch(K, -hw + 1, hw - 1, -hd + 1, zb, [y1 + 2], ye - 2);
    for (const s of [-1, 1]) S.chimney(K, s < 0 ? -hw + 3.5 : 12, -24, ye - 2, 84, 5, 8);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 14, c = 12;
    const out = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(out, 0, 66, 'wall', FACADE.punched, 74); K.cap(out, 66, 'roof');
    K.box(-hw, 66, zf - 2, hw - c, 76, zf + 4, 'trim', 0, 'b');
    K.box(-hw + 1, 0, -hd + 1, hw - 1, 64, zb, STL_BN.PW, 0, 'bn');
  },
});

// The corner tavern: one storey of brick on the corner with an angled corner door, glass block windows, a
// backlit sign box, a stepped parapet higher at the corner, a steel door at the side.
bldDesign('nc_corner_tavern', { area: 'northcity', w: 66, d: 100, h: 40, role: 'corner', weight: 1,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 2, c = 10, ye = 34;
    const out = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(out, 0, ye, 'wall', FACADE.plain); K.cap(out, ye - 0.8, 'roof');
    const f = S.face('f', zf), fr = S.face('r', hw), fc = S.face2(out[1], out[2]), cl = fc.len;
    // a darker brick base, a soldier course of upright bricks over the openings, a stone band
    K.ring(K.grow(out, 0.6), 0, 4, 'wall:0.72', 0);
    K.ring(K.grow(out, 0.5), 24.5, 26.5, 'wall:0.82', 0);
    // the parapet, stepped up toward the corner, with coping, and a raised panel over the corner door
    K.box(-hw, ye, zf - 1.6, -12, ye + 3, zf, 'wall', 0, 'b'); S.cope(K, -hw, zf - 1.6, -12, zf, ye + 3, 'trim');
    K.box(-12, ye, zf - 1.6, hw - c, ye + 6, zf, 'wall', 0, 'b'); S.cope(K, -12, zf - 1.6, hw - c, zf, ye + 6, 'trim');
    K.box(hw - 1.6, ye, zb + 2, hw, ye + 3, zf - c, 'wall', 0, 'b'); S.cope(K, hw - 1.6, zb + 2, hw, zf - c, ye + 3, 'trim');
    S.flat(K, fc, [[0, ye], [cl, ye], [cl, ye + 10], [0, ye + 10]], 0, 'wall');
    S.flat(K, fc, [[-0.6, ye + 10], [cl + 0.6, ye + 10], [cl + 0.6, ye + 11.6], [-0.6, ye + 11.6]], 0.6, 'trim');
    S.pane(K, fc, cl / 2, ye + 2, cl - 5, 6, 0.5, S.ST);
    // glass block windows: a pale grid in a stone frame
    const gb = (fo, u, y, w, h) => {
      S.pane(K, fo, u, y - 1.2, w + 2.4, h + 2.4, 0.3, S.ST); S.pane(K, fo, u, y, w, h, 0.6, '#b9c6c4', 3);
      const nu = Math.round(w / 2.6), nv = Math.round(h / 2.6);
      for (let k = 1; k < nu; k++) S.pane(K, fo, u - w / 2 + k * w / nu, y, 0.4, h, 0.8, '#8e9b9a');
      for (let k = 1; k < nv; k++) S.pane(K, fo, u, y + k * h / nv - 0.2, w, 0.4, 0.8, '#8e9b9a');
    };
    gb(f, -21, 10, 15, 10); gb(f, 12, 10, 15, 10);
    for (const z of [zf - 28, zf - 54]) gb(fr, z, 10, 13, 10);
    // a little neon beer sign glowing in one window
    K.glow(9, 13, zf + 0.9, 15, 17, zf + 1.3, '#e8506a', true);
    // the front door (steel, with a small window) under a little canopy, and the corner door
    S.door(K, f, -4.5, 0, 8.6, 20, { col: '#5a5e61', head: 'none' });
    K.box(-10, 26.6, zf, 1, 28, zf + 5, 'trim:0.7');
    S.pane(K, fc, cl / 2, 0, 10, 25, 0.3, 'trim'); S.pane(K, fc, cl / 2, 0.5, 8.4, 20, 0.7, '#6f2a22'); S.pane(K, fc, cl / 2, 21.5, 8.4, 3, 0.7, S.GL, 3);
    const sc = fc.at(cl / 2, 3);
    K.box(sc[0] - 4, 26.6, sc[1] - 4, sc[0] + 4, 28, sc[1] + 4, 'trim:0.7');
    // the sign box along the front, lit from inside, with its lettering
    K.glow(-hw + 4, 28.4, zf, hw - c - 3, 33.4, zf + 2.4, '#f2e2b8', true);
    S.letters(K, f, -hw + 7, hw - c - 6, 29.4, 3, '#a8352b', 2.6, 11);
    // a steel side door and a meter box, rooftop units
    S.door(K, fr, zb + 22, 0, 8.6, 20, { col: '#55595c', lite: false, fr: 'wall:0.7' });
    K.box(hw, 12, zb + 32, hw + 1.6, 18, zb + 36, '#7a7d80');
    K.box(-16, ye - 0.8, -24, 0, ye + 7, -10, '#a5aaad'); K.box(4, ye - 0.8, -36, 12, ye + 4, -28, '#8f9497');
  },
  low: K => {
    const hw = K.hw, hd = K.hd, zf = hd - 3, zb = -hd + 2, c = 10;
    const out = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(out, 0, 37, 'wall', FACADE.plain); K.cap(out, 37, 'roof');
    K.glow(-hw + 4, 28.4, zf, hw - c - 3, 33.4, zf + 2.4, '#f2e2b8', true);
  },
});

// The German Gothic parish church: red brick with stone trim, a tall square tower in the middle of the front
// with a pointed portal, belfry openings and an eight-sided spire, a steep nave roof with a rose window in its
// gable, lower aisles with lancet windows between buttresses.
bldDesign('nc_church', { area: 'northcity', w: 150, d: 122, h: 118, role: 'big', weight: 1, spacing: 6000,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, nw = 38, zf = hd - 24, zb = -hd + 2, ye = 74, ya = 44, f = S.face('f', zf);
    // the nave: tall brick walls, the clerestory's windows, a steep roof with its gable to the street
    S.walls(K, -nw, nw, zb, zf, 0, ye, 'wall', 0, FACADE.plain);
    S.gable(K, -nw, nw, zb, zf, ye, 46, 'z', 'roof', 'wall', 2, 1);
    for (const s of [-1, 1]) for (const sg of [-1, 1]) S.quad(K, [s * (nw + 1), ye - 1, zf + 1.2], [0, ye + 46.6, zf + 1.2], [0, ye + 49, zf + 1.2], [s * (nw + 1), ye + 1.4, zf + 1.2], S.ST, [0, 0, 1]);
    // the aisles: lower, with lean-to roofs against the nave
    for (const s of [-1, 1]) {
      const a = s < 0 ? -hw + 4 : nw, b = s < 0 ? -nw : hw - 4, xo = s < 0 ? a : b;
      S.walls(K, a, b, zb + 4, zf - 4, 0, ya, 'wall', 0, FACADE.plain, 0, s < 0 ? 'r' : 'l');
      S.quad(K, [xo + s * 2, ya - 1, zb + 2], [xo + s * 2, ya - 1, zf - 2], [s * nw, ya + 18, zf - 2], [s * nw, ya + 18, zb + 2], 'roof', [s, 2, 0]);
      for (const z of [zb + 4, zf - 4]) S.poly(K, [[xo, ya, z], [s * nw, ya, z], [s * nw, ya + 18, z]], 'wall', [0, 0, z > 0 ? 1 : -1]);
      const fs = S.face(s < 0 ? 'l' : 'r', xo);
      const n = 5;
      for (let k = 0; k < n; k++) {
        const z = zb + 12 + (zf - zb - 24) * k / (n - 1);
        S.win(K, fs, z, 10, 8, 20, { arch: 1.5, head: 'none', gl: '#3a3550', mull: false });
        S.bx(K, fs, z + 9, z + 13, 0, ya - 6, 0, 4, 'wall:0.9');
        S.bx(K, fs, z + 9.4, z + 12.6, ya - 6, ya - 2, 0, 2.4, S.ST);
        // (the clerestory windows high on the nave over the aisle roof)
        S.win(K, S.face(s < 0 ? 'l' : 'r', s * nw), z, ya + 20, 6, 8, { arch: 1.4, head: 'none', gl: '#3a3550', mull: false, sill: null });
      }
    }
    // the rose window high in the front gable, its stone ring and tracery
    const rz = S.face('f', zf);
    { const ry = ye + 10, n = 16, pts = r => Array.from({ length: n }, (_, k) => { const a = k / n * TAU; return [Math.cos(a) * r, ry + Math.sin(a) * r]; });
      S.flat(K, rz, pts(12), 0.4, S.ST); S.flat(K, rz, pts(10), 0.8, '#3a3550', 3);
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; S.flat(K, rz, [[Math.cos(a) * 10 - Math.sin(a) * 0.5, ry + Math.sin(a) * 10 + Math.cos(a) * 0.5], [-Math.cos(a) * 10 - Math.sin(a) * 0.5, ry - Math.sin(a) * 10 + Math.cos(a) * 0.5], [-Math.cos(a) * 10 + Math.sin(a) * 0.5, ry - Math.sin(a) * 10 - Math.cos(a) * 0.5], [Math.cos(a) * 10 + Math.sin(a) * 0.5, ry + Math.sin(a) * 10 - Math.cos(a) * 0.5]], 1.1, S.ST); } }
    for (const u of [-26, 26]) S.win(K, f, u, 14, 9, 30, { arch: 1.5, head: 'none', gl: '#3a3550', mull: false });
    // the tower: square, standing out from the front, with stone bands, the portal, belfry and spire
    const tw = 15, tz0 = zf - 6, tz1 = hd - 6, tcz = (tz0 + tz1) / 2, th = 156, ft = S.face('f', tz1);
    S.walls(K, -tw, tw, tz0, tz1, 0, th, 'wall', 0, FACADE.plain);
    for (const y of [ye - 4, 124]) K.band(K.rect(tw, (tz1 - tz0) / 2, 0, tcz), y, 2.2, 1, S.ST);
    for (const sx of [-1, 1]) for (const sz of [tz0 + 3, tz1 - 3]) K.box(sx * tw - 3, 0, sz - 3, sx * tw + 3, 112, sz + 3, 'wall:0.92', 0, 'b');
    S.pane(K, ft, 0, 0, 20, 26, 0.3, S.ST, 0, 1.5); S.pane(K, ft, 0, 0, 15, 24, 0.7, '#4a2a20', 0, 1.5);
    S.pane(K, ft, 0, 24, 14, 0.8, 1.0, S.ST);
    S.stoop(K, ft, 0, 24, 4, 2, 3, S.ST);
    S.win(K, ft, 0, 50, 7, 20, { arch: 1.5, head: 'none', gl: '#3a3550', mull: false });
    // the clock and the belfry's louvred openings on each face
    for (const [side, p] of [['f', tz1], ['b', tz0], ['l', -tw], ['r', tw]]) {
      const fo = S.face(side, p), u = side === 'f' || side === 'b' ? 0 : tcz;
      const pts = r => Array.from({ length: 12 }, (_, k) => { const a = k / 12 * TAU; return [u + Math.cos(a) * r, 102 + Math.sin(a) * r]; });
      S.flat(K, fo, pts(6.5), 0.5, '#efe9da'); S.flat(K, fo, pts(5.5), 0.8, '#efe9da');
      for (const d of [-5, 5]) { S.pane(K, fo, u + d, 128, 7, 16, 0.4, '#3a3532', 0, 1.5); for (let k = 0; k < 5; k++) S.pane(K, fo, u + d, 129.5 + k * 3.2, 6.4, 0.9, 0.9, 'wall:0.8'); }
    }
    // the spire: eight sides with little gables at its foot, a ball and a cross
    K.band(K.rect(tw, (tz1 - tz0) / 2, 0, tcz), th, 3, 1.6, S.ST);
    for (const [x, z] of [[-tw + 3, tz0 + 3], [tw - 3, tz0 + 3], [-tw + 3, tz1 - 3], [tw - 3, tz1 - 3]]) K.cone(x, th + 3, z, 3, 16, 'roof', 6);
    const sp = K.ngon(tw - 1, 8, 0, tcz, Math.PI / 8);
    K.pyramid(sp, th + 3, 150, 'roof');
    for (const [side, p] of [['f', tcz + tw - 2], ['b', tcz - tw + 2], ['l', -tw + 2], ['r', tw - 2]]) {
      const fo = S.face(side, p), u = side === 'f' || side === 'b' ? 0 : tcz;
      S.flat(K, fo, [[u - 6, th + 3], [u + 6, th + 3], [u, th + 18]], 1.4, 'roof:0.9');
      S.pane(K, fo, u, th + 5, 3.4, 6, 1.8, '#3a3532', 0, 1.4);
    }
    K.cyl(0, th + 150, tcz, 1.6, 4, '#c9a24a', 8);
    K.box(-0.6, th + 154, tcz - 0.6, 0.6, th + 168, tcz + 0.6, '#c9a24a'); K.box(-4, th + 162, tcz - 0.6, 4, th + 163.4, tcz + 0.6, '#c9a24a');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, nw = 38, zf = hd - 24, zb = -hd + 2;
    S.lowBox(K, -nw, nw, zb, zf, 0, 74, 'wall', FACADE.plain);
    S.gable(K, -nw, nw, zb, zf, 74, 46, 'z', 'roof', 'wall', 2, 1, true);
    S.lowBox(K, -hw + 4, hw - 4, zb + 4, zf - 4, 0, 44, 'wall', FACADE.plain, 'roof');
    K.box(-15, 0, zf - 6, 15, 156, hd - 6, 'wall', 0, 'b');
    K.pyramid(K.ngon(14, 8, 0, (zf + hd - 12) / 2, Math.PI / 8), 159, 150, 'roof');
  },
});

// The public school by William B. Ittner (Sumner High in The Ville and dozens like it): three storeys of red
// brick with limestone trim, long rows of big grouped windows, end pavilions standing forward, a centre
// pavilion with the arched entrance and a short tower, a parapet with stone coping.
bldDesign('nc_school', { area: 'northcity', w: 240, d: 118, h: 104, role: 'big', weight: 0.8,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 16, zb = -hd + 4, ye = 96, yb = 6;
    // the long main block: big windows painted on every face, three floors of 30
    S.walls(K, -hw + 2, hw - 2, zb, zf, 0, ye, 'wall', FACADE.classic, FACADE.classic, ye - 2);
    K.cap(K.rect(hw - 2, (zf - zb) / 2, 0, (zf + zb) / 2), ye - 0.8, 'roof');
    K.ring(K.rect(hw - 1.4, (zf - zb) / 2 + 0.6, 0, (zf + zb) / 2), 0, yb, S.ST, 0);
    for (const y of [30, 60]) K.band(K.rect(hw - 2, (zf - zb) / 2, 0, (zf + zb) / 2), y, 1.6, 0.8, S.ST);
    S.coping(K, K.rect(hw - 2, (zf - zb) / 2, 0, (zf + zb) / 2), ye, ye + 6);
    // brick piers between the window groups along the front
    const f = S.face('f', zf);
    for (let k = 0; k <= 10; k++) { const x = -hw + 36 + (2 * hw - 72) * k / 10; if (Math.abs(x) < 34) continue; S.bx(K, f, x - 2.5, x + 2.5, yb, ye - 4, 0, 1.4, 'wall:0.94'); }
    // the end pavilions
    for (const s of [-1, 1]) {
      const a = s < 0 ? -hw : hw - 34, b = a + 34, z1 = zf + 8, fp = S.face('f', z1);
      S.walls(K, a, b, zf - 2, z1, 0, ye + 4, 'wall', FACADE.plain, FACADE.plain, 0, 'b');
      K.cap(K.rect(17, (z1 - zf + 2) / 2, (a + b) / 2, (z1 + zf - 2) / 2), ye + 3.2, 'roof');
      S.coping(K, K.rect(17, (z1 - zf + 2) / 2, (a + b) / 2, (z1 + zf - 2) / 2), ye + 4, ye + 9);
      K.ring(K.rect(17.6, (z1 - zf + 2) / 2 + 0.6, (a + b) / 2, (z1 + zf - 2) / 2), 0, yb, S.ST, 0);
      for (const y of [30, 60]) S.bx(K, fp, a, b, y, y + 1.6, 0, 0.8, S.ST);
      for (const y of [12, 40, 70]) S.win(K, fp, (a + b) / 2, y, 18, 16, { split: 3, mull: true, head: 'flat' });
      S.pane(K, fp, (a + b) / 2, ye - 12, 18, 6, 0.4, S.ST);
    }
    // the centre pavilion: stone round-arched entrance up wide steps, windows over it, a tower with a parapet
    const zc = zf + 10, fc = S.face('f', zc);
    S.walls(K, -30, 30, zf - 2, zc, 0, ye + 10, 'wall', FACADE.plain, FACADE.plain, 0, 'b');
    K.cap(K.rect(30, (zc - zf + 2) / 2, 0, (zc + zf - 2) / 2), ye + 9.2, 'roof');
    S.coping(K, K.rect(30, (zc - zf + 2) / 2, 0, (zc + zf - 2) / 2), ye + 10, ye + 15);
    S.pane(K, fc, 0, 0, 40, 26, 0.2, S.ST); S.pane(K, fc, 0, yb, 22, 14, 0.5, S.ST, 0, true); S.pane(K, fc, 0, yb, 17, 14, 0.9, '#4a2e22', 0, true);
    S.pane(K, fc, 0, yb + 14, 16, 6, 1.2, S.GL, 3);
    S.stoop(K, fc, 0, 30, yb, 3, 2.6, S.ST, S.ST);
    for (const y of [40, 70]) S.win(K, fc, 0, y, 26, 18, { split: 3, head: 'flat' });
    for (const s of [-1, 1]) S.bx(K, fc, s * 22 - 3, s * 22 + 3, 0, ye + 8, 0, 1.6, S.ST);
    K.box(-12, ye + 10, zf - 18, 12, 138, zf + 4, 'wall', 0, 'b');
    S.coping(K, K.rect(12, 11, 0, zf - 7), 138, 143);
    for (const [side, p] of [['f', zf + 4], ['l', -12], ['r', 12]]) { const fo = S.face(side, p), u = side === 'f' ? 0 : zf - 7; for (const d of [-4.5, 4.5]) S.win(K, fo, u + d, 116, 5, 14, { arch: true, head: 'none', sill: S.ST, mull: false }); }
    K.box(-13, 130, zf - 19, 13, 132, zf + 5, S.ST);
    K.flag(0, zf - 7, 139.4, 30, '#b8343a');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 16, zb = -hd + 4;
    S.lowBox(K, -hw + 2, hw - 2, zb, zf + 8, 0, 100, 'wall', FACADE.classic, 'roof');
    K.box(-30, 0, zf, 30, 106, zf + 10, 'wall', 0, 'bn');
    K.box(-12, 106, zf - 18, 12, 138, zf + 4, 'wall', 0, 'b');
  },
});

// The alley garage: a brick garage of the 1920s at the back of the lot, facing the alley, a flat roof sloping
// back behind a low parapet, a wide panelled door and a side door.
bldDesign('nc_garage_brick', { area: 'northcity', w: 52, d: 46, h: 26, role: 'garage', weight: 1.4,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, f = S.face('f', hd);
    S.walls(K, -hw, hw, -hd, hd, 0, 24, 'wall', 0, FACADE.plain);
    K.cap(K.rect(hw, hd), 21.2, 'roof:0.85');
    S.bx(K, f, -hw, hw, 24, 28, -1.4, 0, 'wall'); S.cope(K, -hw, hd - 1.4, hw, hd, 28, S.CO);
    // the door: white panels in rows, under a steel lintel
    S.pane(K, f, -4, 0, 38, 19, 0.3, 'wall:0.7');
    S.pane(K, f, -4, 0, 36, 18, 0.7, '#d9d4c6');
    for (let k = 1; k < 4; k++) S.pane(K, f, -4, k * 4.5 - 0.3, 36, 0.6, 1.0, '#a9a49a');
    for (let k = 1; k < 6; k++) S.pane(K, f, -22 + k * 6, 0, 0.5, 18, 1.0, '#b9b4a8');
    S.bx(K, f, -24, 16, 19, 20.6, 0, 0.8, '#55585a');
    S.door(K, S.face('r', hw), 8, 0, 8, 19, { lite: false, col: '#6b5a48' });
    S.win(K, S.face('l', -hw), 0, 10, 8, 7, { sill: S.CO, head: 'none', mull: false });
  },
  low: K => { const hw = K.hw, hd = K.hd; K.box(-hw, 0, -hd, hw, 26, hd, 'wall', 0, 'b'); K.box(-22, 0, hd, 14, 18, hd + 0.6, '#d9d4c6', 0, 'bn'); },
});

// A wooden alley garage with a gable roof: board siding painted white or grey, swinging double doors, small
// window; a few lean a little and their paint is wearing off.
bldDesign('nc_garage_frame', { area: 'northcity', w: 38, d: 44, h: 34, role: 'garage', weight: 1,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 2, x1 = hw - 2, z1 = hd - 2, z0 = -hd + 2, siding = '#cfcabb', f = S.face('f', z1);
    S.walls(K, x0, x1, z0, z1, 0, 20, siding, 0, FACADE.plain);
    S.gable(K, x0, x1, z0, z1, 20, 12, 'z', '#5a5a5c', siding, 1.6, 1.6);
    for (let x = x0 + 3; x < x1; x += 3.2) S.pane(K, f, x, 0, 0.5, 20 + 12 * (1 - Math.abs(x) / (x1 - x0) * 2) - 0.6, 0.2, '#b2ad9e');
    // the two doors and their cross braces
    for (const s of [-1, 1]) {
      const u = s * 7.6;
      S.pane(K, f, u, 0, 14.6, 17, 0.5, '#8e2e26');
      S.bar(K, f, u - 6.5 * s, 1, u + 6.5 * s, 16, 0.8, '#f0ece2', 0.9);
    }
    S.pane(K, f, 0, 17.4, 32, 1.4, 0.6, '#f0ece2');
    S.win(K, S.face('r', x1), 0, 9, 7, 6, { fr: '#f0ece2', sill: '#f0ece2', head: 'none', mull: false });
  },
  low: K => { const S = STL_BN, hw = K.hw, hd = K.hd; S.lowBox(K, -hw + 2, hw - 2, -hd + 2, hd - 2, 0, 20, '#cfcabb', FACADE.plain); S.gable(K, -hw + 2, hw - 2, -hd + 2, hd - 2, 20, 12, 'z', '#5a5a5c', '#cfcabb', 1.6, 1.6, true); },
});

// ================= Midtown / the Central West End =================

// The three-family walk-up of Pershing and Waterman (1910s): three storeys of brick, a stack of glazed sun
// porches on one side, a single door in the middle under a clay tile hood on brackets leading to the stair hall,
// paired windows, and a red tile pent roof on brackets across the top in front of the parapet.
bldDesign('mt_three_family', { area: 'midtown', w: 100, d: 118, h: 104, weight: 3,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 16, zb = -hd + 14, yb = 4, ye = 96, f = S.face('f', zf), tile = '#a54a35';
    S.walls(K, -hw, hw, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), ye + 6, S.TAR);
    S.walls(K, -hw, hw, zb, zf, ye, ye + 7, 'wall', 0, 0);
    S.cope(K, -hw, zf - 1.4, hw, zf, ye + 7, S.ST);
    S.bx(K, f, -hw, hw, 0, yb, 0, 0.8, S.ST);
    for (const y of [34, 64]) S.bx(K, f, -hw, hw, y - 1, y + 0.6, 0, 0.8, S.ST);
    S.pent(K, -hw, hw, zf, ye - 6, 7, 7, tile, 10);
    // the sun porches: a stack of three, standing out on the left
    S.sunPorch(K, -hw, -hw + 38, zf, hd - 3, [[yb, 34], [34, 64], [64, 92]], true);
    // the entrance in the middle: the door, side lights, a tile hood on two big brackets
    S.door(K, f, 4, yb, 10, 22, { head: 'none' });
    for (const d of [-8, 8]) S.pane(K, f, 4 + d, yb + 4, 3.6, 17, 0.6, S.GL, 3);
    S.gable(K, -8, 16, zf, zf + 7, yb + 31, 5, 'x', tile, 'trim', 0.8, 0.8);
    for (const x of [-6, 14]) K.box(x - 1.2, yb + 22, zf, x + 1.2, yb + 31, zf + 6, 'trim');
    S.stoop(K, f, 4, 18, yb, 2, 3, S.ST, S.ST);
    // the stair hall's windows over the door, paired windows on the right
    for (const y of [42, 72]) S.win(K, f, 4, y, 8, 15, { head: 'flat' });
    for (const y of [10, 40, 70]) for (const u of [28, 39]) S.win(K, f, u, y, 9, 18, { head: y > 10 ? 'none' : 'flat' });
    for (const y of [38, 68]) S.bx(K, f, 22, 45, y + 21, y + 23.5, 0, 1.2, S.ST);
    S.chimney(K, hw - 4, -20, ye + 4, ye + 18, 5, 8);
    S.backPorch(K, -hw + 1, hw - 1, -hd + 1, zb, [34, 64], ye - 4);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 16, zb = -hd + 14;
    S.lowBox(K, -hw, hw, zb, zf, 0, 103, 'wall', FACADE.house, STL_BN.TAR);
    K.box(-hw, 0, zf, -hw + 38, 93, hd - 3, 'wall', 0, 'bn');
    S.pent(K, -hw, hw, zf, 90, 7, 7, '#a54a35', 0);
    K.box(-hw + 1, 0, -hd + 1, hw - 1, 92, zb, STL_BN.PW, 0, 'bn');
  },
});

// The six-family walk-up (1912): three storeys, wide, with a stack of open brick sun porches at each end behind
// stone balustrades, a central entrance with a stone surround, and a low-pitched roof with wide eaves on exposed
// rafters in the Arts and Crafts way.
bldDesign('mt_six_family', { area: 'midtown', w: 134, d: 118, h: 112, weight: 2.4,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 5, x1 = hw - 5, zf = hd - 18, zb = -hd + 14, yb = 4, ye = 94, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.7, (zf - zb) / 2 + 0.7, 0, (zf + zb) / 2), 0, yb, S.ST, 0);
    for (const y of [34, 64]) S.bx(K, f, x0, x1, y - 1, y + 0.6, 0, 0.8, S.ST);
    // the low roof with its wide eaves and the rafter ends showing under them
    S.gable(K, x0, x1, zb, zf, ye, 16, 'x', 'roof', 'wall', 5, 4);
    for (let k = 0; k <= 11; k++) { const x = x0 + (x1 - x0) * k / 11; K.box(x - 0.7, ye - 4.6, zf, x + 0.7, ye - 2, zf + 4.6, 'trim:0.85'); }
    // the porch stacks: open on the left, glazed on the right
    S.sunPorch(K, x0, x0 + 34, zf, hd - 4, [[yb, 34], [34, 64], [64, 92]], false);
    S.sunPorch(K, x1 - 34, x1, zf, hd - 4, [[yb, 34], [34, 64], [64, 92]], true);
    // the entrance: a stone surround, a door and side lights, a stone panel over it
    S.pane(K, f, 0, yb, 26, 30, 0.2, S.ST);
    S.door(K, f, 0, yb, 10, 21, { head: 'none' });
    for (const d of [-8, 8]) S.pane(K, f, d, yb + 3, 3.6, 18, 0.6, S.GL, 3);
    S.stoop(K, f, 0, 22, yb, 2, 3, S.ST, S.ST);
    // the windows between: the stair hall over the door, pairs beside it
    for (const y of [42, 72]) S.win(K, f, 0, y, 9, 16, { head: 'flat' });
    for (const s of [-1, 1]) for (const y of [10, 40, 70]) S.win(K, f, s * 20, y, 10, 18, { head: 'flat', split: 2, mull: false });
    S.chimney(K, 0, -24, ye + 6, ye + 22, 6, 8);
    S.backPorch(K, x0, x1, -hd + 1, zb, [34, 64], ye - 4);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 5, x1 = hw - 5, zf = hd - 18, zb = -hd + 14;
    S.lowBox(K, x0, x1, zb, zf, 0, 94, 'wall', FACADE.house);
    S.gable(K, x0, x1, zb, zf, 94, 16, 'x', 'roof', 'wall', 5, 4, true);
    K.box(x0, 0, zf, x0 + 34, 93, hd - 4, 'wall', 0, 'bn'); K.box(x1 - 34, 0, zf, x1, 93, hd - 4, 'wall', 0, 'bn');
    K.box(x0 + 1, 0, -hd + 1, x1 - 1, 90, zb, STL_BN.PW, 0, 'bn');
  },
});

// The courtyard apartments of the 1920s: four storeys of buff or red brick round a garden court open to the
// street, entrances off the court under stone surrounds, stone bands, and a crenellated parapet with stone
// coping and little stone shields.
bldDesign('mt_courtyard', { area: 'midtown', w: 220, d: 120, h: 128, weight: 1.3,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, ww = 62, zf = hd - 6, zb = -hd + 2, zc = -hd + 52, ye = 122;
    // the two wings and the back range, their windows painted on, parapets with battlements
    const wing = (a, b, z0, z1, skip) => {
      S.walls(K, a, b, z0, z1, 0, ye, 'wall', FACADE.house, FACADE.house, ye + 8, skip);
      K.cap(K.rect((b - a) / 2, (z1 - z0) / 2, (a + b) / 2, (z0 + z1) / 2), ye - 0.8, S.TAR);
    };
    wing(-hw, -hw + ww, zb, zf); wing(hw - ww, hw, zb, zf); wing(-hw + ww - 1, hw - ww + 1, zb, zc, 'lr');
    S.coping(K, [[-hw, zf], [-hw + ww, zf], [-hw + ww, zc], [hw - ww, zc], [hw - ww, zf], [hw, zf], [hw, zb], [-hw, zb]].map(p => p), ye, ye + 5, S.ST);
    // battlements: raised blocks along the street ends and the court
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const x = s * (hw - 6 - k * 12.5); K.box(x - 3.2, ye + 6.5, zf - 2.4, x + 3.2, ye + 11, zf + 0.6, S.ST); }
    for (let k = 0; k < 7; k++) { const x = -hw + ww + 8 + k * (2 * hw - 2 * ww - 16) / 6; K.box(x - 3.2, ye + 6.5, zc - 2.4, x + 3.2, ye + 11, zc + 0.6, S.ST); }
    // the stone bands and base on every face the street and the court see
    for (const [x0, x1, z] of [[-hw, -hw + ww, zf], [hw - ww, hw, zf], [-hw + ww, hw - ww, zc]]) { const fo = S.face('f', z); S.bx(K, fo, x0, x1, 0, 6, 0, 0.8, S.ST); for (const y of [32, 92]) S.bx(K, fo, x0, x1, y, y + 1.8, 0, 0.8, S.ST); }
    for (const [x, side] of [[-hw + ww, 'r'], [hw - ww, 'l']]) { const fo = S.face(side, x); S.bx(K, fo, zc, zf, 0, 6, 0, 0.8, S.ST); for (const y of [32, 92]) S.bx(K, fo, zc, zf, y, y + 1.8, 0, 0.8, S.ST); }
    // the wings' street ends: a stone panel with a shield high up, a bay of stone round the middle windows
    for (const s of [-1, 1]) { const fo = S.face('f', zf), u = s * (hw - ww / 2); S.pane(K, fo, u, ye - 18, 18, 12, 0.5, S.ST); S.pane(K, fo, u, ye - 16, 6, 8, 0.9, '#b8ad96', 0, 0.6); S.bx(K, fo, u - 14, u + 14, 6, ye - 22, 0, 0.6, 'wall:0.92'); }
    // the entrances off the court: one in the back range, one in each wing, with stone surrounds and lamps
    const fb = S.face('f', zc);
    S.pane(K, fb, 0, 0, 22, 32, 0.4, S.ST, 0, 0.5); S.door(K, fb, 0, 4, 10, 22, { fr: S.ST });
    K.box(-9, 0, zc, 9, 4, zc + 8, S.ST);
    for (const [x, side] of [[-hw + ww, 'r'], [hw - ww, 'l']]) { const fo = S.face(side, x); S.pane(K, fo, zc + 34, 0, 18, 30, 0.4, S.ST); S.door(K, fo, zc + 34, 4, 9, 21, { fr: S.ST }); }
    // the garden court: lawn, a path to each door, clipped shrubs, a little fountain
    K.box(-hw + ww, 0, zc, hw - ww, 0.8, zf, '#5c7a3e', 0, 'b');
    K.box(-5, 0.8, zc, 5, 1.2, zf + 4, S.CO, 0, 'b');
    K.box(-hw + ww, 0.8, zc + 30, hw - ww, 1.2, zc + 38, S.CO, 0, 'b');
    for (const x of [-34, -18, 18, 34]) K.box(x - 5, 0.8, zf - 12, x + 5, 6, zf - 4, '#3f5f32');
    K.cyl(0, 0.8, zc + 20, 7, 3, S.ST, 12); K.cyl(0, 3.8, zc + 20, 1.5, 6, S.ST, 8);
    // a low wall and gate piers across the court's open front
    for (const s of [-1, 1]) { K.box(s * 6, 0, zf - 1.6, s * (hw - ww), 5, zf, S.ST); K.box(s * 6 - 2.5, 0, zf - 2.4, s * 6 + 2.5, 12, zf + 0.8, S.ST); }
    // rooftop: a stair house and a few vents
    K.box(-12, ye - 0.8, zb + 10, 12, ye + 14, zb + 30, 'wall:0.9'); K.cap(K.rect(13, 11, 0, zb + 20), ye + 14, S.TAR);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, ww = 62, zf = hd - 6, zb = -hd + 2, zc = -hd + 52;
    S.lowBox(K, -hw, -hw + ww, zb, zf, 0, 127, 'wall', FACADE.house, STL_BN.TAR);
    S.lowBox(K, hw - ww, hw, zb, zf, 0, 127, 'wall', FACADE.house, STL_BN.TAR);
    S.lowBox(K, -hw + ww, hw - ww, zb, zc, 0, 127, 'wall', FACADE.house, STL_BN.TAR);
    K.box(-hw + ww, 0, zc, hw - ww, 0.8, zf, '#5c7a3e', 0, 'b');
  },
});

// The 1920s apartment hotel on Lindell and Kingshighway: an H-shaped tower of twelve storeys, a two-storey
// limestone base with an arcade of tall arched windows and a canopied entrance, a brick shaft, a band of stone
// under the top floor, and shaped stone gables crowning the two wings.
bldDesign('mt_apt_hotel', { area: 'midtown', w: 200, d: 120, h: 262, weight: 0.45,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, ww = 66, zf = hd - 8, zb = -hd + 2, zl = zf - 26, yb = 44, ye = 250;
    const parts = [[-hw, -hw + ww, zb, zf], [hw - ww, hw, zb, zf], [-hw + ww - 1, hw - ww + 1, zb + 10, zl]];
    for (const [a, b, z0, z1] of parts) {
      const R = K.rect((b - a) / 2, (z1 - z0) / 2, (a + b) / 2, (z0 + z1) / 2);
      // the stone base, the brick shaft with its windows, the stone band and the top storey
      K.ring(R, 0, yb, S.ST, FACADE.classic, yb + 6);
      K.ring(R, yb, ye - 20, 'wall', FACADE.punched);
      K.band(R, ye - 21, 3, 1.4, S.ST);
      K.ring(R, ye - 18, ye, 'wall', FACADE.punched, ye);
      K.ring(R, ye, ye + 8, 'wall', 0);
      K.band(R, yb - 2, 3, 1.4, S.ST);
      K.cap(R, ye + 7.2, S.TAR);
      K.ring(K.grow(R, 1), ye + 8, ye + 9.6, S.ST, 0);
    }
    // the shaped gables on the two wings' fronts
    for (const s of [-1, 1]) {
      const u = s * (hw - ww / 2), fo = S.face('f', zf - 0.2);
      S.flat(K, fo, [[u - 24, ye + 8], [u + 24, ye + 8], [u + 24, ye + 14], [u + 14, ye + 20], [u + 14, ye + 26], [u + 6, ye + 32], [u - 6, ye + 32], [u - 14, ye + 26], [u - 14, ye + 20], [u - 24, ye + 14]], 0.4, 'wall');
      K.box(u - 7, ye + 32, zf - 3, u + 7, ye + 34, zf + 1, S.ST); K.box(u - 25, ye + 14, zf - 3, u - 13, ye + 15.4, zf + 1, S.ST); K.box(u + 13, ye + 14, zf - 3, u + 25, ye + 15.4, zf + 1, S.ST);
      K.box(u - 14, ye + 8, zf - 3, u + 14, ye + 32, zf - 0.2, 'wall', 0, 'bs');
      S.pane(K, fo, u, ye + 16, 8, 8, 0.8, S.ST, 0, true);
      // stone quoins up the wing's front corners
      for (let y = yb; y < ye - 22; y += 12) for (const x of [u - ww / 2, u + ww / 2]) K.box(x - 2.5, y, zf - 2.5, x + 2.5, y + 6, zf + 0.6, S.ST);
    }
    // the arcade: tall arched windows across each wing's base and the link
    for (const [x0, x1, z] of [[-hw, -hw + ww, zf], [hw - ww, hw, zf]]) { const fo = S.face('f', z); for (let k = 0; k < 4; k++) S.win(K, fo, x0 + ww * (k + 0.5) / 4, 8, 9, 24, { arch: true, head: 'arch', hc: '#e2dac6', sill: null, mull: false }); }
    // the entrance in the link: a canopy on chains, revolving doors, a stone frontispiece
    const fl = S.face('f', zl);
    S.pane(K, fl, 0, 0, 40, 40, 0.3, '#e2dac6');
    for (const d of [-9, 0, 9]) S.door(K, fl, d, 0, 7.5, 22, { col: '#3a3632', fr: '#c9a24a' });
    K.box(-18, 28, zl, 18, 31, zl + 22, '#2d2a28'); K.glow(-17, 27.4, zl + 1, 17, 28, zl + 21, '#f2e2b8');
    for (const x of [-16, 16]) K.strut([x, 40, zl], [x, 31, zl + 21], 0.4, S.IR);
    K.box(-hw + ww, 0, zl, hw - ww, 0.6, zf, S.CO, 0, 'b');
    for (const x of [-24, 24]) K.box(x - 6, 0.6, zl + 4, x + 6, 7, zl + 16, '#3f5f32');
    // the roof: a water tank on its stand and an elevator house
    K.box(-16, ye + 7.2, zb + 14, 16, ye + 30, zb + 36, 'wall:0.9'); K.cap(K.rect(17, 12, 0, zb + 25), ye + 30, S.TAR);
    for (const [x, z] of [[-hw + 20, zb + 20], [-hw + 32, zb + 20], [-hw + 20, zb + 32], [-hw + 32, zb + 32]]) K.box(x - 0.8, ye + 7.2, z - 0.8, x + 0.8, ye + 22, z + 0.8, S.IR);
    K.cyl(-hw + 26, ye + 22, zb + 26, 10, 16, '#6b5240', 12); K.cone(-hw + 26, ye + 38, zb + 26, 10.5, 6, '#4a3a30', 12);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, ww = 66, zf = hd - 8, zb = -hd + 2, zl = zf - 26;
    S.lowBox(K, -hw, -hw + ww, zb, zf, 0, 258, 'wall', FACADE.punched, STL_BN.TAR);
    S.lowBox(K, hw - ww, hw, zb, zf, 0, 258, 'wall', FACADE.punched, STL_BN.TAR);
    S.lowBox(K, -hw + ww, hw - ww, zb + 10, zl, 0, 258, 'wall', FACADE.punched, STL_BN.TAR);
  },
});

// The Georgian mansion of Portland and Westmoreland Places: two and a half storeys of red brick, a symmetrical
// front of five bays, a columned entrance portico with a pediment, stone quoins and keystones, a hipped slate
// roof with three dormers and tall chimneys at each end.
bldDesign('mt_georgian', { area: 'midtown', w: 182, d: 118, h: 106, weight: 1,
  palette: { wall: ['#8a4a36', '#7e3528', '#93503c', '#9c4a35', '#a65a3e'], trim: ['#e8e0cc', '#efe8da'], roof: ['#4a4a4f', '#5f6a6a', '#3f4044', '#55565c'] },
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 8, x1 = hw - 8, zf = hd - 20, zb = -hd + 8, yb = 6, ye = 70, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.8, (zf - zb) / 2 + 0.8, 0, (zf + zb) / 2), 0, yb, S.ST, 0);
    K.band(K.rect(x1, (zf - zb) / 2, 0, (zf + zb) / 2), 37, 1.8, 0.9, S.ST);
    // a stone cornice with modillions, then the slate roof
    K.band(K.rect(x1, (zf - zb) / 2, 0, (zf + zb) / 2), ye - 5, 5, 3.2, 'trim');
    for (let k = 0; k < 15; k++) { const x = x0 + 4 + (x1 - x0 - 8) * k / 14; K.box(x - 0.9, ye - 7, zf, x + 0.9, ye - 5, zf + 2.6, 'trim'); }
    S.hip(K, x0 - 2, x1 + 2, zb - 2, zf + 2, ye, 36, 'roof', 1);
    for (const u of [-44, 0, 44]) S.dormer(K, u, zf - 6, ye + 6, 14, ye + 20, 7, 14, 'trim', 'roof', u === 0 ? 'gable' : 'hip', { ww: 8 });
    // the quoins at the corners
    for (const x of [x0, x1]) for (let y = yb; y < ye - 8; y += 9) { const w = (y / 9) % 2 < 1 ? 7 : 4.5; K.box(x < 0 ? x - 0.6 : x - w, y, zf - 5, x < 0 ? x + w : x + 0.6, y + 4.5, zf + 0.6, S.ST); }
    // five bays of tall windows with stone keystone lintels, shutters
    for (const u of [-58, -30, 30, 58]) {
      S.win(K, f, u, 12, 10, 22, { head: 'flat', fr: '#f2eee4' }); S.win(K, f, u, 44, 10, 19, { head: 'flat', fr: '#f2eee4' });
      for (const [y, h] of [[12, 22], [44, 19]]) for (const d of [-8.4, 8.4]) S.pane(K, f, u + d, y, 5.2, h, 0.5, '#2f3a32');
    }
    S.win(K, f, 0, 46, 12, 15, { head: 'flat', fr: '#f2eee4', arch: true });
    // the portico: four columns, an entablature and a pediment, steps up, the door with a fanlight
    const pz = hd - 7;
    K.box(-22, 0, zf, 22, yb, pz, S.ST, 0, 'b');
    for (const x of [-18, -7, 7, 18]) K.column(x, pz - 3, 1.9, yb, 34, '#f0ece2', true);
    K.box(-22, 34, zf, 22, 39, pz, '#f0ece2'); K.pediment(0, pz, 23, 39, 10, pz - zf, '#f0ece2');
    S.door(K, f, 0, yb, 11, 24, { arch: true, fr: '#f0ece2', col: '#2a3a30' });
    S.stoop(K, S.face('f', pz), 0, 30, yb, 3, 2.3, S.ST);
    // tall chimneys at the ends of the roof
    for (const s of [-1, 1]) { S.chimney(K, s * (x1 - 18), -8, ye + 10, ye + 46, 8, 16); }
    // a garden wall and gate piers along the front of the lot
    for (const s of [-1, 1]) K.box(s * 30, 0, hd - 1.4, s * hw, 4, hd, 'wall:0.9');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 8, x1 = hw - 8, zf = hd - 20, zb = -hd + 8;
    S.lowBox(K, x0, x1, zb, zf, 0, 70, 'wall', FACADE.house);
    S.hip(K, x0 - 2, x1 + 2, zb - 2, zf + 2, 70, 36, 'roof', 1, true);
    K.box(-22, 0, zf, 22, 44, hd - 7, '#f0ece2', 0, 'bn');
  },
});

// The Tudor mansion of the private places: an irregular house of brick with stone trim, a big steep front gable
// and a smaller one, their upper storeys half-timbered over pale stucco, leaded casement windows in groups, a
// stone-framed arched door, a tall chimney stack on the front, a slate roof.
bldDesign('mt_tudor', { area: 'midtown', w: 176, d: 118, h: 100, weight: 0.8,
  palette: { wall: ['#8a4a36', '#7e3528', '#6b4a37', '#93503c', '#9c4a35'], trim: ['#d9cfbb', '#e8e0cc'], roof: ['#4a4a4f', '#5f6a6a', '#3f4044', '#5a4a44'] },
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 6, x1 = hw - 6, zf = hd - 26, zb = -hd + 6, yb = 4, ye = 62, stucco = '#e6dcc4', tim = '#3e2e24';
    const f = S.face('f', zf);
    // the main range: brick below, a ridge along the front, steep
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.7, (zf - zb) / 2 + 0.7, 0, (zf + zb) / 2), 0, yb, S.ST, 0);
    S.gable(K, x0, x1, zb, zf, ye, 40, 'x', 'roof', 'wall', 2.5, 2);
    // a gabled wing: brick ground floor, half-timbered stucco above and in its gable
    const wingG = (a, b, z1, yt, rh) => {
      const fo = S.face('f', z1), c = (a + b) / 2, w = b - a;
      S.walls(K, a, b, zf - 4, z1, 0, 34, 'wall', 0, FACADE.plain, 0, 'b');
      S.walls(K, a, b, zf - 4, z1, 34, yt, stucco, 0, FACADE.plain, 0, 'b');
      K.box(a - 0.6, 33, zf - 4, b + 0.6, 35.6, z1 + 1.6, S.ST);
      S.gable(K, a, b, zf - 40, z1, yt, rh, 'z', 'roof', stucco, 2.2, 2.5);
      // timbers: posts, a rail, braces, and in the gable a king post and struts
      const n = Math.round(w / 7);
      for (let k = 0; k <= n; k++) S.bar(K, fo, a + w * k / n, 35.6, a + w * k / n, yt, 0.8, tim, 0.8);
      S.bar(K, fo, a, yt - 0.8, b, yt - 0.8, 0.9, tim, 0.8);
      S.bar(K, fo, a + 1, 36, a + w / n, yt - 1, 0.7, tim, 0.8); S.bar(K, fo, b - 1, 36, b - w / n, yt - 1, 0.7, tim, 0.8);
      S.bar(K, fo, c, yt, c, yt + rh - 2, 0.8, tim, 0.8);
      for (const t of [0.3, 0.6]) S.bar(K, fo, a + w / 2 * t, yt + rh * t, b - w / 2 * t, yt + rh * t, 0.7, tim, 0.8);
      S.bar(K, fo, c, yt + rh * 0.3, a + w * 0.2, yt + 1, 0.6, tim, 0.8); S.bar(K, fo, c, yt + rh * 0.3, b - w * 0.2, yt + 1, 0.6, tim, 0.8);
      // a group of casements upstairs, a stone bay window below
      S.win(K, fo, c, 42, Math.min(26, w - 14), 14, { split: 4, mull: false, head: 'none', sill: tim, fr: tim });
      return fo;
    };
    wingG(-hw + 8, -18, hd - 6, 68, 34);
    wingG(36, hw - 12, zf + 8, 62, 24);
    // the big gable's ground floor: a three-sided stone bay window
    const bay = [[-62, hd - 6], [-26, hd - 6], [-30, hd - 1], [-58, hd - 1]];
    K.ring(bay, 0, 30, S.ST, 0); K.cap(K.grow(bay, 1), 30, S.TAR);
    for (let k = 0; k < 3; k++) { const a = bay[(k + 1) % 4], b = bay[(k + 2) % 4], fo = S.face2(b, a); S.win(K, fo, fo.len / 2, 9, fo.len - 3, 17, { split: k === 1 ? 4 : 1, mull: false, head: 'none', sill: null, fr: tim }); }
    // the entry between the gables: an arched stone door frame, a little gabled hood
    S.pane(K, f, 8, 0, 18, 26, 0.2, S.ST, 0, 0.5); S.door(K, f, 8, yb, 10, 20, { arch: 0.5, fr: S.ST, col: '#4a2e1e', lite: false });
    S.stoop(K, f, 8, 18, yb, 2, 3, S.ST);
    // casements on the main range and the small gable
    for (const u of [-4, 20]) S.win(K, f, u, 40, 12, 14, { split: 2, mull: false, head: 'flat', fr: tim });
    S.win(K, S.face('f', zf + 8), (36 + hw - 12) / 2, 9, 20, 17, { split: 3, mull: false, head: 'flat', fr: tim });
    // the tall front chimney with clustered flues, and one at the back
    K.box(-14, 0, zf, -4, ye + 30, zf + 5, 'wall:0.95', 0, 'b');
    for (const x of [-12, -6]) { K.box(x - 2, ye + 30, zf + 0.5, x + 2, ye + 40, zf + 4.5, 'wall:0.9'); K.box(x - 2.6, ye + 40, zf - 0.1, x + 2.6, ye + 41.6, zf + 5.1, S.ST); }
    S.chimney(K, x1 - 20, zb + 16, ye + 10, ye + 44, 8, 8);
    // a low brick garden wall along the front
    K.box(-hw + 2, 0, hd - 1.4, -24, 5, hd, 'wall:0.9'); K.box(30, 0, hd - 1.4, hw - 2, 5, hd, 'wall:0.9');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 6, x1 = hw - 6, zf = hd - 26, zb = -hd + 6;
    S.lowBox(K, x0, x1, zb, zf, 0, 62, 'wall', FACADE.house);
    S.gable(K, x0, x1, zb, zf, 62, 40, 'x', 'roof', 'wall', 2.5, 2, true);
    S.lowBox(K, -hw + 8, -18, zf - 4, hd - 6, 0, 68, '#e6dcc4', FACADE.house);
    S.gable(K, -hw + 8, -18, zf - 40, hd - 6, 68, 34, 'z', 'roof', '#e6dcc4', 2.2, 2.5, true);
  },
});

// The Italian Renaissance villa: three storeys of buff brick or stucco, a low hipped roof of red clay tile on
// wide bracketed eaves, an arcaded loggia of three arches in the middle of the ground floor, a balcony with a
// stone balustrade over it, arched windows below and square ones above.
bldDesign('mt_villa', { area: 'midtown', w: 164, d: 116, h: 106, weight: 0.7,
  palette: { wall: ['#d9c9a8', '#e3d6bc', '#c9b48e', '#d7c2a0', '#e8dcc4'], trim: ['#efe8da', '#e0d6c0'], roof: ['#a54a35', '#b25a3c', '#9a4632'] },
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 10, x1 = hw - 10, zf = hd - 14, zb = -hd + 10, yb = 5, ye = 92, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.8, (zf - zb) / 2 + 0.8, 0, (zf + zb) / 2), 0, yb, 'trim:0.85', 0);
    K.band(K.rect(x1, (zf - zb) / 2, 0, (zf + zb) / 2), 34, 2, 1, 'trim');
    // the wide tiled eaves on brackets all round, and the low tiled hip roof
    S.hip(K, x0, x1, zb, zf, ye, 20, 'roof', 9);
    for (const [fo, a, b] of [[f, x0, x1], [S.face('b', zb), x0, x1], [S.face('l', x0), zb, zf], [S.face('r', x1), zb, zf]]) {
      const n = Math.round((b - a) / 10);
      for (let k = 0; k <= n; k++) { const u = a + 2 + (b - a - 4) * k / n; S.bx(K, fo, u - 1.2, u + 1.2, ye - 9, ye - 5, 0, 6.4, 'trim'); }
    }
    // the loggia: three round arches on piers, set back, the door behind the middle one
    for (let k = -1; k <= 1; k++) { S.pane(K, f, k * 20, yb, 16, 18, 0.3, 'trim'); S.pane(K, f, k * 20, yb, 13, 18, 0.7, '#3a3028', 0, true); }
    S.door(K, f, 0, yb, 9, 18, { arch: true, fr: '#3a3028', col: '#4a2e1e' });
    for (const d of [-20, 20]) S.win(K, f, d, yb + 4, 8, 14, { arch: true, sill: null, head: 'none', mull: false });
    S.stoop(K, f, 0, 50, yb, 2, 3, 'trim');
    // the balcony over the loggia
    K.box(-32, 34, zf, 32, 36.5, zf + 6, 'trim'); S.rail(K, -32, 32, zf + 5, 36.5, 9, 'trim');
    for (const d of [-20, 0, 20]) S.win(K, f, d, 38, 9, 20, { arch: 0.4, head: 'none', sill: null, fr: '#f2eee4' });
    // the outer bays: arched windows below in stone surrounds, square ones above
    for (const u of [-56, 56]) {
      S.win(K, f, u, 10, 11, 18, { arch: true, head: 'arch', hc: 'trim', fr: '#f2eee4' });
      S.win(K, f, u, 42, 10, 18, { head: 'flat', hc: 'trim', fr: '#f2eee4' });
      S.win(K, f, u, 70, 9, 12, { head: 'none', fr: '#f2eee4' });
    }
    for (const u of [-20, 0, 20]) S.win(K, f, u, 70, 8, 12, { head: 'none', fr: '#f2eee4' });
    for (const s of [-1, 1]) S.chimney(K, s * (x1 - 12), -10, ye + 8, ye + 26, 7, 9, 'wall:0.9');
    // a stuccoed garden wall with an iron gate
    for (const s of [-1, 1]) K.box(s * 14, 0, hd - 1.4, s * hw, 7, hd, 'wall:0.95');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 10, x1 = hw - 10, zf = hd - 14, zb = -hd + 10;
    S.lowBox(K, x0, x1, zb, zf, 0, 92, 'wall', FACADE.house);
    S.hip(K, x0, x1, zb, zf, 92, 20, 'roof', 9, true);
  },
});

// The central-passage house of Kingsbury and Washington Terrace (1909): two and a half storeys of brick,
// symmetrical, a hipped roof with three dormers and wide eaves, a central door with side lights under a small
// porch of paired round columns, a glazed sun room on one side.
bldDesign('mt_foursquare', { area: 'midtown', w: 112, d: 116, h: 92, weight: 1.6,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 4, x1 = hw - 26, zf = hd - 22, zb = -hd + 6, yb = 5, ye = 64, f = S.face('f', zf), cx = (x0 + x1) / 2;
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect((x1 - x0) / 2 + 0.7, (zf - zb) / 2 + 0.7, cx, (zf + zb) / 2), 0, yb, S.ST, 0);
    S.hip(K, x0, x1, zb, zf, ye, 26, 'roof', 4);
    for (const d of [-26, 0, 26]) S.dormer(K, cx + d, zf - 4, ye + 4, 11, ye + 16, 5, 12, 'trim', 'roof', 'hip', { ww: 6 });
    // the front: three bays, the door with side lights in the middle, a little porch of paired columns
    S.door(K, f, cx, yb, 10, 22, { head: 'none', fr: '#f2eee4' });
    for (const d of [-8.4, 8.4]) S.pane(K, f, cx + d, yb + 4, 4, 17, 0.6, S.GL, 3);
    for (const d of [-26, 26]) { S.win(K, f, cx + d, 11, 11, 20, { head: 'flat', fr: '#f2eee4' }); S.win(K, f, cx + d, 40, 10, 18, { head: 'flat', fr: '#f2eee4' }); }
    S.win(K, f, cx, 42, 8, 14, { head: 'flat', fr: '#f2eee4' });
    const pz = hd - 8;
    K.box(cx - 16, 0, zf, cx + 16, yb, pz, S.ST, 0, 'b');
    for (const s of [-1, 1]) for (const d of [11, 14.5]) K.column(cx + s * d, pz - 2.5, 1.4, yb, 30, '#f0ece2');
    K.box(cx - 17, 30, zf, cx + 17, 34, pz + 0.5, '#f0ece2'); S.rail(K, cx - 16, cx + 16, pz - 0.6, 34, 8, '#f0ece2');
    S.stoop(K, S.face('f', pz), cx, 16, yb, 2, 3, S.ST);
    // the sun room on the right: one storey, nearly all glass, a flat roof with a railing
    const sx0 = x1, sx1 = hw - 3, sz0 = zf - 46, sz1 = zf - 6;
    K.box(sx0, 0, sz0, sx1, 8, sz1, 'wall', 0, 'b');
    for (const [fo, u, w] of [[S.face('f', sz1), (sx0 + sx1) / 2, sx1 - sx0 - 5], [S.face('r', sx1), (sz0 + sz1) / 2, sz1 - sz0 - 5]]) S.win(K, fo, u, 9, w, 18, { split: Math.round(w / 6), mull: false, head: 'none', sill: S.ST, fr: '#f2eee4' });
    K.box(sx0, 8, sz0, sx1, 29, sz1, 'wall:0.95', 0, 'b');
    K.box(sx0, 29, sz0, sx1 + 0.8, 32, sz1 + 0.8, '#f0ece2'); S.rail(K, sx0, sx1, sz1 - 0.4, 32, 7, '#f0ece2');
    S.chimney(K, x0 + 10, -8, ye + 6, ye + 30, 6, 8);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 4, x1 = hw - 26, zf = hd - 22, zb = -hd + 6;
    S.lowBox(K, x0, x1, zb, zf, 0, 64, 'wall', FACADE.house);
    S.hip(K, x0, x1, zb, zf, 64, 26, 'roof', 4, true);
    K.box(x1, 0, zf - 46, hw - 3, 32, zf - 6, 'wall', 0, 'b');
  },
});

// The Euclid Avenue shop block: three storeys of brick, two shopfronts with striped canvas awnings either side
// of the door to the flats upstairs, two-storey oriel bays of pressed metal over the shops, a corbelled cornice
// and a name panel in the parapet.
bldDesign('mt_storefront', { area: 'midtown', w: 130, d: 116, h: 104, weight: 1.1,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 4, ye = 94, y1 = 34, f = S.face('f', zf);
    S.walls(K, -hw, hw, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), ye - 0.8, S.TAR);
    S.bx(K, f, -hw, hw, ye, ye + 8, -2, 0, 'wall'); S.cope(K, -hw, zf - 2, hw, zf - 0.6, ye + 8, S.ST);
    S.bx(K, f, -18, 18, ye + 8, ye + 13, -2, 0, 'wall'); S.cope(K, -18, zf - 2, 18, zf - 0.6, ye + 13, S.ST);
    S.pane(K, f, 0, ye + 2, 24, 7, 0.5, S.ST); S.letters(K, f, -9, 9, ye + 3.5, 3.4, '#6b5a48', 0.8, 21);
    S.corbel(K, -hw, hw, zf, ye - 7, 'wall', S.ST);
    // the shops, their awnings and the stone sign band
    for (const s of [-1, 1]) {
      const a = s < 0 ? -hw + 2 : 9, b = s < 0 ? -9 : hw - 2;
      S.shop(K, f, a, b, 0, y1 - 4, 'trim', s < 0 ? -18 : 18);
      // (a striped canvas awning sloping out over the sidewalk)
      const awn = s < 0 ? '#2f5a46' : '#7a2a2a';
      for (let k = 0; k < 8; k++) { const u0 = a + (b - a) * k / 8, u1 = a + (b - a) * (k + 1) / 8; S.quad(K, [u0, y1 - 10, zf + 11], [u1, y1 - 10, zf + 11], [u1, y1 - 2, zf], [u0, y1 - 2, zf], k % 2 ? '#e8e0cc' : awn, [0, 11, 8]); }
      S.quad(K, [a, y1 - 13, zf + 11], [b, y1 - 13, zf + 11], [b, y1 - 10, zf + 11], [a, y1 - 10, zf + 11], awn, [0, 0, 1]);
      for (const x of [a, b]) S.poly(K, [[x, y1 - 10, zf + 11], [x, y1 - 2, zf], [x, y1 - 10, zf]], awn, [x === a ? -1 : 1, 0, 0]);
    }
    S.bx(K, f, -hw, hw, y1 - 4, y1, 0, 1.4, S.ST);
    // the door to the flats between the shops
    S.door(K, f, 0, 0, 9, 22, { head: 'flat', hc: S.ST });
    // the oriels: three-sided bays of pressed metal on the second and third floors, with windows on each face
    for (const s of [-1, 1]) {
      const c = s * 36, bay = [[c - 17, zf], [c + 17, zf], [c + 12, zf + 7], [c - 12, zf + 7]];
      K.ring(bay, y1 + 4, ye - 10, 'trim', 0); K.cap(bay, y1 + 4, 'trim:0.7', false);
      K.band(bay, ye - 10, 3, 1.4, 'trim:1.05');
      K.box(c - 9, y1 + 1, zf, c + 9, y1 + 4, zf + 5, 'trim:0.85');
      for (const y of [y1 + 8, y1 + 36]) {
        for (let k = 0; k < 3; k++) { const p = bay[(k + 1) % 4], q = bay[(k + 2) % 4], fo = S.face2(q, p); S.win(K, fo, fo.len / 2, y, k === 1 ? 14 : 5, 18, { head: 'none', sill: null, mull: k === 1, fr: 'trim:0.85' }); }
        S.bx(K, S.face('f', zf + 7), c - 12, c + 12, y + 21, y + 24, 0, 0.6, 'trim:0.9');
      }
    }
    for (const y of [42, 70]) S.win(K, f, 0, y, 8, 18, { head: 'flat' });
    // fire escape stair at the back, rooftop vents
    S.backPorch(K, -hw + 1, -hw + 50, -hd + 1, zb, [34, 64], ye - 4);
    K.box(20, ye - 0.8, -30, 34, ye + 6, -18, '#9aa0a3');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 8, zb = -hd + 4;
    S.lowBox(K, -hw, hw, zb, zf, 0, 94, 'wall', FACADE.house, STL_BN.TAR);
    K.box(-hw, 94, zf - 2, hw, 102, zf + 3, 'wall', 0, 'b');
    for (const s of [-1, 1]) K.box(s * 36 - 15, 38, zf, s * 36 + 15, 84, zf + 7, 'trim', 0, 'bn');
    K.box(-hw + 2, 24, zf, hw - 2, 32, zf + 10, '#7a2a2a', 0, 'n');
  },
});

// The 1960s condominium tower on Lindell and Kingshighway: a slab of twenty-two storeys, its long front lined
// with balconies on every floor behind glass rails, white concrete floor edges and brick end walls, a glass
// lobby under a flat canopy on a drive, and a mechanical penthouse on the roof.
bldDesign('mt_condo_tower', { area: 'midtown', w: 210, d: 104, h: 462, weight: 0.3,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 4, x1 = hw - 4, zf = hd - 26, zb = -hd + 6, fl = 20, nF = 22, y0 = 24, ye = y0 + nF * fl, conc = '#e4e0d6';
    // the lobby storey: glass, set back under the tower
    S.walls(K, x0 + 10, x1 - 10, zb + 6, zf - 10, 0, y0, S.GL, FACADE.curtain, FACADE.curtain);
    K.box(x0, y0 - 2, zb, x1, y0, zf, conc);
    for (let k = 0; k <= 8; k++) { const x = x0 + 3 + (x1 - x0 - 6) * k / 8; K.box(x - 2.5, 0, zf - 4, x + 2.5, y0 - 2, zf - 1, conc); K.box(x - 2.5, 0, zb + 1, x + 2.5, y0 - 2, zb + 4, conc); }
    // the slab: ribbon windows behind the balconies, brick end walls
    S.walls(K, x0, x1, zb, zf - 6, y0, ye, S.GL, FACADE.curtain, FACADE.curtain, 0, 'lrb');
    S.walls(K, x0, x1, zb, zf - 6, y0, ye, '#cfcabe', FACADE.ribbon, FACADE.ribbon, 0, 'flr');
    for (const s of [-1, 1]) { const x = s < 0 ? x0 : x1; K.box(Math.min(x, x - s * 0.1), y0, zb, Math.max(x, x + s * 6) , ye + 6, zf, 'wall', 0, 'b'); }
    // every floor: a concrete slab running out to the balcony edge, and its glass rail
    for (let k = 0; k < nF; k++) {
      const y = y0 + k * fl;
      K.box(x0 + 6, y, zf - 6, x1 - 6, y + 1.8, zf, conc, 0, 'n');
      S.pane(K, S.face('f', zf), 0, y + 1.8, x1 - x0 - 12, 7, 0.3, '#8fa6ad', 3);
      K.box(x0 + 6, y + 8.8, zf - 0.6, x1 - 6, y + 9.6, zf + 0.6, conc);
      K.box(x0 + 6, y, zb - 1.4, x1 - 6, y + 1.8, zb, conc, 0, 's');
      for (const x of [-hw / 3, hw / 3]) K.box(x - 1, y + 1.8, zf - 6, x + 1, y + fl, zf - 0.4, conc, 0, 'tb');
    }
    K.box(x0, ye, zb, x1 + 0.1, ye + 6, zf, conc);
    K.cap(K.rect((x1 - x0) / 2 - 6, (zf - zb) / 2 - 1, 0, (zf + zb) / 2), ye + 6.4, S.TAR);
    // the penthouse with the lift machinery, and cooling plant
    K.box(-40, ye + 6, zb + 14, 40, ye + 34, zf - 18, 'wall:0.9'); K.cap(K.rect(41, (zf - zb - 32) / 2 + 1, 0, (zf + zb - 4) / 2), ye + 34, conc);
    K.box(50, ye + 6, zb + 18, 70, ye + 18, zb + 36, '#9aa0a3');
    // the canopy over the drive to the door, on two posts, and a planter bed
    K.box(-30, y0 - 4, zf - 10, 30, y0 - 1.2, hd - 2, conc); K.glow(-29, y0 - 4.6, zf - 9, 29, y0 - 4, hd - 3, '#f2e8cc');
    for (const x of [-26, 26]) K.box(x - 1.4, 0, hd - 6, x + 1.4, y0 - 4, hd - 3, conc);
    K.box(-hw + 6, 0, hd - 10, -40, 4, hd - 2, '#9a958c'); K.box(-hw + 7, 4, hd - 9, -41, 6, hd - 3, '#3f5f32');
    K.box(40, 0, hd - 10, hw - 6, 4, hd - 2, '#9a958c'); K.box(41, 4, hd - 9, hw - 7, 6, hd - 3, '#3f5f32');
    K.box(-30, 0, zf - 10, 30, 0.5, hd - 2, '#5d5d5f', 0, 'b');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 4, x1 = hw - 4, zf = hd - 26, zb = -hd + 6, ye = 24 + 440;
    K.ring(K.rect((x1 - x0) / 2, (zf - zb) / 2, 0, (zf + zb) / 2), 0, ye + 6, '#a9b3b6', FACADE.ribbon); K.cap(K.rect((x1 - x0) / 2, (zf - zb) / 2, 0, (zf + zb) / 2), ye + 6, '#d4d0c6');
    for (const s of [-1, 1]) K.box(s < 0 ? x0 - 0.5 : x1 - 6, 24, zb - 0.5, s < 0 ? x0 + 6 : x1 + 0.5, ye + 6.5, zf + 0.5, 'wall', 0, 'b');
    K.box(-40, ye + 6, zb + 14, 40, ye + 34, zf - 18, 'wall:0.9', 0, 'b');
  },
});

// The two-family flat with a sleeping porch (Waterman, 1910s): two storeys of brick, the two doors side by side
// on a wide front porch on brick piers, the porch roof carrying an enclosed sleeping porch of windows for the
// upper flat, and a low pyramid roof with wide eaves over all.
bldDesign('mt_two_family', { area: 'midtown', w: 86, d: 114, h: 86, weight: 1.6,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 5, x1 = hw - 5, zf = hd - 24, zb = -hd + 14, yb = 5, ye = 64, f = S.face('f', zf);
    S.walls(K, x0, x1, zb, zf, 0, ye, 'wall', 0, FACADE.house, ye + 8);
    K.ring(K.rect(x1 + 0.6, (zf - zb) / 2 + 0.6, 0, (zf + zb) / 2), 0, yb, S.ST, 0);
    S.hip(K, x0, x1, zb, zf, ye, 20, 'roof', 5);
    // the ground floor behind the porch: the two doors and a wide window
    for (const u of [-24, -12]) S.door(K, f, u, yb, 8.6, 21, { head: 'none' });
    S.win(K, f, 14, 11, 24, 18, { split: 3, mull: false, head: 'flat' });
    // the porch: brick piers, a brick rail wall, then the sleeping porch on its roof: brick to the sill, a band
    // of windows all round, and its own low hip roof
    const pz = hd - 6;
    K.box(x0, 0, zf, x1, yb, pz, 'wall:0.9', 0, 'b'); K.box(x0, yb - 0.4, zf, x1, yb, pz, S.PF);
    for (const x of [x0 + 4, -10, 10, x1 - 4]) K.box(x - 4, yb, pz - 8, x + 4, 32, pz, 'wall');
    for (const [a, b] of [[x0 + 8, -14], [14, x1 - 8]]) { K.box(a, yb, pz - 6, b, yb + 9, pz - 2, 'wall'); K.box(a - 0.5, yb + 9, pz - 6.5, b + 0.5, yb + 10.4, pz - 1.5, S.ST); }
    K.box(x0 - 0.6, 32, zf, x1 + 0.6, 34, pz + 0.6, S.ST);
    K.box(x0, 34, zf, x1, 42, pz, 'wall', 0, 'b');
    const fp = S.face('f', pz);
    S.win(K, fp, 0, 42.5, x1 - x0 - 6, 15, { split: 8, mull: false, head: 'none', sill: S.ST });
    for (const s of [-1, 1]) S.win(K, S.face(s < 0 ? 'l' : 'r', s < 0 ? x0 : x1), (zf + pz) / 2, 42.5, pz - zf - 6, 15, { split: 2, mull: false, head: 'none', sill: S.ST });
    K.box(x0, 57.5, zf, x1, 60, pz, 'wall', 0, 'b');
    S.hip(K, x0 - 1, x1 + 1, zf - 6, pz + 1, 60, 7, 'roof', 2.5);
    S.stoop(K, fp, 0, 20, yb, 2, 3, S.CO, 'wall:0.9');
    S.chimney(K, x1 - 8, -20, ye + 4, ye + 24, 5, 8);
    S.backPorch(K, x0, x1, -hd + 1, zb, [35], ye - 2);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 5, x1 = hw - 5, zf = hd - 24, zb = -hd + 14;
    S.lowBox(K, x0, x1, zb, zf, 0, 64, 'wall', FACADE.house);
    S.hip(K, x0, x1, zb, zf, 64, 20, 'roof', 5, true);
    K.box(x0, 0, zf, x1, 60, hd - 6, 'wall', 0, 'bn'); S.hip(K, x0 - 1, x1 + 1, zf - 6, hd - 5, 60, 7, 'roof', 0, true);
    K.box(x0 + 1, 0, -hd + 1, x1 - 1, 62, zb, STL_BN.PW, 0, 'bn');
  },
});

// A medical or university block of the BJC and SLU campuses: eight storeys of red brick and pale precast
// concrete, long ribbon windows, a glass entrance hall under a deep canopy, a stub of a glass skybridge on the
// side, and rooftop plant behind a screen.
bldDesign('mt_medical', { area: 'midtown', w: 222, d: 118, h: 178, weight: 0.35,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 4, x1 = hw - 4, zf = hd - 18, zb = -hd + 4, y0 = 30, ye = y0 + 7 * 20, pc = '#d6cfbf';
    const R = K.rect((x1 - x0) / 2, (zf - zb) / 2, 0, (zf + zb) / 2);
    // the base: precast with tall glass, the upper floors in ribbon windows, precast bands at each floor
    K.ring(R, 0, y0, pc, FACADE.piers);
    K.ring(R, y0, ye, 'wall', FACADE.ribbon);
    for (let k = 0; k <= 7; k++) K.band(R, y0 + k * 20 - 1, 2.6, 0.9, pc);
    K.ring(R, ye, ye + 8, pc, 0); K.cap(R, ye + 7.2, S.TAR);
    // brick piers dividing the front into bays
    const f = S.face('f', zf);
    for (let k = 0; k <= 6; k++) { const x = x0 + 4 + (x1 - x0 - 8) * k / 6; S.bx(K, f, x - 3, x + 3, y0, ye + 8, 0, 1.6, 'wall:0.92'); }
    // the entrance hall: glass, standing forward, a deep flat canopy over the drop-off
    S.walls(K, -40, 40, zf - 2, zf + 12, 0, y0 - 2, '#4a6a78', FACADE.curtain, FACADE.curtain, 0, 'b');
    K.box(-42, y0 - 2, zf - 2, 42, y0 + 1, zf + 13, pc);
    K.box(-34, y0 - 8, zf + 12, 34, y0 - 5, hd, pc); K.glow(-33, y0 - 8.6, zf + 13, 33, y0 - 8, hd - 1, '#f2e8cc');
    for (const x of [-30, 30]) K.box(x - 1.5, 0, hd - 4, x + 1.5, y0 - 8, hd - 1, pc);
    S.pane(K, S.face('f', zf + 12), 0, y0 + 4, 50, 6, 0.4, pc); S.letters(K, S.face('f', zf + 12), -20, 20, y0 + 5, 3.6, '#2f3a4a', 0.8, 31);
    // the skybridge stub on the right, at the third floor
    K.box(x1, y0 + 40, -20, hw, y0 + 58, 4, '#4a6a78', 3);
    K.box(x1, y0 + 38, -21, hw, y0 + 40, 5, pc); K.box(x1, y0 + 58, -21, hw, y0 + 60, 5, pc);
    // rooftop plant behind a louvred screen
    K.box(-60, ye + 7.2, zb + 12, 60, ye + 26, zf - 12, '#9aa0a3'); for (let k = 0; k < 12; k++) K.box(-60 + k * 10, ye + 9, zf - 12, -58 + k * 10, ye + 25, zf - 11, '#7f8588');
    K.cyl(70, ye + 7.2, zb + 30, 8, 10, '#a5aaad', 10);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, x0 = -hw + 4, x1 = hw - 4, zf = hd - 18, zb = -hd + 4;
    S.lowBox(K, x0, x1, zb, zf, 0, 178, 'wall', FACADE.ribbon, STL_BN.TAR);
    K.box(-60, 178, zb + 12, 60, 196, zf - 12, '#9aa0a3', 0, 'b');
    K.box(-40, 0, zf, 40, 30, zf + 12, '#4a6a78', 0, 'bn');
  },
});

// The corner shop building at Euclid and McPherson: three storeys of brick on the corner, shop windows wrapping
// round a corner entrance under a rounded corner bay that runs up the upper floors to a little dome, a cornice
// with a name panel, and canvas awnings.
bldDesign('mt_corner_shops', { area: 'midtown', w: 124, d: 116, h: 104, role: 'corner', weight: 1,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 4, c = 16, ye = 94, y1 = 34;
    const out = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(out, 0, ye, 'wall', FACADE.house, ye + 8); K.cap(out, ye - 0.8, S.TAR);
    const f = S.face('f', zf), fr = S.face('r', hw), fc = S.face2(out[1], out[2]), cl = fc.len;
    // the shops along both streets, a stone band and sign band over them
    S.shop(K, f, -hw + 3, -6, 0, y1 - 4, 'trim', -hw + 14);
    S.shop(K, f, 6, hw - c - 2, 0, y1 - 4, 'trim', null);
    S.shop(K, fr, zf - c - 2, zf - c - 60, 0, y1 - 4, 'trim', zf - c - 50);
    S.door(K, f, 0, 0, 8.6, 21, { head: 'none' });
    for (const [fo, a, b] of [[f, -hw, hw - c], [fr, zb, zf - c]]) S.bx(K, fo, a, b, y1 - 4, y1, 0, 1.4, S.ST);
    // the corner: a glass door in the cut corner, and over it a round bay on the upper floors with a dome
    S.pane(K, fc, cl / 2, 0, 14, 30, 0.3, 'trim'); S.pane(K, fc, cl / 2, 0.5, 11, 22, 0.7, S.GL, 3); S.pane(K, fc, cl / 2, 0.5, 1, 22, 1.0, 'trim');
    const oc = fc.at(cl / 2, 0), cx = oc[0] - 2, cz = oc[1] - 2, rr = 11, ring = K.ngon(rr, 12, cx, cz);
    K.ring(ring, y1, ye + 6, 'wall', 0); K.cap(ring, y1, 'wall:0.7', false);
    for (const y of [y1, 64]) K.band(ring, y - 1, 2.4, 1, S.ST);
    K.band(ring, ye, 4, 2, S.ST);
    K.dome(cx, ye + 6, cz, rr + 1, 14, '#5d7f74', 12, rr + 1, 5); K.cyl(cx, ye + 20, cz, 0.8, 6, '#5d7f74', 6);
    for (let k = 0; k < 12; k++) { const a = ring[(k + 1) % 12], b = ring[k], m = [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cz]; if (m[0] + m[1] < -2) continue; const fo = S.face2(a, b); for (const y of [y1 + 6, 70]) S.win(K, fo, fo.len / 2, y, 3.6, 18, { sill: null, head: 'none', mull: false }); }
    // the upper floors' windows along both streets, with stone lintels
    for (const y of [40, 70]) { for (const u of [-50, -34, -18, -2, 14, 30]) S.win(K, f, u, y, 9, 18, { head: 'flat' }); for (const z of [zf - 34, zf - 50, zf - 66, zf - 82]) S.win(K, fr, z, y, 9, 18, { head: 'flat' }); }
    // the cornice and parapet, a name panel
    S.corbel(K, -hw, hw - c, zf, ye - 7, 'wall', S.ST);
    K.box(-hw, ye, zf - 1.6, hw - c, ye + 7, zf, 'wall', 0, 'b'); S.cope(K, -hw, zf - 1.6, hw - c, zf, ye + 7, S.ST);
    K.box(hw - 1.6, ye, zb, hw, ye + 7, zf - c, 'wall', 0, 'b'); S.cope(K, hw - 1.6, zb, hw, zf - c, ye + 7, S.ST);
    S.pane(K, f, -30, ye + 1, 22, 5, 0.4, S.ST);
    // awnings over the shops on the front
    for (const [a, b, col] of [[-hw + 3, -6, '#2c4a6e'], [6, hw - c - 2, '#2c4a6e']]) {
      S.quad(K, [a, y1 - 12, zf + 10], [b, y1 - 12, zf + 10], [b, y1 - 5, zf], [a, y1 - 5, zf], col, [0, 10, 7]);
      S.quad(K, [a, y1 - 15, zf + 10], [b, y1 - 15, zf + 10], [b, y1 - 12, zf + 10], [a, y1 - 12, zf + 10], '#e8e0cc', [0, 0, 1]);
    }
    S.backPorch(K, -hw + 1, -hw + 52, -hd + 1, zb, [34, 64], ye - 4);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 4, c = 16;
    const out = [[-hw, zf], [hw - c, zf], [hw, zf - c], [hw, zb], [-hw, zb]];
    K.ring(out, 0, 101, 'wall', FACADE.house, 108); K.cap(out, 101, S.TAR);
    K.cyl(hw - c / 2 - 6, 34, zf - c / 2 - 6, 11, 66, 'wall', 8);
  },
});

// The corner apartment block: four storeys of buff or red brick on the corner, a drugstore in the ground floor
// with its door in the cut corner and a lit sign, a square corner bay rising to a pyramid roof, stacked sun
// porches down the side street, a parapet with stone coping.
bldDesign('mt_corner_apts', { area: 'midtown', w: 140, d: 118, h: 126, role: 'corner', weight: 0.9,
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 4, c = 12, ye = 122, y1 = 32, xr = hw - 1.5;
    const out = [[-hw, zf], [xr - c, zf], [xr, zf - c], [xr, zb], [-hw, zb]];
    K.ring(out, 0, ye, 'wall', FACADE.house, ye + 8); K.cap(out, ye - 0.8, S.TAR);
    const f = S.face('f', zf), fr = S.face('r', xr), fc = S.face2(out[1], out[2]), cl = fc.len;
    for (const y of [y1 + 2, 92]) K.band(out, y, 1.8, 0.9, S.ST);
    S.coping(K, out, ye, ye + 6, S.ST);
    // the drugstore: glass along both streets, the door in the cut corner, a lit sign over it
    S.shop(K, f, 4, hw - c - 2, 0, y1, 'trim', null); S.shop(K, fr, zf - c - 2, zf - c - 44, 0, y1, 'trim', null);
    S.pane(K, fc, cl / 2, 0, 12, 28, 0.3, 'trim'); S.pane(K, fc, cl / 2, 0.5, 10, 21, 0.7, S.GL, 3);
    K.glow(8, y1 - 6, zf + 0.4, hw - c - 6, y1, zf + 2.4, '#f2e8cc', true); S.letters(K, f, 12, hw - c - 10, y1 - 5, 3.6, '#2a5a3a', 2.6, 41);
    // the flats' entrance on the left half of the front, under a stone frontispiece
    S.pane(K, f, -32, 0, 24, 36, 0.3, S.ST); S.door(K, f, -32, 3, 10, 22, { fr: S.ST }); K.box(-46, 33, zf, -18, 36, zf + 4, S.ST);
    S.stoop(K, f, -32, 16, 3, 1, 3, S.ST);
    // windows: pairs along the front and down the side street, four floors
    for (const y of [10, 40, 70, 100]) for (const u of [-58, -46, -18, -6]) if (y > 10 || u < -50) S.win(K, f, u, y, 9, 18, { head: 'flat' });
    for (const y of [40, 70, 100]) for (const u of [14, 26]) S.win(K, f, u, y, 9, 18, { head: 'flat' });
    // the corner bay: square, standing out on the upper floors, with a pyramid roof of tile
    const cb = K.rect(14, 14, hw - 14, zf - 13);
    K.ring(cb, y1 + 4, ye + 10, 'wall', 0); K.cap(cb, y1 + 4, 'wall:0.7', false);
    K.band(cb, ye + 8, 3, 1.6, S.ST); K.pyramid(K.grow(cb, 3), ye + 11, 22, '#a54a35');
    for (const [fo, u] of [[S.face('f', zf + 1), hw - 14], [S.face('r', hw), zf - 13]]) for (const y of [y1 + 8, 70, 100]) S.win(K, fo, u, y, 14, 18, { split: 2, mull: false, head: 'flat' });
    // the side street's sun porches, two stacks
    for (const z0 of [zb + 10, zb + 52]) {
      const z1 = z0 + 30;
      for (const y of [y1 + 4, 64, 94]) { S.win(K, fr, (z0 + z1) / 2, y + 8, 24, 16, { split: 4, mull: false, head: 'none', sill: S.ST }); }
      S.bx(K, fr, z0 - 2, z0 + 2, 0, ye, 0, 1.6, 'wall:0.9'); S.bx(K, fr, z1 - 2, z1 + 2, 0, ye, 0, 1.6, 'wall:0.9');
    }
    S.backPorch(K, -hw + 1, -hw + 50, -hd + 1, zb + 0.1, [34, 64], ye - 4);
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 4, zb = -hd + 4, c = 12, xr = hw - 1.5;
    const out = [[-hw, zf], [xr - c, zf], [xr, zf - c], [xr, zb], [-hw, zb]];
    K.ring(out, 0, 128, 'wall', FACADE.house, 136); K.cap(out, 128, S.TAR);
    const cb = K.rect(14, 14, hw - 14, zf - 13); K.ring(cb, 36, 132, 'wall', 0); K.pyramid(K.grow(cb, 3), 133, 22, '#a54a35');
  },
});

// The stone church of Lindell and Union: Gothic, in grey limestone, a square corner tower with pinnacles and a
// battlemented top instead of a spire, a steep slate roof with a great traceried window in the front gable,
// buttresses down the sides between tall pointed windows.
bldDesign('mt_church', { area: 'midtown', w: 176, d: 120, h: 132, role: 'big', weight: 1, spacing: 3500,
  palette: { wall: ['#b9b2a2', '#c4bba6', '#a9a08e', '#cfc6b0'], trim: ['#e2dac6', '#d6cfbd'], roof: ['#4a4a4f', '#5f6a6a', '#3f4044'] },
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, nx0 = -hw + 44, nx1 = hw - 14, zf = hd - 10, zb = -hd + 2, ye = 80, rh = 52, f = S.face('f', zf), ncx = (nx0 + nx1) / 2;
    // the nave: tall stone walls, buttresses, tall pointed windows, the steep roof with its gable to the street
    S.walls(K, nx0, nx1, zb, zf, 0, ye, 'wall', 0, FACADE.plain);
    S.gable(K, nx0, nx1, zb, zf, ye, rh, 'z', 'roof', 'wall', 2, 1);
    for (const s of [-1, 1]) S.quad(K, [ncx + s * ((nx1 - nx0) / 2 + 1.5), ye - 1, zf + 1.4], [ncx, ye + rh + 0.6, zf + 1.4], [ncx, ye + rh + 3.4, zf + 1.4], [ncx + s * ((nx1 - nx0) / 2 + 1.5), ye + 1.8, zf + 1.4], 'trim', [0, 0, 1]);
    K.box(ncx - 1.2, ye + rh, zf - 1, ncx + 1.2, ye + rh + 14, zf + 1.4, 'trim'); K.box(ncx - 5, ye + rh + 8, zf - 1, ncx + 5, ye + rh + 10.4, zf + 1.4, 'trim');
    for (const [side, x] of [['l', nx0], ['r', nx1]]) {
      const fo = S.face(side, x);
      for (let k = 0; k < 6; k++) {
        const z = zb + 10 + (zf - zb - 20) * k / 5;
        if (side === 'l' && z > zf - 46) continue;
        S.bx(K, fo, z - 3, z + 3, 0, ye - 12, 0, 6, 'wall:0.92'); S.bx(K, fo, z - 2.4, z + 2.4, ye - 12, ye - 4, 0, 3, 'wall:0.92');
        if (k < 5) S.win(K, fo, z + (zf - zb - 20) / 10, 16, 9, 34, { arch: 1.6, head: 'none', gl: '#3a3550', mull: false, sill: 'trim' });
      }
    }
    // the great front window with its tracery, and the portal under it
    S.pane(K, f, ncx, 40, 40, 30, 0.3, 'trim', 0, 1.5); S.pane(K, f, ncx, 42, 34, 28, 0.7, '#3a3550', 3, 1.5);
    for (const d of [-8.5, 0, 8.5]) S.pane(K, f, ncx + d, 42, 1.2, 28 + (d === 0 ? 26 : 16), 1.0, 'trim');
    S.pane(K, f, ncx, 56, 34, 1.2, 1.0, 'trim');
    S.pane(K, f, ncx, 0, 28, 24, 0.3, 'trim', 0, 1.5); S.pane(K, f, ncx, 0, 20, 22, 0.7, '#4a2e22', 0, 1.5);
    S.stoop(K, f, ncx, 34, 4, 2, 3, 'trim');
    // the corner tower on the left: square with angle buttresses, belfry openings, battlements and pinnacles
    const tx0 = -hw + 4, tx1 = nx0 + 6, tz0 = zf - 44, tz1 = hd - 4, th = 150, tcx = (tx0 + tx1) / 2, tcz = (tz0 + tz1) / 2;
    S.walls(K, tx0, tx1, tz0, tz1, 0, th, 'wall', 0, FACADE.plain);
    for (const [x, z] of [[tx0, tz0], [tx1, tz0], [tx0, tz1], [tx1, tz1]]) K.box(x - 4, 0, z - 4, x + 4, th - 20, z + 4, 'wall:0.92', 0, 'b');
    for (const y of [60, 110]) K.band(K.rect((tx1 - tx0) / 2, (tz1 - tz0) / 2, tcx, tcz), y, 2.4, 1.2, 'trim');
    S.coping(K, K.rect((tx1 - tx0) / 2, (tz1 - tz0) / 2, tcx, tcz), th, th + 6, 'trim');
    for (const [side, p, u] of [['f', tz1, tcx], ['l', tx0, tcz], ['r', tx1, tcz], ['b', tz0, tcx]]) {
      const fo = S.face(side, p);
      for (const d of [-7, 7]) { S.pane(K, fo, u + d, 116, 8, 20, 0.4, '#2e2a28', 0, 1.6); for (let k = 0; k < 5; k++) S.pane(K, fo, u + d, 118 + k * 4, 7.4, 1, 0.8, 'wall:0.8'); }
    }
    for (let k = -2; k <= 2; k++) { K.box(tcx + k * 7.6 - 2.4, th + 7.5, tz1 - 2, tcx + k * 7.6 + 2.4, th + 12, tz1 + 0.8, 'trim'); K.box(tx1 - 2, th + 7.5, tcz + k * 7.6 - 2.4, tx1 + 0.8, th + 12, tcz + k * 7.6 + 2.4, 'trim'); }
    for (const [x, z] of [[tx0, tz0], [tx1, tz0], [tx0, tz1], [tx1, tz1]]) { K.box(x - 3, th - 20, z - 3, x + 3, th + 14, z + 3, 'wall:0.95', 0, 'b'); K.cone(x, th + 14, z, 3.6, 18, 'trim', 4); }
    S.pane(K, S.face('f', tz1), tcx, 0, 18, 22, 0.3, 'trim', 0, 1.5); S.pane(K, S.face('f', tz1), tcx, 0, 12, 20, 0.7, '#4a2e22', 0, 1.5);
    S.win(K, S.face('f', tz1), tcx, 66, 9, 30, { arch: 1.6, head: 'none', gl: '#3a3550', mull: false, sill: 'trim' });
    // a low parish hall on the far side, behind the tower
    S.walls(K, tx0 + 6, nx0, zb + 4, tz0, 0, 40, 'wall', 0, FACADE.plain, 0, 'r');
    S.gable(K, tx0 + 6, nx0, zb + 4, tz0, 40, 18, 'x', 'roof', 'wall', 1.5, 1.5);
    for (const z of [zb + 20, zb + 44]) S.win(K, S.face('l', tx0 + 6), z, 10, 8, 18, { arch: 1.5, head: 'none', mull: false, sill: 'trim' });
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, nx0 = -hw + 44, nx1 = hw - 14, zf = hd - 10, zb = -hd + 2;
    S.lowBox(K, nx0, nx1, zb, zf, 0, 80, 'wall', FACADE.plain);
    S.gable(K, nx0, nx1, zb, zf, 80, 52, 'z', 'roof', 'wall', 2, 1, true);
    K.box(-hw + 4, 0, zf - 44, nx0 + 6, 156, hd - 4, 'wall', 0, 'b');
    S.lowBox(K, -hw + 10, nx0, zb + 4, zf - 44, 0, 44, 'wall', FACADE.plain, STL_BN.TAR);
  },
});

// A Grand Center theatre or club: five storeys of cream terra cotta, a giant blind arch filling the middle of
// the front over the entrance, tall piers, an ornate cornice, a marquee lit with bulbs over the doors and a tall
// lit blade sign at the corner.
bldDesign('mt_theatre', { area: 'midtown', w: 200, d: 120, h: 112, role: 'big', weight: 0.6,
  palette: { wall: ['#e4d8bc', '#dccfae', '#d8c9a4', '#c9a27a'], trim: ['#f0e8d4', '#e8dcc0'], roof: ['#4a4744', '#5a5c60'] },
  make: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 14, zb = -hd + 2, ye = 104, f = S.face('f', zf);
    // the auditorium block behind, plain brick, taller; the front block of terra cotta
    S.walls(K, -hw + 8, hw - 8, zb, zf - 40, 0, ye + 22, '#8c4a36', FACADE.plain, FACADE.plain);
    K.cap(K.rect(hw - 8, (zf - 40 - zb) / 2, 0, (zf - 40 + zb) / 2), ye + 22, S.TAR);
    // the fly tower over the stage at the back, brick pilasters and a stone band along the auditorium's sides
    S.walls(K, -hw + 20, hw - 20, zb + 2, zb + 36, ye + 22, ye + 46, '#8c4a36', FACADE.plain, FACADE.plain);
    K.cap(K.rect(hw - 20, 17, 0, zb + 19), ye + 46, S.TAR);
    for (const [side, x] of [['l', -hw + 8], ['r', hw - 8]]) { const fo = S.face(side, x); for (let k = 0; k < 6; k++) { const z = zb + 6 + (zf - 46 - zb) * k / 5; S.bx(K, fo, z - 3, z + 3, 0, ye + 18, 0, 2, '#7d4130'); } S.bx(K, fo, zb, zf - 40, ye + 16, ye + 18, 0, 2.4, S.ST); S.door(K, fo, zb + 30, 0, 9, 20, { col: '#55595c', lite: false, fr: '#7d4130' }); }
    S.walls(K, -hw, hw, zf - 40, zf, 0, ye, 'wall', 0, FACADE.punched, 0, 'b');
    K.cap(K.rect(hw, 20, 0, zf - 20), ye - 0.8, S.TAR);
    // the piers, the band courses, the cornice and a balustrade on top
    for (const x of [-hw + 4, -hw + 34, hw - 34, hw - 4]) S.bx(K, f, x - 4, x + 4, 0, ye - 6, 0, 2.4, 'trim');
    S.bx(K, f, -hw, hw, ye - 8, ye - 2, 0, 3.2, 'trim'); S.bx(K, f, -hw - 1, hw + 1, ye - 2, ye, 0, 4.6, 'trim:1.04');
    for (let k = 0; k < 24; k++) { const x = -hw + 4 + (2 * hw - 8) * k / 23; K.box(x - 1, ye - 11, zf, x + 1, ye - 8, zf + 3, 'trim'); }
    S.rail(K, -hw + 2, hw - 2, zf - 1.4, ye, 8, 'trim');
    // the giant blind arch: a recessed panel with an arched top, windows inside it in three tiers, the frame
    S.pane(K, f, 0, 34, 104, 36, 0.3, 'trim', 0, 0.55);
    S.pane(K, f, 0, 36, 94, 34, 0.6, 'wall:0.86', 0, 0.55);
    for (const y of [40, 60]) for (let k = 0; k < 6; k++) S.win(K, f, -40 + k * 16, y, 9, 15, { head: 'none', sill: null, mull: false, gl: '#3a3a48' });
    S.win(K, f, 0, 78, 40, 10, { arch: 0.55, head: 'none', sill: null, split: 5, mull: false, gl: '#3a3a48' });
    // the outer bays' windows
    for (const u of [-hw + 19, hw - 19]) for (const y of [40, 62, 84]) S.win(K, f, u, y, 12, 14, { head: 'flat', hc: 'trim' });
    // the entrance: glass doors along the front, the marquee over them lit with bulbs, its lettered board
    for (let k = 0; k < 6; k++) S.door(K, f, -30 + k * 12, 0, 9, 20, { col: '#6b4a2a', fr: '#c9a24a' });
    K.box(-50, 24, zf, 50, 34, zf + 20, '#2a2a30'); K.glow(-49.5, 23.4, zf + 0.5, 49.5, 24, zf + 19.5, '#f6e4b0', true);
    K.glow(-50.5, 24.5, zf + 20, 50.5, 33.5, zf + 20.6, '#f8edd0', true);
    S.letters(K, S.face('f', zf + 20.6), -42, 42, 26.5, 4.6, '#b8343a', 0.2, 51);
    for (const x of [-46, 46]) K.strut([x, 50, zf], [x, 34, zf + 18], 0.5, S.IR);
    // the blade sign at the right corner, glowing
    K.box(hw - 6, 36, zf, hw - 2, 100, zf + 14, '#2a2a30'); K.glow(hw - 6.4, 37, zf + 1, hw - 1.6, 99, zf + 13, '#f2d27a', true);
    for (let k = 0; k < 7; k++) K.box(hw - 6.8, 42 + k * 8, zf + 4, hw - 1.2, 47 + k * 8, zf + 10, '#b8343a');
  },
  low: K => {
    const S = STL_BN, hw = K.hw, hd = K.hd, zf = hd - 14, zb = -hd + 2;
    S.lowBox(K, -hw + 8, hw - 8, zb, zf - 40, 0, 126, '#8c4a36', FACADE.plain, STL_BN.TAR);
    S.lowBox(K, -hw, hw, zf - 40, zf, 0, 104, 'wall', FACADE.punched, STL_BN.TAR);
    K.glow(-50, 24, zf, 50, 34, zf + 20, '#f6e4b0', true);
  },
});
