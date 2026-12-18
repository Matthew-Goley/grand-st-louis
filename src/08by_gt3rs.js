// ---------- the Porsche 911 GT3 RS (992, 2022 on) ----------
// Real size: 4572 mm long, 1900 mm wide, 1322 mm high, a 2457 mm wheelbase; tyres 275/35 R20 in front and 335/30
// R21 behind (701 and 734 mm across). On the exotics' scale (EXO_SCALE); the tracks are set so the tyres sit just
// inside the arches.
// The shape: the 911 made into a racing car: the round headlamps on the front fenders, a carbon bonnet with the
// radiator's two big outlets in it, louvres over the front wheels and a blade behind each, the carbon roof, an
// intake in each rear haunch; the tail (below). Bronze ten-spoke centre-lock wheels.
// The tail: the engine lid behind the rear window is mostly a black vent with fins running back along it, and ends
// in a ducktail lip in the body's colour. The huge wing hangs from two swan necks that rise from the lid, pass in
// front of its leading edge and hook over onto its top: a main plane and a flap over its back edge, its top over
// the roof, between big end plates, shallow at the front and tall at the back. Under the lip the light bar runs
// right across, a thin red line over a gloss black strip with PORSCHE lettered in it, the lamps at its ends wider
// and wrapping round the corners; the GT3 RS script under it, the plate on the body-coloured bumper, and below that the
// lower bumper black from corner to corner with a red reflector at each end. Behind each rear wheel the arch's
// outlet is black, with a carbon blade standing out along it. The two titanium tips sit side by side in the
// middle, low, between the strakes of a big diffuser. The tail's corners are rounder and its foot tucks in.
// From photos (Wikimedia Commons: "Porsche 911 GT3 RS (2022) 1X7A7164" nearly straight from behind, "2023 Porsche
// 911 GT3 RS Rear HCC23" and "2023 White Porsche 911 GT3 RS Rear SCD 24" from the rear quarter, "Porsche 911 GT3
// RS (992) rear view at Japan Mobility Show Kansai 2025" and "Porsche 911 GT3 RS (992, 2023) (53619637933)" from
// behind and above, for the lid and the light bar); guessed: the overhangs, the tracks, the wing's height and
// chord, the end plates' outline, how many fins and strakes, the ducktail's size.
exoModel('gt3rs', {
  ax: [11.53, -11.57], wr: 3.29, wrR: 3.45, tw: 2.59, twR: 3.15, track: [8.7, 9.0], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.76, col: [176, 140, 74], n: 10, thin: true, dish: 0.25, lock: [40, 40, 44], cal: [230, 200, 40] },
  bot: [[-21.49, 2.9], [-21.2, 2.05], [-20.6, 1.65], [-19.6, 1.4], [-19, 1.35], [-14, 1.25], [16, 1.15], [19.6, 1.2], [20.9, 1.6], [21.49, 2.4]],
  top: [[-21.49, 8.3], [-21.25, 8.7], [-20.6, 8.88], [-18, 8.9], [-15, 8.95], [-11, 8.9], [-8, 8.55], [-4, 8.15], [0, 7.9], [5, 7.8], [8, 7.85], [11.5, 7.85], [16, 7.45], [19, 6.9], [20.8, 6.2], [21.49, 5.3]],
  plan: [[-21.49, 7.6], [-20.7, 8.4], [-17, 8.7], [-12, 8.75], [-8, 8.6], [-4, 8.2], [2, 8.1], [7, 8.25], [11.5, 8.45], [16, 8.3], [19.5, 7.6], [20.9, 6.6], [21.49, 5.7]],
  rcF: 2.4, rcR: 2.3, flare: 0.3, sill: 1.8, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.3], [-18, -0.45], [-14, -0.5], [-10, -0.2], [-5, 0.2], [5, 0.1], [9, -0.3], [13, -0.6], [17, -0.8], [21, -0.5]],
  sh: [[-21, 0.8], [-12, 1.2], [0, 1.2], [12, 1.0], [21, 0.7]],
  edge: [[-21, 1.6], [-12, 2.0], [0, 1.4], [12, 1.9], [21, 1.6]],
  ym: [[-21, 5.0], [-12, 5.2], [0, 4.6], [12, 4.8], [21, 3.6]],
  cab: { ws: [6.4, -1.0], rr: [-7.8, -19.6], roof: 11.9, roofR: 11.4, arc: 0.22, tum: 1.6, cr: 0.35, wsb: 0.35, rwb: 0.75, railDrop: 0.4,
    inset: [[-19.6, 2.2], [-12, 1.5], [-8, 1.2], [0, 0.8], [6, 1.2]], roofCol: EXK.cf },
  roofTop: 12.3,
  more(K) {
    const { P, ct, base, zb, W, YB, top } = K;
    K.glass({ spans: [[0, 0]], noDlo: true, pz: 1.0, rear: false });
    // the door's window, the B pillar, and the quarter window whose back edge sweeps down with the roof
    K.win([[6.2, 7.9], [-0.6, 12.3], [-2.7, 12.3], [-2.7, 8.0]], { lift: 0.3 });
    K.win([[-3.4, 8.0], [-3.4, 12.3], [-5.4, 12.3], [-9.4, 8.6]], { lift: 0.3 });
    const rw = [[-8.2, -3.6], [-14.0, -2.8], [-14.0, 2.8], [-8.2, 3.6]];
    K.poly('top', K.grow(rw, 0.25), CK.dlo, 0, 0.05, 1, { tris: ct });
    K.poly('top', rw, CK.gls, 3, 0.1, 1, { tris: ct });
    // the headlamps, as on every 911
    const lamp = []; for (let k = 0; k < 14; k++) { const an = k / 14 * TAU; lamp.push([6.3 + Math.cos(an) * 1.0, 7.55 + Math.sin(an) * 0.95]); }
    K.lampP('front', lamp, 3, [130, 136, 146], { wrap: 0.3, tilt: 0.8, bez: 0.16 });
    K.lamps.front = [6.3, 6.45];
    K.both(sd => { for (const [dz, dy] of [[-0.45, 0.35], [0.45, 0.35], [-0.45, -0.35], [0.45, -0.35]]) K.poly('front', carRound((u, v) => [u, v], 6.3 + dz, 7.55 + dy, 0.4, 0.22, 0.1, 1), EXK.drl, 5, 0.14, sd, { wrap: 0.3, tilt: 0.8 }); });
    // the carbon bonnet with the radiator's two outlets, the louvres over the front wheels, the crest
    K.poly('top', [[20.4, -3.8], [9.4, -4.4], [8.6, -3.4], [8.6, 3.4], [9.4, 4.4], [20.4, 3.8]], EXK.cf, 0, 0.06);
    K.both(sd => {
      K.poly('top', [[15.6, sd * 0.7], [11.0, sd * 0.9], [10.6, sd * 3.6], [14.4, sd * 3.8]], CK.dlo, 0, 0.1);
      for (let k = 0; k < 4; k++) K.poly('top', [[13.6 - k * 1.0, sd * 5.6], [13.0 - k * 1.0, sd * 5.7], [13.0 - k * 1.0, sd * 7.5], [13.6 - k * 1.0, sd * 7.4]], CK.dlo, 0, 0.09);
    });
    K.poly('top', carRound((u, v) => [u, v], 19.4, 0, 0.75, 0.6, 0.2, 2), [214, 168, 60], 0, 0.12);
    // the front: the big black lower front, the plate, the splitter and the dive planes at its corners
    K.poly('front', [[-8.2, 1.4], [8.2, 1.4], [8.4, 3.7], [6.0, 4.1], [-6.0, 4.1], [-8.4, 3.7]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.plateF(4.5, 4.3, 1.0);
    K.both(sd => K.poly('front', [[4.6, 4.6], [7.0, 4.6], [7.0, 4.85], [4.6, 4.85]], EXK.drl, 5, 0.11, sd, { wrap: 0.3 }));
    K.splitter({ x0: 17.0, w: 8.2, y: 1.0, t: 0.24, out: 0.5, col: EXK.cf });
    // the side: the blade behind each front wheel, the intake in each rear haunch, the door, the sill, the mirrors
    K.both(sd => {
      K.poly('side', [[8.2, 2.0], [7.4, 2.0], [7.4, 6.0], [8.2, 6.4]], EXK.cf, 0, 0.12, sd);
      K.poly('side', carRound((u, v) => [u, v], -6.6, 6.9, 0.9, 2.4, 0.42, 3), EXK.mesh, 0, 0.08, sd);
    });
    K.doors([6.4, -3.0], q => YB(q) + 0.5, q => top(q) - 0.2);
    K.handles([-1.8], q => top(q) - 1.2);
    K.skirt({ x0: -7.4, x1: 7.2, h: 0.8, col: EXK.cf, out: 0.14 });
    K.mirrorX({ x: 5.2, y: base(5.2) + 1.0, l: 1.5, h: 0.95, w: 1.9, zo: W(5.2) + 1.4, stalk: [4.4, base(4.4) + 0.5, zb(4.4) + 0.1] });
    // ---- the tail (see the header) ----
    const mb = K.mb, y = (x, z) => K.yAt(x, z || 0), TI = [172, 164, 152];
    // (a flat plate of thickness 2 * hz at zc, swept along a line of points [[x, y], ...] seen from the side, w
    // across the line: the swan necks)
    const blade = (pts, w, hz, zc, col) => {
      const rings = pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
        const nx = -ty / l * w / 2, ny = tx / l * w / 2;
        return [[p[0] + nx, p[1] + ny, zc - hz], [p[0] + nx, p[1] + ny, zc + hz], [p[0] - nx, p[1] - ny, zc + hz], [p[0] - nx, p[1] - ny, zc - hz]];
      });
      carLoft(mb, rings, (j, i) => [col, 0, i], { closed: true, capA: [col, 0], capB: [col, 0] });
    };
    // (an airfoil c long, its leading edge at x and its underside at y0 there, t thick, across z from -span to
    // span, its trailing edge raised by aoa: the wing's two elements)
    const foil = (x, y0, c, t, aoa, span, col) => {
      const sec = [[0, 0.5], [0.04, 0.92], [0.16, 1.0], [0.45, 0.82], [0.8, 0.4], [1, 0.1], [1, 0], [0.8, 0], [0.45, 0], [0.16, 0], [0.04, 0.1]];
      const ca = Math.cos(aoa), sa = Math.sin(aoa);
      const ring = z => sec.map(([u, v]) => [x - u * c * ca, y0 + v * t + u * c * sa, z]);
      carLoft(mb, [ring(-span), ring(-span * 0.5), ring(0), ring(span * 0.5), ring(span)], (j, i) => [col, 0, i], { closed: true, capA: [col, 0], capB: [col, 0] });
    };
    // the engine lid behind the rear window: a black vent over most of it with fins running back along it
    K.poly('top', [[-14.5, -3.9], [-19.2, -4.3], [-19.2, 4.3], [-14.5, 3.9]], EXK.mesh, 0, 0.06, 1, { tris: ct });
    for (let k = 0; k < 11; k++) {
      const z = -3.5 + k * 0.7;
      K.pod([-19.0, -17.0, -14.8].map(x => [x, y(x, z) - 0.25, y(x, z) + 0.12, 0.07]), z, EXK.cf, 0, 0.2);
    }
    // the ducktail: the lid's back edge turned up into a lip in the body's colour, right across over the lights
    K.pod([[-21.82, 8.5, 8.78, 6.6, 6.5], [-21.3, 8.35, 8.95, 7.1, 6.9], [-20.4, 8.4, y(-20.4) + 0.12, 7.0, 6.6], [-19.6, 8.4, y(-19.6) + 0.02, 6.6, 6.0]], 0, P, 4, 0.45, { smooth: true });
    // the light bar right across under the lip: a thin red line over a gloss black strip with PORSCHE in it, and
    // the lamps proper at its ends, wider and wrapping round the corners
    K.poly('rear', [[-8.0, 7.55], [8.0, 7.55], [8.0, 8.32], [-8.0, 8.32]], CK.dlo, 0, 0.07, 1, { wrap: 0.3 });
    K.poly('rear', [[-7.6, 8.06], [7.6, 8.06], [7.6, 8.2], [-7.6, 8.2]], [215, 22, 30], 6, 0.11, 1, { wrap: 0.3 });
    for (let k = 0; k < 7; k++) { const z = -3.3 + k * 1.1; K.poly('rear', [[z - 0.38, 7.7], [z + 0.38, 7.7], [z + 0.38, 7.94], [z - 0.38, 7.94]], [70, 70, 74], 0, 0.1); }
    K.lampP('rear', [[5.6, 7.62], [8.1, 7.6], [8.55, 7.9], [8.3, 8.22], [5.6, 8.0]], 6, [190, 20, 28], { wrap: 0.6, bez: 0.1 });
    K.both(sd => K.poly('rear', [[5.9, 7.8], [8.0, 7.78], [8.0, 7.86], [5.9, 7.88]], [70, 14, 18], 0, 0.13, sd, { wrap: 0.6 }));
    // the GT3 RS script under the light bar, a little left of the middle
    K.poly('rear', [[-1.6, 7.1], [-0.3, 7.1], [-0.3, 7.26], [-1.6, 7.26]], [96, 98, 104], 0, 0.1);
    // the plate on the bumper in the body's colour, and the lower bumper in black below it from corner to corner, a red reflector
    // at each end of it
    K.plateR(5.05, 4.9, 1.05);
    K.poly('rear', [[-7.4, 1.9], [7.4, 1.9], [8.5, 2.9], [8.6, 4.95], [7.6, 4.5], [-7.6, 4.5], [-8.6, 4.95], [-8.5, 2.9]], EXK.sat, 0, 0.07, 1, { wrap: 0.35 });
    K.both(sd => K.poly('rear', [[5.2, 3.75], [7.6, 3.75], [7.6, 4.08], [5.2, 4.08]], [150, 18, 24], 0, 0.11, sd, { wrap: 0.35 }));
    // behind each rear wheel the arch's outlet: black from the arch back round the corner, a carbon blade standing
    // out along its edge
    K.both(sd => {
      K.poly('side', [[-15.4, 1.5], [-15.4, 5.9], [-16.2, 5.9], [-16.7, 4.7], [-20.2, 4.8], [-20.2, 1.8]], EXK.sat, 0, 0.06, sd);
      carBox(mb, -15.95, 1.7, sd > 0 ? W(-15.8) - 0.5 : -W(-15.8) - 0.35, -15.65, 5.8, sd > 0 ? W(-15.8) + 0.35 : -W(-15.8) + 0.5, 0.06, EXK.cf, 0);
    });
    // the two titanium tips side by side in the middle, in a dark surround
    K.poly('rear', carRound((u, v) => [u, v], 0, 2.85, 3.0, 1.45, 0.5, 3), CK.dlo, 0, 0.09);
    for (const z of [-0.66, 0.66]) K.tip(2.85, z, 0.52, 1.0, TI);
    // the diffuser: a black floor out past the bumper, and strakes standing in it either side of the tips, deeper
    // toward the back
    K.pod([[-21.65, 0.9, 1.15, 6.6], [-17.8, 0.9, 1.15, 6.4]], 0, EXK.cf, 0, 0.2);
    for (const z of [-5.6, -4.4, -3.2, -2.0, 2.0, 3.2, 4.4, 5.6]) K.pod([[-21.75, 1.0, 2.1, 0.07], [-20.8, 1.1, 1.95, 0.07], [-19.0, 1.12, 1.4, 0.07]], z, EXK.cf, 0, 0.3);
    // the swan-neck wing: two carbon elements, the main plane and the flap over its back edge, on two necks that
    // rise from the lid, pass in front of its leading edge and hook over onto its top, with big end plates,
    // shallow at the front and tall at the back
    const wy = 12.35, ws = 7.95;
    foil(-16.9, wy, 3.6, 0.5, 0.06, ws, EXK.cf);
    foil(-19.55, wy + 0.62, 2.3, 0.32, 0.22, ws, EXK.cf2);
    K.both(sd => {
      K.pod([[-21.85, 11.85, 13.75, 0.08], [-21.3, 11.7, 13.95, 0.08], [-19.5, 11.75, 13.75, 0.08], [-17.6, 11.95, 13.25, 0.08], [-16.2, 12.3, 12.85, 0.08]], sd * (ws + 0.08), EXK.cf, 0, 0.4);
      const z = sd * 2.3, f = y(-18.9, z);
      blade([[-18.9, f - 0.3], [-18.3, f + 1.2], [-17.2, 11.0], [-16.65, 12.4], [-16.75, 13.0], [-17.3, 13.3], [-18.1, 13.15]], 0.5, 0.14, z, EXK.cf);
    });
    K.lamps.rear = [7.1, 7.9];
  },
}, [4572, 1900]);
