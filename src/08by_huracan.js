// ---------- the Lamborghini Huracan STO (2021-2024) ----------
// Real size: 4549 mm long, 1945 mm wide, 1220 mm high, a 2620 mm wheelbase; tyres 245/30 R20 in front and 305/30 R20
// behind (655 and 691 mm across); tracks about 1668 and 1620 mm. On the exotics' scale (EXO_SCALE).
// The shape: a low wedge whose bonnet and front fenders are one piece (the cofango), a big black duct in the middle
// of the bonnet split by a body-colour spine, slim slanted headlights with a Y running light, a black lower front
// and a carbon splitter; a long raked windscreen to a roof over the seats with an air scoop on it, a fin running
// back from the scoop over the louvred engine cover to the big wing on two posts; a small intake ahead of each rear
// wheel; at the back slim lamps under the deck, a black mesh across the tail with the two exhausts high in it, the
// plate under them and a deep diffuser. Black ten-spoke centre-lock wheels.
// From photos (2022 STOs at Goodwood, Wikimedia Commons); guessed: the overhangs, the scoop's and fin's sizes.
exoModel('huracan', {
  ax: [11.89, -12.74], wr: 3.08, wrR: 3.25, tw: 2.3, twR: 2.87, track: [8.99, 9.05], gap: 0.5, follow: true, facet: true,
  rim: { k: 0.78, col: [30, 31, 34], n: 10, thin: true, dish: 0.25, lock: [70, 70, 74], cal: [200, 30, 30] },
  bot: [[-21.38, 3.4], [-20.8, 2.3], [-19.5, 1.35], [-16, 1.15], [17, 1.1], [19.8, 1.3], [21.0, 1.8], [21.38, 2.4]],
  top: [[-21.38, 8.9], [-21.0, 9.35], [-20, 9.5], [-17, 9.45], [-13, 9.25], [-10, 8.85], [-7, 8.3], [-3, 7.75], [2, 7.5], [6, 7.55], [9, 7.55], [12, 7.25], [16, 6.5], [19, 5.75], [20.6, 5.0], [21.38, 4.3]],
  plan: [[-21.38, 7.6], [-20.6, 8.5], [-18, 8.95], [-12.7, 9.0], [-8, 8.85], [-3, 8.55], [3, 8.6], [8, 8.8], [11.9, 8.95], [16, 8.8], [19, 8.3], [20.7, 7.5], [21.38, 6.4]],
  rcF: 1.8, rcR: 0.9, flare: 0.2, sill: 1.6, bulge: 0.1, under: 0.9,
  crown: [[-21, -0.4], [-18, -0.6], [-14, -0.6], [-9, -0.3], [-4, 0.1], [6, 0], [10, -0.4], [14, -0.55], [18, -0.45], [21, -0.2]],
  sh: [[-21, 0.7], [-10, 1.0], [0, 1.2], [10, 1.0], [16, 0.8], [21, 0.5]],
  edge: [[-21, 1.2], [-12, 1.5], [0, 1.3], [12, 1.4], [21, 1.2]],
  ym: [[-21, 5.2], [-12, 4.8], [0, 4.0], [12, 4.4], [21, 3.2]],
  scoop: [[-5.4, 0], [-6.8, 0.6], [-8.2, 0.75], [-8.9, 0]],
  hard: [-5.4],
  cab: { ws: [7.6, -1.2], rr: [-6.0, -17.0], roof: 11.3, roofR: 11.15, arc: 0.05, tum: 1.5, cr: 0.3, wsb: 0.3, rwb: 0,
    inset: [[-17, 1.5], [-9, 0.9], [-2, 0.5], [6, 0.9]] },
  roofTop: 11.5,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass, from the A pillar back to a slanting rear edge
    const dloTop = x => Math.min(railAt(x) - 0.28, base(x) + 0.3 + (x + 5.6) * 0.9);
    K.both(sd => {
      K.side(-5.9, 7.4, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-5.6, 7.1, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
    });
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
    // the tail: slim lamps under the deck's lip with a black band between, the mesh, the exhausts high in it, the
    // plate under them and the diffuser
    K.poly('rear', [[-9.0, 2.6], [9.0, 2.6], [9.1, 6.3], [7.8, 7.85], [-7.8, 7.85], [-9.1, 6.3]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.lampP('rear', [[5.0, 8.1], [8.6, 7.95], [8.9, 8.4], [5.2, 8.5]], 6, [200, 20, 24], { wrap: 0.3, bez: 0.12 });
    K.poly('rear', [[-5.2, 8.05], [5.2, 8.05], [5.2, 8.5], [-5.2, 8.5]], EXK.sat, 0, 0.08);
    for (const z of [-1.25, 1.25]) K.tip(6.6, z, 0.72, 1.0, [60, 60, 64]);
    K.plateR(4.4, 4.0, 0.9);
    K.diffuser({ x0: -17.0, w: 7.2, y0: 0.95, y1: 3.0, fins: [-4.8, -2.4, 0, 2.4, 4.8], col: EXK.cf });
    // the wing over the tail, on two posts
    K.wing({ x: -19.1, y: 10.9, c: 3.0, span: 8.6, t: 0.35, aoa: 0.12, col: EXK.cf, mat: 0, posts: [-2.4, 2.4], postAt: 0.45, postL: 1.3, postW: 0.18, plate: [1.0, 0.3, 3.3], plateCol: EXK.cf });
  },
}, [4549, 1945]);
