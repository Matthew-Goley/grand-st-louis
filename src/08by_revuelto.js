// ---------- the Lamborghini Revuelto (2023 on) ----------
// Real size: 4947 mm long, 2033 mm wide, 1160 mm high, a 2779 mm wheelbase; tyres 265/35 R20 in front and 355/25
// R21 behind (694 and 711 mm across); tracks about 1720 and 1700 mm. On the exotics' scale (EXO_SCALE).
// The shape: the Aventador's wedge made cleaner: a smooth bonnet with no vents, headlights in a slim dark strip
// along the top of each front corner with a body-colour Y running down from it round the big black corner intake,
// a black lower front; a long raked windscreen, a large side window ending in a point, the door carved into a
// huge black intake behind it split by an upright blade; at the back the V12 left open in a black bay in the engine
// cover, the two hexagonal exhausts high in the middle, thin Y-shaped tail lamps, a black tail and a tall
// diffuser. Black five twin-spoke wheels.
// From photos (2023 Revueltos at Goodwood and Hampton Court, Wikimedia Commons); guessed: the overhangs, the bay's size.
exoModel('revuelto', {
  ax: [12.91, -13.21], wr: 3.26, wrR: 3.34, tw: 2.49, twR: 3.34, track: [9.33, 9.67], gap: 0.5, follow: true, facet: true,
  rim: { k: 0.78, col: [40, 41, 45], n: 5, pairs: 0.13, thin: true, dish: 0.3, cal: [44, 44, 48] },
  bot: [[-23.25, 3.0], [-22.4, 2.0], [-20, 1.25], [19, 1.1], [21.8, 1.5], [23.25, 2.2]],
  top: [[-23.25, 8.0], [-22.7, 8.8], [-21, 9.1], [-17, 9.1], [-13, 8.95], [-8.5, 8.5], [-4, 7.95], [0, 7.6], [4, 7.45], [9, 7.35], [13, 7.1], [17, 6.25], [20.5, 5.2], [22.6, 4.4], [23.25, 3.6]],
  plan: [[-23.25, 8.6], [-21.5, 9.35], [-16, 9.55], [-13, 9.55], [-7, 9.15], [-2, 8.9], [4, 8.95], [9, 9.2], [12.9, 9.35], [17, 9.2], [20.5, 8.5], [22.4, 7.3], [23.25, 6.0]],
  rcF: 1.6, rcR: 0.9, flare: 0.25, sill: 1.6, bulge: 0.05, under: 0.9,
  crown: [[-23, -0.3], [-19, -0.6], [-14, -0.4], [-6, 0.2], [5, 0.1], [9, -0.2], [13, -0.35], [19, -0.3], [23, -0.1]],
  sh: [[-23, 0.6], [-14, 0.9], [-4, 1.1], [6, 1.0], [14, 0.8], [23, 0.5]],
  edge: [[-23, 1.1], [-14, 1.5], [-4, 1.5], [10, 1.6], [23, 1.2]],
  ym: [[-23, 5.6], [-12, 5.4], [0, 4.2], [12, 4.4], [23, 2.8]],
  scoop: [[-0.8, 0], [-2.4, 0.9], [-7.6, 1.3], [-9.0, 0.5], [-9.4, 0]],
  hard: [-1.2, 9.4],
  cab: { ws: [9.4, -1.2], rr: [-4.8, -18.8], roof: 10.6, roofR: 10.35, arc: 0.04, tum: 1.4, cr: 0.32, wsb: 0.3, rwb: 0.1,
    inset: [[-20, 1.0], [-8, 0.7], [0, 0.7], [9, 1.2]] },
  roofTop: 10.95,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass, ending in a point at the back
    const dloTop = x => Math.min(railAt(x) - 0.28, base(x) + 0.25 + (x + 7.2) * 0.65);
    K.both(sd => {
      K.side(-7.4, 9.1, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-7.1, 8.8, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.9 });
    // the engine left open: a black bay in the cover, the V12's dark intake plenum standing in it, and the small
    // upright rear window ahead of it
    K.poly('top', [[-7.4, -3.2], [-8.4, -3.8], [-17.6, -3.4], [-17.6, 3.4], [-8.4, 3.8], [-7.4, 3.2]], CK.dlo, 0, 0.07, 1, { tris: ct });
    const y = x => K.yAt(x, 0);
    K.pod([[-16.6, y(-16.6) - 0.6, y(-16.6) + 0.05, 1.6, 1.3], [-14, y(-14) - 0.6, y(-14) + 0.15, 1.8, 1.5], [-9.4, y(-9.4) - 0.6, y(-9.4) + 0.1, 1.8, 1.5], [-8.4, y(-8.4) - 0.6, y(-8.4) - 0.05, 1.5, 1.2]], 0, [70, 72, 76], 0, 0.3);
    for (const z of [-2.6, 2.6]) K.pod([[-16.8, y(-16.8) - 0.5, y(-16.8) - 0.15, 0.55], [-8.6, y(-8.6) - 0.5, y(-8.6) - 0.15, 0.55]], z, [120, 30, 30], 0, 0.3);
    K.poly('top', [[-5.0, -3.3], [-6.6, -3.4], [-6.6, 3.4], [-5.0, 3.3]], CK.gls, 3, 0.1, 1, { tris: ct });
    // the nose: the headlights' dark strips along the corners, the lens in each, the body-colour Y round the black
    // corner intakes, the black lower front and splitter, the badge
    K.lampP('top', [[22.5, 5.0], [22.1, 6.0], [19.6, 8.4], [18.8, 8.55], [21.4, 5.25]], 5, [235, 240, 250], { bez: 0.22, bezCol: EXK.sat });
    K.both(sd => K.poly('top', [[21.7, sd * 5.7], [21.2, sd * 6.5], [20.2, sd * 7.5], [19.9, sd * 7.45], [20.9, sd * 6.45]], EXK.drl, 5, 0.13));
    K.poly('front', [[-9.2, 2.6], [-8.8, 1.2], [8.8, 1.2], [9.2, 2.6], [8.4, 3.9], [6.2, 4.3], [3.2, 3.2], [-3.2, 3.2], [-6.2, 4.3], [-8.4, 3.9]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.both(sd => {
      K.poly('front', [[6.0, 4.15], [6.6, 4.0], [8.2, 2.2], [7.6, 2.2]], P, 4, 0.11, sd, { wrap: 0.3 });
      K.poly('front', [[3.6, 1.35], [8.9, 1.5], [9.1, 2.0], [3.8, 1.75]], P, 4, 0.11, sd, { wrap: 0.3 });
    });
    K.splitter({ x0: 18.5, w: 9.0, y: 0.95, t: 0.3, out: 0.45, col: EXK.cf });
    K.poly('top', carRound((u, v) => [u, v], 22.2, 0, 0.75, 0.95, 0.3, 2), [210, 180, 70], 0, 0.1);
    // the side: the huge intake behind the door with its upright blade, the door's line, the carbon sill, the mirrors
    K.both(sd => {
      K.poly('side', [[-0.6, 2.2], [-9.0, 2.05], [-9.1, 6.9], [-3.6, 7.0]], EXK.mesh, 0, 0.07, sd);
      K.poly('side', [[-5.0, 2.4], [-5.7, 2.4], [-6.0, 6.8], [-5.3, 6.8]], P, 4, 0.12, sd);
      K.poly('side', [[9.0, 2.4], [-0.6, 4.4], [-0.6, 4.65], [9.0, 2.65]], [22, 22, 24], 0, 0.08, sd);
    });
    K.doors([9.2, -0.8], q => K.YB(q) + 0.6, q => K.top(q) - 0.2);
    K.skirt({ x0: -9.0, x1: 9.2, h: 0.75, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 6.8, y: base(6.8) + 1.0, l: 1.5, h: 0.8, w: 1.7, zo: W(6.8) + 1.0, stalk: [5.6, base(5.6) + 0.2, zb(5.6) + 0.2] });
    // the tail: black below the deck, the two hexagonal exhausts high in the middle, the thin Y lamps, the plate
    // and the tall diffuser
    K.poly('rear', [[-9.2, 2.5], [9.2, 2.5], [9.4, 6.6], [8.4, 6.9], [-8.4, 6.9], [-9.4, 6.6]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.poly('rear', [[-3.4, 6.5], [3.4, 6.5], [3.6, 8.05], [-3.6, 8.05]], EXK.mesh, 0, 0.06);
    for (const z of [-1.55, 1.55]) K.hexTip(7.25, z, 2.7, 1.35, [56, 56, 60]);
    K.lampP('rear', [[3.8, 7.25], [8.8, 6.95], [9.1, 7.25], [3.9, 7.5]], 6, [210, 20, 30], { wrap: 0.25, bez: 0.1 });
    K.both(sd => K.poly('rear', [[6.8, 7.2], [7.4, 7.1], [8.7, 8.35], [8.2, 8.45]], [210, 20, 30], 6, 0.1, sd, { wrap: 0.25 }));
    K.plateR(4.6, 3.9, 0.9);
    K.diffuser({ x0: -18.0, w: 7.8, y0: 0.95, y1: 3.2, fins: [-5.6, -2.8, 0, 2.8, 5.6], col: EXK.cf });
  },
}, [4947, 2033]);
