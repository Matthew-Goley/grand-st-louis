// ---------- the city's ordinary buildings: designs drawn once and copied everywhere ----------
// Across the river (not St. Charles, which keeps its own simple buildings) every ordinary building is a copy of
// a hand-made design (BLD), chosen for the area it stands in (BLD_AREA: downtown, south city, Wildwood...).
// A design is modelled once with the same kit as the real landmarks (stlKit in 08e_stl_kit.js), at its own size,
// front (+z) toward the street; the GPU then draws every copy of it in one go (instancing), each copy moved,
// turned, stretched a little to fit its lot, and painted in its own colours: the design colours its parts with
// the tags 'wall', 'trim' and 'roof' (with shades like 'wall:0.85'), and each copy fills them in from its area's
// palette. Each design has a detailed model for near the camera and a plain one for further off; how far the
// detailed one reaches is the Building detail setting (BLDR.lodD).
//
// A design: bldDesign(id, { area, w, d, h, make, low, weight, role, palette, eave, roof, facade })
//   area    which area's streets it lines (a key of BLD_AREA); also: list it in another area's `mix`
//   w, d, h its footprint across its front and from front to back, and its main roof height (the kit's K.hw,
//           K.hd, K.H are half of w and d, and h). Scale: 2.6 units to a foot for houses and low buildings (a
//           door is about 20 tall, a storey 26); towers of eight storeys and more use 20-unit floors like the
//           real skyscrapers. Everything it draws must stay inside its footprint (a stoop, porch or cornice may
//           stand out up to 12 in front), because the next building can stand right beside it
//   make    K => { ... } draws it (see 08e_stl_kit.js for the kit); K.top ends up its highest point
//   low     optional K => { ... }: its plain far-off model; without it a box of the same size with its walls'
//           windows (facade, default FACADE.house) and a roof (roof: 'flat', 'gable' (ridge along x), 'hip'),
//           the walls up to eave (default h)
//   weight  how often it is picked against the area's other designs (default 1)
//   role    'main' (default), 'corner' (on a lot at the end of a block), 'big' (rare, needs a wide lot: a church,
//           a school), 'garage' (stands behind the main building on an alley or a driveway), 'shed'
//   palette optional { wall: [...], trim: [...], roof: [...] } hex colours, instead of the area's
const BLD = {};
function bldDesign(id, D) { D.id = id; D.weight = D.weight == null ? 1 : D.weight; D.role = D.role || 'main'; BLD[id] = D; }
// The areas and how their lots are laid out, in units (2.6 to a foot): lot is the frontage of one lot along
// the street (the building plus its side gaps), gap the room left between neighbours, set the front yard from
// the back of the sidewalk, deep the most a building may reach back from its front, yard how many trees grow in
// a lot's yards, garage what stands behind ('alley' a garage at the back on the alley, 'detached' at the end of a
// driveway, null nothing), pave whether the ground round it is paved, vacant how many lots are left empty,
// corner how often a corner lot gets a corner design, big (optional, default 0.035) how often a lot is a church's
// or a school's. palette: the colours copies are painted in. A design's own spacing (optional) keeps its copies at
// least that far apart (the big churches: one every few neighbourhoods).
const BLD_AREA = {
  downtown: { lot: [140, 300], gap: [0, 4], set: [0, 4], deep: 300, yard: 0, garage: null, pave: true, vacant: 0.03, corner: 0.4,
    palette: { wall: ['#8a4a36', '#a65a3e', '#b8a48a', '#c9bda6', '#7b6a5a', '#9c8e80', '#6e7c86', '#d6cfc2', '#93503c'], trim: ['#d8d0bc', '#bfb6a2', '#5a5550', '#2f3234'], roof: ['#4a4744', '#5a5c60', '#3d3f42'] } },
  midtown: { lot: [110, 220], gap: [6, 30], set: [8, 34], deep: 120, yard: 1, garage: null, pave: false, vacant: 0.04, corner: 0.35,
    palette: { wall: ['#8a4a36', '#a65a3e', '#b8a48a', '#7d3b2d', '#c8b79c', '#9c4a35', '#d6cfc2'], trim: ['#e8e0cc', '#d8d0bc', '#3f3c3a'], roof: ['#4a4744', '#3f3c3a', '#5a4a44'] } },
  southcity: { lot: [62, 84], gap: [6, 14], set: [8, 22], deep: 112, yard: 0.6, garage: 'alley', pave: false, vacant: 0.03, corner: 0.35,
    palette: { wall: ['#9c4a35', '#a65a3e', '#8c4130', '#b06b4c', '#7d3b2d', '#93503c', '#6e4436', '#8a5a44', '#a88a6c', '#c08a6a'], trim: ['#e8e0cc', '#d8cfb8', '#3a3a38', '#5a4a3c', '#efe8da'], roof: ['#4a4744', '#3f3c3a', '#55504b', '#5c4a3a'] } },
  hill: { lot: [56, 76], gap: [8, 16], set: [16, 34], deep: 100, yard: 0.8, garage: 'alley', pave: false, vacant: 0.01, corner: 0.3,
    palette: { wall: ['#9c4a35', '#a65a3e', '#b06b4c', '#c08a6a', '#8c4130', '#a88a6c', '#b98e6c'], trim: ['#e8e0cc', '#efe8da', '#3a5a3a', '#7a2a24'], roof: ['#4a4744', '#55504b', '#6b4a3a'] } },
  northcity: { lot: [62, 90], gap: [6, 18], set: [8, 30], deep: 112, yard: 1, garage: 'alley', pave: false, vacant: 0.22, corner: 0.3,
    palette: { wall: ['#9c4a35', '#8c4130', '#7d3b2d', '#a65a3e', '#6e4436', '#93503c', '#b06b4c'], trim: ['#e0d8c4', '#d8cfb8', '#3a3a38', '#5a4a3c'], roof: ['#4a4744', '#3f3c3a', '#55504b'] } },
  innerring: { lot: [120, 180], gap: [24, 50], set: [55, 90], deep: 150, yard: 2, garage: 'detached', pave: false, vacant: 0, corner: 0.15,
    palette: { wall: ['#e8dcc4', '#d9cbb0', '#9c4a35', '#b06b4c', '#c9d3d8', '#bfcbb5', '#e2c7a6', '#f0e6d2', '#8a5a44'], trim: ['#f4f0e6', '#e8e0cc', '#3a4a3a', '#5a4a3c', '#2f3a4a'], roof: ['#4a4a4f', '#6e6965', '#7b4a3b', '#56667a', '#5d6f58'] } },
  clayton: { lot: [180, 320], gap: [20, 70], set: [10, 40], deep: 280, yard: 0.3, garage: null, pave: true, vacant: 0.02, corner: 0.3,
    palette: { wall: ['#6f8796', '#8ea1ae', '#5d7385', '#b0a99a', '#c2c7c9', '#4e6070', '#a7b6bf'], trim: ['#d8dcdf', '#9aa3aa', '#2f3234'], roof: ['#4e5a66', '#3d4852', '#56636e'] } },
  northcounty: { lot: [125, 165], gap: [30, 55], set: [60, 85], deep: 110, yard: 1.4, garage: 'detached', pave: false, vacant: 0.02, corner: 0.1,
    palette: { wall: ['#9c4a35', '#b06b4c', '#e8dcc4', '#d9cbb0', '#c9d3d8', '#bfcbb5', '#e2c7a6', '#a88a6c', '#d8d0c0'], trim: ['#f4f0e6', '#e8e0cc', '#3a4a3a', '#5a4a3c', '#2f3a4a'], roof: ['#4a4a4f', '#6e6965', '#5a5550', '#7a6f66'] } },
  southcounty: { lot: [150, 200], gap: [36, 64], set: [70, 100], deep: 120, yard: 1.6, garage: null, pave: false, vacant: 0, corner: 0.1,
    palette: { wall: ['#b06b4c', '#c08a6a', '#e8dcc4', '#d9cbb0', '#c9d3d8', '#bfcbb5', '#e2c7a6', '#a88a6c', '#f0e6d2'], trim: ['#f4f0e6', '#e8e0cc', '#3a4a3a', '#5a4a3c'], roof: ['#4a4a4f', '#6e6965', '#5a5550', '#7a6f66', '#56667a'] } },
  westcounty: { lot: [240, 330], gap: [60, 120], set: [100, 150], deep: 170, yard: 3, garage: null, pave: false, vacant: 0, corner: 0.05,
    palette: { wall: ['#b06b4c', '#9c4a35', '#e8dcc4', '#d9cbb0', '#c9c2b0', '#e2d6c0', '#f0e6d2', '#bfb6a6', '#8a5a44'], trim: ['#f8f4ec', '#f4f0e6', '#2f3a4a', '#3a3a38'], roof: ['#4a4a4f', '#3f4044', '#5a5550', '#6e6965'] } },
  wildwood: { lot: [460, 760], gap: [200, 420], set: [180, 340], deep: 220, yard: 7, garage: null, pave: false, vacant: 0.12, corner: 0,
    palette: { wall: ['#e8dcc4', '#d9cbb0', '#c9c2b0', '#8a7a66', '#b8a48a', '#f0e6d2', '#9a8f7c', '#7a5a44'], trim: ['#f8f4ec', '#3a3a38', '#5a4a3c', '#2f3a2f'], roof: ['#4a4a4f', '#3f4044', '#5a5550', '#6b4a3a', '#5d6f58'] } },
  metroeast: { big: 0.012, lot: [80, 140], gap: [16, 44], set: [30, 70], deep: 130, yard: 1.2, garage: 'detached', pave: false, vacant: 0.14, corner: 0.2,
    palette: { wall: ['#e8dcc4', '#d9cbb0', '#9c4a35', '#b06b4c', '#c9d3d8', '#bfcbb5', '#a88a6c', '#d8d0c0', '#8c4130'], trim: ['#f4f0e6', '#e8e0cc', '#3a4a3a', '#5a4a3c'], roof: ['#4a4a4f', '#6e6965', '#5a5550', '#7a6f66'] } },
  industrial: { lot: [260, 520], gap: [30, 110], set: [30, 90], deep: 340, yard: 0, garage: null, pave: true, vacant: 0.1, corner: 0,
    palette: { wall: ['#7b8183', '#858b88', '#8f8a80', '#9aa0a2', '#6f7a80', '#9c4a35', '#8a5a44', '#b8b0a0'], trim: ['#d8dcdf', '#5a5550', '#2f3234', '#a8352b'], roof: ['#a4a8a9', '#8f9597', '#9aa19b', '#5a5c60'] } },
  strip: { lot: [200, 420], gap: [40, 140], set: [110, 220], deep: 220, yard: 0.2, garage: null, pave: true, vacant: 0.15, corner: 0.2,
    palette: { wall: ['#d9c8ad', '#c9a98e', '#b4c3c9', '#e0d2b8', '#c2b280', '#d6b9a0', '#a7c0a2', '#e8e4da', '#9c4a35'], trim: ['#f4f0e6', '#2f3234', '#a8352b', '#1f4f8f', '#e0661c'], roof: ['#6f7275', '#7d7a74', '#5f6266'] } },
};
// the designs of an area, by role (worked out once, after every design file has loaded)
const bldPool = (area, role) => {
  const A = BLD_AREA[area]; if (!A) return [];
  A.pools = A.pools || {};
  if (!A.pools[role]) A.pools[role] = Object.values(BLD).filter(D => (D.area === area || (A.mix || []).includes(D.id)) && D.role === role);
  return A.pools[role];
};
// picks a design of an area for a lot `room` wide (the widest that fits first in its weighted draw), or null
// ok: an optional test a design must pass (a church kept apart from the last copy of it, its spacing)
function bldPick(area, role, room, deepMax, rnd, ok) {
  const L = bldPool(area, role).filter(D => D.w * 0.9 <= room && D.d * 0.9 <= deepMax && (!ok || ok(D)));
  if (!L.length) return null;
  let t = rnd() * L.reduce((a, D) => a + D.weight, 0);
  for (const D of L) { t -= D.weight; if (t <= 0) return D; }
  return L[L.length - 1];
}

// ---------- drawing ----------
// BLDR.lodD: how far from the camera the detailed models reach (the Building detail setting); beyond it the
// plain ones are drawn. Each design keeps its copies sorted by city chunk (like the trees), so a frame only
// looks at the chunks near the camera.
const BLDR = { ids: [], lodD: 1300, vis: null, visF: null, show: null, built: false };
const BLD_LOD = [300, 700, 1300, 2400]; // Low, Medium, High, Ultra
const BLD_N = 20; // floats a copy: x, y, z, turn; scale x, y, z, seed; wall, trim, roof colours; its night
// Each area's night, by its windows: how many are lit in the evening and how many of those are office-cool white
// rather than warm. Downtown is busy and bright, Clayton's offices cool, south city quiet and warm, north city mostly
// dark (and its burnt-out shells, like the Metro East's boarded houses, dark altogether), the strips lit up.
const BLD_NIGHT = { downtown: [0.6, 0.5], clayton: [0.5, 0.62], midtown: [0.44, 0.22], southcity: [0.3, 0.06], hill: [0.36, 0.05], northcity: [0.1, 0.04],
  metroeast: [0.17, 0.05], innerring: [0.32, 0.08], northcounty: [0.24, 0.1], southcounty: [0.3, 0.1], westcounty: [0.34, 0.1], wildwood: [0.3, 0.06],
  industrial: [0.12, 0.75], strip: [0.72, 0.6] };
function bldInstance(b) {
  const D = BLD[b.proto], c1 = b.wallRGB, c2 = b.trimRGB || b.wallRGB, c3 = b.roofRGB, k = 1 / 220;
  const N = BLD_NIGHT[b.area] || [0.3, 0.1], dark = /shell|abandon|boarded/.test(b.proto), v = 0.65 + 0.7 * ((b.seed * 7.31) % 1);
  return [b.x, b.z0 || 0, b.y, -b.a, b.hw * 2 / D.w, b.H / D.h, b.hd * 2 / D.d, 0.001 + (b.seed % 1) * 0.998, c1[0] * k, c1[1] * k, c1[2] * k, c2[0] * k, c2[1] * k, c2[2] * k, c3[0] * k, c3[1] * k, c3[2] * k,
    dark ? 0 : Math.min(0.95, N[0] * v), N[1], 1 + bldSurf(b, D)];
}
// a model of design D: the detailed one, or (low) its plain far-off one
function bldModel(D, low) {
  const L = new MeshB(low ? 200 : 4000), b = { hw: D.w / 2, hd: D.d / 2, H: D.h, wallRGB: [220, 220, 220], roofRGB: [220, 220, 220], seed: 0.5, front: [0, 1], ca: 1, sa: 0, a: 0 };
  const K = stlKit(L, b);
  try {
    if (!low) D.make(K);
    else if (D.low) D.low(K);
    else {
      // the plain stand-in: its footprint's box up to the eaves with the walls' windows, and its roof
      const e = D.eave || D.h, w = D.w / 2, d = D.d / 2, f = D.facade == null ? FACADE.house : D.facade;
      K.ring(K.rect(w, d), 0, e, 'wall', f);
      if (D.roof === 'gable') { K.loft(K.rect(w + 2, d + 2), e, [[-w - 2, 0], [w + 2, 0], [w + 2, 0], [-w - 2, 0]], D.h, 'roof'); K.cap(K.rect(w, d), e, 'roof:0.8', false); }
      else if (D.roof === 'hip') { K.pyramid(K.rect(w + 2, d + 2), e, D.h - e, 'roof'); }
      else K.cap(K.rect(w, d), e, 'roof');
    }
  } catch (err) { console.error('building design failed:', D.id, err); L.n = 0; L.ni = 0; K.ring(K.rect(D.w / 2, D.d / 2), 0, D.h, 'wall', FACADE.house); K.cap(K.rect(D.w / 2, D.d / 2), D.h, 'roof'); }
  L.tag = 0;
  glassUV(L);
  return { L, top: K.top };
}
// builds every design's two models and lays out its copies; called once the city is built (08d boot)
function buildBldMeshes() {
  const per = {};
  for (const b of world.buildings) if (b.proto && BLD[b.proto]) (per[b.proto] = per[b.proto] || []).push(b);
  let most = 1;
  BLDR.ids = [];
  for (const id of Object.keys(BLD)) {
    const D = BLD[id], list = per[id] || [];
    const cid = b => clamp(Math.floor(b.y / CH), 0, NCH - 1) * NCH + clamp(Math.floor(b.x / CH), 0, NCH - 1);
    list.sort((p, q) => cid(p) - cid(q));
    const data = new Float32Array(Math.max(1, list.length) * BLD_N), ranges = new Int32Array(NCH * NCH * 2), rad = new Float32Array(list.length);
    list.forEach((b, n) => { data.set(bldInstance(b), n * BLD_N); const c = cid(b); if (!ranges[c * 2 + 1]) ranges[c * 2] = n; ranges[c * 2 + 1]++; });
    const hi = bldModel(D, false), lo = bldModel(D, true);
    D.top = hi.top;
    list.forEach((b, n) => { rad[n] = Math.hypot(b.hw, b.hd, D.top * (b.H / D.h) / 2) + 12; });
    const cap = Math.max(4, list.length + 64);
    const mk = M => { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, cap * BLD_N * 4, gl.DYNAMIC_DRAW); M.inst = buf; M.instStride = BLD_N * 4; const r = M.upload(); r.instBuf = buf; return r; };
    D.gl = { hi: mk(hi.L), lo: mk(lo.L), data, ranges, rad, n: list.length, cap, verts: hi.L.n };
    if (list.length) BLDR.ids.push(id);
    most = Math.max(most, list.length + 64);
  }
  BLDR.vis = new Float32Array(most * BLD_N); BLDR.visF = new Float32Array(most * BLD_N);
  BLDR.built = true;
}
// draws the copies in view: near ones detailed, far ones plain (shadow: the sun's depth pass, plain only)
function drawBuildings(F, cx, cz, maxD, shadow) {
  if (!BLDR.built) return;
  const lod2 = shadow ? -1 : BLDR.lodD * BLDR.lodD, vis = BLDR.vis, visF = BLDR.visF;
  const c0x = clamp(Math.floor((cx - maxD) / CH), 0, NCH - 1), c1x = clamp(Math.floor((cx + maxD) / CH), 0, NCH - 1), c0z = clamp(Math.floor((cz - maxD) / CH), 0, NCH - 1), c1z = clamp(Math.floor((cz + maxD) / CH), 0, NCH - 1);
  const ids = BLDR.show ? Object.keys(BLD) : BLDR.ids;
  for (const id of ids) {
    const D = BLD[id], G = D.gl; if (!G) continue;
    const d = G.data, RG = G.ranges;
    let n = 0, f = 0;
    if (!BLDR.show) for (let gz = c0z; gz <= c1z; gz++) for (let gx = c0x; gx <= c1x; gx++) {
      const ck = gz * NCH + gx, cnt = RG[ck * 2 + 1];
      if (!cnt || !boxIn(F, gx * CH - 300, 0, gz * CH - 300, (gx + 1) * CH + 300, 900, (gz + 1) * CH + 300)) continue;
      for (let i = RG[ck * 2], iEnd = i + cnt; i < iEnd; i++) {
        const o = i * BLD_N, x = d[o], z = d[o + 2], r = G.rad[i], dx = x - cx, dz = z - cz, dd = dx * dx + dz * dz, lim = maxD + r;
        if (dd > lim * lim) continue;
        const y = r * 0.5;
        let out = false;
        for (let q = 0; q < 24; q += 4) if (F[q] * x + F[q + 1] * y + F[q + 2] * z + F[q + 3] < -r) { out = true; break; }
        if (out) continue;
        if (dd < lod2) { vis.set(d.subarray(o, o + BLD_N), n * BLD_N); n++; } else { visF.set(d.subarray(o, o + BLD_N), f * BLD_N); f++; }
      }
    }
    // (the showroom for the photo tool: chosen designs stood in a row, always detailed)
    if (BLDR.show) for (const s of BLDR.show) if (s.id === id && n < G.cap) { vis.set(s.data, n * BLD_N); n++; }
    if (n) { const M = shadow ? G.lo : G.hi; gl.bindBuffer(gl.ARRAY_BUFFER, M.instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vis, 0, n * BLD_N); gl.bindVertexArray(M.vao); gl.drawElementsInstanced(gl.TRIANGLES, M.count, gl.UNSIGNED_INT, 0, n); }
    if (f) { const M = G.lo; gl.bindBuffer(gl.ARRAY_BUFFER, M.instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, visF, 0, f * BLD_N); gl.bindVertexArray(M.vao); gl.drawElementsInstanced(gl.TRIANGLES, M.count, gl.UNSIGNED_INT, 0, f); }
  }
}
// the showroom: the given designs (ids) stood in a row from x, y along the map's x axis, each in colours from
// its area's palette (variant picks which); returns where each stands, for the photo tool
function bldShowroom(ids, x, y, variant) {
  const out = [];
  if (!ids) { BLDR.show = null; return out; }
  let px = x;
  BLDR.show = ids.map((id, k) => {
    const D = BLD[id], A = BLD_AREA[D.area] || BLD_AREA.southcity, P = D.palette || A.palette, v = (variant || 0) + k;
    const pick = (L, j) => hex2rgb(L[(v * 3 + j) % L.length]);
    const b = { x: px + D.w / 2, y, a: 0, hw: D.w / 2, hd: D.d / 2, H: D.h, seed: 0.37 + k * 0.13, wallRGB: pick(P.wall, 0), trimRGB: pick(P.trim, 1), roofRGB: pick(P.roof, 2), proto: id };
    out.push({ id, x: b.x, y: b.y, w: D.w, d: D.d, h: D.h, top: D.top || D.h });
    px += D.w + 60;
    return { id, data: bldInstance(b) };
  });
  return out;
}
