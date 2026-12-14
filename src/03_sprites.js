// ---------- ground patterns ----------
// The patterns are the textures of the 2D ground art,
// which 08c_ground.js bakes into the 3D ground.
function rrect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function makePattern(size, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.scale(2, 2); draw(g, size);
  const p = patCtx.createPattern(cv, 'repeat');
  try { if (p && p.setTransform) p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0])); } catch (e) { /* older browsers draw it at 2x */ }
  return p;
}
const speckle = (g, size, n, cols, rmax) => {
  for (let k = 0; k < n; k++) { g.fillStyle = cols[k % cols.length]; const r = Math.random() * rmax + 0.5; g.fillRect(Math.random() * size, Math.random() * size, r, r); }
};
const PAT = {};
// patterns are made by a canvas of their own: the ground baker uses them on several canvases
// (CPU-backed canvases: the baked tiles are uploaded to WebGL, and that is quick from CPU memory)
const patCtx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function initSprites() {
  PAT.asphalt = makePattern(64, (g, s) => { g.fillStyle = '#3a3e44'; g.fillRect(0, 0, s, s); speckle(g, s, 260, ['rgba(255,255,255,0.06)', 'rgba(0,0,0,0.14)'], 1.6); });
  PAT.hwy = makePattern(64, (g, s) => { g.fillStyle = '#33373d'; g.fillRect(0, 0, s, s); speckle(g, s, 200, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.12)'], 1.4); });
  PAT.walk = makePattern(32, (g, s) => { g.fillStyle = '#bcb6aa'; g.fillRect(0, 0, s, s); speckle(g, s, 50, ['rgba(255,255,255,0.18)', 'rgba(0,0,0,0.07)'], 1.2); g.fillStyle = 'rgba(60,55,45,0.13)'; g.fillRect(0, 0, s, 1); g.fillRect(0, 0, 1, s); });
  PAT.grass = makePattern(64, (g, s) => { g.fillStyle = '#7aa556'; g.fillRect(0, 0, s, s); speckle(g, s, 320, ['rgba(40,80,30,0.25)', 'rgba(180,215,120,0.22)'], 1.8); });
  PAT.park = makePattern(64, (g, s) => { g.fillStyle = '#6a9b4c'; g.fillRect(0, 0, s, s); speckle(g, s, 320, ['rgba(30,70,25,0.25)', 'rgba(170,210,110,0.2)'], 1.8); });
  PAT.sand = makePattern(64, (g, s) => { g.fillStyle = '#e1cb93'; g.fillRect(0, 0, s, s); speckle(g, s, 300, ['rgba(150,120,70,0.2)', 'rgba(255,250,230,0.35)'], 1.3); });
  PAT.conc = makePattern(64, (g, s) => { g.fillStyle = '#a29f97'; g.fillRect(0, 0, s, s); speckle(g, s, 160, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.08)'], 1.4); g.fillStyle = 'rgba(0,0,0,0.09)'; g.fillRect(0, 0, s, 1); g.fillRect(0, 0, 1, s); });
  PAT.lot = makePattern(32, (g, s) => { g.fillStyle = '#aca79d'; g.fillRect(0, 0, s, s); speckle(g, s, 60, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.07)'], 1.2); g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, 0, s, 1); g.fillRect(0, 0, 1, s); });
  PAT.plaza = makePattern(32, (g, s) => { g.fillStyle = '#c9c1b1'; g.fillRect(0, 0, s, s); speckle(g, s, 50, ['rgba(255,255,255,0.2)', 'rgba(0,0,0,0.06)'], 1.2); g.fillStyle = 'rgba(70,60,45,0.12)'; g.fillRect(0, 0, s, 1); g.fillRect(0, 0, 1, s); g.fillRect(0, s / 2, s, 0.7); g.fillRect(s / 2, 0, 0.7, s); });
  PAT.plaza2 = makePattern(32, (g, s) => { g.fillStyle = '#d6cdb9'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(150,110,80,0.16)'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2); speckle(g, s, 40, ['rgba(255,255,255,0.2)'], 1); });
  PAT.dock = makePattern(64, (g, s) => { g.fillStyle = '#99968d'; g.fillRect(0, 0, s, s); speckle(g, s, 180, ['rgba(255,255,255,0.1)', 'rgba(0,0,0,0.1)'], 1.5); g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, 0, s, 1.2); g.fillRect(0, 0, 1.2, s); });
  PAT.plank = makePattern(32, (g, s) => { g.fillStyle = '#8b7356'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,0.22)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 8, s, 1); speckle(g, s, 40, ['rgba(255,230,190,0.12)'], 1.4); });
}
