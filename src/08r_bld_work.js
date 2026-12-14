// ---------- the city's buildings: industrial land and the commercial strips (designs for 08k_bld_kit.js; helper object, if any: STL_BW) ----------
// Industrial land and the riverfront (prefix in_): brick mill buildings, sawtooth-roof factories, concrete grain
// elevators, rail-side and truck warehouses, tank farms, scrap yards, machine shops, a power plant and a steel mill.
// The commercial strips along the county's main roads (prefix st_): strip malls, gas stations, drive-thrus,
// big-box stores, banks with drive-up lanes, car dealers, medical offices, a grocery, a motel, a diner, a car wash
// and self-storage. No real brand names anywhere: the signs are plain coloured panels with blocky "lettering".
// Every design is drawn at the origin with its front (+z) toward the street, x across the front, y up, at 2.6
// units to a foot (a door about 20 tall, a storey 26 to 34, a car 45 long). Parts tagged 'wall', 'trim' and
// 'roof' take each copy's own colours from the area's palette (or the design's own palette).

// The lot rules (BLD_AREA in 08k_bld_kit.js), tuned to the research (tools/area_styles.md):
// industrial: buildings stand at the street or in a paved yard 0 to 30 feet back, so the front yards are shallower
// than the default; the yards between plants stay wide.
Object.assign(BLD_AREA.industrial, { set: [12, 70], gap: [24, 100] });
// the strips: lots 85 to 210 feet wide (the research says 100 to 400; wider than the default so the big stores,
// the grocery and the car dealer find room), parking in front (40 to 85 feet), 15 to 45 feet between neighbours.
Object.assign(BLD_AREA.strip, { lot: [220, 540], gap: [40, 120] });

const STL_BW = {
  // fixed colours for what does not change from copy to copy
  GL: '#1e2a36', SASH: '#2e3431', DARK: '#25282b', BLACK: '#18191b', CONC: '#bdb6a8', CONC2: '#a39d91', PAVE: '#77746f',
  STEEL: '#7f868a', RUST: '#7b4a2e', ALU: '#c3c7c9', STONE: '#cfc4ad', WHITE: '#e9e7e1', BRICK: '#8c4430',
  // which way "out" is for a panel on each face (front and right stand out toward +, back and left toward -)
  so: f => (f === 'front' || f === 'right') ? 1 : -1,
  up(K, y) { if (y > K.top) K.top = y; },
  // a box standing out from one face of the building: across u0 to u1 (u as in K.panel), from y0 to y1, from
  // the wall at pos out by `out` (a sill, a canopy, a sign, a pier)
  fb(K, f, u0, u1, y0, y1, pos, out, c, mat) {
    if (f === 'front') K.box(u0, y0, pos, u1, y1, pos + out, c, mat);
    else if (f === 'back') K.box(-u1, y0, pos - out, -u0, y1, pos, c, mat);
    else if (f === 'right') K.box(pos, y0, -u1, pos + out, y1, -u0, c, mat);
    else K.box(pos - out, y0, u0, pos, y1, u1, c, mat);
  },
  // one flat four-cornered piece (corners in order round it), facing toward want
  q(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), [K.F * want[0], want[1], K.F * want[2]], K.c(col), mat || 0);
    STL_BW.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // one triangle, facing toward want
  t(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = [K.F * want[0], want[1], K.F * want[2]];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, cc = K.c(col);
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, cc, mat || 0); else K.L.tri(A, C, B, cc, mat || 0);
    STL_BW.up(K, Math.max(a[1], b[1], c[1]));
  },
  // a solid made by pushing a flat outline along x (axis 'x', outline points [z, y]) or along z (axis 'z',
  // outline points [x, y]) from a0 to a1: a barrel roof, a sloped canopy, a gable end. The ends are closed with
  // `ends` (a colour; false leaves them open; a convex outline is needed to close them)
  ext(K, axis, prof, a0, a1, col, ends, mat) {
    const M = axis === 'x' ? (a, p) => [a, p[1], p[0]] : (a, p) => [p[0], p[1], a], n = prof.length;
    let ar = 0; for (let i = 0; i < n; i++) { const p = prof[i], q = prof[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }
    const s = ar > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const p = prof[i], q = prof[(i + 1) % n], nu = s * (q[1] - p[1]), nv = -s * (q[0] - p[0]);
      STL_BW.q(K, M(a0, p), M(a1, p), M(a1, q), M(a0, q), col, axis === 'x' ? [0, nv, nu] : [nu, nv, 0], mat);
    }
    if (ends === false) return;
    const ec = ends || col, w0 = axis === 'x' ? [-1, 0, 0] : [0, 0, -1], w1 = axis === 'x' ? [1, 0, 0] : [0, 0, 1];
    for (let i = 1; i + 1 < n; i++) { STL_BW.t(K, M(a0, prof[0]), M(a0, prof[i]), M(a0, prof[i + 1]), ec, w0, mat); STL_BW.t(K, M(a1, prof[0]), M(a1, prof[i]), M(a1, prof[i + 1]), ec, w1, mat); }
  },
  // the four walls of a box (cx, cz the middle, w and d half sizes), each with its own facade [front, right, back, left]
  walls(K, w, d, y0, y1, c, facs, cx, cz) {
    cx = cx || 0; cz = cz || 0; const f = facs || [0, 0, 0, 0];
    K.wall([cx - w, cz + d], [cx + w, cz + d], y0, y1, c, f[0]); K.wall([cx + w, cz + d], [cx + w, cz - d], y0, y1, c, f[1]);
    K.wall([cx + w, cz - d], [cx - w, cz - d], y0, y1, c, f[2]); K.wall([cx - w, cz - d], [cx - w, cz + d], y0, y1, c, f[3]);
  },
  // a block: four walls, a flat roof, nothing else
  blk(K, x0, z0, x1, z1, y0, y1, c, roofC, facs) {
    const w = (x1 - x0) / 2, d = (z1 - z0) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    STL_BW.walls(K, w, d, y0, y1, c, facs, cx, cz); K.cap(K.rect(w, d, cx, cz), y1, roofC || 'roof');
  },
  // a parapet round a flat roof: the roof at y0 just inside the walls, the parapet's inner face from y0 to y1
  // and a coping on top. The outer walls are drawn by the building itself (up to y1).
  par(K, w, d, y0, y1, c, cc, cx, cz, t) {
    cx = cx || 0; cz = cz || 0; t = t || 2;
    const r = K.rect(w - t, d - t, cx, cz);
    for (let i = 0; i < 4; i++) { const p = r[i], q = r[(i + 1) % 4]; K.wall(q, p, y0, y1, c, 0); }
    K.cap(r, y0, 'roof');
    const k = y1 + 1.6;
    K.box(cx - w - 1, y1, cz + d - t - 0.5, cx + w + 1, k, cz + d + 1, cc, 0, 'b'); K.box(cx - w - 1, y1, cz - d - 1, cx + w + 1, k, cz - d + t + 0.5, cc, 0, 'b');
    K.box(cx - w - 1, y1, cz - d + t + 0.5, cx - w + t + 0.5, k, cz + d - t - 0.5, cc, 0, 'bns'); K.box(cx + w - t - 0.5, y1, cz - d + t + 0.5, cx + w + 1, k, cz + d - t - 0.5, cc, 0, 'bns');
  },
  // a gable roof with its ridge along `axis` ('x' or 'z'): along from a0 to a1, across from b0 to b1, walls up
  // to ye, ridge at yr; ov is the overhang. Draws the two gable-end triangles in wallC, and the roof as a thin
  // slab (top, underside, eave and rake edges) in roofC
  gable(K, axis, a0, a1, b0, b1, ye, yr, ov, wallC, roofC, th) {
    const B = STL_BW, M = axis === 'x' ? (a, y, b) => [a, y, b] : (a, y, b) => [b, y, a], W = (wa, wy, wb) => axis === 'x' ? [wa, wy, wb] : [wb, wy, wa];
    th = th || 1.6;
    const bm = (b0 + b1) / 2, k = (yr - ye) / ((b1 - b0) / 2), yo = ye - ov * k, A0 = a0 - ov, A1 = a1 + ov;
    if (wallC) { B.t(K, M(a0, ye, b0), M(a0, ye, b1), M(a0, yr, bm), wallC, W(-1, 0, 0)); B.t(K, M(a1, ye, b0), M(a1, ye, b1), M(a1, yr, bm), wallC, W(1, 0, 0)); }
    for (const [be, sg] of [[b1 + ov, 1], [b0 - ov, -1]]) {
      B.q(K, M(A0, yo + th, be), M(A1, yo + th, be), M(A1, yr + th, bm), M(A0, yr + th, bm), roofC, W(0, 1, sg * k));
      B.q(K, M(A0, yo, be), M(A1, yo, be), M(A1, yr, bm), M(A0, yr, bm), K.shade(roofC, 0.7), W(0, -1, 0));
      B.q(K, M(A0, yo, be), M(A1, yo, be), M(A1, yo + th, be), M(A0, yo + th, be), K.shade(roofC, 0.85), W(0, 0, sg));
      for (const [ae, sa] of [[A0, -1], [A1, 1]]) B.q(K, M(ae, yo, be), M(ae, yo + th, be), M(ae, yr + th, bm), M(ae, yr, bm), K.shade(roofC, 0.85), W(sa, 0, 0));
    }
  },
  // a hip roof over a rectangle (w, d half sizes) from y up h, overhanging by ov
  hip(K, w, d, cx, cz, y, h, ov, c) {
    w += ov; d += ov;
    const top = w >= d ? [[cx - (w - d), cz], [cx + w - d, cz], [cx + w - d, cz], [cx - (w - d), cz]] : [[cx, cz + d - w], [cx, cz + d - w], [cx, cz - (d - w)], [cx, cz - (d - w)]];
    K.loft(K.rect(w, d, cx, cz), y, top, y + h, c); K.cap(K.rect(w, d, cx, cz), y, K.shade(c, 0.7), false);
  },
  // a paved or gravelled patch of ground inside the footprint (a yard, a truck court)
  slab(K, x0, z0, x1, z1, c, y) { K.box(x0, 0, z0, x1, y || 0.5, z1, c, 0, 'b'); },
  // a steel-sash window: a frame, the glass set in it and its glazing bars (cols by rows panes), and a sill
  win(K, f, u, y, w, h, pos, frame, cols, rows, sill) {
    const s = STL_BW.so(f);
    K.panel(f, u, y - 1.2, w + 2.4, h + 2.4, pos, frame);
    K.panel(f, u, y, w, h, pos + s * 0.6, STL_BW.GL, 3);
    for (let c = 1; c < cols; c++) K.panel(f, u - w / 2 + w * c / cols, y, 0.8, h, pos + s * 1.2, frame);
    for (let r = 1; r < rows; r++) K.panel(f, u, y + h * r / rows - 0.4, w, 0.8, pos + s * 1.2, frame);
    if (sill) STL_BW.fb(K, f, u - w / 2 - 2, u + w / 2 + 2, y - 3.6, y - 1.2, pos, 2, sill);
  },
  // a plain door in a frame, with a little window in it
  door(K, f, u, y, w, h, pos, c, frame) {
    const s = STL_BW.so(f);
    K.panel(f, u, y, w + 3, h + 1.5, pos, frame || STL_BW.DARK);
    K.panel(f, u, y, w, h, pos + s * 0.6, c);
    K.panel(f, u, y + h * 0.55, w * 0.45, h * 0.3, pos + s * 1.2, STL_BW.GL, 3);
  },
  // a shop's glass door pair in an aluminium frame
  gdoor(K, f, u, y, w, h, pos, frame) {
    const s = STL_BW.so(f);
    K.panel(f, u, y, w + 3, h + 2, pos, frame || STL_BW.ALU);
    K.panel(f, u, y + 1, w, h - 1, pos + s * 0.6, STL_BW.GL, 3);
    K.panel(f, u, y, 1.2, h, pos + s * 1.2, frame || STL_BW.ALU);
    K.panel(f, u, y + h * 0.45, w, 1, pos + s * 1.2, frame || STL_BW.ALU);
  },
  // a roll-up door: its frame, the slatted curtain (n slats) and the box the curtain rolls into above it
  roll(K, f, u, y, w, h, pos, c, n) {
    const s = STL_BW.so(f), lc = K.shade(c, 0.78);
    K.panel(f, u, y, w + 3, h + 1.5, pos, STL_BW.DARK);
    K.panel(f, u, y, w, h, pos + s * 0.6, c);
    for (let k = 1; k < (n || 6); k++) K.panel(f, u, y + h * k / (n || 6), w, 0.7, pos + s * 1.2, lc);
    STL_BW.fb(K, f, u - w / 2 - 1.5, u + w / 2 + 1.5, y + h + 1.5, y + h + 6, pos, 3, K.shade(c, 0.9));
  },
  // a truck dock door: the black dock seal round a roll-up door at dock height yd, rubber bumpers and a light
  dock(K, f, u, w, h, pos, c, yd, nolight) {
    const s = STL_BW.so(f), B = STL_BW;
    K.panel(f, u, yd - 1, w + 9, h + 6, pos, B.BLACK);
    B.roll(K, f, u, yd, w, h, pos + s * 0.6, c, 6);
    B.fb(K, f, u - w / 2 - 4, u - w / 2 + 0.5, yd - 8, yd - 1, pos, 4, B.BLACK);
    B.fb(K, f, u + w / 2 - 0.5, u + w / 2 + 4, yd - 8, yd - 1, pos, 4, B.BLACK);
    if (!nolight) B.fb(K, f, u - 2, u + 2, yd + h + 9, yd + h + 12, pos, 3, '#e8e2c8', 2);
  },
  // a rooftop air-conditioning unit standing on a roof at y (s scales it)
  rtu(K, x, y, z, s) {
    s = s || 1;
    K.box(x - 10 * s, y, z - 7 * s, x + 10 * s, y + 8 * s, z + 7 * s, '#b6b9b8', 0, 'b');
    K.box(x - 9 * s, y + 8 * s, z - 6 * s, x - 1 * s, y + 8.7 * s, z + 6 * s, '#5a5e61', 0, 'b');
    K.cyl(x + 5 * s, y + 8 * s, z, 3.6 * s, 1.4 * s, '#4c5054', 8, 0, false); K.cap(K.ngon(3.6 * s, 8, x + 5 * s, z), y + 9.4 * s, '#2b2d30');
  },
  // a parked car (al: lying along x), 44 long
  car(K, x, z, al, col) {
    const bx = (a0, y0, b0, a1, y1, b1, c, m, sk) => al ? K.box(x + a0, y0, z + b0, x + a1, y1, z + b1, c, m, sk) : K.box(x + b0, y0, z + a0, x + b1, y1, z + a1, c, m, sk);
    bx(-22, 3.5, -8.5, 22, 10.5, 8.5, col, 0, 'b');
    bx(-10, 10.5, -7.5, 9, 16, 7.5, STL_BW.GL, 3, 'b');
    bx(-17, 0, -9, -11, 5, 9, STL_BW.BLACK, 0, 'b'); bx(11, 0, -9, 17, 5, 9, STL_BW.BLACK, 0, 'b');
  },
  // a semi-trailer standing along z from z0 to z1 (its doors at z0 end when back is -1, at z1 when 1)
  trailer(K, x, z0, z1, col, stripe, back) {
    const B = STL_BW, zr = back > 0 ? z1 : z0, zn = back > 0 ? z0 : z1, sg = back > 0 ? -1 : 1;
    K.box(x - 11, 11, z0, x + 11, 36, z1, col);
    if (stripe) K.box(x - 11.5, 15, z0 + 3, x + 11.5, 18.5, z1 - 3, stripe, 0, 'tb');
    K.box(x - 10.5, 0, Math.min(zr, zr + sg * 24), x + 10.5, 9, Math.max(zr, zr + sg * 24), B.BLACK, 0, 'b');
    K.box(x - 11, 8.5, Math.min(zr, zr + sg * 28), x + 11, 11, Math.max(zr, zr + sg * 28), B.DARK, 0, 'b');
    for (const sx of [-8, 6]) K.box(x + sx, 0, Math.min(zn - sg * 26, zn - sg * 28), x + sx + 2, 11, Math.max(zn - sg * 26, zn - sg * 28), B.STEEL, 0, 'b');
  },
  // a truck tractor (the cab) facing +z (dir 1) or -z, its back at z
  tractor(K, x, z, dir, col) {
    const B = STL_BW, Z = (a, b) => [z + dir * a, z + dir * b], bx = (x0, y0, a, x1, y1, b, c, m) => { const [p, q] = Z(a, b); K.box(x + x0, y0, Math.min(p, q), x + x1, y1, Math.max(p, q), c, m, 'b'); };
    bx(-10, 3, 0, 10, 8, 36, B.DARK); bx(-10, 8, 14, 10, 34, 26, col); bx(-9.5, 22, 25.5, 9.5, 31, 26.5, B.GL, 3); bx(-10, 8, 26, 10, 21, 37, col);
    bx(-11, 0, 2, 11, 9, 12, B.BLACK); bx(-11, 0, 28, 11, 9, 35, B.BLACK); bx(10.5, 18, 12, 12.5, 40, 14, B.ALU);
  },
  // a pole sign: posts, the sign cabinet (trim colour) and its lit faces with blocky "lettering" bars
  sign(K, x, z, ph, sw, sh, sd, cab, face, ink) {
    const B = STL_BW, p2 = sw > 34;
    for (const px of p2 ? [-sw * 0.3, sw * 0.3] : [0]) K.box(x + px - 2.5, 0, z - 2.5, x + px + 2.5, ph, z + 2.5, '#8d9194', 0, 'b');
    K.box(x - sw / 2, ph, z - sd / 2, x + sw / 2, ph + sh, z + sd / 2, cab);
    K.panel('front', x, ph + 2.5, sw - 5, sh - 5, z + sd / 2, face, 16); K.panel('back', -x, ph + 2.5, sw - 5, sh - 5, z - sd / 2, face, 16);
    const n = Math.max(2, Math.round(sw / 14)), lw = (sw - 14) / n;
    for (let k = 0; k < n; k++) {
      const u = x - sw / 2 + 7 + lw * (k + 0.5), hh = (sh - 10) * (k % 3 === 1 ? 0.5 : 0.62);
      K.panel('front', u, ph + sh / 2 - hh / 2, lw * 0.7, hh, z + sd / 2 + 0.6, ink, 16); K.panel('back', -u, ph + sh / 2 - hh / 2, lw * 0.7, hh, z - sd / 2 - 0.6, ink, 16);
    }
  },
  // a parking-lot light: a square pole, an arm and the lamp head
  lamp(K, x, z, h, dx) {
    K.box(x - 1.2, 0, z - 1.2, x + 1.2, h, z + 1.2, '#6e7274', 0, 'b');
    K.box(x - 1, h - 2, z - 1, x + dx, h, z + 1, '#6e7274');
    K.box(x + dx - 4, h - 3.5, z - 2.5, x + dx + 4, h - 0.5, z + 2.5, '#fff4d8', 2);
  },
  // a sign on a wall: a box of colour c with glowing "lettering" (n blocks) standing out from face f
  wsign(K, f, u, y, w, h, pos, c, ink, n) {
    const B = STL_BW, s = B.so(f);
    B.fb(K, f, u - w / 2, u + w / 2, y, y + h, pos, 1.5, c);
    n = n || Math.max(2, Math.round(w / 10));
    const lw = (w - 6) / n;
    for (let k = 0; k < n; k++) { const hh = (h - 4) * (k % 4 === 2 ? 0.55 : 0.8); K.panel(f, u - w / 2 + 3 + lw * (k + 0.5), y + h / 2 - hh / 2, lw * 0.72, hh, pos + s * 1.5, ink, 16); }
  },
  // an upright storage tank: shell, a wind-girder ring, a shallow cone roof and a stair winding up it
  tank(K, x, z, r, h, c, rc, sides) {
    sides = sides || 20;
    K.cyl(x, 0, z, r, h, c, sides, 0, false);
    K.cyl(x, h * 0.62, z, r + 0.8, 1.6, K.shade(c, 0.85), sides, 0, false);
    K.pyramid(K.ngon(r + 1, sides, x, z), h, r * 0.14, rc);
    const n = 4;
    for (let k = 0; k < n; k++) {
      const a0 = 0.6 + k * 0.42, a1 = a0 + 0.42, rr = r + 3;
      K.strut([x + Math.cos(a0) * rr, h * k / n, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, h * (k + 1) / n, z + Math.sin(a1) * rr], 1.4, '#5d6266');
    }
  },
  // a cone hanging point down (a hopper under a silo): rim of radius r at y, point h below
  hop(K, cx, cz, r, y, h, c, sides) {
    sides = sides || 12;
    for (let k = 0; k < sides; k++) {
      const a0 = k / sides * TAU, a1 = (k + 1) / sides * TAU, am = (a0 + a1) / 2;
      STL_BW.t(K, [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r], [cx, y - h, cz], c, [Math.cos(am), -r / h, Math.sin(am)]);
    }
  },
  // a chain-link or sheet fence along a line, seen from both sides
  fence(K, a, b, h, c, win) { K.wall(a, b, 0, h, c, win || 0); K.wall(b, a, 0, h, c, win || 0); }
};

// ============================== INDUSTRIAL LAND AND THE RIVERFRONT ==============================
// brick for the old mills, painted steel for the sheds, concrete for the elevators and warehouses
STL_BW.IN_BRICK = { wall: ['#8c4430', '#9c4a35', '#7d3b2d', '#a0553c', '#8a5a44', '#934a36', '#6e4436'], trim: ['#d6cdb8', '#c9bfa8', '#b8b0a0'], roof: ['#4a4744', '#3f3c3a', '#55504b'] };

// --- in_mill: a five-storey brick factory (the old shoe and brewery plants): heavy brick piers between big
// steel-sash windows, a corbelled cornice, a wooden water tank on a steel tower, a boiler house with its
// round brick stack, and a loading dock on the side
bldDesign('in_mill', {
  area: 'industrial', w: 320, d: 200, h: 172, weight: 1.6, palette: STL_BW.IN_BRICK,
  make: K => {
    const B = STL_BW, x1 = 96, hd = 100, st = 32, y0 = 8, top = 164, ph = 172;
    // the main block (x -160 to 96): a concrete base, brick walls, a parapet with a stone coping
    K.ring(K.rect(129, hd + 1, -32, 0), 0, y0, B.CONC2);
    B.walls(K, 128, hd, y0, ph, 'wall', [0, FACADE.punched, FACADE.punched, 0], -32, 0);
    B.par(K, 128, hd, top, ph, 'wall:0.9', 'trim', -32, 0);
    // a corbelled cornice under the parapet: a stepped brick band across the front and the left side
    B.fb(K, 'front', -160, x1, top - 6, top - 2, hd, 2.5, 'wall:0.86'); B.fb(K, 'front', -160, x1, top - 2, top, hd, 3.5, 'trim');
    B.fb(K, 'left', -hd, hd, top - 6, top - 2, -160, 2.5, 'wall:0.86'); B.fb(K, 'left', -hd, hd, top - 2, top, -160, 3.5, 'trim');
    // the front: seven bays between brick piers, a big window in each bay on every floor
    const nb = 7, bw = (x1 + 160) / nb;
    for (let k = 0; k <= nb; k++) { const u = -160 + k * bw; B.fb(K, 'front', u - 3.5, u + 3.5, y0, top - 6, hd, 2.5, 'wall:0.93'); }
    for (let k = 0; k < nb; k++) for (let s = 0; s < 5; s++) {
      const u = -160 + (k + 0.5) * bw, y = y0 + s * st + 6;
      if (s === 0 && k === 3) continue;
      B.win(K, 'front', u, y, bw - 12, 21, hd, B.SASH, 3, 3, 'trim');
    }
    // the entrance in the middle bay: a stone surround, a pair of doors, a transom and the company's name plate
    const ue = -160 + 3.5 * bw;
    B.fb(K, 'front', ue - 15, ue + 15, 0, 34, hd, 3, 'trim');
    B.fb(K, 'front', ue - 17, ue + 17, 34, 38, hd, 4, 'trim:0.9');
    K.panel('front', ue, 0, 18, 22, hd + 3, '#3a2e26'); K.panel('front', ue, 23, 18, 7, hd + 3, B.GL, 3);
    K.panel('front', ue, 165, 70, 5.5, hd, 'trim');
    // the left side: five bays, the bottom two with roll-up doors onto a loading dock under a canopy
    const nl = 5, lw = 2 * hd / nl;
    for (let k = 0; k <= nl; k++) { const u = -hd + k * lw; B.fb(K, 'left', u - 3.5, u + 3.5, y0, top - 6, -160, 2.5, 'wall:0.93'); }
    for (let k = 0; k < nl; k++) for (let s = 0; s < 5; s++) {
      const u = -hd + (k + 0.5) * lw;
      if (s === 0 && k < 3) { B.roll(K, 'left', u, 12, lw - 14, 22, -160, '#6d7470', 6); continue; }
      B.win(K, 'left', u, y0 + s * st + 6, lw - 12, 21, -160, B.SASH, 3, 3, 'trim');
    }
    K.box(-172, 0, -hd + 2, -160, 12, -hd + 3 * lw - 2, B.CONC, 0, 'b');
    K.box(-174, 40, -hd + 2, -160, 42.5, -hd + 3 * lw - 2, '#5f6467');
    for (let k = 0; k < 4; k++) K.strut([-173, 40, -hd + 6 + k * (3 * lw - 12) / 3], [-160, 52, -hd + 6 + k * (3 * lw - 12) / 3], 0.8, '#3d4144');
    // a painted sign high on the right wall, faded: a pale panel with darker "letters"
    K.panel('right', 0, top - 40, 150, 24, x1, '#cfc3a6');
    for (let k = 0; k < 9; k++) K.panel('right', -60 + k * 15, top - 35, 9, 14, x1 + 0.6, '#5b3a2c');
    // the boiler house (x 96 to 160, behind the yard) and its round brick stack
    B.blk(K, x1, -hd, 160, 56, 0, 58, 'wall', 'roof', [0, FACADE.punched, FACADE.punched, 0]);
    for (const u of [x1 + 18, x1 + 46]) { K.panel('front', u, 8, 18, 36, 56, 'trim', 0, true); K.panel('front', u, 9, 15, 35, 56.6, B.GL, 3, true); }
    K.box(x1 - 1, 58, -hd - 1, 161, 61, 57, 'trim', 0, 'b');
    K.loft(K.ngon(13, 12, 128, -60), 61, K.ngon(9, 12, 128, -60), 290, 'wall:0.95');
    K.cyl(128, 290, -60, 10.5, 6, 'wall:0.8', 12, 0, false); K.cap(K.ngon(10.5, 12, 128, -60), 296, B.BLACK);
    // on the roof: the wooden water tank on its steel tower, the stair and elevator penthouse, and a fan
    const tx = -110, tz = -40;
    for (const [a, b] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) K.strut([tx + a, top, tz + b], [tx + a * 0.7, top + 40, tz + b * 0.7], 1.3, '#3c3f42');
    K.strut([tx - 11, top + 4, tz - 11], [tx + 11, top + 36, tz - 11], 0.6, '#3c3f42'); K.strut([tx + 11, top + 4, tz + 11], [tx - 11, top + 36, tz + 11], 0.6, '#3c3f42');
    K.box(tx - 14, top + 40, tz - 14, tx + 14, top + 42, tz + 14, '#3c3f42');
    K.cyl(tx, top + 42, tz, 15, 28, '#6a5540', 14, 0, false);
    K.cyl(tx, top + 50, tz, 15.6, 1.2, '#2e2a26', 14, 0, false); K.cyl(tx, top + 62, tz, 15.6, 1.2, '#2e2a26', 14, 0, false);
    K.cone(tx, top + 70, tz, 17, 10, '#4a3d30', 14);
    B.blk(K, -40, -80, 0, -40, top, top + 26, 'wall', 'roof');
    B.rtu(K, 40, top, -20, 1.4);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -160, -100, 96, 100, 0, 172, 'wall', 'roof', [FACADE.punched, FACADE.punched, FACADE.punched, FACADE.punched]);
    B.blk(K, 96, -100, 160, 56, 0, 60, 'wall', 'roof');
    K.box(119, 60, -69, 137, 292, -51, 'wall:0.95', 0, 'b');
    K.box(-125, 206, -55, -95, 234, -25, '#6a5540', 0, 'b');
  }
});

// --- in_sawtooth: a one-storey sawtooth-roof factory: rows of roof teeth with their glazed sides facing back
// (north light), brick walls with pilasters and big steel windows, and a two-storey office strip at the front
bldDesign('in_sawtooth', {
  area: 'industrial', w: 380, d: 300, h: 56, weight: 1.4, palette: STL_BW.IN_BRICK,
  make: K => {
    const B = STL_BW, hw = 190, z0 = -150, z1 = 110, eh = 40, rh = 62, nt = 6, tl = (z1 - z0) / nt;
    // the shed's walls (behind the office strip)
    K.ring(K.rect(hw + 1, (z1 - z0) / 2 + 1, 0, (z0 + z1) / 2), 0, 5, B.CONC2);
    K.wall([hw, z1], [hw, z0], 5, eh, 'wall'); K.wall([hw, z0], [-hw, z0], 5, eh, 'wall'); K.wall([-hw, z0], [-hw, z1], 5, eh, 'wall');
    // the teeth: a glazed upright face toward the back, then the roof sloping down toward the street
    for (let k = 0; k < nt; k++) {
      const a = z0 + k * tl, b = a + tl;
      K.wall([hw, a], [-hw, a], eh, rh, '#71878f', FACADE.curtain);
      B.q(K, [-hw - 1, rh, a - 1], [hw + 1, rh, a - 1], [hw + 1, eh, b], [-hw - 1, eh, b], 'roof', [0, 1, (rh - eh) / tl]);
      B.q(K, [-hw - 1, rh, a - 1], [hw + 1, rh, a - 1], [hw + 1, rh - 1.5, a - 1], [-hw - 1, rh - 1.5, a - 1], 'roof:0.8', [0, 0, -1]);
      // the end walls close each tooth in brick
      B.t(K, [hw, eh, a], [hw, rh, a], [hw, eh, b], 'wall', [1, 0, 0]); B.t(K, [-hw, eh, a], [-hw, rh, a], [-hw, eh, b], 'wall', [-1, 0, 0]);
      if (k % 2 === 0) K.box(-30, eh + (rh - eh) * 0.4, a + tl * 0.55, -16, eh + (rh - eh) * 0.4 + 9, a + tl * 0.65, '#8d9295');
    }
    // the side walls: brick pilasters and big multi-pane windows between them, a roll-up door on the left
    for (const f of ['left', 'right']) {
      const pos = f === 'left' ? -hw : hw, sg = f === 'left' ? 1 : -1;
      for (let k = 0; k <= 6; k++) { const z = z0 + k * tl; B.fb(K, f, sg * z - 3, sg * z + 3, 0, eh + 2, pos, 2, 'wall:0.9'); }
      for (let k = 0; k < 6; k++) {
        const u = sg * (z0 + (k + 0.5) * tl);
        if (f === 'left' && k === 2) B.roll(K, f, u, 0, 28, 28, pos, '#7a807c', 7);
        else B.win(K, f, u, 10, tl - 14, 24, pos, B.SASH, 4, 3, 'trim');
      }
    }
    for (let k = 0; k <= 8; k++) { const u = -hw + k * 2 * hw / 8; B.fb(K, 'back', u - 3, u + 3, 0, eh + 2, z0, 2, 'wall:0.9'); }
    // the office strip at the front: two storeys of windows, a stepped parapet over the entrance
    const oz = 150, oh = 56;
    K.ring(K.rect(hw + 1, 21, 0, 130), 0, 5, B.CONC2);
    B.walls(K, hw, 20, 5, oh, 'wall', [0, 0, FACADE.punched, 0], 0, 130);
    B.par(K, hw, 20, oh - 6, oh, 'wall:0.9', 'trim', 0, 130);
    B.fb(K, 'front', -hw, hw, 29, 32, oz, 1.5, 'trim');
    for (let k = 0; k < 14; k++) {
      const u = -hw + 14 + k * (2 * hw - 28) / 13;
      if (Math.abs(u) < 20) continue;
      B.win(K, 'front', u, 10, 16, 15, oz, B.SASH, 2, 2, 'trim'); B.win(K, 'front', u, 35, 16, 13, oz, B.SASH, 2, 2, 'trim');
    }
    B.fb(K, 'front', -26, 26, 0, 70, oz, 2, 'wall');
    B.fb(K, 'front', -28, 28, 70, 72.5, oz, 3.5, 'trim'); B.fb(K, 'front', -14, 14, 72.5, 78, oz, 2, 'wall'); B.fb(K, 'front', -15, 15, 78, 80, oz, 3.5, 'trim');
    K.panel('front', 0, 55, 40, 9, oz + 2, 'trim');
    K.panel('front', 0, 0, 20, 24, oz + 2, '#3a2e26'); K.panel('front', 0, 25, 20, 6, oz + 2, B.GL, 3);
    B.fb(K, 'front', -16, 16, 31, 33, oz + 2, 6, '#4d5256');
    B.rtu(K, -100, oh - 6, 130, 1.1); B.rtu(K, 120, oh - 6, 126);
  },
  low: K => {
    const B = STL_BW, hw = 190;
    B.blk(K, -hw, -150, hw, 110, 0, 40, 'wall', 'roof', [0, FACADE.ind, FACADE.ind, FACADE.ind]);
    for (let k = 0; k < 6; k++) { const a = -150 + k * 260 / 6; B.q(K, [-hw, 62, a], [hw, 62, a], [hw, 40, a + 260 / 6], [-hw, 40, a + 260 / 6], 'roof', [0, 1, 0.5]); K.wall([hw, a], [-hw, a], 40, 62, '#71878f'); }
    B.blk(K, -hw, 110, hw, 150, 0, 56, 'wall', 'roof', [FACADE.punched, 0, 0, 0]);
  }
});

// --- in_elevator: a concrete grain elevator on the riverfront: two rows of tall round bins, the gallery along
// their tops, the tall headhouse with its bucket-elevator leg, and the truck dump shed at its foot
bldDesign('in_elevator', {
  area: 'industrial', w: 300, d: 170, h: 250, weight: 0.6,
  palette: { wall: ['#c4bdaf', '#b9b2a4', '#cfc9bb', '#b3ab9a', '#c8c0ae'], trim: ['#8c9296', '#7b4a2e', '#6e7377'], roof: ['#9b958a', '#8f8a80'] },
  make: K => {
    const B = STL_BW, r = 28, sh = 250, xs = [-122, -66, -10, 46];
    // the bins: four pairs of round concrete silos, touching
    for (const x of xs) for (const z of [-28, 28]) { K.cyl(x, 0, z, r, sh, 'wall', 16, 0, false); K.cap(K.ngon(r, 16, x, z), sh, 'wall:0.82'); }
    // the bin-top gallery: a long steel-clad box with a row of small windows, carrying the conveyors over the bins
    B.blk(K, -150, -13, 78, 13, sh, sh + 22, 'trim:1.2', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    K.panels('front', -138, 66, 12, sh + 9, 6, 6, 13, B.GL, 3); K.panels('back', -66, 138, 12, sh + 9, 6, 6, -13, B.GL, 3);
    // the headhouse: the tall slab at the end that lifts the grain up, with a narrower top storey
    B.blk(K, 78, -42, 148, 42, 0, 330, 'wall', 'roof:0.9');
    K.ring(K.rect(35.6, 42.6, 113, 0), 327, 331, 'wall:0.8');
    B.blk(K, 88, -30, 138, 30, 331, 358, 'trim:1.2', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    for (let y = 40; y < 320; y += 32) { K.panel('front', 98, y, 7, 10, 42, B.GL, 3); K.panel('right', 0, y + 12, 7, 10, 148, B.GL, 3); K.panel('left', 0, y, 7, 10, 78, B.GL, 3); }
    // the leg casing running up the front of the headhouse, and stained streaks under the gallery
    K.box(122, 34, 42, 134, 324, 48, 'trim', 0, 'b');
    for (const x of [-122, -10]) K.panel('front', x, sh - 70, 4, 70, 28 + r - 0.4, 'wall:0.78');
    // the truck dump shed in front of the headhouse: steel walls, a drive-through door each end
    B.blk(K, 80, 42, 148, 84, 0, 34, 'trim:1.25', 'roof', [0, FACADE.ind, 0, FACADE.ind]);
    K.panel('front', 114, 0, 36, 28, 84, B.DARK); B.fb(K, 'front', 92, 136, 28, 34, 84, 0.5, 'trim:1.25');
    // a loading spout down from the headhouse to the back, on a steel prop
    K.strut([100, 300, -42], [100, 120, -82], 3, 'trim');
    K.strut([100, 0, -80], [100, 126, -80], 2, '#5d6266');
    // a ladder cage up the end bin
    K.box(-125, 10, 55.6, -119, sh, 57.6, '#5d6266');
  },
  low: K => {
    const B = STL_BW;
    K.ring(K.rect(112, 56, -38, 0), 0, 250, 'wall');
    K.cap(K.rect(112, 56, -38, 0), 250, 'wall:0.82');
    B.blk(K, -150, -13, 78, 13, 250, 272, 'trim:1.2', 'roof');
    B.blk(K, 78, -42, 148, 42, 0, 358, 'wall', 'roof');
  }
});

// --- in_railshed: a long rail-side warehouse in corrugated steel on a concrete base: truck doors along the front
// under a canopy, a raised dock along the back beside a rail spur with a boxcar on it, a brick office at one end
bldDesign('in_railshed', {
  area: 'industrial', w: 440, d: 194, h: 56, weight: 1.4,
  palette: { wall: ['#9aa0a2', '#858b88', '#b8b4a8', '#8f5a48', '#7d8a8c', '#a6a39a'], trim: ['#5a5c60', '#2f3234', '#8c3a2e', '#d8d6cc'], roof: ['#9aa19b', '#a4a8a9', '#8f9597', '#7e6d5e'] },
  make: K => {
    const B = STL_BW, hw = 220, zf = 70, zb = -54, eh = 46, rh = 58, zm = (zf + zb) / 2, hd = (zf - zb) / 2;
    K.ring(K.rect(hw, hd, 0, zm), 0, 12, B.CONC);
    B.walls(K, hw - 0.5, hd - 0.5, 12, eh, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], 0, zm);
    B.gable(K, 'x', -hw + 0.5, hw - 0.5, zb + 0.5, zf - 0.5, eh, rh, 4, 'wall', 'roof');
    for (let x = -180; x <= 180; x += 90) K.box(x - 6, rh + 1, zm - 3, x + 6, rh + 7, zm + 3, '#8d9295');
    // the front: seven truck doors at dock height with bumpers, under a steel canopy on brackets
    for (let k = 0; k < 7; k++) B.dock(K, 'front', -190 + k * 50, 26, 21, zf, 'trim:1.3', 13, true);
    B.slab(K, -hw, zf, 160, 97, B.CONC2, 0.5);
    K.box(-hw + 4, 41, zf, 150, 43, zf + 16, 'trim', 0);
    for (let x = -200; x <= 140; x += 68) K.strut([x, 36, zf], [x, 41, zf + 15], 0.8, B.DARK);
    // the brick office at the right end, two storeys, standing a little forward
    B.blk(K, 156, 30, 220, 92, 0, 54, B.BRICK, 'roof', [0, FACADE.punched, 0, 0]);
    K.box(155, 54, 29, 221, 56, 93, B.STONE, 0, 'b');
    for (const y of [9, 33]) for (const u of [168, 190, 210]) { if (y === 9 && u === 168) continue; B.win(K, 'front', u, y, 13, 14, 92, B.WHITE, 1, 2, B.STONE); }
    B.door(K, 'front', 168, 0, 10, 21, 92, '#6d3a2a'); B.fb(K, 'front', 160, 176, 23, 24.5, 92, 8, B.DARK);
    // the back: a raised concrete dock under a canopy, sliding doors, the rail spur and a boxcar
    K.box(-200, 0, -76, 140, 12, zb, B.CONC, 0, 'b');
    K.box(-204, 42, -80, 144, 44, zb, 'trim');
    for (let k = 0; k < 6; k++) { const u = -(-170 + k * 58); K.panel('back', u, 12, 30, 28, zb, 'trim:1.2'); K.panel('back', u - 8, 12, 1, 28, zb - 0.6, 'trim:0.8'); }
    K.box(-hw, 0, -95, hw, 2, -73, '#6f6a62', 0, 'b');
    for (const z of [-90, -78]) K.box(-hw, 2, z - 0.8, hw, 4, z + 0.8, '#55504b', 0, 'b');
    // the boxcar: a body on two trucks
    const bx0 = -150, bx1 = -20;
    K.box(bx0, 10, -96, bx1, 40, -72, '#7a3a2a');
    K.box(bx0 - 2, 40, -95, bx1 + 2, 42, -73, '#5d2d22', 0, 'b');
    K.panel('front', (bx0 + bx1) / 2, 11, 24, 26, -72, '#6a3226'); for (let k = 0; k < 8; k++) K.panel('front', bx0 + 6 + k * 16.5, 10, 1.2, 30, -71.4, '#5d2d22');
    for (const x of [bx0 + 18, bx1 - 18]) K.box(x - 12, 4, -94, x + 12, 10, -74, B.BLACK, 0, 'b');
  },
  low: K => {
    const B = STL_BW, hw = 220;
    B.walls(K, hw, 62, 0, 46, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], 0, 8);
    K.loft(K.rect(hw + 3, 65, 0, 8), 46, [[-hw - 3, 8], [hw + 3, 8], [hw + 3, 8], [-hw - 3, 8]], 58, 'roof');
    B.blk(K, 156, 30, 220, 92, 0, 54, B.BRICK, 'roof');
    K.box(-150, 0, -96, -20, 42, -72, '#7a3a2a', 0, 'b');
  }
});

// --- in_distribution: a tilt-up concrete distribution warehouse, 30 feet tall: panel joints, a painted band, a
// glass office corner with a canopy, a row of dock doors with trailers backed in, and a truck court in front
bldDesign('in_distribution', {
  area: 'industrial', w: 420, d: 330, h: 84, weight: 1.2,
  palette: { wall: ['#cdc6b6', '#d8d2c4', '#bfb8a8', '#c9c4ba', '#d4cbb6'], trim: ['#2f5d8a', '#8c3a2e', '#4a6a4a', '#3d4a5a', '#c8792a'], roof: ['#a4a8a9', '#c8cacb'] },
  make: K => {
    const B = STL_BW, hw = 210, zb = -165, zf = 15, h = 80, ph = 84, cz = (zb + zf) / 2, hd = (zf - zb) / 2;
    B.walls(K, hw, hd, 0, ph, 'wall', [0, 0, 0, 0], 0, cz);
    B.par(K, hw, hd, h, ph, 'wall:0.9', 'wall:1.08', 0, cz);
    // panel joints every 30 on the front and sides, and a painted band near the top
    for (let x = -hw + 30; x < hw; x += 30) K.panel('front', x, 0, 0.9, ph, zf, 'wall:0.7');
    for (let z = zb + 30; z < zf; z += 30) { K.panel('left', z, 0, 0.9, ph, -hw, 'wall:0.7'); K.panel('right', -z, 0, 0.9, ph, hw, 'wall:0.7'); }
    K.panel('front', 0, 66, 2 * hw, 5, zf + 0.6, 'trim');
    for (const f of ['left', 'right']) K.panel(f, 0, 66, 2 * hd, 5, f === 'left' ? -hw - 0.6 : hw + 0.6, 'trim');
    // a row of high clerestory windows
    K.panels('front', -60, 190, 10, 52, 14, 6, zf + 1.2, B.GL, 3);
    // the office corner: a glass curtain wall over two storeys, a canopy over the entrance
    K.box(-hw, 0, zf - 1, -120, 62, zf + 4, '#3d5566', 3);
    for (let x = -hw + 9; x < -120; x += 9) K.box(x - 0.6, 0, zf + 4, x + 0.6, 62, zf + 4.8, B.ALU, 0, 'b');
    K.box(-hw, 30, zf + 4, -120, 32, zf + 5, B.ALU, 0, 'b');
    K.box(-180, 24, zf + 4, -150, 26, zf + 12, B.ALU);
    // the dock doors: nine, with trailers backed into four of them and a tractor hitched to one
    for (let k = 0; k < 9; k++) B.dock(K, 'front', -94 + k * 34, 22, 24, zf, 'trim:1.6', 13);
    B.slab(K, -hw, zf, hw, 165, B.CONC2, 0.5);
    K.box(-104, 0, zf, 200, 2, zf + 10, '#9d978a', 0, 'b');
    const tc = ['#e9e7e1', '#d9d9d6', '#e9e7e1', '#c9cdd0'], ts = ['#2f5d8a', null, '#8c3a2e', null];
    [0, 2, 5, 7].forEach((k, i) => B.trailer(K, -94 + k * 34, zf + 3, zf + 123, tc[i], ts[i], -1));
    B.tractor(K, -94 + 5 * 34, zf + 108, 1, '#a8352b');
    // on the roof: units, skylights and a hatch
    for (const [x, z] of [[-150, -40], [-40, -110], [70, -40], [150, -120]]) B.rtu(K, x, h, z, 1.3);
    for (let k = 0; k < 6; k++) K.box(-120 + k * 50, h, -80, -108 + k * 50, h + 2.5, -64, '#c8d2d8', 3, 'b');
    for (const x of [-hw + 40, hw - 40]) B.fb(K, 'front', x - 2, x + 2, 0, h, zf, 3, 'wall:0.85');
    for (const x of [-140, -60, 30, 120, 190]) B.lamp(K, x, 160, 60, -8);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -210, -165, 210, 15, 0, 84, 'wall', 'roof');
    K.box(-210, 0, 16, 200, 36, 138, '#e3e1dc', 0, 'b');
  }
});

// --- in_tankfarm: an oil terminal: two big and two small storage tanks behind a concrete containment wall,
// pipes on low racks, a brick pump house and a covered truck loading rack with a tank truck under it
bldDesign('in_tankfarm', {
  area: 'industrial', w: 380, d: 300, h: 70, weight: 0.6,
  palette: { wall: ['#e6e4de', '#d9d8d2', '#c8ccce', '#e8e2d0', '#d2d6d2'], trim: ['#3d6e8f', '#a8352b', '#4a6a4a', '#7d8286'], roof: ['#b8b9b6', '#a9aba8'] },
  make: K => {
    const B = STL_BW, hw = 190, hd = 150;
    B.slab(K, -hw, -hd, hw, hd, '#8a857c', 0.4);
    // the containment wall: a low concrete wall round the tanks, faced both ways
    for (const [x0, z0, x1, z1] of [[-180, 89, 180, 92], [-180, -140, 180, -137], [-180, -137, -177, 89], [177, -137, 180, 89]]) K.box(x0, 0, z0, x1, 10, z1, B.CONC, 0, 'b');
    // the tanks, each with a coloured band near the top
    const T = [[-95, -40, 72, 62], [62, -62, 60, 56], [138, 38, 30, 70], [-22, 52, 28, 50]];
    for (const [x, z, rr, h] of T) { B.tank(K, x, z, rr, h, 'wall', 'roof', rr > 40 ? 22 : 14); K.cyl(x, h - 12, z, rr + 0.5, 6, 'trim', rr > 40 ? 22 : 14, 0, false); }
    // pipes: from the pump house along a low rack to each tank
    for (const [x, z, rr] of T) K.seg(-140, 110, x, z + (z < 0 ? rr : -rr) * 0, 1.6, 14, 17, '#6a6e70');
    for (let x = -150; x < 160; x += 40) K.box(x - 1, 0, 104, x + 1, 14, 116, '#5d6266', 0, 'b');
    K.seg(-150, 110, 160, 110, 1.4, 18, 20.5, '#8d6a4a');
    // the pump house: a small brick building with a door and a vent
    B.blk(K, -182, 118, -120, 146, 0, 26, B.BRICK, 'roof');
    B.door(K, 'front', -165, 0, 10, 20, 146, '#5f6a70'); K.panel('front', -138, 10, 14, 8, 146, B.GL, 3);
    K.cyl(-130, 26, 130, 3, 10, '#8d9295', 8);
    // the truck loading rack: a canopy on posts, a walkway, and a tank truck under it
    K.box(70, 40, 112, 170, 43, 148, 'trim'); K.box(70, 43, 112, 170, 44, 148, 'roof', 0, 'b');
    for (const [x, z] of [[74, 116], [166, 116], [74, 144], [166, 144]]) K.box(x - 2, 0, z - 2, x + 2, 40, z + 2, '#5d6266', 0, 'b');
    K.box(70, 26, 112, 170, 27.5, 118, '#5d6266');
    for (const x of [90, 120, 150]) K.strut([x, 26, 115], [x, 18, 128], 1, '#8d9295');
    B.ext(K, 'x', K.ngon(10, 10, 130, 21), 82, 158, B.ALU);
    K.box(88, 4, 121, 152, 10, 139, B.DARK, 0, 'b');
  },
  low: K => {
    const T = [[-95, -40, 72, 62], [62, -62, 60, 56], [138, 38, 30, 70], [-22, 52, 28, 50]];
    for (const [x, z, rr, h] of T) K.prism(K.ngon(rr, 8, x, z), 0, h, 'wall', 0, 'roof');
    K.box(70, 40, 112, 170, 44, 148, 'trim');
  }
});

// --- in_scrapyard: a scrap yard behind a corrugated sheet fence: heaps of rusty metal, a material-handling crane
// with a grapple, a baler, stacks of crushed cars, an office trailer and a truck scale at the gate
bldDesign('in_scrapyard', {
  area: 'industrial', w: 320, d: 260, h: 26, weight: 0.7,
  palette: { wall: ['#8c9296', '#7b8183', '#9aa0a2', '#8f5a48', '#6f7a80'], trim: ['#c8a42a', '#d8762a', '#c8b42a'], roof: ['#d8d6cc', '#e9e7e1'] },
  make: K => {
    const B = STL_BW, hw = 160, hd = 130, fh = 24;
    B.slab(K, -hw, -hd, hw, hd, '#6f6a62', 0.4);
    // the fence: sheets of corrugated steel on posts, a gate opening in the front
    for (const [a, b] of [[[-hw + 1, hd - 1], [-32, hd - 1]], [[32, hd - 1], [hw - 1, hd - 1]], [[hw - 1, hd - 1], [hw - 1, -hd + 1]], [[hw - 1, -hd + 1], [-hw + 1, -hd + 1]], [[-hw + 1, -hd + 1], [-hw + 1, hd - 1]]]) B.fence(K, a, b, fh, 'wall', FACADE.ind);
    for (const x of [-32, 32]) K.box(x - 2, 0, hd - 3, x + 2, fh + 4, hd + 1, '#4d5256', 0, 'b');
    // the truck scale in the gateway and the scale office trailer beside it
    K.box(-22, 0, 40, 22, 2, 124, '#6d7174', 0, 'b');
    B.blk(K, -150, 76, -60, 110, 4, 28, 'roof', 'roof:0.9', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    K.box(-148, 0, 78, -62, 4, 108, B.DARK, 0, 'b');
    K.panels('front', -138, -96, 3, 13, 12, 8, 110, B.GL, 3); B.door(K, 'front', -72, 4, 9, 19, 110, '#8d9295');
    K.box(-80, 0, 110, -64, 4, 118, '#8d9295', 0, 'b');
    // heaps of scrap: rusty brown, grey steel, a darker heap of shredded metal
    const heap = (x, z, r, h, c, rot) => K.pyramid(K.ngon(r, 7, x, z, rot).map((p, i) => [x + (p[0] - x) * (0.8 + 0.3 * ((i * 37) % 5) / 4), z + (p[1] - z) * (0.8 + 0.3 * ((i * 53) % 5) / 4)]), 0.4, h, c, [x + r * 0.15, z - r * 0.1]);
    heap(-90, -60, 62, 46, '#6e4a36', 0.3); heap(20, -80, 52, 38, '#7c7670', 1.1); heap(100, 10, 46, 30, '#5a4234', 2.0); heap(-20, 10, 30, 18, '#8a6a52', 0.7);
    // stacks of crushed cars
    const cc = ['#8a3a2e', '#3d5a73', '#b8b4a8', '#4a6a4a', '#2f3234', '#a8902a'];
    for (let i = 0; i < 9; i++) { const x = 70 + (i % 3) * 3, z = 70 + Math.floor(i / 3) * 0, y = 0.4 + i * 6.5; K.box(x - 22 + (i % 2) * 4, y, 64 + (i % 3), x + 22 + (i % 2) * 4, y + 6, 82 + (i % 3), cc[i % 6], 0, i ? 'b' : ''); }
    // the baler: a long steel box with a feed hopper
    K.box(-140, 0, -118, -50, 22, -92, 'trim', 0, 'b'); K.box(-90, 22, -116, -56, 34, -94, 'trim:0.8', 0, 'b'); K.box(-140, 22, -112, -128, 40, -98, '#4d5256', 0, 'b');
    // the material handler: tracks, the turning house and cab, the boom, the stick and the grapple
    const cx = 60, cz = -10;
    K.box(cx - 22, 0, cz - 16, cx + 22, 8, cz - 6, B.BLACK, 0, 'b'); K.box(cx - 22, 0, cz + 6, cx + 22, 8, cz + 16, B.BLACK, 0, 'b');
    K.box(cx - 10, 8, cz - 10, cx + 10, 12, cz + 10, B.DARK, 0, 'b');
    K.box(cx - 16, 12, cz - 14, cx + 14, 26, cz + 14, 'trim', 0, 'b'); K.box(cx + 4, 26, cz + 2, cx + 14, 44, cz + 14, 'trim');
    K.box(cx + 5, 34, cz + 13.5, cx + 13, 42, cz + 14.5, B.GL, 3); K.box(cx - 20, 12, cz - 12, cx - 16, 24, cz + 12, '#4d5256');
    K.strut([cx + 6, 24, cz - 2], [cx + 64, 96, cz - 2], 3.5, 'trim'); K.strut([cx + 64, 96, cz - 2], [cx + 82, 40, cz - 2], 2.6, 'trim');
    K.strut([cx + 12, 22, cz - 2], [cx + 40, 66, cz - 2], 1.6, '#c8c8c0');
    K.box(cx + 76, 28, cz - 8, cx + 88, 38, cz + 4, '#3d4144');
    B.lamp(K, -hw + 8, 30, 60, 10); B.lamp(K, hw - 8, -60, 60, -10);
  },
  low: K => {
    const B = STL_BW;
    K.ring(K.rect(159, 129), 0, 24, 'wall', FACADE.ind);
    K.pyramid(K.ngon(62, 6, -90, -60), 0, 46, '#6e4a36'); K.pyramid(K.ngon(52, 6, 20, -80), 0, 38, '#7c7670');
    K.box(48, 0, -24, 74, 44, 4, 'trim', 0, 'b');
  }
});

// --- in_shop: a small one-storey brick machine shop on its own lot: a stepped parapet with stone coping over the
// front, a big overhead door, a steel window and a man door, skylights and a vent on the roof, a lean-to at the back
bldDesign('in_shop', {
  area: 'industrial', w: 150, d: 250, h: 42, weight: 2.2, palette: STL_BW.IN_BRICK,
  make: K => {
    const B = STL_BW, hw = 75, hd = 125, h = 40, zb = -90;
    K.ring(K.rect(hw + 0.6, (hd - zb) / 2 + 0.6, 0, (hd + zb) / 2), 0, 4, B.CONC2);
    B.walls(K, hw, (hd - zb) / 2, 4, h + 4, 'wall', [0, 0, FACADE.punched, 0], 0, (hd + zb) / 2);
    B.par(K, hw, (hd - zb) / 2, h, h + 4, 'wall:0.9', 'trim', 0, (hd + zb) / 2);
    // the front parapet: stepped up in the middle, with stone coping and a name panel
    B.fb(K, 'front', -hw, hw, h + 4, h + 10, hd - 2, 2, 'wall'); B.fb(K, 'front', -hw - 1, hw + 1, h + 10, h + 11.5, hd - 3, 4, 'trim');
    B.fb(K, 'front', -32, 32, h + 11.5, h + 18, hd - 2, 2, 'wall'); B.fb(K, 'front', -33, 33, h + 18, h + 19.5, hd - 3, 4, 'trim');
    B.fb(K, 'front', -14, 14, h + 19.5, h + 25, hd - 2, 2, 'wall'); B.fb(K, 'front', -15, 15, h + 25, h + 26.5, hd - 3, 4, 'trim');
    K.panel('front', 0, h + 1, 48, 8, hd, 'trim');
    B.fb(K, 'front', -hw, hw, 30, 32, hd, 1.5, 'wall:0.86');
    // the front: overhead door, steel window, man door
    B.roll(K, 'front', -40, 4, 34, 24, hd, '#7a807c', 7);
    B.win(K, 'front', 16, 10, 30, 16, hd, B.SASH, 5, 3, 'trim');
    B.door(K, 'front', 54, 4, 9, 20, hd, '#5a6a5c'); B.fb(K, 'front', 47, 61, 26, 27.5, hd, 6, B.DARK);
    B.fb(K, 'front', -60, -56, 28, 30, hd, 3, '#e8e2c8', 2);
    // the sides: a row of steel windows on the right, two on the left
    for (let k = 0; k < 5; k++) B.win(K, 'right', -(-70 + k * 40), 12, 22, 14, hw, B.SASH, 3, 2, 'trim');
    for (const z of [-30, 60]) B.win(K, 'left', z, 12, 22, 14, -hw, B.SASH, 3, 2, 'trim');
    // on the roof: skylights, an exhaust fan and a vent stack
    for (const z of [-50, 0, 50]) { K.box(-20, h, z - 12, 20, h + 3, z + 12, 'wall:0.8', 0, 'b'); K.box(-18, h + 3, z - 10, 18, h + 6, z + 10, '#b9c8d0', 3, 'b'); }
    B.rtu(K, 45, h, 70); K.cyl(-50, h, -60, 3, 22, '#7e8488', 8); K.cyl(-50, h + 22, -60, 5, 2, '#5a5e62', 8);
    // the steel lean-to at the back
    B.walls(K, 40, 17, 0, 24, 'trim:1.2', [0, FACADE.ind, FACADE.ind, FACADE.ind], -35, -107);
    B.q(K, [-77, 28, -89], [7, 28, -89], [7, 23, -126], [-77, 23, -126], 'roof', [0, 1, -0.1]);
    B.q(K, [-77, 28, -89], [7, 28, -89], [7, 23, -126], [-77, 23, -126], 'roof:0.7', [0, -1, 0]);
    B.t(K, [5, 24, -90], [5, 28, -90], [5, 24, -124], 'trim:1.2', [1, 0, 0]); B.t(K, [-75, 24, -90], [-75, 28, -90], [-75, 24, -124], 'trim:1.2', [-1, 0, 0]);
    K.panel('right', 107, 0, 22, 18, 5, '#5a5e62');
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -75, -90, 75, 125, 0, 44, 'wall', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    K.box(-75, 44, 121, 75, 54, 125, 'wall', 0, 'b'); K.box(-32, 54, 121, 32, 62, 125, 'wall', 0, 'b');
    K.box(-75, 0, -125, 5, 26, -90, 'trim:1.2', 0, 'b');
  }
});

// --- in_office: a plant's two-storey brick office (1920s): stone base, belt course and coping, pairs of
// windows, a stone entrance bay with steps, a flagpole
bldDesign('in_office', {
  area: 'industrial', w: 210, d: 110, h: 70, weight: 0.9, palette: STL_BW.IN_BRICK,
  make: K => {
    const B = STL_BW, hw = 105, hd = 55, h = 64, ph = 70;
    K.ring(K.rect(hw + 1, hd + 1), 0, 7, 'trim:0.9');
    B.walls(K, hw, hd, 7, ph, 'wall', [0, 0, FACADE.punched, 0]);
    B.par(K, hw, hd, h, ph, 'wall:0.9', 'trim');
    B.fb(K, 'front', -hw - 1, hw + 1, 33, 36, hd, 1.6, 'trim'); B.fb(K, 'front', -hw - 1, hw + 1, h - 3, h, hd, 2.5, 'trim');
    for (const f of ['left', 'right']) { const pos = f === 'left' ? -hw : hw; B.fb(K, f, -hd - 1, hd + 1, 33, 36, pos, 1.6, 'trim'); B.fb(K, f, -hd - 1, hd + 1, h - 3, h, pos, 2.5, 'trim'); }
    // the windows: pairs of tall sash windows, four bays either side of the entrance
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      const u = sx * (36 + k * 19);
      for (const y of [11, 40]) B.win(K, 'front', u, y, 13, 19, hd, B.WHITE, 1, 2, 'trim');
    }
    for (const f of ['left', 'right']) for (const z of [-30, 0, 30]) for (const y of [11, 40]) B.win(K, f, z, y, 13, 19, f === 'left' ? -hw : hw, B.WHITE, 1, 2, 'trim');
    // the entrance bay: stone, a little forward, rising above the parapet, with steps and a lamp each side
    B.fb(K, 'front', -24, 24, 0, ph + 8, hd, 5, 'trim');
    B.fb(K, 'front', -26, 26, ph + 8, ph + 10, hd, 6.5, 'trim:0.9');
    K.panel('front', 0, ph - 10, 30, 8, hd + 5, 'trim:0.8');
    K.panel('front', 0, 7, 18, 23, hd + 5, 'trim:0.8', 0, true); K.panel('front', 0, 7, 14, 20, hd + 5.6, '#3a2e26'); K.panel('front', 0, 27.5, 14, 4, hd + 5.6, B.GL, 3, true);
    K.panel('front', 0, 40, 14, 19, hd + 5, B.GL, 3); K.panel('front', 0, 49, 14, 0.8, hd + 5.6, B.WHITE);
    K.box(-16, 0, hd + 5, 16, 3.5, hd + 11, 'trim:0.9', 0, 'b'); K.box(-14, 3.5, hd + 5, 14, 7, hd + 8, 'trim:0.9', 0, 'b');
    for (const x of [-20, 20]) K.box(x - 1.5, 24, hd + 5, x + 1.5, 30, hd + 8, '#f4e8c8', 2);
    // the flagpole on the lawn corner, and a roof hatch and units on the roof
    K.flag(hw - 12, hd + 8, 0, 70, [40, 60, 120]);
    B.rtu(K, -60, h, -20); B.rtu(K, 50, h, -25); K.box(0, h, -30, 10, h + 5, -20, '#6e6965', 0, 'b');
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -105, -55, 105, 55, 0, 70, 'wall', 'roof', [FACADE.punched, FACADE.punched, FACADE.punched, FACADE.punched]);
    K.box(-24, 0, 55, 24, 78, 60, 'trim', 0, 'b');
  }
});

// --- in_bulk: a bulk materials terminal (salt, cement, fertiliser): a steep A-frame storage barn, a steel transfer
// tower, enclosed conveyor galleries on props, three steel hopper silos over a truck lane, a scale house
bldDesign('in_bulk', {
  area: 'industrial', w: 360, d: 280, h: 110, weight: 0.6,
  palette: { wall: ['#bdb6a8', '#c9c4ba', '#b3ab9a'], trim: ['#d8d6cc', '#9aa0a2', '#c8792a', '#3d5a73'], roof: ['#8f9597', '#a4a8a9', '#7e8a7e', '#9a8a78'] },
  make: K => {
    const B = STL_BW;
    B.slab(K, -180, -140, 180, 140, '#8a857c', 0.4);
    // the A-frame barn: low concrete push walls, a steep roof down nearly to the ground, a big opening at the front
    const x0 = -172, x1 = -28, z0 = -132, z1 = 60;
    B.walls(K, 72, 96, 0, 18, B.CONC, [0, 0, 0, 0], -100, -36);
    B.gable(K, 'z', z0, z1, x0, x1, 18, 118, 3, 'trim', 'roof');
    K.panel('front', -100, 0, 50, 40, z1, B.DARK); B.t(K, [-125, 40, z1 + 0.6], [-75, 40, z1 + 0.6], [-100, 72, z1 + 0.6], B.DARK, [0, 0, 1]);
    K.box(-104, 118, z0, -96, 124, z1, 'roof:0.8', 0, 'b');
    // the transfer tower: an open steel frame with a clad top storey
    const tx = 60, tz = -20;
    for (const [a, b] of [[-18, -18], [18, -18], [18, 18], [-18, 18]]) K.box(tx + a - 2, 0, tz + b - 2, tx + a + 2, 104, tz + b + 2, 'trim:0.7', 0, 'b');
    for (let y = 24; y < 100; y += 26) { K.strut([tx - 18, y, tz + 18], [tx + 18, y + 24, tz + 18], 0.9, 'trim:0.7'); K.strut([tx + 18, y, tz - 18], [tx + 18, y + 24, tz + 18], 0.9, 'trim:0.7'); K.box(tx - 20, y + 24, tz - 20, tx + 20, y + 25.5, tz + 20, 'trim:0.7', 0, ''); }
    B.blk(K, tx - 22, tz - 22, tx + 22, tz + 22, 104, 150, 'trim', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    K.panels('front', tx - 12, tx + 12, 3, 130, 6, 8, tz + 22, B.GL, 3);
    // the conveyor galleries: barn ridge to tower, tower down to the silos, each on props
    K.strut([-100, 112, -40], [tx - 22, 136, tz], 6, 'trim');
    K.strut([tx + 22, 128, tz], [140, 116, 50], 5, 'trim');
    for (const t of [0.35, 0.7]) { const x = -100 + (tx - 22 + 100) * t, y = 112 + 24 * t - 6, z = -40 + 20 * t; K.box(x - 2, 0, z - 2, x + 2, y, z + 2, 'trim:0.7', 0, 'b'); }
    // three hopper silos on legs over the truck lane
    for (const [x, z] of [[104, 54], [140, 54], [104, 92]]) {
      K.cyl(x, 44, z, 17, 62, 'trim:1.1', 12, 0, false); K.cone(x, 106, z, 18, 8, 'roof', 12);
      B.hop(K, x, z, 17, 44, 16, 'trim:0.9', 12);
      for (const [a, b] of [[-13, -13], [13, -13], [13, 13], [-13, 13]]) K.box(x + a - 1.5, 0, z + b - 1.5, x + a + 1.5, 46, z + b + 1.5, 'trim:0.7', 0, 'b');
    }
    K.box(84, 0, 120, 160, 2, 138, '#6d7174', 0, 'b');
    // the scale house by the gate
    B.blk(K, -10, 100, 34, 132, 0, 24, B.WHITE, '#8d9295', [0, FACADE.ind, FACADE.ind, FACADE.ind]);
    K.panels('front', -2, 26, 2, 10, 10, 8, 132, B.GL, 3); B.door(K, 'right', -116, 0, 9, 19, 34, '#5a5e62');
    B.lamp(K, 176, 128, 56, -10);
  },
  low: K => {
    const B = STL_BW;
    K.ring(K.rect(72, 96, -100, -36), 0, 18, B.CONC);
    K.loft(K.rect(75, 99, -100, -36), 18, [[-100, 63], [-100, 63], [-100, -135], [-100, -135]], 118, 'roof');
    B.blk(K, 38, -42, 82, 2, 0, 150, 'trim', 'roof');
    for (const [x, z] of [[104, 54], [140, 54], [104, 92]]) K.prism(K.ngon(17, 6, x, z), 28, 106, 'trim:1.1', 0, 'roof');
  }
});

// --- in_cold: a six-storey cold-storage warehouse, almost windowless: brick pilasters up the front, a corbelled
// cornice, a faded painted sign on the side, a raised loading dock with a long canopy, a cooling tower on the roof
bldDesign('in_cold', {
  area: 'industrial', w: 270, d: 220, h: 176, weight: 0.8,
  palette: { wall: ['#8c4430', '#9c4a35', '#7d3b2d', '#a0553c', '#d2cab8', '#c9c0ac'], trim: ['#d6cdb8', '#c9bfa8', '#5a5550'], roof: ['#4a4744', '#3f3c3a'] },
  make: K => {
    const B = STL_BW, hw = 135, zb = -110, zf = 80, h = 168, ph = 176, cz = (zb + zf) / 2, hd = (zf - zb) / 2;
    K.ring(K.rect(hw + 1, hd + 1, 0, cz), 0, 14, B.CONC2);
    B.walls(K, hw, hd, 14, ph, 'wall', [0, 0, 0, 0], 0, cz);
    B.par(K, hw, hd, h, ph, 'wall:0.9', 'trim', 0, cz);
    // pilasters up the front and the left side, joined by a corbelled cornice
    for (let k = 0; k <= 10; k++) { const u = -hw + 3 + k * (2 * hw - 6) / 10; B.fb(K, 'front', u - 3.5, u + 3.5, 14, h - 6, zf, 2.5, 'wall:0.93'); }
    for (let k = 0; k <= 7; k++) { const u = zb + 3 + k * (hd * 2 - 6) / 7; B.fb(K, 'left', u - 3.5, u + 3.5, 14, h - 6, -hw, 2.5, 'wall:0.93'); }
    B.fb(K, 'front', -hw, hw, h - 6, h - 1, zf, 3, 'wall:0.86'); B.fb(K, 'front', -hw - 1, hw + 1, h - 1, h + 1, zf, 4.5, 'trim');
    B.fb(K, 'left', zb, zf, h - 6, h - 1, -hw, 3, 'wall:0.86'); B.fb(K, 'left', zb - 1, zf + 1, h - 1, h + 1, -hw, 4.5, 'trim');
    // the stair at the left end: one column of small windows, the only ones in the front
    for (let s = 1; s < 6; s++) B.win(K, 'front', -hw + 3 + (2 * hw - 6) / 20, 14 + s * 26 + 8, 10, 12, zf, B.SASH, 1, 2, 'trim');
    // the painted sign on the right side: a pale panel with darker "lettering" in two lines
    K.panel('right', -cz, h - 66, 160, 50, hw, '#d8cfb4');
    for (let k = 0; k < 10; k++) K.panel('right', -cz - 66 + k * 14.6, h - 40, 9, 18, hw + 0.6, '#3d4a5a');
    for (let k = 0; k < 7; k++) K.panel('right', -cz - 45 + k * 15, h - 61, 9, 13, hw + 0.6, '#7a2a24');
    // the loading dock: a concrete platform along the front, six doors, a canopy on posts
    K.box(-hw, 0, zf, hw, 14, zf + 24, B.CONC, 0, 'b');
    for (let k = 0; k < 6; k++) { const u = -100 + k * 40; B.roll(K, 'front', u, 14, 22, 24, zf, '#c9ccc8', 6); }
    K.box(-hw - 2, 44, zf, hw + 2, 47, zf + 28, '#5f6467');
    for (let x = -hw + 6; x <= hw; x += 54) K.box(x - 1.5, 14, zf + 24, x + 1.5, 44, zf + 27, '#4a4e52', 0, 'b');
    for (const x of [-60, 60]) K.box(x - 9, 0, zf + 24, x + 9, 14, zf + 28, B.CONC2, 0, 'b');
    // on the roof: the machinery penthouse and a cooling tower with two fans
    B.blk(K, -100, -80, -50, -30, h, h + 26, 'wall', 'roof');
    B.blk(K, 20, -90, 90, -40, h, h + 22, '#8d9295', '#6e7377', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    for (const x of [38, 72]) { K.cyl(x, h + 22, -65, 13, 7, '#7e8488', 12, 0, false); K.cap(K.ngon(13, 12, x, -65), h + 28, '#2b2d30'); }
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -135, -110, 135, 80, 0, 176, 'wall', 'roof', [FACADE.piers, FACADE.piers, 0, FACADE.piers]);
    K.box(-135, 0, 80, 135, 14, 104, STL_BW.CONC, 0, 'b'); K.box(-137, 44, 80, 137, 47, 108, '#5f6467', 0, 'b');
    B.blk(K, 20, -90, 90, -40, 168, 198, '#8d9295', '#2b2d30');
  }
});

// --- in_steelshed: a pre-engineered steel building (a contractor's or fabricator's shop): ribbed steel walls over a
// concrete wainscot, the gable end to the street with two big roll-up doors, an office door and window under a
// little canopy, gutters and downspouts, ridge vents
bldDesign('in_steelshed', {
  area: 'industrial', w: 220, d: 200, h: 50, weight: 2,
  palette: { wall: ['#d8d6cc', '#bfc3c2', '#9aa0a2', '#a64b3a', '#3f5d73', '#8a9a7a', '#e2ddd0', '#c9b98e'], trim: ['#5a5c60', '#2f3234', '#8c3a2e', '#3d5a73', '#e9e7e1'], roof: ['#c8cacb', '#9aa0a2', '#a64b3a', '#5d6e5a'] },
  make: K => {
    const B = STL_BW, hw = 100, z0 = -100, z1 = 88, eh = 40, rh = 49, cz = (z0 + z1) / 2, hd = (z1 - z0) / 2;
    B.slab(K, -110, z1, 110, 100, B.CONC2, 0.5);
    K.ring(K.rect(hw + 0.5, hd + 0.5, 0, cz), 0, 8, B.CONC);
    B.walls(K, hw, hd, 8, eh, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], 0, cz);
    B.gable(K, 'z', z0, z1, -hw, hw, eh, rh, 3, 'wall', 'roof');
    // trim at the corners and along the eaves: gutters and downspouts
    for (const x of [-hw, hw]) { K.box(x - 1.2, 8, z1 - 1.2, x + 1.2, eh, z1 + 1.2, 'trim'); K.box(x - 1.2, 8, z0 - 1.2, x + 1.2, eh, z0 + 1.2, 'trim'); }
    for (const sx of [-1, 1]) {
      K.box(sx * (hw + 3) - 2, eh - 3.5, z0 - 3, sx * (hw + 3) + 2, eh - 0.5, z1 + 3, 'trim');
      for (const z of [z0 + 4, cz, z1 - 4]) K.box(sx * (hw + 3) - 1, 0, z - 1, sx * (hw + 3) + 1, eh - 3.5, z + 1, 'trim');
    }
    // the gable end: two roll-up doors, an office window and door under a canopy, wall lights
    B.roll(K, 'front', -54, 0, 34, 30, z1, 'trim:1.4', 8); B.roll(K, 'front', -8, 0, 34, 30, z1, 'trim:1.4', 8);
    B.win(K, 'front', 44, 10, 22, 14, z1, B.ALU, 2, 1);
    B.door(K, 'front', 74, 0, 9, 20, z1, '#8d9295', B.ALU);
    B.fb(K, 'front', 30, 86, 26, 28, z1, 8, 'trim');
    for (const x of [-54, -8]) B.fb(K, 'front', x - 3, x + 3, 37, 40, z1, 2.5, '#efe6c8', 2);
    K.panel('front', 0, 54 - 16, 30, 5, z1, B.GL, 3);
    // the sides: a roll-up door and two windows on the right, windows on the left
    B.roll(K, 'right', 20, 0, 30, 28, hw, 'trim:1.4', 7);
    for (const z of [-60, 40]) { B.win(K, 'right', -z, 14, 18, 12, hw, B.ALU, 2, 1); B.win(K, 'left', z, 14, 18, 12, -hw, B.ALU, 2, 1); }
    for (const z of [-60, -10, 40]) K.cyl(0, rh + 1.6, z, 5, 7, '#9aa0a2', 8);
    B.lamp(K, -105, 96, 40, 8);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 100, 94, 0, 40, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], 0, -6);
    K.loft(K.rect(103, 97, 0, -6), 40 - 0.45, [[0, 91], [0, 91], [0, -103], [0, -103]], 49.6, 'roof');
    B.t(K, [-100, 40, 88], [100, 40, 88], [0, 49, 88], 'wall', [0, 0, 1]);
    B.t(K, [-100, 40, -100], [100, 40, -100], [0, 49, -100], 'wall', [0, 0, -1]);
  }
});

// --- in_terminal: a trucking company's cross-dock terminal: a long narrow shed with dock doors down both sides,
// short "pup" trailers backed in, and the two-storey office at the end
bldDesign('in_terminal', {
  area: 'industrial', w: 440, d: 250, h: 36, weight: 1,
  palette: { wall: ['#d8d2c4', '#cdc6b6', '#e2ddd0', '#bfc3c2'], trim: ['#2f5d8a', '#8c3a2e', '#c8792a', '#3d6a4a'], roof: ['#a4a8a9', '#c8cacb'] },
  make: K => {
    const B = STL_BW, x0 = -210, x1 = 150, hd = 40, h = 32, ph = 36, cx = (x0 + x1) / 2, w = (x1 - x0) / 2;
    B.slab(K, -220, -125, 220, 125, B.PAVE, 0.4);
    B.walls(K, w, hd, 0, ph, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], cx, 0);
    B.par(K, w, hd, h, ph, 'wall:0.9', 'trim', cx, 0);
    K.panel('front', cx, 26, 2 * w, 3, hd + 0.6, 'trim'); K.panel('back', -cx, 26, 2 * w, 3, -hd - 0.6, 'trim');
    for (let k = 0; k < 10; k++) { const x = x0 + 18 + k * 34; B.dock(K, 'front', x, 20, 13, hd, '#d8d6cc', 11, true); B.dock(K, 'back', -x, 20, 13, -hd, '#d8d6cc', 11, true); }
    // pup trailers backed in on both sides
    const tc = ['#e9e7e1', '#d9d9d6', '#e9e7e1', '#c9cdd0', '#e9e7e1'];
    [0, 1, 3, 6, 8].forEach((k, i) => B.trailer(K, x0 + 18 + k * 34, hd + 2, hd + 77, tc[i], i % 2 ? 'trim' : null, -1));
    [2, 4, 5, 9].forEach((k, i) => B.trailer(K, x0 + 18 + k * 34, -hd - 77, -hd - 2, tc[i + 1], i % 2 ? null : 'trim', 1));
    // a tractor waiting to hook up, facing out
    B.tractor(K, x0 + 18 + 5 * 34, 70, 1, 'trim');
    // the office at the end: two storeys of block, a band of windows on each floor, an entrance canopy
    B.blk(K, x1, -40, 214, 40, 0, 52, '#c9c0ac', 'roof', [0, 0, 0, 0]);
    K.box(x1 - 1, 52, -41, 215, 54, 41, 'trim', 0, 'b');
    for (const y of [10, 34]) { K.panel('front', 182, y, 56, 11, 40, B.GL, 3); K.panel('right', 0, y, 70, 11, 214, B.GL, 3); }
    B.gdoor(K, 'front', 172, 0, 12, 20, 40.6); B.fb(K, 'front', 160, 184, 23, 25, 40, 12, 'trim');
    for (const [x, z] of [[-200, 100], [0, 115], [190, 100]]) B.lamp(K, x, z, 56, 0);
    B.rtu(K, 182, 52, 0);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -210, -40, 150, 40, 0, 36, 'wall', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    B.blk(K, 150, -40, 214, 40, 0, 54, '#c9c0ac', 'roof');
    K.box(-202, 11, 42, 115, 36, 117, '#e3e1dc', 0, 'b'); K.box(-134, 11, -117, 140, 36, -42, '#e3e1dc', 0, 'b');
  }
});

// --- in_power (big): a coal power plant on the riverfront: a brick turbine hall with tall arched windows, the
// taller boiler house behind it, a grey precipitator with ducts, two tall concrete stacks, a coal conveyor on
// props climbing to the boiler house, and transformers in a yard
bldDesign('in_power', {
  area: 'industrial', role: 'big', w: 460, d: 330, h: 230, palette: STL_BW.IN_BRICK,
  make: K => {
    const B = STL_BW, hd = 165;
    B.slab(K, -230, -hd, 230, hd, B.PAVE, 0.4);
    // the turbine hall in front: brick, tall round-arched windows between piers, a skylight monitor on top
    const tz0 = 40, tz1 = 140, th = 110;
    K.ring(K.rect(161, 51, -40, 90), 0, 8, B.CONC2);
    B.walls(K, 160, 50, 8, th + 6, 'wall', [0, 0, 0, FACADE.punched], -40, 90);
    B.par(K, 160, 50, th, th + 6, 'wall:0.9', 'trim', -40, 90);
    for (let k = 0; k <= 9; k++) { const u = -200 + k * 32; B.fb(K, 'front', u - 4, u + 4, 8, th, tz1, 3, 'wall:0.92'); }
    B.fb(K, 'front', -200, 120, th - 8, th - 2, tz1, 4, 'trim');
    for (let k = 0; k < 9; k++) { const u = -184 + k * 32; K.panel('front', u, 18, 20, 66, tz1, 'trim', 0, true); K.panel('front', u, 19, 17, 65, tz1 + 0.6, B.GL, 3, true); for (const y of [40, 62]) K.panel('front', u, y, 17, 0.9, tz1 + 1.2, B.SASH); K.panel('front', u, 19, 0.9, 73, tz1 + 1.2, B.SASH); }
    for (let k = 0; k < 3; k++) { const u = -(tz0 + 18 + k * 32); K.panel('right', u, 18, 20, 66, 120, 'trim', 0, true); K.panel('right', u, 19, 17, 65, 120.6, B.GL, 3, true); }
    B.blk(K, -180, 76, 100, 104, th, th + 14, '#9fb4bc', 'roof', [FACADE.curtain, 0, FACADE.curtain, 0]);
    // the boiler house: taller, behind, with vertical strips of windows
    B.walls(K, 130, 70, 0, 236, 'wall', [FACADE.piers, FACADE.piers, FACADE.piers, FACADE.piers], -40, -30);
    B.par(K, 130, 70, 230, 236, 'wall:0.9', 'trim', -40, -30);
    B.fb(K, 'front', -170, 90, 224, 230, 40, 3, 'trim');
    B.blk(K, -60, -60, 20, 0, 236, 262, 'wall', 'roof');
    // the precipitator: a grey steel box on legs with hoppers under it, ducts to the stacks
    const px0 = 100, px1 = 210, pz0 = -150, pz1 = -50;
    B.blk(K, px0, pz0, px1, pz1, 50, 140, '#8d9295', '#6e7377', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    for (const x of [118, 155, 192]) for (const z of [-125, -75]) { B.hop(K, x, z, 16, 50, 22, '#7e8488', 6); K.box(x - 2, 0, z - 2, x + 2, 30, z + 2, '#5d6266', 0, 'b'); }
    K.box(90, 150, -122, 100, 180, -78, '#7e8488');
    K.box(90, 176, -122, px0 + 60, 196, -78, '#7e8488', 0, ''); K.box(px0 + 40, 140, -116, px0 + 60, 176, -84, '#7e8488');
    // the two stacks: tall tapering concrete, a dark band at the top
    for (const x of [-150, -40]) {
      K.loft(K.ngon(22, 14, x, -138), 0, K.ngon(14, 14, x, -138), 500, B.CONC);
      K.loft(K.ngon(14, 14, x, -138), 500, K.ngon(13.6, 14, x, -138), 520, '#3d3b39');
      K.cap(K.ngon(13.6, 14, x, -138), 520, B.BLACK);
      K.box(x - 6, 200, -118, x + 6, 216, -96, '#7e8488');
    }
    // the coal conveyor: up from the crusher house at the front right to the boiler house top, on props
    B.blk(K, 160, 100, 222, 150, 0, 50, '#8d9295', 'roof:0.9', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    K.strut([190, 46, 110], [90, 210, -20], 6, '#9a9a8e');
    for (const t of [0.3, 0.62]) K.box(190 - 100 * t - 2, 0, 110 - 130 * t - 2, 190 - 100 * t + 2, 46 + 164 * t - 6, 110 - 130 * t + 2, '#5d6266', 0, 'b');
    // transformers and a steel frame in the yard at the left front
    for (const [x, z] of [[134, 60], [150, 60]]) { K.box(x - 6, 0, z - 9, x + 6, 20, z + 9, '#6a7a6e', 0, 'b'); for (const s of [-1, 1]) K.box(x + s * 6, 2, z - 7, x + s * 8, 18, z + 7, '#5a685e', 0, 'b'); K.cyl(x, 20, z - 4, 1.5, 8, '#c8c0b0', 6); K.cyl(x, 20, z + 4, 1.5, 8, '#c8c0b0', 6); }
    for (const x of [126, 160]) { K.box(x - 1.5, 0, 72, x + 1.5, 40, 75, '#8d9295', 0, 'b'); }
    K.box(124, 38, 72, 162, 40, 75, '#8d9295');
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -200, 40, 120, 140, 0, 116, 'wall', 'roof', [FACADE.piers, 0, 0, 0]);
    B.blk(K, -170, -100, 90, 40, 0, 236, 'wall', 'roof', [FACADE.piers, FACADE.piers, FACADE.piers, FACADE.piers]);
    B.blk(K, 100, -150, 210, -50, 20, 140, '#8d9295', '#6e7377');
    for (const x of [-150, -40]) K.loft(K.ngon(22, 6, x, -138), 0, K.ngon(14, 6, x, -138), 520, B.CONC, 0, '#3d3b39');
  }
});

// --- in_steel (big): a steel works (Granite City): the long rusty mill shed with its roof monitor, a blast
// furnace with its downcomer and dust catcher, three domed hot-blast stoves, the skip incline and a cast house
bldDesign('in_steel', {
  area: 'industrial', role: 'big', w: 480, d: 330, h: 140,
  palette: { wall: ['#7b4a2e', '#6e4a3a', '#8a5a44', '#5d4a40', '#7d6a5a'], trim: ['#4a4744', '#3d3b39', '#5a5550'], roof: ['#5a4a40', '#6e5a4a', '#4f4a46'] },
  make: K => {
    const B = STL_BW, hd = 165;
    B.slab(K, -240, -hd, 240, hd, '#5f5b55', 0.4);
    // the mill shed: tall corrugated walls, a low gable roof, and a monitor along the ridge with louvred sides
    const x0 = -240, x1 = 100, z0 = -150, z1 = 30, eh = 120, rh = 136, cx = (x0 + x1) / 2, w = (x1 - x0) / 2, cz = (z0 + z1) / 2, d = (z1 - z0) / 2;
    K.ring(K.rect(w, d, cx, cz), 0, 10, B.CONC2);
    B.walls(K, w - 0.5, d - 0.5, 10, eh, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], cx, cz);
    B.gable(K, 'x', x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, eh, rh, 3, 'wall', 'roof');
    B.walls(K, w - 12, 20, rh - 2, rh + 14, '#3d3b39', [FACADE.ind, 0, FACADE.ind, 0], cx, cz);
    B.gable(K, 'x', x0 + 12, x1 - 12, cz - 20, cz + 20, rh + 14, rh + 20, 3, 'trim', 'roof:0.9');
    K.panels('front', -220, 80, 10, 88, 16, 20, z1 + 0.6, '#9fb4bc', 3);
    for (const x of [-200, -110, -20, 60]) { K.panel('front', x, 0, 32, 46, z1, B.DARK); }
    // the cast house at the furnace's foot
    B.gable(K, 'z', -60, 20, 120, 220, 40, 56, 2, 'wall', 'roof');
    B.walls(K, 50, 40, 0, 40, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], 170, -20);
    // the blast furnace: hearth, the bosh widening, the stack tapering up, the top with its uptakes
    const fx = 170, fz = -20;
    K.cyl(fx, 40, fz, 26, 22, '#3d3b39', 16, 0, false);
    K.loft(K.ngon(26, 16, fx, fz), 62, K.ngon(32, 16, fx, fz), 84, '#4a4744');
    K.loft(K.ngon(32, 16, fx, fz), 84, K.ngon(21, 16, fx, fz), 200, '#5a4a40');
    for (let y = 100; y < 200; y += 24) K.cyl(fx, y, fz, 32 - (y - 84) * 11 / 116 + 1, 2, '#3d3b39', 16, 0, false);
    K.loft(K.ngon(21, 16, fx, fz), 200, K.ngon(12, 16, fx, fz), 214, '#4a4744', 0, '#2b2d30');
    for (const a of [0.4, 2.0, 3.6, 5.2]) K.strut([fx + Math.cos(a) * 12, 212, fz + Math.sin(a) * 12], [fx + Math.cos(a) * 6, 250, fz + Math.sin(a) * 6], 3, '#4a4744');
    K.cyl(fx, 248, fz, 9, 10, '#4a4744', 10);
    // the downcomer to the dust catcher at the front
    K.strut([fx + 6, 250, fz + 4], [210, 120, 80], 4.5, '#5a4a40');
    K.cyl(210, 60, 80, 16, 60, '#4a4744', 12); K.cone(210, 120, 80, 16, 8, '#3d3b39', 12); B.hop(K, 210, 80, 16, 60, 18, '#4a4744', 12);
    for (const [a, b] of [[-11, -11], [11, -11], [11, 11], [-11, 11]]) K.box(210 + a - 1.5, 0, 80 + b - 1.5, 210 + a + 1.5, 44, 80 + b + 1.5, '#3d3b39', 0, 'b');
    // the hot-blast stoves: three tall cylinders with domed tops, and the hot-blast main to the furnace
    for (const x of [120, 162, 204]) { K.cyl(x, 0, -118, 18, 166, '#5d5550', 16, 0, false); K.dome(x, 166, -118, 18, 14, '#4a4744', 16, 18, 4); }
    K.box(110, 70, -100, 214, 78, -92, '#3d3b39'); K.strut([170, 74, -94], [170, 74, -52], 4, '#3d3b39');
    // the skip incline: a steel truss up to the furnace top from the stock house
    K.strut([fx - 4, 210, fz + 2], [20, 12, 120], 5, '#4a4744');
    K.strut([fx - 4, 202, fz + 2], [20, 4, 120], 1.2, '#3d3b39');
    B.blk(K, -10, 100, 50, 150, 0, 26, 'wall', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    for (const t of [0.35, 0.65]) { const x = fx - 4 + (20 - fx + 4) * t, y = 210 + (12 - 210) * t, z = fz + 2 + (120 - fz - 2) * t; K.box(x - 2, 0, z - 2, x + 2, y - 5, z + 2, '#3d3b39', 0, 'b'); }
    // a thin flare stack at the back corner
    K.cyl(228, 0, -152, 6, 250, '#6e5a4a', 10); K.cyl(228, 250, -152, 7, 4, '#3d3b39', 10);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 170, 90, 0, 120, 'wall', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind], -70, -60);
    K.loft(K.rect(173, 93, -70, -60), 120, [[-243, -60], [103, -60], [103, -60], [-243, -60]], 140, 'roof');
    K.loft(K.ngon(30, 6, 170, -20), 0, K.ngon(20, 6, 170, -20), 214, '#4a4744', 0, '#2b2d30');
    K.box(102, 0, -136, 222, 176, -100, '#5d5550', 0, 'b');
  }
});

// ============================== THE COMMERCIAL STRIPS ==============================
// sign colours for the shops (no real brands: just colour and blocky "lettering")
STL_BW.SIGN = ['#b8312a', '#1f4f8f', '#2f7a3a', '#d8902a', '#6a2f7a', '#c8452a', '#1f7a7a', '#8a2a4a'];
STL_BW.INK = ['#f4f0e6', '#f8e070', '#f4f0e6', '#ffffff', '#f8d0a0', '#f4f0e6', '#f8e070', '#f4f0e6'];
STL_BW.CARS = ['#b8312a', '#e9e7e1', '#2f3234', '#8d9295', '#1f4f8f', '#c9cdd0', '#4a6a4a', '#6a2f2a', '#d8c8a0'];

// --- st_stripmall: a 1970s strip mall: a row of seven shops behind a covered walk, a shingled mansard fascia
// carrying each shop's sign, brick piers along the walk, glass storefronts, units on the roof
bldDesign('st_stripmall', {
  area: 'strip', w: 360, d: 130, h: 56, weight: 3,
  make: K => {
    const B = STL_BW, hw = 180, zb = -65, zf = 40, h = 46, n = 7, sw = 2 * hw / n;
    B.slab(K, -hw, zf, hw, 65, B.CONC, 1.2);
    B.walls(K, hw, (zf - zb) / 2, 0, 50, 'wall', [0, 0, 0, 0], 0, (zf + zb) / 2);
    B.par(K, hw, (zf - zb) / 2, h, 50, 'wall:0.9', 'wall:1.1', 0, (zf + zb) / 2);
    // the shops: a glass storefront and door each, with a pier of brick between them
    for (let k = 0; k < n; k++) {
      const u = -hw + sw * (k + 0.5), c = B.SIGN[k % 8];
      K.panel('front', u, 0, sw - 8, 32, zf, B.ALU);
      K.panel('front', u - 6, 3, sw - 26, 28, zf + 0.6, B.GL, 3);
      for (let m = 1; m < 3; m++) K.panel('front', u - 6 - (sw - 26) / 2 + m * (sw - 26) / 3, 3, 1, 28, zf + 1.2, B.ALU);
      B.gdoor(K, 'front', u + sw / 2 - 12, 0, 9, 22, zf + 0.6);
      K.panel('front', u - 6, 22, sw - 26, 1, zf + 1.2, B.ALU);
      // the sign on the mansard
      B.wsign(K, 'front', u, 40, sw - 14, 11, 63, c, B.INK[k % 8]);
    }
    for (let k = 0; k <= n; k++) { const u = -hw + sw * k; B.fb(K, 'front', u - 3, u + 3, 0, 33, zf, 0.8, 'wall:0.86'); K.box(u - 3.5, 0, 57, u + 3.5, 34, 63, 'wall:0.92', 0, 'b'); }
    // the covered walk: a shingled mansard on the front with a trim band at its foot
    B.ext(K, 'x', [[zf, 34], [64, 34], [64, 38], [52, 56], [zf, 56]], -hw - 1, hw + 1, 'roof', 'roof:0.85');
    K.box(-hw - 1.5, 33.5, 63.4, hw + 1.5, 38.6, 65, 'trim');
    K.box(-hw, 33, zf, hw, 34, 63, '#e8e4da', 2);
    // the back: service doors, a dumpster
    for (let k = 0; k < n; k++) B.door(K, 'back', -(-hw + sw * (k + 0.3)), 0, 9, 20, zb, '#8d9295');
    K.box(60, 0, zb - 12, 80, 12, zb - 2, '#2f5d3a', 0, 'b');
    for (const [x, z] of [[-130, -30], [-50, 0], [20, -40], [100, -10], [150, -40]]) B.rtu(K, x, h, z);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -180, -65, 180, 40, 0, 50, 'wall', 'roof', [FACADE.office, 0, 0, 0]);
    B.ext(K, 'x', [[40, 34], [64, 34], [64, 38], [52, 56], [40, 56]], -181, 181, 'roof', 'roof:0.85');
  }
});

// --- st_gas: a gas station: the canopy over four pumps on two islands, the convenience store behind with its
// glass front, a price sign on a pole at the corner, an air machine, cars at the pumps
bldDesign('st_gas', {
  area: 'strip', w: 230, d: 210, h: 44, weight: 1.6,
  palette: { wall: ['#d9c8ad', '#c9a98e', '#e0d2b8', '#b4b0a8', '#9c4a35'], trim: ['#b8312a', '#1f4f8f', '#2f7a3a', '#d8902a', '#1f7a7a'], roof: ['#6f7275', '#7d7a74'] },
  make: K => {
    const B = STL_BW;
    B.slab(K, -115, -105, 115, 105, B.CONC, 0.6);
    // the store
    const x0 = -110, x1 = 30, z0 = -100, z1 = -30;
    B.walls(K, 70, 35, 0, 38, 'wall', [0, 0, 0, 0], -40, -65);
    B.par(K, 70, 35, 32, 38, 'wall:0.9', 'trim', -40, -65);
    K.panel('front', -40, 0, 128, 26, z1, B.ALU); K.panel('front', -40, 2, 124, 22, z1 + 0.6, B.GL, 3);
    for (let k = 1; k < 8; k++) K.panel('front', x0 + 6 + k * 128 / 8, 2, 1, 22, z1 + 1.2, B.ALU);
    B.gdoor(K, 'front', -40, 0, 14, 22, z1 + 1.2);
    K.box(x0, 27, z1, x1, 33, z1 + 3, 'trim');
    B.wsign(K, 'front', -40, 32, 60, 6, z1, '#f4f0e6', 'trim');
    K.box(-90, 0, z1, -70, 12, z1 + 8, '#e9e7e1', 0, 'b'); K.box(-12, 0, z1 + 2, 2, 14, z1 + 10, '#8d9295', 0, 'b');
    B.rtu(K, -60, 32, -70); B.door(K, 'back', 80, 0, 9, 20, z0, '#8d9295');
    // the canopy: a deep fascia in the company colour, lights in its underside, on four columns
    K.box(-90, 39, -2, 100, 46, 96, 'trim');
    K.box(-89, 46, -1, 99, 47, 95, 'roof', 0, 'b');
    K.box(-88, 38.4, 0, 98, 39, 94, '#ece8dc', 2);
    K.panel('front', 5, 42, 150, 2, 96, '#f4f0e6', 16); K.panel('back', -5, 42, 150, 2, -2, '#f4f0e6', 16);
    for (const ix of [-40, 50]) {
      K.box(ix - 6, 0, 12, ix + 6, 3, 84, B.CONC2, 0, 'b');
      for (const z of [22, 74]) K.box(ix - 2.5, 3, z - 2.5, ix + 2.5, 38.4, z + 2.5, '#d8d6cc', 0, 'b');
      for (const z of [38, 58]) { K.box(ix - 4, 3, z - 6, ix + 4, 24, z + 6, '#e9e7e1', 0, 'b'); K.box(ix - 4.6, 14, z - 4, ix + 4.6, 20, z + 4, 'trim', 0, 'b'); K.box(ix - 4.4, 8, z - 3, ix + 4.4, 12, z + 3, '#1e2a36', 3, 'b'); }
    }
    B.car(K, -20, 40, false, B.CARS[0]); B.car(K, 72, 56, false, B.CARS[4]);
    // the price sign at the front corner: three rows of glowing numbers
    B.sign(K, 100, 98, 34, 28, 30, 5, 'trim', '#f4f0e6', 'trim');
    for (let r = 0; r < 3; r++) { K.panel('front', 104, 22 + r * 6, 10, 4, 100.6, '#e83a2a', 16); K.panel('back', -104, 22 + r * 6, 10, 4, 95.4, '#e83a2a', 16); }
    // the air and vacuum machine
    K.box(84, 0, -60, 92, 16, -52, '#d8902a', 0, 'b');
    B.lamp(K, -110, 100, 44, 6);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -110, -100, 30, -30, 0, 38, 'wall', 'roof', [FACADE.office, 0, 0, 0]);
    K.box(-90, 39, -2, 100, 47, 96, 'trim');
    for (const x of [-40, 50]) K.box(x - 3, 0, 20, x + 3, 39, 76, '#d8d6cc', 0, 'b');
    K.box(97, 0, 96, 103, 64, 100, 'trim', 0, 'b');
  }
});

// --- st_burger: a 1970s fast-food restaurant: brick walls with big windows, a tall shingled mansard roof, a glass
// vestibule, a drive-thru lane round the right side with its window and menu board, a tall pole sign
bldDesign('st_burger', {
  area: 'strip', w: 170, d: 150, h: 54, weight: 1.1,
  palette: { wall: ['#9c4a35', '#a65a3e', '#8a5a44', '#c08a6a', '#b06b4c'], trim: ['#e8e0cc', '#d8902a', '#b8312a', '#3a3a38'], roof: ['#8a3a2e', '#6e4a36', '#5a4a40', '#b8452a'] },
  make: K => {
    const B = STL_BW, cx = -20, cz = -5, w = 50, d = 40, h = 32;
    B.slab(K, -85, -75, 85, 75, B.CONC, 0.6);
    K.ring(K.rect(w + 0.5, d + 0.5, cx, cz), 0, 6, '#8a7a66');
    B.walls(K, w, d, 6, h, 'wall', [0, 0, 0, 0], cx, cz);
    // big windows on the front and the left, in dark frames
    for (let k = 0; k < 4; k++) { const u = cx - 40 + k * 22; if (k === 2) continue; B.win(K, 'front', u, 9, 18, 19, cz + d, B.DARK, 2, 1); }
    for (let k = 0; k < 3; k++) B.win(K, 'left', cz - 24 + k * 24, 9, 18, 19, cx - w, B.DARK, 2, 1);
    // the mansard roof: steep shingles up to a flat top
    K.loft(K.rect(w + 4, d + 4, cx, cz), h, K.rect(w - 10, d - 10, cx, cz), h + 22, 'roof', 0, 'roof:0.7');
    K.cap(K.rect(w + 4, d + 4, cx, cz), h, 'roof:0.6', false);
    K.box(cx - w - 4.5, h - 1.5, cz - d - 4.5, cx + w + 4.5, h + 0.5, cz + d + 4.5, 'trim', 0, '');
    // the glass vestibule
    K.box(cx + 4, 0, cz + d, cx + 32, 28, cz + d + 12, B.GL, 3, 'b'); K.box(cx + 3, 28, cz + d, cx + 33, 31, cz + d + 13, 'trim', 0, 'b');
    B.gdoor(K, 'front', cx + 18, 0, 12, 22, cz + d + 12);
    // the drive-thru: a window in the right wall under a little roof, the lane's outer kerb, the menu board
    K.panel('right', -(cz - 10), 10, 16, 14, cx + w, B.GL, 3); B.fb(K, 'right', -(cz - 10) - 12, -(cz - 10) + 12, 26, 28, cx + w, 10, 'trim');
    K.box(72, 0, -70, 76, 3, 60, B.CONC2, 0, 'b');
    K.box(73, 0, -40, 77, 20, -38, '#3a3a38', 0, 'b'); K.box(70, 10, -62, 79, 32, -44, '#3a3a38'); K.panel('left', -53, 12, 16, 18, 70, '#e8d8a8', 16);
    // the pole sign at the front corner
    B.sign(K, -66, 66, 64, 34, 26, 6, 'trim', '#f8e070', 'trim');
    B.rtu(K, cx, h + 22, cz, 0.9);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 50, 40, 0, 32, 'wall', [FACADE.office, 0, 0, FACADE.office], -20, -5);
    K.loft(K.rect(54, 44, -20, -5), 32, K.rect(40, 30, -20, -5), 54, 'roof', 0, 'roof:0.7');
    K.box(-68, 64, 63, -64, 90, 69, 'trim', 0, 'b');
  }
});

// --- st_chicken: a newer fast-food restaurant: a stucco box with a stone wainscot, parapets at different
// heights, a tall coloured entrance tower with the sign, steel canopies over the windows, a drive-thru on the
// left, a patio with umbrellas
bldDesign('st_chicken', {
  area: 'strip', w: 160, d: 130, h: 40, weight: 0.9,
  palette: { wall: ['#d9c8ad', '#e0d2b8', '#c9a98e', '#e8e4da', '#d6b9a0'], trim: ['#b8312a', '#e0661c', '#1f4f8f', '#2f7a3a', '#c8452a', '#8a2a4a'], roof: ['#6f7275', '#5f6266'] },
  make: K => {
    const B = STL_BW, x0 = -66, x1 = 54, z0 = -50, z1 = 40, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2;
    B.slab(K, -80, -65, 80, 65, B.CONC, 0.6);
    B.walls(K, w, d, 0, 36, 'wall', [0, 0, 0, 0], cx, cz);
    K.ring(K.rect(w + 0.6, d + 0.6, cx, cz), 0, 9, '#9a8f80');
    B.par(K, w, d, 30, 36, 'wall:0.9', 'wall:1.1', cx, cz);
    // windows with steel canopies over them
    for (const u of [-48, -30, 26, 42]) { B.win(K, 'front', u, 10, 14, 17, z1, B.DARK, 1, 1); }
    B.fb(K, 'front', -56, -22, 29, 30.5, z1, 7, B.DARK); B.fb(K, 'front', 18, 50, 29, 30.5, z1, 7, B.DARK);
    for (const z of [-30, -6, 18]) B.win(K, 'right', -z, 10, 14, 17, x1, B.DARK, 1, 1);
    // the entrance tower in the company colour, with the sign
    K.box(-14, 0, z1 - 4, 14, 56, z1 + 5, 'trim'); K.box(-15, 56, z1 - 5, 15, 58, z1 + 6, 'wall:1.1');
    B.gdoor(K, 'front', 0, 0, 14, 22, z1 + 5); K.panel('front', 0, 24, 14, 8, z1 + 5, B.GL, 3);
    B.wsign(K, 'front', 0, 38, 22, 12, z1 + 5, '#f4f0e6', 'trim', 3);
    // the drive-thru on the left
    K.panel('left', -10, 10, 14, 14, x0, B.GL, 3); B.fb(K, 'left', -20, 0, 26, 27.5, x0, 10, B.DARK);
    K.box(-80, 0, -60, -77, 3, 50, B.CONC2, 0, 'b'); K.box(-79, 8, -45, -74, 28, -30, '#2f3234'); K.panel('right', 37.5, 10, 12, 16, -74, '#e8d8a8', 16);
    // the patio: a low rail and three umbrellas over tables
    K.box(56, 0, 44, 78, 8, 46, B.DARK, 0, 'b'); K.box(76, 0, 2, 78, 8, 46, B.DARK, 0, 'b');
    for (const [x, z] of [[64, 14], [64, 34], [62, 52]]) { K.cyl(x, 0, z, 0.8, 20, '#d8d6cc', 6); K.pyramid(K.ngon(10, 6, x, z), 18, 5, 'trim'); K.cyl(x, 0, z, 5, 9, '#8d9295', 6); }
    B.rtu(K, -30, 30, -20); B.rtu(K, 20, 30, -25, 0.8);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -66, -50, 54, 40, 0, 36, 'wall', 'roof', [FACADE.office, FACADE.office, 0, 0]);
    K.box(-14, 0, 36, 14, 58, 45, 'trim', 0, 'b');
  }
});

// --- st_bigbox: a big-box store: blank block walls 30 feet tall with pilasters and a split-face wainscot, a tall
// entrance portal with the sign, a second entrance, a fenced garden centre at the left end, a truck dock behind
bldDesign('st_bigbox', {
  area: 'strip', w: 380, d: 220, h: 86, weight: 1.4,
  make: K => {
    const B = STL_BW, x0 = -130, x1 = 190, z0 = -110, z1 = 92, h = 80, ph = 86, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2;
    B.slab(K, -190, z1, 190, 110, B.CONC, 1);
    B.walls(K, w, d, 0, ph, 'wall', [0, 0, 0, 0], cx, cz);
    K.ring(K.rect(w + 0.6, d + 0.6, cx, cz), 0, 14, 'wall:0.82');
    B.par(K, w, d, h, ph, 'wall:0.9', 'wall:1.08', cx, cz);
    for (let x = x0 + 20; x < x1; x += 40) B.fb(K, 'front', x - 4, x + 4, 14, ph - 4, z1, 1.5, 'wall:0.94');
    B.fb(K, 'front', x0, x1, ph - 8, ph - 4, z1, 2.5, 'trim');
    // the main entrance portal: a tall box in the trim colour, a dark recess with the glass vestibule in it
    K.box(-10, 0, z1, 90, 112, z1 + 12, 'trim');
    K.box(-11, 112, z1 - 1, 91, 115, z1 + 13, 'wall:1.1', 0, 'b');
    K.panel('front', 40, 0, 70, 64, z1 + 12, '#2a2c2e');
    K.panel('front', 40, 0, 56, 30, z1 + 12.6, B.GL, 3); B.gdoor(K, 'front', 26, 0, 14, 22, z1 + 13.2); B.gdoor(K, 'front', 54, 0, 14, 22, z1 + 13.2);
    B.wsign(K, 'front', 40, 76, 76, 22, z1 + 12, '#f4f0e6', 'trim', 6);
    // the second entrance (the pharmacy, or garden)
    K.box(140, 0, z1, 180, 70, z1 + 8, 'trim:1.2'); K.panel('front', 160, 0, 26, 26, z1 + 8, B.GL, 3); B.gdoor(K, 'front', 160, 0, 12, 22, z1 + 8.6);
    B.wsign(K, 'front', 160, 46, 32, 12, z1 + 8, '#f4f0e6', 'trim', 3);
    // the garden centre: a fence of posts and rails, a green shade canopy, tables of plants
    for (let x = -186; x <= x0; x += 14) { K.box(x - 1, 0, z1 - 2, x + 1, 30, z1, '#3a3d3a', 0, 'b'); }
    for (let z = z1 - 2; z >= -60; z -= 14) K.box(-188, 0, z - 1, -186, 30, z + 1, '#3a3d3a', 0, 'b');
    for (const y of [10, 29]) { K.box(-188, y, z1 - 2, x0, y + 1.5, z1, '#3a3d3a'); K.box(-188, y, -60, -186, y + 1.5, z1, '#3a3d3a'); }
    K.box(-186, 34, -60, x0, 36, 40, '#3f6a44');
    for (const z of [-40, -10, 20]) K.box(-176, 0, z - 6, -140, 9, z + 6, '#4f7a3a', 0, 'b');
    // cart corrals and the truck dock at the back right
    for (const x of [-60, 130]) { K.box(x - 12, 0, z1 + 4, x + 12, 9, z1 + 5, '#c8ccce'); K.box(x - 12, 0, z1 + 14, x + 12, 9, z1 + 15, '#c8ccce'); }
    for (const u of [-150, -110]) B.dock(K, 'back', u, 22, 22, z0, '#c9ccc8', 12);
    for (const [x, z] of [[-90, -60], [-20, 0], [60, -40], [130, 20], [150, -70], [-60, 40]]) B.rtu(K, x, h, z, 1.3);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -130, -110, 190, 92, 0, 86, 'wall', 'roof');
    K.box(-10, 0, 92, 90, 115, 104, 'trim', 0, 'b');
    K.box(-188, 0, -60, -130, 36, 92, '#3f6a44', 0, 'b');
  }
});

// --- st_bank: a suburban bank branch: brick under a hip roof with a little cupola, a white portico with two
// columns and a pediment, and the drive-up canopy on the right with its lanes and teller pods
bldDesign('st_bank', {
  area: 'strip', w: 180, d: 140, h: 54, weight: 1,
  palette: { wall: ['#9c4a35', '#a65a3e', '#8a5a44', '#b06b4c', '#c9bda6', '#d6c8ae'], trim: ['#f4f0e6', '#e8e0cc', '#d8d0bc'], roof: ['#4a4a4f', '#3f4044', '#5a5550', '#3d4a3f'] },
  make: K => {
    const B = STL_BW, cx = -30, cz = -5, w = 60, d = 50, h = 30;
    B.slab(K, -90, -70, 90, 70, B.CONC, 0.6);
    K.ring(K.rect(w + 0.6, d + 0.6, cx, cz), 0, 4, 'trim:0.9');
    B.walls(K, w, d, 4, h, 'wall', [0, 0, 0, 0], cx, cz);
    K.box(cx - w - 1, h - 3, cz - d - 1, cx + w + 1, h, cz + d + 1, 'trim', 0, 'b');
    B.hip(K, w, d, cx, cz, h, 20, 4, 'roof');
    // the cupola on the ridge
    K.box(cx - 6, h + 14, cz - 6, cx + 6, h + 28, cz + 6, 'trim', 0, 'b'); K.panels('front', cx - 3, cx + 3, 2, h + 18, 3, 7, cz + 6, B.GL, 3);
    K.pyramid(K.rect(8, 8, cx, cz), h + 28, 9, 'roof');
    // tall windows with white frames and keystones
    for (const u of [cx - 44, cx - 28, cx + 28, cx + 44]) { B.win(K, 'front', u, 6, 10, 18, cz + d, 'trim', 2, 2, 'trim'); B.fb(K, 'front', u - 2, u + 2, 24.5, 27, cz + d, 1.2, 'trim'); }
    for (const z of [-30, -5, 20]) B.win(K, 'left', cz + z, 6, 10, 18, cx - w, 'trim', 2, 2, 'trim');
    // the portico: two columns, a pediment, steps and the door
    const pz = cz + d + 12;
    K.box(cx - 18, 0, cz + d, cx + 18, 4, pz + 2, 'trim:0.9', 0, 'b');
    K.colonnade(cx - 13, cx + 13, pz - 2, 2, 2.4, 4, h, 'trim');
    K.box(cx - 17, h - 3, cz + d, cx + 17, h, pz + 1, 'trim', 0, '');
    K.pediment(cx, pz + 1, 17, h, 9, 13, 'trim');
    K.panel('front', cx, 4, 12, 20, cz + d, '#2a3a46', 3); K.panel('front', cx, 24.5, 12, 3, cz + d, 'trim');
    // the drive-up canopy: a flat roof from the right wall over three lanes, two islands with teller pods
    const x0 = cx + w, x1 = 88, z0 = -45, z1 = 25;
    K.box(x0, 32, z0, x1, 40, z1, 'trim'); K.box(x0, 31.5, z0 + 1, x1 - 1, 32, z1 - 1, '#ece8dc', 2);
    K.box(x0, 40, z0, x1, 41, z1, 'roof', 0, 'b');
    for (const ix of [50, 70]) {
      K.box(ix - 3, 0, z0 + 6, ix + 3, 4, z1 - 6, B.CONC2, 0, 'b');
      K.box(ix - 2, 4, z0 + 8, ix + 2, 31.5, z0 + 12, 'trim:0.9', 0, 'b'); K.box(ix - 2, 4, z1 - 12, ix + 2, 31.5, z1 - 8, 'trim:0.9', 0, 'b');
      K.box(ix - 2.6, 4, -14, ix + 2.6, 16, -4, '#8d9295', 0, 'b'); K.box(ix - 2.7, 11, -12, ix + 2.7, 15, -6, B.GL, 3, 'b');
    }
    K.panel('right', 10, 10, 14, 14, x0, B.GL, 3);
    B.wsign(K, 'front', (x0 + x1) / 2, 33, x1 - x0 - 8, 6, z1, '#1f4f8f', '#f4f0e6', 4);
    // a low monument sign by the drive
    K.box(56, 0, 52, 86, 6, 60, 'wall', 0, 'b'); K.box(58, 6, 54, 84, 20, 58, '#1f4f8f'); K.panel('front', 71, 9, 22, 8, 58, '#f4f0e6', 16);
    B.rtu(K, cx + 28, h + 2, cz - 36, 0.8);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 60, 50, 0, 30, 'wall', [FACADE.house, 0, 0, FACADE.house], -30, -5);
    B.hip(K, 60, 50, -30, -5, 30, 20, 4, 'roof');
    K.box(30, 32, -45, 88, 41, 25, 'trim', 0, '');
  }
});

// --- st_dealer: a car dealership: a tall glass showroom with a coloured entrance portal and a deep fascia, the
// service building behind with its bay doors, rows of cars for sale out front, flags and a pole sign
bldDesign('st_dealer', {
  area: 'strip', w: 360, d: 220, h: 48, weight: 1.2,
  make: K => {
    const B = STL_BW;
    B.slab(K, -180, -110, 180, 110, B.CONC, 0.6);
    // the service building
    B.walls(K, 180, 45, 0, 40, 'wall', [0, FACADE.office, FACADE.ind, FACADE.office], 0, -65);
    B.par(K, 180, 45, 35, 40, 'wall:0.9', 'wall:1.1', 0, -65);
    for (let k = 0; k < 5; k++) B.roll(K, 'front', 66 + k * 24, 0, 18, 22, -20, '#c8ccce', 5);
    // the showroom: glass walls, a deep fascia overhanging all round
    const x0 = -172, x1 = 48, z0 = -20, z1 = 70, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2;
    B.walls(K, w, d, 0, 36, '#4a6070', [FACADE.curtain, FACADE.curtain, 0, FACADE.curtain], cx, cz);
    K.ring(K.rect(w + 4, d + 4, cx, cz), 36, 46, 'wall:1.08');
    K.cap(K.rect(w + 4, d + 4, cx, cz), 36, 'wall:0.8', false); K.cap(K.rect(w + 4, d + 4, cx, cz), 46, 'roof');
    // the entrance portal: a tall arch-topped frame in the brand colour
    K.box(-90, 0, z1, -86, 62, z1 + 10, 'trim'); K.box(-54, 0, z1, -50, 62, z1 + 10, 'trim'); K.box(-90, 58, z1, -50, 66, z1 + 10, 'trim');
    B.gdoor(K, 'front', -70, 0, 16, 24, z1 + 0.6);
    B.wsign(K, 'front', -130, 37.5, 50, 7, z1 + 4, 'trim', '#f4f0e6', 5);
    // cars for sale: a row along the front, more on the lot by the service doors
    [-162, -138, -114, -26, -2, 22, 46].forEach((x, k) => B.car(K, x, 92, false, B.CARS[k % 9]));
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) B.car(K, 78 + k * 26, 12 + r * 52, false, B.CARS[(k * 3 + r * 5 + 2) % 9]);
    // flags on poles and the pole sign
    for (const x of [-176, -150, -124]) K.flag(x, 106, 0, 66, [40, 60, 120]);
    B.sign(K, 160, 104, 60, 40, 24, 6, 'trim', '#f4f0e6', '#2f3234');
    B.rtu(K, 120, 35, -70, 1.2); B.rtu(K, -60, 46, 20, 1.1);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -180, -110, 180, -20, 0, 40, 'wall', 'roof');
    B.blk(K, -176, -24, 52, 74, 0, 46, '#4a6070', 'roof', [FACADE.curtain, FACADE.curtain, 0, FACADE.curtain]);
    K.box(-170, 0, 83, 170, 15, 101, '#9a9a96', 0, 'b');
  }
});

// --- st_medical: a three-storey medical office building: brick with bands of windows, a glass stair tower at the
// corner, a drop-off canopy at the entrance, a monument sign, a penthouse on the roof
bldDesign('st_medical', {
  area: 'strip', w: 290, d: 180, h: 98, weight: 1,
  palette: { wall: ['#9c4a35', '#a65a3e', '#b8a48a', '#c9bda6', '#8a5a44', '#d6cfc2'], trim: ['#e8e4da', '#c9c2b0', '#4a5560'], roof: ['#5a5c60', '#6f7275'] },
  make: K => {
    const B = STL_BW, hw = 140, z0 = -85, z1 = 62, h = 92, ph = 98, cz = (z0 + z1) / 2, hd = (z1 - z0) / 2;
    B.slab(K, -145, z1, 145, 90, B.CONC, 0.8);
    K.ring(K.rect(hw + 0.6, hd + 0.6, 0, cz), 0, 6, 'trim:0.8');
    B.walls(K, hw, hd, 6, ph, 'wall', [0, 0, FACADE.ribbon, 0], 0, cz);
    B.par(K, hw, hd, h, ph, 'wall:0.9', 'trim', 0, cz);
    // the window bands: a long strip of glass on each floor, mullions, a light sill band under it
    for (let s = 0; s < 3; s++) {
      const y = 12 + s * 28;
      for (const [f, pos, L] of [['front', z1, hw], ['left', -hw, hd], ['right', hw, hd]]) {
        const c = f === 'front' ? 0 : (f === 'left' ? cz : -cz);
        K.panel(f, c, y, 2 * L - 30, 15, pos, B.GL, 3);
        for (let m = -L + 15 + 12; m < L - 15; m += 12) K.panel(f, c + m, y, 1, 15, pos + B.so(f) * 0.6, B.ALU);
        B.fb(K, f, c - L + 13, c + L - 13, y - 3, y - 0.5, pos, 1.5, 'trim');
      }
    }
    // the glass stair tower at the left front corner
    K.box(-hw - 4, 0, z1 - 30, -hw + 28, ph + 14, z1 + 6, '#3d5566', 3);
    for (let y = 26; y < ph + 10; y += 28) K.box(-hw - 4.6, y, z1 - 30.6, -hw + 28.6, y + 1.5, z1 + 6.6, B.ALU, 0, 'b');
    K.box(-hw - 5, ph + 14, z1 - 31, -hw + 29, ph + 17, z1 + 7, 'trim', 0, 'b');
    // the entrance and drop-off canopy on two columns
    K.panel('front', 20, 0, 40, 26, z1, B.ALU); K.panel('front', 20, 1, 36, 24, z1 + 0.6, B.GL, 3); B.gdoor(K, 'front', 20, 0, 14, 22, z1 + 1.2);
    K.box(-10, 28, z1, 50, 33, 86, 'trim'); K.box(-9, 27.5, z1 + 1, 49, 28, 85, '#ece8dc', 2);
    for (const x of [-6, 46]) K.box(x - 2.5, 0, 80, x + 2.5, 28, 85, 'trim', 0, 'b');
    B.wsign(K, 'front', 20, 34, 52, 8, 86, 'wall:0.7', '#f4f0e6', 5);
    // the monument sign at the right front
    K.box(96, 0, 76, 140, 6, 86, 'wall', 0, 'b'); K.box(99, 6, 78, 137, 24, 84, 'trim'); K.panel('front', 118, 10, 32, 10, 84, '#1f4f8f', 16);
    // the penthouse and units on the roof
    B.blk(K, 20, -50, 80, -10, h, h + 18, 'wall:0.95', 'roof', [FACADE.ind, FACADE.ind, FACADE.ind, FACADE.ind]);
    B.rtu(K, -60, h, -40, 1.3); B.rtu(K, -10, h, 20, 1.3); B.rtu(K, 110, h, -20, 1.3);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -140, -85, 140, 62, 0, 98, 'wall', 'roof', [FACADE.ribbon, FACADE.ribbon, FACADE.ribbon, FACADE.ribbon]);
    K.box(-144, 0, 32, -112, 112, 68, '#3d5566', 3, 'b');
    K.box(-10, 28, 62, 50, 33, 86, 'trim');
  }
});

// --- st_grocery: a supermarket: a long block box with a tall gabled entrance pavilion of glass, a covered walk
// along the front on columns, cart corrals, the ice chest, a truck at the back dock
bldDesign('st_grocery', {
  area: 'strip', w: 370, d: 220, h: 62, weight: 1.3,
  make: K => {
    const B = STL_BW, hw = 185, z0 = -110, z1 = 84, h = 56, ph = 62, cz = (z0 + z1) / 2, hd = (z1 - z0) / 2;
    B.slab(K, -hw, z1, hw, 110, B.CONC, 1);
    B.walls(K, hw, hd, 0, ph, 'wall', [0, 0, 0, 0], 0, cz);
    K.ring(K.rect(hw + 0.6, hd + 0.6, 0, cz), 0, 12, 'wall:0.82');
    B.par(K, hw, hd, h, ph, 'wall:0.9', 'wall:1.08', 0, cz);
    for (let x = -hw + 25; x < hw; x += 50) B.fb(K, 'front', x - 4, x + 4, 12, ph, z1, 1.2, 'wall:0.94');
    // the covered walk: a flat canopy on columns, lights under it
    K.box(-hw, 30, z1, hw, 35, z1 + 20, 'trim'); K.box(-hw + 1, 29.5, z1 + 1, hw - 1, 30, z1 + 19, '#ece8dc', 2);
    for (let x = -hw + 10; x <= hw - 10; x += 45) if (Math.abs(x) > 50) K.box(x - 2.5, 1, z1 + 15, x + 2.5, 30, z1 + 20, 'wall:0.94', 0, 'b');
    // the entrance pavilion: a tall gable facing the street, glass below, the sign in the gable
    B.walls(K, 46, 16, 0, 70, 'wall:1.05', [0, 0, 0, 0], 0, z1 + 6);
    B.gable(K, 'z', z1 - 10, z1 + 22, -46, 46, 70, 96, 3, 'wall:1.05', 'roof');
    K.panel('front', 0, 0, 80, 52, z1 + 22, B.ALU); K.panel('front', 0, 1, 76, 50, z1 + 22.6, B.GL, 3);
    for (let k = 1; k < 6; k++) K.panel('front', -38 + k * 76 / 6, 1, 1, 50, z1 + 23.2, B.ALU); K.panel('front', 0, 26, 76, 1, z1 + 23.2, B.ALU);
    B.gdoor(K, 'front', -14, 0, 16, 24, z1 + 23.2); B.gdoor(K, 'front', 14, 0, 16, 24, z1 + 23.2);
    B.wsign(K, 'front', 0, 72, 54, 14, z1 + 22, 'trim', '#f4f0e6', 6);
    // windows under the walk, cart corrals, the ice chest and the propane cage
    for (const sx of [-1, 1]) K.panel('front', sx * 110, 2, 110, 22, z1, B.GL, 3);
    for (const x of [-120, 120]) { K.box(x - 14, 0, z1 + 24, x + 14, 9, z1 + 25, '#c8ccce'); K.box(x - 14, 0, z1 + 34, x + 14, 9, z1 + 35, '#c8ccce'); }
    K.box(-170, 1, z1 + 2, -150, 14, z1 + 10, '#e9e7e1', 0, 'b'); K.box(150, 1, z1 + 2, 166, 18, z1 + 12, '#8d9295', 0, 'b');
    // the back: two dock doors and a trailer
    for (const u of [-150, -110]) B.dock(K, 'back', u, 22, 22, z0, '#c9ccc8', 12);
    for (const [x, z] of [[-120, -50], [-40, 0], [40, -60], [120, -10], [150, -80]]) B.rtu(K, x, h, z, 1.3);
  },
  low: K => {
    const B = STL_BW;
    B.blk(K, -185, -110, 185, 84, 0, 62, 'wall', 'roof');
    K.box(-185, 30, 84, 185, 35, 104, 'trim', 0, '');
    B.blk(K, -46, 74, 46, 106, 0, 70, 'wall:1.05', 'roof');
    K.loft(K.rect(49, 16, 0, 90), 70, [[0, 106], [0, 106], [0, 74], [0, 74]], 96, 'roof');
  }
});

// --- st_motel: a two-storey motel, L-shaped round its parking court: rooms opening onto an outside walkway with
// a railing, stairs at the ends, an air conditioner under every window, the office with a drive-under canopy,
// a fenced pool in the court and a tall sign
bldDesign('st_motel', {
  area: 'strip', w: 340, d: 200, h: 66, weight: 1,
  palette: { wall: ['#e0d2b8', '#d9c8ad', '#e8e4da', '#c9a98e', '#b4c3c9', '#d6b9a0'], trim: ['#1f4f8f', '#a8352b', '#2f7a3a', '#e0661c', '#1f7a7a'], roof: ['#6f7275', '#7a5a44', '#5f6266', '#3d4a5a'] },
  make: K => {
    const B = STL_BW, st = 26, eh = 54;
    B.slab(K, -170, -100, 170, 100, B.PAVE, 0.4);
    // a wing of rooms: a block from a to b along its length, its doors on the face toward the court, a walkway
    // with posts and a railing, the roof reaching over the walkway
    const rooms = (f, pos, u0, u1, n) => {
      const s = B.so(f), rw = (u1 - u0) / n;
      for (let k = 0; k < n; k++) for (let fl = 0; fl < 2; fl++) {
        const u = u0 + rw * (k + 0.5), y = fl * st;
        B.door(K, f, u - rw * 0.25, y + 1, 9, 20, pos, 'trim', '#f4f0e6');
        K.panel(f, u + rw * 0.15, y + 9, 12, 10, pos, '#f4f0e6'); K.panel(f, u + rw * 0.15, y + 9.6, 10.6, 8.8, pos + s * 0.6, B.GL, 3);
        B.fb(K, f, u + rw * 0.15 - 5, u + rw * 0.15 + 5, y + 2, y + 8, pos, 4, '#d8d6cc');
      }
    };
    // the back wing (along x) with its walkway on the front
    B.walls(K, 170, 21, 0, eh, 'wall', [0, 0, FACADE.house, 0], 0, -79);
    K.box(-168, st, -58, 168, st + 2.5, -46, B.CONC, 0, '');
    rooms('front', -58, -160, 168, 11);
    for (let x = -168; x <= 168; x += 42) { K.box(x - 1.2, 0, -48, x + 1.2, eh, -46, '#e8e4da', 0, 'b'); }
    K.box(-168, st + 10, -47.5, 168, st + 11.5, -46.5, '#e8e4da', 0, '');
    for (let x = -161; x < 168; x += 14) K.box(x - 0.4, st + 2.5, -47.2, x + 0.4, st + 10, -46.8, '#e8e4da', 0, 'tb');
    K.box(-168, st + 5.5, -47.3, 168, st + 6.3, -46.7, '#e8e4da', 0, '');
    B.gable(K, 'x', -170, 170, -100, -44, eh, 68, 3, 'wall', 'roof');
    // the side wing (along z) with its walkway on the right
    B.walls(K, 21, 46, 0, eh, 'wall', [0, 0, 0, FACADE.house], -149, 0);
    K.box(-128, st, -44, -116, st + 2.5, 46, B.CONC, 0, '');
    rooms('right', -128, 44, -44, 4);
    for (let z = -44; z <= 46; z += 30) K.box(-118, 0, z - 1.2, -116, eh, z + 1.2, '#e8e4da', 0, 'b');
    K.box(-117.5, st + 10, -44, -116.5, st + 11.5, 46, '#e8e4da', 0, '');
    for (let z = -38; z < 46; z += 14) K.box(-117.2, st + 2.5, z - 0.4, -116.8, st + 10, z + 0.4, '#e8e4da', 0, 'tb');
    K.box(-117.3, st + 5.5, -44, -116.7, st + 6.3, 46, '#e8e4da', 0, '');
    B.gable(K, 'z', -46, 46, -170, -114, eh, 68, 3, 'wall', 'roof');
    // stairs up to the walkways at the ends
    K.strut([150, 1, -40], [150, st + 1, -54], 5, B.CONC); K.strut([-110, 1, 36], [-122, st + 1, 36], 5, B.CONC);
    // the office at the front of the side wing, glass toward the street, a drive-under canopy
    B.blk(K, -168, 46, -110, 92, 0, 30, 'wall', 'roof', [0, 0, 0, 0]);
    K.box(-169, 28, 45, -109, 33, 93, 'trim', 0, 'b');
    K.panel('front', -150, 2, 30, 20, 92, B.GL, 3); B.gdoor(K, 'right', -70, 0, 12, 22, -110);
    K.box(-110, 26, 52, -70, 30, 88, 'trim'); for (const z of [56, 84]) K.box(-74, 0, z - 2, -70, 26, z + 2, '#e8e4da', 0, 'b');
    // the pool in the court, with a deck and a fence
    K.box(-60, 0, 6, 30, 2, 56, '#d8d2c4', 0, 'b'); K.box(-50, 2, 14, 20, 2.4, 48, '#4fa8c8', 0, 'b');
    for (const [a, b] of [[[-62, 58], [32, 58]], [[32, 58], [32, 4]], [[32, 4], [-62, 4]], [[-62, 4], [-62, 58]]]) { K.seg(a[0], a[1], b[0], b[1], 0.4, 13, 14, '#3a3d3a'); K.seg(a[0], a[1], b[0], b[1], 0.3, 2, 3, '#3a3d3a'); }
    for (const [x, z] of [[-62, 4], [32, 4], [-62, 58], [32, 58], [-15, 58], [-15, 4]]) K.box(x - 0.8, 0, z - 0.8, x + 0.8, 14, z + 0.8, '#3a3d3a', 0, 'b');
    // the tall sign by the street, with a "vacancy" panel under it
    B.sign(K, 150, 94, 70, 34, 30, 6, 'trim', '#f4f0e6', 'trim');
    K.box(136, 58, 92, 164, 66, 96, '#2f3234'); K.panel('front', 150, 59.5, 24, 5, 96, '#e83a6a', 16);
    for (const [x, z] of [[0, 90], [100, 10]]) B.car(K, x, z, true, B.CARS[(x / 10) % 9 | 0]);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 170, 21, 0, 54, 'wall', [FACADE.house, 0, 0, 0], 0, -79);
    K.loft(K.rect(173, 31, 0, -72), 54, [[-173, -72], [173, -72], [173, -72], [-173, -72]], 68, 'roof');
    B.walls(K, 21, 45, 0, 54, 'wall', [0, FACADE.house, 0, 0], -149, 1);
    K.loft(K.rect(31, 45, -142, 1), 54, [[-142, 46], [-142, 46], [-142, -44], [-142, -44]], 68, 'roof');
    B.blk(K, -168, 46, -110, 92, 0, 33, 'wall', 'trim');
  }
});

// --- st_diner: a stainless-steel diner: a long body with a band of windows and coloured stripes, a barrel roof
// edged in neon, rounded glass-block corners, the vestibule in the middle, a brick kitchen behind, a tall sign
bldDesign('st_diner', {
  area: 'strip', w: 150, d: 100, h: 34, weight: 0.6,
  palette: { wall: ['#c9cdd0', '#d8dcdf', '#bfc3c2'], trim: ['#b8312a', '#1f4f8f', '#2f7a3a', '#e0661c'], roof: ['#9aa0a2', '#8d9295', '#b8312a'] },
  make: K => {
    const B = STL_BW, x0 = -60, x1 = 60, z0 = -24, z1 = 20, y0 = 6, ye = 26;
    B.slab(K, -75, -50, 75, 50, B.CONC, 0.6);
    K.ring(K.rect(61, 23, 0, -2), 0, y0, '#7a3a2e');
    B.walls(K, 60, 22, y0, ye, 'wall', [0, 0, 0, 0], 0, -2);
    // the stripes and the window band all round the front and the ends
    for (const [f, pos, c, L] of [['front', z1, 0, 60], ['left', x0, -2, 22], ['right', x1, 2, 22]]) {
      K.panel(f, c, 12, 2 * L - 6, 10, pos, B.GL, 3);
      for (let m = -L + 3 + 10; m < L - 3; m += 10) K.panel(f, c + m, 12, 1.2, 10, pos + B.so(f) * 0.6, '#e8eaec');
      B.fb(K, f, c - L, c + L, 8, 10, pos, 0.8, 'trim'); B.fb(K, f, c - L, c + L, 23, 24.5, pos, 0.8, 'trim');
    }
    for (const [x, z] of [[x0, z1], [x1, z1]]) K.cyl(x, y0, z, 4, ye - y0, '#c8d8e0', 8);
    // the barrel roof, a neon strip along its edge
    const prof = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; prof.push([-2 + Math.cos(a) * 24, ye + Math.sin(a) * 9]); }
    B.ext(K, 'x', prof, x0 - 2, x1 + 2, 'roof', 'wall:0.9');
    K.box(x0 - 2, ye - 1, z1 + 1.6, x1 + 2, ye + 0.6, z1 + 2.6, 'trim', 16);
    // the vestibule in the middle of the front
    K.box(-12, 0, z1, 12, 28, z1 + 10, 'wall'); K.box(-13, 28, z1, 13, 30, z1 + 11, 'trim', 0, 'b');
    B.gdoor(K, 'front', 0, 0, 12, 22, z1 + 10); K.box(-14, 0, z1 + 10, 14, 1.5, z1 + 16, B.CONC2, 0, 'b');
    // the brick kitchen behind and its exhaust hood
    B.blk(K, -50, -48, 50, -24, 0, 24, '#8c4430', '#5a5550', [0, FACADE.punched, FACADE.punched, FACADE.punched]);
    K.box(20, 24, -40, 30, 34, -30, '#8d9295', 0, 'b');
    // the sign on a pole: an upright panel with a glowing face
    K.box(56, 0, 38, 60, 36, 42, '#8d9295', 0, 'b');
    K.box(50, 36, 37, 66, 74, 43, 'trim'); K.panel('front', 58, 39, 12, 32, 43, '#f8e070', 16); K.panel('back', -58, 39, 12, 32, 37, '#f8e070', 16);
    K.box(49, 74, 36, 67, 76, 44, '#e83a2a', 16);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 60, 22, 0, 26, 'wall', [FACADE.ribbon, FACADE.ribbon, 0, FACADE.ribbon], 0, -2);
    B.ext(K, 'x', [[-26, 26], [22, 26], [16, 32], [-2, 35], [-20, 32]], -62, 62, 'roof', 'wall:0.9');
    B.blk(K, -50, -48, 50, -24, 0, 24, '#8c4430', '#5a5550');
    K.box(50, 0, 37, 66, 74, 43, 'trim', 0, 'b');
  }
});

// --- st_family: a sit-down family restaurant: stone and siding under a steep shingled roof, a tall front gable
// over the entrance, a stone chimney, awnings over the windows, a railed patio with umbrellas
bldDesign('st_family', {
  area: 'strip', w: 200, d: 150, h: 60, weight: 1,
  palette: { wall: ['#c9a98e', '#b8a48a', '#d9c8ad', '#a88a6c', '#8a5a44'], trim: ['#2f4a3a', '#5a3a2a', '#a8352b', '#2f3a4a'], roof: ['#4a4744', '#5a4a40', '#3d4a3f'] },
  make: K => {
    const B = STL_BW, x0 = -80, x1 = 80, z0 = -60, z1 = 36, eh = 26, rh = 60;
    B.slab(K, -100, -75, 100, 75, B.CONC, 0.6);
    K.ring(K.rect(80.6, 48.6, 0, -12), 0, 10, '#9a8f80');
    B.walls(K, 80, 48, 10, eh, 'wall', [0, 0, FACADE.house, 0], 0, -12);
    B.gable(K, 'x', x0, x1, z0, z1, eh, rh, 5, 'wall', 'roof');
    // the front gable over the entrance, standing forward
    B.walls(K, 22, 10, 0, eh + 4, 'wall:0.95', [0, 0, 0, 0], 0, 46);
    K.ring(K.rect(22.6, 10.6, 0, 46), 0, 10, '#9a8f80');
    B.gable(K, 'z', 30, 56, -22, 22, eh + 4, 58, 3, 'wall:0.95', 'roof');
    K.panel('front', 0, 0, 16, 22, 56, '#5a3a2a', 0, true); K.panel('front', 0, 0, 13, 21, 56.6, '#3a2a20');
    K.panel('front', 0, 37, 8, 8, 56, B.GL, 3);
    B.wsign(K, 'front', 0, 29, 30, 6, 56, 'trim', '#f4f0e6', 5);
    for (const x of [-12, 12]) K.box(x - 1.5, 18, 56, x + 1.5, 23, 59, '#f4e8c8', 2);
    // windows with canvas awnings
    for (const u of [-62, -40, 40, 62]) {
      B.win(K, 'front', u, 10, 14, 12, z1, '#f4f0e6', 2, 2);
      B.ext(K, 'x', [[z1, 24], [z1 + 7, 18], [z1 + 7, 17], [z1, 23]], u - 9, u + 9, 'trim', 'trim:0.8');
    }
    for (const z of [-40, -12, 16]) B.win(K, 'right', -z, 10, 14, 12, x1, '#f4f0e6', 2, 2);
    // the stone chimney at the left end
    K.box(-88, 0, -22, -80, 70, -8, '#8a7a66', 0, 'b'); K.box(-89, 70, -23, -79, 72, -7, '#6e6965', 0, 'b');
    // the patio at the right front
    K.box(30, 0, 40, 98, 2, 72, '#b8a48a', 0, 'b');
    for (const [a, b] of [[[30, 72], [98, 72]], [[98, 72], [98, 40]]]) { K.seg(a[0], a[1], b[0], b[1], 0.6, 11, 12.5, 'trim'); K.seg(a[0], a[1], b[0], b[1], 0.4, 2, 3, 'trim'); }
    for (const [x, z] of [[30, 72], [64, 72], [98, 72], [98, 40]]) K.box(x - 1, 2, z - 1, x + 1, 12.5, z + 1, 'trim', 0, 'b');
    for (const [x, z] of [[50, 56], [80, 56]]) { K.cyl(x, 2, z, 0.8, 20, '#d8d6cc', 6); K.pyramid(K.ngon(11, 8, x, z), 18, 5, 'trim'); K.cyl(x, 2, z, 5, 8, '#5a3a2a', 8); }
    B.lamp(K, -96, 70, 40, 6);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 80, 48, 0, 26, 'wall', [FACADE.house, FACADE.house, 0, FACADE.house], 0, -12);
    K.loft(K.rect(85, 53, 0, -12), 26 - 1, [[-85, -12], [85, -12], [85, -12], [-85, -12]], 61, 'roof');
    B.walls(K, 22, 10, 0, 30, 'wall:0.95', [0, 0, 0, 0], 0, 46);
    K.loft(K.rect(25, 13, 0, 43), 30, [[0, 56], [0, 56], [0, 30], [0, 30]], 58, 'roof');
  }
});

// --- st_carwash: an express car wash: a long tunnel with a band of windows down both sides and a peaked roof,
// a striped entry arch, the pay kiosks under a canopy, vacuum stations with arched hoses, a sign tower
bldDesign('st_carwash', {
  area: 'strip', w: 140, d: 210, h: 40, weight: 0.5,
  palette: { wall: ['#e8e4da', '#d9c8ad', '#b4c3c9', '#e0d2b8'], trim: ['#1f4f8f', '#b8312a', '#2f7a3a', '#e0661c', '#6a2f7a'], roof: ['#1f4f8f', '#b8312a', '#5f6266', '#2f7a3a'] },
  make: K => {
    const B = STL_BW, x0 = -32, x1 = 32, z0 = -95, z1 = 70, eh = 30, rh = 40;
    B.slab(K, -70, -105, 70, 105, B.CONC, 0.6);
    K.ring(K.rect(32.6, 82.6, 0, -12.5), 0, 6, '#9a8f80');
    B.walls(K, 32, 82.5, 6, eh, 'wall', [0, 0, 0, 0], 0, -12.5);
    B.gable(K, 'z', z0, z1, x0, x1, eh, rh, 3, 'wall', 'roof');
    // the window bands down each side, showing the wash inside
    for (const [f, pos] of [['left', x0], ['right', x1]]) {
      K.panel(f, -12.5 * B.so(f) * -1, 9, 150, 15, pos, B.GL, 3);
      for (let k = -70; k <= 70; k += 14) K.panel(f, (-12.5 + k) * (f === 'left' ? 1 : -1), 9, 1.2, 15, pos + B.so(f) * 0.6, B.ALU);
      B.fb(K, f, -95 + 4, 70 - 4, 25.5, 27, pos, 1, 'trim');
    }
    // the entry and the exit: big dark openings framed by striped arches
    for (const [f, pos] of [['front', z1], ['back', z0]]) {
      K.panel(f, 0, 0, 40, 24, pos, B.DARK);
      for (let k = 0; k < 4; k++) K.panel(f, 0, 24 + k * 1.6, 44 + k * 2, 1.6, pos + B.so(f) * 0.6 * (k + 1), k % 2 ? '#f4f0e6' : 'trim', 16);
    }
    // the pay lane: two kiosks under a canopy, the lane's kerbs
    K.box(-30, 32, 76, 30, 36, 100, 'roof'); K.box(-29, 31.5, 77, 29, 32, 99, '#ece8dc', 2);
    for (const x of [-20, 20]) { K.box(x - 4, 0, 84, x + 4, 3, 96, B.CONC2, 0, 'b'); K.box(x - 3, 3, 86, x + 3, 18, 92, '#2f3234', 0, 'b'); K.panel('front', x, 10, 4, 5, 92, '#e8d8a8', 16); K.box(x - 1.5, 3, 94, x + 1.5, 32, 96, '#d8d6cc', 0, 'b'); }
    // the vacuum stations on the right: posts with arched hoses
    for (let z = -80; z <= 40; z += 30) {
      K.box(55, 0, z - 1.5, 58, 24, z + 1.5, 'trim', 0, 'b'); K.cyl(56.5, 0, z + 6, 4, 10, '#d8d6cc', 8);
      K.strut([56.5, 24, z], [46, 30, z], 0.8, '#d8d6cc'); K.strut([46, 30, z], [40, 18, z + 6], 0.6, '#2f3234');
    }
    K.box(44, 30, -95, 66, 32, 55, 'roof');
    for (const z of [-90, 50]) K.box(62, 0, z - 1.5, 65, 30, z + 1.5, '#8d9295', 0, 'b');
    // the sign tower at the front corner
    K.box(-66, 0, 80, -46, 62, 100, 'trim'); K.box(-67, 62, 79, -45, 65, 101, 'wall', 0, 'b');
    K.panel('front', -56, 24, 16, 34, 100, '#f4f0e6', 16); K.panel('right', -90, 24, 16, 34, -46, '#f4f0e6', 16);
    for (let k = 0; k < 4; k++) K.panel('front', -56, 28 + k * 7.5, 12, 4.5, 100.6, 'trim', 16);
    B.car(K, 0, 46, false, B.CARS[4]);
  },
  low: K => {
    const B = STL_BW;
    B.walls(K, 32, 82.5, 0, 30, 'wall', [0, FACADE.ribbon, 0, FACADE.ribbon], 0, -12.5);
    K.loft(K.rect(35, 85.5, 0, -12.5), 29.5, [[0, 73], [0, 73], [0, -98], [0, -98]], 40.6, 'roof');
    K.box(-66, 0, 80, -46, 65, 100, 'trim', 0, 'b');
    K.box(-30, 32, 76, 30, 36, 100, 'roof');
  }
});

// --- st_storage: self-storage: the office at the front corner with its glass and a gate, three long rows of
// one-storey units with coloured roll-up doors, low-pitched metal roofs
bldDesign('st_storage', {
  area: 'strip', w: 360, d: 210, h: 30, weight: 0.9,
  palette: { wall: ['#d9c8ad', '#e0d2b8', '#c9c4ba', '#e8e4da', '#c9a98e'], trim: ['#e0661c', '#1f4f8f', '#b8312a', '#2f7a3a', '#d8902a'], roof: ['#6f7275', '#7d7a74', '#5f6266'] },
  make: K => {
    const B = STL_BW;
    B.slab(K, -180, -105, 180, 105, B.PAVE, 0.4);
    // a row of units: block walls, a low roof, roll-up doors on one or both long sides
    const row = (x0, x1, z0, z1, sides) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = (x1 - x0) / 2, d = (z1 - z0) / 2;
      B.walls(K, w, d, 0, 22, 'wall', [0, 0, 0, 0], cx, cz);
      B.gable(K, 'x', x0, x1, z0, z1, 22, 26, 2, 'wall', 'roof');
      K.ring(K.rect(w + 0.5, d + 0.5, cx, cz), 0, 4, 'wall:0.8');
      const n = Math.round((x1 - x0) / 22);
      for (const f of sides) for (let k = 0; k < n; k++) {
        const u = (f === 'front' ? 1 : -1) * (x0 + (k + 0.5) * (x1 - x0) / n), pos = f === 'front' ? z1 : z0, s = B.so(f);
        K.panel(f, u, 0, 16, 17, pos, B.DARK); K.panel(f, u, 0, 14.5, 16, pos + s * 0.6, 'trim');
        for (const y of [5, 10]) K.panel(f, u, y, 14.5, 0.6, pos + s * 1.2, 'trim:0.75');
      }
    };
    row(-96, 178, 56, 92, ['front']);
    row(-178, 178, -22, 18, ['front', 'back']);
    row(-178, 178, -102, -66, ['front']);
    // the office: glass on two sides, a sign over the door, the keypad and the sliding gate
    B.blk(K, -178, 50, -110, 100, 0, 30, 'wall', 'roof', [0, 0, 0, 0]);
    K.box(-179, 28, 49, -109, 34, 101, 'trim', 0, 'b');
    K.panel('front', -144, 2, 56, 20, 100, B.GL, 3); K.panel('right', -75, 2, 40, 20, -110, B.GL, 3);
    B.gdoor(K, 'front', -128, 0, 10, 22, 100.6);
    B.wsign(K, 'front', -144, 35, 50, 10, 100, 'trim', '#f4f0e6', 5);
    K.box(-106, 0, 96, -103, 12, 99, '#3a3d3a', 0, 'b');
    for (let x = -100; x <= -36; x += 8) K.box(x - 0.4, 0, 102, x + 0.4, 20, 103, '#3a3d3a', 0, 'b');
    K.box(-100, 19, 102, -36, 20.5, 103, '#3a3d3a'); K.box(-100, 2, 102, -36, 3, 103, '#3a3d3a');
  },
  low: K => {
    const B = STL_BW;
    for (const [x0, x1, z0, z1] of [[-96, 178, 56, 92], [-178, 178, -22, 18], [-178, 178, -102, -66]]) {
      B.walls(K, (x1 - x0) / 2, (z1 - z0) / 2, 0, 22, 'wall', [FACADE.ind, 0, FACADE.ind, 0], (x0 + x1) / 2, (z0 + z1) / 2);
      K.loft(K.rect((x1 - x0) / 2 + 2, (z1 - z0) / 2 + 2, (x0 + x1) / 2, (z0 + z1) / 2), 22, [[x0 - 2, (z0 + z1) / 2], [x1 + 2, (z0 + z1) / 2], [x1 + 2, (z0 + z1) / 2], [x0 - 2, (z0 + z1) / 2]], 26, 'roof');
    }
    B.blk(K, -178, 50, -110, 100, 0, 34, 'wall', 'trim');
  }
});

// --- st_pharmacy (corner): a corner drugstore: a block box with its front corner cut off on the slant for the
// entrance, a tall entrance tower over it with the sign, glass along the front, and a drive-thru window under a
// canopy at the left end
bldDesign('st_pharmacy', {
  area: 'strip', role: 'corner', w: 240, d: 200, h: 52, weight: 1,
  make: K => {
    const B = STL_BW, x0 = -94, x1 = 120, z0 = -100, z1 = 72, c = 48, h = 48, ph = 52;
    B.slab(K, -120, z1, 120, 100, B.CONC, 1);
    // the outline: a rectangle with its front right corner cut on the slant
    const out = [[x0, z1], [x1 - c, z1], [x1, z1 - c], [x1, z0], [x0, z0]];
    K.ring(out, 0, ph, 'wall');
    K.ring(K.grow(out, 0.6), 0, 10, 'wall:0.82');
    K.band(out, ph - 1, 2.5, 1.5, 'trim');
    K.cap(K.grow(out, -1.5), ph + 2.1, 'roof'); K.ring(K.grow(out, -1.5), ph + 1.5, ph + 2.1, 'trim:0.8');
    // the entrance tower on the slanted corner: taller walls, a glass entrance and the sign
    const a = [x1 - c, z1], b = [x1, z1 - c], nx = Math.SQRT1_2, nz = Math.SQRT1_2, o = 3;
    const t0 = [a[0] - 6 + nx * o, a[1] + 6 + nz * o], t1 = [b[0] + 6 + nx * o, b[1] - 6 + nz * o];
    K.ring([t0, t1, [t1[0] - nx * 14, t1[1] - nz * 14], [t0[0] - nx * 14, t0[1] - nz * 14]], 0, 74, 'trim');
    K.band([t0, t1, [t1[0] - nx * 14, t1[1] - nz * 14], [t0[0] - nx * 14, t0[1] - nz * 14]], 74, 3, 1.5, 'wall:1.1');
    const g0 = [a[0] + 8 + nx * (o + 0.6), a[1] - 8 + nz * (o + 0.6)], g1 = [b[0] - 8 + nx * (o + 0.6), b[1] + 8 + nz * (o + 0.6)];
    K.wall(g0, g1, 0, 30, '#2a3a46', FACADE.curtain);
    K.seg(g0[0] + nx * 4, g0[1] + nz * 4, g1[0] + nx * 4, g1[1] + nz * 4, 2, 52, 66, '#f4f0e6');
    K.seg(g0[0] + nx * 6.5, g0[1] + nz * 6.5, g1[0] + nx * 6.5, g1[1] + nz * 6.5, 0.4, 54, 64, 'trim');
    K.seg(g0[0] + nx * 4, g0[1] + nz * 4, g1[0] + nx * 4, g1[1] + nz * 4, 4, 31, 33, 'trim');
    // glass along the front, windows wrapped in a band, the sign over them
    K.panel('front', -10, 2, 120, 22, z1, B.GL, 3); for (let k = 0; k <= 8; k++) K.panel('front', -70 + k * 15, 2, 1.2, 22, z1 + 0.6, B.ALU);
    B.fb(K, 'front', -72, 52, 24, 27, z1, 1.5, 'trim');
    B.wsign(K, 'front', -10, 34, 70, 10, z1, 'trim', '#f4f0e6', 7);
    K.panel('right', 40, 2, 70, 22, x1, B.GL, 3);
    // the drive-thru at the left end
    K.panel('left', -40, 10, 14, 12, x0, B.GL, 3);
    K.box(-118, 30, -66, x0, 36, -14, 'trim'); K.box(-117, 29.5, -65, x0, 30, -15, '#ece8dc', 2);
    for (const z of [-62, -18]) K.box(-118, 0, z - 2, -114, 30, z + 2, 'wall', 0, 'b');
    K.box(-111, 0, -32, -107, 4, -48, B.CONC2, 0, 'b'); K.box(-110.5, 4, -42, -107.5, 16, -38, '#8d9295', 0, 'b');
    for (const [x, z] of [[-40, -40], [40, -60], [60, 10]]) B.rtu(K, x, ph + 2.1, z, 1.2);
  },
  low: K => {
    const out = [[-94, 72], [72, 72], [120, 24], [120, -100], [-94, -100]];
    K.prism(out, 0, 53, 'wall', FACADE.office, 'roof');
    K.box(76, 0, 52, 100, 74, 76, 'trim', 0, 'b');
  }
});

// --- st_quickshop (corner): a small convenience store on a corner: brick, its corner cut on the slant for the
// door, sloped awnings over windows plastered with posters, an ice chest, a sign along the parapet
bldDesign('st_quickshop', {
  area: 'strip', role: 'corner', w: 150, d: 120, h: 34, weight: 1,
  palette: { wall: ['#9c4a35', '#a65a3e', '#8a5a44', '#c9a98e', '#d9c8ad'], trim: ['#b8312a', '#1f4f8f', '#2f7a3a', '#d8902a'], roof: ['#5f6266', '#6f7275'] },
  make: K => {
    const B = STL_BW, x0 = -75, x1 = 75, z0 = -60, z1 = 40, c = 26, ph = 34;
    B.slab(K, -75, z1, 75, 60, B.CONC, 1);
    const out = [[x0, z1], [x1 - c, z1], [x1, z1 - c], [x1, z0], [x0, z0]];
    K.ring(out, 0, ph, 'wall');
    K.ring(K.grow(out, 0.6), 0, 6, '#8a7a66');
    K.band(out, ph - 1, 2.5, 1.5, 'trim:0.9');
    K.cap(K.grow(out, -1.5), ph + 2.1, 'roof'); K.ring(K.grow(out, -1.5), ph + 1.5, ph + 2.1, 'trim:0.8');
    // the door on the slant, a light over it
    const nx = Math.SQRT1_2, mx = x1 - c / 2 + nx * 0.7, mz = z1 - c / 2 + nx * 0.7, hx = 6 * nx;
    K.wall([mx - hx, mz + hx], [mx + hx, mz - hx], 0, 22, '#2a3a46', FACADE.curtain);
    K.seg(mx - hx * 1.4 + nx * 3, mz + hx * 1.4 + nx * 3, mx + hx * 1.4 + nx * 3, mz - hx * 1.4 + nx * 3, 3, 23, 25, 'trim');
    // windows with posters and awnings on the front and right
    for (const u of [-50, -20, 10]) {
      K.panel('front', u, 6, 24, 16, z1, B.GL, 3);
      K.panel('front', u - 5, 9, 8, 10, z1 + 0.6, ['#f8e070', '#e83a2a', '#3a8ad8'][(u + 50) / 30 | 0], 16);
      B.ext(K, 'x', [[z1, 27], [z1 + 8, 21], [z1 + 8, 20], [z1, 26]], u - 13, u + 13, 'trim', 'trim:0.8');
    }
    for (const u of [10, -20]) { K.panel('right', u, 6, 20, 16, x1, B.GL, 3); }
    B.wsign(K, 'front', -20, 27.5, 80, 5, z1, '#f4f0e6', 'trim', 8);
    // the ice chest, a bench, bollards and a sign on the roof
    K.box(24, 0, z1 + 1, 40, 12, z1 + 8, '#e9e7e1', 0, 'b'); K.panel('front', 32, 6, 12, 4, z1 + 8, '#3a8ad8');
    for (const x of [-60, -30, 0]) K.cyl(x, 1, z1 + 14, 1.6, 9, '#d8c82a', 8);
    K.box(-40, ph + 1.5, -10, -36, ph + 18, -6, '#5d6266', 0, 'b'); K.box(-10, ph + 1.5, -10, -6, ph + 18, -6, '#5d6266', 0, 'b');
    K.box(-50, ph + 18, -10, 4, ph + 30, -5, 'trim'); K.panel('front', -23, ph + 20, 50, 8, -5, '#f4f0e6', 16);
    B.rtu(K, 30, ph + 2.1, -30, 0.8);
  },
  low: K => {
    K.prism([[-75, 40], [49, 40], [75, 14], [75, -60], [-75, -60]], 0, 35, 'wall', FACADE.office, 'roof');
    K.box(-50, 52, -10, 4, 64, -5, 'trim', 0, 'b');
  }
});
