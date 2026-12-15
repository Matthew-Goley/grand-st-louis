"""Photographs what a nuke leaves behind (08zo_ruin.js, GLSL_NK in 08_gl.js) into contact sheets in tests/out/ruin/:

    skyline.png    the blast's surroundings from 5 km off and from the air, before it and after the cloud has gone,
                   by day and by night (the power out for miles, embers and fires in the ruins)
    ground.png     from the ground: standing on the crater's rim and down in it, then streets in each ring out from
                   it (rubble, collapsed shells, towers without their upper floors, broken windows), day and night
    collapse.png   a street of buildings coming down as the front passes, step by step

    python tests/ruin_photo.py [downtown | south | x,y] [sheet ...]

Ground zero is downtown by default (the towers), or a stretch of south city, or any map fractions x,y. The game
only moves when the script steps it, so every shot is at an exact time.
"""
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'ruin' + os.sep
os.makedirs(D, exist_ok=True)
VW, VH = 960, 600
W = 36864
TMP = D + '_shot%d.png' % os.getpid()
args = sys.argv[1:]
where = args.pop(0) if args and (args[0] in ('downtown', 'south') or ',' in args[0]) else 'downtown'
WANT = args or ['skyline', 'ground', 'collapse']


def sheet(shots, name, cols=3):
    rows = (len(shots) + cols - 1) // cols
    sh = Image.new('RGB', (VW // 2 * cols, VH // 2 * rows), (14, 14, 18))
    for i, im in enumerate(shots):
        sh.paste(im, ((i % cols) * VW // 2, (i // cols) * VH // 2))
    sh.save(D + name + '.png')
    print('saved', D + name + '.png')


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; __ph.INT.exitToStreet(); __ph.SETTINGS.gfx = 3; __ph.applySettings(); }")
    page.add_style_tag(content='#game, .hudbtn, #dbgtab, #navbtn { visibility: hidden !important; }')
    if where == 'downtown':
        GX, GY = ev("() => [__ph.GEO.plan.downtown[0] * 36864, __ph.GEO.plan.downtown[1] * 36864]")
    elif where == 'south':
        GX, GY = 0.763 * W, 0.6 * W
    else:
        fx, fy = (float(v) for v in where.split(','))
        GX, GY = fx * W, fy * W
    print('ground zero', round(GX), round(GY))
    # the player far away, out of it
    ev("([x, y]) => { const P = __ph.player; P.x = x + 9000; P.y = y + 9000; P.z = 0; __ph.clearPolice(); }", [GX, GY])

    def shot(label, e, t, fov=60, fog=12000, hour=None):
        if hour is not None:
            ev("(h) => { __ph.game.clock = h; }", hour)
        ev("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; __ph.tick(2, 16); }", [e, t, fov, fog])
        page.screenshot(path=TMP)
        im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
        ImageDraw.Draw(im).text((8, 6), label, fill=(255, 255, 255))
        return im

    def boom():
        ev("([x, y]) => { __ph.NUKE.boom(x, y, 0); }", [GX, GY])

    def step(seconds, look_away=True, dt=100):
        if look_away:
            ev("() => { window.__keep = __ph.cam3.fixed; const E = __ph.cam3.eye; __ph.cam3.fixed = { eye: [E[0], 30000, E[2]], tgt: [E[0] + 1, 40000, E[2]], fov: 30, fog: 2000 }; }")
        n = int(round(seconds * 1000 / dt))
        while n > 0:
            k = min(n, 20)
            ev("([k, dt]) => { __ph.clearPolice(); __ph.player.hp = 100; __ph.game.fade = null; __ph.tick(k, dt); }", [k, dt])
            n -= k
        if look_away:
            ev("() => { __ph.cam3.fixed = window.__keep; }")

    def clear_cloud():
        ev("() => { __ph.NUKE.list.length = 0; __ph.FXP.length = 0; }")

    # a few streets to look along in each ring: the spot on the road graph nearest a point at that distance
    def street(dist, ang):
        return ev("""([x, y, d, a]) => { const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; let best = null;
          for (const e of __ph.world.edges) { if (e.z || e.kind === 'carriage' || e.kind === 'ramp') continue; for (let i = 0; i + 1 < e.pts.length; i++) { const q = e.pts[i], q2 = e.pts[i + 1], m = [(q[0] + q2[0]) / 2, (q[1] + q2[1]) / 2], dd = Math.hypot(m[0] - px, m[1] - py);
            if (!best || dd < best.dd) best = { dd, x: m[0], y: m[1], dx: q2[0] - q[0], dy: q2[1] - q[1] }; } }
          const l = Math.hypot(best.dx, best.dy) || 1; best.dx /= l; best.dy /= l; return best; }""", [GX, GY, dist, ang])

    def street_view(s, h=18, ahead=420):
        return [s['x'] - s['dx'] * 30, h, s['y'] - s['dy'] * 30], [s['x'] + s['dx'] * ahead, h * 0.6, s['y'] + s['dy'] * ahead]

    rings = [('R1 rubble', 1450, 0.6), ('R2 collapsed', 2300, 2.3), ('R3 damaged', 3300, 4.1), ('R4 windows out', 5000, 5.2)]
    spots = [(n, street(d, a)) for n, d, a in rings]
    far = [[GX - 4200, 420, GY + 3000], [GX, 250, GY]]
    air = [[GX - 2600, 2400, GY + 2400], [GX, 0, GY]]
    before = {}
    if 'skyline' in WANT or 'ground' in WANT:
        before['far14'] = shot('before, 5 km off', far[0], far[1], 55, 16000, 14)
        before['air14'] = shot('before, from the air', air[0], air[1], 55, 16000, 14)
        for n, s in spots[:3]:
            e, t = street_view(s)
            before[n] = shot('before: ' + n, e, t, 70, 9000, 14)
        before['far22'] = shot('before, night', far[0], far[1], 55, 16000, 22.5)

    if 'collapse' in WANT:
        s = spots[1][1]
        e, t = street_view(s, 26, 300)
        ev("(h) => { __ph.game.clock = h; }", 14)
        boom()
        shots, tnow = [], 0
        tc = ev("(d) => __ph.NUKE.timeAt(d)", 2300)
        for T in [tc - 0.4, tc - 0.1, tc + 0.1, tc + 0.3, tc + 0.5, tc + 0.8, tc + 1.2, tc + 2.0, tc + 4.0]:
            step(T - tnow, False, 50)
            tnow = T
            shots.append(shot('collapse  %.2f s (front %+.2f s)' % (T, T - tc), e, t, 70, 9000))
        sheet(shots, 'collapse')
        ev("() => __ph.RUIN.clear()")

    if 'skyline' in WANT or 'ground' in WANT:
        ev("(h) => { __ph.game.clock = h; }", 14)
        boom()
        step(40)
        clear_cloud()
        st = ev("() => ({ st: __ph.RUIN.stats, err: window.__phErr && String(window.__phErr) })")
        print('ruin', st)
        if 'skyline' in WANT:
            sheet([before['far14'], shot('after, 5 km off', far[0], far[1], 55, 16000, 14),
                   before['air14'], shot('after, from the air', air[0], air[1], 55, 16000, 14),
                   before['far22'], shot('after, night', far[0], far[1], 55, 16000, 22.5)], 'skyline', 2)
        if 'ground' in WANT:
            R = ev("() => __ph.NKR")
            shots = [shot('on the rim', [GX - R['RC'] * 1.12, 34, GY + 40], [GX + R['RC'], -60, GY], 75, 9000, 14),
                     shot('down in the crater', [GX - 60, -60, GY - 50], [GX - R['RC'] * 1.3, 10, GY + 80], 80, 9000, 14)]
            for n, s in spots:
                e, t = street_view(s)
                if n in before:
                    shots.append(before[n])
                shots.append(shot('after: ' + n, e, t, 70, 9000, 14))
            for n, s in spots[:2]:
                e, t = street_view(s)
                shots.append(shot('night: ' + n, e, t, 70, 9000, 22.5))
            shots.append(shot('night, on the rim', [GX - R['RC'] * 1.12, 34, GY + 40], [GX + R['RC'], -60, GY], 75, 9000, 22.5))
            sheet(shots, 'ground')
    print('JS errors', errs[:5], ev("() => window.__phErr && String(window.__phErr)"))
    b.close()
