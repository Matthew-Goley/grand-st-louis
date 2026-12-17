// ---------- the Lamborghini Aventador SVJ (LP 770-4, 2018-2021) ----------
// Real size: 4943 mm long, 2098 mm wide, 1136 mm high, a 2700 mm wheelbase; tyres 255/30 ZR20 in front and
// 355/25 ZR21 behind (661 and 711 mm across); tracks 1720 and 1680 mm. All on the exotics' scale (EXO_SCALE).
// The shape: a flat wedge from a knife-edge nose up a long straight hood and an even longer, steeply raked
// windscreen to a low roof over the seats, then the louvred engine cover running gently down to a high, square
// tail. A narrow cabin set well in from wide hips, the front fenders a little proud of the hood. Big black intakes
// in the bumper corners and a black splitter; headlights in a slim Y along the top of each front corner; the side
// carved in ahead of the rear wheel into the lower intake, with the shoulder intake (airbox) behind the side glass;
// the ALA wing on two posts over the tail; Y tail lamps in the corners of a black hexagon mesh, the two exhausts
// high in the middle and a deep diffuser. Centre-lock forged wheels.
// What was guessed: the overhangs (from photos), the hood's dip between the fenders, the scoops' depth.
exoModel('svj', {
  ax: [12.73, -12.65], wr: 3.11, wrR: 3.34, tw: 2.4, twR: 3.34, track: [9.28, 9.56], gap: 0.5, follow: true, facet: true,
  rim: { k: 0.8, col: [52, 54, 58], n: 5, pairs: 0.12, thin: true, dish: 0.35, lock: [200, 170, 60], cal: [230, 190, 40] },
  bot: [[-23.23, 3.1], [-22, 2.0], [-19.5, 1.25], [19, 1.15], [21.8, 1.6], [23.23, 2.5]],
  top: [[-23.23, 7.9], [-22.7, 8.7], [-21, 8.95], [-17, 8.95], [-12.6, 8.9], [-8.5, 8.55], [-4, 8.05], [0, 7.75], [4, 7.45], [8.5, 7.15], [12.7, 6.85], [17, 5.8], [20.5, 4.6], [22.6, 3.7], [23.23, 3.2]],
  plan: [[-23.23, 9.1], [-21.5, 9.6], [-16, 9.86], [-12.6, 9.86], [-7, 9.4], [-2, 9.1], [4, 9.15], [9, 9.4], [12.7, 9.55], [17, 9.35], [20.5, 8.6], [22.4, 7.2], [23.23, 5.6]],
  rcF: 1.6, rcR: 0.8, flare: 0.25, sill: 1.6, bulge: 0.05, under: 0.9,
  crown: [[-23, -0.3], [-19, -0.7], [-14, -0.4], [-6, 0.2], [5, 0.1], [9, -0.3], [13, -0.5], [19, -0.4], [23, -0.1]],
  sh: [[-23, 0.6], [-14, 0.9], [-4, 1.1], [6, 1.0], [14, 0.8], [23, 0.5]],
  edge: [[-23, 1.1], [-14, 1.5], [-4, 1.5], [10, 1.6], [23, 1.2]],
  ym: [[-23, 5.6], [-12, 5.4], [0, 4.2], [12, 4.4], [23, 2.8]],
  scoop: [[-1.6, 0], [-3.2, 0.9], [-7.2, 1.3], [-8.4, 0.6], [-8.9, 0]],
  hard: [-2.6, 9.0],
  cab: { ws: [8.8, -1.0], rr: [-4.6, -19.6], roof: 10.68, roofR: 10.42, arc: 0.04, tum: 1.4, cr: 0.35, wsb: 0.3, rwb: 0.1,
    inset: [[-20, 1.0], [-8, 0.7], [0, 0.7], [9, 1.2]] },
  roofTop: 11.0,
  more(K) {
    const { mb, P, xF, xR, top, ct, base, railAt } = K;
    // the side glass: from the A pillar back to a slanting rear edge (the narrow C pillar behind it), its top
    // following the roof's rail
    const dloTop = x => Math.min(railAt(x) - 0.28, base(x) + 0.25 + (x + 6.8) * 0.6);
    K.both(sd => {
      K.side(-7.0, 8.6, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-6.7, 8.3, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.9 });
    // the engine cover: a carbon panel of hexagonal windows between the hips, and the small upright rear window
    K.topd([[-6.4, -3.6], [-18.6, -3.0], [-18.6, 3.0], [-6.4, 3.6]], EXK.cf, 0, 0.06, ct);
    for (let r = 0; r < 3; r++) for (const z of [-1.7, 0, 1.7]) {
      const cx = -8.6 - r * 3.4, cz = z, h = [];
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; h.push([cx + Math.cos(an) * 1.3, cz + Math.sin(an) * 0.78]); }
      K.topd(h, CK.gls, 3, 0.1, ct);
    }
    K.topd([[-4.6, -3.3], [-6.0, -3.4], [-6.0, 3.4], [-4.6, 3.3]], CK.gls, 3, 0.1, ct);
    // the nose: big black intakes in the corners, each crossed by a body-colour blade, a smaller one in the middle
    // under the badge, the splitter under them, the ALA flaps in the hood's front, and the badge
    K.both(sd => {
      K.poly('front', [[2.8, 1.25], [8.9, 1.35], [9.3, 2.9], [7.4, 3.75], [3.2, 2.85]], EXK.mesh, 0, 0.07, sd, { wrap: 0.3 });
      K.poly('front', [[4.6, 2.05], [9.1, 2.55], [9.1, 2.9], [4.8, 2.4]], P, 4, 0.11, sd, { wrap: 0.3 });
      K.poly('top', [[19.6, sd > 0 ? 1.1 : -3.4], [21.4, sd > 0 ? 1.0 : -3.1], [21.4, sd > 0 ? 3.1 : -1.0], [19.6, sd > 0 ? 3.4 : -1.1]], CK.dlo, 0, 0.07);
    });
    K.poly('front', [[-2.6, 1.2], [2.6, 1.2], [2.2, 2.4], [-2.2, 2.4]], EXK.mesh, 0, 0.07);
    K.splitter({ x0: 17.5, w: 8.8, y: 0.95, t: 0.3, out: 0.45, col: EXK.cf });
    K.poly('top', carRound((u, v) => [u, v], 22.1, 0, 0.75, 0.95, 0.3, 2), [210, 180, 70], 0, 0.1);
    // the headlights: slim lamps along the top of each front corner, each with the Y of its running light
    K.lampP('top', [[22.25, 5.2], [21.85, 6.2], [19.3, 8.25], [18.55, 8.4], [21.2, 5.45]], 5, null, { bez: 0.18 });
    K.both(sd => K.poly('top', [[21.4, sd * 5.75], [20.9, sd * 6.5], [19.9, sd * 7.5], [19.6, sd * 7.45], [20.6, sd * 6.45]], EXK.drl, 5, 0.13));
    // the side: the lower intake carved in ahead of the rear wheel, the shoulder intake behind the glass, the
    // door's shut lines, the carbon sill, the mirror
    K.both(sd => {
      K.poly('side', [[-0.6, 2.2], [-8.5, 2.05], [-8.55, 5.8], [-4.6, 5.9]], EXK.mesh, 0, 0.07, sd);
      K.poly('side', [[8.4, 2.25], [-0.6, 4.05], [-0.6, 4.3], [8.4, 2.5]], [22, 22, 24], 0, 0.08, sd);
      K.poly('side', [[-6.4, 7.7], [-10.4, 7.9], [-10.6, 8.75], [-6.9, 8.6]], EXK.mesh, 0, 0.07, sd);
    });
    K.doors([9.0, -2.6], q => K.YB(q) + 0.6, q => top(q) - 0.2);
    K.skirt({ x0: -8.4, x1: 8.8, h: 0.75, col: EXK.cf, out: 0.12 });
    K.mirror(6.8, base(6.8) + 0.6, P, 4);
    // the tail: the black hexagon mesh right across, Y lamps in its upper corners, two exhausts high in the middle,
    // the plate and the diffuser
    K.poly('rear', [[-9.0, 2.5], [9.0, 2.5], [9.3, 6.9], [7.6, 7.7], [-7.6, 7.7], [-9.3, 6.9]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.lampP('rear', [[5.6, 7.75], [8.9, 7.55], [9.15, 7.95], [5.8, 8.15]], 6, [200, 20, 24], { wrap: 0.25, bez: 0.12 });
    K.both(sd => K.poly('rear', [[6.9, 5.8], [7.6, 5.8], [9.1, 7.25], [8.5, 7.4]], [200, 20, 24], 6, 0.1, sd, { wrap: 0.25 }));
    for (const z of [-1.15, 1.15]) K.tip(4.9, z, 0.95, 1.0, [70, 70, 74]);
    K.plateR(3.3, 3.8, 0.9);
    K.diffuser({ x0: -17.5, w: 7.6, y0: 0.95, y1: 2.9, fins: [-5.2, -2.6, 0, 2.6, 5.2], col: EXK.cf });
    // the ALA wing over the tail on two posts
    K.wing({ x: -20.0, y: 9.95, c: 3.3, span: 8.4, t: 0.42, aoa: 0.09, col: EXK.cf, mat: 0, posts: [-1.6, 1.6], postAt: 0.45, postL: 1.6, postW: 0.28, plate: [0.7, 0.5, 3.9], plateCol: EXK.cf });
  },
}, [4943, 2098]);
