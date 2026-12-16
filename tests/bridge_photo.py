"""Photographs each river bridge (world.arches, BRIDGE in 08b_models.js and the 08bz_br_*.js files) into contact
sheets in tests/out/bridges/<id>.png: from the water upstream and downstream, from the air, from far across the
river, driving over it, under it by a pier, and at dusk and at night; a double-deck (A.dd, its decks at different heights) also from each
deck and from below.

    python tests/bridge_photo.py [id ...]     (blanchette, musial, chainrocks, boone, poplar; all by default)

The game only moves when the script steps it, so every shot is at a fixed moment.
"""
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'bridges' + os.sep
os.makedirs(D, exist_ok=True)
VW, VH = 960, 600
TMP = D + '_shot%d.png' % os.getpid()
WANT = sys.argv[1:]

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
    bridges = ev("""() => __ph.world.arches.map((A, i) => { const P = A.pts, n = P.length, m = P[n >> 1], a = P[0], z = P[n - 1];
      let L = 0; for (let k = 1; k < n; k++) L += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
      const tx = (z[0] - a[0]) / L, ty = (z[1] - a[1]) / L;
      // (on a double-deck: points on each deck's line, a share of the way along, and each deck's height)
      const deck = A.dd && A.dd.zE.some((z, i) => Math.abs(z - A.dd.zW[i]) > 10) ? f => { const k = Math.min(n - 2, Math.floor(f * (n - 1))), a = P[Math.max(0, k - 1)], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
        return { e: [P[k][0] + nx * A.dd.dE[k], P[k][1] + ny * A.dd.dE[k]], w: [P[k][0] + nx * A.dd.dW[k], P[k][1] + ny * A.dd.dW[k]], zE: A.dd.zE[k], zW: A.dd.zW[k] }; } : null;
      return { i, id: A.id || ('bridge' + i), x: m[0], y: m[1], tx, ty, L, zd: Math.max(...A.z), half: A.half, narrow: !!A.narrow, wl: __ph.RIVER.WL,
        dd: deck ? [deck(0.04), deck(0.3), deck(0.55), deck(0.8)] : null }; })""")
    for B in bridges:
        if WANT and B['id'] not in WANT:
            continue
        x, y, tx, ty, L, zd = B['x'], B['y'], B['tx'], B['ty'], B['L'], B['zd']
        nx, ny = -ty, tx  # (to the right of the way it runs)
        wl = B['wl']
        # the player nearby, so the world round it is live
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x + 900; P.y = y + 900; P.z = 0; __ph.clearPolice(); __ph.game.heat = 0; }", [x - (-ty) * 1600, y - tx * 1600])
        shots = []

        def shot(label, e, t, fov=58, hour=14, fog=12000):
            ev("([e, t, f, h, g]) => { __ph.game.clock = h; __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; __ph.tick(4, 16); }", [e, t, fov, hour, fog])
            page.screenshot(path=TMP)
            im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
            ImageDraw.Draw(im).text((8, 6), '%s: %s' % (B['id'], label), fill=(255, 255, 255))
            shots.append(im)

        d1 = L * 0.75 + 300
        shot('from the water, upstream side', [x + nx * d1, wl + 18, y + ny * d1], [x, zd * 0.7, y], 62)
        shot('from the water, downstream side', [x - nx * d1, wl + 18, y - ny * d1], [x, zd * 0.7, y], 62)
        shot('from the air', [x + nx * L * 0.7 - tx * L * 0.5, L * 0.45 + 200, y + ny * L * 0.7 - ty * L * 0.5], [x, zd, y], 55)
        # (from over the water if a spot along the far line is over it, else from high enough to see over the trees)
        far = ev("([x, y, nx, ny, tx, ty, L]) => { for (const k of [1.9, 1.5, 2.3, 1.2, 2.8]) for (const j of [0.6, 0, -0.6, 1]) { const px = x + nx * L * k + tx * L * j, py = y + ny * L * k + ty * L * j; if (__ph.bedAt(px, py) < -20) return [px, py, 60]; } return [x + nx * L * 1.9 + tx * L * 0.6, y + ny * L * 1.9 + ty * L * 0.6, 220]; }", [x, y, nx, ny, tx, ty, L])
        shot('far across the river', [far[0], far[2], far[1]], [x, zd + 80, y], 45)
        # driving over it: in the right-hand carriageway's middle, eye a little over a car's roof
        off = 63 if B['narrow'] else 82
        e0 = [x - tx * L * 0.42 + nx * off, zd + 22, y - ty * L * 0.42 + ny * off]
        shot('driving over it', e0, [x + tx * 300 + nx * off, zd + 30, y + ty * 300 + ny * off], 70)
        shot('on the deck, looking up', [x - tx * 120 + nx * 20, zd + 10, y - ty * 120 + ny * 20], [x + tx * 60, zd + 220, y + ty * 60], 75)
        shot('under it, by the water', [x + nx * 260 - tx * L * 0.2, wl + 6, y + ny * 260 - ty * L * 0.2], [x - tx * L * 0.05, zd - 10, y - ty * L * 0.05], 72)
        shot('close up, the structure', [x + nx * (B['half'] + 140) + tx * 120, zd + 60, y + ny * (B['half'] + 140) + ty * 120], [x, zd + 40, y], 60)
        shot('at dusk', [x + nx * d1, wl + 18, y + ny * d1], [x, zd * 0.7, y], 62, 18.6)
        shot('at night', [x + nx * d1, wl + 18, y + ny * d1], [x, zd * 0.7, y], 62, 22.5)
        if B['dd']:
            # a double-deck: driving on the upper deck, and on the lower one where it starts under the upper and
            # where it has come out beside it
            da, db, dc, de = B['dd']
            shot('on the upper deck', [da['e'][0], da['zE'] + 22, da['e'][1]], [db['e'][0], da['zE'] + 26, db['e'][1]], 70)
            shot('on the lower deck, under the upper', [da['w'][0], da['zW'] + 16, da['w'][1]], [db['w'][0], da['zW'] + 18, db['w'][1]], 72)
            shot('on the lower deck, out beside it', [dc['w'][0], dc['zW'] + 16, dc['w'][1]], [de['w'][0], dc['zW'] + 20, de['w'][1]], 72)
            shot('from below, between the piers', [dc['w'][0] + (dc['e'][0] - dc['w'][0]) * 0.5, wl + 4, dc['w'][1] + (dc['e'][1] - dc['w'][1]) * 0.5], [db['e'][0], dc['zW'], db['e'][1]], 80)
        cols = 2
        sh = Image.new('RGB', (VW // 2 * cols, VH // 2 * ((len(shots) + 1) // cols)), (14, 14, 18))
        for i, im in enumerate(shots):
            sh.paste(im, ((i % cols) * VW // 2, (i // cols) * VH // 2))
        sh.save(D + B['id'] + '.png')
        print('saved', D + B['id'] + '.png')
        ev("() => { __ph.cam3.fixed = null; }")
    print('JS errors', errs[:5], ev("() => window.__phErr && String(window.__phErr)"))
    b.close()
