// ---------- the Poplar Street Bridge (BRIDGE.poplar: the world.arches entry 'poplar', I-64 over the Mississippi) ----------
// The real bridge (what this model follows):
//   - Opened in 1967 between downtown St. Louis and East St. Louis, carrying I-55, I-64 and US 40 (and I-70 until
//     2014). It was the first long-span bridge in the United States with an orthotropic steel deck: a steel plate
//     (9/16 to 3/4 inch) stiffened underneath by ribs, which is also the top flange of the girders, under asphalt.
//   - A deck girder bridge, nothing above the road: five continuous spans of 300, 500, 600, 500 and 265 ft (2,165 ft
//     in all), the 600 ft main span fixed in the middle of the river for the barges.
//   - Twin superstructures, eastbound and westbound side by side, each carried by two steel box girders of
//     variable depth: 16 ft in the flanking spans, 17 ft in the main span, deepening to about 25 ft over the two
//     main piers. Plain steel boxes with vertical webs and stiffeners, brackets under the deck's overhangs.
//   - Concrete piers shared by both superstructures, founded on bedrock (one directly on rock, the others on
//     6 ft caissons sunk through the river's mud). (Their exact shape I could not find described; they are drawn
//     as the river piers of their time: round-ended concrete shafts, battered a little, on footings just out of the
//     water.)
//   - Painted the gray-green chosen with Eero Saarinen's office (the Arch's architects) so it would sit quietly
//     beside the Arch; later coats are greyer.
//   - In its 2010s rehabilitation (HDR for MoDOT) the eastbound superstructure was slid 9 ft south onto widened
//     piers to take a fifth lane, and it was given seismic isolation bearings.
//   - Like every bridge over the Mississippi's channel: red lights on the piers either side of the channel, a
//     green light under the middle of the channel span. Highway lights on davit poles, a steel railing on the
//     concrete parapets.
// What the game changes, and why (the road layout comes first):
//   - The crossing is I-64's double-deck (02b_city.js, H.deckP): eastbound on an upper deck at about 74, westbound
//     on a lower deck at about 40, three lanes each. Over the river the lower deck is coming off the double-deck:
//     at the St. Louis end it runs right under the upper deck, then slides north (to the left) from under it,
//     so at the Illinois end the two decks are side by side at their two heights (A.dd: dW goes from +82 to -82).
//   - So the real twin superstructures become: the westbound deck on its own pair of box girders, following it
//     across; and the eastbound deck, which has westbound traffic under it (only 26 of headroom under its
//     underside), carried from its south edge by a deeper box girder (the spine) on taller pier columns, and
//     across the lower deck by steel portal frames: a leg beside the lower deck (on a bracket off its box
//     girder) and a cap beam in the upper deck's own depth, which deepens into a knee toward the spine wherever
//     nothing runs under it. Past the last river pier, where the lower deck is clear, it has a second box girder.
//   - The spans are squeezed to the game's river (about a sixth as long), keeping the real proportions; girder
//     depths keep their real proportions (16 : 17 : 25) in the game's squeezed heights. The eastbound girders sit
//     higher than the westbound ones, so each pier is two parts: a bent of two columns and a cap beam under the
//     westbound girders, and a tall shaft of its own under each of the upper deck's girders.
//   - The tallest-thing-per-tile grid (world.hgt) is left alone: nothing stands above the decks but the lamp
//     posts, and raising it over the decks would make the chase camera pull in on the bridge as if a building were
//     behind the car.
BRIDGE.poplar = {
  SPANS: [300, 500, 600, 500, 265], // (feet, west to east)
  // the colours: the steel's gray-green, the piers' concrete
  C: {
    steel: [118, 134, 124], steelD: [96, 110, 102], steelB: [80, 92, 86], rib: [104, 118, 110],
    conc: [168, 163, 152], concD: [146, 142, 132], stain: [104, 100, 90], bear: [40, 40, 42], plate: [92, 94, 96],
    lamp: [255, 220, 160], red: [255, 44, 34], green: [70, 255, 120], joint: [58, 60, 62], pole: [150, 156, 158],
  },
  // where everything is: the highway's middle line and each deck's line, frames along them, the spans and the
  // girders' depths (worked out once per bridge and kept on it)
  geom(A) {
    if (A._pop) return A._pop;
    const P = A.pts, n = P.length, c = cumLen(P), L = c[n - 1], O = A.off || HW_OFF;
    const nrm = (Q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const dd = A.dd || { dE: P.map(() => O), dW: P.map(() => -O), zE: A.z.slice(), zW: A.z.slice() };
    const N = P.map((p, i) => nrm(P, i));
    // each carriageway's line, exactly as the road system lays it (02b_city.js): the middle line's point moved along
    // its normal; and each line's own normals, so things placed across a deck line up with its edges
    const EB = P.map((p, i) => [p[0] + N[i][0] * dd.dE[i], p[1] + N[i][1] * dd.dE[i]]), WB = P.map((p, i) => [p[0] + N[i][0] * dd.dW[i], p[1] + N[i][1] * dd.dW[i]]);
    const NE = EB.map((p, i) => nrm(EB, i)), NW = WB.map((p, i) => nrm(WB, i));
    // u: a point's place along the bridge as a fraction of the way through its points (i + t); s: its distance
    const seg = u => { const i = clamp(Math.floor(u), 0, n - 2); return [i, u - i]; };
    const uOf = s => { s = clamp(s, 0, L); let i = 0; while (i < n - 2 && c[i + 1] < s) i++; return i + clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1); };
    const sOf = u => { const [i, t] = seg(u); return c[i] + (c[i + 1] - c[i]) * t; };
    // a frame along a line: the point lat across it (to the right) at u, linear between the line's points as the
    // road's own edges are
    const frame = (Q, NQ) => (u, lat) => { const [i, t] = seg(u), a = Q[i], b = Q[i + 1], na = NQ[i], nb = NQ[i + 1]; const ax = a[0] + na[0] * lat, ay = a[1] + na[1] * lat; return [ax + (b[0] + nb[0] * lat - ax) * t, ay + (b[1] + nb[1] * lat - ay) * t]; };
    const per = arr => u => { const [i, t] = seg(u); return arr[i] + (arr[i + 1] - arr[i]) * t; };
    const M = frame(P, N), E = frame(EB, NE), Wf = frame(WB, NW);
    // the unit way along a frame at u
    const along = (F, u, lat) => { const a = F(u - 0.02, lat || 0), b = F(u + 0.02, lat || 0), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    // how far across the middle line's cross line at u a deck's line (Q moved lat0 along its normals) passes
    const crossLat = (Q, NQ, lat0, u) => {
      const o = M(u, 0), d1 = M(u, 1), Dx = d1[0] - o[0], Dy = d1[1] - o[1];
      let best = null, bd = 1e9;
      for (let j = 0; j + 1 < n; j++) {
        const ax = Q[j][0] + NQ[j][0] * lat0, ay = Q[j][1] + NQ[j][1] * lat0, Ex = Q[j + 1][0] + NQ[j + 1][0] * lat0 - ax, Ey = Q[j + 1][1] + NQ[j + 1][1] * lat0 - ay;
        const Fx = ax - o[0], Fy = ay - o[1], den = Dx * Ey - Dy * Ex;
        if (Math.abs(den) < 1e-9) continue;
        const lam = (Fx * Ey - Fy * Ex) / den, mu = (Fx * Dy - Fy * Dx) / den;
        if ((mu < -1e-6 && j > 0) || (mu > 1 + 1e-6 && j < n - 2)) continue;
        const dj = Math.abs(j + 0.5 - u); if (dj < bd) { bd = dj; best = lam; }
      }
      return best === null ? lat0 : best;
    };
    // a map point's place in the middle line's frame: [u, lat]
    const inv = (x, y) => {
      let best = null;
      for (let i = 0; i + 1 < n; i++) {
        const f = t => { const px = P[i][0] + (P[i + 1][0] - P[i][0]) * t, py = P[i][1] + (P[i + 1][1] - P[i][1]) * t, nx = N[i][0] + (N[i + 1][0] - N[i][0]) * t, ny = N[i][1] + (N[i + 1][1] - N[i][1]) * t; return (x - px) * ny - (y - py) * nx; };
        let a = i === 0 ? -0.5 : 0, b = i === n - 2 ? 1.5 : 1, fa = f(a);
        if (fa * f(b) > 0) continue;
        for (let k = 0; k < 40; k++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
        const t = (a + b) / 2, px = P[i][0] + (P[i + 1][0] - P[i][0]) * t, py = P[i][1] + (P[i + 1][1] - P[i][1]) * t, nx = N[i][0] + (N[i + 1][0] - N[i][0]) * t, ny = N[i][1] + (N[i + 1][1] - N[i][1]) * t;
        const lat = ((x - px) * nx + (y - py) * ny) / (nx * nx + ny * ny || 1);
        if (!best || Math.abs(lat) < Math.abs(best[1])) best = [i + t, lat];
      }
      return best || [0, 0];
    };
    // the bents: the two ends and four river piers, at the real spans' share of the length
    const tot = this.SPANS.reduce((a, b) => a + b, 0), S = [0];
    for (const v of this.SPANS) S.push(S[S.length - 1] + v / tot * L);
    // the westbound girders' depth: 16 in the flanking spans, 17 in the main span, haunched to 25 over the two main
    // piers (a parabola reaching 0.3 of each span in)
    const Dw = s => {
      const base = s > S[2] && s < S[3] ? 17 : 16;
      let d = base;
      for (const k of [2, 3]) {
        const p = S[k], into = (s > p) === (k === 2), h = 0.3 * (into ? S[3] - S[2] : k === 2 ? S[2] - S[1] : S[4] - S[3]), x = Math.abs(s - p);
        if (x < h) d = Math.max(d, base + (25 - base) * (1 - x / h) ** 2);
      }
      return d;
    };
    const zE = per(dd.zE), zW = per(dd.zW), dE = per(dd.dE), dW = per(dd.dW);
    // the decks' undersides (the road's own slab is 8 deep), the girders' bottoms
    const sE = u => zE(u) - 8.4, sW = u => zW(u) - 8.8;
    const botW = u => sW(u) - Dw(sOf(u)), botE = u => sE(u) - Dw(sOf(u)) - 5;
    // a double-deck: the upper deck well above the lower one somewhere along it
    const dbl = dd.zE.some((z, i) => z - dd.zW[i] > 20);
    // where the westbound deck's right edge is, across the middle line at u (to keep the upper deck's knees and
    // second girder clear of its traffic)
    const wbRight = u => crossLat(WB, NW, 71, u);
    // the upper deck's second box girder (under its inner half, E -58 to -34): from the first bent past which the
    // lower deck stays clear of it to the end; the portals carry the upper deck up to there
    let inner = null;
    if (dbl) for (let k = 1; k < S.length - 1 && inner === null; k++) {
      let ok = true;
      for (let s = S[k] - 12; s <= L && ok; s += 15) { const u = uOf(s); if (wbRight(u) + 8 > dE(u) - 60) ok = false; }
      if (ok) inner = k;
    }
    // where the bents stand (the end ones just in from the girders' ends) and the girders' bolted field splices,
    // about a fifth of a span out from each river pier, where a continuous girder's bending changes sign
    const bents = S.map((v, k) => k === 0 ? 6 : k === S.length - 1 ? L - 6 : v), splices = [];
    for (let k = 0; k + 1 < S.length; k++) { const sp = S[k + 1] - S[k]; if (k > 0) splices.push(S[k] + 0.21 * sp); if (k + 2 < S.length) splices.push(S[k + 1] - 0.21 * sp); }
    return (A._pop = { P, n, c, L, N, EB, WB, NE, NW, uOf, sOf, M, E, Wf, along, crossLat, inv, S, bents, splices, Dw, zE, zW, dE, dW, sE, sW, botW, botE, dbl, wbRight, inner });
  },

  build(mbs, cid, top, A) {
    const G = this.geom(A), C = this.C, { n, L, S, M, E, Wf, uOf, sOf } = G, WL = RIVER.WL;
    const n0 = mbs.map(m => m.n); // (to count what it adds: A.verts, for the vertex budget)
    const mbAt = (q, h) => { const k = cid(q[0], q[1]); if (top[k] < h) top[k] = h; return mbs[k]; };
    const V = (q, h) => [q[0], h, q[1]];
    const sh = (col, k) => shadeRGB(col, 0.975 + 0.035 * hash2(k * 1.37, 5.1));
    // a solid with 4 bottom and 4 top corners in the same order round it, every face turned outward; col one
    // colour or one per side, skip a bit mask (1 to 8 the sides, 16 the top, 32 the bottom)
    const hexa = (mb, b, t, col, ctop, cbot, skip, mat) => {
      let cx = 0, cy = 0, cz = 0; for (const p of b) { cx += p[0]; cy += p[1]; cz += p[2]; } for (const p of t) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= 8; cy /= 8; cz /= 8;
      const face = (p0, p1, p2, p3, cc) => quadFacing(mb, p0, p1, p2, p3, [(p0[0] + p1[0] + p2[0] + p3[0]) / 4 - cx, (p0[1] + p1[1] + p2[1] + p3[1]) / 4 - cy, (p0[2] + p1[2] + p2[2] + p3[2]) / 4 - cz], cc, mat || 0);
      skip = skip || 0;
      for (let k = 0; k < 4; k++) if (!(skip & (1 << k))) { const k1 = (k + 1) & 3; face(b[k], b[k1], t[k1], t[k], Array.isArray(col[0]) ? col[k] : col); }
      if (!(skip & 16)) face(t[0], t[1], t[2], t[3], ctop || (Array.isArray(col[0]) ? col[0] : col));
      if (!(skip & 32)) face(b[0], b[1], b[2], b[3], cbot || (Array.isArray(col[0]) ? col[0] : col));
    };
    // a box standing at q, turned to the unit way a (its length la along it, lw across), from y0 to y1
    const obox = (mb, q, a, la, lw, y0, y1, col, ctop, cbot, skip, mat) => {
      const nx = -a[1], ny = a[0], cs = [[q[0] - a[0] * la - nx * lw, q[1] - a[1] * la - ny * lw], [q[0] + a[0] * la - nx * lw, q[1] + a[1] * la - ny * lw], [q[0] + a[0] * la + nx * lw, q[1] + a[1] * la + ny * lw], [q[0] - a[0] * la + nx * lw, q[1] - a[1] * la + ny * lw]];
      hexa(mb, cs.map(p => V(p, y0)), cs.map(p => V(p, y1)), col, ctop, cbot, skip, mat);
    };
    // a bar from p to q (3D) w wide and h tall, for beams, struts and rails
    const bar = (mb, p, q, w, h, col, mat) => {
      const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), sx = l > 1e-6 ? -dz / l * w / 2 : w / 2, sz = l > 1e-6 ? dx / l * w / 2 : 0;
      const B = [[p[0] + sx, p[1] - h / 2, p[2] + sz], [q[0] + sx, q[1] - h / 2, q[2] + sz], [q[0] - sx, q[1] - h / 2, q[2] - sz], [p[0] - sx, p[1] - h / 2, p[2] - sz]];
      hexa(mb, B, B.map(v => [v[0], v[1] + h, v[2]]), col, null, null, 0, mat);
    };
    // a closed ring of points lofted to another (same count, same order), faces outward from the middle; and a lid
    const loft = (mb, R0, R1, col, lid, lidCol, under) => {
      const m = R0.length; let cx = 0, cz = 0; for (const p of R0) { cx += p[0]; cz += p[2]; } cx /= m; cz /= m;
      for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, a = R0[k], b = R0[k1]; quadFacing(mb, a, b, R1[k1], R1[k], [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz], col, 0); }
      // (a lid over the top ring, facing up; under: one under the bottom ring too, facing down)
      const fan = (R, up, cc) => { let qx = 0, qy = 0, qz = 0; for (const p of R) { qx += p[0]; qy += p[1]; qz += p[2]; } const ctr = [qx / m, qy / m, qz / m]; for (let k = 0; k < m; k++) { const a = R[k], b = R[(k + 1) % m], nyv = (b[2] - ctr[2]) * (a[0] - ctr[0]) - (b[0] - ctr[0]) * (a[2] - ctr[2]); if ((nyv >= 0) === up) mb.tri(ctr, a, b, cc, 0); else mb.tri(ctr, b, a, cc, 0); } };
      if (lid) fan(R1, true, lidCol || col);
      if (under) fan(R0, false, under);
    };
    const ds = L / Math.max(8, Math.round(L / 10));
    const steps = (s0, s1, d) => { const m = Math.max(1, Math.round((s1 - s0) / d)), out = []; for (let k = 0; k <= m; k++) out.push(s0 + (s1 - s0) * k / m); return out; };

    // ----- a box girder in frame F between laterals a and b (a < b), from s0 to s1: its two webs (colA facing
    // toward -lat, colB toward +lat), its bottom flange with a lip outside the webs, optionally a top, closed at
    // its ends. bot(u) and tp(u) its heights; stiff: the side(s) (-1, 1) whose web carries vertical stiffeners
    const girder = (F, a, b, s0, s1, bot, tp, colA, colB, o) => {
      o = o || {};
      const ss = steps(s0, s1, ds), lip = o.lip === undefined ? 0.8 : o.lip, lipA = o.lipA === undefined ? lip : o.lipA, lipB = o.lipB === undefined ? lip : o.lipB;
      for (let k = 0; k + 1 < ss.length; k++) {
        const u0 = uOf(ss[k]), u1 = uOf(ss[k + 1]), A0 = F(u0, a), B0 = F(u0, b), A1 = F(u1, a), B1 = F(u1, b), b0 = bot(u0), b1 = bot(u1), t0 = tp(u0), t1 = tp(u1);
        const mb = mbAt(F(u0, (a + b) / 2), t0 + 10), kk = Math.floor(ss[k] / 36) + (o.seed || 0);
        quadFacing(mb, V(A0, b0 + 1.1), V(A1, b1 + 1.1), V(A1, t1), V(A0, t0), [A0[0] - B0[0], 0, A0[1] - B0[1]], sh(colA, kk), 0);
        quadFacing(mb, V(B0, b0 + 1.1), V(B1, b1 + 1.1), V(B1, t1), V(B0, t0), [B0[0] - A0[0], 0, B0[1] - A0[1]], sh(colB, kk + 7), 0);
        // the bottom flange: a plate a little wider than the box
        const a0 = F(u0, a - lipA), a1 = F(u1, a - lipA), e0 = F(u0, b + lipB), e1 = F(u1, b + lipB);
        hexa(mb, [V(a0, b0), V(a1, b1), V(e1, b1), V(e0, b0)], [V(a0, b0 + 1.1), V(a1, b1 + 1.1), V(e1, b1 + 1.1), V(e0, b0 + 1.1)], C.steelD, C.steelD, C.steelB, 0);
        if (o.top) quadFacing(mb, V(A0, t0), V(B0, t0), V(B1, t1), V(A1, t1), [0, 1, 0], C.steelD, 0);
      }
      // the end plates
      for (const [s, dir] of [[s0, -1], [s1, 1]]) {
        const u = uOf(s), Aq = F(u, a), Bq = F(u, b), al = G.along(F, u, (a + b) / 2);
        quadFacing(mbAt(Aq, 0), V(Aq, bot(u)), V(Bq, bot(u)), V(Bq, tp(u)), V(Aq, tp(u)), [al[0] * dir, 0, al[1] * dir], C.steelD, 0);
      }
      // vertical stiffeners on the outer web(s), every 12 along
      for (const sd of o.stiff || []) {
        const w = sd < 0 ? a : b;
        for (let s = s0 + 6; s < s1 - 3; s += 12) {
          const u = uOf(s), q = F(u, w + sd * 0.3), al = G.along(F, u, w);
          obox(mbAt(q, 0), q, al, 0.55, 0.35, bot(u) + 1.1, tp(u) - (o.stTop || 0.6), C.steel, null, null, 48);
        }
      }
      for (const sd of o.stiff || []) {
        const w = sd < 0 ? a : b, stT = o.stTop || 0.6;
        // the field splices: bolted plates over the web's joint, and under the bottom flange's
        for (const sp of G.splices) if (sp > s0 + 4 && sp < s1 - 4) {
          const u = uOf(sp), q = F(u, w + sd * 0.12), al = G.along(F, u, w), qm = F(u, (a + b) / 2), mb = mbAt(q, 0);
          obox(mb, q, al, 1.9, 0.14, bot(u) + 1.4, tp(u) - stT - 0.4, shadeRGB(C.steel, 0.92), null, null, 48);
          obox(mb, qm, al, 2.1, (b - a) / 2 + 1.1, bot(u) - 0.35, bot(u), C.steelB, null, null, 16);
        }
        // pairs of heavy stiffeners over the bearings
        for (const sp of G.bents) if (sp >= s0 && sp <= s1) for (const d of [-2.6, 2.6]) {
          const u = uOf(clamp(sp + d, s0 + 1, s1 - 1)), q = F(u, w + sd * 0.5), al = G.along(F, u, w);
          obox(mbAt(q, 0), q, al, 0.75, 0.5, bot(u) + 1.1, tp(u) - stT, C.steel, null, null, 48);
        }
      }
      // a longitudinal stiffener along the outer web at a share k of its depth
      if (o.lk) for (const sd of o.stiff || []) {
        const w = sd < 0 ? a - 0.35 : b + 0.35;
        for (let k = 0; k + 1 < ss.length; k++) {
          const u0 = uOf(ss[k]), u1 = uOf(ss[k + 1]), h0 = bot(u0) + (tp(u0) - bot(u0)) * o.lk, h1 = bot(u1) + (tp(u1) - bot(u1)) * o.lk;
          bar(mbAt(F(u0, w), 0), V(F(u0, w), h0), V(F(u1, w), h1), 0.7, 0.7, C.steel, 0);
        }
      }
    };

    // ===== the westbound (lower) deck's two box girders, following it across =====
    for (const sd of [-1, 1]) girder(G.Wf, sd < 0 ? -50 : 26, sd < 0 ? -26 : 50, 0, L, G.botW, G.sW, sd < 0 ? C.steel : C.steelD, sd < 0 ? C.steelD : C.steel, { stiff: [sd], seed: sd < 0 ? 0 : 40 });
    // its underside: the steel deck plate and its ribs (U-shaped troughs running along), between the girders and
    // under the overhangs
    for (let i = 0; i + 1 < n; i++) {
      const q0 = Wf(i, -71), q1 = Wf(i, 71), q2 = Wf(i + 1, 71), q3 = Wf(i + 1, -71), mb = mbAt(Wf(i, 0), 60), y0 = G.sW(i), y1 = G.sW(i + 1);
      quadFacing(mb, V(q0, y0), V(q1, y0), V(q2, y1), V(q3, y1), [0, -1, 0], C.steelD, 0);
      for (const r of [-65, -57, -16, -7, 7, 16, 57, 65]) {
        const a0 = Wf(i, r - 1.6), a1 = Wf(i + 1, r - 1.6), b0 = Wf(i, r + 1.6), b1 = Wf(i + 1, r + 1.6), c0 = Wf(i, r - 0.8), c1 = Wf(i + 1, r - 0.8), e0 = Wf(i, r + 0.8), e1 = Wf(i + 1, r + 0.8);
        quadFacing(mb, V(a0, y0), V(a1, y1), V(c1, y1 - 2.2), V(c0, y0 - 2.2), [a0[0] - b0[0], -0.3, a0[1] - b0[1]], C.rib, 0);
        quadFacing(mb, V(b0, y0), V(b1, y1), V(e1, y1 - 2.2), V(e0, y0 - 2.2), [b0[0] - a0[0], -0.3, b0[1] - a0[1]], C.rib, 0);
        quadFacing(mb, V(c0, y0 - 2.2), V(c1, y1 - 2.2), V(e1, y1 - 2.2), V(e0, y0 - 2.2), [0, -1, 0], C.steelB, 0);
      }
    }
    // floor beams between the girders and brackets under the overhangs, every 24 along
    for (let s = 12; s < L - 6; s += 24) {
      const u = uOf(s), y = G.sW(u), D = G.Dw(sOf(u)), al = G.along(Wf, u, 0), mb = mbAt(Wf(u, 0), 60);
      const pc = Wf(u, 0); obox(mb, pc, al, 0.6, 26, y - D * 0.55, y, C.steelD, C.steelD, C.steelB, 0);
      for (const sd of [-1, 1]) {
        const w0 = Wf(u, sd * 50), w1 = Wf(u, sd * 70.5), nx = al[0] * 0.6, ny = al[1] * 0.6;
        hexa(mb, [V([w0[0] - nx, w0[1] - ny], y - D * 0.5), V([w0[0] + nx, w0[1] + ny], y - D * 0.5), V([w1[0] + nx, w1[1] + ny], y - 1.4), V([w1[0] - nx, w1[1] - ny], y - 1.4)],
          [V([w0[0] - nx, w0[1] - ny], y), V([w0[0] + nx, w0[1] + ny], y), V([w1[0] + nx, w1[1] + ny], y), V([w1[0] - nx, w1[1] - ny], y)], C.steelD, C.steelD, C.steelB, 16);
      }
    }

    // ===== the eastbound (upper) deck =====
    const eTop = u => G.zE(u) + 0.2;
    if (G.dbl) {
      // the spine: a deep box girder under the deck's south edge (E 72 to 90, just outside the deck), its top a
      // steel walkway beside the parapet, stiffened along its outer face
      girder(E, 72, 90, 0, L, G.botE, eTop, C.steelD, C.steel, { stiff: [1], lk: 0.62, stTop: 2.2, lipA: 0, seed: 80 });
      for (let i = 0; i + 1 < n; i++) {
        const mb = mbAt(E(i, 81), 90), y0 = eTop(i), y1 = eTop(i + 1);
        quadFacing(mb, V(E(i, 71.2), y0), V(E(i, 91), y0), V(E(i + 1, 91), y1), V(E(i + 1, 71.2), y1), [0, 1, 0], C.steelD, 0);
        // the top flange's edge, a little proud of the web
        hexa(mb, [V(E(i, 90), y0 - 2.2), V(E(i + 1, 90), y1 - 2.2), V(E(i + 1, 91), y1 - 2.2), V(E(i, 91), y0 - 2.2)], [V(E(i, 90), y0), V(E(i + 1, 90), y1), V(E(i + 1, 91), y1), V(E(i, 91), y0)], C.steel, C.steelD, C.steelB, 16);
      }
      // the second box girder under the inner half, once the lower deck is clear of it
      if (G.inner !== null) {
        const s0 = S[G.inner] - 9;
        girder(E, -58, -34, s0, L, G.botE, G.sE, C.steel, C.steelD, { stiff: [-1], seed: 120 });
        for (let s = s0 + 12; s < L - 6; s += 24) {
          const u = uOf(s), y = G.sE(u), al = G.along(E, u, 0), mb = mbAt(E(u, 0), 90), D = y - G.botE(u);
          // a cross frame to the spine, and a bracket under the inner overhang
          const m0 = E(u, -34), m1 = E(u, 72), nx = al[0] * 0.6, ny = al[1] * 0.6;
          hexa(mb, [V([m0[0] - nx, m0[1] - ny], y - D * 0.5), V([m0[0] + nx, m0[1] + ny], y - D * 0.5), V([m1[0] + nx, m1[1] + ny], y - D * 0.5), V([m1[0] - nx, m1[1] - ny], y - D * 0.5)],
            [V([m0[0] - nx, m0[1] - ny], y), V([m0[0] + nx, m0[1] + ny], y), V([m1[0] + nx, m1[1] + ny], y), V([m1[0] - nx, m1[1] - ny], y)], C.steelD, C.steelD, C.steelB, 16);
          const w0 = E(u, -58), w1 = E(u, -70.5);
          hexa(mb, [V([w0[0] - nx, w0[1] - ny], y - D * 0.5), V([w0[0] + nx, w0[1] + ny], y - D * 0.5), V([w1[0] + nx, w1[1] + ny], y - 1.4), V([w1[0] - nx, w1[1] - ny], y - 1.4)],
            [V([w0[0] - nx, w0[1] - ny], y), V([w0[0] + nx, w0[1] + ny], y), V([w1[0] + nx, w1[1] + ny], y), V([w1[0] - nx, w1[1] - ny], y)], C.steelD, C.steelD, C.steelB, 16);
        }
      }
      // the portal frames: a leg beside the lower deck on a bracket off its left girder, and a cap beam across under
      // the upper deck to the spine (flush with the upper deck's underside over the lower deck's traffic, a deeper
      // knee toward the spine where nothing runs under it)
      const pEnd = G.inner !== null ? S[G.inner] : L - 6, pm = Math.max(1, Math.round((pEnd - 6) / 38));
      for (let k = 0; k <= pm; k++) {
        const s = 6 + (pEnd - 6) * k / pm, u = uOf(s), y = G.sW(u), D = G.Dw(sOf(u)), Lg = Wf(u, -77), aw = G.along(Wf, u, -77), mb = mbAt(Lg, 90);
        // the bracket under the lower deck's left overhang, out to the leg
        const w0 = Wf(u, -50), w1 = Wf(u, -80.5), nx = aw[0] * 1.3, ny = aw[1] * 1.3;
        hexa(mb, [V([w0[0] - nx, w0[1] - ny], y - D * 0.8), V([w0[0] + nx, w0[1] + ny], y - D * 0.8), V([w1[0] + nx, w1[1] + ny], y - 5), V([w1[0] - nx, w1[1] - ny], y - 5)],
          [V([w0[0] - nx, w0[1] - ny], y), V([w0[0] + nx, w0[1] + ny], y), V([w1[0] + nx, w1[1] + ny], y), V([w1[0] - nx, w1[1] - ny], y)], C.steelD, C.steelD, C.steelB, 0);
        const [u2, lamL] = G.inv(Lg[0], Lg[1]), capB = G.sE(u2) - 0.6, top2 = G.zE(u2) - 0.6, ei = G.dE(u2) - 71, sp = G.dE(u2) + 72, wr = G.wbRight(u2) + 6;
        // the leg, with a base plate and a stiffened head
        obox(mb, Lg, aw, 2.4, 3, y, capB, C.steel, C.steelD, C.steelD, 0);
        obox(mb, Lg, aw, 3.2, 3.8, y, y + 0.9, C.steelD, C.steelD, C.steelD, 32);
        obox(mb, Lg, aw, 3.0, 3.6, capB - 1.8, capB, C.steelD, C.steelD, C.steelD, 16);
        // the cap beam, along the middle line's cross line through the leg
        const am = G.along(M, u2, 0), cq = lat => M(u2, lat), hw = 2.6, ax = am[0] * hw, ay = am[1] * hw;
        const piece = (la, lb, ya, yb, yt) => { const a = cq(la), b = cq(lb); hexa(mbAt(a, 90), [V([a[0] - ax, a[1] - ay], ya), V([a[0] + ax, a[1] + ay], ya), V([b[0] + ax, b[1] + ay], yb), V([b[0] - ax, b[1] - ay], yb)], [V([a[0] - ax, a[1] - ay], yt), V([a[0] + ax, a[1] + ay], yt), V([b[0] + ax, b[1] + ay], yt), V([b[0] - ax, b[1] - ay], yt)], C.steel, C.steelD, C.steelB, 0); };
        piece(lamL - 3.2, ei + 0.5, capB, capB, top2);
        const kb = lat => lat < wr ? capB : Math.max(capB - 13, capB - (lat - wr) * 0.24);
        for (let la = ei; la < sp - 0.01;) { const lb = Math.min(sp, la + 12); piece(la, lb, kb(la), kb(lb), G.sE(u2)); la = lb; }
        // a light for the lower deck under every other cap, over its middle
        if (k % 2 === 0) {
          const lc = G.crossLat(G.WB, G.NW, 0, u2), q = cq(lc);
          if (lc < sp - 10) { obox(mbAt(q, 90), q, am, 1.4, 4, capB - 0.5, capB, C.steelD, null, null, 32); quadFacing(mbAt(q, 90), V([q[0] - am[0] * 1.4 - am[1] * 4, q[1] - am[1] * 1.4 + am[0] * 4], capB - 0.55), V([q[0] + am[0] * 1.4 - am[1] * 4, q[1] + am[1] * 1.4 + am[0] * 4], capB - 0.55), V([q[0] + am[0] * 1.4 + am[1] * 4, q[1] + am[1] * 1.4 - am[0] * 4], capB - 0.55), V([q[0] - am[0] * 1.4 + am[1] * 4, q[1] - am[1] * 1.4 - am[0] * 4], capB - 0.55), [0, -1, 0], C.lamp, 2); }
        }
      }
    } else {
      // (no double-deck: the eastbound deck on its own pair of boxes, like the westbound one)
      for (const sd of [-1, 1]) girder(E, sd < 0 ? -50 : 26, sd < 0 ? -26 : 50, 0, L, u => G.sE(u) - G.Dw(sOf(u)), G.sE, sd < 0 ? C.steel : C.steelD, sd < 0 ? C.steelD : C.steel, { stiff: [sd], seed: sd < 0 ? 160 : 200 });
    }
    // the upper deck's underside: the steel plate and shallow ribs (shallow: the lower deck's traffic runs under it)
    for (let i = 0; i + 1 < n; i++) {
      const mb = mbAt(E(i, 0), 90), y0 = G.sE(i), y1 = G.sE(i + 1), dp = G.dbl ? 1.0 : 2.2;
      quadFacing(mb, V(E(i, -71), y0), V(E(i, 71), y0), V(E(i + 1, 71), y1), V(E(i + 1, -71), y1), [0, -1, 0], C.steelD, 0);
      for (let r = -63; r <= 63; r += 12) {
        const a0 = E(i, r - 1.5), a1 = E(i + 1, r - 1.5), b0 = E(i, r + 1.5), b1 = E(i + 1, r + 1.5), c0 = E(i, r - 0.8), c1 = E(i + 1, r - 0.8), e0 = E(i, r + 0.8), e1 = E(i + 1, r + 0.8);
        quadFacing(mb, V(a0, y0), V(a1, y1), V(c1, y1 - dp), V(c0, y0 - dp), [a0[0] - b0[0], -0.3, a0[1] - b0[1]], C.rib, 0);
        quadFacing(mb, V(b0, y0), V(b1, y1), V(e1, y1 - dp), V(e0, y0 - dp), [b0[0] - a0[0], -0.3, b0[1] - a0[1]], C.rib, 0);
        quadFacing(mb, V(c0, y0 - dp), V(c1, y1 - dp), V(e1, y1 - dp), V(e0, y0 - dp), [0, -1, 0], C.steelB, 0);
      }
      // the inner edge's fascia, steel over the slab's edge
      const f0 = E(i, -71.6), f1 = E(i + 1, -71.6), g0 = E(i, 0);
      quadFacing(mb, V(f0, y0 - 0.2), V(f1, y1 - 0.2), V(f1, G.zE(i + 1)), V(f0, G.zE(i)), [f0[0] - g0[0], 0, f0[1] - g0[1]], C.steel, 0);
    }
    // the lower deck's fascias, both sides
    for (let i = 0; i + 1 < n; i++) for (const sd of [-1, 1]) {
      const f0 = Wf(i, sd * 71.6), f1 = Wf(i + 1, sd * 71.6), g0 = Wf(i, 0), mb = mbAt(f0, 60);
      quadFacing(mb, V(f0, G.sW(i) - 0.2), V(f1, G.sW(i + 1) - 0.2), V(f1, G.zW(i + 1)), V(f0, G.zW(i)), [f0[0] - g0[0], 0, f0[1] - g0[1]], C.steel, 0);
    }

    // ===== the piers and the end bents =====
    for (let k = 0; k < S.length; k++) {
      const B = this.pierBox(G, A, k), u = B.u, o = M(u, 0), d1 = M(u, 1), dl = Math.hypot(d1[0] - o[0], d1[1] - o[1]) || 1;
      const Nh = [(d1[0] - o[0]) / dl, (d1[1] - o[1]) / dl], Th = [Nh[1], -Nh[0]], P0 = lat => M(u, lat);
      const pt = (lat, al, h) => { const q = P0(lat); return [q[0] + Th[0] * al, h, q[1] + Th[1] * al]; };
      // a rounded-ended ring (a stadium) across the bridge from lat a to b, ht thick either side of the cross line
      const stad = (a, b, ht, h) => { const R = [], m = 7; ht = Math.min(ht, (b - a) / 2); for (let j = 0; j <= m; j++) { const t = -Math.PI / 2 + Math.PI * j / m; R.push(pt(b - ht + Math.cos(t) * ht, Math.sin(t) * ht, h)); } for (let j = 0; j <= m; j++) { const t = Math.PI / 2 + Math.PI * j / m; R.push(pt(a + ht + Math.cos(t) * ht, Math.sin(t) * ht, h)); } return R; };
      for (const sh of B.shafts) {
        const { lo, hi, top, ht, bed, wet } = sh, capB = top - 4.5, mb = mbAt(P0((lo + hi) / 2), 90), cIn = sh.capIn === undefined ? 1.5 : sh.capIn;
        if (sh.beam) {
          // a cap beam across the columns' heads, open underneath between them
          loft(mb, stad(lo, hi, ht, capB), stad(lo, hi, ht, top), C.concD, true, C.conc, C.concD);
          for (const b of sh.bear) this.bearing(mb, pt(b, 0, 0), Th, top, obox);
          if ((k === 2 || k === 3) && sh.nav) { const q = P0(sh.nav < 0 ? lo - 0.4 : hi + 0.4); obox(mb, q, Th, 0.9, 0.9, top - 3.4, top - 1.6, C.red, null, null, 0, 2); }
          continue;
        }
        // (a column under a cap beam stops at the beam; a shaft of its own flares into its own cap)
        const sTop = sh.col ? sh.col : capB - 3;
        if (wet) {
          // the footing, a ledge just out of the water, on its caissons down to the bed
          loft(mb, stad(lo - 4.5, hi + 4.5, ht + 4.5, bed - 4), stad(lo - 4.5, hi + 4.5, ht + 4.5, WL + 1.2), C.stain, true, C.concD);
          // the shaft, battered a little, darker where the river rises and falls on it
          loft(mb, stad(lo - 1.6, hi + 1.6, ht + 1.6, WL + 1.2), stad(lo - 1.3, hi + 1.3, ht + 1.3, WL + 6.5), C.stain);
          loft(mb, stad(lo - 1.3, hi + 1.3, ht + 1.3, WL + 6.5), stad(lo, hi, ht, sTop), C.conc);
        } else {
          loft(mb, stad(lo - 4.5, hi + 4.5, ht + 4.5, bed - 3), stad(lo - 4.5, hi + 4.5, ht + 4.5, bed + 1.5), C.concD, true, C.concD);
          loft(mb, stad(lo, hi, ht, bed + 1.5), stad(lo, hi, ht, sTop), C.conc);
        }
        if (sh.col) continue;
        // the shaft flaring out into its cap, a little wider than it (and never inward over the lower deck)
        loft(mb, stad(lo, hi, ht, capB - 3), stad(lo - cIn, hi + 1.5, ht + 1.5, capB), C.conc);
        loft(mb, stad(lo - cIn, hi + 1.5, ht + 1.5, capB), stad(lo - cIn, hi + 1.5, ht + 1.5, top), C.concD, true, C.conc);
        for (const b of sh.bear) this.bearing(mb, pt(b, 0, 0), Th, top, obox);
        // the channel's red lights on the main piers' outer noses
        if ((k === 2 || k === 3) && sh.nav) { const q = P0(sh.nav < 0 ? lo - cIn - 0.4 : hi + 1.9); obox(mb, q, Th, 0.9, 0.9, top - 3.4, top - 1.6, C.red, null, null, 0, 2); }
        // a downspout from the upper deck's drains down the outer nose of its pier to its footing
        if (sh.drain) { const q = P0(hi + 2.3), yb = wet ? WL + 1.2 : bed + 1.5, yt = G.botE(u) + 1.2; obox(mb, q, Th, 0.55, 0.55, yb, yt + 0.55, C.joint, null, null, 0); bar(mb, V(q, yt), V(P0(G.dE(u) + 89.9), yt), 1.1, 1.1, C.joint, 0); }
      }
    }
    // ===== railings, lights, joints, navigation lights =====
    // a steel railing on top of every parapet (its outer half): posts every 8 and a top rail
    const rails = [[E, -69.6, G.zE], [E, 69.6, G.zE], [Wf, -69.6, G.zW], [Wf, 69.6, G.zW]];
    for (const [F, lat, z] of rails) {
      for (let i = 0; i + 1 < n; i++) { const a = F(i, lat), b = F(i + 1, lat); bar(mbAt(a, 100), V(a, z(i) + 12.6), V(b, z(i + 1) + 12.6), 0.8, 0.8, C.pole, 0); }
      for (let s = 2; s < L - 1; s += 8) { const u = uOf(s), q = F(u, lat), al = G.along(F, u, lat); obox(mbAt(q, 100), q, al, 0.35, 0.35, z(u) + 9, z(u) + 12.3, C.pole, null, null, 48); }
    }
    // highway lights on davit poles along the upper deck's south edge (on the spine), and along the lower deck's
    // north edge where it runs in the open
    const davit = (F, lat, inLat, base, z, u) => {
      const q = F(u, lat), r = F(u, inLat), mb = mbAt(q, z + 52), al = G.along(F, u, lat);
      obox(mb, q, al, 1.6, 1.6, base, base + 1.2, C.pole, null, null, 32);
      mb.cyl(q[0], base + 1.2, q[1], 1.0, z + 44 - base - 1.2, 'y', 8, C.pole, 0, false);
      const m = F(u, (lat + inLat) / 2);
      bar(mb, V(q, z + 43.4), V(m, z + 46), 0.7, 0.7, C.pole, 0);
      bar(mb, V(m, z + 46), V(r, z + 46.6), 0.7, 0.7, C.pole, 0);
      const h = F(u, inLat + Math.sign(inLat - lat) * 2.8), dir = [(h[0] - r[0]), (h[1] - r[1])], dl = Math.hypot(dir[0], dir[1]) || 1;
      const hc = [(h[0] + r[0]) / 2, (h[1] + r[1]) / 2], d2 = [dir[0] / dl, dir[1] / dl];
      obox(mb, hc, d2, 3.6, 1.6, z + 45.4, z + 47, C.pole, null, null, 32);
      const nx = -d2[1] * 1.3, ny = d2[0] * 1.3;
      quadFacing(mb, V([hc[0] - d2[0] * 3.3 - nx, hc[1] - d2[1] * 3.3 - ny], z + 45.35), V([hc[0] + d2[0] * 3.3 - nx, hc[1] + d2[1] * 3.3 - ny], z + 45.35), V([hc[0] + d2[0] * 3.3 + nx, hc[1] + d2[1] * 3.3 + ny], z + 45.35), V([hc[0] - d2[0] * 3.3 + nx, hc[1] - d2[1] * 3.3 + ny], z + 45.35), [0, -1, 0], C.lamp, 2);
    };
    if (G.dbl) for (let s = 50; s < L - 20; s += 110) { const u = uOf(s); davit(E, 81, 48, eTop(u), G.zE(u), u); }
    else for (let s = 50; s < L - 20; s += 110) { const u = uOf(s); davit(E, 70.2, 44, G.zE(u) + 9, G.zE(u), u); }
    {
      const s0 = G.dbl && G.inner !== null ? S[G.inner] + 40 : 50;
      for (let s = s0; s < L - 20; s += 110) {
        const u = uOf(s), y = G.sW(u), aw = G.along(Wf, u, -77), w0 = Wf(u, -50), w1 = Wf(u, -80.5), nx = aw[0] * 1.3, ny = aw[1] * 1.3, mb = mbAt(w1, 100);
        hexa(mb, [V([w0[0] - nx, w0[1] - ny], y - 6), V([w0[0] + nx, w0[1] + ny], y - 6), V([w1[0] + nx, w1[1] + ny], y - 3), V([w1[0] - nx, w1[1] - ny], y - 3)], [V([w0[0] - nx, w0[1] - ny], y), V([w0[0] + nx, w0[1] + ny], y), V([w1[0] + nx, w1[1] + ny], y), V([w1[0] - nx, w1[1] - ny], y)], C.steelD, C.steelD, C.steelB, 0);
        davit(Wf, -77, -45, y, G.zW(u), u);
      }
    }
    // the finger joints across both decks at each end
    for (const [F, z] of [[E, G.zE], [Wf, G.zW]]) for (const s of [1.5, L - 1.5]) {
      const u = uOf(s), al = G.along(F, u, 0), a = F(u, -66), b = F(u, 66), mb = mbAt(a, 90), y = z(u) + 0.32;
      quadFacing(mb, V([a[0] - al[0] * 1.2, a[1] - al[1] * 1.2], y), V([b[0] - al[0] * 1.2, b[1] - al[1] * 1.2], y), V([b[0] + al[0] * 1.2, b[1] + al[1] * 1.2], y), V([a[0] + al[0] * 1.2, a[1] + al[1] * 1.2], y), [0, 1, 0], C.joint, 0);
    }
    // the channel's green light under the middle of the main span, on both outer girders
    {
      const u = uOf((S[2] + S[3]) / 2);
      for (const [F, lat, bot] of [[Wf, -51.2, G.botW], G.dbl ? [E, 91.2, G.botE] : [E, 51.2, u2 => G.sE(u2) - G.Dw(sOf(u2))]]) { const q = F(u, lat); obox(mbAt(q, 90), q, G.along(F, u, lat), 0.9, 0.9, bot(u) + 1.4, bot(u) + 3.2, C.green, null, null, 0, 2); }
    }
    A.verts = mbs.reduce((t, m, k) => t + m.n - n0[k], 0);
  },

  // a bearing at q (on the cross line, Th the way along the bridge), its top at y: steel plates either side of a
  // dark rubber pad
  bearing(mb, q, Th, y, obox) {
    const C = this.C, p = [q[0], q[2]];
    obox(mb, p, Th, 3.2, 3.2, y - 3, y - 2.2, C.plate, null, null, 32);
    obox(mb, p, Th, 2.5, 2.5, y - 2.2, y - 0.8, C.bear, null, null, 48);
    obox(mb, p, Th, 3.0, 3.0, y - 0.8, y, C.plate, null, null, 16);
  },

  // a bent's shafts (shared by the model and its solids): each its ends lo and hi across the middle line, ht its
  // half thickness along the bridge, top its cap's top (the girders' bearings stand on it), bed the ground or
  // riverbed under it, wet whether it stands in the water, bear where its bearings are across the line; nav which
  // nose gets a red channel light, drain whether a downspout comes down it. The westbound girders' shaft is low and
  // long; the upper deck's girders each stand on a tall slender shaft of their own
  pierBox(G, A, k) {
    const u = G.uOf(G.bents[k]), dE = G.dE(u), shafts = [];
    // the westbound girders' bent: a column under each box girder, a cap beam across their heads
    const wb = [-50, -26, 26, 50].map(l => G.crossLat(G.WB, G.NW, l, u)).sort((a, b) => a - b), wTop = G.botW(u) - 3;
    shafts.push({ lo: wb[0] - 6, hi: wb[1] + 6, ht: 9, top: wTop, col: wTop - 4.5, bear: [] }, { lo: wb[2] - 6, hi: wb[3] + 6, ht: 9, top: wTop, col: wTop - 4.5, bear: [] });
    shafts.push({ beam: true, lo: wb[0] - 9, hi: wb[3] + 9, ht: 11, top: wTop, bear: [-47, -29, 29, 47].map(l => G.crossLat(G.WB, G.NW, l, u)), nav: -1 });
    if (G.dbl) {
      // the spine's (its inner end kept clear of the lower deck's edge, where that runs right beside it) and the
      // second girder's once it has begun
      shafts.push({ lo: dE + 73.5, hi: dE + 92, ht: 9, top: G.botE(u) - 3, bear: [dE + 76, dE + 86.5], capIn: 0.8, nav: 1, drain: true });
      if (G.inner !== null && k >= G.inner) shafts.push({ lo: dE - 58, hi: dE - 34, ht: 9, top: G.botE(u) - 3, bear: [dE - 54.5, dE - 37.5] });
    } else {
      const eTop = G.sE(u) - G.Dw(G.sOf(u)) - 3;
      shafts.push({ lo: dE - 59, hi: dE + 59, ht: 11, top: eTop, bear: [dE - 47, dE - 29, dE + 29, dE + 47], nav: 1 });
    }
    // the ground or riverbed under each
    const t = G.along(G.M, u, 0);
    for (const sh of shafts) {
      let bed = 0;
      const r0 = sh.lo - 5, r1 = sh.hi + 5;
      for (let l = r0; l <= r1 + 0.01; l += Math.min(6, (r1 - r0) / 3)) for (const al of [-sh.ht - 5, 0, sh.ht + 5]) { const q = G.M(u, l); bed = Math.min(bed, bedAt(q[0] + t[0] * al, q[1] + t[1] * al)); }
      sh.bed = bed; sh.wet = bed < RIVER.WL - 0.5;
    }
    return { u, shafts };
  },

  // the solid parts: the piers (footings and shafts), the upper deck's spine girder and the portals' legs
  solids(W, A) {
    const G = this.geom(A), S = G.S;
    const cap = (a, b, z0, h, r) => W.walls.push([a[0], a[1], b[0], b[1], z0, h, r, 'pier']);
    for (let k = 0; k < S.length; k++) {
      const B = this.pierBox(G, A, k), u = B.u;
      for (const sh of B.shafts) {
        const z0 = sh.wet ? sh.bed - 4 : sh.bed - 3, r = Math.min(sh.ht + 1, (sh.hi - sh.lo) / 2), cz = sh.top - 4.5;
        if (sh.beam) { cap(G.M(u, sh.lo + r), G.M(u, sh.hi - r + 0.01), cz, 4.5, r); continue; }
        cap(G.M(u, sh.lo + r), G.M(u, sh.hi - r + 0.01), z0, (sh.col ? sh.col : sh.top) - z0, r);
        if (sh.wet) { const rf = Math.min(sh.ht + 4.5, (sh.hi - sh.lo) / 2 + 4.5); cap(G.M(u, sh.lo - 4.5 + rf), G.M(u, sh.hi + 4.5 - rf + 0.01), z0, RIVER.WL + 1.2 - z0, rf); }
      }
    }
    if (!G.dbl) return;
    // the spine, up to just under the upper deck's road (so its traffic never meets it)
    for (let i = 0; i + 1 < G.n; i++) { const a = G.E(i, 81), b = G.E(i + 1, 81), z0 = Math.min(G.botE(i), G.botE(i + 1)); cap(a, b, z0, G.zE(i) - 4 - z0, 9); }
    // the portals' legs
    const pEnd = G.inner !== null ? S[G.inner] : G.L - 6, pm = Math.max(1, Math.round((pEnd - 6) / 38));
    for (let k = 0; k <= pm; k++) {
      const u = G.uOf(6 + (pEnd - 6) * k / pm), q = G.Wf(u, -77), u2 = G.inv(q[0], q[1])[0], y = G.sW(u);
      cap(q, [q[0] + 0.01, q[1]], y, G.sE(u2) - 0.6 - y, 3.5);
    }
  },
};
