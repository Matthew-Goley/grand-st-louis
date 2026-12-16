"""Take the mode picker's two pictures from the game itself and write them into src/01b_cards.js (CARD_URI).

Not a test: run it again only when the pictures should change, then rebuild with build.py.
It opens the built game in the test browser on the graphics-card path (WebGL is told to report a real graphics
card, so post-processing and the building textures are on), starts Story, sets up each scene and a camera placed
by hand (cam3.fixed), hides the HUD and saves the 3D picture:
  story    you beside your orange Kestrel on a downtown street at golden hour, the Arch rising beyond
  sandbox  the F/A-18 on afterburner low over the Mississippi, the Arch and the Stan Musial bridge beyond
Each is scaled to CARD_W by CARD_H and saved as WebP inside a JavaScript string, so the game stays one
self-contained file. The full-size shots are kept in tests/out/cards/ to look at.
"""
import base64, io, pathlib, sys
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / 'tests'))
from common import OUT, launch, goto  # noqa: E402

CARD_W, CARD_H, QUALITY = 800, 500, 80
OUTD = pathlib.Path(OUT) / 'cards'
OUTD.mkdir(parents=True, exist_ok=True)
# (the graphics-card path in the test browser: WebGL reports a real card's name)
SPOOF = """(() => { const fake = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)';
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) { const g = C.prototype.getParameter;
    C.prototype.getParameter = function (p) { if (p === 0x9246 || p === 0x1F01) return fake; return g.call(this, p); }; } })();"""
# (no one wandering in front of the camera: people and traffic within reach of the shot are cleared away)
CLEAR = """(x, y, r, keep) => { const G = __ph.game;
  G.peds = G.peds.filter(q => Math.hypot(q.x - x, q.y - y) > r);
  G.cars = G.cars.filter(c => c === keep || c === __ph.player.car || Math.hypot(c.x - x, c.y - y) > r); }"""
SCENES = {
    'story': """() => { __ph.game.clock = 17.55; const P = __ph.player, A = __ph.world.arch, G = __ph.game, clear = %s;
      // the street nearest the Arch's axis 1250 west of it; you a little along it, your car beside you, the camera behind
      const h = __ph.nearestEdge(A.x - 1250, A.y, 300, e => e.kind !== 'carriage' && e.kind !== 'ramp'), q = [0, 0, 0, 0, 0]; __ph.edgeSample(h.e, h.s, q);
      const x = q[0], y = q[1], dx = A.x - x, dy = A.y - y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const k = G.cars.find(c => c.color === '#ff6a1f');
      clear(x + ux * 150, y + uy * 150, 260, k);
      P.x = x + ux * 40 - uy * 26; P.y = y + uy * 40 + ux * 26; P.z = 0; P.dir = Math.atan2(dy, dx); P.vx = ux * 50; P.vy = uy * 50;
      if (k) { k.x = x + ux * 25 + uy * 10; k.y = y + uy * 25 - ux * 10; k.a = Math.atan2(dy, dx) + 0.25; k.z = 0; k.vx = k.vy = 0; }
      __ph.cam3.fixed = { eye: [x - ux * 50 - uy * 40, 20, y - uy * 50 + ux * 40], tgt: [x + ux * 600, 150, y + uy * 600], fov: 58, fog: 9000 }; }""" % CLEAR,
    'sandbox': """() => { const A = __ph.world.arch; __ph.game.clock = 17.75; const f = __ph.fighter(), P = __ph.player;
      if (P.car) __ph.toggleVehicle(); __ph.game.fade = null; P.down = 0; P.x = f.x + 30; P.y = f.y + 40; P.z = f.z; __ph.toggleVehicle();
      const x = A.x + 380, y = A.y + 520; __ph.fjPlace(f, x, y, 150, -Math.PI / 2 - 0.15, 0.12, 760); f.thr = 1; f.spool = 1; f.ab = 1; f.abLit = true; __ph.FJ.view = 'chase';
      __ph.cam3.fixed = { eye: [x + 95, 140, y + 135], tgt: [x - 60, 200, y - 420], fov: 50, fog: 12000 }; }""",
}
FRAMES = {'story': 8, 'sandbox': 2}

uris = {}
with sync_playwright() as p:
    b = launch(p)
    page = b.new_page(viewport={'width': 1280, 'height': 800})
    page.add_init_script(SPOOF)
    page.add_init_script("localStorage.setItem('port-halcyon-save-v1-set', JSON.stringify({ gfx: 1, tex: 3, bld: 2, rd: 0, post: 1 }));")
    goto(page)
    page.click('#play')
    page.wait_for_timeout(1200)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab, #navbtn, #dbg { visibility: hidden !important; }')
    page.evaluate("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; __ph.INT.exitToStreet(); __ph.tick(4, 33); }")
    for name in ('story', 'sandbox'):
        page.evaluate(SCENES[name])
        page.evaluate("(n) => { for (let k = 0; k < n; k++) __ph.tick(1, 33); }", FRAMES[name])
        png = page.screenshot(timeout=240000)
        err = page.evaluate("() => window.__phErr ? String(window.__phErr).slice(0, 300) : null")
        if err:
            sys.exit('the game went wrong while taking ' + name + ': ' + err)
        im = Image.open(io.BytesIO(png)).convert('RGB')
        im.save(OUTD / (name + '.png'))
        small = im.resize((CARD_W, CARD_H), Image.LANCZOS)
        buf = io.BytesIO()
        small.save(buf, 'WEBP', quality=QUALITY, method=6)
        uris[name] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
        print(name, len(buf.getvalue()) // 1024, 'KB')
    b.close()

(HERE / 'src' / '01b_cards.js').write_text(
    "// The mode picker's two pictures (Story and Sandbox), taken from the game itself by tools/make_cards.py as WebP\n"
    "// strings, so the game stays one self-contained file. Never edit by hand: run the tool again to retake them.\n"
    "const CARD_URI = {\n  story: '" + uris['story'] + "',\n  sandbox: '" + uris['sandbox'] + "',\n};\n")
print('wrote src/01b_cards.js')
