"""Turn gsl.png (the logo on black) into src/01a_logo.js, the logo the title screen shows.

Not a test: run it again only when gsl.png changes, then rebuild with build.py.
It opens the PNG in the test browser, makes the black around the outside of the lettering see-through
(a flood fill in from the edges, so the black outlines and letter holes inside stay), softens that edge,
trims the empty border, scales it to LOGO_W pixels wide and saves it as WebP inside a JavaScript string,
so the game stays one self-contained file.
"""
import base64, pathlib, sys
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / 'tests'))
from common import launch  # noqa: E402

LOGO_W = 1280
src = base64.b64encode((HERE / 'gsl.png').read_bytes()).decode()
with sync_playwright() as p:
    b = launch(p)
    page = b.new_page()
    page.goto('about:blank')
    uri, info = page.evaluate("""async ([data, outW]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, W, H), px = d.data, N = W * H;
      // the lit parts (letters and the coloured outline); the outline has small breaks, so the lit shape is
      // grown by R pixels, the outside found by a flood fill in from the edges, and grown back by R: all the
      // black inside the outline (between and inside the letters) stays solid
      const R = 7, lit = new Uint8Array(N);
      for (let k = 0; k < N; k++) lit[k] = Math.max(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]) >= 46 ? 1 : 0;
      const grow = (src, r) => { const t = new Uint8Array(N), o = new Uint8Array(N);
        for (let y = 0; y < H; y++) { let run = -1e9; for (let x = 0; x < W; x++) { if (src[y * W + x]) run = x; if (x - run <= r) t[y * W + x] = 1; } run = 1e9; for (let x = W - 1; x >= 0; x--) { if (src[y * W + x]) run = x; if (run - x <= r) t[y * W + x] = 1; } }
        for (let x = 0; x < W; x++) { let run = -1e9; for (let y = 0; y < H; y++) { if (t[y * W + x]) run = y; if (y - run <= r) o[y * W + x] = 1; } run = 1e9; for (let y = H - 1; y >= 0; y--) { if (t[y * W + x]) run = y; if (run - y <= r) o[y * W + x] = 1; } }
        return o; };
      const big = grow(lit, R), far = new Uint8Array(N), st = new Int32Array(N);
      let sp = 0;
      for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const k = y * W + x; if (!far[k] && !big[k]) { far[k] = 1; st[sp++] = k; } }
      for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { const k = y * W + x; if (!far[k] && !big[k]) { far[k] = 1; st[sp++] = k; } }
      while (sp) { const k = st[--sp], x = k % W; for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < N && !far[n] && !big[n]) { far[n] = 1; st[sp++] = n; } }
      const outside = grow(far, R), out = new Uint8Array(N);
      for (let k = 0; k < N; k++) out[k] = outside[k] && !lit[k] ? 1 : 0;
      // the outside goes clear; a pixel next to it keeps the part of it that is not black (un-matted)
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = y * W + x;
        if (out[k]) { px[k * 4 + 3] = 0; continue; }
        let edge = false;
        for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && out[yy * W + xx]) { edge = true; break; } }
        if (edge) { const m = Math.max(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]), a = Math.min(1, m / 150); if (a > 0) { for (let i = 0; i < 3; i++) px[k * 4 + i] = Math.min(255, px[k * 4 + i] / a); } px[k * 4 + 3] = Math.round(a * 255); }
        if (px[k * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      }
      g.putImageData(d, 0, 0);
      const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1, oW = Math.min(outW, cw), oH = Math.round(ch * oW / cw);
      const o = document.createElement('canvas'); o.width = oW; o.height = oH;
      const og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(c, x0, y0, cw, ch, 0, 0, oW, oH);
      return [o.toDataURL('image/webp', 0.9), oW + 'x' + oH + ' from ' + W + 'x' + H];
    }""", [src, LOGO_W])
    b.close()
js = ('// The Grand St Louis logo, made from gsl.png by tools/make_logo.py (do not edit by hand): WebP with the black\n'
      '// round the lettering made see-through. The title screen shows it (startTitle in 10_main.js).\n'
      "const LOGO_URI = '" + uri + "';\n")
(HERE / 'src' / '01a_logo.js').write_text(js, encoding='utf-8')
print('logo', info, round(len(uri) / 1024), 'KB as text')
