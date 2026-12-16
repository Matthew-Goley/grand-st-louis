// ---------- the Stan Musial Veterans Memorial Bridge: I-70 over the Mississippi (BRIDGE.musial) ----------
// The real one (MoDOT and IDOT; HNTB designed it, the Massman, Traylor and Alberici joint venture built the main
// span; opened 9 February 2014):
// - a cable-stayed main unit about 2,772 ft long: a 1,500 ft main span (the third longest cable-stayed span in the
//   United States when it opened) between two back spans of about 636 ft (635.75 and 637.75 ft), on long approaches
// - two concrete "delta" pylons rising about 400 ft over the river, A-shaped: two legs from the river piers,
//   straddling the deck and leaning in to join in a single head; each river pier stands on six drilled shafts
//   11 ft 6 in across
// - 68 pairs of stays, 34 pairs on each pylon, in a semi-fan: two inclined planes, from the two sides of the head
//   down to the two edges of the deck, 17 stays in each plane on each side of a pylon (136 stays in all)
// - a steel edge girder composite deck: steel plate girders along both edges, floor beams across between them and
//   a stringer down the middle, under a concrete deck; four lanes (two each way) with shoulders
// - light grey concrete pylons, lit at night, and white stays; the steel's paint was not found (grey here)
// How it is fitted to the game's road (A in world.arches, brAt in 08b_models.js):
// - the cable-stayed unit fills the crossing, from an anchor pier on each bank, split in the real proportions
//   (back : main : back = 636 : 1500 : 636); the map squeezes lengths about six times more than widths, so the towers
//   cannot keep the real span to height ratio and still be slender A's straddling a deck at its real width: they
//   stand about 410 over the water (the real 400 ft at about the landmarks' scale of heights), and the stays fan
//   down more steeply than the real ones
// - the legs stand clear of the deck (well outside the parapets) and lean in over it only above the height of a
//   truck: nothing stands over the lanes below 60 units over the deck, nor over the shoulders below 40; the head is
//   over the median, far above
// - the road system draws the deck surface, its lines, the parapets and the median barrier; this draws the steel
//   under it, the towers, stays and anchors, the piers, the lights, and makes the towers and piers solid
BRIDGE.musial = (() => {
  const CON = [208, 206, 199], CON2 = [190, 188, 181], FOOT = [168, 165, 158], STEEL = [172, 179, 185], STEEL2 = [150, 157, 164],
    STAY = [238, 240, 241], PIPE = [128, 134, 140], DARK = [64, 68, 72], LAMP = [255, 236, 198], RED = [255, 44, 30], GREEN = [70, 255, 120];
  // the towers (heights are absolute; the deck is at about 40, the water at RIVER.WL)
  const TW = {
    zs: 10,           // the lower strut's middle, under the deck (the legs bend there)
    zh: 300,          // where the legs' inner faces meet and the head begins
    zt: 400,          // the head's top (then a cornice and a pointed cap)
    oB: 161, haB: 14, hlB: 12,   // a leg at the footing: offset from the middle line, half size along and across
    oS: 158, haS: 13, hlS: 11,   // at the strut
    haH: 11.5, hlH: 10,          // where the legs meet (centred hlH out, so the inner faces touch)
    haT: 9.5, hlT: 12,           // the head's top
  };
  const NS = 17; // stays a side in each plane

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
  // a thin square tube from P to Q, r either side of its line (a stay, a pipe, a brace)
  const tube = (mb, P, Q, r, c, m) => {
    const d = nrm(sub(Q, P)); let u = cross(d, [0, 1, 0]); if (Math.hypot(u[0], u[1], u[2]) < 0.2) u = cross(d, [1, 0, 0]); u = nrm(u); const v = cross(d, u);
    const D = [add(u, v), sub(v, u), mul(add(u, v), -1), sub(u, v)], O = [v, mul(u, -1), mul(v, -1), u];
    for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; quadFacing(mb, add(P, mul(D[k], r)), add(P, mul(D[k1], r)), add(Q, mul(D[k1], r)), add(Q, mul(D[k], r)), O[k], c, m); }
  };
  // a point in the frame of the line at q (from brAt's at(s)): a along it, o to its right, at height h
  const F = (q, a, o, h) => [q[0] + q[5] * a + q[2] * o, h, q[1] + q[6] * a + q[3] * o];
  // a ring round (a, o) in that frame, at height h: a rectangle ha along by hl across with its corners cut off
  const ring8 = (q, a, o, h, ha, hl, ch) => { const c = ch === undefined ? Math.min(ha, hl) * 0.3 : ch; return [[ha, hl - c], [ha - c, hl], [c - ha, hl], [-ha, hl - c], [-ha, c - hl], [c - ha, -hl], [ha - c, -hl], [ha, c - hl]].map(([x, y]) => F(q, a + x, o + y, h)); };
  const ring4 = (q, a0, a1, o0, o1, h) => [F(q, a0, o0, h), F(q, a1, o0, h), F(q, a1, o1, h), F(q, a0, o1, h)];
  // a box in the frame of q
  const boxF = (mb, q, a0, a1, o0, o1, h0, h1, c, m) => prism(mb, ring4(q, a0, a1, o0, o1, h0), ring4(q, a0, a1, o0, o1, h1), c, m, 3);
  // a convex outline in the cross-section (pairs of offset and height) drawn out from a0 to a1 along the frame of q
  const extrude = (mb, q, a0, a1, poly, c, m) => prism(mb, poly.map(([o, h]) => F(q, a0, o, h)), poly.map(([o, h]) => F(q, a1, o, h)), c, m, 3);
  // the riverbed (or the ground) under a point of that frame
  const bedF = (q, a, o) => { const p = F(q, a, o, 0); return bedAt(p[0], p[2]); };

  // ----- the layout along the crossing -----
  const plan = A => {
    const B = brAt(A), L = B.L, sA = 20, sB = L - 20, u = sB - sA, back = u * 636.75 / 2773.5;
    return { at: B.at, c: B.c, L, sA, sB, T: [sA + back, sB - back], back, main: u - 2 * back };
  };
  // a leg's section at height z: [offset of its middle from the line (outward), half along, half across]
  const legAt = z => {
    if (z <= TW.zs) { const t = clamp((z - RIVER.WL - 3) / (TW.zs - RIVER.WL - 3), 0, 1); return [lerp(TW.oB, TW.oS, t), lerp(TW.haB, TW.haS, t), lerp(TW.hlB, TW.hlS, t)]; }
    const t = clamp((z - TW.zs) / (TW.zh - TW.zs), 0, 1); return [lerp(TW.oS, TW.hlH, t), lerp(TW.haS, TW.haH, t), lerp(TW.hlS, TW.hlH, t)];
  };
  const headAt = z => { const t = clamp((z - TW.zh) / (TW.zt - TW.zh), 0, 1); return [lerp(TW.haH, TW.haT, t), lerp(TW.hlH * 2, TW.hlT, t)]; };
  // the stays of one tower: for each, its anchor on the deck and in the head (dir +1 toward the main span's side of s)
  const stays = (P, ti) => {
    const sT = P.T[ti], mainDir = ti === 0 ? 1 : -1, qT = P.at(sT), out = [];
    const za0 = TW.zh + 16, za1 = TW.zt - 6;
    for (const sd of [-1, 1]) for (const dir of [1, -1]) {
      const toMain = dir === mainDir, reach = toMain ? P.main / 2 - 10 : P.back - 8, d0 = 38;
      for (let j = 0; j < NS; j++) {
        const s = sT + dir * (d0 + j * (reach - d0) / (NS - 1)), q = P.at(s), z = za0 + j * (za1 - za0) / (NS - 1), hl = headAt(z)[1];
        out.push({ s, sd, dir, j, deck: F(q, 0, sd * 122, q[4] - 2.5), head: F(qT, dir * 3.5, sd * (hl + 0.2), z), q });
      }
    }
    return out;
  };

  function build(mbs, cid, top, A) {
    const P = plan(A), { at, L } = P;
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
        quadFacing(mb, R0[0], R1[0], R1[3], R0[3], mul(n, -1), c, m);
        quadFacing(mb, R0[1], R1[1], R1[2], R0[2], n, c, m);
        if (i === 1) quadFacing(mb, R0[0], R0[1], R0[2], R0[3], [-q[5], 0, -q[6]], c, m);
        if (i === st.length - 1) quadFacing(mb, R1[0], R1[1], R1[2], R1[3], [q[5], 0, q[6]], c, m);
        R0 = R1;
      }
    };

    // ----- the deck's steel: two edge girders, floor beams across, a stringer down the middle -----
    // (from the anchor pier on one bank to the other's: past them the deck is the approach's, on the road's own columns)
    const e0 = P.sA - 7, e1 = P.sB + 7;
    for (const sd of [-1, 1]) {
      run(e0, e1, sd * 107.4, sd * 115, -9.6, -8, STEEL, 0, 't');          // top flange, under the concrete
      run(e0, e1, sd * 110.9, sd * 112.3, -20.6, -9.6, STEEL, 0, 'tb');    // web
      run(e0, e1, sd * 107.2, sd * 115.6, -22.2, -20.6, STEEL, 0);         // bottom flange
    }
    run(e0, e1, -0.7, 0.7, -14.5, -8, STEEL2, 0, 't');
    run(e0, e1, -2.6, 2.6, -15.4, -14.5, STEEL2, 0);
    for (let s = e0 + 1; s < e1; s += (e1 - e0 - 2) / Math.round((e1 - e0) / 15)) {
      const q = at(s), z = q[4], mb = mq(q, z);
      // a floor beam: deeper in the middle, its web and bottom flange
      for (const sd of [-1, 1]) {
        const R0 = [F(q, -0.5, 0, z - 8), F(q, 0.5, 0, z - 8), F(q, 0.5, 0, z - 18.4), F(q, -0.5, 0, z - 18.4)], R1 = [F(q, -0.5, sd * 110.9, z - 8), F(q, 0.5, sd * 110.9, z - 8), F(q, 0.5, sd * 110.9, z - 16.6), F(q, -0.5, sd * 110.9, z - 16.6)];
        prism(mb, R0, R1, STEEL2, 0, 0);
        const B0 = [F(q, -2.3, 0, z - 19.2), F(q, 2.3, 0, z - 19.2), F(q, 2.3, 0, z - 18.4), F(q, -2.3, 0, z - 18.4)], B1 = [F(q, -2.3, sd * 110.9, z - 17.4), F(q, 2.3, sd * 110.9, z - 17.4), F(q, 2.3, sd * 110.9, z - 16.6), F(q, -2.3, sd * 110.9, z - 16.6)];
        prism(mb, B0, B1, STEEL2, 0, 0);
        // the edge girder's stiffener where the floor beam meets it, on its outer face
        boxF(mb, q, -0.55, 0.55, sd * 112.3, sd * 114.9, z - 20.6, z - 9.6, STEEL, 0);
      }
    }
    // the deck's ends: the expansion joints over the anchor piers (steel finger plates across the lanes)
    for (const s of [P.sA, P.sB]) { const q = at(s); quadFacing(mq(q, q[4]), F(q, -1.6, -111, q[4] + 0.3), F(q, 1.6, -111, q[4] + 0.3), F(q, 1.6, 111, q[4] + 0.3), F(q, -1.6, 111, q[4] + 0.3), [0, 1, 0], [96, 98, 102], 0); }

    // ----- the anchor piers on each bank: two columns under a cross beam, the girders on bearings -----
    for (const s of [P.sA, P.sB]) {
      const q = at(s), z = q[4], cb = z - 22.2 - 1.6, mb = mq(q, z);
      for (const sd of [-1, 1]) {
        const g = Math.min(bedF(q, 0, sd * 72), 0) - 3;
        prism(mb, ring8(q, 0, sd * 72, g, 8, 9, 2.5), ring8(q, 0, sd * 72, cb - 7.5, 7, 8, 2.2), CON2, 0, 2);
        boxF(mb, q, -4.2, 4.2, sd * 108.4, sd * 114.8, cb, cb + 1.6, DARK, 0);
      }
      boxF(mb, q, -8, 8, -122, 122, cb - 8, cb, CON2, 0);
    }

    // ----- the towers -----
    for (let ti = 0; ti < 2; ti++) {
      const sT = P.T[ti], q = at(sT), zd = q[4], hTop = TW.zt + 22, mb = mq(q, hTop + 10);
      const ft = RIVER.WL + 3;
      for (const sd of [-1, 1]) {
        // the footing in the river, on its drilled shafts (out of sight under it), its top just above the water
        const fo = sd * (TW.oB + 2), gb = Math.min(bedF(q, 0, fo), RIVER.WL - 20) - 4;
        prism(mb, ring8(q, 0, fo, gb, 34, 27, 10), ring8(q, 0, fo, ft, 34, 27, 10), FOOT, 0, 2);
        // a fender round its top: a dark band just above the water where the river has stained it
        prism(mb, ring8(q, 0, fo, RIVER.WL - 0.5, 34.4, 27.4, 10.1), ring8(q, 0, fo, RIVER.WL + 1.6, 34.4, 27.4, 10.1), [128, 122, 112], 0, 0);
        // the leg: from the footing to the strut nearly upright, then leaning in to meet the other in the head
        const Z = [ft, TW.zs, 120, 210, TW.zh];
        for (let k = 0; k + 1 < Z.length; k++) {
          const a = legAt(Z[k]), b = legAt(Z[k + 1]);
          prism(mb, ring8(q, 0, sd * a[0], Z[k], a[1], a[2]), ring8(q, 0, sd * b[0], Z[k + 1], b[1], b[2]), CON, 17, 0);
        }
        // a pair of floodlights on the footing, lighting the leg
        for (const a of [-22, 22]) boxF(mb, q, a - 2.5, a + 2.5, fo - sd * 18 - 2, fo - sd * 18 + 2, ft, ft + 2.6, LAMP, 2);
        // a red aviation light half way up the leg, on its outer face
        const m = legAt(175);
        boxF(mb, q, -1.4, 1.4, sd * (m[0] + m[2]), sd * (m[0] + m[2] + 1.8), 174, 177, RED, 16);
        // the girder's bearing on the strut
        boxF(mb, q, -4.5, 4.5, sd * 108.2, sd * 115, zd - 23.8, zd - 22.2, DARK, 0);
      }
      // the lower strut: a box beam between the legs under the deck, carrying the edge girders
      const ls = legAt(TW.zs);
      prism(mb, ring4(q, -11, 11, -ls[0], ls[0], zd - 37), ring4(q, -11, 11, -ls[0], ls[0], zd - 23.8), CON2, 17, 3);
      // the head: one shaft from where the legs meet, narrowing to its top, a cornice and a pointed cap
      const h0 = headAt(TW.zh), h1 = headAt(TW.zt);
      prism(mb, ring8(q, 0, 0, TW.zh, h0[0], h0[1], 3), ring8(q, 0, 0, TW.zt, h1[0], h1[1], 2.6), CON, 17, 0);
      prism(mb, ring8(q, 0, 0, TW.zt, h1[0] + 1.2, h1[1] + 1.2, 3), ring8(q, 0, 0, TW.zt + 3.5, h1[0] + 1.2, h1[1] + 1.2, 3), CON2, 17, 1);
      prism(mb, ring8(q, 0, 0, TW.zt + 3.5, h1[0] + 0.4, h1[1] + 0.4, 2.6), ring8(q, 0, 0, TW.zt + 19, 1.6, 1.6, 0.5), CON, 17, 2);
      // the anchorage zone: a slightly proud panel down each side of the head where the stays come in
      for (const sd of [-1, 1]) {
        const za = TW.zh + 10, zb = TW.zt - 2, ha = headAt(za), hb = headAt(zb);
        prism(mb, [F(q, -6, sd * ha[1], za), F(q, 6, sd * ha[1], za), F(q, 6, sd * (ha[1] + 0.8), za), F(q, -6, sd * (ha[1] + 0.8), za)],
          [F(q, -5, sd * hb[1], zb), F(q, 5, sd * hb[1], zb), F(q, 5, sd * (hb[1] + 0.8), zb), F(q, -5, sd * (hb[1] + 0.8), zb)], CON2, 17, 3);
      }
      // aviation lights: two red lamps on a short mast at the very top
      boxF(mb, q, -0.5, 0.5, -0.5, 0.5, TW.zt + 19, TW.zt + 23, PIPE, 0);
      boxF(mb, q, -1.3, 1.3, -1.3, 1.3, TW.zt + 23, TW.zt + 25.4, RED, 16);
      for (const sd of [-1, 1]) boxF(mb, q, -1.2, 1.2, sd * (h1[1] + 1.2), sd * (h1[1] + 3), TW.zt - 1, TW.zt + 1.6, RED, 16);

      // ----- the stays: a white sheathed strand from the head to an anchor bracket on the edge girder, its
      // steel guide pipe and damper at the deck end -----
      for (const S of stays(P, ti)) {
        const sm = mq(S.q, S.head[1]), d = nrm(sub(S.head, S.deck));
        tube(sm, S.deck, S.head, 0.9, STAY, 17); // (lit at night like the towers, material 17)
        tube(sm, sub(S.deck, mul(d, 1.5)), add(S.deck, mul(d, 9)), 1.35, PIPE, 0);
        const dp = add(S.deck, mul(d, 9));
        tube(sm, dp, add(dp, mul(d, 1.6)), 1.75, STEEL2, 0);
        // the anchor bracket: a steel plate out from the edge girder's web under the stay, its underside sloping
        const o = S.sd, z = S.q[4];
        extrude(sm, S.q, -0.7, 0.7, [[o * 112.3, z - 3.6], [o * 123.2, z - 3.6], [o * 123.2, z - 4.8], [o * 115.5, z - 9.4], [o * 112.3, z - 9.4]], STEEL, 0);
        boxF(sm, S.q, -1.8, 1.8, o * 119.6, o * 124.2, z - 3.6, z - 2.4, STEEL, 0);
      }
    }

    // ----- lights: twin-armed poles on the median barrier, and the river's navigation lights on the girders -----
    for (let s = P.sA + 40; s < P.sB - 20; s += 112) {
      const q = at(s), z = q[4], mb = mq(q, z + 52);
      if (P.T.some(t => Math.abs(s - t) < 30)) continue;
      boxF(mb, q, -1.6, 1.6, -1.6, 1.6, z + 12, z + 13, PIPE, 0);
      boxF(mb, q, -0.8, 0.8, -0.8, 0.8, z + 13, z + 49, PIPE, 0);
      for (const sd of [-1, 1]) {
        tube(mb, F(q, 0, 0, z + 47.5), F(q, 0, sd * 12, z + 49.5), 0.45, PIPE, 0);
        boxF(mb, q, -1.5, 1.5, sd * 10.5, sd * 16, z + 48.6, z + 50.2, [96, 100, 104], 0);
        boxF(mb, q, -1.2, 1.2, sd * 10.8, sd * 15.7, z + 48.3, z + 48.6, LAMP, 2);
      }
    }
    {
      const sm = (P.T[0] + P.T[1]) / 2, q = at(sm);
      for (const sd of [-1, 1]) boxF(mq(q, q[4]), q, -1.6, 1.6, sd * 115.6, sd * 117.4, q[4] - 25, q[4] - 22.2, GREEN, 2);
      for (const sT of P.T) for (const dir of [-1, 1]) { const r = at(sT + dir * 30); for (const sd of [-1, 1]) boxF(mq(r, r[4]), r, -1.6, 1.6, sd * 115.6, sd * 117.4, r[4] - 25, r[4] - 22.2, RED, 2); }
    }

    let n1 = 0; for (const mb of mbs) n1 += mb.n;
    A.verts = n1 - n0;
  }

  // the towers and piers made solid (world.walls, pieces of the legs a band of height at a time), and world.hgt
  // raised so a plane flying into a tower crashes: over the legs' feet beside the deck, and over the median under
  // the head (all the way up, since world.hgt is solid from the ground: a plane crossing the bridge there would
  // hit a leg lower down anyway). The legs leaning in over the lanes are left out of world.hgt: raised there it
  // would also pull the chase camera in on every car driving under the tower
  function solids(W, A) {
    const P = plan(A), { at } = P, ft = RIVER.WL + 3;
    const wall = (a, b, z0, h, r) => W.walls.push([a[0], a[2], b[0], b[2], z0, h, r, 'pier']);
    for (const sT of P.T) {
      const q = at(sT), zd = q[4];
      for (const sd of [-1, 1]) {
        const fo = sd * (TW.oB + 2), gb = Math.min(bedF(q, 0, fo), RIVER.WL - 20) - 4;
        wall(F(q, -7, fo, 0), F(q, 7, fo, 0), gb, ft - gb, 27);
        // the leg, a band at a time: a capsule across the band's lean, as thick as the leg
        const Z = [ft, TW.zs, 45, 70, 100, 140, 180, 220, 260, TW.zh];
        for (let k = 0; k + 1 < Z.length; k++) {
          const a = legAt(Z[k]), b = legAt(Z[k + 1]), r = Math.max(a[1], a[2]);
          wall(F(q, 0, sd * a[0], 0), F(q, 0, sd * b[0], 0), Z[k], Z[k + 1] - Z[k], r);
        }
      }
      for (let z = TW.zh; z < TW.zt + 20; z += 40) { const h = headAt(z); wall(F(q, 0, -h[1] + h[0], 0), F(q, 0, h[1] - h[0], 0), z, 40, h[0]); }
      const ls = legAt(TW.zs);
      wall(F(q, 0, -ls[0], 0), F(q, 0, ls[0], 0), zd - 37, 13.2, 11);
      // world.hgt: the head's tile over the median, and the legs' tiles off the deck, as high as the leg stands
      // over each from the water up
      const tx0 = Math.floor((q[0] - 230) / T), tx1 = Math.floor((q[0] + 230) / T), ty0 = Math.floor((q[1] - 230) / T), ty1 = Math.floor((q[1] + 230) / T);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) continue;
        const cx = (tx + 0.5) * T - q[0], cy = (ty + 0.5) * T - q[1], a = cx * q[5] + cy * q[6], o = Math.abs(cx * q[2] + cy * q[3]);
        if (o < 14 && Math.abs(a) < 20) { const k = ty * MAP + tx; W.hgt[k] = Math.max(W.hgt[k], TW.zt + 25); continue; }
        if (o < 120 || o > 200 || Math.abs(a) > 34) continue;
        let h = 0;
        for (let z = ft; z <= TW.zh; z += 4) { const L = legAt(z); if (o <= L[0] + L[2] + 14 && o >= L[0] - L[2] - 14) h = z; else if (z > TW.zs) break; }
        if (h > 0) { const k = ty * MAP + tx; W.hgt[k] = Math.max(W.hgt[k], Math.round(h)); }
      }
    }
    // the anchor piers' columns
    for (const s of [P.sA, P.sB]) {
      const q = at(s), z = q[4];
      for (const sd of [-1, 1]) { const g = Math.min(bedF(q, 0, sd * 72), 0) - 3; wall(F(q, -1, sd * 72, 0), F(q, 1, sd * 72, 0), g, z - 33 - g, 9); }
    }
  }
  return { build, solids, plan };
})();
