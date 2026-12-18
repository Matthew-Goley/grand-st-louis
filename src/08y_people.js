// ---------- drawing people: the figure, its shader, and drawing everyone each frame ----------
// One figure (buildPedMesh) is drawn for every person at once by instancing. Each copy carries 40 numbers:
//   0-3 where it stands (x, height, y) and which way it faces; 4-7 how tall and how broad it is, what it holds
//   (0 nothing, 1 a gun, 2 a phone; a gun's fraction says how far it hangs down) and its clothes (bit flags, see
//   animVary); 8-11 its four colours packed into one number each (skin, top, bottoms, hair); 12-39 its pose,
//   the 28 joint angles from animate (05b_anim.js).
// The vertex shader bends each vertex by the joints above it, from the hand up to the hips: a forearm vertex
// turns about the elbow, then the shoulder, then the waist, then the hips. Each vertex carries its bone number
// (RIG in 05b_anim.js) and a colour slot.
const VS_PED = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNorm;
layout(location=2) in vec4 aInfo;
layout(location=3) in vec4 iP;
layout(location=4) in vec4 iS;
layout(location=5) in vec4 iC;
layout(location=6) in vec4 iR;
layout(location=7) in vec4 iT;
layout(location=8) in vec4 iH;
layout(location=9) in vec4 iAL;
layout(location=10) in vec4 iAR;
layout(location=11) in vec4 iLL;
layout(location=12) in vec4 iLR;
uniform mat4 uVP;
uniform vec3 uPiv[16];
uniform vec3 uGunCol, uGunTip;
uniform float uDog;
out vec3 vWP; out vec3 vN; out vec3 vCol;
mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
vec3 unpackCol(float f) { float r = floor(f / 65536.0), g = floor((f - r * 65536.0) / 256.0); return vec3(r, g, f - r * 65536.0 - g * 256.0) / 255.0; }
vec3 P, N, S;
// turn everything so far about joint k
void joint(mat3 m, int k) { vec3 o = uPiv[k] * S; P = m * (P - o) + o; N = m * N; }
void main() {
  int b = int(aInfo.x * 255.0 + 0.5), slot = int(aInfo.y * 255.0 + 0.5), fl = int(iS.w + 0.5), prop = int(floor(iS.z + 0.001));
  // things a person may not have: a gun, a phone, long hair, a cap
  if ((b == 13 && prop != 1) || (b == 14 && prop != 2) || (slot == 9 && (fl & 4) == 0) || (slot == 10 && (fl & 8) == 0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vWP = vec3(0.0); vN = vec3(0.0, 1.0, 0.0); vCol = vec3(0.0); return;
  }
  S = vec3(iS.y, iS.x, iS.y);
  P = aPos * S; N = aNorm.xyz;
  bool lArm = b == 3 || b == 4, rArm = b == 5 || b == 6 || b == 13 || b == 14;
  // the gun turns at the wrist so it points level (or hangs down by the leg when not aimed)
  if (b == 13) joint(rZ(mix(-(iAR.x + iAR.w), -1.35, fract(iS.z))), 13);
  if (b == 4) joint(rZ(iAL.w), 4);
  if (b == 6 || b == 13 || b == 14) joint(rZ(iAR.w), 6);
  if (lArm) joint(rZ(iAL.x) * rX(iAL.y) * rY(iAL.z), 3);
  if (rArm) joint(rZ(iAR.x) * rX(-iAR.y) * rY(-iAR.z), 5);
  // (a dog's head does not tilt: that number wags its tail)
  if (b == 2) joint(rY(iH.z) * rZ(-iH.y) * rX(iH.w * (1.0 - uDog)), 2);
  if (b == 15) joint(rY(iH.w), 15);
  if ((b >= 1 && b <= 6) || b == 13 || b == 14) joint(rY(iT.w) * rX(iH.x) * rZ(-iT.z), 1);
  if (b == 9) joint(rZ(iLL.w), 9);
  if (b == 12) joint(rZ(iLR.w), 12);
  if (b == 8 || b == 9) joint(rZ(-iLL.z), 8);
  if (b == 11 || b == 12) joint(rZ(-iLR.z), 11);
  if (b >= 7 && b <= 9) joint(rX(iLL.y) * rZ(iLL.x), 7);
  if (b >= 10 && b <= 12) joint(rX(-iLR.y) * rZ(iLR.x), 10);
  joint(rY(iT.y) * rX(iT.x) * rZ(-iR.w), 0);
  P += iR.xyz * S;
  float d = iP.w, c = cos(d), s = sin(d);
  vec3 w = vec3(P.x * c - P.z * s, P.y, P.x * s + P.z * c) + iP.xyz;
  vN = vec3(N.x * c - N.z * s, N.y, N.x * s + N.z * c);
  vec3 skin = unpackCol(iC.x), top = unpackCol(iC.y), bot = unpackCol(iC.z), hair = unpackCol(iC.w);
  // colour slots: 0 skin, 1 top, 2 bottoms, 3 hair, 4 shoes, 5 gun, 6 gun tip, 7 forearm (sleeve or skin),
  // 8 shin (trousers or skin), 9 long hair, 10 cap, 11 eyes, 12 phone, 13 belt, 14 white
  vec3 col = slot == 0 ? skin : slot == 1 ? top : slot == 2 ? bot : slot == 3 ? hair
    : slot == 4 ? ((fl & 16) != 0 ? vec3(0.82, 0.82, 0.8) : vec3(0.07, 0.065, 0.06) + bot * 0.12)
    : slot == 5 ? uGunCol : slot == 6 ? uGunTip : slot == 7 ? ((fl & 1) != 0 ? top : skin) : slot == 8 ? ((fl & 2) != 0 ? skin : bot)
    : slot == 9 ? hair : slot == 10 ? mix(bot, top, 0.35) * 0.9 : slot == 11 ? vec3(0.05, 0.045, 0.04) : slot == 12 ? vec3(0.12, 0.13, 0.15)
    : slot == 13 ? vec3(0.09, 0.075, 0.06) : vec3(0.85);
  vCol = col * aInfo.z; vWP = w;
  gl_Position = uVP * vec4(w, 1.0);
}`;
const FS_PED = `#version 300 es
precision highp float;
${GLSL_LIGHT}
in vec3 vWP; in vec3 vN; in vec3 vCol;
out vec4 o;
void main() { vec3 n = normalize(vN); o = vec4(fogged(lit(vCol, n, vWP, 0.1, shadowAt(vWP, n)), vWP), 1.0); }`;

// ---------- the figure ----------
// Built from lofts (rings stacked up a limb, joined into a smooth skin) and a few boxes. Each vertex is 20 bytes:
// position (3 floats), normal (3 signed bytes), then bone, colour slot and shade (bytes).
class PedGeo {
  constructor() { this.P = []; this.N = []; this.K = []; this.idx = []; this.n = 0; }
  v(x, y, z, nx, ny, nz, part, slot, sh) { const l = Math.hypot(nx, ny, nz) || 1; this.P.push(x, y, z); this.N.push(nx / l, ny / l, nz / l); this.K.push(part, slot, sh === undefined ? 255 : sh); return this.n++; }
  // a flat four-sided face, turned to face away from the point `inside`
  quad(p0, p1, p2, p3, part, slot, inside) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const c = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2, (p0[2] + p2[2]) / 2];
    let q = [p0, p1, p2, p3];
    if (nx * (c[0] - inside[0]) + ny * (c[1] - inside[1]) + nz * (c[2] - inside[2]) < 0) { q = [p0, p3, p2, p1]; nx = -nx; ny = -ny; nz = -nz; }
    const k = this.n;
    for (const p of q) this.v(p[0], p[1], p[2], nx, ny, nz, part, slot);
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // eight corners: bottom four then top four, each four going round
  hull(c, part, slot) {
    const m = [0, 1, 2].map(i => c.reduce((s, p) => s + p[i], 0) / 8);
    const [b0, b1, b2, b3, t0, t1, t2, t3] = c;
    this.quad(b0, b1, b2, b3, part, slot, m); this.quad(t0, t1, t2, t3, part, slot, m);
    this.quad(b0, b1, t1, t0, part, slot, m); this.quad(b1, b2, t2, t1, part, slot, m); this.quad(b2, b3, t3, t2, part, slot, m); this.quad(b3, b0, t0, t3, part, slot, m);
  }
  box(part, slot, x0, y0, z0, x1, y1, z1) { this.hull([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], part, slot); }
  // rings [y, cx, cz, hx, hz] from bottom to top, each a rounded square (ex 2 an ellipse, higher squarer);
  // caps: 'b' closes the bottom, 't' the top
  loft(part, slot, rings, caps, ex, sides) {
    const n = sides || 8, e = 2 / (ex || 2.4), R = rings.slice().sort((a, b) => a[0] - b[0]), k0 = this.n;
    const sg = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
    for (let j = 0; j < R.length; j++) {
      const [y, cx, cz, hx, hz] = R[j], A = R[Math.max(0, j - 1)], B = R[Math.min(R.length - 1, j + 1)];
      const slope = B[0] > A[0] ? ((B[3] + B[4]) - (A[3] + A[4])) / 2 / (B[0] - A[0]) : 0;
      for (let k = 0; k < n; k++) {
        const th = k / n * TAU, c = Math.cos(th), s = Math.sin(th);
        this.v(cx + hx * sg(c, e), y, cz + hz * sg(s, e), c / hx * (hx + hz) / 2, -slope, s / hz * (hx + hz) / 2, part, slot);
      }
    }
    for (let j = 0; j + 1 < R.length; j++) for (let k = 0; k < n; k++) {
      const a = k0 + j * n + k, b = k0 + j * n + (k + 1) % n, c = b + n, d = a + n;
      this.idx.push(a, d, c, a, c, b);
    }
    const cap = (j, up) => {
      const [y, cx, cz] = R[j], m = this.v(cx, y, cz, 0, up ? 1 : -1, 0, part, slot), base = this.n;
      for (let k = 0; k < n; k++) { const p = (k0 + j * n + k) * 3; this.v(this.P[p], this.P[p + 1], this.P[p + 2], 0, up ? 1 : -1, 0, part, slot); }
      for (let k = 0; k < n; k++) { const a = base + k, b = base + (k + 1) % n; if (up) this.idx.push(m, b, a); else this.idx.push(m, a, b); }
    };
    if (caps && caps.includes('b')) cap(0, false);
    if (caps && caps.includes('t')) cap(R.length - 1, true);
  }
  // a loft lying along x (for a dog's body, head and tail): rings [x, cy, cz, hy, hz]. Built standing up and then
  // turned a quarter round, which keeps its faces the right way out.
  loftX(part, slot, rings, caps, ex, sides) {
    const k0 = this.n;
    this.loft(part, slot, rings.map(([x, cy, cz, hy, hz]) => [x, -cy, cz, hy, hz]), caps, ex, sides);
    for (let k = k0; k < this.n; k++) {
      const i = k * 3, x = this.P[i], y = this.P[i + 1], nx = this.N[i], ny = this.N[i + 1];
      this.P[i] = y; this.P[i + 1] = -x; this.N[i] = ny; this.N[i + 1] = -nx;
    }
  }
  upload(inst) {
    const n = this.n, out = new ArrayBuffer(n * 20), f = new Float32Array(out), b = new Int8Array(out), u = new Uint8Array(out);
    for (let k = 0; k < n; k++) {
      const q = k * 5, qb = q * 4;
      f[q] = this.P[k * 3]; f[q + 1] = this.P[k * 3 + 1]; f[q + 2] = this.P[k * 3 + 2];
      b[qb + 12] = Math.round(this.N[k * 3] * 127); b[qb + 13] = Math.round(this.N[k * 3 + 1] * 127); b[qb + 14] = Math.round(this.N[k * 3 + 2] * 127);
      u[qb + 16] = this.K[k * 3]; u[qb + 17] = this.K[k * 3 + 1]; u[qb + 18] = this.K[k * 3 + 2]; u[qb + 19] = 0;
    }
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.idx), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (let k = 0; k < 10; k++) {
      gl.enableVertexAttribArray(3 + k);
      gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, PED_F * 4, k * 16);
      gl.vertexAttribDivisor(3 + k, 1);
    }
    gl.bindVertexArray(null);
    return { vao, count: this.idx.length, verts: n };
  }
}
// wpn: the player's weapon (its gun in the right hand), or -1 for everyone else (a plain pistol, shown only
// when they hold one)
function buildPedMesh(wpn, inst) {
  const g = new PedGeo();
  for (const sd of [-1, 1]) {
    const L = sd < 0, z = sd * 1.7, th = L ? 7 : 10, sh = L ? 8 : 11, ft = L ? 9 : 12;
    // leg: thigh, shin, shoe
    g.loft(th, 2, [[8.9, 0.15, z, 1.55, 1.5], [6.6, 0.15, z, 1.32, 1.28], [4.75, 0.15, z, 1.06, 1.02]], '', 2.4);
    g.loft(sh, 8, [[4.95, 0.15, z, 1.05, 1.0], [3.5, 0.0, z, 1.04, 0.95], [1.5, 0.0, z, 0.72, 0.7]], 'b', 2.4);
    g.hull([[-1.0, 0, z - 0.72], [0.9, 0, z - 0.75], [0.9, 0, z + 0.75], [-1.0, 0, z + 0.72], [-1.0, 1.45, z - 0.7], [0.9, 1.4, z - 0.74], [0.9, 1.4, z + 0.74], [-1.0, 1.45, z + 0.7]], ft, 4);
    g.hull([[0.9, 0, z - 0.75], [2.55, 0, z - 0.65], [2.55, 0, z + 0.65], [0.9, 0, z + 0.75], [0.9, 1.4, z - 0.74], [2.55, 0.65, z - 0.6], [2.55, 0.65, z + 0.6], [0.9, 1.4, z + 0.74]], ft, 4);
    // arm: upper arm (top colour), forearm (sleeve or skin), hand
    const ua = L ? 3 : 5, fa = L ? 4 : 6, az = sd * 4.15, hz = sd * 4.4;
    g.loft(ua, 1, [[14.55, 0, az, 1.08, 1.02], [12.8, 0, az, 0.93, 0.88], [11.0, 0, sd * 4.3, 0.8, 0.76]], 't', 2.3);
    g.loft(fa, 7, [[11.35, 0, sd * 4.3, 0.8, 0.76], [9.05, 0.05, hz, 0.6, 0.58]], 'b', 2.3);
    g.loft(fa, 0, [[9.2, 0.1, hz, 0.52, 0.56], [8.4, 0.15, hz, 0.64, 0.66], [7.45, 0.2, hz, 0.42, 0.5]], 'b', 2.2);
    // face: eyes, brows and ears
    g.box(2, 11, 1.76, 17.28, sd * 0.48, 2.0, 17.58, sd * 0.78);
    g.box(2, 3, 1.78, 17.86, sd * 0.36, 2.0, 17.98, sd * 0.92);
    g.box(2, 0, -0.35, 16.55, sd * 1.5, 0.35, 17.55, sd * 1.86);
  }
  // hips (trousers), belt, body (top)
  g.loft(0, 2, [[7.3, 0, 0, 1.55, 2.6], [8.3, 0.05, 0, 1.8, 3.0], [9.7, 0.05, 0, 1.78, 2.92]], 'b', 2.6);
  g.loft(1, 13, [[9.35, 0.05, 0, 1.86, 2.98], [9.85, 0.05, 0, 1.86, 2.98]], '', 2.6);
  g.loft(1, 1, [[9.5, 0.05, 0, 1.74, 2.85], [10.8, 0.05, 0, 1.7, 2.8], [12.1, 0.18, 0, 1.86, 3.12], [13.3, 0.18, 0, 1.96, 3.45], [14.3, 0.05, 0, 1.76, 3.55], [14.95, -0.1, 0, 1.12, 2.35]], 't', 2.6);
  // neck and head; nose; hair (cap of hair, and the back of it); long hair; a cap
  g.loft(2, 0, [[14.5, 0, 0, 0.82, 0.82], [15.8, 0.05, 0, 0.76, 0.76]], '', 2);
  g.loft(2, 0, [[15.4, 0.3, 0, 1.3, 1.2], [16.3, 0.12, 0, 1.72, 1.56], [17.4, 0.08, 0, 1.88, 1.68], [18.4, 0.0, 0, 1.8, 1.64], [19.1, -0.05, 0, 1.38, 1.28], [19.5, -0.05, 0, 0.7, 0.66]], 'bt', 2.3);
  g.box(2, 0, 1.75, 16.65, -0.27, 2.28, 17.4, 0.27);
  g.loft(2, 3, [[17.95, -0.05, 0, 1.97, 1.8], [18.65, -0.05, 0, 1.94, 1.77], [19.35, -0.08, 0, 1.5, 1.4], [19.78, -0.1, 0, 0.8, 0.75]], 't', 2.3);
  g.box(2, 3, -2.02, 15.9, -1.62, -0.3, 18.3, 1.62);
  g.box(2, 9, -2.2, 13.9, -1.82, -0.15, 18.1, 1.82);
  g.loft(2, 10, [[18.45, 0.0, 0, 2.06, 1.88], [19.4, -0.05, 0, 1.76, 1.62], [19.98, -0.1, 0, 0.95, 0.88]], 'bt', 2.3);
  g.box(2, 10, 1.3, 18.42, -1.35, 3.75, 18.72, 1.35);
  // the gun in the right hand (it turns at the wrist): a pistol for everyone else, the player's own weapon
  const W = wpn && typeof wpn === 'object' ? wpn : wpn >= 0 ? WEAPONS[wpn] : null;
  if (W && W.bar) {
    // a crowbar: a long bar out from the fist, its claw bent down at the end
    const y = 8.55;
    g.box(13, 5, -1.2, y - 0.38, 4.4 - 0.38, 11.6, y + 0.38, 4.4 + 0.38);
    g.box(13, 6, 11.0, y - 2.6, 4.4 - 0.45, 12.0, y + 0.1, 4.4 + 0.45);
    g.box(13, 6, -2.4, y - 0.45, 4.4 - 0.45, -1.2, y + 1.6, 4.4 + 0.45);
  } else if (!W) {
    g.box(13, 5, -0.25, 8.2, 4.12, 2.55, 8.95, 4.68); g.box(13, 5, -0.1, 6.95, 4.15, 0.65, 8.3, 4.65);
  } else if (!W.melee) {
    const len = W.len * 0.95, gw = (W.gw || 2.1) * 0.9, tip = W.tc && W.tc !== W.col, y = 8.55;
    g.box(13, 5, -0.5, y - gw / 2, 4.4 - gw / 2, len - 0.5 - (tip ? 2.2 : 0), y + gw / 2, 4.4 + gw / 2);
    if (tip) g.box(13, 6, len - 2.7, y - gw / 2, 4.4 - gw / 2, len - 0.5, y + gw / 2, 4.4 + gw / 2);
    g.box(13, 5, -0.1, y - gw / 2 - 1.6, 4.4 - 0.65, 0.9, y - gw / 2, 4.4 + 0.65);
  }
  // a phone in the right hand
  g.box(14, 12, 0.05, 7.2, 3.88, 0.75, 8.95, 4.12);
  return g.upload(inst);
}

// ---------- drawing everyone ----------
const PED_MAX = 300, PED_F = 40; // (room for the people knocked out lying about, as well as the crowd)
// the crowbar Renny pries bricks with in Story (09f_mission1.js): drawn as the player's weapon while player.tool is 'bar'
const PED_BAR = { bar: true, len: 13, col: '#8d2219', tc: '#3b3d42' };
function pedGLInit() {
  R3.pedInst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R3.pedInst); gl.bufferData(gl.ARRAY_BUFFER, PED_MAX * PED_F * 4, gl.DYNAMIC_DRAW);
  R3.plInst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R3.plInst); gl.bufferData(gl.ARRAY_BUFFER, PED_F * 4, gl.DYNAMIC_DRAW);
  R3.pedData = new Float32Array(PED_MAX * PED_F); R3.plData = new Float32Array(PED_F);
  R3.pedPiv = new Float32Array(RIG.flat());
  MESH.ped = buildPedMesh(-1, R3.pedInst); MESH.player = [];
  R3.dogInst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R3.dogInst); gl.bufferData(gl.ARRAY_BUFFER, 48 * PED_F * 4, gl.DYNAMIC_DRAW);
  R3.dogData = new Float32Array(48 * PED_F); R3.dogPiv = new Float32Array(DOG_RIG.flat());
  MESH.dog = buildDogMesh(R3.dogInst);
}
// a colour as one number (0xRRGGBB), which the shader unpacks
const packCol = s => { const c = colOf(s); return Math.round(c[0] * 255) * 65536 + Math.round(c[1] * 255) * 256 + Math.round(c[2] * 255); };
function pedCols(p) {
  const key = p.skin + p.shirt + p.pants + p.hair;
  if (p._ck !== key) { p._ck = key; p._c = [packCol(p.skin), packCol(p.shirt), packCol(p.pants), packCol(p.hair)]; }
  return p._c;
}
function writePed(d, o, p, h) {
  const a = p.an, v = p.av, c = pedCols(p);
  d[o] = p.x; d[o + 1] = h || 0; d[o + 2] = p.y; d[o + 3] = p.dir;
  d[o + 4] = v.hs; d[o + 5] = v.girth; d[o + 6] = a.prop + (a.prop === 1 ? Math.min(0.99, a.droop) : 0); d[o + 7] = v.flags;
  d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = c[3];
  d.set(a.q, o + 12);
}
function drawPeds() {
  // (people are drawn out to 1500 from the camera; from the gunship's sensor, high up and far off, much further)
  const P = R3.prog.ped, d = R3.pedData, E = cam3.eye, PEDFAR = gsGunner() ? 9000 : 1500;
  let n = 0;
  for (const p of pedsAll()) {
    if (n >= PED_MAX) break;
    const dx = p.x - E[0], dz = p.y - E[2];
    if (dx * dx + dz * dz > PEDFAR * PEDFAR || !onScreen(p.x, p.y, 20)) continue;
    animate(p);
    writePed(d, n * PED_F, p, p.z || 0);
    n++;
  }
  n = STORY.drawCast(d, n); // (the people Story draws itself, 09e_story.js)
  gl.enable(gl.CULL_FACE);
  setCommon(P);
  if (P.u.uHeat) gl.uniform1f(P.u.uHeat, 0.86); // (to the gunship's infrared sensor people glow)
  gl.uniform3fv(P.u.uPiv, R3.pedPiv); gl.uniform1f(P.u.uDog, 0);
  gl.uniform3f(P.u.uGunCol, 0.1, 0.1, 0.11); gl.uniform3f(P.u.uGunTip, 0.1, 0.1, 0.11);
  if (n) {
    gl.bindBuffer(gl.ARRAY_BUFFER, R3.pedInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * PED_F);
    gl.bindVertexArray(MESH.ped.vao); gl.drawElementsInstanced(gl.TRIANGLES, MESH.ped.count, gl.UNSIGNED_INT, 0, n);
  }
  drawDogs(P);
  if (!player.car && !player.plane && game.state !== 'title') {
    const w = player.tool === 'bar' ? 'bar' : player.weapon; // (Story's crowbar, PED_BAR)
    if (!MESH.player[w]) MESH.player[w] = buildPedMesh(w === 'bar' ? PED_BAR : w, R3.plInst);
    animate(player);
    writePed(R3.plData, 0, player, player.z);
    gl.bindBuffer(gl.ARRAY_BUFFER, R3.plInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, R3.plData);
    const W = w === 'bar' ? PED_BAR : WEAPONS[w], gc = colOf(W.col || '#1b1d22'), tc = colOf(W.tc || W.col || '#1b1d22');
    gl.uniform3fv(P.u.uGunCol, gc); gl.uniform3fv(P.u.uGunTip, tc);
    gl.bindVertexArray(MESH.player[w].vao); gl.drawElementsInstanced(gl.TRIANGLES, MESH.player[w].count, gl.UNSIGNED_INT, 0, 1);
  }
  if (NET.on && game.state !== 'title') SYNC.drawFigures(P); // (online: the other players on foot, 09h_sync.js)
}
// a dog (see DOG_RIG in 05b_anim.js): colour slots 1 its coat, 3 its darker patches (ears, paws), 11 nose and eyes
function buildDogMesh(inst) {
  const g = new PedGeo();
  g.loftX(0, 1, [[-5.0, 5.2, 0, 1.2, 1.15], [-3.6, 5.0, 0, 1.85, 1.6], [0, 5.1, 0, 1.9, 1.65], [2.8, 5.3, 0, 2.15, 1.75], [4.3, 5.7, 0, 1.6, 1.4]], 'bt', 2.2);
  g.loftX(2, 1, [[3.4, 6.0, 0, 1.15, 1.05], [5.2, 7.4, 0, 0.95, 0.9]], '', 2.2);
  g.loftX(2, 1, [[4.4, 8.0, 0, 1.35, 1.25], [5.7, 8.1, 0, 1.5, 1.35], [6.7, 7.7, 0, 1.0, 0.9], [8.2, 7.45, 0, 0.62, 0.58]], 'bt', 2.3);
  g.box(2, 11, 8.05, 7.3, -0.35, 8.55, 7.85, 0.35);
  for (const sd of [-1, 1]) {
    g.box(2, 11, 6.3, 8.35, sd * 0.55, 6.6, 8.75, sd * 0.95);
    g.hull([[4.6, 8.9, sd * 0.55], [5.6, 8.9, sd * 0.55], [5.6, 8.9, sd * 1.25], [4.6, 8.9, sd * 1.25], [4.9, 10.4, sd * 0.75], [5.3, 10.4, sd * 0.75], [5.3, 10.4, sd * 1.05], [4.9, 10.4, sd * 1.05]], 2, 3);
    const z = sd * 1.1, zb = sd * 1.15, L = sd < 0;
    g.loft(L ? 3 : 5, 1, [[2.5, 3.2, z, 0.55, 0.5], [5.4, 3.2, z, 0.72, 0.62]], '', 2.2);
    g.loft(L ? 4 : 6, 1, [[0.5, 3.25, z, 0.4, 0.38], [2.7, 3.2, z, 0.48, 0.45]], '', 2.2);
    g.box(L ? 4 : 6, 3, 2.8, 0, z - 0.45, 4.0, 0.6, z + 0.45);
    g.loft(L ? 7 : 10, 1, [[2.7, -3.7, zb, 0.6, 0.55], [5.6, -3.3, zb, 0.95, 0.75]], '', 2.2);
    g.loft(L ? 8 : 11, 1, [[1.0, -3.6, zb, 0.4, 0.38], [2.9, -3.7, zb, 0.5, 0.45]], '', 2.2);
    g.box(L ? 9 : 12, 3, -4.0, 0, zb - 0.45, -2.8, 0.6, zb + 0.45);
  }
  g.loftX(15, 1, [[-7.6, 7.3, 0, 0.2, 0.2], [-4.6, 5.7, 0, 0.42, 0.42]], 'b', 2);
  return g.upload(inst);
}
// the dogs of the people just drawn (drawPeds), with their own joints
function drawDogs(P) {
  const d = R3.dogData, E = cam3.eye;
  let n = 0;
  for (const p of pedsAll()) {
    const g = p.dog;
    if (!g || n >= 48) continue;
    const dx = g.x - E[0], dz = g.y - E[2];
    if (dx * dx + dz * dz > 900 * 900 || !onScreen(g.x, g.y, 12)) continue;
    let dt = game.time - (g.lt || game.time); g.lt = game.time; dt = clamp(dt, 0, 0.1);
    const q = dogPose(g, dt), o = n * PED_F;
    d[o] = g.x; d[o + 1] = 0; d[o + 2] = g.y; d[o + 3] = g.dir; d[o + 4] = g.hs; d[o + 5] = g.girth; d[o + 6] = 0; d[o + 7] = 0;
    d[o + 8] = g.cols[0]; d[o + 9] = g.cols[1]; d[o + 10] = g.cols[2]; d[o + 11] = g.cols[3];
    d.set(q, o + 12);
    n++;
  }
  if (!n) return;
  gl.uniform3fv(P.u.uPiv, R3.dogPiv); gl.uniform1f(P.u.uDog, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, R3.dogInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * PED_F);
  gl.bindVertexArray(MESH.dog.vao); gl.drawElementsInstanced(gl.TRIANGLES, MESH.dog.count, gl.UNSIGNED_INT, 0, n);
  gl.uniform3fv(P.u.uPiv, R3.pedPiv); gl.uniform1f(P.u.uDog, 0);
}
