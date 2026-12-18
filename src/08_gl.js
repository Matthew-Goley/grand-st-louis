// ---------- 3D engine core: WebGL2 context, matrices, shaders, mesh building ----------
// The game still simulates on a flat map: x runs east, y runs south, one unit per pixel, and cars
// keep a height z for jumps. The 3D view maps that onto WebGL axes as X = x, Y = height, Z = y.
const glCanvas = document.getElementById('gl');
let gl = null;
const view = { w: 800, h: 600, dpr: 1, dprCap: 2, base: 1, hud: 1, glScale: 1 };
// cam.x, cam.y is the point the camera follows (the player); cam.sz is the speed zoom (1.95 close, 0.6 far)
const cam = { x: 0, y: 0, z: 1, sz: 1, F: 1100, sx: 0, sy: 0, shake: 0 };
// VB is the box of ground the camera can currently see, used for quick visibility checks
const VB = { x0: 0, y0: 0, x1: 0, y1: 0 };
// graphics quality: level 2 high, 1 medium, 0 low. Lowered automatically if frames run slow.
// soft is true when WebGL runs without a graphics card (software rendering): it then starts at the lowest level.
// px scales the lowest level's picture size further down if even that is too slow.
const GQ = { level: 2, shadow: 2048, lm: 1024, aniso: null, maxAniso: 1, msaa: true, lost: false, soft: false, px: 1 };
function addShake(n) { cam.shake = Math.max(cam.shake, n); }

// ---------- 4x4 matrices, column-major like WebGL expects ----------
const M4 = {
  mul(o, a, b) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    for (let i = 0; i < 16; i += 4) {
      const b0 = b[i], b1 = b[i + 1], b2 = b[i + 2], b3 = b[i + 3];
      o[i] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30; o[i + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      o[i + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32; o[i + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return o;
  },
  lookAt(o, ex, ey, ez, cx, cy, cz, ux, uy, uz) {
    let z0 = ex - cx, z1 = ey - cy, z2 = ez - cz, l = Math.hypot(z0, z1, z2) || 1;
    z0 /= l; z1 /= l; z2 /= l;
    let x0 = uy * z2 - uz * z1, x1 = uz * z0 - ux * z2, x2 = ux * z1 - uy * z0;
    l = Math.hypot(x0, x1, x2) || 1; x0 /= l; x1 /= l; x2 /= l;
    const y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
    o[0] = x0; o[1] = y0; o[2] = z0; o[3] = 0; o[4] = x1; o[5] = y1; o[6] = z1; o[7] = 0; o[8] = x2; o[9] = y2; o[10] = z2; o[11] = 0;
    o[12] = -(x0 * ex + x1 * ey + x2 * ez); o[13] = -(y0 * ex + y1 * ey + y2 * ez); o[14] = -(z0 * ex + z1 * ey + z2 * ez); o[15] = 1;
    return o;
  },
  persp(o, fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), nf = 1 / (n - f);
    o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) * nf; o[11] = -1; o[14] = 2 * f * n * nf;
    return o;
  },
  ortho(o, l, r, b, t, n, f) {
    const lr = 1 / (l - r), bt = 1 / (b - t), nf = 1 / (n - f);
    o.fill(0); o[0] = -2 * lr; o[5] = -2 * bt; o[10] = 2 * nf; o[12] = (l + r) * lr; o[13] = (t + b) * bt; o[14] = (f + n) * nf; o[15] = 1;
    return o;
  },
  // places a model: position, heading a (radians, map convention), nose-up pitch and right-down roll
  model(o, x, h, y, a, pitch, roll) {
    const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
    // local axes after pitch and roll: X forward, Y up, Z to the right
    const X0 = cp, X1 = sp, X2 = 0, Y0 = -sp * cr, Y1 = cp * cr, Y2 = sr, Z0 = sp * sr, Z1 = -cp * sr, Z2 = cr;
    o[0] = X0 * ca - X2 * sa; o[1] = X1; o[2] = X0 * sa + X2 * ca; o[3] = 0;
    o[4] = Y0 * ca - Y2 * sa; o[5] = Y1; o[6] = Y0 * sa + Y2 * ca; o[7] = 0;
    o[8] = Z0 * ca - Z2 * sa; o[9] = Z1; o[10] = Z0 * sa + Z2 * ca; o[11] = 0;
    o[12] = x; o[13] = h; o[14] = y; o[15] = 1;
    return o;
  },
};
const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

// ---------- shaders ----------
function glProgram(vs, fs) {
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Shader: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}
// a shader some graphics cards may refuse (what the test browser accepts, a card's own driver can still turn down):
// tries it, then a plainer one (fb) if given, and keeps what went wrong in GQ.gfxErr (shown over the picture,
// render in 08d_render.js); null when neither builds
function glTry(name, vs, fs, fb) {
  const note = (what, e) => { (GQ.gfxErr || (GQ.gfxErr = [])).push(what + ': ' + String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 240)); console.error(e); };
  try { return glProgram(vs, fs); } catch (e) { if (gl.isContextLost()) throw e; note(name + ' shader', e); }
  if (fb) try { return glProgram(vs, fb); } catch (e) { if (gl.isContextLost()) throw e; note(name + ' shader (plain)', e); }
  return null;
}
// ---------- a nuke's damage (08zo_ruin.js does the rest) ----------
// By distance from ground zero, as a real one would leave it: the crater (RC its bowl, out to RR its rim of thrown-up
// earth); the fireball's reach (R0), where nothing standing is left; R1, where buildings are flattened into rubble;
// R2, where most are collapsed; R3, where many fall and the rest lose their upper floors; R4, where windows are
// broken and the power is out; RT, how far the flash's heat chars what faces it. CD is the crater's depth, CH its
// rim's height. The shaders and the game's own collisions both use these.
const NKR = { RC: 430, RR: 790, R0: 1050, R1: 1850, R2: 2750, R3: 3900, R4: 6400, RT: 5200, CD: 78, CH: 24 };
const nkGlsl = () => Object.keys(NKR).map(k => `const float NK_${k} = ${NKR[k].toFixed(1)};`).join('\n');
// Up to four blasts at once (uNk: each one's ground zero x and z on the map, the ground's height there and the
// seconds since it went off, below 0 for none). uNkMode says what is being drawn: 0 untouched (cars, people, the
// crater and rubble themselves), 1 the city's chunks (part kind 12 is a building), 2 the designed buildings
// (instanced), 3 trees, lamps, bushes and rocks (instanced; uNkProp: 0 a tree, 1 a lamp, 2 a rock, 3 a bush),
// 4 a building drawn whole by its own code (OWN). Part kind 13 is rubble (08zo_ruin.js), which rises as its
// building comes down: aux x the seconds after the blast it lands, y which blast, z the ground under it.
const GLSL_NK = `
${nkGlsl()}
uniform vec4 uNk[4];
uniform float uNkMode, uNkProp;
float nkH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nkN(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(nkH(i), nkH(i + vec2(1.0, 0.0)), f.x), mix(nkH(i + vec2(0.0, 1.0)), nkH(i + vec2(1.0, 1.0)), f.x), f.y);
}
// how far the shockwave has got after t seconds (NUKE.front in 08zn_nuke.js), and the seconds since it passed d
float nkFront(float t) { return 1250.0 * t + 1500.0 * (1.0 - exp(-t / 0.6)); }
float nkSince(vec4 N, float d) { return (nkFront(N.w) - d) / (1250.0 + 2500.0 * exp(-N.w / 0.6)); }
// the height a building is brought down to at distance d (r its own random number, q a little noise for a ragged
// top): below the ground in the fireball's reach, a low heap of rubble, a collapsed shell, and further out some fall
// while the rest only lose their upper floors (ruinCut in 08zo_ruin.js is the same for collisions)
float nkCut(float d, float r, float q) {
  if (d < NK_R0) return -3.0;
  if (d < NK_R1) return 3.0 + 7.0 * q + 5.0 * r;
  if (d < NK_R2) { float k = (d - NK_R1) / (NK_R2 - NK_R1); return mix(6.0, 28.0, k) + 18.0 * q + 12.0 * r; }
  if (d < NK_R3) { float k = (d - NK_R2) / (NK_R3 - NK_R2); return r < mix(0.85, 0.25, k) ? mix(30.0, 70.0, k) + 30.0 * q : mix(45.0, 260.0, k * k) + 60.0 * q + 100.0 * r; }
  return 1e5;
}
`;
// The vertex side: buildings sink into broken stumps as the front passes, leaning away from the blast; trees and
// lamps are stripped and knocked flat; rubble rises
const GLSL_NK_V = GLSL_NK + `
// w a building's point in the world, c where the building stands, r its random number, base the height it stands
// at; returns the height it was cut down to (1e5: untouched)
float nkBring(inout vec3 w, vec2 c, float r, float base) {
  float cut = 1e5;
  for (int i = 0; i < 4; i++) {
    vec4 N = uNk[i];
    if (N.w < 0.0) continue;
    vec2 dv = c - N.xy; float d = length(dv);
    if (d > NK_R3) continue;
    float s = nkSince(N, d);
    if (s <= 0.0) continue;
    float k = clamp(s / 0.9, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
    float h = base + nkCut(d, r, nkN(w.xz * 0.07 + float(i) * 7.0)), low = max(0.0, w.y - h) * k;
    w.y -= low;
    w.xz += dv / max(d, 1.0) * min(low * 0.06, 18.0);
    if (k > 0.97) cut = min(cut, h); // (its broken top shows once it is down)
  }
  return cut;
}
// p a tree's, lamp's, bush's or rock's point from its foot (already sized and turned), c where it stands, leaf 1 for
// its leaves: stripped close in and thinned further out, the whole thing knocked over away from the blast (flat
// close in, a lean further out, falling with gravity once the front has passed); returns how scorched it is by the
// flash (0 to 1)
float nkProp(inout vec3 p, vec2 c, float leaf) {
  float burn = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 N = uNk[i];
    if (N.w < 0.0) continue;
    vec2 dv = c - N.xy; float d = length(dv);
    if (d > NK_R4) continue;
    burn = max(burn, (1.0 - smoothstep(NK_R1, NK_RT, d)) * clamp(N.w * 4.0, 0.0, 1.0));
    float s = nkSince(N, d);
    if (s <= 0.0) continue;
    float r = nkH(c * 0.37 + float(i));
    if (d < NK_R0 && uNkProp != 2.0) { p = vec3(0.0, -80.0, 0.0); return 1.0; }
    if (leaf > 0.5) {
      if (d < (uNkProp == 3.0 ? NK_R1 : NK_R2 * (0.85 + 0.25 * r))) { p = vec3(0.0, -80.0, 0.0); return 1.0; }
      if (d < NK_R3) { float th = 1.0 - (d - NK_R2) / (NK_R3 - NK_R2); p.xz *= 1.0 - 0.4 * th * (0.6 + 0.4 * r); p.y *= 1.0 - 0.12 * th; }
    }
    if (uNkProp < 1.5) {
      float ang = d < NK_R1 ? 1.52 : d < NK_R2 ? mix(1.35, 0.45, (d - NK_R1) / (NK_R2 - NK_R1)) * (0.7 + 0.5 * r) : d < NK_R3 ? mix(0.35, 0.03, (d - NK_R2) / (NK_R3 - NK_R2)) * r : 0.0;
      float k = clamp(s / 1.1, 0.0, 1.0); ang *= k * k * (uNkProp == 1.0 ? 0.92 : 1.0);
      vec2 u = dv / max(d, 1.0);
      float a = dot(p.xz, u), h = p.y, ca = cos(ang), sa = sin(ang);
      p.xz += u * (a * ca + h * sa - a); p.y = -a * sa + h * ca + 1.5 * sa;
    }
  }
  return burn;
}
`;
// Lighting shared by everything lit: sun with shadows, sky and ground ambient, the night light map, fog.
const GLSL_LIGHT = `
uniform vec3 uEye, uSunDir, uSunCol, uAmbSky, uAmbGnd, uFogCol, uTint, uFogSun, uSunSky;
uniform vec2 uFog;
// the gunship's infrared sensor (06e_gunship.js): uIR.x 1 while it is on, uIR.y how bright the cool world shows;
// uHeat how hot the thing being drawn is (0 the cold city, a car's engine and tyres, a person near 1)
uniform vec2 uIR;
uniform float uHeat;
uniform float uTime, uNight, uShadowOn, uLMOn;
uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowVP;
uniform float uShadowTexel;
uniform sampler2D uLM;
uniform vec4 uLMRect;
// floodlights at night (FLOODS in 08d_render.js): the 16 nearest the camera, each a position and reach, a colour
// and how narrow its beam is (0: a plain point light), and the way it points with the beam's bright core
uniform vec4 uPL[16], uPC[16], uPD[16];
uniform int uPN;
float shadowAt(vec3 wp, vec3 n) {
  if (uShadowOn <= 0.001) return 1.0;
  vec4 s = uShadowVP * vec4(wp + n * 2.0, 1.0);
  vec3 p = s.xyz * 0.5 + 0.5;
  if (p.x <= 0.002 || p.x >= 0.998 || p.y <= 0.002 || p.y >= 0.998 || p.z >= 1.0) return 1.0;
  float z = p.z - 0.0012, t = uShadowTexel;
  float sh = texture(uShadow, vec3(p.xy, z)) * 2.0;
  sh += texture(uShadow, vec3(p.xy + vec2(t, 0.0), z)) + texture(uShadow, vec3(p.xy - vec2(t, 0.0), z));
  sh += texture(uShadow, vec3(p.xy + vec2(0.0, t), z)) + texture(uShadow, vec3(p.xy - vec2(0.0, t), z));
  sh /= 6.0;
  vec2 e = abs(p.xy - 0.5) * 2.0;
  sh = mix(sh, 1.0, smoothstep(0.8, 1.0, max(e.x, e.y)));
  return mix(1.0, sh, uShadowOn);
}
vec3 lmAt(vec3 wp) {
  if (uLMOn <= 0.001) return vec3(0.0);
  vec2 uv = (wp.xz - uLMRect.xy) / uLMRect.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec3(0.0);
  return texture(uLM, uv).rgb * uLMOn * clamp(1.0 - wp.y / 170.0, 0.0, 1.0);
}
vec3 lit(vec3 alb, vec3 n, vec3 wp, float spec, float sh) {
  float nd = max(dot(n, uSunDir), 0.0);
  vec3 amb = mix(uAmbGnd, uAmbSky, n.y * 0.5 + 0.5);
  // (the night's light map lights walls less than the ground it is painted for: they face it side-on)
  vec3 c = alb * (amb + uSunCol * nd * sh + lmAt(wp) * mix(1.6, 1.05, clamp(abs(n.x) + abs(n.z), 0.0, 1.0)));
  for (int i = 0; i < 16; i++) {
    if (i >= uPN) break;
    vec3 L = uPL[i].xyz - wp; float d = length(L), r = uPL[i].w;
    if (d > r) continue;
    L /= max(d, 1e-3);
    float att = 1.0 - d / r; att *= att;
    float sp = uPC[i].w > 0.0 ? smoothstep(uPC[i].w, uPD[i].w, dot(-L, uPD[i].xyz)) : 1.0;
    c += alb * uPC[i].rgb * att * sp * max(dot(n, L), 0.0);
  }
  if (spec > 0.0) {
    vec3 v = normalize(uEye - wp), h = normalize(v + uSunDir);
    c += uSunCol * pow(max(dot(n, h), 0.0), 48.0) * spec * sh;
  }
  return c;
}
// distance haze: warm toward the sun, dusky away from it (the sky's horizon uses the same colours)
vec3 fogged(vec3 c, vec3 wp) {
  float d = distance(wp, uEye);
  // (infrared: everything by its warmth, not its colour; the page then shows it grey, or turned black hot)
  if (uIR.x > 0.5) {
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    vec3 ir = vec3(mix(0.05 + l * uIR.y, 1.0, clamp(uHeat, 0.0, 1.0)));
    return mix(ir, vec3(0.1), smoothstep(uFog.x, uFog.y, d));
  }
  vec3 v = (wp - uEye) / max(d, 1.0);
  vec3 fc = mix(uFogCol, uFogSun, pow(max(dot(v, uSunSky), 0.0), 3.0));
  return mix(c, fc, smoothstep(uFog.x, uFog.y, d)) * uTint;
}
float hash12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;
// Generic lit meshes: buildings, props, trees, lamps, cars, the helicopter and crates.
// The 4th byte of the colour is the material number; the 4th byte of the normal marks parts that turn.
const VS_MESH = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNorm;
layout(location=2) in vec4 aCol;
layout(location=3) in vec2 aUV;
layout(location=4) in vec4 aAux;
uniform mat4 uVP, uModel;
uniform float uTime, uSteer, uRotor, uSpin;
// the tank (08v_tank.js): uTrk is how far each track has run (left, right) and how blurred each is with speed;
// uGun is the gun's elevation (radians) and how far it has slid back in its recoil (units)
uniform vec4 uTrk;
uniform vec2 uGun;
out vec3 vWP; out vec3 vN; out vec3 vCol; out vec2 vUV; out vec4 vAux; flat out float vMat; flat out vec3 vX; flat out float vTag;
// (a nuke's damage: the height a building was cut down to, 1e5 if not; how scorched a tree or lamp is)
out float vNkCut; out float vNkB;
${GLSL_NK_V}
#ifdef INST
// one copy of an instanced model: position and turn, scale (x, height, z; z 0 means the same as x) and a seed,
// and up to three colours. Trees use the first colour for their leaves (material 14); the buildings of the city
// (08k_bld_kit.js) colour the parts their designs tag as walls, trim or roof (part kinds 5, 6, 7) with them
layout(location=5) in vec4 iP;
layout(location=6) in vec4 iS;
layout(location=7) in vec3 iC;
layout(location=8) in vec3 iC2;
layout(location=9) in vec3 iC3;
layout(location=10) in vec3 iX; // a building's night: how many windows are lit, how many of them cool white; 1 + its materials (bldSurf)
#endif
void main() {
  vec3 p = aPos, n = aNorm.xyz;
  float m = floor(aCol.a * 255.0 + 0.5), rk = floor(aNorm.w * 127.0 + 0.5);
#ifdef INST
  float sz = iS.z > 0.0 ? iS.z : iS.x;
  p *= vec3(iS.x, iS.y, sz);
  if (iS.z > 0.0) { n = normalize(n / vec3(iS.x, iS.y, sz)); }
  float ic = cos(iP.w), is = sin(iP.w);
  p = vec3(p.x * ic + p.z * is, p.y, -p.x * is + p.z * ic); n = vec3(n.x * ic + n.z * is, n.y, -n.x * is + n.z * ic);
  if (m == 14.0) { float s = sin(uTime * 1.6 + iP.x * 0.013 + iP.z * 0.017) * aAux.z * clamp(aPos.y / 40.0, 0.0, 1.0); p.x += s; p.z += s * 0.7; }
  vNkB = uNkMode == 3.0 ? nkProp(p, iP.xz, m == 14.0 ? 1.0 : 0.0) : 0.0;
  p += iP.xyz;
  vCol = m == 14.0 || rk == 5.0 ? aCol.rgb * iC : rk == 6.0 ? aCol.rgb * iC2 : rk == 7.0 ? aCol.rgb * iC3 : aCol.rgb;
#else
  vCol = aCol.rgb; vNkB = 0.0;
  if (m == 14.0) { float s = sin(uTime * 1.6 + aAux.x * 0.013 + aAux.y * 0.017) * aAux.z; p.x += s; p.z += s * 0.7; }
#endif
  if ((rk > 0.5 && rk < 4.5) || rk == 8.0 || rk == 9.0) {
    vec3 c = aAux.xyz, q = p - c;
    // a car's wheels roll about their axle (uSpin, the car's own angle): 1 front wheels, which then steer, 8 the rest
    if (rk < 1.5 || rk == 8.0) { float s1 = cos(uSpin), s2 = sin(uSpin); q = vec3(q.x * s1 - q.y * s2, q.x * s2 + q.y * s1, q.z); n = vec3(n.x * s1 - n.y * s2, n.x * s2 + n.y * s1, n.z); }
    // 1 front wheels (steer), 2 a main rotor, 3 a tail rotor, 4 a propeller turning about the nose
    float an = rk == 8.0 ? 0.0 : rk < 1.5 || rk == 9.0 ? uSteer : rk < 2.5 ? uRotor : rk < 3.5 ? uRotor * 1.8 : uRotor, cs = cos(an), sn = sin(an);
    if (rk == 8.0) {}
    else if (rk < 2.5 || rk == 9.0) { q = vec3(q.x * cs + q.z * sn, q.y, -q.x * sn + q.z * cs); n = vec3(n.x * cs + n.z * sn, n.y, -n.x * sn + n.z * cs); }
    else if (rk < 3.5) { q = vec3(q.x * cs - q.y * sn, q.x * sn + q.y * cs, q.z); n = vec3(n.x * cs - n.y * sn, n.x * sn + n.y * cs, n.z); }
    else { q = vec3(q.x, q.y * cs - q.z * sn, q.y * sn + q.z * cs); n = vec3(n.x, n.y * cs - n.z * sn, n.y * sn + n.z * cs); }
    p = c + q;
  }
  // the tank's parts: 10 the gun and its mantlet, which slide back in recoil and tip up about the trunnions
  // (aAux.x, aAux.y: x and height) and then turn with the turret about its ring (aAux.z, aAux.w: x and z);
  // 11 a wheel on a track (road wheel, idler, sprocket, return roller), which rolls about its axle at aAux.xyz
  // with its radius aAux.w as far as its own track has run (left side z < 0, right side z > 0)
  if (rk == 10.0) {
    vec2 q = vec2(p.x - uGun.y - aAux.x, p.y - aAux.y);
    float ce = cos(uGun.x), se = sin(uGun.x);
    p.xy = vec2(aAux.x + q.x * ce - q.y * se, aAux.y + q.x * se + q.y * ce); n.xy = vec2(n.x * ce - n.y * se, n.x * se + n.y * ce);
    vec2 r = vec2(p.x - aAux.z, p.z - aAux.w);
    float cs = cos(uRotor), sn = sin(uRotor);
    p.xz = vec2(aAux.z + r.x * cs + r.y * sn, aAux.w - r.x * sn + r.y * cs); n.xz = vec2(n.x * cs + n.z * sn, -n.x * sn + n.z * cs);
  } else if (rk == 11.0) {
    float an = -(aAux.z > 0.0 ? uTrk.y : uTrk.x) / max(aAux.w, 0.01), s1 = cos(an), s2 = sin(an);
    vec2 q = p.xy - aAux.xy;
    p.xy = aAux.xy + vec2(q.x * s1 - q.y * s2, q.x * s2 + q.y * s1); n.xy = vec2(n.x * s1 - n.y * s2, n.x * s2 + n.y * s1);
  }
  vec4 w = uModel * vec4(p, 1.0);
  // a nuke's shockwave bringing buildings down (GLSL_NK_V), and the rubble rising as they fall
  vNkCut = 1e5;
  if (uNkMode > 0.5 && uNkMode != 3.0) {
#ifdef INST
    if (uNkMode == 2.0) vNkCut = nkBring(w.xyz, iP.xz, fract(iS.w * 7.13), iP.y);
#endif
    if (uNkMode == 4.0 || (uNkMode == 1.0 && rk == 12.0)) vNkCut = nkBring(w.xyz, w.xz, 0.5, 0.0);
  }
  if (rk == 13.0) { vec4 N = uNk[int(aAux.y + 0.5)]; float k = clamp((N.w - aAux.x) / 1.2, 0.0, 1.0); w.y = mix(aAux.z - 3.0, w.y, k * k * (3.0 - 2.0 * k)); }
  vWP = w.xyz; vN = mat3(uModel) * n; vUV = aUV; vAux = aAux; vMat = m;
  vX = vec3(-1.0, 0.0, 0.0); vTag = rk;
#ifdef INST
  if (iS.w > 0.0) { vAux.w = floor(aAux.w) + fract(iS.w); vX = iX.z > 0.5 ? iX : vec3(-1.0, 0.0, 0.0); } // (each building's own lit windows)
#endif
  gl_Position = uVP * w;
}`;
const FS_MESH = `#version 300 es
precision highp float;
${GLSL_LIGHT}
${GLSL_SURF}
in vec3 vWP; in vec3 vN; in vec3 vCol; in vec2 vUV; in vec4 vAux; flat in float vMat; flat in vec3 vX; flat in float vTag;
in float vNkCut; in float vNkB;
${GLSL_NK}
uniform vec3 uPaint, uStripe;
uniform float uOccT;
uniform float uBrake, uSiren, uDmg, uWreck, uGlow;
uniform vec4 uTrk;
uniform float uMatte; // (the tank's flat CARC paint: takes the shine off the paint, material 4)
// a room's own light (the car stores and the apartment, 08dc_own.js): a soft fill from its ceiling lights, colour and
// strength; strongest on what faces up, weakest on the ceiling
uniform vec4 uRoom;
uniform sampler2D uTex;
uniform vec4 uUVR;
out vec4 o;
float band(float f, float a, float b, float w) { return clamp((min(f - a, b - f)) / max(w, 1e-4) + 0.5, 0.0, 1.0); }
// a window's light at night: lit or not (the building's own share of lit windows, vX.x, or def for buildings
// without one, both thinning out through the night, uOccT), warm or office-cool (vX.y), a few with a television's
// flickering blue, some brighter than others
float occOf(float def) { return (vX.x >= 0.0 ? vX.x : def) * uOccT; }
vec3 winLight(vec2 cell, float sd, float def) {
  vec2 hc = cell + vec2(mod(sd, 97.0) * 13.0, floor(sd / 97.0) * 7.0);
  float r = hash12(hc), on = step(r, occOf(def)), r2 = hash12(hc + 17.3);
  vec3 c = mix(mix(vec3(1.0, 0.76, 0.44), vec3(1.0, 0.88, 0.66), hash12(hc + 3.1)), vec3(0.78, 0.87, 1.0), step(r2, max(vX.y, 0.0)));
  float tv = step(0.93, hash12(hc + 9.7)) * step(vX.y, 0.3);
  c = mix(c, vec3(0.42, 0.58, 1.0) * (0.6 + 0.4 * sin(uTime * 7.0 + r * 40.0) * sin(uTime * 2.3 + r2 * 20.0)), tv);
  return c * on * (0.7 + 0.6 * hash12(hc + 5.5));
}
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 alb = vCol, em = vec3(0.0);
  float spec = 0.0, m = vMat, dead = uWreck;
  vec2 dA = fwidth(vAux.xy);
  // a building's material (08a_surf.js): brick, stone, siding, shingles... painted over its colour, with weathering;
  // bh, bk the surface's height and how deep its bumps are, wmask where a window covers it
  float bh = 0.0, bk = 0.0, wmask = 0.0, styp = 0.0;
  vec3 tu = vec3(1.0, 0.0, 0.0), tv = vec3(0.0, 0.0, 1.0);
  bool tx = uSurf > 0.5 && uTexQ > 2.5 && dead < 0.5; // (window detail and glass, at High and Ultra)
  if (uSurf > 0.5 && uTexQ > 0.5 && m < 1.5 && dead < 0.5) {
    // the wall's own directions from the mesh's normal, exact on a flat face (a normal worked out from screen
    // derivatives is not precise enough this far from the map's corner: the pattern would jitter pixel by pixel).
    // A wall: u along it, v straight up; a curved one (a column, a round tower) is mapped from the nearer map axis;
    // a pitched roof: u along it, v up the slope; a flat top: the map's own axes
    float up = n.y, kind1 = m > 0.5 ? floor(vAux.w) : 0.0, sd = fract(vAux.w);
    if (abs(up) < 0.2) {
      tv = vec3(0.0, 1.0, 0.0);
      tu = length(fwidth(n)) > 0.01 ? (abs(n.x) > abs(n.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)) : normalize(vec3(-n.z, 0.0, n.x));
    } else if (abs(up) < 0.9) { tu = normalize(vec3(-n.z, 0.0, n.x)); tv = cross(tu, n); }
    vec2 uv = vec2(dot(vWP, tu), dot(vWP, tv));
    float fw = max(length(dFdx(uv)), length(dFdy(uv)));
    float st = vX.z > 1.5 ? vX.z - 1.0 : 0.0, typ;
    if (st > 0.0 && vTag == 5.0 && abs(up) < 0.2) typ = mod(st, 16.0);
    else if (st > 0.0 && vTag == 7.0 && up > 0.2 && up < 0.82) typ = floor(st / 16.0) + 9.0;
    else if (vTag == 14.0) typ = 9.0; // (a bridge's painted steel, bridgePaint in 08b_models.js)
    else {
      typ = surfGuess(alb, up, m, kind1, sd);
      // (on a designed building, a part in a colour of its own, not its wall's or trim's, is painted unless it is
      // brick (a chimney), stone or concrete: a door, a garage door, shutters, an awning (too bright a red for
      // brick); sloping, it is always painted (an awning, a hood); a trim is brick, stone or concrete by its
      // colour, else painted)
      if (st > 0.0 && up > -0.2 && up < 0.82 && (up >= 0.2 || (typ != 1.0 && typ != 2.0 && typ != 3.0))) typ = 9.0;
    }
    styp = typ;
    if (typ > 0.5) {
      float sp2;
      alb = surfMat(typ, uv, alb, fw, sd, bh, sp2);
      spec = sp2;
      if (up < 0.2) alb = surfWeather(alb, uv, vWP.y, m > 0.5 ? vAux.y / max(vAux.z, 1.0) : -1.0, 0.35 + 0.65 * fract(sd * 3.3 + 0.17));
      bk = uTexQ > 1.5 ? (typ == 7.0 ? 0.3 : typ >= 10.0 ? 0.2 : 0.1) : 0.0;
    }
  }
  if (m == 4.0) { alb = mix(uPaint, vec3(0.1, 0.08, 0.06), uDmg); spec = 0.55 * (1.0 - dead) * (1.0 - uMatte); }
  else if (m == 12.0) { alb = mix(uStripe, vec3(0.1, 0.08, 0.06), uDmg); spec = 0.4; }
  else if (m == 3.0 && tx && abs(n.y) < 0.7) {
    // a building's window glass: the room behind it (blinds and curtains fit to the pane, glassUV in 08a_surf.js)
    // and the world reflected in it
    vec2 k = floor(vUV / 4.0), q = vUV - k * 4.0, S = floor(k / 64.0), cid = k - S * 64.0;
    float fu = max(fwidth(vWP.y), length(fwidth(vWP.xz)));
    float sdg = fract(vAux.w), sdr = floor(sdg * 1000.0 + 0.5);
    // (at night some rooms are lit: the building's own share, as its painted windows)
    vec3 Lw = max(S.x, S.y) < 45.0 ? winLight(cid + vec2(sdr, S.x * 3.0 + S.y), sdr, 0.3) * uNight * 1.15 : vec3(0.0);
    vec3 ge;
    glassLook(clamp(q, 0.0, 1.0), S, normalize(vec3(-n.z, 0.0, n.x)), n, vWP, cid + floor(sdg * 997.0), step(0.6, vX.y), Lw, fu, alb, ge);
    em += ge;
    spec = 1.2;
  }
  else if (m == 3.0) {
    vec3 v = normalize(uEye - vWP);
    float fr = pow(1.0 - abs(dot(n, v)), 2.5);
    alb = mix(vCol, uFogCol * 0.9, fr * 0.7) * (1.0 - dead * 0.8); spec = 1.4 * (1.0 - dead);
  }
  else if (m == 1.0) {
    float H = vAux.z, kind = floor(vAux.w), seed = fract(vAux.w), u = vAux.x, v = vAux.y;
    if (kind == 3.0) alb *= 0.9 + 0.1 * sin(u * 1.3);
    else if (kind >= 4.0) {
      // the landmark facades (FACADE in 08e_stl_kit.js): bay width and floor height, then the glass's share
      // of each cell across and up. 4 a glass curtain wall (the vertex colour is the glass, its mullions are a
      // paler version), 5 tall strips of glass between masonry piers, 6 horizontal ribbon windows, 7 punched
      // windows in masonry, 8 tall old windows in stone, 9 a fine office grid. Windows stop at the wall's top.
      vec4 P = kind == 4.0 ? vec4(9.0, 20.0, 0.07, 0.93) : kind == 5.0 ? vec4(11.0, 20.0, 0.36, 0.94) : kind == 6.0 ? vec4(8.0, 20.0, 0.04, 0.96)
        : kind == 7.0 ? vec4(13.0, 20.0, 0.3, 0.7) : kind == 8.0 ? vec4(17.0, 30.0, 0.3, 0.7) : vec4(10.0, 20.0, 0.18, 0.82);
      vec2 Hh = kind == 4.0 ? vec2(0.06, 0.97) : kind == 5.0 ? vec2(0.0, 1.0) : kind == 6.0 ? vec2(0.36, 0.86)
        : kind == 7.0 ? vec2(0.28, 0.82) : kind == 8.0 ? vec2(0.18, 0.84) : vec2(0.24, 0.8);
      vec2 g = vec2(u / P.x, v / P.y), cell = floor(g), f = fract(g), fw = dA / P.xy;
      float aa = clamp(1.0 - max(fw.x, fw.y) * 1.2, 0.0, 1.0);
      float win = band(f.x, P.z, P.w, fw.x) * band(f.y, Hh.x, Hh.y, fw.y) * step(v, H - 1.0);
      float cover = (P.w - P.z) * (Hh.y - Hh.x);
      float wv = mix(cover, win, aa);
      vec3 vv = normalize(uEye - vWP);
      float fr = pow(1.0 - abs(dot(n, vv)), 2.0);
      float sd = floor(seed * 1000.0 + 0.5);

      if (kind == 4.0) {
        // glass everywhere, a little uneven from pane to pane, catching the sky; the frame is the glass made paler
        float pane = 0.92 + 0.12 * hash12(cell + sd);
        vec3 gl0 = vCol * pane, fr0 = mix(vCol, vec3(0.78, 0.8, 0.82), 0.6);
        if (tx) {
          // (each pane a hair out of true, so the reflection breaks up from pane to pane, tinted by the glass)
          vec3 pn = normalize(n + 0.035 * (vec3(hash12(cell + sd + 1.0), hash12(cell + sd + 2.0), hash12(cell + sd + 3.0)) - 0.5));
          alb = mix(fr0, gl0 * 0.35, wv);
          em += glassRefl(pn, vWP) * mix(vec3(1.0), vCol / max(max(vCol.r, max(vCol.g, vCol.b)), 0.05), 0.45) * 1.25 * wv;
        } else alb = mix(fr0, mix(gl0, uFogCol * 0.85, fr * 0.6), wv);
        spec = 1.1 * wv;
      } else if (tx) {
        spec = 0.6 * wv;
        float sty = kind == 8.0 ? 2.0 : kind == 7.0 ? 0.0 : 1.0;
        alb = facadeDay(alb, f, vec4(P.x, P.y, P.z, P.w), Hh, cell, wv, aa, step(v, H - 1.0), sty, styp == 1.0 ? 1.0 : 0.0, sd, n, vWP, max(dA.x, dA.y), winLight(cell, sd, 0.34) * uNight * 1.25, bh, em);
      } else {
        vec3 gc = mix(vec3(0.1, 0.15, 0.21), uFogCol * 0.8, fr * 0.45);
        alb = mix(alb, gc, wv * (kind == 5.0 ? 0.9 : 0.85));
        // (strip windows read as glass from floor to floor, with a darker band where each floor's slab is)
        if (kind == 5.0) alb *= 1.0 - 0.25 * band(f.y, 0.84, 1.0, fw.y) * win * aa;
        spec = max(spec * (1.0 - wv), 0.6 * wv); wmask = wv;
      }
      if (!tx || kind == 4.0) em += mix(vec3(1.0, 0.84, 0.56) * cover * occOf(0.34), winLight(cell, sd, 0.34) * win, aa) * uNight * 1.25;
    }
    else if (kind > 0.5) {
      float pw = kind == 2.0 ? 24.0 : 15.0, fh = kind == 2.0 ? 30.0 : 33.0;
      vec2 g = vec2(u / pw, v / fh), cell = floor(g), f = fract(g), fw = dA / vec2(pw, fh);
      float aa = clamp(1.0 - max(fw.x, fw.y) * 1.4, 0.0, 1.0);
      float w0 = kind == 2.0 ? 0.32 : 0.2, w1 = kind == 2.0 ? 0.68 : 0.8;
      float win = band(f.x, w0, w1, fw.x) * band(f.y, 0.3, 0.76, fw.y) * step(v, H - 10.0) * step(fh * 0.25, v);
      float cover = (w1 - w0) * 0.46;
      float wv = mix(cover, win, aa);
      if (!tx) { alb = mix(alb, vec3(0.13, 0.19, 0.26), wv * 0.62); wmask = wv; }
      // (the seed is rounded first: it arrives interpolated, a hair different from pixel to pixel, and the hash
      // would turn that into lights flickering on and off across one window)
      float sd = floor(seed * 1000.0 + 0.5);
      float dOcc = kind == 2.0 ? 0.5 : 0.38;
      em = mix(vec3(1.0, 0.82, 0.52) * cover * occOf(dOcc), winLight(cell, sd, dOcc) * win, aa) * uNight * 1.3;
      spec = max(spec * (1.0 - wv), 0.25 * wv);
      if (tx) { em = vec3(0.0); alb = facadeDay(alb, f, vec4(pw, fh, w0, w1), vec2(0.3, 0.76), cell, wv, aa, step(v, H - 10.0) * step(fh * 0.25, v),
        kind == 2.0 ? 0.0 : 1.0, styp == 1.0 ? 1.0 : 0.0, sd, n, vWP, max(dA.x, dA.y), winLight(cell, sd, dOcc) * uNight * 1.3, bh, em); }
    }
  }
  else if (m == 2.0) { em = vCol * (0.12 + uNight * 1.7); }
  else if (m == 5.0) { em = vec3(1.0, 0.95, 0.82) * (0.25 + uNight * 1.5) * (1.0 - dead); alb = vec3(0.85); }
  else if (m == 6.0) { alb = vec3(0.35, 0.05, 0.05); em = vec3(1.0, 0.1, 0.06) * (uBrake * 1.4 + uNight * 0.55) * (1.0 - dead); }
  else if (m == 7.0) { alb = vec3(0.4, 0.05, 0.05); em = vec3(1.0, 0.12, 0.1) * step(0.5, uSiren) * step(uSiren, 1.5) * 1.8; }
  else if (m == 8.0) { alb = vec3(0.06, 0.1, 0.35); em = vec3(0.2, 0.35, 1.0) * step(1.5, uSiren) * 1.8; }
  else if (m == 9.0 || m == 15.0) {
    // crates map 0..1 onto one cell of the sprite texture; signs already point into the sign texture
    alb = textureLod(uTex, m == 15.0 ? vUV : mix(uUVR.xy, uUVR.zw, vUV), 0.0).rgb;
    if (m == 15.0) em = alb * uNight * 0.55;
  }
  else if (m == 13.0) {
    float r = sin(length(vWP.xz - vAux.xy) * 0.5 - uTime * 4.0);
    alb = vec3(0.29, 0.62, 0.74) * (0.95 + 0.08 * r); spec = 1.6;
  }
  else if (m == 16.0) { em = vCol * (0.6 + uNight); }
  else if (m == 18.0) {
    // a tank's track (08v_tank.js): vUV.x runs along the track (units), vUV.y across it (0 to 1). Each shoe is
    // 1.62 units long (PITCH in 08v_tank.js): a rubber pad split down the middle, a dark gap at each joint, and steel end connectors at
    // both edges over the joints. The pattern slides along as far as this side's track has run (uTrk), and
    // smears into its average colour as it blurs with speed.
    bool rt = vAux.z > 0.0;
    float run = rt ? uTrk.y : uTrk.x, blur = rt ? uTrk.w : uTrk.z, P = 1.62;
    float f = fract((vUV.x + run) / P), v = vUV.y, fw = max(fwidth(vUV.x) / P, 1e-3);
    float joint = 1.0 - band(f, 0.06, 0.94, fw);
    float edge = 1.0 - band(v, 0.13, 0.87, 0.02);
    float mid = 1.0 - band(abs(v - 0.5), 0.035, 1.0, 0.02);
    float conn = edge * (1.0 - band(abs(f - 0.5), 0.0, 0.32, fw));
    vec3 pad = vCol * (0.95 - 0.4 * mid), steel = vec3(0.44, 0.42, 0.39), gap = vCol * 0.3;
    vec3 c0 = mix(mix(pad, steel * 0.75, edge), steel, conn);
    c0 = mix(c0, gap, joint * (1.0 - edge * 0.5));
    vec3 avg = mix(vCol * 0.82, steel * 0.8, 0.26);
    alb = mix(c0, avg, clamp(blur + fw * 1.5, 0.0, 1.0)); spec = 0.15 + 0.35 * conn;
  }
  // chain-link fence (08z_fill.js): vUV is in units along the fence and up it. A diamond mesh of galvanised wire
  // 2.6 units across; between the wires it is see-through (the pixel is left out). Far away, where the wires are
  // finer than a pixel, a share of the pixels is kept in a fixed scatter, so it fades to a light haze instead
  // of shimmering
  else if (m == 19.0) {
    vec2 q = vUV / 2.6;
    float a = abs(fract(q.x + q.y + 0.5) - 0.5), b = abs(fract(q.x - q.y + 0.5) - 0.5), fw = max(fwidth(q.x + q.y), 1e-4);
    float wire = 1.0 - smoothstep(0.05, 0.05 + fw * 1.2, min(a, b));
    float cov = mix(wire, 0.24, clamp(fw * 3.0 - 0.25, 0.0, 1.0));
    if (cov < hash12(floor(gl_FragCoord.xy))) discard;
    spec = 0.5;
  }
  // the Gateway Arch's steel at night, lit silver from the floodlights in the ground at its feet: brightest low down
  else if (m == 17.0) { em = vec3(0.74, 0.77, 0.84) * uNight * (0.1 + 0.26 * exp(-vWP.y / 320.0)); spec = 0.9; }
  // a neon tube (NEON in 08dc_own.js): its colour glowing by day, blazing at night
  else if (m == 21.0) { alb = vCol * 0.45; em = vCol * (1.05 + uNight * 1.9); }
  // see-through glass (material 20, drawn last with blending): tinted, with the sky and the sun mirrored in it,
  // more of a mirror at a glancing angle
  else if (m == 20.0) { spec = 2.2; }
  if (dead > 0.5 && m != 3.0) alb = mix(alb, vec3(0.16, 0.15, 0.14), 0.8);
  // a nuke's damage (GLSL_NK, 08zo_ruin.js): the crater swallows everything in it (it has its own mesh), whatever
  // stands in the fireball's reach is gone, the flash chars what faces it, the blast leaves soot and dust, the broken
  // tops of buildings are rubble with embers glowing in it for minutes, and the power is out for miles
  float nkPow = 1.0;
  vec3 nkEm = vec3(0.0); // (embers: they glow whether or not the power is on)
  if (uNkMode > 0.5) for (int i = 0; i < 4; i++) {
    vec4 N = uNk[i];
    if (N.w < 0.0) continue;
    vec2 dv = vWP.xz - N.xy; float d = length(dv);
    if (d > NK_R4) continue;
    if (d < NK_RR - 2.0) discard;
    float s = nkSince(N, d);
    if (d < NK_R0 && s > 0.0 && (uNkMode != 1.0 || vTag == 12.0 || vWP.y > 1.0)) discard;
    nkPow = 0.0;
    float nz = vnoise(vWP.xz * 0.05 + vec2(vWP.y * 0.03, 0.0));
    vec3 soot = vec3(0.07, 0.062, 0.055) * (0.7 + 0.6 * nz);
    if (uNkMode == 3.0) {
      // a tree or lamp: leaves scorched brown by the flash, bark and paint charred
      float b = vNkB * (0.6 + 0.4 * nz);
      alb = m == 14.0 ? mix(alb, mix(vec3(0.36, 0.22, 0.08), vec3(0.1, 0.07, 0.04), b), clamp(b * 1.6, 0.0, 1.0)) : mix(alb, soot, b * 0.85);
      continue;
    }
    vec3 toB = normalize(vec3(N.x, N.z + 500.0, N.y) - vWP);
    float th = (1.0 - smoothstep(NK_R0, NK_RT, d)) * smoothstep(-0.1, 0.6, dot(n, toB)) * clamp(N.w * 4.0, 0.0, 1.0);
    float bl = s > 0.0 ? 1.0 - smoothstep(NK_R1, NK_R3 * 1.15, d) : 0.0;
    // (whatever is left low down in the fireball's reach is burnt black)
    alb = mix(alb, soot, clamp(th * (0.72 + 0.28 * nz) + bl * 0.5 + (1.0 - smoothstep(NK_R0, NK_R1, d)) * 0.5, 0.0, 0.95));
    spec *= 1.0 - max(th, bl);
    // (broken glass and dark rooms where the windows were)
    if (s > 0.0 && d < NK_R4 && m == 3.0) alb *= 0.35;
    // the broken top of a building that came down: rubble, with embers in it
    float rb = vNkCut < 1e4 ? smoothstep(vNkCut - 9.0, vNkCut - 2.0, vWP.y) : 0.0;
    if (rb > 0.0) {
      float g = vnoise(vWP.xz * 0.35 + vec2(vWP.y * 0.2, 1.7));
      vec3 rc = mix(vec3(0.44, 0.41, 0.38), vec3(0.1, 0.09, 0.08), smoothstep(0.3, 0.7, g)) * (0.75 + 0.5 * vnoise(vWP.xz * 1.3));
      alb = mix(alb, rc, rb); spec *= 1.0 - rb;
      float emb = smoothstep(0.74, 0.9, vnoise(vWP.xz * 0.11 + vec2(vWP.y * 0.07, uTime * 0.04))) * rb * exp(-max(s - 4.0, 0.0) / 420.0) * step(d, NK_R2);
      nkEm += vec3(1.0, 0.34, 0.07) * emb * (0.12 + 2.6 * uNight) * (0.75 + 0.25 * sin(uTime * 3.1 + vWP.x * 0.2));
    }
  }
  // rubble (08zo_ruin.js): embers glowing in it close in, fading over minutes
  if (vTag == 13.0) {
    vec4 N = uNk[int(vAux.y + 0.5)];
    float s = N.w - vAux.x, emb = smoothstep(0.76, 0.9, vnoise(vWP.xz * 0.13 + vec2(vWP.y * 0.09, uTime * 0.04))) * vAux.w * exp(-max(s - 4.0, 0.0) / 420.0);
    nkEm += vec3(1.0, 0.34, 0.07) * emb * (0.12 + 2.6 * uNight) * (0.75 + 0.25 * sin(uTime * 2.7 + vWP.z * 0.2));
  }
  float sh = shadowAt(vWP, n);
  if (uRoom.w > 0.0) sh *= 0.3; // (indoors the sun comes in only through the windows: most of it is shut out)
  if (bk > 0.0) n = gHOn > 0.5 && wmask < 0.01 && bh < 1.2 ? surfTilt(n, tu, tv, bk) : surfBump(n, vWP, bh * (1.0 - wmask), bk);
  vec3 c = m == 10.0 ? alb : lit(alb, n, vWP, spec, sh);
  c += alb * uRoom.rgb * uRoom.w * (0.72 + 0.28 * n.y);
  c += em * nkPow + nkEm + alb * uGlow;
  float oa = 1.0;
  if (m == 20.0) {
    vec3 v = normalize(uEye - vWP), r = reflect(-v, n);
    float fr = pow(1.0 - abs(dot(n, v)), 3.0);
    vec3 sky = mix(uAmbGnd * 1.3, mix(uFogCol, uFogSun, 0.35) * 1.05, clamp(r.y * 2.0 + 0.6, 0.0, 1.0));
    c = mix(c * 0.5, sky, 0.25 + 0.6 * fr) + uSunCol * pow(max(dot(r, uSunDir), 0.0), 120.0) * 1.5 * sh;
    oa = clamp(0.14 + 0.72 * fr, 0.1, 0.86);
  }
  o = vec4(fogged(c, vWP), oa);
}`;
// depth only, for the sun's shadow map
const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNorm;
layout(location=2) in vec4 aCol;
layout(location=4) in vec4 aAux;
uniform mat4 uVP, uModel;
uniform float uRotor;
uniform vec2 uGun;
${GLSL_NK_V}
#ifdef INST
layout(location=5) in vec4 iP;
layout(location=6) in vec4 iS;
#endif
void main() {
#ifdef INST
  vec3 p = aPos * vec3(iS.x, iS.y, iS.z > 0.0 ? iS.z : iS.x);
  float ic = cos(iP.w), is = sin(iP.w);
  p = vec3(p.x * ic + p.z * is, p.y, -p.x * is + p.z * ic);
  // (a nuke's damage casts its shadow too: GLSL_NK_V)
  if (uNkMode == 3.0) nkProp(p, iP.xz, floor(aCol.a * 255.0 + 0.5) == 14.0 ? 1.0 : 0.0);
  vec3 w = p + iP.xyz;
  if (uNkMode == 2.0) nkBring(w, iP.xz, fract(iS.w * 7.13), iP.y);
  gl_Position = uVP * vec4(w, 1.0);
#else
  // (the tank's turret, part kind 2, and its gun, kind 10, cast their shadows where they point: see VS_MESH)
  vec3 p = aPos;
  float rk = floor(aNorm.w * 127.0 + 0.5);
  if (rk == 10.0) {
    vec2 q = vec2(p.x - uGun.y - aAux.x, p.y - aAux.y);
    float ce = cos(uGun.x), se = sin(uGun.x);
    p.xy = vec2(aAux.x + q.x * ce - q.y * se, aAux.y + q.x * se + q.y * ce);
  }
  if (rk == 2.0 || rk == 10.0) {
    vec2 c = rk == 2.0 ? aAux.xz : aAux.zw, r = p.xz - c;
    float cs = cos(uRotor), sn = sin(uRotor);
    p.xz = c + vec2(r.x * cs + r.y * sn, -r.x * sn + r.y * cs);
  }
  vec3 w = (uModel * vec4(p, 1.0)).xyz;
  if (uNkMode == 4.0 || (uNkMode == 1.0 && rk == 12.0)) nkBring(w, w.xz, 0.5, 0.0);
  else if (uNkMode == 1.0 && w.y > 1.0) {
    // (anything else standing in the fireball's reach, or in the crater, is gone: its shadow with it)
    for (int i = 0; i < 4; i++) { vec4 N = uNk[i]; float d = length(w.xz - N.xy); if (N.w >= 0.0 && (d < NK_RR || (d < NK_R0 && nkSince(N, d) > 0.0))) w.y = -400.0; }
  }
  if (rk == 13.0) { vec4 N = uNk[int(aAux.y + 0.5)]; float k = clamp((N.w - aAux.x) / 1.2, 0.0, 1.0); w.y = mix(aAux.z - 3.0, w.y, k * k * (3.0 - 2.0 * k)); }
  gl_Position = uVP * vec4(w, 1.0);
#endif
}`;
const withInst = src => src.replace('#version 300 es', '#version 300 es\n#define INST');
const FS_DEPTH = `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(1.0); }`;
// the ground and rooftops, textured with the baked city map tiles
const VS_GROUND = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNorm;
uniform mat4 uVP;
uniform vec4 uRect;
out vec3 vWP; out vec2 vUV; out vec3 vN;
void main() { vWP = aPos; vN = aNorm.xyz; vUV = (aPos.xz - uRect.xy) / uRect.zw; gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS_GROUND = `#version 300 es
precision highp float;
${GLSL_LIGHT}
in vec3 vWP; in vec2 vUV; in vec3 vN;
uniform sampler2D uTex;
uniform float uSea;
uniform vec3 uSeaCol, uSkyRefl;
// <river>
uniform vec4 uPools[3];
// </river>
${GLSL_NK}
out vec4 o;
void main() {
  vec4 t = uSea > 0.5 ? vec4(uSeaCol, 0.5) : texture(uTex, vUV);
  // fully clear texels are a hole in the ground (the open cutting of a sunken road)
  if (t.a < 0.2) discard;
  float water = clamp((1.0 - t.a) * 2.0, 0.0, 1.0);
  vec3 alb = t.rgb, n = normalize(vN);
  // a nuke (GLSL_NK, 08zo_ruin.js): the crater is a hole here, filled by its own mesh; round it the ground is fused to
  // dark glass close in, charred black further out and scorched brown by the flash beyond, with streaks running out
  // from ground zero, and grey ash settles over it once the dust comes down
  for (int i = 0; i < 4; i++) {
    vec4 N = uNk[i];
    if (N.w < 0.0) continue;
    vec2 dv = vWP.xz - N.xy; float dn = length(dv);
    if (dn < NK_RR - 3.0) discard;
    if (dn > NK_RT * 1.15 || water > 0.6) continue;
    float st = vnoise(vec2(atan(dv.y, dv.x) * 70.0, dn * 0.002)), nz = vnoise(vWP.xz * 0.02), k = clamp(N.w * 3.0, 0.0, 1.0);
    float gl0 = 1.0 - smoothstep(NK_RR, NK_R0, dn + (st - 0.5) * 300.0);
    float ch = 1.0 - smoothstep(NK_R1 * 0.9, NK_R2 + 300.0 * st, dn + (nz - 0.5) * 400.0);
    float sc = 1.0 - smoothstep(NK_R2, NK_RT, dn + (nz - 0.5) * 900.0);
    vec3 a2 = mix(alb, alb * vec3(0.6, 0.48, 0.34) + vec3(0.04, 0.03, 0.01), sc * (0.55 + 0.45 * nz));
    a2 = mix(a2, vec3(0.085, 0.072, 0.06) * (0.7 + 0.6 * st), ch * (0.88 + 0.12 * st));
    a2 = mix(a2, vec3(0.06, 0.075, 0.06) + vec3(0.05, 0.08, 0.04) * vnoise(vWP.xz * 0.3), gl0);
    a2 = mix(a2, vec3(0.3, 0.28, 0.26) * (0.8 + 0.4 * nz), (1.0 - smoothstep(NK_R0, NK_R2, dn)) * smoothstep(6.0, 40.0, N.w) * 0.35);
    alb = mix(alb, a2, k);
  }
  float d = distance(vWP, uEye);
  // a river's bank and bed (02c_river.js): the ground here goes down under the water, which is drawn over it on its
  // own (FS_WATER). The bank above the water is sand and mud with stones in it, darker and wetter toward the water;
  // under it, silt, darker the deeper; where the map's own paint says water but the ground is still up (the lip of
  // the bank), sand
  // <river>
  float dep = -vWP.y;
  // (a stone basin or pool full to the brim at the ground's level, Forest Park's: still water, drawn here)
  bool pool = false;
  for (int i = 0; i < 3; i++) { vec4 R = uPools[i]; if (vWP.x > R.x && vWP.x < R.z && vWP.z > R.y && vWP.z < R.w) pool = true; }
  if (pool && dep < 0.5) {
    float sh0 = shadowAt(vWP, n);
    vec3 c0 = lit(alb, n, vWP, 0.0, sh0);
    if (water > 0.01) {
      vec2 q = vWP.xz; float tm = uTime;
      vec2 g = vec2(0.05, 0.03) * cos(q.x * 0.05 + q.y * 0.03 + tm * 1.1) + vec2(-0.03, 0.06) * cos(-q.x * 0.03 + q.y * 0.06 + tm * 1.5);
      vec3 wn = normalize(vec3(-g.x * 1.5, 1.0, -g.y * 1.5)), v = normalize(uEye - vWP), h = normalize(v + uSunDir);
      float fr = 0.03 + 0.97 * pow(1.0 - max(dot(wn, v), 0.0), 5.0);
      vec3 w = mix(c0, uSkyRefl, clamp(fr * 0.85, 0.0, 0.9)) + uSunCol * pow(max(dot(wn, h), 0.0), 300.0) * 2.0 * sh0 + lmAt(vWP) * 0.25 * alb;
      c0 = mix(c0, w, water);
    }
    o = vec4(fogged(c0, vWP), 1.0); return;
  }
  if (water > 0.3 || dep > 0.5) {
    float nz = vnoise(vWP.xz * 0.11), nz2 = vnoise(vWP.xz * 0.6), wl = ${(-RIVER.WL).toFixed(1)};
    vec3 sand = mix(vec3(0.62, 0.55, 0.42), vec3(0.5, 0.44, 0.34), nz), mud = mix(vec3(0.36, 0.31, 0.24), vec3(0.28, 0.25, 0.2), nz2);
    vec3 bank = mix(sand, mud, smoothstep(2.0, wl, dep));
    bank = mix(bank, vec3(0.42, 0.41, 0.39) * (0.8 + 0.4 * nz2), smoothstep(0.72, 0.8, vnoise(vWP.xz * 0.22)) * (1.0 - smoothstep(wl, wl + 6.0, dep))); // (stones)
    vec3 silt = mix(vec3(0.24, 0.22, 0.17), vec3(0.12, 0.12, 0.1), smoothstep(wl, 70.0, dep)) * (0.85 + 0.3 * nz);
    alb = mix(bank, silt, smoothstep(wl - 1.0, wl + 4.0, dep));
    if (dep <= 0.5 && water <= 0.3) alb = mix(t.rgb, bank, smoothstep(0.5, 3.0, dep)); // (the land's own paint fades into the bank)
    water = 0.0;
  }
  // </river>
  if (water < 0.98) { float dn = 1.0 - smoothstep(110.0, 420.0, d); alb *= 1.0 + (vnoise(vWP.xz * 0.42) - 0.5) * 0.15 * dn * (1.0 - water); }
  float sh = shadowAt(vWP, n);
  vec3 c = lit(alb, n, vWP, 0.0, sh);
  o = vec4(fogged(c, vWP), 1.0);
}`;
// the ground's shader without the rivers' banks and Forest Park's pools (the parts between the river markers), for a
// graphics card that turns the full one down (glTry)
const FS_GROUND_PLAIN = FS_GROUND.replace(/\/\/ <river>[\s\S]*?\/\/ <\/river>\n?/g, '');
// the rivers' and lakes' surface (02c_river.js, drawWater in 08d_render.js): the ground's own patches drawn again
// flat at the water's level, uWL, over the banks and the bed (aPos.y is the bed's height there). It takes the map's
// own water colour, moves with waves, mirrors the sky by Fresnel and glints in the sun; it is clear where it is
// shallow (the bed and anything in the water show through) and opaque further out, with a pale line where it laps
// the bank. The sea round the map (uSea) is deep.
const VS_WATER = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP;
uniform vec4 uRect;
uniform float uWL, uSea;
out vec3 vWP; out vec2 vUV; out float vBed;
void main() { vBed = uSea > 0.5 ? -300.0 : aPos.y; vWP = vec3(aPos.x, uWL, aPos.z); vUV = (aPos.xz - uRect.xy) / uRect.zw; gl_Position = uVP * vec4(vWP, 1.0); }`;
const FS_WATER = `#version 300 es
precision highp float;
${GLSL_LIGHT}
${GLSL_NK}
in vec3 vWP; in vec2 vUV; in float vBed;
uniform sampler2D uTex;
uniform float uSea, uWL;
uniform vec3 uSeaCol, uSkyRefl;
out vec4 o;
void main() {
  vec4 t = uSea > 0.5 ? vec4(uSeaCol, 0.5) : texture(uTex, vUV);
  float depth = uWL - vBed;
  // (a hole in the ground, a sunken road's cut, has no water in it; nor has land, unless it is well under: the path
  // of a footbridge over a lake; nor a nuke's crater)
  if (t.a < 0.2 || depth <= 0.0 || (t.a > 0.75 && depth < 2.0)) discard;
  for (int i = 0; i < 4; i++) if (uNk[i].w >= 0.0 && distance(vWP.xz, uNk[i].xy) < NK_RR) discard;
  vec3 alb = t.a > 0.75 ? uSeaCol : t.rgb;
  vec2 q = vWP.xz; float tm = uTime;
  vec2 g = vec2(0.031, 0.017) * cos(q.x * 0.031 + q.y * 0.017 + tm * 0.9) + vec2(-0.012, 0.041) * cos(-q.x * 0.012 + q.y * 0.041 + tm * 1.25)
    + vec2(0.07, -0.05) * cos(q.x * 0.07 - q.y * 0.05 + tm * 2.1) * 0.45 + vec2(0.11, 0.09) * cos(q.x * 0.11 + q.y * 0.09 - tm * 2.9) * 0.2;
  vec3 wn = normalize(vec3(-g.x * 5.0, 1.0, -g.y * 5.0)), n = vec3(0.0, 1.0, 0.0);
  float sh = shadowAt(vWP, n);
  vec3 c = lit(alb, n, vWP, 0.0, sh);
  vec3 v = normalize(uEye - vWP);
  float fr = 0.03 + 0.97 * pow(1.0 - max(dot(wn, v), 0.0), 5.0);
  vec3 w = mix(c, uSkyRefl, clamp(fr * 0.75, 0.0, 0.85));
  // the sun's glint: sparkles off small ripples riding on the swell (faded out with distance, where a pixel spans
  // several ripples and they would shimmer), and a broad soft sheen off the swell itself, the sun's path far off
  float rk = 1.0 - smoothstep(0.25, 1.1, length(fwidth(q)));
  vec2 r = vec2(0.6, 0.35) * cos(q.x * 0.6 + q.y * 0.35 + tm * 3.7) + vec2(-0.3, 0.7) * cos(-q.x * 0.3 + q.y * 0.7 + tm * 4.3)
    + vec2(0.9, -0.5) * cos(q.x * 0.9 - q.y * 0.5 + tm * 5.1) * 0.6 + vec2(0.45, 1.1) * cos(q.x * 0.45 + q.y * 1.1 - tm * 4.7) * 0.5;
  vec3 rn = normalize(wn + vec3(-r.x, 0.0, -r.y) * 0.09 * rk);
  vec3 h = normalize(v + uSunDir);
  w += uSunCol * (pow(max(dot(rn, h), 0.0), 700.0) * 2.6 * rk * rk + pow(max(dot(wn, h), 0.0), 60.0) * 0.32) * sh;
  w += lmAt(vWP) * 0.25 * alb;
  // (a pale line of foam where it laps the bank, moving with the waves)
  float foam = (1.0 - smoothstep(0.0, 1.6, depth)) * (0.55 + 0.45 * sin(tm * 2.0 + q.x * 0.08 + q.y * 0.05));
  w = mix(w, vec3(0.82, 0.8, 0.74) * (0.5 + 0.5 * sh), foam * 0.5);
  float a = mix(0.32, 0.95, smoothstep(0.0, 22.0, depth)) + fr * 0.25;
  o = vec4(fogged(w, vWP), clamp(a + foam * 0.3, 0.0, 1.0));
}`;
// sky dome drawn as one triangle over the whole screen
const VS_SKY = `#version 300 es
layout(location=0) in vec2 aP;
out vec2 vP;
void main() { vP = aP; gl_Position = vec4(aP, 0.9999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec2 vP;
uniform vec3 uRight, uUp, uFwd, uZen, uHor, uSunDir, uSunGlow, uTint, uFogSun, uSunSky;
uniform vec3 uMid, uMidSun, uCShade, uCShadeSun, uCLit, uCCore, uCity, uCityDir, uMoonDir;
uniform vec2 uTan;
uniform float uStars, uTime, uClouds, uCloudAmt, uSunDisc, uMoonVis;
uniform vec2 uIR;
out vec4 o;
float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * n2(p); p = p * 2.03 + vec2(13.1, 7.7); a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(uFwd + vP.x * uTan.x * uRight + vP.y * uTan.y * uUp);
  float e = max(d.y, 0.0), sd = dot(d, uSunSky), toward = pow(max(sd, 0.0), 3.0);
  // the horizon is the haze colour (warm toward the sun), rising through the middle of the sky to the zenith;
  // all of it set by the time of day (the day's keyframes in 08d_render.js)
  vec3 hor = mix(uHor, uFogSun, toward);
  vec3 mid = mix(uMid, uMidSun, pow(max(sd, 0.0), 2.0));
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.16, e));
  c = mix(c, uZen, smoothstep(0.1, 0.62, e));
  // at night the city's lights glow orange low over the horizon, most toward downtown
  float cityDir = 0.55 + 0.45 * max(dot(normalize(vec3(d.x, 0.0, d.z)), uCityDir), 0.0);
  c += uCity * exp(-e * 9.0) * cityDir;
  // the sun: a bright disc, a tight glare and a wide glow (none once it is down)
  float s = max(sd, 0.0);
  c += uSunGlow * (pow(s, 900.0) * 4.0 + pow(s, 90.0) * 0.4 + pow(s, 9.0) * 0.2) * mix(0.35, 1.0, uSunDisc);
  c = mix(c, vec3(1.0, 0.96, 0.84), smoothstep(0.99955, 0.99975, sd) * uSunDisc);
  // stars, twinkling a little, fewer near the horizon where the haze and the city's glow hide them
  if (uStars > 0.01 && d.y > 0.02) {
    vec3 g = floor(d * 300.0), r = h3(g) > 0.9962 ? vec3(1.0) : vec3(0.0);
    float tw = 0.65 + 0.35 * sin(uTime * (1.5 + h3(g + 3.0) * 3.0) + h3(g + 7.0) * 30.0), b = 0.35 + 0.65 * h3(g + 1.0);
    vec3 sc = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.78), h3(g + 5.0));
    c += r * sc * b * tw * uStars * smoothstep(0.02, 0.25, d.y);
  }
  // the moon: a pale disc with a soft halo
  float md = dot(d, uMoonDir);
  if (uMoonVis > 0.01) {
    c += vec3(0.32, 0.36, 0.46) * (pow(max(md, 0.0), 120.0) * 0.22 + pow(max(md, 0.0), 8.0) * 0.035) * uMoonVis;
    float disc = smoothstep(0.99975, 0.99988, md);
    float shade = 0.82 + 0.18 * n2(vec2(dot(d, uRight), dot(d, uUp)) * 900.0);
    c = mix(c, vec3(0.82, 0.85, 0.9) * shade, disc * uMoonVis);
  }
  // cloud: streaks on the sunset, a fuller field of cumulus by day, dark at night with the city's glow on their
  // undersides; lit on the side toward the sun and shaded away from it, thinning toward the zenith
  // (uClouds is 0 on slow graphics, where the sky is left clear)
  if (uClouds > 0.5 && d.y > 0.0 && uCloudAmt > 0.01) {
    vec2 q = d.xz / (d.y + 0.12);
    vec2 p = vec2(q.x * 0.7 + q.y * 0.3, q.y * 2.2 - q.x * 0.4) * 0.9 + vec2(uTime * 0.006, 0.0);
    vec2 pp = q * 1.4 + vec2(uTime * 0.004, uTime * 0.0015);
    float f = mix(fbm(pp), fbm(p), smoothstep(0.7, 1.0, uCloudAmt));
    float lo = mix(0.62, 0.48, uCloudAmt);
    float den = smoothstep(lo, lo + 0.3, f) * smoothstep(0.0, 0.07, e) * (1.0 - smoothstep(0.38, 0.85, e));
    vec3 shade = mix(uCShade, uCShadeSun, smoothstep(-0.2, 0.8, sd));
    vec3 lit = mix(uCLit, uCCore, pow(s, 6.0));
    float edge = 1.0 - smoothstep(lo + 0.07, lo + 0.37, f);
    vec3 cc = mix(shade, lit, clamp(toward * 1.4 + edge * 0.45 * (0.3 + toward), 0.0, 1.0));
    cc += uCity * 0.7 * cityDir * (1.0 - smoothstep(0.0, 0.5, e));
    c = mix(c, cc, den * 0.88);
  }
  o = vec4(uIR.x > 0.5 ? vec3(0.04 + 0.08 * (1.0 - e)) : c * uTint, 1.0); // (to the infrared sensor the sky is cold)
}`;
// ---------- post-processing: the scene is drawn into a texture, then finished in a few full-screen passes ----------
const VS_POST = `#version 300 es
layout(location=0) in vec2 aP;
out vec2 vUV;
void main() { vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
// keeps only the bright parts (the sun, glints, lit signs), at a smaller size
const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uPx; uniform float uThr;
out vec4 o;
void main() {
  vec3 c = vec3(0.0);
  for (int k = 0; k < 4; k++) { vec2 off = vec2(float(k % 2) - 0.5, float(k / 2) - 0.5) * uPx; c += texture(uTex, vUV + off).rgb; }
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(uThr, uThr + 0.22, l), 1.0);
}`;
// a soft blur one way at a time
const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uDir;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUV).rgb * 0.227;
  c += (texture(uTex, vUV + uDir * 1.38).rgb + texture(uTex, vUV - uDir * 1.38).rgb) * 0.316;
  c += (texture(uTex, vUV + uDir * 3.23).rgb + texture(uTex, vUV - uDir * 3.23).rgb) * 0.07;
  o = vec4(c, 1.0);
}`;
// the finish: speed blur, glow, sun rays, a gentle film curve, colour grading, vignette and grain
const FS_FINAL = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex, uBloom, uBright;
uniform vec2 uSun; uniform float uSunVis, uSpeed, uTime, uAspect, uBloomK, uWarm, uNight, uSat, uCon;
uniform vec3 uRayCol;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 dc = vUV - 0.5;
  float r = length(dc * vec2(uAspect, 1.0));
  // speed: the edges of the picture stretch away from the middle, with a little colour fringing
  float amt = uSpeed * 0.055 * smoothstep(0.12, 0.75, r);
  vec3 c = vec3(0.0);
  for (int k = 0; k < 8; k++) {
    float t = float(k) / 7.0;
    vec2 uv = vUV - dc * amt * t;
    c.r += texture(uTex, uv + dc * amt * 0.12).r; c.g += texture(uTex, uv).g; c.b += texture(uTex, uv - dc * amt * 0.12).b;
  }
  c /= 8.0;
  c += texture(uBloom, vUV).rgb * uBloomK;
  // rays from the sun through gaps between buildings
  if (uSunVis > 0.01) {
    vec2 dir = (uSun - vUV) / 24.0;
    vec2 uv = vUV; float w = 1.0; vec3 acc = vec3(0.0);
    for (int k = 0; k < 24; k++) { uv += dir; acc += texture(uBright, uv).rgb * w; w *= 0.94; }
    c += acc / 24.0 * uRayCol * uSunVis * 0.9;
  }
  // a film-like shoulder so the brightest light rolls off instead of clipping
  vec3 hi = max(c - 0.78, 0.0);
  c = min(c, 0.78) + 0.22 * (1.0 - exp(-hi / 0.22));
  // grading: a touch more colour and contrast, warm highlights and cool, violet shadows
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uCon + 0.5;
  // (uWarm is 1 at sunset; by day the grade is nearly neutral, at night the shadows go blue and deep while the
  // lights keep their colour)
  c += (vec3(-0.012, -0.004, 0.03) * (1.0 - smoothstep(0.0, 0.5, l)) + vec3(0.03, 0.008, -0.025) * smoothstep(0.45, 1.0, l)) * uWarm;
  c += vec3(-0.01, 0.0, 0.025) * (1.0 - smoothstep(0.0, 0.3, l)) * uNight;
  // vignette, deeper at speed, and a faint grain
  c *= 1.0 - (0.26 + uSpeed * 0.18) * smoothstep(0.35, 1.0, r);
  c += (hash(vUV * 911.0 + uTime) - 0.5) * 0.018;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
// Sprites: billboards, flat ground decals, ground lines and camera-facing lines, drawn from one
// instance buffer. Modes: 0 billboard, 1 flat on the ground, 2 ground line, 3 camera-facing line, 4 upright billboard.
const VS_SPR = `#version 300 es
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iA;
layout(location=2) in vec4 iB;
layout(location=3) in vec4 iS;
layout(location=4) in vec4 iCol;
layout(location=5) in vec4 iUV;
uniform mat4 uVP;
uniform vec3 uRight, uUp, uEye;
out vec2 vUV; out vec4 vCol; out vec3 vWP;
void main() {
  float mode = iA.w, r = iB.w, cs = cos(r), sn = sin(r);
  vec2 sc = aC * iS.xy, c = vec2(sc.x * cs - sc.y * sn, sc.x * sn + sc.y * cs);
  vec3 p;
  if (mode < 0.5) p = iA.xyz + uRight * c.x + uUp * c.y;
  else if (mode < 1.5) p = iA.xyz + vec3(c.x, 0.0, c.y);
  else if (mode < 2.5) {
    vec3 dir = iB.xyz - iA.xyz; float l = length(dir); dir = l > 0.0 ? dir / l : vec3(1.0, 0.0, 0.0);
    vec3 side = normalize(cross(dir, vec3(0.0, 1.0, 0.0)) + vec3(1e-5));
    p = mix(iA.xyz, iB.xyz, aC.x * 0.5 + 0.5) + side * aC.y * iS.x;
  } else if (mode < 3.5) {
    vec3 dir = iB.xyz - iA.xyz, mid = mix(iA.xyz, iB.xyz, aC.x * 0.5 + 0.5);
    vec3 side = normalize(cross(dir, mid - uEye) + vec3(1e-5));
    p = mid + side * aC.y * iS.x;
  } else {
    vec3 tw = uEye - iA.xyz; tw.y = 0.0; tw = normalize(tw + vec3(1e-5));
    vec3 rt = vec3(tw.z, 0.0, -tw.x);
    p = iA.xyz + rt * aC.x * iS.x + vec3(0.0, (aC.y * 0.5 + 0.5) * iS.y, 0.0);
  }
  vUV = mix(iUV.xy, iUV.zw, aC * 0.5 + 0.5); vCol = iCol; vWP = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS_SPR = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vCol; in vec3 vWP;
uniform sampler2D uTex;
uniform vec3 uEye, uFogCol;
uniform vec2 uFog;
uniform float uAdd;
out vec4 o;
void main() {
  vec4 t = texture(uTex, vUV) * vCol;
  float f = 1.0 - smoothstep(uFog.x, uFog.y, distance(vWP, uEye));
  if (uAdd > 0.5) o = vec4(t.rgb * t.a * f, 0.0);
  else o = vec4(mix(uFogCol, t.rgb, f), t.a * mix(0.4, 1.0, f));
}`;
// ---------- the explosions' fire and smoke (06c_fx.js) ----------
// Each puff is a camera-facing square whose shape is a ball of churning noise (its edge boils as it ages), lit as a
// round cloud would be: bright on the sun's side, dark underneath, glowing from inside with its own fire while hot.
// Its heat runs from white-hot through orange and deep red to cold smoke. Sprite slots: iA position, iB.w turn,
// iS size, seed and kind (0 fire, 1 dust, 2 smoke, 3 ember), iCol heat, alpha and age. Drawn with premultiplied
// alpha, so hot fire glows through while cool smoke hides what is behind it.
const VS_FX = `#version 300 es
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iA;
layout(location=2) in vec4 iB;
layout(location=3) in vec4 iS;
layout(location=4) in vec4 iCol;
uniform mat4 uVP;
uniform vec3 uRight, uUp;
out vec2 vQ; out vec4 vP; out float vAge; out vec3 vWP;
void main() {
  float r = iB.w, cs = cos(r), sn = sin(r);
  vec2 c = vec2(aC.x * cs - aC.y * sn, aC.x * sn + aC.y * cs) * iS.x;
  vec3 p = iA.xyz + uRight * c.x + uUp * c.y;
  vQ = aC; vP = vec4(iCol.x, iCol.y, iS.z, iS.w); vAge = iCol.z; vWP = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS_FX = `#version 300 es
precision highp float;
in vec2 vQ; in vec4 vP; in float vAge; in vec3 vWP;
uniform vec3 uRight, uUp, uFwd, uEye, uFogCol, uSunDir, uSunCol, uAmbSky, uAmbGnd;
uniform vec2 uFog;
out vec4 o;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * nn(p); p = p * 2.07 + vec2(5.3, 1.7); a *= 0.5; } return s; }
void main() {
  float heat = vP.x, alpha = vP.y, seed = vP.z, kind = vP.w, r = length(vQ);
  if (r > 1.0) discard;
  vec2 q = vQ * 1.7 + vec2(seed * 31.7, seed * 17.3);
  float n = fb(q + vec2(vAge * 0.35, -vAge * 0.55)), n2 = fb(q * 2.3 - vAge * 0.9);
  // (lumpy and see-through toward its edge, so overlapping puffs read as one billowing mass)
  float dens = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.95) * (0.55 + 0.45 * smoothstep(0.25, 0.75, n2));
  if (dens < 0.01) discard;
  // a ball's normal, made lumpy by the noise, turned into the world to light it
  vec3 nv = normalize(vec3(vQ * 0.85 + (vec2(n2, n) - 0.5) * 0.7, sqrt(max(0.06, 1.0 - r * r))));
  vec3 N = normalize(uRight * nv.x + uUp * nv.y - uFwd * nv.z);
  float lit = max(dot(N, uSunDir), 0.0);
  vec3 base = kind < 0.5 ? vec3(0.22, 0.19, 0.17) : kind < 1.5 ? vec3(0.58, 0.5, 0.4) : vec3(0.27, 0.25, 0.235);
  vec3 col = base * (mix(uAmbGnd, uAmbSky, N.y * 0.5 + 0.5) * 1.15 + uSunCol * lit * 0.95);
  // fire: hottest in a puff's middle and where the noise is thick
  float h = clamp(heat * (1.15 - r * 0.55) * (0.6 + 0.8 * n2), 0.0, 1.6);
  vec3 fire = h > 1.0 ? mix(vec3(1.0, 0.64, 0.22), vec3(1.0, 0.96, 0.82), clamp((h - 1.0) * 2.0, 0.0, 1.0)) : mix(vec3(0.32, 0.05, 0.01), vec3(1.0, 0.62, 0.2), smoothstep(0.12, 1.0, h));
  vec3 em = fire * smoothstep(0.04, 0.55, h) * (1.7 + 1.8 * h);
  // smoke still over the fire glows orange from beneath
  em += vec3(1.0, 0.42, 0.12) * heat * 0.3 * (1.0 - N.y * 0.6);
  float a = dens * alpha, hot = smoothstep(0.35, 1.05, h);
  vec3 c = col * (1.0 - hot * 0.85) + em;
  float f = 1.0 - smoothstep(uFog.x, uFog.y, distance(vWP, uEye));
  c = mix(uFogCol, c, f);
  o = vec4(c * a, a * (1.0 - hot * 0.5) * mix(0.4, 1.0, f));
}`;
// ---------- far lights (Stupid far render distance, at night): every street lamp in the region as a glowing point ----------
// One point per working lamp (drawFarLights in 08d_render.js), a few pixels across however far off, so the whole
// city's grid of lights shows to the horizon. Near ones fade out, where the lamp itself and its light on the street
// take over.
const VS_FARL = `#version 300 es
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aC;
uniform mat4 uVP;
uniform vec3 uEye;
uniform float uPx, uTime;
uniform vec2 uFog;
uniform vec4 uNk[4]; // (a nuke's blasts: no power out to NK_R4, GLSL_NK)
out vec3 vC; out float vA;
void main() {
  vec4 c = uVP * vec4(aP.xyz, 1.0);
  float d = distance(aP.xyz, uEye), on = 1.0;
  for (int i = 0; i < 4; i++) if (uNk[i].w >= 0.0 && distance(aP.xz, uNk[i].xy) < ${NKR.R4.toFixed(1)}) on = 0.0;
  gl_Position = c;
  gl_PointSize = clamp(uPx * 46.0 / max(d, 1.0), 2.6, 9.0);
  float fl = aC.w > 0.5 ? step(0.25, fract(sin(floor(uTime * 9.0) + aP.x) * 43758.5)) : 1.0;
  vC = aC.rgb; vA = smoothstep(700.0, 1500.0, d) * (1.0 - smoothstep(uFog.x, uFog.y, d) * 0.85) * fl * on;
}`;
const FS_FARL = `#version 300 es
precision highp float;
in vec3 vC; in float vA;
uniform float uNight;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
  if (r > 1.0) discard;
  // (a solid bright middle and a soft halo, so a light far off is still a clear point)
  float k = (smoothstep(1.0, 0.0, r) * 0.55 + smoothstep(0.35, 0.0, r) * 1.6) * vA * uNight;
  o = vec4(vC * k * 1.5, 0.0);
}`;
// ---------- the fighter's afterburner plumes (08u_fighter_render.js) ----------
// Each plume is a strip along its axis turned to face the camera round that axis, so from any side it shows the
// plume's full silhouette, and the fragment shader works out how much hot gas the eye looks through at each point:
// a round plume of radius r(s) along its length s, whose thickness through is sqrt(1 - y^2) across it. Inside it: a
// white-hot core leaving the nozzle, an orange body cooling to red at the tip, a faint blue-violet edge at the
// nozzle lip, a row of shock diamonds (the bright Mach discs where the jet's pressure overshoots), and turbulence
// streaming back along it, all flickering. Drawn adding light, so it glows against everything behind it.
// Slots (SpriteList): iA nozzle exit, iB the vector to the plume's tip, iS radius, strength, seed, end-on weight.
const VS_AB = `#version 300 es
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iA;
layout(location=2) in vec4 iB;
layout(location=3) in vec4 iS;
uniform mat4 uVP;
uniform vec3 uEye;
out float vS; out float vQ; out vec4 vP; out vec3 vWP;
void main() {
  vec3 A = iA.xyz, V = iB.xyz, D = normalize(V);
  float s = mix(-0.05, 1.0, aC.x * 0.5 + 0.5);
  vec3 P = A + V * s, E = normalize(uEye - P);
  vec3 side = cross(D, E); float sl = length(side);
  side = sl > 1e-4 ? side / sl : normalize(cross(D, vec3(0.0, 1.0, 0.0)));
  float hw = iS.x * 1.7;
  P += side * aC.y * hw;
  vS = s; vQ = aC.y * 1.7; vP = iS; vWP = P;
  gl_Position = uVP * vec4(P, 1.0);
}`;
const FS_AB = `#version 300 es
precision highp float;
in float vS; in float vQ; in vec4 vP; in vec3 vWP;
uniform float uTime;
uniform vec3 uEye;
uniform vec2 uFog;
out vec4 o;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float a = 0.5, t = 0.0; for (int k = 0; k < 4; k++) { t += a * nn(p); p = p * 2.03 + vec2(3.1, 7.7); a *= 0.5; } return t; }
void main() {
  float s = vS, k = vP.y, seed = vP.z, sideW = vP.w;
  // turbulence streaming back down the plume, faster near the nozzle
  float n = fb(vec2(s * 7.0 - uTime * 11.0, vQ * 1.6 + seed * 13.0)), n2 = fb(vec2(s * 17.0 - uTime * 23.0, vQ * 3.1 - seed * 7.0));
  // the plume's radius along it: leaving the nozzle, swelling a little, then narrowing to a ragged tip
  float r = mix(1.0, 1.22, smoothstep(0.0, 0.22, s)) * (1.0 - pow(clamp(s, 0.0, 1.0), 1.7)) * (1.0 + (n - 0.5) * (0.25 + 0.6 * s));
  if (s < 0.0) r = 1.0 + s * 4.0;
  float y = vQ / max(r, 0.02);
  if (abs(y) > 1.25 || r <= 0.0) discard;
  // (soft, ragged edges: a hot gas, not a tube)
  float thick = sqrt(max(0.0, 1.0 - y * y)) * smoothstep(1.0, 0.45 - n2 * 0.25, abs(y)), halo = smoothstep(1.25, 0.6, abs(y)) * 0.18;
  // the core: white-hot as it leaves, gone a third of the way back
  float rc = 0.58 * (1.0 - s * 2.2);
  float core = rc > 0.0 ? smoothstep(rc, rc * 0.25, abs(vQ)) * mix(1.0, 0.45, smoothstep(0.03, 0.12, s)) : 0.0;
  // shock diamonds: bright lozenges spaced down the core, each fainter and a little further apart
  float dia = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i), sk = 0.06 + fi * 0.082 * (1.0 + fi * 0.1), w = 0.6 * (1.0 - sk * 1.2);
    float d = abs(s - sk) / 0.026 + abs(vQ) / max(w, 0.05);
    dia += (1.0 - smoothstep(0.35, 1.0, d)) * (1.0 - fi * 0.15);
  }
  float flick = 0.72 + 0.56 * n, fade = 1.0 - smoothstep(0.45, 1.0, s), start = smoothstep(-0.05, 0.02, s);
  // its colour: yellow-white near the nozzle and in the core, orange through the body, red and dim at the tip,
  // blue-violet at the edge right by the nozzle lip
  float heat = clamp(1.0 - s * 1.5 + core * 0.6, 0.0, 1.0);
  vec3 body = mix(vec3(0.95, 0.22, 0.05), vec3(1.0, 0.62, 0.2), smoothstep(0.1, 0.8, heat));
  body = mix(body, vec3(0.42, 0.36, 1.0), smoothstep(0.55, 1.0, abs(y)) * (1.0 - smoothstep(0.0, 0.3, s)) * 0.8);
  vec3 col = body * (thick * flick * fade * 0.75 + halo * fade)
           + vec3(1.0, 0.92, 0.72) * core * 1.5 * (0.85 + 0.3 * n2)
           + vec3(1.0, 0.9, 0.7) * dia * 1.8 * (0.85 + 0.3 * n2);
  col *= start * k * (1.0 - sideW);
  float f = 1.0 - smoothstep(uFog.x, uFog.y, distance(vWP, uEye));
  // (it also hides a little of what is behind it, so by day the flame keeps its colour instead of washing to white)
  float a = clamp((thick * fade * 0.45 + core * 0.5 + dia * 0.3) * start * k * (1.0 - sideW), 0.0, 0.8);
  o = vec4(col * f, a * f);
}`;
// (people: VS_PED and FS_PED are in 08y_people.js)
// see-through light columns (the route's destination, 09c_nav.js)
const VS_BEAM = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP;
uniform vec4 uB;
out float vH; out vec3 vWP; out vec3 vN;
void main() { vec3 p = vec3(aPos.x * uB.w, aPos.y * uB.y, aPos.z * uB.w) + vec3(uB.x, 0.0, uB.z); vH = aPos.y; vWP = p; vN = vec3(aPos.x, 0.0, aPos.z); gl_Position = uVP * vec4(p, 1.0); }`;
const FS_BEAM = `#version 300 es
precision highp float;
in float vH; in vec3 vWP; in vec3 vN;
uniform vec3 uCol, uEye;
uniform float uA;
uniform vec2 uFog;
out vec4 o;
void main() {
  vec3 v = normalize(uEye - vWP);
  float edge = 1.0 - abs(dot(normalize(vN), normalize(vec3(v.x, 0.0, v.z))));
  float a = pow(1.0 - vH, 1.6) * (0.35 + edge * 0.65) * uA * (1.0 - smoothstep(uFog.x, uFog.y * 1.6, distance(vWP, uEye)));
  o = vec4(uCol * a, 0.0);
}`;

// ---------- mesh building ----------
// One vertex is 44 bytes: position (3 floats), normal (4 signed bytes, the 4th marks turning parts),
// colour (4 bytes, the 4th is the material), uv (2 floats) and four extra floats.
class MeshB {
  constructor(cap) { this.cap = 0; this.n = 0; this.ni = 0; this.idx = new Uint32Array(64); this.alloc(cap || 256); }
  alloc(cap) {
    const buf = new ArrayBuffer(cap * 44), f = new Float32Array(buf);
    // copy raw bytes: copying as floats could change the packed normal and colour bytes
    if (this.buf) new Uint8Array(buf).set(new Uint8Array(this.buf, 0, this.n * 44));
    this.buf = buf; this.f = f; this.b = new Int8Array(buf); this.u = new Uint8Array(buf); this.cap = cap;
  }
  v(x, y, z, nx, ny, nz, c, mat, uu, vv, a0, a1, a2, a3, rk) {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const o = this.n * 11, ob = o * 4, f = this.f;
    f[o] = x; f[o + 1] = y; f[o + 2] = z;
    // (part kind: 1 to 4 turning parts; 5, 6, 7 a building's wall, trim and roof colour; this.tag sets one for
    // everything written until it changes)
    this.b[ob + 12] = Math.round(nx * 127); this.b[ob + 13] = Math.round(ny * 127); this.b[ob + 14] = Math.round(nz * 127); this.b[ob + 15] = rk || this.tag || 0;
    this.u[ob + 16] = c[0]; this.u[ob + 17] = c[1]; this.u[ob + 18] = c[2]; this.u[ob + 19] = mat || 0;
    f[o + 5] = uu || 0; f[o + 6] = vv || 0; f[o + 7] = a0 || 0; f[o + 8] = a1 || 0; f[o + 9] = a2 || 0; f[o + 10] = a3 || 0;
    return this.n++;
  }
  i3(a, b, c) {
    if (this.ni + 3 > this.idx.length) { const g = new Uint32Array(this.idx.length * 2); g.set(this.idx); this.idx = g; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  // a flat quad, corners counter-clockwise seen from the front; uv runs 0..1 unless given
  quad(p0, p1, p2, p3, c, mat, aux, uvs, rk) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const U = uvs || [0, 1, 1, 1, 1, 0, 0, 0], A = aux || [0, 0, 0, 0];
    const k = this.v(p0[0], p0[1], p0[2], nx, ny, nz, c, mat, U[0], U[1], A[0], A[1], A[2], A[3], rk);
    this.v(p1[0], p1[1], p1[2], nx, ny, nz, c, mat, U[2], U[3], A[0], A[1], A[2], A[3], rk);
    this.v(p2[0], p2[1], p2[2], nx, ny, nz, c, mat, U[4], U[5], A[0], A[1], A[2], A[3], rk);
    this.v(p3[0], p3[1], p3[2], nx, ny, nz, c, mat, U[6], U[7], A[0], A[1], A[2], A[3], rk);
    this.i3(k, k + 1, k + 2); this.i3(k, k + 2, k + 3);
    return k;
  }
  tri(p0, p1, p2, c, mat, aux) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const A = aux || [0, 0, 0, 0];
    const k = this.v(p0[0], p0[1], p0[2], nx, ny, nz, c, mat, 0, 0, A[0], A[1], A[2], A[3]);
    this.v(p1[0], p1[1], p1[2], nx, ny, nz, c, mat, 0, 0, A[0], A[1], A[2], A[3]);
    this.v(p2[0], p2[1], p2[2], nx, ny, nz, c, mat, 0, 0, A[0], A[1], A[2], A[3]);
    this.i3(k, k + 1, k + 2);
  }
  // a box between two corners; cols is one colour or [top, sides, bottom]; skip leaves out faces by name
  box(x0, y0, z0, x1, y1, z1, cols, mat, skip, rk, piv) {
    const top = Array.isArray(cols[0]) ? cols[0] : cols, side = Array.isArray(cols[0]) ? cols[1] : cols, bot = Array.isArray(cols[0]) ? (cols[2] || cols[1]) : cols;
    const s = skip || '', A = piv ? [piv[0], piv[1], piv[2], 0] : null;
    if (!s.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, mat, A, null, rk);
    if (!s.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], bot, mat, A, null, rk);
    if (!s.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side, mat, A, null, rk);
    if (!s.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side, mat, A, null, rk);
    if (!s.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side, mat, A, null, rk);
    if (!s.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], side, mat, A, null, rk);
  }
  // eight-corner solid: b and t are bottom and top corners, counter-clockwise seen from above.
  // faceCols: [side0, side1, side2, side3, top] (side k runs from corner k to k+1); mats likewise
  hull(b, t, faceCols, mats) {
    for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; this.quad(b[k], b[k1], t[k1], t[k], faceCols[k], mats[k]); }
    this.quad(t[0], t[1], t[2], t[3], faceCols[4], mats[4]);
  }
  // an upright or sideways cylinder: axis 'y' or 'z' (local), centre and radius
  cyl(cx, cy, cz, r, len, axis, sides, c, mat, caps, rk, piv) {
    const A = piv ? [piv[0], piv[1], piv[2], 0] : [0, 0, 0, 0];
    const P = (k, s) => {
      const an = k / sides * TAU, a = Math.cos(an) * r, b = Math.sin(an) * r;
      return axis === 'y' ? [cx + a, cy + s * len, cz + b] : [cx + a, cy + b, cz + s * len];
    };
    for (let k = 0; k < sides; k++) {
      const p0 = P(k, 0), p1 = P(k + 1, 0), p2 = P(k + 1, 1), p3 = P(k, 1);
      if (axis === 'y') this.quad(p1, p0, p3, p2, c, mat, A, null, rk); else this.quad(p0, p1, p2, p3, c, mat, A, null, rk);
    }
    if (caps) {
      for (const s of [0, 1]) {
        const ctr = axis === 'y' ? [cx, cy + s * len, cz] : [cx, cy, cz + s * len], nz = s ? 1 : -1;
        for (let k = 0; k < sides; k++) {
          const p0 = P(k, s), p1 = P(k + 1, s);
          const tri = (s === 0) === (axis === 'y') ? [ctr, p0, p1] : [ctr, p1, p0];
          const k0 = this.n;
          const nn = axis === 'y' ? [0, nz, 0] : [0, 0, nz];
          for (const p of tri) this.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], caps === true ? c : caps, mat, 0, 0, A[0], A[1], A[2], A[3], rk);
          this.i3(k0, k0 + 1, k0 + 2);
        }
      }
    }
  }
  // a smooth low-poly ball (icosahedron), stretched by rx, ry, rz; shade darkens the underside
  ball(cx, cy, cz, rx, ry, rz, c, mat, aux, jitter) {
    const t = (1 + Math.sqrt(5)) / 2;
    const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const k0 = this.n, A = aux || [0, 0, 0, 0];
    V.forEach((p, k) => {
      const l = Math.hypot(p[0], p[1], p[2]), j = jitter ? 1 + (hash2(k + cx * 0.1, cz * 0.1) - 0.5) * jitter : 1;
      const nx = p[0] / l, ny = p[1] / l, nz = p[2] / l, sh = 0.78 + 0.22 * (ny * 0.5 + 0.5);
      this.v(cx + nx * rx * j, cy + ny * ry * j, cz + nz * rz * j, nx, ny, nz, [c[0] * sh, c[1] * sh, c[2] * sh], mat, 0, 0, A[0], A[1], A[2], A[3]);
    });
    for (const f of F) this.i3(k0 + f[0], k0 + f[1], k0 + f[2]);
  }
  // uploads to the GPU; returns { vao, count, vbo, ibo }
  upload() {
    const vbo = gl.createBuffer(), ibo = gl.createBuffer(), vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(this.buf, 0, this.n * 44), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 44, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 44, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 44, 20);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 44, 28);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.subarray(0, this.ni), gl.STATIC_DRAW);
    if (this.inst) {
      // (11 floats a copy for trees and lamps; the city's buildings carry 20, with two more colours and their night,
      // instStride 80)
      const st = this.instStride || 44;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, st, 0); gl.vertexAttribDivisor(5, 1);
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, st, 16); gl.vertexAttribDivisor(6, 1);
      gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 3, gl.FLOAT, false, st, 32); gl.vertexAttribDivisor(7, 1);
      if (st > 44) {
        gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 3, gl.FLOAT, false, st, 44); gl.vertexAttribDivisor(8, 1);
        gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 3, gl.FLOAT, false, st, 56); gl.vertexAttribDivisor(9, 1);
        gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 3, gl.FLOAT, false, st, 68); gl.vertexAttribDivisor(10, 1);
      }
    }
    gl.bindVertexArray(null);
    return { vao, vbo, ibo, count: this.ni };
  }
}
const rgb3 = hex => hex2rgb(hex);
const shadeRGB = (c, m) => [Math.min(255, c[0] * m), Math.min(255, c[1] * m), Math.min(255, c[2] * m)];
