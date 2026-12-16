// ---------- the Daniel Boone Bridge: I-64 / US 40 over the Missouri River, Chesterfield to Weldon Spring (BRIDGE.boone) ----------
// What the real one is (MoDOT, Wikipedia, Structurae, Burns & McDonnell, St. Louis Public Radio):
//   - Two bridges side by side. The first Daniel Boone Bridge (US 40, 1935-37) was a riveted continuous steel
//     through truss with a Warren web, 2614 ft long with deck-truss approaches. A second, parallel bridge opened in
//     1989; the old one then carried westbound traffic until it was taken down in 2016.
//   - Westbound (east side here, downstream): the 1989 bridge, a continuous steel through truss over the river
//     with girder approach spans. It carried eastbound traffic until 2015 and was turned over to westbound then; it
//     was rehabilitated and its truss repainted in 2025-26. Modelled as a three-span continuous Warren truss with
//     verticals, its chords parallel except for haunches over the two river piers, where it is deepest.
//   - Eastbound (west side here, upstream): the new bridge, built 2013-15 upstream of the old ones by Walsh and
//     Alberici to Burns & McDonnell's design (about $111 million), opened June 28, 2015: a steel plate girder deck
//     bridge about half a mile long with a 510 ft navigation span, the longest parallel-flange plate girder span on
//     the Missouri (the girders keep one depth all along it, no haunches over the piers). Five lines of girders
//     with cross frames under the deck, concrete hammerhead piers in the river, two-column bents on the approaches,
//     light poles along its outer barrier.
//   - The 510 ft span sits between the same river piers as the truss's main span (both bridges keep one
//     navigation channel), taken here as 400, 510 and 400 ft for the river spans of both bridges.
//   - Paint: grey steel (MoDOT's usual colour; the sources found give none), the new girders a bluer grey.
//     A green light marks the middle of the navigation span and red lights the channel piers.
// How it fits the game (see also 08bz_br_blanchette.js, whose kit this uses):
//   - The river is squeezed, so the river spans are fitted to the water (about 0.5 units to a foot along it,
//     against 10 units to a metre across it), keeping their 400 : 510 : 400 proportions; the truss has six,
//     eight and six panels, and stays at least 60 units over the deck for traffic.
//   - The truss's inner truss stands on the median, next to the girder bridge's deck (the real bridges have a
//     gap there). The deck, its lines, parapets and median barrier are the road system's.
BRIDGE.boone = (() => {
  const C = {
    truss: [170, 175, 176],  // the 1989 westbound truss: grey
    gird: [132, 146, 158],   // the 2015 eastbound girders: a bluer grey
    floor: [124, 128, 130],  // the truss's floor steel and the old approach girders
    con: [176, 172, 162], cap: [186, 182, 172], stain: [116, 112, 102],
    newCon: [192, 190, 184], // the 2015 bridge's concrete, still pale
    pole: [150, 156, 160], lamp: [255, 228, 170], red: [255, 46, 36], green: [70, 255, 120],
  };
  const CAP_TOP = 24.5;  // the truss's pier caps (the deck's underside is 8 under its top)
  const MAIN_D = 12;     // the 2015 girders' depth over the river spans (510 ft between the channel piers)
  const APP_D = 7;       // and over its approach spans
  const GIRDERS = [-42, -21, 0, 21, 42], OLD_GIRDERS = [-39, -13, 13, 39];
  const K = () => BRIDGE.blanchette.kit;
  // the truss's two trusses (westbound, the left side): the inner on the median, the outer past the deck's edge
  const lines = A => [-(A.off - A.cHalf - 5), -(A.off + A.cHalf + 9)];
  const PLAN = new WeakMap();
  const plan = (A, W) => {
    if (PLAN.has(A)) return PLAN.get(A);
    const { frame } = K(), F = frame(A, W), L = F.L, ww = F.w1 - F.w0;
    // the river spans: from well out in the water near one bank to near the other, 400, 510 and 400 ft
    const t0 = F.w0 + 0.115 * ww, t1 = F.w1 - 0.08 * ww, sp = [400, 510, 400].map(v => v / 1310 * (t1 - t0));
    const piers = [t0, t0 + sp[0], t0 + sp[0] + sp[1], t1], NP = [6, 8, 6], nodes = [];
    for (let k = 0; k < 3; k++) for (let j = 0; j < NP[k]; j++) nodes.push(piers[k] + sp[k] * j / NP[k]);
    nodes.push(t1);
    const N = nodes.length - 1, zb = nodes.map(s => F.at(s).z), jp = [NP[0], NP[0] + NP[1]];
    // the truss's top chord: parallel, rising in straight haunches over two panels either side of each river pier
    const tops = nodes.map((s, j) => j === 0 || j === N ? null : zb[j] + 72 + 25 * Math.max(0, ...jp.map(p => 1 - Math.abs(j - p) / 2.5)));
    const [oI, oO] = lines(A);
    const TR = { nodes, zb, tops, links: nodes.map(() => true), posts: new Set([0, N - 1]), heavy: new Set(jp), bear: [0, jp[0], jp[1], N], nav: NP[0] + NP[1] / 2, oI, oO, edge: -(A.off + A.cHalf + 4), sd: -1, col: C.truss, floor: C.floor, capTop: CAP_TOP, lightEvery: 4 };
    // the approach bents, every ~60 out from the river spans' ends to past the bridge's ends, while the deck is high
    // enough over the ground for one and no road is under it
    const bents = [];
    for (const [from, dir] of [[t0, -1], [t1, 1]]) for (let k = 1; k < 6; k++) {
      const s = from + dir * 60 * k; if (s < -135 || s > L + 135) break;
      const q = F.at(s); if (q.z < 16) break;
      if ([q.o[0], 0, q.o[1]].some(o => F.onRoad(q.x + q.nx * o, q.y + q.ny * o))) continue;
      bents.push(s);
    }
    const sup = [...bents, ...piers].sort((a, b) => a - b);
    // the light poles along the new bridge's outer barrier
    const poles = []; for (let s = 20; s < L - 10; s += 96) poles.push(s);
    const Q = { F, L, t0, t1, piers, nodes, N, zb, TR, bents, sup, poles };
    PLAN.set(A, Q);
    return Q;
  };
  // how far across each bridge's piers reach (sd -1 the truss, +1 the girder bridge)
  const pierEnds = (A, sd) => { if (sd < 0) { const [oI, oO] = lines(A); return [oO - 3.5, oI + 6]; } return [6, A.off + A.cHalf - 3]; };
  // a block whose ends slope: across from oA0 to oB0 at its foot y0 and oA1 to oB1 at its top y1, ha either way along
  const taper = (mb, F, s, oA0, oB0, oA1, oB1, y0, y1, ha, col) => {
    const { pt, tan } = F, tg = tan(s), c = [], add = (p, k) => [p[0] + tg[0] * k, p[1], p[2] + tg[2] * k];
    for (const [a, b, y] of [[oA0, oB0, y0], [oA1, oB1, y1]]) { const pa = pt(s, a, y), pb = pt(s, b, y); c.push([add(pa, -ha), add(pb, -ha), add(pb, ha), add(pa, ha)]); }
    const m = pt(s, (oA0 + oB0 + oA1 + oB1) / 4, (y0 + y1) / 2), [lo, hi] = c;
    for (let i = 0; i < 4; i++) { const i2 = (i + 1) % 4, w = [(lo[i][0] + lo[i2][0] + hi[i][0] + hi[i2][0]) / 4 - m[0], (lo[i][1] + lo[i2][1] + hi[i][1] + hi[i2][1]) / 4 - m[1], (lo[i][2] + lo[i2][2] + hi[i][2] + hi[i2][2]) / 4 - m[2]]; quadFacing(mb, lo[i], lo[i2], hi[i2], hi[i], w, col, 0); }
    quadFacing(mb, hi[0], hi[1], hi[2], hi[3], [0, 1, 0], col, 0); quadFacing(mb, lo[0], lo[1], lo[2], lo[3], [0, -1, 0], shadeRGB(col, 0.9), 0);
  };

  function build(mbs, cid, top, A) {
    const { truss, wallPier, footAt, bent, spanGirders, obox, bar, UP, mul } = K();
    const Q = plan(A, world), F = Q.F, M = p => mbs[cid(p[0], p[2])], WL = RIVER.WL;
    // ----- westbound: the 1989 continuous through truss on concrete wall piers -----
    truss(mbs, cid, F, Q.TR);
    {
      const [oA, oB] = pierEnds(A, -1);
      Q.piers.forEach((s, k) => {
        const foot = footAt(F, s, oA, oB), wet = foot < WL - 2, y0 = wet ? WL + 3 : foot;
        if (wet) wallPier(mbs, cid, F, s, oA - 1.5, oB + 1.5, 9.5, foot, WL + 3, 0, C.con, C.cap);
        wallPier(mbs, cid, F, s, oA, oB, 7, y0, wet ? WL + 8 : 2, 0, C.stain, null);
        wallPier(mbs, cid, F, s, oA, oB, 7, wet ? WL + 8 : 2, CAP_TOP - 6, 0.8, C.con, null);
        const a = F.pt(s, oA - 0.5, CAP_TOP - 3), b = F.pt(s, oB + 0.5, CAP_TOP - 3);
        bar(M(a), a, b, UP, 3, 8.2, C.cap, 0, true);
        if (k === 1 || k === 2) { const p = F.pt(s, oA - 1.2, CAP_TOP - 3); obox(M(p), p, [1, 0, 0], [0, 1, 0], [0, 0, 1], C.red, 16); }
      });
    }
    // ----- eastbound: the 2015 plate girder bridge -----
    // the river spans: one depth of girder all along, continuous over the channel piers, on hammerhead piers
    spanGirders(mbs, cid, F, Q.t0 + 1, Q.t1 - 1, 1, GIRDERS, MAIN_D, C.gird, 22);
    {
      const [oA, oB] = pierEnds(A, 1), oc = A.off;
      Q.piers.forEach((s, k) => {
        const zd = F.at(s).z, capT = zd - 8 - MAIN_D - 1.6, foot = footAt(F, s, oA, oB), wet = foot < WL - 2, y0 = wet ? WL + 3 : foot;
        // a footing in the river, a shaft with rounded noses, and a hammerhead cap that widens out under the girders
        if (wet) wallPier(mbs, cid, F, s, oc - 47, oc + 47, 9.5, foot, WL + 3, 0, C.newCon, C.newCon);
        wallPier(mbs, cid, F, s, oc - 44, oc + 44, 7, y0, wet ? WL + 7 : 2, 0, shadeRGB(C.stain, 1.1), null);
        wallPier(mbs, cid, F, s, oc - 44, oc + 44, 7, wet ? WL + 7 : 2, capT - 9, 0.6, C.newCon, null);
        taper(M(F.pt(s, oc, 0)), F, s, oc - 44, oc + 44, oA, oB, capT - 9, capT - 4, 7.6, C.newCon);
        taper(M(F.pt(s, oc, 0)), F, s, oA, oB, oA, oB, capT - 4, capT, 7.6, C.newCon);
        // bearings under each girder; at the river spans' ends the approach girders sit on pedestals behind them
        for (const g of GIRDERS) {
          const tg = F.tan(s), h = F.nrm(s), main = s === Q.t0 ? 1 : s === Q.t1 ? -1 : 0;
          const p = F.pt(s + main * 2.8, oc + g, capT + 0.8); obox(M(p), p, mul(tg, 2.4), [0, 0.8, 0], mul(h, 2.6), [84, 88, 92], 0);
          if (main) {
            const zt = zd - 8 - APP_D, q = F.pt(s - main * 3.4, oc + g, (capT + zt) / 2);
            obox(M(q), q, mul(tg, 2.4), [0, (zt - capT) / 2, 0], mul(h, 2.8), C.newCon, 0);
          }
        }
        if (k === 1 || k === 2) { const p = F.pt(s, oB + 1.2, capT - 2); obox(M(p), p, [1, 0, 0], [0, 1, 0], [0, 0, 1], C.red, 16); }
      });
      // the green light under the outer girder at the middle of the navigation span
      const s = (Q.piers[1] + Q.piers[2]) / 2, p = F.pt(s, oc + GIRDERS[4], F.at(s).z - 8 - MAIN_D - 1.2);
      obox(M(p), p, [1.1, 0, 0], [0, 1.1, 0], [0, 0, 1.1], C.green, 16);
    }
    // ----- the approach spans: the truss's old girders on three-column bents, the new bridge's shallower girders
    // on two-column bents -----
    for (const s of Q.bents) {
      const q = F.at(s);
      bent(mbs, cid, F, s, q.o[0], A.cHalf + 4, q.z - 14.4, [-34, 0, 34], 4.2, C.con, C.cap);
      bent(mbs, cid, F, s, q.o[1], A.cHalf + 2, q.z - 8 - APP_D - 0.6, [-26, 26], 5, C.newCon, C.newCon);
    }
    for (let i = 0; i + 1 < Q.sup.length; i++) {
      const s0 = Q.sup[i], s1 = Q.sup[i + 1];
      if (s0 >= Q.t0 && s1 <= Q.t1) continue; // (the river spans)
      spanGirders(mbs, cid, F, s0, s1, -1, OLD_GIRDERS, 6.2, C.floor, 30);
      // (the new girders stop short of the river spans' ends, where the deeper girders take over)
      spanGirders(mbs, cid, F, s0 === Q.t1 ? s0 + 1 : s0, s1 === Q.t0 ? s1 - 1 : s1, 1, GIRDERS, APP_D, C.gird, 26);
    }
    // the stiffener plates down the outer faces of the two edge girders, every 9 or so (heavier over the supports)
    for (let i = 0; i + 1 < Q.sup.length; i++) {
      const s0 = Q.sup[i], s1 = Q.sup[i + 1], d = s0 >= Q.t0 && s1 <= Q.t1 ? MAIN_D : APP_D, n = Math.max(2, Math.round((s1 - s0) / 9));
      for (let k = 0; k <= n; k++) {
        const s = lerp(s0, s1, k / n), q = F.at(s), h = F.nrm(s), tg = F.tan(s), end = k === 0 || k === n;
        for (const g of [GIRDERS[0], GIRDERS[4]]) {
          const f = Math.sign(g), p = F.pt(s + (k === 0 ? 1.5 : k === n ? -1.5 : 0), q.o[1] + g + f * 0.75, q.z - 8 - d / 2);
          obox(M(p), p, mul(tg, end ? 0.6 : 0.25), [0, d / 2 - 0.9, 0], mul(h, 0.45), shadeRGB(C.gird, 0.84), 0);
        }
      }
    }
    // ----- the new bridge's light poles: on its outer barrier, an arm reaching over the lanes -----
    for (const s of Q.poles) {
      const q = F.at(s), o = q.o[1] + A.cHalf + 1, zd = q.z, h = F.nrm(s), tg = F.tan(s);
      const b = F.pt(s, o, zd + 9), t = F.pt(s, o, zd + 67), e = F.pt(s, o - 15, zd + 66.5);
      bar(M(b), b, t, h, 0.8, 0.8, C.pole, 0, true);
      bar(M(t), F.pt(s, o, zd + 66.5), e, UP, 0.45, 0.45, C.pole, 0, true);
      const lp = F.pt(s, o - 16, zd + 65.6); obox(M(lp), lp, mul(h, 2.4), [0, 0.7, 0], mul(tg, 1.1), [80, 84, 88], 0);
      const g = F.pt(s, o - 16, zd + 64.8); obox(M(g), g, mul(h, 2), [0, 0.12, 0], mul(tg, 0.85), C.lamp, 2);
    }
    // every chunk the bridge reaches is as tall as the truss, for culling
    const hi = Math.max(...Q.TR.tops.filter(v => v !== null)) + 10;
    for (let s = -140; s <= Q.L + 140; s += 40) for (const o of [-A.half, 0, A.half]) { const p = F.pt(s, o, 0), k = cid(p[0], p[2]); top[k] = Math.max(top[k], hi); }
  }

  function solids(W, A) {
    const { trussSolids, footAt, bentSolids, hgtOver } = K();
    const Q = plan(A, W), F = Q.F;
    trussSolids(W, F, Q.TR);
    // the piers, from the riverbed to their caps
    for (const sd of [-1, 1]) {
      const [oA, oB] = pierEnds(A, sd);
      for (const s of Q.piers) {
        const foot = footAt(F, s, oA, oB), capT = sd < 0 ? CAP_TOP : F.at(s).z - 8 - MAIN_D - 1.6;
        const a = F.pt(s, oA + 7, 0), b = F.pt(s, oB - 7, 0);
        W.walls.push([a[0], a[2], b[0], b[2], foot, capT - foot, 8, 'pier']);
      }
    }
    for (const s of Q.bents) {
      const q = F.at(s);
      bentSolids(W, F, s, q.o[0], q.z - 14.4, [-34, 0, 34], 4.2);
      bentSolids(W, F, s, q.o[1], q.z - 8 - APP_D - 0.6, [-26, 26], 5);
    }
    // the light poles (on the barrier, out of the lanes) and their light
    for (const s of Q.poles) {
      const q = F.at(s), p = F.pt(s, q.o[1] + A.cHalf + 1, 0), g = F.pt(s, q.o[1] + A.cHalf - 15, 0);
      W.walls.push([p[0], p[2], p[0] + 0.01, p[2], q.z, 67, 1.2, 'pier']);
      W.spills.push({ x: g[0], y: g[2], r: 56, c: [1.0, 0.95, 0.86], a: 0.45 }); // (its light on the lanes at night)
    }
    // the height map planes crash into: under the truss (only tiles whose middle is outside the lanes, so the
    // chase camera driving over it is not pulled in) and over the piers
    const [oI, oO] = lines(A).map(Math.abs), tops = Q.TR.tops;
    hgtOver(W, A, (s, o) => {
      if (s < Q.t0 - 6 || s > Q.t1 + 6) return 0;
      let h = 0;
      if ((o <= -oO && o >= -oO - 30) || (o >= -oI - 2 && o <= -4)) for (let j = 0; j <= Q.N; j++) if (Math.abs(Q.nodes[j] - s) < 40 && tops[j]) h = Math.max(h, tops[j] + 4);
      if (Q.piers.some(p => Math.abs(p - s) < 14) && Math.abs(o) <= A.half) h = Math.max(h, o < 0 ? CAP_TOP : 18);
      return h;
    });
  }
  return { build, solids, plan };
})();
