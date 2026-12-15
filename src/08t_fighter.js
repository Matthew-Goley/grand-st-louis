// ---------- the fighter jet: a Boeing (McDonnell Douglas) F/A-18C Hornet ----------
// What this file gives the rest of the game (the names stay as they are; other files rely on them):
//   buildFighterMesh(gear)  the aircraft, uploaded. Nose along +x, y up, z to the right (starboard), about 143 long
//                           and 103 across the wingtip missiles (2.55 units to a foot, the airliner's scale). With
//                           gear true the wheels rest on y = 0 and the gear doors hang open; with gear false the
//                           wheels are folded away and the doors are shut (the model does not move: same origin).
//                           Material 4 (the paint colour, uPaint) is the darker upper grey, so a variant can be
//                           repainted; set uPaint to STL_F18.paint (0..1 floats; STL_F18.paintHex '#5e6670', FS
//                           36320) for the real Navy scheme. The lighter lower grey (FS 36375) is a plain colour.
//   buildFighterFlame()     both afterburner plumes, glowing (material 16, fading to black, meant to be drawn adding
//                           light), in the plane's own coordinates: each starts just inside its nozzle and runs back
//                           4.6 m along -x, so scaling x about FIGHTER_NOZZLES[0][0] makes them longer or shorter.
//   FIGHTER_NOZZLES         [[x, y, z], [x, y, z]]: the middle of each nozzle's exit (left, right).
//   buildFighterStores()    { bomb, pod, rocket, aim9, nuke }: each store as its own mesh, uploaded. A store's origin is
//                           where it hangs from its pylon (the top of its body, at its lugs) and it hangs down -y,
//                           nose along +x; draw it at a FIGHTER_STATIONS point with the plane's matrix. The rocket
//                           is one 2.75 inch rocket with a lit motor at its back (origin at its middle).
//   FIGHTER_STATIONS        [{ type: 'bomb' | 'pod' | 'aim9' | 'nuke', x, y, z }]: where the stores hang, in the plane's
//                           own coordinates, matching the pylons and wingtip rails modelled on it: the two wingtip
//                           Sidewinders, rocket pods on the outer wing pylons, bombs on the inner ones and the secret
//                           B61 (the nuke) on the centreline.
//   buildCockpitMesh()      the cockpit as the pilot sees it from the seat, in the plane's own coordinates: canopy
//                           frame and bow, glare shield, the HUD and its glass, the instrument panel (two DDIs, the
//                           colour map display in the middle and the up-front control panel), side consoles,
//                           throttles and stick, the seat's headbox, and the outside of the airframe that can be
//                           seen from the seat (nose, LEXes, wings, tails). Draw it alone (not with the outside
//                           model) on top of the world, with the camera at FIGHTER_EYE.
//   FIGHTER_EYE             [x, y, z] the pilot's eye point.
//   FIGHTER_GUN             [x, y, z] the muzzle of the M61 cannon, on top of the nose.
//   STL_F18.hud             the HUD's combiner glass (metres): seen from FIGHTER_EYE its edges are 215 mrad either
//                           side of the boresight, 130 up and 215 down (HUD_K and HUD_FIELD in 09b_fighter_hud.js).
// STL_F18 holds everything else (the shape tables and the modelling helpers) and a showroom for the photo tool
// (tests/fighter_photo.py). Inside it the aircraft is modelled in metres, measured back from the nose (s) and
// up from the ground; finish() scales it to game units at the end.
const STL_F18 = (() => {
  const K = 2.55 / 0.3048;   // game units to a metre
  const XC = 8.55;           // how far back from the nose the model's origin is, in metres
  const D2R = Math.PI / 180;
  const P = (s, y, z) => [XC - s, y, z];   // a point s metres back from the nose, y up, z to the right
  // the colours: FS 36320 dark ghost grey on top, FS 36375 light ghost grey underneath (their paint and stripe
  // materials), and the rest
  const C = {
    top: [94, 102, 112], low: [134, 141, 150], line: [70, 75, 82], seam: [104, 111, 120], dark: [30, 32, 36],
    frame: [62, 66, 72], glass: [40, 42, 40], metal: [120, 124, 128], steel: [150, 154, 160], tyre: [26, 26, 28],
    duct: [52, 55, 60], white: [222, 224, 226], radome: [128, 134, 141], hot: [196, 92, 36], soot: [44, 40, 38],
  };
  let flat = false; // (true while building the photo tool's showroom: paint and stripe drawn in their real colours)

  // ---------- small maths ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  // a smooth curve through table points that never overshoots them (monotone cubic, like PCHIP)
  const pchip = (X, Y) => {
    const n = X.length;
    if (n === 1) return () => Y[0];
    const h = [], d = [], m = new Array(n);
    for (let k = 0; k < n - 1; k++) { h[k] = X[k + 1] - X[k]; d[k] = (Y[k + 1] - Y[k]) / h[k]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let k = 1; k < n - 1; k++) {
      if (d[k - 1] * d[k] <= 0) m[k] = 0;
      else { const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]); }
    }
    return x => {
      if (x <= X[0]) return Y[0];
      if (x >= X[n - 1]) return Y[n - 1];
      let k = 0;
      while (k < n - 2 && X[k + 1] < x) k++;
      const t = (x - X[k]) / h[k], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * Y[k] + (t3 - 2 * t2 + t) * h[k] * m[k] + (-2 * t3 + 3 * t2) * Y[k + 1] + (t3 - t2) * h[k] * m[k + 1];
    };
  };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // a superellipse quarter: t = 0 at the top, pi/2 at the side
  const seq = (cz, cy, rz, ry, p, t) => [cz + rz * Math.pow(Math.abs(Math.sin(t)), 2 / p), cy + ry * Math.pow(Math.abs(Math.cos(t)), 2 / p)];

  // ---------- the wing (all in metres) ----------
  // trapezoidal, 26.7 degrees of leading-edge sweep, a nearly straight trailing edge, 3 degrees of anhedral,
  // NACA 65A005 at the root thinning to 3.5 per cent at the tip. Its exposed root is where the LEX meets it.
  const W = { root: 1.5, tip: 5.715, sLE: 8.6, sweep: Math.tan(26.7 * D2R), c0: 4.82, ct: 1.69, y0: 2.21, dih: Math.tan(-3 * D2R), fold: 4.0 };
  // (outboard of the fold the leading edge steps forward 7 cm: the Hornet's leading-edge snag, the "dogtooth")
  const SNAG = 0.07;
  const wLE = z => W.sLE + (z - W.root) * W.sweep - (z > W.fold ? SNAG : 0);
  const wChord = z => W.c0 - (W.c0 - W.ct) * (z / W.tip) + (z > W.fold ? SNAG : 0);
  const wY = z => W.y0 + (z - W.root) * W.dih;
  const wT = z => lerp(0.05, 0.035, clamp((z - W.root) / (W.tip - W.root), 0, 1));
  // half thickness of a symmetric airfoil at chord fraction f (the 4-digit formula, closed trailing edge)
  const foil = f => { f = clamp(f, 0, 1); return 5 * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f * f * f - 0.1036 * f * f * f * f); };
  const wingAt = (s, z, up) => { const c = wChord(z), f = (s - wLE(z)) / c; return wY(z) + (up ? 1 : -1) * foil(f) * wT(z) * c; };
  // chord fractions round the wing section: upper surface from the trailing edge to the leading edge, the lower back
  // again. The pairs a hair apart mark the hinge lines of the trailing-edge flaps and the leading-edge flaps.
  const WF = [1, 0.97, 0.9, 0.82, 0.752, 0.744, 0.736, 0.64, 0.52, 0.4, 0.3, 0.22, 0.168, 0.16, 0.152, 0.11, 0.07, 0.04, 0.018, 0.006, 0];
  const WROOT_S = WF.map(f => W.sLE + f * wChord(W.root));
  const sTEroot = W.sLE + wChord(W.root);

  // ---------- the fuselage cross-sections ----------
  // Each section is 22 control points on the right half, from the top of the middle line round to the keel:
  //  0..5 the top arc (the canopy where there is one), 5 the sill; 6 a ledge; 7 the LEX's root on top (H);
  //  8 the LEX top, 9 and 10 its edge (top and bottom: apart only where the wing root runs through the LEX);
  //  11 its underside, 12 U (where the intake's outer wall meets the LEX underside); 13..19 forward of the intakes
  //  the LEX underside and the fuselage side, behind them the intake and then the engine bay; 20, 21 the belly.
  const NCP = 22;
  // (in front of the LEX its points lie spread along the fuselage side; lam blends them out into the LEX)
  const fwdKey = o => {
    const { yT, W: Wd, yW, yB } = o;
    if (Wd <= 0) return Array.from({ length: NCP }, () => [0, yT]);
    const yD = o.yD === undefined ? yT : o.yD, pT = o.pT || 2.2, pB = o.pB || 2.2, pc = o.pc || pT;
    const up = t => seq(0, yW, Wd, yD - yW, pT, t);
    const lo = t => { const q = seq(0, yW, Wd, yW - yB, pB, t); return [q[0], 2 * yW - q[1]]; };
    const zs = Math.min(o.zs === undefined ? Wd : o.zs, Wd);
    const tS = Math.asin(Math.min(1, Math.pow(zs / Wd, pT / 2)));
    const S = up(tS);
    const pts = [0, 0.35, 0.7, 1.05, 1.42, Math.PI / 2].map(t => seq(0, S[1], zs, yT - S[1], pc, t));
    pts[5] = S;
    // the side path from the sill to the keel, measured along its length
    const path = [];
    for (let k = 0; k <= 30; k++) path.push(up(lerp(tS, Math.PI / 2, k / 30)));
    for (let k = 1; k <= 60; k++) path.push(lo(lerp(Math.PI / 2, 0, k / 60)));
    const L = [0];
    for (let k = 1; k < path.length; k++) L.push(L[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
    const tot = L[L.length - 1];
    const at = u => { const d = u * tot; let k = 1; while (k < L.length - 1 && L[k] < d) k++; const t = (d - L[k - 1]) / (L[k] - L[k - 1] || 1); return [lerp(path[k - 1][0], path[k][0], t), lerp(path[k - 1][1], path[k][1], t)]; };
    const uAtY = y => { let k = 1; while (k < path.length - 1 && path[k][1] > y) k++; const t = (path[k - 1][1] - y) / (path[k - 1][1] - path[k][1] || 1); return clamp((L[k - 1] + t * (L[k] - L[k - 1])) / tot, 0.01, 0.99); };
    const lam = o.lam || 0;
    const uH = lam > 0 ? uAtY(o.yH) : 0.1, uR = lam > 0 ? Math.max(uAtY(o.yR), uH + 0.02) : 0.46;
    pts[6] = at(uH * 0.5); pts[7] = at(uH);
    const body = k => at(lerp(uH, uR, (k - 7) / 7));
    if (lam > 0) {
      const H = pts[7], R = at(uR), Et = [o.zE, o.yE + (o.tE || 0) / 2], Eb = [o.zE, o.yE - (o.tE || 0) / 2], U = [o.zU, o.yU];
      const lex = { 8: [lerp(H[0], Et[0], 0.5), lerp(H[1], Et[1], 0.5) + (o.bulge || 0.03)], 9: Et, 10: Eb, 11: [lerp(Eb[0], U[0], 0.5), lerp(Eb[1], U[1], 0.5) - 0.005], 12: U, 13: [lerp(U[0], R[0], 0.5), lerp(U[1], R[1], 0.5) - 0.01] };
      for (let k = 8; k <= 13; k++) pts[k] = mix(body(k), lex[k], lam);
    } else for (let k = 8; k <= 13; k++) pts[k] = body(k);
    pts[14] = at(uR);
    for (let k = 15; k <= 20; k++) pts[k] = at(lerp(uR, 1, (k - 14) / 7));
    pts[21] = [0, yB];
    return pts;
  };
  // behind the intake lips: the intakes and engine bays below, the LEX and wing root in the middle
  const aftKey = o => {
    const pts = [0, 0.35, 0.7, 1.05, 1.42, Math.PI / 2].map(t => seq(0, o.ys, o.zs, o.yT - o.ys, o.pT, t));
    const S = pts[5], H = [o.zH, o.yH], U = [o.zI, o.yU];
    pts[6] = [lerp(S[0], H[0], 0.5) + 0.015, lerp(S[1], H[1], 0.5)];
    pts[7] = H;
    const Et = [o.zE, o.yE + (o.tE || 0) / 2], Eb = [o.zE, o.yE - (o.tE || 0) / 2];
    const lex = { 8: [lerp(H[0], Et[0], 0.5), lerp(H[1], Et[1], 0.5) + (o.bulge || 0.02)], 9: Et, 10: Eb, 11: [lerp(Eb[0], U[0], 0.5), lerp(Eb[1], U[1], 0.5) - 0.005] };
    const lam = o.lam === undefined ? 1 : o.lam;
    for (let k = 8; k <= 11; k++) {
      const f = (k - 7) / 5, b = [lerp(H[0], U[0], f) + Math.sin(f * Math.PI) * 0.03, lerp(H[1], U[1], f)];
      pts[k] = mix(b, lex[k], lam);
    }
    // (the intake's outer wall: a rounded top corner under the LEX, bulging a little, and a big round corner at
    // the bottom, so the mouth is the Hornet's D: flat against the splitter, round outside)
    pts[12] = U;
    const h = o.yU - o.yBot, bu = o.bul || 0, rc = o.rc, zI = o.zI + 0.04;
    pts[13] = [zI + bu * 0.3, o.yU - Math.min(0.1, h * 0.12)];
    pts[14] = [zI + bu, o.yU - h * 0.42];
    pts[15] = [zI + bu * 0.4, o.yBot + rc * 0.95];
    pts[16] = [zI - rc * 0.29, o.yBot + rc * 0.29];
    pts[17] = [zI - rc, o.yBot];
    pts[18] = [o.zC, o.yBot + 0.01];
    pts[19] = [o.zJ, o.yJ];
    pts[20] = [o.zJ * 0.5, o.yK];
    pts[21] = [0, o.yK];
    return pts;
  };
  // the tail: the two engines' round nacelles side by side, with a valley between them top and bottom
  const NOZ = { z: 0.56, y: 2.02 };
  const CA = [114, 100, 86, 72, 58, 45, 32, 18, 5, 3, 1.5, 0, -14, -30, -46, -62, -78, -93, -104, -116];
  const tailKey = o => {
    const pts = [[0, o.y0]];
    for (const a of CA) pts.push([NOZ.z + Math.cos(a * D2R) * o.r, NOZ.y + Math.sin(a * D2R) * o.r]);
    pts.push([0, o.y21]);
    return pts;
  };
  const S_L = 6.3, S_END = 15.95, S_SNAP = 14.9;
  const FWD = [
    [0, fwdKey({ yT: 2.27, W: 0, yW: 2.27, yB: 2.27 })],
    [0.12, fwdKey({ yT: 2.335, W: 0.068, yW: 2.272, yB: 2.212, pT: 2, pB: 2 })],
    [0.45, fwdKey({ yT: 2.432, W: 0.182, yW: 2.28, yB: 2.11, pT: 2, pB: 2 })],
    [1.0, fwdKey({ yT: 2.55, W: 0.312, yW: 2.29, yB: 1.97, pT: 2, pB: 2.05 })],
    [1.6, fwdKey({ yT: 2.635, W: 0.42, yW: 2.30, yB: 1.86, pT: 2.05, pB: 2.15 })],
    [2.2, fwdKey({ yT: 2.70, W: 0.51, yW: 2.31, yB: 1.76, pT: 2.15, pB: 2.3 })],
    [2.9, fwdKey({ yT: 2.765, W: 0.585, yW: 2.32, yB: 1.665, pT: 2.25, pB: 2.45 })],
    [3.5, fwdKey({ yT: 2.815, W: 0.625, yW: 2.335, yB: 1.595, pT: 2.35, pB: 2.55 })],
    [3.9, fwdKey({ yT: 2.885, yD: 2.875, zs: 0.56, pc: 2.0, W: 0.642, yW: 2.345, yB: 1.55, pT: 2.4, pB: 2.6, lam: 1, zE: 0.70, yE: 2.51, yH: 2.59, yR: 2.46, zU: 0.685, yU: 2.495 })],
    [4.3, fwdKey({ yT: 3.06, yD: 2.88, zs: 0.556, pc: 2.05, W: 0.65, yW: 2.36, yB: 1.515, pT: 2.5, pB: 2.65, lam: 1, zE: 0.84, yE: 2.48, yH: 2.63, yR: 2.42, zU: 0.79, yU: 2.455 })],
    [4.66, fwdKey({ yT: 3.225, yD: 2.88, zs: 0.55, pc: 2.15, W: 0.656, yW: 2.365, yB: 1.49, pT: 2.5, pB: 2.65, lam: 1, zE: 0.93, yE: 2.455, yH: 2.645, yR: 2.41, zU: 0.88, yU: 2.43 })],
    [5.2, fwdKey({ yT: 3.375, yD: 2.88, zs: 0.54, pc: 2.25, W: 0.66, yW: 2.37, yB: 1.46, pT: 2.5, pB: 2.7, lam: 1, zE: 1.06, yE: 2.42, yH: 2.65, yR: 2.40, zU: 1.0, yU: 2.395 })],
    [5.8, fwdKey({ yT: 3.37, yD: 2.86, zs: 0.52, pc: 2.25, W: 0.66, yW: 2.38, yB: 1.43, pT: 2.5, pB: 2.7, lam: 1, zE: 1.21, yE: 2.38, yH: 2.65, yR: 2.39, zU: 1.15, yU: 2.355 })],
    [S_L, fwdKey({ yT: 3.31, yD: 2.84, zs: 0.50, pc: 2.25, W: 0.65, yW: 2.38, yB: 1.40, pT: 2.5, pB: 2.7, lam: 1, zE: 1.33, yE: 2.35, yH: 2.64, yR: 2.38, zU: 1.27, yU: 2.335 })],
  ];
  // the aft key at the intake lips: the forward section's top, LEX and belly, with the intake between
  const lipKey = (() => {
    const f = FWD[FWD.length - 1][1].map(p => p.slice()), U = f[12], zC = 0.70, yBot = 1.40, zI = U[0];
    const a = aftKey({ yT: 3, ys: 2, zs: 0.5, pT: 2, zH: 0, yH: 0, zE: 0, yE: 0, zI: zI - 0.04, yU: U[1], bul: 0.02, yBot, zC, rc: 0.3, zJ: f[19][0], yJ: f[19][1], yK: f[21][1] });
    for (let k = 0; k <= 12; k++) a[k] = f[k];
    a[19] = f[19]; a[20] = f[20]; a[21] = f[21];
    return a;
  })();
  const AFT = [
    [S_L, lipKey],
    [7.4, aftKey({ yT: 3.02, zs: 0.42, ys: 2.80, pT: 2.2, zH: 0.62, yH: 2.62, zE: 1.43, yE: 2.27, zI: 1.24, yU: 2.285, bul: 0.02, yBot: 1.40, zC: 0.66, rc: 0.3, zJ: 0.42, yJ: 1.44, yK: 1.43 })],
    [8.6, aftKey({ yT: 2.92, zs: 0.45, ys: 2.74, pT: 2.3, zH: 0.70, yH: 2.53, zE: W.root, yE: W.y0, zI: 1.20, yU: 2.215, bul: 0.02, yBot: 1.39, zC: 0.60, rc: 0.3, zJ: 0.36, yJ: 1.43, yK: 1.42 })],
    [10.0, aftKey({ yT: 2.80, zs: 0.56, ys: 2.62, pT: 2.6, zH: 0.86, yH: 2.44, zE: W.root, yE: W.y0, zI: 1.14, yU: 2.08, bul: 0.02, yBot: 1.40, zC: 0.55, rc: 0.3, zJ: 0.32, yJ: 1.43, yK: 1.42 })],
    [11.4, aftKey({ yT: 2.665, zs: 0.86, ys: 2.52, pT: 3.2, zH: 1.0, yH: 2.39, zE: W.root, yE: W.y0, zI: 1.09, yU: 2.10, bul: 0.015, yBot: 1.44, zC: 0.50, rc: 0.3, zJ: 0.30, yJ: 1.46, yK: 1.45 })],
    [12.6, aftKey({ yT: 2.56, zs: 0.95, ys: 2.46, pT: 3.6, zH: 1.06, yH: 2.35, zE: W.root, yE: W.y0, zI: 1.07, yU: 2.12, bul: 0.01, yBot: 1.52, zC: 0.48, rc: 0.3, zJ: 0.30, yJ: 1.52, yK: 1.51 })],
    // (behind the wing a thin ridge runs back along the engine bay's side to the stabilator's pivot)
    [13.6, aftKey({ yT: 2.50, zs: 0.97, ys: 2.42, pT: 3.6, zH: 1.03, yH: 2.26, zE: 1.13, yE: 2.07, zI: 1.0, yU: 1.99, bul: 0.01, yBot: 1.565, zC: 0.45, rc: 0.36, zJ: 0.28, yJ: 1.57, yK: 1.57 })],
    [14.6, tailKey({ r: 0.48, y0: 2.45, y21: 1.56 })],
    [15.3, tailKey({ r: 0.465, y0: 2.38, y21: 1.60 })],
    [S_END, tailKey({ r: 0.45, y0: 2.28, y21: 1.66 })],
  ];
  // control points between the keys, smoothly
  const keyInterp = keys => {
    const X = keys.map(k => k[0]), fz = [], fy = [];
    for (let i = 0; i < NCP; i++) { fz.push(pchip(X, keys.map(k => k[1][i][0]))); fy.push(pchip(X, keys.map(k => k[1][i][1]))); }
    return s => { const out = []; for (let i = 0; i < NCP; i++) out.push([fz[i](s), fy[i](s)]); return out; };
  };
  const fwdCP = keyInterp(FWD), aftCP = keyInterp(AFT);
  // the LEX edge's top and bottom from the lips to the wing root follow these tables (so the LEX planform is a smooth
  // curve), then the wing root takes over
  const LEXZ = pchip([S_L, 7.4, W.sLE], [1.33, 1.43, W.root]);
  const LEXY = pchip([S_L, 7.4, W.sLE], [2.35, 2.27, W.y0]);
  const ctrlAt = (s, aft) => {
    const c = aft ? aftCP(s) : fwdCP(s);
    if (aft && s < W.sLE) { c[9] = [LEXZ(s), LEXY(s)]; c[10] = c[9].slice(); }
    if (aft && s >= W.sLE - 1e-6 && s <= sTEroot + 1e-6) {
      // through the wing root the LEX's edge is the wing's own section, and its top and underside lie along the
      // wing's surfaces continued inboard, so the two meet without a crease
      const z8 = c[8][0], z11 = c[11][0];
      c[9] = [W.root, wingAt(s, W.root, true)]; c[10] = [W.root, wingAt(s, W.root, false)];
      c[8] = [z8, Math.max(wingAt(s, z8, true), lerp(c[7][1], c[9][1], 0.5))];
      c[11] = [z11, Math.min(wingAt(s, z11, false), lerp(c[10][1], c[12][1], 0.5))];
    }
    return c;
  };
  // subdividing the control points: how many pieces each span is cut into, and which points are creases
  // (a crease is only as sharp as the real thing is at that station: the canopy's sill only along the canopy, the
  // LEX edge and the ridge behind the wing from the LEX's tip to the tail, the intake's top corner along the
  // intakes; elsewhere the same points lie on a smooth curve)
  const SPAN = [3, 2, 2, 2, 1, 1, 1, 2, 2, 1, 2, 2, 1, 2, 2, 2, 2, 2, 1, 2, 2];
  const creaseW = (k, s) => k === 5 ? ss(3.62, 3.84, s) * (1 - ss(6.62, 6.95, s))
    : k === 9 || k === 10 ? ss(3.5, 3.78, s) * (1 - ss(14.25, 14.6, s))
    : k === 12 ? ss(4.0, 5.0, s) * (1 - ss(13.0, 13.9, s)) : 0;
  const CREASE = [5, 9, 10, 12];
  const IDX = [0]; for (const m of SPAN) IDX.push(IDX[IDX.length - 1] + m);
  const NR = IDX[NCP - 1] + 1;
  const creasesAt = s => new Set(CREASE.filter(k => creaseW(k, s) > 0.02).map(k => IDX[k]));
  const subdivide = (cp, s) => {
    const n = cp.length, out = [];
    const dir = (a, b) => { const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; return [dz / l, dy / l]; };
    for (let k = 0; k < n - 1; k++) {
      const A = cp[k], B = cp[k + 1], sl = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const prev = k === 0 ? [-cp[1][0], cp[1][1]] : cp[k - 1], next = k + 2 >= n ? [-cp[n - 2][0], cp[n - 2][1]] : cp[k + 2];
      const bl = (a, b, w) => { const z = lerp(a[0], b[0], w), y = lerp(a[1], b[1], w), l = Math.hypot(z, y) || 1; return [z / l, y / l]; };
      const tA = bl(dir(prev, B), dir(A, B), creaseW(k, s)), tB = bl(dir(A, next), dir(A, B), creaseW(k + 1, s));
      const m = SPAN[k];
      for (let q = 0; q < m; q++) {
        const t = q / m, t2 = t * t, t3 = t2 * t;
        const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2;
        out.push([h0 * A[0] + h1 * sl * tA[0] + h2 * B[0] + h3 * sl * tB[0], h0 * A[1] + h1 * sl * tA[1] + h2 * B[1] + h3 * sl * tB[1]]);
      }
    }
    out.push(cp[n - 1].slice());
    return out;
  };
  // the dense ring at a station: [z, y] points on the right half; near the tail they are pulled onto the nozzle circle
  const ringAt = (s, aft) => {
    const R = subdivide(ctrlAt(s, aft), s);
    if (aft && s > S_SNAP) {
      const w = ss(S_SNAP, S_END, s), r = lerp(0.48, 0.45, ss(14.6, S_END, s));
      for (let i = IDX[1]; i <= IDX[20]; i++) {
        const dz = R[i][0] - NOZ.z, dy = R[i][1] - NOZ.y, l = Math.hypot(dz, dy) || 1;
        R[i] = [lerp(R[i][0], NOZ.z + dz / l * r, w), lerp(R[i][1], NOZ.y + dy / l * r, w)];
      }
    }
    return R;
  };
  // the height of the fuselage's upper surface at (s, z), for things that stand on it
  const surfY = (s, z) => {
    const R = ringAt(s, s >= S_L);
    for (let i = 1; i < R.length; i++) {
      if (R[i][0] >= z && R[i - 1][0] <= z) { const t = (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0] || 1); return lerp(R[i - 1][1], R[i][1], t); }
      if (R[i][0] < R[i - 1][0]) break;
    }
    return R[0][1];
  };
  // the fuselage's outermost z at height y (the side), for things that stand beside it
  const sideZ = (s, y) => {
    const R = ringAt(s, s >= S_L);
    let best = 0;
    for (let i = 1; i < R.length; i++) {
      const a = R[i - 1], b = R[i];
      if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) { const t = (y - a[1]) / (b[1] - a[1]); best = Math.max(best, lerp(a[0], b[0], t)); }
    }
    return best;
  };

  // ---------- writing geometry ----------
  // one vertex: position in metres, normal, colour and material (paint and stripe become plain colours in the showroom)
  const V = (mb, p, n, col, mat) => {
    if (flat && mat === 4) { col = C.top; mat = 0; } else if (flat && mat === 12) { col = C.low; mat = 0; }
    return mb.v(p[0], p[1], p[2], n[0], n[1], n[2], col, mat || 0);
  };
  // a grid of points G[row][col] drawn as patches; rb and cb are the row and column indices where patches meet
  // (colour changes, creases), paint(j0, j1, i0, i1) gives each patch's [colour, material]. The normals are smooth
  // across the grid except at crease columns and rows. mirror: the first and last columns lie on the middle plane,
  // so their normals are worked out with their mirror image. flip turns the faces round.
  const grid = (mb, G, o) => {
    const nr = G.length, nc = G[0].length, rc = o.rowCrease || new Set(), mir = p => [p[0], p[1], -p[2]];
    const ccOf = j => o.colCreaseRow ? o.colCreaseRow(j) : (o.colCrease || new Set());
    const dCol = (j, i, side) => {
      const r = G[j], cc = ccOf(j);
      if (cc.has(i) && side) return side < 0 ? sub(r[i], r[i - 1]) : sub(r[i + 1], r[i]);
      if (i === 0) return o.mirror ? sub(r[1], mir(r[1])) : sub(r[1], r[0]);
      if (i === nc - 1) return o.mirror ? sub(mir(r[nc - 2]), r[nc - 2]) : sub(r[nc - 1], r[nc - 2]);
      return sub(r[i + 1], r[i - 1]);
    };
    const dRow = (j, i, side) => {
      if (rc.has(j) && side) return side < 0 ? sub(G[j][i], G[j - 1][i]) : sub(G[j + 1][i], G[j][i]);
      if (j === 0) return sub(G[1][i], G[0][i]);
      if (j === nr - 1) return sub(G[nr - 1][i], G[nr - 2][i]);
      return sub(G[j + 1][i], G[j - 1][i]);
    };
    const nrm = (j, i, cs, rs) => {
      let n = cross(dRow(j, i, rs), dCol(j, i, cs));
      if (len(n) < 1e-10) {
        for (const jj of [j + 1, j - 1, j + 2, j - 2]) if (jj >= 0 && jj < nr) { n = cross(dRow(jj, i, 0), dCol(jj, i, cs)); if (len(n) > 1e-10) break; }
      }
      if (len(n) < 1e-10) n = o.fallback || [1, 0, 0];
      n = norm(n);
      return o.flip ? mul(n, -1) : n;
    };
    const rb = o.rb || [0, nr - 1], cb = o.cb || [0, nc - 1];
    for (let a = 0; a + 1 < rb.length; a++) for (let b = 0; b + 1 < cb.length; b++) {
      const j0 = rb[a], j1 = rb[a + 1], i0 = cb[b], i1 = cb[b + 1];
      if (j1 <= j0 || i1 <= i0) continue;
      const pc = o.paint ? o.paint(j0, j1, i0, i1) : [C.top, 0];
      if (!pc) continue;
      const k0 = mb.n, w = i1 - i0 + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const cc = ccOf(j), cs = cc.has(i) ? (i === i0 ? 1 : i === i1 ? -1 : 0) : 0, rs = rc.has(j) ? (j === j0 ? 1 : j === j1 ? -1 : 0) : 0;
        V(mb, G[j][i], nrm(j, i, cs, rs), typeof pc[0] === 'function' ? pc[0](j, i) : pc[0], pc[1]);
      }
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
        const A = k0 + (j - j0) * w + (i - i0), B = A + 1, D = A + w, Cc = D + 1;
        if (o.flip) { mb.i3(A, Cc, D); mb.i3(A, B, Cc); } else { mb.i3(A, D, Cc); mb.i3(A, Cc, B); }
      }
    }
  };
  // a flat polygon (any simple outline, convex or not), facing toward `want`
  const earClip = Q => {
    const n = Q.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += Q[i][0] * Q[j][1] - Q[j][0] * Q[i][1]; }
    const idx = [...Array(n).keys()];
    if (area < 0) idx.reverse();
    const tris = [], inTri = (p, a, b, c) => {
      const s1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), s2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]), s3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
      return s1 > 1e-12 && s2 > 1e-12 && s3 > 1e-12;
    };
    let guard = 0;
    while (idx.length > 3 && guard++ < 5000) {
      let done = false;
      for (let k = 0; k < idx.length; k++) {
        const a = idx[(k + idx.length - 1) % idx.length], b = idx[k], c = idx[(k + 1) % idx.length];
        const A = Q[a], B = Q[b], Cc = Q[c];
        if ((B[0] - A[0]) * (Cc[1] - A[1]) - (B[1] - A[1]) * (Cc[0] - A[0]) <= 1e-12) continue;
        let bad = false;
        for (const q of idx) if (q !== a && q !== b && q !== c && inTri(Q[q], A, B, Cc)) { bad = true; break; }
        if (bad) continue;
        tris.push([a, b, c]); idx.splice(k, 1); done = true; break;
      }
      if (!done) break;
    }
    if (idx.length === 3) tris.push(idx.slice());
    return tris;
  };
  const poly = (mb, pts, want, col, mat) => {
    const Q = [];
    for (const p of pts) if (!Q.length || len(sub(p, Q[Q.length - 1])) > 1e-7) Q.push(p);
    if (Q.length > 2 && len(sub(Q[0], Q[Q.length - 1])) < 1e-7) Q.pop();
    if (Q.length < 3) return;
    const ax = Math.abs(want[0]) > Math.abs(want[1]) ? (Math.abs(want[0]) > Math.abs(want[2]) ? 0 : 2) : (Math.abs(want[1]) > Math.abs(want[2]) ? 1 : 2);
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    const tris = earClip(Q.map(p => [p[u], p[v]]));
    const n = norm(want), k0 = mb.n;
    for (const p of Q) V(mb, p, n, col, mat);
    for (const t of tris) {
      const nn = cross(sub(Q[t[1]], Q[t[0]]), sub(Q[t[2]], Q[t[0]]));
      if (dot(nn, want) >= 0) mb.i3(k0 + t[0], k0 + t[1], k0 + t[2]); else mb.i3(k0 + t[0], k0 + t[2], k0 + t[1]);
    }
  };
  // one flat quad facing `want` (in metres)
  const q4 = (mb, a, b, c, d, want, col, mat) => {
    const n = norm(want), nn = cross(sub(b, a), sub(c, a)), k0 = mb.n;
    for (const p of [a, b, c, d]) V(mb, p, n, col, mat);
    if (dot(nn, want) >= 0) { mb.i3(k0, k0 + 1, k0 + 2); mb.i3(k0, k0 + 2, k0 + 3); } else { mb.i3(k0, k0 + 2, k0 + 1); mb.i3(k0, k0 + 3, k0 + 2); }
  };
  // a tube along a path of rings (each ring a list of points, all the same length, closed round), smooth normals
  // pointing away from each ring's middle (or toward it with inward)
  const tube = (mb, rings, col, mat, inward, cols) => {
    const nr = rings.length, nc = rings[0].length, k0 = mb.n;
    for (let j = 0; j < nr; j++) {
      const r = rings[j], c = mul(r.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / nc);
      const along = sub(rings[Math.min(nr - 1, j + 1)][0], rings[Math.max(0, j - 1)][0]);
      for (let i = 0; i < nc; i++) {
        const t = sub(r[(i + 1) % nc], r[(i + nc - 1) % nc]);
        let n = norm(cross(t, along));
        if (dot(n, sub(r[i], c)) < 0) n = mul(n, -1);
        if (len(along) < 1e-9 || len(t) < 1e-9) n = norm(sub(r[i], c));
        if (inward) n = mul(n, -1);
        V(mb, r[i], n, cols ? cols(j, i) : col, mat);
      }
    }
    for (let j = 0; j < nr - 1; j++) for (let i = 0; i < nc; i++) {
      const a = k0 + j * nc + i, b = k0 + j * nc + (i + 1) % nc, c = b + nc, d = a + nc;
      // (wind each pair of triangles so that its face points the way its normal does)
      const pa = rings[j][i], pb = rings[j][(i + 1) % nc], pd = rings[j + 1][i];
      const fn = cross(sub(pb, pa), sub(pd, pa)), mid = rings[j].reduce((s, p) => add(s, p), [0, 0, 0]);
      const out = dot(fn, sub(pa, mul(mid, 1 / nc))) > 0;
      if (out !== !!inward) { mb.i3(a, b, c); mb.i3(a, c, d); } else { mb.i3(a, c, b); mb.i3(a, d, c); }
    }
  };
  // a round body of revolution along an axis: profile [[t, r], ...] (t along the axis from `from`), n sides
  const lathe = (mb, from, axis, up, prof, n, col, mat, cols) => {
    const ax = norm(axis), side = norm(cross(ax, up)), u2 = cross(side, ax), rings = [];
    for (const [t, r] of prof) {
      const c = add(from, mul(ax, t)), ring = [];
      for (let k = 0; k < n; k++) { const a = k / n * TAU; ring.push(add(c, add(mul(u2, Math.cos(a) * r), mul(side, Math.sin(a) * r)))); }
      rings.push(ring);
    }
    // (a profile point may carry its own colour as a third number list: that ring is drawn in it)
    tube(mb, rings, col, mat, false, cols || (prof.some(q => q[2]) ? j => prof[j][2] || col : null));
    return rings;
  };
  // a disc closing a lathe end
  const cap = (mb, ring, want, col, mat) => poly(mb, ring, want, col, mat);
  // a thin flat plate with thickness th, from an outline in its own plane (origin o, axes u and v, the face looking
  // along n): the two faces and the edges
  const plate = (mb, outline, o, u, v, th, col, mat, colEdge) => {
    const n = norm(cross(u, v)), P3 = (q, d) => add(add(o, add(mul(u, q[0]), mul(v, q[1]))), mul(n, d));
    const A = outline.map(q => P3(q, th / 2)), B = outline.map(q => P3(q, -th / 2));
    poly(mb, A, n, col, mat); poly(mb, B, mul(n, -1), col, mat);
    for (let k = 0; k < outline.length; k++) {
      const k1 = (k + 1) % outline.length, e = sub(A[k1], A[k]), w = norm(cross(e, n));
      const mid = mul(add(A[k], A[k1]), 0.5), cen = mul(A.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / A.length);
      q4(mb, A[k], A[k1], B[k1], B[k], dot(w, sub(mid, cen)) >= 0 ? w : mul(w, -1), colEdge || col, mat);
    }
  };
  // a box between two points with a square-ish section (w wide, h high), for struts, arms and links
  const strut = (mb, a, b, r, col, mat, n) => {
    const ax = sub(b, a), up = Math.abs(norm(ax)[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const rings = lathe(mb, a, ax, up, [[0, r], [len(ax), r]], n || 8, col, mat);
    cap(mb, rings[0], mul(ax, -1), col, mat); cap(mb, rings[1], ax, col, mat);
  };
  // mirrors everything written since vertex k0 and index i0 to the left side (z to -z)
  const mirror = (mb, k0, i0) => {
    const n0 = mb.n, ni0 = mb.ni;
    for (let k = k0; k < n0; k++) {
      if (mb.n >= mb.cap) mb.alloc(mb.cap * 2);
      const src = k * 44, dst = mb.n * 44;
      new Uint8Array(mb.buf, dst, 44).set(new Uint8Array(mb.buf, src, 44));
      const o = mb.n * 11;
      mb.f[o + 2] = -mb.f[o + 2]; mb.b[dst + 14] = -mb.b[dst + 14];
      mb.n++;
    }
    const off = n0 - k0;
    for (let t = i0; t < ni0; t += 3) mb.i3(mb.idx[t] + off, mb.idx[t + 2] + off, mb.idx[t + 1] + off);
  };

  // ---------- the fuselage ----------
  const uniq = a => [...new Set(a.map(v => Math.round(v * 10000) / 10000))].sort((p, q) => p - q);
  const BREAKS = [1.88, 1.92, 2.02, 2.24, 3.84, 3.9, 4.60, 4.72, 6.50, 6.62];
  const rowsFwd = () => uniq([0, 0.03, 0.08, 0.15, 0.25, 0.4, 0.6, 0.85, 1.1, 1.4, 1.65, ...BREAKS, 2.5, 2.75, 3.0, 3.25, 3.5, 3.68, 3.78, 4.0, 4.12, 4.25, 4.38, 4.5, 4.66, 4.84, 4.98, 5.15, 5.35, 5.55, 5.75, 5.95, 6.15, S_L].filter(s => s <= S_L));
  const rowsAft = () => {
    const r = [S_L, 6.4, ...BREAKS.filter(s => s > S_L), 6.8, 7.0, 7.2, 7.4, 7.6, 7.8, 8.0, 8.2, 8.4, 8.5, ...WROOT_S, sTEroot + 0.12, sTEroot + 0.3, sTEroot + 0.5];
    for (let s = 9.0; s < S_END; s += 0.25) r.push(s);
    for (let s = 14.9; s <= S_END; s += 0.1) r.push(s);
    r.push(S_END);
    return uniq(r.filter(s => s >= S_L && s <= S_END));
  };
  const toGrid = (rows, aft) => rows.map(s => ringAt(s, aft).map(q => P(s, q[1], q[0])));
  const breaksOf = (rows, list) => { const out = [0]; for (const b of list) { const j = rows.findIndex(s => Math.abs(s - b) < 1e-4); if (j > 0 && j < rows.length - 1) out.push(j); } out.push(rows.length - 1); return [...new Set(out)].sort((a, b) => a - b); };
  const COLB = uniq([0, 1, IDX[4], IDX[5], IDX[9], IDX[10], IDX[12], NR - 1]);
  const paintFus = rows => (j0, j1, i0, i1) => {
    const s = (rows[j0] + rows[j1]) / 2, i = (i0 + i1) / 2;
    if (s < 1.88) return [C.low, 0];
    if (s < 1.92) return [C.line, 0];
    if (i < IDX[5]) {
      if (s > 3.84 && s < 6.62) {
        if (i > IDX[4] || s < 3.9 || s > 6.5 || (s > 4.6 && s < 4.72)) return [C.frame, 0];
        return [C.glass, 3];
      }
      if (i < 1 && s > 2.02 && s < 2.24) return [C.dark, 0];
    }
    return i < IDX[9] ? [C.top, 4] : [C.low, 0];
  };
  const fuselage = mb => {
    for (const aft of [false, true]) {
      const rows = aft ? rowsAft() : rowsFwd(), G = toGrid(rows, aft);
      grid(mb, G, { rb: breaksOf(rows, BREAKS), cb: COLB, colCreaseRow: j => creasesAt(rows[j]), mirror: true, paint: paintFus(rows), fallback: [1, 0, 0] });
    }
  };

  // ---------- the intakes: the lip, the opening and its duct, the splitter plate and the gap behind it ----------
  const intake = mb => {
    const F = ringAt(S_L, false), A = ringAt(S_L, true), x = XC - S_L;
    const iU = IDX[12], iC = IDX[18], iJ = IDX[19];
    const P2 = q => [x, q[1], q[0]];
    // the splitter's outer face stands where the forward ring's LEX underside reaches z = zC
    const zC = A[iC][0];
    let iT = iU;
    while (iT < iJ && F[iT + 1][0] > zC) iT++;
    const T = [zC, lerp(F[iT][1], F[iT + 1][1], (zC - F[iT][0]) / (F[iT + 1][0] - F[iT][0]))];
    // the lip: a band inside the outer edge, thin where it meets the LEX
    const outer = A.slice(iU, iC + 1);
    const cen = [(A[iU][0] + zC) / 2, (A[iU][1] + A[iC][1]) / 2];
    const inner = outer.map((q, k) => {
      const t = k / (outer.length - 1), th = 0.045 * Math.min(1, t * 4);
      const dz = cen[0] - q[0], dy = cen[1] - q[1], l = Math.hypot(dz, dy) || 1;
      return [q[0] + dz / l * th, q[1] + dy / l * th];
    });
    inner[inner.length - 1] = [zC, outer[outer.length - 1][1] + 0.045];
    // (rounded: the lip rolls forward a little from the outer skin and back in to the duct)
    const lipRow = (t, ds) => outer.map((q, k) => P(S_L - ds, lerp(q[1], inner[k][1], t), lerp(q[0], inner[k][0], t)));
    const LG = [lipRow(0, 0), lipRow(0.3, 0.022), lipRow(0.7, 0.022), lipRow(1, 0)];
    grid(mb, LG, { paint: () => [C.low, 0], flip: dot(cross(sub(LG[1][3], LG[0][3]), sub(LG[0][4], LG[0][3])), [1, 0, 0]) < 0 });
    // the opening: inside the lip, the splitter and the LEX underside
    const split = [];
    for (let k = 1; k < 6; k++) split.push([zC, lerp(inner[inner.length - 1][1], T[1], k / 6)]);
    const fl = []; for (let k = iT; k > iU; k--) fl.push(F[k]);
    const open = [...inner, ...split, T, ...fl.filter(q => q[0] > zC + 1e-4)];
    // the duct runs back into the dark, narrowing a little, to the engine's face
    const oc = open.reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]).map(v => v / open.length);
    const rings = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, sh = 1 - 0.22 * t, dx = 1.5 * t;
      rings.push(open.map(q => [x - dx, oc[1] + (q[1] - oc[1]) * sh, oc[0] + (q[0] - oc[0]) * sh]));
    }
    tube(mb, rings, C.duct, 0, true, j => mix(C.duct, C.dark, j / 4));
    poly(mb, rings[4], [1, 0, 0], C.dark, 0);
    // the engine's face down the duct: a dark hub and a ring of blades
    const ec = [x - 1.49, oc[1], oc[0]], er = 0.2;
    for (let k = 0; k < 12; k++) {
      const a0 = k / 12 * TAU, a1 = a0 + 0.3;
      q4(mb, add(ec, [0, Math.sin(a0) * 0.06, Math.cos(a0) * 0.06]), add(ec, [0, Math.sin(a0) * er, Math.cos(a0) * er]), add(ec, [0.01, Math.sin(a1) * er, Math.cos(a1) * er]), add(ec, [0.01, Math.sin(a1) * 0.06, Math.cos(a1) * 0.06]), [1, 0, 0], [58, 60, 64], 0);
    }
    // the gap between the splitter and the fuselage, and the belly beside the intake: dark, set back
    const gap = [T];
    for (let k = iT + 1; k <= iJ; k++) gap.push(F[k]);
    for (let k = iJ - 1; k >= iC; k--) gap.push(A[k]);
    gap.push(inner[inner.length - 1], ...split);
    poly(mb, gap.map(P2), [1, 0, 0], C.dark, 0);
    // the splitter plate in front of the gap: its top follows the LEX underside forward of the lips
    const out = [];
    for (let k = 0; k <= 6; k++) {
      const s = S_L - 0.42 * k / 6, R = ringAt(s, false);
      let i = iU; while (i < iJ && R[i + 1][0] > zC) i++;
      const y = lerp(R[i][1], R[i + 1][1], (zC - R[i][0]) / (R[i + 1][0] - R[i][0] || 1));
      out.push([s, y + 0.006]);
    }
    const yb = inner[inner.length - 1][1] - 0.04;
    out.push([S_L - 0.22, yb + 0.05], [S_L, yb]);
    const sp = out.map(q => P(q[0], q[1], zC - 0.014));
    // (a plate: outline in the x-y plane at the splitter, 2.8 cm thick)
    plate(mb, out.map(q => [XC - q[0], q[1]]), [0, 0, zC - 0.014], [1, 0, 0], [0, 1, 0], 0.028, C.low, 0, C.seam);
    return sp;
  };

  // ---------- the wings ----------
  const WZ = [W.root, 1.75, 2.05, 2.35, 2.7, 3.05, 3.5, 3.8, 3.985, 4.015, 4.3, 4.6, 4.9, 5.2, 5.45, 5.47, 5.715];
  const wingSec = z => {
    const c = wChord(z), s0 = wLE(z), y = wY(z), t = wT(z), out = [];
    for (let k = 0; k < WF.length; k++) out.push(P(s0 + WF[k] * c, y + foil(WF[k]) * t * c, z));
    for (let k = WF.length - 2; k >= 0; k--) out.push(P(s0 + WF[k] * c, y - foil(WF[k]) * t * c, z));
    return out;
  };
  const wing = mb => {
    const G = WZ.map(wingSec), nC = G[0].length, mid = WF.length - 1;
    const iTE1 = WF.indexOf(0.752), iTE2 = WF.indexOf(0.736), iLE1 = WF.indexOf(0.168), iLE2 = WF.indexOf(0.152);
    const lo = k => nC - 1 - k;
    const cb = uniq([0, iTE1, iTE2, iLE1, iLE2, mid, lo(iLE2), lo(iLE1), lo(iTE2), lo(iTE1), nC - 1]);
    const jF1 = WZ.indexOf(3.985), jF2 = WZ.indexOf(4.015), jA = WZ.indexOf(5.45), jA2 = WZ.indexOf(5.47);
    grid(mb, G, {
      rb: [0, jF1, jF2, jA, jA2, WZ.length - 1], cb, colCrease: new Set([0, nC - 1]),
      paint: (j0, j1, i0, i1) => {
        const upper = (i0 + i1) / 2 < mid, line = (i0 === iTE1 || i0 === iLE1 || i0 === lo(iLE2) || i0 === lo(iTE2)) || j0 === jF1 || (j0 === jA && (i1 <= iTE2 || i0 >= lo(iTE2)));
        if (line) return [upper ? C.line : C.seam, 0];
        return upper ? [C.top, 4] : [C.low, 0];
      },
    });
    // the tip, closed
    const tip = G[G.length - 1];
    poly(mb, tip, [0, 0, 1], C.top, 4);
  };

  // ---------- the vertical tails: canted out 20 degrees, ahead of the stabilators ----------
  const TL = { z0: 0.80, sLE: 11.1, c0: 2.85, sLEt: 12.72, ct: 1.2, span: 2.28, cant: 20 * D2R };
  const TF = [1, 0.95, 0.88, 0.8, 0.72, 0.712, 0.704, 0.6, 0.45, 0.3, 0.18, 0.1, 0.05, 0.02, 0.006, 0];
  const tailSec = (h, yr) => {
    const t = h / TL.span, sLE = lerp(TL.sLE, TL.sLEt, t), c = lerp(TL.c0, TL.ct, t), th = lerp(0.05, 0.035, t);
    const z = TL.z0 + Math.sin(TL.cant) * h, nz = Math.cos(TL.cant), ny = -Math.sin(TL.cant);
    const out = [];
    const base = f => { const s = sLE + f * c; return [s, (yr ? yr(s) : 0) + Math.cos(TL.cant) * h, z]; };
    for (let k = 0; k < TF.length; k++) { const b = base(TF[k]), d = foil(TF[k]) * th * c; out.push(P(b[0], b[1] + ny * d, b[2] + nz * d)); }
    for (let k = TF.length - 2; k >= 0; k--) { const b = base(TF[k]), d = foil(TF[k]) * th * c; out.push(P(b[0], b[1] - ny * d, b[2] - nz * d)); }
    return out;
  };
  const tails = mb => {
    // the root follows the fuselage under it, sunk a little into it
    const yr = s => Math.min(surfY(s, TL.z0 - 0.09), surfY(s, TL.z0 + 0.09)) - 0.07;
    const H = [-0.12, 0.0, 0.18, 0.45, 0.8, 0.82, 1.2, 1.6, 1.95, 2.12, 2.14, TL.span];
    const G = H.map(h => tailSec(Math.max(h, 0), h <= 0 ? s => yr(s) - 0.05 : yr));
    const nC = G[0].length, mid = TF.length - 1, iR1 = TF.indexOf(0.72), iR2 = TF.indexOf(0.704), lo = k => nC - 1 - k;
    const jR1 = H.indexOf(0.8), jR2 = H.indexOf(0.82), jT = H.indexOf(2.12), jT2 = H.indexOf(2.14);
    grid(mb, G, {
      rb: [0, jR1, jR2, jT, jT2, H.length - 1], cb: uniq([0, iR1, iR2, mid, lo(iR2), lo(iR1), nC - 1]), colCrease: new Set([0, nC - 1]), flip: true,
      paint: (j0, j1, i0, i1) => {
        // (the rudder's hinge line, the line across its top, and the dark cap at the tip)
        if (i0 === iR1 || i0 === lo(iR2)) return j0 < jT ? [C.line, 0] : [C.top, 4];
        if (j0 === jR1 && (i1 <= iR2 || i0 >= lo(iR2))) return [C.line, 0];
        if (j0 === jT) return [C.line, 0];
        return [C.top, 4];
      },
    });
    poly(mb, G[G.length - 1], [0, Math.cos(TL.cant), Math.sin(TL.cant)], C.top, 4);
  };

  // ---------- the stabilators: all-moving tailplanes ----------
  const ST = { z0: 1.15, sLE: 14.05, c0: 2.45, zt: 3.29, sLEt: 16.0, ct: 0.95, y0: 2.04, dih: Math.tan(-2 * D2R) };
  const stabs = mb => {
    const SF = [1, 0.95, 0.85, 0.7, 0.55, 0.4, 0.28, 0.18, 0.1, 0.05, 0.02, 0.006, 0];
    const ZS = [ST.z0, 1.5, 1.9, 2.3, 2.7, 3.05, ST.zt];
    const G = ZS.map(z => {
      const t = (z - ST.z0) / (ST.zt - ST.z0), sLE = lerp(ST.sLE, ST.sLEt, t), c = lerp(ST.c0, ST.ct, t), y = ST.y0 + (z - ST.z0) * ST.dih, th = lerp(0.045, 0.035, t), out = [];
      for (let k = 0; k < SF.length; k++) out.push(P(sLE + SF[k] * c, y + foil(SF[k]) * th * c, z));
      for (let k = SF.length - 2; k >= 0; k--) out.push(P(sLE + SF[k] * c, y - foil(SF[k]) * th * c, z));
      return out;
    });
    grid(mb, G, { colCrease: new Set([0, G[0].length - 1]), cb: [0, SF.length - 1, G[0].length - 1], paint: (j0, j1, i0) => i0 === 0 ? [C.top, 4] : [C.low, 0] });
    poly(mb, G[G.length - 1], [0, 0, 1], C.top, 4);
    poly(mb, G[0], [0, 0, -1], C.seam, 0);
    // the pivot: a short round boss from the fuselage side to the stabilator's root
    const zs = sideZ(15.2, ST.y0) - 0.06;
    strut(mb, P(15.2, ST.y0, zs), P(15.2, ST.y0, ST.z0 - 0.005), 0.05, C.seam, 0, 10);
  };

  // ---------- the engine nozzles ----------
  const nozzle = (mb, glowOnly) => {
    // the outer shroud picks up where the fuselage's last ring leaves off: the same points on the circle round the
    // outside, and the inside of the circle (between the two engines) added
    const R = ringAt(S_END, true), xs = XC - S_END, rs = 0.45;
    // (angles going round: over the top and down the outside, then on round the inside back to the start)
    const A = [];
    for (let i = IDX[1]; i <= IDX[20]; i++) A.push(Math.atan2(R[i][1] - NOZ.y, R[i][0] - NOZ.z));
    const a0 = A[0], a1 = A[A.length - 1];
    for (let k = 1; k < 10; k++) A.push(lerp(a1, a0 - TAU, k / 10));
    const ringAtX = (s, r, wob) => A.map((a, k) => { const w = wob ? (k % 2 ? 0.006 : -0.004) : 0; return P(s, NOZ.y + Math.sin(a) * (r + w), NOZ.z + Math.cos(a) * (r + w)); });
    if (!glowOnly) {
      const prof = [[S_END, rs], [16.15, 0.448], [16.4, 0.435], [16.62, 0.415], [16.8, 0.398]];
      const rings = prof.map(([s, r], j) => ringAtX(s, r, j >= 2));
      // (the first ring is exactly the fuselage's last: the outside points copied)
      for (let i = 0; i <= IDX[20] - IDX[1]; i++) rings[0][i] = P(S_END, R[IDX[1] + i][1], R[IDX[1] + i][0]);
      tube(mb, rings, C.metal, 0, false, j => j === 0 ? [96, 100, 106] : mix([92, 92, 92], [74, 70, 68], j / 4));
      // the lip and the inside of the nozzle, darkening to hot metal deep inside
      const lip = ringAtX(16.8, 0.398), lin = ringAtX(16.8, 0.37);
      for (let k = 0; k < A.length; k++) { const k1 = (k + 1) % A.length; q4(mb, lip[k], lip[k1], lin[k1], lin[k], [-1, 0, 0], [70, 66, 62], 0); }
      const inner = [[16.8, 0.37], [16.55, 0.355], [16.3, 0.335], [16.1, 0.32]].map(([s, r]) => ringAtX(s, r));
      tube(mb, inner, C.soot, 0, true, j => mix([58, 54, 52], [40, 34, 30], j / 3));
      // the flame holder rings and the turbine's face, glowing a dull orange
      const hc = P(16.1, NOZ.y, NOZ.z);
      poly(mb, inner[3], [-1, 0, 0], [26, 20, 18], 0);
      for (const r of [0.12, 0.24]) {
        const ring = [];
        for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; ring.push(add(hc, [-0.02, Math.sin(a) * r, Math.cos(a) * r])); }
        for (let k = 0; k < 16; k++) { const a = ring[k], b = ring[(k + 1) % 16], ia = add(hc, mul(sub(a, hc), (r - 0.025) / r)), ib = add(hc, mul(sub(b, hc), (r - 0.025) / r)); q4(mb, add(a, [-0.005, 0, 0]), add(b, [-0.005, 0, 0]), add(ib, [-0.005, 0, 0]), add(ia, [-0.005, 0, 0]), [-1, 0, 0], [40, 34, 30], 0); }
      }
    }
    return A;
  };

  // the end of the fuselage between the nozzles: closed with a flat face round the engines' inner sides
  const tailCap = mb => {
    const R = ringAt(S_END, true), out = [];
    for (let i = 0; i <= IDX[1]; i++) out.push(R[i]);
    // (round the inner side of the nozzle: from the top-inboard point the long way round through 180 degrees)
    const a0 = Math.atan2(R[IDX[1]][1] - NOZ.y, R[IDX[1]][0] - NOZ.z), a1 = Math.atan2(R[IDX[20]][1] - NOZ.y, R[IDX[20]][0] - NOZ.z) + TAU;
    for (let k = 1; k < 10; k++) { const a = lerp(a0, a1, k / 10); out.push([NOZ.z + Math.cos(a) * 0.45, NOZ.y + Math.sin(a) * 0.45]); }
    for (let i = IDX[20]; i < NR; i++) out.push(R[i]);
    poly(mb, out.map(q => P(S_END, q[1], q[0])), [-1, 0, 0], C.low, 0);
  };

  // ---------- the lower surface, for things that hang under the fuselage ----------
  const lowY = (s, z) => {
    const R = ringAt(s, s >= S_L);
    for (let i = R.length - 1; i > 0; i--) {
      const a = R[i], b = R[i - 1];
      if (a[0] <= z && b[0] >= z) { const t = (z - a[0]) / (b[0] - a[0] || 1); return lerp(a[1], b[1], t); }
      if (b[0] < a[0]) break;
    }
    return R[R.length - 1][1];
  };
  // a decal: a thin patch laid over the skin (points already on it), pushed out along `out` by 6 mm
  const decal = (mb, pts, out, col, mat) => poly(mb, pts.map(p => add(p, mul(norm(out), 0.006))), out, col, mat);
  // a thin line painted on the skin along a path of points (a strip w wide, pushed out along `out`)
  const stripe = (mb, path, out, w, col, mat) => {
    const o = norm(out);
    for (let k = 0; k + 1 < path.length; k++) {
      const a = add(path[k], mul(o, 0.005)), b = add(path[k + 1], mul(o, 0.005)), side = mul(norm(cross(sub(b, a), o)), w / 2);
      q4(mb, sub(a, side), add(a, side), add(b, side), sub(b, side), o, col, mat);
    }
  };

  // ---------- wheels ----------
  // a wheel turning about the z axis: centre c, tyre radius r and width w, hub radius rh; the tread is rounded at its
  // shoulders, the hub is a dished metal disc on each side
  const wheel = (mb, c, r, w, rh, n) => {
    n = n || 20;
    const hw = w / 2, prof = [[-hw, rh * 1.05], [-hw, r * 0.82], [-hw * 0.82, r * 0.96], [-hw * 0.4, r], [hw * 0.4, r], [hw * 0.82, r * 0.96], [hw, r * 0.82], [hw, rh * 1.05]];
    const pt = (k, q) => { const a = k / n * TAU; return [c[0] + Math.cos(a) * q[1], c[1] + Math.sin(a) * q[1], c[2] + q[0]]; };
    for (let j = 0; j + 1 < prof.length; j++) {
      const k0 = mb.n;
      for (let k = 0; k <= n; k++) for (const jj of [j, j + 1]) {
        const a = k / n * TAU, q = prof[jj], dz = prof[j + 1][0] - prof[j][0], dr = prof[j + 1][1] - prof[j][1];
        // (the normal of this band: across its slope, round the wheel)
        const nr = dz, nz = -dr, l = Math.hypot(nr, nz) || 1;
        V(mb, pt(k, q), [Math.cos(a) * nr / l, Math.sin(a) * nr / l, nz / l], C.tyre, 0);
      }
      for (let k = 0; k < n; k++) {
        const a = k0 + k * 2, want = (() => { const dz = prof[j + 1][0] - prof[j][0], dr = prof[j + 1][1] - prof[j][1], m = (k + 0.5) / n * TAU; return [Math.cos(m) * dz, Math.sin(m) * dz, -dr]; })();
        const p0 = pt(k, prof[j]), p1 = pt(k + 1, prof[j]), p2 = pt(k + 1, prof[j + 1]);
        if (dot(cross(sub(p1, p0), sub(p2, p0)), want) >= 0) { mb.i3(a, a + 2, a + 3); mb.i3(a, a + 3, a + 1); } else { mb.i3(a, a + 3, a + 2); mb.i3(a, a + 1, a + 3); }
      }
    }
    // the hubs: a rim, a dish and the axle cap, each side
    for (const sd of [-1, 1]) {
      const z = c[2] + sd * hw, ring = (rr, dz) => { const o = []; for (let k = 0; k < n; k++) { const a = k / n * TAU; o.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, z + sd * dz]); } return o; };
      const r0 = ring(rh * 1.05, 0), r1 = ring(rh * 0.9, -0.025), r2 = ring(rh * 0.35, -0.04);
      for (let k = 0; k < n; k++) {
        const k1 = (k + 1) % n;
        q4(mb, r0[k], r0[k1], r1[k1], r1[k], [0, 0, sd], C.steel, 0);
        q4(mb, r1[k], r1[k1], r2[k1], r2[k], [0, 0, sd], [132, 136, 142], 0);
      }
      poly(mb, r2, [0, 0, sd], [96, 100, 106], 0);
    }
  };

  // ---------- the landing gear ----------
  // The nose gear: a long oleo strut with twin wheels, the catapult launch bar folded down in front, the drag brace
  // up into the bay, taxi lights on the strut. Its doors hang open either side of the bay.
  const NG = { s: 4.9, r: 0.28, w: 0.16, z: 0.17 };
  const MG = { s: 10.32, r: 0.38, w: 0.29, z: 1.555 };
  const noseGear = mb => {
    const yb = lowY(NG.s, 0), top = P(NG.s + 0.05, yb + 0.12, 0), knee = P(NG.s + 0.01, 0.78, 0), ax = P(NG.s - 0.03, NG.r, 0);
    strut(mb, top, knee, 0.072, C.white, 0, 12);
    strut(mb, add(knee, [0, 0.05, 0]), add(ax, [0, 0.1, 0]), 0.05, C.steel, 0, 12);
    // the axle beam and the two wheels
    strut(mb, add(ax, [0, 0, -NG.z + 0.07]), add(ax, [0, 0, NG.z - 0.07]), 0.045, C.white, 0, 10);
    for (const sd of [-1, 1]) wheel(mb, add(ax, [0, 0, sd * NG.z]), NG.r, NG.w, 0.15, 18);
    // the launch bar: from the strut's foot down to just off the deck in front, with its shuttle hook
    strut(mb, P(NG.s - 0.02, 0.5, 0), P(NG.s - 0.62, 0.14, 0), 0.03, C.white, 0, 8);
    strut(mb, P(NG.s - 0.62, 0.14, 0), P(NG.s - 0.7, 0.1, 0), 0.035, C.steel, 0, 8);
    // the drag brace forward into the bay, and the steering unit
    strut(mb, P(NG.s + 0.0, 1.0, 0), P(NG.s - 0.55, yb + 0.1, 0), 0.04, C.white, 0, 8);
    strut(mb, P(NG.s + 0.02, 1.12, -0.1), P(NG.s + 0.02, 1.12, 0.1), 0.06, C.white, 0, 10);
    // taxi and landing lights
    mb.box(...P(NG.s - 0.08, 0.86, -0.07), ...P(NG.s - 0.0, 0.95, 0.07), C.white, 0);
    for (const sd of [-1, 1]) { const q = P(NG.s - 0.085, 0.905, sd * 0.035); mb.box(q[0], q[1] - 0.03, q[2] - 0.025, q[0] + 0.008, q[1] + 0.03, q[2] + 0.025, [255, 248, 220], 5); }
    // the doors: two long panels hanging down beside the bay
    for (const sd of [-1, 1]) {
      const zs = sd * 0.2, y0 = lowY(4.6, 0.2) + 0.02;
      plate(mb, [[XC - 4.3, y0], [XC - 5.4, y0], [XC - 5.36, y0 - 0.3], [XC - 4.36, y0 - 0.3]], [0, 0, zs], [1, 0, 0], [0, 1, 0], 0.025, C.low, 0, C.seam);
    }
  };
  const bayNose = (mb, open) => {
    const pts = [];
    for (let k = 0; k <= 6; k++) { const s = lerp(4.25, 5.45, k / 6); pts.push(P(s, lowY(s, 0.19), 0.19)); }
    for (let k = 6; k >= 0; k--) { const s = lerp(4.25, 5.45, k / 6); pts.push(P(s, lowY(s, -0.19), -0.19)); }
    if (open) decal(mb, pts, [0, -1, 0], C.dark, 0);
    else { stripe(mb, [...pts, pts[0]], [0, -1, 0], 0.012, C.line, 0); stripe(mb, [P(4.25, lowY(4.25, 0), 0), P(5.45, lowY(5.45, 0), 0)], [0, -1, 0], 0.01, C.line, 0); }
  };
  // a main gear leg (right side; mirrored): the leg slants out and down from the intake trunk to a trailing arm
  // carrying the wheel, a shock absorber, a side brace, and the door fixed to the leg
  const mainGear = mb => {
    const att = P(MG.s - 0.22, 1.52, sideZ(MG.s - 0.22, 1.52) - 0.12);
    const knee = P(MG.s - 0.12, 0.66, MG.z - 0.2), axle = P(MG.s + 0.02, MG.r, MG.z - 0.2);
    strut(mb, att, knee, 0.09, C.white, 0, 12);
    strut(mb, knee, axle, 0.07, C.white, 0, 10);
    strut(mb, axle, add(axle, [0, 0, 0.07]), 0.05, C.steel, 0, 10);
    strut(mb, add(P(MG.s - 0.17, 1.15, 0), [0, 0, lerp(att[2], knee[2], 0.45)]), add(axle, [0.02, 0.1, -0.02]), 0.045, C.steel, 0, 10);
    strut(mb, add(lerp3(att, knee, 0.45), [0, 0, 0]), P(MG.s + 0.45, 1.5, sideZ(MG.s + 0.45, 1.5) - 0.1), 0.04, C.white, 0, 8);
    wheel(mb, add(axle, [0, 0, 0.2]), MG.r, MG.w, 0.22, 22);
    // the door on the leg's outer side
    const d0 = add(att, [0.25, -0.05, 0.11]), d1 = add(knee, [0.3, 0.25, 0.1]), d2 = add(knee, [-0.25, 0.25, 0.1]), d3 = add(att, [-0.3, -0.05, 0.11]);
    const u = norm(sub(d1, d0)), v = norm(sub(d3, d0));
    plate(mb, [[0, 0], [len(sub(d1, d0)), 0], [len(sub(d1, d0)), len(sub(d3, d0)) * 0.95], [0, len(sub(d3, d0))]], d0, u, v, 0.025, C.low, 0, C.seam);
  };
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const bayMain = (mb, open) => {
    // (the well in the intake trunk's lower side where the wheel lies when it is up)
    const pts = [], y = 1.44;
    for (let k = 0; k <= 6; k++) { const s = lerp(9.55, 11.0, k / 6); pts.push([s, lowY(s, 0.62), 0.62]); }
    for (let k = 6; k >= 0; k--) { const s = lerp(9.55, 11.0, k / 6); const z = sideZ(s, y + 0.06) - 0.06; pts.push([s, lowY(s, z), z]); }
    const P3 = pts.map(q => P(q[0], q[1], q[2]));
    if (open) decal(mb, P3, [0, -1, 0.35], C.dark, 0);
    else stripe(mb, [...P3, P3[0]], [0, -1, 0.2], 0.012, C.line, 0);
  };

  // ---------- pylons, the wingtip rails and where the stores hang ----------
  // a pylon: a deep thin fairing under the wing (or the belly) from s0 to s1, its top sunk into the surface above
  const pylon = (mb, s0, s1, z, topAt, depth, w) => {
    const rings = [], n = 10;
    for (let k = 0; k <= n; k++) {
      const t = k / n, s = lerp(s0, s1, t), yt = topAt(s) + 0.04;
      // (the side profile: a rounded nose, a long straight bottom, the back sloping up to a thin tail)
      const d = depth * Math.min(1, Math.sqrt(Math.max(0, t / 0.12)) * 0.9 + 0.1) * (t > 0.72 ? 1 - (t - 0.72) / 0.28 * 0.85 : 1);
      const hw = w * (t < 0.06 ? 0.4 + t / 0.06 * 0.6 : t > 0.9 ? 1 - (t - 0.9) * 6 : 1);
      const yb = yt - 0.04 - d, ring = [], ym = lerp(yb + hw, yt, 0.5);
      // (flat sides, a round bottom, the top hidden in the surface above)
      ring.push(P(s, yt, z), P(s, yt, z + hw), P(s, ym, z + hw), P(s, yb + hw, z + hw));
      for (let q = 1; q < 6; q++) { const a = q / 6 * Math.PI; ring.push(P(s, yb + hw - Math.sin(a) * hw, z + Math.cos(a) * hw)); }
      ring.push(P(s, yb + hw, z - hw), P(s, ym, z - hw), P(s, yt, z - hw));
      rings.push(ring);
    }
    tube(mb, rings, C.low, 0);
    cap(mb, rings[0], [1, 0, 0], C.low, 0); cap(mb, rings[n], [-1, 0, 0], C.low, 0);
    return (s0 + s1) / 2;
  };
  const PY = { inb: 2.35, outb: 3.5 };
  const pylonDefs = () => {
    const wl = z => s => wingAt(s, z, false);
    return [
      { z: PY.inb, s0: wLE(PY.inb) + 0.05, s1: wLE(PY.inb) + 2.55, top: wl(PY.inb), d: 0.3, w: 0.09, type: 'bomb' },
      { z: PY.outb, s0: wLE(PY.outb) + 0.05, s1: wLE(PY.outb) + 2.35, top: wl(PY.outb), d: 0.28, w: 0.085, type: 'pod' },
    ];
  };
  const CL = { s0: 8.95, s1: 10.95 };
  const railAt = () => { const s0 = wLE(W.tip) - 0.5, y = wY(W.tip) - 0.012, z = W.tip + 0.05; return { s0, s1: wLE(W.tip) + W.ct + 0.05, y, z }; };
  const tipRail = mb => {
    const r = railAt(), L = r.s1 - r.s0;
    const prof = [[0, 0.004], [0.1, 0.035], [0.3, 0.055], [0.5, 0.06], [L - 0.15, 0.06], [L, 0.045]];
    const rings = lathe(mb, P(r.s0, r.y, r.z), [-1, 0, 0], [0, 1, 0], prof, 12, C.low, 0);
    cap(mb, rings[rings.length - 1], [-1, 0, 0], C.seam, 0);
    // (the missile's shoe rail under it)
    mb.box(...P(r.s0 + 0.45, r.y - 0.075, r.z - 0.02), ...P(r.s1 - 0.25, r.y - 0.04, r.z + 0.02), C.seam, 0);
  };
  // the stations, in metres: [type, s, y, z] (right side; the left mirrors them)
  const stationsM = () => {
    const out = [], r = railAt();
    out.push(['aim9', (r.s0 + r.s1) / 2 + 0.05, r.y - 0.075, r.z]);
    for (const p of pylonDefs()) { const s = (p.s0 + p.s1) / 2 - 0.1; out.push([p.type, s, p.top(s) - p.d, p.z]); }
    return out;
  };
  // (the centreline station carries the secret B61, FJ_W's fifth weapon)
  const clStation = () => { const s = (CL.s0 + CL.s1) / 2 - 0.05; return ['nuke', s, lowY(s, 0) - 0.26, 0]; };

  // ---------- the stores ----------
  // Each is built round its own origin o (in metres, model axes): the top of the body where it hangs from the
  // pylon's hooks, nose along +x. (The rocket's origin is its middle.)
  const bomb = (mb, o) => {
    // a Mk 83 1000 lb bomb: 3 m long, 36 cm across, olive drab with the yellow nose bands of a live bomb, a
    // conical tail with four fins, the fuze in its nose and two lugs on top
    const R = 0.178, c = add(o, [1.5, -R - 0.01, 0]);
    const OD = [84, 90, 62], Y = [200, 168, 40], FZ = [150, 150, 140];
    const nose = x => R * Math.sqrt(Math.max(0, 1 - Math.pow(1 - x / 1.0, 2))) * 0.97 + 0.006;
    const prof = [[0, 0.018, FZ], [0.04, 0.03, FZ], [0.06, nose(0.06), FZ], [0.061, nose(0.061), OD], [0.2, nose(0.2), OD], [0.28, nose(0.28), OD], [0.281, nose(0.281), Y], [0.34, nose(0.34), Y],
      [0.341, nose(0.341), OD], [0.4, nose(0.4), OD], [0.401, nose(0.401), Y], [0.46, nose(0.46), Y], [0.461, nose(0.461), OD], [0.7, nose(0.7), OD], [1.0, R, OD], [1.9, R, OD], [2.2, 0.165, OD], [2.45, 0.13, OD], [2.85, 0.075, OD], [3.0, 0.06, OD]];
    const rings = lathe(mb, c, [-1, 0, 0], [0, 1, 0], prof, 16, OD, 0);
    cap(mb, rings[rings.length - 1], [-1, 0, 0], [60, 62, 50], 0);
    cap(mb, rings[0], [1, 0, 0], [150, 150, 140], 0);
    // the fins (an X, seen from behind) and the ring that braces them
    const ft = add(c, [-2.95, 0, 0]);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, d = [0, Math.sin(a), Math.cos(a)];
      plate(mb, [[0, 0.06], [0.62, 0.1], [0.5, 0.3], [0, 0.3]], ft, [1, 0, 0], d, 0.012, OD, 0);
    }
    for (const x of [0.55, 1.6]) mb.box(...add(c, [-x - 0.04, R - 0.005, -0.02]), ...add(c, [-x + 0.04, R + 0.012, 0.02]), [60, 62, 64], 0);
  };
  const pod = (mb, o) => {
    // a LAU-61 rocket pod: 19 tubes in a 1.7 m drum 42 cm across, a frangible nose fairing, the tubes' mouths at the back
    const R = 0.21, c = add(o, [0.85, -R - 0.01, 0]);
    const prof = [[0, 0.03], [0.06, 0.1], [0.16, 0.16], [0.28, 0.2], [0.36, R], [1.62, R], [1.7, 0.2]];
    const rings = lathe(mb, c, [-1, 0, 0], [0, 1, 0], prof, 20, C.white, 0, j => j === 4 || j === 5 ? [170, 174, 178] : j < 4 ? [196, 198, 200] : C.white);
    cap(mb, rings[0], [1, 0, 0], [196, 198, 200], 0);
    const back = add(c, [-1.7, 0, 0]);
    cap(mb, rings[rings.length - 1], [-1, 0, 0], [120, 124, 128], 0);
    // (the 19 tubes: one in the middle, six round it, twelve outside)
    const tubes = [[0, 0]];
    for (let k = 0; k < 6; k++) tubes.push([Math.cos(k / 6 * TAU) * 0.072, Math.sin(k / 6 * TAU) * 0.072]);
    for (let k = 0; k < 12; k++) tubes.push([Math.cos((k + 0.5) / 12 * TAU) * 0.145, Math.sin((k + 0.5) / 12 * TAU) * 0.145]);
    for (const [ty, tz] of tubes) {
      const ring = [];
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ring.push(add(back, [-0.004, ty + Math.sin(a) * 0.034, tz + Math.cos(a) * 0.034])); }
      poly(mb, ring, [-1, 0, 0], [22, 22, 24], 0);
    }
    for (const x of [0.5, 1.2]) mb.box(...add(c, [-x - 0.04, R - 0.005, -0.02]), ...add(c, [-x + 0.04, R + 0.012, 0.02]), [60, 62, 64], 0);
  };
  const rocket = (mb, o) => {
    // a 2.75 inch (70 mm) rocket in flight: 1.4 m long, a white warhead, a grey motor, four small fins and the
    // motor burning at the back
    const R = 0.035, c = add(o, [0.7, 0, 0]);
    const prof = [[0, 0.004], [0.08, 0.02], [0.2, 0.032], [0.3, R], [1.34, R], [1.4, 0.03]];
    const rings = lathe(mb, c, [-1, 0, 0], [0, 1, 0], prof, 10, [208, 210, 206], 0, j => j < 4 ? [212, 214, 210] : [122, 128, 120]);
    cap(mb, rings[0], [1, 0, 0], [212, 214, 210], 0);
    cap(mb, rings[rings.length - 1], [-1, 0, 0], [255, 200, 120], 16);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; plate(mb, [[0, 0.03], [0.12, 0.03], [0.1, 0.09], [0, 0.09]], add(c, [-1.4, 0, 0]), [1, 0, 0], [0, Math.sin(a), Math.cos(a)], 0.006, [90, 94, 90], 0); }
    // (the motor's flame: a short glowing cone)
    const fr = lathe(mb, add(c, [-1.4, 0, 0]), [-1, 0, 0], [0, 1, 0], [[0, 0.026], [0.08, 0.03], [0.3, 0.012], [0.42, 0.002]], 8, [255, 190, 90], 16, j => mix([255, 236, 180], [255, 120, 40], j / 3));
    void fr;
  };
  const aim9 = (mb, o) => {
    // an AIM-9M Sidewinder: 2.85 m long, 12.7 cm across, the seeker's glass dome, four canards at the front and
    // four wings with rollerons at the back, the launcher shoe on top; white with the yellow and brown bands
    const R = 0.0635, c = add(o, [1.45, -R - 0.012, 0]);
    const prof = [[0, 0.004], [0.03, 0.035], [0.07, 0.055], [0.12, R], [2.85, R]];
    const W9 = [226, 228, 226];
    const rings = lathe(mb, c, [-1, 0, 0], [0, 1, 0], prof, 14, W9, 0, j => j <= 2 ? [52, 60, 66] : W9);
    cap(mb, rings[rings.length - 1], [-1, 0, 0], [70, 70, 72], 0);
    // the bands round the body: yellow (warhead), brown (motor)
    for (const [x0, x1, col] of [[0.5, 0.56, [210, 176, 40]], [1.05, 1.11, [120, 84, 52]]]) {
      const r = R + 0.0015, a = [], b = [];
      for (let k = 0; k < 14; k++) { const t = k / 14 * TAU; a.push(add(c, [-x0, Math.sin(t) * r, Math.cos(t) * r])); b.push(add(c, [-x1, Math.sin(t) * r, Math.cos(t) * r])); }
      tube(mb, [a, b], col, 0);
    }
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, d = [0, Math.sin(a), Math.cos(a)];
      plate(mb, [[0, R * 0.9], [0.32, R * 0.9], [0.16, 0.32], [0.06, 0.32]], add(c, [-0.62, 0, 0]), [1, 0, 0], d, 0.008, W9, 0);
      plate(mb, [[0, R * 0.9], [0.66, R * 0.9], [0.06, 0.32], [0, 0.32]], add(c, [-2.83, 0, 0]), [1, 0, 0], d, 0.01, W9, 0);
      // (the rolleron at each wing's tip)
      const rc = add(add(c, [-2.8, 0, 0]), mul(d, 0.3)), rn = [0, Math.cos(a), -Math.sin(a)];
      const ring = [];
      for (let q = 0; q < 10; q++) { const t = q / 10 * TAU; ring.push(add(rc, add([Math.cos(t) * 0.045, 0, 0], mul(d, Math.sin(t) * 0.045)))); }
      for (const sd of [-1, 1]) poly(mb, ring.map(p => add(p, mul(rn, sd * 0.008))), mul(rn, sd), [190, 192, 190], 0);
    }
    mb.box(...add(c, [-1.9, R - 0.004, -0.018]), ...add(c, [-0.5, R + 0.012, 0.018]), [150, 152, 154], 0);
  };
  const nuke = (mb, o) => {
    // a B61 nuclear bomb: 3.58 m long and 34 cm across, slimmer and longer than the Mk 84, in bare light grey
    // metal with a dark nose cap, a long ogive nose, a straight body, a tail cone and four small swept fins
    // braced by a ring, two lugs on top and the black and yellow stencilled bands of a special weapon
    const R = 0.169, c = add(o, [1.75, -R - 0.012, 0]);
    const G = [178, 182, 184], NC = [58, 60, 64], TK = [120, 124, 128];
    const prof = [[0, 0.02], [0.04, 0.05], [0.12, 0.085], [0.26, 0.118], [0.45, 0.145], [0.7, 0.162], [0.95, R], [2.55, R], [2.85, 0.158], [3.15, 0.128], [3.42, 0.1], [3.58, 0.088]];
    const rings = lathe(mb, c, [-1, 0, 0], [0, 1, 0], prof, 18, G, 0, j => (j <= 3 ? NC : j >= 8 ? TK : G));
    cap(mb, rings[0], [1, 0, 0], NC, 0);
    cap(mb, rings[rings.length - 1], [-1, 0, 0], [70, 72, 74], 0);
    // the bands: a thin black one and a yellow one round the body, a dark one where the tail kit starts
    for (const [x0, x1, col] of [[1.18, 1.22, [30, 30, 32]], [1.26, 1.32, [214, 176, 40]], [2.53, 2.57, [56, 58, 60]]]) {
      const r = R + 0.002, a = [], b = [];
      for (let k = 0; k < 18; k++) { const t = k / 18 * TAU; a.push(add(c, [-x0, Math.sin(t) * r, Math.cos(t) * r])); b.push(add(c, [-x1, Math.sin(t) * r, Math.cos(t) * r])); }
      tube(mb, [a, b], col, 0);
    }
    // the fins (an X seen from behind, clear of the ground under the jet), swept back, and their bracing ring
    const ft = add(c, [-3.56, 0, 0]);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, d = [0, Math.sin(a), Math.cos(a)];
      plate(mb, [[0, 0.085], [0.66, 0.13], [0.38, 0.34], [0.08, 0.35]], ft, [1, 0, 0], d, 0.012, TK, 0);
    }
    const ring = [], ring2 = [];
    for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; ring.push(add(ft, [0.06, Math.sin(t) * 0.345, Math.cos(t) * 0.345])); ring2.push(add(ft, [0.2, Math.sin(t) * 0.345, Math.cos(t) * 0.345])); }
    tube(mb, [ring, ring2], TK, 0); tube(mb, [ring2, ring], TK, 0, true); // (its outside, and its inside)
    for (const x of [1.25, 2.25]) mb.box(...add(c, [-x - 0.04, R - 0.005, -0.02]), ...add(c, [-x + 0.04, R + 0.014, 0.02]), [60, 62, 64], 0);
  };
  const STORE = { bomb, pod, rocket, aim9, nuke };

  // ---------- the afterburner flame ----------
  // Two plumes (they are drawn adding light, so black adds nothing): an outer orange envelope fading out over
  // FLAME metres, a yellow-white core, and a row of bright shock diamonds. Built from the nozzle exits backwards.
  const FLAME = 4.6, NOZX = 16.8;
  const flame = mb => {
    for (const sd of [-1, 1]) {
      const c = P(NOZX - 0.15, NOZ.y, sd * NOZ.z);
      const shell = (prof, cA, cB, n) => lathe(mb, c, [-1, 0, 0], [0, 1, 0], prof, n, cA, 16, j => mix(cA, cB, j / (prof.length - 1)));
      shell([[0, 0.34], [0.4, 0.36], [1.2, 0.32], [2.4, 0.24], [3.6, 0.13], [FLAME, 0.02]], [210, 96, 40], [0, 0, 0], 16);
      shell([[0, 0.27], [0.5, 0.27], [1.3, 0.21], [2.0, 0.13], [2.7, 0.03]], [255, 196, 110], [40, 10, 0], 14);
      shell([[0, 0.2], [0.6, 0.18], [1.1, 0.1], [1.5, 0.02]], [255, 250, 220], [120, 60, 20], 12);
      for (let k = 0; k < 5; k++) {
        const x0 = 0.45 + k * 0.62, r = 0.16 - k * 0.022, b = 1 - k * 0.17;
        lathe(mb, add(c, [-x0, 0, 0]), [-1, 0, 0], [0, 1, 0], [[0, 0.01], [0.16, r], [0.36, 0.01]], 10, [255, 240, 220], 16, j => j === 1 ? [255 * b, 225 * b, 200 * b] : [40 * b, 20 * b, 30 * b]);
      }
    }
  };

  // ---------- details on the skin ----------
  // a point on the fuselage's right side at station s and (continuous) ring position t, and its outward normal
  const skinPt = (s, t) => { const R = ringAt(s, s >= S_L), i = clamp(Math.floor(t), 0, R.length - 2), f = clamp(t - i, 0, 1); return P(s, lerp(R[i][1], R[i + 1][1], f), lerp(R[i][0], R[i + 1][0], f)); };
  const skinN = (s, t) => norm(cross(sub(skinPt(s + 0.01, t), skinPt(s - 0.01, t)), sub(skinPt(s, t + 0.05), skinPt(s, t - 0.05))));
  // where on the ring (between ring positions tA and tB) the side is at height y
  const tAtY = (s, y, tA, tB) => {
    const R = ringAt(s, s >= S_L);
    for (let i = Math.floor(tA); i < Math.min(R.length - 1, Math.ceil(tB)); i++) {
      const a = R[i][1], b = R[i + 1][1];
      if ((a - y) * (b - y) <= 0 && a !== b) return i + (y - a) / (b - a);
    }
    return null;
  };
  // maps from flat coordinates (u, v, in metres) to points on a surface and its normal, for markings:
  // the fuselage side seen from the side (u = s, v = height), on side sd (1 right, -1 left)
  const sideMap = (sd, tA, tB) => (u, v) => {
    const t = tAtY(u, v, tA, tB);
    if (t === null) return null;
    const p = skinPt(u, t), n = skinN(u, t);
    return { p: [p[0], p[1], p[2] * sd], n: [n[0], n[1], n[2] * sd] };
  };
  // the top of the fuselage seen from above (u = s, v = z)
  const topMap = (u, v) => ({ p: P(u, surfY(u, Math.abs(v)), v), n: [0, 1, 0] });
  // a wing's upper or lower surface (u = across the span, v = forward), round the point (s0, z0)
  const wingMap = (up, s0, z0) => (u, v) => { const s = s0 - v, z = z0 + u; return { p: P(s, wingAt(s, Math.abs(z), up), z), n: [0, up ? 1 : -1, 0] }; };
  // a vertical tail's outer side (u = s, v = height up the tail), on side sd
  const tailMap = sd => (u, v) => {
    const t = clamp(v / TL.span, 0, 1), sLE = lerp(TL.sLE, TL.sLEt, t), c = lerp(TL.c0, TL.ct, t), th = lerp(0.05, 0.035, t), d = foil((u - sLE) / c) * th * c + 0.004;
    const yr = Math.min(surfY(u, TL.z0 - 0.09), surfY(u, TL.z0 + 0.09)) - 0.07;
    const base = [u, yr + Math.cos(TL.cant) * v, TL.z0 + Math.sin(TL.cant) * v], n = [0, -Math.sin(TL.cant), Math.cos(TL.cant)];
    const p = P(base[0], base[1] + n[1] * d, base[2] + n[2] * d);
    return { p: [p[0], p[1], p[2] * sd], n: [0, n[1], n[2] * sd] };
  };
  // a stroke painted along a path of flat points through a map: a strip w wide, lifted 5 mm off the skin
  const paintStroke = (mb, map, pts, w, col, mat) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a, b] = [pts[k], pts[k + 1]], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1, nu = -dv / l * w / 2, nv = du / l * w / 2;
      // (each end a little longer so strokes join without gaps at corners)
      const ex = du / l * w * 0.45, ey = dv / l * w * 0.45;
      const c = [[a[0] + nu - ex, a[1] + nv - ey], [b[0] + nu + ex, b[1] + nv + ey], [b[0] - nu + ex, b[1] - nv + ey], [a[0] - nu - ex, a[1] - nv - ey]].map(q => map(q[0], q[1]));
      if (c.some(q => !q)) continue;
      const n = norm(add(add(c[0].n, c[1].n), add(c[2].n, c[3].n)));
      q4(mb, ...c.map(q => add(q.p, mul(q.n, 0.005))), n, col, mat);
    }
  };
  // a filled shape painted through a map (outline of flat points)
  const paintFill = (mb, map, pts, col, mat) => {
    const c = pts.map(q => map(q[0], q[1]));
    if (c.some(q => !q)) return;
    const n = norm(c.reduce((a, q) => add(a, q.n), [0, 0, 0]));
    poly(mb, c.map(q => add(q.p, mul(q.n, 0.005))), n, col, mat);
  };
  // the low-visibility national insignia: the star in its circle and the bars either side, drawn as outlines
  // (centre cu, cv; r the circle's radius; up is +v; flip mirrors it for the far side of a surface)
  const insignia = (mb, map, cu, cv, r, col, flip) => {
    const f = flip ? -1 : 1, w = r * 0.07, circ = [], star = [];
    for (let k = 0; k <= 32; k++) { const a = k / 32 * TAU; circ.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]); }
    for (let k = 0; k <= 10; k++) { const a = Math.PI / 2 + k / 10 * TAU, rr = k % 2 ? r * 0.38 : r * 0.94; star.push([cu + f * Math.cos(a) * rr, cv + Math.sin(a) * rr]); }
    paintStroke(mb, map, circ, w, col, 0); paintStroke(mb, map, star, w, col, 0);
    // (the bars: as long as the radius, half as tall, their top on the line of the star's side arms)
    const yb = Math.sin(Math.PI / 2 + TAU / 5) * r * 0.94, h = r * 0.5;
    for (const sd of [-1, 1]) {
      const x0 = cu + sd * Math.sqrt(Math.max(0, r * r - yb * yb)), x1 = cu + sd * r * 2;
      paintStroke(mb, map, [[x0, cv + yb], [x1, cv + yb], [x1, cv + yb - h], [cu + sd * Math.sqrt(Math.max(0, r * r - (yb - h) * (yb - h))), cv + yb - h]], w, col, 0);
    }
  };
  // a plain stroke font: each glyph a set of lines in a box 1 wide and 1.4 tall
  const FONT = {
    N: [[[0, 0], [0, 1.4], [1, 0], [1, 1.4]]], A: [[[0, 0], [0.5, 1.4], [1, 0]], [[0.22, 0.6], [0.78, 0.6]]], V: [[[0, 1.4], [0.5, 0], [1, 1.4]]],
    Y: [[[0, 1.4], [0.5, 0.7], [1, 1.4]], [[0.5, 0.7], [0.5, 0]]], 0: [[[0, 0], [1, 0], [1, 1.4], [0, 1.4], [0, 0]]], 1: [[[0.25, 1.15], [0.55, 1.4], [0.55, 0]], [[0.2, 0], [0.9, 0]]],
    3: [[[0, 1.4], [1, 1.4], [1, 0], [0, 0]], [[0.25, 0.7], [1, 0.7]]],
  };
  // writes text through a map: starting at (u0, v0), glyphs h tall, reading along +u (dir 1) or -u (dir -1)
  const text = (mb, map, str, u0, v0, h, dir, col) => {
    const sc = h / 1.4, w = h * 0.13;
    let x = 0;
    for (const ch of str) {
      for (const line of FONT[ch] || []) paintStroke(mb, map, line.map(([gx, gy]) => [u0 + dir * (x + gx * sc * 0.75), v0 + gy * sc]), w, col, 0);
      x += sc * 1.05;
    }
  };
  // the LEX fences: small upright plates on each LEX's upper surface, ahead of the wing
  const lexFence = mb => {
    const z = 1.0, out = [];
    for (let k = 0; k <= 6; k++) { const s = lerp(6.45, 7.45, k / 6); out.push([XC - s, surfY(s, z) - 0.02]); }
    const yb = out[out.length - 1][1], yf = out[0][1];
    out.push([XC - 7.45, yb + 0.27], [XC - 7.15, yb + 0.28], [XC - 6.6, yf + 0.06]);
    plate(mb, out, [0, 0, z], [1, 0, 0], [0, 1, 0], 0.014, C.top, 4, C.seam);
  };
  // a blade antenna standing on (or hanging under) the skin at (s, y) on the middle line
  const blade = (mb, s, y, h, len, down) => {
    const d = down ? -1 : 1;
    plate(mb, [[XC - s, y - d * 0.02], [XC - s - len, y - d * 0.02], [XC - s - len - h * 0.5, y + d * h], [XC - s - len * 0.55 - h * 0.5, y + d * h]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.012, C.seam, 0);
  };
  const details = (mb, gear) => {
    // (everything here is on the right side and mirrored with it)
    lexFence(mb);
    // the canopy's frame: the windscreen's base, the bow and the canopy's back edge stand a little proud of the
    // glass, and the rail along each sill
    const band = (s0, s1, iA, iB, h) => {
      const rows = [s0, (s0 + s1) / 2, s1], G = rows.map(s => { const R = ringAt(s, s >= S_L); const out = []; for (let i = iA; i <= iB; i++) { const q = R[i], a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)]; let nz = b[1] - a[1], ny = -(b[0] - a[0]); if (i === 0) { nz = 0; ny = 1; } const l = Math.hypot(nz, ny) || 1; out.push(P(s, q[1] + ny / l * h, q[0] + nz / l * h)); } return out; });
      grid(mb, G, { mirror: iA === 0, paint: () => [C.frame, 0] });
      // (the band's edges, down to the glass)
      for (const [j, sgn] of [[0, 1], [2, -1]]) {
        const s = rows[j], R = ringAt(s, s >= S_L);
        for (let i = iA; i < iB; i++) q4(mb, G[j][i - iA], G[j][i - iA + 1], P(s, R[i + 1][1], R[i + 1][0]), P(s, R[i][1], R[i][0]), [sgn, 0, 0], C.frame, 0);
      }
    };
    band(3.84, 3.9, 0, IDX[5], 0.012); band(4.6, 4.72, 0, IDX[5], 0.016); band(6.5, 6.62, 0, IDX[5], 0.014);
    // the national insignia on the engine bay's side, NAVY on the intake, the jet's number on the nose
    const lowSide = sideMap(1, IDX[11], IDX[18]);
    insignia(mb, lowSide, 13.05, 1.86, 0.2, [82, 88, 96]);
    // (formation lights: pale green strips that glow at night, on the nose and the engine bay)
    paintFill(mb, sideMap(1, IDX[5], IDX[19]), [[3.35, 2.27], [3.85, 2.27], [3.85, 2.33], [3.35, 2.33]], [96, 128, 96], 2);
    paintFill(mb, lowSide, [[12.2, 2.0], [12.75, 2.0], [12.75, 2.05], [12.2, 2.05]], [96, 128, 96], 2);
    paintFill(mb, tailMap(1), [[12.9, 1.45], [13.6, 1.45], [13.6, 1.5], [12.9, 1.5]], [96, 128, 96], 2);
    // the speed brake between the tails, outlined on the upper fuselage
    paintStroke(mb, topMap, [[11.35, 0.0], [11.35, 0.36], [12.55, 0.36], [12.55, 0.0]], 0.012, C.line, 0);
    // panel lines: the radome's joint is painted in the skin; here the gun bay door on the nose and the access
    // panels along the spine
    paintStroke(mb, sideMap(1, IDX[5], IDX[19]), [[2.1, 2.55], [3.5, 2.55]], 0.01, C.line, 0);
    paintStroke(mb, sideMap(1, IDX[5], IDX[19]), [[2.1, 2.1], [3.5, 2.1]], 0.01, C.line, 0);
    paintStroke(mb, topMap, [[7.3, 0.12], [10.6, 0.12]], 0.01, C.line, 0);
    // (the engine bay doors along the lower sides behind the wing)
    paintStroke(mb, lowSide, [[11.1, 1.66], [14.6, 1.72]], 0.01, C.line, 0);
    paintStroke(mb, lowSide, [[12.4, 1.66], [12.4, 1.99]], 0.01, C.line, 0);
    // pitot tubes either side of the nose behind the radome, and the angle-of-attack vane under the windscreen
    const pz = sideZ(2.05, 2.24);
    strut(mb, P(2.05, 2.24, pz - 0.02), P(2.0, 2.24, pz + 0.07), 0.014, C.steel, 0, 6);
    strut(mb, P(2.0, 2.24, pz + 0.07), P(1.62, 2.25, pz + 0.07), 0.009, C.steel, 0, 6);
    const az = sideZ(3.55, 2.45);
    plate(mb, [[0, 0], [0.12, 0], [0.1, 0.05], [0.02, 0.05]], P(3.6, 2.45, az - 0.01), [-1, 0, 0], [0, 0, 1], 0.008, C.steel, 0);
    // the wing's fold: the hinge fairing on top of the wing where the outer panel folds up
    for (const f of [0.38, 0.62]) { const zf = W.fold, s = wLE(zf) + f * wChord(zf); mb.ball(XC - s, wingAt(s, zf, true) - 0.005, zf, 0.2, 0.035, 0.05, C.top, 0); }
  };
  // details that are not the same on both sides: the refuelling probe's door on the right of the nose, the
  // insignia on the left wing's top and the right wing's underside, lettering that must read the right way round,
  // blade antennas and the arrestor hook on the middle line
  const detailsOnce = (mb, gear) => {
    // (the probe folds into the nose's right side ahead of the windscreen: its door, and its tip just showing)
    const pd = [[2.8, IDX[2] + 0.2], [3.82, IDX[2] + 0.2], [3.82, IDX[3] + 0.6], [2.8, IDX[3] + 0.6], [2.8, IDX[2] + 0.2]];
    for (let k = 0; k + 1 < pd.length; k++) {
      const a = pd[k], b = pd[k + 1], pts = [];
      for (let q = 0; q <= 4; q++) { const s = lerp(a[0], b[0], q / 4), t = lerp(a[1], b[1], q / 4); pts.push(add(skinPt(s, t), mul(skinN(s, t), 0.005))); }
      for (let q = 0; q < 4; q++) { const n = skinN(lerp(a[0], b[0], (q + 0.5) / 4), lerp(a[1], b[1], (q + 0.5) / 4)), e = mul(norm(cross(sub(pts[q + 1], pts[q]), n)), 0.006); q4(mb, sub(pts[q], e), add(pts[q], e), add(pts[q + 1], e), sub(pts[q + 1], e), n, C.line, 0); }
    }
    const tip = skinPt(2.8, IDX[2] + 0.9), tn = skinN(2.8, IDX[2] + 0.9);
    lathe(mb, add(tip, mul(tn, -0.02)), [1, 0, 0], tn, [[0, 0.045], [0.06, 0.04], [0.1, 0.02], [0.12, 0.004]], 8, C.steel, 0);
    // (the insignia: on top of the left wing and under the right one, near the tips, the star's point forward)
    insignia(mb, wingMap(true, wLE(4.75) + 0.7, -4.75), 0, 0, 0.34, [130, 137, 146]);
    insignia(mb, wingMap(false, wLE(4.75) + 0.7, 4.75), 0, 0, 0.34, [84, 90, 98], true);
    // (NAVY on each intake, the jet's number on each side of the nose, the air wing's code on each tail)
    for (const sd of [1, -1]) {
      const dir = -sd;
      text(mb, sideMap(sd, IDX[12], IDX[18]), 'NAVY', sd > 0 ? 8.45 : 7.35, 1.75, 0.2, dir, [84, 90, 98]);
      text(mb, sideMap(sd, IDX[5], IDX[19]), '301', sd > 0 ? 3.2 : 2.6, 2.19, 0.22, dir, [70, 76, 84]);
      text(mb, tailMap(sd), 'AA', sd > 0 ? 13.35 : 12.75, 0.85, 0.42, dir, [74, 80, 88]);
    }
    // antennas: a blade on the spine behind the canopy and one under the nose
    blade(mb, 7.55, surfY(7.55, 0), 0.2, 0.22, false);
    blade(mb, 3.3, lowY(3.3, 0), 0.16, 0.18, true);
    // the arrestor hook, folded up under the tail between the engines
    const h0 = P(14.3, lowY(14.3, 0) - 0.03, 0), h1 = P(16.3, NOZ.y - 0.35, 0);
    strut(mb, h0, h1, 0.035, [70, 72, 76], 0, 8);
    strut(mb, h1, add(h1, [-0.18, -0.06, 0]), 0.045, C.dark, 0, 8);
  };

  // ---------- assembling the aircraft ----------
  const airframe = (mb, gear) => {
    const k0 = mb.n, i0 = mb.ni;
    fuselage(mb);
    intake(mb);
    wing(mb);
    tails(mb);
    stabs(mb);
    nozzle(mb);
    tailCap(mb);
    for (const p of pylonDefs()) pylon(mb, p.s0, p.s1, p.z, p.top, p.d, p.w);
    tipRail(mb);
    if (gear) mainGear(mb);
    bayMain(mb, gear);
    details(mb, gear);
    mirror(mb, k0, i0);
    // (the parts on the middle line, or only on one side)
    pylon(mb, CL.s0, CL.s1, 0, s => lowY(s, 0), 0.22, 0.08);
    if (gear) noseGear(mb);
    bayNose(mb, gear);
    detailsOnce(mb, gear);
  };
  // scales the model from metres to game units and uploads it
  const finish = mb => {
    for (let k = 0; k < mb.n; k++) { const o = k * 11; mb.f[o] *= K; mb.f[o + 1] *= K; mb.f[o + 2] *= K; }
    const m = mb.upload(); m.verts = mb.n; return m;
  };
  const toUnits = p => [p[0] * K, p[1] * K, p[2] * K];

  // ---------- the cockpit ----------
  // Seen from the pilot's eye (EYE, metres). Everything faces the eye; the parts are boxes, plates and lofts.
  const EYE = [5.15, 3.08, 0];
  // the HUD's combiner glass: an upright pane at station s, its edges where the pilot sees them HUD_FIELD mrad from
  // the boresight (the nose's line through the eye): 215 either side, 130 up, 215 down; the glare shield (hood)
  // and the HUD's body (its top at body) stay below the line of sight past the glass's bottom edge
  const HUDG = (() => { const s = 4.59, D = EYE[0] - s; return { s, z: D * 0.215, top: 3.08 + D * 0.13, bot: 3.08 - D * 0.215, body: 2.925, hood: 2.885, mrad: { x: 215, up: 130, down: 215 } }; })();
  // a box between two corners given as (s, y, z), in metres
  const bx = (mb, s0, y0, z0, s1, y1, z1, col, mat) => {
    const a = P(Math.max(s0, s1), Math.min(y0, y1), Math.min(z0, z1)), b = P(Math.min(s0, s1), Math.max(y0, y1), Math.max(z0, z1));
    mb.box(a[0], a[1], a[2], b[0], b[1], b[2], col, mat || 0);
  };
  // a box turned to any angle: centre c and three half-size vectors (model axes)
  const obox = (mb, c, U, Vv, Wv, col, mat, colFront) => {
    const corner = (a, b, d) => add(c, add(mul(U, a), add(mul(Vv, b), mul(Wv, d))));
    const faces = [[U, Vv, Wv], [mul(U, -1), Wv, Vv], [Vv, Wv, U], [mul(Vv, -1), U, Wv], [Wv, U, Vv], [mul(Wv, -1), Vv, U]];
    faces.forEach(([n, a, b], k) => {
      const o = add(c, n);
      q4(mb, sub(sub(o, a), b), add(sub(o, a), b), add(add(o, a), b), sub(add(o, a), b), n, k === 0 && colFront ? colFront : col, mat);
    });
  };
  // a panel's local frame: centre (s, y, z), facing the eye, tilted back by tilt radians and turned toward the
  // middle by yaw radians; returns a function from panel coordinates (across, up, out) to model points
  const frame = (s, y, z, tilt, yaw) => {
    const c = P(s, y, z);
    // (out points from the panel toward the pilot: -x in model axes, turned and tilted)
    const out = norm([-Math.cos(tilt) * Math.cos(yaw), Math.sin(tilt), -Math.cos(tilt) * Math.sin(yaw)]);
    const across = norm(cross([0, 1, 0], out)), up = cross(out, across);
    const f = (a, u, o) => add(c, add(mul(across, a), add(mul(up, u), mul(out, o))));
    f.out = out; f.across = across; f.up = up; f.c = c;
    return f;
  };
  // a flat rectangle on a panel (a, u its middle; w, h its size; o how far proud), facing out
  const rect = (mb, f, a, u, w, h, o, col, mat) => q4(mb, f(a - w / 2, u - h / 2, o), f(a + w / 2, u - h / 2, o), f(a + w / 2, u + h / 2, o), f(a - w / 2, u + h / 2, o), f.out, col, mat);
  // a raised button or block on a panel
  const knob = (mb, f, a, u, w, h, d, col, colTop) => obox(mb, f(a, u, d / 2), mul(f.out, d / 2), mul(f.across, w / 2), mul(f.up, h / 2), col, 0, colTop);
  // a round dial or knob: a short cylinder standing out from the panel
  const disc = (mb, f, a, u, r, d, col, colFace, mat, n) => {
    n = n || 12;
    const ring0 = [], ring1 = [];
    for (let k = 0; k < n; k++) { const t = k / n * TAU; ring0.push(f(a + Math.cos(t) * r, u + Math.sin(t) * r, 0)); ring1.push(f(a + Math.cos(t) * r, u + Math.sin(t) * r, d)); }
    tube(mb, [ring0, ring1], col, 0);
    poly(mb, ring1, f.out, colFace || col, mat || 0);
  };
  // a line of glowing symbology on a screen
  const glowLine = (mb, f, a0, u0, a1, u1, w, o, col) => {
    const da = a1 - a0, du = u1 - u0, l = Math.hypot(da, du) || 1, na = -du / l * w / 2, nu = da / l * w / 2;
    q4(mb, f(a0 + na, u0 + nu, o), f(a1 + na, u1 + nu, o), f(a1 - na, u1 - nu, o), f(a0 - na, u0 - nu, o), f.out, col, 16);
  };
  const CK = { panel: [40, 42, 46], black: [24, 25, 27], grey: [86, 89, 93], knob: [30, 31, 33], tub: [78, 81, 85], key: [58, 60, 64], keyTop: [96, 98, 102],
    green: [70, 230, 110], scr: [6, 20, 10], amber: [255, 170, 40], red: [230, 40, 30], white: [210, 212, 214], yellow: [214, 180, 40] };
  // a DDI (digital display indicator): a square bezel with five push buttons each side, the screen inside, and what
  // it shows drawn in glowing green: page is 'radar' or 'sms'
  const ddi = (mb, f, page) => {
    knob(mb, f, 0, 0, 0.25, 0.25, 0.035, CK.knob, CK.panel);
    rect(mb, f, 0, 0, 0.16, 0.16, 0.036, CK.scr, 16);
    for (let k = 0; k < 5; k++) {
      const t = (k - 2) * 0.03;
      for (const [a, u] of [[-0.105, t], [0.105, t], [t, 0.105], [t, -0.105]]) knob(mb, f, a, u, 0.017, 0.017, 0.048, CK.key, CK.keyTop);
    }
    // brightness and contrast knobs in the corners
    for (const [a, u] of [[-0.105, 0.105], [0.105, 0.105], [-0.105, -0.105], [0.105, -0.105]]) disc(mb, f, a, u, 0.011, 0.045, CK.knob, CK.knob);
    const g = (a0, u0, a1, u1, w) => glowLine(mb, f, a0, u0, a1, u1, w || 0.003, 0.0365, CK.green);
    // (the labels by the buttons: short bars)
    for (let k = 0; k < 5; k++) { const t = (k - 2) * 0.03; if (k !== 2) { g(-0.075, t, -0.058, t); g(0.058, t, 0.075, t); } g(t - 0.008, 0.07, t + 0.008, 0.07); g(t - 0.008, -0.07, t + 0.008, -0.07); }
    if (page === 'radar') {
      // the radar's B-scope: range ticks down the left, the azimuth scale along the bottom, a target, the horizon
      for (let k = 0; k < 4; k++) g(-0.05, -0.05 + k * 0.033, -0.042, -0.05 + k * 0.033);
      g(-0.05, -0.055, 0.05, -0.055); for (let k = 0; k < 5; k++) g(-0.04 + k * 0.02, -0.055, -0.04 + k * 0.02, -0.049);
      g(0.012, 0.018, 0.024, 0.018, 0.004); g(0.012, 0.026, 0.024, 0.026, 0.004);
      g(-0.03, -0.008, -0.008, -0.008); g(0.008, -0.008, 0.03, -0.008); g(-0.008, -0.008, -0.008, -0.014); g(0.008, -0.008, 0.008, -0.014);
    } else {
      // the stores page: the jet seen from above, the weapons on its stations
      g(0, 0.045, 0, -0.04, 0.004); g(-0.05, -0.002, 0.05, -0.002, 0.004); g(-0.05, -0.002, 0, 0.018); g(0.05, -0.002, 0, 0.018);
      g(-0.018, -0.035, 0.018, -0.035, 0.004);
      for (const a of [-0.044, -0.026, 0.026, 0.044]) { g(a, -0.012, a, -0.024, 0.006); }
      g(-0.03, 0.05, 0.03, 0.05); g(-0.03, -0.05, -0.005, -0.05);
    }
  };
  const cockpit = mb => {
    // the airframe seen from the seat: the nose, the LEXes, the spine, the wings, the tails and the stabilators,
    // without the canopy's glass (and nothing below the LEXes)
    const k0 = mb.n, i0 = mb.ni;
    for (const aft of [false, true]) {
      const rows = (aft ? rowsAft() : rowsFwd()).filter(s => s >= 1.6), G = toGrid(rows, aft), pf = paintFus(rows);
      grid(mb, G, { rb: breaksOf(rows, BREAKS), cb: COLB, colCreaseRow: j => creasesAt(rows[j]), mirror: true, fallback: [1, 0, 0],
        paint: (j0, j1, i0, i1) => { const p = pf(j0, j1, i0, i1); return i0 >= IDX[10] || p[1] === 3 ? null : p; } });
    }
    wing(mb); tails(mb); stabs(mb); lexFence(mb);
    // the tub's walls inside the canopy rails, down to the consoles
    const wall = [];
    for (let k = 0; k <= 8; k++) { const s = lerp(4.62, 6.45, k / 8), R = ringAt(s, s >= S_L), S = R[IDX[5]]; wall.push([s, S[1], S[0] - 0.035]); }
    for (let k = 0; k < 8; k++) {
      const a = wall[k], b = wall[k + 1];
      q4(mb, P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(b[0], 2.55, b[2] - 0.02), P(a[0], 2.55, a[2] - 0.02), [0, 0, -1], CK.tub, 0);
      // (the canopy rail along the sill)
      obox(mb, P((a[0] + b[0]) / 2, a[1] + 0.012, a[2] - 0.02), [(b[0] - a[0]) / -2 * 1.02, 0, 0], [0, 0.022, 0], [0, 0, 0.03], [64, 66, 70], 0);
    }
    mirror(mb, k0, i0);

    // the canopy's bow: the arch between the windscreen and the canopy, just inside the glass, with its three
    // rear-view mirrors; and the frame round the back of the canopy
    const arch = (s0, s1, th, col) => {
      const A = ringAt(s0, s0 >= S_L).slice(0, IDX[5] + 1), B = ringAt(s1, s1 >= S_L).slice(0, IDX[5] + 1);
      const ring = (R, s, inset) => R.map(q => { const c = [q[0], q[1]], dz = -q[0], dy = (3.0 - q[1]), l = Math.hypot(dz, dy) || 1; return P(s, q[1] + dy / l * inset, q[0] + dz / l * inset); });
      const full = R => { const r = R.slice().reverse().map(q => [-q[0], q[1]]); return r.concat(R.slice(1)); };
      const a0 = ring(full(A), s0, 0.004), a1 = ring(full(A), s0, th), b0 = ring(full(B), s1, 0.004), b1 = ring(full(B), s1, th);
      for (let k = 0; k + 1 < a0.length; k++) {
        q4(mb, a1[k], a1[k + 1], b1[k + 1], b1[k], sub(P(EYE[0], 3.0, 0), mid4(a1[k], b1[k + 1])), col, 0);
        q4(mb, a0[k], a0[k + 1], a1[k + 1], a1[k], [1, 0, 0], col, 0);
        q4(mb, b0[k], b0[k + 1], b1[k + 1], b1[k], [-1, 0, 0], col, 0);
      }
      return { a1, b1 };
    };
    const mid4 = (a, b) => mul(add(a, b), 0.5);
    arch(4.62, 4.7, 0.022, [48, 50, 54]);
    arch(6.46, 6.64, 0.05, [52, 54, 58]);
    // (the mirrors: one in the middle of the bow, one each side)
    for (const [z, tilt] of [[0, 0], [-0.3, 0.6], [0.3, -0.6]]) {
      const R = ringAt(4.67, false), q = R.reduce((b, p) => Math.abs(p[0] - Math.abs(z)) < Math.abs(b[0] - Math.abs(z)) ? p : b, R[0]);
      const f = frame(4.76, q[1] - (z ? 0.09 : 0.06), z, 0.25, tilt);
      knob(mb, f, 0, 0, 0.075, 0.03, 0.014, [40, 42, 44], [40, 42, 44]);
      rect(mb, f, 0, 0, 0.066, 0.022, 0.015, [70, 74, 86], 0);
    }

    // the glare shield: a black hood over the instrument panel, wide and nearly flat on top with a padded edge
    // toward the pilot, falling away to the sills at the sides
    const hood = [];
    for (const s of [4.3, 4.45, 4.58, 4.62]) {
      const row = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12 * 2 - 1, z = t * (s > 4.5 ? 0.47 : 0.44), y = HUDG.hood - Math.pow(Math.abs(t), 3.5) * 0.2 - (s > 4.6 ? 0.025 : 0);
        row.push(P(s, y, z));
      }
      hood.push(row);
    }
    grid(mb, hood, { paint: () => [CK.black, 0] });
    // the HUD: its body low on the glare shield, out of the line of sight through the glass, and the combiner: a
    // big upright glass (HUDG) on two thin side posts. Only the glass's thin frame is drawn, so the view through
    // it stays clear; the symbols are the game's own overlay (09b_fighter_hud.js), clipped to the same edges
    obox(mb, P(4.5, HUDG.body - 0.025, 0), [0.08, 0, 0], [0, 0.025, 0], [0, 0, 0.1], CK.black, 0);
    const gs = HUDG.s, gx = HUDG.z, gt = HUDG.top, gb = HUDG.bot, fr = [58, 72, 66];
    for (const sd of [-1, 1]) obox(mb, P(gs, (HUDG.body + gt) / 2, sd * (gx + 0.003)), [0.004, 0, 0], [0, (gt - HUDG.body) / 2, 0], [0, 0, 0.003], CK.black, 0);
    for (const y of [gt, gb]) obox(mb, P(gs, y, 0), [0.003, 0, 0], [0, 0.0018, 0], [0, 0, gx], fr, 0);
    // the up-front control under the HUD: the scratchpad and option displays, the keypad
    const uf = frame(4.6, 2.755, 0, 0.12, 0);
    knob(mb, uf, 0, 0, 0.21, 0.15, 0.02, CK.panel, CK.panel);
    rect(mb, uf, -0.02, 0.055, 0.13, 0.024, 0.021, CK.scr, 16);
    glowLine(mb, uf, -0.075, 0.055, -0.01, 0.055, 0.008, 0.0215, CK.green);
    for (let k = 0; k < 5; k++) { rect(mb, uf, 0.075, 0.055 - k * 0.026, 0.045, 0.018, 0.021, CK.scr, 16); glowLine(mb, uf, 0.06, 0.055 - k * 0.026, 0.085, 0.055 - k * 0.026, 0.005, 0.0215, CK.green); }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) knob(mb, uf, -0.065 + c * 0.03, 0.022 - r * 0.026, 0.022, 0.019, 0.03, CK.key, CK.keyTop);
    // the main instrument panel: dark grey, the two DDIs either side, the map display below the UFC
    const pf2 = frame(4.6, 2.585, 0, 0.1, 0);
    const outline = [[-0.44, 0.26], [0.44, 0.26], [0.44, 0.0], [0.2, -0.22], [-0.2, -0.22], [-0.44, 0.0]];
    poly(mb, outline.map(q => pf2(q[0], q[1], 0)), pf2.out, CK.panel, 0);
    ddi(mb, frame(4.6, 2.665, -0.215, 0.1, -0.1), 'sms');
    ddi(mb, frame(4.6, 2.665, 0.215, 0.1, 0.1), 'radar');
    // the MPCD: the colour moving map
    const mf = frame(4.64, 2.465, 0, 0.18, 0);
    knob(mb, mf, 0, 0, 0.23, 0.2, 0.03, CK.knob, CK.panel);
    rect(mb, mf, 0, 0, 0.15, 0.13, 0.031, [12, 26, 16], 16);
    for (const [a, u, w, h, col] of [[-0.04, 0.03, 0.06, 0.05, [40, 70, 30]], [0.03, -0.02, 0.07, 0.06, [60, 66, 30]], [0.04, 0.04, 0.05, 0.04, [36, 60, 40]], [-0.03, -0.04, 0.07, 0.035, [70, 60, 36]]]) rect(mb, mf, a, u, w, h, 0.0315, col, 16);
    glowLine(mb, mf, -0.075, -0.02, 0.075, 0.035, 0.006, 0.032, [40, 90, 200]);
    glowLine(mb, mf, -0.012, -0.004, 0.012, -0.004, 0.004, 0.0325, [230, 230, 230]); glowLine(mb, mf, 0, -0.016, 0, 0.012, 0.004, 0.0325, [230, 230, 230]);
    for (let k = 0; k < 5; k++) { const t = (k - 2) * 0.03; for (const [a, u] of [[-0.1, t], [0.1, t]]) knob(mb, mf, a, u, 0.016, 0.016, 0.045, CK.key, CK.keyTop); }
    // the left side of the panel: the master arm switch, the landing gear handle with its light, the jettison button
    const lf = frame(4.66, 2.585, -0.4, 0.1, -0.55);
    knob(mb, lf, 0, 0, 0.12, 0.3, 0.01, CK.panel, CK.panel);
    knob(mb, lf, 0, 0.1, 0.05, 0.03, 0.012, CK.knob, CK.knob); knob(mb, lf, 0.0, 0.11, 0.008, 0.008, 0.04, CK.grey, CK.grey);
    knob(mb, lf, -0.01, -0.02, 0.012, 0.1, 0.03, CK.white, CK.white);
    disc(mb, lf, -0.01, -0.08, 0.025, 0.06, CK.white, CK.white, 0, 10);
    disc(mb, lf, 0.035, -0.02, 0.01, 0.015, CK.red, [255, 70, 50], 16, 8);
    knob(mb, lf, 0.03, 0.04, 0.03, 0.03, 0.016, [40, 40, 40], [160, 150, 60]);
    // the right side: the caution light panel (a few lit), the standby attitude indicator, airspeed and altimeter
    const rf = frame(4.66, 2.585, 0.4, 0.1, 0.55);
    knob(mb, rf, 0, 0, 0.12, 0.3, 0.01, CK.panel, CK.panel);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) rect(mb, rf, -0.03 + c * 0.03, 0.1 - r * 0.02, 0.026, 0.015, 0.011, (r === 1 && c === 2) ? [255, 160, 40] : [34, 30, 22], (r === 1 && c === 2) ? 16 : 0);
    for (const [a, u, r] of [[0, -0.02, 0.035], [-0.03, -0.1, 0.022], [0.03, -0.1, 0.022]]) {
      disc(mb, rf, a, u, r, 0.012, CK.knob, [20, 20, 22], 0, 14);
      for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; glowLine(mb, rf, a + Math.cos(t) * r * 0.75, u + Math.sin(t) * r * 0.75, a + Math.cos(t) * r * 0.9, u + Math.sin(t) * r * 0.9, 0.002, 0.0125, [170, 170, 170]); }
    }
    rect(mb, rf, 0, -0.02 + 0.008, 0.06, 0.016, 0.0125, [40, 90, 150], 0); // (the standby horizon: sky over ground)
    rect(mb, rf, 0, -0.02 - 0.008, 0.06, 0.016, 0.0125, [80, 60, 36], 0);
    // the warning lights along the glare shield's edge: the left and right engine fire lights, the master caution
    for (const [z, col] of [[-0.3, [92, 24, 20]], [-0.24, [86, 64, 22]], [0.24, [86, 64, 22]], [0.3, [92, 24, 20]]]) {
      const f = frame(4.61, 2.85, z, 0.1, z * 0.3);
      knob(mb, f, 0, 0, 0.045, 0.026, 0.02, CK.knob, col);
    }
    // the tub: its walls, floor and the footwell in front, dark, so nothing outside shows under the panel; the
    // rudder pedals in the footwell
    const eyeP = P(EYE[0], EYE[1], 0), toEye = p => sub(eyeP, p);
    for (const sd of [-1, 1]) q4(mb, P(4.45, 2.6, sd * 0.47), P(6.5, 2.6, sd * 0.47), P(6.5, 2.15, sd * 0.47), P(4.45, 2.15, sd * 0.47), [0, 0, -sd], [52, 54, 58], 0);
    q4(mb, P(4.45, 2.15, -0.47), P(6.5, 2.15, -0.47), P(6.5, 2.15, 0.47), P(4.45, 2.15, 0.47), [0, 1, 0], [34, 35, 37], 0);
    q4(mb, P(4.45, 2.15, -0.47), P(4.45, 2.15, 0.47), P(4.45, 2.66, 0.47), P(4.45, 2.66, -0.47), toEye(P(4.45, 2.4, 0)), [30, 31, 33], 0);
    for (const sd of [-1, 1]) {
      q4(mb, P(4.45, 2.66, sd * 0.47), P(4.7, 2.66, sd * 0.47), P(4.7, 2.66, sd * 0.36), P(4.45, 2.66, sd * 0.36), [0, 1, 0], [44, 46, 50], 0);
      obox(mb, P(4.58, 2.3, sd * 0.15), [0.02, 0, 0], [0, 0.07, 0], [0, 0, 0.05], [60, 62, 66], 0);
    }
    // the lower panel between the knees, the stick on its boot, the seat's ejection handle
    q4(mb, P(4.64, 2.4, -0.2), P(4.64, 2.4, 0.2), P(5.0, 2.25, 0.18), P(5.0, 2.25, -0.18), [-1, 1.2, 0], CK.tub, 0);
    disc(mb, frame(4.96, 2.33, 0, 1.45, 0), 0, 0, 0.06, 0.05, CK.black, CK.black, 0, 10);
    strut(mb, P(4.97, 2.36, 0), P(4.94, 2.58, 0), 0.016, CK.black, 0, 8);
    obox(mb, P(4.935, 2.63, 0), [0.025, 0, 0], [0, 0.055, 0], [0, 0, 0.022], CK.black, 0);
    obox(mb, P(4.93, 2.685, 0), [0.03, 0, 0], [0, 0.012, 0], [0, 0, 0.026], CK.black, 0);
    knob(mb, frame(4.915, 2.69, 0, 0.3, 0), 0, 0.005, 0.012, 0.012, 0.012, [60, 60, 62], [60, 60, 62]);
    strut(mb, P(5.06, 2.47, -0.05), P(5.03, 2.5, 0), 0.008, CK.yellow, 0, 6); strut(mb, P(5.03, 2.5, 0), P(5.06, 2.47, 0.05), 0.008, CK.yellow, 0, 6);
    // the consoles each side: dark grey decks with black panels of knobs and switches; the throttles on the left
    for (const sd of [-1, 1]) {
      bx(mb, 4.82, 2.5, sd * 0.3, 5.9, 2.64, sd * 0.48, CK.tub, 0);
      for (let k = 0; k < 4; k++) {
        const s0 = 4.86 + k * 0.26, f = frame(s0 + 0.11, 2.641, sd * 0.39, Math.PI / 2 - 0.05, 0);
        rect(mb, f, 0, 0, 0.16, 0.22, 0.001, CK.black, 0);
        for (let q = 0; q < 3; q++) disc(mb, f, -0.04 + q * 0.04, (k % 2 ? 0.05 : -0.05), 0.011, 0.018, CK.knob, [50, 50, 52], 0, 8);
        for (let q = 0; q < 2; q++) knob(mb, f, -0.03 + q * 0.06, (k % 2 ? -0.04 : 0.05), 0.006, 0.006, 0.025, [170, 172, 174], [170, 172, 174]);
      }
    }
    for (const dz of [-0.03, 0.03]) {
      strut(mb, P(5.2, 2.66, -0.42 + dz), P(5.12, 2.76, -0.42 + dz), 0.012, CK.grey, 0, 6);
      obox(mb, P(5.1, 2.79, -0.42 + dz), [0.05, 0, 0], [0, 0.035, 0], [0, 0, 0.026], CK.black, 0);
    }
    // the ejection seat: its headbox behind the pilot's head and the frame either side
    obox(mb, P(5.52, 3.1, 0), [0.09, 0, 0], [0, 0.15, 0], [0, 0, 0.13], [40, 40, 40], 0);
    for (const sd of [-1, 1]) obox(mb, P(5.48, 2.76, sd * 0.2), [0.05, 0, 0], [0, 0.22, 0], [0, 0, 0.022], [48, 48, 50], 0);
    // (the yellow and black firing handle on top of the headbox)
    obox(mb, P(5.45, 3.26, 0), [0.03, 0, 0], [0, 0.015, 0], [0, 0, 0.1], [200, 180, 40], 0);
    obox(mb, P(5.25, 2.48, 0), [0.22, 0, 0], [0, 0.04, 0], [0, 0, 0.2], [50, 52, 48], 0);
  };

  // ---------- the photo tool's showroom (tests/fighter_photo.py) ----------
  // stands the fighter (and its stores, or the cockpit) on the ground at x, y by borrowing the first airliner:
  // its mesh is swapped for ours while the showroom is open. show(null) puts everything back.
  let saved = null;
  const show = o => {
    const jet = (game.planes || []).find(p => p.type === 'jet');
    if (!jet) return null;
    if (!o) {
      if (saved) { MESH.jet = saved.jet; MESH.jetUp = saved.jetUp; Object.assign(jet, saved.pos); saved = null; }
      return null;
    }
    if (!saved) saved = { jet: MESH.jet, jetUp: MESH.jetUp, pos: { x: jet.x, y: jet.y, z: jet.z, a: jet.a, pitch: jet.pitch, roll: jet.roll, color: jet.color } };
    flat = true;
    const mb = new MeshB(60000);
    if (o.cockpit) cockpit(mb);
    else if (o.stores === 'alone') {
      // (the four stores on their own, side by side in front of where the jet stands)
      let z = -3;
      for (const t of ['bomb', 'pod', 'rocket', 'aim9', 'nuke']) { STORE[t](mb, P(7.5, t === 'rocket' ? 1.0 : 1.6, z)); z += 2; }
    } else {
      airframe(mb, o.gear !== false);
      if (o.flame) flame(mb);
      if (o.stores) for (const st of stationsAll()) STORE[st[0]](mb, P(st[1], st[2], st[3]));
    }
    flat = false;
    const m = finish(mb);
    MESH.jet = m; MESH.jetUp = m;
    Object.assign(jet, { x: o.x, y: o.y, z: o.z || 0, a: o.a || 0, pitch: 0, roll: 0, gear: 1, v: 0, vz: 0, air: false, dead: false, color: '#ffffff' });
    return { verts: m.verts, tris: m.count / 3 };
  };

  // every station, both sides: [type, s, y, z] in metres
  const stationsAll = () => {
    const out = [];
    for (const st of stationsM()) { out.push(st); out.push([st[0], st[1], st[2], -st[3]]); }
    out.push(clStation());
    return out;
  };
  return { K, XC, C, P, toUnits, hud: HUDG, finish, airframe, show, ringAt, surfY, sideZ, lowY, wingAt, wLE, wChord, wY, IDX, STORE, flame, cockpit,
    stations: () => stationsAll().map(([type, s, y, z]) => { const u = toUnits(P(s, y, z)); return { type, x: u[0], y: u[1], z: u[2] }; }),
    nozzles: () => [-1, 1].map(sd => toUnits(P(NOZX, NOZ.y, sd * NOZ.z))),
    paint: C.top.map(v => v / 255), paintHex: '#' + C.top.map(v => v.toString(16).padStart(2, '0')).join('') };
})();

function buildFighterMesh(gear) {
  const mb = new MeshB(40000);
  STL_F18.airframe(mb, gear);
  return STL_F18.finish(mb);
}
// the afterburner plumes, in the plane's own coordinates (they start just inside the nozzle exits)
function buildFighterFlame() {
  const mb = new MeshB(4000);
  STL_F18.flame(mb);
  return STL_F18.finish(mb);
}
// the stores, each its own mesh round the point it hangs from
function buildFighterStores() {
  const out = {};
  for (const t of ['bomb', 'pod', 'rocket', 'aim9', 'nuke']) { const mb = new MeshB(3000); STL_F18.STORE[t](mb, [0, 0, 0]); out[t] = STL_F18.finish(mb); }
  return out;
}
function buildCockpitMesh() {
  const mb = new MeshB(30000);
  STL_F18.cockpit(mb);
  return STL_F18.finish(mb);
}
// the stores' stations: Sidewinders on the wingtip rails, rocket pods outboard, bombs inboard, the B61 on the centreline
const FIGHTER_STATIONS = STL_F18.stations();
const FIGHTER_EYE = STL_F18.toUnits(STL_F18.P(5.15, 3.08, 0));
// (the muzzle: the front of the gun port on top of the nose)
const FIGHTER_GUN = STL_F18.toUnits(STL_F18.P(2.03, STL_F18.surfY(2.03, 0) - 0.03, 0));
// the middle of each nozzle's exit (left, right): where the flame starts
const FIGHTER_NOZZLES = STL_F18.nozzles();
