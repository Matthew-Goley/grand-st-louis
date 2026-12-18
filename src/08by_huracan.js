// ---------- the Lamborghini Huracan STO (2021-2024) ----------
// Real size: 4549 mm long, 1945 mm wide, 1220 mm high, a 2620 mm wheelbase; tyres 245/30 R20 in front and 305/30 R20
// behind (655 and 691 mm across); tracks about 1668 and 1620 mm. On the exotics' scale (EXO_SCALE).
// The shape: a low wedge whose bonnet and front fenders are one piece (the cofango), a big black duct in the middle
// of the bonnet split by a body-colour spine, slim slanted headlights with a Y running light, a black lower front
// and a carbon splitter; a long raked windscreen to a roof over the seats with an air scoop on it, a fin running
// back from the scoop over the louvred engine cover to the big wing on two posts; a small intake ahead of each rear
// wheel; the tail (below). Black ten-spoke centre-lock wheels.
// The tail: the deck runs back to a sharp lip and the back stands nearly upright under it, its foot brought down
// low. Under the lip it is black from corner to corner: a dark slot with the thin third brake light, the silver
// Lamborghini script in the middle over a strip of honeycomb mesh; at each corner a slim lamp tucked under the lip,
// deepest at the outside and pointed at its inner end, wrapping round onto the haunch, with a deep angular vent under
// it. Below that the big honeycomb mesh in a gloss black frame that runs across its top and then down and out in a
// band to the bottom corners, so the mesh widens as it goes down and the haunches' paint comes down outside the frame
// in a sharp wedge to black lower corners (a slot there where the rear wheel's air leaves, and black low along the
// side behind the wheel); the two big round tailpipes high in the mesh's outer corners, each in a thick dark ring;
// the plate low on the black bar under the mesh; a diffuser with fins hanging below. The wing on two posts over it.
// From photos (2022 STOs at Goodwood, Wikimedia Commons); the back from 2022_Lamborghini_Huracan_STO_Rear.jpg,
// 2022_Lamborghini_Huracan_STO_yellow_rear.jpg and Sto_huracan_rear.jpg (rear quarters),
// Lamborghini_Huracán_STO_(7BA-ZFDGFB)_rear.jpg (close up) and Lamborghini_Huracán_STO_Coupé_(rear).jpg (straight
// from behind, measured for every height and width). Guessed: the overhangs, the scoop's and fin's sizes, how far
// the lamps wrap round, the diffuser's depth and its fins (seen only at their ends), the mesh's cells (rows of light).
exoModel('huracan', {
  ax: [11.89, -12.74], wr: 3.08, wrR: 3.25, tw: 2.3, twR: 2.87, track: [8.99, 9.05], gap: 0.5, follow: true, facet: true,
  rim: { k: 0.78, col: [30, 31, 34], n: 10, thin: true, dish: 0.25, lock: [70, 70, 74], cal: [200, 30, 30] },
  bot: [[-21.38, 2.0], [-21.1, 1.75], [-20.2, 1.4], [-18.5, 1.2], [-16, 1.15], [17, 1.1], [19.8, 1.3], [21.0, 1.8], [21.38, 2.4]],
  top: [[-21.38, 8.65], [-21.3, 9.3], [-20.9, 9.45], [-20, 9.5], [-17, 9.45], [-13, 9.25], [-10, 8.85], [-7, 8.3], [-3, 7.75], [2, 7.5], [6, 7.55], [9, 7.55], [12, 7.25], [16, 6.5], [19, 5.75], [20.6, 5.0], [21.38, 4.3]],
  plan: [[-21.38, 7.6], [-20.6, 8.5], [-18, 8.95], [-12.7, 9.0], [-8, 8.85], [-3, 8.55], [3, 8.6], [8, 8.8], [11.9, 8.95], [16, 8.8], [19, 8.3], [20.7, 7.5], [21.38, 6.4]],
  rcF: 1.8, rcR: 0.9, flare: 0.2, sill: 1.6, bulge: 0.1, under: 0.9,
  crown: [[-21, -0.4], [-18, -0.6], [-14, -0.6], [-9, -0.3], [-4, 0.1], [6, 0], [10, -0.4], [14, -0.55], [18, -0.45], [21, -0.2]],
  sh: [[-21, 0.7], [-10, 1.0], [0, 1.2], [10, 1.0], [16, 0.8], [21, 0.5]],
  edge: [[-21, 1.2], [-12, 1.5], [0, 1.3], [12, 1.4], [21, 1.2]],
  ym: [[-21, 5.2], [-12, 4.8], [0, 4.0], [12, 4.4], [21, 3.2]],
  scoop: [[-5.4, 0], [-6.8, 0.6], [-8.2, 0.75], [-8.9, 0]],
  hard: [-5.4],
  cab: { ws: [9.0, 2.0], rr: [-5.8, -18.6], roof: 11.05, roofR: 10.85, arc: 0.15, tum: 1.3, cr: 0.3, wsb: 0.25, rwb: 0, railDrop: 0.35,
    inset: [[-17, 1.3], [-9, 0.8], [-2, 0.4], [8, 0.8]] },
  roofTop: 11.47,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass: its front edge the A pillar behind the windscreen, its back the pillar or point it ends in
    K.win([[8.6, 7.1], [2.0, 11.4], [-1.0, 11.4], [-5.4, 8.2], [-5.0, 7.6]]);
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.9 });
    // the engine cover: louvres either side of the fin, and the small window behind the seats
    K.louvres(-8.6, -15.8, 1.0, 4.6, 7, CK.dlo, ct);
    K.poly('top', [[-6.1, -3.4], [-7.2, -3.6], [-7.2, 3.6], [-6.1, 3.4]], CK.gls, 3, 0.1, 1, { tris: ct });
    // the roof scoop and the fin running back from it to the wing
    const y = x => K.yAt(x, 0);
    K.pod([[-7.6, y(-7.6) - 0.3, y(-7.6) + 0.3, 0.55], [-6.2, y(-6.2) - 0.3, y(-6.2) + 0.72, 1.0], [-4.2, y(-4.2) - 0.3, y(-4.2) + 0.85, 1.12], [-3.5, y(-3.5) - 0.3, y(-3.5) + 0.78, 1.08]], 0, P, 4, 0.4, { smooth: true });
    carQuad(K.mb, [-3.47, y(-3.5) + 0.1, -0.85], [-3.47, y(-3.5) + 0.1, 0.85], [-3.47, y(-3.5) + 0.66, 0.85], [-3.47, y(-3.5) + 0.66, -0.85], [1, 0, 0], CK.dlo, 0);
    const fin = [-19.6, -17, -14, -11, -8.4, -7.4].map(x => [x, y(x) - 0.25, y(x) + lerp(0.55, 0.95, (x + 19.6) / 12.2), 0.14, 0.1]);
    K.pod(fin, 0, P, 4, 0.3);
    // the bonnet's duct, split by the spine, a vent at the foot of each A pillar, and the badge
    K.both(sd => {
      K.poly('top', [[14.6, sd * 1.3], [10.4, sd * 1.6], [10.0, sd * 5.0], [12.0, sd * 5.5], [14.2, sd * 3.6]], CK.dlo, 0, 0.07);
      K.poly('top', [[10.2, sd * 6.4], [8.6, sd * 6.7], [8.6, sd * 7.6], [9.8, sd * 7.5]], CK.dlo, 0, 0.07);
    });
    K.poly('top', carRound((u, v) => [u, v], 20.4, 0, 0.7, 0.8, 0.3, 2), [210, 180, 70], 0, 0.1);
    // the headlights, each with the Y of its running light
    K.lampP('front', [[5.0, 4.7], [8.0, 5.35], [8.7, 5.7], [8.3, 5.95], [5.2, 5.15]], 5, null, { wrap: 0.45, bez: 0.16 });
    K.both(sd => K.poly('front', [[5.6, 4.95], [7.6, 5.4], [7.6, 5.55], [5.6, 5.1]], EXK.drl, 5, 0.13, sd, { wrap: 0.45 }));
    // the black lower front with its three intakes, body-colour blades across the outer ones, the splitter
    K.poly('front', [[-9.0, 2.6], [-8.6, 1.15], [8.6, 1.15], [9.0, 2.6], [8.2, 3.9], [6.4, 4.2], [3.0, 3.3], [-3.0, 3.3], [-6.4, 4.2], [-8.2, 3.9]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.both(sd => K.poly('front', [[3.6, 2.3], [8.9, 2.75], [8.9, 3.1], [3.8, 2.65]], P, 4, 0.11, sd, { wrap: 0.3 }));
    K.splitter({ x0: 16.5, w: 8.6, y: 0.95, t: 0.28, out: 0.5, col: EXK.cf });
    // the side: the intake ahead of the rear wheel, the doors, the carbon sill, the mirrors
    K.both(sd => K.poly('side', [[-5.4, 3.2], [-8.75, 2.3], [-8.8, 5.0]], EXK.mesh, 0, 0.07, sd));
    K.doors([8.2, -5.2], q => K.YB(q) + 0.6, q => K.top(q) - 0.2);
    K.skirt({ x0: -8.6, x1: 8.4, h: 0.8, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 6.6, y: base(6.6) + 0.85, l: 1.5, h: 0.85, w: 1.8, zo: W(6.6) + 1.3, stalk: [6.1, base(6.1) + 0.25, zb(6.1) + 0.2] });
    // ---- the tail (see the header) ----
    // under the deck's lip, black from lamp to lamp: a dark slot with the third brake light's thin line in it, the
    // silver Lamborghini script in the middle and a strip of honeycomb mesh under it
    K.poly('rear', [[-8.0, 5.8], [8.0, 5.8], [8.3, 7.4], [8.2, 8.55], [-8.2, 8.55], [-8.3, 7.4]], EXK.sat, 0, 0.06, 1, { wrap: 0.3 });
    K.poly('rear', [[-3.1, 8.3], [3.1, 8.3], [3.1, 8.4], [-3.1, 8.4]], [120, 24, 28], 6, 0.1);
    K.poly('rear', [[-1.1, 7.16], [1.1, 7.16], [1.22, 7.3], [1.1, 7.44], [-1.1, 7.44], [-1.22, 7.3]], [168, 170, 176], 3, 0.12);
    K.poly('rear', [[-4.4, 6.1], [4.4, 6.1], [4.4, 6.88], [-4.4, 6.88]], EXK.mesh, 0, 0.09);
    // the tail lamps: a slim lens tucked under the lip at each corner, deepest at the outside and pointed at its inner
    // end, wrapping round onto the haunch; under each a deep angular vent
    K.lampP('rear', [[4.75, 7.95], [6.2, 7.75], [7.7, 7.35], [8.25, 7.55], [8.1, 8.3], [4.9, 8.12]], 6, [190, 22, 28], { wrap: 0.5, bez: 0.1 });
    K.both(sd => K.poly('rear', [[4.4, 7.12], [7.75, 7.15], [7.85, 6.6], [7.1, 5.95], [5.0, 5.75], [4.4, 6.3]], [6, 6, 7], 0, 0.1, sd, { wrap: 0.35 }));
    K.both(sd => K.poly('rear', [[5.2, 6.35], [6.9, 6.55], [7.2, 6.85], [5.4, 6.55]], [150, 18, 24], 6, 0.12, sd, { wrap: 0.35 }));
    // the gloss black frame round the big mesh: across under the mesh strip, then down and out to the bottom
    // corners in a band, the haunches' paint coming down outside it to the lower corners
    K.poly('rear', [[-6.95, 2.0], [6.95, 2.0], [7.0, 3.05], [4.9, 5.85], [4.45, 6.05], [-4.45, 6.05], [-4.9, 5.85], [-7.0, 3.05]], EXK.cf, 0, 0.08, 1, { wrap: 0.3 });
    // the honeycomb mesh inside it, widening as it goes down, rows of its cells catching the light
    const mw = y => lerp(6.4, 4.45, clamp((y - 3.7) / 2, 0, 1)) - 0.1;
    K.poly('rear', [[-6.35, 3.35], [6.35, 3.35], [6.4, 3.7], [4.45, 5.7], [-4.45, 5.7], [-6.4, 3.7]], EXK.mesh, 0, 0.1, 1, { wrap: 0.3 });
    for (let k = 0; k < 6; k++) { const yy = 3.55 + k * 0.35; K.poly('rear', [[-mw(yy), yy], [mw(yy), yy], [mw(yy + 0.06), yy + 0.06], [-mw(yy + 0.06), yy + 0.06]], [32, 32, 35], 0, 0.11, 1, { wrap: 0.3 }); }
    // the lower corners under the paint: black, with a slot where the air from the rear wheel leaves
    K.both(sd => K.poly('rear', [[7.0, 2.0], [8.6, 2.0], [8.7, 3.55], [7.0, 3.1]], EXK.sat, 0, 0.08, sd, { wrap: 0.5 }));
    K.both(sd => K.poly('side', [[-16.3, 1.3], [-21.0, 2.05], [-21.0, 3.5], [-19.6, 3.55], [-17.4, 3.2]], EXK.sat, 0, 0.07, sd));
    K.both(sd => K.poly('side', [[-17.6, 1.9], [-20.4, 2.35], [-20.4, 3.15], [-18.3, 2.9]], [6, 6, 7], 0, 0.09, sd));
    // the two big round tailpipes, high in the mesh's outer corners, each in a thick dark ring
    for (const z of [-4.0, 4.0]) {
      K.poly('rear', carRound((u, v) => [u, v], z, 4.3, 2.05, 2.05, 1.0, 3), [22, 22, 24], 0, 0.13);
      K.tip(4.3, z, 0.74, 1.0, [104, 102, 98]);
    }
    // the plate low in the middle of the black bar under the mesh
    K.plateR(2.75, 4.0, 1.0);
    // the diffuser under it all, fins hanging down across it
    K.diffuser({ x0: -17.0, w: 7.4, y0: 0.95, y1: 1.95, out: 0.3, fins: [-5.6, -3.3, 0, 3.3, 5.6], col: EXK.cf });
    // the wing over the tail, on two posts
    K.wing({ x: -19.1, y: 10.9, c: 3.0, span: 8.6, t: 0.35, aoa: 0.12, col: EXK.cf, mat: 0, posts: [-4.0, 4.0], postAt: 0.45, postL: 1.3, postW: 0.18, plate: [1.0, 0.3, 3.3], plateCol: EXK.cf });
  },
}, [4549, 1945]);
