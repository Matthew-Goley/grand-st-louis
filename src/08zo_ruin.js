// ---------- what a nuke leaves behind (RUIN) ----------
// NUKE (08zn_nuke.js) is the blast itself: the flash, the fireball, the cloud, the shockwave and what it does to cars,
// people and planes. This is the lasting damage, by distance from ground zero as a real one leaves it (the radii in
// NKR, 08_gl.js): a crater with a rim of thrown-up earth; inside the fireball's reach (R0) nothing standing is left;
// buildings flattened into rubble (R1), mostly collapsed (R2), many fallen and the rest without their upper floors
// (R3); windows broken and the power out (R4); the flash's heat charring whatever faces it (RT). Most of it is drawn
// by the shaders from four numbers a blast (uNk, GLSL_NK in 08_gl.js), so nothing in the city is rebuilt; here is
// the rest:
//   - the crater's mesh, and the ground's height in it (ruinGround, used by groundAt), so you can drive into it
//   - heaps of rubble and thrown blocks round every building that came down (part kind 13: each rises as the front
//     reaches it), and boulders thrown out of the crater
//   - the game's own solid things changed as the front reaches them (RUIN.update): buildings cut down to their
//     stumps (b.cTop, b.roofZ and the height map planes crash into, world.hgt), decks, walls, columns and stunt ramps
//     gone in the fireball's reach (d[10], w.gone, r.gone), trees knocked down out of the way (t.gone), street lamps
//     dark (l.off)
//   - fires burning in the ruins for minutes (RUIN.fires), and no traffic, people or parked cars in the dead zone
//     (ruinDead)
// None of it is saved: it lasts until the game is reloaded, or the debug panel's Clear nuke damage (RUIN.clear). At
// most four at once (MAX, one shader slot each): a fifth puts the city back where the oldest was.
const RUIN = { sites: [], MAX: 4, u: new Float32Array(16).fill(-1), n: 0, touched: new Set(), hgt0: new Map(), lampIx: null, stats: { b: 0, heaps: 0, verts: 0, ms: 0 } };

// the height a building is cut down to at distance d (r its own random number): nkCut in 08_gl.js with its noise
// at its middle
function ruinCut(d, r) {
  const R = NKR, q = 0.5;
  if (d < R.R0) return -3;
  if (d < R.R1) return 3 + 7 * q + 5 * r;
  if (d < R.R2) { const k = (d - R.R1) / (R.R2 - R.R1); return lerp(6, 28, k) + 18 * q + 12 * r; }
  if (d < R.R3) { const k = (d - R.R2) / (R.R3 - R.R2); return r < lerp(0.85, 0.25, k) ? lerp(30, 70, k) + 30 * q : lerp(45, 260, k * k) + 60 * q + 100 * r; }
  return 1e5;
}
// a building's own random number, as the shader works it out (from the seed in its copy, bldInstance; 0.5 for the
// buildings drawn into the city's chunks)
const ruinR = b => { if (!b.proto) return 0.5; const s = 0.001 + ((b.seed || 0) % 1) * 0.998, v = s * 7.13; return v - Math.floor(v); };

// ---------- the crater ----------
// a bowl (depth CD) out to RC with a rim of thrown-up earth (CH high) fading out by RR, roughened by a little noise
const ruinNoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), sx), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), sx), sy); };
function craterH(S, dx, dy) {
  const R = NKR, r = Math.hypot(dx, dy), u = r / R.RC;
  if (r >= R.RR) return 0;
  let h = u < 1 ? -R.CD * (1 - u * u) : 0;
  h += R.CH * Math.exp(-(((u - 1.08) / 0.3) ** 2)) * (1 - smoothstepJS(R.RR * 0.8, R.RR, r));
  // (lumps: more on the rim and the walls, the fused floor smoother)
  const a = Math.atan2(dy, dx), nz = ruinNoise(a * 9 + S.seed, r / 55) * 0.6 + ruinNoise(a * 23 + S.seed * 2, r / 21) * 0.4 - 0.5;
  return h + nz * 7 * smoothstepJS(R.RC * 0.35, R.RC * 0.9, r) * (1 - smoothstepJS(R.RR * 0.85, R.RR, r));
}
// the ground's own height at x, y (0, or down in a crater): groundAt uses it for the ground
function ruinGround(x, y) {
  let g = 0, RR = NKR.RR;
  for (const S of RUIN.sites) { const dx = x - S.x, dy = y - S.y; if (dx * dx + dy * dy < RR * RR) g = Math.min(g, craterH(S, dx, dy)); }
  return g;
}
// is x, y in a blast's dead zone (no traffic, people or parked cars appear there)? settled: only once the blast is
// ten seconds old (what was there when it went off is the shockwave's to deal with)
function ruinDead(x, y, settled) {
  if (!RUIN.n) return false;
  for (const S of RUIN.sites) if ((!settled || S.t > 10) && Math.hypot(x - S.x, y - S.y) < NKR.R2) return true;
  return false;
}
// the crater's mesh: rings out from ground zero, fused dark glass on the floor (material 3, so it glints), the
// walls streaked grey-brown, the rim lumpy with thrown-up earth, its outer edge as dark as the glassed ground round it;
// and boulders and slabs thrown out over the rim
function ruinCraterMesh(S) {
  const R = NKR, mb = new MeshB(12000), SEG = 144, rings = [];
  for (let k = 0; k <= 16; k++) rings.push(R.RC * 0.92 * Math.pow(k / 16, 0.8));
  for (let k = 1; k <= 18; k++) rings.push(R.RC * 0.92 + (R.RR - R.RC * 0.92) * k / 18);
  rings.push(R.RR + 14);
  const Hc = (dx, dy) => Math.hypot(dx, dy) >= R.RR ? 0.25 : craterH(S, dx, dy);
  const col = (r, a) => {
    const u = r / R.RC, n = ruinNoise(a * 31 + S.seed, r / 18), st = ruinNoise(a * 70 + S.seed * 3, r / 300);
    let c;
    if (u < 0.55) c = [24 + 12 * n, 32 + 16 * n, 26 + 8 * n]; // (fused into dark green glass)
    else if (u < 1.0) { const k = (u - 0.55) / 0.45; c = [lerp(40, 78, k), lerp(44, 66, k), lerp(36, 54, k)]; }
    else { const k = clamp((r - R.RC) / (R.RR - R.RC), 0, 1); c = [lerp(92, 22, k * k), lerp(80, 26, k * k), lerp(64, 22, k * k)]; }
    const m = (0.72 + 0.4 * n) * (st < 0.3 ? 0.6 : 1);
    return [c[0] * m, c[1] * m, c[2] * m];
  };
  const base = mb.n, NR = rings.length;
  for (let i = 0; i < NR; i++) for (let j = 0; j < SEG; j++) {
    const r = rings[i], a = j / SEG * TAU, dx = Math.cos(a) * r, dy = Math.sin(a) * r, h = Hc(dx, dy), e = 4;
    const gx = (Hc(dx + e, dy) - Hc(dx - e, dy)) / (2 * e), gz = (Hc(dx, dy + e) - Hc(dx, dy - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
    mb.v(S.x + dx, h, S.y + dy, -gx / l, 1 / l, -gz / l, col(r, a), 0);
  }
  for (let i = 0; i + 1 < NR; i++) for (let j = 0; j < SEG; j++) {
    const a = base + i * SEG + j, b = base + i * SEG + (j + 1) % SEG, c = base + (i + 1) * SEG + (j + 1) % SEG, d = base + (i + 1) * SEG + j;
    mb.i3(a, b, c); mb.i3(a, c, d);
  }
  // boulders and slabs of earth and concrete thrown out over the rim, thinning further out
  const sm = new MeshB(64), rnd = mulberry(S.seed * 1e4);
  for (let k = 0; k < 170; k++) {
    const r = R.RC * 0.7 + Math.pow(rnd(), 1.6) * (R.R0 - R.RC * 0.7), a = rnd() * TAU, x = S.x + Math.cos(a) * r, y = S.y + Math.sin(a) * r;
    const s = (r < R.RR ? 4 : 3) + rnd() * (r < R.RR ? 9 : 6), hh = s * (0.35 + rnd() * 0.5), g = r < R.RR ? craterH(S, x - S.x, y - S.y) : 0, v = 0.45 + rnd() * 0.45;
    // (earth and concrete, scorched and grey with dust; each a little out of square)
    const c = rnd() < 0.55 ? [64 * v, 56 * v, 47 * v] : [86 * v, 82 * v, 76 * v], c2 = [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7];
    sm.box(-s * 0.5, -hh * 0.3, -s * 0.4, s * 0.5, hh, s * 0.4, [c, c2, c2], 0);
    for (let i = 0; i < sm.n; i++) { const o = i * 11; sm.f[o] *= 0.85 + rnd() * 0.3; sm.f[o + 2] *= 0.85 + rnd() * 0.3; if (sm.f[o + 1] > 0) sm.f[o + 1] *= 0.7 + rnd() * 0.5; }
    appendX(mb, sm, x, y, rnd() * TAU);
    for (let i = mb.n - 24; i < mb.n; i++) mb.f[i * 11 + 1] += g;
  }
  return mb;
}
// a small seeded random number source (so a blast's rubble is the same if it is rebuilt)
function mulberry(a) { a = a >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- rubble ----------
// round a building brought down to its stump (cut, its base height z0): a heap spilling out past its walls,
// furthest on the side away from the blast, and blocks of its walls, slabs and steel thrown out beyond, in its
// own colours, sooted and grey with dust. A building that only lost its upper floors gets the fallen part spilled
// round its foot. Inside the fireball's reach (vaporised) only a scatter of scorched debris is left.
function ruinHeap(mb, sm, S, b, d, cut, rnd) {
  const ux = (b.x - S.x) / Math.max(1, d), uy = (b.y - S.y) / Math.max(1, d), ca = b.ca === undefined ? Math.cos(b.a || 0) : b.ca, sa = b.sa === undefined ? Math.sin(b.a || 0) : b.sa;
  const hw = b.hw, hd = b.hd, z0 = b.z0 || 0, top = b.cTop0 || b.cTop || b.H, vap = d < NKR.R0, low = cut - z0;
  if (!(hw > 2 && hd > 2)) return;
  const wc = b.wallRGB || [150, 140, 130], soot = clamp(1 - (d - NKR.R0) / (NKR.R3 - NKR.R0), 0, 1);
  const tint = (c, k) => [lerp(c[0] * k, 34, soot * 0.6), lerp(c[1] * k, 30, soot * 0.6), lerp(c[2] * k, 27, soot * 0.6)];
  const W = (lx, ly) => [b.x + lx * ca - ly * sa, b.y + lx * sa + ly * ca];
  const fallen = Math.max(0, top - Math.max(low, 0)); // (how much of it came down)
  const big = Math.min(1, fallen / 120);
  if (!vap) {
    // the heap: three rings from the ground up, pushed away from the blast, with ragged heights
    const hh = clamp(low > 0 && low < 60 ? low * 0.8 + 3 : 4 + 10 * big, 3, 30), spill = 6 + Math.min(hw, hd) * 0.25 + 22 * big, N = 10;
    const ring = (sc, y, push, jit) => {
      const P = [];
      for (let k = 0; k < N; k++) {
        const a = k / N * TAU, cx = Math.cos(a), cy = Math.sin(a), e = Math.max(Math.abs(cx) / (hw + 0.1), Math.abs(cy) / (hd + 0.1));
        let lx = cx / e * sc, ly = cy / e * sc;
        const [mx, my] = W(lx, ly), j = 1 + (rnd() - 0.5) * jit;
        P.push([b.x + (mx - b.x) * j + ux * push, y * (0.75 + rnd() * 0.5), b.y + (my - b.y) * j + uy * push]);
      }
      return P;
    };
    const sc0 = 1 + spill / Math.max(hw, hd), r0 = ring(sc0, 0.2, spill * 0.5, 0.25), r1 = ring(1.0, hh * 0.65, spill * 0.25, 0.2), r2 = ring(0.55, hh, spill * 0.1, 0.3);
    const cDust = tint(wc, 0.62), cDark = tint(wc, 0.4), cCon = tint([118, 112, 104], 0.85);
    for (const [A, B, c] of [[r0, r1, cDust], [r1, r2, cCon]]) for (let k = 0; k < N; k++) {
      const a = A[k], a2 = A[(k + 1) % N], b2 = B[(k + 1) % N], b1 = B[k];
      mb.quad([a[0], a[1] + z0, a[2]], [a2[0], a2[1] + z0, a2[2]], [b2[0], b2[1] + z0, b2[2]], [b1[0], b1[1] + z0, b1[2]], rnd() < 0.3 ? cDark : c, 0);
    }
    const mid = [r2.reduce((s, p) => s + p[0], 0) / N, hh * 1.05 + z0, r2.reduce((s, p) => s + p[2], 0) / N];
    for (let k = 0; k < N; k++) { const a = r2[k], c = r2[(k + 1) % N]; mb.tri([a[0], a[1] + z0, a[2]], [c[0], c[1] + z0, c[2]], mid, rnd() < 0.4 ? cDark : cCon, 0); }
  }
  // blocks of wall, slabs of floor and bent steel, thrown out away from the blast
  const nb = vap ? 2 + Math.floor(rnd() * 3) : 3 + Math.min(9, Math.floor(top / 30)), reach = vap ? 60 : 20 + 70 * big;
  for (let k = 0; k < nb; k++) {
    const t = rnd(), lx = (rnd() - 0.5) * 2 * hw, ly = (rnd() - 0.5) * 2 * hd, [px, py] = W(lx, ly), off = reach * t * t + (vap ? 20 : 0);
    const x = px + ux * off + (rnd() - 0.5) * 20, y = py + uy * off + (rnd() - 0.5) * 20;
    const steel = !vap && top > 120 && rnd() < 0.25, s = steel ? 1.2 : 3 + rnd() * (vap ? 5 : 10), L = steel ? 18 + rnd() * 26 : s * (1 + rnd()), hb = steel ? 1.4 : s * (0.3 + rnd() * 0.5);
    const c = vap ? [28 + rnd() * 20, 26 + rnd() * 16, 22 + rnd() * 14] : steel ? [64, 52, 44] : tint(rnd() < 0.5 ? wc : [126, 120, 110], 0.55 + rnd() * 0.3);
    sm.box(-L / 2, 0, -s / 2, L / 2, hb, s / 2, c, 0);
    const gy = off < 4 && !vap ? Math.max(0, Math.min(low, 20)) * (1 - t) : 0; // (blocks near the middle lie on the heap)
    appendX(mb, sm, x, y, rnd() * TAU);
    for (let i = mb.n - 24; i < mb.n; i++) { const o = i * 11 + 1; mb.f[o] = mb.f[o] * (0.8 + 0.4 * rnd()) + z0 + gy - 0.4; }
  }
}
// every heap for a blast, grouped by the city's 1024 squares so each group is culled like a chunk; returns the
// groups ({ mesh, x0, z0, x1, z1, y1 })
function ruinRubble(S) {
  const t0 = performance.now(), groups = new Map(), sm = new MeshB(64), rnd = mulberry(S.seed * 7919);
  for (const it of S.items) {
    if (it.k !== 'b' || it.d > NKR.R3) continue;
    const b = it.o;
    if (b.kind === 'leg' || b.kind === 'reserve' || b.kind === 'fountain') continue;
    if (it.cut >= (b.cTop0 || b.cTop || b.H) - 2) continue; // (it stands)
    if (it.d < NKR.RR) continue; // (in the crater: nothing left)
    const k = clamp(Math.floor(b.y / CH), 0, NCH - 1) * NCH + clamp(Math.floor(b.x / CH), 0, NCH - 1);
    let G = groups.get(k); if (!G) groups.set(k, G = { mb: new MeshB(4096), x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, y1: 40 });
    const n0 = G.mb.n;
    ruinHeap(G.mb, sm, S, b, it.d, it.cut, rnd);
    // (each vertex: rubble that rises when the front reaches it, for this blast's slot, with its embers close in)
    const M = G.mb, at = NUKE.timeAt(it.d) + 0.15, em = it.d < NKR.R2 ? 1 - it.d / NKR.R2 : 0;
    for (let i = n0; i < M.n; i++) {
      const o = i * 11; M.b[o * 4 + 15] = 13; M.f[o + 7] = at; M.f[o + 8] = S.slot; M.f[o + 9] = b.z0 || 0; M.f[o + 10] = em;
      const x = M.f[o], z = M.f[o + 2], y = M.f[o + 1];
      if (x < G.x0) G.x0 = x; if (x > G.x1) G.x1 = x; if (z < G.z0) G.z0 = z; if (z > G.z1) G.z1 = z; if (y > G.y1) G.y1 = y;
    }
    RUIN.stats.heaps++;
  }
  const out = [];
  for (const G of groups.values()) { if (!G.mb.n) continue; RUIN.stats.verts += G.mb.n; out.push({ mesh: G.mb.upload(), x0: G.x0, z0: G.z0, x1: G.x1, z1: G.z1, y1: G.y1 + 10 }); }
  RUIN.stats.ms = performance.now() - t0;
  return out;
}

// ---------- a blast ----------
// called by NUKE.boom where it struck: finds everything it will reach, in the order the front reaches it, and
// builds the crater and the rubble
RUIN.add = (x, y) => {
  if (RUIN.sites.length >= RUIN.MAX) RUIN.drop(RUIN.sites[0]);
  const used = new Set(RUIN.sites.map(S => S.slot));
  let slot = 0; while (used.has(slot)) slot++;
  const S = { x, y, t: 0, slot, seed: (Math.abs(Math.floor(x * 7 + y * 13)) % 9973) / 9973 + 0.1, items: [], next: 0, fires: [], rubble: [], crater: null };
  const R = NKR, W = world, items = S.items, dOf = (px, py) => Math.hypot(px - x, py - y);
  const segD = (ax, ay, bx, by) => segDist(x, y, ax, ay, bx, by)[0];
  for (const b of W.buildings) {
    const d = dOf(b.x, b.y);
    if (d > R.R3 + Math.max(b.hw, b.hd)) continue;
    if (b.cTop0 === undefined) b.cTop0 = b.cTop;
    items.push({ k: 'b', o: b, d: Math.max(0, d), cut: (b.z0 || 0) + ruinCut(d, ruinR(b)) });
  }
  for (const w of W.walls) {
    const d = segD(w[0], w[1], w[2], w[3]), kind = w[7];
    if (kind === 'trench' || kind === 'fill') { if (d < R.RR) items.push({ k: 'w', o: w, d, gone: true }); continue; }
    if (d < R.R0) items.push({ k: 'w', o: w, d, gone: true });
    else if (kind === 'fence' && d < R.R1) items.push({ k: 'w', o: w, d, gone: true });
    else if (kind === 'post' && d < R.R3) items.push({ k: 'w', o: w, d, h: ruinCut(d, 0.5) - w[4] });
  }
  for (const dk of W.decks) {
    const d = segD(dk[0], dk[1], dk[2], dk[3]) - dk[6];
    if (d < R.RR || (d < R.R0 && Math.max(dk[4], dk[5]) > 1)) items.push({ k: 'd', o: dk, d: Math.max(0, d) });
  }
  for (const t of W.trees) { const d = dOf(t.x, t.y); if (d < R.R2) items.push({ k: 't', o: t, d }); }
  for (const l of W.lamps) { const d = dOf(l.x, l.y); if (d < R.R4) items.push({ k: 'l', o: l, d: 0 }); } // (the power goes with the flash)
  for (const r of W.ramps) { const d = dOf(r.x, r.y); if (d < R.R0) items.push({ k: 'r', o: r, d }); }
  items.sort((p, q) => p.d - q.d);
  // fires in the ruins: more close in, burning for minutes; the biggest buildings give the biggest
  const rnd = mulberry(S.seed * 31337);
  for (const it of items) {
    if (it.k !== 'b' || it.d < R.R0 * 0.9 || it.d > R.R3 || S.fires.length >= 110) continue;
    const b = it.o, p = it.d < R.R1 ? 0.5 : it.d < R.R2 ? 0.3 : 0.1;
    if (b.kind === 'leg' || rnd() > p) continue;
    S.fires.push({ x: b.x + (rnd() - 0.5) * b.hw, y: b.y + (rnd() - 0.5) * b.hd, z: Math.max(2, Math.min(it.cut, b.cTop0 || b.H)), at: NUKE.timeAt(it.d) + 1 + rnd() * 8, end: 180 + rnd() * 420, k: 0.9 + Math.min(1.6, Math.hypot(b.hw, b.hd) / 60), e: 0 });
  }
  RUIN.sites.push(S); RUIN.n = RUIN.sites.length;
  S.crater = ruinCraterMesh(S).upload();
  RUIN.stats.b = items.filter(i => i.k === 'b').length; RUIN.stats.heaps = 0; RUIN.stats.verts = 0;
  S.rubble = ruinRubble(S);
  ruinLamps(S, true);
  return S;
};
// each frame (from NUKE.update): the front reaching things, the fires
RUIN.update = dt => {
  for (const S of RUIN.sites) {
    S.t += dt;
    const fr = NUKE.front(S.t), I = S.items;
    let changed = false;
    while (S.next < I.length && I[S.next].d <= fr) { ruinReach(S, I[S.next]); S.next++; changed = true; }
    if (changed) RUIN.hgtFix();
  }
  ruinFires(dt);
  RUIN.frame();
  // (in your apartment when the tower comes down round you: knocked out, waking at a hospital it did not reach)
  if (INT.on && RUIN.wrecked(APT.b, APT.AF + 40) && !game.fade) knockOut();
};
// has a nuke cut building b down below height h (above its foot)?
RUIN.wrecked = (b, h) => !!b && b.nkCut !== undefined && b.nkCut < (b.z0 || 0) + h;
// the shader's numbers: each slot's ground zero, and the seconds since it went off
RUIN.frame = () => {
  const u = RUIN.u; u.fill(0); for (let i = 0; i < 4; i++) u[i * 4 + 3] = -1;
  for (const S of RUIN.sites) { const o = S.slot * 4; u[o] = S.x; u[o + 1] = S.y; u[o + 2] = 0; u[o + 3] = S.t; }
};
// the front reaching one thing (and putting it back where every blast has let it go: RUIN.redo)
function ruinReach(S, it) {
  it.hit = true;
  const o = it.o; (o.nkIts || (o.nkIts = [])).push(it);
  RUIN.touched.add(o);
  ruinApply(o, it.k);
  // (a building coming down near you throws up dust)
  if (it.k === 'b' && it.d > NKR.R0 && it.cut < (it.o.cTop0 || it.o.H) - 4 && onScreen(it.o.x, it.o.y, 200) && Math.hypot(it.o.x - PP.x, it.o.y - PP.y) < 2600 && Math.random() < 0.35) {
    const b = it.o, ux = (b.x - S.x) / Math.max(1, it.d), uy = (b.y - S.y) / Math.max(1, it.d), s = Math.min(1.6, Math.hypot(b.hw, b.hd) / 50);
    for (let k = 0; k < 3; k++) fxAdd(1, b.x + rr(-b.hw, b.hw) * 0.6, b.y + rr(-b.hd, b.hd) * 0.6, rr(8, Math.min(60, b.H)), ux * rr(60, 180), uy * rr(60, 180), rr(10, 40), rr(18, 30) * s, rr(50, 110) * s, rr(2.5, 5), 0, 0, 1.2, 6, rr(0, 0.3));
  }
}
// what a thing is now, from every blast whose front has reached it (or as it was, if none has)
function ruinApply(o, k) {
  const its = o.nkIts || [];
  if (k === 'b') {
    if (o.nk0 === undefined) o.nk0 = [o.cTop, o.roofZ];
    let cut = 1e9; for (const it of its) cut = Math.min(cut, it.cut);
    if (cut >= 1e8) { o.cTop = o.nk0[0]; o.roofZ = o.nk0[1]; o.nkCut = undefined; return; }
    o.nkCut = cut;
    // (cut below its foot: nothing is left; else solid up to its broken top, which you can stand on)
    if (cut <= (o.z0 || 0) + 1) { o.cTop = -50; o.roofZ = 0; }
    else if (cut < o.nk0[0]) { o.cTop = cut; o.roofZ = Math.min(o.nk0[1] > 1e8 ? cut : o.nk0[1], cut); }
  } else if (k === 'w') {
    if (o.nk0 === undefined) o.nk0 = o[5];
    o.gone = its.some(it => it.gone);
    let h = o.nk0; for (const it of its) if (it.h !== undefined) h = Math.min(h, Math.max(0.5, it.h));
    o[5] = h;
  } else if (k === 'd') o[10] = its.length ? 1 : 0;
  else if (k === 't') o.gone = its.length > 0;
  else if (k === 'r') o.gone = its.length > 0;
  else if (k === 'l') { if (o.nk0 === undefined) o.nk0 = !!o.off; o.off = its.length ? true : o.nk0; }
}
// the height map planes crash into, over every building brought down
RUIN.hgtFix = () => {
  const W = world, H = RUIN.hgt0;
  for (const o of RUIN.touched) {
    if (o.nk0 === undefined || o.hw === undefined || o.nkFix === o.nkCut) continue;
    o.nkFix = o.nkCut;
    const r = Math.hypot(o.hw, o.hd), top = o.nkCut === undefined ? null : Math.max(0, Math.round(o.nkCut) + 2);
    for (let ty = Math.max(0, Math.floor((o.y - r) / T)); ty <= Math.min(MAP - 1, Math.floor((o.y + r) / T)); ty++) for (let tx = Math.max(0, Math.floor((o.x - r) / T)); tx <= Math.min(MAP - 1, Math.floor((o.x + r) / T)); tx++) {
      const dx = (tx + 0.5) * T - o.x, dy = (ty + 0.5) * T - o.y, lx = dx * o.ca + dy * o.sa, ly = -dx * o.sa + dy * o.ca;
      if (Math.abs(lx) >= o.hw - 4 || Math.abs(ly) >= o.hd - 4) continue;
      const k = ty * MAP + tx;
      if (!H.has(k)) H.set(k, W.hgt[k]);
      W.hgt[k] = top === null ? H.get(k) : Math.min(H.get(k), top);
    }
  }
};
// street lamps: their glass dark where the power is out (the copies' colours in PROPS, 08b_models.js)
function ruinLamps(S, on) {
  const A = PROPS.all.lamp; if (!A || !A.data) return;
  const d = A.data;
  if (!RUIN.lampIx) RUIN.lampIx = new Float32Array(d.length).fill(-1);
  for (let i = 0; i < A.n; i++) {
    const o = i * 12, x = d[o], y = d[o + 2];
    let dark = false;
    for (const Q of RUIN.sites) if (Math.hypot(x - Q.x, y - Q.y) < NKR.R4) dark = true;
    if (dark && RUIN.lampIx[o] < 0) { RUIN.lampIx[o] = d[o + 8]; RUIN.lampIx[o + 1] = d[o + 9]; RUIN.lampIx[o + 2] = d[o + 10]; d[o + 8] = d[o + 9] = d[o + 10] = 0.12; }
    else if (!dark && RUIN.lampIx[o] >= 0) { d[o + 8] = RUIN.lampIx[o]; d[o + 9] = RUIN.lampIx[o + 1]; d[o + 10] = RUIN.lampIx[o + 2]; RUIN.lampIx[o] = -1; }
  }
}
// fires in the ruins near you (the game's own flames and smoke, fxBurn): the nearest dozen on screen
function ruinFires(dt) {
  if (!RUIN.n) return;
  const near = [];
  for (const S of RUIN.sites) for (const f of S.fires) {
    const age = S.t - f.at;
    if (age < 0 || age > f.end) continue;
    const d = Math.hypot(f.x - PP.x, f.y - PP.y);
    if (d < 3200 && onScreen(f.x, f.y, 200)) near.push([d, f, age]);
  }
  near.sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < near.length && i < 12; i++) {
    const [, f, age] = near[i];
    if ((f.e -= dt) > 0) continue;
    f.e = rr(0.14, 0.26);
    fxBurn(f.x + rr(-14, 14), f.y + rr(-14, 14), f.z, f.k * (1 - smoothstepJS(f.end * 0.6, f.end, age)));
  }
}
// puts the city back where one blast was (the fifth blast drops the first), or everywhere (RUIN.clear)
RUIN.drop = S => {
  const i = RUIN.sites.indexOf(S); if (i < 0) return;
  RUIN.sites.splice(i, 1); RUIN.n = RUIN.sites.length;
  const free = M => { gl.deleteBuffer(M.vbo); gl.deleteBuffer(M.ibo); gl.deleteVertexArray(M.vao); };
  if (S.crater) free(S.crater);
  for (const G of S.rubble) free(G.mesh);
  for (const it of S.items) if (it.hit) { const L = it.o.nkIts; L.splice(L.indexOf(it), 1); ruinApply(it.o, it.k); }
  for (const it of S.items) if (it.k === 'b') it.o.nkFix = null;
  RUIN.hgtFix();
  ruinLamps(S, false);
  RUIN.frame();
};
RUIN.clear = () => { while (RUIN.sites.length) RUIN.drop(RUIN.sites[0]); RUIN.touched.clear(); RUIN.hgt0.clear(); };

// ---------- drawing ----------
// the crater and the rubble (after the city's chunks: the main pass's mesh program, M)
RUIN.draw = M => {
  if (!RUIN.n) return;
  const C = cam3;
  gl.uniform1f(M.u.uNkMode, 0); gl.uniform1f(M.u.uSurf, 0); gl.uniformMatrix4fv(M.u.uModel, false, IDENT);
  gl.disable(gl.CULL_FACE);
  for (const S of RUIN.sites) {
    const R = NKR.R0;
    if (S.crater && boxIn(FR, S.x - R, -NKR.CD - 10, S.y - R, S.x + R, 60, S.y + R)) { gl.bindVertexArray(S.crater.vao); gl.drawElements(gl.TRIANGLES, S.crater.count, gl.UNSIGNED_INT, 0); }
    for (const G of S.rubble) {
      if (!boxIn(FR, G.x0, -5, G.z0, G.x1, G.y1, G.z1) || boxDist(G.x0, 0, G.z0, G.x1, G.y1, G.z1) > C.fogE) continue;
      gl.bindVertexArray(G.mesh.vao); gl.drawElements(gl.TRIANGLES, G.mesh.count, gl.UNSIGNED_INT, 0);
    }
  }
  gl.enable(gl.CULL_FACE);
};
// the same into the sun's shadow map (the depth program P)
RUIN.shadow = P => {
  if (!RUIN.n) return;
  gl.uniform1f(P.u.uNkMode, 0); gl.uniformMatrix4fv(P.u.uModel, false, IDENT);
  for (const S of RUIN.sites) {
    if (S.crater && boxIn(SFR, S.x - NKR.R0, -NKR.CD - 10, S.y - NKR.R0, S.x + NKR.R0, 60, S.y + NKR.R0)) { gl.bindVertexArray(S.crater.vao); gl.drawElements(gl.TRIANGLES, S.crater.count, gl.UNSIGNED_INT, 0); }
    for (const G of S.rubble) if (boxIn(SFR, G.x0, -5, G.z0, G.x1, G.y1, G.z1)) { gl.bindVertexArray(G.mesh.vao); gl.drawElements(gl.TRIANGLES, G.mesh.count, gl.UNSIGNED_INT, 0); }
  }
};
// on the city map and the minimap: the crater, and the dead zone scorched round it (P turns a map point into the
// canvas, s is the scale; on the minimap, ruinRadar, the canvas is already centred on you)
RUIN.map = (g, P, s) => {
  for (const S of RUIN.sites) {
    const [x, y] = P(S.x, S.y);
    const gr = g.createRadialGradient(x, y, 0, x, y, NKR.R3 * s);
    gr.addColorStop(0, 'rgba(20,16,12,0.85)'); gr.addColorStop(NKR.R1 / NKR.R3, 'rgba(40,30,22,0.6)'); gr.addColorStop(NKR.R2 / NKR.R3, 'rgba(70,50,30,0.35)'); gr.addColorStop(1, 'rgba(90,60,30,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, NKR.R3 * s, 0, TAU); g.fill();
    g.fillStyle = 'rgba(10,8,6,0.95)'; g.beginPath(); g.arc(x, y, Math.max(2, NKR.RC * s), 0, TAU); g.fill();
    g.strokeStyle = 'rgba(150,120,90,0.9)'; g.lineWidth = Math.max(1, NKR.CH * s * 0.4); g.beginPath(); g.arc(x, y, Math.max(3, NKR.RC * 1.1 * s), 0, TAU); g.stroke();
  }
};
RUIN.radar = (g, k) => { if (RUIN.n) RUIN.map(g, (x, y) => [(x - PP.x) * k, (y - PP.y) * k], k); };
