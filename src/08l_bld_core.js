// ---------- the city's buildings: downtown and the Clayton business district (designs for 08k_bld_kit.js; helper object, if any: STL_BC) ----------
// Downtown St. Louis is built wall to wall on the sidewalk: Washington Avenue's brick loft warehouses, narrow
// lofts and little commercial blocks, Laclede's Landing's old warehouses, cream terra cotta office blocks, then
// the 1960s to 1980s office slabs, hotels and parking garages that filled the gaps. Clayton, the county seat,
// is a newer downtown of glass and precast office towers, condo towers and garages standing a little apart
// behind small plazas. Upper floors are 20 units like the real landmarks (the facade window patterns repeat every
// 20), and street level (shop fronts, doors, canopies) is sized for people (a door about 20 tall).
// Every design draws its front toward +z (the street) and stays inside its footprint, apart from cornices,
// canopies, awnings and steps, which stand out at most 12 in front.

// Downtown's lots: wall to wall on the sidewalk. The blocks on this map are only 160 to 380 deep between
// streets and are built from both sides, so a building reaches back at most 150 (half a block).
// Its colours: red-brown and buff brick, cream terra cotta and limestone trim or dark painted iron.
Object.assign(BLD_AREA.downtown, { deep: 150,
  palette: { wall: ['#8a3e2c', '#9a4a33', '#a65a3e', '#7d3b2d', '#c9a877', '#b8955f', '#93503c', '#6e4436', '#b07a5a'],
    trim: ['#d8cfbd', '#c9bfa8', '#e6dcc6', '#3a3634', '#bdb29c'], roof: ['#4a4744', '#55504b', '#3d3f42'] } });
// Clayton's lots: towers stand a little apart behind narrow plazas, a short way back from the sidewalk; as
// downtown, a building reaches back at most about half of this map's shallow blocks.
// Its masonry colours (the glass designs bring their own): tan brick, beige precast, red granite.
Object.assign(BLD_AREA.clayton, { deep: 180, set: [8, 30], gap: [20, 60],
  palette: { wall: ['#b58e6a', '#d6cfc0', '#7a4c43', '#c2b8a6', '#a89a86', '#9c5a44', '#cfc4b0'],
    trim: ['#d8dcdf', '#e8e2d4', '#2f3234', '#5a5550'], roof: ['#4e5a66', '#3d4852', '#56636e'] } });

const STL_BC = {
  G: '#1e2a36', G2: '#2c3e4a', DOOR: '#2b2622', IRON: '#2e2c2a', GRAN: '#5e5a57', DARK: '#2a2b2d',
  // a flat piece seen from both sides (an awning, a canopy's slope, a ramp): corners a, b, c, d as [x, y, z]
  quad2(K, a, b, c, d, col, mat) {
    const q = K.c(col), P = K.P;
    K.L.quad(P(...a), P(...b), P(...c), P(...d), q, mat || 0); K.L.quad(P(...d), P(...c), P(...b), P(...a), q, mat || 0);
  },
  // Clayton's glass towers: the wall colour is the glass (blue-green, dark grey, grey-blue), the trim the
  // precast or metal frame
  GLASS: { wall: ['#5b7f8c', '#4c6e7c', '#2f3a42', '#6a8794', '#3f5866', '#46606e'], trim: ['#d6cfc0', '#c2c7c9', '#9aa3aa', '#e0dace'], roof: ['#4e5a66', '#3d4852', '#56636e'] },
  // a solid parapet along an outline (any shape): a low wall r either side of each edge from y0 to y1
  // (alternate edges a hair taller, so where two meet at a corner their tops never lie in one plane)
  rim(K, pts, y0, y1, r, c) {
    const g = K.grow(pts, -r);
    for (let i = 0; i < g.length; i++) { const p = g[i], q = g[(i + 1) % g.length]; K.seg(p[0], p[1], q[0], q[1], r, y0, y1 + (i % 2) * 0.3, c); }
  },
  // the outer walls of a box-shaped block from x0 to x1 and z0 (back) to z1 (front): f, s and b are
  // [colour, facade] for the front, the two sides and the back (null leaves that face out)
  walls(K, x0, z0, x1, z1, y0, y1, f, s, b) {
    if (f) K.wall([x0, z1], [x1, z1], y0, y1, f[0], f[1]);
    if (s) { K.wall([x1, z1], [x1, z0], y0, y1, s[0], s[1]); K.wall([x0, z0], [x0, z1], y0, y1, s[0], s[1]); }
    if (b) K.wall([x1, z0], [x0, z0], y0, y1, b[0], b[1]);
  },
  // a parapet: four boxes t thick round the inside edge of a rectangle, from y0 up to y1 (solid, so it is seen
  // from the roof side too)
  parapet(K, x0, z0, x1, z1, y0, y1, t, c) {
    K.box(x0, y0, z1 - t, x1, y1, z1, c, 0, 'b');
    K.box(x0, y0, z0, x1, y1, z0 + t, c, 0, 'b');
    K.box(x0, y0, z0 + t, x0 + t, y1, z1 - t, c, 0, 'bns');
    K.box(x1 - t, y0, z0 + t, x1, y1, z1 - t, c, 0, 'bns');
  },
  // a plain block with walls (facade fac) and, if top is given, a flat roof (for the far-off models)
  lowBox(K, x0, z0, x1, z1, y0, y1, c, fac, top) {
    const r = K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2);
    K.ring(r, y0, y1, c, fac || 0); if (top) K.cap(r, y1, top);
  },
  // rows of windows on a front wall plane at z: n across, centres from u0 to u1; nf floors from y0, fh apart;
  // each ww wide and wh tall, wb above its floor. o.sill and o.head colour a stone sill and lintel on each,
  // o.arch gives round tops, o.glass another glass colour, o.skip(f, k) leaves a window out
  rows(K, u0, u1, n, y0, fh, nf, ww, wh, z, o) {
    o = o || {}; const g = o.glass || STL_BC.G, wb = o.wb == null ? 4 : o.wb;
    for (let f = 0; f < nf; f++) for (let k = 0; k < n; k++) {
      if (o.skip && o.skip(f, k)) continue;
      const u = u0 + (u1 - u0) * (n > 1 ? k / (n - 1) : 0.5), y = y0 + f * fh + wb;
      K.panel('front', u, y, ww, wh, z, g, 3, o.arch);
      if (o.sill) K.box(u - ww / 2 - 1.2, y - 1.6, z, u + ww / 2 + 1.2, y, z + 1.6, o.sill, 0, 'n');
      if (o.head) K.box(u - ww / 2 - 1.2, y + wh, z, u + ww / 2 + 1.2, y + wh + 2.4, z + 1.2, o.head, 0, 'n');
    }
  },
  // a shop front on a front wall plane at z, from x0 to x1, its glass up to top: a low panel under the glass,
  // glass bays between thin mullions, a transom of small panes over them, a door (bay o.door), and either a sign
  // band (o.sign: its height, o.signC its colour) or an awning (o.awn: its colour)
  shop(K, x0, x1, z, top, o) {
    o = o || {}; const B = STL_BC, fr = o.frame || B.IRON, n = Math.max(1, Math.round((x1 - x0) / (o.bay || 24))), bw = (x1 - x0) / n;
    const door = o.door == null ? Math.floor(n / 2) : o.door;
    K.box(x0, 0, z, x1, 4, z + 1.6, fr, 0, 'n');
    K.box(x0, top - 9, z, x1, top - 7.6, z + 1.8, fr, 0, 'n');
    for (let k = 0; k <= n; k++) { const x = clamp(x0 + bw * k, x0 + 0.9, x1 - 0.9); K.box(x - 0.9, 4, z, x + 0.9, top, z + 1.6, fr, 0, 'ntb'); }
    for (let k = 0; k < n; k++) {
      const u = x0 + bw * (k + 0.5);
      K.panel('front', u, 4, bw - 1.8, top - 13, z, B.G, 3);
      K.panel('front', u, top - 7.6, bw - 1.8, 6.6, z, B.G2, 3);
      if (k === door) { K.panel('front', u, 0, 11, 22, z + 1.6, B.DOOR); K.panel('front', u, 3, 7, 16, z + 2.2, B.G, 3); }
    }
    if (o.sign) K.box(x0, top, z, x1, top + o.sign, z + 1.4, o.signC || 'trim', 0, 'n');
    if (o.awn) {
      const y = top - 1, e = o.awnD || 9;
      B.quad2(K, [x0, y, z + 1.8], [x1, y, z + 1.8], [x1, y - 8, z + e], [x0, y - 8, z + e], o.awn);
      K.box(x0, y - 12, z + e - 0.3, x1, y - 8, z + e + 0.3, o.awn, 0, 'tb');
    }
  },
  // a cornice across the front from x0 to x1: a moulded slab from the wall plane z0 out to z1, h tall from y,
  // a smaller moulding under it, and brackets every `step` (0: none)
  cornice(K, x0, x1, z0, z1, y, h, c, step) {
    K.box(x0, y, z0, x1, y + h, z1, c, 0, 'n');
    K.box(x0, y - 2, z0, x1, y, z0 + (z1 - z0) * 0.5, K.shade(c, 0.88), 0, 'nt');
    if (step) {
      const n = Math.max(1, Math.round((x1 - x0) / step));
      for (let k = 0; k <= n; k++) { const x = x0 + 2 + (x1 - x0 - 4) * k / n; K.box(x - 1.2, y - 7, z0, x + 1.2, y - 2, z0 + (z1 - z0) * 0.85, K.shade(c, 0.82), 0, 'nt'); }
    }
  },
  // a wooden water tank on a steel stand, on a roof at y
  tank(K, x, z, y) {
    const st = '#3a3836';
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(x + sx * 6 - 0.8, y, z + sz * 6 - 0.8, x + sx * 6 + 0.8, y + 12, z + sz * 6 + 0.8, st, 0, 'tb');
    K.box(x - 8.5, y + 12, z - 8.5, x + 8.5, y + 13.2, z + 8.5, st);
    K.cyl(x, y + 13.2, z, 8, 15, '#6b5240', 10, 0, false);
    K.cone(x, y + 28.2, z, 8.8, 6, '#4a3a30', 10);
  },
  // a rooftop air unit with its fan on top
  unit(K, x, z, y, w, d, h) {
    K.box(x - w, y, z - d, x + w, y + h, z + d, [[118, 122, 124], [160, 162, 162]], 0, 'b');
    K.cyl(x, y + h, z, Math.min(w, d) * 0.6, 1.2, [62, 64, 66], 8);
  },
  // a fire escape on a back wall at z (which faces -z): a landing each floor from y0, fh apart, and a steel
  // stair between them, all within 7 behind the wall
  fire(K, x0, x1, z, y0, fh, nf) {
    const c = '#2a2928', e = z - 7;
    for (let f = 0; f < nf; f++) {
      const y = y0 + f * fh;
      K.box(x0, y - 1, e, x1, y, z, c);
      K.box(x0, y + 6, e, x1, y + 7, e + 0.8, c, 0, 'n');
      K.box(x0, y, e, x0 + 0.8, y + 6, e + 0.8, c, 0, 'tb'); K.box(x1 - 0.8, y, e, x1, y + 6, e + 0.8, c, 0, 'tb');
      if (f < nf - 1) { const a = f % 2 ? x1 - 3 : x0 + 3, b = f % 2 ? x0 + 3 : x1 - 3; K.strut([a, y, e + 3.6], [b, y + fh - 1, e + 3.6], 1.3, c); }
    }
    K.strut([x0 + 3, y0 - 1, e + 3.6], [x0 + 3, y0 - 14, e + 3.6], 0.8, c);
  },
  // a faded painted sign on a wall (an old advertisement): a pale panel with a darker band of lettering
  ghost(K, face, u, y, w, h, pos, c) {
    const s = face === 'left' || face === 'back' ? -1 : 1;
    K.panel(face, u, y, w, h, pos, c || '#8a7862');
    K.panel(face, u, y + h * 0.56, w * 0.82, h * 0.24, pos + s * 0.6, '#5e4c3e');
    K.panel(face, u - w * 0.12, y + h * 0.2, w * 0.5, h * 0.18, pos + s * 0.6, '#74443a');
    K.panel(face, u + w * 0.3, y + h * 0.2, w * 0.14, h * 0.18, pos + s * 0.6, '#5e4c3e');
  },
  // a flat panel on a slanting wall from a to b (each [x, z]): from fraction t0 to t1 along it and y0 to y1,
  // standing off out from the wall (away from the middle of the building)
  dpanel(K, a, b, t0, t1, y0, y1, c, mat, off) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, o = off || 0.6;
    let px = dz / l, pz = -dx / l; if (px * (a[0] + b[0]) + pz * (a[1] + b[1]) < 0) { px = -px; pz = -pz; }
    const p = t => [a[0] + dx * t + px * o, a[1] + dz * t + pz * o], A = p(t0), E = p(t1), q = K.c(c);
    quadFacing(K.L, K.P(A[0], y0, A[1]), K.P(E[0], y0, E[1]), K.P(E[0], y1, E[1]), K.P(A[0], y1, A[1]), [K.F * px, 0, K.F * pz], q, mat || 0);
  },
  // a round disc facing the front (a rose window, a clock, a sign), centre x, y on the plane z
  disc(K, x, y, r, z, c, mat, n) {
    n = n || 12; const q = K.c(c), L = K.L, k0 = L.n, C0 = K.P(x, y, z);
    L.v(C0[0], C0[1], C0[2], 0, 0, K.F, q, mat || 0);
    for (let i = 0; i < n; i++) { const a = i / n * TAU, Q = K.P(x + Math.cos(a) * r, y + Math.sin(a) * r, z); L.v(Q[0], Q[1], Q[2], 0, 0, K.F, q, mat || 0); }
    for (let i = 0; i < n; i++) L.i3(k0, k0 + 1 + i, k0 + 1 + (i + 1) % n);
  },
  // a gable roof with its ridge running front to back (along z): w either side of x, from z0 (back) to z1
  // (front), eaves at y and ridge h above, the slopes overhanging by ov; the two gable ends filled in wallC
  gable(K, x, w, z0, z1, y, h, roofC, wallC, ov) {
    const B = STL_BC, d = ov * h / w;
    B.quad2(K, [x - w - ov, y - d, z0 - ov], [x - w - ov, y - d, z1 + ov], [x, y + h, z1 + ov], [x, y + h, z0 - ov], roofC);
    B.quad2(K, [x + w + ov, y - d, z0 - ov], [x + w + ov, y - d, z1 + ov], [x, y + h, z1 + ov], [x, y + h, z0 - ov], roofC);
    const q = K.c(wallC), P = K.P;
    K.L.tri(P(x - w, y, z1), P(x + w, y, z1), P(x, y + h, z1), q, 0);
    K.L.tri(P(x + w, y, z0), P(x - w, y, z0), P(x, y + h, z0), q, 0);
    K.top = Math.max(K.top, y + h);
  },
  // a small street tree in a planter or a grate: trunk and a round crown
  tree(K, x, z, y, s) {
    K.cyl(x, y, z, 1.1 * s, 9 * s, '#4a3a2c', 6, 0, false);
    K.L.tag = 0; K.L.ball(K.F * x, y + 13 * s, K.F * z, 7 * s, 6.5 * s, 7 * s, [88, 112, 62], 0, null, 0.25);
  },
  // a box-shaped planter with shrubs in it
  planter(K, x0, z0, x1, z1, h) {
    K.box(x0, 0, z0, x1, h, z1, '#a8a196');
    K.box(x0 + 1, h, z0 + 1, x1 - 1, h + 3, z1 - 1, '#5a7442', 0, 'b');
  },
};

// =====================================================================================================
// DOWNTOWN
// =====================================================================================================

// Washington Avenue loft warehouse (1890s to 1910s, the old garment and shoe district): eight storeys in three
// parts. A two-storey stone base with big shop windows between stone piers, then six floors of tall brick piers
// with paired windows and terra cotta spandrels set back between them, an arcaded top floor of round-headed
// windows, a deep frieze and a heavy bracketed cornice. Water tank and stair house on the roof; freight doors,
// a loading canopy and a fire escape on the alley.
bldDesign('dt_wash_loft', { area: 'downtown', w: 250, d: 150, h: 212, weight: 3,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8, n = 8, bw = 2 * hw / n, pw = 7, zf = hd - 3, zs = hd - 4;
    const yS = 40, yB = 60, yT = 180, yA = 200, yR = 212, yP = 219;
    const xs = k => -hw + bw * k;
    // the side walls (plain brick, shared with the neighbours) and the back over the alley, with windows
    B.walls(K, -hw, zb, hw, hd, 0, yR, null, ['wall:0.84', FACADE.plain], ['wall:0.86', FACADE.punched]);
    // the base: stone set back behind stone piers, shop windows below and the mezzanine's windows above
    K.wall([-hw, zs], [hw, zs], 0, yB, 'trim:0.8', FACADE.plain);
    for (let k = 0; k < n; k++) {
      const u = xs(k + 0.5), gw = bw - pw - 3;
      K.panel('front', u, 5, gw, 26, zs, B.G, 3); K.panel('front', u, 33, gw, 5, zs, B.G2, 3);
      K.box(u - gw / 2, 3.5, zs, u + gw / 2, 5, zs + 1.5, B.IRON, 0, 'n');
      if (k === 1 || k === n - 2) { K.panel('front', u, 0, 11, 23, zs + 0.8, B.DOOR); K.panel('front', u, 3, 7, 16, zs + 1.4, B.G, 3); }
      K.panels('front', u - gw * 0.26, u + gw * 0.26, 2, 44, gw * 0.42, 11, zs, B.G, 3);
    }
    for (let k = 0; k <= n; k++) {
      const x = xs(k), a = k === 0 ? -hw + 0.5 : k === n ? hw - 10 : x - pw / 2, b = k === 0 ? -hw + 10 : k === n ? hw - 0.5 : x + pw / 2;
      K.box(a, 0, zs, b, yB - 3, hd + 0.5, 'trim', 0, 'nb');
      K.box(a, yB, zf, b, yA, hd, 'wall', 0, 'nbt');
    }
    K.box(-hw + 0.5, yS - 2, zs, hw - 0.5, yS + 2, hd + 1.2, 'trim:1.06', 0, 'n');
    K.box(-hw + 0.5, yB - 3, zs, hw - 0.5, yB + 0.5, hd + 2.5, 'trim:1.1', 0, 'n');
    // the shaft: spandrels set back between the piers, two tall windows a bay on each floor
    K.wall([-hw, zf], [hw, zf], yB, yA, 'wall:0.74', FACADE.plain);
    for (let f = 0; f < 6; f++) {
      const y = yB + f * 20;
      for (let k = 0; k < n; k++) { const u = xs(k + 0.5); K.panels('front', u - bw * 0.2, u + bw * 0.2, 2, y + 4, bw * 0.3, 13, zf, B.G, 3); }
      if (f) K.box(-hw + 0.5, y - 1, zf, hw - 0.5, y + 2.4, zf + 1.2, 'trim:0.92', 0, 'nb');
    }
    // the top floor: round-headed windows in stone hoods
    K.box(-hw + 0.5, yT - 1, zf, hw - 0.5, yT + 2, zf + 1.6, 'trim', 0, 'n');
    for (let k = 0; k < n; k++) {
      const u = xs(k + 0.5);
      for (const s of [-1, 1]) { K.panel('front', u + s * bw * 0.2, yT + 3, bw * 0.3 + 3, 8, zf, 'trim:0.95', 0, true); K.panel('front', u + s * bw * 0.2, yT + 4, bw * 0.3, 7, zf + 0.6, B.G, 3, true); }
    }
    // frieze, cornice on brackets, and the parapet behind it
    K.box(-hw + 0.5, yA, zf, hw - 0.5, yR - 4, hd + 1, 'trim', 0, 'n');
    B.cornice(K, -hw + 0.5, hw - 0.5, zf, hd + 9, yR - 4, 5, 'trim:1.05', 15);
    K.cap(K.rect(hw, (zf - zb) / 2, 0, (zf + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, zf, yR, yP, 2.5, 'wall:0.9');
    // on the roof: the water tank, the stair and lift house, skylights and an air unit
    B.tank(K, hw * 0.45, zb + 40, yR);
    K.prism(K.rect(20, 15, -hw * 0.3, zb + 55), yR, yR + 22, 'wall:0.8', FACADE.plain, 'roof:0.9');
    for (const x of [-hw * 0.65, hw * 0.05]) K.box(x - 12, yR, -8, x + 12, yR + 5, 8, [[150, 168, 176], [92, 96, 98]], 0, 'b');
    B.unit(K, hw * 0.1, zf - 30, yR, 9, 7, 8);
    // the alley: freight doors, a loading canopy, the fire escape; a faded painted sign high on one side wall
    K.panels('back', -hw * 0.5, -hw * 0.15, 2, 0, 18, 24, zb, '#4a3e34');
    K.box(hw * 0.12, 25, zb - 7, hw * 0.58, 26.5, zb, B.IRON);
    B.fire(K, -hw * 0.55, -hw * 0.1, zb, yB, 20, 7);
    B.ghost(K, 'left', 0, 120, hd * 1.1, 46, -hw);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8;
    B.lowBox(K, -hw, zb, hw, hd, 0, 60, 'trim:0.85', FACADE.plain, 'roof');
    B.lowBox(K, -hw, zb, hw, hd - 3, 60, 212, 'wall', FACADE.piers, 'roof');
    K.box(-hw, 200, hd - 3, hw, 213, hd + 8, 'trim');
  } });

// Narrow loft (1880s): five storeys on a narrow lot between the big lofts. A cast-iron shop front with slim iron
// columns and a door to the stairs at one side, then four floors of three tall windows with stone lintels and
// sills, a corbelled brick band and a pressed metal cornice on brackets.
bldDesign('dt_narrow_loft', { area: 'downtown', w: 88, d: 130, h: 120, weight: 2.5,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8, yR = 120, yP = 127;
    B.walls(K, -hw, zb, hw, hd, 0, yR, ['wall', FACADE.plain], ['wall:0.84', FACADE.plain], ['wall:0.86', FACADE.punched]);
    // the cast-iron front: iron piers at the ends, the shop, the stair door, an iron beam over it all
    B.shop(K, -hw + 18, hw - 7, hd, 34, { bay: 22, door: 1, frame: 'trim:0.7' });
    K.panel('front', -hw + 11, 0, 10, 23, hd, B.DOOR); K.panel('front', -hw + 11, 25, 10, 6, hd, B.G2, 3);
    for (const x of [-hw + 1, -hw + 16, hw - 6]) K.box(x, 0, hd, x + 5, 34, hd + 2.5, 'trim:0.75', 0, 'n');
    K.box(-hw + 0.5, 34, hd, hw - 0.5, 40, hd + 2.5, 'trim:0.75', 0, 'n');
    K.box(-hw + 0.5, 40, hd, hw - 0.5, 41.5, hd + 3.5, 'trim:0.85', 0, 'n');
    // four floors of tall windows
    B.rows(K, -hw * 0.6, hw * 0.6, 3, 40, 20, 4, 11, 14, hd, { sill: 'trim', head: 'trim:1.08', wb: 3 });
    // corbelled brick steps under the cornice
    K.box(-hw + 0.5, yR - 14, hd, hw - 0.5, yR - 12, hd + 1.2, 'wall:1.05', 0, 'n');
    for (let k = 0; k < 9; k++) { const x = -hw + 6 + (2 * hw - 12) * k / 8; K.box(x - 2, yR - 12, hd, x + 2, yR - 9, hd + 2.2, 'wall:1.05', 0, 'n'); }
    B.cornice(K, -hw + 0.5, hw - 0.5, hd - 2, hd + 7, yR - 4, 6, 'trim:0.75', 11);
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yP, 2, 'wall:0.9');
    // a chimney, a roof hatch and a little air unit
    K.box(hw - 14, yR, zb + 30, hw - 6, yR + 16, zb + 38, 'wall:0.8', 0, 'b');
    K.box(-hw + 14, yR, 0, -hw + 26, yR + 6, 10, [[90, 90, 92], [110, 110, 112]], 0, 'b');
    B.unit(K, 0, zb + 40, yR, 7, 6, 7);
    B.fire(K, -hw * 0.55, hw * 0.55, zb, 40, 20, 4);
    K.panel('back', hw * 0.4, 0, 14, 22, zb, '#4a3e34');
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8;
    B.lowBox(K, -hw, zb, hw, hd, 0, 120, 'wall', FACADE.punched, 'roof');
    K.box(-hw, 114, hd - 2, hw, 122, hd + 7, 'trim:0.75');
  } });

// Terra cotta office block (1900s to 1920s, Olive and Locust): fourteen storeys clad in cream glazed terra cotta,
// a U round a light court open to the alley. A dark granite plinth and a two-storey base of shops, then twelve
// floors of "Chicago windows" (a wide fixed pane between two narrow sashes) between continuous piers, an attic
// of round-arched windows and a deep cornice.
bldDesign('dt_tc_office', { area: 'downtown', w: 240, d: 150, h: 326, weight: 1.3,
  palette: { wall: ['#e6dcc6', '#d8cfbd', '#ddd2bc', '#cfc6b2', '#e2d6c0'], trim: ['#b8ad96', '#c9bfa8', '#9e9482'], roof: ['#4a4744', '#55504b'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, n = 7, bw = 2 * hw / n, pw = 6, zf = hd - 2.5, zs = hd - 4;
    const yB = 60, yA = 300, yC = 318, yR = 326, yP = 332, yW = 306, cx = hw * 0.36, cz = -hd * 0.2;
    const xs = k => -hw + bw * k;
    // the base: a solid block of two storeys over the whole lot (its roof is the floor of the light court)
    B.walls(K, -hw, -hd, hw, hd, 0, yB, null, ['wall:0.86', FACADE.punched], ['wall:0.82', FACADE.punched]);
    K.cap(K.rect(cx, (cz + hd) / 2, 0, (cz - hd) / 2), yB, 'roof:0.9');
    K.wall([-hw, zs], [hw, zs], 0, yB, 'trim:0.85', FACADE.plain);
    K.box(-hw + 0.5, 0, zs, hw - 0.5, 6, hd + 1.5, B.GRAN, 0, 'n');
    for (let k = 0; k < n; k++) {
      const u = xs(k + 0.5), gw = bw - pw - 2;
      if (k === 3) {
        // the main entrance: a tall bronze and glass door under a stone hood
        K.box(u - gw / 2 - 1, 6, hd, u + gw / 2 + 1, 38, hd + 2, 'trim:1.08', 0, 'n');
        K.panel('front', u, 6, gw - 6, 24, hd + 2, '#3a2f22'); K.panels('front', u - 5, u + 5, 2, 8, 7, 18, hd + 2.6, B.G, 3);
        K.panel('front', u, 31, gw - 6, 5, hd + 2, B.G2, 3);
      } else { K.panel('front', u, 7, gw, 23, zs, B.G, 3); K.panel('front', u, 31, gw, 6, zs, B.G2, 3); }
      K.panels('front', u - gw * 0.3, u + gw * 0.3, 2, 43, gw * 0.4, 13, zs, B.G, 3);
    }
    for (let k = 0; k <= n; k++) {
      const x = xs(k), a = k === 0 ? -hw + 0.5 : k === n ? hw - 9 : x - pw / 2, b = k === 0 ? -hw + 9 : k === n ? hw - 0.5 : x + pw / 2;
      K.box(a, 6, zs, b, yB - 3, hd + 0.5, 'wall:1.04', 0, 'nb');
      K.box(a, yB, zf, b, yA, hd, 'wall', 0, 'nbt');
      K.box(a - 1, yA - 4, zf, b + 1, yA, hd + 1.2, 'wall:1.1', 0, 'n');
    }
    K.box(-hw + 0.5, 39, zs, hw - 0.5, 41, hd + 1, 'wall:1.06', 0, 'n');
    K.box(-hw + 0.5, yB - 3, zs, hw - 0.5, yB + 0.5, hd + 3, 'wall:1.1', 0, 'n');
    // the shaft: a U round the light court, spandrels between the piers on the front, windows elsewhere
    K.wall([-hw, zf], [hw, zf], yB, yR, 'wall:0.88', FACADE.plain);
    const U = [[hw, hd], [hw, cz], [hw, -hd], [cx, -hd], [cx, cz], [-cx, cz], [-cx, -hd], [-hw, -hd], [-hw, cz], [-hw, hd]];
    for (let i = 0; i + 1 < U.length; i++) K.wall(U[i], U[i + 1], yB, i === 0 || i === 8 ? yR : yW, 'wall:0.95', FACADE.punched, i === 0 || i === 8 ? yA : yW);
    for (let f = 0; f < 12; f++) {
      const y = yB + f * 20;
      for (let k = 0; k < n; k++) {
        const u = xs(k + 0.5), iw = bw - pw - 2;
        K.panel('front', u, y + 4, iw * 0.5, 13, zf, B.G, 3);
        K.panels('front', u - iw * 0.37, u + iw * 0.37, 2, y + 4, iw * 0.2, 13, zf, B.G, 3);
      }
      if (f) K.box(-hw + 0.5, y - 0.5, zf, hw - 0.5, y + 2.5, zf + 1, 'wall:1.02', 0, 'nb');
    }
    // the attic: a round-arched window in each bay, then the cornice
    for (let k = 0; k < n; k++) K.panel('front', xs(k + 0.5), yA + 3, bw * 0.4, 6, zf, B.G, 3, true);
    K.box(-hw + 0.5, yA, zf, hw - 0.5, yA + 1.5, hd + 1.5, 'wall:1.08', 0, 'n');
    K.box(-hw + 0.5, yC - 6, zf, hw - 0.5, yC, hd + 1, 'wall:1.04', 0, 'n');
    B.cornice(K, -hw + 0.5, hw - 0.5, zf, hd + 10, yC, 5, 'wall:1.1', 14);
    // roofs: the front range, and the two wings each side of the light court a floor lower
    K.cap(K.rect(hw, (zf - cz) / 2, 0, (zf + cz) / 2), yR, 'roof');
    B.parapet(K, -hw, cz, hw, zf, yR, yP, 2.5, 'wall:0.95');
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -hw : cx, x1 = s < 0 ? -cx : hw;
      K.cap(K.rect((x1 - x0) / 2, (cz + hd) / 2, (x0 + x1) / 2, (cz - hd) / 2), yW, 'roof:0.95');
      K.wall([x1, cz], [x0, cz], yW, yR, 'wall:0.95', FACADE.plain);
      K.box(x0, yW, -hd, x1, yW + 5, -hd + 2.5, 'wall:0.95', 0, 'b');
    }
    // the lift machine house and a water tank
    K.prism(K.rect(26, 14, 0, cz + 24), yP, yP + 20, 'wall:0.9', FACADE.plain, 'roof:0.9');
    B.tank(K, -hw * 0.6, cz + 30, yR);
    B.unit(K, hw * 0.55, zf - 24, yR, 10, 8, 8);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, cx = hw * 0.36, cz = -hd * 0.2;
    B.lowBox(K, -hw, -hd, hw, hd, 0, 60, 'wall:0.9', FACADE.plain, 'roof');
    B.lowBox(K, -hw, cz, hw, hd, 60, 326, 'wall', FACADE.piers, 'roof');
    for (const s of [-1, 1]) B.lowBox(K, s < 0 ? -hw : cx, -hd, s < 0 ? -cx : hw, cz, 60, 306, 'wall:0.95', FACADE.punched, 'roof');
    K.box(-hw, 318, hd - 3, hw, 323, hd + 10, 'wall:1.1');
  } });

// Small commercial block (1880s to 1900s): three storeys of brick over a shop with an awning, a pressed metal
// oriel bay over the middle of the front, stone sills and lintels, a thin cornice and a stepped parapet with a
// name stone. The back has a wooden stair and porch.
bldDesign('dt_small_comm', { area: 'downtown', w: 110, d: 120, h: 80, weight: 2,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8, yR = 80, yP = 86;
    B.walls(K, -hw, zb, hw, hd, 0, yR, ['wall', FACADE.plain], ['wall:0.84', FACADE.plain], ['wall:0.86', FACADE.punched]);
    B.shop(K, -hw + 6, hw - 20, hd, 34, { bay: 22, door: 0, sign: 6, signC: 'trim:0.8' });
    K.panel('front', hw - 12, 0, 10, 23, hd, B.DOOR); K.panel('front', hw - 12, 25, 10, 7, hd, B.G2, 3);
    K.box(-hw + 0.5, 0, hd, -hw + 6, 40, hd + 1.5, 'trim', 0, 'n'); K.box(hw - 6, 0, hd, hw - 0.5, 40, hd + 1.5, 'trim', 0, 'n');
    B.quad2(K, [-hw + 6, 39, hd + 1.6], [hw - 20, 39, hd + 1.6], [hw - 20, 31, hd + 10], [-hw + 6, 31, hd + 10], '#3f5a3e');
    K.box(-hw + 6, 27, hd + 9.7, hw - 20, 31, hd + 10.3, '#3f5a3e', 0, 'tb');
    // the oriel: a shallow bay of pressed metal with windows on its three faces
    const ow = hw * 0.36;
    K.box(-ow, 46, hd, ow, 76, hd + 6, 'trim:0.9', 0, 'n');
    K.box(-ow - 1, 76, hd, ow + 1, 78, hd + 7, 'trim:1.05', 0, 'n');
    K.box(-ow + 2, 42, hd, ow - 2, 46, hd + 4, 'trim:0.8', 0, 'nt');
    B.rows(K, -ow * 0.6, ow * 0.6, 3, 40, 20, 2, ow * 0.42, 12, hd + 6, { wb: 8 });
    for (const s of [-1, 1]) B.rows(K, s * (hw - 18), s * (hw - 18), 1, 40, 20, 2, 11, 14, hd, { sill: 'trim', head: 'trim', wb: 3 });
    B.cornice(K, -hw + 0.5, hw - 0.5, hd - 2, hd + 5, yR - 3, 3.5, 'trim:0.9', 0);
    // the parapet, raised in the middle round a name stone
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yP, 2, 'wall:0.95');
    K.box(-hw * 0.4, yR, hd - 3.5, hw * 0.4, yP + 7, hd - 0.5, 'wall', 0, 'b');
    K.box(-hw * 0.4 - 1, yP + 7, hd - 3.5, hw * 0.4 + 1, yP + 8.5, hd, 'trim', 0);
    K.panel('front', 0, yP + 1.5, hw * 0.4, 4, hd - 0.5, 'trim:1.05');
    B.unit(K, 0, zb + 30, yR, 7, 6, 7);
    // the back porch and stair
    K.box(-hw * 0.6, 39, zb - 7, -hw * 0.1, 40, zb, '#5a4a3c');
    K.strut([-hw * 0.12, 0, zb - 3.5], [-hw * 0.55, 38, zb - 3.5], 1.6, '#5a4a3c');
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8;
    B.lowBox(K, -hw, zb, hw, hd, 0, 80, 'wall', FACADE.punched, 'roof');
    K.box(-hw * 0.4, 80, hd - 3, hw * 0.4, 94, hd - 0.5, 'wall');
  } });

// Laclede's Landing warehouse (1850s to 1880s): four storeys of soft red brick by the river. Cast-iron pilasters
// and a beam at street level with big wooden doors and windows between, then even rows of segmental-arched
// windows under brick hoods, a corbel table under the parapet and a faded painted sign on the side.
bldDesign('dt_landing_wh', { area: 'downtown', w: 160, d: 140, h: 100, weight: 1.5,
  palette: { wall: ['#9a4a33', '#8c4130', '#a3553a', '#7d3b2d', '#94503a'], trim: ['#2e2c2a', '#3f4a3e', '#5a3e30', '#cfc6b0'], roof: ['#4a4744', '#55504b'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8, yR = 100, yP = 108, n = 5, bw = 2 * hw / n;
    B.walls(K, -hw, zb, hw, hd, 0, yR, ['wall', FACADE.plain], ['wall:0.86', FACADE.plain], ['wall:0.86', FACADE.punched]);
    // the cast-iron ground floor
    for (let k = 0; k <= n; k++) { const x = clamp(-hw + bw * k, -hw + 3.5, hw - 3.5); K.box(x - 3, 0, hd, x + 3, 36, hd + 2, 'trim', 0, 'n'); K.box(x - 3.8, 0, hd, x + 3.8, 3, hd + 2.8, 'trim', 0, 'n'); }
    K.box(-hw + 0.5, 34, hd, hw - 0.5, 40, hd + 2.6, 'trim', 0, 'n');
    for (let k = 0; k < n; k++) {
      const u = -hw + bw * (k + 0.5);
      if (k % 2) { K.panel('front', u, 0, bw - 12, 30, hd, '#4a3426'); K.panel('front', u, 2, 1.2, 26, hd + 0.6, '#2a1e16'); }
      else { K.panel('front', u, 3, bw - 10, 22, hd, B.G, 3); K.panel('front', u, 27, bw - 10, 5, hd, B.G2, 3); }
    }
    // three floors of segmental-arched windows under brick hoods
    const m = 9;
    for (let f = 0; f < 3; f++) for (let k = 0; k < m; k++) {
      const u = -hw * 0.86 + 1.72 * hw * k / (m - 1), y = 40 + f * 20 + 4;
      K.panel('front', u, y, 11.5, 11, hd, 'wall:1.14', 0, true);
      K.panel('front', u, y + 0.5, 8.5, 10.5, hd + 0.6, B.G, 3, true);
      K.box(u - 5.5, y - 1.4, hd, u + 5.5, y, hd + 1.4, 'trim:0.9', 0, 'n');
    }
    // the corbel table: little brick brackets under a projecting course
    for (let k = 0; k < 16; k++) { const x = -hw + 5 + (2 * hw - 10) * k / 15; K.box(x - 1.8, yR - 6, hd, x + 1.8, yR - 2, hd + 2, 'wall:1.06', 0, 'nt'); }
    K.box(-hw + 0.5, yR - 2, hd - 2, hw - 0.5, yR + 1, hd + 3, 'wall:1.06', 0, 'n');
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2.2, yR, yP, 2.2, 'wall:0.95');
    K.box(-hw + 0.5, yR + 1, hd - 2.2, hw - 0.5, yP, hd + 0.5, 'wall', 0, 'b');
    K.box(-hw, yP, hd - 3, hw, yP + 1.5, hd + 1, 'trim:0.8', 0);
    // a chimney, a skylight, the painted signs (one big one on the side, a name band on the front)
    K.box(-hw + 18, yR, zb + 20, -hw + 28, yR + 18, zb + 30, 'wall:0.85', 0, 'b');
    K.box(-10, yR, -20, 14, yR + 6, 0, [[150, 168, 176], [92, 96, 98]], 0, 'b');
    B.ghost(K, 'right', -hd * 0.05, 46, hd * 1.4, 48, hw);
    K.panel('front', 0, 87, hw * 1.2, 6, hd, '#d9cfb8'); K.panel('front', 0, 88.5, hw, 3, hd + 0.6, '#5a4a3a');
    K.panels('back', -hw * 0.5, hw * 0.5, 3, 0, 20, 26, zb, '#4a3426');
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8;
    B.lowBox(K, -hw, zb, hw, hd, 0, 108, 'wall', FACADE.punched, 'roof');
  } });

// 1960s and 70s office slab: twenty floors of precast and ribbon windows over a glass lobby on square columns,
// set back behind a granite plaza with planters, a red steel sculpture and flagpoles; louvred machinery floor
// on top. The long faces carry the windows; the ends are blank.
bldDesign('dt_slab_60s', { area: 'downtown', w: 290, d: 160, h: 440, weight: 1,
  palette: { wall: ['#cfc8bb', '#bfb8aa', '#d6d2c8', '#a9a49a', '#c8c0ae'], trim: ['#2f3234', '#3a3f45', '#55504b'], roof: ['#5a5c60', '#4a4744'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, x0 = -hw + 8, x1 = hw - 8, z0 = -hd + 4, z1 = hd - 56, yL = 40, yT = 420, yM = 440;
    // the plaza: granite paving a step up, planters with trees, a sculpture and three flagpoles
    K.box(-hw + 0.5, 0, z1, hw - 0.5, 2.5, hd - 2, '#9c968c', 0, 'b');
    K.box(-hw * 0.3, 0, hd - 2, hw * 0.3, 1.2, hd + 3, '#9c968c', 0, 'b');
    for (const s of [-1, 1]) { B.planter(K, s * hw * 0.62 - 26, hd - 38, s * hw * 0.62 + 26, hd - 18, 6); B.tree(K, s * hw * 0.62 - 12, hd - 28, 9, 1.1); B.tree(K, s * hw * 0.62 + 12, hd - 28, 9, 1); }
    K.strut([-12, 2.5, hd - 40], [0, 30, hd - 30], 2.5, '#b8342a'); K.strut([10, 2.5, hd - 22], [0, 30, hd - 30], 2.5, '#b8342a'); K.strut([0, 30, hd - 30], [6, 44, hd - 36], 2.5, '#b8342a');
    for (const x of [-26, 0, 26]) K.flag(x + hw * 0.3, hd - 8, 2.5, 46, x ? [40, 60, 140] : [190, 40, 50]);
    // the lobby: glass walls set in under the slab, the columns standing free in front of them
    B.walls(K, x0 + 12, z0 + 12, x1 - 12, z1 - 12, 2.5, yL, ['#22303a', FACADE.curtain], ['#22303a', FACADE.curtain], ['#22303a', FACADE.curtain]);
    for (let k = 0; k <= 8; k++) { const x = x0 + 4 + (x1 - x0 - 8) * k / 8; for (const z of [z0 + 4, z1 - 4]) K.box(x - 3.5, 2.5, z - 3.5, x + 3.5, yL, z + 3.5, 'wall:0.95', 0, 'tb'); }
    K.cap(K.rect((x1 - x0) / 2, (z1 - z0) / 2, 0, (z1 + z0) / 2), yL, 'wall:0.7', false);
    K.box(-30, yL - 8, z1 - 12, 30, yL - 6, z1 + 14, 'wall:0.9');
    K.panel('front', 0, yL - 6, 40, 4, z1 + 0.5, 'trim:0.5');
    // the slab: ribbon windows on the long faces, plain ends, thin mullion fins on the front
    B.walls(K, x0, z0, x1, z1, yL, yT, ['wall', FACADE.ribbon], ['wall:0.92', FACADE.plain], ['wall', FACADE.ribbon]);
    for (let k = 1; k < 14; k++) { const x = x0 + (x1 - x0) * k / 14; K.box(x - 0.7, yL, z1, x + 0.7, yT, z1 + 1.6, 'wall:1.08', 0, 'nbt'); }
    // the machinery floor: louvres, set in a little, and a cap
    B.walls(K, x0 + 6, z0 + 6, x1 - 6, z1 - 6, yT, yM, ['wall:0.75', FACADE.ind], ['wall:0.75', FACADE.ind], ['wall:0.75', FACADE.ind]);
    K.cap(K.rect((x1 - x0) / 2, (z1 - z0) / 2, 0, (z1 + z0) / 2), yT, 'roof');
    K.cap(K.rect((x1 - x0) / 2 - 6, (z1 - z0) / 2 - 6, 0, (z1 + z0) / 2), yM, 'roof:0.9');
    K.box(x0, yM, z0, x1, yM + 3, z1, 'wall:1.04', 0, 'b');
    K.box(x0 + 8, yM + 3, z0 + 8, x0 + 30, yM + 12, z0 + 24, [[96, 98, 100], [140, 142, 144]], 0, 'b');
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, x0 = -hw + 8, x1 = hw - 8, z0 = -hd + 4, z1 = hd - 56;
    B.lowBox(K, x0 + 12, z0 + 12, x1 - 12, z1 - 12, 0, 40, '#22303a', FACADE.curtain);
    B.lowBox(K, x0, z0, x1, z1, 40, 420, 'wall', FACADE.ribbon, 'roof');
    B.lowBox(K, x0 + 6, z0 + 6, x1 - 6, z1 - 6, 420, 440, 'wall:0.75', FACADE.ind, 'roof');
    K.box(-hw, 0, z1, hw, 2.5, hd - 2, '#9c968c', 0, 'b');
  } });

// 1980s postmodern office tower: red or pink granite and reflective glass. A granite base with an arched
// two-storey entrance, then glass recessed between four granite corner towers banded every few floors, two
// setbacks near the top and a pyramid roof with a finial.
bldDesign('dt_pomo', { area: 'downtown', w: 230, d: 150, h: 360, weight: 1,
  palette: { wall: ['#7a4c43', '#a0705e', '#8e8478', '#b59a86', '#6e6a66', '#c2a690'], trim: ['#3a4a55', '#2f3a42', '#4a5f66', '#44545c'], roof: ['#4f6f66', '#3d3f42', '#5a5c60', '#6b5a4a'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, yB = 40, yS = 320, yS2 = 340, yR = 360, c = 34, g = 8;
    // the base: polished granite with a dark plinth, an arched entrance in the middle, shop windows
    K.ring(K.rect(hw, hd), 0, yB, 'wall', FACADE.plain);
    K.box(-hw + 0.5, 0, hd - 1, hw - 0.5, 3, hd + 1, 'wall:0.6', 0, 'n');
    K.box(-28, 0, hd, 28, 54, hd + 6, 'wall:1.08', 0, 'n');
    K.panel('front', 0, 3, 38, 30, hd + 6, 'trim', 3, true);
    K.panels('front', -8, 8, 2, 3, 12, 22, hd + 6.6, B.DOOR);
    K.panels('front', -hw * 0.66, -hw * 0.38, 2, 6, hw * 0.22, 26, hd, B.G, 3);
    K.panels('front', hw * 0.38, hw * 0.66, 2, 6, hw * 0.22, 26, hd, B.G, 3);
    K.box(-hw + 0.5, yB - 2, hd - 1, hw - 0.5, yB + 2, hd + 2.5, 'wall:1.1', 0, 'n');
    // the shaft: glass set back between four granite corner towers
    B.walls(K, -hw + c, -hd + g, hw - c, hd - g, yB, yS, ['trim', FACADE.curtain], null, ['trim', FACADE.curtain]);
    B.walls(K, -hw + g, -hd + c, hw - g, hd - c, yB, yS, null, ['trim', FACADE.curtain], null);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const r = K.rect(c / 2, c / 2, sx * (hw - c / 2), sz * (hd - c / 2));
      K.ring(r, yB, yS2, 'wall', FACADE.punched); K.cap(r, yS2, 'wall:0.8');
      for (let y = yB + 40; y < yS2; y += 60) K.band(r, y, 2, 0.8, 'wall:1.12');
    }
    K.cap(K.rect(hw - g, hd - g), yS, 'roof:0.8');
    // the setbacks: a granite storey banded in glass, then the pyramid
    const r1 = K.rect(hw - c, hd - c);
    K.ring(r1, yS, yR, 'wall:0.95', FACADE.ribbon);
    K.band(r1, yR - 2, 2, 1.5, 'wall:1.1');
    K.pyramid(K.rect(hw - c - 4, hd - c - 4), yR, 64, 'roof');
    K.cyl(0, yR + 64, 0, 1.4, 16, '#c8a650', 6);
  },
  low: K => {
    const { hw, hd } = K;
    STL_BC.lowBox(K, -hw, -hd, hw, hd, 0, 40, 'wall', FACADE.plain, 'roof');
    STL_BC.lowBox(K, -hw + 8, -hd + 8, hw - 8, hd - 8, 40, 340, 'trim', FACADE.curtain, 'roof');
    STL_BC.lowBox(K, -hw + 34, -hd + 34, hw - 34, hd - 34, 340, 360, 'wall', FACADE.ribbon);
    K.pyramid(K.rect(hw - 38, hd - 38), 360, 64, 'roof');
  } });

// Hotel tower: a slab of rooms with punched windows standing on a three-storey podium of ballrooms, a glass
// lobby behind a porte-cochere canopy, a pool on the podium roof and the hotel's lit name across the top.
bldDesign('dt_hotel', { area: 'downtown', w: 270, d: 160, h: 440, weight: 0.8,
  palette: { wall: ['#d6cfc2', '#c9bda6', '#b8a48a', '#9c8e80', '#a65a3e', '#cfc8bb'], trim: ['#2f3234', '#3a3f45', '#e6dcc6'], roof: ['#4a4744', '#5a5c60'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, yP = 60, yT = 420, yC = 440, tz0 = -hd + 10, tz1 = tz0 + 92, tx = hw - 18;
    // the podium: ballrooms with few windows, a glass lobby across the middle of the front
    B.walls(K, -hw, -hd, hw, hd, 0, yP, null, ['wall:0.9', FACADE.office], ['wall:0.88', FACADE.plain]);
    K.wall([-hw, hd], [-hw * 0.4, hd], 0, yP, 'wall:0.9', FACADE.plain); K.wall([hw * 0.4, hd], [hw, hd], 0, yP, 'wall:0.9', FACADE.plain);
    K.wall([-hw * 0.4, hd - 10], [hw * 0.4, hd - 10], 0, yP, '#2a3a46', FACADE.curtain);
    K.wall([-hw * 0.4, hd], [-hw * 0.4, hd - 10], 0, yP, 'wall:0.85', FACADE.plain); K.wall([hw * 0.4, hd - 10], [hw * 0.4, hd], 0, yP, 'wall:0.85', FACADE.plain);
    K.box(-hw * 0.4, yP - 6, hd - 10, hw * 0.4, yP, hd, 'wall:0.95', 0, 'n');
    for (const s of [-1, 1]) { K.panels('front', s * hw * 0.55, s * hw * 0.88, 3, 10, 14, 28, hd, B.G, 3); K.box(s > 0 ? hw * 0.4 : -hw + 0.5, 44, hd, s > 0 ? hw - 0.5 : -hw * 0.4, 47, hd + 1.5, 'trim', 0, 'n'); }
    // the porte-cochere: a flat canopy on four columns over the drive, lit underneath
    K.box(-hw * 0.36, 26, hd - 10, hw * 0.36, 30, hd + 11, 'trim', 0);
    K.glow(-hw * 0.3, 25.6, hd - 6, hw * 0.3, 26, hd + 8, [255, 230, 180]);
    for (const x of [-hw * 0.32, hw * 0.32]) K.cyl(x, 0, hd + 7, 2.2, 26, 'trim:0.9', 10);
    K.panels('front', -14, 14, 3, 0, 12, 22, hd - 9.4, B.G, 3);
    K.box(-hw * 0.36, 30, hd + 9, hw * 0.36, 35, hd + 11, 'trim:0.8', 0, 'b');
    // the podium roof: paving, a pool with its deck, railings
    K.cap(K.rect(hw, hd), yP, 'roof:1.15');
    B.parapet(K, -hw, -hd, hw, hd, yP, yP + 5, 2, 'wall:0.95');
    K.box(-hw * 0.7, yP, tz1 + 14, -hw * 0.1, yP + 0.8, tz1 + 44, '#3f9cc0', 2);
    K.box(-hw * 0.74, yP, tz1 + 10, -hw * 0.06, yP + 0.4, tz1 + 48, '#d8d0c0');
    for (let k = 0; k < 4; k++) { const x = hw * 0.12 + k * 16; K.cyl(x, yP, tz1 + 30, 0.5, 9, [220, 220, 220], 5); K.cone(x, yP + 9, tz1 + 30, 6, 2.5, '#e0662c', 8); }
    // the slab of rooms, with the stair and lift core standing out on the front
    B.walls(K, -tx, tz0, tx, tz1, yP, yT, ['wall', FACADE.punched], ['wall:0.92', FACADE.punched], ['wall', FACADE.punched]);
    K.box(-16, yP, tz1, 16, yC + 10, tz1 + 4, 'wall:0.84', 0, 'b');
    K.box(-tx, yT, tz0, tx, yC, tz1, 'wall:0.9', 0, 'b');
    K.box(-tx - 0.5, yT - 1, tz0 - 0.5, tx + 0.5, yT + 1, tz1 + 0.5, 'wall:1.08', 0, 'b');
    // the hotel's name, lit, on the crown
    K.glow(-tx * 0.6, yT + 5, tz1 + 0, -tx * 0.15, yT + 15, tz1 + 1.2, [255, 214, 150], true);
    K.box(-tx + 10, yC, tz0 + 10, -tx + 40, yC + 10, tz0 + 30, [[96, 98, 100], [140, 142, 144]], 0, 'b');
    B.unit(K, tx * 0.6, tz0 + 30, yC, 10, 8, 8);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, tz0 = -hd + 10, tz1 = tz0 + 92, tx = hw - 18;
    B.lowBox(K, -hw, -hd, hw, hd, 0, 60, 'wall:0.9', FACADE.office, 'roof');
    B.lowBox(K, -tx, tz0, tx, tz1, 60, 440, 'wall', FACADE.punched, 'roof');
    K.box(-hw * 0.36, 26, hd - 10, hw * 0.36, 34, hd + 11, 'trim');
  } });

// Parking garage: five decks behind horizontal precast spandrel bands with open floors between them, so the
// columns, slabs, parked cars and the tilted ramp show through; shops and the entry lanes with a booth and a
// barrier at street level; light poles and a brick stair tower on the roof deck.
bldDesign('dt_garage', { area: 'downtown', w: 270, d: 150, h: 112, weight: 2,
  palette: { wall: ['#cfc8bb', '#bfb8aa', '#d6d2c8', '#b7ae9e', '#c9c2b2'], trim: ['#8a3e2c', '#2f3234', '#5a5550', '#1f4f8f'], roof: ['#8f8a82', '#9a958c'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, L = [30, 50, 70, 90], yR = 110, ih = hw - 6, id = hd - 6;
    // the decks: a band round each level (its slab and the waist-high wall), columns behind
    for (const y of L) K.band(K.rect(ih, id), y - 1, 8, 6, 'wall');
    K.cap(K.rect(hw, hd), yR, 'roof'); B.walls(K, -hw, -hd, hw, hd, yR - 1, yR, ['wall', 0], ['wall', 0], ['wall', 0]);
    B.parapet(K, -hw, -hd, hw, hd, yR, yR + 7, 6, 'wall');
    for (let k = 0; k <= 7; k++) { const x = -ih + 2 * ih * k / 7; for (const z of [id - 3, -id + 3]) K.box(x - 2.5, 0, z - 2.5, x + 2.5, yR - 1, z + 2.5, 'wall:0.9', 0, 'tb'); }
    for (let k = 1; k < 6; k++) { const z = -id + 2 * id * k / 6; for (const x of [ih - 3, -ih + 3]) K.box(x - 2.5, 0, z - 2.5, x + 2.5, yR - 1, z + 2.5, 'wall:0.9', 0, 'tb'); }
    // the dark core in the middle (shadowed bays) and the ramp, tilted between the decks at one end
    B.lowBox(K, -ih + 40, -id + 40, ih - 40, id - 40, 0, yR - 1, '#38393b', FACADE.plain);
    for (const y of L) B.quad2(K, [ih - 60, y + 7.5, id - 30], [ih - 20, y + 7.5, id - 30], [ih - 20, y + 26, -id + 30], [ih - 60, y + 26, -id + 30], '#8a8680');
    // parked cars along the front and back bays
    const cc = [[150, 40, 40], [40, 60, 110], [200, 200, 200], [40, 40, 44], [140, 140, 150], [90, 110, 80]];
    L.forEach((y, j) => { for (let k = 0; k < 5; k++) { const x = -ih + 30 + k * 34 + (j % 2) * 12, c = cc[(k + j * 2) % cc.length]; K.box(x - 8, y + 7, id - 22, x + 8, y + 12, id - 2, c, 0, 'b'); K.box(x - 6, y + 12, id - 18, x + 6, y + 15.5, id - 7, [40, 48, 56], 3, 'b'); } });
    // street level: shops on the left, the entry and exit lanes on the right with a booth and a barrier
    B.walls(K, -ih, -id, ih, id, 0, 20, null, ['wall:0.9', FACADE.plain], ['wall:0.9', FACADE.plain]);
    K.wall([-hw, hd], [-hw * 0.1, hd], 0, 29, 'wall:0.9', FACADE.plain);
    B.shop(K, -hw + 4, -hw * 0.1 - 4, hd, 24, { bay: 22, door: 1, sign: 4, signC: 'trim' });
    K.box(hw * 0.35 - 7, 0, hd - 26, hw * 0.35 + 7, 16, hd - 14, 'trim', 0, 'b');
    K.box(hw * 0.35 - 7.5, 16, hd - 26.5, hw * 0.35 + 7.5, 17.5, hd - 13.5, 'wall');
    K.box(hw * 0.35 + 7, 9, hd - 20.5, hw * 0.35 + 34, 10, hd - 19.5, [220, 60, 50]);
    K.box(hw * 0.1, 0, hd - 2, hw * 0.1 + 6, 30, hd + 0.01, 'wall:0.95', 0, 'b');
    // the blue P sign standing out over the entrance
    K.box(hw * 0.62 - 1, 32, hd, hw * 0.62 + 1, 58, hd + 9, '#1f4f8f');
    K.panel('right', -(hd + 4.5), 38, 6, 14, hw * 0.62 + 1, [235, 235, 235]);
    K.panel('left', hd + 4.5, 38, 6, 14, hw * 0.62 - 1, [235, 235, 235]);
    // the roof deck: light poles and a brick stair and lift tower in a corner
    for (const [x, z] of [[-ih * 0.5, -id * 0.4], [ih * 0.1, id * 0.35], [ih * 0.55, -id * 0.4]]) { K.cyl(x, yR, z, 0.9, 26, [90, 92, 94], 6); K.box(x - 4, yR + 26, z - 1.5, x + 4, yR + 28, z + 1.5, [60, 62, 64]); }
    K.prism(K.rect(16, 14, -hw + 18, -hd + 16), yR, yR + 30, '#8a4a36', FACADE.plain, '#5a5550');
    K.panel('front', -hw + 18, yR + 4, 10, 22, -hd + 30, B.G, 3);
    K.box(-hw + 2, 0, -hd + 2, -hw + 34, yR, -hd + 30, '#8a4a36', 0, 't');
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K;
    B.lowBox(K, -hw, -hd, hw, hd, 0, 117, 'wall', FACADE.ribbon, 'roof');
    K.box(-hw + 2, 117, -hd + 2, -hw + 34, 140, -hd + 30, '#8a4a36');
  } });

// Modern glass apartments (2010s): nine floors over a shop floor, half in brick or fibre-cement panels with
// big windows and half in glass, with stacked balconies on the glass side; the top floor set back behind a
// roof terrace with a pergola.
bldDesign('dt_glass_apts', { area: 'downtown', w: 200, d: 140, h: 222, weight: 1.2,
  palette: { wall: ['#3d4a52', '#7b6a5a', '#8a4a36', '#c9bda6', '#5a5c60', '#a65a3e'], trim: ['#4a6470', '#3a5260', '#5b7f8c', '#56717d'], roof: ['#3d3f42', '#4a4744'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, yG = 40, yR = 220, yT = 240, xm = -hw * 0.15, zb = -hd + 4;
    // the shop floor: glass all along, a canopy over the residents' door
    B.walls(K, -hw, zb, hw, hd, 0, yG, null, ['#3a3c3e', FACADE.plain], ['#3a3c3e', FACADE.plain]);
    K.wall([-hw, hd - 3], [hw, hd - 3], 0, yG, '#3a3c3e', FACADE.plain);
    B.shop(K, -hw + 2, hw * 0.45, hd - 3, 34, { bay: 26, door: 2, frame: '#2a2a2a' });
    K.panel('front', hw * 0.72, 0, 22, 30, hd - 3, B.G, 3); K.panel('front', hw * 0.72, 0, 10, 22, hd - 2.4, B.DOOR);
    K.box(hw * 0.5, 32, hd - 3, hw - 2, 34, hd + 8, '#2a2a2a');
    // the apartments: panels with big windows on one part, glass on the other
    K.wall([-hw, hd], [xm, hd], yG, yR, 'wall', FACADE.punched); K.wall([xm, hd], [hw, hd], yG, yR, 'trim', FACADE.curtain);
    B.walls(K, -hw, zb, hw, hd, yG, yR, null, ['wall:0.92', FACADE.punched], ['wall:0.9', FACADE.punched]);
    K.box(xm - 2, yG, hd - 1, xm + 2, yT, hd + 1.5, 'wall:1.1', 0, 'b');
    for (let f = 0; f < 9; f++) {
      const y = yG + 20 * f;
      for (const x of [xm + 28, hw - 30]) {
        K.box(x - 18, y - 1.5, hd, x + 18, y, hd + 9, '#d8d8d4');
        K.box(x - 18, y, hd + 8.4, x + 18, y + 8, hd + 9, '#8fb0bc', 3, 'b');
        K.box(x - 18, y + 8, hd + 8, x + 18, y + 8.8, hd + 9.2, '#2a2a2a', 0, 'b');
      }
      if (f) K.box(-hw + 0.5, y - 1, hd, xm - 2, y + 0.6, hd + 1.4, 'wall:1.1', 0, 'n');
    }
    // the roof: the set-back top floor in glass, a terrace in front with a pergola and glass railing
    K.cap(K.rect(hw, (hd - zb) / 2, 0, (hd + zb) / 2), yR, 'roof');
    const r = K.rect(hw - 8, hd * 0.4, 0, -hd * 0.25);
    K.ring(r, yR, yT, 'trim', FACADE.curtain); K.box(-hw + 6, yT, -hd * 0.65 - 2, hw - 6, yT + 2.5, hd * 0.15 + 4, '#2a2a2a');
    K.box(-hw + 0.5, yR, hd - 1, hw - 0.5, yR + 8, hd, '#8fb0bc', 3, 'b');
    for (const s of [-1, 1]) K.box(s > 0 ? hw - 1 : -hw + 0.01, yR, zb + 0.01, s > 0 ? hw - 0.01 : -hw + 1, yR + 8, hd - 1, '#8fb0bc', 3, 'b');
    for (let k = 0; k < 6; k++) { const x = -hw * 0.7 + k * hw * 0.28; K.box(x - 0.8, yR + 18, hd * 0.15, x + 0.8, yR + 19.6, hd - 12, '#6b5240'); }
    for (const x of [-hw * 0.7, hw * 0.7]) K.box(x - 1, yR, hd - 13, x + 1, yR + 18, hd - 11, '#3a3a3a', 0, 'b');
    B.unit(K, hw * 0.5, -hd * 0.5, yT + 2.5, 8, 6, 6);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4;
    B.lowBox(K, -hw, zb, hw, hd, 0, 220, 'wall', FACADE.punched, 'roof');
    B.lowBox(K, -hw + 8, -hd * 0.65, hw - 8, hd * 0.15, 220, 240, 'trim', FACADE.curtain, 'roof');
  } });

// Converted loft (a warehouse turned into apartments): six storeys of buff or red brick with pilasters,
// windows in threes with steel sashes, balconies cut into the old wall, the company's name still painted under
// the parapet, and a new glass penthouse and roof deck set back on top.
bldDesign('dt_loft_conv', { area: 'downtown', w: 200, d: 140, h: 144, weight: 2,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8, n = 5, bw = 2 * hw / n, yR = 144, yP = 152;
    B.walls(K, -hw, zb, hw, hd, 0, yR, ['wall', FACADE.plain], ['wall:0.86', FACADE.plain], ['wall:0.88', FACADE.punched]);
    // street level: a restaurant's glass front with a dark awning, a lobby door
    B.shop(K, -hw + 8, hw * 0.4, hd, 34, { bay: 26, door: 1, awn: '#24262a' });
    K.panel('front', hw * 0.68, 0, 24, 32, hd, B.G, 3); K.panel('front', hw * 0.68, 0, 11, 23, hd + 0.6, B.DOOR);
    K.box(hw * 0.5, 34, hd, hw * 0.86, 36, hd + 7, '#24262a');
    for (let k = 0; k <= n; k++) { const x = clamp(-hw + bw * k, -hw + 3.5, hw - 3.5); K.box(x - 3, 40, hd, x + 3, yR - 8, hd + 2, 'wall:1.04', 0, 'nb'); }
    K.box(-hw + 0.5, 36, hd, hw - 0.5, 40, hd + 2.5, 'trim', 0, 'n');
    // the loft floors: windows in threes, two cut-in balconies in each of two bays
    for (let f = 0; f < 5; f++) {
      const y = 40 + 20 * f;
      for (let k = 0; k < n; k++) {
        const u = -hw + bw * (k + 0.5);
        if ((k === 1 || k === 3) && f > 0 && f < 4) {
          K.panel('front', u, y + 2, bw - 10, 16, hd, '#2a2522');
          K.panel('front', u, y + 3, bw - 18, 13, hd + 0.6, B.G, 3);
          K.box(u - bw / 2 + 5, y + 1, hd, u + bw / 2 - 5, y + 2, hd + 1.4, '#3a3a3a');
          K.box(u - bw / 2 + 5, y + 8, hd + 0.8, u + bw / 2 - 5, y + 9, hd + 1.6, '#1e1e1e', 0, 'n');
        } else {
          K.panels('front', u - bw * 0.25, u + bw * 0.25, 3, y + 4, bw * 0.2, 13, hd, '#24323a', 3);
          K.box(u - bw * 0.42, y + 2.6, hd, u + bw * 0.42, y + 4, hd + 1.4, 'trim', 0, 'n');
        }
      }
    }
    // the painted name band and the parapet
    K.panel('front', 0, yR - 7, hw * 1.7, 6, hd, '#d9cfb8'); K.panel('front', 0, yR - 5.6, hw * 1.4, 3.2, hd + 0.6, '#3a3430');
    K.box(-hw + 0.5, yR - 1, hd - 2, hw - 0.5, yR + 1.5, hd + 3, 'wall:1.08', 0, 'n');
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yP, 2.2, 'wall:0.95');
    // the glass penthouse set back, its deep roof, and a roof deck with a pergola
    const r = K.rect(hw * 0.45, hd * 0.3, hw * 0.25, -hd * 0.3);
    K.ring(r, yR, yR + 22, '#3a4a55', FACADE.curtain); K.box(hw * 0.25 - hw * 0.45 - 4, yR + 22, -hd * 0.6 - 3, hw * 0.7 + 4, yR + 24, -hd * 0.3 + hd * 0.3 + 4, '#2a2a2a');
    K.box(-hw + 10, yR, -10, hw * 0.4, yR + 1.2, hd - 12, '#7a5a40');
    for (let k = 0; k < 5; k++) { const x = -hw + 20 + k * 22; K.box(x - 0.7, yR + 18, -6, x + 0.7, yR + 19.4, hd - 16, '#6b5240'); }
    for (const x of [-hw + 20, -hw + 108]) for (const z of [-6, hd - 16]) K.box(x - 1, yR + 1.2, z - 1, x + 1, yR + 18, z + 1, '#3a3a3a', 0, 'tb');
    B.ghost(K, 'left', hd * 0.1, 60, hd * 1.2, 56, -hw);
    B.fire(K, -hw * 0.4, hw * 0.1, zb, 40, 20, 5);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 8;
    B.lowBox(K, -hw, zb, hw, hd, 0, 150, 'wall', FACADE.punched, 'roof');
    B.lowBox(K, -hw * 0.2, -hd * 0.6, hw * 0.7, 0, 150, 166, '#3a4a55', FACADE.curtain, '#2a2a2a');
  } });

// Federal or civic mid-rise (1930s to 1950s, Market Street and Tucker): stripped classical limestone. A tall
// bronze-doored entrance up a flight of steps, then twelve floors of narrow windows in continuous slots
// between close-set piers, a plain frieze, a two-storey setback on top and a flagpole.
bldDesign('dt_civic', { area: 'downtown', w: 260, d: 150, h: 300, weight: 0.8,
  palette: { wall: ['#d8cfbd', '#cfc6b2', '#c2b8a4', '#e0d8c6', '#bfb39c'], trim: ['#9e9482', '#8a8478', '#6e6a66'], roof: ['#55504b', '#4a4744'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, yB = 60, yA = 260, yR = 300, zf = hd - 3, n = 17, bw = (2 * hw - 24) / n;
    B.walls(K, -hw, -hd, hw, hd, 0, yA, null, ['wall:0.94', FACADE.piers], ['wall:0.94', FACADE.piers]);
    // the base: plain ashlar, a granite plinth, tall square windows and the entrance with its steps
    K.wall([-hw, hd], [hw, hd], 0, yB, 'wall', FACADE.plain);
    K.box(-hw + 0.5, 0, hd, hw - 0.5, 5, hd + 1.2, '#8a8478', 0, 'n');
    K.box(-34, 0, hd, 34, 52, hd + 3, 'wall:1.05', 0, 'n');
    K.panel('front', 0, 3, 52, 44, hd + 3, 'wall:0.7');
    K.panels('front', -16, 16, 3, 3, 12, 24, hd + 3.6, '#5a4228');
    K.panels('front', -16, 16, 3, 30, 12, 14, hd + 3.6, B.G, 3);
    K.panel('front', 0, 48, 50, 3, hd + 3, 'trim');
    for (let k = 0; k < 3; k++) K.box(-30 + k * 3, k * 1.6, hd + 3, 30 - k * 3, (k + 1) * 1.6, hd + 11 - k * 2.6, '#bcb3a2', 0, 'b');
    for (const s of [-1, 1]) K.panels('front', s * hw * 0.42, s * hw * 0.85, 4, 12, 13, 32, hd, B.G, 3);
    K.box(-hw + 0.5, yB - 3, hd - 3, hw - 0.5, yB, hd + 2, 'wall:1.06', 0, 'n');
    // the shaft: close-set piers with narrow windows and dark spandrels in the slots between them
    K.wall([-hw, zf], [hw, zf], yB, yA, 'trim:0.9', FACADE.plain);
    for (let k = 0; k <= n; k++) { const x = -hw + 12 + bw * k; K.box(x - 3, yB, zf, x + 3, yA - 4, hd, 'wall', 0, 'nbt'); }
    K.box(-hw + 0.5, yB, zf, -hw + 9, yA, hd, 'wall', 0, 'nbt'); K.box(hw - 9, yB, zf, hw - 0.5, yA, hd, 'wall', 0, 'nbt');
    for (let f = 0; f < 10; f++) for (let k = 0; k < n; k++) K.panel('front', -hw + 12 + bw * (k + 0.5), yB + f * 20 + 3, bw - 7, 14, zf, B.G, 3);
    K.box(-hw + 0.5, yA - 4, zf, hw - 0.5, yA, hd + 1.5, 'wall:1.08', 0, 'n');
    K.cap(K.rect(hw, hd), yA, 'roof');
    B.parapet(K, -hw, -hd, hw, hd, yA, yA + 6, 2.5, 'wall');
    // the setback top, then a flagpole over the middle
    const r = K.rect(hw - 26, hd - 30, 0, -6);
    K.ring(r, yA, yR, 'wall:0.96', FACADE.piers, yR - 8); K.cap(r, yR, 'roof:0.9');
    K.band(r, yR - 2, 2, 1, 'wall:1.08');
    K.flag(0, hd - 40, yR, 30, [190, 40, 50]);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K;
    B.lowBox(K, -hw, -hd, hw, hd, 0, 260, 'wall', FACADE.piers, 'roof');
    B.lowBox(K, -hw + 26, -hd + 24, hw - 26, hd - 36, 260, 300, 'wall:0.96', FACADE.piers, 'roof');
  } });

// One-storey tavern infill: a narrow brick or painted front with a tall false-front parapet, a big window with
// neon beer signs, a door with a transom, a blade sign sticking out over the sidewalk and lamps over the sign.
bldDesign('dt_tavern', { area: 'downtown', w: 66, d: 100, h: 36, weight: 1,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4, yR = 34, yF = 50;
    B.walls(K, -hw, zb, hw, hd, 0, yR, null, ['wall:0.84', FACADE.plain], ['wall:0.86', FACADE.plain]);
    K.wall([-hw, hd], [hw, hd], 0, yF, 'wall', FACADE.plain);
    K.wall([hw, hd], [hw, hd - 2], yR, yF, 'wall', FACADE.plain); K.wall([-hw, hd - 2], [-hw, hd], yR, yF, 'wall', FACADE.plain);
    K.wall([hw, hd - 2], [-hw, hd - 2], yR, yF, 'wall:0.8', FACADE.plain);
    K.box(-hw, yF, hd - 2.5, hw, yF + 1.5, hd + 0.5, 'trim', 0);
    // the window with neon signs, the door
    // the window: dark frame, glass in three lights, a band of glass block over it, two small neon signs
    K.panel('front', -hw * 0.28, 6, hw * 1.05, 20, hd, '#2a2420');
    K.panel('front', -hw * 0.28, 7, hw * 0.95, 13, hd + 0.6, B.G, 3);
    K.panel('front', -hw * 0.28, 21, hw * 0.95, 4, hd + 0.6, '#9fb0b4');
    for (const x of [-hw * 0.28 - hw * 0.16, -hw * 0.28 + hw * 0.16]) K.box(x - 0.6, 7, hd, x + 0.6, 20, hd + 1.6, '#2a2420', 0, 'n');
    K.glow(-hw * 0.62, 15, hd + 1.4, -hw * 0.5, 16, hd + 1.8, [255, 70, 60], true); K.glow(-hw * 0.62, 12, hd + 1.4, -hw * 0.6, 16, hd + 1.8, [255, 70, 60], true);
    K.glow(-hw * 0.1, 13, hd + 1.4, hw * 0.06, 13.8, hd + 1.8, [80, 160, 255], true); K.glow(-hw * 0.1, 16, hd + 1.4, hw * 0.06, 16.8, hd + 1.8, [80, 160, 255], true);
    K.box(-hw + 2, 5, hd, hw * 0.28, 6, hd + 1.6, 'trim', 0, 'n');
    K.panel('front', hw * 0.62, 0, 11, 22, hd, B.DOOR); K.panel('front', hw * 0.62, 23, 11, 5, hd, B.G2, 3);
    K.panel('front', hw * 0.62, 3, 6, 14, hd + 0.6, B.G, 3);
    // the sign band with gooseneck lamps, and the blade sign
    K.box(-hw + 1, 30, hd, hw - 1, 40, hd + 1.2, 'trim:0.8', 0, 'n');
    K.panel('front', 0, 32, hw * 1.5, 6, hd + 1.2, 'trim:1.15');
    for (const x of [-hw * 0.6, 0, hw * 0.6]) { K.box(x - 0.4, 40, hd, x + 0.4, 41, hd + 5, '#222'); K.glow(x - 1.5, 39, hd + 4, x + 1.5, 40, hd + 6, [255, 220, 160]); }
    K.box(hw - 6, 26, hd, hw - 5, 46, hd + 1.5, '#2a2a2a');
    K.box(hw - 7, 26, hd + 1.5, hw - 4, 46, hd + 11, '#8a2a22');
    K.glow(hw - 7.5, 28, hd + 2.5, hw - 3.5, 29, hd + 10, [255, 190, 90], true); K.glow(hw - 7.5, 43, hd + 2.5, hw - 3.5, 44, hd + 10, [255, 190, 90], true);
    // the roof: an air unit and vent pipes
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yR + 4, 1.5, 'wall:0.9');
    B.unit(K, 0, zb + 30, yR, 8, 7, 7);
    K.cyl(-hw * 0.5, yR, zb + 12, 1, 8, [90, 90, 90], 6);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4;
    B.lowBox(K, -hw, zb, hw, hd - 2, 0, 38, 'wall:0.9', FACADE.plain, 'roof');
    K.box(-hw, 0, hd - 2, hw, 51, hd, 'wall');
  } });

// 1920s "taxpayer": a two-storey block of three shops with offices over them, trimmed in cream terra cotta: a
// coping with shields over each shop, a raised centre on the parapet, metal windows in groups of four.
bldDesign('dt_taxpayer', { area: 'downtown', w: 150, d: 110, h: 62, weight: 1.3,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4, yR = 60, yP = 66, n = 3, bw = 2 * hw / n;
    K.wall([-hw, hd], [hw, hd], yR, yP, 'wall', FACADE.plain);
    B.walls(K, -hw, zb, hw, hd, 0, yR, ['wall', FACADE.plain], ['wall:0.86', FACADE.plain], ['wall:0.86', FACADE.punched]);
    const awn = ['#7a2a24', '#2f4a3a', '#1f3a5f'];
    for (let k = 0; k < n; k++) {
      const x0 = -hw + bw * k + 4, x1 = -hw + bw * (k + 1) - 4, u = (x0 + x1) / 2;
      B.shop(K, x0, x1, hd, 32, { bay: 16, door: 1, awn: awn[k], awnD: 10 });
      // the office windows above: four metal casements in a terra cotta frame
      K.box(x0 + 3, 39, hd, x1 - 3, 56, hd + 1, 'trim', 0, 'n');
      K.panels('front', u - bw * 0.27, u + bw * 0.27, 4, 41, bw * 0.15, 13, hd + 1, '#26323c', 3);
      K.box(u - 5, yP + 1, hd - 2, u + 5, yP + 9, hd + 0.5, 'trim', 0);
    }
    for (let k = 0; k <= n; k++) { const x = clamp(-hw + bw * k, -hw + 2.5, hw - 2.5); K.box(x - 2.5, 0, hd, x + 2.5, 38, hd + 2, 'trim', 0, 'nb'); }
    K.box(-hw + 0.5, 34, hd, hw - 0.5, 38, hd + 2.2, 'trim', 0, 'n');
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yP, 2, 'wall');
    K.box(-hw, yP, hd - 2.6, hw, yP + 1.4, hd + 0.6, 'trim', 0);
    K.box(-hw * 0.22, yP + 1.4, hd - 2.6, hw * 0.22, yP + 10, hd - 0.5, 'wall', 0, 'b'); K.box(-hw * 0.22 - 1, yP + 10, hd - 3, hw * 0.22 + 1, yP + 11.4, hd + 0.5, 'trim');
    B.unit(K, -hw * 0.4, zb + 30, yR, 8, 6, 7); B.unit(K, hw * 0.4, zb + 34, yR, 7, 6, 7);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4;
    B.lowBox(K, -hw, zb, hw, hd, 0, 66, 'wall', FACADE.office, 'roof');
    K.box(-hw, 30, hd, hw, 38, hd + 9, 'trim');
  } });

// Corner tavern and flats: three storeys of brick on a street corner. The shop floor's two front corners are cut
// off at an angle with a door in each and a cast-iron column holding up the square corner above; shop windows
// wrap round onto the side street; a bay window over the front, a bracketed cornice on the front and both sides.
bldDesign('dt_corner_bar', { area: 'downtown', role: 'corner', w: 116, d: 130, h: 80, weight: 1,
  make: K => {
    const B = STL_BC, { hd } = K, hw = K.hw - 4, zb = -hd + 4, yG = 40, yR = 80, yP = 86, c = 12;
    // upper floors: a plain box with windows on all sides
    B.walls(K, -hw, zb, hw, hd, yG, yR, ['wall', FACADE.plain], ['wall', FACADE.punched], ['wall:0.88', FACADE.punched]);
    // the shop floor: corners cut off, glass and doors on the cuts, shop windows round the side
    const G = [[-hw + c, hd], [hw - c, hd], [hw, hd - c], [hw, zb], [-hw, zb], [-hw, hd - c]];
    K.ring(G, 0, yG, 'wall:0.95', FACADE.plain);
    K.cap([[hw - c, hd], [hw, hd], [hw, hd - c]], yG, 'wall:0.7', false); K.cap([[-hw, hd], [-hw + c, hd], [-hw, hd - c]], yG, 'wall:0.7', false);
    for (const s of [-1, 1]) {
      const a = [s * (hw - c), hd], b = [s * hw, hd - c];
      B.dpanel(K, a, b, 0.15, 0.85, 0, 24, B.DOOR); B.dpanel(K, a, b, 0.25, 0.75, 3, 18, B.G, 3, 1.2); B.dpanel(K, a, b, 0.1, 0.9, 26, 34, B.G2, 3);
      K.cyl(s * (hw - 1.8), 0, hd - 1.8, 1.6, yG, B.IRON, 8); K.box(s * (hw - 1.8) - 2.4, 0, hd - 4.2, s * (hw - 1.8) + 2.4, 3, hd + 0.6, B.IRON);
      K.panels(s > 0 ? 'right' : 'left', s > 0 ? -(hd - c - 26) : hd - c - 26, s > 0 ? -(hd - c - 26) : hd - c - 26, 1, 5, 36, 26, s * hw, B.G, 3);
      K.box(s > 0 ? hw - 0.01 : -hw - 1.4, 4, hd - c - 46, s > 0 ? hw + 1.4 : -hw + 0.01, 5, hd - c - 6, B.IRON);
    }
    K.panel('front', 0, 5, 2 * hw - 2 * c - 6, 26, hd, B.G, 3);
    K.box(-hw + c, 4, hd, hw - c, 5, hd + 1.4, B.IRON, 0, 'n');
    K.box(-hw - 0.5, 34, zb, hw + 0.5, 40, hd + 0.5, 'trim', 0, 'b');
    K.panel('front', 0, 35, 2 * hw - 10, 4, hd + 0.5, 'trim:1.15');
    // windows above and the bay window over the middle
    for (const s of [-1, 1]) B.rows(K, s * hw * 0.68, s * hw * 0.68, 1, 40, 20, 2, 10, 14, hd, { sill: 'trim', head: 'trim', wb: 3 });
    K.box(-hw * 0.38, 44, hd, hw * 0.38, 76, hd + 6, 'wall:0.95', 0, 'n');
    K.box(-hw * 0.38 - 1, 76, hd, hw * 0.38 + 1, 78, hd + 7, 'trim', 0, 'n');
    B.rows(K, -hw * 0.22, hw * 0.22, 2, 40, 20, 2, hw * 0.28, 12, hd + 6, { wb: 7 });
    // the cornice round the front and both sides, the parapet
    B.cornice(K, -hw - 3.5, hw + 3.5, hd - 2, hd + 6, yR - 3, 4, 'trim', 12);
    for (const s of [-1, 1]) K.box(s > 0 ? hw - 0.01 : -hw - 3.5, yR - 3, zb, s > 0 ? hw + 3.5 : -hw + 0.01, yR + 1, hd - 2, 'trim', 0, s > 0 ? 'w' : 'e');
    K.cap(K.rect(hw, (hd - zb) / 2, 0, (hd + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yP, 2, 'wall:0.95');
    B.unit(K, 0, zb + 30, yR, 8, 6, 7);
  },
  low: K => {
    const B = STL_BC, { hd } = K, hw = K.hw - 4, zb = -hd + 4;
    B.lowBox(K, -hw, zb, hw, hd, 0, 86, 'wall', FACADE.punched, 'roof');
    K.box(-hw - 3, 77, zb, hw + 3, 81, hd + 6, 'trim');
  } });

// Corner bank (1910s to 20s): six storeys of limestone with both front corners cut off full height. The banking
// hall's tall arched windows at street level, the door on the corner between two columns under an entablature,
// punched windows above, a deep cornice and a balustraded parapet.
bldDesign('dt_corner_bank', { area: 'downtown', role: 'corner', w: 160, d: 150, h: 144, weight: 1,
  palette: { wall: ['#d8cfbd', '#cfc6b2', '#c9bfa8', '#b8ad96', '#c8b89c'], trim: ['#9e9482', '#8a8478', '#bdb29c'], roof: ['#55504b', '#4a4744'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, h2 = hw - 5, zb = -hd + 4, c = 22, yB = 44, yR = 144, yP = 152;
    const O = [[-h2 + c, hd], [h2 - c, hd], [h2, hd - c], [h2, zb], [-h2, zb], [-h2, hd - c]];
    K.ring(O, 0, yB, 'wall:0.92', FACADE.plain); K.ring(O, yB, yR, 'wall', FACADE.punched, yR - 10);
    K.cap(O, yR + 0.6, 'roof');
    K.band(O, 0, 4, 0.8, '#8a8478'); K.band(O, yB - 3, 3, 1.5, 'wall:1.08'); K.band(O, yR - 14, 2, 1, 'wall:1.06');
    // the banking hall's arched windows on the front and sides
    K.panels('front', -h2 + c + 14, h2 - c - 14, 3, 7, 16, 26, hd, B.G, 3, true);
    for (const s of ['left', 'right']) K.panels(s, s === 'left' ? -hd + 30 : -(hd - c - 16), s === 'left' ? hd - c - 16 : hd - 30, 4, 7, 16, 26, s === 'left' ? -h2 : h2, B.G, 3, true);
    // the corner doors: columns and an entablature on each cut corner
    for (const s of [-1, 1]) {
      const a = [s * (h2 - c), hd], b = [s * h2, hd - c], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = s * 0.707, nz = 0.707;
      B.dpanel(K, a, b, 0.25, 0.75, 4, 30, '#4a3a26', 0, 0.8); B.dpanel(K, a, b, 0.32, 0.68, 6, 26, B.G, 3, 1.4);
      for (const t of [0.12, 0.88]) { const x = a[0] + (b[0] - a[0]) * t + nx * 3.5, z = a[1] + (b[1] - a[1]) * t + nz * 3.5; K.column(x, z, 2.4, 4, 38, 'wall:1.06', true); }
      K.seg(a[0] + nx * 3, a[1] + nz * 3, b[0] + nx * 3, b[1] + nz * 3, 3.6, 38, 44, 'wall:1.1');
    }
    // the cornice and the balustrade
    K.band(O, yR - 4, 4, 5, 'wall:1.1');
    B.rim(K, K.grow(O, -0.6), yR, yP - 2, 1.2, 'wall:1.04'); B.rim(K, O, yP - 2, yP, 1.8, 'wall:1.1');
    K.prism(K.rect(16, 12, 0, zb + 30), yR, yR + 16, 'wall:0.9', FACADE.plain, 'roof:0.9');
    K.flag(0, hd - 30, yR, 26, [190, 40, 50]);
  },
  low: K => {
    const { hw, hd } = K, h2 = hw - 5, zb = -hd + 4, c = 22;
    const O = [[-h2 + c, hd], [h2 - c, hd], [h2, hd - c], [h2, zb], [-h2, zb], [-h2, hd - c]];
    K.ring(O, 0, 150, 'wall', FACADE.punched); K.cap(O, 150, 'roof');
  } });

// Old brick church (1860s to 1890s Gothic Revival): a steep slate roof over a nave lit by tall pointed windows
// between buttresses, a rose window over the arched front door, a square bell tower at one front corner with
// pinnacles and a tall spire, and a lower chancel behind.
bldDesign('dt_church', { area: 'downtown', role: 'big', w: 130, d: 165, h: 120,
  make: K => {
    const B = STL_BC, { hw, hd } = K, tw = 22, tx = -hw + tw, nx0 = -hw + 2 * tw, nx1 = hw - 4, nc = (nx0 + nx1) / 2, nw = (nx1 - nx0) / 2;
    const zf = hd - 12, z0 = -hd + 50, yE = 66, yRg = yE + nw * 0.95;
    // the nave: brick walls with buttresses and pointed windows, its steep roof and the stone-trimmed front gable
    B.walls(K, nx0, z0, nx1, zf, 0, yE, ['wall', FACADE.plain], ['wall:0.92', FACADE.plain], ['wall:0.9', FACADE.plain]);
    B.gable(K, nc, nw, z0, zf, yE, yRg - yE, 'roof', 'wall', 3);
    K.box(nx0, 0, zf, nx1, 4, zf + 1.4, 'trim', 0, 'n');
    const nb = 6;
    for (let k = 0; k <= nb; k++) {
      const z = z0 + (zf - z0) * k / nb;
      for (const s of [-1, 1]) {
        const x = s < 0 ? nx0 : nx1;
        K.box(s < 0 ? x - 4 : x, 0, z - 3, s < 0 ? x : x + 4, yE - 12, z + 3, 'wall:0.96', 0, s < 0 ? 'eb' : 'wb');
        K.box(s < 0 ? x - 4.4 : x, yE - 12, z - 3.4, s < 0 ? x : x + 4.4, yE - 10, z + 3.4, 'trim', 0, s < 0 ? 'e' : 'w');
        if (k < nb) K.panel(s < 0 ? 'left' : 'right', s < 0 ? z + (zf - z0) / nb / 2 : -(z + (zf - z0) / nb / 2), 14, 9, 32, x, B.G, 3, true);
      }
    }
    // the front: a pointed door in a stone surround, a rose window, steps
    K.box(nc - 16, 0, zf, nc + 16, 38, zf + 3, 'trim', 0, 'n');
    K.panel('front', nc, 0, 22, 24, zf + 3, '#4a3020', 0, true);
    K.pediment(nc, zf + 4, 18, 38, 12, 4, 'trim');
    B.disc(K, nc, yE + 8, 15, zf + 1.4, 'trim', 0, 16); B.disc(K, nc, yE + 8, 12, zf + 2, B.G, 3, 16);
    for (let k = 0; k < 3; k++) K.box(nc - 22 + k * 2, k * 1.6, zf + 3 + 8 - k * 2.6, nc + 22 - k * 2, (k + 1) * 1.6, zf + 11 - k * 2.6, '#a8a196', 0, 'b');
    // the chancel behind, lower
    B.walls(K, nx0 + 14, -hd + 6, nx1 - 14, z0, 0, yE - 14, null, ['wall:0.92', FACADE.plain], ['wall:0.9', FACADE.plain]);
    B.gable(K, nc, nw - 14, -hd + 6, z0, yE - 14, (yRg - yE) * 0.75, 'roof', 'wall:0.9', 2.5);
    K.panels('back', -nc - 10, -nc + 10, 2, 12, 8, 26, -hd + 6, B.G, 3, true);
    // the bell tower and its spire
    const tz = zf - tw + 4, T = K.rect(tw, tw, tx, tz);
    K.ring(T, 0, 136, 'wall', FACADE.plain); K.cap(T, 136, 'roof:0.9');
    K.band(T, 60, 2, 1, 'trim'); K.band(T, 98, 2, 1, 'trim'); K.band(T, 134, 3, 2, 'trim');
    K.panel('front', tx, 0, 14, 24, tz + tw, '#4a3020', 0, true);
    for (const f of ['front', 'left']) K.panel(f, f === 'front' ? tx : tz, 104, 10, 18, f === 'front' ? tz + tw : tx - tw, '#1e1a18', 0, true);
    K.panel('right', -tz, 104, 10, 18, tx + tw, '#1e1a18', 0, true);
    K.panel('front', tx, 70, 7, 18, tz + tw, B.G, 3, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.pyramid(K.rect(3, 3, tx + sx * (tw - 3), tz + sz * (tw - 3)), 136, 18, 'trim');
    K.pyramid(K.ngon(tw * 0.82, 8, tx, tz, Math.PI / 8), 136, 120, 'roof');
    K.cyl(tx, 256, tz, 0.6, 10, '#c8a650', 4);
    K.box(tx - 3.5, 262, tz - 0.6, tx + 3.5, 263.2, tz + 0.6, '#c8a650');
  },
  low: K => {
    const { hw, hd } = K, tw = 22, tx = -hw + tw, nx0 = -hw + 2 * tw, nx1 = hw - 4, nc = (nx0 + nx1) / 2, nw = (nx1 - nx0) / 2, zf = hd - 12, z0 = -hd + 50;
    STL_BC.lowBox(K, nx0, -hd + 6, nx1, zf, 0, 66, 'wall', FACADE.plain);
    K.pediment(nc, zf + 3, nw + 3, 66, nw * 0.95 + 3, zf + hd + 3, 'roof');
    STL_BC.lowBox(K, tx - tw, zf - 2 * tw + 4, tx + tw, zf + 4, 0, 136, 'wall', FACADE.plain, 'roof');
    K.pyramid(K.rect(tw * 0.8, tw * 0.8, tx, zf - tw + 4), 136, 120, 'roof');
  } });

// =====================================================================================================
// CLAYTON
// =====================================================================================================

// =====================================================================================================
// CLAYTON
// =====================================================================================================

// Glass office tower (1980s to 2000s, like the Pierre Laclede Center or The Plaza in Clayton): twenty floors of
// curtain wall on a plan with notched corners, standing on round columns over a two-storey glass lobby, thin
// metal bands every five floors, a set-back glass crown behind a screen with a lit band along its top.
bldDesign('cl_glass_tower', { area: 'clayton', w: 220, d: 170, h: 450, weight: 1.2, palette: STL_BC.GLASS,
  make: K => {
    const B = STL_BC, { hw, hd } = K, a = hw - 6, b = hd - 6, n = 14, yL = 40, yT = 420, yC = 450;
    const S = K.notch(a, b, n), S2 = K.notch(a - 16, b - 16, 10);
    // the lobby: glass set in under the tower, round columns round the tower's edge, a canopy over the door
    K.ring(K.rect(a - 16, b - 16), 0, yL, '#2a3a46', FACADE.curtain);
    K.cap(S, yL, 'trim:0.75', false);
    for (let k = 0; k <= 4; k++) { const x = -a + n + 4 + (2 * a - 2 * n - 8) * k / 4; for (const z of [b - 5, -b + 5]) K.cyl(x, 0, z, 3, yL, 'trim', 8, 0, false); }
    for (let k = 0; k <= 3; k++) { const z = -b + n + 4 + (2 * b - 2 * n - 8) * k / 3; for (const x of [a - 5, -a + 5]) K.cyl(x, 0, z, 3, yL, 'trim', 8, 0, false); }
    K.box(-30, 30, b - 16, 30, 32, hd + 8, 'trim:0.9');
    K.panels('front', -10, 10, 2, 0, 12, 22, b - 15.4, B.G, 3);
    for (const s of [-1, 1]) { B.planter(K, s * (hw - 24) - 14, hd - 10, s * (hw - 24) + 14, hd - 1, 5); B.tree(K, s * (hw - 24), hd - 5.5, 8, 0.9); }
    // the shaft: curtain wall, metal bands, a vertical trim fin up the middle of each face
    K.ring(S, yL, yT, 'wall', FACADE.curtain);
    for (let y = yL + 100; y < yT; y += 100) K.band(S, y, 1.4, 0.6, 'trim');
    K.box(-2.5, yL, b, 2.5, yC - 6, b + 1.6, 'trim', 0, 'b'); K.box(-2.5, yL, -b - 1.6, 2.5, yC - 6, -b, 'trim', 0, 'b');
    K.box(a, yL, -2.5, a + 1.6, yC - 6, 2.5, 'trim', 0, 'b'); K.box(-a - 1.6, yL, -2.5, -a, yC - 6, 2.5, 'trim', 0, 'b');
    K.cap(S, yT, 'roof');
    B.rim(K, S, yT, yT + 4, 0.8, 'trim');
    // the crown: a smaller glass storey, then a screen round the machinery with a lit band along its top
    K.ring(S2, yT, yC, 'wall:1.1', FACADE.curtain); K.cap(S2, yC, 'roof:0.9');
    B.parapet(K, -(a - 24), -(b - 24), a - 24, b - 24, yC, yC + 16, 1.5, 'trim:0.95');
    for (const s of [-1, 1]) K.glow(-(a - 24), yC + 12, s * (b - 24) + (s > 0 ? 0 : -0.8), a - 24, yC + 13.5, s * (b - 24) + (s > 0 ? 0.8 : 0), [210, 235, 255], true);
    B.unit(K, -20, -10, yC, 10, 8, 8); B.unit(K, 22, 8, yC, 9, 8, 8);
  },
  low: K => {
    const { hw, hd } = K, a = hw - 6, b = hd - 6;
    STL_BC.lowBox(K, -a + 16, -b + 16, a - 16, b - 16, 0, 40, '#2a3a46', FACADE.curtain);
    STL_BC.lowBox(K, -a, -b, a, b, 40, 420, 'wall', FACADE.curtain, 'roof');
    STL_BC.lowBox(K, -a + 16, -b + 16, a - 16, b - 16, 420, 466, 'wall', FACADE.curtain, 'roof');
  } });

// Angled glass tower (2010s, like Centene's): dark glass on a plan whose front folds forward to a point, white
// fins down the two front faces, a glass sail rising over the roof at the point, a glass lobby under the fold.
bldDesign('cl_angled_glass', { area: 'clayton', w: 240, d: 170, h: 400, weight: 0.8, palette: STL_BC.GLASS,
  make: K => {
    const B = STL_BC, { hw, hd } = K, yL = 40, yT = 400, yS = 446;
    const P5 = [[-hw + 6, hd - 28], [0, hd - 2], [hw - 6, hd - 28], [hw - 6, -hd + 6], [-hw + 6, -hd + 6]];
    // the lobby, set in, the underside of the tower over it, columns and a canopy at the point
    K.ring(K.grow(P5, -10), 0, yL, '#22303a', FACADE.curtain); K.cap(P5, yL, 'trim:0.75', false);
    for (const p of K.grow(P5, -5)) K.cyl(p[0], 0, p[1], 3.2, yL, 'trim', 8, 0, false);
    K.box(-34, 30, hd - 34, 34, 32.5, hd + 6, 'trim:0.9');
    K.panels('front', -10, 10, 2, 0, 12, 22, hd - 34, B.G, 3);
    // the shaft: glass, white fins down the folded front, a white strip up the fold itself
    K.ring(P5, yL, yT, 'wall', FACADE.curtain); K.cap(P5, yT, 'roof');
    K.ribs([P5[0], P5[1], P5[2]], yL, yT + 6, 13, 1.4, 3.5, 'trim', true);
    K.box(-1.5, yL, hd - 3.6, 1.5, yS, hd + 0.6, 'trim', 0, 'b');
    // the sail: the two front faces carried up past the roof to a point over the fold, braced from behind
    for (const s of [-1, 1]) B.quad2(K, [s * (hw - 6), yT, hd - 28], [0, yT, hd - 2], [0, yS, hd - 2], [0, yS, hd - 2], 'wall:1.15', 3);
    B.quad2(K, [0, yT, hd - 2], [0, yS, hd - 2], [0, yS - 18, hd - 40], [0, yT, hd - 40], 'trim:0.9');
    K.top = Math.max(K.top, yS);
    // the machinery, behind a louvred screen
    K.prism(K.rect(48, 34, 0, -hd * 0.3), yT, yT + 18, 'trim:0.85', FACADE.ind, 'roof:0.85');
  },
  low: K => {
    const { hw, hd } = K, P5 = [[-hw + 6, hd - 28], [0, hd - 2], [hw - 6, hd - 28], [hw - 6, -hd + 6], [-hw + 6, -hd + 6]];
    K.ring(P5, 0, 400, 'wall', FACADE.curtain); K.cap(P5, 400, 'roof');
    for (const s of [-1, 1]) STL_BC.quad2(K, [s * (hw - 6), 400, hd - 28], [0, 400, hd - 2], [0, 446, hd - 2], [0, 446, hd - 2], 'wall:1.15', 3);
  } });

// 1970s precast office: a square tower of dark glass behind deep white precast fins that come down to the
// ground as the columns of an open lobby, and a plain precast band round the machinery floor at the top.
bldDesign('cl_precast_70s', { area: 'clayton', w: 190, d: 170, h: 280, weight: 1,
  palette: { wall: ['#d6cfc0', '#cfc8bb', '#c2b8a6', '#e0dace', '#b8ad9a'], trim: ['#2f3a42', '#26303a', '#3a3f45', '#4a4238'], roof: ['#56636e', '#4e5a66'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, a = hw - 7, b = hd - 7, yL = 40, yT = 260, yC = 280;
    K.ring(K.rect(a - 12, b - 12), 0, yL, '#22303a', FACADE.curtain); K.cap(K.rect(a, b), yL, 'wall:0.75', false);
    K.panels('front', -9, 9, 2, 0, 12, 22, b - 12, B.G, 3);
    K.ring(K.rect(a, b), yL, yT, 'trim', FACADE.curtain); K.cap(K.rect(a, b), yT, 'roof');
    // the fins, and solid corner piers
    K.ribs(K.rect(a, b), 0, yT, 14, 3, 5, 'wall', true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx > 0 ? a - 2 : -a - 5, 0, sz > 0 ? b - 2 : -b - 5, sx > 0 ? a + 5 : -a + 2, yT, sz > 0 ? b + 5 : -b + 2, 'wall:1.04', 0, 't');
    // the machinery band at the top, with a recessed slot of louvres
    const r = K.rect(a + 5.5, b + 5.5);
    K.ring(r, yT, yC, 'wall', FACADE.plain); K.cap(r, yC, 'roof'); K.cap(r, yT, 'wall:0.7', false);
    for (const f of ['front', 'back']) K.panel(f, 0, yT + 6, 2 * a - 20, 6, f === 'front' ? b + 5.5 : -(b + 5.5), '#3a3c3e');
    K.prism(K.rect(30, 24), yC, yC + 14, 'wall:0.9', FACADE.plain, 'roof:0.9');
    for (const s of [-1, 1]) B.planter(K, s * 50 - 16, hd - 1.5, s * 50 + 16, hd + 5, 4);
  },
  low: K => {
    const { hw, hd } = K, a = hw - 7, b = hd - 7;
    STL_BC.lowBox(K, -a + 12, -b + 12, a - 12, b - 12, 0, 40, '#22303a', FACADE.curtain);
    STL_BC.lowBox(K, -a - 5, -b - 5, a + 5, b + 5, 40, 260, 'wall', FACADE.piers);
    STL_BC.lowBox(K, -a - 5.5, -b - 5.5, a + 5.5, b + 5.5, 260, 280, 'wall', FACADE.plain, 'roof');
  } });

// Mid-rise office (1990s): five floors of tan brick with ribbon windows over a bank's glass shop floor, and a
// glass corner a floor taller than the rest; a canopy over the bank door.
bldDesign('cl_midrise', { area: 'clayton', w: 240, d: 160, h: 140, weight: 1.5,
  make: K => {
    const B = STL_BC, { hw, hd } = K, gx = hw - 60, gz = hd - 60, yG = 40, yR = 140, yP = 146, yG2 = 162, gl = '#4c6e7c';
    // street level: the bank's glass front under a sign band; plain walls behind
    B.walls(K, -hw, -hd, gx, hd, 0, yG, ['wall:0.9', FACADE.plain], ['wall:0.9', FACADE.plain], ['wall:0.9', FACADE.plain]);
    B.walls(K, gx, -hd, hw, gz, 0, yG, null, ['wall:0.9', FACADE.plain], ['wall:0.9', FACADE.plain]);
    B.shop(K, -hw + 4, gx - 4, hd, 32, { bay: 26, door: 3, sign: 6, signC: 'trim:0.9', frame: '#3a3c3e' });
    K.box(-hw * 0.2 - 22, 30, hd, -hw * 0.2 + 22, 32, hd + 10, '#3a3c3e');
    // the brick floors with ribbon windows
    B.walls(K, -hw, -hd, gx, hd, yG, yR, ['wall', FACADE.ribbon], ['wall:0.95', FACADE.ribbon], ['wall:0.95', FACADE.ribbon]);
    B.walls(K, gx, -hd, hw, gz, yG, yR, null, ['wall:0.95', FACADE.ribbon], ['wall:0.95', FACADE.ribbon]);
    K.box(-hw + 0.5, yG - 2, hd, gx, yG, hd + 1.5, 'wall:1.1', 0, 'n');
    K.cap(K.rect((gx + hw) / 2, hd, (gx - hw) / 2, 0), yR, 'roof'); K.cap(K.rect(30, (gz + hd) / 2, gx + 30, (gz - hd) / 2), yR, 'roof');
    B.parapet(K, -hw, -hd, gx, hd, yR, yP, 2, 'wall:1.05');
    B.parapet(K, gx, -hd, hw, gz, yR, yP - 0.3, 2, 'wall:1.05');
    // the glass corner, rising a floor higher, with its own thin roof
    B.walls(K, gx, gz, hw, hd, 0, yG2, [gl, FACADE.curtain], [gl, FACADE.curtain], null);
    K.box(gx - 2, yG2, gz - 2, hw - 0.5, yG2 + 2.5, hd + 2, 'trim');
    for (let y = yG; y < yG2; y += 20) K.box(gx + 0.5, y - 0.6, hd, hw - 0.5, y + 0.6, hd + 1, 'trim:0.9', 0, 'n');
    B.unit(K, -hw * 0.5, -hd * 0.3, yR, 10, 8, 8); B.unit(K, -hw * 0.1, -hd * 0.4, yR, 9, 7, 8);
  },
  low: K => {
    const B = STL_BC, { hw, hd } = K, gx = hw - 60, gz = hd - 60;
    B.lowBox(K, -hw, -hd, gx, hd, 0, 146, 'wall', FACADE.ribbon, 'roof');
    B.lowBox(K, gx, -hd, hw, gz, 0, 146, 'wall', FACADE.ribbon, 'roof');
    B.lowBox(K, gx, gz, hw, hd, 0, 164, '#4c6e7c', FACADE.curtain, 'trim');
  } });

// Condo tower (2000s, like The Plaza residences): twenty floors of glass in a pale precast frame, with
// balconies wrapping both front corners on every floor, a two-storey lobby, a set-back penthouse floor behind a
// roof terrace with a pergola.
bldDesign('cl_condo', { area: 'clayton', w: 190, d: 160, h: 400, weight: 1, palette: STL_BC.GLASS,
  make: K => {
    const B = STL_BC, { hw, hd } = K, a = hw - 10, b = hd - 16, yL = 40, yT = 400, yC = 420, rail = '#9ab8c4';
    K.ring(K.rect(a - 8, b - 8), 0, yL, '#2a3a46', FACADE.curtain); K.cap(K.rect(a, b), yL, 'trim:0.75', false);
    K.panels('front', -9, 9, 2, 0, 12, 22, b - 8, B.G, 3);
    K.box(-26, 30, b - 8, 26, 32, b + 12, 'trim');
    for (const s of [-1, 1]) { B.planter(K, s * (a - 20) - 14, b + 2, s * (a - 20) + 14, b + 12, 5); B.tree(K, s * (a - 20), b + 7, 8, 0.9); }
    // the frame: corner piers and a pier up the middle of the front, the glass between
    K.ring(K.rect(a, b), yL, yT, 'wall', FACADE.curtain); K.cap(K.rect(a, b), yT, 'roof');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx > 0 ? a - 4 : -a - 2, 0, sz > 0 ? b - 4 : -b - 2, sx > 0 ? a + 2 : -a + 4, yT + 6, sz > 0 ? b + 2 : -b + 4, 'trim', 0, 'b');
    K.box(-4, yL, b - 1, 4, yC + 6, b + 2, 'trim', 0, 'b');
    // the wrap-round balconies, every floor
    for (let f = 1; f < 18; f++) {
      const y = yL + f * 20;
      for (const s of [-1, 1]) {
        const xo = s * (a + 8), xi = s * (a - 64), x0 = Math.min(xo, xi), x1 = Math.max(xo, xi);
        K.box(x0, y - 1.4, b + 2, x1, y, b + 9, 'trim:1.05');
        K.box(s > 0 ? a + 2 : -a - 8, y - 1.4, b - 52, s > 0 ? a + 8 : -a - 2, y, b + 2, 'trim:1.05', 0, s > 0 ? 'ws' : 'es');
        K.box(x0, y, b + 8.4, x1, y + 8, b + 9, rail, 3, 'b');
        K.box(s > 0 ? a + 7.4 : -a - 8, y, b - 52, s > 0 ? a + 8 : -a - 7.4, y + 8, b + 8.4, rail, 3, 'bs');
      }
    }
    // the penthouse floor, set back, its terrace railing and pergola
    const r = K.rect(a - 22, b - 22, 0, -10);
    K.ring(r, yT, yC, 'wall:1.1', FACADE.curtain); K.box(-a + 18, yC, -b + 8, a - 18, yC + 2.5, b - 8, 'trim');
    K.box(-a + 4, yT, b + 1.4, a - 4, yT + 8, b + 2, rail, 3, 'b');
    for (let k = 0; k < 6; k++) { const x = -a * 0.6 + k * a * 0.24; K.box(x - 0.7, yT + 18, b - 30, x + 0.7, yT + 19.4, b - 2, '#7a5a40'); }
    for (const x of [-a * 0.6, a * 0.6]) K.box(x - 1, yT, b - 3, x + 1, yT + 18, b - 1, '#3a3a3a', 0, 'tb');
    B.unit(K, 0, -b + 16, yC + 2.5, 9, 7, 7);
  },
  low: K => {
    const { hw, hd } = K, a = hw - 10, b = hd - 16;
    STL_BC.lowBox(K, -a, -b, a, b, 0, 400, 'wall', FACADE.curtain, 'roof');
    K.box(-a - 2, 40, b, a + 2, 400, b + 9, 'trim', 0, 'b');
    STL_BC.lowBox(K, -a + 22, -b + 12, a - 22, b - 32, 400, 420, 'wall', FACADE.curtain, 'trim');
  } });

// Hotel (like the Ritz-Carlton on Carondelet Plaza): a beige stone slab of rooms with projecting end bays and a
// slate mansard with dormers, over a podium with a porte-cochere and a roof garden.
bldDesign('cl_hotel', { area: 'clayton', w: 250, d: 170, h: 290, weight: 0.7,
  palette: { wall: ['#d6cfc0', '#cfc4b0', '#e0d6c2', '#c2b49a'], trim: ['#7a4c43', '#5a5550', '#9c8e80'], roof: ['#3d4852', '#4a4744', '#56636e'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, zp = hd - 36, tz0 = -hd + 8, tz1 = tz0 + 80, tx = hw - 12, yP = 40, yT = 290, yM = 320, mz = (tz0 + tz1) / 2;
    // the podium, the drive under the porte-cochere in front of it
    B.walls(K, -hw, -hd, hw, zp, 0, yP, ['wall:0.95', FACADE.punched], ['wall:0.92', FACADE.punched], ['wall:0.9', FACADE.plain]);
    K.panel('front', 0, 0, 60, 30, zp, '#2a3a46', 3); K.panels('front', -12, 12, 2, 0, 12, 22, zp + 0.6, B.DOOR);
    K.cap(K.rect(hw, (zp + hd) / 2, 0, (zp - hd) / 2), yP, 'roof:1.2');
    B.parapet(K, -hw, -hd, hw, zp, yP, yP + 5, 2, 'wall');
    K.box(-50, 26, zp - 4, 50, 31, hd + 6, 'trim', 0);
    K.glow(-44, 25.6, zp, 44, 26, hd + 2, [255, 226, 170]);
    for (const x of [-46, 46]) K.box(x - 2.5, 0, hd - 2.5, x + 2.5, 26, hd + 2.5, 'wall', 0, 'tb');
    for (const s of [-1, 1]) { B.planter(K, s * (hw - 30) - 20, zp + 4, s * (hw - 30) + 20, zp + 16, 5); B.tree(K, s * (hw - 30), zp + 10, 8, 1); }
    // the slab: punched windows, end bays standing forward, a band under the mansard
    B.walls(K, -tx, tz0, tx, tz1, yP, yT, ['wall', FACADE.punched], ['wall:0.94', FACADE.punched], ['wall', FACADE.punched]);
    for (const s of [-1, 1]) { const r = K.rect(22, 4, s * (tx - 24), tz1 + 4); K.ring(r, yP, yT, 'wall:1.05', FACADE.punched); K.cap(r, yT - 2.5, 'wall:1.05'); }
    K.box(-tx - 1, yT - 2, tz0 - 1, tx + 1, yT, tz1 + 9, 'wall:1.1', 0);
    // the mansard: slate slopes and a row of dormers on the front and back
    const m0 = K.rect(tx, (tz1 - tz0) / 2, 0, mz), m1 = K.rect(tx - 12, (tz1 - tz0) / 2 - 12, 0, mz);
    K.loft(m0, yT, m1, yM, 'roof', 0, 'roof:0.85');
    for (let k = 0; k < 9; k++) {
      const x = -tx + 22 + (2 * tx - 44) * k / 8;
      for (const s of [1, -1]) {
        const zf = s > 0 ? tz1 - 3 : tz0 + 3, zi = s > 0 ? tz1 - 11 : tz0 + 11;
        K.box(x - 5, yT + 3, Math.min(zf, zi), x + 5, yT + 17, Math.max(zf, zi), 'wall', 0, 'b');
        K.panel(s > 0 ? 'front' : 'back', s > 0 ? x : -x, yT + 5, 6, 10, zf, B.G, 3);
        K.pediment(x, zf + (s > 0 ? 0.5 : -0.5), 6.2, yT + 17, 4, s * (Math.abs(zf - zi) + 0.5), 'roof:0.9');
      }
    }
    // the hotel's name, lit, over the middle of the front, and a flag on the roof
    K.box(-tx * 0.3, yT - 18, tz1, tx * 0.3, yT - 8, tz1 + 1.2, 'trim:0.6');
    K.glow(-tx * 0.26, yT - 16, tz1 + 1.2, tx * 0.26, yT - 10, tz1 + 1.8, [255, 232, 190], true);
    K.flag(0, mz, yM, 22, [190, 40, 50]);
  },
  low: K => {
    const { hw, hd } = K, zp = hd - 36, tz0 = -hd + 8, tz1 = tz0 + 80, tx = hw - 12, mz = (tz0 + tz1) / 2;
    STL_BC.lowBox(K, -hw, -hd, hw, zp, 0, 40, 'wall:0.95', FACADE.punched, 'roof');
    STL_BC.lowBox(K, -tx, tz0, tx, tz1, 40, 290, 'wall', FACADE.punched);
    K.loft(K.rect(tx, 40, 0, mz), 290, K.rect(tx - 12, 28, 0, mz), 320, 'roof', 0, 'roof:0.85');
    K.box(-50, 26, zp, 50, 31, hd + 6, 'trim');
  } });

// Brick-clad parking garage: brick piers and a brick band at each deck framing dark perforated metal screens,
// a glass stair and lift tower on the front corner, shops along part of the street front.
bldDesign('cl_garage', { area: 'clayton', w: 260, d: 170, h: 108, weight: 1.5,
  make: K => {
    const B = STL_BC, { hw, hd } = K, L = [28, 48, 68, 88], yR = 108, sc = '#4a4d50', tw = 34;
    // the screens behind everything, the brick bands at the decks, the piers between the bays
    B.walls(K, -hw + 4, -hd + 4, hw - 4, hd - 4, 0, yR, null, [sc, FACADE.ind], [sc, FACADE.ind]);
    K.wall([-hw + 4, hd - 4], [hw - tw, hd - 4], 22, yR, sc, FACADE.ind);
    K.wall([-hw + 4, hd - 4], [hw - tw, hd - 4], 0, 22, '#2a2b2d', FACADE.plain);
    for (const y of L) K.band(K.rect(hw - 4.5, hd - 4.5), y - 1, 5, 4, 'wall');
    K.cap(K.rect(hw - 4, hd - 4), yR, 'roof');
    B.parapet(K, -hw, -hd, hw, hd, yR, yR + 6, 4, 'wall');
    for (let k = 0; k <= 8; k++) { const x = -hw + 3 + (2 * hw - 6) * k / 8; if (x < hw - tw - 3) K.box(x - 3, 0, hd - 4, x + 3, yR, hd, 'wall:1.06', 0, 'nt'); K.box(x - 3, 0, -hd, x + 3, yR, -hd + 4, 'wall:1.06', 0, 'st'); }
    for (let k = 1; k < 7; k++) { const z = -hd + (2 * hd) * k / 7; if (z < hd - tw - 3) K.box(hw - 4, 0, z - 3, hw, yR, z + 3, 'wall:1.06', 0, 'wt'); K.box(-hw, 0, z - 3, -hw + 4, yR, z + 3, 'wall:1.06', 0, 'et'); }
    // the shops and the way in, with the blue P sign
    B.shop(K, -hw + 8, -hw * 0.1, hd - 4, 20, { bay: 22, door: 1 });
    K.panel('front', hw * 0.3, 0, 46, 18, hd - 4, '#1a1a1a');
    K.box(hw * 0.3 - 28, 20, hd - 4, hw * 0.3 + 28, 22, hd + 6, '#2a2a2a');
    K.box(hw * 0.3 - 10, 22, hd + 4, hw * 0.3 + 10, 28, hd + 5.4, '#1f4f8f');
    K.panel('front', hw * 0.3, 23, 4, 4, hd + 5.4, [235, 235, 235]);
    // the glass stair and lift tower
    const T = K.rect(tw / 2, tw / 2, hw - tw / 2, hd - tw / 2);
    K.ring(T, 0, yR + 26, '#5b7f8c', FACADE.curtain); K.cap(T, yR + 26, 'roof:0.9');
    K.box(hw - tw - 1, yR + 26, hd - tw - 1, hw, yR + 28, hd, 'wall');
    for (const [x, z] of [[-hw * 0.4, -hd * 0.3], [hw * 0.2, -hd * 0.3], [-hw * 0.1, hd * 0.3]]) { K.cyl(x, yR, z, 0.9, 26, [90, 92, 94], 6); K.box(x - 4, yR + 26, z - 1.5, x + 4, yR + 28, z + 1.5, [60, 62, 64]); }
  },
  low: K => {
    const { hw, hd } = K;
    STL_BC.lowBox(K, -hw, -hd, hw, hd, 0, 114, 'wall', FACADE.ribbon, 'roof');
    STL_BC.lowBox(K, hw - 34, hd - 34, hw + 0.5, hd + 0.5, 0, 134, '#5b7f8c', FACADE.curtain, 'roof');
  } });

// County government building (1960s and 70s): a precast slab of a fine office grid over an open lobby on
// columns, set back behind a plaza with flagpoles, a planter and steps, and a low council chamber to one side.
bldDesign('cl_govt', { area: 'clayton', w: 280, d: 180, h: 240, weight: 0.5,
  palette: { wall: ['#d6cfc0', '#cfc8bb', '#e0dace', '#c9c0ae'], trim: ['#2f3234', '#5a5550', '#7a4c43'], roof: ['#56636e', '#4e5a66'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, x0 = -hw + 14, x1 = hw - 14, z0 = -hd + 6, z1 = z0 + 90, yL = 40, yT = 220, yM = 240;
    // the plaza and its step
    K.box(-hw + 0.5, 0, z1, hw - 0.5, 2, hd - 4, '#b0aa9e', 0, 'b');
    K.box(-hw * 0.35, 0, hd - 4, hw * 0.35, 1, hd + 3, '#b0aa9e', 0, 'b');
    for (const x of [-20, 0, 20]) K.flag(hw * 0.45 + x, hd - 14, 2, 50, x ? [40, 60, 140] : [190, 40, 50]);
    B.planter(K, hw * 0.05, z1 + 20, hw * 0.3, z1 + 34, 6); B.tree(K, hw * 0.12, z1 + 27, 8, 1); B.tree(K, hw * 0.24, z1 + 27, 8, 0.9);
    K.box(hw * 0.5, 2, hd - 34, hw * 0.85, 12, hd - 28, 'wall', 0, 'b'); K.panel('front', hw * 0.675, 4, hw * 0.3, 5, hd - 28, 'trim');
    // the council chamber: a low wing with a band of windows
    const C = K.rect(52, 40, -hw + 54, z1 + 44);
    K.ring(C, 0, 40, 'wall', FACADE.ribbon); K.cap(C, 40, 'roof'); K.band(C, 38, 3, 1.5, 'wall:1.08');
    // the slab: lobby glass under it, columns, the grid of offices, plain ends, the machinery floor
    K.ring(K.rect((x1 - x0) / 2 - 12, (z1 - z0) / 2 - 12, 0, (z0 + z1) / 2), 0, yL, '#22303a', FACADE.curtain);
    K.cap(K.rect((x1 - x0) / 2, (z1 - z0) / 2, 0, (z0 + z1) / 2), yL - 6, 'wall:0.75', false);
    K.box(x0, yL - 6, z1 - 1.5, x1, yL, z1 + 1.5, 'wall:1.04', 0, 'n');
    K.panel('front', 0, yL - 5, 80, 4, z1 + 1.5, 'trim');
    for (let k = 0; k <= 9; k++) { const x = x0 + 4 + (x1 - x0 - 8) * k / 9; for (const z of [z0 + 4, z1 - 4]) K.box(x - 3, 0, z - 3, x + 3, yL - 6, z + 3, 'wall', 0, 'tb'); }
    B.walls(K, x0, z0, x1, z1 - 1.5, yL - 6, yL, null, ['wall', FACADE.plain], ['wall', FACADE.plain]);
    B.walls(K, x0, z0, x1, z1, yL, yT, ['wall', FACADE.grid], ['wall:0.94', FACADE.plain], ['wall', FACADE.grid]);
    for (const s of [-1, 1]) K.box(s > 0 ? x1 - 6 : x0, yL, z1, s > 0 ? x1 : x0 + 6, yT + 4, z1 + 3, 'wall:1.05', 0, 'b');
    K.box(x0, yT, z0, x1, yT + 4, z1, 'wall:1.06', 0, 'b');
    K.prism(K.rect((x1 - x0) / 2 - 30, (z1 - z0) / 2 - 14, 0, (z0 + z1) / 2), yT + 4, yM, 'wall:0.9', FACADE.ind, 'roof');
  },
  low: K => {
    const { hw, hd } = K, x0 = -hw + 14, x1 = hw - 14, z0 = -hd + 6, z1 = z0 + 90;
    STL_BC.lowBox(K, x0 + 12, z0 + 12, x1 - 12, z1 - 12, 0, 40, '#22303a', FACADE.curtain);
    STL_BC.lowBox(K, x0, z0, x1, z1, 40, 224, 'wall', FACADE.grid, 'roof');
    STL_BC.lowBox(K, -hw + 2, z1 + 4, -hw + 106, z1 + 84, 0, 40, 'wall', FACADE.ribbon, 'roof');
    K.box(-hw, 0, z1, hw, 2, hd - 4, '#b0aa9e');
  } });

// Low retail and restaurant block (Central and Maryland Avenues): brick, one storey on one side and two on the
// other, three shop fronts each under its own awning, a sidewalk cafe with umbrellas.
bldDesign('cl_retail', { area: 'clayton', w: 160, d: 110, h: 48, weight: 1.5,
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4, xm = -6, y1 = 30, y2 = 48;
    B.walls(K, -hw, zb, xm, hd, 0, y2, ['wall', FACADE.plain], ['wall:0.9', FACADE.plain], ['wall:0.9', FACADE.punched]);
    B.walls(K, xm, zb, hw, hd - 2, 0, y1, null, ['wall:0.9', FACADE.plain], ['wall:0.9', FACADE.plain]);
    K.wall([xm, hd], [hw, hd], 0, y1 + 6, 'wall:0.95', FACADE.plain); K.wall([hw, hd], [hw, hd - 2], 0, y1 + 6, 'wall:0.95', FACADE.plain);
    K.wall([hw, hd - 2], [xm, hd - 2], y1, y1 + 6, 'wall:0.85', FACADE.plain);
    // the three shops
    B.shop(K, -hw + 5, xm - 5, hd, 26, { bay: 20, door: 1, awn: '#7a2a24' });
    B.shop(K, xm + 5, hw * 0.45, hd, 26, { bay: 20, door: 0, awn: '#2f4a3a' });
    B.shop(K, hw * 0.45 + 6, hw - 5, hd, 26, { bay: 20, door: 0, awn: '#1f3a5f' });
    // the second floor: offices over the first shop
    B.rows(K, -hw + 16, xm - 12, 3, 28, 20, 1, 11, 12, hd, { sill: 'trim', wb: 4 });
    K.box(-hw + 0.5, y2 - 2, hd, xm, y2 + 1, hd + 2, 'trim', 0, 'n');
    K.box(xm, y1 + 6, hd - 2.5, hw - 0.5, y1 + 7.4, hd + 1.4, 'trim');
    K.cap(K.rect((xm + hw) / 2, (hd - zb) / 2, (xm - hw) / 2, (hd + zb) / 2), y2, 'roof');
    B.parapet(K, -hw, zb, xm, hd, y2, y2 + 4, 1.5, 'wall:0.9');
    K.cap(K.rect((hw - xm) / 2, (hd - 2 - zb) / 2, (hw + xm) / 2, (hd - 2 + zb) / 2), y1, 'roof');
    // the cafe: tables under umbrellas in front of the middle shop
    for (let k = 0; k < 3; k++) {
      const x = xm + 14 + k * 20, z = hd + 6;
      K.cyl(x, 0, z, 3.4, 7, '#3a3a3a', 8); K.cyl(x, 7, z, 0.5, 12, '#d8d8d8', 4, 0, false); K.cone(x, 19, z, 6.5, 3.5, k % 2 ? '#e8e2d4' : '#2f4a3a', 8);
    }
    B.unit(K, -hw * 0.5, zb + 20, y2, 8, 6, 6); B.unit(K, hw * 0.5, zb + 20, y1, 8, 6, 6);
  },
  low: K => {
    const { hw, hd } = K, zb = -hd + 4;
    STL_BC.lowBox(K, -hw, zb, -6, hd, 0, 50, 'wall', FACADE.plain, 'roof');
    STL_BC.lowBox(K, -6, zb, hw, hd, 0, 36, 'wall:0.95', FACADE.plain, 'roof');
    K.box(-hw, 18, hd, hw, 26, hd + 9, '#3a3a3a');
  } });

// 1920s brick office or apartment block: five storeys of red brick on a limestone base, two flat bays standing
// out over the front, a centre door up a few steps under a stone hood, and a bracketed cornice.
bldDesign('cl_brick_1920', { area: 'clayton', w: 160, d: 140, h: 100, weight: 1.2,
  palette: { wall: ['#8a4a36', '#9c4a35', '#a65a3e', '#7d3b2d', '#b58e6a'], trim: ['#d8cfbd', '#e0d8c6', '#cfc6b2'], roof: ['#4a4744', '#55504b'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4, yB = 20, yR = 100, yP = 107, bx = hw * 0.56, bw2 = 20;
    B.walls(K, -hw, zb, hw, hd, yB, yR, ['wall', FACADE.plain], ['wall:0.92', FACADE.punched], ['wall:0.9', FACADE.punched]);
    B.walls(K, -hw, zb, hw, hd, 0, yB, ['trim', FACADE.plain], ['trim:0.9', FACADE.punched], ['trim:0.9', FACADE.plain]);
    K.panels('front', -hw * 0.78, hw * 0.78, 6, 6, 10, 8, hd, B.G, 3);
    K.box(-hw + 0.5, yB - 2, hd, hw - 0.5, yB + 1, hd + 1.8, 'trim:1.06', 0, 'n');
    // the door: steps up, a stone frame and hood
    K.box(-12, 0, hd, 12, 34, hd + 2, 'trim:1.05', 0, 'n');
    K.panel('front', 0, 6, 12, 22, hd + 2, B.DOOR); K.panel('front', 0, 8, 7, 14, hd + 2.6, B.G, 3);
    K.box(-15, 34, hd, 15, 37, hd + 5, 'trim:1.1', 0, 'n');
    for (let k = 0; k < 3; k++) K.box(-11 + k, k * 2, hd + 2, 11 - k, (k + 1) * 2, hd + 10 - k * 2.6, 'trim:0.95', 0, 'b');
    // the bays: strips standing out 5 with three windows a floor
    for (const s of [-1, 1]) {
      K.box(s * bx - bw2, yB, hd, s * bx + bw2, yR - 14, hd + 5, 'wall', 0, 'n');
      K.box(s * bx - bw2 - 1, yR - 14, hd, s * bx + bw2 + 1, yR - 12, hd + 6, 'trim', 0, 'n');
      B.rows(K, s * bx - bw2 * 0.62, s * bx + bw2 * 0.62, 3, yB, 20, 3, 8.5, 13, hd + 5, { sill: 'trim', wb: 3.5 });
      B.rows(K, s * bx, s * bx, 1, yR - 20, 20, 1, 10, 12, hd, { sill: 'trim', head: 'trim', wb: 3 });
    }
    B.rows(K, -hw * 0.16, hw * 0.16, 2, yB + 20, 20, 3, 10, 13, hd, { sill: 'trim', head: 'trim', wb: 3 });
    B.cornice(K, -hw + 0.5, hw - 0.5, hd - 2, hd + 7, yR - 3, 4, 'trim', 12);
    K.cap(K.rect(hw, (hd - 2 - zb) / 2, 0, (hd - 2 + zb) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, hw, hd - 2, yR, yP, 2, 'wall');
    K.box(-hw, yP, hd - 2.6, hw, yP + 1.4, hd - 0.5, 'trim');
    B.unit(K, -hw * 0.4, zb + 30, yR, 8, 6, 7); K.box(hw * 0.5, yR, zb + 20, hw * 0.5 + 8, yR + 14, zb + 28, 'wall:0.85', 0, 'b');
  },
  low: K => {
    const { hw, hd } = K, zb = -hd + 4;
    STL_BC.lowBox(K, -hw, zb, hw, hd, 0, 20, 'trim', FACADE.plain);
    STL_BC.lowBox(K, -hw, zb, hw, hd, 20, 107, 'wall', FACADE.punched, 'roof');
    K.box(-hw, 97, hd - 2, hw, 101, hd + 7, 'trim');
  } });

// Bank with a drive-through: a two-storey glass front between stone end walls under a thin flat roof, and a
// canopy on columns over the drive-through lanes with their tube stations; a monument sign out front.
bldDesign('cl_bank', { area: 'clayton', w: 200, d: 150, h: 44, weight: 0.8,
  make: K => {
    const B = STL_BC, { hw, hd } = K, x1 = hw * 0.12, z0 = -hd + 10, z1 = hd - 18, gl = '#4c6e7c';
    // the bank: stone walls, the glass front, the roof slab overhanging all round
    B.walls(K, -hw + 4, z0, x1, z1, 0, 40, null, ['wall', FACADE.plain], ['wall', FACADE.plain]);
    K.wall([-hw + 4, z1], [-hw + 24, z1], 0, 40, 'wall', FACADE.plain); K.wall([x1 - 20, z1], [x1, z1], 0, 40, 'wall', FACADE.plain);
    K.wall([-hw + 24, z1 - 6], [x1 - 20, z1 - 6], 0, 40, gl, FACADE.curtain);
    K.wall([-hw + 24, z1], [-hw + 24, z1 - 6], 0, 40, 'wall:0.9', FACADE.plain); K.wall([x1 - 20, z1 - 6], [x1 - 20, z1], 0, 40, 'wall:0.9', FACADE.plain);
    K.panels('front', -hw * 0.45 - 6, -hw * 0.45 + 6, 2, 0, 11, 22, z1 - 6, B.DOOR);
    K.box(-hw + 0.5, 40, z0 - 6, x1 + 6, 44, z1 + 8, 'trim', 0);
    K.glow(x1, 14, -10, x1 + 1.2, 24, 0, [120, 190, 255], true);
    // the drive-through: lanes, islands with tube stations, the canopy on columns
    const c0 = x1 + 8, c1 = hw - 2, cz0 = -hd * 0.55, cz1 = hd * 0.4;
    K.box(c0, 24, cz0, c1, 28, cz1, 'trim', 0);
    K.glow(c0 + 4, 23.6, cz0 + 4, c1 - 4, 24, cz1 - 4, [255, 236, 200]);
    for (let k = 0; k < 2; k++) {
      const x = c0 + (c1 - c0) * (k + 1) / 3;
      K.box(x - 3, 0, cz0 + 8, x + 3, 1.6, cz1 - 8, '#c9c2b0');
      K.box(x - 2, 1.6, -6, x + 2, 14, 6, '#5a6066'); K.box(x - 2.6, 9, -7, x + 2.6, 12, 7, [60, 64, 70], 3);
      K.box(x - 1.5, 1.6, cz0 + 10, x + 1.5, 24, cz0 + 14, 'wall'); K.box(x - 1.5, 1.6, cz1 - 14, x + 1.5, 24, cz1 - 10, 'wall');
    }
    K.box(c1 - 4, 0, cz0 + 10, c1, 24, cz0 + 14, 'wall'); K.box(c1 - 4, 0, cz1 - 14, c1, 24, cz1 - 10, 'wall');
    // the sign out front
    K.box(-hw * 0.7, 0, hd - 8, -hw * 0.2, 12, hd - 3, 'wall', 0, 'b'); K.panel('front', -hw * 0.45, 4, hw * 0.4, 5, hd - 3, 'trim');
    B.unit(K, -hw * 0.5, -hd * 0.3, 44, 8, 6, 6);
  },
  low: K => {
    const { hw, hd } = K, x1 = hw * 0.12;
    STL_BC.lowBox(K, -hw + 4, -hd + 10, x1, hd - 18, 0, 40, 'wall', FACADE.office);
    K.box(-hw, 40, -hd + 4, x1 + 6, 44, hd - 10, 'trim');
    K.box(x1 + 8, 24, -hd * 0.55, hw - 2, 28, hd * 0.4, 'trim');
  } });

// Garden-court apartments (1920s, on Clayton's residential edge): four storeys of brick over a limestone ground
// floor in a U round a lawn open to the street, with stone-framed entrances, a low wall and gate piers in front.
bldDesign('cl_apts', { area: 'clayton', w: 240, d: 160, h: 80, weight: 1,
  palette: { wall: ['#9c4a35', '#a65a3e', '#b58e6a', '#8a5a44', '#c2a080'], trim: ['#e0d8c6', '#d8cfbd', '#cfc6b2'], roof: ['#4a4744', '#55504b'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, zb = -hd + 4, wg = 70, cz = zb + 70, yB = 20, yR = 80, yP = 86, cx0 = -hw + wg, cx1 = hw - wg;
    const U = [[-hw, hd], [cx0, hd], [cx0, cz], [cx1, cz], [cx1, hd], [hw, hd], [hw, zb], [-hw, zb]];
    K.ring(U, 0, yB, 'trim:0.92', FACADE.punched); K.ring(U, yB, yR, 'wall', FACADE.punched);
    // roofs and parapets of the two wings and the back range, stone bands on the wing fronts
    for (const [x0, z0, x1, z1] of [[-hw, zb, cx0, hd], [cx1, zb, hw, hd], [cx0, zb, cx1, cz]]) K.cap(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), yR, 'roof');
    B.parapet(K, -hw, zb, cx0, hd, yR, yP, 2, 'wall'); B.parapet(K, cx1, zb, hw, hd, yR, yP, 2, 'wall');
    B.parapet(K, cx0 - 0.01, zb, cx1 + 0.01, cz, yR, yP - 0.4, 2, 'wall');
    for (const x of [-hw + wg / 2, hw - wg / 2]) { K.box(x - wg / 2 + 0.5, yR - 3, hd - 1, x + wg / 2 - 0.5, yR, hd + 4, 'trim', 0, 'n'); K.box(x - wg / 2 + 0.5, yB - 1.5, hd - 1, x + wg / 2 - 0.5, yB + 1, hd + 1.5, 'trim', 0, 'n'); }
    // the court: lawn, a walk to the door, two trees, doors in stone frames
    K.cap(K.rect((cx1 - cx0) / 2, (hd - cz) / 2, 0, (hd + cz) / 2), 0.6, '#5f7a45');
    K.box(-5, 0, cz, 5, 0.9, hd, '#c9c2b0');
    for (const s of [-1, 1]) B.tree(K, s * (cx1 - cx0) * 0.3, cz + (hd - cz) * 0.45, 0.6, 1.2);
    K.box(-13, 0, cz, 13, 34, cz + 2, 'trim', 0, 'n'); K.panel('front', 0, 1, 12, 23, cz + 2, B.DOOR); K.panel('front', 0, 25, 14, 6, cz + 2, B.G2, 3);
    K.box(-15, 34, cz, 15, 36.5, cz + 5, 'trim:1.08', 0, 'n');
    for (const s of [-1, 1]) {
      const f = s > 0 ? 'left' : 'right', u = s > 0 ? (hd + cz) / 2 : -(hd + cz) / 2, x = s > 0 ? cx1 : cx0;
      K.panel(f, u, 1, 12, 23, x, B.DOOR); K.panel(f, u, 25, 14, 6, x, B.G2, 3);
    }
    // the low wall and gate piers across the front of the court
    for (const s of [-1, 1]) { K.box(s > 0 ? 8 : cx0, 0, hd - 3, s > 0 ? cx1 : -8, 6, hd - 1, 'trim:0.95'); K.box(s * 8 - 3, 0, hd - 4, s * 8 + 3, 12, hd, 'trim'); }
  },
  low: K => {
    const { hw, hd } = K, zb = -hd + 4, wg = 70, cz = zb + 70;
    const U = [[-hw, hd], [-hw + wg, hd], [-hw + wg, cz], [hw - wg, cz], [hw - wg, hd], [hw, hd], [hw, zb], [-hw, zb]];
    K.ring(U, 0, 84, 'wall', FACADE.punched);
    K.cap(K.rect(wg / 2, (hd - zb) / 2, -hw + wg / 2, (hd + zb) / 2), 84, 'roof'); K.cap(K.rect(wg / 2, (hd - zb) / 2, hw - wg / 2, (hd + zb) / 2), 84, 'roof');
    K.cap(K.rect(hw - wg, (cz - zb) / 2, 0, (cz + zb) / 2), 84, 'roof');
  } });

// 1980s precast office: eight floors of beige precast with ribbon windows on a plan with its corners cut off,
// a full-height glass atrium standing forward in the middle of the front with a glass pyramid on top, and an
// open ground floor of columns.
bldDesign('cl_precast_mid', { area: 'clayton', w: 260, d: 170, h: 180, weight: 1,
  palette: { wall: ['#d6cfc0', '#e0d6c2', '#cfc4b0', '#c8bba4', '#bfb6a6'], trim: ['#5b7f8c', '#4c6e7c', '#3f5866'], roof: ['#56636e', '#4e5a66'] },
  make: K => {
    const B = STL_BC, { hw, hd } = K, zc = -6, O = K.chamfer(hw - 2, hd - 10, 26, 0, zc), yL = 40, yR = 180, zf = zc + hd - 10;
    K.ring(K.grow(O, -8), 0, yL, '#22303a', FACADE.curtain); K.cap(O, yL, 'wall:0.75', false);
    for (const g of K.grow(O, -3)) K.box(g[0] - 2.5, 0, g[1] - 2.5, g[0] + 2.5, yL, g[1] + 2.5, 'wall', 0, 'tb');
    K.ring(O, yL, yR, 'wall', FACADE.ribbon); K.cap(O, yR, 'roof');
    for (let y = yL + 40; y < yR; y += 60) K.band(K.grow(O, -0.4), y - 1, 1.2, 0.8, 'wall:1.08');
    B.rim(K, O, yR, yR + 6, 1, 'wall:1.05');
    // the atrium: a glass slot full height, a glass pyramid, a canopy over the door
    const A = K.rect(26, 9, 0, zf + 6);
    K.ring(A, 0, yR + 14, 'trim', FACADE.curtain); K.cap(A, yR + 14, 'trim:0.8');
    K.pyramid(K.rect(24, 7, 0, zf + 6), yR + 14, 10, 'trim:1.2');
    K.box(-20, 28, zf + 15, 20, 30, hd + 6, 'wall:0.95');
    K.panels('front', -8, 8, 2, 0, 11, 22, zf + 15, B.DOOR);
    K.prism(K.rect(34, 22, 0, -30), yR, yR + 16, 'wall:0.9', FACADE.ind, 'roof:0.9');
  },
  low: K => {
    const { hw, hd } = K, O = K.chamfer(hw - 2, hd - 10, 26, 0, -6);
    K.ring(O, 0, 186, 'wall', FACADE.ribbon); K.cap(O, 186, 'roof');
    STL_BC.lowBox(K, -26, hd - 19, 26, hd - 1, 0, 194, 'trim', FACADE.curtain, 'trim');
  } });

// Corner retail (Clayton's corners on Central and Forsyth): two storeys with both front corners rounded. Glass
// all round the shop floor under a dark canopy that follows the curve, brick above with a band of windows, lit
// signs along the canopy.
bldDesign('cl_corner_retail', { area: 'clayton', role: 'corner', w: 160, d: 120, h: 56, weight: 1,
  make: K => {
    const B = STL_BC, { hd } = K, hw = K.hw - 6, zb = -hd + 6, R = 24, yG = 28, yR = 56;
    const O = [];
    O.push([-hw + R, hd - 6], [hw - R, hd - 6]);
    for (let k = 1; k < 6; k++) { const a = Math.PI / 2 - k / 6 * Math.PI / 2; O.push([hw - R + Math.cos(a) * R, hd - 6 - R + Math.sin(a) * R]); }
    O.push([hw, hd - 6 - R], [hw, zb], [-hw, zb], [-hw, hd - 6 - R]);
    for (let k = 1; k < 6; k++) { const a = Math.PI - k / 6 * Math.PI / 2; O.push([-hw + R + Math.cos(a) * R, hd - 6 - R + Math.sin(a) * R]); }
    // the shop floor: glass round the front and corners, brick further back
    const s0 = K.area(O) > 0;
    for (let i = 0; i < O.length; i++) {
      const p = O[i], q = O[(i + 1) % O.length], glass = Math.min(p[1], q[1]) > hd - R - 50, c = glass ? '#2c3e4a' : 'wall:0.9', f = glass ? FACADE.curtain : FACADE.plain;
      if (s0) K.wall(q, p, 0, yG, c, f); else K.wall(p, q, 0, yG, c, f);
    }
    K.panels('front', -hw * 0.35, hw * 0.35, 2, 0, 11, 22, hd - 6, B.DOOR);
    K.band(O, yG - 3, 2.5, 5, '#262626');
    for (const s of [-1, 1]) K.glow(s > 0 ? hw * 0.1 : -hw * 0.6, yG - 2.6, hd - 0.6, s > 0 ? hw * 0.6 : -hw * 0.1, yG - 1, hd - 0.2, [255, 236, 200], true);
    // the upper floor: brick with a band of windows, a stone coping, the roof
    K.ring(O, yG, yR, 'wall', FACADE.ribbon); K.cap(O, yR, 'roof');
    K.band(O, yG + 1, 1.2, 0.6, 'trim');
    B.rim(K, O, yR, yR + 5, 1, 'trim');
    B.unit(K, -hw * 0.3, zb + 26, yR, 8, 6, 6); B.unit(K, hw * 0.3, zb + 26, yR, 8, 6, 6);
  },
  low: K => {
    const { hd } = K, hw = K.hw - 6, zb = -hd + 6, O = K.chamfer(hw, (hd - 6 - zb) / 2, 14, 0, (hd - 6 + zb) / 2);
    K.ring(O, 0, 60, 'wall', FACADE.ribbon); K.cap(O, 60, 'roof');
    K.band(O, 25, 2.5, 5, '#262626');
  } });

// Corner office tower: ten floors of precast in a fine office grid, both front corners cut off and filled with
// glass from top to bottom, the glass corners rising a floor above the roof as lanterns; an open ground floor.
bldDesign('cl_corner_tower', { area: 'clayton', role: 'corner', w: 200, d: 170, h: 220, weight: 1, palette: STL_BC.GLASS,
  make: K => {
    const B = STL_BC, a = K.hw - 4, b = K.hd - 4, c = 40, yL = 40, yR = 220, yX = 246;
    const O = [[-a + c, b], [a - c, b], [a, b - c], [a, -b], [-a, -b], [-a, b - c]];
    K.ring(K.grow(O, -10), 0, yL, '#22303a', FACADE.curtain); K.cap(O, yL, 'trim:0.75', false);
    for (const p of K.grow(O, -4)) K.box(p[0] - 3, 0, p[1] - 3, p[0] + 3, yL, p[1] + 3, 'trim', 0, 'tb');
    K.box(-24, 30, b - 10, 24, 32, b + 8, 'trim:0.9');
    K.panels('front', -8, 8, 2, 0, 11, 22, b - 10, B.G, 3);
    // the walls: precast grid on the straight faces, glass on the cut corners
    const s0 = K.area(O) > 0;
    for (let i = 0; i < O.length; i++) {
      const p = O[i], q = O[(i + 1) % O.length], gl = i === 1 || i === 5, c2 = gl ? 'wall' : 'trim', f = gl ? FACADE.curtain : FACADE.grid;
      if (s0) K.wall(q, p, yL, yR, c2, f); else K.wall(p, q, yL, yR, c2, f);
    }
    K.cap(O, yR, 'roof');
    B.rim(K, O, yR, yR + 6, 1, 'trim');
    for (const s of [-1, 1]) {
      const T = s > 0 ? [[a - c, b], [a, b - c], [a - c, b - c]] : [[-a + c, b], [-a + c, b - c], [-a, b - c]];
      K.prism(K.grow(T, 0.4), yR, yX, 'wall:1.1', FACADE.curtain, 'roof:0.9');
    }
    K.prism(K.rect(30, 24, 0, -20), yR, yR + 16, 'trim:0.9', FACADE.ind, 'roof');
  },
  low: K => {
    const a = K.hw - 4, b = K.hd - 4, c = 40, O = [[-a + c, b], [a - c, b], [a, b - c], [a, -b], [-a, -b], [-a, b - c]];
    K.ring(O, 0, 220, 'trim', FACADE.grid); K.cap(O, 220, 'roof');
    for (const s of [-1, 1]) K.prism(s > 0 ? [[a - c, b], [a, b - c], [a - c, b - c]] : [[-a + c, b], [-a + c, b - c], [-a, b - c]], 220, 246, 'wall', FACADE.curtain, 'roof');
  } });
