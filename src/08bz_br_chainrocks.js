// ---------- the New Chain of Rocks Bridge: I-270 over the Mississippi (BRIDGE.chainrocks) ----------
// The real one (IDOT and MoDOT together; Horner and Shifrin led the design, Walsh Construction built it; the I-270
// crossing below the Chain of Rocks, not the old Route 66 bridge with its bend):
// - the 1966 bridge (opened 2 September 1966, a girder bridge of 43 spans, about 5,400 ft, four lanes) has been
//   replaced by a pair of new bridges side by side, one for each direction: the eastbound one, built just south of
//   the old bridge, took traffic in December 2024; the westbound one, on the old bridge's line, was finished in
//   November 2026 ($496 million for the pair; IDOT's plans give twin structures of 5,456 ft)
// - steel plate girder bridges: plate girders with 80 in deep webs under a concrete slab deck, cross frames between
//   them; over the river a unit of seven spans about 1,583 ft long (about 226 ft a span). There is no long
//   navigation span: boats go round the Chain of Rocks by the canal
// - the piers stand on drilled shafts with permanent steel casings, socketed into the rock
// - each bridge opened with two lanes and wide shoulders, built to take three once I-270 is widened; the girders
//   get their finish coat after opening, so they are the grey of their primer here
// How it is fitted to the game's road (A in world.arches, brAt in 08b_models.js):
// - the crossing is the river unit's seven spans, the two end ones a little shorter, from an end bent on each bank
// - each carriageway is one of the twin bridges with its own six girders and its own piers; the road system's
//   median floor and barrier join them across the gap, where the real bridges stand apart
// - the real piers' shape was not found: these are river piers of the usual kind on drilled shafts (a footing at
//   the waterline on its shafts, a wall with rounded ends to part the current, a hammerhead cap under the girders)
// - the game's highway plan (GEO.hwPlan) marks this crossing as a landmark bridge (it used to draw a cable-stayed
//   mast here); the real bridge is the plain girder bridge drawn here
// - the road system draws the deck surface, its lines, the parapets and the median barrier; this draws the steel
//   under it, the piers and bents, the bearings, the lights, and makes the piers solid
BRIDGE.chainrocks = (() => {
  const CON = [190, 186, 178], FOOT = [166, 162, 154], GIRD = [138, 147, 154], GIRD2 = [122, 131, 138], DARK = [62, 64, 66],
    POLE = [150, 154, 158], LAMP = [255, 238, 205], RED = [255, 44, 30], GREEN = [70, 255, 120];
  const BO = 65, GO = [-42, -25.2, -8.4, 8.4, 25.2, 42]; // each bridge's middle, and its girders across it
  const GB = -20.8, GT = -8; // the girders' bottom and top under the deck's surface

  // ----- small geometry helpers (map x, height, map y) -----
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cen = R => { const c = [0, 0, 0]; for (const p of R) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return mul(c, 1 / R.length); };
  const triF = (mb, p0, p1, p2, want, c, m) => { if (dot(cross(sub(p1, p0), sub(p2, p0)), want) >= 0) mb.tri(p0, p1, p2, c, m); else mb.tri(p0, p2, p1, c, m); };
  // a solid between two rings of corners (same count, in order round), its sides facing out; caps 1 bottom, 2 top
  const prism = (mb, R0, R1, c, m, caps) => {
    const n = R0.length, c0 = cen(R0), c1 = cen(R1), cm = mul(add(c0, c1), 0.5);
    for (let k = 0; k < n; k++) { const k1 = (k + 1) % n, fm = cen([R0[k], R0[k1], R1[k1], R1[k]]); quadFacing(mb, R0[k], R0[k1], R1[k1], R1[k], sub(fm, cm), c, m); }
    if (caps & 1) for (let k = 0; k < n; k++) triF(mb, c0, R0[k], R0[(k + 1) % n], sub(c0, c1), c, m);
    if (caps & 2) for (let k = 0; k < n; k++) triF(mb, c1, R1[k], R1[(k + 1) % n], sub(c1, c0), c, m);
  };
  // a thin square tube from P to Q, r either side of its line (a brace, an arm)
  const tube = (mb, P, Q, r, c, m) => {
    const d = nrm(sub(Q, P)); let u = cross(d, [0, 1, 0]); if (Math.hypot(u[0], u[1], u[2]) < 0.2) u = cross(d, [1, 0, 0]); u = nrm(u); const v = cross(d, u);
    const D = [add(u, v), sub(v, u), mul(add(u, v), -1), sub(u, v)], O = [v, mul(u, -1), mul(v, -1), u];
    for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; quadFacing(mb, add(P, mul(D[k], r)), add(P, mul(D[k1], r)), add(Q, mul(D[k1], r)), add(Q, mul(D[k], r)), O[k], c, m); }
  };
  // a point in the frame of the line at q (from brAt's at(s)): a along it, o to its right, at height h
  const F = (q, a, o, h) => [q[0] + q[5] * a + q[2] * o, h, q[1] + q[6] * a + q[3] * o];
  const ring4 = (q, a0, a1, o0, o1, h) => [F(q, a0, o0, h), F(q, a1, o0, h), F(q, a1, o1, h), F(q, a0, o1, h)];
  const boxF = (mb, q, a0, a1, o0, o1, h0, h1, c, m) => prism(mb, ring4(q, a0, a1, o0, o1, h0), ring4(q, a0, a1, o0, o1, h1), c, m, 3);
  // a ring round (a, o) at height h: a rectangle ha along by hl across with its corners cut off
  const ring8 = (q, a, o, h, ha, hl, ch) => { const c = ch === undefined ? Math.min(ha, hl) * 0.3 : ch; return [[ha, hl - c], [ha - c, hl], [c - ha, hl], [-ha, hl - c], [-ha, c - hl], [c - ha, -hl], [ha - c, -hl], [ha, c - hl]].map(([x, y]) => F(q, a + x, o + y, h)); };
  // a wall with round ends: straight sides hl across either side of o, ends rounded with radius r along the line
  const ringR = (q, o, h, hl, r) => { const out = []; for (const e of [1, -1]) for (let k = 0; k <= 6; k++) { const u = k / 6 * Math.PI; out.push(F(q, -e * r * Math.cos(u), o + e * (hl + r * Math.sin(u)), h)); } return out; };
  // a round column: n sides, radius r round (a, o)
  const ringC = (q, a, o, h, r, n) => { const out = []; for (let k = 0; k < n; k++) { const t = k / n * TAU; out.push(F(q, a + Math.cos(t) * r, o + Math.sin(t) * r, h)); } return out; };
  // a convex outline in the cross-section (pairs of offset and height) drawn out from a0 to a1 along the frame of q
  const extrude = (mb, q, a0, a1, poly, c, m) => prism(mb, poly.map(([o, h]) => F(q, a0, o, h)), poly.map(([o, h]) => F(q, a1, o, h)), c, m, 3);
  const bedF = (q, a, o) => { const p = F(q, a, o, 0); return bedAt(p[0], p[2]); };

  // ----- the layout: seven spans between the end bents, the two end ones 0.88 of the others -----
  const plan = A => {
    const B = brAt(A), L = B.L, s0 = 14, s7 = L - 14, x = (s7 - s0) / (5 + 2 * 0.88), S = [s0];
    for (let k = 1; k <= 6; k++) S.push(s0 + 0.88 * x + (k - 1) * x);
    S.push(s7);
    return { at: B.at, c: B.c, L, S };
  };

  function build(mbs, cid, top, A) {
    const P = plan(A), { at, L, S } = P;
    let n0 = 0; for (const mb of mbs) n0 += mb.n;
    const mbAt = (x, y, h) => { const k = cid(x, y); if (h > top[k]) top[k] = h; return mbs[k]; };
    const mq = (q, h) => mbAt(q[0], q[1], h);
    // a long piece along the deck from s0 to s1, between offsets o0 and o1 and heights h0, h1 over the deck's
    // surface, split at the line's points so it follows the deck's slope; skip: faces left out (t top, b bottom)
    const run = (s0, s1, o0, o1, h0, h1, c, m, skip) => {
      if (o0 > o1) { const t = o0; o0 = o1; o1 = t; }
      const st = [s0]; for (const s of P.c) if (s > s0 + 0.5 && s < s1 - 0.5) st.push(s); st.push(s1);
      const rg = s => { const q = at(s); return [F(q, 0, o0, q[4] + h0), F(q, 0, o1, q[4] + h0), F(q, 0, o1, q[4] + h1), F(q, 0, o0, q[4] + h1), q]; };
      const sk = skip || '';
      let R0 = rg(st[0]);
      for (let i = 1; i < st.length; i++) {
        const R1 = rg(st[i]), q = R0[4], n = [q[2], 0, q[3]], mb = mq(q, R0[2][1] + 4);
        if (!sk.includes('b')) quadFacing(mb, R0[0], R0[1], R1[1], R1[0], [0, -1, 0], c, m);
        if (!sk.includes('t')) quadFacing(mb, R0[3], R0[2], R1[2], R1[3], [0, 1, 0], c, m);
        if (!sk.includes('l')) quadFacing(mb, R0[0], R1[0], R1[3], R0[3], mul(n, -1), c, m);
        if (!sk.includes('r')) quadFacing(mb, R0[1], R1[1], R1[2], R0[2], n, c, m);
        if (i === 1) quadFacing(mb, R0[0], R0[1], R0[2], R0[3], [-q[5], 0, -q[6]], c, m);
        if (i === st.length - 1) quadFacing(mb, R1[0], R1[1], R1[2], R1[3], [q[5], 0, q[6]], c, m);
        R0 = R1;
      }
    };

    for (const sd of [-1, 1]) {
      const gO = GO.map(g => sd * BO + g);
      // ----- the girders: web and flanges under the road's concrete deck, from end bent to end bent, ending on
      // their caps (past them the deck is the approach's, on the road's own columns) -----
      const e0 = S[0] - 5, e1 = S[S.length - 1] + 5;
      for (const g of gO) {
        run(e0, e1, g - 3.2, g + 3.2, GT - 1.4, GT, GIRD, 0, 't');
        run(e0, e1, g - 0.55, g + 0.55, GB + 1.6, GT - 1.4, GIRD, 0, 'tb');
        run(e0, e1, g - 3.6, g + 3.6, GB, GB + 1.6, GIRD, 0);
      }
      const outer = gO[sd > 0 ? 5 : 0], inner = gO[sd > 0 ? 0 : 5];
      // ----- cross frames between the girders every so often, solid diaphragms over the piers and bents -----
      for (let k = 0; k + 1 < S.length; k++) {
        const span = S[k + 1] - S[k], n = Math.max(2, Math.round(span / 21));
        for (let j = 0; j <= n; j++) {
          const s = S[k] + span * j / n, q = at(s), z = q[4], mb = mq(q, z);
          if (j === n && k + 1 < S.length - 1) continue; // (the next span starts with this pier)
          const atPier = j === 0 || j === n;
          for (let i = 0; i + 1 < gO.length; i++) {
            const a = gO[i] + 0.55, b = gO[i + 1] - 0.55;
            if (atPier) boxF(mb, q, -0.45, 0.45, a, b, z + GB + 2.2, z + GT - 1.6, GIRD2, 0);
            else {
              tube(mb, F(q, 0, a, z + GT - 2.2), F(q, 0, b, z + GB + 2.4), 0.42, GIRD2, 0);
              tube(mb, F(q, 0, a, z + GB + 2.4), F(q, 0, b, z + GT - 2.2), 0.42, GIRD2, 0);
              tube(mb, F(q, 0, a, z + GB + 2), F(q, 0, b, z + GB + 2), 0.45, GIRD2, 0);
            }
          }
          // the fascia girders' stiffeners where the frames meet them, on their outside faces
          for (const [g, out] of [[outer, sd], [inner, -sd]]) boxF(mb, q, -0.4, 0.4, g + out * 0.55, g + out * 3.1, z + GB + 1.6, z + GT - 1.4, GIRD, 0);
        }
        // the field splices of every girder, about a quarter of the span from each interior pier: bolted plates on
        // both sides of the web and under the bottom flange
        for (const f of [0.24, 0.76]) {
          if ((k === 0 && f < 0.5) || (k === S.length - 2 && f > 0.5)) continue;
          const q = at(S[k] + span * f), z = q[4], mb = mq(q, z);
          for (const g of gO) {
            for (const e of [-1, 1]) boxF(mb, q, -3.6, 3.6, g + e * 0.55, g + e * 1.15, z + GB + 2, z + GT - 1.8, GIRD2, 0);
            boxF(mb, q, -3.8, 3.8, g - 3.6, g + 3.6, z + GB - 0.7, z + GB, GIRD2, 0);
          }
        }
      }

      // ----- the piers in the river: a footing at the waterline on its drilled shafts, a wall with rounded ends
      // standing across the current, a hammerhead cap with a bearing under each girder -----
      const ft = RIVER.WL + 2.5;
      for (let k = 1; k < S.length - 1; k++) {
        const q = at(S[k]), z = q[4], o = sd * BO, mb = mq(q, z);
        const capT = z + GB - 1.8, capB = capT - 8, fb = Math.min(RIVER.WL - 9, bedF(q, 0, o) - 3);
        // the footing just under the water, on its drilled shafts: steel casings, two rows of three, down to the bed
        for (const a of [-8, 8]) for (const e of [-26, 0, 26]) { const g = bedF(q, a, o + e) - 3; if (g < fb) prism(mb, ringC(q, a, o + e, g, 5, 10), ringC(q, a, o + e, fb, 5, 10), [84, 86, 90], 0, 0); }
        prism(mb, ring8(q, 0, o, fb, 15.5, 39, 7), ring8(q, 0, o, ft, 15.5, 39, 7), FOOT, 0, 3);
        prism(mb, ring8(q, 0, o, RIVER.WL - 0.4, 15.9, 39.4, 7.1), ring8(q, 0, o, RIVER.WL + 1.4, 15.9, 39.4, 7.1), [124, 118, 108], 0, 0);
        // the wall, a little narrower at the top
        prism(mb, ringR(q, o, ft, 29, 7), ringR(q, o, capB, 27.5, 6.2), CON, 0, 0);
        extrude(mb, q, -8.5, 8.5, [[o - 47, capT], [o + 47, capT], [o + 47, capT - 3.5], [o + 31, capB], [o - 31, capB], [o - 47, capT - 3.5]], CON, 0);
        for (const g of GO) { boxF(mb, q, -3.4, 3.4, o + g - 4, o + g + 4, capT, capT + 0.7, [110, 108, 104], 0); boxF(mb, q, -2.8, 2.8, o + g - 3.4, o + g + 3.4, capT + 0.7, z + GB, DARK, 0); }
      }
      // ----- the end bents on the banks: three round columns under a cap beam -----
      for (const k of [0, S.length - 1]) {
        const q = at(S[k]), z = q[4], o = sd * BO, mb = mq(q, z), capT = z + GB - 1.8;
        for (const e of [-30, 0, 30]) { const g = Math.min(bedF(q, 0, o + e), 0) - 3; prism(mb, ringC(q, 0, o + e, g, 4.6, 12), ringC(q, 0, o + e, capT - 6.5, 4.6, 12), CON, 0, 0); }
        boxF(mb, q, -6.5, 6.5, o - 48, o + 48, capT - 6.5, capT, CON, 0);
        for (const g of GO) boxF(mb, q, -2.8, 2.8, o + g - 3.4, o + g + 3.4, capT, z + GB, DARK, 0);
      }
      // ----- the lights: a pole on the outer parapet at every pier, its arm out over the shoulder -----
      for (let k = 0; k < S.length; k++) {
        const q = at(clamp(S[k] + (k === 0 ? 8 : k === S.length - 1 ? -8 : 0), 0, L)), z = q[4], mb = mq(q, z + 50), o = sd * 112;
        boxF(mb, q, -1.8, 1.8, o - 1.8, o + 1.8, z + 9, z + 10, POLE, 0);
        prism(mb, ringC(q, 0, o, z + 10, 0.85, 6), ringC(q, 0, o, z + 46, 0.6, 6), POLE, 0, 2);
        tube(mb, F(q, 0, o, z + 45), F(q, 0, o - sd * 6, z + 47.4), 0.4, POLE, 0);
        tube(mb, F(q, 0, o - sd * 6, z + 47.4), F(q, 0, o - sd * 12, z + 47.8), 0.4, POLE, 0);
        boxF(mb, q, -1.6, 1.6, o - sd * 11.5, o - sd * 17.5, z + 46.8, z + 48.4, [110, 114, 118], 0);
        boxF(mb, q, -1.3, 1.3, o - sd * 11.8, o - sd * 17.2, z + 46.5, z + 46.8, LAMP, 2);
      }
    }
    // the deck's expansion joints over the end bents: steel plates across the lanes
    for (const k of [0, S.length - 1]) { const q = at(S[k]); quadFacing(mq(q, q[4]), F(q, -1.5, -111, q[4] + 0.3), F(q, 1.5, -111, q[4] + 0.3), F(q, 1.5, 111, q[4] + 0.3), F(q, -1.5, 111, q[4] + 0.3), [0, 1, 0], [96, 98, 102], 0); }
    // navigation lights on the fascias: green over the middle of the middle span, red by the piers each side of it
    {
      const m = S.length >> 1, q = at((S[m - 1] + S[m]) / 2);
      for (const sd of [-1, 1]) {
        const o = sd * (BO + 45.5);
        boxF(mq(q, q[4]), q, -1.6, 1.6, o, o + sd * 1.8, q[4] + GB - 3, q[4] + GB, GREEN, 2);
        for (const s of [S[m - 1] + 10, S[m] - 10]) { const r = at(s); boxF(mq(r, r[4]), r, -1.6, 1.6, o, o + sd * 1.8, r[4] + GB - 3, r[4] + GB, RED, 2); }
      }
    }
    let n1 = 0; for (const mb of mbs) n1 += mb.n;
    A.verts = n1 - n0;
  }

  // the piers and bents made solid (world.walls); nothing stands tall enough to need world.hgt
  function solids(W, A) {
    const P = plan(A), { at, S } = P, ft = RIVER.WL + 2.5;
    const wall = (a, b, z0, h, r) => W.walls.push([a[0], a[2], b[0], b[2], z0, h, r, 'pier']);
    for (const sd of [-1, 1]) {
      const o = sd * BO;
      for (let k = 1; k < S.length - 1; k++) {
        const q = at(S[k]), z = q[4], capT = z + GB - 1.8, capB = capT - 8, gb = bedF(q, 0, o) - 3, fb = Math.min(RIVER.WL - 9, gb);
        wall(F(q, 0, o - 24, 0), F(q, 0, o + 24, 0), fb, ft - fb, 15.5);
        if (gb < fb) for (const e of [-26, 0, 26]) wall(F(q, -8, o + e, 0), F(q, 8, o + e, 0), gb, fb - gb, 5);
        wall(F(q, 0, o - 29, 0), F(q, 0, o + 29, 0), ft, capB - ft, 7);
        wall(F(q, 0, o - 39, 0), F(q, 0, o + 39, 0), capB, capT - capB, 8.5);
      }
      for (const k of [0, S.length - 1]) {
        const q = at(S[k]), z = q[4], capT = z + GB - 1.8;
        for (const e of [-30, 0, 30]) { const g = Math.min(bedF(q, 0, o + e), 0) - 3, p = F(q, 0, o + e, 0); wall(p, p, g, capT - g, 4.6); }
      }
    }
  }
  return { build, solids, plan };
})();
