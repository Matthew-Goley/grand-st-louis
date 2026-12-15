// ---------- the F/A-18's head-up display ----------
// Drawn on the 2D HUD canvas over the 3D view. In the cockpit view it is the real thing, in green: the symbols sit
// on the HUD glass in front of the pilot (clipped to its field of view) and the ones that point at something in
// the world (the flight path marker, the pitch ladder and horizon, the bomb and rocket pipper, the gun pipper and
// funnel, the target box) are worked out from the game's own camera (w2s), so they lie exactly over what they
// mark. In the chase view a slimmer version is drawn, and two cards in the game's style replace the weapon and
// vehicle cards.
//
// Units on the glass are milliradians (mrad, a thousandth of a radian, about 1/17 of a degree): x to the right,
// y down, 0, 0 the boresight (straight out along the nose). hudFrame() turns them into screen pixels.
const HG = { col: 'rgba(120,255,150,0.96)', dim: 'rgba(120,255,150,0.55)', glow: 'rgba(40,255,110,0.55)', warn: '#ff5a4e' };
// The glass in the cockpit model (08t_fighter.js, STL_F18.hud) is an upright pane that, seen from the pilot's
// eye, covers 215 mrad each side of the boresight, 130 up and 215 down (about 25 by 20 degrees, a third of the
// screen's width). In the cockpit the symbology is drawn at HUD_K of its size so all of it fits on the glass, and
// clipped to the glass (HUD_FIELD, in the symbology's own units: the glass's size divided by HUD_K). The symbols
// that mark something in the world (ladder, flight path marker, pippers, target box) are still placed exactly.
const HUD_K = 0.9, HUD_FIELD = { x0: -215 / HUD_K, x1: 215 / HUD_K, y0: -130 / HUD_K, y1: 215 / HUD_K };
const _hq = [0, 0], _hq2 = [0, 0];
// a direction in map coordinates (x east, y south, z up) to a point on the screen (CSS pixels); false if behind
function hudDir(dx, dy, dz, out) {
  const E = cam3.eye, D = 1e5, q = w2s(E[0] + dx * D, E[1] + dz * D, E[2] + dy * D);
  if (q[2] <= 0) return false;
  out[0] = q[0]; out[1] = q[1]; return true;
}
// a point on the map (x, y, height z) to the screen; false if behind the camera
function hudPt(x, y, z, out) {
  const q = w2s(x, z, y);
  if (q[2] <= 0) return false;
  out[0] = q[0]; out[1] = q[1]; out.w = q[2]; return true;
}
// the glass's frame: where the boresight is on the screen and which way (and how many pixels) one mrad right and
// one mrad down go. In the cockpit it moves with the jet (and the mouse look); in the chase view it is fixed
// to the middle of the screen.
const HF = { ox: 0, oy: 0, xx: 1, xy: 0, yx: 0, yy: 1, s: 1, ck: false };
function hudFrame(p, A) {
  HF.ck = fjCockpit();
  if (HF.ck) {
    const F = A.F, R = A.R, U = A.U, k = 0.02;
    if (!hudDir(F[0], F[1], F[2], _hq)) return false;
    hudDir(F[0] + R[0] * k, F[1] + R[1] * k, F[2] + R[2] * k, _hq2);
    HF.ox = _hq[0]; HF.oy = _hq[1]; HF.xx = (_hq2[0] - _hq[0]) / 20; HF.xy = (_hq2[1] - _hq[1]) / 20;
    hudDir(F[0] - U[0] * k, F[1] - U[1] * k, F[2] - U[2] * k, _hq2);
    HF.yx = (_hq2[0] - _hq[0]) / 20; HF.yy = (_hq2[1] - _hq[1]) / 20;
    HF.xx *= HUD_K; HF.xy *= HUD_K; HF.yx *= HUD_K; HF.yy *= HUD_K;
  } else {
    const s = clamp(view.h / 1300, 0.5, 1.05);
    HF.ox = view.w / 2; HF.oy = view.h * 0.47; HF.xx = s; HF.xy = 0; HF.yx = 0; HF.yy = s;
  }
  HF.s = Math.hypot(HF.xx, HF.xy);
  return true;
}
// mrad on the glass to screen pixels, and back
function hudToScr(x, y, out) { out[0] = HF.ox + HF.xx * x + HF.yx * y; out[1] = HF.oy + HF.xy * x + HF.yy * y; return out; }
function scrToHud(sx, sy, out) {
  const det = HF.xx * HF.yy - HF.yx * HF.xy, dx = sx - HF.ox, dy = sy - HF.oy;
  out[0] = (HF.yy * dx - HF.yx * dy) / det; out[1] = (-HF.xy * dx + HF.xx * dy) / det; return out;
}
function hudGlassTx() { const d = view.dpr; ctx.setTransform(d * HF.xx, d * HF.xy, d * HF.yx, d * HF.yy, d * HF.ox, d * HF.oy); }
function hudScreenTx() { const d = view.dpr; ctx.setTransform(d, 0, 0, d, 0, 0); }
const hudFontM = (w, mrad) => w + ' ' + mrad.toFixed(1) + 'px "B612 Mono", "Consolas", "Courier New", monospace';
function hudLine(x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
const nm = d => d * 0.1 / 1852; // units to nautical miles (10 units to a metre)
const fmtNm = d => { const v = nm(d); return v < 10 ? v.toFixed(v < 1 ? 2 : 1) : String(Math.round(v)); };

function drawFighterHUD() {
  const p = player.plane;
  if (!p || p.type !== 'fighter' || game.state === 'title') return;
  const A0 = fjAxes(p), A = { F: A0.F.slice(), U: A0.U.slice(), R: A0.R.slice() };
  if (!hudFrame(p, A)) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = HF.ck ? HG.glow : 'rgba(0,20,8,0.85)'; ctx.shadowBlur = HF.ck ? 4 : 3;
  ctx.strokeStyle = HG.col; ctx.fillStyle = HG.col;
  // in the cockpit: only on the glass
  if (HF.ck) {
    hudGlassTx(); ctx.beginPath(); ctx.rect(HUD_FIELD.x0, HUD_FIELD.y0, HUD_FIELD.x1 - HUD_FIELD.x0, HUD_FIELD.y1 - HUD_FIELD.y0); ctx.clip();
  }
  const fpm = hudFpm(p);
  hudLadder(p, fpm);
  hudGlassTx();
  ctx.lineWidth = 2.4 / HF.s * (HF.ck ? 1 : 1.1);
  if (HF.ck) hudWaterline();
  hudHeadingTape(p);
  hudBoxes(p);
  if (HF.ck) hudBankScale(p, A);
  hudWeaponBlock(p);
  hudScreenTx(); ctx.lineWidth = 2;
  if (fpm) hudDrawFpm(fpm);
  hudWeaponSymbols(p, A, fpm);
  hudTargetBox(p);
  hudGlassTx(); ctx.lineWidth = 2.4 / HF.s;
  hudWarnings(p);
  ctx.restore();
}
// the flight path marker: where the jet is actually going (a circle with wings and a tail)
function hudFpm(p) {
  const v = p.air ? p.fv : [Math.cos(p.a), Math.sin(p.a), 0], out = [0, 0];
  if (!hudDir(v[0], v[1], v[2], out)) return null;
  out.az = Math.atan2(v[1], v[0]); out.el = Math.asin(clamp(v[2], -1, 1));
  return out;
}
function hudDrawFpm(f) {
  const r = 7;
  // its wings stay level with the horizon on the glass
  ctx.save(); ctx.translate(f[0], f[1]); ctx.rotate(Math.atan2(HF.xy, HF.xx));
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  hudLine(-r, 0, -r - 12, 0); hudLine(r, 0, r + 12, 0); hudLine(0, -r, 0, -r - 8);
  ctx.restore();
}
// the pitch ladder: a bar every 5 degrees, solid above the horizon and dashed below, bent toward the horizon by
// half their angle like the Hornet's, centred on the flight path marker; the horizon line itself runs wide
function hudLadder(p, f) {
  if (!f) return;
  hudScreenTx();
  const s = HF.s, az = f.az, rx = -Math.sin(az), ry = Math.cos(az), c = [0, 0], cu = [0, 0], cr = [0, 0];
  const step = HF.ck ? 5 : 10, lo = Math.floor((f.el * 180 / Math.PI - (HF.ck ? 25 : 30)) / step) * step, hi = lo + (HF.ck ? 55 : 70);
  ctx.lineWidth = 2;
  for (let deg = Math.max(-90, lo); deg <= Math.min(90, hi); deg += step) {
    const el = deg * Math.PI / 180, ce = Math.cos(el), se = Math.sin(el), fx = Math.cos(az) * ce, fy = Math.sin(az) * ce;
    if (!hudDir(fx, fy, se, c)) continue;
    // on the screen: h along the bar (to the right), u toward higher pitch
    if (!hudDir(fx + rx * 0.02, fy + ry * 0.02, se, cr)) continue;
    const e2 = el + 0.02, ok = hudDir(Math.cos(az) * Math.cos(e2), Math.sin(az) * Math.cos(e2), Math.sin(e2), cu);
    let hx = cr[0] - c[0], hy = cr[1] - c[1]; const hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
    let ux = ok ? cu[0] - c[0] : hy, uy = ok ? cu[1] - c[1] : -hx; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    if (deg === 0) {
      const g = 30 * s, w = (HF.ck ? 330 : 420) * s;
      hudLine(c[0] - hx * w, c[1] - hy * w, c[0] - hx * g, c[1] - hy * g); hudLine(c[0] + hx * g, c[1] + hy * g, c[0] + hx * w, c[1] + hy * w);
      continue;
    }
    if (!HF.ck) continue; // (the chase view keeps only the horizon line)
    const g = 32 * s, w = 82 * s, bend = Math.tan(Math.abs(el) / 2) * (deg > 0 ? -1 : 1), tick = 12 * s * (deg > 0 ? -1 : 1);
    ctx.setLineDash(deg < 0 ? [7 * s, 5 * s] : []);
    for (const sd of [-1, 1]) {
      const x0 = c[0] + hx * g * sd, y0 = c[1] + hy * g * sd, L = w - g;
      const x1 = x0 + hx * L * sd + ux * L * bend, y1 = y0 + hy * L * sd + uy * L * bend;
      hudLine(x0, y0, x1, y1);
      ctx.setLineDash([]); hudLine(x0, y0, x0 + ux * tick, y0 + uy * tick); ctx.setLineDash(deg < 0 ? [7 * s, 5 * s] : []);
      // the number at the outer end, upright with the bar
      ctx.save(); ctx.translate(x1 + hx * sd * 16 * s, y1 + hy * sd * 16 * s); ctx.rotate(Math.atan2(hy, hx));
      ctx.font = hudFontM(700, 20 * s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(deg), 0, 0);
      ctx.restore();
    }
    ctx.setLineDash([]);
  }
}
// the waterline: a W at the boresight, where the nose points
function hudWaterline() {
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-16, 0); ctx.lineTo(-8, 11); ctx.lineTo(0, 0); ctx.lineTo(8, 11); ctx.lineTo(16, 0); ctx.lineTo(34, 0); ctx.stroke();
}
// the heading tape across the top: a mark every 5 degrees, a number every 10 (09 is 090, east), the caret under
// the jet's heading, and a small diamond for the way home to Lambert
function hudHeadingTape(p) {
  const hdg = ((p.a * 180 / Math.PI + 90) % 360 + 360) % 360, y = HF.ck ? -100 : -330, k = 6.2, half = HF.ck ? 115 : 170;
  ctx.font = hudFontM(700, 21); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (let d = Math.ceil((hdg - half / k) / 5) * 5; d <= hdg + half / k; d += 5) {
    const x = (d - hdg) * k, dd = ((d % 360) + 360) % 360;
    hudLine(x, y, x, y - (dd % 10 ? 7 : 12));
    if (dd % 10 === 0) ctx.fillText(String(dd / 10).padStart(2, '0'), x, y - 17);
  }
  ctx.beginPath(); ctx.moveTo(-7, y + 13); ctx.lineTo(0, y + 4); ctx.lineTo(7, y + 13); ctx.stroke();
  ctx.font = hudFontM(700, 20); ctx.fillText(String(Math.round(hdg) % 360).padStart(3, '0'), 0, y + 34);
  const h = fjHome();
  if (h) {
    const brg = ((Math.atan2(h.y - p.y, h.x - p.x) * 180 / Math.PI + 90) % 360 + 360) % 360, off = ((brg - hdg + 540) % 360) - 180, x = clamp(off * k, -half, half);
    ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + 5, y + 8); ctx.lineTo(x, y + 13); ctx.lineTo(x - 5, y + 8); ctx.closePath(); ctx.stroke();
  }
}
// airspeed (knots) and altitude (feet) boxes, with Mach, g, angle of attack and the radar altitude
function hudBoxes(p) {
  const V = p.air ? p.V : Math.abs(p.v), kt = Math.round(V * 0.194384), ft = Math.round(p.z * 0.328084), agl = Math.max(0, (p.z - groundAt(p.x, p.y, p.z + 5)) * 0.328084);
  const bx = HF.ck ? 116 : 430, by = HF.ck ? -38 : -10;
  ctx.font = hudFontM(700, 24); ctx.textBaseline = 'middle';
  ctx.strokeRect(-bx - 34, by - 13, 68, 26); ctx.strokeRect(bx - 40, by - 13, 80, 26);
  ctx.textAlign = 'center'; ctx.fillText(String(kt), -bx, by + 1);
  ctx.fillText(ft >= 1000 ? Math.floor(ft / 1000) + ',' + String(ft % 1000).padStart(3, '0') : String(ft), bx, by + 1);
  ctx.font = hudFontM(700, 19); ctx.textAlign = 'left';
  const lx = -bx - 34;
  ctx.fillText('α ' + (p.alpha * 180 / Math.PI).toFixed(1), lx, by - 30);
  ctx.fillText('M ' + (V * 0.1 / 340.3).toFixed(2), lx, by + 32);
  ctx.fillText('G ' + (p.air ? p.n : 1).toFixed(1), lx, by + 54);
  ctx.fillStyle = HG.dim; ctx.fillText(p.peakG.toFixed(1), lx, by + 76); ctx.fillStyle = HG.col;
  ctx.textAlign = 'right';
  const rx = bx + 40;
  if (agl < 5000) ctx.fillText(Math.round(agl / 10) * 10 + 'R', rx, by + 32);
  const vvi = Math.round(p.vz * 19.685 / 10) * 10;
  ctx.fillText((vvi > 0 ? '+' : '') + vvi, rx, by + 54);
  // the engines: throttle, and AB while the afterburner burns (in the chase view the cards show these)
  ctx.textAlign = 'left';
  if (!HF.ck) { p._gPrev = p.gear; return; }
  ctx.fillText('THR ' + Math.round((p.abOn ? 1 : p.thr) * 100), lx, by + 108);
  if (p.ab > 0.3) ctx.fillText('AB', lx + 108, by + 108);
  if (p.gear > 0.05) ctx.fillText(p.gear > 0.95 ? 'GEAR' : 'GEAR ' + (p.gear > p._gPrev ? '↓' : '↑'), lx, by + 130);
  if (p.sb > 0.3) ctx.fillText('SPD BRK', lx, by + 152);
  p._gPrev = p.gear;
}
// the bank angle scale at the bottom: ticks at 0, 10, 20, 30 and 45 degrees each way, the caret at the jet's bank
function hudBankScale(p, A) {
  const cy = 100, R = 72, bank = Math.atan2(-A.R[2], A.U[2]);
  for (const d of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) {
    const a = d * Math.PI / 180, l = d % 30 === 0 ? 11 : 7;
    hudLine(Math.sin(a) * R, cy + Math.cos(a) * R, Math.sin(a) * (R + l), cy + Math.cos(a) * (R + l));
  }
  const b = clamp(-bank, -1.2, 1.2), sx = Math.sin(b), cx = Math.cos(b);
  ctx.beginPath(); ctx.moveTo(sx * (R - 1), cy + cx * (R - 1)); ctx.lineTo(sx * (R - 11) - cx * 5, cy + cx * (R - 11) + sx * 5); ctx.lineTo(sx * (R - 11) + cx * 5, cy + cx * (R - 11) - sx * 5); ctx.closePath(); ctx.stroke();
}
// the weapon and master arm block (lower right) and the master mode (lower left)
function hudWeaponBlock(p) {
  const w = FJ_W[p.sel], bx = 76, by = 128, ag = w.k === 'rkt' || w.k === 'bomb' || w.k === 'nuke';
  ctx.font = hudFontM(700, 21); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  hudNukeAway(p);
  if (!HF.ck) { if (p.rearmT > 0) { ctx.textAlign = 'center'; ctx.fillText('REARMING ' + Math.round(p.rearmT / 2 * 100) + '%', 0, -120); } return; }
  const n = fjAmmo(p, w.k), txt = w.hud + ' ' + n;
  ctx.fillText(txt, bx, by);
  if (n <= 0) { ctx.fillStyle = HG.dim; ctx.fillText('RLD ' + fjRlLeft(p, p.sel), bx, by + 22); ctx.fillStyle = HG.col; }
  else ctx.fillText(p.air ? 'ARM' : 'SAFE', bx, by + 22);
  if (!p.air) { const tw = ctx.measureText('SAFE').width; hudLine(bx - 2, by + 15, bx + tw + 2, by + 15); }
  ctx.textAlign = 'right';
  ctx.fillText(ag ? 'A/G' : 'A/A', HF.ck ? -96 : -300, by + 22);
  // the way home: distance to Lambert in nautical miles
  const h = fjHome();
  if (h) { ctx.textAlign = 'left'; ctx.fillStyle = HG.dim; ctx.fillText('LAM ' + fmtNm(Math.hypot(h.x - p.x, h.y - p.y)), bx, by + 44); ctx.fillStyle = HG.col; }
  if (p.rearmT > 0) { ctx.textAlign = 'center'; ctx.fillText('REARMING ' + Math.round(p.rearmT / 2 * 100) + '%', 0, HF.ck ? -60 : -120); }
}
// while the B61 falls: the seconds until it goes off, flashing, and BREAK AWAY (get clear before the shockwave)
function hudNukeAway(p) {
  const b = FJ.bombs.find(q => q.W && q.W.k === 'nuke');
  if (!b) return;
  const left = b.tti ? Math.max(0, b.tti - b.t) : null, y = HF.ck ? 22 : -150;
  ctx.save(); ctx.textAlign = 'center'; ctx.font = hudFontM(800, 26);
  if (Math.floor(game.time * 3) % 3) ctx.fillText('BREAK AWAY', 0, y);
  if (left !== null) { ctx.font = hudFontM(700, 21); ctx.fillText('DET ' + left.toFixed(1), 0, y + 26); }
  ctx.restore();
}
// what the selected weapon needs on the glass: the gun's funnel or pipper, the bomb and rocket pipper (CCIP),
// the Sidewinder's seeker circle and launch zone
const _hR = [0, 0, 0], _hS = [0, 0], _hS2 = [0, 0], _hP = [0, 0, 0];
function hudWeaponSymbols(p, A, fpm) {
  const w = FJ_W[p.sel], s = HF.s;
  if (w.k === 'gun') {
    const o = lock.t;
    let solved = false;
    if (o && lockAlive(o)) {
      const sol = fjGunSolution(p, o, _hR), tp = fjTgtPos(o, _hP), rng = Math.hypot(tp[0] - p.x, tp[1] - p.y, tp[2] - p.z);
      if (rng < 4200 && hudPt(sol[0], sol[1], sol[2], _hS)) {
        solved = true;
        // the gun pipper: a ring with a dot; the arc round it unwinds as the range closes (a full ring is 4200)
        const r = 30 * s;
        ctx.beginPath(); ctx.arc(_hS[0], _hS[1], r, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(_hS[0], _hS[1], 2.2, 0, TAU); ctx.fill();
        ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(_hS[0], _hS[1], r - 5 * s, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(rng / 4200, 0, 1)); ctx.stroke(); ctx.lineWidth = 2;
        if (rng < 2600) { ctx.font = hudFontM(700, 20 * s); ctx.textAlign = 'center'; ctx.fillText('IN RNG', _hS[0], _hS[1] + r + 18 * s); }
      }
    }
    if (!solved) {
      // the funnel: where rounds fired now will be at each range, as wide as a 40 foot wingspan there
      const L = [], Rt = [];
      for (let k = 0; k <= 12; k++) {
        const t = (300 + k * 300) / FJ_W[0].muz;
        fjRoundAt(p, t, _hR);
        if (!hudPt(_hR[0], _hR[1], _hR[2], _hS)) continue;
        const half = 60 * pxPerUnit(_hS.w), hx = HF.xx / s, hy = HF.xy / s;
        L.push(_hS[0] - hx * half, _hS[1] - hy * half); Rt.push(_hS[0] + hx * half, _hS[1] + hy * half);
      }
      for (const P of [L, Rt]) { ctx.beginPath(); for (let k = 0; k < P.length; k += 2) ctx.lineTo(P[k], P[k + 1]); ctx.stroke(); }
    }
  } else if (w.k === 'bomb' || w.k === 'rkt' || w.k === 'nuke') {
    if (fjAmmo(p, w.k) <= 0 || !p.air) return;
    const hit = fjPredict(p, w.k);
    if (!hit) return;
    const on = hudPt(hit.x, hit.y, hit.z, _hS);
    if (!on) return;
    // the nuke: where everything will be wiped out, a dashed ring on the ground round the pipper
    if (w.k === 'nuke') hudNukeRing(hit);
    // in the cockpit a pipper below the glass is held at its edge on the fall line (and dashed: release later)
    let px = _hS[0], py = _hS[1], held = false;
    if (HF.ck) {
      scrToHud(px, py, _hS2);
      if (_hS2[1] > HUD_FIELD.y1 - 20 || Math.abs(_hS2[0]) > HUD_FIELD.x1 - 20) {
        held = true; const k = Math.min((HUD_FIELD.y1 - 22) / Math.max(1, _hS2[1]), (HUD_FIELD.x1 - 22) / Math.max(1, Math.abs(_hS2[0])), 1);
        hudToScr(_hS2[0] * k, _hS2[1] * k, _hS2); px = _hS2[0]; py = _hS2[1];
      }
    }
    // the bomb fall line, from the flight path marker down to the pipper
    const drop = w.k === 'bomb' || w.k === 'nuke';
    if (drop && fpm) { ctx.setLineDash(held ? [8, 6] : []); hudLine(fpm[0], fpm[1] + 9, px, py - 12 * s); ctx.setLineDash([]); }
    const r = (w.k === 'nuke' ? 20 : w.k === 'bomb' ? 16 : 12) * s;
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, TAU); ctx.fill();
    if (w.k === 'rkt') { hudLine(px - r - 10 * s, py, px - r, py); hudLine(px + r, py, px + r + 10 * s, py); }
    // (the nuke's pipper has four ticks round it)
    if (w.k === 'nuke') for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); hudLine(px + ca * r, py + sa * r, px + ca * (r + 9 * s), py + sa * (r + 9 * s)); }
    ctx.font = hudFontM(700, 19 * s); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const rng = Math.hypot(hit.x - p.x, hit.y - p.y, hit.z - p.z);
    ctx.fillText((drop ? 'TTI ' + hit.t.toFixed(1) : fmtNm(rng)), px + r + 8 * s, py + (w.k === 'rkt' ? 16 * s : 0));
    if (w.k === 'nuke') ctx.fillText('B61', px + r + 8 * s, py + 20 * s);
    FJ.ccip = { x: hit.x, y: hit.y, z: hit.z, t: hit.t, sx: _hS[0], sy: _hS[1] };
  } else if (w.k === 'aim9') {
    // the seeker circle: on the target when it has it, else looking straight ahead
    const L = fjLaunchZone(p), r = 34 * s;
    let cx = HF.ox, cy = HF.oy;
    if (L && hudPt(...fjTgtPos(lock.t, _hP), _hS)) { cx = _hS[0]; cy = _hS[1]; }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    if (L && L.ok && Math.floor(game.time * 4) % 2) { ctx.font = hudFontM(800, 26 * s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; hudToScr(0, 52, _hS2); ctx.fillText('SHOOT', _hS2[0], _hS2[1]); }
    // the launch zone on the right: a scale to 8000, the most and least range marked, the target's range caret
    hudGlassTx(); ctx.lineWidth = 2.4 / s;
    const x = HF.ck ? 150 : 270, y0 = -90, y1 = 70, rng = v => y1 - (y1 - y0) * clamp(v / 8000, 0, 1);
    hudLine(x, y0, x, y1);
    hudLine(x - 8, rng(FJ_W[3].rmax), x, rng(FJ_W[3].rmax)); hudLine(x - 8, rng(FJ_W[3].rmin), x, rng(FJ_W[3].rmin));
    if (L) { const ty = rng(L.d); ctx.beginPath(); ctx.moveTo(x + 2, ty); ctx.lineTo(x + 12, ty - 6); ctx.lineTo(x + 12, ty + 6); ctx.closePath(); ctx.stroke(); ctx.font = hudFontM(700, 18); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(fmtNm(L.d), x + 16, ty); }
    hudScreenTx(); ctx.lineWidth = 2;
  }
}
// the ring on the ground round the nuke's predicted impact where everything will be wiped out (NUKE.R_KILL)
const _hNR = [0, 0];
function hudNukeRing(hit) {
  ctx.save(); ctx.setLineDash([10, 8]); ctx.beginPath();
  let pen = false;
  for (let k = 0; k <= 48; k++) {
    const a = k / 48 * TAU, x = hit.x + Math.cos(a) * NUKE.R_KILL, y = hit.y + Math.sin(a) * NUKE.R_KILL;
    if (!hudPt(x, y, groundAt(x, y, hit.z + 40), _hNR)) { pen = false; continue; }
    if (pen) ctx.lineTo(_hNR[0], _hNR[1]); else ctx.moveTo(_hNR[0], _hNR[1]);
    pen = true;
  }
  ctx.stroke(); ctx.restore();
}
// the target box on whatever is locked (K and L pick it), with its range under it; when it is off the glass, a
// line from the middle points the way to it
function hudTargetBox(p) {
  const o = lock.t;
  if (!o || !lockAlive(o)) return;
  const tp = fjTgtPos(o, _hP), rng = Math.hypot(tp[0] - p.x, tp[1] - p.y, tp[2] - p.z), s = HF.s;
  const on = hudPt(tp[0], tp[1], tp[2], _hS);
  let inside = on;
  if (on && HF.ck) { scrToHud(_hS[0], _hS[1], _hS2); inside = _hS2[0] > HUD_FIELD.x0 && _hS2[0] < HUD_FIELD.x1 && _hS2[1] > HUD_FIELD.y0 && _hS2[1] < HUD_FIELD.y1; }
  if (on && !HF.ck) inside = _hS[0] > 0 && _hS[0] < view.w && _hS[1] > 0 && _hS[1] < view.h;
  if (inside) {
    const h = Math.max(9, 13 * s);
    ctx.strokeRect(_hS[0] - h, _hS[1] - h, h * 2, h * 2);
    ctx.font = hudFontM(700, 18 * s); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(fmtNm(rng), _hS[0], _hS[1] + h + 4);
  } else {
    // the target locator line: from the boresight toward the target, with how many degrees off the nose it is
    const A = fjAxes(p), dx = tp[0] - p.x, dy = tp[1] - p.y, dz = tp[2] - p.z, d = Math.hypot(dx, dy, dz) || 1;
    const lx = (dx * A.R[0] + dy * A.R[1] + dz * A.R[2]) / d, ly = -(dx * A.U[0] + dy * A.U[1] + dz * A.U[2]) / d, l = Math.hypot(lx, ly) || 1;
    const off = Math.round(Math.acos(clamp((dx * A.F[0] + dy * A.F[1] + dz * A.F[2]) / d, -1, 1)) * 180 / Math.PI);
    hudGlassTx(); ctx.lineWidth = 2.4 / s;
    hudLine(lx / l * 20, ly / l * 20, lx / l * 80, ly / l * 80);
    ctx.font = hudFontM(700, 19); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(off), lx / l * 98, ly / l * 98);
    hudScreenTx(); ctx.lineWidth = 2;
  }
}
// PULL UP, STALL and the airframe caution, large in the middle of the glass
function hudWarnings(p) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (FJ.warn && Math.floor(game.time * 3) % 2 === 0) {
    ctx.font = hudFontM(800, 34); ctx.fillStyle = FJ.warn === 'PULL UP' ? HG.warn : HG.col;
    ctx.fillText(FJ.warn, 0, HF.ck ? 52 : -130);
    if (FJ.warn === 'PULL UP') { ctx.strokeStyle = HG.warn; hudLine(-60, HF.ck ? 72 : -110, 60, HF.ck ? 72 : -110); ctx.strokeStyle = HG.col; }
    ctx.fillStyle = HG.col;
  }
  if (p.hp < p.T.hp * 0.5) { ctx.font = hudFontM(700, 20); ctx.fillStyle = Math.floor(game.time * 2) % 2 ? HG.warn : HG.col; ctx.fillText('AIRFRAME ' + Math.max(0, Math.round(p.hp / p.T.hp * 100)) + '%', 0, HF.ck ? 150 : -100); ctx.fillStyle = HG.col; }
}

// ---------- the chase view's cards, in the game's own style, where the weapon and vehicle cards go ----------
function drawFighterCards(L) {
  const p = player.plane;
  if (!p || p.type !== 'fighter') return;
  // the stores card: each weapon with its count; the one picked is lit, its number key beside it
  const x = L.weapon.x, y = L.weapon.y, w = CARD_W, h = CARD_H;
  uiPanel(x, y, w, h);
  ctx.textBaseline = 'alphabetic';
  // (the secret nuke, once picked with 5, takes the whole card: its count, or how long until it comes back)
  if (FJ_W[p.sel].secret) {
    const W = FJ_W[p.sel], n = fjAmmo(p, W.k);
    ctx.fillStyle = 'rgba(255,90,78,0.2)'; rrect(ctx, x + 8, y + 8, w - 16, h - 16, 9); ctx.fill();
    ctx.font = hudFont(800, 11); ctx.textAlign = 'left'; ctx.fillStyle = UI.accent; ctx.fillText(String(p.sel + 1), x + 18, y + 33);
    ctx.font = hudFont(900, 20); ctx.fillStyle = '#ffffff'; ctx.fillText(W.hud, x + 34, y + 36);
    ctx.font = hudFont(700, 12); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(W.name, x + 34, y + 60);
    ctx.textAlign = 'right'; ctx.font = hudFont(900, 20); ctx.fillStyle = n > 0 ? UI.bad : 'rgba(255,255,255,0.45)';
    ctx.fillText(n > 0 ? String(n) : 'RLD ' + fjRlLeft(p, p.sel), x + w - 20, y + 36);
    ctx.font = hudFont(800, 11); ctx.fillStyle = p.air ? UI.bad : 'rgba(255,255,255,0.55)'; ctx.fillText(p.air ? 'ARMED' : 'SAFE', x + w - 20, y + 60);
  }
  else FJ_W.forEach((W, i) => {
    if (W.secret) return;
    const cx = x + 16 + (i % 2) * (w / 2 - 6), cy = y + 32 + Math.floor(i / 2) * 32, on = i === p.sel, n = p.am[W.k];
    if (on) { ctx.fillStyle = 'rgba(255,179,71,0.22)'; rrect(ctx, cx - 8, cy - 21, w / 2 - 14, 28, 7); ctx.fill(); }
    ctx.font = hudFont(800, 11); ctx.textAlign = 'left'; ctx.fillStyle = on ? UI.accent : 'rgba(255,255,255,0.55)'; ctx.fillText(String(i + 1), cx, cy - 3);
    ctx.font = hudFont(800, 14); ctx.fillStyle = n > 0 ? '#ffffff' : 'rgba(255,255,255,0.4)'; ctx.fillText(W.hud, cx + 14, cy);
    ctx.textAlign = 'right'; ctx.font = hudFont(900, 16); ctx.fillText(n > 0 ? String(n) : 'RLD', cx + w / 2 - 28, cy);
  });
  // the flight card: speed in knots, altitude in feet, the throttle (amber in afterburner) and the airframe's health
  const v = L.vehicle;
  if (!v) return;
  uiPanel(v.x, v.y, w, h);
  ctx.textAlign = 'left'; ctx.font = hudFont(800, 16); ctx.fillStyle = '#ffffff'; ctx.fillText('F/A-18 Hornet', v.x + 18, v.y + 30);
  const kt = Math.round((p.air ? p.V : Math.abs(p.v)) * 0.194384), ft = Math.round(p.z * 0.328084 / 10) * 10;
  ctx.font = hudFont(900, 26); ctx.fillText(String(kt), v.x + 18, v.y + 66); let tw = ctx.measureText(String(kt)).width;
  ctx.font = hudFont(800, 12); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('kt', v.x + 18 + tw + 5, v.y + 66);
  ctx.font = hudFont(900, 14); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'right'; ctx.fillText(ft.toLocaleString('en-US') + ' ft', v.x + w - 18, v.y + 31); ctx.textAlign = 'left';
  cardBar(v.x + 118, v.y + 46, w - 136, p.ab > 0.3 ? 'Afterburner' : 'Throttle', p.abOn ? 1 : p.thr, p.ab > 0.3 ? UI.accent : UI.cool);
  const hp = clamp(p.hp / p.T.hp, 0, 1);
  cardBar(v.x + 118, v.y + 70, w - 136, '', hp, hp > 0.5 ? UI.good : hp > 0.25 ? UI.warn : UI.bad);
}
// ---------- in the cockpit: the stores page, like the one on the Hornet's left display ----------
// (lower right, where the weapon card is in other views): every station with what is left on it, the gun's rounds,
// the selected weapon boxed, master arm, and the airframe's health
function drawFighterStores(L) {
  const p = player.plane;
  if (!p || p.type !== 'fighter') return;
  // (the secret nuke gets a line of its own at the bottom only while it is the weapon picked)
  const nk = !!FJ_W[p.sel].secret, w = 236, h = 168 + (nk ? 18 : 0), x = L.W - 14 - w, y = L.H - 14 - h, mono = s => '700 ' + s + 'px "Consolas", "Courier New", monospace';
  ctx.fillStyle = 'rgba(4,10,6,0.82)'; rrect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(120,255,150,0.35)'; ctx.lineWidth = 1.5; rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10); ctx.stroke();
  ctx.fillStyle = HG.col; ctx.strokeStyle = HG.col; ctx.textBaseline = 'alphabetic';
  ctx.font = mono(12); ctx.textAlign = 'left'; ctx.fillText('STORES', x + 12, y + 20);
  ctx.textAlign = 'right'; ctx.fillText(p.air ? 'ARM' : 'SAFE', x + w - 12, y + 20);
  // the jet from above, with its stations along the wings: a dot for each store still on it
  const cx = x + w / 2, cy = y + 64, sc = 0.95;
  ctx.lineWidth = 1.4; ctx.beginPath();
  ctx.moveTo(cx, cy - 34); ctx.lineTo(cx + 9, cy - 8); ctx.lineTo(cx + 66, cy + 6); ctx.lineTo(cx + 66, cy + 12); ctx.lineTo(cx + 9, cy + 12); ctx.lineTo(cx + 20, cy + 28);
  ctx.lineTo(cx - 20, cy + 28); ctx.lineTo(cx - 9, cy + 12); ctx.lineTo(cx - 66, cy + 12); ctx.lineTo(cx - 66, cy + 6); ctx.lineTo(cx - 9, cy - 8); ctx.closePath(); ctx.stroke();
  const maxZ = Math.max(1, ...p.st.map(s => Math.abs(s.z)));
  for (const s of p.st) {
    const sx = cx + s.z / maxZ * 64 * sc, sy = cy + 14, k = FJ_W.findIndex(W => W.k === (s.type === 'pod' ? 'rkt' : s.type)), on = k === p.sel;
    ctx.font = mono(10); ctx.textAlign = 'center';
    if (s.n > 0) { ctx.fillRect(sx - 3, sy - 3, 6, 6); } else ctx.strokeRect(sx - 3, sy - 3, 6, 6);
    if (on) ctx.strokeRect(sx - 6, sy - 6, 12, 12);
    // (labels: missiles and pods on the first row, bombs on the second, so they never run into each other; the
    // centreline store is only named while it is picked)
    if (s.type === 'nuke') { if (on) ctx.fillText('B61', sx, sy + 41); continue; }
    ctx.fillText(s.type === 'pod' ? String(s.n) : s.type === 'aim9' ? '9X' : '84', sx, sy + (s.type === 'bomb' ? 29 : 17));
  }
  // the weapons, the chosen one boxed, with what is left and any reload countdown
  ctx.font = mono(12); ctx.textAlign = 'left';
  FJ_W.forEach((W, i) => {
    if (W.secret && !nk) return;
    const tx = x + 12 + (i % 2) * (w / 2 - 4), ty = y + 128 + Math.floor(i / 2) * 18, n = fjAmmo(p, W.k);
    const t = (i + 1) + ' ' + W.hud + ' ' + (n > 0 ? n : 'RLD ' + fjRlLeft(p, i));
    ctx.fillStyle = n > 0 ? (W.secret ? HG.warn : HG.col) : HG.dim; ctx.fillText(t, tx, ty);
    if (i === p.sel) { ctx.strokeStyle = W.secret ? HG.warn : HG.col; ctx.strokeRect(tx - 4, ty - 12, ctx.measureText(t).width + 8, 16); }
  });
  const hp = clamp(p.hp / p.T.hp, 0, 1);
  ctx.fillStyle = hp > 0.5 ? HG.col : HG.warn; ctx.textAlign = 'right'; ctx.font = mono(11); ctx.fillText('AIRFRAME ' + Math.round(hp * 100) + '%', x + w - 12, y + 36);
}
