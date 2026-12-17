// ---------- the Audi RS 5 Coupe (B9, 2018 on) ----------
// Real size: 4723 mm long, 1861 mm wide, 1360 mm high, a 2766 mm wheelbase; tyres 275/30 R20 (673 mm across). On the
// exotics' scale (EXO_SCALE); the tracks are set so the tyres sit just inside the flared arches.
// The shape: a front-engined two-door coupe, the plainest of the lot: a long bonnet over a wide, black honeycomb
// grille with the four rings and big black intakes either side of it, slim headlights with a line of running
// light; flared arches over the wheels (the quattro blisters) and a crease along the side; a roof arching down to
// a short boot with a lip spoiler; wide tail lamps, a black diffuser and the two big oval exhausts in its corners.
// Five twin-spoke wheels.
// From memory of the car and Audi's published numbers (no photo came through); guessed: the overhangs.
exoModel('rs5', {
  ax: [13.36, -12.64], wr: 3.16, tw: 2.59, track: [8.6, 8.6], gap: 0.55, follow: true, crease: true,
  rim: { k: 0.74, col: [52, 54, 58], n: 5, pairs: 0.13, dish: 0.2, cal: [200, 30, 30] },
  bot: [[-22.2, 3.0], [-21.6, 2.0], [-19.5, 1.6], [-15, 1.5], [17, 1.5], [20.5, 1.6], [21.7, 2.0], [22.2, 2.8]],
  top: [[-22.2, 8.2], [-21.8, 9.0], [-20.5, 9.3], [-17, 9.3], [-12, 9.2], [-6, 9.0], [0, 8.8], [6, 8.7], [11, 8.6], [15, 8.3], [19, 7.9], [21.6, 7.4], [22.2, 6.8]],
  plan: [[-22.2, 7.6], [-21.5, 8.3], [-18, 8.55], [-12.6, 8.55], [-8, 8.4], [0, 8.3], [8, 8.4], [13.4, 8.5], [18, 8.35], [21, 7.9], [22.2, 7.0]],
  rcF: 1.6, rcR: 1.6, flare: 0.3, sill: 2.2, bulge: 0.15, under: 1.0,
  crown: 0.35,
  sh: [[-22, 1.0], [-12, 1.4], [0, 1.4], [12, 1.4], [22, 1.0]],
  edge: [[-22, 1.4], [0, 1.5], [22, 1.4]],
  ym: [[-22, 6.2], [-12, 6.0], [0, 5.4], [12, 5.8], [22, 5.0]],
  cab: { ws: [8.6, 1.4], rr: [-8.8, -15.8], roof: 12.4, roofR: 11.9, arc: 0.22, tum: 1.6, railDrop: 0.45, cr: 0.4, wsb: 0.3, rwb: 0.25,
    inset: [[-15, 1.0], [0, 0.8], [9, 0.9]] },
  roofTop: 12.78,
  more(K) {
    const { P, ct, base, zb, W, YB, top } = K;
    K.glass({ spans: [[0, 0]], noDlo: true, pz: 1.0, cz: 1.0 });
    // the frameless door window and the quarter window behind the B pillar, its back edge running down to a point
    K.win([[8.3, 8.6], [1.4, 12.8], [-3.2, 12.8], [-3.2, 8.8]], { lift: 0.32 });
    K.win([[-3.9, 8.8], [-3.9, 12.8], [-6.4, 12.8], [-10.0, 9.2]], { lift: 0.32 });
    // the single-frame grille: black honeycomb under a dark frame, the four rings on it
    const grille = [[-4.0, 2.7], [4.0, 2.7], [5.4, 4.0], [5.1, 6.5], [-5.1, 6.5], [-5.4, 4.0]];
    K.poly('front', K.grow(grille, 0.22), [60, 62, 66], 0, 0.06, 1);
    K.poly('front', grille, EXK.mesh, 0, 0.1, 1);
    for (let k = 0; k < 4; k++) { const z = -1.65 + k * 1.1, ring = []; for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; ring.push([z + Math.cos(an) * 0.6, 5.6 + Math.sin(an) * 0.6]); } K.poly('front', ring, CK.chr, 3, 0.13); K.poly('front', K.grow(ring, -0.16), EXK.mesh, 0, 0.15); }
    // the intakes either side, the headlights with their line of running light, the lip
    K.both(sd => {
      K.poly('front', [[5.9, 2.0], [8.4, 2.0], [8.7, 4.4], [6.2, 3.7]], EXK.mesh, 0, 0.07, sd, { wrap: 0.35 });
      K.poly('front', [[6.2, 6.75], [8.4, 6.6], [8.4, 6.8], [6.2, 6.95]], EXK.drl, 5, 0.14, sd, { wrap: 0.5 });
    });
    K.lampP('front', [[5.6, 6.3], [8.3, 6.0], [8.6, 6.55], [5.9, 7.05]], 3, [140, 146, 156], { wrap: 0.5, bez: 0.18 });
    K.lamps.front = [7.1, 6.6];
    K.splitter({ x0: 19.5, w: 7.8, y: 1.4, t: 0.2, out: 0.2, col: EXK.sat });
    // the side: the crease along it, the door and its handle, the black sill, the mirrors
    K.both(sd => K.side(-20.6, 20.6, q => top(q) - 1.45, q => top(q) - 1.3, shadeRGB(P, 0.8), 4, 0.04, sd, null, 1.0, 1));
    K.doors([9.0, -3.4], q => YB(q) + 0.5, q => top(q) - 0.2);
    K.handles([-1.8], q => top(q) - 1.0);
    K.sill(q => YB(q) + 0.7, -8.6, 9.4);
    K.mirrorX({ x: 7.8, y: base(7.8) + 0.9, l: 1.7, h: 1.1, w: 2.1, zo: W(7.8) + 1.6, stalk: [7.2, base(7.2) + 0.4, zb(7.2) + 0.1] });
    // the tail: the lip spoiler, the wide lamps, the plate, the black diffuser and its two big oval exhausts
    K.wing({ x: -20.6, y: K.yAt(-20.6, 0) - 0.12, c: 1.2, span: 6.4, t: 0.22, aoa: 0.25, col: P, mat: 4 });
    K.lampP('rear', [[3.6, 7.9], [8.0, 7.6], [8.5, 8.5], [3.8, 8.6]], 6, [200, 20, 24], { wrap: 0.5, bez: 0.16 });
    K.plateR(5.6, 4.4, 1.0);
    K.poly('rear', [[-8.0, 2.4], [8.0, 2.4], [8.2, 4.0], [-8.2, 4.0]], EXK.mesh, 0, 0.06, 1, { wrap: 0.15 });
    for (const z of [-6.0, 6.0]) K.tip(3.1, z, 0.7, 1.6, [180, 180, 186]);
    K.diffuser({ x0: -19.0, w: 4.6, y0: 1.4, y1: 2.6, fins: [-2.4, 0, 2.4], col: EXK.sat });
  },
}, [4723, 1861]);
