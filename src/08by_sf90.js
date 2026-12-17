// ---------- the Ferrari SF90 Stradale (2019 on) ----------
// Real size: 4710 mm long, 1972 mm wide, 1186 mm high, a 2650 mm wheelbase; tyres 255/35 R20 in front and 315/30
// R20 behind (687 and 697 mm across); tracks about 1679 and 1652 mm. On the exotics' scale (EXO_SCALE).
// The shape: smooth and taut, a low nose with a body-colour bridge over one wide black intake, the headlights slim
// slits in the corners joined by a dark line across the front of the bonnet, the badge on the bonnet; a black roof,
// a dark intake high on each rear fender behind the side glass; at the back a raised lip across the tail, two pairs
// of lamps in the upper corners joined by a dark band, the two exhausts high either side of the middle, the plate
// between them and a black diffuser below. Black five twin-spoke wheels.
// From photos (2021 and 2022 SF90s in the US and London, Wikimedia Commons); guessed: the overhangs.
exoModel('sf90', {
  ax: [12.18, -12.74], wr: 3.23, wrR: 3.28, tw: 2.4, twR: 2.96, track: [9.09, 9.24], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.76, col: [38, 39, 43], n: 5, pairs: 0.12, dish: 0.3, cal: [210, 30, 30] },
  bot: [[-22.14, 3.4], [-21.4, 2.2], [-19.5, 1.3], [-16, 1.15], [17, 1.05], [20, 1.25], [21.5, 1.7], [22.14, 2.4]],
  top: [[-22.14, 8.6], [-21.6, 9.2], [-20, 9.25], [-16, 9.2], [-12, 9.0], [-8, 8.5], [-4, 7.85], [0, 7.4], [4, 7.3], [8, 7.3], [12.2, 7.15], [16, 6.45], [19.5, 5.4], [21.5, 4.4], [22.14, 3.6]],
  plan: [[-22.14, 7.8], [-21.3, 8.8], [-18, 9.1], [-12.7, 9.05], [-8, 8.85], [-3, 8.55], [3, 8.6], [8, 8.8], [12.2, 8.95], [16, 8.75], [19.5, 8.1], [21.3, 7.1], [22.14, 5.8]],
  rcF: 2.0, rcR: 1.0, flare: 0.25, sill: 1.6, bulge: 0.15, under: 1.0,
  crown: [[-22, -0.2], [-18, -0.3], [-12, -0.2], [-6, 0.2], [6, 0.1], [10, -0.2], [15, -0.3], [21, -0.2]],
  sh: [[-22, 0.7], [-10, 1.1], [0, 1.2], [10, 1.0], [22, 0.6]],
  edge: [[-22, 1.4], [-12, 1.8], [0, 1.5], [12, 1.7], [22, 1.4]],
  ym: [[-22, 5.2], [-12, 4.8], [0, 4.2], [12, 4.4], [22, 3.0]],
  cab: { ws: [7.8, -1.4], rr: [-6.0, -15.8], roof: 10.8, roofR: 10.55, arc: 0.1, tum: 1.8, cr: 0.4, wsb: 0.35, rwb: 0.2,
    inset: [[-16, 1.8], [-8, 1.2], [0, 0.7], [7, 1.0]], roofCol: EXK.cf },
  roofTop: 11.15,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass ending in a point, and the dark intake high on the rear fender behind it
    const dloTop = x => Math.min(railAt(x) - 0.28, base(x) + 0.3 + (x + 5.6) * 0.8);
    K.both(sd => {
      K.side(-5.9, 7.6, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-5.6, 7.3, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
      K.poly('side', [[-5.8, 7.9], [-10.2, 8.4], [-10.0, 9.0], [-6.4, 8.85]], EXK.mesh, 0, 0.08, sd);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // the engine cover's dark middle between the buttresses, and the small rear window
    K.poly('top', [[-8.2, -2.4], [-15.2, -2.2], [-15.2, 2.2], [-8.2, 2.4]], EXK.sat, 0, 0.08, 1, { tris: ct });
    K.poly('top', [[-6.3, -2.6], [-7.8, -2.6], [-7.8, 2.6], [-6.3, 2.6]], CK.gls, 3, 0.1, 1, { tris: ct });
    // the nose: the slim headlights, the dark line across the bonnet's front joining them, the badge, the wide black
    // intake under the body-colour bridge, the splitter
    K.lampP('front', [[4.6, 3.95], [8.3, 4.4], [8.65, 4.8], [4.8, 4.32]], 5, null, { wrap: 0.5, bez: 0.16 });
    K.poly('top', [[21.3, -4.8], [20.95, -4.8], [20.95, 4.8], [21.3, 4.8]], CK.dlo, 0, 0.08);
    K.poly('top', [[20.2, -0.45], [19.2, -0.4], [19.2, 0.4], [20.2, 0.45]], [240, 200, 40], 0, 0.1);
    K.poly('front', [[-7.8, 2.4], [-7.2, 1.3], [7.2, 1.3], [7.8, 2.4], [7.0, 3.1], [-7.0, 3.1]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.splitter({ x0: 17.5, w: 8.2, y: 0.95, t: 0.26, out: 0.4, col: EXK.cf });
    // the side: the doors, a crease rising along the lower door, the carbon sill, the mirrors on black stalks
    K.doors([7.6, -5.4], q => K.YB(q) + 0.6, q => K.top(q) - 0.3);
    K.both(sd => K.poly('side', [[7.6, 2.4], [-5.4, 3.5], [-5.4, 3.7], [7.6, 2.6]], [60, 14, 18], 0, 0.08, sd));
    K.skirt({ x0: -8.6, x1: 8.2, h: 0.7, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 6.4, y: base(6.4) + 0.95, l: 1.4, h: 0.9, w: 1.8, zo: W(6.4) + 1.2, stalk: [5.8, base(5.8) + 0.25, zb(5.8) + 0.2], stalkCol: EXK.sat });
    // the tail: the lip across it, the two pairs of lamps and the dark band joining them, the exhausts, the plate,
    // the black diffuser with its red reflectors
    K.wing({ x: -20.6, y: K.yAt(-20.6, 0) - 0.15, c: 1.9, span: 7.2, t: 0.3, aoa: 0.22, col: P, mat: 4 });
    K.poly('rear', [[-6.2, 7.8], [6.2, 7.8], [6.2, 8.2], [-6.2, 8.2]], EXK.sat, 0, 0.08);
    for (const z of [6.7, 8.3]) K.lampP('rear', carRound((u, v) => [u, v], z, 8.0, 1.35, 0.85, 0.35, 2), 6, [200, 20, 24], { wrap: 0.3, bez: 0.14 });
    for (const z of [-2.5, 2.5]) K.tip(6.0, z, 0.72, 1.0, [40, 40, 44]);
    K.plateR(4.8, 4.0, 0.9);
    K.poly('rear', [[-9.0, 2.6], [9.0, 2.6], [9.2, 4.1], [-9.2, 4.1]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.both(sd => K.poly('rear', [[6.2, 3.3], [8.0, 3.3], [8.0, 3.55], [6.2, 3.55]], [200, 20, 24], 0, 0.1, sd));
    K.diffuser({ x0: -17.5, w: 7.4, y0: 0.95, y1: 3.0, fins: [-5.0, -2.5, 0, 2.5, 5.0], col: EXK.cf });
  },
}, [4710, 1972]);
