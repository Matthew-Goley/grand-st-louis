// ---------- building materials, painted by the shader ----------
// Every wall and roof of a building is drawn in one flat colour; the mesh shader (FS_MESH in 08_gl.js) turns that
// colour into a material here, with no image files: brick, limestone, concrete, siding, stucco, concrete block,
// corrugated metal, smooth paint, and on roofs asphalt shingles, clay tile, standing-seam metal and flat membrane
// with gravel. Each is worked out from the point's place on the wall (u along it, v up it, in world units, so a
// brick is the same size on every building) and adds its own small bumps (mortar joints, board laps, ribs), which
// the sunlight picks out. Then weathering: soft dirty patches, rain streaks running down from the top, grime
// splashed up from the ground. Far off, where a pattern is finer than a pixel, it fades to its average colour, so
// nothing shimmers.
//
// Which material: a copy of a designed building (08k_bld_kit.js) is told by bldSurf (its wall and roof material
// worked out from its area, its colours and its own seed) through the instance's last float; anything else (the
// real landmarks, St. Charles's buildings, trims) is guessed from its colour and which way it faces.
// The Building textures setting (SETTINGS.tex, uTexQ): 0 off, 1 the patterns, 2 with their bumps,
// 3 with the weathering and fine grain, 4 with everything (window detail, edge wear).
// Codes (SMAT): walls 1 brick, 2 stone, 3 concrete, 4 siding, 5 stucco, 6 concrete block, 7 corrugated metal,
// 8 dark metal, 9 smooth paint; roofs 10 shingles, 11 clay tile, 12 standing-seam metal, 13 flat.
const SMAT = { brick: 1, stone: 2, concrete: 3, siding: 4, stucco: 5, block: 6, metal: 7, dark: 8, paint: 9, shingle: 10, tile: 11, seam: 12, flat: 13 };
const GLSL_SURF = `
uniform float uSurf, uTexQ;
// a hash and value noise that keep working far from the map's corner (the cell is wrapped before hashing)
float sh1(vec2 p) { p = mod(p, 1009.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sn(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sh1(i), sh1(i + vec2(1.0, 0.0)), u.x), mix(sh1(i + vec2(0.0, 1.0)), sh1(i + vec2(1.0, 1.0)), u.x), u.y);
}
float sfbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * sn(p); p = p * 2.07 + vec2(13.7, 7.3); a *= 0.5; } return s / 0.9375; }
// the slope of a block pattern's surface (its height's gradient along u and v, per unit), worked out exactly for
// brick and stone (gHOn 1), so their joints are bevelled without the specks screen derivatives give
vec2 gH = vec2(0.0); float gHOn = 0.0;
// sets gH for blocks of size B with the point at f in its block: the face rises from the joints as
// smoothstep(a, b, distance to the nearest joint), scaled by k
void blockGrad(vec2 f, vec2 B, float a, float b, float k) {
  vec2 e = min(f, B - f);
  float d = min(e.x, e.y), t = clamp((d - a) / (b - a), 0.0, 1.0), dh = 6.0 * t * (1.0 - t) / (b - a) * k;
  gH = e.x < e.y ? vec2(f.x < B.x - f.x ? dh : -dh, 0.0) : vec2(0.0, f.y < B.y - f.y ? dh : -dh);
  gHOn = 1.0;
}
// how much of a detail of frequency fq (cycles a unit) can show at a pixel's footprint fw: 1 when it spans many
// pixels, 0 once it is finer than about two (it would only sparkle)
float sw(float fq, float fw) { return 1.0 - smoothstep(0.15, 0.45, fq * fw); }
// 1 inside a joint of half width w at distance d from its middle, softened over the pixel's footprint fw
float sJoint(float d, float w, float fw) { return 1.0 - smoothstep(w - fw * 0.5, w + fw * 0.5, d); }

// ---- walls: uv in units (u along the wall, v up), base the wall's colour, fw the pixel's size in units,
// sd the building's seed; h comes back as the surface's height (0 deep in a joint, 1 the face) ----
vec3 sBrick(vec2 uv, vec3 base, float fw, float sd, out float h) {
  const float BL = 2.05, BH = 0.68;
  float row = floor(uv.y / BH);
  // (now and then a building in common bond: every sixth course a row of headers, half as long)
  float hdr = step(0.55, fract(sd * 3.7)) * step(5.0, mod(row, 6.0));
  float bl = mix(BL, BL * 0.5, hdr);
  float x = uv.x / bl + 0.5 * mod(row, 2.0) + 0.25 * hdr;
  float col = floor(x);
  vec2 f = vec2(fract(x) * bl, fract(uv.y / BH) * BH), e = min(f, vec2(bl, BH) - f);
  float d = min(e.x, e.y);
  float mort = sJoint(d, 0.05, fw);
  vec2 id = vec2(col, row);
  float r = sh1(id + sd * 113.0), r2 = sh1(id + 31.7 + sd * 57.0), r3 = sh1(id + 7.3);
  float kb = sw(1.0 / BH, fw);
  // (a brick's own shade: a little lighter or darker, a few redder or browner, now and then a dark burnt one; a
  // wall's bricks are close in colour, so this stays small)
  vec3 bc = base * (1.0 + (0.16 * r - 0.08) * kb);
  bc *= mix(vec3(1.0), vec3(1.04, 0.96, 0.92), step(0.75, r2) * kb);
  bc *= mix(vec3(1.0), vec3(0.97, 0.99, 1.02), step(r2, 0.2) * kb);
  bc = mix(bc, bc * vec3(0.72, 0.68, 0.7), step(0.975, r3) * kb);
  float g = uTexQ > 2.5 ? sn(uv * vec2(4.0, 7.0) + id * 3.1) : 0.5;
  bc *= 1.0 + 0.16 * (g - 0.5) * sw(7.0, fw);
  vec3 mc = mix(vec3(0.64, 0.62, 0.58), base, 0.22);
  float k = 1.0 - sw(1.0 / BH, fw);
  h = smoothstep(0.03, 0.16, d) * (0.88 + 0.12 * g) * (1.0 - k);
  blockGrad(f, vec2(bl, BH), 0.03, 0.16, 1.0 - k);
  vec3 avg = base * 0.95 + (mc - base) * 0.13;
  return mix(mix(bc, mc, mort), avg, k);
}
vec3 sStone(vec2 uv, vec3 base, float fw, float sd, out float h) {
  const float CH = 3.6;
  float row = floor(uv.y / CH), rr = sh1(vec2(row, 3.0 + sd * 91.0));
  float BL = 5.5 + 4.5 * rr;
  float x = uv.x / BL + rr * 3.7, col = floor(x);
  vec2 f = vec2(fract(x) * BL, fract(uv.y / CH) * CH), e = min(f, vec2(BL, CH) - f);
  float d = min(e.x, e.y);
  float j = sJoint(d, 0.07, fw);
  vec2 id = vec2(col, row);
  float r = sh1(id + 7.0 + sd * 41.0);
  float g = sfbm(uv * 0.45 + id * 1.7);
  vec3 sc = base * (0.94 + 0.1 * r) * (0.93 + 0.14 * g);
  if (uTexQ > 2.5) sc *= 1.0 + 0.06 * (sn(uv * 2.2) - 0.5) * sw(2.2, fw);
  vec3 jc = base * 0.8;
  float k = 1.0 - sw(1.0 / CH, fw);
  h = smoothstep(0.04, 0.45, d) * (0.92 + 0.08 * g) * (1.0 - k);
  blockGrad(f, vec2(BL, CH), 0.04, 0.3, 1.0 - k);
  return mix(mix(sc, jc, j), base * (0.96 + 0.08 * g), k);
}
vec3 sConcrete(vec2 uv, vec3 base, float fw, float sd, out float h) {
  // poured in forms: panels 16 by 8 with fine joints, a tie hole every 4, mottled with the pour's layers
  vec2 P = vec2(16.0, 8.0), f = fract(uv / P) * P, e = min(f, P - f);
  float jn = sJoint(min(e.x, e.y), 0.05, fw);
  vec2 tq = (fract((uv - 2.0) / 4.0) - 0.5) * 4.0;
  float tie = sJoint(length(tq), 0.13, fw) * sw(3.0, fw);
  float m = sfbm(uv * 0.09 + sd * 7.0), l = sn(vec2(uv.x * 0.04, uv.y * 0.55));
  vec3 c = base * (0.88 + 0.2 * m) * (0.96 + 0.06 * l);
  if (uTexQ > 2.5) c *= 1.0 + 0.08 * (sn(uv * 1.7) - 0.5) * sw(1.7, fw);
  c *= 1.0 - 0.13 * jn - 0.25 * tie;
  h = (1.0 - jn * 0.5 - tie * 0.4) * sw(0.5, fw);
  return c;
}
vec3 sSiding(vec2 uv, vec3 base, float fw, float sd, out float h) {
  const float B = 1.3;
  float y = uv.y / B, row = floor(y), f = fract(y);
  float rr = sh1(vec2(row, sd * 17.0));
  // each board laps over the one below: thickest at its bottom edge, which throws a thin shadow line
  float lip = smoothstep(0.0, 0.1 + fw / B, f);
  float jl = 14.0 + 12.0 * rr, jx = fract(uv.x / jl + rr) * jl;
  float bj = sJoint(min(jx, jl - jx), 0.04, fw);
  vec3 c = base * (0.97 + 0.05 * rr) * mix(0.64, 1.0, lip) * (1.0 - 0.3 * bj);
  float k = 1.0 - sw(1.0 / B, fw);
  h = ((1.0 - f) * 0.7 + 0.3) * (1.0 - bj * 0.5) * (1.0 - k);
  return mix(c, base * 0.94, k);
}
vec3 sStucco(vec2 uv, vec3 base, float fw, float sd, out float h) {
  float n1 = sn(uv * 2.6 + sd * 5.0), n2 = sn(uv * 0.7 + 9.0), m = sfbm(uv * 0.07 + sd * 3.0);
  h = (n1 * 0.25 + n2 * 0.15) * sw(2.6, fw);
  return base * (0.93 + 0.12 * m) * (1.0 + 0.03 * (n1 - 0.5) * sw(1.3, fw));
}
vec3 sBlock(vec2 uv, vec3 base, float fw, float sd, out float h) {
  // painted concrete block: 3.5 by 1.75, running bond, the joints tooled concave under the same paint
  const vec2 S = vec2(3.5, 1.75);
  float row = floor(uv.y / S.y), x = uv.x / S.x + 0.5 * mod(row, 2.0);
  vec2 f = vec2(fract(x) * S.x, fract(uv.y / S.y) * S.y), e = min(f, S - f);
  float d = min(e.x, e.y), j = sJoint(d, 0.05, fw);
  float pit = uTexQ > 2.5 ? sn(uv * 2.5) : 0.5, k = 1.0 - sw(1.0 / S.y, fw);
  vec3 c = base * (1.0 + (0.06 * sh1(vec2(floor(x), row) + sd) - 0.03) * (1.0 - k)) * (1.0 + 0.06 * (pit - 0.5) * sw(2.5, fw)) * (1.0 - 0.18 * j);
  h = smoothstep(0.02, 0.14, d) * (0.9 + 0.1 * pit) * (1.0 - k);
  return mix(c, base * 0.96, k);
}
vec3 sMetal(vec2 uv, vec3 base, float fw, float sd, out float h) {
  // corrugated sheet: ribs every 1.6 running up the wall, laps every 12 across, rust bleeding down from the laps
  float s = sin(uv.x / 1.6 * 6.2832);
  float k = 1.0 - sw(1.0 / 1.6, fw);
  float lp = fract(uv.x / 12.0) * 12.0, lap = sJoint(min(lp, 12.0 - lp), 0.06, fw);
  vec3 c = base * (0.9 + 0.14 * sfbm(uv * vec2(0.05, 0.02) + sd * 9.0));
  float rs = sn(vec2(uv.x * 0.7, uv.y * 0.025 + sd * 13.0)) * (0.55 + 0.45 * sJoint(min(lp, 12.0 - lp), 1.2, 1.0));
  c = mix(c, vec3(0.4, 0.25, 0.15), smoothstep(0.6, 0.95, rs) * 0.4);
  c *= (1.0 - 0.25 * lap) * mix(1.0, 0.94 + 0.08 * s, 1.0 - k);
  h = (0.5 + 0.5 * s) * (1.0 - k);
  return c;
}
vec3 sPaint(vec2 uv, vec3 base, float fw, float sd, out float h) {
  float m = sfbm(uv * 0.05 + sd * 2.0), n = sn(uv * 1.1);
  h = n * 0.25 * sw(1.1, fw);
  return base * (0.96 + 0.07 * m);
}
// ---- roofs: u across the slope, v up it ----
vec3 sShingle(vec2 uv, vec3 base, float fw, float sd, out float h) {
  const float CH = 1.2, TW = 3.1;
  float row = floor(uv.y / CH), f = fract(uv.y / CH);
  float x = uv.x / TW + sh1(vec2(row, 3.0 + sd * 7.0)), col = floor(x), fx = fract(x) * TW;
  float r = sh1(vec2(col, row) + sd * 19.0);
  float k = 1.0 - sw(1.0 / CH, fw);
  vec3 c = base * (1.0 + (0.34 * r - 0.17) * (1.0 - k));
  if (uTexQ > 2.5) c *= 1.0 + (sn(uv * 3.0) - 0.5) * 0.18 * sw(3.0, fw);
  float edge = smoothstep(0.0, 0.12 + fw / CH, f);
  float gap = sJoint(min(fx, TW - fx), 0.05, fw);
  c *= mix(mix(0.58, 1.0, edge) * (1.0 - 0.45 * gap * (1.0 - f)), 0.9, k);
  // dark algae streaks down the slope, worse on some roofs
  float st = sfbm(vec2(uv.x * 0.22, uv.y * 0.035) + sd * 4.0);
  c *= 1.0 - 0.18 * smoothstep(0.55, 0.85, st) * (0.3 + 0.7 * fract(sd * 5.3));
  c *= 0.88 + 0.24 * sfbm(uv * 0.04 + sd * 9.0);
  h = ((1.0 - f) * 0.7 + 0.3) * (1.0 - gap * 0.6) * (1.0 - k);
  return c;
}
vec3 sTile(vec2 uv, vec3 base, float fw, float sd, out float h) {
  // barrel clay tile: rounded ribs down the slope every 1.9, a course every 1.5
  float s = abs(sin(uv.x / 1.9 * 3.14159)), row = floor(uv.y / 1.5), f = fract(uv.y / 1.5);
  float r = sh1(vec2(floor(uv.x / 1.9), row) + sd * 3.0);
  float k = 1.0 - sw(1.0 / 1.5, fw);
  vec3 c = base * (1.0 + (0.28 * r - 0.14) * (1.0 - k)) * mix(0.72 + 0.32 * s, 1.0, k) * mix(mix(0.7, 1.0, smoothstep(0.0, 0.12 + fw, f)), 1.0, k);
  c *= 0.92 + 0.14 * sfbm(uv * 0.08 + sd);
  h = (s * 0.7 + (1.0 - f) * 0.3) * (1.0 - k);
  return c;
}
vec3 sSeam(vec2 uv, vec3 base, float fw, float sd, out float h) {
  float P = 3.4, x = fract(uv.x / P) * P, seam = sJoint(min(x, P - x), 0.12, fw);
  vec3 c = base * (0.9 + 0.16 * sfbm(uv * vec2(0.08, 0.03) + sd * 6.0));
  c *= 1.0 + 0.18 * seam;
  h = seam * sw(0.5, fw);
  return c;
}
vec3 sFlat(vec2 uv, vec3 base, float fw, float sd, out float h) {
  // membrane or tar and gravel: patched, stained where water stood, walked over
  float m = sfbm(uv * 0.03 + sd * 3.0), m2 = sfbm(uv * 0.1 + 5.0);
  vec3 c = base * (0.8 + 0.36 * m);
  c *= 1.0 - 0.14 * smoothstep(0.55, 0.8, m2);
  float gk = sw(1.6, fw), gr = uTexQ > 2.5 ? sn(uv * 1.6) : 0.5;
  c *= 1.0 + (gr - 0.5) * 0.2 * gk;
  h = gr * gk * 0.5;
  return c;
}
// the material a colour most likely is, for anything not told: by its colour and which way it faces
float surfGuess(vec3 c, float up, float m, float kind, float sd) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), L = (mx + mn) * 0.5, S = (mx - mn) / max(mx, 0.01);
  bool warm = c.r >= c.g && c.g >= c.b * 0.85;
  if (up > 0.82) return 13.0;
  if (up < -0.2) return S < 0.13 ? 3.0 : 9.0; // (an underside: a soffit, a balcony, an overhang)
  if (up > 0.2) {
    if ((c.g > c.r && S > 0.15) || (c.b > c.r * 1.05 && S > 0.15)) return 12.0;
    if (warm && S > 0.45 && L > 0.3) return 11.0;
    return 10.0;
  }
  if (m > 0.5 && kind == 4.0) return 0.0;
  if (m > 0.5 && kind == 3.0 && S < 0.22) return fract(sd * 7.31) > 0.5 ? 7.0 : 6.0;
  if (L < 0.24) return 8.0;
  if (warm && S > 0.24 && S < 0.68 && L < 0.64 && c.r > c.g * 1.08) return 1.0;
  if (S < 0.13 && L < 0.6) return 3.0;
  if (m > 0.5 && kind == 2.0) return fract(sd * 7.7) < 0.72 ? 4.0 : 5.0;
  if (L > 0.86 && S < 0.12) return 9.0;
  if (L > 0.5 && S < 0.32) return 2.0;
  return 5.0;
}
// a material's colour at a point; t the code, uv its place in units, h its height and sp its shine come back
vec3 surfMat(float t, vec2 uv, vec3 base, float fw, float sd, out float h, out float sp) {
  h = 0.0; sp = 0.04;
  if (t == 1.0) return sBrick(uv, base, fw, sd, h);
  if (t == 2.0) { sp = 0.06; return sStone(uv, base, fw, sd, h); }
  if (t == 3.0) return sConcrete(uv, base, fw, sd, h);
  if (t == 4.0) { sp = 0.2; return sSiding(uv, base, fw, sd, h); }
  if (t == 5.0) return sStucco(uv, base, fw, sd, h);
  if (t == 6.0) { sp = 0.08; return sBlock(uv, base, fw, sd, h); }
  if (t == 7.0) { sp = 0.4; return sMetal(uv, base, fw, sd, h); }
  if (t == 8.0) { sp = 0.3; return sPaint(uv, base, fw, sd, h); }
  if (t == 9.0) { sp = 0.15; return sPaint(uv, base, fw, sd, h); }
  if (t == 10.0) return sShingle(uv, base, fw, sd, h);
  if (t == 11.0) { sp = 0.12; return sTile(uv, base, fw, sd, h); }
  if (t == 12.0) { sp = 0.5; return sSeam(uv, base, fw, sd, h); }
  if (t == 13.0) { sp = 0.06; return sFlat(uv, base, fw, sd, h); }
  return base;
}
// weathering on a wall: soft patches, rain streaks from the top (topK: how far up the wall, 0 to 1, or -1 not
// known), grime splashed up from the ground (y the height), amt how dirty this building is
vec3 surfWeather(vec3 c, vec2 uv, float y, float topK, float amt) {
  float b = sfbm(uv * 0.016 + amt * 7.0), b2 = sfbm(uv * 0.06 + 3.0 + amt);
  c *= (0.86 + 0.28 * b) * (0.95 + 0.1 * b2);
  if (uTexQ < 2.5) return c;
  float wob = sn(vec2(uv.x * 0.45, 1.7)) * 3.0;
  float s = sn(vec2(uv.x * 0.45, uv.y * 0.016 + wob));
  float top = topK >= 0.0 ? smoothstep(0.3, 1.0, topK) : 0.35;
  c *= 1.0 - amt * 0.24 * smoothstep(0.56, 0.9, s) * (0.35 + 0.65 * top);
  float g = exp(-max(y, 0.0) / 8.0);
  c = mix(c, c * vec3(0.6, 0.58, 0.55), g * amt * 0.65);
  return c;
}
// ---- windows ----
// the world reflected in a window: the sky, and below a ragged skyline the buildings and street across from it
// (it moves as you pass); how much shows grows toward a glancing look (Fresnel), never quite none by day
vec3 glassRefl(vec3 n, vec3 wp) {
  vec3 v = normalize(uEye - wp), r = reflect(-v, n);
  float F = 0.13 + 0.87 * pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float az = atan(r.z, r.x) * 1.2732 + 8.0;
  float line = 0.03 + 0.2 * sn(vec2(az * 3.0, 0.5)) * smoothstep(0.25, 0.6, sn(vec2(az * 0.8, 4.0)));
  float sk = smoothstep(line - 0.015, line + 0.015, r.y);
  vec3 skyC = mix(uFogCol * 1.05, uFogCol * vec3(0.5, 0.66, 1.0), clamp(r.y * 1.4, 0.0, 1.0));
  vec3 bld = mix(uAmbGnd * 0.7, uFogCol * 0.55, 0.45) * (0.55 + 0.6 * sn(vec2(az * 14.0, floor(r.y * 30.0))));
  return mix(bld, skyC, sk) * F;
}
// how much daylight reaches into a room (0 at night, about 1 at noon)
float dayIn() { return clamp(dot(uAmbSky, vec3(0.3, 0.5, 0.2)) * 1.6, 0.0, 1.0); }
// the room behind a window seen through it (interior mapping, at Ultra): q the place in the window (0..1), S
// its size, tu the way q.x runs along the wall, n out of the wall, cell which room, office 1 for an office (white
// walls, grey carpet, a lit ceiling grid) else a home. The ray from the eye goes on into a box behind the glass,
// wider and taller than the window, and whichever of its back wall, side walls, floor or ceiling it meets is
// what shows, darker the deeper it is; with a doorway, a picture or a cabinet against the back wall, a sofa or
// desk in front of it
vec3 roomView(vec2 q, vec2 S, vec3 tu, vec3 n, vec3 wp, vec2 cell, float office) {
  float r = sh1(cell + 11.3), r2 = sh1(cell + 4.1), r3 = sh1(cell + 8.8);
  vec3 v = normalize(wp - uEye);
  vec3 d = vec3(dot(v, tu), v.y, dot(v, n));
  d.z = min(d.z, -0.02);
  vec3 p = vec3(q.x * S.x, q.y * S.y, 0.0);
  float D = clamp(S.x * 2.2, 18.0, 34.0) * (0.8 + 0.4 * r3);
  float x0 = -S.x * (0.5 + 0.9 * r), x1 = S.x * (1.5 + 0.9 * r2), y0 = -min(S.y * 0.45, 9.0), y1 = S.y + min(S.y * 0.3, 6.0);
  float tx = d.x > 0.0 ? (x1 - p.x) / max(d.x, 1e-4) : (x0 - p.x) / min(d.x, -1e-4);
  float ty = d.y > 0.0 ? (y1 - p.y) / max(d.y, 1e-4) : (y0 - p.y) / min(d.y, -1e-4);
  float tz = -D / d.z, t = min(min(tx, ty), tz);
  vec3 h = p + d * t;
  vec3 wallC = office > 0.5 ? vec3(0.78, 0.78, 0.76) : mix(mix(vec3(0.8, 0.74, 0.62), vec3(0.62, 0.68, 0.7), step(0.6, r)), vec3(0.72, 0.6, 0.56), step(0.85, r));
  vec3 floorC = office > 0.5 ? vec3(0.3, 0.31, 0.33) : mix(vec3(0.36, 0.24, 0.15), vec3(0.5, 0.45, 0.38), step(0.7, r2));
  vec3 ceilC = vec3(0.88, 0.87, 0.85);
  vec3 c;
  float fy = h.y - y0;
  if (t == tz) {
    c = wallC;
    float mx = mix(x0, x1, 0.25 + 0.5 * r3);
    // a doorway into a darker room behind, or a picture on the wall, or a tall cabinet
    if (r2 < 0.35) c = mix(c, c * 0.25, step(abs(h.x - mx), 5.0) * step(fy, 21.0));
    else if (r2 < 0.7) c = mix(c, mix(vec3(0.25, 0.3, 0.35), vec3(0.6, 0.45, 0.3), r), step(abs(h.x - mx), 4.0) * step(abs(fy - 15.0), 3.0));
    else c = mix(c, vec3(0.3, 0.22, 0.15), step(abs(h.x - mx), 4.5) * step(fy, 18.0));
    // a sofa or a desk standing in front of the back wall
    c = mix(c, office > 0.5 ? vec3(0.42, 0.4, 0.37) : mix(vec3(0.35, 0.3, 0.42), vec3(0.45, 0.35, 0.25), r3), step(abs(h.x - mix(x0, x1, 0.6 - 0.3 * r)), 8.0) * step(fy, 7.0));
  } else if (t == ty) {
    c = d.y > 0.0 ? ceilC : floorC;
    if (d.y > 0.0 && office > 0.5) c = mix(c, vec3(1.25), step(0.82, fract(h.x / 9.0)) * step(0.7, fract(h.z / 7.0)));
  } else c = wallC * 0.82;
  // (the far parts are darker; a home's corners darker still)
  return c * mix(1.0, 0.4, clamp(-h.z / D, 0.0, 1.0)) * (office > 0.5 ? 1.0 : 0.85);
}
// the inside of a window: the room (a plain dark one below Ultra) and in front of it, now and then, blinds or
// curtains drawn part way or across. q the place in the window (0..1), sz its larger side
vec3 glassRoom(vec3 room, vec2 cell, vec2 q, float fw, float sz) {
  if (sz > 45.0) return room;
  float r = sh1(cell + 3.7), r2 = sh1(cell + 9.1), r3 = sh1(cell + 1.3);
  vec3 cc = mix(vec3(0.5, 0.46, 0.4), vec3(0.6, 0.59, 0.56), r3) * (0.7 + 0.3 * r);
  if (r2 > 0.78) {
    // a blind down to drop, its slats faintly showing
    float drop = 0.25 + 0.7 * fract(r3 * 7.1), cov = smoothstep(1.0 - drop - 0.01, 1.0 - drop + 0.01, q.y);
    room = mix(room, cc * (0.9 + 0.1 * sin(q.y * sz * 6.0) * sw(1.0, fw)), cov);
  } else if (r2 > 0.6) {
    // curtains drawn to each side, sometimes a valance across the top
    float o = 0.12 + 0.3 * fract(r3 * 5.3), cov = 1.0 - smoothstep(o - 0.02, o + 0.02, 0.5 - abs(q.x - 0.5));
    cov = max(cov, smoothstep(0.88, 0.9, q.y) * step(0.5, fract(r3 * 3.3)));
    room = mix(room, cc * mix(vec3(1.0), vec3(1.05, 0.9, 0.8), step(0.5, r)) * (0.85 + 0.15 * sin(q.x * sz * 1.3)), cov);
  }
  return room;
}
// what a pane of glass shows: alb its own colour and em what it gives off (the reflection, and the room behind
// it: by daylight, or at night lit by Lw, the room's light from winLight, black when it is dark)
void glassLook(vec2 q, vec2 S, vec3 tu, vec3 n, vec3 wp, vec2 cell, float office, vec3 Lw, float fw, out vec3 alb, out vec3 em) {
  em = glassRefl(n, wp);
  float sz = max(S.x, S.y);
  if (uTexQ > 3.5 && sz < 45.0) {
    vec3 room = roomView(q, S, tu, n, wp, cell, office);
    vec3 ins = glassRoom(room, cell, q, fw, sz);
    float lum = max(Lw.r, max(Lw.g, Lw.b));
    alb = vec3(0.012);
    em += ins * (0.42 * dayIn() + Lw * 1.25) + ins * step(0.01, lum) * 0.05;
  } else {
    float r = sh1(cell + 3.7);
    vec3 room = vec3(0.05, 0.052, 0.056) * (0.55 + 0.9 * r) * (0.75 + 0.45 * q.y);
    alb = glassRoom(room, cell, q, fw, sz);
    em += Lw * (0.6 + 0.6 * clamp(alb.r * 3.0, 0.0, 1.0));
  }
}
// a window painted on a wall, by day: q its place 0..1 across and up, S its size in units; style 0 a sash
// window (white or dark frame, a meeting rail), 1 an office window (thin dark aluminium frame and a transom),
// 2 an old tall window (two over two). Gives the albedo; em (the reflection and the room behind) and hh (the
// frame stands out from the glass) come back. Lw the room's light at night
vec3 winPaint(vec2 q, vec2 S, float style, vec2 cell, float sd, vec3 tu, vec3 n, vec3 wp, float fw, vec3 Lw, out float hh, out vec3 em) {
  vec2 e = min(q, 1.0 - q) * S;
  float de = min(e.x, e.y);
  float fwid = style == 1.0 ? 0.32 : 0.6;
  float frame = 1.0 - smoothstep(fwid - fw * 0.5, fwid + fw * 0.5, de);
  float bar = style == 1.0 ? sJoint(abs(q.y - 0.78) * S.y, 0.18, fw) : sJoint(abs(q.y - 0.52) * S.y, 0.32, fw);
  if (style == 2.0) bar = max(bar, sJoint(abs(q.x - 0.5) * S.x, 0.2, fw));
  float fk = max(frame, bar) * sw(1.0 / max(fwid * 2.0, 0.3), fw);
  vec3 fc = style == 1.0 ? mix(vec3(0.2, 0.21, 0.22), vec3(0.3, 0.25, 0.2), step(0.6, fract(sd * 3.9)))
    : mix(vec3(0.86, 0.85, 0.81), vec3(0.13, 0.12, 0.11), step(0.7, fract(sd * 5.1)));
  vec3 ga, ge;
  glassLook(q, S, tu, n, wp, cell + floor(sd * 997.0), style == 1.0 ? 1.0 : 0.0, Lw, fw, ga, ge);
  // (the glass sits back in its opening: the top and one side of it in the reveal's shadow)
  float rv = mix(0.6, 1.0, smoothstep(0.0, 1.2, (1.0 - q.y) * S.y)) * mix(0.75, 1.0, smoothstep(0.0, 0.9, q.x * S.x));
  em = ge * rv * (1.0 - fk);
  hh = fk * 0.6;
  return mix(ga * rv, fc, fk);
}
float sBand(float f, float a, float b, float w) { return clamp(min(f - a, b - f) / max(w, 1e-4) + 0.5, 0.0, 1.0); }
// a window cell of a painted facade by day: f the place in the cell (0..1), P (cell width, height in units, the
// window from x0 to x1 of it), Hh (the window from y0 to y1), wv how much of the pixel is window (its share when
// far), aa how sharp the cell is, rowOK whether this row has windows, style (as winPaint), brick 1 on a brick
// wall (a lintel of bricks on end over each window), Lw the room's light at night. Adds the sill under each
// window and its shadow, the window's reflection and room to em, the frames to bh
vec3 facadeDay(vec3 base, vec2 f, vec4 P, vec2 Hh, vec2 cell, float wv, float aa, float rowOK, float style, float brick, float sd, vec3 n, vec3 wp, float fu, vec3 Lw, inout float bh, inout vec3 em) {
  vec2 f2 = vec2(fu / P.x, fu / P.y);
  float wx = P.w - P.z, wy = Hh.y - Hh.x;
  float inx = sBand(f.x, P.z - 0.9 / P.x, P.w + 0.9 / P.x, f2.x) * rowOK * aa;
  float sl = style == 1.0 ? 0.0 : 1.0;
  float sill = sl * inx * sBand(f.y, Hh.x - 1.5 / P.y, Hh.x, f2.y);
  float shd = sl * inx * sBand(f.y, Hh.x - 3.0 / P.y, Hh.x - 1.5 / P.y, f2.y);
  float lin = brick * sl * sBand(f.x, P.z - 0.7 / P.x, P.w + 0.7 / P.x, f2.x) * rowOK * aa * sBand(f.y, Hh.y, Hh.y + 1.5 / P.y, f2.y);
  vec3 c = mix(base, mix(vec3(0.74, 0.71, 0.65), base, 0.15), sill);
  c *= 1.0 - 0.25 * shd * (1.0 - sill);
  c *= 1.0 - lin * (0.1 + 0.2 * sJoint(abs(fract(f.x * P.x / 0.7) - 0.5) * 0.7, 0.05, fu));
  bh = mix(bh, 1.5, sill);
  float hw; vec3 we;
  vec2 q = clamp(vec2((f.x - P.z) / wx, (f.y - Hh.x) / wy), 0.0, 1.0);
  // (a painted wall's u runs the other way from the way glassUV measures across a pane)
  vec3 tu = -normalize(vec3(-n.z, 0.0, n.x));
  vec3 wc = winPaint(q, vec2(wx * P.x, wy * P.y), style, cell, sd, tu, n, wp, fu, Lw, hw, we);
  c = mix(c, mix(vec3(0.06, 0.065, 0.07), wc, aa), wv);
  em += mix(glassRefl(n, wp) + Lw * 0.8 * wx * wy, we, aa) * wv;
  bh = mix(bh, hw, wv * aa);
  return c;
}
// an exact slope (gH) turned into a tilt of the normal n; tu, tv the directions u and v run on the surface
vec3 surfTilt(vec3 n, vec3 tu, vec3 tv, float depth) {
  vec3 g = (gH.x * tu + gH.y * tv) * depth;
  float l = length(g);
  if (l > 0.5) g *= 0.5 / l;
  return normalize(n - g);
}
// the surface's height turned into a tilt of the normal (bump mapping from screen derivatives), depth in units
vec3 surfBump(vec3 n, vec3 p, float h, float depth) {
  vec3 dpx = dFdx(p), dpy = dFdy(p);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  if (abs(det) < 1e-8) return n;
  // (the tilt is capped: across a joint a pixel wide the slope would be huge and flip the normal, which shows as
  // black and white specks)
  vec3 g = sign(det) * (dhx * r1 + dhy * r2) * depth / abs(det);
  float l = length(g);
  if (l > 0.45) g *= 0.45 / l;
  return normalize(n - g);
}
`;
// a designed building's materials, chosen once per copy: its wall's from its area and colour (a red or brown
// colour is brick; elsewhere siding, stucco, stone, concrete or block by the area and its own seed), its roof's
// from its colour. Packed as wall + 16 * roof
function bldSurf(b, D) {
  const c = b.wallRGB, r = b.roofRGB || [80, 80, 80], A = b.area, s = (b.seed * 13.17) % 1, s2 = (b.seed * 29.3) % 1;
  const hsl = q => { const mx = Math.max(...q) / 255, mn = Math.min(...q) / 255; return [(mx + mn) / 2, (mx - mn) / Math.max(mx, 0.01)]; };
  const [L, S] = hsl(c), brick = c[0] > c[1] * 1.08 && c[1] >= c[2] * 0.85 && S > 0.24 && L < 0.64;
  let w;
  if (D.facade === FACADE.curtain) w = 0;
  else if (A === 'industrial') w = brick ? SMAT.brick : s < 0.55 ? SMAT.metal : SMAT.block;
  else if (brick) w = A === 'strip' && s < 0.3 ? SMAT.block : SMAT.brick;
  else if (A === 'downtown' || A === 'midtown' || A === 'clayton') w = S < 0.14 && L < 0.62 ? SMAT.concrete : s < 0.72 ? SMAT.stone : s < 0.86 ? SMAT.concrete : SMAT.stucco;
  else if (A === 'strip') w = s < 0.55 ? SMAT.stucco : s < 0.8 ? SMAT.block : SMAT.siding;
  else if (A === 'southcity' || A === 'hill' || A === 'northcity') w = s < 0.5 ? SMAT.brick : s < 0.8 ? SMAT.stucco : SMAT.siding;
  else w = s < 0.78 ? SMAT.siding : s < 0.9 ? SMAT.stucco : SMAT.stone;
  const [rL, rS] = hsl(r);
  let rf = SMAT.shingle;
  if ((r[1] > r[0] && rS > 0.15) || (r[2] > r[0] * 1.05 && rS > 0.15) || (A === 'wildwood' && s2 < 0.15)) rf = SMAT.seam;
  else if (r[0] > r[1] && rS > 0.45 && rL > 0.3) rf = SMAT.tile;
  return w + 16 * (rf - 9);
}
// Gives every pane of glass (material 3) in a building's mesh its own coordinates, so the shader can draw the
// room behind it (blinds, curtains) to fit: the vertices of each connected piece of glass get uv = q + 4 * k,
// where q is the place across and up the pane (0 to 1) and k packs the pane's size in units (k / 64, whole
// units, up to 255) and a random number of its own (k mod 64). Skylights (glass facing up) are left alone.
function glassUV(L) {
  const n = L.n, f = L.f, b = L.b, u8 = L.u, idx = L.idx, ni = L.ni;
  if (!n) return;
  const isG = new Uint8Array(n);
  let any = false;
  for (let i = 0; i < n; i++) if (u8[i * 44 + 19] === 3) { isG[i] = 1; any = true; }
  if (!any) return;
  const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
  const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let k = 0; k < ni; k += 3) {
    const a = idx[k], c = idx[k + 1], d = idx[k + 2];
    if (!isG[a] || !isG[c] || !isG[d]) continue;
    const ra = find(a), rc = find(c), rd = find(d); par[rc] = ra; par[rd] = ra;
  }
  const G = new Map();
  for (let i = 0; i < n; i++) if (isG[i]) { const r = find(i); let g = G.get(r); if (!g) G.set(r, g = []); g.push(i); }
  for (const g of G.values()) {
    const o = g[0] * 11, ob = o * 4, nx = b[ob + 12] / 127, ny = b[ob + 13] / 127, nz = b[ob + 14] / 127;
    if (Math.abs(ny) > 0.7) continue;
    const tl = Math.hypot(nz, nx) || 1, tx = -nz / tl, tz = nx / tl;
    let u0 = 1e9, u1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const i of g) { const p = i * 11, uu = f[p] * tx + f[p + 2] * tz, yy = f[p + 1]; if (uu < u0) u0 = uu; if (uu > u1) u1 = uu; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    const W = Math.max(u1 - u0, 0.01), H = Math.max(y1 - y0, 0.01);
    const cx = (u0 + u1) / 2, cy = (y0 + y1) / 2, h = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + f[o] * 0.37) * 43758.5453) % 1;
    const kx = Math.min(255, Math.round(W)) * 64 + Math.floor(h * 64), ky = Math.min(255, Math.round(H)) * 64 + Math.floor(((h * 97.31) % 1) * 64);
    for (const i of g) { const p = i * 11; f[p + 5] = ((f[p] * tx + f[p + 2] * tz) - u0) / W + 4 * kx; f[p + 6] = (f[p + 1] - y0) / H + 4 * ky; }
  }
}
