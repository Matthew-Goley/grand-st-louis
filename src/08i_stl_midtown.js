// ---------- St. Louis landmark buildings: Midtown, the Central West End and Forest Park (modelled with the kit in 08e_stl_kit.js) ----------
STL_DEF.fox = { name: 'Fabulous Fox Theatre', at: [0.7528, 0.3775], w: 180, d: 260, H: 120, set: 24, wall: '#e0d2b0', roof: '#7a6a58', reach: 600 };
STL_DEF.collegechurch = { name: 'St. Francis Xavier College Church', at: [0.7578, 0.4195], w: 150, d: 260, H: 300, set: 30, wall: '#9a9c9c', roof: '#55585c', reach: 600 };
STL_DEF.cathedral = { name: 'Cathedral Basilica', at: [0.7148, 0.4205], w: 240, d: 420, H: 300, set: 40, wall: '#9e9a90', roof: '#4f8a6a', reach: 600 };

// Helpers shared by the buildings in this file (one object, so this file adds only one name to the shared scope)
const STL_MT = {
  // one triangle by its three corners [x, y, z], turned to face the direction want (the kit's own coordinates)
  tri(K, a, b, c, want, col, mat) {
    const L = K.L, F = K.F, A = K.P(...a), B = K.P(...b), C = K.P(...c);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * F * want[0] + ny * want[1] + nz * F * want[2] >= 0) L.tri(A, B, C, K.c(col), mat || 0); else L.tri(A, C, B, K.c(col), mat || 0);
    K.top = Math.max(K.top, a[1], b[1], c[1]);
  },
  // one flat four-cornered face, turned to face want
  quad(K, a, b, c, d, want, col, mat) {
    quadFacing(K.L, K.P(...a), K.P(...b), K.P(...c), K.P(...d), [K.F * want[0], want[1], K.F * want[2]], K.c(col), mat || 0);
    K.top = Math.max(K.top, a[1], b[1], c[1], d[1]);
  },
  // adds triangle i0 i1 i2 (vertex numbers already in the mesh), wound so it faces the way its corners' normals
  // point (used for smooth curved surfaces whose corners carry their own normals)
  smoothTri(L, i0, i1, i2) {
    const f = L.f, b = L.b, o0 = i0 * 11, o1 = i1 * 11, o2 = i2 * 11;
    const ux = f[o1] - f[o0], uy = f[o1 + 1] - f[o0 + 1], uz = f[o1 + 2] - f[o0 + 2], vx = f[o2] - f[o0], vy = f[o2 + 1] - f[o0 + 1], vz = f[o2 + 2] - f[o0 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) < 1e-6) return;  // (a corner squeezed to a point: nothing to draw)
    let wx = 0, wy = 0, wz = 0; for (const o of [o0, o1, o2]) { wx += b[o * 4 + 12]; wy += b[o * 4 + 13]; wz += b[o * 4 + 14]; }
    if (nx * wx + ny * wy + nz * wz >= 0) L.i3(i0, i1, i2); else L.i3(i0, i2, i1);
  },
  // a smooth surface turned round an upright axis at (cx, cz), like a vase on a potter's wheel: prof lists
  // [radius, height] points of its outline from one end to the other, n segments round, from angle a0 to a1
  // (all the way round by default). The surface faces out when the outline runs upward and in toward the
  // axis when it runs downward (so a shell is drawn twice, up its outside and back down its inside)
  lathe(K, cx, cz, prof, n, col, mat, a0, a1) {
    const L = K.L, F = K.F, c = K.c(col), m = prof.length, k0 = L.n;
    a0 = a0 || 0; a1 = a1 == null ? TAU : a1;
    for (let j = 0; j < m; j++) {
      const p = prof[Math.max(0, j - 1)], q = prof[Math.min(m - 1, j + 1)];
      // (the surface's slope here, from the points either side; its normal is square to it)
      const tr = q[0] - p[0], ty = q[1] - p[1], tl = Math.hypot(tr, ty) || 1, nr = ty / tl, ny = -tr / tl;
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, ca = Math.cos(a), sa = Math.sin(a), Q = K.P(cx + ca * prof[j][0], prof[j][1], cz + sa * prof[j][0]);
        L.v(Q[0], Q[1], Q[2], F * ca * nr, ny, F * sa * nr, c, mat || 0);
      }
      K.top = Math.max(K.top, prof[j][1]);
    }
    for (let j = 0; j + 1 < m; j++) for (let i = 0; i < n; i++) {
      const a = k0 + j * (n + 1) + i, e = a + n + 1;
      STL_MT.smoothTri(L, a, a + 1, e + 1); STL_MT.smoothTri(L, a, e + 1, e);
    }
  },
  // the outline of a window or doorway on a wall, as [along, height] points: w wide, standing on y, its straight
  // sides h tall, then a top that is flat (kind 0), a half circle (1, a round Romanesque arch) or two arcs
  // meeting in a point (2, a pointed Gothic arch)
  arch(u, y, w, h, kind) {
    const pts = [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h]];
    if (kind === 1) for (let k = 1; k < 10; k++) { const a = k / 10 * Math.PI; pts.push([u + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2]); }
    if (kind === 2) {
      // (each arc is centred on the far side's springing point, so the two meet at the apex 0.87 w up)
      for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 3; pts.push([u - w / 2 + Math.cos(a) * w, y + h + Math.sin(a) * w]); }
      for (let k = 1; k < 5; k++) { const a = 2 * Math.PI / 3 + k / 5 * Math.PI / 3; pts.push([u + w / 2 + Math.cos(a) * w, y + h + Math.sin(a) * w]); }
    }
    pts.push([u - w / 2, y + h]);
    return pts;
  },
  // a round window (a rose window, an oculus), n sided
  circle(u, yc, r, n) { return Array.from({ length: n || 16 }, (_, k) => { const a = k / (n || 16) * TAU; return [u + Math.cos(a) * r, yc + Math.sin(a) * r]; }); },
  // a flat panel laid on a wall: the wall passes through o ([x, z]) running along dir ([dx, dz], a unit
  // vector), facing out along nrm ([nx, nz]); pts are [along, height] points of a shape that bulges outward
  // everywhere (a window, an arch, a circle); it stands off the wall by off
  onWall(K, o, dir, nrm, pts, off, col, mat) {
    const L = K.L, c = K.c(col), k0 = L.n, F = K.F;
    for (const [u, y] of pts) { const Q = K.P(o[0] + dir[0] * u + nrm[0] * off, y, o[1] + dir[1] * u + nrm[1] * off); L.v(Q[0], Q[1], Q[2], F * nrm[0], 0, F * nrm[1], c, mat || 0); K.top = Math.max(K.top, y); }
    for (let i = 1; i + 1 < pts.length; i++) STL_MT.smoothTri(L, k0, k0 + i, k0 + i + 1);
  },
  // the same on one of the four sides of the building: 'front' (+z) 'back' (-z) 'right' (+x) 'left' (-x), the
  // wall standing at pos (its z for front and back, its x for the sides)
  face(K, side, pos, pts, off, col, mat) {
    const S = { front: [[0, pos], [1, 0], [0, 1]], back: [[0, pos], [-1, 0], [0, -1]], right: [[pos, 0], [0, -1], [1, 0]], left: [[pos, 0], [0, 1], [-1, 0]] }[side];
    STL_MT.onWall(K, S[0], S[1], S[2], pts, off, col, mat);
  },
  // a pitched roof whose ridge runs front to back (along z) over x = xc, w either side, from z0 to z1: eaves at
  // y, ridge h higher, the eaves hanging over by o; the triangular gable ends (in endC) are drawn where ends
  // says ('f' the +z end, 'b' the -z end)
  gableZ(K, xc, w, z0, z1, y, h, roofC, endC, o, ends) {
    const M = STL_MT; o = o || 0; ends = ends == null ? 'fb' : ends;
    M.quad(K, [xc - w - o, y - o * h / w, z0], [xc - w - o, y - o * h / w, z1], [xc, y + h, z1], [xc, y + h, z0], [-h, w, 0], roofC);
    M.quad(K, [xc + w + o, y - o * h / w, z1], [xc + w + o, y - o * h / w, z0], [xc, y + h, z0], [xc, y + h, z1], [h, w, 0], roofC);
    if (ends.includes('f')) M.tri(K, [xc - w, y, z1], [xc + w, y, z1], [xc, y + h, z1], [0, 0, 1], endC);
    if (ends.includes('b')) M.tri(K, [xc - w, y, z0], [xc + w, y, z0], [xc, y + h, z0], [0, 0, -1], endC);
  },
  // the same with the ridge running across (along x) over z = zc, from x0 to x1 ('r' the +x end, 'l' the -x end)
  gableX(K, zc, w, x0, x1, y, h, roofC, endC, o, ends) {
    const M = STL_MT; o = o || 0; ends = ends == null ? 'lr' : ends;
    M.quad(K, [x0, y - o * h / w, zc - w - o], [x1, y - o * h / w, zc - w - o], [x1, y + h, zc], [x0, y + h, zc], [0, w, -h], roofC);
    M.quad(K, [x1, y - o * h / w, zc + w + o], [x0, y - o * h / w, zc + w + o], [x0, y + h, zc], [x1, y + h, zc], [0, w, h], roofC);
    if (ends.includes('r')) M.tri(K, [x1, y, zc - w], [x1, y, zc + w], [x1, y + h, zc], [1, 0, 0], endC);
    if (ends.includes('l')) M.tri(K, [x0, y, zc - w], [x0, y, zc + w], [x0, y + h, zc], [-1, 0, 0], endC);
  },
  // a rectangle from x0 to x1 and z0 to z1, as an outline for the kit
  R(K, x0, x1, z0, z1) { return K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2); },
  // a stone pinnacle: a little square shaft s either side of (x, z) from y up h, then a pointed cap c tall
  pinnacle(K, x, z, y, s, h, c, col) {
    K.prism(K.rect(s, s, x, z), y, y + h, col, 0);
    K.pyramid(K.rect(s * 1.15, s * 1.15, x, z), y + h, c, K.shade(col, 0.92));
  },
};

// ---------- The Fabulous Fox Theatre: a cream terra cotta front on Grand with its marquee and FOX sign ----------
STL.fox = K => {
  const M = STL_MT, { hw, hd, H } = K;
  const cream = K.col, tc = K.shade(K.col, 0.9), light = K.shade(K.col, 1.08), brick = '#8c6a50', glass = [36, 44, 56];
  const zf = hd - 3;                                   // the face of the front building (the towers stand 3 proud of it)
  const fd = Math.min(hd * 0.5, 70);                   // how deep the front building is
  const cw = hw * 0.36, tw = hw * 0.15, tx = cw + tw;  // centre bay half width, the towers' width, their outer edge
  const sd = hd * 0.36;                                // the stage house at the back
  // the auditorium: a plain brown brick box behind the front, with brick piers down its sides
  const aud = M.R(K, -hw * 0.95, hw * 0.95, -hd + sd - 2, zf - fd + 2);
  K.prism(aud, 0, H * 0.9, brick, FACADE.plain, K.shade(brick, 0.72));
  K.band(aud, H * 0.9 - 4, 4, 0.8, K.shade(brick, 0.85));
  K.ribs(aud, 0, H * 0.9 - 4, 28, 4, 1.2, K.shade(brick, 0.88), true);
  // the stage house (the fly tower over the stage), taller than the auditorium
  const stage = M.R(K, -hw * 0.72, hw * 0.72, -hd, -hd + sd);
  K.prism(stage, 0, H * 1.1, K.shade(brick, 0.95), FACADE.plain, K.shade(brick, 0.7));
  K.band(stage, H * 1.1 - 4, 4, 0.8, K.shade(brick, 0.82));
  // the front building: two outer wings with rows of windows, a cornice and a parapet
  for (const s of [-1, 1]) {
    const wing = M.R(K, s > 0 ? tx : -hw, s > 0 ? hw : -tx, zf - fd, zf);
    K.ring(wing, 0, H * 0.76, cream, FACADE.punched);
    K.ring(wing, H * 0.76, H * 0.86, cream, FACADE.plain);
    K.cap(wing, H * 0.86, K.roof);
    K.band(wing, H * 0.76, 3, 1.6, light);                 // the cornice
    K.band(wing, H * 0.86, 1.6, 0.8, light);               // the parapet's coping
    K.band(wing, 22, 2, 1, tc);                            // a string course over the shop fronts
    // shop windows along the street
    const x0 = s > 0 ? tx : -hw, x1 = s > 0 ? hw : -tx, n = Math.max(1, Math.round((x1 - x0) / 16));
    for (let k = 0; k < n; k++) { const u = x0 + (x1 - x0) * (k + 0.5) / n; M.face(K, 'front', zf, M.arch(u, 3, (x1 - x0) / n - 5, 14, 0), 0.6, glass, 3); }
  }
  // the centre bay: plain cream walls around the great arched window, rising to a stepped crest
  const ctr = M.R(K, -cw, cw, zf - fd, zf);
  K.ring(ctr, 0, H, cream, FACADE.plain);
  K.cap(ctr, H, K.roof);
  K.band(ctr, H - 3, 3, 1.4, light);
  // the stepped crest over the centre, with a carved panel and finials
  K.prism(M.R(K, -cw * 0.72, cw * 0.72, zf - 8, zf - 1), H, H + H * 0.07, cream, 0, light);
  K.prism(M.R(K, -cw * 0.38, cw * 0.38, zf - 7, zf - 2), H + H * 0.07, H + H * 0.13, cream, 0, light);
  K.cyl(0, H + H * 0.13, zf - 4.5, 2.2, H * 0.03, light, 8);
  K.cone(0, H + H * 0.16, zf - 4.5, 2.6, H * 0.05, light, 8);
  for (const s of [-1, 1]) { K.cyl(s * cw * 0.6, H + H * 0.07, zf - 4.5, 1.6, 3, light, 8); K.cone(s * cw * 0.6, H + H * 0.07 + 3, zf - 4.5, 1.9, H * 0.04, light, 8); }
  M.face(K, 'front', zf - 1, M.arch(0, H + H * 0.012, cw * 0.9, H * 0.045, 0), 0.6, tc);
  // the two towers either side of the centre: tall piers with grooves, ending in little domed finials
  for (const s of [-1, 1]) {
    const tow = M.R(K, s > 0 ? cw : -tx, s > 0 ? tx : -cw, zf - fd, zf + 3);
    K.ring(tow, 0, H * 1.04, light, FACADE.plain);
    K.cap(tow, H * 1.04, light);
    K.band(tow, H * 1.04 - 3, 3, 1.2, cream);
    K.band(tow, H * 0.76, 3, 1.6, cream);
    const xm = s * (cw + tw / 2);
    for (const g of [-0.25, 0.25]) K.box(xm + g * tw - 0.6, 24, zf + 3, xm + g * tw + 0.6, H * 0.74, zf + 3.8, tc);
    K.prism(K.rect(tw * 0.34, tw * 0.34, xm, zf - 2), H * 1.04, H * 1.1, cream, 0, light);
    K.dome(xm, H * 1.1, zf - 2, tw * 0.36, tw * 0.4, light, 12);
    K.cone(xm, H * 1.1 + tw * 0.38, zf - 2, 1.2, H * 0.06, light, 6);
    for (const q of [-1, 1]) K.cone(xm + q * tw * 0.42, H * 1.04, zf + 2, 1.5, H * 0.045, light, 6);
  }
  // the great arched window: a carved terra cotta frame, dark glass with a grid of mullions and transoms
  const aw = cw * 1.36, ay0 = 44, ah = Math.max(8, H * 0.9 - aw / 2 - ay0);
  M.face(K, 'front', zf, M.arch(0, ay0 - 4, aw + 9, ah + 4, 1), 0.6, light);
  M.face(K, 'front', zf, M.arch(0, ay0, aw, ah, 1), 1.3, glass, 3);
  const zm = zf + 1.3;
  for (const u of [-aw * 0.33, -aw * 0.11, aw * 0.11, aw * 0.33]) {
    const yt = ay0 + ah + Math.sqrt(Math.max(0, aw * aw / 4 - u * u)) - 0.8;
    K.box(u - 0.7, ay0, zm, u + 0.7, yt, zm + 1, tc);
  }
  for (let k = 1; k <= 3; k++) { const y = ay0 + ah * k / 4; K.box(-aw / 2, y - 0.6, zm, aw / 2, y + 0.6, zm + 1, tc); }
  K.box(-aw / 2, ay0 + ah - 0.8, zm, aw / 2, ay0 + ah + 0.8, zm + 1.2, tc);
  // the lobby doors under the marquee, lit from inside
  M.face(K, 'front', zf, M.arch(0, 0, cw * 1.8, 17, 0), 0.6, [255, 214, 150], 2);
  for (let k = -3; k <= 3; k++) K.box(k * cw * 0.25 - 0.5, 0, zf + 0.6, k * cw * 0.25 + 0.5, 17, zf + 1.4, [70, 50, 34]);
  // the marquee: a deep box over the sidewalk, ringed with rows of bulbs, its letter boards lit
  const mw = Math.min(hw * 0.66, tx + 6), my0 = 21, my1 = 34, mz = zf + 15;
  const red = [138, 30, 30], bulb = [255, 226, 150], board = [250, 244, 226];
  K.box(-mw, my0, zf, mw, my1, mz, red);
  K.glow(-mw - 0.6, my1 - 2.2, zf, mw + 0.6, my1 - 0.6, mz + 0.6, bulb, true);
  K.glow(-mw - 0.6, my0 + 0.6, zf, mw + 0.6, my0 + 2.2, mz + 0.6, bulb, true);
  K.glow(-mw + 4, my0 - 0.6, zf + 2, mw - 4, my0, mz - 2, bulb, true);       // lights under the canopy
  K.glow(-mw + 3, my0 + 3.4, mz, mw - 3, my1 - 3.4, mz + 0.5, board, true);  // the letter board, front
  for (const s of [-1, 1]) K.glow(s * mw - (s > 0 ? 0 : 0.5), my0 + 3.4, zf + 3, s * mw + (s > 0 ? 0.5 : 0), my1 - 3.4, mz - 3, board, true);
  // (lines of black letters on the board)
  // (each letter a small block, in words of different lengths, centred on the board)
  [[my1 - 6.2, [4, 3, 7]], [my0 + 6.2, [3, 5, 2, 6]]].forEach(([y, words]) => {
    const lw = 2.1, gap = 0.9, sp = 3.2, total = words.reduce((t, n) => t + n * (lw + gap) - gap, 0) + sp * (words.length - 1);
    let u = -total / 2;
    for (const n of words) { for (let k = 0; k < n; k++) { K.box(u, y - 1.5, mz + 0.5, u + lw, y + 1.5, mz + 0.9, [40, 30, 28]); u += lw + gap; } u += sp - gap; }
  });
  // the tall blade sign standing out from the middle, FOX down both faces in lit letters
  const by0 = my1, by1 = Math.min(H * 0.98, by0 + 74), bz0 = zf + 1.5, bz1 = zf + 14;
  K.box(-1.8, by0, bz0, 1.8, by1, bz1, red);
  K.glow(-2.3, by1 - 1.4, bz0, 2.3, by1, bz1 + 0.5, bulb, true);
  K.glow(-2.3, by0 + 0.2, bz1, 2.3, by1 - 1.4, bz1 + 0.5, bulb, true);
  K.cone(0, by1, (bz0 + bz1) / 2, 2.4, 8, bulb, 6);
  const lh = (by1 - by0 - 10) / 3 * 0.8, lw = Math.min(10, lh * 0.75), zc = (bz0 + bz1) / 2 + 0.5, t = Math.max(1.6, lw * 0.2);
  const letter = (ch, yc, sd) => {
    // a stroke from (u0, v0) to (u1, v1) on the sign's face on side sd (u across the letter, v up)
    const x0 = sd * 1.8, x1 = sd * 2.6, Z = u => zc - sd * u;
    const bar = (u0, v0, u1, v1) => K.box(Math.min(x0, x1), yc + v0, Math.min(Z(u0), Z(u1)), Math.max(x0, x1), yc + v1, Math.max(Z(u0), Z(u1)), bulb, 16);
    const h2 = lh / 2, w2 = lw / 2;
    if (ch === 'F') { bar(-w2, -h2, -w2 + t, h2); bar(-w2, h2 - t, w2, h2); bar(-w2, -t / 2 + 1, w2 - 2, t / 2 + 1); }
    if (ch === 'O') { bar(-w2, -h2, -w2 + t, h2); bar(w2 - t, -h2, w2, h2); bar(-w2, h2 - t, w2, h2); bar(-w2, -h2, w2, -h2 + t); }
    // (the X's diagonals are stepped out of small blocks, like the bulbs on a real sign)
    if (ch === 'X') for (const q of [-1, 1]) for (let i = 0; i < 7; i++) {
      const f = i / 6, u = -q * (w2 - t / 2) + q * f * (2 * w2 - t), v = -h2 + lh / 14 + f * (lh - lh / 7);
      bar(u - t / 2, v - lh / 14 - 0.2, u + t / 2, v + lh / 14 + 0.2);
    }
  };
  for (const sd of [-1, 1]) ['F', 'O', 'X'].forEach((ch, k) => letter(ch, by1 - 5 - (k + 0.5) * (by1 - by0 - 10) / 3, sd));
};

// ---------- St. Francis Xavier College Church: grey Gothic limestone with its tall stone spire on the corner ----------
STL.collegechurch = K => {
  const M = STL_MT, { hw, hd, H } = K;
  const stone = K.col, dark = K.shade(K.col, 0.82), light = K.shade(K.col, 1.08), slate = K.roof, glass = [44, 50, 66];
  const nw = hw * 0.4, aw = hw * 0.82;              // the nave's half width and the aisles' outer walls
  const yA = H * 0.11, yAr = H * 0.155, yE = H * 0.2, yR = H * 0.31;  // aisle walls, aisle roof at the nave, nave eaves, ridge
  const ts = hw * 0.31, tcx = -hw + ts, tz1 = hd, tcz = hd - ts;      // the corner tower: half size, middle
  const zF = hd - 5, zA = -hd + nw;                                   // the nave's front wall and where the apse begins
  // the nave: tall walls with a steep slate roof
  K.ring(M.R(K, -nw, nw, zA, zF), 0, yE, stone, FACADE.plain);
  K.band(M.R(K, -nw, nw, zA, zF), yE - 2, 2, 1, light);
  M.gableZ(K, 0, nw, zA, zF, yE, yR - yE, slate, stone, 2, 'f');
  // the apse: a half octagon round the altar end, its roof sloping down from the ridge
  const ap = []; for (let k = 0; k <= 4; k++) { const a = Math.PI + k / 4 * Math.PI; ap.push([Math.cos(a) * nw, zA + Math.sin(a) * nw]); }
  for (let k = 0; k < 4; k++) K.wall(ap[k + 1], ap[k], 0, yE, stone, FACADE.plain);
  for (let k = 0; k < 4; k++) {
    const a = ap[k], b = ap[k + 1];
    M.tri(K, [a[0] * 1.05, yE - 1, zA + (a[1] - zA) * 1.05], [b[0] * 1.05, yE - 1, zA + (b[1] - zA) * 1.05], [0, yR, zA], [(a[0] + b[0]) / 2, 1, (a[1] + b[1]) / 2 - zA], slate);
    // a tall pointed window in each face of the apse
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = mx / Math.hypot(mx, mz - zA), nz = (mz - zA) / Math.hypot(mx, mz - zA);
    M.onWall(K, [mx, mz], [dx / l, dz / l], [nx, nz], M.arch(0, yE * 0.3, l * 0.4, yE * 0.4, 2), 0.6, glass, 3);
  }
  // buttresses at the apse's corners
  for (let k = 1; k < 4; k++) { const p = ap[k], n = Math.hypot(p[0], p[1] - zA); K.seg(p[0], p[1], p[0] + p[0] / n * 7, p[1] + (p[1] - zA) / n * 7, 2.5, 0, yE * 0.8, dark); }
  // the aisles either side: low walls with lean-to slate roofs up against the nave
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? nw : -aw, x1 = s > 0 ? aw : -nw, z1 = s < 0 ? tcz - ts : zF;
    K.ring(M.R(K, x0, x1, zA + 4, z1), 0, yA, stone, FACADE.plain);
    const xo = s * aw, xi = s * nw;
    M.quad(K, [xo + s * 2, yA - 1, zA + 2], [xo + s * 2, yA - 1, z1 + 1], [xi, yAr, z1 + 1], [xi, yAr, zA + 2], [s * (yAr - yA), aw - nw, 0], slate);
    M.tri(K, [xo, yA, z1], [xi, yA, z1], [xi, yAr, z1], [0, 0, 1], stone);
    M.tri(K, [xo, yA, zA + 4], [xi, yA, zA + 4], [xi, yAr, zA + 4], [0, 0, -1], stone);
    // bays of pointed windows along the aisle, with buttresses between them, and clerestory windows above
    const n = Math.max(3, Math.round((z1 - zA) / 34));
    for (let k = 0; k <= n; k++) {
      const z = zA + 4 + (z1 - zA - 4) * k / n;
      K.box(Math.min(xo, xo + s * 7), 0, z - 3, Math.max(xo, xo + s * 7), yA * 0.95, z + 3, dark);
      K.box(Math.min(xo, xo + s * 4), yA * 0.95, z - 2.4, Math.max(xo, xo + s * 4), yA * 1.15, z + 2.4, dark);
      M.quad(K, [xo + s * 7, yA * 0.95, z - 3], [xo + s * 7, yA * 0.95, z + 3], [xo + s * 4, yA * 1.15, z + 2.4], [xo + s * 4, yA * 1.15, z - 2.4], [s, 1, 0], dark);
      if (k < n) {
        const zm = z + (z1 - zA - 4) / n / 2;
        M.face(K, s > 0 ? 'right' : 'left', xo, M.arch(-s * zm, yA * 0.22, 10, yA * 0.42, 2), 0.6, glass, 3);
        M.face(K, s > 0 ? 'right' : 'left', xi, M.arch(-s * zm, yAr + 4, 11, (yE - yAr) * 0.32, 2), 0.6, glass, 3);
      }
    }
  }
  // the front: a big pointed window over a deep pointed doorway with a gable over it, between buttresses
  const fwW = nw * 0.95, fy = yA * 1.05;
  M.face(K, 'front', zF, M.arch(0, fy - 3, fwW + 7, yE - fy - fwW * 0.6, 2), 0.6, light);
  M.face(K, 'front', zF, M.arch(0, fy, fwW, yE - fy - fwW * 0.6 - 3, 2), 1.2, glass, 3);
  for (const u of [-fwW / 6, fwW / 6]) K.box(u - 0.8, fy, zF + 1.2, u + 0.8, yE - fwW * 0.6 + fwW * 0.4, zF + 2.2, light);
  M.face(K, 'front', zF, M.arch(0, 0, 22, 16, 2), 0.6, dark);
  M.face(K, 'front', zF, M.arch(0, 0, 15, 14, 2), 1.2, [78, 52, 38]);
  K.pediment(0, zF + 6, 15, 16 + 15 * 0.87, 14, 6, light);
  K.box(-14, 0, zF, 14, 30, zF + 6, stone, 0, 'n');
  for (const s of [-1, 1]) {
    K.box(s * nw - 4, 0, zF, s * nw + 4, yE * 1.02, zF + 6, dark);
    M.pinnacle(K, s * nw, zF + 3, yE * 1.02, 3, 5, 12, stone);
  }
  // the low front of the right aisle
  M.face(K, 'front', zF, M.arch((nw + aw) / 2, yA * 0.22, 10, yA * 0.42, 2), 0.6, glass, 3);
  // the corner tower: a square stone tower with corner buttresses, belfry openings, pinnacles, then an
  // octagonal belfry and the tall pointed stone spire
  const yT = H * 0.4, yB = H * 0.5, yS = H * 0.965, tz0 = tz1 - 2 * ts;
  const tw = M.R(K, tcx - ts, tcx + ts, tz0, tz1);
  K.ring(tw, 0, yT, stone, FACADE.plain);
  K.cap(tw, yT, dark);
  for (const y of [yA, yE, yT - 3]) K.band(tw, y, 2.5, 1.2, light);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = tcx + sx * ts, z = tcz + sz * ts;
    K.box(x - 4, 0, z - 4, x + 4, yT * 0.55, z + 4, dark);
    K.box(x - 3, yT * 0.55, z - 3, x + 3, yT * 0.92, z + 3, dark);
    M.pinnacle(K, x, z, yT, 3.2, 8, 18, stone);
  }
  for (const [side, pos, u] of [['front', tz1, tcx], ['left', tcx - ts, -tcz], ['back', tz0, -tcx], ['right', tcx + ts, tcz]]) {
    for (const du of [-ts * 0.33, ts * 0.33]) {
      M.face(K, side, pos, M.arch(u + du, yE + 12, ts * 0.42, yT - yE - 30 - ts * 0.37, 2), 0.6, [40, 40, 44]);
    }
    M.face(K, side, pos, M.arch(u, yA * 0.55, ts * 0.45, yA * 0.6, 2), 0.6, glass, 3);
  }
  M.face(K, 'front', tz1, M.arch(tcx, 0, 13, 13, 2), 0.6, [78, 52, 38]);
  // the octagonal belfry, with a tall opening in each face
  const ro = ts * 0.9, oct = K.ngon(ro, 8, tcx, tcz, Math.PI / 8);
  K.ring(oct, yT, yB, stone, FACADE.plain);
  K.band(oct, yB - 2.5, 2.5, 1.2, light);
  for (let k = 0; k < 8; k++) {
    const a = oct[k], b = oct[(k + 1) % 8], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    const nx = (mx - tcx) / Math.hypot(mx - tcx, mz - tcz), nz = (mz - tcz) / Math.hypot(mx - tcx, mz - tcz);
    M.onWall(K, [mx, mz], [dx / l, dz / l], [nx, nz], M.arch(0, yT + 5, l * 0.5, yB - yT - 12 - l * 0.43, 2), 0.6, [36, 36, 40]);
    // little gables (lucarnes) at the spire's foot on four of the faces
    if (k % 2 === 0) {
      const gx = tcx + nx * (ro * 0.86), gz = tcz + nz * (ro * 0.86);
      M.tri(K, [gx - nz * l * 0.32, yB, gz + nx * l * 0.32], [gx + nz * l * 0.32, yB, gz - nx * l * 0.32], [gx, yB + l * 0.9, gz], [nx, 0, nz], light);
    }
  }
  // the spire: a tall eight-sided stone pyramid with ridged edges, then a finial and a cross
  K.pyramid(K.grow(oct, -1), yB, yS - yB, stone);
  for (let k = 0; k < 8; k++) { const p = K.grow(oct, -1)[k]; K.strut([p[0], yB, p[1]], [tcx + (p[0] - tcx) * 0.04, yS - 4, tcz + (p[1] - tcz) * 0.04], 0.9, light); }
  for (const f of [0.3, 0.62]) K.band(K.grow(oct, -1 - (ro - 1) * f), yB + (yS - yB) * f, 2, 0.8, light);
  K.cyl(tcx, yS - 4, tcz, 1.6, 6, light, 8);
  K.box(tcx - 0.8, yS + 2, tcz - 0.8, tcx + 0.8, H, tcz + 0.8, [120, 110, 80]);
  K.box(tcx - 3.4, H - 6.5, tcz - 0.8, tcx + 3.4, H - 5, tcz + 0.8, [120, 110, 80]);
};

// ---------- The Cathedral Basilica: grey granite Romanesque cross with a green dome and two green-capped towers ----------
STL.cathedral = K => {
  const M = STL_MT, { hw, hd, H } = K;
  const stone = K.col, dark = K.shade(K.col, 0.8), light = K.shade(K.col, 1.1), green = K.roof, gdark = K.shade(K.roof, 0.82), glass = [42, 48, 60];
  const nb = hw * 0.44;                                 // the nave's half width (the arms of the cross are as wide)
  const zF = hd - 3, zc = -hd * 0.18;                   // the front wall and the middle of the crossing
  const zA = -hd + nb;                                  // where the half-round apse starts
  const yE = H * 0.3, yR = yE + nb * 0.36;              // eaves and ridge (low pitched tile roofs)
  const ts = (hw - nb) * 0.5, tx = nb + ts * 0.95;      // the front towers: half size and how far out
  const yT = H * 0.5, yTc = H * 0.6;                    // tower walls and the tip of their caps
  // the nave from the front to the crossing, and the choir from the crossing to the apse
  const nave = M.R(K, -nb, nb, zA, zF);
  K.ring(nave, 0, yE, stone, FACADE.plain);
  K.band(nave, yE - 3, 3, 1.4, light);
  M.gableZ(K, 0, nb, zA, zF, yE, yR - yE, green, stone, 2.5, 'f');
  // the transepts: the arms of the cross, nearly the full width
  const tr = M.R(K, -hw * 0.96, hw * 0.96, zc - nb, zc + nb);
  K.ring(tr, 0, yE, stone, FACADE.plain);
  K.band(tr, yE - 3, 3, 1.4, light);
  M.gableX(K, zc, nb, -hw * 0.96, hw * 0.96, yE, yR - yE, green, stone, 2.5);
  // the half-round apse with its half dome of green tile
  M.lathe(K, 0, zA, [[nb, 0], [nb, yE]], 16, stone, 0, Math.PI, TAU);
  M.lathe(K, 0, zA, [[nb + 1.4, yE - 3], [nb + 1.4, yE]], 16, light, 0, Math.PI, TAU);
  { const pr = []; for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI / 2; pr.push([(nb + 1) * Math.cos(a), yE + (yR - yE) * Math.sin(a)]); } M.lathe(K, 0, zA, pr, 16, green, 0, Math.PI, TAU); }
  for (let k = 1; k < 4; k++) { const a = Math.PI + k / 4 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    M.onWall(K, [c * (nb + 0.2), zA + s * (nb + 0.2)], [-s, c], [c, s], M.arch(0, yE * 0.35, nb * 0.25, yE * 0.3, 1), 0.6, glass, 3); }
  // round-arched windows down the sides of the nave and on the transept ends, and a rose window in each
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'right' : 'left';
    for (const [z0, z1] of [[zc + nb + 8, zF - ts * 2 - 4], [zA, zc - nb - 6]]) {
      const n = Math.max(1, Math.round((z1 - z0) / 30));
      for (let k = 0; k < n; k++) { const z = z0 + (z1 - z0) * (k + 0.5) / n;
        M.face(K, side, s * nb, M.arch(-s * z, yE * 0.45, 11, yE * 0.3, 1), 0.6, glass, 3);
        M.face(K, side, s * nb, M.arch(-s * z, 10, 8, 10, 1), 0.6, glass, 3); }
    }
    const xe = s * hw * 0.96;
    M.face(K, side, xe, M.circle(-s * zc, yE * 0.66, nb * 0.42, 20), 0.6, light);
    M.face(K, side, xe, M.circle(-s * zc, yE * 0.66, nb * 0.34, 20), 1.2, glass, 3);
    for (const du of [-nb * 0.5, 0, nb * 0.5]) M.face(K, side, xe, M.arch(-s * zc + du, 12, nb * 0.22, yE * 0.2, 1), 0.6, glass, 3);
    // the corner buttresses of the transept ends
    for (const sz of [-1, 1]) K.box(xe - (s > 0 ? 5 : -1), 0, zc + sz * nb - 4, xe + (s > 0 ? 1 : -5), yE + 2, zc + sz * nb + 4, dark);
  }
  // the crossing tower: a square base over the crossing, an arcaded drum, the green dome, lantern and cross
  const rD = nb * 1.28, yB = yR + 8, ycr = H * 0.05, ylh = H * 0.065, ylc = rD * 0.16, ydh = rD * 0.98;
  const yDr = H - ycr - ylh - ylc - ydh;                 // (the drum's top, worked down from the cross's tip)
  const cb = M.R(K, -rD - 3, rD + 3, zc - rD - 3, zc + rD + 3);
  K.prism(cb, yE, yB, stone, 0, dark);
  K.band(cb, yB - 3, 3, 1.4, light);
  const nd = 16, drum = K.ngon(rD, nd, 0, zc, Math.PI / nd);
  K.ring(drum, yB, yDr, stone, FACADE.plain);
  K.band(drum, yB, 3, 1.4, light);
  K.band(drum, yDr - 4, 4, 2, light);
  for (let k = 0; k < nd; k++) {
    const a = drum[k], b = drum[(k + 1) % nd], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), r = Math.hypot(mx, mz - zc);
    M.onWall(K, [mx, mz], [dx / l, dz / l], [mx / r, (mz - zc) / r], M.arch(0, yB + (yDr - yB) * 0.25, l * 0.5, (yDr - yB) * 0.42, 1), 0.6, glass, 3);
    // (a pilaster at each corner of the drum)
    const ra = Math.hypot(a[0], a[1] - zc);
    K.seg(a[0], a[1], a[0] + a[0] / ra * 2.2, a[1] + (a[1] - zc) / ra * 2.2, 1.6, yB + 3, yDr - 4, light);
  }
  K.cap(drum, yDr, dark);
  K.dome(0, yDr, zc, rD - 1, ydh, green, 32, rD - 1, 10);
  // ribs up the dome
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + Math.PI / 8;
    for (let j = 0; j < 7; j++) {
      const p0 = j / 7 * Math.PI / 2, p1 = (j + 1) / 7 * Math.PI / 2, r0 = (rD - 0.4) * Math.cos(p0), r1 = (rD - 0.4) * Math.cos(p1);
      if (r1 < rD * 0.2) break;
      K.strut([Math.cos(a) * r0, yDr + ydh * Math.sin(p0), zc + Math.sin(a) * r0], [Math.cos(a) * r1, yDr + ydh * Math.sin(p1), zc + Math.sin(a) * r1], 1.1, gdark);
    }
  }
  const yL = yDr + ydh - 2;
  const lan = K.ngon(rD * 0.2, 8, 0, zc, Math.PI / 8);
  K.ring(lan, yL, yL + ylh, stone, FACADE.plain);
  for (let k = 0; k < 8; k++) { const a = lan[k], b = lan[(k + 1) % 8], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.hypot(mx, mz - zc);
    M.onWall(K, [mx, mz], [(b[0] - a[0]) / l, (b[1] - a[1]) / l], [mx / r, (mz - zc) / r], M.arch(0, yL + ylh * 0.2, l * 0.45, ylh * 0.4, 1), 0.6, glass, 3); }
  K.band(lan, yL + ylh - 2, 2, 1, light);
  K.dome(0, yL + ylh, zc, rD * 0.22, ylc, green, 16);
  const gold = [196, 160, 80];
  K.box(-0.9, yL + ylh + ylc - 1, zc - 0.9, 0.9, H, zc + 0.9, gold);
  K.box(-ycr * 0.3, H - ycr * 0.36, zc - 0.9, ycr * 0.3, H - ycr * 0.22, zc + 0.9, gold);
  // the two front towers: square granite towers with arcaded belfries and low green pyramid caps
  for (const s of [-1, 1]) {
    const x = s * tx, z = zF + 2 - ts, tw = K.rect(ts, ts, x, z);
    K.ring(tw, 0, yT, stone, FACADE.plain);
    for (const y of [yE - 3, yT * 0.8]) K.band(tw, y, 3, 1.2, light);
    K.band(tw, yT - 4, 4, 2.2, light);
    for (const [side, pos, u] of [['front', z + ts, x], ['left', x - ts, -z], ['right', x + ts, z], ['back', z - ts, -x]]) {
      // the belfry: three tall round arches a side, and a smaller window lower down
      for (const du of [-ts * 0.55, 0, ts * 0.55]) M.face(K, side, pos, M.arch(u + du, yT * 0.81 + 4, ts * 0.38, yT * 0.19 - 12 - ts * 0.19, 1), 0.6, [36, 38, 42]);
      M.face(K, side, pos, M.arch(u, yE + 8, ts * 0.42, yT * 0.8 - yE - 22, 1), 0.6, glass, 3);
    }
    K.pyramid(K.rect(ts + 2.5, ts + 2.5, x, z), yT, yTc - yT, green);
    K.box(x - 0.7, yTc - 2, z - 0.7, x + 0.7, yTc + 9, z + 0.7, gold);
    K.box(x - 3, yTc + 4.5, z - 0.6, x + 3, yTc + 6, z + 0.6, gold);
  }
  // the front between the towers: a gable with a rose window, an arcaded gallery, and three round-arched doorways
  M.face(K, 'front', zF, M.circle(0, yE * 0.74, nb * 0.36, 24), 0.6, light);
  M.face(K, 'front', zF, M.circle(0, yE * 0.74, nb * 0.29, 24), 1.2, glass, 3);
  const gy = yE * 0.44;
  K.box(-nb + 2, gy - 2, zF, nb - 2, gy, zF + 3, light);
  for (let k = 0; k < 7; k++) { const u = -nb * 0.8 + nb * 1.6 * k / 6; M.face(K, 'front', zF, M.arch(u, gy, nb * 0.15, yE * 0.1, 1), 0.6, [52, 52, 58]); }
  K.box(-nb + 2, gy + yE * 0.1 + nb * 0.08 + 2, zF, nb - 2, gy + yE * 0.1 + nb * 0.08 + 4, zF + 3, light);
  // the doorways stand in a porch that comes forward, under a row of round arches
  K.box(-nb + 1, 0, zF, nb - 1, yE * 0.36, zF + 2.6, K.shade(stone, 0.96), 0, 'n');
  K.box(-nb, yE * 0.36, zF, nb, yE * 0.36 + 3, zF + 3.6, light);
  for (const [u, w] of [[0, 20], [-nb * 0.6, 14], [nb * 0.6, 14]]) {
    M.face(K, 'front', zF + 2.6, M.arch(u, 0, w + 8, yE * 0.18, 1), 0.6, dark);
    M.face(K, 'front', zF + 2.6, M.arch(u, 0, w, yE * 0.18, 1), 1.2, [70, 48, 36]);
  }
  K.pediment(0, zF + 1, nb + 1, yR + 0.5, 4, 1, light);
  // the wide steps up to the doors
  for (let k = 0; k < 3; k++) K.box(-nb - 4 + k * 2, 0, zF + 2.6, nb + 4 - k * 2, 1.4 * (3 - k), zF + 2.6 + 3 * (3 - k), [180, 176, 166]);
};

// ---------- The Saint Louis Art Museum: Cass Gilbert's limestone hall on Art Hill, with the Apotheosis in front ----------
STL.artmuseum = K => {
  const M = STL_MT, { hw, hd, H } = K;
  const stone = K.col, dark = K.shade(K.col, 0.86), light = K.shade(K.col, 1.07), recess = K.shade(K.col, 0.55), skyl = [150, 160, 162];
  const pd = Math.min(hd * 0.55, 72), zf = hd - pd;      // the plaza in front and the main front wall
  const cx = hw * 0.3, ex = hw * 0.88;                   // the central pavilion's half width and where the end pavilions start
  const yP = 5, yW = H * 0.5, yWa = H * 0.58, yC = H * 0.84;
  // the plaza and the stone platform the museum stands on, with wide steps down the front
  K.cap(M.R(K, -hw, hw, zf, hd), 0.5, [196, 190, 176]);
  K.prism(M.R(K, -hw, hw, -hd, zf + 6), 0, yP, K.shade(stone, 0.9), 0, [200, 194, 180]);
  for (let k = 0; k < 3; k++) K.box(-cx - 10 + k * 3, 0, zf + 6, cx + 10 - k * 3, yP * (3 - k) / 3, zf + 6 + 4 * (3 - k), [200, 194, 180]);
  // the long wings: blank limestone walls with framed panels, a cornice, an attic, and skylit roofs
  const wing = M.R(K, -ex, ex, -hd, zf);
  K.ring(wing, yP, yW, stone, FACADE.plain);
  K.ring(K.grow(wing, -1), yW, yWa, stone, FACADE.plain);
  K.cap(K.grow(wing, -1), yWa, K.roof);
  K.band(wing, yW - 4, 4, 2, light);
  K.band(wing, yP, 4, 1, dark);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? cx : -ex, x1 = s > 0 ? ex : -cx, n = Math.max(2, Math.round((x1 - x0) / 34));
    for (let k = 0; k < n; k++) {
      const u = x0 + (x1 - x0) * (k + 0.5) / n, w = (x1 - x0) / n * 0.5;
      M.face(K, 'front', zf, M.arch(u, yP + 12, w + 4, yW - yP - 26, 0), 0.6, light);
      M.face(K, 'front', zf, M.arch(u, yP + 14, w, yW - yP - 30, 0), 1.2, dark);
    }
    // pilasters between the panels
    for (let k = 0; k <= n; k++) { const u = x0 + (x1 - x0) * k / n; K.box(u - 2.2, yP + 4, zf, u + 2.2, yW - 4, zf + 1.6, light); }
    // the skylights over the galleries: low glass hip roofs
    K.loft(M.R(K, x0 + (s > 0 ? 10 : 6), x1 - (s > 0 ? 6 : 10), -hd + 8, zf - 8), yWa, M.R(K, x0 + (s > 0 ? 18 : 14), x1 - (s > 0 ? 14 : 18), -hd + 16, zf - 16), yWa + H * 0.07, skyl, 0, K.shade(skyl, 1.05));
  }
  // the end pavilions, a little taller and standing forward
  for (const s of [-1, 1]) {
    const ep = M.R(K, s > 0 ? ex : -hw, s > 0 ? hw : -ex, -hd, zf + 5);
    K.ring(ep, yP, yWa + 4, stone, FACADE.plain);
    K.cap(ep, yWa + 4, K.roof);
    K.band(ep, yW - 4, 4, 2, light);
    K.band(ep, yWa + 2, 2, 1.2, light);
    K.band(ep, yP, 4, 1, dark);
    const xm = s * (ex + hw) / 2, w = hw - ex;
    M.face(K, 'front', zf + 5, M.arch(xm, yP + 12, w * 0.4, yW - yP - 26 - w * 0.2, 1), 0.6, dark);
    for (const q of [-1, 1]) K.box(xm + q * w * 0.36 - 2.2, yP + 4, zf + 5, xm + q * w * 0.36 + 2.2, yW - 4, zf + 6.6, light);
  }
  // the central pavilion: a tall block with the great round arch, columns either side and an attic
  const cp = M.R(K, -cx, cx, -hd * 0.3, zf + 6), zc = zf + 6, yAt = H * 0.94;
  K.ring(cp, yP, yC, stone, FACADE.plain);
  K.band(cp, yC - 6, 6, 2.4, light);
  K.ring(K.grow(cp, -2), yC, yAt, stone, FACADE.plain);
  K.cap(K.grow(cp, -2), yAt, K.roof);
  K.band(K.grow(cp, -2), yAt - 2.5, 2.5, 1.2, light);
  // the sculpture hall behind it, rising higher, lit by big half-round "thermal" windows split in three, as in
  // the Roman baths the building copies
  const hx = cx * 0.66, hz0 = -hd * 0.66, hz1 = zc - 24, yH = H * 1.1, hall = M.R(K, -hx, hx, hz0, hz1);
  K.ring(hall, yWa, yH, stone, FACADE.plain);
  K.cap(hall, yH, K.roof);
  K.band(hall, yH - 3, 3, 1.4, light);
  const thermal = (side, pos, u, y, w) => {
    M.face(K, side, pos, M.arch(u, y, w + 6, 0, 1), 0.6, light);
    M.face(K, side, pos, M.arch(u, y, w, 0, 1), 1.2, [56, 64, 74], 3);
    const d = side === 'front' ? [1, 0, 0, 1] : side === 'right' ? [0, -1, 1, 0] : [0, 1, -1, 0];
    for (const f of [-1 / 6, 1 / 6]) {
      const q = u + f * w, yt = y + Math.sqrt(w * w / 4 - f * f * w * w) - 0.5;
      const x = d[0] * q + d[2] * (pos + 1.2), z = d[1] * q + d[3] * (pos + 1.2), nx = d[2], nz = d[3];
      K.box(x - 0.7 - Math.abs(nx) * 0, y, z - 0.7, x + 0.7 + Math.abs(nx) * 0.6, yt, z + 0.7 + Math.abs(nz) * 0.6, light);
    }
  };
  for (const s of [-1, 1]) for (const f of [0.28, 0.72]) thermal(s > 0 ? 'right' : 'left', s * hx, -s * (hz0 + (hz1 - hz0) * f), yWa + (yH - yWa) * 0.38, Math.min((hz1 - hz0) * 0.4, (yH - yWa) * 1.0));
  thermal('front', hz1, 0, yAt + 2, Math.min(hx * 1.4, (yH - yAt - 7) * 2));
  // the arch: a frame of big stones, a deep shadowed recess, the glazed lunette and three doors
  const aw = cx * 0.9, ay = yP, ah = yC * 0.86 - aw / 2 - ay;
  M.face(K, 'front', zc, M.arch(0, ay, aw + 14, ah, 1), 0.6, light);
  M.face(K, 'front', zc, M.arch(0, ay, aw, ah, 1), 1.2, recess);
  M.face(K, 'front', zc, M.arch(0, ay + ah * 0.5, aw * 0.8, ah * 0.5, 1), 1.8, [60, 70, 80], 3);
  for (let k = 1; k < 4; k++) { const u = -aw * 0.4 + aw * 0.8 * k / 4; K.box(u - 0.6, ay + ah * 0.5, zc + 1.8, u + 0.6, ay + ah + Math.sqrt(Math.max(0, aw * aw * 0.16 - u * u)) - 1, zc + 2.6, light); }
  K.box(-aw * 0.4, ay + ah - 0.6, zc + 1.8, aw * 0.4, ay + ah + 0.6, zc + 2.6, light);
  K.box(-aw / 2, ay + ah * 0.5 - 3, zc + 1.2, aw / 2, ay + ah * 0.5, zc + 3, light);
  for (const u of [-aw * 0.28, 0, aw * 0.28]) M.face(K, 'front', zc, M.arch(u, ay, 11, 20, 0), 1.8, [64, 46, 34]);
  // the keystone, and the name across the attic
  K.box(-4, ay + ah + aw / 2 + 4, zc, 4, ay + ah + aw / 2 + 13, zc + 2, light);
  K.box(-cx * 0.62, yC + (H - yC) * 0.35, zc - 2, cx * 0.62, yC + (H - yC) * 0.62, zc - 1.2, dark);
  // pairs of Corinthian columns either side of the arch, each pair under a broken-forward entablature with a statue
  const r = Math.max(2.6, cx * 0.07), yCol = yC - 16;
  for (const s of [-1, 1]) {
    const xa = s * (aw / 2 + 7 + r * 1.5), xb = s * (aw / 2 + 7 + r * 5);
    for (const x of [xa, xb]) K.column(x, zc + r * 2, r, yP, yCol, light, true);
    const x0 = Math.min(xa, xb) - r * 1.8, x1 = Math.max(xa, xb) + r * 1.8;
    K.box(x0, yCol, zc, x1, yCol + 6, zc + r * 4, light);
    K.box(x0 - 1, yCol + 6, zc, x1 + 1, yCol + 9, zc + r * 4 + 1, light);
    // a seated statue on each pair of columns
    const xm = (x0 + x1) / 2;
    K.box(xm - 4, yCol + 9, zc + 1, xm + 4, yCol + 12, zc + r * 4 - 1, dark);
    K.cyl(xm, yCol + 12, zc + r * 2, 3, 10, light, 8);
    K.cyl(xm, yCol + 22, zc + r * 2, 1.8, 3, light, 8);
  }
  // the Apotheosis of St. Louis: the king on horseback on a tall pedestal, his sword raised like a cross
  // (drawn a little larger than life size, as the real one is; S scales it)
  const sz = zf + pd * 0.6, bronze = [64, 76, 64], gran = [150, 146, 138], S = 1.35;
  const bx = (x0, y0, z0, x1, y1, z1) => K.box(x0 * S, y0 * S, sz + z0 * S, x1 * S, y1 * S, sz + z1 * S, bronze);
  const st = (a, e, r) => K.strut([a[0] * S, a[1] * S, sz + a[2] * S], [e[0] * S, e[1] * S, sz + e[2] * S], r * S, bronze);
  K.prism(K.rect(9 * S, 14 * S, 0, sz), 0.5, 3, gran);
  K.prism(K.rect(6.5 * S, 11 * S, 0, sz), 3, 24 * S, [176, 170, 158]);
  K.band(K.rect(6.5 * S, 11 * S, 0, sz), 21 * S, 3 * S, 1, gran);
  const yh = 27;
  bx(-3, yh + 5, -7, 3, yh + 11, 6);                                     // the horse's body
  for (const [x, z, f] of [[-2, -5, 0], [2, -5, 0], [-2, 4, 0], [2, 4, 1]]) st([x, yh + 6, z], [x, yh, z + f * 4], 0.9);
  bx(-1.2, yh + 9, 6, 1.2, yh + 18, 9);                                  // neck
  bx(-1.3, yh + 15, 9, 1.3, yh + 18, 14);                                // head
  st([0, yh + 10, -7], [0, yh + 2, -10], 0.8);                           // tail
  bx(-2.2, yh + 11, -2, 2.2, yh + 19, 2);                                // the rider
  bx(-1.4, yh + 19, -1.4, 1.4, yh + 22, 1.4);
  st([2, yh + 17, 0], [3, yh + 24, 2], 0.7);                             // his arm and the sword held high
  bx(2.5, yh + 24, 1.5, 3.5, yh + 36, 2.5);
  bx(1.2, yh + 26, 1.5, 4.8, yh + 27, 2.5);
  bx(-3.2, yh + 8, -1, -2.2, yh + 14, 1);                                // legs over the horse's flanks
  bx(2.2, yh + 8, -1, 3.2, yh + 14, 1);
};

// ---------- The McDonnell Planetarium: a thin white concrete shell curved like a cooling tower ----------
STL.planetarium = K => {
  const M = STL_MT, { H } = K, R = Math.min(K.hw, K.hd);
  const white = K.col, glass = [44, 60, 72];
  // the shell is a hyperboloid: its radius grows away from the narrow waist (yw, radius a) as a hyperbola
  const lip = Math.max(14, H * 0.16), a = R * 0.36, yw = H * 0.87;
  const cc = (yw - lip) / Math.sqrt((R / a) * (R / a) - 1);
  const rAt = y => a * Math.sqrt(1 + ((y - yw) / cc) * ((y - yw) / cc));
  const yAt = r => yw - cc * Math.sqrt(Math.max(0, (r / a) * (r / a) - 1));   // (the height of the shell's underside at radius r)
  const n = 56, th = 1.6, rT = rAt(H);
  // (more rings near the bottom, where the shell curves fastest)
  const out = [], inn = [];
  for (let k = 0; k <= 26; k++) { const y = lip + (H - lip) * Math.pow(k / 26, 1.8); out.push([rAt(y), y]); }
  for (let k = 26; k >= 0; k--) { const y = lip + (H - lip) * Math.pow(k / 26, 1.8); inn.push([rAt(y) - th, y]); }
  M.lathe(K, 0, 0, out, n, white);
  M.lathe(K, 0, 0, [[rT, H], [rT - th, H]], n, white);           // the top edge
  M.lathe(K, 0, 0, inn, n, K.shade(white, 0.88));                 // the inside of the shell
  M.lathe(K, 0, 0, [[R - th, lip], [R, lip]], n, K.shade(white, 0.8));  // the bottom edge
  // the flat roof inside the top rim
  M.lathe(K, 0, 0, [[rT - th, H], [rT - th, H - 6]], n, K.shade(white, 0.85));
  K.cap(K.ngon(rT - th, n, 0, 0), H - 6, K.roof);
  // the glazed band at the foot, set in under the shell, with slim white mullions
  const rg = R * 0.8, yg = yAt(rg + th + 0.6);
  M.lathe(K, 0, 0, [[rg, 0], [rg, yg]], n, glass, 3);
  const ym = yAt(rg + 1.2 + th + 0.6);
  for (let k = 0; k < 36; k++) { const an = k / 36 * TAU; K.box(Math.cos(an) * (rg + 0.4) - 0.6, 0, Math.sin(an) * (rg + 0.4) - 0.6, Math.cos(an) * (rg + 0.4) + 0.6, ym, Math.sin(an) * (rg + 0.4) + 0.6, white); }
  M.lathe(K, 0, 0, [[rg + 1.2, 10], [rg + 1.2, 11.5]], n, white);
  // the twelve slim columns the shell stands on, round its edge
  const rc = R * 0.92, yc = yAt(rc + th + 1.8);
  for (let k = 0; k < 12; k++) { const an = (k + 0.5) / 12 * TAU; K.cyl(Math.cos(an) * rc, 0, Math.sin(an) * rc, 1.6, yc, white, 8); }
  // the doors, lit from inside, facing the front
  M.onWall(K, [0, rg + 1.4], [1, 0], [0, 1], M.arch(0, 0, 22, 14, 0), 0.4, [255, 220, 160], 2);
  // a pale paved apron round it
  M.lathe(K, 0, 0, [[R + 6, 0.4], [rg + 1, 0.4]], n, [206, 204, 196]);
};

// (the Jewel Box is modelled in 08zp_forest.js, STL.fp_jewelbox, with the rest of Forest Park; the Art Museum, the
// Planetarium and the History Museum here are placed by Forest Park's layout too, FP.BLD, at the houses' scale)

// ---------- The Missouri History Museum: two limestone wings joined by an open colonnaded loggia ----------
STL.historymuseum = K => {
  const M = STL_MT, { hw, hd, H } = K;
  const stone = K.col, light = K.shade(K.col, 1.07), dark = K.shade(K.col, 0.8), shade = K.shade(K.col, 0.62);
  const yP = 7, lx = hw * 0.34, yL = H * 0.72, yF = H * 0.84;  // podium, loggia half width, column tops, frieze top
  // the granite podium the whole building stands on
  const pod = K.rect(hw, hd);
  K.prism(pod, 0, yP, K.shade(stone, 0.86), 0, K.shade(stone, 0.95));
  K.band(pod, yP - 1.5, 1.5, 1, light);
  // the two wings: walls with tall windows between pilasters, a frieze, a cornice and a plain attic
  for (const s of [-1, 1]) {
    const w = M.R(K, s > 0 ? lx : -hw + 3, s > 0 ? hw - 3 : -lx, -hd + 3, hd - 3);
    K.ring(w, yP, yL, stone, FACADE.classic);
    K.ring(w, yL, yF, stone, FACADE.plain);
    K.ring(K.grow(w, -1), yF, H, stone, FACADE.plain);
    K.cap(K.grow(w, -1), H, K.roof);
    K.band(w, yL, 2.5, 1.2, light);
    K.band(w, yF - 3, 3, 2.5, light);
    K.band(w, H - 2, 2, 0.8, light);
    K.ribs(w, yP, yL, 22, 4, 1.4, light, true);
    // the corner piers (antae) of each wing
    for (const xx of [s * lx, s * (hw - 3)]) for (const zz of [-hd + 3, hd - 3]) K.box(xx - 3, yP, zz - 3, xx + 3, yL, zz + 3, light);
  }
  // the loggia: an open hall between the wings, its roof carried on columns front and back
  const zl = hd - 3;
  K.box(-lx, yL, -zl, lx, yF, zl, stone, 0, 'tb');                    // the entablature round the loggia
  K.box(-lx, yL - 0.5, -zl + 6, lx, yL, zl - 6, dark, 0, 'tnsew');     // the coffered ceiling, seen from below
  K.prism(M.R(K, -lx, lx, -zl + 1, zl - 1), yF, H, stone, FACADE.plain, K.roof);
  K.band(M.R(K, -lx, lx, -zl, zl), yF - 3, 3, 2.5, light);
  K.band(M.R(K, -lx + 1, lx - 1, -zl + 1, zl - 1), H - 2, 2, 0.8, light);
  const r = Math.max(3, hw * 0.022);
  K.colonnade(-lx + 13, lx - 13, zl - 6, 6, r, yP, yL, light, false);
  K.colonnade(-lx + 13, lx - 13, -zl + 6, 6, r, yP, yL, light, false);
  // the inner walls of the wings, facing into the loggia, with bronze doors
  for (const s of [-1, 1]) M.face(K, s > 0 ? 'left' : 'right', s * lx, M.arch(0, yP, 14, 24, 0), 0.6, [86, 64, 40]);
  // the statue of Thomas Jefferson on his pedestal in the middle of the loggia
  K.prism(K.rect(5, 5), yP, yP + 10, [170, 164, 152]);
  K.cyl(0, yP + 10, 0, 3.2, 13, [90, 96, 86], 8);
  K.cyl(0, yP + 23, 0, 1.8, 3.5, [90, 96, 86], 8);
  // the wide steps up to the loggia from the front, and down the back
  for (const f of [1, -1]) for (let k = 0; k < 3; k++) {
    const z0 = f * hd, z1 = f * (hd + 4 * (3 - k));
    K.box(-lx + k * 2, 0, Math.min(z0, z1), lx - k * 2, yP * (3 - k) / 3, Math.max(z0, z1), [196, 190, 176]);
  }
  // the inscription panel over the loggia
  K.box(-lx * 0.7, yL + (yF - yL) * 0.25, zl, lx * 0.7, yL + (yF - yL) * 0.7, zl + 0.6, shade);
};
