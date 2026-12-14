// ---------- St. Louis landmark buildings: more downtown and Central West End towers (modelled with the kit in 08e_stl_kit.js) ----------
STL_DEF.civilcourts = { name: 'Civil Courts Building', at: [0.785, 0.4097], w: 280, d: 260, H: 579, set: 30, wall: '#d8cfbd', roof: '#b8bcbc', tower: true };
STL_DEF.railway = { name: 'Railway Exchange', at: [0.802, 0.4097], w: 330, d: 300, H: 416, set: 20, wall: '#e2d6bc', roof: '#8a8680', tower: true };
STL_DEF.wainwright = { name: 'Wainwright Building', at: [0.8245, 0.4182], w: 190, d: 170, H: 203, set: 16, wall: '#9c4a32', roof: '#4a4240', tower: true };
STL_DEF.oldpost = { name: 'Old Post Office', at: [0.7932, 0.4097], w: 330, d: 260, H: 165, set: 24, wall: '#a9a8a2', roof: '#4c5660' };
STL_DEF.chasepark = { name: 'Chase Park Plaza', at: [0.7025, 0.4205], w: 300, d: 210, H: 470, set: 40, wall: '#cbb48e', roof: '#6e6a62', tower: true };
STL_DEF.continental = { name: 'Continental Life Building', at: [0.7579, 0.4152], w: 150, d: 120, H: 429, set: 20, wall: '#d2bf98', roof: '#8e8676', tower: true };

// small helpers shared by the models in this file (one object, so no other top-level names are used)
const STL_T2 = {
  // a round flat panel standing 0.6 proud of a wall (a round window, a medallion): face and u as in K.panel,
  // centred at height y, radius r, n sides
  disc(K, face, u, y, r, wallPos, c, mat, n) {
    n = n || 10; c = K.c(c);
    const P = K.P, F = K.F, o = 0.6;
    const to3 = (a, yy) => face === 'front' ? P(a, yy, wallPos + o) : face === 'back' ? P(-a, yy, wallPos - o) : face === 'right' ? P(wallPos + o, yy, -a) : P(wallPos - o, yy, a);
    const want = face === 'front' ? [0, 0, F] : face === 'back' ? [0, 0, -F] : face === 'right' ? [F, 0, 0] : [-F, 0, 0];
    const C = to3(u, y);
    for (let k = 0; k < n; k++) {
      const a0 = k / n * TAU, a1 = (k + 1) / n * TAU;
      const A = to3(u + Math.cos(a0) * r, y + Math.sin(a0) * r), B = to3(u + Math.cos(a1) * r, y + Math.sin(a1) * r);
      STL_T2.triFacing(K, C, A, B, want, c, mat || 0);
    }
  },
  // one triangle, its corners put in the order that makes it face toward `want`
  triFacing(K, a, b, c, want, col, mat) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) K.L.tri(a, b, c, col, mat); else K.L.tri(a, c, b, col, mat);
  },
  // a thin flat plate seen from both sides, given its four corners in the model's own coordinates (a wing)
  plate(K, p0, p1, p2, p3, c) {
    c = K.c(c); const P = K.P, q = [p0, p1, p2, p3].map(p => P(p[0], p[1], p[2]));
    K.L.quad(q[0], q[1], q[2], q[3], c, 0); K.L.quad(q[3], q[2], q[1], q[0], c, 0);
  },
  // a sitting griffin (a lion's body, an eagle's head and wings), s tall, facing along +x (dir 1) or -x (dir -1),
  // standing at x, y, z. The Civil Courts Building has two of these on top of its pyramid.
  griffin(K, x, y, z, s, dir, c) {
    const c2 = K.shade(c, 0.86);
    const bx = (a0, y0, z0, a1, y1, z1, col) => K.box(x + dir * a0, y + y0 * s, z + z0 * s, x + dir * a1, y + y1 * s, z + z1 * s, col || c);
    // the hind legs folded under it, the body, the upright chest and the front legs
    bx(-0.5 * s, 0, -0.17, -0.12 * s, 0.32, 0.17, c2);
    bx(-0.42 * s, 0.14, -0.13, 0.22 * s, 0.4, 0.13);
    bx(0.08 * s, 0.1, -0.14, 0.34 * s, 0.64, 0.14);
    bx(0.26 * s, 0, -0.13, 0.42 * s, 0.12, -0.03, c2); bx(0.26 * s, 0, 0.03, 0.42 * s, 0.12, 0.13, c2);
    bx(0.28 * s, 0.1, -0.12, 0.36 * s, 0.4, -0.04, c2); bx(0.28 * s, 0.1, 0.04, 0.36 * s, 0.4, 0.12, c2);
    // the neck, the head with its ear tufts, and the hooked beak
    bx(0.16 * s, 0.6, -0.08, 0.34 * s, 0.74, 0.08);
    bx(0.2 * s, 0.72, -0.09, 0.44 * s, 0.9, 0.09);
    bx(0.24 * s, 0.9, -0.08, 0.3 * s, 0.98, -0.03, c2); bx(0.24 * s, 0.9, 0.03, 0.3 * s, 0.98, 0.08, c2);
    bx(0.44 * s, 0.74, -0.04, 0.54 * s, 0.86, 0.04, c2);
    // the tail curling up behind
    bx(-0.6 * s, 0.06, -0.03, -0.5 * s, 0.3, 0.03, c2);
    // the two wings sweeping up and back from the shoulders
    for (const sd of [-1, 1]) {
      const zs = sd * 0.145 * s, zt = sd * 0.16 * s;
      STL_T2.plate(K, [x + dir * 0.22 * s, y + 0.56 * s, z + zs], [x + dir * -0.2 * s, y + 0.42 * s, z + zs], [x + dir * -0.36 * s, y + 0.8 * s, z + zt], [x + dir * 0.02 * s, y + 1.02 * s, z + zt], c);
      K.strut([x + dir * 0.22 * s, y + 0.56 * s, z + zs], [x + dir * 0.02 * s, y + 1.02 * s, z + zt], 0.025 * s, c2);
    }
  },
  // a stepped pyramid: n steps, each a block from outline size (w0, d0) at y0 shrinking to (w1, d1) at y1
  steps(K, w0, d0, w1, d1, y0, y1, n, c, cx, cz) {
    const h = (y1 - y0) / n;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1 || 1), w = w0 + (w1 - w0) * t, d = d0 + (d1 - d0) * t, pts = K.rect(w, d, cx, cz);
      K.ring(pts, y0 + k * h, y0 + (k + 1) * h, k % 2 ? c : K.shade(c, 0.95), 0); K.cap(pts, y0 + (k + 1) * h, K.shade(c, 1.08));
    }
  }
};

// The Civil Courts Building (1930): a limestone office tower whose top is a Greek temple, a ring of 32 Ionic
// columns under a stepped pyramid copied from the Mausoleum of Halicarnassus, with two griffins on the summit.
STL.civilcourts = K => {
  const { hw, hd, H } = K, stone = K.col, dark = K.shade(stone, 0.82), metal = K.roof, gold = [176, 156, 116];
  // heights: the podium, the shaft, the temple's base, its columns, its beam, the pyramid and the beasts
  const yPod = H * 0.135, yShaft = H * 0.655, ySty = yShaft + 9, yCol = ySty + H * 0.11, yEnt = yCol + H * 0.04;
  const yPyr = H - 30, yTop = H - 20;
  // the podium: a broad block filling the lot, tall office windows, a heavy cornice over it
  const pod = K.rect(hw, hd);
  K.ring(pod, 0, yPod, stone, FACADE.classic); K.cap(pod, yPod, K.shade(stone, 0.8));
  K.band(pod, yPod - 6, 6, 2.5, K.shade(stone, 1.04));
  K.band(pod, 0, 4, 1.5, dark);
  // the shaft: square with its corners stepped in; deep vertical window strips between stone piers
  const sw = hw * 0.84, sd = hd * 0.84, sn = Math.min(sw, sd) * 0.16, shaft = K.notch(sw, sd, sn);
  K.ring(shaft, yPod, yShaft - 14, stone, FACADE.piers);
  K.ring(shaft, yShaft - 14, yShaft, K.shade(stone, 1.03), FACADE.plain); K.cap(shaft, yShaft, K.shade(stone, 0.8));
  K.ribs(shaft, yPod, yShaft - 16, 22, 3.2, 2.2, K.shade(stone, 1.05), true);
  K.band(shaft, yShaft - 3, 4, 2.5, K.shade(stone, 1.06));
  K.band(shaft, yShaft - 16, 2, 1.5, K.shade(stone, 0.96));
  // the stepped base the temple stands on
  const cw = hw * 0.6, cd = hd * 0.6;
  K.prism(K.rect(cw + 10, cd + 10), yShaft, yShaft + 4, K.shade(stone, 0.97), FACADE.plain);
  K.prism(K.rect(cw + 6, cd + 6), yShaft + 4, ySty, K.shade(stone, 1.02), FACADE.plain);
  // the cella: the walls inside the colonnade, in shadow, with its windows
  const cel = K.rect(cw - 11, cd - 11);
  K.ring(cel, ySty, yCol, K.shade(stone, 0.78), FACADE.classic);
  // the peristyle: 9 columns a side (32 in all), Ionic, with a volute capital wider than the shaft
  const r = Math.max(3.2, hw * 0.028);
  for (let k = 0; k < 9; k++) {
    const t = k / 8, x = -cw + 2 * cw * t, z = -cd + 2 * cd * t;
    const pts = [[x, cd], [x, -cd]];
    if (k > 0 && k < 8) pts.push([cw, z], [-cw, z]);
    for (const [px, pz] of pts) {
      K.column(px, pz, r, ySty, yCol - 2, stone, false);
      K.box(px - r * 1.7, yCol - 2.6, pz - r * 1.1, px + r * 1.7, yCol, pz + r * 1.1, K.shade(stone, 1.06));
    }
  }
  // the entablature: plain beam, frieze and a deep cornice
  const ent = K.rect(cw + r * 1.6, cd + r * 1.6);
  K.ring(ent, yCol, yEnt - 4, K.shade(stone, 1.02), FACADE.plain); K.cap(ent, yEnt - 4, stone);
  K.cap(ent, yCol, K.shade(stone, 0.6), false);
  K.band(ent, yCol + (yEnt - yCol) * 0.38, 1.5, 0.8, K.shade(stone, 0.92));
  K.band(ent, yEnt - 4, 4, 3, K.shade(stone, 1.08));
  // the stepped pyramid in pale aluminium, from the cornice to a flat summit
  STL_T2.steps(K, cw + r * 1.2, cd + r * 1.2, cw * 0.36, cd * 0.36, yEnt, yPyr, 12, metal);
  // small stone acroteria (corner ornaments) where the pyramid meets the cornice
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const ax = sx * (cw + r * 1.6 - 3), az = sz * (cd + r * 1.6 - 3);
    K.box(ax - 3.5, yEnt, az - 3.5, ax + 3.5, yEnt + 5, az + 3.5, K.shade(stone, 1.05));
    K.pyramid(K.rect(2.6, 2.6, ax, az), yEnt + 5, 6, K.shade(stone, 1.05));
  }
  // the summit: a pedestal with the two griffins sitting back to back, looking out east and west
  K.prism(K.rect(cw * 0.3, cd * 0.22), yPyr, yTop - 4, K.shade(metal, 1.05), FACADE.plain);
  K.prism(K.rect(cw * 0.33, cd * 0.25), yTop - 4, yTop, K.shade(metal, 1.12), FACADE.plain);
  for (const dir of [-1, 1]) STL_T2.griffin(K, dir * cw * 0.17, yTop, 0, 19, dir, gold);
  // street level: a tall bronze entrance under a stone frame, up a few steps from the street
  const ew = Math.min(28, hw * 0.2);
  K.box(-ew - 5, 0, hd, ew + 5, 3, hd + 8, K.shade(stone, 0.95));
  K.box(-ew - 7, 0, hd, -ew - 1, 44, hd + 3, K.shade(stone, 1.05)); K.box(ew + 1, 0, hd, ew + 7, 44, hd + 3, K.shade(stone, 1.05));
  K.box(-ew - 7, 44, hd, ew + 7, 50, hd + 3.5, K.shade(stone, 1.08));
  K.panel('front', 0, 3, ew * 2, 38, hd, [62, 52, 38], 3);
  K.panels('front', -ew * 0.66, ew * 0.66, 3, 3, ew * 0.5, 22, hd + 0.4, [120, 92, 52], 0);
  K.flag(-ew - 34, hd + 6, 0, 46);
};

// The Railway Exchange Building (1914): a whole block of cream terra cotta, 21 floors. A department store base
// fills the block; above it the floors make an E, with two deep light courts open to the back, under a heavy
// cornice.
STL.railway = K => {
  const { hw, hd, H } = K, tc = K.col, trim = K.shade(tc, 1.05), dark = [62, 70, 78];
  const yB = Math.round(H * 0.14 / 20) * 20, yA = H - 26, yC = H - 6;
  // the base: shop windows on the street, a mezzanine, then a belt course
  const base = K.rect(hw, hd);
  K.ring(base, 0, yB, K.shade(tc, 0.97), FACADE.plain); K.cap(base, yB, K.shade(K.roof, 1.1));
  const bay = 2 * hw / 11, bayS = 2 * hd / 10;
  for (let k = 0; k < 11; k++) {
    const u = -hw + bay * (k + 0.5);
    K.panel('front', u, 4, bay - 8, 22, hd, dark, 3); K.panel('front', u, 32, bay - 8, yB - 40, hd, dark, 3);
    K.panel('back', u, 32, bay - 8, yB - 40, -hd, dark, 3);
  }
  for (let k = 0; k < 10; k++) {
    const u = -hd + bayS * (k + 0.5);
    for (const f of ['left', 'right']) { K.panel(f, u, 4, bayS - 8, 22, f === 'left' ? -hw : hw, dark, 3); K.panel(f, u, 32, bayS - 8, yB - 40, f === 'left' ? -hw : hw, dark, 3); }
  }
  // the store's piers between the big windows, and a thin canopy over the sidewalk
  K.ribs(base, 0, yB - 4, bay, 4, 1.6, trim);
  K.box(-hw + 6, 27, hd, hw - 6, 29, hd + 12, [70, 64, 58]);
  K.band(base, yB - 4, 4, 2.2, trim);
  // the E: a front bar the full width, and three wings reaching back, with two light courts between them
  const ww = hw * 0.44, zc = hd - hd * 0.72, wc = ww / 2;
  const E = [[-hw, hd], [hw, hd], [hw, -hd], [hw - ww, -hd], [hw - ww, zc], [wc, zc], [wc, -hd], [-wc, -hd], [-wc, zc], [-hw + ww, zc], [-hw + ww, -hd], [-hw, -hd]];
  K.ring(E, yB, yA, tc, FACADE.grid);
  K.ring(E, yA, yC, trim, FACADE.classic);
  const parts = [K.rect(hw, (hd - zc) / 2, 0, (hd + zc) / 2), K.rect(ww / 2, (zc + hd) / 2, -hw + ww / 2, (zc - hd) / 2), K.rect(wc, (zc + hd) / 2, 0, (zc - hd) / 2), K.rect(ww / 2, (zc + hd) / 2, hw - ww / 2, (zc - hd) / 2)];
  for (const p of parts) K.cap(p, yC, K.roof);
  // piers of terra cotta up the street faces, in pairs of windows, and the string course under the attic
  K.ribs([[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]], yB, yA - 2, 26, 3, 1.4, trim, true);
  K.band([[-hw, hd], [hw, hd], [hw, zc], [-hw, zc]], yA - 2, 2.5, 1.5, K.shade(tc, 1.08));
  // the heavy cornice and its low parapet, round each part of the E (offset so their tops never coincide)
  const cor = K.shade(tc, 0.98);
  parts.forEach((p, i) => { K.band(p, yC - 3 - 0.4 * i, 3, 4, K.shade(tc, 1.04)); K.band(p, yC - 0.4 * i, 5, 9, cor); K.band(p, yC + 4.6 - 0.4 * i, 2.5, 3, K.shade(tc, 1.1)); });
  // the roof: plant rooms and a water tank on the front bar
  K.prism(K.rect(hw * 0.22, (hd - zc) * 0.28, -hw * 0.3, (hd + zc) / 2), yC, yC + 18, K.shade(tc, 0.85), FACADE.plain);
  K.prism(K.rect(hw * 0.12, (hd - zc) * 0.22, hw * 0.45, (hd + zc) / 2), yC, yC + 12, K.shade(tc, 0.85), FACADE.plain);
  K.cyl(hw * 0.45, yC + 12, (hd + zc) / 2, 6, 10, [92, 72, 56], 10);
};

// The Wainwright Building (1891, Adler and Sullivan): one of the first true skyscrapers. A two-storey sandstone
// base, then seven floors of tall red brick piers with the windows and their ornamented terra cotta spandrels set
// back between them, a deep frieze of leafy terra cotta with round windows, and a thin flat slab of a cornice.
// The plan is a U round a light court open at the back.
STL.wainwright = K => {
  const { hw, hd, H } = K, brick = K.col, tc = [168, 84, 56], tcL = [184, 102, 70], sp = [122, 60, 44], spL = [150, 80, 58], sand = [140, 98, 76], gran = [116, 56, 50];
  const glass = [58, 64, 72];
  const yB = H * 0.215, yF = H * 0.855, yC = H * 0.95, r = 3.2;
  const cw = hw * 0.11, nF = 13, nS = 11, bw = (2 * hw - 2 * cw) / nF, bs = (2 * hd - 2 * cw) / nS, pw = Math.min(bw, bs) * 0.38;
  // the light court: the middle of the back, above the base
  const cx = hw * 0.4, cz = -hd * 0.05;
  // the base: brown sandstone, two storeys, on a red granite plinth
  const base = K.rect(hw, hd);
  K.ring(base, 0, yB, sand, FACADE.plain); K.cap(base, yB, K.shade(sand, 0.7));
  K.band(base, 0, 3.5, 1, gran);
  K.band(base, yB - 3, 3, 1.6, K.shade(sand, 1.1));
  K.band(base, yB * 0.5, 1.6, 0.8, K.shade(sand, 1.08));
  const g = yB * 0.5;
  // big shop windows on the ground floor, one to every two bays, and the second floor's windows above
  for (let k = 0; k < nF; k += 2) {
    const u = -hw + cw + bw * (k + (k + 1 < nF ? 1 : 0.5));
    if (Math.abs(u) > bw * 1.2) K.panel('front', u, 4, (k + 1 < nF ? 2 * bw : bw) - 4, g - 7, hd, glass, 3);
  }
  for (let k = 0; k < nS; k += 2) {
    const u = -hd + cw + bs * (k + (k + 1 < nS ? 1 : 0.5));
    for (const f of ['left', 'right']) K.panel(f, u, 4, (k + 1 < nS ? 2 * bs : bs) - 4, g - 7, f === 'left' ? -hw : hw, glass, 3);
  }
  for (let k = 0; k < nF; k++) K.panel('front', -hw + cw + bw * (k + 0.5), g + 3, bw - pw - 1, yB - g - 8, hd, glass, 3);
  for (let k = 0; k < nS; k++) for (const f of ['left', 'right']) K.panel(f, -hd + cw + bs * (k + 0.5), g + 3, bs - pw - 1, yB - g - 8, f === 'left' ? -hw : hw, glass, 3);
  // the main door, in the middle of the front, under a round arch in a deep stone frame
  K.box(-bw * 1.1, 0, hd, bw * 1.1, g + 6, hd + 2, K.shade(sand, 1.1));
  K.panel('front', 0, 0, bw * 1.4, g - 8, hd + 2, [56, 40, 30], 3, true);
  // the shaft's core, set back behind the piers (the spandrels are its wall); plain brick on the back and court
  const core = [[-hw + r, hd - r], [hw - r, hd - r], [hw - r, -hd], [cx, -hd], [cx, cz], [-cx, cz], [-cx, -hd], [-hw + r, -hd]];
  for (let i = 0; i < core.length; i++) {
    const a = core[i], b = core[(i + 1) % core.length], street = i === 0 || i === 1 || i === 7;
    K.wall(a, b, yB, yC, street ? sp : K.shade(brick, 0.9), street ? FACADE.plain : FACADE.punched, street ? yC : yF);
  }
  // the windows, floor by floor, and a raised ornament strip along each spandrel
  const fh = (yF - yB) / 7;
  for (let f = 0; f < 7; f++) {
    const y = yB + f * fh;
    for (let k = 0; k < nF; k++) K.panel('front', -hw + cw + bw * (k + 0.5), y + fh * 0.3, bw - pw - 0.6, fh * 0.62, hd - r, glass, 3);
    for (let k = 0; k < nS; k++) for (const s of ['left', 'right']) K.panel(s, -hd + cw + bs * (k + 0.5), y + fh * 0.3, bs - pw - 0.6, fh * 0.62, s === 'left' ? -hw + r : hw - r, glass, 3);
    if (f > 0) {
      K.box(-hw + cw, y + fh * 0.06, hd - r, hw - cw, y + fh * 0.22, hd - r + 0.9, spL);
      for (const sx of [-1, 1]) K.box(sx * (hw - r), y + fh * 0.06, -hd + cw, sx * (hw - r + 0.9), y + fh * 0.22, hd - cw, spL);
    }
  }
  // the piers: tall, unbroken, red brick, one between every pair of windows, and the broad corner piers
  for (let k = 1; k < nF; k++) { const x = -hw + cw + bw * k; K.box(x - pw / 2, yB, hd - r, x + pw / 2, yF, hd, brick, 0, 'b'); }
  for (let k = 1; k < nS; k++) for (const sx of [-1, 1]) { const z = -hd + cw + bs * k; K.box(sx * (hw - r), yB, z - pw / 2, sx * hw, yF, z + pw / 2, brick, 0, 'b'); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * (hw - cw), yB, sz * (hd - cw), sx * hw, yF, sz * hd, brick, 0, 'b');
  // the frieze: a deep band of leafy terra cotta with a round window over every bay, framed top and bottom
  K.box(-hw, yF, hd - r - 1, hw, yC, hd, tc);
  for (const sx of [-1, 1]) K.box(sx * (hw - r - 1), yF, -hd, sx * hw, yC, hd - r - 1, tc, 0, sx > 0 ? 'w' : 'e');
  K.box(-hw - 0.6, yF, hd - 1, hw + 0.6, yF + 2, hd + 0.6, tcL);
  for (const sx of [-1, 1]) K.box(sx * hw, yF, -hd, sx * (hw + 0.6), yF + 2, hd - 1, tcL);
  const ym = (yF + yC) / 2;
  for (let k = 0; k < nF; k++) {
    const u = -hw + cw + bw * (k + 0.5);
    // a raised square of leafy ornament round each round window
    K.box(u - bw * 0.36, yF + 4, hd, u + bw * 0.36, yC - 3, hd + 0.5, tcL);
    STL_T2.disc(K, 'front', u, ym, Math.min(2.6, bw * 0.2), hd + 0.5, glass, 3, 10);
    STL_T2.disc(K, 'front', u, ym, Math.min(3.6, bw * 0.28), hd + 0.2, tc, 0, 10);
    K.box(u + bw / 2 - 0.8, yF + 2, hd, u + bw / 2 + 0.8, yC - 1.5, hd + 1, K.shade(tc, 0.9));
  }
  for (let k = 0; k < nS; k++) for (const s of ['left', 'right']) {
    const u = -hd + cw + bs * (k + 0.5), wp = s === 'left' ? -hw : hw, sx = s === 'left' ? -1 : 1;
    const zc0 = -u, z = -(u + bs / 2);
    K.box(sx * hw, yF + 4, zc0 - bs * 0.36, sx * (hw + 0.5), yC - 3, zc0 + bs * 0.36, tcL);
    STL_T2.disc(K, s, u, ym, Math.min(2.6, bs * 0.2), wp + sx * 0.5, glass, 3, 10);
    STL_T2.disc(K, s, u, ym, Math.min(3.6, bs * 0.28), wp + sx * 0.2, tc, 0, 10);
    if (Math.abs(z) < hd - cw) K.box(sx * hw, yF + 2, z - 0.8, sx * (hw + 1), yC - 1.5, z + 0.8, K.shade(tc, 0.9));
  }
  // the cornice: one flat slab sticking far out, darker underneath, round the U
  const o = 8, o2 = 3, t = 5, top = [K.roof, K.shade(tc, 0.95), K.shade(tc, 0.55)];
  K.box(-hw - o, yC, cz - o2, hw + o, yC + t, hd + o, top);
  for (const sx of [-1, 1]) K.box(sx * (hw + o), yC, -hd - o, sx * (cx - o2), yC + t, cz - o2, top);
  // a small stair and lift house on the roof
  K.prism(K.rect(hw * 0.14, hd * 0.12, 0, hd * 0.35), yC + t, yC + t + 11, K.shade(brick, 0.85), FACADE.plain);
};

// The Old Post Office (1884): a grey granite Second Empire block. Pavilions stand forward at the corners and in
// the middle of each side, each under its own tall mansard roof with dormers, and over the main front a great
// square dome with a lantern.
STL.oldpost = K => {
  const { hw, hd, H } = K, gr = K.col, gr2 = K.shade(gr, 0.92), slate = K.roof, rust = K.shade(gr, 0.86);
  const yE = H * 0.72, out = 7, pw = hw * 0.17, pd = hd * 0.2, mw = hw * 0.18;
  const fl = (yE - 30) / 3;
  // a block of the building: rusticated ground floor with arched openings, three floors of tall windows,
  // string courses, its cornice
  const block = (pts, y0, ofs, arches) => {
    K.ring(pts, y0, 30, rust, FACADE.plain);
    K.ring(pts, 30, yE, gr, FACADE.classic); K.cap(pts, yE, K.shade(gr, 0.8));
    K.band(pts, 28 + ofs, 3, 1.2, K.shade(gr, 1.05));
    for (let k = 1; k < 3; k++) K.band(pts, 30 + fl * k - 1 + ofs, 1.6, 0.8, K.shade(gr, 1.04));
    K.band(pts, yE - 4 + ofs, 4, 3, K.shade(gr, 1.08));
  };
  // the main block, set back from the pavilions
  const main = K.rect(hw - out, hd - out);
  block(main, 0, 0);
  // the pavilions: four corners, the middle of each side
  const pav = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pav.push([sx * (hw - pw), sz * (hd - pd), pw, pd]);
  pav.push([0, hd - pd, mw, pd], [0, -hd + pd, mw, pd], [-hw + pd, 0, pd, mw * 0.8], [hw - pd, 0, pd, mw * 0.8]);
  pav.forEach(([x, z, w, d], i) => block(K.rect(w, d, x, z), 0, 0.5 + (i % 2) * 0.3));
  // arched doors and windows in the rusticated ground floor, between pilasters on the upper floors
  const arch = [58, 62, 68];
  const n = 9;
  for (let k = 0; k < n; k++) {
    const u = -hw + 2 * hw * (k + 0.5) / n;
    K.panel('front', u, 3, Math.min(14, hw * 0.08), 16, Math.abs(u) < mw ? hd : (Math.abs(u) > hw - 2 * pw ? hd : hd - out), arch, 3, true);
  }
  for (let k = 0; k < 7; k++) {
    const u = -hd + 2 * hd * (k + 0.5) / 7, onPav = Math.abs(u) < mw * 0.8 || Math.abs(u) > hd - 2 * pd;
    for (const f of ['left', 'right']) K.panel(f, u, 3, 12, 16, (f === 'left' ? -1 : 1) * (onPav ? hw : hw - out), arch, 3, true);
  }
  // paired columns on the centre pavilion, two storeys tall, and a pediment over them
  for (const sx of [-1, 1]) for (const k of [0.45, 0.85]) {
    K.column(sx * mw * k, hd + 3, 2.8, 30, 30 + fl * 2 - 1, K.shade(gr, 1.06), true);
  }
  K.box(-mw, 30 + fl * 2 - 1, hd - 1, mw, 30 + fl * 2 + 3, hd + 6, K.shade(gr, 1.08));
  K.pediment(0, hd + 6, mw * 0.95, 30 + fl * 2 + 3, 12, 7, K.shade(gr, 1.04));
  // mansard roofs: steep slate slopes with a flat top, cresting along the ridge, dormers on the slopes
  const mansard = (x, z, w, d, y, h, inset, nd, sides) => {
    const p0 = K.rect(w, d, x, z), p1 = K.rect(w - inset, d - inset, x, z);
    K.loft(p0, y, p1, y + h, slate, 0, K.shade(slate, 0.9));
    K.band(p1, y + h, 1.4, 0.8, [70, 74, 78]);
    // dormers: a little gabled window standing out of the slope, on each of the given sides
    const dh = h * 0.45, dy = y + h * 0.12;
    for (const s of sides) {
      const along = s === 'f' || s === 'b' ? w : d;
      for (let k = 0; k < nd; k++) {
        const u = -along + 2 * along * (k + 0.5) / nd, dw = Math.min(6, along / nd * 0.32);
        if (s === 'f' || s === 'b') {
          const sz = s === 'f' ? 1 : -1, zf = z + sz * (d - inset * 0.12), zb = z + sz * (d - inset * 0.7);
          K.box(x + u - dw, dy, Math.min(zf, zb), x + u + dw, dy + dh, Math.max(zf, zb), gr);
          K.panel(s === 'f' ? 'front' : 'back', s === 'f' ? x + u : -(x + u), dy + 2, dw * 1.1, dh - 5, zf, arch, 3, true);
          K.pediment(x + u, zf + sz * 0.5, dw + 1.2, dy + dh, dw * 0.8, sz * (Math.abs(zf - zb) + 0.5), K.shade(gr, 1.05));
        } else {
          const sx = s === 'r' ? 1 : -1, xf = x + sx * (w - inset * 0.12), xb = x + sx * (w - inset * 0.7);
          K.box(Math.min(xf, xb), dy, z + u - dw, Math.max(xf, xb), dy + dh, z + u + dw, gr);
          K.panel(s === 'r' ? 'right' : 'left', -(z + u), dy + 2, dw * 1.1, dh - 5, xf, arch, 3, true);
          K.pedimentSide(xf + sx * 0.5, z + u, dw + 1.2, dy + dh, dw * 0.8, Math.abs(xf - xb) + 0.5, K.shade(gr, 1.05), sx);
        }
      }
    }
  };
  // the main roof, lower, between the pavilions
  mansard(0, 0, hw - out - 1, hd - out - 1, yE, H * 0.16, 9, 0, []);
  // the corner pavilions' roofs, taller, with dormers on their two outer faces
  for (const [x, z, w, d] of pav.slice(0, 4)) mansard(x, z, w + 1.5, d + 1.5, yE, H * 0.24, 11, 2, [z > 0 ? 'f' : 'b', x > 0 ? 'r' : 'l']);
  // the side and back pavilions
  mansard(0, -hd + pd, mw + 1.5, pd + 1.5, yE, H * 0.24, 11, 3, ['b']);
  mansard(-hw + pd, 0, pd + 1.5, mw * 0.8 + 1.5, yE, H * 0.24, 11, 3, ['l']);
  mansard(hw - pd, 0, pd + 1.5, mw * 0.8 + 1.5, yE, H * 0.24, 11, 3, ['r']);
  // the great dome over the main front: a square base, then curved sides rising to a lantern
  const dz = hd - pd - 2, dw0 = mw + 1.5, dd0 = pd + 1.5;
  K.prism(K.rect(dw0, dd0, 0, dz), yE, yE + 8, gr, FACADE.plain);
  K.band(K.rect(dw0, dd0, 0, dz), yE + 6, 3, 1.5, K.shade(gr, 1.08));
  const prof = [[1, 0], [0.97, 0.18], [0.9, 0.36], [0.78, 0.54], [0.62, 0.7], [0.42, 0.84], [0.26, 0.92]], dh = H * 0.42, y0 = yE + 9;
  for (let i = 0; i + 1 < prof.length; i++) {
    const a = prof[i], b = prof[i + 1];
    K.loft(K.rect(dw0 * a[0], dd0 * a[0], 0, dz), y0 + dh * a[1], K.rect(dw0 * b[0], dd0 * b[0], 0, dz), y0 + dh * b[1], i % 2 ? slate : K.shade(slate, 1.06));
  }
  const yl = y0 + dh * 0.92, lw = dw0 * 0.26, ld = dd0 * 0.26;
  K.cap(K.rect(lw, ld, 0, dz), yl, slate);
  // oval windows on the dome's faces, and the lantern with its little roof and finial
  STL_T2.disc(K, 'front', 0, y0 + dh * 0.3, 4, dz + dd0 * 0.93, arch, 3, 10);
  K.prism(K.rect(lw * 0.8, ld * 0.8, 0, dz), yl, yl + 12, gr, FACADE.classic, gr);
  K.loft(K.rect(lw * 0.95, ld * 0.95, 0, dz), yl + 12, K.rect(lw * 0.2, ld * 0.2, 0, dz), yl + 22, slate, 0, slate);
  K.cyl(0, yl + 22, dz, 0.8, 10, [90, 92, 96], 6);
  // granite steps up to the front doors
  K.box(-mw, 0, hd, mw, 2.5, hd + 10, K.shade(gr, 1.02));
  K.flag(mw + 8, hd + 9, 0, 40);
};

// The Chase Park Plaza: the Art Deco Park Plaza tower (1931) in buff brick, setting back in its upper floors
// to a stepped crown, beside the lower Chase Hotel wing (1922). It faces Forest Park across Kingshighway.
STL.chasepark = K => {
  const { hw, hd, H } = K, brick = K.col, stone = K.shade(brick, 1.12), wing = K.shade(brick, 0.94);
  // the Chase wing on the left: ten floors, a stone base and a cornice
  const wx0 = -hw, wx1 = -hw + 2 * hw * 0.4, wcx = (wx0 + wx1) / 2, wwd = (wx1 - wx0) / 2, yW = H * 0.38;
  const wp = K.rect(wwd, hd, wcx, 0);
  K.ring(wp, 0, 24, stone, FACADE.plain);
  K.ring(wp, 24, yW - 8, wing, FACADE.punched);
  K.ring(wp, yW - 8, yW, K.shade(wing, 1.04), FACADE.plain); K.cap(wp, yW, K.roof);
  K.band(wp, 22, 3, 1.4, stone);
  K.band(wp, yW - 3, 3, 3, stone);
  K.panels('front', wcx - wwd + 14, wcx + wwd - 14, 5, 4, 14, 14, hd, [40, 44, 50], 3);
  // the tower on the right: a T of a broad base, then a shaft with notched corners
  const tx = (wx1 + hw) / 2, tw = (hw - wx1) / 2;
  const tb = K.rect(tw, hd, tx, 0);
  K.ring(tb, 0, 28, stone, FACADE.plain);
  K.ring(tb, 28, H * 0.24, brick, FACADE.punched); K.cap(tb, H * 0.24, K.roof);
  K.band(tb, 26, 3, 1.4, stone);
  K.band(tb, H * 0.24 - 3, 3, 2, stone);
  const s1 = K.notch(tw * 0.86, hd * 0.82, tw * 0.16, tx, 0);
  const y1 = H * 0.7, y2 = H * 0.8, y3 = H * 0.89, y4 = H * 0.95;
  K.ring(s1, H * 0.24, y1, brick, FACADE.piers); K.cap(s1, y1, K.roof);
  K.ribs(s1, H * 0.24, y1 - 2, 16, 3, 1.6, K.shade(brick, 1.06), true);
  K.band(s1, y1 - 2, 2.5, 1.5, stone);
  // the setbacks, each with its own piers rising a little above the parapet
  const s2 = K.notch(tw * 0.7, hd * 0.62, tw * 0.14, tx, 0);
  K.ring(s2, y1, y2, brick, FACADE.piers); K.cap(s2, y2, K.roof);
  K.ribs(s2, y1, y2 + 4, 16, 3, 1.6, K.shade(brick, 1.06), true);
  const s3 = K.notch(tw * 0.52, hd * 0.46, tw * 0.1, tx, 0);
  K.ring(s3, y2, y3, brick, FACADE.piers); K.cap(s3, y3, K.roof);
  K.ribs(s3, y2, y3 + 4, 14, 3, 1.6, K.shade(brick, 1.06), true);
  // the crown: a last stepped block with tall stone fins, and a slim top
  const s4 = K.rect(tw * 0.34, hd * 0.3, tx, 0);
  K.ring(s4, y3, y4, K.shade(brick, 1.04), FACADE.piers); K.cap(s4, y4, K.roof);
  K.ribs(s4, y3, y4 + 6, 10, 2.6, 1.8, stone);
  const s5 = K.rect(tw * 0.24, hd * 0.21, tx, 0), y5 = (y4 + H) / 2;
  K.prism(s5, y4, y5, K.shade(brick, 1.06), FACADE.piers);
  K.ribs(s5, y4, y5 + 4, 8, 2.4, 1.6, stone);
  const s6 = K.rect(tw * 0.15, hd * 0.13, tx, 0);
  K.prism(s6, y5, H - 4, K.shade(brick, 1.08), FACADE.plain);
  K.band(s6, H - 7, 3, 1.2, stone);
  K.prism(K.rect(tw * 0.1, hd * 0.08, tx, 0), H - 4, H, stone, FACADE.plain);
  K.cyl(tx, H, 0, 0.8, 16, [150, 150, 150], 6);
  // a soft light along the crown's top at night
  K.glow(tx - tw * 0.34, y4 - 1.5, hd * 0.3 + 0.8, tx + tw * 0.34, y4, hd * 0.3 + 1.4, [200, 160, 100]);
  // the entrance: a deep porte-cochere canopy over the drive, lit beneath, on stone posts
  K.box(tx - 34, 22, hd, tx + 34, 26, hd + 26, [[150, 132, 104], stone, [70, 62, 52]]);
  for (const sx of [-1, 1]) K.box(tx + sx * 31 - 2, 0, hd + 21, tx + sx * 31 + 2, 22, hd + 25, stone);
  K.glow(tx - 30, 21.4, hd + 4, tx + 30, 21.9, hd + 22, [255, 220, 160]);
  K.panel('front', tx, 0, 30, 18, hd, [44, 40, 36], 3);
  K.flag(tx - 40, hd + 18, 0, 40); K.flag(tx + 40, hd + 18, 0, 40, [40, 60, 140]);
};

// The Continental Life Building (1930): a slim Art Deco tower of buff brick, the tallest in Midtown. Strong piers
// run straight up the shaft, then the tower steps in three times to a stepped crown with a little lantern.
STL.continental = K => {
  const { hw, hd, H } = K, brick = K.col, stone = K.shade(brick, 1.12), pier = K.shade(brick, 1.05);
  const yB = 40, y1 = H * 0.73, y2 = H * 0.81, y3 = H * 0.87, y4 = H * 0.92;
  // the base: two stone storeys, shop windows and a deep doorway
  const b = K.rect(hw, hd);
  K.ring(b, 0, yB, stone, FACADE.plain); K.cap(b, yB, K.roof);
  K.band(b, yB - 3, 3, 1.5, K.shade(stone, 1.04));
  K.panels('front', -hw + 18, hw - 18, 4, 4, 18, 18, hd, [40, 44, 50], 3);
  K.box(-12, 0, hd, 12, 30, hd + 2, K.shade(stone, 1.06));
  K.panel('front', 0, 0, 16, 24, hd + 2, [60, 50, 40], 3);
  // the shaft: corners stepped in, tall window strips between brick piers
  const s1 = K.notch(hw * 0.96, hd * 0.95, hw * 0.1);
  K.ring(s1, yB, y1, brick, FACADE.piers); K.cap(s1, y1, K.roof);
  K.ribs(s1, yB, y1 + 3, 12, 2.6, 1.6, pier, true);
  K.band(s1, y1 - 2, 2, 1.2, stone);
  // three setbacks, the piers of each running up past its parapet like the teeth of a crown
  const s2 = K.notch(hw * 0.78, hd * 0.76, hw * 0.1);
  K.ring(s2, y1, y2, brick, FACADE.piers); K.cap(s2, y2, K.roof);
  K.ribs(s2, y1, y2 + 4, 12, 2.6, 1.6, pier, true);
  const s3 = K.notch(hw * 0.6, hd * 0.58, hw * 0.08);
  K.ring(s3, y2, y3, brick, FACADE.piers); K.cap(s3, y3, K.roof);
  K.ribs(s3, y2, y3 + 4, 11, 2.4, 1.6, pier, true);
  const s4 = K.rect(hw * 0.44, hd * 0.42);
  K.ring(s4, y3, y4, K.shade(brick, 1.03), FACADE.piers); K.cap(s4, y4, K.roof);
  K.ribs(s4, y3, y4 + 4, 10, 2.4, 1.6, stone);
  // the stepped top and the lantern, lit softly at night
  STL_T2.steps(K, hw * 0.34, hd * 0.32, hw * 0.18, hd * 0.17, y4, H - 14, 3, K.shade(brick, 1.06));
  K.prism(K.rect(hw * 0.12, hd * 0.12), H - 14, H - 4, stone, FACADE.plain);
  K.glow(-hw * 0.12 - 0.6, H - 10, -hd * 0.12 - 0.6, hw * 0.12 + 0.6, H - 8.5, hd * 0.12 + 0.6, [196, 156, 96]);
  K.pyramid(K.rect(hw * 0.12, hd * 0.12), H - 4, 8, stone);
  K.cyl(0, H + 4, 0, 0.8, 12, [150, 150, 150], 6);
};
