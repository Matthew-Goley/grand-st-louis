// ---------- the McLaren 765LT (2020-2022) ----------
// Real size: 4600 mm long, 1930 mm wide, 1193 mm high, a 2670 mm wheelbase; tyres 245/35 R19 in front and 305/30
// R20 behind (654 and 691 mm across); tracks about 1674 and 1629 mm. On the exotics' scale (EXO_SCALE).
// The shape: smooth and rounded, a low snout with the headlights deep in dark eye sockets that sweep up from the
// lower corners, two small nostrils in the bonnet, a carbon splitter right across; a teardrop glasshouse, narrow
// at the back, under a carbon roof, the doors hollowed into a dark scoop behind the side glass that runs back to
// the rear haunch; the longtail (below). Black ten-spoke wheels.
// The tail (the longtail): a body-colour spoiler blade across the end of the deck, its trailing edge kicked up and
// standing a little out past the tail, the haunches' paint turning down over the corners past its ends; under it
// the top half of the tail is gloss black filled with honeycomb mesh: the slim smoked lamps under the spoiler's ends,
// thin at the inside and wider at the corners, and the four titanium tailpipes in a row high in the middle, in a
// carbon surround. Below, a band of paint with the McLaren script, then a black opening: the plate in the middle,
// honeycomb panels either side, a slim red reflector under each. The paint carried down in the lower corners outside
// the diffuser, with outlets in them and on the sides behind the rear wheels, the arches' carbon trailing blades,
// and a huge carbon diffuser jutting back past the bumper, its roof ramping up, eight strakes.
// From photos (765LTs in Denver and New York, and a showroom one, Wikimedia Commons; for the tail McLaren_765LT_IMG_3931
// from the rear quarter, McLaren_765LT_in_Boblingen_01 straight from behind and _02 from the side); guessed: the
// overhangs, the spoiler's height, how far the diffuser juts back.
exoModel('mclaren', {
  ax: [12.13, -12.97], wr: 3.07, wrR: 3.25, tw: 2.3, twR: 2.87, track: [9.02, 9.09], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.78, col: [30, 31, 34], n: 5, pairs: 0.11, thin: true, dish: 0.25, cal: [220, 90, 30] },
  bot: [[-21.62, 2.6], [-21.3, 2.1], [-20.2, 1.4], [-19.5, 1.3], [-16, 1.15], [17, 1.05], [19.8, 1.25], [21.0, 1.7], [21.62, 2.5]],
  top: [[-21.62, 8.45], [-21.3, 8.9], [-20.4, 9.08], [-19.5, 9.1], [-16, 9.0], [-12, 8.8], [-8, 8.4], [-4, 7.8], [0, 7.4], [4, 7.3], [8, 7.3], [12.1, 7.0], [16, 6.4], [19, 5.6], [21.0, 4.7], [21.62, 3.9]],
  plan: [[-21.62, 7.9], [-21.1, 8.6], [-20.2, 8.85], [-18, 8.95], [-13, 9.0], [-8, 8.8], [-3, 8.45], [3, 8.5], [8, 8.75], [12.1, 8.9], [16, 8.7], [19, 8.1], [20.8, 7.2], [21.62, 6.0]],
  rcF: 2.0, rcR: 1.0, flare: 0.2, sill: 1.6, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.2], [-17, -0.4], [-12, -0.3], [-6, 0.2], [6, 0.1], [10, -0.1], [15, -0.2], [21, -0.1]],
  sh: [[-21, 0.7], [-10, 1.1], [0, 1.2], [10, 1.0], [21, 0.6]],
  edge: [[-21, 1.4], [-12, 1.8], [0, 1.5], [12, 1.7], [21, 1.4]],
  ym: [[-21, 5.4], [-12, 4.8], [0, 4.2], [12, 4.4], [21, 3.0]],
  scoop: [[0.6, 0], [-1.6, 0.7], [-6.0, 1.0], [-8.4, 0.5], [-9.4, 0]],
  cab: { ws: [9.0, 1.8], rr: [-6.2, -16.0], roof: 10.85, roofR: 10.6, arc: 0.12, tum: 1.6, cr: 0.3, wsb: 0.3, rwb: 0.25, railDrop: 0.35,
    inset: [[-16, 1.8], [-8, 1.0], [0, 0.5], [7, 0.8]], roofCol: EXK.cf },
  roofTop: 11.21,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass: its front edge the A pillar behind the windscreen, its back the pillar or point it ends in
    K.win([[8.6, 7.1], [1.8, 11.3], [-2.4, 11.3], [-4.6, 8.6], [-3.6, 7.4]]);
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
    // ---- the tail (see the header) ----
    // the longtail spoiler: a body-colour blade across the deck's end, its trailing edge kicked up and standing a
    // little out past the tail; past its ends the paint of the haunches turns down over the corners to the lamps
    const wy = K.yAt(-19.3, 0) - 0.08;
    K.wing({ x: -19.3, y: wy, c: 2.65, span: 7.7, t: 0.38, aoa: 0.2, col: P, mat: 4 });
    // under it, gloss black from the spoiler down to the bumper (its top corners rounded down under the paint's
    // turn), filled with the honeycomb mesh
    K.poly('rear', [[-7.4, 5.75], [7.4, 5.75], [7.8, 6.2], [7.85, 7.0], [7.2, 7.85], [6.0, 8.3], [5.0, 8.45], [-5.0, 8.45], [-6.0, 8.3], [-7.2, 7.85], [-7.85, 7.0], [-7.8, 6.2]], EXK.sat, 0, 0.06, 1, { wrap: 0.3 });
    K.poly('rear', [[-7.1, 5.9], [7.1, 5.9], [7.75, 6.3], [7.8, 6.95], [-7.8, 6.95], [-7.75, 6.3]], EXK.mesh, 0, 0.09, 1, { wrap: 0.3 });
    K.poly('rear', [[-2.6, 6.95], [2.6, 6.95], [2.6, 8.2], [-2.6, 8.2]], EXK.mesh, 0, 0.09, 1);
    // the tail lamps: slim smoked blades under the spoiler's ends, thin at the inside and wider at the corner
    K.lampP('rear', [[2.7, 7.2], [5.6, 7.55], [7.15, 7.75], [7.75, 7.2], [6.6, 6.98], [2.7, 7.0]], 6, [206, 24, 32], { wrap: 0.3, bez: 0.1 });
    K.lamps.rear = [6.2, 7.2];
    // the four titanium tailpipes in a row, high in the middle, in a carbon surround standing out of the mesh
    K.pod([[-21.9, 6.38, 7.5, 2.15], [-21.1, 6.38, 7.5, 2.15]], 0, EXK.cf, 0, 0.45);
    for (const z of [-1.5, -0.5, 0.5, 1.5]) K.tip(6.94, z, 0.4, 1.0, [158, 146, 132], 0.02);
    // the McLaren script on the paint over the plate
    K.poly('rear', [[-1.05, 5.42], [1.05, 5.42], [1.05, 5.6], [-1.05, 5.6]], [196, 198, 202], 3, 0.1);
    // the lower opening: the plate on a black recess in the middle, honeycomb panels either side, a slim red
    // reflector under each
    K.poly('rear', [[-5.2, 3.95], [5.2, 3.95], [5.85, 5.2], [-5.85, 5.2]], EXK.sat, 0, 0.07, 1, { wrap: 0.1 });
    K.both(sd => K.poly('rear', [[2.55, 4.05], [5.15, 4.05], [5.7, 5.1], [2.55, 5.1]], EXK.mesh, 0, 0.1, sd, { wrap: 0.1 }));
    K.plateR(4.6, 4.2, 0.95);
    K.both(sd => K.poly('rear', [[2.9, 3.58], [5.0, 3.58], [5.15, 3.76], [2.9, 3.76]], [196, 20, 28], 0, 0.1, sd, { wrap: 0.1 }));
    // the outlets in the lower corners, and on the side behind the rear wheel, with the arch's carbon trailing blade
    K.both(sd => {
      K.poly('rear', [[6.4, 2.75], [7.5, 2.7], [7.9, 3.05], [7.85, 3.7], [6.7, 3.55]], EXK.mesh, 0, 0.08, sd, { wrap: 0.3 });
      K.poly('side', [[-18.0, 2.2], [-20.6, 2.35], [-21.1, 2.8], [-20.7, 3.5], [-18.4, 3.25]], EXK.mesh, 0, 0.08, sd);
      // (the blade a crescent hugging the arch's back edge, from the sill up to the haunch)
      const arc = y => [K.D.ax[1] - Math.sqrt(Math.max(0, 15.2 - (y - 3.25) * (y - 3.25))) - 0.3, y];
      K.ribbon([1.8, 2.6, 3.4, 4.2, 5.0, 5.7].map(arc), t => lerp(0.62, 0.3, t), EXK.cf, 0, 0.08, sd);
    });
    // the bumper's corners: paint carried down outside the diffuser nearly to the ground
    K.both(sd => K.pod([[-21.85, 1.4, 2.9, 0.32, 0.5], [-21.0, 1.3, 2.9, 0.5, 0.6], [-19.6, 1.3, 2.4, 0.55]], sd * 7.35, P, 4, 0.5, { smooth: true }));
    // the diffuser: a carbon floor out well past the tail, its roof ramping up toward the back, and eight strakes
    K.pod([[-22.5, 0.95, 1.2, 6.6], [-17.5, 0.95, 1.2, 6.6]], 0, EXK.cf, 0, 0.2);
    K.pod([[-22.5, 2.5, 2.8, 6.6], [-21.0, 1.85, 2.15, 6.6], [-18.6, 1.22, 1.45, 6.6]], 0, EXK.cf, 0, 0.2);
    for (const z of [-5.6, -3.9, -2.2, -0.7, 0.7, 2.2, 3.9, 5.6]) K.pod([[-22.55, 1.18, 2.52, 0.06], [-21.0, 1.18, 1.88, 0.06], [-18.8, 1.18, 1.3, 0.06]], z, EXK.cf, 0, 0.3);
  },
}, [4600, 1930]);
