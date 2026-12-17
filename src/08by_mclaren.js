// ---------- the McLaren 765LT (2020-2022) ----------
// Real size: 4600 mm long, 1930 mm wide, 1193 mm high, a 2670 mm wheelbase; tyres 245/35 R19 in front and 305/30
// R20 behind (654 and 691 mm across); tracks about 1674 and 1629 mm. On the exotics' scale (EXO_SCALE).
// The shape: smooth and rounded, a low snout with the headlights deep in dark eye sockets that sweep up from the
// lower corners, two small nostrils in the bonnet, a carbon splitter right across; a teardrop glasshouse, narrow
// at the back, under a carbon roof, the doors hollowed into a dark scoop behind the side glass that runs back to
// the rear haunch; the longtail: the deck ends in a full-width body-colour spoiler, the tail black with a mesh, the
// four exhausts in a square high in the middle, thin C-shaped lamps in the corners and a huge diffuser. Black
// ten-spoke wheels.
// From photos (765LTs in Denver and New York, and a showroom one, Wikimedia Commons); guessed: the overhangs.
exoModel('mclaren', {
  ax: [12.13, -12.97], wr: 3.07, wrR: 3.25, tw: 2.3, twR: 2.87, track: [9.02, 9.09], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.78, col: [30, 31, 34], n: 5, pairs: 0.11, thin: true, dish: 0.25, cal: [220, 90, 30] },
  bot: [[-21.62, 3.2], [-21.0, 2.2], [-19.5, 1.3], [-16, 1.15], [17, 1.05], [19.8, 1.25], [21.0, 1.7], [21.62, 2.5]],
  top: [[-21.62, 8.5], [-21.0, 9.0], [-19.5, 9.1], [-16, 9.0], [-12, 8.8], [-8, 8.4], [-4, 7.8], [0, 7.4], [4, 7.3], [8, 7.3], [12.1, 7.0], [16, 6.4], [19, 5.6], [21.0, 4.7], [21.62, 3.9]],
  plan: [[-21.62, 7.4], [-20.8, 8.5], [-18, 8.95], [-13, 9.0], [-8, 8.8], [-3, 8.45], [3, 8.5], [8, 8.75], [12.1, 8.9], [16, 8.7], [19, 8.1], [20.8, 7.2], [21.62, 6.0]],
  rcF: 2.0, rcR: 1.0, flare: 0.2, sill: 1.6, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.2], [-17, -0.4], [-12, -0.3], [-6, 0.2], [6, 0.1], [10, -0.1], [15, -0.2], [21, -0.1]],
  sh: [[-21, 0.7], [-10, 1.1], [0, 1.2], [10, 1.0], [21, 0.6]],
  edge: [[-21, 1.4], [-12, 1.8], [0, 1.5], [12, 1.7], [21, 1.4]],
  ym: [[-21, 5.4], [-12, 4.8], [0, 4.2], [12, 4.4], [21, 3.0]],
  scoop: [[0.6, 0], [-1.6, 0.7], [-6.0, 1.0], [-8.4, 0.5], [-9.4, 0]],
  cab: { ws: [7.4, -1.8], rr: [-6.6, -15.6], roof: 10.95, roofR: 10.7, arc: 0.1, tum: 2.2, cr: 0.45, wsb: 0.4, rwb: 0.2,
    inset: [[-16, 2.4], [-8, 1.4], [0, 0.8], [7, 1.0]], roofCol: EXK.cf },
  roofTop: 11.25,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass, its back curving round into the glazed buttress behind it
    const dloTop = x => Math.min(railAt(x) - 0.28, base(x) + 0.3 + (x + 6.2) * 0.8);
    K.both(sd => {
      K.side(-6.5, 7.2, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-6.2, 6.9, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // the engine cover: a mesh vent over the engine, and the small rear window
    K.poly('top', [[-10.4, -2.6], [-14.4, -2.4], [-14.4, 2.4], [-10.4, 2.6]], EXK.mesh, 0, 0.08, 1, { tris: ct });
    K.poly('top', [[-6.8, -2.8], [-9.6, -2.8], [-9.6, 2.8], [-6.8, 2.8]], CK.gls, 3, 0.1, 1, { tris: ct });
    // the nose: the eye sockets with the slim headlights along their tops, the nostrils, the black lower front and
    // splitter, the badge
    K.both(sd => {
      K.poly('front', [[3.6, 3.3], [5.6, 2.75], [8.3, 3.5], [8.9, 4.5], [8.3, 5.3], [5.2, 4.65]], EXK.mesh, 0, 0.07, sd, { wrap: 0.45 });
      K.poly('front', [[5.0, 4.35], [8.2, 4.95], [8.2, 5.12], [5.0, 4.52]], EXK.drl, 5, 0.12, sd, { wrap: 0.45 });
      K.poly('front', [[6.0, 3.3], [7.6, 3.6], [7.6, 3.9], [6.0, 3.65]], [235, 120, 30], 0, 0.12, sd, { wrap: 0.45 });
      K.poly('top', [[19.8, sd * 1.15], [18.0, sd * 1.5], [18.2, sd * 2.25], [20.0, sd * 1.75]], CK.dlo, 0, 0.08);
    });
    K.lamps.front = [6.6, 4.7];
    K.poly('front', [[-7.6, 1.2], [7.6, 1.2], [7.2, 2.6], [3.6, 2.9], [-3.6, 2.9], [-7.2, 2.6]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.splitter({ x0: 17.0, w: 8.4, y: 0.95, t: 0.28, out: 0.55, col: EXK.cf });
    K.poly('top', carRound((u, v) => [u, v], 20.2, 0, 0.5, 1.2, 0.2, 2), [200, 202, 206], 3, 0.1);
    // the side: the dark scoop through the door, the carbon sill and its blade ahead of the rear wheel, the mirrors
    K.both(sd => {
      K.poly('side', [[0.4, 5.6], [-6.4, 5.1], [-7.6, 6.4], [-7.2, 7.3], [-0.8, 7.0]], EXK.mesh, 0, 0.07, sd);
      K.poly('side', [[-4.0, 2.2], [-9.2, 2.1], [-9.3, 3.6], [-6.4, 3.4]], EXK.cf, 0, 0.08, sd);
    });
    K.doors([7.8], q => K.YB(q) + 0.6, q => K.top(q) - 0.3);
    K.skirt({ x0: -8.8, x1: 8.4, h: 0.7, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 6.2, y: base(6.2) + 0.95, l: 1.5, h: 0.85, w: 1.8, zo: W(6.2) + 1.2, stalk: [5.6, base(5.6) + 0.25, zb(5.6) + 0.2], stalkCol: EXK.cf });
    // the tail: the black mesh across it, the C lamps in its corners, the four exhausts in a square, the plate, the
    // diffuser and the longtail spoiler across the top
    K.poly('rear', [[-9.0, 2.6], [9.0, 2.6], [9.2, 7.2], [8.4, 8.1], [-8.4, 8.1], [-9.2, 7.2]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.lampP('rear', [[5.4, 8.25], [8.7, 8.05], [8.75, 8.3], [5.5, 8.5]], 6, [210, 20, 30], { wrap: 0.3, bez: 0 });
    K.lampP('rear', [[8.35, 6.4], [8.85, 6.4], [8.85, 8.1], [8.35, 8.1]], 6, [210, 20, 30], { wrap: 0.3, bez: 0 });
    for (const z of [-0.85, 0.85]) for (const yy of [5.7, 6.95]) K.tip(yy, z, 0.52, 1.0, [150, 140, 130]);
    K.plateR(3.9, 4.0, 0.9);
    K.diffuser({ x0: -17.0, w: 7.6, y0: 0.95, y1: 3.0, fins: [-5.0, -2.5, 0, 2.5, 5.0], col: EXK.cf });
    K.wing({ x: -18.6, y: K.yAt(-18.6, 0) - 0.05, c: 3.3, span: 8.6, t: 0.26, aoa: 0.24, col: P, mat: 4, plate: [0.5, 0.2, 3.3], plateCol: P });
  },
}, [4600, 1930]);
