// ---------- HUD and map ----------
// the little gun, crate and health icons, used by the HUD and painted onto the 3D crates
function drawPickupGlyph(type, x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col || '#101612';
  if (type === 'health') { ctx.fillRect(-2, -6, 4, 12); ctx.fillRect(-6, -2, 12, 4); }
  else if (type === 'ammo') { for (const ox of [-4, 0, 4]) { ctx.fillRect(ox - 1.4, -2.5, 2.8, 7.5); ctx.beginPath(); ctx.arc(ox, -2.5, 1.4, Math.PI, 0); ctx.fill(); } }
  else if (type === 'smg') { ctx.fillRect(-7, -3, 12, 4.4); ctx.fillRect(-1.8, 1.4, 2.8, 5); ctx.fillRect(2.6, 1.4, 2.2, 3.6); ctx.fillRect(5, -1.8, 3, 2.2); }
  else if (type === 'shotgun') { ctx.fillRect(-9, -2, 18, 3); ctx.fillRect(-9, -2, 5.5, 5.5); ctx.fillRect(0.5, 1, 5, 2); }
  else if (type === 'cannon') { ctx.fillRect(-6, -4, 13, 5); ctx.fillRect(-6, 1, 4, 6); ctx.beginPath(); ctx.arc(-0.5, 1.5, 2.6, 0, TAU); ctx.fill(); }
  else if (type === 'zapper') { ctx.fillRect(-7, -2.5, 9, 5); ctx.fillRect(-6, 2.5, 3.4, 4.5); ctx.beginPath(); ctx.moveTo(3, -5); ctx.lineTo(9, -1); ctx.lineTo(5.5, 0); ctx.lineTo(9, 5); ctx.lineTo(3, 1); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill(); }
  else if (type === 'minigun') { for (const oy of [-3.6, -1.2, 1.2]) ctx.fillRect(-3, oy, 12, 1.8); ctx.fillRect(-9, -4.5, 7, 7.5); ctx.fillRect(-7, 3, 3, 4); }
  else if (type === 'launcher') { ctx.fillRect(-9, -3.5, 17, 6); ctx.fillRect(-4, 2.5, 3, 4.5); ctx.beginPath(); ctx.arc(8, -0.5, 3.4, 0, TAU); ctx.fill(); }
  else if (type === 'rail') { ctx.fillRect(-10, -1.5, 20, 3); ctx.fillRect(-10, -4, 9, 2); ctx.fillRect(-10, 1.5, 4, 5); ctx.fillRect(4, -3.5, 2, 7); }
  else { ctx.fillRect(-5, -3.5, 10, 4); ctx.fillRect(-5, 0.5, 3.6, 5.5); }
  ctx.restore();
}
// side views of each gun for the weapon card: solid white silhouettes, muzzle to the right, drawn in a box
// about 124 by 60 centred on x, y. Every part is filled white, so only the outline of the shape shows.
function drawGunProfile(type, x, y, s) {
  const W = '#ffffff', S = W, G = W;
  const R = (x0, y0, w, h, r, c) => { ctx.fillStyle = c; rrect(ctx, x0, y0, w, h, r || 0); ctx.fill(); };
  const P = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); for (let k = 0; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]); ctx.closePath(); ctx.fill(); };
  const L = () => {}; // detail lines are left out of a silhouette
  const dot = (cx, cy, r, c) => { if (c) { ctx.fillStyle = c; circle(cx, cy, r); } };
  const guard = (cx, cy, r) => { ctx.strokeStyle = W; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI); ctx.lineTo(cx - r, cy - 1); ctx.stroke(); };
  const trig = (tx, ty) => { ctx.strokeStyle = S; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx - 1, ty + 5, tx - 3.5, ty + 7); ctx.stroke(); };
  const ribs = (x0, y0, x1, y1, n, dx) => { for (let k = 0; k < n; k++) L(x0 + k * dx, y0, x1 + k * dx, y1); };
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (type === 'tank') {
    // the Abrams from the side: the skirts over the tracks with their raked front, the hull and its long glacis,
    // the low wedge-fronted turret with its bustle reaching back, the weapon station on top, and the long gun
    // with its bore evacuator
    P([-56, 4, 30, 4, 40, 12, 32, 22, -50, 22, -58, 13], W);
    P([-60, 6, -60, -4, 6, -4, 36, 2, 36, 6], W);
    P([-62, -4, -62, -17, -24, -21, 14, -20, 24, -13, 20, -4], W);
    R(-52, -21, 26, 4, 1, W); R(-8, -28, 9, 8, 1.5, W); R(-2, -27, 20, 2.4, 1, W);
    R(18, -15.5, 44, 4.4, 1.5, W); R(34, -16.8, 12, 7, 2, W); R(58, -16.3, 4, 6, 1, W);
  } else if (type === 'fist') {
    // a clenched fist from the side, knuckles forward: the wrist, the rounded fist, the finger
    // knuckles stepping down its front and the thumb wrapped across them
    R(-44, -8, 26, 20, 5, W);
    R(-24, -20, 44, 40, 13, W);
    for (const [cx, cy, r] of [[18, -12, 9], [21, -2, 9], [21, 8, 8.5], [17, 17, 7.5]]) { ctx.fillStyle = W; circle(cx, cy, r); }
    P([-22, -2, 6, -6, 14, -2, 10, 4, -20, 10], W);
    ctx.fillStyle = W; circle(-14, -20, 6); circle(2, -22, 6);
  } else if (type === 'pistol' || type === 'golden' || !type) {
    P([-27, -2, -10, -2, -5, 25, -23, 27], G); R(-25, 25, 20, 4, 1.5, S);
    for (let gy = 4; gy < 22; gy += 4) for (let gx = -21; gx < -10; gx += 4) dot(gx + gy * 0.18, gy, 0.8);
    P([-32, -4, 24, -4, 24, 2, -1, 2, -5, 7, -27, 5], W); guard(-1, 4, 7); trig(1, 3);
    R(-34, -17, 60, 14, 2.5, W); R(26, -14, 3.5, 8, 1, S); dot(28, -10, 1.2);
    ribs(-30, -15, -30, -6, 5, 3); R(-6, -16, 13, 5, 1.2, S); L(-6, -11, 7, -11);
    R(21, -20, 3, 3, 0.5, W); R(-31, -20, 6, 3, 0.5, W); L(-34, -4, 26, -4); dot(6, -1, 1.4); dot(-20, -1, 1.1);
    P([-34, -12, -39, -17, -36, -19, -32, -15], W);
  } else if (type === 'smg') {
    R(-60, -13, 5, 22, 2, W); R(-56, -11, 23, 3.2, 1.2, S); R(-56, 3, 23, 3.2, 1.2, S); L(-58, -10, -58, 6);
    R(-34, -15, 57, 17, 3, W); R(-30, -19, 48, 4, 1, S); for (let k = 0; k < 9; k++) L(-28 + k * 5, -19, -28 + k * 5, -15);
    R(-6, -12, 13, 5.5, 1.2, S); L(-34, -5, 23, -5); dot(-24, -9, 1.3); dot(12, -9, 1.3);
    R(23, -12, 23, 10, 2, W); for (let k = 0; k < 4; k++) R(26 + k * 5, -9.5, 3, 5, 1.5, S); R(46, -10, 6, 6, 1.5, S); dot(49, -7, 1.1);
    P([-3, 2, 9, 2, 15, 31, 3, 32], G); ribs(0, 8, 2, 28, 3, 3.5); R(2, 30, 14, 3, 1, S);
    P([-29, 2, -17, 2, -20, 25, -32, 25], G); guard(-11, 5, 6); trig(-9, 4);
    R(-27, -24, 5, 5, 1, W); R(39, -16, 3, 4, 0.5, W);
  } else if (type === 'shotgun') {
    P([-26, -14, -26, 2, -58, 12, -61, 1, -58, -12], W); R(-65, -14, 5, 28, 2, G); L(-30, -9, -55, -6); L(-30, -3, -54, 4);
    R(-28, -15, 25, 16, 3, W); R(-21, -12, 11, 5, 1.2, S); L(-28, -4, -3, -4); dot(-25, -1, 1.1); dot(-7, -1, 1.1);
    R(-4, -14, 64, 6, 2, W); R(-4, -7.5, 54, 5.5, 2, S); R(48, -8.5, 5, 7.5, 1.5, W); dot(59, -15, 1.8, W);
    R(8, -10, 25, 11, 4, G); ribs(11, -9, 11, 0, 5, 4.5);
    guard(-14, 2, 6); trig(-12, 1);
  } else if (type === 'cannon') {
    P([-28, -2, -13, -2, -6, 26, -25, 28], G); dot(-17, 10, 1.6, S); L(-24, 4, -20, 24); L(-12, 4, -9, 24);
    P([-33, -17, -2, -17, -2, 0, -12, 0, -16, 5, -30, 2], W);
    R(-19, -16, 21, 15, 4, S); for (let k = 0; k < 4; k++) L(-15 + k * 5, -14, -15 + k * 5, -3);
    R(2, -17, 50, 9, 2, W); R(2, -8, 38, 5.5, 1.5, S); L(4, -5.5, 36, -5.5); P([45, -17, 51, -17, 51, -22, 47, -22], W);
    R(-31, -21, 5, 4, 0.5, W); P([-32, -16, -39, -23, -35, -25, -28, -16], W); dot(-6, -9, 1.4);
    guard(-8, 3, 6); trig(-6, 2);
  } else if (type === 'zapper') {
    P([-31, 0, -18, 0, -20, 26, -33, 26], G); ribs(-29, 5, -30, 22, 3, 3.5);
    P([-22, -19, -6, -19, -13, -29], W);
    ctx.fillStyle = W; ctx.beginPath(); ctx.ellipse(-8, -8, 28, 13, 0, 0, TAU); ctx.fill();
    dot(-15, -9, 5, S); L(-15, -9, -12, -12); dot(0, -10, 2.2, S); dot(6, -10, 2.2, S);
    R(18, -11, 18, 6, 2, S);
    for (let k = 0; k < 3; k++) { ctx.strokeStyle = W; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.ellipse(22 + k * 7, -8, 2.4, 9 - k, 0, 0, TAU); ctx.stroke(); }
    dot(42, -8, 4, W);
    guard(-11, 4, 5); trig(-9, 3);
  } else if (type === 'minigun') {
    R(-57, -12, 7, 18, 2, S); R(-51, -19, 31, 31, 5, W); for (let k = 0; k < 4; k++) L(-46, -13 + k * 5, -26, -13 + k * 5);
    ctx.strokeStyle = W; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-46, -19); ctx.lineTo(-46, -27); ctx.lineTo(-25, -27); ctx.lineTo(-25, -19); ctx.stroke();
    R(-44, 12, 9, 15, 3, G); P([-30, 12, -22, 12, -18, 28, -26, 30], G); ribs(-27, 15, -24, 27, 2, 3);
    for (const [k, oy] of [-13, -8.5, -4, 0.5].entries()) R(-20, oy, 72, 3.6, 1.6, k % 2 ? S : W);
    for (const cx of [-18, 12, 46]) { R(cx, -16, 6, 22, 2, W); L(cx + 3, -15, cx + 3, 5); }
  } else if (type === 'launcher') {
    P([-63, -18, -55, -14, -55, 4, -63, 8], S); R(-57, -14, 94, 18, 7, W); R(36, -17, 14, 24, 4, S); P([50, -12, 61, -5, 50, 2], W);
    R(-32, -15, 4, 20, 1, S); R(10, -15, 4, 20, 1, S); for (let k = 0; k < 4; k++) L(-48 + k * 4, -12, -44 + k * 4, 2);
    R(-10, -24, 22, 8, 2, G); dot(10, -20, 2.2, W); L(-6, -16, -6, -14); L(8, -16, 8, -14);
    P([8, 4, 17, 4, 15, 21, 6, 21], G); P([-17, 4, -6, 4, -9, 27, -20, 27], G); R(-42, 4, 15, 6, 2, G);
    guard(-2, 7, 5); trig(0, 6); L(-57, -5, 36, -5);
  } else if (type === 'rail') {
    P([-61, -10, -34, -10, -34, 6, -56, 11, -61, 4], W); R(-52, -6, 12, 6, 3, S);
    R(-35, -15, 66, 19, 4, W); for (let k = 0; k < 5; k++) { R(-27 + k * 11, -19, 6, 27, 2, S); L(-24 + k * 11, -17, -24 + k * 11, 6); }
    R(-31, -7, 60, 2.5, 1, G);
    R(31, -13, 27, 4, 1, W); R(31, -3, 27, 4, 1, W); R(31, -9, 4, 6, 0, S);
    R(-19, -28, 32, 7, 3, W); R(-14, -21, 3, 3, 0, S); R(6, -21, 3, 3, 0, S); dot(13, -24.5, 2, S);
    P([-31, 4, -20, 4, -23, 27, -34, 27], G); guard(-15, 6, 5); trig(-13, 5);
  }
  ctx.restore();
}
const hudFont = (w, s) => w + ' ' + s + 'px Overpass, system-ui, sans-serif';
// the HUD's colours: dusky violet glass with a warm amber edge, like the sunset over the city
const UI = { glass: 'rgba(14,10,26,0.55)', panel: 'rgba(24,17,40,0.86)', deep: 'rgba(14,10,26,0.9)', edge: 'rgba(255,179,71,0.55)', accent: '#ffb347', coral: '#ff6f61', text: '#fff4e6', dim: '#cbbfe2', ink: '#1a1222', good: '#7ee08a', warn: '#ffd166', bad: '#ff5a4e', cool: '#7fd8ff' };
// HUD units: the HUD is drawn at view.hud scale, in a W by H space. Corners: money and health top left,
// wanted stars top right, the minimap bottom left, the weapon card (and the vehicle card beside it) bottom
// right (above it where the window is narrow).
const CARD_W = 250, CARD_H = 84, STATUS_H = 56;
function hudLayout() {
  const hs = view.hud, W = view.w / hs, H = view.h / hs, R = 70;
  const L = { hs, W, H, radar: { x: 16 + R, y: H - 16 - R, r: R } };
  const bottom = H - 14, two = !!(player.car || player.plane), side = W - 28 - CARD_W * 2 - 10 > 0;
  L.weapon = { x: W - 14 - CARD_W, y: bottom - CARD_H };
  L.vehicle = two ? (side ? { x: L.weapon.x - 10 - CARD_W, y: L.weapon.y } : { x: L.weapon.x, y: L.weapon.y - 10 - CARD_H }) : null;
  L.cardsTop = L.vehicle ? Math.min(L.vehicle.y, L.weapon.y) : L.weapon.y;
  L.cw = CARD_W; L.ch = CARD_H; L.btnY = 14 + STATUS_H + 10;
  // a route's End route button under the Garage button, and its next-turn card under that (09c_nav.js)
  L.navBtn = { x: 14, y: L.btnY + 88, w: 132, h: 36 }; L.navCue = { x: 14, y: L.btnY + 132, w: 226, h: 58 };
  return L;
}
function radarRect() { const L = hudLayout(); return { x: L.radar.x * L.hs, y: L.radar.y * L.hs, r: L.radar.r * L.hs }; }
// a HUD panel: plain see-through dark glass, no outline
function uiPanel(x, y, w, h) { ctx.fillStyle = UI.glass; rrect(ctx, x, y, w, h, 12); ctx.fill(); }
function fitText(s, w) {
  if (ctx.measureText(s).width <= w) return s;
  while (s.length > 3 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s + '…';
}
const fmtTime = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function drawHUD() {
  if (game.state === 'title' || game.state === 'dealer' || game.state === 'pc') return; // (a car store's menu, the apartment's computer: the picture is theirs)
  const L = hudLayout(), d = view.dpr;
  ctx.setTransform(d * L.hs, 0, 0, d * L.hs, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // (a Story cutscene: only its black bars, subtitles and cards; 09e_story.js)
  if (STORY.cineOn || STORY.cineK > 0.5) { STORY.hud(L); drawToasts(L.W / 2, 14 + L.H * 0.11, L.W - 40); drawBanner(L.W / 2, L.H * 0.34, L.W); drawFade(L.W, L.H); return; }
  drawStatus(14, 14);
  drawWanted(L.W - 14, 14);
  NAV.drawHUD(L); // (the route's next turn, 09c_nav.js)
  drawDistrict(L);
  drawRadar(L.radar.x, L.radar.y, L.radar.r);
  // (in the fighter jet its own cards take their place in the chase view, and in the cockpit the HUD shows it all)
  if (fjIn()) { if (!fjCockpit()) drawFighterCards(L); else drawFighterStores(L); }
  else {
    drawWeaponCard(L.weapon.x, L.weapon.y);
    if (L.vehicle) { if (player.plane) drawPlaneCard(L.vehicle.x, L.vehicle.y); else drawCarCard(L.vehicle.x, L.vehicle.y); }
  }
  if (fjIn() && game.state !== 'map') drawFighterHUD(); // (09b_fighter_hud.js)
  if (MOUSE.active() && game.state === 'play') drawCrosshair(L.W / 2, L.H / 2);
  const narrow = L.W < 820, topY = narrow ? 104 : 14, maxW = narrow ? L.W - 28 : Math.max(300, L.W - 560);
  const objH = drawObjective(L.W / 2, topY, maxW) || STORY.drawObj(L.W / 2, topY, maxW);
  drawToasts(L.W / 2, topY + (objH ? objH + 10 : 0), maxW);
  drawBanner(L.W / 2, L.H * 0.34, L.W);
  // the prompt sits low in the middle, or above the cards where the screen is narrow
  const cardsLeft = L.vehicle ? Math.min(L.vehicle.x, L.weapon.x) : L.weapon.x;
  drawPrompt(L.W / 2, L.W / 2 + 180 > cardsLeft ? L.cardsTop - 24 : L.H - 40, L.W);
  drawEdgeArrow(L.W, L.H, L.hs);
  STORY.hud(L); // (Story: subtitles, markers, its mission's panels)
  if (game.state === 'map') drawBigMap(L.W, L.H);
  drawHurt(L.W, L.H);
  drawFade(L.W, L.H);
}
// top left: cash, and your health as a plain bar under it
function drawStatus(x, y) {
  ctx.font = hudFont(900, 26);
  const txt = money(save.cash), w = Math.max(210, ctx.measureText(txt).width + 36), hp = clamp(player.hp / 100, 0, 1);
  uiPanel(x, y, w, STATUS_H);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = UI.text; ctx.fillText(txt, x + 16, y + 31);
  const bx = x + 16, bw = w - 32;
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; rrect(ctx, bx, y + 40, bw, 7, 3.5); ctx.fill();
  if (hp > 0.005) { ctx.fillStyle = hp > 0.5 ? UI.good : hp > 0.25 ? UI.warn : UI.bad; rrect(ctx, bx, y + 40, Math.max(7, bw * hp), 7, 3.5); ctx.fill(); }
}
function starPath(cx, cy, R, r) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const an = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? r : R; ctx.lineTo(cx + Math.cos(an) * rad, cy + Math.sin(an) * rad); }
  ctx.closePath();
}
const starLine = { txt: '', a: 0, at: 0 };
function drawWanted(rx, y) {
  const n = 5, R = 12.5, gap = 6, w = n * R * 2 + (n - 1) * gap + 24, x = rx - w, lvl = heatLevel(), frac = game.heat - lvl;
  const unseen = game.time - game.lastSeen, eyes = lvl >= 1 && (game.seenNow || unseen < 0.6), blink = lvl >= 1 && !eyes && Math.floor(game.time * 2.6) % 2 === 0;
  uiPanel(x, y, w, 46);
  if (eyes) { ctx.strokeStyle = Math.floor(game.time * 6) % 2 ? 'rgba(255,74,61,0.9)' : 'rgba(61,123,255,0.9)'; ctx.lineWidth = 2; rrect(ctx, x + 1, y + 1, w - 2, 44, 9); ctx.stroke(); }
  for (let k = 0; k < n; k++) {
    const cx = x + 12 + R + k * (R * 2 + gap), cy = y + 23.5, fill = k < lvl ? 1 : k === lvl ? frac : 0, sc = 1 + (k === lvl - 1 ? game.starPop * 0.5 : 0);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    starPath(0, 0, R, R * 0.45);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    if (fill > 0.02) {
      ctx.save(); ctx.clip();
      ctx.globalAlpha = fill < 1 ? 0.55 : blink ? 0.35 : 1; ctx.fillStyle = UI.accent;
      ctx.fillRect(-R, -R + 2 * R * (1 - fill), 2 * R, 2 * R * fill);
      ctx.restore();
    }
    starPath(0, 0, R, R * 0.45);
    ctx.globalAlpha = 1; ctx.strokeStyle = k < lvl ? UI.ink : 'rgba(255,244,230,0.6)'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  let line = null;
  if (game.crime) line = game.crime.label;
  else if (lvl >= 1) {
    const D = game.disp;
    if (eyes) line = 'Police have eyes on you';
    else if (D && D.chasing === 0 && D.eta > 0) line = 'Police on the way, ' + Math.ceil(D.eta) + ' s';
    else line = unseen < heatGrace() ? 'Searching for you' : 'Losing them';
  }
  // the line under the stars is plain white text that fades in when it changes and out when it ends
  const SL = starLine, now = game.time, dt = clamp(now - SL.at, 0, 0.1); SL.at = now;
  if (line && line !== SL.txt) { SL.txt = line; SL.a = 0; }
  SL.a = clamp(SL.a + (line ? dt * 4 : -dt * 3), 0, 1);
  if (SL.a > 0.01 && SL.txt) {
    ctx.globalAlpha = SL.a; ctx.font = hudFont(800, 13); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(10,6,20,0.65)'; ctx.lineJoin = 'round';
    const t = fitText(SL.txt, Math.max(w, 260)); ctx.strokeText(t, rx - 4, y + 66); ctx.fillStyle = game.crime ? UI.accent : '#ffffff'; ctx.fillText(t, rx - 4, y + 66);
    ctx.globalAlpha = 1;
  }
}
function radarTurn() { return cam3.mode !== 'top' ? -Math.PI / 2 - (cam3.yaw + cam3.orbit) : 0; }
// the interstate the player is driving on, looked up a few times a second: a carriageway's own name, or on a
// ramp between two interstates the one it leads to; null off the highways (and when flying)
const RHW = { t: 0, name: null };
function radarHighway() {
  if (player.plane || game.time - RHW.t < 0.25) return player.plane ? null : RHW.name;
  RHW.t = game.time; RHW.name = null;
  const z = player.car ? player.car.z : player.z || 0;
  const n = nearestEdge(PP.x, PP.y, 80, e => e.kind === 'carriage' || (e.kind === 'ramp' && / to /.test(e.name)));
  if (!n || n.d > n.e.w / 2 + 6) return null;
  const e = n.e, c = e.cum; let i = 0; while (i < c.length - 2 && c[i + 1] < n.s) i++;
  const ez = e.z ? lerp(e.z[i], e.z[i + 1], clamp((n.s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1)) : 0;
  if (Math.abs(ez - z) > 10) return null; // (under or over it, not on it)
  RHW.name = e.kind === 'carriage' ? e.name : e.name.split(' to ')[1];
  return RHW.name;
}
function drawRadar(cx, cy, R) {
  const k = R / 1250, th = radarTurn();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.closePath();
  ctx.fillStyle = UI.deep; ctx.fill(); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(th);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(world.minimap, -PP.x * k, -PP.y * k, WORLD * k, WORLD * k);
  ctx.imageSmoothingEnabled = true;
  RUIN.radar(ctx, k); // (a nuke's crater and the scorched land round it, 08zo_ruin.js)
  NAV.drawRadar(ctx, k, R); // (the route, 09c_nav.js)
  const blip = (wx, wy, col, r, edge) => {
    let dx = (wx - PP.x) * k, dy = (wy - PP.y) * k;
    const d = Math.hypot(dx, dy);
    if (d > R - 7) { if (!edge) return; dx *= (R - 7) / d; dy *= (R - 7) / d; }
    ctx.fillStyle = col; circle(dx, dy, r); ctx.strokeStyle = '#0a0f0c'; ctx.lineWidth = 1.3; ctx.stroke();
  };
  for (const p of game.pickups) if (p.t <= 0) blip(p.x, p.y, PICKUPS[p.type].col, 2.8, false);
  for (const m of game.markers) blip(m.x, m.y, JOBS[m.type].col, 5, true);
  blip(world.places.shop.x, world.places.shop.y, '#ff7a1f', 4.5, false);
  for (const d of world.dealers || []) blip(d.x, d.y, '#ff4fa3', 4.5, false);
  const fl = Math.floor(game.time * 6) % 2;
  for (const c of game.cars) if (c.ai instanceof PoliceAI && !c.dead && !c.ai.leave) blip(c.x, c.y, fl ? '#ff4a3d' : '#3d7bff', 4, false);
  if (heli.on) blip(heli.x, heli.y, '#ffffff', 4, false);
  if (NET.on) SYNC.radar(blip); // (online: the other players, in their colours, on the rim when far)
  if (player.plane && world.rings) {
    // sky rings still to fly: the nearest one stays on the rim so you can always head for it
    let near = null, nd = 1e9;
    for (const r of world.rings) if (!(save.rings & (1 << r.id))) { const d = Math.hypot(r.x - PP.x, r.y - PP.y); if (d < nd) { nd = d; near = r; } }
    for (const r of world.rings) if (!(save.rings & (1 << r.id))) blip(r.x, r.y, '#ffb347', 4.5, r === near);
  }
  if (game.job) blip(game.job.tx, game.job.ty, '#ffd23f', 6.5, true);
  FILL.radar(ctx, k, R); // (the main line's train, 08z_fill.js)
  const a = player.plane ? player.plane.a : player.car ? player.car.a : player.dir;
  ctx.save(); ctx.rotate(a);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0a0f0c'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.lineWidth = 2.5; ctx.strokeStyle = UI.accent; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = UI.deep; ctx.beginPath(); ctx.arc(cx, cy, R + 3.2, 0, TAU); ctx.stroke();
  // on an interstate (or a ramp between two), its name in a small tag over the top of the radar
  const hw = radarHighway();
  if (hw) {
    ctx.font = hudFont(800, 11); const tw = ctx.measureText(hw).width + 14, ty = cy - R - 16;
    ctx.fillStyle = 'rgba(10,15,20,0.78)'; rrect(ctx, cx - tw / 2, ty - 9, tw, 18, 9); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(hw, cx, ty + 0.5);
  }
  // N marks north on the rim, wherever the turning radar has put it
  const na = -Math.PI / 2 + th, nx = cx + Math.cos(na) * (R + 2), ny = cy + Math.sin(na) * (R + 2);
  ctx.fillStyle = UI.accent; circle(nx, ny, 9);
  ctx.fillStyle = UI.ink; ctx.font = hudFont(900, 11); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', nx, ny + 1);
}
// the vehicle card, styled like the weapon card: the car's name, its speed in mph, and its health and boost
function cardBar(x, y, w, label, v, col) {
  ctx.font = hudFont(800, 11); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; rrect(ctx, x, y + 5, w, 6, 3); ctx.fill();
  if (v > 0.005) { ctx.fillStyle = col; rrect(ctx, x, y + 5, Math.max(6, w * clamp(v, 0, 1)), 6, 3); ctx.fill(); }
}
function cardSpeed(x, y, mph) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff'; ctx.font = hudFont(900, 30);
  const t = String(Math.round(mph)); ctx.fillText(t, x, y); const tw = ctx.measureText(t).width;
  ctx.font = hudFont(800, 12); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('mph', x + tw + 5, y);
}
function drawCarCard(x, y) {
  const c = player.car, w = CARD_W, h = CARD_H, hp = c.health / c.maxHp;
  uiPanel(x, y, w, h);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = hudFont(800, 16); ctx.fillStyle = '#ffffff';
  ctx.fillText(fitText(c.spec.name, 110), x + 18, y + 30);
  cardSpeed(x + 18, y + 66, Math.abs(c.u) * 0.2237);
  cardBar(x + 136, y + 30, w - 154, 'Health', hp, hp > 0.5 ? UI.good : hp > 0.25 ? UI.warn : UI.bad);
  // (in the tank the second bar is the gun loading its next round; Shift still boosts it)
  if (c.spec.tracked) cardBar(x + 136, y + 60, w - 154, 'Reload', clamp(1 - Math.max(0, player.fireT) * TANK_GUN.rate, 0, 1), player.fireT > 0 ? UI.warn : UI.good);
  else cardBar(x + 136, y + 60, w - 154, 'Boost', game.boost, c.boosting ? '#ffffff' : UI.cool);
}
// in a plane: its name, speed in mph, height in feet and the throttle, with a stall warning
function drawPlaneCard(x, y) {
  const p = player.plane, w = CARD_W, h = CARD_H, ft = Math.round(Math.max(0, p.z - groundAt(p.x, p.y, p.z + 5)) * 0.328 / 10) * 10;
  uiPanel(x, y, w, h);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = hudFont(800, 16); ctx.fillStyle = '#ffffff'; ctx.fillText(p.T.name, x + 18, y + 30);
  cardSpeed(x + 18, y + 66, p.v * 0.2237);
  ctx.font = hudFont(800, 11); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('Height', x + 136, y + 30);
  const stall = p.air && p.v < p.T.stall + 10 && Math.floor(game.time * 4) % 2;
  ctx.textAlign = 'right'; ctx.font = hudFont(900, 14); ctx.fillStyle = stall ? UI.bad : '#ffffff'; ctx.fillText(stall ? 'STALL' : ft + ' ft', x + w - 18, y + 31); ctx.textAlign = 'left';
  cardBar(x + 136, y + 60, w - 154, 'Throttle', p.thr, UI.cool);
}
// mouse aiming's crosshair in the middle of the picture: four short strokes round a dot, red over a target
function drawCrosshair(x, y) {
  const on = !!lock.t, g = 4 + 3 * (1 - MOUSE.aimK) + (player.fireT > 0 ? 2 : 0), l = 7;
  ctx.save(); ctx.lineCap = 'round';
  for (const [w, col] of [[4, 'rgba(10,6,20,0.6)'], [2, on ? '#ff3b3b' : '#ffffff']]) {
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath();
    ctx.moveTo(x - g - l, y); ctx.lineTo(x - g, y); ctx.moveTo(x + g, y); ctx.lineTo(x + g + l, y);
    ctx.moveTo(x, y - g - l); ctx.lineTo(x, y - g); ctx.moveTo(x, y + g); ctx.lineTo(x, y + g + l); ctx.stroke();
  }
  ctx.fillStyle = on ? '#ff3b3b' : '#ffffff'; circle(x, y, 1.6);
  ctx.restore();
}
function drawDistrict(L) {
  const D = game.district;
  if (!D.name || D.t <= 0 || game.state !== 'play' || wastedK() >= 0) return; // (not over the wasted moment's title)
  const age = D.max - D.t, ein = clamp(age / 0.55, 0, 1), eout = clamp(D.t / 0.45, 0, 1), ease = v => 1 - Math.pow(1 - v, 3);
  const a = Math.min(ein * 1.4, eout), slide = (1 - ease(ein)) * -60 + (1 - eout) * -30;
  const size = Math.round(clamp(L.W / 16, 34, 56)), x = 28 + slide, y = Math.max(L.H * 0.46, NAV.on ? L.navCue.y + L.navCue.h + size + 14 : 0); // (below a route's next-turn card)
  ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
  ctx.font = 'italic ' + hudFont(900, size); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const tw = Math.min(ctx.measureText(D.name).width, L.W - 60);
  ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,6,20,0.55)'; ctx.strokeText(D.name, x, y, L.W - 60);
  ctx.fillStyle = '#ffffff'; ctx.fillText(D.name, x, y, L.W - 60);
  ctx.fillStyle = UI.accent; rrect(ctx, x + 2, y + 10, tw * ease(clamp((age - 0.2) / 0.6, 0, 1)), 5, 2.5); ctx.fill();
  ctx.restore();
}
function weaponText() { if (inTank()) return [TANK_GUN.name, '\u221e']; const i = player.weapon, a = ammoOf(i); return [WEAPONS[i].name, a === Infinity ? '\u221e' : String(a)]; }
// the weapon card: a side view of the gun in your hand, its name and number key, and the ammo, large
function drawWeaponCard(x, y) {
  const w = inTank() ? TANK_GUN : WEAPONS[player.weapon], [nm, am] = weaponText();
  uiPanel(x, y, CARD_W, CARD_H);
  drawGunProfile(w.glyph, x + 68, y + CARD_H / 2 + 1, 0.82);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff';
  const room = CARD_W - 154; let fs = 16; ctx.font = hudFont(800, fs);
  while (fs > 11 && ctx.measureText(nm).width > room) ctx.font = hudFont(800, --fs);
  ctx.fillText(fitText(nm, room), x + 140, y + 34);
  ctx.font = hudFont(900, am === '\u221e' ? 34 : 28); ctx.fillText(am, x + 140, y + 66);
}
function drawHurt(W, H) {
  if (game.state === 'title') return;
  const low = !player.car && player.hp < 35 ? (35 - player.hp) / 35 * 0.32 * (0.75 + 0.25 * Math.sin(game.time * 6)) : 0;
  const a = Math.max(clamp(player.hurtT / 0.3, 0, 1) * 0.42, low);
  if (a < 0.01) return;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2);
  g.addColorStop(0, 'rgba(210,30,30,0)'); g.addColorStop(1, 'rgba(210,30,30,' + a.toFixed(3) + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function jobLine(J) {
  const m = Math.round(Math.hypot(J.tx - PP.x, J.ty - PP.y) / 10) + ' m';
  if (J.type === 'courier') return 'Deliver the package. ' + m;
  if (J.type === 'fragile') return 'Cargo ' + Math.max(0, Math.round(J.cargo)) + '% intact. ' + m;
  if (J.type === 'race') return 'Checkpoint ' + (J.cp + 1) + ' of ' + J.cps.length + '. ' + m;
  if (J.stage === 0) return J.wait > 0 ? 'Hold still while the crew boards' : 'Stop at the pickup. ' + m;
  return heatLevel() >= 1 ? 'Lose the police, then reach the hideout' : 'Hideout. ' + m;
}
function drawObjective(cx, y, maxW) {
  const J = game.job;
  if (!J) return 0;
  const info = JOBS[J.type], timer = J.time !== undefined ? Math.max(0, J.time) : null, sub = jobLine(J);
  ctx.font = hudFont(600, 14);
  const w = Math.min(maxW, Math.max(270, ctx.measureText(sub).width + 44 + (timer !== null ? 74 : 0))), x = cx - w / 2, h = 58;
  ctx.fillStyle = UI.accent; rrect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = UI.ink;
  ctx.font = hudFont(900, 16); ctx.fillText(info.name, x + 16, y + 25);
  ctx.font = hudFont(600, 14); ctx.fillText(fitText(sub, w - 32 - (timer !== null ? 74 : 0)), x + 16, y + 45);
  if (timer !== null) {
    ctx.textAlign = 'right'; ctx.font = hudFont(900, 24);
    ctx.fillStyle = timer < 10 && Math.floor(game.time * 4) % 2 ? '#b3261e' : UI.ink;
    ctx.fillText(fmtTime(timer), x + w - 16, y + 38);
  }
  return h;
}
function drawToasts(cx, y, maxW) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = hudFont(700, 15);
  for (const t of toasts) {
    const a = clamp(Math.min(t.t * 3, (t.dur - t.t) * 6, 1), 0, 1);
    const w = Math.min(maxW, ctx.measureText(t.text).width + 28);
    ctx.globalAlpha = a; ctx.fillStyle = UI.panel; rrect(ctx, cx - w / 2, y, w, 32, 16); ctx.fill();
    ctx.fillStyle = UI.text; ctx.fillText(fitText(t.text, w - 20), cx, y + 17);
    y += 38;
  }
  ctx.globalAlpha = 1;
}
function drawBanner(cx, y, W) {
  if (!banner) return;
  const b = banner, a = clamp(Math.min((b.dur - b.t) * 5, b.t * 2.5, 1), 0, 1), sc = 0.9 + 0.1 * clamp((b.dur - b.t) * 6, 0, 1);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, y); ctx.scale(sc, sc);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const size = Math.min(46, W / 9);
  ctx.font = 'italic ' + hudFont(900, Math.round(size));
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(6,16,20,0.85)'; ctx.lineJoin = 'round'; ctx.strokeText(b.title, 0, 0);
  ctx.fillStyle = b.col; ctx.fillText(b.title, 0, 0);
  ctx.font = hudFont(700, 17);
  const sub = fitText(b.sub, W - 40), sw = ctx.measureText(sub).width + 26;
  ctx.fillStyle = 'rgba(6,16,20,0.75)'; rrect(ctx, -sw / 2, 12, sw, 30, 15); ctx.fill();
  ctx.fillStyle = '#f6f6f0'; ctx.textBaseline = 'middle'; ctx.fillText(sub, 0, 28);
  ctx.restore();
}
function promptText() {
  if (game.fade || game.state !== 'play') return null;
  const sp = STORY.promptText(); if (sp) return sp; // (Story's own: E Pry bricks...)
  const c = player.car;
  if (c) {
    if (c.fire > 0 && !c.dead) return ['E', 'Bail out, the engine is on fire'];
    if (game.job && game.job.type === 'getaway' && game.job.stage === 0 && Math.hypot(game.job.tx - PP.x, game.job.ty - PP.y) < 54 && c.speed > 45) return [null, 'Stop in the marker so the crew can climb in'];
    return null;
  }
  // (in the fighter's air the prompt would sit in the way of the HUD: E still ejects)
  if (player.plane) return player.plane.air ? (player.plane.type === 'fighter' ? null : ['E', 'Jump out']) : player.plane.v < 50 ? ['E', 'Get out'] : null;
  if (player.down > 0) return null;
  { const np = nearestPlane(); if (np) return ['E', np.type === 'jet' ? 'Fly the airliner' : 'Fly the Cessna']; }
  if (nearestEnterable()) return ['E', 'Get in'];
  return null;
}
function drawPrompt(cx, y, W) {
  const p = promptText();
  if (!p) return;
  ctx.font = hudFont(700, 15);
  const tw = ctx.measureText(p[1]).width, w = Math.min(W - 28, tw + (p[0] ? 62 : 30)), x = cx - w / 2;
  ctx.fillStyle = 'rgba(8,22,28,0.82)'; rrect(ctx, x, y - 18, w, 36, 10); ctx.fill();
  ctx.textBaseline = 'middle';
  if (p[0]) {
    ctx.fillStyle = '#f6f6f0'; rrect(ctx, x + 10, y - 11, 24, 22, 5); ctx.fill();
    ctx.fillStyle = '#101612'; ctx.font = hudFont(900, 13); ctx.textAlign = 'center'; ctx.fillText(p[0], x + 22, y + 1);
  }
  ctx.font = hudFont(700, 15); ctx.textAlign = 'left'; ctx.fillStyle = '#f6f6f0';
  ctx.fillText(fitText(p[1], w - (p[0] ? 54 : 24)), x + (p[0] ? 44 : 14), y + 1);
}
function drawEdgeArrow(W, H, hs) {
  const J = game.job;
  if (!J || game.state !== 'play') return;
  const q = screenToward(J.tx, J.ty), x = q.x / hs, y = q.y / hs, m = 50;
  if (q.on && x > m && x < W - m && y > m + 60 && y < H - m) return;
  const cx = W / 2, cy = H / 2, dx = x - cx, dy = y - cy;
  const t = Math.min((W / 2 - m) / Math.max(1e-6, Math.abs(dx)), (H / 2 - m) / Math.max(1e-6, Math.abs(dy)));
  const ax = cx + dx * t, ay = cy + dy * t;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = JOBS[J.type].col; ctx.strokeStyle = '#101612'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = hudFont(800, 12); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lx = ax - Math.cos(Math.atan2(dy, dx)) * 30, ly = ay - Math.sin(Math.atan2(dy, dx)) * 30, txt = Math.round(Math.hypot(J.tx - PP.x, J.ty - PP.y) / 10) + ' m';
  ctx.fillStyle = 'rgba(8,22,28,0.8)'; rrect(ctx, lx - 24, ly - 10, 48, 20, 8); ctx.fill();
  ctx.fillStyle = '#f6f6f0'; ctx.fillText(txt, lx, ly + 1);
}
// ---------- the city map (M): drag to move, wheel or + and - to zoom, chips turn markers on and off ----------
const MAPV = { z: 4, cx: 0, cy: 0, t: 0, show: { jobs: true, places: true, landmarks: true, jumps: true, crates: true, names: true, hwnow: false, hwplan: false, grid: true }, btns: [], ptr: new Map(), moved: 0 };
const MAP_LAYERS = [['jobs', 'Jobs'], ['places', 'Services'], ['landmarks', 'Landmarks'], ['jumps', 'Jumps'], ['crates', 'Crates'], ['names', 'Names'], ['hwnow', 'Highways now'], ['hwplan', 'Highway plan'], ['grid', 'New grid']];
// the highway layer's colours and names, in the order the key lists them: what each stretch of interstate is
// built as now (world.hwLines) or planned as (GEO.hwPlan)
const HW_TYPES = {
  ground: ['#9aa6ad', 'On the ground'],
  embankment: ['#8cc152', 'Embankment (on an earth bank)'],
  elevated: ['#ff9f43', 'Elevated viaduct'],
  doubledeck: ['#e056fd', 'Double-deck viaduct'],
  flyover: ['#ff6fae', 'Interchange flyover'],
  bridge: ['#48dbfb', 'River bridge'],
  landmark: ['#ffd23f', 'Landmark bridge'],
  sunken: ['#9c88ff', 'Sunken (open cut)'],
  lid: ['#1dd1a1', 'Park lid (park on top)'],
  tunnel: ['#ff4d4d', 'Tunnel'],
  stack: ['#ffffff', 'Stacked interchange'],
  removed: ['#7d8b93', 'Taken out by the plan'],
};
// each interstate's map line in pieces of one type: [type, points], for now or for the plan
function hwPieces(plan) {
  const key = plan ? 'plan' : 'now';
  if (world['hwPc_' + key]) return world['hwPc_' + key];
  const out = [];
  for (const H of world.hwLines || []) {
    const P = H.pts, c = cumLen(P), L = c[c.length - 1], spec = GEO.hwPlan[H.name] || [];
    const rm = plan && GEO.hwRoutes ? GEO.hwRoutes.remove[H.name] || [] : [];
    const typeAt = (i, j) => {
      if (rm.some(([a, b]) => (c[i] + c[j]) / 2 / L >= a && (c[i] + c[j]) / 2 / L < b)) return 'removed';
      if (H.cls[i] === 'flyover' && H.cls[j] === 'flyover') return 'flyover';
      if (!plan) return H.cls[i] === 'flyover' ? H.cls[j] : H.cls[i];
      const f = (c[i] + c[j]) / 2 / L; let t = 'ground';
      for (const [a, b, ty] of spec) if (f >= a && f < b) t = ty;
      return t;
    };
    let cur = null;
    for (let i = 0; i + 1 < P.length; i++) {
      const t = typeAt(i, i + 1);
      if (!cur || cur[0] !== t) { cur = [t, [P[i]]]; out.push(cur); }
      cur[1].push(P[i + 1]);
    }
  }
  // the planned new lines (GEO.hwRoutes): a point given as [highway, fraction] sits exactly on that built line
  if (plan && GEO.hwRoutes) for (const N of GEO.hwRoutes.lines) {
    const pt = q => {
      if (typeof q[0] !== 'string') return [q[0] * WORLD, q[1] * WORLD];
      const H = world.hwLines.find(h => h.name === q[0]), c = cumLen(H.pts), s = q[1] * c[c.length - 1];
      let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++;
      const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1); return [lerp(H.pts[i][0], H.pts[i + 1][0], t), lerp(H.pts[i][1], H.pts[i + 1][1], t)];
    };
    const P = catmull(N.pts.map(pt), 40, false), c = cumLen(P), L = c[c.length - 1];
    let cur = null;
    for (let i = 0; i + 1 < P.length; i++) {
      const f = (c[i] + c[i + 1]) / 2 / L; let t = 'ground';
      for (const [a, b, ty] of N.stretches) if (f >= a && f < b) t = ty;
      if (!cur || cur[0] !== t) { cur = [t, [P[i]]]; out.push(cur); }
      cur[1].push(P[i + 1]);
    }
  }
  return (world['hwPc_' + key] = out);
}
function openMap() { MAPV.z = 4.5; MAPV.cx = PP.x; MAPV.cy = PP.y; game.state = 'map'; }
function mapRect() { const L = hudLayout(), top = MAPV.top || 104, bot = 40; return { x: 12, y: top, w: L.W - 24, h: Math.max(80, L.H - top - bot) }; }
const mapScale = R => Math.min(R.w, R.h) / WORLD * MAPV.z;
function mapClamp() {
  MAPV.z = clamp(MAPV.z, 1, 40);
  const R = mapRect(), s = mapScale(R), hw = R.w / s / 2, hh = R.h / s / 2;
  MAPV.cx = hw * 2 >= WORLD ? WORLD / 2 : clamp(MAPV.cx, hw, WORLD - hw);
  MAPV.cy = hh * 2 >= WORLD ? WORLD / 2 : clamp(MAPV.cy, hh, WORLD - hh);
}
// zoom by f keeping the world point under screen point (sx, sy) where it is (HUD units)
function mapZoomAt(f, sx, sy) {
  const R = mapRect(), s0 = mapScale(R);
  if (sx === undefined) { sx = R.x + R.w / 2; sy = R.y + R.h / 2; }
  const wx = MAPV.cx + (sx - R.x - R.w / 2) / s0, wy = MAPV.cy + (sy - R.y - R.h / 2) / s0;
  MAPV.z = clamp(MAPV.z * f, 1, 40);
  const s1 = mapScale(R);
  MAPV.cx = wx - (sx - R.x - R.w / 2) / s1; MAPV.cy = wy - (sy - R.y - R.h / 2) / s1;
  mapClamp();
}
function mapAct(a) {
  if (a === 'close') game.state = 'play';
  else if (a === 'in') mapZoomAt(1.5);
  else if (a === 'out') mapZoomAt(1 / 1.5);
  else if (a === 'me') { MAPV.cx = PP.x; MAPV.cy = PP.y; mapClamp(); }
  else if (a in MAPV.show) {
    MAPV.show[a] = !MAPV.show[a];
    // the two highway layers take turns: one at a time
    if (a === 'hwnow' && MAPV.show.hwnow) MAPV.show.hwplan = false;
    if (a === 'hwplan' && MAPV.show.hwplan) MAPV.show.hwnow = false;
  }
}
// pointer input while the map is open (x, y in CSS pixels)
function mapPointer(type, e) {
  const hs = view.hud, x = e.clientX / hs, y = e.clientY / hs, P = MAPV.ptr;
  if (type === 'down') {
    P.set(e.pointerId, { x, y, x0: x, y0: y });
    MAPV.moved = 0;
    return;
  }
  const p = P.get(e.pointerId);
  if (!p) return;
  if (type === 'move') {
    const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
    MAPV.moved += Math.abs(dx) + Math.abs(dy);
    if (MAPV.moved > 6) { const s = mapScale(mapRect()); MAPV.cx -= dx / s; MAPV.cy -= dy / s; mapClamp(); }
    return;
  }
  // up: a click that did not drag presses whatever button is under it
  P.delete(e.pointerId);
  // (a click anywhere else on the map sets a route there, or clears it on its pin: 09c_nav.js)
  if (MAPV.moved <= 6) { const b = MAPV.btns.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); if (b) mapAct(b.act); else NAV.mapClick(x, y); }
}
function drawBigMap(W, H) {
  const now = performance.now(), dt = clamp((now - (MAPV.t || now)) / 1000, 0, 0.1); MAPV.t = now;
  // keys pan and zoom
  const s0 = mapScale(mapRect()), pan = 900 * dt / s0;
  if (keys.KeyA || keys.ArrowLeft) MAPV.cx -= pan;
  if (keys.KeyD || keys.ArrowRight) MAPV.cx += pan;
  if (keys.KeyW || keys.ArrowUp) MAPV.cy -= pan;
  if (keys.KeyS || keys.ArrowDown) MAPV.cy += pan;
  if (keys.Equal || keys.NumpadAdd) mapZoomAt(Math.exp(dt * 1.8));
  if (keys.Minus || keys.NumpadSubtract) mapZoomAt(Math.exp(-dt * 1.8));
  mapClamp();
  const R = mapRect(), s = mapScale(R), SH = MAPV.show;
  const P = (wx, wy) => [R.x + R.w / 2 + (wx - MAPV.cx) * s, R.y + R.h / 2 + (wy - MAPV.cy) * s];
  ctx.fillStyle = 'rgba(6,20,26,0.92)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
  ctx.fillStyle = '#18425a'; ctx.fillRect(R.x, R.y, R.w, R.h);
  const [ox, oy] = P(0, 0);
  ctx.imageSmoothingEnabled = MAPV.z > 3; ctx.drawImage(world.minimap, ox, oy, WORLD * s, WORLD * s);
  // the plan for the rest of the region (GEO.plan), painted the same way: only ever on this map
  if (world.planMap) ctx.drawImage(world.planMap, ox, oy, WORLD * s, WORLD * s);
  ctx.imageSmoothingEnabled = true;
  // Forest Park's ground under the roads: lawns, woods, golf, water and paths (08zp_forest.js)
  FP.mapUnder(ctx, P, s);
  // close in, the roads are drawn as lines so they stay sharp
  const x0 = MAPV.cx - R.w / 2 / s, x1 = MAPV.cx + R.w / 2 / s, y0 = MAPV.cy - R.h / 2 / s, y1 = MAPV.cy + R.h / 2 / s;
  if (MAPV.z > 3) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // the planned streets in view (bucketed in world.plan.sGrid), drawn in one path per pass
    const PL = world.plan, vis = [];
    if (PL && PL.streets) {
      const G = PL.sGN, stamp = PL.stamp = (PL.stamp || 0) + 1;
      for (let j = clamp(Math.floor(y0 / PL.sG), 0, G - 1); j <= clamp(Math.floor(y1 / PL.sG), 0, G - 1); j++) for (let i = clamp(Math.floor(x0 / PL.sG), 0, G - 1); i <= clamp(Math.floor(x1 / PL.sG), 0, G - 1); i++)
        for (const n of PL.sGrid[j * G + i]) { const st = PL.streets[n]; if (st.f !== stamp) { st.f = stamp; vis.push(st); } }
    }
    const streets = pass => {
      ctx.strokeStyle = ctx.fillStyle = pass ? '#b9c2c8' : '#2a3238';
      ctx.lineWidth = pass ? Math.max(1.2, 72 * s) : Math.max(2.2, 82 * s);
      ctx.beginPath();
      for (const st of vis) st.pts.forEach((p, i) => { const [qx, qy] = P(p[0], p[1]); if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy); });
      ctx.stroke();
      ctx.beginPath();
      for (const st of vis) for (const q of (st.cul ? [st.pts[st.pts.length - 1]] : []).concat(st.cul0 ? [st.pts[0]] : [])) { const [qx, qy] = P(q[0], q[1]), r = ctx.lineWidth * 0.9; ctx.moveTo(qx + r, qy); ctx.arc(qx, qy, r, 0, TAU); }
      ctx.fill();
    };
    // the planned streets and roads first (both kerbs, then both surfaces, so a street joins its road
    // cleanly), then the built ones on top where they meet
    // the built roads in three layers, each kerbs then surface: the small streets lowest, the main roads over
    // them, the highways and their ramps on top
    const tier = e => e.hwy || e.kind === 'ramp' ? 2 : e.kind === 'avenue' ? 1 : 0;
    for (const [list, tr] of [[world.plan ? world.plan.edges : [], -1], [world.edges, 0], [world.edges, 1], [world.edges, 2]]) for (const pass of [0, 1]) {
      if (list !== world.edges) streets(pass);
      for (const e of list) {
      if (tr >= 0 && tier(e) !== tr) continue;
      const bb = e.bb || (e.bb = (() => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of e.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; })());
      if (bb[2] < x0 || bb[0] > x1 || bb[3] < y0 || bb[1] > y1) continue;
      const hwy = e.hwy || e.kind === 'ramp';
      if (pass === 0) { ctx.strokeStyle = '#2a3238'; ctx.lineWidth = Math.max(2.2, (e.w + 10) * s); }
      else { ctx.strokeStyle = hwy ? '#f0c766' : e.kind === 'avenue' ? '#eef0ea' : '#b9c2c8'; ctx.lineWidth = Math.max(1.2, e.w * s); }
      ctx.beginPath(); e.pts.forEach((p, i) => { const [qx, qy] = P(p[0], p[1]); if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy); }); ctx.stroke();
      // the turning circle at a cul-de-sac's end
      if (list === world.edges && e.kind === 'local') for (const n of [e.a, e.b]) { const N = world.nodes[n]; if (N.cul) { const [qx, qy] = P(N.x, N.y); ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(qx, qy, ctx.lineWidth * 0.9, 0, TAU); ctx.fill(); } }
      }
    }
  }
  // a nuke's crater and the scorched land round it (08zo_ruin.js)
  RUIN.map(ctx, P, s);
  // Lambert airport as it is: its aprons, taxiways, runways and buildings, and their names (08s_lambert.js)
  LAM.map(ctx, P, s);
  // the route and its pin (09c_nav.js)
  NAV.drawMap(ctx, P, s);
  // the downtown fill: Mill Creek Valley's tracks, the drainage channel and the small parks (08z_fill.js)
  FILL.map(ctx, P, s);
  // Forest Park's buildings and the names of its places (08zp_forest.js)
  FP.map(ctx, P, s);
  // the highway layer: every interstate coloured by what it is built as (now) or planned as, over the roads
  // a new street grid waiting to be built (GEO.plan.gridFix): the streets it would take away in dark red, the
  // new ones in bright blue over them
  if (SH.grid && world.plan && world.plan.gridNew) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [list, col, w] of [[world.plan.gridOld, 'rgba(190,60,60,0.9)', 72], [world.plan.gridNew, '#5fd0ff', 60]]) {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.4, w * s); ctx.beginPath();
      for (const Q of list) { const b = Q.bb || (Q.bb = Q.reduce((r, q) => [Math.min(r[0], q[0]), Math.min(r[1], q[1]), Math.max(r[2], q[0]), Math.max(r[3], q[1])], [1e9, 1e9, -1e9, -1e9])); if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue; Q.forEach((p, i) => { const [qx, qy] = P(p[0], p[1]); if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy); }); }
      ctx.stroke();
    }
  }
  const HWL = SH.hwnow ? hwPieces(false) : SH.hwplan ? hwPieces(true) : null;
  if (HWL) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const wide = Math.max(5, 330 * s);
    // what the plan takes out first, thin and dashed, so the new lines draw over it
    const order = HWL.filter(p => p[0] === 'removed').concat(HWL.filter(p => p[0] !== 'removed'));
    for (const pass of [0, 1]) for (const [t, pts] of order) {
      const wl = t === 'removed' ? Math.max(2, wide * 0.3) : wide;
      ctx.strokeStyle = pass ? HW_TYPES[t][0] : 'rgba(6,20,26,0.9)'; ctx.lineWidth = pass ? wl : wl + 3;
      // a tunnel is dashed, as on a road atlas, and so is a stretch the plan takes out
      ctx.setLineDash(pass && t === 'tunnel' ? [wide * 1.2, wide * 0.8] : pass && t === 'removed' ? [wl * 2, wl * 1.5] : []);
      ctx.beginPath(); pts.forEach((p, i) => { const [qx, qy] = P(p[0], p[1]); if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy); }); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  const icon = (wx, wy, col, letter, r) => {
    const [px, py] = P(wx, wy);
    if (px < R.x - 20 || px > R.x + R.w + 20 || py < R.y - 20 || py > R.y + R.h + 20) return;
    ctx.fillStyle = col; circle(px, py, r); ctx.strokeStyle = '#101612'; ctx.lineWidth = 1.5; ctx.stroke();
    if (letter) { ctx.fillStyle = '#101612'; ctx.font = hudFont(900, Math.round(r * 1.2)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, px, py + 0.5); }
  };
  if (SH.names) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const D of world.districts) {
      if (!MAP_ALL_NAMES && !MAP_MAJOR.has(D.name)) continue;
      const [px, py] = P(D.x, D.y), fs = clamp(MAPV.z * 2.4, 10, 18);
      ctx.font = hudFont(800, fs); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,20,26,0.8)'; ctx.strokeText(D.name, px, py); ctx.fillStyle = '#f6f6f0'; ctx.fillText(D.name, px, py);
    }
    // the marked-off places (airport, Arch, ballpark, Forest Park), named inside their grey once there is room
    if (world.plan && world.plan.zones) for (const Z of world.plan.zones) {
      if (Z.name === 'Lambert Airport' || Z.name === 'Forest Park') continue; // (named by LAM.map and FP.map, with their own drawings)
      const [ax, ay] = P(Z.x0, Z.y0), [bx, by] = P(Z.x1, Z.y1), wpx = bx - ax;
      if (wpx < 34 || bx < R.x || ax > R.x + R.w || by < R.y || ay > R.y + R.h) continue;
      const fs = clamp(wpx / 8, 9, 15);
      ctx.font = hudFont(800, fs); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,20,26,0.8)'; ctx.fillStyle = '#e8ecf0';
      const words = wpx < ctx.measureText(Z.name).width + 6 ? Z.name.split(' ') : [Z.name];
      words.forEach((w, i) => { const ty = (ay + by) / 2 + (i - (words.length - 1) / 2) * fs * 1.1; ctx.strokeText(w, (ax + bx) / 2, ty); ctx.fillText(w, (ax + bx) / 2, ty); });
    }
    // the towns of the planned region, in the same lettering; zoomed right out, only the big ones
    if (world.plan) for (const D of world.plan.towns) {
      if (!D.big && (!MAP_ALL_NAMES || MAPV.z < 2.2)) continue;
      const [px, py] = P(D.x, D.y), fs = clamp(MAPV.z * 2.4, 10, 18);
      if (px < R.x - 120 || px > R.x + R.w + 120 || py < R.y - 20 || py > R.y + R.h + 20) continue;
      ctx.font = hudFont(800, fs); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,20,26,0.8)'; ctx.strokeText(D.name, px, py); ctx.fillStyle = '#f6f6f0'; ctx.fillText(D.name, px, py);
    }
  }
  if (SH.jumps) for (const r of world.ramps) {
    const [px, py] = P(r.x, r.y), found = save.jumps.includes(r.id);
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = found ? '#7fe3ff' : 'rgba(0,0,0,0)'; ctx.strokeStyle = found ? '#101612' : '#7fe3ff'; ctx.lineWidth = 1.6;
    ctx.fillRect(-4, -4, 8, 8); ctx.strokeRect(-4, -4, 8, 8); ctx.restore();
  }
  const pl = world.places;
  if (SH.landmarks) {
    // each name goes under its star, or over it, or to one side, wherever it overlaps no name already drawn; one
    // that fits nowhere is left off until the map is zoomed in further (downtown has many close together)
    const taken = [];
    for (const m of world.landmarks || []) icon(m.x, m.y, '#f2a6c9', '\u2605', 7);
    if (MAPV.z > 7) for (const m of world.landmarks || []) {
      const [px, py] = P(m.x, m.y); ctx.font = hudFont(700, 11);
      const w = ctx.measureText(m.name).width + 4, h = 13;
      const spot = [[px - w / 2, py + 9], [px - w / 2, py - 9 - h], [px + 10, py - h / 2], [px - 10 - w, py - h / 2]]
        .find(([x, y]) => taken.every(r => x > r[2] || x + w < r[0] || y > r[3] || y + h < r[1]));
      if (!spot) continue;
      taken.push([spot[0], spot[1], spot[0] + w, spot[1] + h]);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,20,26,0.85)';
      ctx.strokeText(m.name, spot[0] + 2, spot[1]); ctx.fillStyle = '#ffe1ef'; ctx.fillText(m.name, spot[0] + 2, spot[1]);
    }
  }
  if (SH.places) {
    icon(pl.shop.x, pl.shop.y, '#ff7a1f', 'T', 8);
    for (const h of pl.hospitals || [pl.hospital]) icon(h.x, h.y, '#3d8f6a', 'H', 8);
    for (const h of pl.polices || [pl.police]) icon(h.x, h.y, '#5b7bd5', 'P', 8);
    for (const g of world.gasStations || []) icon(g.x, g.y, '#e0952a', 'G', 7); // (the gas stations, 08x_gas.js)
    for (const d of world.dealers || []) icon(d.x, d.y, '#ff4fa3', '$', 8); // (the car stores, 08dd_dealers.js)
  }
  icon(pl.spawn.x, pl.spawn.y, '#f6f6f0', '\u2302', 8);
  if (pl.houseSpawn) icon(pl.houseSpawn.x, pl.houseSpawn.y, '#cbbfe2', '\u2302', 7); // (your house in St. Charles)
  if (SH.crates) for (const p of game.pickups) { const [qx, qy] = P(p.x, p.y); ctx.fillStyle = p.t > 0 ? 'rgba(246,246,240,0.25)' : PICKUPS[p.type].col; ctx.fillRect(qx - 3, qy - 3, 6, 6); ctx.strokeStyle = '#101612'; ctx.lineWidth = 1; ctx.strokeRect(qx - 3, qy - 3, 6, 6); }
  if (SH.jobs) for (const m of game.markers) icon(m.x, m.y, JOBS[m.type].col, JOBS[m.type].letter, 8);
  if (game.job) { const [px, py] = P(game.job.tx, game.job.ty); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 10 + Math.sin(game.time * 6) * 2, 0, TAU); ctx.stroke(); }
  // (online: the other players, a dot in their colour with their name)
  if (NET.on) for (const o of SYNC.rps.values()) {
    const v = o.plane || o.car || o, [qx, qy] = P(v.x, v.y);
    ctx.fillStyle = SLOT_COLS[o.slot % SLOT_COLS.length]; circle(qx, qy, 6); ctx.strokeStyle = '#101612'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.font = hudFont(800, 12); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(o.name, qx + 10, qy);
  }
  {
    const [px, py] = P(PP.x, PP.y), a = player.car ? player.car.a : player.dir;
    ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#101612'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  }
  // the key for the highway layer, bottom right of the map: only the types it shows
  if (HWL) {
    const used = Object.keys(HW_TYPES).filter(t => HWL.some(p => p[0] === t)), lh = 20, kh = 34 + used.length * lh;
    ctx.font = hudFont(700, 13); const kw = 62 + Math.max(...used.map(t => ctx.measureText(HW_TYPES[t][1]).width));
    const kx = R.x + R.w - kw - 10, ky = R.y + R.h - kh - 10;
    ctx.fillStyle = 'rgba(6,20,26,0.86)'; rrect(ctx, kx, ky, kw, kh, 10); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f6f6f0'; ctx.font = hudFont(900, 14);
    ctx.fillText(SH.hwplan ? 'Highway plan' : 'Highways as built', kx + 12, ky + 17);
    used.forEach((t, i) => {
      const y = ky + 34 + i * lh + lh / 2 - 4;
      ctx.strokeStyle = HW_TYPES[t][0]; ctx.lineWidth = t === 'removed' ? 3 : 7; ctx.lineCap = 'butt'; ctx.setLineDash(t === 'tunnel' ? [6, 4] : t === 'removed' ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(kx + 12, y); ctx.lineTo(kx + 40, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e8ecf0'; ctx.font = hudFont(700, 13); ctx.fillText(HW_TYPES[t][1], kx + 50, y + 1);
    });
  }
  ctx.restore();
  ctx.strokeStyle = '#f6f6f0'; ctx.lineWidth = 2; ctx.strokeRect(R.x, R.y, R.w, R.h);
  // title, layer chips and buttons
  MAPV.btns = [];
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#f6f6f0'; ctx.font = hudFont(900, 24); ctx.fillText('Map', 16, 34);
  const btn = (x, y, w, h, label, act, on) => {
    ctx.fillStyle = on ? '#ffd23f' : 'rgba(246,246,240,0.12)'; rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = on ? '#101612' : 'rgba(246,246,240,0.5)'; ctx.lineWidth = 1.5; rrect(ctx, x, y, w, h, h / 2); ctx.stroke();
    ctx.fillStyle = on ? '#101612' : '#f6f6f0'; ctx.font = hudFont(800, 14); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    MAPV.btns.push({ x, y, w, h, act });
  };
  // round buttons top right: zoom in and out, find me, close
  const bs = 36;
  [['\u2715', 'close'], ['\u2316', 'me'], ['\u2212', 'out'], ['+', 'in']].forEach(([l, a], i) => btn(W - 14 - bs - i * (bs + 8), 10, bs, bs, l, a, false));
  // the layer chips wrap onto a second row when the screen is narrow
  ctx.font = hudFont(800, 14);
  let cx = 16, cy = 58;
  for (const [k, label] of MAP_LAYERS) {
    if (k === 'grid' && !(world.plan && world.plan.gridNew)) continue; // only while a new grid is waiting to be built
    const w = ctx.measureText(label).width + 26;
    if (cx + w > W - 12) { cx = 16; cy += 38; }
    btn(cx, cy, w, 30, label, k, SH[k]); cx += w + 8;
  }
  MAPV.top = cy + 42;
  ctx.font = hudFont(600, 13); ctx.fillStyle = '#d4ead9'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const found = world.ramps.filter(r => save.jumps.includes(r.id)).length;
  ctx.fillText(fitText('Drag or WASD to move, wheel or + and - to zoom, M to close.' + ' Stunt jumps found: ' + found + ' of ' + world.ramps.length + '.', W - 30), W / 2, H - 14);
}
// the black-and-white of the wasted moment, set on the 3D picture's canvas (only when it changes)
let _wastedF = '';
function drawFade(W, H) {
  const f = game.fade, wk = wastedK();
  const flt = wk >= 0 ? 'grayscale(' + Math.min(1, wk * 4).toFixed(2) + ') contrast(' + (1 + Math.min(1, wk * 4) * 0.15).toFixed(2) + ') brightness(' + (1 - wk * 0.25).toFixed(2) + ')' : '';
  if (flt !== _wastedF && typeof glCanvas !== 'undefined') { _wastedF = flt; glCanvas.style.filter = flt; }
  if (!f) return;
  if (wk >= 0) {
    // the wasted moment: dark round the edges, and the title slamming in big and red
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (0.55 * Math.min(1, wk * 3)).toFixed(3) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (wk > 0.18) {
      const a = Math.min(1, (wk - 0.18) * 6), s = 1 + Math.max(0, 0.35 - (wk - 0.18) * 2.2), sz = Math.round(Math.min(96, W / 7) * s);
      ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'italic ' + hudFont(900, sz);
      ctx.lineWidth = Math.max(4, sz / 11); ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round';
      const t = f.title.toUpperCase();
      ctx.strokeText(t, W / 2, H * 0.46); ctx.fillStyle = '#d8231f'; ctx.fillText(t, W / 2, H * 0.46);
      ctx.restore();
    }
    return;
  }
  const a = f.t < 0.6 ? f.t / 0.6 : f.t > 2.2 ? Math.max(0, (2.8 - f.t) / 0.6) : 1;
  ctx.fillStyle = 'rgba(4,10,14,' + a.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
  if (f.t > 0.4 && f.t < 2.6) {
    ctx.globalAlpha = clamp(Math.min(f.t - 0.4, 2.6 - f.t) * 3, 0, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = 'italic ' + hudFont(900, Math.round(Math.min(52, W / 8))); ctx.fillStyle = '#ff7b6b'; ctx.fillText(f.title, W / 2, H / 2);
    ctx.font = hudFont(600, 17); ctx.fillStyle = '#f6f6f0'; ctx.fillText(fitText(f.sub, W - 40), W / 2, H / 2 + 34);
    ctx.globalAlpha = 1;
  }
}
