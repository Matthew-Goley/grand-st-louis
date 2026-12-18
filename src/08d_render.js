// ---------- the 3D view: camera, lighting, drawing every frame, and overlays ----------
// Camera modes: 'chase' sits behind the car or the player (the default), 'low' (Close low) close behind a car and
// low enough to pass under decks and through tunnels without moving (on foot, the chase camera half as far back),
// 'top' looks down at the city from high up with north at the top, like the original game. V switches between
// them (CAM_MODES, in that order). Driving or on foot the camera keeps out of the road and under any roof by the
// room it has along the whole line from the car back to it, now and over the next CAM_AHEAD seconds (a limit coming
// up holds it as far as it could move at CAM_VMAX in the time left), and its height moves into that room on a damped
// spring (CAM_EASE: how stiff) instead of jumping (updateCam3).
const cam3 = {
  mode: 'chase', yaw: -Math.PI / 2, dist: 110, orbit: 0, drag: null, trans: 0,
  eye: [0, 300, 0], tgt: [0, 0, 0], fov: 0.95, near: 3, far: 3000, fogS: 600, fogE: 1900, reach: 1500,
  view: new Float32Array(16), proj: new Float32Array(16), vp: new Float32Array(16),
  right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], tanX: 1, tanY: 1,
};
const CAM_MODES = ['chase', 'low', 'top'], CAM_NAME = { chase: 'Chase', low: 'Close low', top: 'Overhead' };
const CAM_AHEAD = 0.9, CAM_EASE = 6, CAM_VMAX = 55;
const FR = new Float32Array(24), SFR = new Float32Array(24);
const LT = { sunDir: [0, 1, 0], sunCol: [0, 0, 0], ambSky: [0.5, 0.5, 0.5], ambGnd: [0.4, 0.4, 0.4], fog: [0.7, 0.8, 0.9], zen: [0.3, 0.5, 0.8], tint: [1, 1, 1], night: 0, shadowOn: 0, stars: 0, glow: [1, 1, 1], lmOn: 0, refl: [0.6, 0.7, 0.8], skySun: [0, 1, 0], fogSun: [0.7, 0.8, 0.9], clouds: 0 };
const R3 = { prog: {}, m: new Float32Array(16), lmVP: new Float32Array(16), shVP: new Float32Array(16), shView: new Float32Array(16), shProj: new Float32Array(16), lmRect: [0, 0, 1, 1], beams: [], ready: false };
const UV = {}, UVF = {};

// ---------- sprite batches ----------
class SpriteList {
  constructor(max) {
    this.max = max; this.n = 0; this.d = new Float32Array(max * 20);
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.d.byteLength, gl.DYNAMIC_DRAW);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, R3.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 80, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    gl.bindVertexArray(null);
  }
  add(mode, ax, ay, az, bx, by, bz, rot, sx, sy, r, g, b, a, uv) {
    if (this.n >= this.max) return;
    const o = this.n++ * 20, d = this.d;
    d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = mode; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 7] = rot;
    d[o + 8] = sx; d[o + 9] = sy; d[o + 10] = 0; d[o + 11] = 0; d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = a;
    d[o + 16] = uv[0]; d[o + 17] = uv[1]; d[o + 18] = uv[2]; d[o + 19] = uv[3];
  }
  draw() {
    if (!this.n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, this.n * 20);
    gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    this.n = 0;
  }
}
const colCache = new Map();
function colOf(s) {
  let c = colCache.get(s);
  if (c) return c;
  if (s && s[0] === '#') c = hex2rgb(s).map(v => v / 255);
  else if (s && s.startsWith('rgb')) c = s.slice(s.indexOf('(') + 1).split(',').slice(0, 3).map(v => parseFloat(v) / 255);
  else c = [1, 1, 1];
  colCache.set(s, c);
  return c;
}

// ---------- start-up ----------
function texFromCanvas(cv, mips) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
function makeTargets() {
  if (R3.shTex) { gl.deleteTexture(R3.shTex); gl.deleteFramebuffer(R3.shFB); }
  if (R3.lmTex) { gl.deleteTexture(R3.lmTex); gl.deleteFramebuffer(R3.lmFB); }
  const sz = Math.max(1, GQ.shadow);
  R3.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R3.shTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, sz, sz);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  R3.shFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R3.shFB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R3.shTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const lm = GQ.lm;
  R3.lmTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R3.lmTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, lm, lm);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  R3.lmFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R3.lmFB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R3.lmTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// quality levels: 3 high, 2 medium, 1 low, 0 lowest. Pixel budget, shadow map size, night light map size.
const QUALITY = [{ px: 0.55e6, shadow: 0, lm: 256 }, { px: 1.2e6, shadow: 0, lm: 512 }, { px: 2.2e6, shadow: 1024, lm: 512 }, { px: 3.4e6, shadow: 2048, lm: 1024 }];
function applyQuality() {
  const q = QUALITY[GQ.level];
  const remake = !R3.shTex || q.shadow !== GQ.shadow || q.lm !== GQ.lm;
  GQ.shadow = q.shadow; GQ.lm = q.lm;
  if (gl && remake) makeTargets();
  glResize();
}
function glResize() {
  const w = view.w, h = view.h, q = QUALITY[GQ.level], px = q.px * (GQ.level === 0 ? GQ.px : 1) * (GQ.soft ? 0.6 : 1);
  const d = Math.max(0.2, Math.min(window.devicePixelRatio || 1, Math.sqrt(px / (w * h))));
  glCanvas.width = Math.max(1, Math.round(w * d)); glCanvas.height = Math.max(1, Math.round(h * d));
}
// asks a throwaway WebGL context which renderer it is, to spot software rendering (no graphics card)
function glProbeSoft() {
  try {
    const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info');
    const name = g ? String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : '';
    GQ.renderer = name;
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch (e) { return false; }
}
function glSetup() {
  if (!R3.ready) GQ.soft = glProbeSoft();
  try {
    gl = glCanvas.getContext('webgl2', { antialias: !GQ.soft, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
  } catch (e) { gl = null; }
  if (!gl) return false;
  GQ.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (GQ.aniso) GQ.maxAniso = gl.getParameter(GQ.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
  if (!R3.ready) GQ.level = GQ.soft ? 0 : 3;
  const P = R3.prog;
  P.mesh = glProgram(VS_MESH, FS_MESH); P.depth = glProgram(VS_DEPTH, FS_DEPTH); GQ.gfxErr = null; P.ground = glTry('ground', VS_GROUND, FS_GROUND, FS_GROUND_PLAIN) || glProgram(VS_GROUND, FS_GROUND_PLAIN); P.water = glTry('water', VS_WATER, FS_WATER);
  P.sky = glProgram(VS_SKY, FS_SKY); P.spr = glProgram(VS_SPR, FS_SPR); P.fx = glProgram(VS_FX, FS_FX); P.farl = glProgram(VS_FARL, FS_FARL); P.ab = glProgram(VS_AB, FS_AB); P.ped = glProgram(VS_PED, FS_PED); P.beam = glProgram(VS_BEAM, FS_BEAM);
  P.meshI = glProgram(withInst(VS_MESH), FS_MESH); P.depthI = glProgram(withInst(VS_DEPTH), FS_DEPTH);
  P.bright = glProgram(VS_POST, FS_BRIGHT); P.blur = glProgram(VS_POST, FS_BLUR); P.final = glProgram(VS_POST, FS_FINAL);
  POST.ready = false;
  for (const k of Object.keys(P)) {
    const p = P[k]; if (!p) continue; gl.useProgram(p.p);
    if (p.u.uTex) gl.uniform1i(p.u.uTex, 0);
    if (p.u.uShadow) gl.uniform1i(p.u.uShadow, 2);
    if (p.u.uLM) gl.uniform1i(p.u.uLM, 3);
  }
  R3.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R3.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  pedGLInit(); // people's instance buffers and figure (08y_people.js)
  R3.sg = new SpriteList(4200); R3.sa = new SpriteList(1600); R3.sd = new SpriteList(3200); R3.sl = new SpriteList(1600); R3.sfx = new SpriteList(FX_MAX); R3.sab = new SpriteList(160);
  R3.atlas = texFromCanvas(drawAtlas(), true);
  R3.signs = texFromCanvas(drawSignAtlas(), false);
  for (const [k, v] of Object.entries(AT)) { UV[k] = atlasUV(v); UVF[k] = atlasUV(v, true); }
  R3.jobUV = Object.keys(JOBS).map((k, n) => atlasUV(AT.job + n, true)); R3.pickUV = PICK_ORDER.map((k, n) => atlasUV(AT.pick + n));
  // stand-ins so every sampler always has a texture of the right kind bound
  R3.black = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R3.black); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  R3.shTex = null; R3.lmTex = null; GQ.shadow = -1; GQ.lm = -1;
  applyQuality();
  // start-up timings in milliseconds, for checking load time (window.__ph.GQ.boot)
  const tm = GQ.boot = {}, t0 = performance.now(), mark = k => { tm[k] = Math.round(performance.now() - t0); };
  for (const t of Object.keys(CAR_TYPES)) MESH.cars[t] = t === 'tank' ? buildTankMesh() : EXO[t] ? buildBlockyCar(t) : buildCarMesh(t);
  MESH.heli = buildHeliMesh(); MESH.cessna = buildCessnaMesh(); MESH.jet = buildJetMesh(true); MESH.jetUp = buildJetMesh(false); fjMeshes(); MESH.ring = buildRingMesh(); buildMiscMeshes(); mark('models');
  buildCity(); OWN.build(); buildProps(); buildBldMeshes(); bldSolidTops(); buildFloods(); buildFarLights(); mark('city'); buildTerrain(); mark('terrain'); groundSetup(); mark('ground');
  R3.ready = true;
  return true;
}
glCanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); GQ.lost = true; });
glCanvas.addEventListener('webglcontextrestored', () => { try { glSetup(); GQ.lost = false; } catch (e) { window.__phErr = window.__phErr || String(e.stack || e); } });
// the web font arrives after start-up: letter the signs, icons and rooftops again with it
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
  if (!gl || !R3.ready || GQ.lost) return;
  gl.deleteTexture(R3.atlas); gl.deleteTexture(R3.signs);
  R3.atlas = texFromCanvas(drawAtlas(), true); R3.signs = texFromCanvas(drawSignAtlas(), false);
  groundFlush();
});

// ---------- camera ----------
// how far behind the pivot the camera can go before a building is in the way
function camClear(px, py, dx, dy, dist, h0, h1) {
  for (let s = 14; s <= dist; s += 7) {
    const x = px + dx * s, y = py + dy * s, tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) continue;
    const bh = world.hgt[ty * MAP + tx];
    if (bh && bh + 4 > h0 + (h1 - h0) * s / dist) return Math.max(18, s - 12);
  }
  return dist;
}
function updateCam3(dt) {
  const C = cam3, c = player.car, title = game.state === 'title';
  // the fighter jet has its own chase and cockpit cameras (06d_fighter.js); upv is the camera's up, which only
  // they tilt (every other camera keeps the horizon level)
  C.upv = null; C.near = 3;
  if (!title && fjIn() && !C.fixed) { fjCamera(C, dt); return; }
  // indoors (your apartment, its lobby): close behind your shoulder (08df_apartment.js)
  if (!title && INT.on && (player.car || player.plane)) INT.leave();
  if (!title && INT.on && !C.fixed) { INT.camera(C, dt); return; }
  let px, py, ph = 12;
  if (title) {
    const a = game.attract.car;
    px = a ? a.x : cam.x; py = a ? a.y : cam.y; ph = 10;
    C.yaw += dt * 0.06; // a slow circle round the city behind the title screen
  } else if (player.plane) { const p = player.plane; px = p.x; py = p.y; ph = p.z + 18; }
  else if (c) { px = c.x; py = c.y; ph = 9 + c.z; } else { px = player.x; py = player.y; ph = 12 + player.z; }
  // the camera's height eases after the car's, so the bends in a ramp's slope do not jolt the view
  if (C.ph === undefined || Math.abs(ph - C.ph) > 80) C.ph = ph;
  C.ph += (ph - C.ph) * (1 - Math.exp(-dt * 7)); ph = C.ph;
  const live = game.state === 'play' && !C.drag;
  if (!title && C.mode !== 'top' && live) {
    if (lock.lookT > 0 && lock.t && !player.plane && !MOUSE.active()) {
      // a target just picked with K or L: the camera swings round smoothly to look at it from behind you, for
      // a second or until you shoot; after that on foot it stays where it is, and in a car it eases back
      // behind the car as usual
      lock.lookT -= dt;
      const [lx, ly] = lockPos(lock.t);
      C.yaw += angNorm(Math.atan2(ly - py, lx - px) - C.yaw) * (1 - Math.exp(-dt * 5)); C.orbit *= Math.exp(-dt * 5);
    } else if (player.plane) {
      const p = player.plane;
      C.yaw += angNorm(p.a - C.yaw) * (1 - Math.exp(-dt * 3)); C.orbit *= Math.exp(-dt * 1.2);
    } else if (c) {
      const sp = c.speed;
      let want = c.a;
      if (sp > 30 && c.u > 0) want = c.a + angNorm(Math.atan2(c.vy, c.vx) - c.a) * 0.55;
      const rate = c.u < -15 ? 0.35 : 2 + Math.min(3, sp / 160);
      C.yaw += angNorm(want - C.yaw) * (1 - Math.exp(-dt * rate));
      // (in the tank the turret follows where the camera looks, so a look round with the mouse lasts longer)
      // (with mouse aiming, a look round stays put while the mouse has moved in the last second and a half)
      if (!(MOUSE.active() && MOUSE.idle < 1.5)) C.orbit *= Math.exp(-dt * (c.spec.tracked ? 0.25 : sp > 40 ? 1.6 : 0.2));
    } else if (!MOUSE.active()) { // (with mouse aiming the mouse alone turns the camera on foot)
      const mv = Math.hypot(player.vx, player.vy);
      if (player.aimT > 0 && lock.t) C.yaw += angNorm(player.dir - C.yaw) * (1 - Math.exp(-dt * 2.2));
      else if (mv > 20) {
        const want = Math.atan2(player.vy, player.vx), off = angNorm(want - C.yaw);
        if (Math.cos(off) > -0.3) C.yaw += off * (1 - Math.exp(-dt * 1.1 * mv / 100));
      }
    }
  }
  C.yaw = angNorm(C.yaw);
  let ex, ey, ez, tx, ty, tz, fov;
  // mouse aiming on foot (MOUSE in 10_main.js): a shooter's camera close over your right shoulder, the mouse turning
  // it and tilting it up and down, the right button bringing it in closer and narrower to aim
  const shooter = !title && !c && !player.plane && MOUSE.active() && C.mode !== 'top';
  if (shooter) {
    const k = MOUSE.aimK, yaw = C.yaw + C.orbit, fx = Math.cos(yaw), fy = Math.sin(yaw), cp = Math.cos(MOUSE.pitch), sp = Math.sin(MOUSE.pitch);
    const head = player.z + 14.5, side = lerp(11, 8.5, k), back = lerp(48, 24, k), px = player.x - fy * side, py = player.y + fx * side;
    const free = camClear(px, py, -fx, -fy, back * cp + 8, head, head + 10) - 8, d = clamp(free, 10, back * cp);
    ex = px - fx * d; ez = py - fy * d; ey = head + 3 - sp * back;
    ey = Math.max(ey, groundAt(ex, ez, head) + 4);
    const ceil = Math.min(ceilingAt(px, py, player.z), ceilingAt(ex, ez, player.z)); if (ceil < 1e8) ey = Math.min(ey, ceil - 6);
    tx = px + fx * cp * 70; ty = head + sp * 70; tz = py + fy * cp * 70; fov = lerp(60, 40, k) * Math.PI / 180;
    C.fogS = 520; C.fogE = GQ.soft ? 1150 : GQ.level >= 2 ? 2000 : 1550; C.dist = d;
  } else if (C.mode === 'top' && !title) {
    // high and tilted, north up; the old zoom level sets the height
    const pitch = 64 * Math.PI / 180, sp = Math.sin(pitch);
    // stay well above the tallest buildings around (downtown towers reach 500)
    let hmax = 0;
    const gx = Math.floor(cam.x / T), gy = Math.floor(cam.y / T);
    for (let dy = -8; dy <= 18; dy += 2) for (let dx = -8; dx <= 8; dx += 2) {
      const x = gx + dx, y = gy + dy;
      if (x >= 0 && y >= 0 && x < MAP && y < MAP) hmax = Math.max(hmax, world.hgt[y * MAP + x]);
    }
    const want = Math.max(clamp(view.h / cam.z * 0.95, 340, 2600), (hmax + 280) / sp);
    C.topD = C.topD ? C.topD + (want - C.topD) * (1 - Math.exp(-dt * (want > C.topD ? 4 : 1))) : want;
    const D = C.topD;
    tx = cam.x; ty = 0; tz = cam.y;
    ex = tx; ey = D * Math.sin(pitch); ez = tz + D * Math.cos(pitch); fov = 42 * Math.PI / 180;
    C.fogS = D * 1.2; C.fogE = D * 2.4 + 700;
  } else {
    const k = clamp((1.95 - cam.sz) / 1.35, 0, 1), yaw = C.yaw + C.orbit, fx = Math.cos(yaw), fy = Math.sin(yaw);
    let dist, hgt, look;
    if (title) { dist = 470; hgt = 290; look = 0; fov = 50; } // high and wide behind the title
    else if (player.plane) {
      const p = player.plane;
      const cm = p.T.cam; dist = cm[0]; hgt = cm[1] - p.pitch * cm[0] * 0.34; look = cm[2]; fov = 62;
      const want = clamp((p.v - 200) / 250, 0, 1) * 0.7 * (SETTINGS.spd ? 1 : 0);
      C.speedFx = (C.speedFx || 0) + (want - (C.speedFx || 0)) * (1 - Math.exp(-dt * 3));
      fov += C.speedFx * 7;
    }
    else if (c) {
      const big = c.len > 60 ? 1.6 : c.len > 50 ? 1.18 : 1; dist = lerp(90, 165, k) * big; hgt = lerp(38, 60, k) * big; look = lerp(30, 95, k); fov = lerp(56, 68, k) + (c.boosting ? 5 : 0);
      // (the low close camera: near behind the car and low, about the height of a deck's underside over the road, so
      // it slips under overpasses and through tunnels without having to move)
      if (C.mode === 'low') { dist = lerp(54, 74, k) * big; hgt = lerp(12, 15, k) * big; look = lerp(34, 80, k); }
      // a sense of speed: the view widens a little more and the picture blurs at its edges as you go faster
      const want = (clamp((c.speed - 180) / 520, 0, 1) * 0.8 + (c.boosting ? 0.35 : 0)) * (SETTINGS.spd ? 1 : 0);
      C.speedFx = (C.speedFx || 0) + (Math.min(1, want) - (C.speedFx || 0)) * (1 - Math.exp(-dt * 3));
      fov += C.speedFx * 7;
    }
    else { dist = 74; hgt = 42; look = 24; fov = player.aimT > 0 ? 53 : 57; }
    // on foot in Close low, and the chase camera down in a highway tunnel (eased in and out): half as far back, lower
    if (!title && !player.plane) {
      // (in a highway tunnel, or about to be: the car's way half a second on is looked at too, so it starts to come in
      // before the mouth)
      const qz = c ? c.z : player.z, tvx = c ? c.vx : player.vx, tvy = c ? c.vy : player.vy;
      const inTun = (qz < -20 && hwRoofAt(px, py)) || (qz < -8 && hwRoofAt(px + tvx * 0.5, py + tvy * 0.5)), want = (C.mode === 'low' && !c) || (inTun && !(C.mode === 'low' && c)) ? 1 : 0;
      C.closeK = (C.closeK || 0) + (want - (C.closeK || 0)) * (1 - Math.exp(-dt * 3));
      dist *= 1 - 0.5 * C.closeK; hgt *= 1 - 0.5 * C.closeK; look *= 1 - 0.3 * C.closeK;
    }
    fov *= Math.PI / 180;
    const free = camClear(px, py, -fx, -fy, dist, ph, ph + hgt);
    C.dist = free < C.dist ? free : C.dist + (free - C.dist) * (1 - Math.exp(-dt * 2.5));
    if (title || player.plane) {
      // (the title's circle and the planes: only kept above the ground and out of the water)
      const f = C.dist / dist;
      ex = px - fx * C.dist; ez = py - fy * C.dist; ey = ph + hgt * (0.55 + 0.45 * f);
      let lo = Math.max(0, groundAt(ex, ez, ey)) + 5;
      if (RIVER.built && bedAt(ex, ez) < RIVER.WL) lo = Math.max(lo, RIVER.WL + 4);
      ey = Math.max(ey, lo);
    } else {
      // ---- where the camera may be, driving or on foot ----
      // room(qx, qy, qb, qph, d): for the car (or you) at qx, qy on a surface at qb, the eye at qph, and the camera d back
      // along the view: the lowest and highest the camera may be. The road is traced back from the car point by point,
      // each next surface the one reachable from the last as a car would drive it, so a ramp rising behind a car going
      // down it is the road under the camera, never a roof over it. Every point of the line from the car to the camera
      // clears that road by a little, and passes under whatever is over it there: another deck (one above the highest
      // road traced so far, so the deck you drive off is not a roof), a tunnel's roof, a car store's bay. Because each
      // point of the line counts, the camera ducks a little more the further the car goes under a deck, not all at once
      const room = (qx, qy, qb, qph, d) => {
        const n = Math.max(3, Math.ceil(d / 9));
        let s = qb, top = qb, lo = -1e9, hi = 1e9;
        for (let i = 1; i <= n; i++) {
          const t = i / n, x = qx - fx * d * t, y = qy - fy * d * t;
          s = groundAt(x, y, s + 3); top = Math.max(top, s);
          lo = Math.max(lo, qph + (s + 5 + 3 * t - qph) / t);
          let m = ceilingAt(x, y, top) - 9;
          // (a tunnel's roof reaches a little past where it is listed, at its portal: looked for a step either side)
          const nearRoof = f => f(x, y) || f(x + fx * 12, y + fy * 12) || f(x - fx * 12, y - fy * 12);
          if (s < -6 && nearRoof(underRoof)) m = Math.min(m, -17);
          if (s < -20 && nearRoof(hwRoofAt)) m = Math.min(m, HW_RT - 7);
          const ic = DEALER.ceil(x, y); if (ic < 1e8) m = Math.min(m, ic - 4);
          if (m < 1e8) hi = Math.min(hi, qph + (m - qph) / t);
          if (i === n && RIVER.built && bedAt(x, y) < RIVER.WL) lo = Math.max(lo, RIVER.WL + 4); // (never under a river's surface)
        }
        return [lo, hi];
      };
      // the furthest back (up to where it rests) the camera has room to be
      const fit = (qx, qy, qb, qph) => { for (const f of [1, 0.82, 0.66, 0.52, 0.4, 0.3]) { const r = room(qx, qy, qb, qph, dist * f); if (r[0] <= r[1]) return f; } return 0.3; };
      // now and where the car will be over the next moment (CAM_AHEAD seconds, the road traced ahead along the way it is
      // going): a limit coming up in tau seconds already holds the camera now, loosened by how far it can move in that
      // time at CAM_VMAX, so it starts to duck under a deck or rise over a ramp in good time, at an even pace
      const bz = c ? c.z : player.z, vx = c ? c.vx : player.vx, vy = c ? c.vy : player.vy, sp = Math.hypot(vx, vy);
      // (the far chase camera has further to duck, so it looks further ahead)
      const far = C.mode === 'chase', ahead = far ? CAM_AHEAD * 1.6 : CAM_AHEAD, vmax = CAM_VMAX;
      const fut = [[px, py, bz, ph, 0]];
      if (sp > 5) {
        const ux = vx / sp, uy = vy / sp, reach = sp * ahead, n = Math.min(60, Math.max(4, Math.ceil(reach / 12)));
        let s = bz, kNext = 1;
        const K = far ? 9 : 6; // (how many moments ahead are looked at)
        for (let i = 1; i <= n; i++) {
          const dd = reach * i / n, x = px + ux * dd, y = py + uy * dd; s = groundAt(x, y, s + 3);
          if (i >= n * kNext / K - 1e-9) { fut.push([x, y, s, ph + (s - bz), ahead * i / n]); kNext++; }
        }
      }
      const fNow = fit(px, py, bz, ph);
      let fT = fNow; for (const q of fut) if (q[4] > 0 && (q === fut[fut.length - 1] || q === fut[Math.ceil(fut.length / 2)])) fT = Math.min(fT, fit(q[0], q[1], q[2], q[3]));
      if (C.fitK === undefined || C.camSnap) C.fitK = fT;
      C.fitK += (fT - C.fitK) * (1 - Math.exp(-dt * (fT < C.fitK ? 6 : 1.8))); // (in quickly, back out slowly)
      const d = Math.min(C.dist, dist * Math.min(C.fitK, fNow));
      ex = px - fx * d; ez = py - fy * d;
      // its height: where it rests (lower when it has come in), kept inside that room
      const [lo, hi] = room(px, py, bz, ph, d);
      let oLo = lo - ph, oHi = hi - ph;
      for (const q of fut) {
        if (!q[4]) continue;
        // (the spring trails a target moving at vmax by 2 / CAM_EASE seconds, so the time left is counted that much short)
        const [l2, h2] = room(q[0], q[1], q[2], q[3], d), slack = vmax * Math.max(0, q[4] - 2 / CAM_EASE);
        oLo = Math.max(oLo, l2 - q[3] - slack); oHi = Math.min(oHi, h2 - q[3] + slack);
      }
      if (oLo > oHi) { oLo = lo - ph; oHi = Math.max(lo, hi) - ph; }
      const tgt = clamp(hgt * (0.55 + 0.45 * d / dist), oLo, Math.max(oLo, oHi));
      // (on a critically damped spring: it gathers speed and slows again smoothly, so even a big duck under a deck
      // starts and ends gently, and never overshoots)
      if (C.offY === undefined || C.camSnap) { C.offY = tgt; C.offV = 0; }
      const w = CAM_EASE, h = Math.min(dt, 0.05), y0 = C.offY;
      C.offV += (w * w * (tgt - C.offY) - 2 * w * C.offV) * h; C.offY += C.offV * h;
      C.camSnap = false;
      // (and never outside the room as it is now, though easing means it seldom has to be pushed)
      ey = lo <= hi ? clamp(ph + C.offY, lo, hi) : (lo + hi) / 2;
      if (Math.abs(ey - ph - C.offY) > 0.01) { C.offY = ey - ph; C.offV = h > 0 ? (C.offY - y0) / h : 0; } // (pushed: the spring goes on from there, at the speed it was pushed)
    }
    tx = px + fx * look; ty = ph + 3; tz = py + fy * look;
    C.fogS = 520; C.fogE = GQ.soft ? 1150 : GQ.level >= 2 ? 2000 : 1550;
    // up in the plane you can see further
    if (title) { C.fogS = 700; C.fogE = GQ.soft ? 1500 : 2600; }
    if (player.plane && !title) { const up = clamp(player.plane.z / 600, 0, 1); C.fogS += up * 600; C.fogE += up * (GQ.soft ? 500 : 1400); }
  }
  if ((!c && !player.plane) || C.mode === 'top' || title) C.speedFx = (C.speedFx || 0) * Math.exp(-dt * 4);
  else if (C.speedFx > 0.02) {
    // a light rumble at speed, as if the road were rough under the tyres
    const t = game.time, k2 = C.speedFx;
    ey += (Math.sin(t * 37) * 0.6 + Math.sin(t * 23.7) * 0.4) * 0.45 * k2;
    ex += Math.sin(t * 29.3) * 0.3 * k2; ez += Math.cos(t * 31.1) * 0.3 * k2;
  }
  if (cam.shake > 0.05) { ex += cam.sx * 0.35; ey += cam.sy * 0.35; }
  // ease between camera modes and out of the title screen
  if (C.trans > 0) {
    C.trans = Math.max(0, C.trans - dt);
    const e = 1 - Math.exp(-dt * 5);
    ex = lerp(C.eye[0], ex, e); ey = lerp(C.eye[1], ey, e); ez = lerp(C.eye[2], ez, e);
    tx = lerp(C.tgt[0], tx, e); ty = lerp(C.tgt[1], ty, e); tz = lerp(C.tgt[2], tz, e);
  }
  C.eye[0] = ex; C.eye[1] = ey; C.eye[2] = ez; C.tgt[0] = tx; C.tgt[1] = ty; C.tgt[2] = tz; C.fov = fov;
  // a camera placed by hand, for the tests' screenshot tours (__ph.cam3.fixed = { eye, tgt, fov, fog })
  const F = C.fixed;
  if (F) { for (let k = 0; k < 3; k++) { C.eye[k] = F.eye[k]; C.tgt[k] = F.tgt[k]; } C.fov = (F.fov || 55) * Math.PI / 180; C.fogS = F.fog * 0.6; C.fogE = F.fog; if (F.near) C.near = F.near; } // (near: a long lens far off needs its near plane far out too)
}
// the direction walking controls are relative to: where the chase camera looks, or north in the overhead view
function camYaw() { if (STORY.yaw !== null) return STORY.yaw; return cam3.mode !== 'top' ? cam3.yaw + cam3.orbit : -Math.PI / 2; } // (STORY.yaw: a Story mission's own camera)
function setCamMode(m) {
  cam3.mode = m || CAM_MODES[(CAM_MODES.indexOf(cam3.mode) + 1) % CAM_MODES.length] || 'chase'; // V goes chase, close low, overhead
  if (INT.on) { INT.wasTop = false; if (cam3.mode === 'top') cam3.mode = 'chase'; } // (indoors there is no overhead view: V goes chase, close low)
  cam3.trans = 0.9; cam3.orbit = 0;
  if (cam3.mode !== 'top') cam3.yaw = player.car ? player.car.a : player.dir;
  try { localStorage.setItem(SAVE_KEY + '-cam', cam3.mode); } catch (e) { /* storage unavailable */ }
}
function planes(m, out) {
  const P = [[3, 0, 1], [3, 0, -1], [3, 1, 1], [3, 1, -1], [3, 2, 1], [3, 2, -1]];
  for (let k = 0; k < 6; k++) {
    const [w, r, s] = P[k];
    let a = m[w] + s * m[r], b = m[w + 4] + s * m[r + 4], c = m[w + 8] + s * m[r + 8], d = m[w + 12] + s * m[r + 12];
    const l = Math.hypot(a, b, c) || 1;
    out[k * 4] = a / l; out[k * 4 + 1] = b / l; out[k * 4 + 2] = c / l; out[k * 4 + 3] = d / l;
  }
}
function boxIn(F, x0, y0, z0, x1, y1, z1) {
  for (let k = 0; k < 24; k += 4) {
    const a = F[k], b = F[k + 1], c = F[k + 2];
    if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + F[k + 3] < 0) return false;
  }
  return true;
}
function boxDist(x0, y0, z0, x1, y1, z1) {
  const E = cam3.eye, dx = Math.max(x0 - E[0], 0, E[0] - x1), dy = Math.max(y0 - E[1], 0, E[1] - y1), dz = Math.max(z0 - E[2], 0, E[2] - z1);
  return Math.hypot(dx, dy, dz);
}
// builds the camera matrices, the frustum and VB, the box of visible ground
function computeView() {
  const C = cam3, w = Math.max(1, view.w), h = Math.max(1, view.h), asp = w / h;
  C.far = C.fogE + 60;
  M4.persp(C.proj, C.fov, asp, C.near, C.far);
  const U = C.upv || [0, 1, 0];
  M4.lookAt(C.view, C.eye[0], C.eye[1], C.eye[2], C.tgt[0], C.tgt[1], C.tgt[2], U[0], U[1], U[2]);
  M4.mul(C.vp, C.proj, C.view);
  planes(C.vp, FR);
  const V = C.view;
  C.right = [V[0], V[4], V[8]]; C.up = [V[1], V[5], V[9]]; C.fwd = [-V[2], -V[6], -V[10]];
  C.tanY = Math.tan(C.fov / 2); C.tanX = C.tanY * asp;
  let x0 = C.eye[0], x1 = x0, y0 = C.eye[2], y1 = y0;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
    const dx = C.fwd[0] + C.right[0] * sx * C.tanX + C.up[0] * sy * C.tanY, dy = C.fwd[1] + C.right[1] * sx * C.tanX + C.up[1] * sy * C.tanY, dz = C.fwd[2] + C.right[2] * sx * C.tanX + C.up[2] * sy * C.tanY;
    const l = Math.hypot(dx, dy, dz);
    let t = dy < -1e-3 ? -C.eye[1] / dy : 1e9;
    t = Math.min(t, C.fogE / l);
    const px = C.eye[0] + dx * t, pz = C.eye[2] + dz * t;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, pz); y1 = Math.max(y1, pz);
  }
  VB.x0 = x0; VB.x1 = x1; VB.y0 = y0; VB.y1 = y1;
  C.reach = C.mode === 'top' && game.state !== 'title' ? Math.hypot(x1 - x0, y1 - y0) / 2 : (C.fogBase || C.fogE) * 0.85; // (traffic spawns at the normal distance, whatever the render distance)
}
// true when a point near the ground (with margin m) is in view and not lost in the haze. Online, while the host
// spawns round a player (SYNC.withFocus), SEE.any makes it true when any player at all could see it (SYNC.seenAny)
const SEE = { any: false };
function onScreen(x, y, m) {
  if (SEE.any) { SEE.any = false; const r = SYNC.seenAny(x, y, m); SEE.any = true; return r; }
  m = m || 0;
  const r = m + 22, E = cam3.eye, F = FR;
  const dx = x - E[0], dy = 10 - E[1], dz = y - E[2];
  if (dx * dx + dy * dy + dz * dz > (cam3.fogE * 0.88 + m) ** 2) return false;
  for (let k = 0; k < 24; k += 4) if (F[k] * x + F[k + 1] * 10 + F[k + 2] * y + F[k + 3] < -r) return false;
  return true;
}
// how far out things spawn and despawn: just beyond what the camera can see
function viewR() { return Math.max(700, cam3.reach); }
function pedR() { return Math.min(viewR(), 1000); }
const _p = [0, 0, 0];
// world point to screen (CSS pixels); _p[2] is the clip w, negative when behind the camera
function w2s(x, h, y) {
  const m = cam3.vp, X = m[0] * x + m[4] * h + m[8] * y + m[12], Y = m[1] * x + m[5] * h + m[9] * y + m[13], W = m[3] * x + m[7] * h + m[11] * y + m[15];
  _p[2] = W;
  if (W <= 0.001) { _p[0] = -1e5; _p[1] = -1e5; return _p; }
  _p[0] = (X / W * 0.5 + 0.5) * view.w; _p[1] = (0.5 - Y / W * 0.5) * view.h;
  return _p;
}
const pxPerUnit = w => cam3.proj[5] * view.h / 2 / Math.max(1, w);
// where to point the arrow toward an off-screen place: { x, y } in CSS pixels and whether it is in view
function screenToward(wx, wy) {
  const p = w2s(wx, 20, wy), C = cam3, E = C.eye;
  const inView = p[2] > 0 && p[0] > 40 && p[0] < view.w - 40 && p[1] > 40 && p[1] < view.h - 40 && Math.hypot(wx - E[0], wy - E[2]) < C.fogE * 0.9;
  if (inView) return { x: p[0], y: p[1], on: true };
  const fx = C.fwd[0], fz = C.fwd[2], fl = Math.hypot(fx, fz) || 1, rx = C.right[0], rz = C.right[2];
  const dx = wx - E[0], dz = wy - E[2], sx = dx * rx + dz * rz, sy = -(dx * fx + dz * fz) / fl;
  return { x: view.w / 2 + sx * 1e4, y: view.h / 2 + sy * 1e4, on: false };
}

// ---------- lighting from the clock ----------
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// ---------- the day: keyframes from midnight round to midnight ----------
// Each key is a moment of the day with every colour the scene is lit and finished with; between two keys
// everything blends smoothly (smoothstep), so the day rolls round without a seam. The sunset key (17.95) holds
// the colours chosen by hand when the game was held at sunset, so passing through it looks exactly as before.
//   sun: the colour of the light from the sun (or, at night, the moon)   ambSky, ambGnd: light from above and below
//   fog, fogSun: the haze away from and toward the sun   zen, mid, midSun: the sky overhead, halfway up, halfway
//   up toward the sun   refl: what water reflects   glow: the sun's glow in the sky   night: how lit up the city
//   is (windows, signs, lamps)   stars   lm: the night light map (lamp pools, headlights)   shadow: how strong
//   the sun's shadows are   cloud: how much sky has cloud; cShade, cShadeSun: cloud away from and toward the
//   sun; cLit, cCore: their lit edges   bloomT, bloomK: the glow's threshold and strength   ray: sun ray colour
//   sat, con: the grade's saturation and contrast   warm: how warm the colour grading is (1 at sunset)   city: the orange glow the city throws on the night
//   sky and the undersides of cloud
const K_NIGHT = { sun: [0.15, 0.19, 0.3], ambSky: [0.1, 0.12, 0.2], ambGnd: [0.05, 0.055, 0.09], fog: [0.035, 0.05, 0.1], fogSun: [0.05, 0.065, 0.12],
  zen: [0.006, 0.012, 0.036], mid: [0.025, 0.04, 0.085], midSun: [0.035, 0.05, 0.1], refl: [0.05, 0.07, 0.13], glow: [0.55, 0.65, 0.85],
  night: 1, stars: 1, lm: 1, shadow: 0.35, cloud: 0.5, cShade: [0.05, 0.06, 0.09], cShadeSun: [0.06, 0.07, 0.1], cLit: [0.2, 0.15, 0.13], cCore: [0.3, 0.22, 0.17],
  bloomT: 0.5, bloomK: 0.8, ray: [0.6, 0.7, 1], sat: 1.12, con: 1.08, warm: 0.15, city: [0.36, 0.2, 0.1] };
const LKEYS = [
  [0, K_NIGHT],
  [4.7, K_NIGHT],
  // the blue hour before dawn
  [5.45, { sun: [0.12, 0.13, 0.22], ambSky: [0.14, 0.15, 0.25], ambGnd: [0.07, 0.07, 0.11], fog: [0.14, 0.15, 0.26], fogSun: [0.34, 0.24, 0.3],
    zen: [0.03, 0.06, 0.17], mid: [0.12, 0.13, 0.28], midSun: [0.38, 0.27, 0.38], refl: [0.12, 0.13, 0.24], glow: [0.9, 0.55, 0.45],
    night: 0.85, stars: 0.35, lm: 0.9, shadow: 0, cloud: 0.45, cShade: [0.16, 0.15, 0.25], cShadeSun: [0.32, 0.22, 0.32], cLit: [0.55, 0.34, 0.36], cCore: [0.7, 0.45, 0.4],
    bloomT: 0.6, bloomK: 0.7, ray: [1, 0.6, 0.5], sat: 1.08, con: 1.06, warm: 0.45, city: [0.22, 0.13, 0.08] }],
  // sunrise: low sun, pink and gold
  [6.25, { sun: [0.98, 0.56, 0.34], ambSky: [0.36, 0.34, 0.48], ambGnd: [0.27, 0.22, 0.24], fog: [0.56, 0.5, 0.62], fogSun: [1.0, 0.64, 0.44],
    zen: [0.16, 0.24, 0.5], mid: [0.52, 0.44, 0.62], midSun: [1.0, 0.62, 0.46], refl: [0.8, 0.6, 0.55], glow: [1.15, 0.7, 0.45],
    night: 0.28, stars: 0, lm: 0.3, shadow: 0.75, cloud: 0.55, cShade: [0.46, 0.38, 0.5], cShadeSun: [0.75, 0.48, 0.5], cLit: [1.0, 0.66, 0.46], cCore: [1.0, 0.85, 0.66],
    bloomT: 0.8, bloomK: 0.45, ray: [1, 0.72, 0.5], sat: 1.08, con: 1.06, warm: 0.8, city: [0, 0, 0] }],
  // morning
  [7.7, { sun: [0.98, 0.86, 0.72], ambSky: [0.46, 0.51, 0.62], ambGnd: [0.37, 0.34, 0.31], fog: [0.72, 0.78, 0.88], fogSun: [0.98, 0.88, 0.76],
    zen: [0.24, 0.44, 0.82], mid: [0.6, 0.72, 0.9], midSun: [0.95, 0.9, 0.86], refl: [0.48, 0.58, 0.7], glow: [1.05, 0.95, 0.8],
    night: 0, stars: 0, lm: 0, shadow: 0.95, cloud: 0.45, cShade: [0.68, 0.72, 0.82], cShadeSun: [0.82, 0.82, 0.86], cLit: [1, 0.97, 0.92], cCore: [1, 1, 0.97],
    bloomT: 0.88, bloomK: 0.3, ray: [1, 0.95, 0.85], sat: 1.0, con: 1.03, warm: 0.3, city: [0, 0, 0] }],
  // the middle of the day: high sun, blue sky, white cloud
  [12.5, { sun: [0.98, 0.94, 0.88], ambSky: [0.5, 0.56, 0.67], ambGnd: [0.38, 0.36, 0.33], fog: [0.74, 0.82, 0.92], fogSun: [0.86, 0.88, 0.92],
    zen: [0.19, 0.41, 0.85], mid: [0.55, 0.72, 0.93], midSun: [0.8, 0.87, 0.95], refl: [0.44, 0.56, 0.68], glow: [1, 0.98, 0.92],
    night: 0, stars: 0, lm: 0, shadow: 1, cloud: 0.5, cShade: [0.7, 0.75, 0.84], cShadeSun: [0.82, 0.85, 0.9], cLit: [1, 1, 1], cCore: [1, 1, 1],
    bloomT: 0.9, bloomK: 0.28, ray: [1, 0.98, 0.92], sat: 0.96, con: 1.02, warm: 0.1, city: [0, 0, 0] }],
  // afternoon
  [15.6, { sun: [1.0, 0.89, 0.74], ambSky: [0.46, 0.5, 0.62], ambGnd: [0.38, 0.34, 0.31], fog: [0.73, 0.76, 0.86], fogSun: [0.98, 0.86, 0.7],
    zen: [0.2, 0.38, 0.78], mid: [0.6, 0.68, 0.88], midSun: [0.98, 0.86, 0.76], refl: [0.52, 0.58, 0.68], glow: [1.1, 0.92, 0.72],
    night: 0, stars: 0, lm: 0, shadow: 1, cloud: 0.55, cShade: [0.66, 0.66, 0.76], cShadeSun: [0.86, 0.8, 0.8], cLit: [1, 0.94, 0.84], cCore: [1, 0.98, 0.92],
    bloomT: 0.88, bloomK: 0.32, ray: [1, 0.86, 0.66], sat: 1.0, con: 1.03, warm: 0.35, city: [0, 0, 0] }],
  // golden hour
  [16.95, { sun: [1.12, 0.8, 0.52], ambSky: [0.42, 0.39, 0.52], ambGnd: [0.36, 0.28, 0.28], fog: [0.68, 0.58, 0.66], fogSun: [1.0, 0.7, 0.46],
    zen: [0.16, 0.23, 0.52], mid: [0.6, 0.46, 0.64], midSun: [1.0, 0.64, 0.46], refl: [0.88, 0.66, 0.54], glow: [1.15, 0.76, 0.46],
    night: 0.08, stars: 0, lm: 0, shadow: 0.95, cloud: 0.85, cShade: [0.46, 0.34, 0.48], cShadeSun: [0.72, 0.46, 0.5], cLit: [1, 0.64, 0.4], cCore: [1, 0.88, 0.62],
    bloomT: 0.85, bloomK: 0.4, ray: [1, 0.74, 0.48], sat: 1.08, con: 1.07, warm: 0.85, city: [0, 0, 0] }],
  // the sunset the game was first held at: these are its colours, chosen by hand
  [17.95, { sun: [1.12, 0.7, 0.42], ambSky: [0.36, 0.33, 0.5], ambGnd: [0.34, 0.25, 0.26], fog: [0.62, 0.5, 0.64], fogSun: [1.0, 0.64, 0.38],
    zen: [0.15, 0.19, 0.45], mid: [0.56, 0.38, 0.6], midSun: [0.98, 0.52, 0.42], refl: [0.92, 0.62, 0.52], glow: [1.15, 0.72, 0.42],
    night: 0.24, stars: 0, lm: 0, shadow: 0.9, cloud: 1, cShade: [0.42, 0.3, 0.46], cShadeSun: [0.7, 0.42, 0.5], cLit: [1, 0.58, 0.36], cCore: [1, 0.86, 0.6],
    bloomT: 0.84, bloomK: 0.42, ray: [1, 0.72, 0.46], sat: 1.14, con: 1.1, warm: 1, city: [0, 0, 0] }],
  // dusk: the sun just down, the sky still burning low in the west, the city's lights coming on
  [18.7, { sun: [0.46, 0.27, 0.22], ambSky: [0.24, 0.22, 0.38], ambGnd: [0.15, 0.12, 0.17], fog: [0.36, 0.3, 0.46], fogSun: [0.86, 0.46, 0.33],
    zen: [0.07, 0.09, 0.28], mid: [0.32, 0.24, 0.45], midSun: [0.88, 0.42, 0.36], refl: [0.5, 0.36, 0.42], glow: [1.0, 0.5, 0.32],
    night: 0.6, stars: 0.05, lm: 0.6, shadow: 0.25, cloud: 0.9, cShade: [0.24, 0.17, 0.3], cShadeSun: [0.5, 0.25, 0.3], cLit: [0.88, 0.4, 0.28], cCore: [1, 0.6, 0.38],
    bloomT: 0.7, bloomK: 0.58, ray: [1, 0.55, 0.38], sat: 1.12, con: 1.08, warm: 0.75, city: [0.12, 0.07, 0.04] }],
  // the blue hour after sunset
  [19.5, { sun: [0.13, 0.15, 0.26], ambSky: [0.12, 0.14, 0.27], ambGnd: [0.06, 0.06, 0.12], fog: [0.1, 0.12, 0.24], fogSun: [0.22, 0.15, 0.27],
    zen: [0.025, 0.045, 0.15], mid: [0.08, 0.1, 0.25], midSun: [0.24, 0.14, 0.26], refl: [0.1, 0.12, 0.22], glow: [0.7, 0.4, 0.4],
    night: 0.95, stars: 0.5, lm: 0.95, shadow: 0.1, cloud: 0.65, cShade: [0.09, 0.09, 0.15], cShadeSun: [0.14, 0.1, 0.16], cLit: [0.32, 0.2, 0.18], cCore: [0.42, 0.26, 0.2],
    bloomT: 0.56, bloomK: 0.75, ray: [0.8, 0.6, 0.7], sat: 1.12, con: 1.08, warm: 0.3, city: [0.3, 0.17, 0.09] }],
  [21, K_NIGHT],
  [24, K_NIGHT],
];
const LKEY_KEYS = Object.keys(K_NIGHT);
// the sun's path: up in the east at 6:00, round through the south, down in the west at 18:25 (map x is east,
// map y, the 3D z, is south); the moon opposite it, up all night
function sunPath(h) {
  const p = (h - 6) / 12.4, th = Math.PI * p, e = Math.sin(th) * 0.82;
  const v = [Math.cos(th), e, Math.sin(Math.max(0, Math.min(1, p)) * Math.PI) * 0.45 + 0.25], l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}
function moonPath(h) { const m = sunPath((h + 12.2) % 24); return [m[0] * 0.85, Math.max(m[1], -0.2) * 0.9 + 0.12, m[2] - 0.5]; }
function computeLighting() {
  const h = ((game.clock % 24) + 24) % 24, L = LT;
  let k = 0;
  while (k < LKEYS.length - 2 && LKEYS[k + 1][0] <= h) k++;
  const [h0, A] = LKEYS[k], [h1, B] = LKEYS[k + 1], t = smoothstepJS(0, 1, (h - h0) / Math.max(1e-6, h1 - h0));
  const K = L.key = L.key || {};
  for (const n of LKEY_KEYS) { const a = A[n], b = B[n]; K[n] = Array.isArray(a) ? [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)] : lerp(a, b, t); }
  const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // the sky's sun is where the sun really is; the light comes from a little higher (as the held sunset did), so
  // streets stay lit and shadows a sensible length; once it is down the moon takes over, high in the south-east
  const sky = sunPath(h), moon = nz(moonPath(h)), sunUp = smoothstepJS(-0.06, 0.05, sky[1]);
  const sunLight = nz([sky[0], Math.max(sky[1], 0.38), sky[2]]), moonLight = nz([moon[0], Math.max(moon[1], 0.45), moon[2]]);
  L.sunDir = nz(mix3(moonLight, sunLight, sunUp));
  L.skySun = sky; L.moonDir = moon; L.sunDisc = sunUp; L.moonVis = clamp(K.night * 1.2 - 0.2, 0, 1) * smoothstepJS(-0.05, 0.1, moon[1]);
  L.sunCol = K.sun; L.ambSky = K.ambSky; L.ambGnd = K.ambGnd; L.fog = K.fog; L.fogSun = K.fogSun; L.zen = K.zen; L.refl = K.refl; L.glow = K.glow;
  L.tint = [1, 1, 1]; L.night = K.night; L.stars = K.stars; L.lmOn = K.lm; L.shadowOn = GQ.shadow ? K.shadow : 0; L.clouds = 1;
  // (for code that still asks how dark it is)
  game.sky = game.sky || {}; game.sky.dark = K.night * 0.62;
}
// how many of the evening's lit windows are still lit at this hour: all of them till ten, thinning to under half
// by three in the morning, a few more coming on before dawn
function occT(h) {
  h = ((h % 24) + 24) % 24;
  if (h >= 22) return lerp(1, 0.78, (h - 22) / 2);
  if (h < 3) return lerp(0.78, 0.45, h / 3);
  if (h < 5.5) return lerp(0.45, 0.58, (h - 3) / 2.5);
  if (h < 7.5) return lerp(0.58, 0.8, (h - 5.5) / 2);
  return 1;
}
const smoothstepJS = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function setCommon(P, vp) {
  const u = P.u, L = LT, C = cam3;
  gl.useProgram(P.p);
  if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, vp || C.vp);
  if (u.uEye) gl.uniform3f(u.uEye, C.eye[0], C.eye[1], C.eye[2]);
  if (u.uSunDir) gl.uniform3fv(u.uSunDir, L.sunDir);
  if (u.uSunCol) gl.uniform3fv(u.uSunCol, L.sunCol);
  if (u.uAmbSky) gl.uniform3fv(u.uAmbSky, L.ambSky);
  if (u.uAmbGnd) gl.uniform3fv(u.uAmbGnd, L.ambGnd);
  if (u.uFogCol) gl.uniform3fv(u.uFogCol, L.fog);
  if (u.uFogSun) gl.uniform3fv(u.uFogSun, L.fogSun);
  if (u.uSunSky) gl.uniform3fv(u.uSunSky, L.skySun);
  if (u.uFog) gl.uniform2f(u.uFog, C.fogS, C.fogE);
  if (u.uTint) gl.uniform3fv(u.uTint, L.tint);
  if (u.uTime) gl.uniform1f(u.uTime, game.time);
  if (u.uNight) gl.uniform1f(u.uNight, L.night);
  if (u.uOccT) gl.uniform1f(u.uOccT, occT(game.clock));
  if (u.uPN) { gl.uniform1i(u.uPN, _PN); if (_PN) { gl.uniform4fv(u.uPL, _PL); gl.uniform4fv(u.uPC, _PC); gl.uniform4fv(u.uPD, _PD); } }
  if (u.uShadowOn) gl.uniform1f(u.uShadowOn, L.shadowOn);
  if (u.uShadowVP) gl.uniformMatrix4fv(u.uShadowVP, false, R3.shVP);
  if (u.uShadowTexel) gl.uniform1f(u.uShadowTexel, 1 / Math.max(1, GQ.shadow));
  if (u.uLMOn) gl.uniform1f(u.uLMOn, L.lmOn);
  if (u.uLMRect) gl.uniform4fv(u.uLMRect, R3.lmRect);
  if (u.uModel) gl.uniformMatrix4fv(u.uModel, false, IDENT);
  if (u.uGlow) gl.uniform1f(u.uGlow, 0);
  if (u.uWreck) gl.uniform1f(u.uWreck, 0);
  if (u.uDmg) gl.uniform1f(u.uDmg, 0);
  if (u.uSiren) gl.uniform1f(u.uSiren, 0);
  if (u.uBrake) gl.uniform1f(u.uBrake, 0);
  if (u.uSteer) gl.uniform1f(u.uSteer, 0);
  if (u.uSpin) gl.uniform1f(u.uSpin, 0);
  if (u.uRotor) gl.uniform1f(u.uRotor, 0);
  if (u.uSurf) gl.uniform1f(u.uSurf, 0);
  if (u.uRoom) gl.uniform4f(u.uRoom, 0, 0, 0, 0);
  // (a nuke's damage, 08zo_ruin.js: every blast's ground zero and time; what is drawn says how it is damaged)
  if (u.uNk) gl.uniform4fv(u.uNk, RUIN.u);
  if (u.uNkMode) gl.uniform1f(u.uNkMode, 0);
  if (u.uTexQ) gl.uniform1f(u.uTexQ, texLevel());
}
// the Building textures level (08a_surf.js): the setting, or on Auto by the graphics level (off without a graphics card)
function texLevel() { return SETTINGS.tex >= 0 ? SETTINGS.tex : GQ.soft ? 0 : [1, 3, 4, 4][GQ.level] || 0; }

// ---------- post-processing ----------
// The scene is drawn into a texture (with multisampling on good graphics), then finished full screen:
// a glow from the brightest parts, sun rays, a film curve, colour grading, vignette and the speed blur.
// It is left out without a graphics card or at the lowest quality, where every pass costs too much.
const POST = { on: false, ready: false, w: 0, h: 0, ms: 0 };
const postWanted = () => GQ.post !== false && !GQ.soft && GQ.level >= 1;
function postTex(w, h) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function postFB(tex) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return f; }
function postEnsure() {
  const w = glCanvas.width, h = glCanvas.height, ms = GQ.level >= 2 ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0) : 0;
  if (POST.ready && POST.w === w && POST.h === h && POST.ms === ms) return;
  if (POST.ready) {
    for (const t of [POST.scene, POST.bright, POST.b1, POST.b2]) gl.deleteTexture(t);
    for (const f of [POST.sceneFB, POST.brightFB, POST.b1FB, POST.b2FB, POST.msFB]) if (f) gl.deleteFramebuffer(f);
    for (const r of [POST.depth, POST.msCol, POST.msDep]) if (r) gl.deleteRenderbuffer(r);
  }
  Object.assign(POST, { w, h, ms, msFB: null, msCol: null, msDep: null, depth: null });
  POST.scene = postTex(w, h); POST.sceneFB = postFB(POST.scene);
  if (ms > 1) {
    POST.msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.msFB);
    POST.msCol = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.msCol); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, POST.msCol);
    POST.msDep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.msDep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, POST.msDep);
  } else {
    gl.bindFramebuffer(gl.FRAMEBUFFER, POST.sceneFB);
    POST.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, POST.depth);
  }
  const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
  POST.bright = postTex(hw, hh); POST.brightFB = postFB(POST.bright);
  POST.b1 = postTex(qw, qh); POST.b1FB = postFB(POST.b1); POST.b2 = postTex(qw, qh); POST.b2FB = postFB(POST.b2);
  POST.hw = hw; POST.hh = hh; POST.qw = qw; POST.qh = qh;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  POST.ready = true;
}
const _sunClip = [0, 0, 0, 0];
function postProcess() {
  const P = R3.prog, w = POST.w, h = POST.h, C = cam3, L = LT;
  if (POST.msFB) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, POST.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, POST.sceneFB);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
  gl.bindVertexArray(MESH.sky.vao); gl.activeTexture(gl.TEXTURE0);
  const pass = (fb, vw, vh, prog, tex) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, vw, vh); gl.useProgram(prog.p); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u.uTex, 0); };
  // the bright parts at half size, then blurred twice at quarter size, the second time wider
  pass(POST.brightFB, POST.hw, POST.hh, P.bright, POST.scene);
  gl.uniform2f(P.bright.u.uPx, 0.5 / w, 0.5 / h); gl.uniform1f(P.bright.u.uThr, L.key.bloomT); // (lower at night: the lights bloom)
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  let src = POST.bright;
  for (const k of [1, 2.2]) {
    pass(POST.b1FB, POST.qw, POST.qh, P.blur, src); gl.uniform2f(P.blur.u.uDir, k / POST.qw, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    pass(POST.b2FB, POST.qw, POST.qh, P.blur, POST.b1); gl.uniform2f(P.blur.u.uDir, 0, k / POST.qh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    src = POST.b2;
  }
  // where the sun is on screen, and how much of it the camera faces
  const E = C.eye, S = L.skySun, D = 8000, X = E[0] + S[0] * D, Y = E[1] + S[1] * D, Z = E[2] + S[2] * D, m = C.vp;
  for (let i = 0; i < 4; i++) _sunClip[i] = m[i] * X + m[4 + i] * Y + m[8 + i] * Z + m[12 + i];
  let sx = 0.5, sy = 0.5, vis = 0;
  if (_sunClip[3] > 0 && L.sunDisc > 0.01) {
    sx = _sunClip[0] / _sunClip[3] * 0.5 + 0.5; sy = _sunClip[1] / _sunClip[3] * 0.5 + 0.5;
    const out = Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5));
    vis = clamp((0.95 - out) / 0.45, 0, 1) * L.sunDisc;
  }
  const F = P.final;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(F.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, POST.scene); gl.uniform1i(F.u.uTex, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, POST.b2); gl.uniform1i(F.u.uBloom, 1);
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, POST.bright); gl.uniform1i(F.u.uBright, 4);
  gl.uniform2f(F.u.uSun, sx, sy); gl.uniform1f(F.u.uSunVis, vis); gl.uniform1f(F.u.uSpeed, C.speedFx || 0);
  gl.uniform1f(F.u.uTime, game.time % 100); gl.uniform1f(F.u.uAspect, w / h); gl.uniform1f(F.u.uBloomK, L.key.bloomK);
  gl.uniform3fv(F.u.uRayCol, L.key.ray); gl.uniform1f(F.u.uWarm, L.key.warm); gl.uniform1f(F.u.uNight, L.night); gl.uniform1f(F.u.uSat, L.key.sat); gl.uniform1f(F.u.uCon, L.key.con);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
}

// ---------- the frame ----------
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (gl && R3.ready && !GQ.lost && !gl.isContextLost()) {
    computeView(); computeLighting(); floodsFrame();
    renderShadows(); renderLightMap();
    POST.on = postWanted(); if (POST.on) postEnsure();
    renderMain();
    if (POST.on) postProcess();
  } else { ctx.fillStyle = '#17465f'; ctx.fillRect(0, 0, canvas.width, canvas.height); gfxNote(true); }
  if (GQ.gfxErr && game.state !== 'title' && game.time < 30) gfxNote(false); // (for the first half minute of play)
  drawWorldOverlay(); drawLockDot();
  NUKE.overlay(); // (a nuke's flash over the whole picture)
  drawHUD();
}
// why there is no 3D picture (none: the engine did not start, or the graphics card dropped it) or what fell back
// to a plainer shader, written small over the picture so it can be reported: the first error, the graphics card
function gfxNote(none) {
  const why = none ? (!gl ? '3D graphics could not start' : GQ.lost || gl.isContextLost() ? 'The graphics card dropped the 3D picture (WebGL context lost); trying to get it back' : '3D graphics are still starting') : 'A graphics effect was switched off because this graphics card refused it';
  const lines = [why, ...(GQ.gfxErr || []).slice(0, 2), ...(none && window.__phErr ? [String(window.__phErr).split('\n')[0]] : []), 'Graphics card: ' + (GQ.renderer || 'unknown')];
  const d = view.dpr, s = 13 * d, x = 16 * d; let y = canvas.height - (none ? 260 : 200) * d;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = `600 ${s}px system-ui, sans-serif`; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  const w = Math.min(canvas.width - 2 * x, Math.max(...lines.map(t => ctx.measureText(t.slice(0, 160)).width)) + 20 * d);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.72)'; ctx.fillRect(x, y, w, lines.length * s * 1.5 + 12 * d);
  lines.forEach((t, i) => { ctx.fillStyle = i ? '#ffd9c8' : '#ff8a7a'; ctx.fillText(t.slice(0, 160), x + 10 * d, y + 6 * d + i * s * 1.5); });
  ctx.restore();
}
// the sun's shadow map, covering the ground around and ahead of the camera
function renderShadows() {
  if (!GQ.shadow || LT.shadowOn <= 0.01) return;
  const C = cam3, L = LT.sunDir, top = C.mode === 'top' && game.state !== 'title';
  const S = top ? clamp(C.reach * 0.75, 450, 1500) : 950;
  let cx = top ? cam.x : C.eye[0] + C.fwd[0] / Math.max(0.2, Math.hypot(C.fwd[0], C.fwd[2])) * 800, cz = top ? cam.y : C.eye[2] + C.fwd[2] / Math.max(0.2, Math.hypot(C.fwd[0], C.fwd[2])) * 800;
  const D = 2600;
  let cy = 0;
  M4.lookAt(R3.shView, cx + L[0] * D, L[1] * D, cz + L[2] * D, cx, 0, cz, 0, 0, -1);
  // keep the map steady as the camera moves: snap its centre to whole shadow texels
  const V = R3.shView, tex = 2 * S / GQ.shadow;
  const ax = V[0] * cx + V[8] * cz, ay = V[1] * cx + V[9] * cz;
  const dx = Math.round(ax / tex) * tex - ax, dy = Math.round(ay / tex) * tex - ay;
  cx += V[0] * dx + V[1] * dy; cy += V[4] * dx + V[5] * dy; cz += V[8] * dx + V[9] * dy;
  M4.lookAt(R3.shView, cx + L[0] * D, cy + L[1] * D, cz + L[2] * D, cx, cy, cz, 0, 0, -1);
  M4.ortho(R3.shProj, -S, S, -S, S, D - 900, D + 900);
  M4.mul(R3.shVP, R3.shProj, R3.shView);
  planes(R3.shVP, SFR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R3.shFB); gl.viewport(0, 0, GQ.shadow, GQ.shadow);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4);
  const P = R3.prog.depth; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, R3.shVP); gl.uniformMatrix4fv(P.u.uModel, false, IDENT);
  gl.uniform4fv(P.u.uNk, RUIN.u); gl.uniform1f(P.u.uNkMode, 1);
  for (const ch of W3.chunks) {
    if (!boxIn(SFR, ch.x0, -50, ch.z0, ch.x1, ch.y1, ch.z1)) continue;
    gl.bindVertexArray(ch.mesh.vao); gl.drawElements(gl.TRIANGLES, ch.mesh.count, gl.UNSIGNED_INT, 0);
    if (ch.sx) { gl.bindVertexArray(ch.sx.vao); gl.drawElements(gl.TRIANGLES, ch.sx.count, gl.UNSIGNED_INT, 0); }
  }
  gl.uniform1f(P.u.uNkMode, 0);
  RUIN.shadow(P); // (a nuke's crater and rubble, 08zo_ruin.js)
  for (const c of carsAll()) {
    if (Math.abs(c.x - cx) > S + 400 || Math.abs(c.y - cz) > S + 400) continue;
    carMatrix(c); gl.uniformMatrix4fv(P.u.uModel, false, R3.m);
    if (c.type === 'tank') tankUniforms(P.u, c); // (its turret and gun cast their shadows where they point)
    const m = MESH.cars[c.type]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    if (c.type === 'tank') tankUniforms(P.u, null);
  }
  FILL.drawTrains(P.u, true); // (the trains, 08z_fill.js)
  STORY.shadow(P); // (Story's truck load, 09f_mission1.js)
  gl.uniform1f(P.u.uNkMode, 4); OWN.shadow(P); gl.uniform1f(P.u.uNkMode, 0); // (the car stores and the apartment tower)
  if (heli.on) { heliMatrix(); gl.uniformMatrix4fv(P.u.uModel, false, R3.m); gl.bindVertexArray(MESH.heli.vao); gl.drawElements(gl.TRIANGLES, MESH.heli.count, gl.UNSIGNED_INT, 0); }
  if (SYNC.helis.size) SYNC.drawHelis(P.u, true); // (online: the other players' police helicopters)
  const PI = R3.prog.depthI; gl.useProgram(PI.p); gl.uniformMatrix4fv(PI.u.uVP, false, R3.shVP);
  gl.uniform4fv(PI.u.uNk, RUIN.u);
  gl.uniform1f(PI.u.uNkMode, 3); drawProps(SFR, cx, cz, S * 1.45, 0, PI.u);
  gl.uniform1f(PI.u.uNkMode, 2); drawBuildings(SFR, cx, cz, S * 1.45, true);
  gl.uniform1f(PI.u.uNkMode, 0);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// after dark: lamp pools, headlight beams, sirens and fires painted into a texture laid over the ground
// ---------- floodlights at night ----------
// The landmarks are lit like the real ones: the Arch from floodlights in the ground at its feet, the Old
// Courthouse's dome from its corners, the skyscrapers' crowns, the other landmarks from the ground at their fronts,
// and Busch Stadium's masts. Each is { x, y, z, r (reach), c (colour), cone (0 a point light, else the cosine at
// the beam's edge), d (the way it points), core (the cosine of its bright core) }. Every frame the 16 that matter
// most near the camera are handed to the shader (floodsFrame), fading out toward the edge of their range.
const FLOODS = [], BEACONS = [];
function buildFloods() {
  FLOODS.length = 0;
  const W = world, up = (x, y, z, r, c, ax, az, k) => { const l = Math.hypot(ax, 1.6, az); FLOODS.push({ x, y, z, r, c, cone: 0.72, d: [ax / l, 1.6 / l, az / l], core: 0.92 }); };
  if (W.arch) {
    const A = W.arch, ca = Math.cos(A.a), sa = Math.sin(A.a);
    for (const sd of [-1, 1]) {
      const lx = A.x + ca * sd * A.span / 2, ly = A.y + sa * sd * A.span / 2;
      for (const [ox, oy] of [[70, 0], [-70, 0], [0, sd * 70]]) up(lx + ox, 4, ly + oy, 620, [0.5, 0.53, 0.6], -ox / 70 * 0.25, -oy / 70 * 0.25);
    }
  }
  for (const b of W.buildings) {
    if (!b.lm || !STL[b.lm] || b.noFlood) continue; // (a gas station lights itself: its canopy, 08x_gas.js)
    const top = b.top3 || b.H, fx = -b.sa, fy = b.ca, warm = [0.62, 0.5, 0.36];
    // (its lobby's light on the sidewalk in front)
    if (!b.lobby) { b.lobby = true; W.spills.push({ x: b.x + fx * (b.hd + 40), y: b.y + fy * (b.hd + 40), r: Math.min(160, b.hw * 0.9 + 50), c: [1.0, 0.88, 0.68], a: 0.55 }); }
    if (b.lm === 'oldcourthouse') { for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = b.x + b.ca * i * (b.hw + 30) + fx * j * (b.hd + 30), y = b.y + b.sa * i * (b.hw + 30) + fy * j * (b.hd + 30); up(x, 3, y, 420, warm, -(b.ca * i + fx * j) * 0.5, -(b.sa * i + fy * j) * 0.5); } continue; }
    if (top > 420) {
      // a tower's crown, lit from round its roof
      const r = Math.max(b.hw, b.hd) * 2.4 + 60;
      for (const sd of [-1, 1]) FLOODS.push({ x: b.x + fx * sd * (b.hd + 50), y: top * 0.86, z: b.y + fy * sd * (b.hd + 50), r, c: [1.0, 0.92, 0.8], cone: 0, d: [0, 1, 0], core: 1 });
    } else {
      // the rest from the ground at their front corners, aimed up their faces
      for (const sd of [-1, 1]) { const x = b.x + fx * (b.hd + 26) + b.ca * sd * b.hw * 0.7, y = b.y + fy * (b.hd + 26) + b.sa * sd * b.hw * 0.7; up(x, 3, y, Math.max(260, top * 1.6), warm, -fx * 0.45, -fy * 0.45); }
    }
  }
  // the tall ones' red aviation lights (blinking together at night, drawn in the glow pass), the Arch's on its top
  BEACONS.length = 0;
  if (W.arch) BEACONS.push({ x: W.arch.x, y: W.arch.y, top: W.arch.h + 8 });
  for (const b of W.buildings) {
    const D = b.proto && BLD[b.proto], top = b.top3 || (D ? (D.top || D.h) * b.H / D.h : b.H + (b.spire || 0));
    if (top > 380) BEACONS.push({ x: b.x, y: b.y, top: top + 4 });
  }
  // Busch Stadium's light masts, high over its corners, shining down onto the field
  const st = W.buildings.find(b => b.kind === 'stadium');
  if (st) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = st.x + st.ca * i * st.hw * 0.95 - st.sa * j * st.hd * 0.95, y = st.y + st.sa * i * st.hw * 0.95 + st.ca * j * st.hd * 0.95; FLOODS.push({ x, y: 190, z: y, r: 760, c: [1.25, 1.25, 1.3], cone: 0, d: [0, -1, 0], core: 1 }); FLOODS[FLOODS.length - 1].z = y; FLOODS[FLOODS.length - 1].x = x; }
  for (const f of FLOODS) if (f.z === undefined) f.z = f.y;
}
const _PL = new Float32Array(64), _PC = new Float32Array(64), _PD = new Float32Array(64);
let _PN = 0;
function floodsFrame() {
  _PN = 0;
  const k = LT.night;
  if (GQ.soft) return;
  // an explosion's flash lights everything round it for a moment, day or night (FX_LIGHTS, 06c_fx.js)
  for (const L of FX_LIGHTS) {
    if (_PN >= 6) break;
    const f = (L.steady ? 1 : Math.pow(1 - L.t / L.life, 2)) * (1 + k), o = _PN * 4; // (steady: a light renewed every frame)
    _PL[o] = L.x; _PL[o + 1] = L.y; _PL[o + 2] = L.z; _PL[o + 3] = L.r;
    _PC[o] = L.c[0] * f; _PC[o + 1] = L.c[1] * f; _PC[o + 2] = L.c[2] * f; _PC[o + 3] = 0;
    _PD[o] = 0; _PD[o + 1] = 1; _PD[o + 2] = 0; _PD[o + 3] = 1;
    _PN++;
  }
  // the rooms' own lights near the camera (the car stores, the apartment), day and night
  OWN.lightsFrame((L, kk) => {
    if (_PN >= 12) return;
    const o = _PN * 4; _PL[o] = L.x; _PL[o + 1] = L.y; _PL[o + 2] = L.z; _PL[o + 3] = L.r;
    _PC[o] = L.c[0] * kk; _PC[o + 1] = L.c[1] * kk; _PC[o + 2] = L.c[2] * kk; _PC[o + 3] = 0;
    _PD[o] = 0; _PD[o + 1] = 1; _PD[o + 2] = 0; _PD[o + 3] = 1; _PN++;
  }, 8);
  if (k < 0.05 || !FLOODS.length) return;
  const E = cam3.eye, near = FLOODS.map(f => [Math.hypot(f.x - E[0], f.z - E[2]) - f.r * 0.5, f]).filter(a => a[0] < 4200).sort((a, b) => a[0] - b[0]).slice(0, 16 - _PN);
  for (const [dd, f] of near) {
    const fade = k * clamp((4200 - dd) / 1200, 0, 1), o = _PN * 4;
    _PL[o] = f.x; _PL[o + 1] = f.y; _PL[o + 2] = f.z; _PL[o + 3] = f.r;
    _PC[o] = f.c[0] * fade; _PC[o + 1] = f.c[1] * fade; _PC[o + 2] = f.c[2] * fade; _PC[o + 3] = f.cone;
    _PD[o] = f.d[0]; _PD[o + 1] = f.d[1]; _PD[o + 2] = f.d[2]; _PD[o + 3] = f.core;
    _PN++;
  }
}
// the explosions' fire and smoke (FXP, 06c_fx.js): sorted far to near and drawn with premultiplied alpha
const _fxOrder = [];
function drawFx() {
  if (!FXP.length) return;
  const E = cam3.eye, L = LT, S = R3.sfx, far = cam3.fogE + 400;
  _fxOrder.length = 0;
  for (const p of FXP) { if (p.delay > 0) continue; const dx = p.x - E[0], dz = p.y - E[2], dy = p.z - E[1], d2 = dx * dx + dy * dy + dz * dz; if (d2 > far * far || !onScreen(p.x, p.y, p.size * 2 + 40)) continue; p.d2 = d2; _fxOrder.push(p); }
  _fxOrder.sort((a, b) => b.d2 - a.d2);
  for (const p of _fxOrder) {
    const age = 1 - p.life / p.max, fadeIn = clamp((p.max - p.life) / 0.08, 0, 1);
    const alpha = fadeIn * (p.kind === 1 ? (1 - age) * (p.wisp ? 0.35 : 0.7) : p.kind === 3 ? 1 : (p.kind === 2 ? Math.pow(1 - age, 1.6) * 0.55 : Math.min(1, (1 - age) * 1.5) * 0.9)) /* (smoke thins from the start, so the street clears quickly) */ * (p.kind !== 3 && p.heat < 0.2 ? 1 - LT.night * 0.3 : 1);
    S.add(0, p.x, p.z, p.y, 0, 0, 0, p.rot, p.size, p.size, p.heat, alpha, age * p.max, 0, UV.blob);
    S.d[(S.n - 1) * 20 + 10] = p.seed; S.d[(S.n - 1) * 20 + 11] = p.kind;
  }
  if (!S.n) return;
  const P = R3.prog.fx, u = P.u; gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP, false, cam3.vp); gl.uniform3fv(u.uRight, cam3.right); gl.uniform3fv(u.uUp, cam3.up);
  const fw = cam3.fwd, fl = Math.hypot(fw[0], fw[1], fw[2]) || 1; gl.uniform3f(u.uFwd, fw[0] / fl, fw[1] / fl, fw[2] / fl);
  gl.uniform3f(u.uEye, E[0], E[1], E[2]); gl.uniform3fv(u.uFogCol, L.fog); gl.uniform2f(u.uFog, cam3.fogS, cam3.fogE);
  gl.uniform3fv(u.uSunDir, L.sunDir); gl.uniform3fv(u.uSunCol, L.sunCol); gl.uniform3fv(u.uAmbSky, L.ambSky); gl.uniform3fv(u.uAmbGnd, L.ambGnd);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  S.draw();
}
// every working street lamp as a point of light, for the Stupid far render distance at night (VS_FARL in 08_gl.js):
// built once into its own buffer, drawn with one call
const FARL = { vao: null, n: 0 };
function buildFarLights() {
  const L = world.lamps.filter(l => { lampLook(l); return !l.off; }), d = new Float32Array(L.length * 8);
  L.forEach((l, i) => { d.set([l.x, 60, l.y, 1, l.c[0], l.c[1], l.c[2], l.fl ? 1 : 0], i * 8); });
  FARL.n = L.length;
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
  FARL.vao = gl.createVertexArray(); gl.bindVertexArray(FARL.vao);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  gl.bindVertexArray(null);
}
function drawFarLights() {
  if (!FARL.vao || !FARL.n || SETTINGS.rd !== RD_MUL.length - 1 || LT.night < 0.05) return;
  const P = R3.prog.farl, u = P.u, C = cam3;
  gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform3f(u.uEye, C.eye[0], C.eye[1], C.eye[2]);
  gl.uniform1f(u.uPx, view.h / (2 * Math.tan(C.fov / 2))); gl.uniform1f(u.uTime, game.time); gl.uniform2f(u.uFog, C.fogS, C.fogE);
  gl.uniform1f(u.uNight, Math.min(1, LT.night * 1.2));
  gl.uniform4fv(u.uNk, RUIN.u); // (dark where a nuke has cut the power, 08zo_ruin.js)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
  gl.bindVertexArray(FARL.vao); gl.drawArrays(gl.POINTS, 0, FARL.n);
  gl.depthMask(true); gl.disable(gl.BLEND);
}
// a failing lamp: mostly on, now and then stuttering off for a moment
function lampFlick(l) { const t = game.time * 3.1 + l.x * 0.01; return Math.sin(t) * Math.sin(t * 2.7 + l.y) > 0.55 ? (Math.sin(game.time * 41) > 0 ? 0.1 : 0.45) : 1; }
function renderLightMap() {
  if (LT.lmOn <= 0.01) return;
  const C = cam3, top = C.mode === 'top' && game.state !== 'title', S = top ? clamp(C.reach * 1.1, 1100, 2600) : 2200;
  const fl = Math.max(0.2, Math.hypot(C.fwd[0], C.fwd[2]));
  const cx = top ? cam.x : C.eye[0] + C.fwd[0] / fl * (S * 0.42), cz = top ? cam.y : C.eye[2] + C.fwd[2] / fl * (S * 0.42);
  const x0 = cx - S / 2, z0 = cz - S / 2, m = R3.lmVP;
  R3.lmRect = [x0, z0, S, S];
  m.fill(0); m[0] = 2 / S; m[12] = -2 * x0 / S - 1; m[9] = 2 / S; m[13] = -2 * z0 / S - 1; m[15] = 1;
  const Lst = R3.sl, k = LT.lmOn, lampA = clamp((LT.lmOn - 0.2) / 0.5, 0, 1);
  const inR = (x, y, r) => x + r > x0 && x - r < x0 + S && y + r > z0 && y - r < z0 + S;
  if (lampA > 0) {
    const W = world, GN = W.GN, GC = W.GC;
    const ga = clamp(Math.floor(x0 / GC), 0, GN - 1), gb = clamp(Math.floor((x0 + S) / GC), 0, GN - 1), gc = clamp(Math.floor(z0 / GC), 0, GN - 1), gd = clamp(Math.floor((z0 + S) / GC), 0, GN - 1);
    for (let gy = gc; gy <= gd; gy++) for (let gx = ga; gx <= gb; gx++) for (const l of W.lampCells[gy * GN + gx]) {
      if (l.off) continue;
      const c = l.c, f = l.fl ? lampFlick(l) : 1;
      Lst.add(1, l.x, 0, l.y, 0, 0, 0, 0, 128, 128, c[0], c[1], c[2], 0.85 * lampA * f, UV.blob);
    }
  }
  // the city's buildings' own light on the ground: shopfronts, car parks, yard lights, porch lights
  if (lampA > 0) for (const s of world.spills) if (inR(s.x, s.y, s.r)) Lst.add(1, s.x, 0, s.y, 0, 0, 0, 0, s.r, s.r, s.c[0], s.c[1], s.c[2], s.a * lampA, UV.blob);
  for (const c of carsAll()) {
    if (c.dead || !inR(c.x, c.y, 300)) continue;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), off = c.len * 0.42 + 125;
    Lst.add(1, c.x + ca * off, 0, c.y + sa * off, 0, 0, 0, c.a, 125, 64, 1, 0.94, 0.82, 0.58, UV.cone);
    Lst.add(1, c.x, 0, c.y, 0, 0, 0, 0, c.len, c.len, 1, 0.95, 0.9, 0.22, UV.blob);
    if (c.siren) { const ph = Math.floor(game.time * 8 + c.id) % 2; Lst.add(1, c.x, 0, c.y, 0, 0, 0, 0, 85, 85, ph ? 1 : 0.15, ph ? 0.12 : 0.3, ph ? 0.1 : 1, 0.6, UV.blob); }
  }
  for (const p of parts) if ((p.type === 'fire' || p.type === 'flash') && inR(p.x, p.y, 100)) { const r = p.type === 'flash' ? p.size * 2.2 : p.size * 4; Lst.add(1, p.x, 0, p.y, 0, 0, 0, 0, r, r, 1, 0.6, 0.25, 0.6 * p.life / p.max, UV.blob); }
  for (const mk of game.markers) if (inR(mk.x, mk.y, 90)) { const c = colOf(JOBS[mk.type].col); Lst.add(1, mk.x, 0, mk.y, 0, 0, 0, 0, 85, 85, c[0], c[1], c[2], 0.55, UV.blob); }
  if (game.job) { const c = colOf(JOBS[game.job.type].col); Lst.add(1, game.job.tx, 0, game.job.ty, 0, 0, 0, 0, 95, 95, c[0], c[1], c[2], 0.6, UV.blob); }
  const sp = world.places.shop; if (inR(sp.x, sp.y, 90)) Lst.add(1, sp.x, 0, sp.y, 0, 0, 0, 0, 95, 95, 1, 0.5, 0.15, 0.6, UV.blob);
  if (heli.on) Lst.add(1, heli.sx, 0, heli.sy, 0, 0, 0, 0, 140, 140, 1, 1, 1, 1, UV.blob);
  if (!player.car && !player.plane && game.state !== 'title') Lst.add(1, player.x, 0, player.y, 0, 0, 0, 0, 60, 60, 1, 1, 1, 0.4, UV.blob);
  for (const s of W3.sigHeads) {
    if (!inR(s.x, s.y, 30)) continue;
    const st = lightState(s.n, s.grp);
    Lst.add(1, s.x, 0, s.y, 0, 0, 0, 0, 30, 30, st === 0 ? 0.25 : 1, st === 0 ? 1 : st === 1 ? 0.8 : 0.2, st === 0 ? 0.5 : 0.15, 0.4, UV.blob);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, R3.lmFB); gl.viewport(0, 0, GQ.lm, GQ.lm);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const P = R3.prog.spr; gl.useProgram(P.p);
  gl.uniformMatrix4fv(P.u.uVP, false, m); gl.uniform3f(P.u.uEye, cx, 0, cz); gl.uniform2f(P.u.uFog, 1e6, 2e6); gl.uniform1f(P.u.uAdd, 1);
  gl.uniform3f(P.u.uRight, 1, 0, 0); gl.uniform3f(P.u.uUp, 0, 0, 1); gl.uniform3fv(P.u.uFogCol, LT.fog);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R3.atlas);
  Lst.draw();
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function renderMain() {
  const C = cam3, L = LT;
  gl.bindFramebuffer(gl.FRAMEBUFFER, POST.on ? (POST.msFB || POST.sceneFB) : null);
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  gl.clearColor(L.fog[0], L.fog[1], L.fog[2], 1);
  gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R3.shTex);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, L.lmOn > 0.01 ? R3.lmTex : R3.black);
  gl.activeTexture(gl.TEXTURE0);
  // sky
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  const S = R3.prog.sky, u = S.u; gl.useProgram(S.p);
  gl.uniform3fv(u.uRight, C.right); gl.uniform3fv(u.uUp, C.up); gl.uniform3fv(u.uFwd, C.fwd);
  gl.uniform3fv(u.uZen, L.zen); gl.uniform3fv(u.uHor, L.fog); gl.uniform3fv(u.uSunDir, L.sunDir); gl.uniform3fv(u.uTint, L.tint);
  gl.uniform3fv(u.uSunGlow, L.glow);
  gl.uniform2f(u.uTan, C.tanX, C.tanY); gl.uniform1f(u.uStars, L.stars);
  gl.uniform3fv(u.uFogSun, L.fogSun); gl.uniform3fv(u.uSunSky, L.skySun); gl.uniform1f(u.uTime, game.time); gl.uniform1f(u.uClouds, GQ.soft || GQ.level < 1 ? 0 : 1);
  // the time of day's sky and cloud colours, the moon, and the city's glow (toward downtown from wherever you are)
  const K = L.key, dt0 = [GEO.plan.downtown[0] * WORLD, GEO.plan.downtown[1] * WORLD], cdx = dt0[0] - C.eye[0], cdz = dt0[1] - C.eye[2], cdl = Math.hypot(cdx, cdz) || 1;
  gl.uniform3fv(u.uMid, K.mid); gl.uniform3fv(u.uMidSun, K.midSun); gl.uniform3fv(u.uCShade, K.cShade); gl.uniform3fv(u.uCShadeSun, K.cShadeSun);
  gl.uniform3fv(u.uCLit, K.cLit); gl.uniform3fv(u.uCCore, K.cCore); gl.uniform1f(u.uCloudAmt, K.cloud); gl.uniform1f(u.uSunDisc, L.sunDisc);
  gl.uniform3fv(u.uMoonDir, L.moonDir); gl.uniform1f(u.uMoonVis, L.moonVis);
  gl.uniform3fv(u.uCity, K.city); gl.uniform3f(u.uCityDir, cdx / cdl, 0, cdz / cdl);
  gl.bindVertexArray(MESH.sky.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  groundVisit(true);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  const M = R3.prog.mesh; setCommon(M);
  gl.bindTexture(gl.TEXTURE_2D, R3.signs);
  gl.uniform1f(M.u.uSurf, 1); // (the city's buildings get their materials; cars and the rest do not)
  gl.uniform1f(M.u.uNkMode, 1); // (a nuke's damage to the city: its buildings are part kind 12, GLSL_NK in 08_gl.js)
  for (const ch of W3.chunks) {
    if (!boxIn(FR, ch.x0, -50, ch.z0, ch.x1, ch.y1, ch.z1) || boxDist(ch.x0, 0, ch.z0, ch.x1, ch.y1, ch.z1) > C.fogE) continue;
    gl.bindVertexArray(ch.mesh.vao); gl.drawElements(gl.TRIANGLES, ch.mesh.count, gl.UNSIGNED_INT, 0);
  }
  gl.uniform1f(M.u.uSurf, 0);
  RUIN.draw(M); // (a nuke's crater and rubble, 08zo_ruin.js)
  gl.uniform1f(M.u.uNkMode, 4);
  OWN.draw(M); // (the car stores and the apartment tower, inside and out: 08dc_own.js)
  gl.uniform1f(M.u.uNkMode, 0);
  drawCars(M); STORY.draw(M); FILL.draw(M); drawPlanes(M); drawFighters(M); drawChute(M); drawRings(M); drawCrates(M); drawHeli(M);
  // (trees and lamps stop at 4500 when the fighter's view reaches much further: there would be far too many)
  setCommon(R3.prog.meshI); gl.uniform1f(R3.prog.meshI.u.uNkMode, 3);
  drawProps(FR, C.eye[0], C.eye[2], fjIn() ? Math.min(C.fogE, 4500) : C.fogE, C.mode !== 'top' && game.state !== 'title' ? 26 : 0, R3.prog.meshI.u);
  // the city's buildings: detailed out to the Building detail distance (Auto follows the graphics level, and
  // without a graphics card it stays at Low)
  BLDR.lodD = BLD_LOD[SETTINGS.bld >= 0 ? SETTINGS.bld : GQ.soft ? 0 : Math.min(2, GQ.level)];
  gl.uniform1f(R3.prog.meshI.u.uSurf, 1); gl.uniform1f(R3.prog.meshI.u.uNkMode, 2);
  drawBuildings(FR, C.eye[0], C.eye[2], C.fogE + 300, false);
  gl.uniform1f(R3.prog.meshI.u.uNkMode, 0);
  drawPeds();
  collectSprites();
  drawFarLights();
  drawAfterburners(); // (08u_fighter_render.js)
  drawWater(); // (the rivers' surface over their beds, 02c_river.js)
  gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.enable(gl.BLEND);
  OWN.drawGlass(); // (see-through glass, 08dc_own.js)
  NUKE.draw(); // (the nuke's fireball, mushroom cloud and shockwave, 08zn_nuke.js)
  drawFx();
  const P = R3.prog.spr; gl.useProgram(P.p);
  gl.uniformMatrix4fv(P.u.uVP, false, C.vp); gl.uniform3fv(P.u.uRight, C.right); gl.uniform3fv(P.u.uUp, C.up);
  gl.uniform3f(P.u.uEye, C.eye[0], C.eye[1], C.eye[2]); gl.uniform3fv(P.u.uFogCol, L.fog); gl.uniform2f(P.u.uFog, C.fogS, C.fogE);
  gl.bindTexture(gl.TEXTURE_2D, R3.atlas);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(P.u.uAdd, 0); R3.sg.draw();
  gl.disable(gl.POLYGON_OFFSET_FILL);
  R3.sa.draw();
  drawBeams();
  gl.useProgram(P.p); gl.bindTexture(gl.TEXTURE_2D, R3.atlas);
  gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(P.u.uAdd, 1); R3.sd.draw();
  gl.disable(gl.BLEND); gl.depthMask(true);
  drawCockpit(); // (in the fighter's cockpit view: the cockpit, drawn over everything else, 08u_fighter_render.js)
  gl.bindVertexArray(null);
}
// ground and rooftops, choosing the sharpest texture that is ready for each patch; draw=false only asks for tiles.
// water: the second pass, the rivers' and lakes' surface at RIVER.WL over their banks and beds (02c_river.js): only
// the stone basins and pools whose water stays at the ground's level (RIVER.build's keep): x0, z0, x1, z1 each
let _gPools = null;
const groundPools = () => _gPools || (_gPools = new Float32Array([FP.BASIN, ...FP.POOLS, [0, 0, 0, 0], [0, 0, 0, 0]].slice(0, 3).flat()));
// the patches that hold water, with the water shader, see-through where it is shallow (drawn after everything solid)
function groundVisit(draw, water) {
  if (!water) GT.stamp++;
  const C = cam3, fogE = C.fogE, near = GT.near, P = water ? R3.prog.water : R3.prog.ground;
  let curTex = null, curRect = null;
  if (draw) {
    setCommon(P); gl.disable(gl.CULL_FACE);
    if (water) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); gl.uniform1f(P.u.uWL, RIVER.WL); }
    // the ground goes a hair back in depth, so a road surface in 3D just above it (the foot of a ramp, the median
    // floor at the edge of a cut) always wins instead of flickering against the road painted on the ground
    else { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 8); }
    gl.uniform3f(P.u.uSeaCol, 0.09, 0.275, 0.373); gl.uniform3fv(P.u.uSkyRefl, LT.refl); gl.uniform1f(P.u.uSea, 0);
    if (P.u.uPools) gl.uniform4fv(P.u.uPools, groundPools()); // (Forest Park's basin and pools, full to the brim)
    gl.bindVertexArray(W3.terr.vao); gl.activeTexture(gl.TEXTURE0);
  }
  const drawR = (r, k, t) => {
    if (!draw) return;
    const tex = t ? t.tex : GT.L2, rect = t ? t.rect : GT.L2rect;
    if (tex !== curTex) { gl.bindTexture(gl.TEXTURE_2D, tex); curTex = tex; }
    if (rect !== curRect) { gl.uniform4f(P.u.uRect, rect[0], rect[1], rect[2], rect[3]); curRect = rect; }
    gl.drawElements(gl.TRIANGLES, r[k * 2 + 1], gl.UNSIGNED_INT, r[k * 2] * 4);
  };
  for (let cj = 0; cj < NCH; cj++) for (let ci = 0; ci < NCH; ci++) {
    const k1 = cj * NCH + ci, x0 = ci * CH, z0 = cj * CH, x1 = x0 + CH, z1 = z0 + CH, yt = W3.y1[k1] + 2, yb = W3.lo1 ? W3.lo1[k1] : 0;
    if (water && !W3.wet1[k1]) continue;
    const d1 = boxDist(x0, yb, z0, x1, yt, z1);
    if (d1 > fogE + 400) continue;
    const vis = boxIn(FR, x0, yb, z0, x1, yt, z1) && d1 <= fogE;
    if (!vis) { if (!water) wantTile(1, ci, cj, d1 + 3000, true); continue; }
    if (d1 < near) {
      const t1 = wantTile(1, ci, cj, d1 + 900);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const gx = ci * 4 + c, gy = cj * 4 + r, k0 = gy * N0 + gx, X0 = gx * C0, Z0 = gy * C0, Y = W3.y0[k0] + 2, Yb = W3.lo0 ? W3.lo0[k0] : 0;
        if (water && !W3.wet0[k0]) continue;
        const d0 = boxDist(X0, Yb, Z0, X0 + C0, Y, Z0 + C0);
        const in0 = boxIn(FR, X0, Yb, Z0, X0 + C0, Y, Z0 + C0);
        if (d0 < near) { const t0 = wantTile(0, gx, gy, in0 ? d0 : d0 + 500, !in0); if (in0) drawR(W3.r0, k0, t0 || t1); }
        else if (in0) drawR(W3.r0, k0, t1);
      }
    } else drawR(W3.r1, k1, wantTile(1, ci, cj, d1 + 400));
  }
  if (draw) {
    // (the sea round the map: water only, deep)
    if (water) { gl.uniform1f(P.u.uSea, 1); gl.bindTexture(gl.TEXTURE_2D, GT.L2); gl.bindVertexArray(W3.sea.vao); gl.drawElements(gl.TRIANGLES, W3.sea.count, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); return; }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    pumpBakes(game.state === 'play' ? GT.budget : GT.budget * 1.6);
  }
}
// the water's surface over the rivers, lakes and the sea (after everything solid, so what is under it shows through)
function drawWater() { if (W3.wet1 && R3.prog.water) groundVisit(true, true); }
function renderGroundRequests() { computeView(); groundVisit(false); }

// trees and lamps: picks the ones inside a view (planes F, within maxD of cx, cz), then draws each kind at once.
// minD leaves out the ones right beside the camera, which would only block the view.
// u: the program's uniforms, to say which kind each is for a nuke's damage (uNkProp: 0 a tree, 1 a lamp, 2 a rock, 3 a bush)
const NK_PROP = { treeA: 0, treeB: 0, palm: 0, oak: 0, pine: 0, lamp: 1, rock: 2, bush: 3 };
function drawProps(F, cx, cz, maxD, minD, u) {
  const mn = (minD || 0) * (minD || 0);
  const vis = PROPS.vis;
  const c0x = clamp(Math.floor((cx - maxD) / CH), 0, NCH - 1), c1x = clamp(Math.floor((cx + maxD) / CH), 0, NCH - 1), c0z = clamp(Math.floor((cz - maxD) / CH), 0, NCH - 1), c1z = clamp(Math.floor((cz + maxD) / CH), 0, NCH - 1);
  for (const k of PROPS.kinds) {
    // the big trees are skipped further out round the chase camera, so their crowns do not fill the view
    const A = PROPS.all[k], d = A.data, RG = PROPS.ranges[k], mk = mn > 0 && (k === 'oak' || k === 'pine') ? (Math.sqrt(mn) + 45) ** 2 : mn;
    let n = 0;
    for (let gz = c0z; gz <= c1z; gz++) for (let gx = c0x; gx <= c1x; gx++) {
      const ck = gz * NCH + gx, cnt = RG[ck * 2 + 1];
      if (!cnt || !boxIn(F, gx * CH - 140, 0, gz * CH - 140, (gx + 1) * CH + 140, 220, (gz + 1) * CH + 140)) continue;
    for (let i = RG[ck * 2], iEnd = i + cnt; i < iEnd; i++) {
      const o = i * 12, x = d[o], z = d[o + 2], r = d[o + 11], dx = x - cx, dz = z - cz, lim = maxD + r;
      if (dx * dx + dz * dz > lim * lim || dx * dx + dz * dz < mk) continue;
      let out = false;
      for (let q = 0; q < 24; q += 4) if (F[q] * x + F[q + 1] * 50 + F[q + 2] * z + F[q + 3] < -r) { out = true; break; }
      if (out) continue;
      const w = n * 11;
      for (let j = 0; j < 11; j++) vis[w + j] = d[o + j];
      n++;
    }
    }
    if (!n) continue;
    if (u && u.uNkProp) gl.uniform1f(u.uNkProp, NK_PROP[k]);
    gl.bindBuffer(gl.ARRAY_BUFFER, A.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vis, 0, n * 11);
    gl.bindVertexArray(A.mesh.vao); gl.drawElementsInstanced(gl.TRIANGLES, A.mesh.count, gl.UNSIGNED_INT, 0, n);
  }
}

// ---------- vehicles ----------
// how far a car is lifted by a stunt ramp it is driving over, and the ramp's slope under it
function rampLift(c) {
  if (c.z > 1) return null;
  for (const r of world.ramps) {
    const dx = c.x - r.x, dy = c.y - r.y;
    if (dx * dx + dy * dy > 3600 || r.gone) continue;
    const ca = Math.cos(r.a), sa = Math.sin(r.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    if (Math.abs(lx) > 34 || Math.abs(ly) > 24 + c.wid * 0.3) continue;
    const along = Math.cos(c.a - r.a);
    return [clamp((lx + 32) / 64, 0, 1) * 15, Math.atan2(15, 64) * along];
  }
  return null;
}
function carMatrix(c) {
  const dt = Math.max(0, Math.min(0.1, game.time - (c._rt || 0))); c._rt = game.time;
  let pitch = 0, roll = 0, lift = 0;
  if (!c.dead) {
    const acc = dt > 0 ? (c.u - (c._pu || 0)) / dt : 0; c._pu = c.u;
    let tp = clamp(acc * 0.00011, -0.05, 0.05), tr = clamp(-c.w * c.u * 0.00012, -0.07, 0.07);
    if (c.z > 0.5) { tp = clamp(c.vz * 0.0007, -0.3, 0.3); tr = 0; }
    const rl = rampLift(c);
    if (rl) { lift = rl[0]; tp = rl[1]; }
    else if (c.z <= groundAt(c.x, c.y, c.z) + 3) {
      // on a sloping road the car tilts with it, from the road height under its front and back wheels
      const L = c.len * 0.4, ca = Math.cos(c.a), sa = Math.sin(c.a), zq = c.z + 10;
      const zf = groundAt(c.x + ca * L, c.y + sa * L, zq), zb = groundAt(c.x - ca * L, c.y - sa * L, zq);
      tp += Math.atan2(zf - zb, 2 * L);
      lift = Math.max(0, (zf + zb) / 2 - c.z);
    }
    const e = 1 - Math.exp(-dt * 9);
    // (the tank rocks on its suspension like a spring instead, 08v_tank.js)
    if (c.type === 'tank' && !rl) tankBody(c, dt, tp, tr);
    else { c._pp = (c._pp || 0) + (tp - (c._pp || 0)) * (rl ? 1 : e); c._pr = (c._pr || 0) + (tr - (c._pr || 0)) * e; }
    pitch = c._pp; roll = c._pr;
  } else { pitch = c._pp || 0; roll = (c._pr || 0) + 0.04; }
  // the wheels' roll: the distance driven over their radius, capped at a turn rate the eye can still follow
  // (past it, spokes would strobe backwards)
  if (!c.dead && dt > 0) { const wr = ((CAR_DEF[c.type] || EXO[c.type]) && (CAR_DEF[c.type] || EXO[c.type]).wr) || 3; c._spin = ((c._spin || 0) - clamp(c.u / wr, -34, 34) * dt) % TAU; }
  if (c.type === 'tank') c._tk = STL_M1.anim(c, dt, pitch);
  M4.model(R3.m, c.x, c.z + lift, c.y, c.a, pitch, roll);
  // a wreck the tank has driven over is squashed flat (crush 0 to 1)
  if (c.crush) { const k = 1 - 0.62 * c.crush; R3.m[4] *= k; R3.m[5] *= k; R3.m[6] *= k; }
  return R3.m;
}
function drawCars(M) {
  const u = M.u, E = cam3.eye, far = cam3.fogE + 60;
  for (const c of carsAll()) {
    const dx = c.x - E[0], dz = c.y - E[2];
    if (dx * dx + dz * dz > far * far || !onScreen(c.x, c.y, c.len + c.z)) { c._rt = game.time; c._pu = c.u; continue; }
    if (c._col !== c.color) { c._col = c.color; c._rgb = colOf(c.color); const s = hex2rgb(c.color); c._str = c.stripe ? colOf(c.stripe) : s[0] + s[1] + s[2] > 420 ? [0.08, 0.08, 0.08] : [0.96, 0.96, 0.94]; } // (a bus's livery sets its own, c.stripe)
    carMatrix(c);
    gl.uniformMatrix4fv(u.uModel, false, R3.m);
    gl.uniform3fv(u.uPaint, c._rgb); gl.uniform3fv(u.uStripe, c._str);
    const hp = c.health / c.maxHp;
    gl.uniform1f(u.uDmg, !c.dead && hp < 0.6 ? (0.6 - hp) * 0.7 : 0);
    gl.uniform1f(u.uWreck, c.dead ? 1 : 0);
    gl.uniform1f(u.uBrake, c.braking && !c.dead ? 1 : 0);
    gl.uniform1f(u.uSiren, c.siren && !c.dead ? (Math.floor(game.time * 8 + c.id) % 2 ? 1 : 2) : 0);
    gl.uniform1f(u.uSteer, -c.steer); gl.uniform1f(u.uSpin, c._spin || 0);
    if (c.type === 'tank') tankUniforms(u, c); // (its turret, gun and tracks: 08v_tank.js)
    const m = MESH.cars[c.type]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    if (c.type === 'tank') tankUniforms(u, null);
    carPlumes(c, R3.m);
  }
  gl.uniform1f(u.uDmg, 0); gl.uniform1f(u.uWreck, 0); gl.uniform1f(u.uBrake, 0); gl.uniform1f(u.uSiren, 0); gl.uniform1f(u.uSteer, 0); gl.uniform1f(u.uSpin, 0);
}
// the boost flame and the backfires: a plume out of every tailpipe the model has (CAR_PIPES, 08b_models.js), the
// same hot gas the F/A-18's afterburner is drawn with (FS_AB in 08_gl.js, queued in R3.sab and drawn by
// drawAfterburners). Each pipe's open end and the way it points are put through the car's own matrix M (so they
// tilt, bounce and pitch with the body), and the plume starts exactly there. Boost holds a long flickering flame;
// a backfire (c.bfT, c.bfK from carEffects in 06_systems.js) is a short fat pop.
function carPlumes(c, M) {
  if (c.dead || !R3.sab) return;
  const P = CAR_PIPES[c.type];
  if (!P) return;
  const t = game.time, boost = c.boosting ? 1 : 0, pop = c.bfT > 0 ? c.bfK * clamp(c.bfT / 0.05, 0, 1) : 0;
  if (!boost && pop < 0.02) return;
  // (a pipe points straight out of the back, the model's -x, unless it carries its own way (K.pipe: q[4], q[5],
  // q[6]); either is put through M and made a unit vector)
  const E = cam3.eye, tank = c.type === 'tank';
  for (let i = 0; i < P.length; i++) {
    const q = P[i], dx = q.length > 4 ? q[4] : -1, dy = q.length > 4 ? q[5] : 0, dz = q.length > 4 ? q[6] : 0;
    let bx = M[0] * dx + M[4] * dy + M[8] * dz, by = M[1] * dx + M[5] * dy + M[9] * dz, bz = M[2] * dx + M[6] * dy + M[10] * dz;
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const wx = M[0] * q[0] + M[4] * q[1] + M[8] * q[2] + M[12], wy = M[1] * q[0] + M[5] * q[1] + M[9] * q[2] + M[13], wz = M[2] * q[0] + M[6] * q[1] + M[10] * q[2] + M[14];
    const fl = 1 + Math.sin(t * 37 + i * 2.1 + c.id) * 0.07 + Math.sin(t * 61 + i) * 0.06;
    // its size: from the pipe's own bore, a little wider than it as the gas leaves; boost runs long, a pop is short
    const R0 = clamp(q[3] * 1.35, 0.85, tank ? 2.2 : 1.6);
    const R = boost ? R0 * (1 + 0.15 * pop) : R0 * (1.05 + 0.35 * pop), L = (boost ? R0 * 20 + 9 : R0 * 9 * (0.6 + pop)) * fl;
    const k = Math.min(1, boost ? 0.9 * fl + pop * 0.3 : pop * 1.15);
    // looking straight up the pipe the strip is edge on: a bright disc stands in for the flame's heart
    const ex = E[0] - wx, ey = E[1] - wy, ez = E[2] - wz, el = Math.hypot(ex, ey, ez) || 1;
    const endOn = clamp((Math.abs(bx * ex + by * ey + bz * ez) / el - 0.9) / 0.09, 0, 1);
    R3.sab.add(0, wx, wy, wz, bx * L, by * L, bz * L, 0, R, k, 0, 0, 0, 0, UV.flare);
    const S = R3.sab.d, o = (R3.sab.n - 1) * 20; S[o + 10] = (c.id * 0.37 + i * 0.29) % 1; S[o + 11] = endOn * 0.7;
    // (the pipe's mouth glows, and more so end on)
    const g = R * (2.2 + endOn * 2.5);
    R3.sd.add(0, wx + bx * 0.6, wy + by * 0.6, wz + bz * 0.6, 0, 0, 0, 0, g, g, 1, 0.62, 0.3, k * (0.45 + endOn * 0.5), UV.flare);
  }
}
function heliMatrix() {
  const sp = Math.hypot(heli.vx, heli.vy), fa = Math.atan2(heli.vy, heli.vx), along = Math.cos(fa - heli.a) * sp, side = Math.sin(fa - heli.a) * sp;
  M4.model(R3.m, heli.x, heli.alt || 300, heli.y, heli.a, -along * 0.0008, side * 0.0006);
  return R3.m;
}
function drawHeli(M) {
  if (SYNC.helis.size) SYNC.drawHelis(M.u, false); // (online: the other players' police helicopters)
  if (!heli.on) return;
  heliMatrix();
  const u = M.u;
  gl.uniformMatrix4fv(u.uModel, false, R3.m); gl.uniform1f(u.uRotor, heli.rot);
  gl.bindVertexArray(MESH.heli.vao); gl.drawElements(gl.TRIANGLES, MESH.heli.count, gl.UNSIGNED_INT, 0);
  gl.uniform1f(u.uRotor, 0);
}
// the planes at the airport and in the sky
function drawPlanes(M) {
  const u = M.u, E = cam3.eye, far = cam3.fogE + 200;
  for (const p of game.planes || []) {
    const dx = p.x - E[0], dz = p.y - E[2];
    if (p.type === 'fighter' || dx * dx + dz * dz > far * far) continue; // (the fighter is drawn by drawFighters)
    if (p._col !== p.color) { p._col = p.color; p._rgb = colOf(p.color); }
    M4.model(R3.m, p.x, p.z, p.y, p.a, p.pitch, p.roll);
    gl.uniformMatrix4fv(u.uModel, false, R3.m); gl.uniform3fv(u.uPaint, p._rgb);
    gl.uniform1f(u.uWreck, p.dead ? 1 : 0); gl.uniform1f(u.uRotor, p.dead ? 0.4 : p.prop);
    // (an airliner's livery: its colour on the tail and engines, a darker shade of it for the cheatline; its
    // wheels drawn down or folded away)
    const mesh = p.type === 'jet' ? (p.gear > 0.5 ? MESH.jet : MESH.jetUp) : MESH.cessna;
    if (p.type === 'jet') gl.uniform3f(u.uStripe, p._rgb[0] * 0.7, p._rgb[1] * 0.7, p._rgb[2] * 0.7);
    gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
  }
  gl.uniform1f(u.uWreck, 0); gl.uniform1f(u.uRotor, 0);
}
// the sky rings still to fly through, glowing a little so they read against the sunset
function drawRings(M) {
  if (!world.rings) return;
  const u = M.u, E = cam3.eye, far = cam3.fogE + 600;
  gl.disable(gl.CULL_FACE); gl.uniform1f(u.uGlow, 0.55);
  for (const r of world.rings) {
    if (save.rings & (1 << r.id)) continue;
    const dx = r.x - E[0], dz = r.y - E[2], R = RING_R + 8;
    if (dx * dx + dz * dz > far * far || !boxIn(FR, r.x - R, r.z - R, r.y - R, r.x + R, r.z + R, r.y + R)) continue;
    M4.model(R3.m, r.x, r.z, r.y, r.a, 0, 0);
    gl.uniformMatrix4fv(u.uModel, false, R3.m);
    gl.bindVertexArray(MESH.ring.vao); gl.drawElements(gl.TRIANGLES, MESH.ring.count, gl.UNSIGNED_INT, 0);
  }
  gl.uniform1f(u.uGlow, 0); gl.enable(gl.CULL_FACE);
}
function drawCrates(M) {
  const u = M.u, t = game.time;
  gl.bindTexture(gl.TEXTURE_2D, R3.atlas);
  for (const p of game.pickups) {
    if (p.t > 0 || !onScreen(p.x, p.y, 30)) continue;
    M4.model(R3.m, p.x, 15 + Math.sin(t * 3 + p.y) * 3, p.y, t * 1.3 + p.x * 0.01, 0.25, 0.25);
    gl.uniformMatrix4fv(u.uModel, false, R3.m);
    gl.uniform4fv(u.uUVR, R3.pickUV[PICK_ORDER.indexOf(p.type)]);
    gl.uniform1f(u.uGlow, 0.25);
    gl.bindVertexArray(MESH.crate.vao); gl.drawElements(gl.TRIANGLES, MESH.crate.count, gl.UNSIGNED_INT, 0);
  }
  gl.uniform1f(u.uGlow, 0);
}

// (people: pedCols, writePed and drawPeds are in 08y_people.js)

// ---------- sprites: shadows, markings, particles, lights ----------
function collectSprites() {
  const G = R3.sg, A = R3.sa, D = R3.sd, t = game.time, k = LT.night, E = cam3.eye, B = R3.beams;
  B.length = 0;
  const near = (x, y, r) => (x - E[0]) ** 2 + (y - E[2]) ** 2 < r * r;
  // soft shadows under every car and person
  for (const c of carsAll()) {
    if (!near(c.x, c.y, 1500) || !onScreen(c.x, c.y, c.len)) continue;
    const lift = c.z > 1 ? clamp(1 - c.z / 160, 0, 1) : 1;
    G.add(1, c.x, groundAt(c.x, c.y, c.z) + 0.3, c.y, 0, 0, 0, c.a, c.len * 0.64, c.wid * 0.8, 0, 0, 0, 0.55 * lift, UV.blob);
  }
  for (const p of pedsAll()) if (near(p.x, p.y, 700) && onScreen(p.x, p.y, 10)) G.add(1, p.x, 0.3, p.y, 0, 0, 0, 0, 7, 7, 0, 0, 0, 0.4, UV.blob);
  if (NET.on) for (const p of SYNC.figures()) if (near(p.x, p.y, 700) && onScreen(p.x, p.y, 10)) G.add(1, p.x, 0.3 + groundAt(p.x, p.y, (p.z || 0) + 2), p.y, 0, 0, 0, 0, 8, 8, 0, 0, 0, 0.45, UV.blob);
  for (const p of game.planes || []) if (!p.dead && onScreen(p.x, p.y, 80)) G.add(1, p.x, 0.3 + groundAt(p.x, p.y, p.z + 5), p.y, 0, 0, 0, 0, p.T.shadow, p.T.shadow, 0, 0, 0, clamp(0.45 - (p.z - groundAt(p.x, p.y, p.z + 5)) / 900, 0.08, 0.45), UV.blob);
  if (!player.car && !player.plane && game.state !== 'title') G.add(1, player.x, 0.3 + (INT.on ? INT.floor : groundAt(player.x, player.y, player.z + 2)), player.y, 0, 0, 0, 0, 8, 8, 0, 0, 0, 0.45, UV.blob);
  // skid marks and scorch marks
  const sx0 = VB.x0 - 10, sx1 = VB.x1 + 10, sy0 = VB.y0 - 10, sy1 = VB.y1 + 10;
  for (let n = 0; n < skidN; n++) {
    const o = n * 5, ax = skid[o], ay = skid[o + 1];
    if (ax < sx0 || ax > sx1 || ay < sy0 || ay > sy1 || !near(ax, ay, 1300)) continue;
    G.add(2, ax, 0.25, ay, skid[o + 2], 0.25, skid[o + 3], 0, 1.7, 0, 0.1, 0.086, 0.078, 0.36, UV.square);
  }
  for (const dc of game.decals) if (near(dc.x, dc.y, 1500)) G.add(1, dc.x, 0.3, dc.y, 0, 0, 0, 0, dc.r, dc.r * 0.8, 0.08, 0.07, 0.06, 0.55, UV.blob);
  // job markers: a disc, a pulsing ring, a column of light and the floating letter
  for (const m of game.markers) {
    if (!near(m.x, m.y, cam3.fogE + 200)) continue;
    const c = colOf(JOBS[m.type].col), p = (t * 1.3) % 1, idx = Object.keys(JOBS).indexOf(m.type);
    G.add(1, m.x, 0.4, m.y, 0, 0, 0, 0, 40, 40, c[0], c[1], c[2], 0.28, UV.disc);
    G.add(1, m.x, 0.45, m.y, 0, 0, 0, 0, 16 + p * 32, 16 + p * 32, c[0], c[1], c[2], 1 - p, UV.ring);
    G.add(1, m.x, 0.45, m.y, 0, 0, 0, 0, 40, 40, c[0], c[1], c[2], 1, UV.ring);
    A.add(0, m.x, 50 + Math.sin(t * 3 + m.x) * 4, m.y, 0, 0, 0, 0, 15, 15, 1, 1, 1, 1, R3.jobUV[idx]);
    B.push([m.x, m.y, 34, 90, c, 0.5]);
  }
  // the route's blue arrows on the road ahead and its destination (09c_nav.js)
  NAV.sprites(G, D, B);
  STORY.sprites(G, D, B); // (Story: a fire's glow over the rooftops)
  const J = game.job;
  if (J) {
    const c = colOf(JOBS[J.type].col), R = J.type === 'race' ? 76 : 52, p = (t * 1.6) % 1;
    if (J.type === 'race' && J.cps[J.cp + 1]) { const nx = J.cps[J.cp + 1]; G.add(1, nx[0], 0.45, nx[1], 0, 0, 0, t * 0.5, 60, 60, c[0], c[1], c[2], 0.4, UV.dash); B.push([nx[0], nx[1], 10, 160, c, 0.25]); }
    G.add(1, J.tx, 0.4, J.ty, 0, 0, 0, 0, R, R, c[0], c[1], c[2], 0.24, UV.disc);
    G.add(1, J.tx, 0.45, J.ty, 0, 0, 0, 0, R, R, c[0], c[1], c[2], 1, UV.ring);
    G.add(1, J.tx, 0.45, J.ty, 0, 0, 0, 0, R * (0.4 + p * 0.6), R * (0.4 + p * 0.6), c[0], c[1], c[2], 1 - p, UV.ring);
    B.push([J.tx, J.ty, 16, 420, c, 0.95]);
  }
  const sp = world.places.shop;
  if (near(sp.x, sp.y, cam3.fogE + 200)) {
    G.add(1, sp.x, 0.45, sp.y, 0, 0, 0, -t * 0.6, sp.r, sp.r, 1, 0.48, 0.12, 0.95, UV.dash);
    A.add(0, sp.x, 54, sp.y, 0, 0, 0, 0, 15, 15, 1, 1, 1, 1, UVF.shop);
    B.push([sp.x, sp.y, sp.r * 0.9, 55, [1, 0.48, 0.12], 0.3]);
  }
  for (const p of game.pickups) {
    if (p.t > 0 || !near(p.x, p.y, 1200)) continue;
    const c = colOf(PICKUPS[p.type].col), ph = (t * 1.1 + p.x * 0.013) % 1;
    G.add(1, p.x, 0.4, p.y, 0, 0, 0, 0, 21, 21, c[0], c[1], c[2], 0.25, UV.disc);
    G.add(1, p.x, 0.45, p.y, 0, 0, 0, 0, 7 + ph * 16, 7 + ph * 16, c[0], c[1], c[2], 0.85 * (1 - ph), UV.ring);
    D.add(0, p.x, 15, p.y, 0, 0, 0, 0, 16, 16, c[0], c[1], c[2], 0.22 + k * 0.3, UV.blob);
  }
  for (const g of grenades) {
    // (the tank's shell is a glowing tracer in flight, 06b_combat.js; its streak is drawn with the tracers)
    if (g.shell) { D.add(0, g.x, g.z, g.y, 0, 0, 0, 0, 9, 9, 1, 0.8, 0.45, 1, UV.blob); continue; }
    // (from the floor it was thrown from: z0, or for another player's, the z its message gave)
    const gz = g.z0 !== undefined ? g.z0 : g.z || 0;
    G.add(1, g.x, groundAt(g.x, g.y, gz + g.h + 6) + 0.4, g.y, 0, 0, 0, 0, 4, 3, 0, 0, 0, 0.35, UV.blob);
    A.add(0, g.x, gz + 4 + g.h, g.y, 0, 0, 0, g.t * 12, 3.6, 3.6, 1, 1, 1, 1, UV.grenade);
  }
  // particles
  for (const p of parts) {
    // (as far as the haze, so a bomb seen from high up still shows its flash and debris)
    if (!near(p.x, p.y, Math.max(1500, cam3.fogE + 200)) || !onScreen(p.x, p.y, 60)) continue;
    const a = p.life / p.max, z = p.z || 2;
    if (p.type === 'smoke') { const c = colOf(p.c); A.add(0, p.x, z, p.y, 0, 0, 0, p.rot, p.size * 1.3, p.size * 1.3, c[0], c[1], c[2], a * 0.55, UV.puff); }
    else if (p.type === 'fire' || p.type === 'flash') D.add(0, p.x, z, p.y, 0, 0, 0, p.rot, p.size, p.size, 1, 1, 1, a, UV.fire);
    else if (p.type === 'spark') { const c = colOf(p.c); D.add(3, p.x, z, p.y, p.x - p.vx * 0.03, z - (p.vz || 0) * 0.03, p.y - p.vy * 0.03, 0, 0.7, 0, c[0], c[1], c[2], a, UV.line); }
    else if (p.type === 'debris') { const c = colOf(p.c); A.add(0, p.x, z, p.y, 0, 0, 0, p.rot, p.size, p.size * 0.6, c[0], c[1], c[2], Math.min(1, a * 2), UV.square); }
    // (a shock ring: a thin bright edge that fades fast as it races out, not a glowing disc)
    else if (p.type === 'ring') D.add(1, p.x, 1.2, p.y, 0, 0, 0, 0, p.size, p.size, 1, 0.91, 0.75, a * a * 0.45, UV.ring);
  }
  // bullet tracers and lightning bolts
  for (const r of tracers) {
    const a = clamp(r.t / (r.max || 0.07), 0, 1), f = (1 - a) * 0.7, c = colOf(r.cop ? '#ffb48c' : r.col || '#fff0b0');
    const wd = (r.wid || 1.7) * (r.max > 0.1 ? 0.4 + a * 0.6 : 1) * 0.75, al = 0.3 + a * 0.7, z0 = r.z0 !== undefined ? r.z0 : 11, z1 = r.z1 !== undefined ? r.z1 : 10;
    if (r.pts) { for (let n = 2; n < r.pts.length; n += 2) D.add(3, r.pts[n - 2], z0, r.pts[n - 1], r.pts[n], z0, r.pts[n + 1], 0, wd, 0, c[0], c[1], c[2], al, UV.line); }
    else D.add(3, r.x0 + (r.x1 - r.x0) * f, z0 + (z1 - z0) * f, r.y0 + (r.y1 - r.y0) * f, r.x1, z1, r.y1, 0, wd, 0, c[0], c[1], c[2], al, UV.line);
  }
  // lights: car lamps, sirens, street lamps and traffic signals
  for (const c of carsAll()) {
    if (c.dead || !near(c.x, c.y, 1400) || !onScreen(c.x, c.y, c.len)) continue;
    // the lamps' places come from the car's model (CAR_LAMP: front x, height, half spread, then the same at the back)
    const ca = Math.cos(c.a), sa = Math.sin(c.a), C3t = C3[c.type], Lp = CAR_LAMP[c.type] || [c.len / 2, C3t[0] - 2.4, c.wid / 2 - 4.2, -c.len / 2, C3t[0] - 2.4, c.wid / 2 - 3.6];
    const hy = Lp[1] + c.z, ty = Lp[4] + c.z, ox = -sa, oy = ca, hz = Lp[2], tz = Lp[5];
    if (k > 0.02) {
      const fx = c.x + ca * (Lp[0] + 0.6), fy = c.y + sa * (Lp[0] + 0.6);
      for (const s of [-1, 1]) D.add(0, fx + ox * hz * s, hy, fy + oy * hz * s, 0, 0, 0, 0, 4 + 4 * k, 4 + 4 * k, 1, 0.96, 0.85, 0.85 * k, UV.flare);
    }
    const tail = c.braking ? 1 : k;
    if (tail > 0.02) {
      const bx = c.x + ca * (Lp[3] - 0.6), by = c.y + sa * (Lp[3] - 0.6), tr = c.braking ? 5 : 3;
      for (const s of [-1, 1]) D.add(0, bx + ox * tz * s, ty, by + oy * tz * s, 0, 0, 0, 0, tr, tr, 1, 0.16, 0.12, (c.braking ? 0.9 : 0.55) * Math.max(tail, 0.4), UV.blob);
    }
    if (c.siren) {
      const ph = Math.floor(t * 8 + c.id) % 2, sz = k > 0.3 ? 30 : 16;
      D.add(0, c.x, C3t[1] + 2 + c.z, c.y, 0, 0, 0, 0, sz, sz, ph ? 1 : 0.25, ph ? 0.2 : 0.4, ph ? 0.15 : 1, k > 0.3 ? 0.8 : 0.5, UV.flare);
    }
  }
  if (k > 0.1) {
    const W = world, GN = W.GN, GC = W.GC, lr = 1300, lampA = clamp((LT.lmOn - 0.2) / 0.5, 0, 1);
    const ga = clamp(Math.floor((E[0] - lr) / GC), 0, GN - 1), gb = clamp(Math.floor((E[0] + lr) / GC), 0, GN - 1), gc = clamp(Math.floor((E[2] - lr) / GC), 0, GN - 1), gd = clamp(Math.floor((E[2] + lr) / GC), 0, GN - 1);
    if (lampA > 0) for (let gy = gc; gy <= gd; gy++) for (let gx = ga; gx <= gb; gx++) for (const l of W.lampCells[gy * GN + gx]) {
      if (l.off || !near(l.x, l.y, lr) || !onScreen(l.x, l.y, 60)) continue;
      const c = l.c, f = l.fl ? lampFlick(l) : 1;
      D.add(0, l.x, 56.5, l.y, 0, 0, 0, 0, 13, 13, c[0], c[1], c[2], 0.7 * lampA * f, UV.blob);
    }
  }
  // the tall towers' red aviation lights, blinking together
  if (LT.night > 0.3 && Math.sin(game.time * 4.2) > -0.2) for (const b of BEACONS) if (near(b.x, b.y, SETTINGS.rd === RD_MUL.length - 1 ? 1e9 : 7000)) D.add(0, b.x, b.top, b.y, 0, 0, 0, 0, 16, 16, 1, 0.12, 0.08, 0.9 * LT.night, UV.blob);
  for (const s of W3.sigHeads) {
    if (!near(s.x, s.y, 1100) || !onScreen(s.x, s.y, 50)) continue;
    const st = lightState(s.n, s.grp), hy = s.z + (st === 0 ? 3.5 : st === 1 ? 8 : 12.5);
    const dx = E[0] - s.x, dz = E[2] - s.y, dl = Math.hypot(dx, dz) || 1, px = s.x + dx / dl * 3.6, pz = s.y + dz / dl * 3.6;
    const c = st === 0 ? [0.24, 1, 0.53] : st === 1 ? [1, 0.82, 0.25] : [1, 0.27, 0.2];
    D.add(0, px, hy, pz, 0, 0, 0, 0, 1.7, 1.7, c[0], c[1], c[2], 1, UV.disc);
    D.add(0, px, hy, pz, 0, 0, 0, 0, 6 + 7 * k, 6 + 7 * k, c[0], c[1], c[2], 0.3 + 0.5 * k, UV.blob);
  }
  // the helicopter: rotor blur, tail beacon, searchlight
  if (heli.on) {
    const hy = heli.alt || 300, ca = Math.cos(heli.a), sa = Math.sin(heli.a);
    A.add(1, heli.x, hy + 14.5, heli.y, 0, 0, 0, 0, 56, 56, 0.12, 0.12, 0.14, 0.16, UV.disc);
    if (Math.floor(t * 2) % 2) D.add(0, heli.x - ca * 48, hy + 6, heli.y - sa * 48, 0, 0, 0, 0, 5, 5, 1, 0.23, 0.19, 1, UV.flare);
    D.add(1, heli.sx, 0.6, heli.sy, 0, 0, 0, 0, 125, 125, 1, 1, 1, k > 0.2 ? 0.35 : 0.14, UV.blob);
    if (k > 0.15) D.add(3, heli.x, hy - 12, heli.y, heli.sx, 0, heli.sy, 0, 40, 0, 1, 1, 0.92, 0.22 * k, UV.beam);
  }
}
function drawBeams() {
  if (!R3.beams.length) return;
  const P = R3.prog.beam, C = cam3;
  gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, C.vp); gl.uniform3f(P.u.uEye, C.eye[0], C.eye[1], C.eye[2]); gl.uniform2f(P.u.uFog, C.fogS, C.fogE);
  gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(MESH.beam.vao);
  for (const [x, y, r, h, c, a] of R3.beams) {
    gl.uniform4f(P.u.uB, x, h, y, r); gl.uniform3fv(P.u.uCol, c); gl.uniform1f(P.u.uA, a * (0.55 + LT.night * 0.45));
    gl.drawElements(gl.TRIANGLES, MESH.beam.count, gl.UNSIGNED_INT, 0);
  }
}

// ---------- overlays drawn on the HUD canvas at projected positions ----------
function drawWorldOverlay() {
  if (game.state === 'title') return;
  const d = view.dpr, s = clamp(view.hud * 1.15, 0.8, 1.2);
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 ' + Math.round(12 * s) + 'px Overpass, system-ui, sans-serif';
  const E = cam3.eye;
  for (const p of pedsAll()) {
    if (p.say <= 0 || Math.hypot(p.x - E[0], p.y - E[2]) > 650 || !onScreen(p.x, p.y, 10)) continue;
    const q = w2s(p.x, 25, p.y);
    if (q[2] <= 0) continue;
    const w = ctx.measureText(p.sayText).width + 12 * s, h = 18 * s, x = q[0], y = q[1] - 10 * s;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; rrect(ctx, x - w / 2, y - h / 2, w, h, 6 * s); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 4 * s, y + h / 2 - 0.5); ctx.lineTo(x, y + h / 2 + 5 * s); ctx.lineTo(x + 4 * s, y + h / 2 - 0.5); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.fillText(p.sayText, x, y + 0.5);
  }
  SYNC.drawNames(); // (online: the other players' names over them, 09h_sync.js)
  // (in a Story cutscene nothing is drawn over the picture but the story's own; while a mission's own prompt uses E,
  // no car offers itself for E)
  if (STORY.cineOn) return;
  if (!player.car && !player.plane && !game.fade) {
    // a door you can use (a car store, the apartment tower): its words over it
    const dn = DOORS.near();
    if (dn) { const q = w2s(dn.x, (dn.z || 0) + 28, dn.y); if (q[2] > 0) drawKeyPrompt(q[0], q[1], 'E', dn.label); }
    const c = dn || INT.on || STORY.usesE() ? null : nearestEnterable();
    // indoors: what E or a punch would do to the thing in front of you
    const ih = !dn && INT.on ? INT.hint() : null;
    if (ih) { const q = w2s(ih.o.x, ih.o.z + 5, ih.o.y); if (q[2] > 0) drawKeyPrompt(q[0], q[1], 'E', ih.label); }
    if (c) {
      const q = w2s(c.x, C3[c.type][1] + 14, c.y);
      if (q[2] > 0) {
        const x = q[0], y = q[1], h = 20 * s;
        ctx.fillStyle = '#f6f6f0'; rrect(ctx, x - h / 2, y - h / 2, h, h, 4 * s); ctx.fill();
        ctx.strokeStyle = '#101612'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#101612'; ctx.font = '900 ' + Math.round(13 * s) + 'px Overpass, system-ui, sans-serif'; ctx.fillText('E', x, y + 1);
      }
    }
    const q = w2s(player.x, player.z + 23 + Math.sin(game.time * 5) * 1.5, player.y);
    if (q[2] > 0 && !INT.on) {
      const x = q[0], by = q[1];
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#101612'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 6 * s, by - 7 * s); ctx.lineTo(x + 6 * s, by - 7 * s); ctx.lineTo(x, by); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  const ring = (frac, col, rad) => {
    const q = w2s(PP.x, 6, PP.y);
    if (q[2] <= 0) return;
    const r = clamp(rad * pxPerUnit(q[2]), 26, 90);
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, TAU); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], r, -Math.PI / 2, -Math.PI / 2 + frac * TAU); ctx.stroke();
  };
  if (game.arrest > 0.02) ring(game.arrest, '#ff4a3d', 32);
  const J = game.job;
  if (J && J.type === 'getaway' && J.stage === 0 && J.wait > 0) ring(clamp(J.wait / 2.4, 0, 1), '#ff6b81', 34);
  // "+$20" bounty text that rises and fades over an elimination
  if (cashPops.length) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 ' + Math.round(15 * s) + 'px Overpass, system-ui, sans-serif';
    ctx.lineWidth = 3; ctx.strokeStyle = '#101612'; ctx.fillStyle = '#7dffa0';
    for (const p of cashPops) {
      const txt = '+' + money(p.amt || BOUNTY); // (a hold-up's wallet carries its own amount)
      if (!onScreen(p.x, p.y, 40)) continue;
      const q = w2s(p.x, 30 + (1.2 - p.t) * 22, p.y);
      if (q[2] <= 0) continue;
      ctx.globalAlpha = Math.min(1, p.t / 0.4);
      ctx.strokeText(txt, q[0], q[1] - 14 * s); ctx.fillText(txt, q[0], q[1] - 14 * s);
    }
    ctx.globalAlpha = 1;
  }
}
// the lock-on marker: a red dot on whatever the gun is pointed at
function lockHeight(o) { return o.iobj ? o.z : o === heli ? (heli.alt || 300) : o instanceof Plane ? o.z + 16 : o instanceof Car ? o.z + C3[o.type][0] + 2 : (o.state === 'down' ? 4 : 12); }
function drawLockDot() {
  if (fjIn()) return; // (the fighter's HUD boxes its target instead)
  const o = lock.t;
  if (!o || game.state !== 'play') return;
  const [x, y] = lockPos(o), q = w2s(x, lockHeight(o), y);
  if (q[2] <= 0 || q[0] < -20 || q[0] > view.w + 20 || q[1] < -20 || q[1] > view.h + 20) return;
  const d = view.dpr, r = 5.5 * clamp(view.hud * 1.15, 0.8, 1.2), p = 1 + Math.sin(game.time * 9) * 0.12;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,40,40,0.32)'; circle(q[0], q[1], r * 2.4 * p);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(25,0,0,0.75)'; circle(q[0], q[1], r + 1.6);
  ctx.fillStyle = '#ff2b2b'; circle(q[0], q[1], r);
  ctx.fillStyle = 'rgba(255,225,225,0.9)'; circle(q[0] - r * 0.3, q[1] - r * 0.3, r * 0.34);
}
