// ---------- the Lamborghini Aventador SVJ (LP 770-4, 2018-2021) ----------
// Real size: 4943 mm long, 2098 mm wide, 1136 mm high, a 2700 mm wheelbase; tyres 255/30 ZR20 in front and
// 355/25 ZR21 behind (661 and 711 mm across); tracks 1720 and 1680 mm. All on the exotics' scale (EXO_SCALE).
// The shape: a flat wedge from a knife-edge nose up a long straight hood and an even longer, steeply raked
// windscreen to a low roof over the seats, then the louvred engine cover running gently down to a high, square
// tail. A narrow cabin set well in from wide hips, the front fenders a little proud of the hood. Big black intakes
// in the bumper corners and a black splitter; headlights in a slim Y along the top of each front corner; the side
// carved in ahead of the rear wheel into the lower intake, with the shoulder intake (airbox) behind the side glass;
// the ALA wing on two posts over the tail, its end plates reaching well down; the tail (below). Centre-lock forged
// wheels.
// The tail: the deck runs flat to a square lip over an upright back, wide and nearly square seen from above. Under
// the lip a black band runs right across with the Lamborghini lettering in its middle and a slim smoked tail lamp in
// each outer corner, three red Y's lit inside it. A frame in body colour, a slim bar across over the exhausts whose
// ends drop to the outer corners, splits it: above each end an open louvred vent under the lamp, below the bar the
// engine bay's hexagon mesh with the two big round exhausts high in it, wide apart. Under the mesh a black shelf and a
// carbon lip right across, and under that the big diffuser: six tall strakes raking up toward the back, black
// fences at the outer edges, the plate on a mount between the middle two. Black low on the sides behind the wheels,
// a red reflector over it.
// From photos (Wikimedia Commons: a white SVJ straight from behind, 'Lamborghini ABA-47L541 Aventador LP 770-4 SVJ
// (22080710211)', and from the rear quarter, '2019 Lamborghini Aventador SVJ 2'; the matt black '2021 Lamborghini
// Aventador LP770-4 SVJ in Nero Nemesis, rear left' for the side of the tail). Guessed: the overhangs, the hood's
// dip between the fenders, the scoops' depth, how far the strakes reach back and down, the lettering (a few chrome
// strokes), the plate's place (in the middle, as on the Japanese car; some countries put it off to one side).
exoModel('svj', {
  ax: [12.73, -12.65], wr: 3.11, wrR: 3.34, tw: 2.4, twR: 3.34, track: [9.28, 9.56], gap: 0.5, follow: true, facet: true,
  rim: { k: 0.8, col: [52, 54, 58], n: 5, pairs: 0.12, thin: true, dish: 0.35, lock: [200, 170, 60], cal: [230, 190, 40] },
  bot: [[-23.23, 4.25], [-22.9, 4.05], [-21.5, 2.7], [-19.5, 1.25], [19, 1.15], [21.8, 1.6], [23.23, 2.5]],
  top: [[-23.23, 8.85], [-23.0, 8.98], [-21, 8.95], [-17, 8.95], [-12.6, 8.9], [-8.5, 8.55], [-4, 8.05], [0, 7.75], [4, 7.45], [8.5, 7.15], [12.7, 6.85], [17, 5.8], [20.5, 4.6], [22.6, 3.7], [23.23, 3.2]],
  plan: [[-23.23, 9.35], [-22.6, 9.6], [-21.5, 9.72], [-16, 9.86], [-12.6, 9.86], [-7, 9.4], [-2, 9.1], [4, 9.15], [9, 9.4], [12.7, 9.55], [17, 9.35], [20.5, 8.6], [22.4, 7.2], [23.23, 5.6]],
  rcF: 1.6, rcR: 0.8, flare: 0.25, sill: 1.6, bulge: 0.05, under: 0.9,
  crown: [[-23, -0.3], [-19, -0.7], [-14, -0.4], [-6, 0.2], [5, 0.1], [9, -0.3], [13, -0.5], [19, -0.4], [23, -0.1]],
  sh: [[-23, 0.6], [-14, 0.9], [-4, 1.1], [6, 1.0], [14, 0.8], [23, 0.5]],
  edge: [[-23, 1.1], [-14, 1.5], [-4, 1.5], [10, 1.6], [23, 1.2]],
  ym: [[-23, 5.6], [-12, 5.4], [0, 4.2], [12, 4.4], [23, 2.8]],
  scoop: [[-1.6, 0], [-3.2, 0.9], [-7.2, 1.3], [-8.4, 0.6], [-8.9, 0]],
  hard: [-2.6, 9.0],
  // (the glasshouse: a long, steeply raked windscreen from over the front wheel to the roof above the seats, a long
  // roof, then the engine cover running gently down to the tail)
  cab: { ws: [10.2, 3.6], rr: [-4.4, -20.0], roof: 10.38, roofR: 10.2, arc: 0.12, tum: 1.4, cr: 0.3, wsb: 0.25, rwb: 0.1, railDrop: 0.35,
    inset: [[-20, 1.0], [-8, 0.7], [0, 0.6], [10, 1.0]] },
  roofTop: 10.72,
  more(K) {
    const { mb, P, xF, xR, top, ct, base, railAt } = K;
    // the side glass: a tall trapezoid, its front edge the A pillar behind the windscreen, its back edge near upright
    // at the door's end, the body-colour sail behind it
    K.win([[9.2, 6.7], [2.6, 10.6], [0.0, 10.6], [0.8, 6.9]]);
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
    // ---- the tail (see the header) ----
    // the deck behind the wing: a shut line along the lip, and the two slots of the engine's air outlets
    K.poly('top', [[-22.75, -7.6], [-22.62, -7.6], [-22.62, 7.6], [-22.75, 7.6]], CK.dlo, 0, 0.06, 1, { step: 0.4 });
    K.both(sd => K.poly('top', [[-21.15, sd * 1.7], [-21.25, sd * 4.5], [-21.85, sd * 4.4], [-21.75, sd * 1.6]], CK.dlo, 0, 0.07));
    // the whole back under the lip is black, with the paint left showing round its edges
    K.poly('rear', [[-9.2, 4.25], [9.2, 4.25], [9.35, 5.0], [9.35, 8.45], [-9.35, 8.45], [-9.35, 5.0]], EXK.sat, 0, 0.06, 1, { wrap: 0.15 });
    // the frame in body colour: a slim bar across over the exhausts, dropping at each end down to the outer corner
    // under the vents, so the middle of the tail reads as one big hexagon
    K.poly('rear', [[-9.45, 6.2], [-9.45, 5.0], [-5.6, 6.85], [5.6, 6.85], [9.45, 5.0], [9.45, 6.2], [5.75, 7.25], [-5.75, 7.25]], P, 4, 0.09, 1, { wrap: 0.15 });
    // the tail lamps: a slim smoked lens high in each outer corner, the three Y's of the lights inside it
    K.lampP('rear', [[5.2, 7.9], [9.35, 7.66], [9.55, 8.58], [5.3, 8.34]], 0, [46, 16, 20], { wrap: 0.25, bez: 0.12 });
    const stroke = (a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w; return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]; };
    K.both(sd => {
      for (const [z, y] of [[6.15, 8.12], [7.3, 8.1], [8.45, 8.08]]) {
        // (each Y on its side: two arms reaching out toward the middle of the car, a stem back toward the corner)
        for (const [a, b] of [[[z, y], [z - 0.42, y + 0.2]], [[z, y], [z - 0.42, y - 0.2]], [[z, y], [z + 0.45, y]]]) K.poly('rear', stroke(a, b, 0.085), [235, 28, 30], 6, 0.13, sd, { wrap: 0.25, step: 0.12 });
      }
    });
    K.lamps.rear = [7.4, 8.1];
    // the Lamborghini lettering in chrome on the black between the lamps
    K.poly('rear', [[-1.6, 7.76], [1.6, 7.76], [1.6, 7.8], [-1.6, 7.8]], CK.chr, 3, 0.12, 1, { step: 0.4 });
    for (let k = 0; k < 11; k++) { const z = -1.5 + k * 0.3, h = [0.24, 0.13, 0.13, 0.24, 0.13, 0.13, 0.24, 0.13, 0.13, 0.1, 0.24][k]; K.poly('rear', [[z - 0.06, 7.8], [z + 0.06, 7.8], [z + 0.09, 7.8 + h], [z - 0.03, 7.8 + h]], CK.chr, 3, 0.12, 1, { step: 0.1 }); }
    // the outer vents under the lamps: open black louvres down to the frame
    K.both(sd => {
      K.poly('rear', [[5.95, 7.32], [9.15, 6.3], [9.15, 7.6], [5.95, 7.78]], EXK.mesh, 0, 0.1, sd, { wrap: 0.2 });
      for (let k = 0; k < 4; k++) { const t = (k + 0.6) / 4.3; K.poly('rear', [[6.05, lerp(7.38, 7.74, t)], [9.05, lerp(6.4, 7.56, t)], [9.05, lerp(6.4, 7.56, t) + 0.07], [6.05, lerp(7.38, 7.74, t) + 0.07]], [44, 45, 48], 0, 0.12, sd, { wrap: 0.2 }); }
    });
    // under the bar the hexagon mesh of the engine bay, out to the frame's slanting ends
    K.poly('rear', [[-9.2, 4.85], [9.2, 4.85], [9.2, 5.15], [5.55, 6.82], [-5.55, 6.82], [-9.2, 5.15]], EXK.mesh, 0, 0.1, 1, { wrap: 0.15 });
    const ex = 3.3, ey = 5.75;
    for (let r = 0; r < 4; r++) for (let c = -15; c <= 15; c++) {
      const z = c * 0.58 + (r % 2) * 0.29, y = 5.1 + r * 0.46, lim = 5.55 + (6.82 - y - 0.3) / (6.82 - 5.15) * 3.65;
      if (Math.abs(z) > Math.min(8.9, lim) || y > 6.55 || Math.hypot(Math.abs(z) - ex, y - ey) < 1.05) continue;
      const h = []; for (let i = 0; i < 6; i++) { const an = (i + 0.5) / 6 * TAU; h.push([z + Math.cos(an) * 0.25, y + Math.sin(an) * 0.22]); }
      K.poly('rear', h, [36, 37, 40], 0, 0.12, 1, { step: 0.5, rowStep: 0.5 });
    }
    // the two big round exhausts high in the mesh, each in a dark ring
    for (const z of [-ex, ex]) { K.poly('rear', carRound((u, v) => [u, v], z, ey, 2.0, 2.0, 1.0, 3), [8, 8, 9], 0, 0.13, 1); K.tip(ey, z, 0.78, 1.0, [64, 64, 68]); }
    // the black shelf under the mesh, and the carbon lip standing out across the top of the diffuser
    K.pod([[-22.4, 3.95, 4.25, 8.9], [-23.25, 3.95, 4.25, 9.1], [-23.55, 4.05, 4.2, 8.9]], 0, EXK.cf, 0, 0.3);
    // (and the side of the tail behind the wheel black low down, with the red reflector over it)
    K.both(sd => {
      K.poly('side', [[-16.4, 1.05], [-19.4, 1.05], [-21.6, 2.45], [-23.1, 3.7], [-23.1, 5.0], [-17.4, 3.3]], EXK.sat, 0, 0.07, sd);
      K.poly('side', [[-20.0, 5.45], [-21.6, 5.5], [-21.6, 5.78], [-20.0, 5.73]], [190, 20, 24], 0, 0.1, sd);
    });
    // the diffuser: six tall carbon strakes hanging under the tail, raking up toward the back, and the plate between
    // the middle two on a black mount
    for (const z of [-6.8, -5.1, -3.4, 3.4, 5.1, 6.8]) K.pod([[-18.2, 1.15, 1.4, 0.07], [-21.0, 1.1, 3.0, 0.08], [-23.0, 1.25, 3.98, 0.08], [-23.6, 1.7, 3.98, 0.06]], z, EXK.cf, 0, 0.3);
    // (the body's lower corners black inside the diffuser too, where they show between the strakes)
    K.poly('rear', [[-9.5, 1.2], [9.5, 1.2], [9.5, 4.3], [-9.5, 4.3]], EXK.sat, 0, 0.05, 1, { wrap: 0.3, step: 0.6 });
    // (with a black fence down each outer edge, closing the diffuser off at the corners)
    for (const z of [-9.3, 9.3]) K.pod([[-18.6, 1.15, 1.6, 0.3], [-21.0, 1.15, 3.5, 0.3], [-23.0, 1.3, 4.2, 0.28], [-23.45, 1.8, 4.2, 0.2]], z, EXK.sat, 0, 0.3);
    const pm = [];
    K.pod([[-21.4, 1.8, 3.95, 1.7], [-23.25, 1.8, 3.95, 1.7]], 0, EXK.sat, 0, 0.2, { tris: pm });
    K.poly('rear', carRound((u, v) => [u, v], 0, 2.85, 3.0, 1.5, 0.15, 1), CK.plate, 0, 0.1, 1, { tris: pm });
    // the ALA wing over the tail on two posts, its end plates reaching well down
    K.wing({ x: -20.0, y: 9.95, c: 3.3, span: 8.8, t: 0.42, aoa: 0.09, col: EXK.cf, mat: 0, posts: [-1.6, 1.6], postAt: 0.45, postL: 1.6, postW: 0.28, plate: [1.3, 0.45, 3.7], plateCol: EXK.cf });
  },
}, [4943, 2098]);
