// ---------- the Audi RS 5 Coupe (B9, 2018 on) ----------
// Real size: 4723 mm long, 1861 mm wide, 1360 mm high, a 2766 mm wheelbase; tyres 275/30 R20 (673 mm across). On the
// exotics' scale (EXO_SCALE); the tracks are set so the tyres sit just inside the flared arches.
// The shape: a front-engined two-door coupe, the plainest of the lot: a long bonnet over a wide, black honeycomb
// grille with the four rings and big black intakes either side of it, slim headlights with a line of running
// light; flared arches over the wheels (the quattro blisters) and a crease along the side; a roof arching down to
// a short boot (below). Five twin-spoke wheels.
// The tail: the boot lid runs back nearly flat to a small lip on its trailing edge, kicked up a little, and its back
// face drops nearly upright under it; the lid's shut lines run along the deck and down its face either side, then
// round in a wide U under the plate. The tail lamps are long wedges along the shoulder, deepest at the corner (where
// they run a little way round onto the haunch to a point) and tapering to a point on the lid: a smoked red lens with
// a light bar along its top, a lit block at the outer end and an angled line under it. The four rings sit over the
// plate on the lid, the RS 5 badge low on its left. Under the lid the bumper is body colour with a ledge across its
// top; low down a black diffuser across the whole tail, a bright strip along its top stepping up over each corner's
// housing, small red reflectors over the corners, and the two big flat oval tips in those housings.
// The front and sides from memory of the car and Audi's published numbers; the tail from photos (Wikimedia Commons:
// "2017 Audi RS 5 Coupe Rear.jpg" and "2017 Audi RS 5 Quattro Rear.jpg" from the left rear quarter, lamps lit in
// the second; "Audi RS5 Coupe (ABA-F5DECF) rear.jpg" and "Audi RS5 Coupe (3BA-F5DECF) rear.jpg" from the right rear
// quarter). No straight-on photo of the B9 coupe's back was found, so guessed: the overhangs, the exact heights of
// the lamps, plate and lid's lower edge, the tips' spacing, and the diffuser's strakes.
exoModel('rs5', {
  ax: [13.36, -12.64], wr: 3.16, tw: 2.59, track: [8.6, 8.6], gap: 0.55, follow: true, crease: true,
  rim: { k: 0.74, col: [52, 54, 58], n: 5, pairs: 0.13, dish: 0.2, cal: [200, 30, 30] },
  bot: [[-22.2, 2.3], [-22.0, 1.7], [-21.2, 1.45], [-19.5, 1.6], [-15, 1.5], [17, 1.5], [20.5, 1.6], [21.7, 2.0], [22.2, 2.8]],
  top: [[-22.2, 9.25], [-22.0, 9.62], [-21.5, 9.5], [-20.5, 9.38], [-17, 9.3], [-12, 9.2], [-6, 9.0], [0, 8.8], [6, 8.7], [11, 8.6], [15, 8.3], [19, 7.9], [21.6, 7.4], [22.2, 6.8]],
  plan: [[-22.2, 7.9], [-21.6, 8.35], [-18, 8.55], [-12.6, 8.55], [-8, 8.4], [0, 8.3], [8, 8.4], [13.4, 8.5], [18, 8.35], [21, 7.9], [22.2, 7.0]],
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
    // ---- the tail (see the header) ----
    // the lip on the boot lid's trailing edge, kicking up a little across the lid's width
    const yl = x => K.yAt(x, 0);
    K.pod([[-21.3, yl(-21.3) - 0.25, yl(-21.3) - 0.02, 5.5], [-21.9, yl(-21.9) - 0.25, yl(-21.9) + 0.1, 5.55], [-22.25, yl(-22.1) - 0.3, yl(-22.1) + 0.14, 5.6]], 0, P, 4, 0.3, { smooth: true });
    // the boot lid's shut lines along the deck, from the rear window's corners back to the lip
    K.both(sd => K.poly('top', [[-15.9, sd * 5.9], [-22.1, sd * 5.75], [-22.1, sd * 5.85], [-15.9, sd * 6.0]], CK.dlo, 0, 0.06, 1, { step: 0.4 }));
    // and down its back face either side, round its lower corners and across under the plate (a wide U)
    const lidY = 6.05, lidZ = 5.7, lr = 0.9, sl = pts => K.poly('rear', pts, CK.dlo, 0, 0.06, 1, { wrap: 0.2 });
    K.both(sd => {
      sl([[sd * lidZ, lidY + lr], [sd * lidZ, 9.4], [sd * (lidZ + 0.09), 9.4], [sd * (lidZ + 0.09), lidY + lr]]);
      const arc = []; for (let k = 0; k <= 6; k++) { const an = k / 6 * Math.PI / 2; arc.push([sd * (lidZ - lr + Math.sin(an) * lr), lidY + lr - Math.cos(an) * lr]); }
      const inn = []; for (let k = 6; k >= 0; k--) { const an = k / 6 * Math.PI / 2; inn.push([sd * (lidZ - lr + Math.sin(an) * (lr - 0.09)), lidY + lr - Math.cos(an) * (lr - 0.09)]); }
      K.poly('rear', arc.concat(inn), CK.dlo, 0, 0.06, 1, { wrap: 0.2 });
    });
    sl([[-(lidZ - lr), lidY], [lidZ - lr, lidY], [lidZ - lr, lidY + 0.09], [-(lidZ - lr), lidY + 0.09]]);
    // the bumper's ledge under the lid: a shadow line right across
    K.poly('rear', [[-7.6, 5.45], [7.6, 5.45], [7.6, 5.62], [-7.6, 5.62]], shadeRGB(P, 0.62), 4, 0.05, 1, { wrap: 0.45 });
    // the tail lamps: long wedges along the shoulder, deepest at the corner and tapering to a point on the lid, a
    // smoked red lens (lit only in its light graphics, material 6) with the light bar along its top, the lit block at the outer end and the angled line under it
    const lens = [[3.3, 8.27], [5.2, 8.43], [7.9, 8.58], [8.15, 8.2], [8.0, 7.55], [6.6, 7.55], [5.0, 7.87]];
    K.lampP('rear', lens, 0, [44, 9, 12], { wrap: 0.6, bez: 0.12 });
    K.both(sd => {
      K.poly('rear', [[3.7, 8.25], [7.8, 8.47], [7.8, 8.29], [3.7, 8.17]], [255, 70, 70], 6, 0.13, sd, { wrap: 0.6 });
      K.poly('rear', [[7.0, 7.9], [7.95, 7.9], [7.95, 8.37], [7.0, 8.35]], [240, 40, 44], 6, 0.13, sd, { wrap: 0.6 });
      K.poly('rear', [[5.2, 7.93], [7.1, 7.77], [7.1, 7.85], [5.2, 8.01]], [230, 34, 40], 6, 0.13, sd, { wrap: 0.6 });
      // (and the lamp running a little way round onto the haunch, to a point)
      K.poly('side', [[-22.0, 7.6], [-22.0, 8.6], [-20.9, 8.6], [-20.3, 8.5], [-21.3, 8]], [44, 9, 12], 0, 0.1, sd);
      K.poly('side', [[-22.0, 8.3], [-22.0, 8.48], [-20.6, 8.52], [-20.6, 8.44]], [200, 20, 28], 6, 0.12, sd);
    });
    K.lamps.rear = [6.4, 8.15];
    // the four rings over the plate, the plate on the lid, the RS 5 badge low on its left
    for (let k = 0; k < 4; k++) { const z = -0.84 + k * 0.56, ring = []; for (let i = 0; i < 14; i++) { const an = i / 14 * TAU; ring.push([z + Math.cos(an) * 0.37, 8.25 + Math.sin(an) * 0.37]); } K.poly('rear', ring, CK.chr, 3, 0.12, 1); K.poly('rear', K.grow(ring, -0.09), shadeRGB(P, 0.9), 4, 0.14, 1); }
    K.plateR(7.05, 4.9, 1.05);
    K.poly('rear', K.rr(-3.75, 6.6, 1.1, 0.26, 0.06, 1), CK.chr, 3, 0.1, 1);
    K.poly('rear', K.rr(-4.45, 6.6, 0.3, 0.26, 0.05, 1), [210, 24, 30], 0, 0.12, 1);
    // low down: the black diffuser across the whole tail, a bright strip along its top that steps up over each
    // tailpipe's housing in the corners, the reflectors over the corners and the two big oval tips
    const ey = z => { const a = Math.abs(z); return a < 4.5 ? 3.0 : a < 5.0 ? lerp(3.0, 3.4, (a - 4.5) / 0.5) : a < 7.3 ? 3.4 : lerp(3.4, 2.9, (a - 7.3) / 0.6); };
    const zs = []; for (let z = -7.9; z <= 7.91; z += 0.25) zs.push(Math.round(z * 100) / 100);
    K.poly('rear', zs.map(z => [z, 1.2]).concat(zs.slice().reverse().map(z => [z, ey(z)])), EXK.sat, 0, 0.07, 1, { wrap: 0.45 });
    K.poly('rear', zs.map(z => [z, ey(z)]).concat(zs.slice().reverse().map(z => [z, ey(z) + 0.15])), CK.chr, 3, 0.09, 1, { wrap: 0.45 });
    K.both(sd => K.poly('rear', [[5.6, 3.75], [7.4, 3.75], [7.4, 3.92], [5.6, 3.92]], [150, 12, 18], 0, 0.08, sd, { wrap: 0.45 }));
    for (const z of [-6.05, 6.05]) {
      K.poly('rear', K.rr(z, 2.35, 2.6, 1.45, 0.5, 2), EXK.mesh, 0, 0.1, 1, { wrap: 0.3 });
      K.tip(2.35, z, 0.55, 1.95, [196, 198, 204]);
    }
    K.diffuser({ x0: -19.0, w: 4.4, y0: 1.25, y1: 2.7, fins: [-3.0, -1.5, 0, 1.5, 3.0], col: EXK.sat });
  },
}, [4723, 1861]);
