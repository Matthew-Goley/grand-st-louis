// ---------- people's animation: the skeleton and its clips ----------
// Every person (walkers, police on foot, the player) is one figure with joints: hips, waist, neck, shoulders,
// elbows, hip joints, knees and ankles. Each frame `animate(o)` works out a pose for them on the CPU (a list of
// 28 joint angles, POSE_N) and the vertex shader (VS_PED in 08y_people.js) bends the figure by it. A pose
// comes from a clip (idle, walk and run, flee, hands up, cower, beg, aim, punch, fight, lying down and getting
// up, phone, film, wave, clap, cheer, talk, point, shake a fist, dive, jump, land, cuff...). When the clip
// changes the old pose fades into the new one over a quarter second or so, so nobody snaps from one to the other.
// Everyone also gets their own small differences (stride, arm swing, posture, a limp, a swagger, how tall and
// broad they are, clothes), so a crowd never moves in step.
//
// Mesh space (the figure standing at the origin): x forward, y up, z to the figure's right. Units as the map.
// RIG holds each joint's pivot, by bone number (the part number each vertex of the mesh carries):
//   0 hips (the whole body turns about here)  1 waist  2 neck  3 left shoulder  4 left elbow  5 right shoulder
//   6 right elbow  7 left hip  8 left knee  9 left ankle  10 right hip  11 right knee  12 right ankle
//   13 right wrist (a gun in the hand turns here)  14 (a phone, rides on the right forearm)  15 (a dog's tail)
const RIG = [
  [0, 8.6, 0], [0, 9.7, 0], [0, 15.0, 0],
  [0, 13.9, -4.05], [0, 11.15, -4.3], [0, 13.9, 4.05], [0, 11.15, 4.3],
  [0.1, 8.3, -1.7], [0.1, 4.75, -1.7], [0, 1.3, -1.7],
  [0.1, 8.3, 1.7], [0.1, 4.75, 1.7], [0, 1.3, 1.7],
  [0.2, 8.0, 4.4], [0, 0, 0], [0, 0, 0],
];
// The pose: 28 numbers (radians unless said), in the order the shader reads them
//   0-2 the whole body moved (x forward, y up, z right)   3 lean forward   4 roll (tip to the right)   5 turn
//   6 waist bend forward   7 waist turn   8 waist tip sideways   9 head nod down   10 head turn   11 head tilt
//   12-15 left arm: swing forward, raise out to the side, turn outward, elbow bend
//   16-19 right arm, the same
//   20-23 left leg: swing forward, spread out, knee bend, ankle (toes up)
//   24-27 right leg, the same
const POSE_N = 28, PQ = { DX: 0, DY: 1, DZ: 2, LEAN: 3, ROLL: 4, TURN: 5, SP: 6, SY: 7, SR: 8, HP: 9, HY: 10, HR: 11, LA: 12, RA: 16, LL: 20, RL: 24 };
const setArm = (q, side, flex, raise, twist, elbow) => { const o = side ? 16 : 12; q[o] = flex; q[o + 1] = raise; q[o + 2] = twist; q[o + 3] = elbow; };
const setLeg = (q, side, flex, spread, knee, ankle) => { const o = side ? 24 : 20; q[o] = flex; q[o + 1] = spread; q[o + 2] = knee; q[o + 3] = ankle; };
// swaps left and right (for a punch with the other hand, a wave with the left...)
function mirrorPose(q) {
  for (let k = 0; k < 4; k++) { let s = q[12 + k]; q[12 + k] = q[16 + k]; q[16 + k] = s; s = q[20 + k]; q[20 + k] = q[24 + k]; q[24 + k] = s; }
  q[2] = -q[2]; q[4] = -q[4]; q[5] = -q[5]; q[7] = -q[7]; q[8] = -q[8]; q[10] = -q[10]; q[11] = -q[11];
}
// sets each ankle so the foot lies flat on the ground whatever the hip, knee and lean (the clip's ankle number
// then means how far the toes point up from flat)
function flatFeet(q) { for (const o of [20, 24]) q[o + 3] += q[o + 2] - q[o] + q[PQ.LEAN]; }
const smooth01 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// a cheap smooth wobble between -1 and 1 (for looking about, fidgeting)
const wob = t => Math.sin(t) * 0.6 + Math.sin(t * 2.31 + 1.7) * 0.3 + Math.sin(t * 5.13 + 0.4) * 0.1;

// ---------- each person's own way of moving ----------
// made once per person: stride, arm swing, posture, limp, swagger, build and clothes (bit flags for the shader:
// 1 long sleeves, 2 shorts, 4 long hair, 8 a cap, 16 white shoes)
function animVary(o) {
  const R = Math.random;
  const v = {
    seed: R() * 100, stride: rr(0.88, 1.12), arm: rr(0.7, 1.25), post: rr(-0.03, 0.12), limp: R() < 0.05 ? rr(0.35, 0.7) : 0,
    swag: R() < 0.16 ? rr(0.5, 1) : rr(0, 0.2), fq: rr(0.7, 1.35), idle: R() < 0.55 ? 0 : 1 + Math.floor(R() * 3), hs: rr(0.92, 1.07), girth: rr(0.9, 1.16),
    flags: (R() < 0.45 ? 1 : 0) | (R() < 0.12 ? 2 : 0) | (R() < 0.35 ? 4 : 0) | (R() < 0.15 ? 8 : 0) | (R() < 0.25 ? 16 : 0), punch: 0,
  };
  if (v.flags & 1) v.flags &= ~2; // (no long sleeves with shorts)
  if (o === player) Object.assign(v, { stride: 1.05, arm: 1, post: 0.02, limp: 0, swag: 0.35, idle: 0, hs: 1.02, girth: 1.04, flags: 16 });
  else if (o.cop) Object.assign(v, { limp: 0, swag: rr(0.2, 0.5), idle: 2, hs: rr(1, 1.06), girth: rr(1, 1.14), flags: 1 | 8 });
  return v;
}

// ---------- the clips ----------
// Each clip writes a whole pose into q (which starts all zeros: standing straight, arms hanging) from a, the
// person's animation state (a.t seconds in this clip, a.ph the stride phase, a.run 0 walking to 1 running,
// a.k a clip's own number), and v, the person's own way of moving.
function gait(q, a, v, flail) {
  const run = a.run, ph = a.ph, A = lerp(0.42, 0.78, run) * v.stride, AA = lerp(0.42, 0.9, run) * v.arm * (1 - v.limp * 0.4);
  for (let side = 0; side < 2; side++) {
    const p = ph + side * Math.PI, s1 = Math.sin(p), sw = Math.max(0, Math.cos(p + 0.5)), bad = side === 1 ? v.limp : 0;
    const hip = A * s1 + run * 0.12, knee = lerp(0.1, 0.3, run) + lerp(0.95, 1.85, run) * Math.pow(sw, 1.4) * (1 - bad * 0.8) + 0.12 * Math.max(0, Math.sin(p - 1.2));
    // the foot: flat on the ground while it carries the body, heel first as it lands, toes last as it leaves
    const pitch = (s1 > 0 ? 0.22 : 0.4 - run * 0.15) * s1 + 0.12 * sw;
    setLeg(q, side, hip, 0.03 + v.swag * 0.03, knee, pitch + knee - hip + run * 0.1);
    const fl = -AA * s1 * (side ? 1 : 1);
    if (flail) setArm(q, side, Math.sin(p * 1.5 + side) * 1.3 + 0.6, 0.55 + 0.45 * Math.abs(Math.sin(p * 2 + side * 1.3)), 0.4, 0.5 + 0.4 * Math.sin(p * 3));
    else setArm(q, side, fl + run * 0.15, 0.1 + v.swag * 0.16 + run * 0.06, -0.1, lerp(0.22, 1.45, run) + 0.25 * Math.max(0, fl) + v.swag * 0.15);
  }
  // arms swing against the legs, the shoulders turn against the hips, the body sways over the foot it stands on
  // (the legs are q[20] left and q[24] right: the left arm swings with the right leg)
  const s = Math.sin(ph), tw = (0.09 + run * 0.08) * (1 + v.swag * 0.7);
  q[PQ.SY] = -tw * s; q[PQ.TURN] = tw * 0.7 * s;
  q[PQ.DZ] = (0.32 - run * 0.15) * Math.cos(ph) * (1 + v.swag * 0.6);
  q[PQ.ROLL] = 0.035 * Math.cos(ph) * (1 + v.swag) + v.limp * 0.06 * Math.max(0, -Math.sin(ph));
  q[PQ.SP] = v.post + run * 0.26 + (flail ? 0.05 : 0); q[PQ.SR] = v.limp * 0.12 * Math.max(0, Math.sin(ph + Math.PI));
  q[PQ.HY] = -(q[PQ.SY] + q[PQ.TURN]) * 0.8; q[PQ.HP] = -q[PQ.SP] * 0.55 + 0.04;
  q[PQ.LEAN] = run * 0.1;
  // fleeing: every couple of seconds a look back over the shoulder
  if (flail && (a.t + v.seed) % 2.6 < 0.7) q[PQ.HY] += (v.seed % 2 < 1 ? 1.25 : -1.25);
}
function idlePose(q, a, v) {
  const t = a.t + v.seed * 7, br = Math.sin(t * 1.7), w = Math.sin(t * 0.45 * v.fq + v.seed);
  q[PQ.SP] = v.post + 0.015 * br; q[PQ.DZ] = 0.55 * w; q[PQ.ROLL] = 0.03 * w; q[PQ.SR] = -0.02 * w;
  // the weight shifts from foot to foot: the free leg's knee bends a little
  setLeg(q, 0, 0.06 * Math.max(0, w), 0.06, 0.26 * Math.max(0, w), 0);
  setLeg(q, 1, 0.06 * Math.max(0, -w), 0.06, 0.26 * Math.max(0, -w), 0);
  flatFeet(q);
  // looking about now and then
  q[PQ.HY] = 0.55 * wob(t * 0.33 * v.fq); q[PQ.HP] = 0.06 * Math.sin(t * 0.41) - 0.02; q[PQ.HR] = 0.05 * wob(t * 0.2);
  const st = v.idle;
  if (st === 1) { setArm(q, 0, 0.5, -0.8, -1.3, 0.75); setArm(q, 1, 0.6, -0.8, -1.3, 0.7); } // arms folded
  else if (st === 2) { setArm(q, 0, -0.4, 0.4, -0.9, 1.3); setArm(q, 1, -0.4, 0.4, -0.9, 1.3); } // hands on hips
  else if (st === 3) { setArm(q, 0, -0.6, -0.1, -1.4, 0.7); setArm(q, 1, -0.6, -0.1, -1.4, 0.7); } // hands behind the back
  else { setArm(q, 0, 0.02, 0.1 + 0.012 * br, 0, 0.16); setArm(q, 1, 0.02, 0.1 + 0.012 * br, 0, 0.16); }
}
// the arms of each upper-body clip, which also go over walking legs (aiming while walking, a phone call on the move)
const UPPER = {
  aim(q, a, v) { setArm(q, 1, 1.4, -0.4, -0.6, 0.1); setArm(q, 0, 1.0, -0.7, -0.6, 0.5); q[PQ.SY] = 0.18; q[PQ.HY] = -0.18; q[PQ.HP] = 0.02; q[PQ.SP] = 0.04; },
  // a long gun: the right hand at the shoulder, the left out under the barrel
  rifle(q, a, v) { setArm(q, 1, 0.3, 0.2, -0.9, 2.2); setArm(q, 0, 1.0, -0.7, -0.3, 0.4); q[PQ.SY] = 0.3; q[PQ.HY] = -0.3; q[PQ.HP] = 0.08; },
  // one-handed, held out sideways a little (a tough guy's pistol)
  aim1(q, a, v) { setArm(q, 1, 1.45, 0.05, -0.3, 0.1); setArm(q, 0, 0.05, 0.14, 0, 0.3); q[PQ.SY] = 0.42; q[PQ.HY] = -0.42; },
  text(q, a, v) { setArm(q, 1, 0.4, -0.4, -0.7, 1.0); setArm(q, 0, 0.4, -0.4, -0.7, 1.0); q[PQ.HP] = 0.5; },
  call(q, a, v) { setArm(q, 1, 0.7, 0.7, -0.6, 2.5); q[PQ.HR] = 0.16; q[PQ.HY] = 0.35 * wob(a.t * 0.4); },
  leash(q, a, v) { setArm(q, 0, 0.4, 0.1, -0.2, 0.6); },
  guard(q, a, v) { setArm(q, 0, 0.95, -0.35, -0.5, 2.0); setArm(q, 1, 0.85, -0.3, -0.5, 2.1); q[PQ.SY] = 0.2; q[PQ.HP] = 0.12; },
  // palms out, backing off ("Easy, easy")
  easy(q, a, v) { const s = 0.08 * Math.sin(a.t * 3); setArm(q, 0, 0.7 + s, 0.2, -0.1, 1.7); setArm(q, 1, 0.7 - s, 0.2, -0.1, 1.7); q[PQ.HP] = -0.12; q[PQ.SP] = -0.06; },
  cuff(q, a, v) { setArm(q, 0, 0.9, -0.3, -0.7, 0.4); setArm(q, 1, 0.9, -0.3, -0.7, 0.4); q[PQ.SP] = 0.28; q[PQ.HP] = 0.25; },
  carry(q, a, v) { setArm(q, 1, 0.08, 0.12, 0, 0.3); },
  // a stack of bricks held in front at the chest, both hands under it (Story, 09f_mission1.js)
  haul(q, a, v) { setArm(q, 0, 0.95, -0.3, -0.35, 1.35); setArm(q, 1, 0.95, -0.3, -0.35, 1.35); q[PQ.SP] = -0.04; q[PQ.HP] = 0.08; },
};
const CLIP = {
  idle: { f: idlePose },
  move: { f: (q, a, v) => gait(q, a, v, false) },
  flee: { f: (q, a, v) => gait(q, a, v, true), blend: 0.18 },
  // hands up: both arms raised high above the head in a wide V, elbows only a little bent, a nervous tremble
  // (the arms well above the shoulders, so it reads as "don't shoot" from any distance)
  handsup: { f(q, a, v) {
    const tr = 0.03 * Math.sin(a.t * 23 + v.seed), r = smooth01(a.t / 0.35);
    setArm(q, 0, 0.15, lerp(0.5, 2.45, r) + tr, 1.45, lerp(0.6, 0.45, r)); setArm(q, 1, 0.15, lerp(0.5, 2.45, r) - tr, 1.45, lerp(0.6, 0.45, r));
    setLeg(q, 0, 0.05, 0.07, 0.12, 0); setLeg(q, 1, 0.05, 0.07, 0.12, 0); flatFeet(q);
    q[PQ.SP] = -0.06; q[PQ.HP] = 0.12 + 0.05 * Math.sin(a.t * 1.3); q[PQ.HY] = 0.12 * wob(a.t * 0.9 + v.seed);
  }, blend: 0.22 },
  // crouched low, arms wrapped over the head, shaking
  cower: { f(q, a, v) {
    const sh = 0.04 * Math.sin(a.t * 19);
    setLeg(q, 0, 1.95, 0.22, 2.35, 0); setLeg(q, 1, 1.95, 0.22, 2.35, 0);
    setArm(q, 0, 2.7 + sh, -0.4, -0.8, 0.5); setArm(q, 1, 2.7 - sh, -0.4, -0.8, 0.5);
    q[PQ.SP] = 0.75; q[PQ.HP] = 0.55; q[PQ.LEAN] = 0.18; q[PQ.DX] = -1.2; flatFeet(q);
  }, blend: 0.3 },
  // on both knees, hands together, pleading
  beg: { f(q, a, v) {
    const p = 0.14 * Math.sin(a.t * 6.5);
    setLeg(q, 0, 0.05, 0.12, 1.62, -1.45); setLeg(q, 1, 0.05, 0.12, 1.62, -1.45);
    setArm(q, 0, 0.8 + p, -0.6, -0.7, 0.6); setArm(q, 1, 0.8 + p, -0.6, -0.7, 0.6);
    q[PQ.SP] = 0.12; q[PQ.HP] = -0.3; q[PQ.HY] = 0.1 * Math.sin(a.t * 2.1);
  }, blend: 0.35 },
  // a jab: a.k 0 right hand, 1 left. 0.3 s out and back, the body turning into it
  punch: { f(q, a, v) {
    const e = Math.sin(Math.PI * clamp(a.t / 0.28, 0, 1)), ee = Math.pow(e, 0.7);
    setArm(q, 1, lerp(0.85, 1.5, ee), lerp(-0.3, -0.5, ee), lerp(-0.5, -0.9, ee), lerp(2.1, 0.1, ee)); setArm(q, 0, 0.95, -0.35, -0.5, 2.0);
    setLeg(q, 0, 0.32, 0.08, 0.25, 0); setLeg(q, 1, -0.22, 0.1, 0.18, 0); flatFeet(q);
    q[PQ.SY] = lerp(0.28, -0.42, ee); q[PQ.SP] = 0.06 + 0.12 * ee; q[PQ.HY] = -q[PQ.SY] * 0.8; q[PQ.HP] = 0.1; q[PQ.DX] = 0.6 * ee;
    if (a.k) mirrorPose(q);
  }, blend: 0.07 },
  // squared up, fists high, bouncing on the toes
  fight: { f(q, a, v) {
    const b = Math.sin(a.t * 9);
    setLeg(q, 0, 0.35, 0.1, 0.38 + 0.12 * b, 0); setLeg(q, 1, -0.22, 0.12, 0.3 + 0.12 * b, 0); flatFeet(q);
    UPPER.guard(q, a, v); q[PQ.SY] = 0.25 + 0.04 * b; q[PQ.SP] = 0.12;
  }, blend: 0.2 },
  // lying flat (a.k: 0 on the back, 1 face down); for the last second it gets up (a.up 0..1)
  down: { f(q, a, v) {
    const lie = Array(POSE_N).fill(0), up = a.up || 0;
    if (a.k) { lie[PQ.LEAN] = 1.5; setArm(lie, 0, 2.6, 0.45, 0, 0.5); setArm(lie, 1, 2.4, 0.5, 0, 0.6); setLeg(lie, 0, -0.08, 0.16, 0.3, -1); setLeg(lie, 1, -0.05, 0.1, 0.1, -1); lie[PQ.HY] = 0.9; lie[PQ.HP] = -0.5; }
    else { lie[PQ.LEAN] = -1.5; setArm(lie, 0, -0.1, 1.05, 0, 0.45); setArm(lie, 1, -0.15, 0.85, 0, 0.3); setLeg(lie, 0, 0.1, 0.24, 0.35, 0.3); setLeg(lie, 1, 0.3, 0.12, 0.7, 0.3); lie[PQ.HY] = 0.45; lie[PQ.HR] = 0.2; }
    // the knock wears off: wriggle a little
    if (!up) { lie[12] += 0.08 * Math.sin(a.t * 2); lie[24] += 0.06 * Math.sin(a.t * 1.6 + 1); q.set(lie); return; }
    // getting up: lying, sitting up (or pushing up off the ground), crouching, standing
    const sit = Array(POSE_N).fill(0), crouch = Array(POSE_N).fill(0);
    if (a.k) { sit[PQ.LEAN] = 1.0; setArm(sit, 0, 1.45, 0.25, 0, 0.15); setArm(sit, 1, 1.45, 0.25, 0, 0.15); setLeg(sit, 0, 0.6, 0.12, 1.4, -0.5); setLeg(sit, 1, 0.2, 0.12, 0.9, -0.6); sit[PQ.HP] = -0.6; }
    else { sit[PQ.LEAN] = -0.3; sit[PQ.SP] = 0.75; setArm(sit, 0, -0.55, 0.3, 0, 0.2); setArm(sit, 1, -0.55, 0.3, 0, 0.2); setLeg(sit, 0, 1.4, 0.15, 0.5, 0.3); setLeg(sit, 1, 1.5, 0.1, 1.6, 0.2); sit[PQ.HP] = -0.25; }
    crouch[PQ.LEAN] = 0.2; crouch[PQ.SP] = 0.45; setArm(crouch, 0, 0.6, 0.15, 0, 0.7); setArm(crouch, 1, 0.5, 0.15, 0, 0.6); setLeg(crouch, 0, 1.7, 0.12, 2.1, 0); setLeg(crouch, 1, 0.9, 0.12, 1.2, 0); flatFeet(crouch); crouch[PQ.HP] = -0.2;
    const keys = [lie, sit, crouch, null], kf = up * 3, i = Math.min(2, Math.floor(kf)), f = smooth01(kf - i), A0 = keys[i];
    const B = keys[i + 1] || Array(POSE_N).fill(0);
    if (!keys[i + 1]) { setArm(B, 0, 0, 0.1, 0, 0.2); setArm(B, 1, 0, 0.1, 0, 0.2); }
    for (let k = 0; k < POSE_N; k++) q[k] = lerp(A0[k], B[k], f);
  }, blend: 0.3 },
  // a leap sideways out of a car's way, landing flat on the front
  dive: { f(q, a, v) {
    const k = smooth01(a.t / 0.3);
    q[PQ.LEAN] = lerp(0.6, 1.45, k); q[PQ.DY] = 7 * Math.sin(Math.PI * clamp(a.t / 0.45, 0, 1));
    setArm(q, 0, 2.7, 0.35, 0, 0.3); setArm(q, 1, 2.7, 0.35, 0, 0.3); setLeg(q, 0, -0.15, 0.12, 0.5, -0.6); setLeg(q, 1, 0.05, 0.12, 0.2, -0.6); q[PQ.HP] = -0.7;
  }, blend: 0.12, air: 1 },
  // in deep water (02c_river.js): the front crawl, the body nearly flat, the arms turning over in turn and the legs
  // kicking; and treading water, upright, the arms sweeping and the legs cycling
  swim: { f(q, a, v) {
    const ph = a.t * 4.2;
    q[PQ.LEAN] = 1.3; q[PQ.HP] = -0.95; q[PQ.ROLL] = 0.18 * Math.sin(ph);
    for (const sd of [0, 1]) { const p = ph + sd * Math.PI; setArm(q, sd, 1.6 - 1.7 * Math.cos(p), 0.2 + 0.25 * Math.max(0, Math.sin(p)), 0, 0.25 + 0.6 * Math.max(0, Math.sin(p))); }
    setLeg(q, 0, 0.2 * Math.sin(ph * 2), 0.08, 0.25, -0.7); setLeg(q, 1, -0.2 * Math.sin(ph * 2), 0.08, 0.25, -0.7);
  }, blend: 0.25, air: 1 },
  tread: { f(q, a, v) {
    const ph = a.t * 3;
    q[PQ.LEAN] = 0.15;
    setArm(q, 0, 0.55, 0.85 + 0.35 * Math.sin(ph), 0, 0.6); setArm(q, 1, 0.55, 0.85 + 0.35 * Math.sin(ph + 1), 0, 0.6);
    setLeg(q, 0, 0.5 + 0.4 * Math.sin(ph), 0.12, 0.9 + 0.4 * Math.sin(ph), 0); setLeg(q, 1, 0.5 - 0.4 * Math.sin(ph), 0.12, 0.9 - 0.4 * Math.sin(ph), 0);
  }, blend: 0.25, air: 1 },
  jump: { f(q, a, v) {
    setLeg(q, 0, 0.75, 0.08, 1.2, -0.3); setLeg(q, 1, 0.35, 0.08, 0.7, -0.4); setArm(q, 0, 0.45, 0.55, 0, 0.6); setArm(q, 1, -0.2, 0.55, 0, 0.5); q[PQ.SP] = 0.1;
  }, blend: 0.1, air: 1 },
  land: { f(q, a, v) {
    const k = 1 - smooth01(a.t / 0.3);
    setLeg(q, 0, 0.8 * k, 0.12, 1.4 * k, 0); setLeg(q, 1, 0.8 * k, 0.12, 1.4 * k, 0); flatFeet(q); setArm(q, 0, 0.3, 0.4 * k, 0, 0.5); setArm(q, 1, 0.3, 0.4 * k, 0, 0.5); q[PQ.SP] = 0.4 * k;
  }, blend: 0.05 },
  call: { f(q, a, v) { idlePose(q, a, v); UPPER.call(q, a, v); setArm(q, 0, -0.35, 0.62, -1.2, 1.55); } },
  text: { f(q, a, v) { idlePose(q, a, v); UPPER.text(q, a, v); } },
  // filming something with a phone held up
  film: { f(q, a, v) { idlePose(q, a, v); setArm(q, 1, 1.8, -0.5, -0.4, 0.4); setArm(q, 0, 1.6, -0.7, -0.5, 0.4); q[PQ.HY] = 0; q[PQ.HP] = 0; } },
  wave: { f(q, a, v) { idlePose(q, a, v); setArm(q, 1, 0.2, 2.45, 1.2, 0.5 + 0.4 * Math.sin(a.t * 10)); q[PQ.HP] = -0.05; } },
  clap: { f(q, a, v) {
    idlePose(q, a, v); const c = 0.5 + 0.5 * Math.sin(a.t * 15);
    setArm(q, 0, 1.1, -0.6 + 0.3 * c, -0.8, 0.5); setArm(q, 1, 1.1, -0.6 + 0.3 * c, -0.8, 0.5); q[PQ.HP] = -0.08;
  } },
  cheer: { f(q, a, v) {
    idlePose(q, a, v); const c = Math.sin(a.t * 8);
    setArm(q, 0, 0.45, 2.55 + 0.15 * c, 0.6, 0.35); setArm(q, 1, 0.45, 2.55 - 0.15 * c, 0.6, 0.35); setLeg(q, 0, 0.1, 0.1, 0.25 + 0.2 * Math.max(0, c), 0); setLeg(q, 1, 0.1, 0.1, 0.25 + 0.2 * Math.max(0, c), 0); q[PQ.HP] = -0.15;
  } },
  // chatting: a.k 1 while talking (hands going), 0 while listening (nodding)
  talk: { f(q, a, v) {
    idlePose(q, a, v); const t = a.t + v.seed;
    if (a.k) { setArm(q, 1, 0.55 + 0.3 * wob(t * 2.2), 0.18, -0.2, 1.35 + 0.25 * wob(t * 3.1)); if (v.seed % 3 < 1.5) setArm(q, 0, 0.4 + 0.25 * wob(t * 1.9 + 2), 0.2, -0.2, 1.3); q[PQ.HP] = 0.06 * Math.sin(t * 4); }
    else { q[PQ.HP] = 0.1 + 0.08 * Math.max(0, Math.sin(t * 2.6)); }
    q[PQ.HY] *= 0.2;
  } },
  point: { f(q, a, v) { idlePose(q, a, v); setArm(q, 1, 1.45, 0.12, 0, 0.04); q[PQ.SY] = 0.15; q[PQ.HY] = -0.1; } },
  shakefist: { f(q, a, v) {
    idlePose(q, a, v); const s = Math.sin(a.t * 14);
    setArm(q, 1, 1.9, 0.5, -0.5, 1.4 + 0.3 * s); q[PQ.SP] = 0.12; q[PQ.HP] = -0.05; q[PQ.HY] = 0;
  } },
  // standing ready with a pistol out, or a cop holding someone (the arms come from UPPER)
  stand: { f: idlePose },
  // sitting on a chair: thighs level, shins straight down, hands in the lap (the lowest point, the feet, stays on
  // the ground, so the seat is at knee height)
  sit: { f(q, a, v) {
    setLeg(q, 0, 1.5, 0.14, 1.55, 0); setLeg(q, 1, 1.5, 0.1, 1.55, 0); flatFeet(q);
    setArm(q, 0, 0.6, 0.05, -0.25, 1.0); setArm(q, 1, 0.6, 0.05, -0.25, 1.0);
    q[PQ.SP] = -0.05; q[PQ.HP] = 0.05 + 0.03 * Math.sin(a.t * 0.5); q[PQ.HY] = 0.22 * wob(a.t * 0.15 + v.seed);
  } },
  // prying at a wall with a crowbar held in both hands, braced; a.k is a pull, 1 at its height easing back to 0
  pry: { f(q, a, v) {
    const k = a.k || 0;
    setLeg(q, 0, 0.32, 0.12, 0.5 + 0.1 * k, 0); setLeg(q, 1, -0.18, 0.1, 0.22, 0); flatFeet(q);
    setArm(q, 1, 1.15 - 0.15 * k, -0.28, -0.45, 0.75 - 0.35 * k); setArm(q, 0, 1.05 - 0.15 * k, -0.48, -0.4, 0.85 - 0.35 * k);
    q[PQ.SP] = 0.2 - 0.34 * k; q[PQ.LEAN] = 0.04 - 0.12 * k; q[PQ.HP] = 0.12; q[PQ.DX] = -0.7 * k; q[PQ.SY] = 0.1;
  }, blend: 0.12 },
};

// ---------- forward kinematics: where a point on the body ends up (for keeping the feet on the ground) ----------
// the same joint maths as the shader. Matrices are 9 numbers, row by row.
const m3 = {
  x(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; },
  y(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; },
  z(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
  mul(A, B) { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; },
};
function fkJoint(m, piv, p) {
  const x = p[0] - piv[0], y = p[1] - piv[1], z = p[2] - piv[2];
  p[0] = m[0] * x + m[1] * y + m[2] * z + piv[0]; p[1] = m[3] * x + m[4] * y + m[5] * z + piv[1]; p[2] = m[6] * x + m[7] * y + m[8] * z + piv[2];
}
// points that can touch the ground: toes, heels and knees, the seat, the back and front of the chest and head,
// the hands. [bone, x, y, z]
const GROUND_PTS = [
  [9, 2.55, 0, -1.7], [9, -1.0, 0, -1.7], [12, 2.55, 0, 1.7], [12, -1.0, 0, 1.7],
  [8, 0.9, 4.75, -1.7], [11, 0.9, 4.75, 1.7], [8, 0.3, 1.6, -1.7], [11, 0.3, 1.6, 1.7],
  [0, -1.9, 7.6, 0], [0, 0, 7.4, -1.6], [0, 0, 7.4, 1.6], [0, 1.6, 8, 0],
  [1, -2.0, 12.4, 0], [1, 2.0, 12.4, 0], [1, 0, 14.2, -3.6], [1, 0, 14.2, 3.6],
  [2, -1.9, 17.4, 0], [2, 2.0, 17.2, 0], [2, 0, 19.6, 0],
  [4, 0, 7.4, -4.4], [6, 0, 7.4, 4.4],
];
function fkLowest(q) {
  const M = {
    root: m3.mul(m3.mul(m3.y(q[5]), m3.x(q[4])), m3.z(-q[3])),
    chest: m3.mul(m3.mul(m3.y(q[7]), m3.x(q[8])), m3.z(-q[6])),
    head: m3.mul(m3.mul(m3.y(q[10]), m3.z(-q[9])), m3.x(q[11])),
    shL: m3.mul(m3.mul(m3.z(q[12]), m3.x(q[13])), m3.y(q[14])), elL: m3.z(q[15]),
    shR: m3.mul(m3.mul(m3.z(q[16]), m3.x(-q[17])), m3.y(-q[18])), elR: m3.z(q[19]),
    hipL: m3.mul(m3.x(q[21]), m3.z(q[20])), knL: m3.z(-q[22]), anL: m3.z(q[23]),
    hipR: m3.mul(m3.x(-q[25]), m3.z(q[24])), knR: m3.z(-q[26]), anR: m3.z(q[27]),
  };
  let lo = 1e9;
  const p = [0, 0, 0];
  for (const g of GROUND_PTS) {
    const b = g[0]; p[0] = g[1]; p[1] = g[2]; p[2] = g[3];
    if (b === 4) { fkJoint(M.elL, RIG[4], p); fkJoint(M.shL, RIG[3], p); }
    if (b === 6) { fkJoint(M.elR, RIG[6], p); fkJoint(M.shR, RIG[5], p); }
    if (b === 2) fkJoint(M.head, RIG[2], p);
    if (b >= 1 && b <= 6) fkJoint(M.chest, RIG[1], p);
    if (b === 9) fkJoint(M.anL, RIG[9], p);
    if (b === 12) fkJoint(M.anR, RIG[12], p);
    if (b === 8 || b === 9) fkJoint(M.knL, RIG[8], p);
    if (b === 11 || b === 12) fkJoint(M.knR, RIG[11], p);
    if (b >= 7 && b <= 9) fkJoint(M.hipL, RIG[7], p);
    if (b >= 10 && b <= 12) fkJoint(M.hipR, RIG[10], p);
    fkJoint(M.root, RIG[0], p);
    if (p[1] < lo) lo = p[1];
  }
  return lo;
}

// ---------- running the clips ----------
// o.an is the person's animation state. Each frame a chooser (animChoose) says which clip they want (a.want), an
// upper-body clip to lay over it (a.wantUp, for aiming or a phone while walking), how fast they move (a.spd) and
// what they look at (a.look, a map point). Then animate works out the pose, blending from the last one.
const _apq = new Float32Array(POSE_N), _apu = new Float32Array(POSE_N);
function animState(o) {
  return { clip: 'idle', want: 'idle', t: rr(0, 9), ph: rr(0, TAU), run: 0, k: 0, up: 0, q: new Float32Array(POSE_N), snap: new Float32Array(POSE_N), bw: 1, bd: 0.25,
    upC: null, wantUp: null, uw: 0, look: null, lw: 0, ly: 0, lp: 0, gw: 1, lt: game.time, spd: 0, prop: 0, droop: 0, wantProp: 0 };
}
function animate(o) {
  const a = o.an || (o.an = animState(o)), v = o.av || (o.av = animVary(o));
  let dt = game.time - a.lt; a.lt = game.time;
  dt = clamp(dt, 0, 0.1);
  animChoose(o, a, v, dt);
  if (a.want !== a.clip) { a.snap.set(a.q); a.bw = 0; a.clip = a.want; a.t = 0; a.bd = (CLIP[a.clip] && CLIP[a.clip].blend) || 0.25; }
  a.t += dt; a.bw = Math.min(1, a.bw + dt / a.bd);
  // walking to running, smoothly, and the stride phase moves on by the distance covered, so the feet do not slide
  const runT = clamp((a.spd - 45) / 50, 0, 1);
  a.run += (runT - a.run) * Math.min(1, dt * 5);
  const A = lerp(0.42, 0.78, a.run) * v.stride, stride = 4 * 7.6 * Math.sin(A) * (1 + a.run * 0.55) * v.hs;
  a.ph = (a.ph + TAU * a.spd * dt / Math.max(4, stride) * (1 - v.limp * 0.3 * Math.max(0, -Math.sin(a.ph)))) % TAU;
  // the clip, then the upper body over it, then the head turned toward what they look at
  const C = CLIP[a.clip] || CLIP.idle, q = _apq;
  q.fill(0); C.f(q, a, v);
  if (a.wantUp !== a.upC && a.uw <= 0.01) a.upC = a.wantUp;
  a.uw = clamp(a.uw + (a.wantUp && a.wantUp === a.upC ? dt : -dt) * 6, 0, 1);
  if (a.upC && a.uw > 0 && UPPER[a.upC]) {
    const u = _apu; u.set(q); UPPER[a.upC](u, a, v);
    const w = smooth01(a.uw);
    for (let k = 6; k < 20; k++) q[k] = lerp(q[k], u[k], w);
  }
  const lk = a.look;
  let ly = 0, lp = 0;
  if (lk) {
    const da = angNorm(Math.atan2(lk[1] - o.y, lk[0] - o.x) - o.dir);
    if (Math.abs(da) < 2.1) { ly = clamp(da, -1.15, 1.15); lp = lk[2] || 0; }
  }
  a.lw = clamp(a.lw + (lk && ly ? dt : -dt) * 4, 0, 1);
  if (ly) a.ly = ly;
  if (lk) a.lp = lp;
  if (a.lw > 0) { const w = smooth01(a.lw); q[PQ.HY] = lerp(q[PQ.HY], a.ly * 0.8, w); q[PQ.SY] += a.ly * 0.22 * w; q[PQ.HP] += a.lp * w; }
  // blend from the last clip's pose
  const e = smooth01(a.bw);
  for (let k = 0; k < POSE_N; k++) a.q[k] = lerp(a.snap[k], q[k], e);
  // keep the lowest point of the body on the ground (feet when standing, knees when kneeling, the back when lying),
  // except in the air (a jump, a dive)
  const air = C.air ? 1 : 0;
  a.gw += ((air ? 0 : 1) - a.gw) * Math.min(1, dt * 14);
  if (a.gw > 0.01) a.q[PQ.DY] -= fkLowest(a.q) * a.gw;
  // what the hand holds: 1 a gun, 2 a phone; a gun not being aimed hangs down along the leg
  a.prop = a.wantProp;
  const aiming = (a.upC === 'aim' || a.upC === 'rifle' || a.upC === 'aim1') && a.uw > 0.5;
  a.droop += ((aiming ? 0 : 1) - a.droop) * Math.min(1, dt * 10);
  if (o.animForce && o.animDroop !== undefined) a.droop = o.animDroop; // (a forced clip may hold its prop level: the crowbar)
  return a;
}

// ---------- dogs ----------
// A dog on a lead is drawn with the same shader as people, with its own joints (DOG_RIG, same bone numbers:
// 0 body, 1 shoulders, 2 head, 3-6 front legs, 7-12 back legs, 15 the tail). Its pose is a trot by how fast it
// goes, or standing about with its head up and its tail wagging.
const DOG_RIG = [
  [0, 5, 0], [1.5, 5.2, 0], [4.2, 6.6, 0],
  [3.2, 4.8, -1.1], [3.2, 2.6, -1.1], [3.2, 4.8, 1.1], [3.2, 2.6, 1.1],
  [-3.4, 4.8, -1.15], [-3.6, 2.8, -1.15], [-3.5, 1.0, -1.15],
  [-3.4, 4.8, 1.15], [-3.6, 2.8, 1.15], [-3.5, 1.0, 1.15],
  [0, 0, 0], [0, 0, 0], [-4.8, 5.6, 0],
];
function dogPose(g, dt) {
  const q = g.q || (g.q = new Float32Array(POSE_N));
  const sp = Math.hypot(g.vx, g.vy), mv = clamp(sp / 30, 0, 1);
  g.mv = (g.mv || 0) + (mv - (g.mv || 0)) * Math.min(1, dt * 6);
  g.ph = ((g.ph || 0) + sp * dt / 11 * TAU) % TAU;
  g.t = (g.t || 0) + dt;
  const m = g.mv, ph = g.ph, A = 0.5 * m, wag = 0.45 + 0.25 * (1 - m);
  q.fill(0);
  for (let s = 0; s < 2; s++) {
    const f = ph + s * Math.PI, b = f + Math.PI, lf = Math.max(0, Math.cos(f + 0.5)), lb = Math.max(0, Math.cos(b + 0.5));
    setArm(q, s, A * Math.sin(f), 0, 0, -0.9 * lf * m);
    setLeg(q, s, A * Math.sin(b) - 0.1, 0, 0.55 * lb * m + 0.05, -0.4 * lb * m);
  }
  q[PQ.DY] = 0.25 * m * Math.abs(Math.sin(ph * 2));
  q[PQ.HP] = -0.08 + 0.06 * m * Math.sin(ph * 2) + 0.1 * (1 - m) * Math.sin(g.t * 0.7);
  q[PQ.HY] = (1 - m) * 0.5 * wob(g.t * 0.5 + g.seed);
  q[PQ.HR] = wag * Math.sin(g.t * (9 + 5 * (1 - m))); // (the tail: q[11] drives part 15)
  return q;
}
