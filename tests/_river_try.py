import os, json
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'river' + os.sep; os.makedirs(D, exist_ok=True)
VW, VH = 960, 600
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH}); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page); page.click('#play'); page.wait_for_timeout(800); ev = page.evaluate
    ev("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; __ph.INT.exitToStreet(); __ph.game.clock = 13; __ph.SETTINGS.gfx = 3; __ph.applySettings(); }")
    page.add_style_tag(content='#game, .hudbtn, #dbgtab, #navbtn { visibility: hidden !important; }')
    info = ev("""() => { const W = __ph.world; let wet = 0; for (const v of __ph.RIVER.wet) wet += v; const A = W.arch;
      // a spot on the riverbank east of the Arch: walk east from the Arch until the bed drops
      let x = A.x, y = A.y; for (let k = 0; k < 400 && __ph.bedAt(x, y) > -1; k++) x += 8;
      return { wet, boot: __ph.GQ.boot, ax: Math.round(A.x), ay: Math.round(A.y), shore: [Math.round(x), Math.round(y)], bed: [__ph.bedAt(x + 40, y), __ph.bedAt(x + 120, y), __ph.bedAt(x + 400, y)], err: window.__phErr && String(window.__phErr) }; }""")
    print(json.dumps(info))
    sx, sy = info['shore']
    shots = []
    def shot(label, e, t, fov=60):
        ev("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; __ph.tick(4, 16); }", [e, t, fov])
        page.screenshot(path=D + '_t.png'); im = Image.open(D + '_t.png').convert('RGB').resize((VW // 2, VH // 2))
        ImageDraw.Draw(im).text((8, 6), label, fill=(255, 255, 255)); shots.append(im)
    ev("([x, y]) => { const P = __ph.player; P.x = x - 200; P.y = y; P.z = 0; __ph.tick(3, 16); }", [sx, sy])
    shot('the levee by the Arch, looking across', [sx - 120, 30, sy + 60], [sx + 400, -20, sy - 100], 70)
    shot('the bank from above', [sx - 60, 260, sy + 260], [sx + 120, -20, sy], 60)
    shot('along the bank, low', [sx + 20, 4, sy + 300], [sx + 60, -10, sy - 200], 70)
    shot('the river from the air', [sx - 1500, 900, sy + 1500], [sx + 300, 0, sy], 55)
    fp = ev("() => { const F = __ph.FP; const w = F.water && F.water[0]; return w ? (w.pts ? w.pts[0] : [w.x, w.y]) : null; }")
    print('fp', fp)
    if fp and fp[0] is not None:
        shot('a Forest Park lake', [fp[0] - 300, 120, fp[1] + 300], [fp[0], -10, fp[1]], 60)
    ev("() => { __ph.game.clock = 21.5; }")
    shot('the levee at night', [sx - 120, 30, sy + 60], [sx + 400, -20, sy - 100], 70)
    sh = Image.new('RGB', (VW, VH // 2 * 3))
    for i, im in enumerate(shots): sh.paste(im, ((i % 2) * VW // 2, (i // 2) * VH // 2))
    sh.save(D + 'try.png'); print('errs', errs[:3], ev("() => window.__phErr && String(window.__phErr)"))
    b.close()
