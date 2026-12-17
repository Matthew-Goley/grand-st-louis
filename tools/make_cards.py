"""Take the mode picker's three pictures from the game itself and write them into src/01b_cards.js (CARD_URI).

Not a test: run it again only when the pictures should change, then rebuild with build.py.
python tools/make_cards.py [story] [online] [sandbox] retakes only those (the others are kept as they are).
It opens the built game in the test browser on the graphics-card path (WebGL is told to report a real graphics
card, so post-processing and the building textures are on), starts Story, sets up each scene and a camera placed
by hand (cam3.fixed), hides the HUD and saves the 3D picture:
  story    Story's cold open: 2 AM on the north side, Renny carrying a stack of bricks out of the gutted house to
           the loaded flatbed at the kerb, Miss Ophelia's porch light on across the street
  online   three friends at sunset on the East St. Louis riverbank, each by their own car, the Arch across the river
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
    'online': """() => { const W = __ph.world, A = W.arch, G = __ph.game, P = __ph.player, Q = window.__q || {};
      G.clock = Q.h || 18.0; __ph.CYCLE.run = false;
      // the east bank of the Mississippi in East St. Louis, straight across from the Arch: east of it, past the water, onto land
      let x = A.x, y = A.y + (Q.dy || 0), wet = false;
      for (let k = 0; k < 600; k++) { x += 16; const t = __ph.tileAt(x, y); if (t === 0) wet = true; else if (wet) break; }
      const gx = x + (Q.in || 150), gy = y, ux = -1, uy = 0, nx = 0, ny = -1;
      G.cars = G.cars.filter(c => Math.hypot(c.x - gx, c.y - gy) > 700); G.peds = G.peds.filter(q => Math.hypot(q.x - gx, q.y - gy) > 700);
      // three friends, each by their own car (noses toward the camera, a little splayed), the Arch across the river behind them
      const face = Math.atan2(-uy, -ux);
      [['rally', '#ff6a1f'], ['chiron', '#2f6bff'], ['gt3rs', '#3fd17a']].forEach(([t, col], i) => { const k = i - 1, c = new __ph.Car(t, gx + nx * k * 54 + ux * 44, gy + ny * k * 54 + uy * 44, face + k * 0.24, col);
        c.z = __ph.groundAt(c.x, c.y, 10); c.parked = true; c.sleep = true; G.cars.push(c); });
      P.x = gx + nx * 2 - ux * 8; P.y = gy + ny * 2 - uy * 8; P.z = __ph.groundAt(P.x, P.y, 10); P.dir = face; P.vx = P.vy = 0; P.weapon = 0; P.shirt = '#ff6a1f'; P.animForce = 'idle';
      [['#2f9bff', 'wave', -1], ['#3fd17a', 'cheer', 1]].forEach(([sh, clip, k]) => { const q = new __ph.Ped(Math.floor(gx / 32), Math.floor(gy / 32));
        q.x = gx + nx * k * 27 - ux * (k > 0 ? 2 : 14); q.y = gy + ny * k * 27 - uy * (k > 0 ? 2 : 14); q.z = __ph.groundAt(q.x, q.y, 10); q.state = 'idle'; q.dir = face - k * 0.3; q.vx = q.vy = 0;
        q.shirt = sh; q.skin = k > 0 ? '#a0694a' : '#e0ac85'; q.pants = '#2a3142'; q.hair = '#1c1410'; q.animForce = clip; G.peds.push(q); });
      const ex = gx - ux * (Q.back || 100) + (Q.side || -6) * nx, ey = gy - uy * (Q.back || 100) + (Q.side || -6) * ny, gz = __ph.groundAt(gx, gy, 10);
      __ph.cam3.fixed = { eye: [ex, gz + (Q.up || 13), ey], tgt: [gx + ux * 400, gz + (Q.look || 112), gy + uy * 400], fov: Q.fov || 60, fog: 12000 }; }""",
    'sandbox': """() => { const A = __ph.world.arch; __ph.game.clock = 17.75; const f = __ph.fighter(), P = __ph.player;
      if (P.car) __ph.toggleVehicle(); __ph.game.fade = null; P.down = 0; P.x = f.x + 30; P.y = f.y + 40; P.z = f.z; __ph.toggleVehicle();
      const x = A.x + 380, y = A.y + 520; __ph.fjPlace(f, x, y, 150, -Math.PI / 2 - 0.15, 0.12, 760); f.thr = 1; f.spool = 1; f.ab = 1; f.abLit = true; __ph.FJ.view = 'chase';
      __ph.cam3.fixed = { eye: [x + 95, 140, y + 135], tgt: [x - 60, 200, y - 420], fov: 50, fog: 12000 }; }""",
}
FRAMES = {'story': 8, 'sandbox': 2, 'online': 6}

STORY_SAVE = "{ cash: 60, mapV: 18, garage: [{ t: 'flatbed', c: '#6f8291', h: 1 }], homeCar: 0, guns: 3, fists: 1, tips: 99, story: { m: 1, cp: 0, st: 2, cl: 15, cr: 1, op: 1 } }"
uris = {}
with sync_playwright() as p:
    b = launch(p)
    want = [a for a in sys.argv[1:] if a in SCENES] or ['story', 'online', 'sandbox']
    for name in want:
        page = b.new_page(viewport={'width': 1280, 'height': 800})
        page.add_init_script(SPOOF)
        page.add_init_script("localStorage.setItem('port-halcyon-save-v1-set', JSON.stringify({ gfx: 1, tex: 3, bld: 2, rd: 0, post: 1 }));")
        if name == 'story':
            page.add_init_script("localStorage.setItem('port-halcyon-save-v1-story', JSON.stringify(%s));" % STORY_SAVE)
        goto(page, quick='story' if name == 'story' else True)
        if '--q' in sys.argv:  # (trying a scene's numbers: --q '{"back": 160}')
            page.evaluate('v => { window.__q = v; }', __import__('json').loads(sys.argv[sys.argv.index('--q') + 1]))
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

# (the pictures not retaken this time are kept as they were)
old = (HERE / 'src' / '01b_cards.js').read_text()
for k in ('story', 'online', 'sandbox'):
    if k not in uris and (k + ": '") in old:
        uris[k] = old.split(k + ": '", 1)[1].split("'", 1)[0]
(HERE / 'src' / '01b_cards.js').write_text(
    "// The mode picker's three pictures (Story, Online and Sandbox), taken from the game itself by tools/make_cards.py as\n"
    "// WebP strings, so the game stays one self-contained file. Never edit by hand: run the tool again to retake them.\n"
    "const CARD_URI = {\n" + ''.join("  %s: '%s',\n" % (k, uris[k]) for k in ('story', 'online', 'sandbox') if k in uris) + "};\n")
print('wrote src/01b_cards.js')
