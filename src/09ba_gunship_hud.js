// ---------- the AC-130J gunner's sensor screen, and the gunship's cards in the pilot's view ----------
// The sensor view (V in the gunship, 06e_gunship.js) fills the screen with what the gunner's display shows: the
// picture itself (white hot, black hot or TV: the shaders' uIR and the page's filter, gsFilter), and over it, in
// white symbols, the crosshair for the weapon picked, the frame's corner marks, where north is, the box round a
// tracked target, the blast's reach on the ground, a shell's time of flight, and the numbers along the edges: the
// sensor's mode and field of view, the slant range and the line of sight's angles, the spot's grid reference, the
// aircraft's height, speed and heading, the orbit, the weapons with their rounds left, and the clock in Zulu time.
const GSH = { pat: null, col: '#f4f6f2', dim: 'rgba(244,246,242,0.55)', warn: '#ff5a4e' };
const gsMono = (w, s) => w + ' ' + Math.round(s) + 'px "B612 Mono", "Consolas", "Courier New", monospace';
// the picture's grain and scan lines: a small tile of speckle drawn once, laid over the screen at a new offset each
// frame so it shimmers like a sensor's video
function gsGrain() {
  if (GSH.pat) return GSH.pat;
  const c = document.createElement('canvas'); c.width = 192; c.height = 192;
  const g = c.getContext('2d');
  for (let y = 0; y < 192; y++) {
    if (y % 3 === 0) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, y, 192, 1); }
    for (let x = 0; x < 192; x += 2) { const v = Math.random(); if (v < 0.16) { g.fillStyle = v < 0.08 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; g.fillRect(x, y, 2, 1); } }
  }
  GSH.pat = ctx.createPattern(c, 'repeat');
  return GSH.pat;
}
// text with a dark edge, so it reads over any part of the picture
function gsText(t, x, y, align, size, col, w) {
  ctx.font = gsMono(w || 700, size); ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(t, x, y);
  ctx.fillStyle = col || GSH.col; ctx.fillText(t, x, y);
}
// a path stroked twice: a dark edge, then the white line
function gsStroke(path, lw) {
  ctx.lineWidth = (lw || 1.6) + 2.4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); path(); ctx.stroke();
  ctx.lineWidth = lw || 1.6; ctx.strokeStyle = GSH.col; ctx.beginPath(); path(); ctx.stroke();
}
const gsNum = n => Math.round(n).toLocaleString('en-US');
function drawGunnerScreen(L) {
  const p = player.plane, W = L.W, H = L.H, cx = W / 2, cy = H / 2, k = Math.min(W, H) / 760, hs = L.hs;
  if (!p) return;
  const Wp = GS_W[p.sel];
  ctx.save();
  // the picture's grain, scan lines and dark corners
  const pat = gsGrain();
  ctx.save(); ctx.translate((Math.random() * 192) | 0, (Math.random() * 192) | 0); ctx.fillStyle = pat; ctx.fillRect(-192, -192, W + 384, H + 384); ctx.restore();
  const vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.35, cx, cy, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // the frame's corner marks
  const fx = W * 0.07, fy = H * 0.09, fl = 34 * k;
  gsStroke(() => {
    for (const [x, y, sx, sy] of [[fx, fy, 1, 1], [W - fx, fy, -1, 1], [fx, H - fy, 1, -1], [W - fx, H - fy, -1, -1]]) { ctx.moveTo(x + sx * fl, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * fl); }
  }, 2);
  // the crosshair, by weapon: the cannon's fine cross, the howitzer's big brackets, a diamond for the guided weapons
  const g = 12 * k, R = 54 * k;
  if (Wp.k === 'gun') {
    gsStroke(() => { ctx.moveTo(cx - R, cy); ctx.lineTo(cx - g, cy); ctx.moveTo(cx + g, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy - g); ctx.moveTo(cx, cy + g); ctx.lineTo(cx, cy + R); for (let i = 1; i <= 3; i++) { const t = g + (R - g) * i / 4; ctx.moveTo(cx - 4 * k, cy + t); ctx.lineTo(cx + 4 * k, cy + t); } }, 1.6);
  } else if (Wp.k === 'how') {
    const b = 70 * k, bl = 22 * k;
    gsStroke(() => {
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(cx + sx * b, cy + sy * (b - bl)); ctx.lineTo(cx + sx * b, cy + sy * b); ctx.lineTo(cx + sx * (b - bl), cy + sy * b); }
      ctx.moveTo(cx - b * 0.55, cy); ctx.lineTo(cx - g, cy); ctx.moveTo(cx + g, cy); ctx.lineTo(cx + b * 0.55, cy); ctx.moveTo(cx, cy - b * 0.55); ctx.lineTo(cx, cy - g); ctx.moveTo(cx, cy + g); ctx.lineTo(cx, cy + b * 0.55);
    }, 2);
  } else {
    const d = 26 * k;
    gsStroke(() => { ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy); ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy); ctx.closePath(); ctx.moveTo(cx - d * 2.2, cy); ctx.lineTo(cx - d * 1.3, cy); ctx.moveTo(cx + d * 1.3, cy); ctx.lineTo(cx + d * 2.2, cy); }, 1.8);
  }
  ctx.fillStyle = GSH.col; ctx.fillRect(cx - 1.2, cy - 1.2, 2.4, 2.4);
  // the blast's reach on the ground round the spot (for the 105 and the guided weapons)
  const q = w2s(GS.sx, GS.sz, GS.sy);
  if (Wp.k !== 'gun' && q[2] > 0) {
    const r = Wp.R * pxPerUnit(q[2]) / hs;
    if (r > 8 && r < Math.max(W, H)) { ctx.setLineDash([5 * k, 6 * k]); gsStroke(() => ctx.arc(cx, cy, r, 0, TAU), 1.2); ctx.setLineDash([]); }
  }
  // a hit: the crosshair flashes
  if (GS.hitT > 0) { ctx.globalAlpha = GS.hitT / 0.35; gsStroke(() => ctx.arc(cx, cy, 18 * k + (0.35 - GS.hitT) * 90 * k, 0, TAU), 2); ctx.globalAlpha = 1; }
  // the tracked target: a box round it that follows it, TRK over it
  if (GS.trk) {
    const tp = fjTgtPos(GS.trk, [0, 0, 0]), t2 = w2s(tp[0], tp[2], tp[1]);
    if (t2[2] > 0) {
      const tx = t2[0] / hs, ty = t2[1] / hs, bs = Math.max(14 * k, Math.min(90 * k, 30 * pxPerUnit(t2[2]) / hs));
      gsStroke(() => ctx.rect(tx - bs, ty - bs, bs * 2, bs * 2), 1.6);
      gsText('TRK', tx, ty - bs - 10 * k, 'center', 13 * k);
    }
  }
  // north: a small arrow in the upper right of the picture, pointing the way north lies in it
  {
    const n = w2s(GS.sx, GS.sz, GS.sy - 200), ax = n[0] / hs - q[0] / hs, ay = n[1] / hs - q[1] / hs, al = Math.hypot(ax, ay) || 1, ux = ax / al, uy = ay / al;
    const nx = W - fx - 46 * k, ny = fy + 64 * k, nl = 22 * k;
    if (q[2] > 0 && n[2] > 0) {
      gsStroke(() => { ctx.moveTo(nx - ux * nl, ny - uy * nl); ctx.lineTo(nx + ux * nl, ny + uy * nl); ctx.moveTo(nx + ux * nl, ny + uy * nl); ctx.lineTo(nx + ux * nl * 0.45 - uy * nl * 0.35, ny + uy * nl * 0.45 + ux * nl * 0.35); ctx.moveTo(nx + ux * nl, ny + uy * nl); ctx.lineTo(nx + ux * nl * 0.45 + uy * nl * 0.35, ny + uy * nl * 0.45 - ux * nl * 0.35); }, 1.6);
      gsText('N', nx + ux * (nl + 12 * k), ny + uy * (nl + 12 * k), 'center', 13 * k);
    }
  }
  // the numbers round the edges
  const fs = 14 * k, lh = 20 * k, x0 = fx + 8 * k, x1 = W - fx - 8 * k, yT = fy + 22 * k, yB = H - fy - 22 * k;
  const zx = Math.round(GS_FOV[0] / GS_FOV[GS.zoom] * 10) / 10;
  gsText(GS_MODES[GS.mode] + '  ' + GS_FOVN[GS.zoom] + '  ' + zx + 'X', x0, yT, 'left', fs);
  gsText(GS.trk ? 'POINT TRACK' : 'AREA TRACK', x0, yT + lh, 'left', fs * 0.9, GSH.dim);
  // (Zulu time: the game's clock is St. Louis's, six hours behind)
  const zt = (game.clock + 6) % 24, hh = Math.floor(zt), mm = Math.floor((zt - hh) * 60), ss = Math.floor(((zt - hh) * 60 - mm) * 60);
  gsText(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0') + 'Z', cx, yT, 'center', fs);
  if (GS.limit && Math.floor(game.time * 3) % 2) gsText('GIMBAL LIMIT', cx, yT + lh, 'center', fs, GSH.warn);
  if (!p.air) gsText('SAFE: ON THE GROUND', cx, yT + lh * 2, 'center', fs, GSH.warn);
  if (GS.laseT > 0 || Wp.k === 'grf') gsText(Math.floor(game.time * 4) % 2 || GS.laseT <= 0 ? 'LASE' : 'LASE *', x1, yT, 'right', fs);
  const slr = GS.slant || 0;
  gsText('SLR ' + gsNum(slr / 10) + ' M', x0, yB - lh * 2, 'left', fs);
  gsText('AZ ' + String(Math.round(((GS.az * 180 / Math.PI) + 90 + 360) % 360)).padStart(3, '0') + '  EL ' + Math.round(GS.el * 180 / Math.PI), x0, yB - lh, 'left', fs);
  // (the spot's grid reference: St. Louis is in UTM zone 15S; easting and northing from where it is on the map)
  const E = 740000 + Math.round(GS.sx / 10), N = 4290000 - Math.round(GS.sy / 10);
  gsText('15S ' + String(E % 100000).padStart(5, '0') + ' ' + String(N % 100000).padStart(5, '0'), x0, yB, 'left', fs);
  const agl = Math.max(0, p.z - groundAt(p.x, p.y, p.z + 5));
  gsText('ALT ' + gsNum(agl * 0.328084 / 10 * 10) + ' FT AGL', x1, yB - lh * 2, 'right', fs);
  gsText('GS ' + Math.round(p.v * 0.194384) + ' KT  HDG ' + String(Math.round(((p.a * 180 / Math.PI) + 90 + 360) % 360)).padStart(3, '0'), x1, yB - lh, 'right', fs);
  const od = GS.has ? Math.hypot(p.x - GS.tx, p.y - GS.ty) : 0;
  gsText(!GS.ap ? 'AUTOPILOT OFF  O' : Math.abs(od - GS.R) < GS.R * 0.25 ? 'ORBIT L ' + (GS.R / 1000).toFixed(1) + ' KM' : 'TRANSIT ' + (od / 10000).toFixed(1) + ' KM', x1, yB, 'right', fs, GS.ap ? GSH.col : GSH.warn);
  // the weapons, the one picked boxed, rounds left or the reload's countdown
  let wy = cy - lh * 2.2;
  GS_W.forEach((w, i) => {
    const n = p.am[w.k], t = (i + 1) + ' ' + w.hud.padEnd(8, ' ') + (n > 0 ? String(n).padStart(4, ' ') : ' RLD ' + gsRlLeft(p, i));
    gsText(t, x0, wy, 'left', fs * 0.95, n > 0 ? GSH.col : GSH.dim);
    if (i === p.sel) { ctx.font = gsMono(700, fs * 0.95); const tw = ctx.measureText(t).width; gsStroke(() => ctx.rect(x0 - 5 * k, wy - lh * 0.48, tw + 10 * k, lh * 0.96), 1.2); }
    wy += lh * 1.15;
  });
  // a shell or missile on its way: its time of flight counting down
  const fly = GS.shots.filter(r => r.W.k === 'how').length + GS.msl.length + GS.bombs.length;
  if (fly) gsText('TOF ' + Math.max(0, (GS.tof || 0)).toFixed(1) + '  ' + fly + ' AWAY', cx, yB, 'center', fs);
  const hp = clamp(p.hp / p.T.hp, 0, 1);
  if (hp < 0.6) gsText('AIRFRAME ' + Math.round(hp * 100) + '%', cx, yB - lh, 'center', fs, Math.floor(game.time * 2) % 2 ? GSH.warn : GSH.col);
  ctx.restore();
  GS.tof = Math.max(0, (GS.tof || 0) - (1 / 60));
  drawWanted(W - 14, 14 + H * 0.12);
}
// ---------- the pilot's view: the weapons card and the flight card, in the game's own style ----------
function drawGunshipCards(L) {
  const p = player.plane;
  if (!p || p.type !== 'gunship') return;
  const x = L.weapon.x, y = L.weapon.y, w = CARD_W, h = CARD_H;
  uiPanel(x, y, w, h);
  ctx.textBaseline = 'alphabetic';
  GS_W.forEach((W, i) => {
    const cx = x + 16 + (i % 2) * (w / 2 - 6), cy = y + 32 + Math.floor(i / 2) * 32, on = i === p.sel, n = p.am[W.k];
    if (on) { ctx.fillStyle = 'rgba(255,179,71,0.22)'; rrect(ctx, cx - 8, cy - 21, w / 2 - 14, 28, 7); ctx.fill(); }
    ctx.font = hudFont(800, 11); ctx.textAlign = 'left'; ctx.fillStyle = on ? UI.accent : 'rgba(255,255,255,0.55)'; ctx.fillText(String(i + 1), cx, cy - 3);
    ctx.font = hudFont(800, 13); ctx.fillStyle = n > 0 ? '#ffffff' : 'rgba(255,255,255,0.4)'; ctx.fillText(W.hud, cx + 14, cy);
    ctx.textAlign = 'right'; ctx.font = hudFont(900, 15); ctx.fillText(n > 0 ? String(n) : 'RLD', cx + w / 2 - 28, cy);
  });
  const v = L.vehicle;
  if (!v) return;
  uiPanel(v.x, v.y, w, h);
  ctx.textAlign = 'left'; ctx.font = hudFont(800, 16); ctx.fillStyle = '#ffffff'; ctx.fillText('AC-130J', v.x + 18, v.y + 30);
  ctx.font = hudFont(800, 11); ctx.fillStyle = GS.ap ? UI.accent : 'rgba(255,255,255,0.5)'; ctx.fillText(GS.ap ? 'AUTOPILOT' : 'O: AUTOPILOT', v.x + 92, v.y + 29);
  const kt = Math.round(Math.abs(p.v) * 0.194384), ft = Math.round(Math.max(0, p.z - groundAt(p.x, p.y, p.z + 5)) * 0.328084 / 10) * 10;
  ctx.font = hudFont(900, 26); ctx.fillStyle = '#ffffff'; ctx.fillText(String(kt), v.x + 18, v.y + 66); const tw = ctx.measureText(String(kt)).width;
  ctx.font = hudFont(800, 12); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('kt', v.x + 18 + tw + 5, v.y + 66);
  const stall = p.air && p.v < GS_SPEC.vs1 + 10 && Math.floor(game.time * 4) % 2;
  ctx.font = hudFont(900, 14); ctx.fillStyle = stall ? UI.bad : '#ffffff'; ctx.textAlign = 'right'; ctx.fillText(stall ? 'STALL' : ft.toLocaleString('en-US') + ' ft', v.x + w - 18, v.y + 31); ctx.textAlign = 'left';
  cardBar(v.x + 118, v.y + 46, w - 136, 'Throttle', p.thr, UI.cool);
  const hp = clamp(p.hp / p.T.hp, 0, 1);
  cardBar(v.x + 118, v.y + 70, w - 136, '', hp, hp > 0.5 ? UI.good : hp > 0.25 ? UI.warn : UI.bad);
}
