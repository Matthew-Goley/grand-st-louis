// ---------- the Lamborghini Revuelto (2023 on) ----------
// Real size: 4947 mm long, 2033 mm wide, 1160 mm high, a 2779 mm wheelbase; tyres 265/35 R20 in front and 355/25
// R21 behind (694 and 711 mm across); tracks about 1720 and 1700 mm. On the exotics' scale (EXO_SCALE).
// The shape: the Aventador's wedge made cleaner: a smooth bonnet with no vents, headlights in a slim dark strip
// along the top of each front corner with a body-colour Y running down from it round the big black corner intake,
// a black lower front; a long raked windscreen, a large side window ending in a point, the door carved into a
// huge black intake behind it split by an upright blade; at the back the V12 left open in a black bay in the engine
// cover, the tail below, black five twin-spoke wheels.
// The tail: the deck runs back past the bay to a sharp body-colour lip right across (the active wing lies in it, its
// outline a shut line across the deck, a low ridge down its middle), and the back is set in under it. High in the
// middle under the lip the two exhausts, each a wide flat hexagon, stand out of a dark housing of two hexagons run
// together. Either side of them a deep dark recess under the lip holds the tail lamp: a thin red line running out
// from the exhausts that forks at its outer end, one arm rising to the top corner and one running on to the side (the
// Y), with a dark slot below it. Under that a band of body colour across the whole back, then black: honeycomb mesh
// in the middle with the plate in it and the Lamborghini lettering over it, black low round the corners from the
// rear wheels. Under it all the big diffuser stands out behind the tail: a black shelf across the top, a floor, and
// four tall fins like shark's teeth (the outer two the tallest, reaching back past the shelf), a red light between
// the middle ones.
// From photos (2023 Revueltos at Goodwood and Hampton Court for the car; for the tail, Wikimedia Commons'
// "2023 Lamborghini Revuelto Rear.jpg" (Goodwood, orange, rear quarter), "Rear view of Green Lamborghini
// Revuelto.jpg" (nearly straight from behind) and the EV LIFE KOBE 2026 rear three-quarter and rear views, the
// latter from above, for the bay, the lip and the exhausts); guessed: the overhangs, the bay's size, how far the
// tail is set in under the lip, the fins' exact count and rake, the heights read off photos taken at an angle.
exoModel('revuelto', {
  ax: [12.91, -13.21], wr: 3.26, wrR: 3.34, tw: 2.49, twR: 3.34, track: [9.33, 9.67], gap: 0.5, follow: true, facet: true,
  rim: { k: 0.78, col: [40, 41, 45], n: 5, pairs: 0.13, thin: true, dish: 0.3, cal: [44, 44, 48] },
  bot: [[-23.25, 5.0], [-23.1, 4.0], [-22.8, 3.0], [-22.3, 2.2], [-21.2, 1.6], [-20, 1.25], [19, 1.1], [21.8, 1.5], [23.25, 2.2]],
  top: [[-23.25, 8.75], [-22.9, 8.98], [-21, 9.1], [-17, 9.1], [-13, 8.95], [-8.5, 8.5], [-4, 7.95], [0, 7.6], [4, 7.45], [9, 7.35], [13, 7.1], [17, 6.25], [20.5, 5.2], [22.6, 4.4], [23.25, 3.6]],
  plan: [[-23.25, 8.6], [-21.5, 9.35], [-16, 9.55], [-13, 9.55], [-7, 9.15], [-2, 8.9], [4, 8.95], [9, 9.2], [12.9, 9.35], [17, 9.2], [20.5, 8.5], [22.4, 7.3], [23.25, 6.0]],
  rcF: 1.6, rcR: 0.9, flare: 0.25, sill: 1.6, bulge: 0.05, under: 0.9,
  crown: [[-23, -0.3], [-19, -0.6], [-14, -0.4], [-6, 0.2], [5, 0.1], [9, -0.2], [13, -0.35], [19, -0.3], [23, -0.1]],
  sh: [[-23, 0.6], [-14, 0.9], [-4, 1.1], [6, 1.0], [14, 0.8], [23, 0.5]],
  edge: [[-23, 1.1], [-14, 1.5], [-4, 1.5], [10, 1.6], [23, 1.2]],
  ym: [[-23, 5.6], [-12, 5.4], [0, 4.2], [12, 4.4], [23, 2.8]],
  scoop: [[-0.8, 0], [-2.4, 0.9], [-7.6, 1.3], [-9.0, 0.5], [-9.4, 0]],
  hard: [-1.2, 9.4],
  cab: { ws: [10.4, 3.8], rr: [-4.2, -20.2], roof: 10.55, roofR: 10.35, arc: 0.12, tum: 1.4, cr: 0.3, wsb: 0.25, rwb: 0.1, railDrop: 0.35,
    inset: [[-20, 1.0], [-8, 0.7], [0, 0.6], [10, 1.0]] },
  roofTop: 10.9,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass: its front edge the A pillar behind the windscreen, its back the pillar or point it ends in
    K.win([[9.4, 6.9], [2.8, 10.9], [-2.0, 10.9], [1.6, 7.0]]);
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
    // ---- the tail (see the header) ----
    // the wing's outline on the deck: a shut line across it and down each side to the lip, and the low ridge down
    // the middle of the deck to the lip
    const sl = pts => K.poly('top', pts, CK.dlo, 0, 0.06, 1, { step: 0.25 });
    sl([[-20.95, -7.6], [-21.15, 0], [-20.95, 7.6], [-20.85, 7.6], [-21.05, 0], [-20.85, -7.6]]);
    K.both(sd => sl([[-23.15, sd * 7.85], [-20.9, sd * 7.6], [-20.9, sd * 7.7], [-23.15, sd * 7.95]]));
    K.pod([-18.2, -20, -22, -23.1].map(x => [x, y(x) - 0.4, y(x) + (x < -22.5 ? 0.1 : 0.16), 1.1, 0.5]), 0, P, 4, 0.5, { smooth: true });
    // black below the body-colour band, from corner to corner, and low along each side from the rear wheel back
    K.poly('rear', [[-8.0, 1.9], [8.0, 1.9], [8.4, 3.0], [8.4, 5.25], [-8.4, 5.25], [-8.4, 3.0]], EXK.sat, 0, 0.06, 1, { wrap: 0.2 });
    K.both(sd => K.poly('side', [[-16.6, 1.3], [-21.2, 1.65], [-22.6, 2.4], [-23.1, 4.6], [-20.5, 3.4], [-17.4, 2.5]], EXK.sat, 0, 0.07, sd));
    // the honeycomb mesh in the middle, the Lamborghini lettering over it and the plate in it
    K.poly('rear', [[-3.9, 2.25], [3.9, 2.25], [4.3, 2.7], [4.3, 4.7], [-4.3, 4.7], [-4.3, 2.7]], EXK.mesh, 0, 0.09, 1);
    for (let k = 0; k < 6; k++) { const yy = 2.55 + k * 0.38; K.poly('rear', [[-4.1, yy], [4.1, yy], [4.1, yy + 0.06], [-4.1, yy + 0.06]], [40, 40, 44], 0, 0.1, 1); }
    K.poly('rear', carRound((u, v) => [u, v], 0, 4.92, 2.6, 0.2, 0.1, 1), CK.chr, 3, 0.11);
    K.plateR(4.0, 4.3, 0.95);
    // the lamps' deep dark recesses under the lip, either side of the exhausts, a slot under each
    K.both(sd => {
      K.poly('rear', [[3.6, 6.75], [5.0, 6.55], [8.4, 6.2], [8.9, 6.9], [8.9, 8.55], [3.6, 8.55]], EXK.mesh, 0, 0.07, sd, { wrap: 0.3 });
      K.poly('rear', [[4.6, 5.75], [7.9, 5.55], [8.3, 5.85], [4.8, 6.05]], EXK.mesh, 0, 0.08, sd, { wrap: 0.3 });
    });
    // the Y lamps: the line out from the exhausts, the arm rising to the top corner and the arm running on to the side
    K.lamps.rear = [6.4, 7.55];
    K.both(sd => {
      const red = [214, 22, 30];
      K.poly('rear', [[3.9, 7.48], [7.3, 7.42], [7.3, 7.66], [3.9, 7.7]], red, 6, 0.12, sd, { wrap: 0.3 });
      K.poly('rear', [[7.0, 7.45], [8.7, 8.2], [8.75, 8.45], [7.0, 7.68]], red, 6, 0.12, sd, { wrap: 0.3 });
      K.poly('rear', [[7.0, 7.42], [8.85, 7.2], [8.85, 7.42], [7.0, 7.62]], red, 6, 0.12, sd, { wrap: 0.3 });
    });
    // the exhausts: two wide flat hexagons, each standing out of its own hexagonal housing, the two run together,
    // high in the middle under the lip
    K.poly('rear', [[-3.0, 6.55], [3.0, 6.55], [3.75, 7.5], [3.0, 8.5], [-3.0, 8.5], [-3.75, 7.5]], EXK.sat, 0, 0.06, 1);
    for (const z of [-1.8, 1.8]) {
      K.pod([[-23.55, 6.65, 8.45, 1.85, 1.85], [-22.6, 6.6, 8.5, 1.85, 1.85]], z, EXK.sat, 0, 0.95);
      K.hexTip(7.55, z, 3.3, 1.35, [60, 60, 64]);
    }
    // the diffuser: a floor and a black shelf across the top standing out behind the tail, four tall fins like
    // shark's teeth between them (reaching back past the shelf), a red light between the middle two
    K.pod([[-23.6, 0.95, 1.25, 6.6], [-18.0, 0.95, 1.25, 6.6]], 0, EXK.cf, 0, 0.2);
    K.pod([[-23.5, 2.85, 3.15, 7.2], [-22.4, 2.85, 3.15, 7.4]], 0, EXK.sat, 0, 0.3);
    K.pod([[-23.45, 2.5, 2.85, 6.4], [-21.6, 1.75, 2.1, 6.4], [-19.0, 1.25, 1.5, 6.2]], 0, EXK.cf, 0, 0.2);
    for (const [z, h] of [[-5.0, 1], [-2.3, 0.85], [2.3, 0.85], [5.0, 1]]) K.pod([[-24.2, 1.2, 1.2 + 0.4 * h, 0.14], [-23.5, 1.2, 1.2 + 2.4 * h, 0.14], [-22.9, 1.2, 1.2 + 3.4 * h, 0.14], [-21.0, 1.2, 1.9, 0.14], [-19.0, 1.2, 1.4, 0.14]], z, EXK.cf2, 0, 0.3);
    K.poly('rear', [[-1.5, 2.05], [1.5, 2.05], [1.5, 2.35], [-1.5, 2.35]], [214, 22, 30], 6, 0.12);
  },
}, [4947, 2033]);
