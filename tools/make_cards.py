"""Take the mode picker's two pictures from the game itself and write them into src/01b_cards.js (CARD_URI).

Not a test: run it again only when the pictures should change, then rebuild with build.py.
It opens the built game in the test browser on the graphics-card path (WebGL is told to report a real graphics
card, so post-processing and the building textures are on), starts Story, sets up each scene and a camera placed
by hand (cam3.fixed), hides the HUD and saves the 3D picture:
  story    Story's cold open: 2 AM on the north side, Renny carrying a stack of bricks out of the gutted house to
           the loaded flatbed at the kerb, Miss Ophelia's porch light on across the street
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
    'story': """() => { const M = __ph.M1, S = M.S, P = M.P, G = __ph.game, f = P.HF.f, sd = P.HF.s, k = P.kerb, H = P.H;
      __ph.STORY.clock = 2.1; G.clock = 2.1; S.porch = 1; S.met = true; __ph.STORY.hush(); __ph.STORY.card = null; __ph.STORY.obj = null;
      // Renny half way from the door to the truck's tail, a stack in his hands
      const door = __ph.OWN.toMap(H, 0, M.SH.zf + 10), t = M.tail(), pl = __ph.player;
      pl.x = (door[0] + t.x) / 2; pl.y = (door[1] + t.y) / 2; pl.z = 0; pl.dir = Math.atan2(t.y - door[1], t.x - door[0]); pl.vx = Math.cos(pl.dir) * 40; pl.vy = Math.sin(pl.dir) * 40;
      S.carry = true; pl.carry = true; pl.load = 1; S.hand = { clean: 8, cracked: 0 }; pl.tool = null; S.camIn = false;
      G.peds = G.peds.filter(q => Math.hypot(q.x - k.x, q.y - k.y) > 600); G.cars = G.cars.filter(c => c.story || Math.hypot(c.x - k.x, c.y - k.y) > 600);
      // from across the street and down it a little, low: the truck, the shell's front, Renny between
      const ex = k.x + f[0] * 70 + sd[0] * 120, ey = k.y + f[1] * 70 + sd[1] * 120, tx = k.x - f[0] * 30 - sd[0] * 10, ty = k.y - f[1] * 30 - sd[1] * 10;
      __ph.cam3.fixed = { eye: [ex, 16, ey], tgt: [tx, 22, ty], fov: 52, fog: 6000 }; }""",
    'sandbox': """() => { const A = __ph.world.arch; __ph.game.clock = 17.75; const f = __ph.fighter(), P = __ph.player;
      if (P.car) __ph.toggleVehicle(); __ph.game.fade = null; P.down = 0; P.x = f.x + 30; P.y = f.y + 40; P.z = f.z; __ph.toggleVehicle();
      const x = A.x + 380, y = A.y + 520; __ph.fjPlace(f, x, y, 150, -Math.PI / 2 - 0.15, 0.12, 760); f.thr = 1; f.spool = 1; f.ab = 1; f.abLit = true; __ph.FJ.view = 'chase';
      __ph.cam3.fixed = { eye: [x + 95, 140, y + 135], tgt: [x - 60, 200, y - 420], fov: 50, fog: 12000 }; }""",
}
FRAMES = {'story': 8, 'sandbox': 2}

STORY_SAVE = "{ cash: 60, mapV: 18, garage: [{ t: 'flatbed', c: '#6f8291', h: 1 }], homeCar: 0, guns: 3, fists: 1, tips: 99, story: { m: 1, cp: 0, st: 2, cl: 15, cr: 1, op: 1 } }"
uris = {}
with sync_playwright() as p:
    b = launch(p)
    for name in ('story', 'sandbox'):
        page = b.new_page(viewport={'width': 1280, 'height': 800})
        page.add_init_script(SPOOF)
        page.add_init_script("localStorage.setItem('port-halcyon-save-v1-set', JSON.stringify({ gfx: 1, tex: 3, bld: 2, rd: 0, post: 1 }));")
        if name == 'story':
            page.add_init_script("localStorage.setItem('port-halcyon-save-v1-story', JSON.stringify(%s));" % STORY_SAVE)
        goto(page, quick='story' if name == 'story' else True)
        page.click('#play')
        page.wait_for_timeout(1200)
        page.add_style_tag(content='#game, .hudbtn, #dbgtab, #navbtn, #dbg { visibility: hidden !important; }')
        page.evaluate("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; if (__ph.game.mode !== 'story') __ph.INT.exitToStreet(); __ph.tick(4, 33); }")
        page.evaluate(SCENES[name])
        page.evaluate("(n) => { for (let k = 0; k < n; k++) __ph.tick(1, 33); }", FRAMES[name])
        if name == 'story':
            page.evaluate(SCENES[name])  # (the mission's own camera and clock put back after the frames)
            page.evaluate("() => __ph.tick(1, 33)")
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
        page.close()
    b.close()

(HERE / 'src' / '01b_cards.js').write_text(
    "// The mode picker's two pictures (Story and Sandbox), taken from the game itself by tools/make_cards.py as WebP\n"
    "// strings, so the game stays one self-contained file. Never edit by hand: run the tool again to retake them.\n"
    "const CARD_URI = {\n  story: '" + uris['story'] + "',\n  sandbox: '" + uris['sandbox'] + "',\n};\n")
print('wrote src/01b_cards.js')
