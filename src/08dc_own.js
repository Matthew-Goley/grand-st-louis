// ---------- buildings with insides: drawn by their own code (OWN), neon lettering (NEON3), and doors (DOORS) ----------
// The car stores (08dd_dealers.js) and the apartment tower (08df_apartment.js) have rooms you can see into and go
// into, so they are not part of the city's chunks (b.own: addBuilding leaves them out). Each is an OWN entry:
//   shell   the outside, modelled with the landmark kit (stlKit) in the building's own frame (x across its front,
//           y up, z toward its street), drawn with the city's building materials and casting the sun's shadow
//   inside  the rooms and everything in them, drawn without the outdoor materials and lit by the room's own
//           light: room [r, g, b, k], a soft fill from the ceiling lights (uRoom in FS_MESH), plus up to `lights`
//           real point lights near the camera, day and night (OWN.lightsFrame)
//   glass   anything either of them models in material 20: see-through glass, drawn last with blending
// Material 21 is a neon tube: it glows by day and blazes at night.
const OWN = { list: [], lights: [] };
// b: the building (from addB, with b.own set); o: { shell(K), inside(K), room, lights: [[x, y, z, r, [r, g, b]], ...]
// in the building's frame, near (how close the camera must be for the inside to be drawn) }
OWN.add = (b, o) => { b.own = true; const e = Object.assign({ b, room: [1, 0.95, 0.85, 0.5], lights: [], near: 1800 }, o); OWN.list.push(e); return e; };
// the building's own frame to the map and back: x across its front, z toward its street
OWN.frame = b => { const fz = b.front ? b.front[0] * -b.sa + b.front[1] * b.ca : 1, F = fz >= 0 ? 1 : -1; return { F, ca: b.ca, sa: b.sa, fx: -b.sa * F, fy: b.ca * F }; };
OWN.toMap = (b, lx, lz) => { const f = b._fr || (b._fr = OWN.frame(b)); return [b.x + f.F * f.ca * lx + f.fx * lz, b.y + f.F * f.sa * lx + f.fy * lz]; };
OWN.toLocal = (b, x, y) => { const f = b._fr || (b._fr = OWN.frame(b)), dx = x - b.x, dy = y - b.y; return [f.F * (dx * f.ca + dy * f.sa), dx * f.fx + dy * f.fy]; };
// a heading on the map for a direction in the building's frame (0 along +x)
OWN.heading = (b, la) => { const f = b._fr || (b._fr = OWN.frame(b)), dx = Math.cos(la), dz = Math.sin(la); return Math.atan2(f.F * f.sa * dx + f.fy * dz, f.F * f.ca * dx + f.fx * dz); };
OWN.angLocal = (b, a) => { const f = b._fr || (b._fr = OWN.frame(b)), dx = Math.cos(a), dy = Math.sin(a); return Math.atan2(dx * f.fx + dy * f.fy, f.F * (dx * f.ca + dy * f.sa)); };
// copies a mesh built at the origin into two others, turned and moved like appendX: glass (material 20) to `glass`,
// everything else to `dst`
function ownAppend(dst, glass, src, x, z, ang) {
  glassUV(src);
  const ca = Math.cos(ang), sa = Math.sin(ang), f = src.f, bb = src.b, u = src.u, col = [0, 0, 0], map = [new Int32Array(src.n).fill(-1), new Int32Array(src.n).fill(-1)];
  const put = (k, i) => {
    const m = map[k]; if (m[i] >= 0) return m[i];
    const D = k ? glass : dst, o = i * 11, ob = o * 4, lx = f[o], ly = f[o + 1], lz = f[o + 2], nx = bb[ob + 12] / 127, ny = bb[ob + 13] / 127, nz = bb[ob + 14] / 127;
    col[0] = u[ob + 16]; col[1] = u[ob + 17]; col[2] = u[ob + 18];
    m[i] = D.v(x + lx * ca - lz * sa, ly, z + lx * sa + lz * ca, nx * ca - nz * sa, ny, nx * sa + nz * ca, col, u[ob + 19], f[o + 5], f[o + 6], f[o + 7], f[o + 8], f[o + 9], f[o + 10], bb[ob + 15]);
    return m[i];
  };
  for (let k = 0; k < src.ni; k += 3) {
    const a = src.idx[k], c = src.idx[k + 1], d = src.idx[k + 2], g = u[a * 44 + 19] === 20 ? 1 : 0, D = g ? glass : dst;
    D.i3(put(g, a), put(g, c), put(g, d));
  }
  src.n = 0; src.ni = 0; src.tag = 0;
}
// builds every entry's meshes (from glSetup, after the city). A model that throws is logged and left out
OWN.build = () => { for (const e of OWN.list) ownBuildOne(e); };
function ownBuildOne(e) {
  {
    const b = e.b, L = new MeshB(4096), sh = new MeshB(4096), ins = new MeshB(4096), gl0 = new MeshB(512);
    const run = (fn, dst, what) => { if (!fn) return; try { const K = stlKit(L, b); fn(K); L.tag = 0; ownAppend(dst, gl0, L, b.x, b.y, b.a); if (what === 'shell') b.top3 = K.top; } catch (err) { console.error('building model failed:', b.name, what, err); L.n = 0; L.ni = 0; L.tag = 0; } };
    run(e.shell, sh, 'shell'); run(e.inside, ins, 'inside');
    // (its bounds, for culling: what it really holds)
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const M of [sh, ins, gl0]) for (let i = 0; i < M.n; i++) { const o = i * 11, x = M.f[o], y = M.f[o + 1], z = M.f[o + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    e.box = [x0, y0, z0, x1, y1, z1];
    e.shell3 = sh.ni ? sh.upload() : null; e.inside3 = ins.ni ? ins.upload() : null; e.glass3 = gl0.ni ? gl0.upload() : null;
    e.verts = sh.n + ins.n + gl0.n;
    // (its point lights, on the map: x, height, map y, reach, colour)
    e.lights3 = (e.lights || []).map(([x, y, z, r, c]) => { const p = OWN.toMap(b, x, z); return { x: p[0], y, z: p[1], r, c }; });
  }
}
const ownSeen = e => e.box && boxIn(FR, e.box[0], e.box[1], e.box[2], e.box[3], e.box[4], e.box[5]) && boxDist(e.box[0], e.box[1], e.box[2], e.box[3], e.box[4], e.box[5]) < cam3.fogE;
const ownDraw = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); };
// the main pass: the outsides with the city's materials, then the rooms with their own light
OWN.draw = M => {
  const u = M.u;
  gl.uniformMatrix4fv(u.uModel, false, IDENT);
  gl.uniform1f(u.uSurf, 1);
  for (const e of OWN.list) { e.seen = ownSeen(e); if (e.seen && e.shell3) ownDraw(e.shell3); }
  gl.uniform1f(u.uSurf, 0);
  const E = cam3.eye;
  for (const e of OWN.list) {
    if (!e.seen || !e.inside3) continue;
    const b = e.b; if (Math.hypot(b.x - E[0], b.y - E[2]) > e.near + Math.max(b.hw, b.hd)) continue;
    const R = e.room, k = R[3] * (e.roomK ? e.roomK() : 1); gl.uniform4f(u.uRoom, R[0], R[1], R[2], k);
    ownDraw(e.inside3);
    if (e.extra) e.extra(M); // (what moves: the apartment's things, the car on the store's turntable)
    gl.uniformMatrix4fv(u.uModel, false, IDENT);
  }
  gl.uniform4f(u.uRoom, 0, 0, 0, 0);
};
// the glass, after everything solid: blended, not writing depth
OWN.drawGlass = () => {
  let any = false; for (const e of OWN.list) if (e.seen && e.glass3) any = true;
  if (!any) return;
  const M = R3.prog.mesh; setCommon(M);
  gl.uniformMatrix4fv(M.u.uModel, false, IDENT); gl.uniform1f(M.u.uSurf, 0); gl.uniform1f(M.u.uNkMode, 4); // (a nuke brings it down with the rest)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  for (const e of OWN.list) if (e.seen && e.glass3) ownDraw(e.glass3);
  gl.uniform1f(M.u.uNkMode, 0);
};
// the sun's shadow map: the outsides
OWN.shadow = (P, cx, cz, S) => {
  gl.uniformMatrix4fv(P.u.uModel, false, IDENT);
  for (const e of OWN.list) { if (!e.shell3 || !e.box || !boxIn(SFR, e.box[0], e.box[1], e.box[2], e.box[3], e.box[4], e.box[5])) continue; ownDraw(e.shell3); }
};
// the rooms' lights near the camera (up to max of them, nearest first), for floodsFrame
OWN.lightsFrame = (add, max) => {
  const E = cam3.eye, near = [];
  for (const e of OWN.list) {
    if (!e.lights3 || !e.lights3.length) continue;
    const b = e.b; if (Math.hypot(b.x - E[0], b.y - E[2]) > 900 + Math.max(b.hw, b.hd)) continue;
    const k = e.roomK ? e.roomK() : 1;
    for (const L of e.lights3) { if (L.on && !L.on()) continue; const d = Math.hypot(L.x - E[0], L.y - E[1], L.z - E[2]); if (d < 700) near.push([d, L, k]); }
  }
  near.sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < near.length && i < max; i++) add(near[i][1], near[i][2]);
};

// ---- neon lettering ----
// Each letter is drawn with glowing tubes (material 21) along strokes on a 4 by 6 grid, like a sign-maker's neon.
// NEON3.text(K, 'TEXT', { x, y, z, h, face, col, r, board }) letters a line of text centred on (x, z), its foot at
// height y, h tall, facing 'front' (+z), 'back', 'left' (-x) or 'right' (+x) in the building's frame; r is the
// tube's radius, board a colour for a dark backing board behind it (or none). It returns the text's width.
const NEON3 = {
  G: {
    A: [[[0, 0], [0, 4], [2, 6], [4, 4], [4, 0]], [[0, 3], [4, 3]]], B: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
    C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]], D: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 1], [3, 0], [0, 0]]],
    E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]], F: [[[4, 6], [0, 6], [0, 0]], [[0, 3], [3, 3]]],
    G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2, 3]]], H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    I: [[[1, 6], [3, 6]], [[2, 6], [2, 0]], [[1, 0], [3, 0]]], J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]], K: [[[0, 0], [0, 6]], [[4, 6], [0, 2]], [[1, 3], [4, 0]]],
    L: [[[0, 6], [0, 0], [4, 0]]], M: [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]], N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
    O: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]], P: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]],
    Q: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]], [[2, 2], [4, 0]]], R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[2, 3], [4, 0]]],
    S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
    U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]], V: [[[0, 6], [2, 0], [4, 6]]], W: [[[0, 6], [1, 0], [2, 4], [3, 0], [4, 6]]],
    X: [[[0, 0], [4, 6]], [[0, 6], [4, 0]]], Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]], Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
    0: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]], [[0.6, 1], [3.4, 5]]], 1: [[[1, 5], [2, 6], [2, 0]], [[1, 0], [3, 0]]],
    2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [0, 0], [4, 0]]], 3: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]], [[1, 3], [3, 3]]],
    4: [[[3, 0], [3, 6], [0, 2], [4, 2]]], 5: [[[4, 6], [0, 6], [0, 3], [3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
    6: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]], 7: [[[0, 6], [4, 6], [1, 0]]],
    8: [[[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3]]],
    9: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [4, 3]]],
    '&': [[[4, 0], [1, 4], [1, 5], [2, 6], [3, 5], [3, 4], [0, 2], [0, 1], [1, 0], [2, 0], [4, 2]]], '.': [[[1.7, 0], [2.3, 0], [2.3, 0.6], [1.7, 0.6], [1.7, 0]]],
    '-': [[[1, 3], [3, 3]]], "'": [[[2, 6], [2, 4.6]]], '!': [[[2, 6], [2, 1.6]], [[2, 0.5], [2, 0]]], '$': [[[4, 5], [1, 5], [0, 4], [1, 3], [3, 3], [4, 2], [3, 1], [0, 1]], [[2, 6], [2, 0]]],
  },
};
// a square tube between two points (in the building's frame), glowing
NEON3.tube = (K, a, e, r, c, mat) => {
  const L = K.L, A = K.P(a[0], a[1], a[2]), B = K.P(e[0], e[1], e[2]);
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, w = [d[0] / l, d[1] / l, d[2] / l];
  const s = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let v1 = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]]; const l1 = Math.hypot(...v1); v1 = v1.map(q => q / l1 * r);
  const v2 = [w[1] * v1[2] - w[2] * v1[1], w[2] * v1[0] - w[0] * v1[2], w[0] * v1[1] - w[1] * v1[0]];
  // (the tube runs a little past each point, so strokes meet without a gap)
  const P0 = [A[0] - w[0] * r * 0.8, A[1] - w[1] * r * 0.8, A[2] - w[2] * r * 0.8], P1 = [B[0] + w[0] * r * 0.8, B[1] + w[1] * r * 0.8, B[2] + w[2] * r * 0.8];
  const Co = (p, s1, s2) => [p[0] + v1[0] * s1 + v2[0] * s2, p[1] + v1[1] * s1 + v2[1] * s2, p[2] + v1[2] * s1 + v2[2] * s2], cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < 4; k++) { const [a1, a2] = cs[k], [b1, b2] = cs[(k + 1) % 4]; quadFacing(L, Co(P0, a1, a2), Co(P0, b1, b2), Co(P1, b1, b2), Co(P1, a1, a2), [v1[0] * (a1 + b1) + v2[0] * (a2 + b2), v1[1] * (a1 + b1) + v2[1] * (a2 + b2), v1[2] * (a1 + b1) + v2[2] * (a2 + b2)], c, mat === undefined ? 21 : mat); }
  K.top = Math.max(K.top, a[1], e[1]);
};
NEON3.width = (str, h) => { const s = h / 6; return Math.max(0, str.length * 5.6 - 1.6) * s; };
NEON3.text = (K, str, o) => {
  const h = o.h, s = h / 6, r = o.r || Math.max(0.35, h * 0.045), col = typeof o.col === 'string' ? hex2rgb(o.col) : o.col, face = o.face || 'front';
  const wd = NEON3.width(str, h), x0 = -wd / 2;
  // the text's right and its outward normal in the building's frame, for each face
  const R = { front: [1, 0], back: [-1, 0], right: [0, -1], left: [0, 1] }[face], N = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] }[face];
  const at = (u, v, d) => [o.x + R[0] * u + N[0] * d, o.y + v, o.z + R[1] * u + N[1] * d];
  if (o.board) {
    const pad = h * 0.28, bc = o.board, a = at(x0 - pad, -pad, -r * 2.2), e = at(-x0 + pad, h + pad, -r * 1.2);
    K.box(Math.min(a[0], e[0]), a[1], Math.min(a[2], e[2]), Math.max(a[0], e[0]), e[1], Math.max(a[2], e[2]), bc);
  }
  for (let i = 0; i < str.length; i++) {
    const g = NEON3.G[str[i].toUpperCase()]; if (!g) continue;
    const ox = x0 + i * 5.6 * s;
    for (const line of g) for (let k = 0; k + 1 < line.length; k++) NEON3.tube(K, at(ox + line[k][0] * s, line[k][1] * s, 0), at(ox + line[k + 1][0] * s, line[k + 1][1] * s, 0), r, col);
  }
  return wd;
};
// an outline of neon round a rectangle (a border round a sign), on a face, from (u0, v0) to (u1, v1) about x, z
NEON3.frame = (K, o) => {
  const R = { front: [1, 0], back: [-1, 0], right: [0, -1], left: [0, 1] }[o.face || 'front'], col = typeof o.col === 'string' ? hex2rgb(o.col) : o.col;
  const at = (u, v) => [o.x + R[0] * u, o.y + v, o.z + R[1] * u], r = o.r || 0.5;
  const c = [[-o.w / 2, 0], [o.w / 2, 0], [o.w / 2, o.h], [-o.w / 2, o.h]];
  for (let k = 0; k < 4; k++) NEON3.tube(K, at(...c[k]), at(...c[(k + 1) % 4]), r, col);
};

// ---- doors: places where E does something (go into a store, the apartment's lobby) ----
// DOORS.list entries: { x, y, r, label, z (the floor's height, default the ground), ok() (may it be used now),
// act() }. The nearest one in reach shows its label over it, and E uses it (handleEdges in 10_main.js)
const DOORS = { list: [] };
DOORS.near = () => {
  if (player.car || player.plane || player.down > 0) return null;
  let best = null, bd = 1e9;
  for (const d of DOORS.list) {
    if (Math.abs((d.z || 0) - player.z) > 12) continue;
    const dd = Math.hypot(d.x - player.x, d.y - player.y);
    if (dd < (d.r || 34) && dd < bd && (!d.ok || d.ok())) { bd = dd; best = d; }
  }
  return best;
};
// the prompt over a door you can use: a key cap and its words
function drawKeyPrompt(x, y, key, text) {
  const s = clamp(view.hud * 1.15, 0.8, 1.2), h = 22 * s;
  ctx.font = '800 ' + Math.round(13 * s) + 'px Overpass, system-ui, sans-serif';
  const tw = ctx.measureText(text).width, w = tw + h + 18 * s, x0 = x - w / 2;
  ctx.fillStyle = 'rgba(14,10,26,0.72)'; rrect(ctx, x0, y - h / 2, w, h, 7 * s); ctx.fill();
  ctx.fillStyle = '#ffb347'; rrect(ctx, x0 + 3 * s, y - h / 2 + 3 * s, h - 6 * s, h - 6 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#1a1222'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 ' + Math.round(12 * s) + 'px Overpass, system-ui, sans-serif'; ctx.fillText(key, x0 + h / 2, y + 1);
  ctx.fillStyle = '#fff4e6'; ctx.textAlign = 'left'; ctx.font = '800 ' + Math.round(13 * s) + 'px Overpass, system-ui, sans-serif'; ctx.fillText(text, x0 + h + 6 * s, y + 1);
  ctx.textAlign = 'center';
}
