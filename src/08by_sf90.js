// ---------- the Ferrari SF90 Stradale (2019 on) ----------
// Real size: 4710 mm long, 1972 mm wide, 1186 mm high, a 2650 mm wheelbase; tyres 255/35 R20 in front and 315/30
// R20 behind (687 and 697 mm across); tracks about 1679 and 1652 mm. On the exotics' scale (EXO_SCALE).
// The shape: smooth and taut, a low nose with a body-colour bridge over one wide black intake, the headlights slim
// slits in the corners joined by a dark line across the front of the bonnet, the badge on the bonnet; a black roof,
// a dark intake high on each rear fender behind the side glass; the tail (below). Black five twin-spoke wheels.
// The tail: a flat, nearly upright back panel under a deck that slopes gently down to a sharp lip. The middle of the
// lip is the shut-off Gurney, a body-colour flap (its shut lines on the deck, the third brake light along its front,
// FERRARI lettered on its face) over a slim gloss black slot that runs right across the tail; in that black band,
// under the lip in each upper corner, two rectangular lamps side by side, each a smoked lens with a red LED ring.
// Under the slot the prancing horse in the middle, then the two round tailpipes high either side of it in black
// surrounds; under them a big black mesh pocket each side and the plate between them on a body-colour tongue, two
// small black tabs over it; a gloss black frame round each pocket (a bar along its top, a leg down the outside, and
// an inner leg slanting down past the body into a prong) with a red reflector in it; strakes under it all, and a
// dark slit down each rear corner behind the wheel.
// From photos (2021 and 2022 SF90s in the US and London; the back from "Ferrari SF90 Stradale in Boblingen 02"
// (straight from behind) and "2023 Ferrari SF90 4" (rear quarter, London), Wikimedia Commons); guessed: the
// overhangs, the lip's exact height (it came out a little lower than the haunches either side), how far the frames
// stand out, the strakes' count.
exoModel('sf90', {
  ax: [12.18, -12.74], wr: 3.23, wrR: 3.28, tw: 2.4, twR: 2.96, track: [9.09, 9.24], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.76, col: [38, 39, 43], n: 5, pairs: 0.12, dish: 0.3, cal: [210, 30, 30] },
  bot: [[-22.14, 1.9], [-21.6, 1.45], [-20.5, 1.3], [-19.5, 1.3], [-16, 1.15], [17, 1.05], [20, 1.25], [21.5, 1.7], [22.14, 2.4]],
  top: [[-22.14, 8.2], [-22.0, 8.4], [-21.4, 8.55], [-19.5, 8.85], [-17.5, 9.1], [-16, 9.2], [-12, 9.0], [-8, 8.5], [-4, 7.85], [0, 7.4], [4, 7.3], [8, 7.3], [12.2, 7.15], [16, 6.45], [19.5, 5.4], [21.5, 4.4], [22.14, 3.6]],
  plan: [[-22.14, 8.4], [-21.5, 8.95], [-19.5, 9.1], [-18, 9.1], [-12.7, 9.05], [-8, 8.85], [-3, 8.55], [3, 8.6], [8, 8.8], [12.2, 8.95], [16, 8.75], [19.5, 8.1], [21.3, 7.1], [22.14, 5.8]],
  rcF: 2.0, rcR: 1.0, flare: 0.25, sill: 1.6, bulge: 0.15, under: 1.0,
  crown: [[-22, -0.2], [-18, -0.3], [-12, -0.2], [-6, 0.2], [6, 0.1], [10, -0.2], [15, -0.3], [21, -0.2]],
  sh: [[-22, 0.7], [-10, 1.1], [0, 1.2], [10, 1.0], [22, 0.6]],
  edge: [[-22, 1.4], [-12, 1.8], [0, 1.5], [12, 1.7], [22, 1.4]],
  ym: [[-22, 5.2], [-12, 4.8], [0, 4.2], [12, 4.4], [22, 3.0]],
  cab: { ws: [8.9, 2.0], rr: [-6.0, -16.4], roof: 10.8, roofR: 10.55, arc: 0.12, tum: 1.5, cr: 0.3, wsb: 0.3, rwb: 0.2, railDrop: 0.35,
    inset: [[-16, 1.6], [-8, 1.0], [0, 0.5], [7, 0.8]], roofCol: EXK.cf },
  roofTop: 11.15,
  more(K) {
    const { mb, P, ct, base, railAt, zb, W } = K;
    // the side glass ending in a point, and the dark intake high on the rear fender behind it
    K.win([[8.5, 7.1], [2.0, 11.2], [-2.6, 11.2], [-5.4, 8.4], [-4.8, 7.6]]);
    K.both(sd => {
      K.poly('side', [[-5.8, 7.9], [-10.2, 8.4], [-10.0, 9.0], [-6.4, 8.85]], EXK.mesh, 0, 0.08, sd);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // the engine cover's dark middle between the buttresses, and the small rear window
    K.poly('top', [[-8.2, -2.4], [-15.2, -2.2], [-15.2, 2.2], [-8.2, 2.4]], EXK.sat, 0, 0.08, 1, { tris: ct });
    K.poly('top', [[-6.3, -2.6], [-7.8, -2.6], [-7.8, 2.6], [-6.3, 2.6]], CK.gls, 3, 0.1, 1, { tris: ct });
    // the nose: the slim headlights, the dark line across the bonnet's front joining them, the badge, the wide black
    // intake under the body-colour bridge, the splitter
    K.lampP('front', [[4.6, 3.95], [8.3, 4.4], [8.65, 4.8], [4.8, 4.32]], 5, null, { wrap: 0.5, bez: 0.16 });
    K.poly('top', [[21.3, -4.8], [20.95, -4.8], [20.95, 4.8], [21.3, 4.8]], CK.dlo, 0, 0.08);
    K.poly('top', [[20.2, -0.45], [19.2, -0.4], [19.2, 0.4], [20.2, 0.45]], [240, 200, 40], 0, 0.1);
    K.poly('front', [[-7.8, 2.4], [-7.2, 1.3], [7.2, 1.3], [7.8, 2.4], [7.0, 3.1], [-7.0, 3.1]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.splitter({ x0: 17.5, w: 8.2, y: 0.95, t: 0.26, out: 0.4, col: EXK.cf });
    // the side: the doors, a crease rising along the lower door, the carbon sill, the mirrors on black stalks
    K.doors([7.6, -5.4], q => K.YB(q) + 0.6, q => K.top(q) - 0.3);
    K.both(sd => K.poly('side', [[7.6, 2.4], [-5.4, 3.5], [-5.4, 3.7], [7.6, 2.6]], [60, 14, 18], 0, 0.08, sd));
    K.skirt({ x0: -8.6, x1: 8.2, h: 0.7, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 6.4, y: base(6.4) + 0.95, l: 1.4, h: 0.9, w: 1.8, zo: W(6.4) + 1.2, stalk: [5.8, base(5.8) + 0.25, zb(5.8) + 0.2], stalkCol: EXK.sat });
    // ---- the tail (see the header) ----
    // the shut-off Gurney: its shut lines on the deck (across in front, and back to the lip each side), the third
    // brake light along its front edge
    const sl = pts => K.poly('top', pts, CK.dlo, 0, 0.06, 1, { step: 0.25 });
    sl([[-20.35, -6.5], [-20.5, 0], [-20.35, 6.5], [-20.25, 6.5], [-20.4, 0], [-20.25, -6.5]]);
    K.both(sd => sl([[-22.1, sd * 6.45], [-20.3, sd * 6.45], [-20.3, sd * 6.55], [-22.1, sd * 6.55]]));
    K.poly('top', [[-20.62, -2.6], [-20.84, -2.6], [-20.84, 2.6], [-20.62, 2.6]], [200, 20, 26], 6, 0.08);
    // FERRARI lettered on the flap's face
    for (let k = 0; k < 7; k++) { const z = (k - 3) * 0.34; K.poly('rear', [[z - 0.1, 7.72], [z + 0.1, 7.72], [z + 0.1, 7.88], [z - 0.1, 7.88]], [150, 150, 156], 0, 0.1); }
    // the gloss black slot right across under the lip, and the lamps in it: two each side, a smoked lens with a red
    // LED ring and a dark middle
    K.poly('rear', [[-8.3, 6.95], [8.3, 6.95], [8.3, 7.5], [-8.3, 7.5]], EXK.sat, 0, 0.07, 1, { wrap: 0.4 });
    for (const [z, w] of [[5.85, 1.5], [7.5, 1.35]]) {
      K.lampP('rear', carRound((u, v) => [u, v], z, 7.2, w, 0.84, 0.3, 2), 6, [225, 30, 34], { wrap: z > 7 ? 0.5 : 0.3, bez: 0.12, bezCol: [26, 8, 10] });
      K.both(sd => K.poly('rear', carRound((u, v) => [u, v], z, 7.2, w - 0.42, 0.42, 0.14, 2), [44, 8, 10], 0, 0.13, sd, { wrap: z > 7 ? 0.5 : 0.3 }));
    }
    K.lamps.rear = [6.7, 7.2];
    // the prancing horse under the slot
    K.poly('rear', [[-0.16, 6.1], [0.1, 6.1], [0.2, 6.45], [0.05, 6.68], [-0.12, 6.6], [-0.2, 6.3]], CK.chr, 3, 0.1);
    // the tailpipes high either side of the middle, each in a round black surround
    for (const z of [-2.5, 2.5]) {
      K.poly('rear', carRound((u, v) => [u, v], z, 5.0, 1.5, 1.5, 0.75, 4), EXK.sat, 0, 0.08);
      K.tip(5.0, z, 0.52, 1.0, [62, 62, 66]);
    }
    // the black mesh pockets under them, the plate between them on the body-colour tongue, two black tabs over it
    K.both(sd => K.poly('rear', [[1.9, 1.95], [1.9, 3.85], [2.6, 4.05], [3.6, 4.25], [4.6, 4.55], [6.6, 4.72], [7.5, 4.58], [8.05, 4.0], [8.15, 1.95]], EXK.mesh, 0, 0.07, sd, { wrap: 0.35 }));
    K.plateR(3.15, 4.8, 0.95);
    K.both(sd => K.poly('rear', [[0.95, 3.72], [1.3, 3.72], [1.3, 4.1], [0.95, 4.1]], EXK.sat, 0, 0.1, sd));
    // the gloss black frame round each pocket, standing out from the tail: a bar along its top, a leg down the
    // outside, a bar along the bottom and an inner leg slanting down past the body into a prong; a red reflector
    // in it. Each piece a slab with its outline [[z, y], ...] from xa back to xb
    const slab = (q, xa, xb, col) => K.both(sd => {
      const P2 = q.map(([z, yy]) => [sd * z, yy]), cz = P2.reduce((a, p) => a + p[0], 0) / 4, cy = P2.reduce((a, p) => a + p[1], 0) / 4;
      const at = (i, x) => [x, P2[i][1], P2[i][0]];
      carQuad(mb, at(0, xb), at(1, xb), at(2, xb), at(3, xb), [-1, 0, 0], col, 0, [0, 0, 0, 0], 0);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, mz = (P2[i][0] + P2[j][0]) / 2 - cz, my = (P2[i][1] + P2[j][1]) / 2 - cy; carQuad(mb, at(i, xa), at(j, xa), at(j, xb), at(i, xb), [0, my, mz], col, 0, [0, 0, 0, 0], 0); }
    });
    const fc = [40, 40, 45], fx = -22.55;
    slab([[2.75, 3.3], [8.1, 3.3], [8.1, 3.68], [2.75, 3.68]], -21.3, fx, fc);
    slab([[7.65, 1.55], [8.15, 1.55], [8.15, 3.4], [7.65, 3.4]], -21.6, fx, fc);
    slab([[4.4, 1.55], [8.0, 1.55], [8.0, 1.9], [4.4, 1.9]], -21.0, fx, fc);
    slab([[2.75, 3.68], [3.25, 3.68], [4.85, 0.85], [4.35, 0.85]], -20.6, fx, fc);
    K.both(sd => K.poly('rear', [[4.9, 2.55], [7.2, 2.55], [7.2, 2.75], [4.9, 2.75]], [200, 20, 24], 0, 0.12, sd, { wrap: 0.3 }));
    // the strakes under it all, deepest at the back, and the dark floor they stand on
    K.pod([[-22.4, 0.95, 1.15, 7.0], [-18, 0.95, 1.15, 7.0]], 0, EXK.cf, 0, 0.2);
    for (const z of [-6.8, -5.6, -1.4, 0, 1.4, 5.6, 6.8]) K.pod([[-22.45, 1.1, 1.95, 0.07], [-21.0, 1.1, 1.5, 0.07], [-19.4, 1.1, 1.3, 0.07]], z, EXK.cf, 0, 0.3);
    // a dark slit down each rear corner behind the wheel
    K.both(sd => K.poly('side', [[-19.3, 3.2], [-19.75, 3.2], [-20.35, 6.9], [-19.95, 7.1]], EXK.sat, 0, 0.08, sd));
  },
}, [4710, 1972]);
