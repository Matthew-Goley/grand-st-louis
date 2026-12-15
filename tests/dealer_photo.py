"""Photograph the car stores for review (08dd_dealers.js, 08de_dealer_*.js).

    python tests/dealer_photo.py                 every store
    python tests/dealer_photo.py midtown         only these stores (midtown, westco, stcharles)
    python tests/dealer_photo.py --night         the night views only
    python tests/dealer_photo.py --view "x,y,z,tx,ty,tz,fov;..."   extra views, in the store's own frame

Each store gets a contact sheet, tests/out/dealers/<id>.png: from across the street, the front three-quarter, the
neon sign, into the service bay, inside the bay, the showroom and turntable, and the same front views at night;
tests/out/dealers/<id>_menu.png is the store's menu open (Buy, and Modify). Views are given in the store's own frame
(x across its front, y up, z toward the street; the front wall at z = d / 2), so they follow the store wherever the
map puts it. The HUD is hidden in the views (not in the menu shots).
"""
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'dealers' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
NIGHT = '--night' in sys.argv
EXTRA = None
if '--view' in sys.argv:
    EXTRA = [[float(v) for v in s.split(',')] for s in sys.argv[sys.argv.index('--view') + 1].split(';') if s.strip()]
    args = [a for a in args if a != sys.argv[sys.argv.index('--view') + 1]]
VW, VH = 960, 600


def views(d):
    """Named views [label, x, y, z, tx, ty, tz, fov] in the store's frame, from its DEF's sizes."""
    w, dd, lot, H = d['w'] / 2, d['d'] / 2, d['lot'], d['H']
    bay, turn = d['bay'], d['turn']
    return [
        ['across the street', -w * 0.4, 46, dd + lot + 260, 0, H * 0.45, 0, 52],
        ['front three-quarter', w * 1.35, 34, dd + lot + 120, -w * 0.2, H * 0.4, dd, 55],
        ['the neon sign', (d.get('pylon') or [0, 0])[0] + 70, 60, (d.get('pylon') or [0, dd + lot])[1] + 120, (d.get('pylon') or [0, 0])[0], 70, (d.get('pylon') or [0, dd + lot])[1], 50],
        ['into the bay', bay['x'], 16, dd + lot + 40, bay['x'], 14, dd - bay['d'] * 0.6, 55],
        ['inside the bay', bay['x'] - bay['w'] * 0.3, 22, dd - 10, bay['x'] + bay['w'] * 0.2, 10, dd - bay['d'] + 10, 70],
        ['the showroom', d['cam'][0], d['cam'][1], d['cam'][2], turn['x'], 8, turn['z'], 60],
        ['the back and side', -w - 140, 60, -dd - 160, 0, H * 0.4, 0, 52],
        ['from above', w * 0.9, H + 160, dd + lot + 80, 0, 0, 0, 55],
    ]


def shoot(page, st, v):
    page.evaluate("""([id, v]) => { const st = __ph.DEALER.stores.find(s => s.id === id), b = st.b, O = __ph.OWN;
      const e = O.toMap(b, v[0], v[2]), t = O.toMap(b, v[3], v[5]);
      __ph.cam3.fixed = { eye: [e[0], v[1], e[1]], tgt: [t[0], v[4], t[1]], fov: v[6], fog: 6000 }; }""", [st, v])
    for _ in range(6):
        page.evaluate("() => __ph.tick(3)")
        page.wait_for_timeout(60)
    page.wait_for_timeout(250)
    path = D + '_shot%d.png' % os.getpid()
    page.screenshot(path=path)
    return Image.open(path).convert('RGB')


def sheet(name, shots):
    cols = 3 if len(shots) > 4 else 2
    tw, th = VW // 2, VH // 2
    rows = (len(shots) + cols - 1) // cols
    out = Image.new('RGB', (tw * cols, th * rows + 24), (16, 14, 22))
    dr = ImageDraw.Draw(out)
    dr.text((8, 6), name, fill=(240, 230, 220))
    for k, (label, im) in enumerate(shots):
        x, y = (k % cols) * tw, 24 + (k // cols) * th
        out.paste(im.resize((tw, th)), (x, y))
        dr.text((x + 6, y + 4), label, fill=(255, 220, 120))
    return out


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    stores = page.evaluate("() => __ph.DEALER.stores.map(s => ({ id: s.id, name: s.name, D: { w: s.D.w, d: s.D.d, lot: s.D.lot, H: s.D.H, bay: s.D.bay, turn: s.D.turn, cam: s.D.cam, pylon: s.D.pylon }, verts: (__ph.OWN.list.find(e => e.b === s.b) || {}).verts }))")
    if args:
        stores = [s for s in stores if s['id'] in args]
    for s in stores:
        # stand somewhere out of the way near the store (traffic and people fill in round you), clock at noon
        page.evaluate("""(id) => { const st = __ph.DEALER.stores.find(s => s.id === id), P = __ph.player, p = __ph.OWN.toMap(st.b, 0, st.D.d / 2 + st.D.lot + 400);
          if (P.car) __ph.toggleVehicle(); P.x = p[0]; P.y = p[1]; P.z = 0; __ph.clearPolice(); __ph.CYCLE.run = false; __ph.game.clock = 12.5; }""", s['id'])
        page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
        for _ in range(20):
            page.evaluate("() => __ph.tick(4)")
        shots = []
        vs = views(s['D'])
        if EXTRA:
            vs = [['view %d' % (k + 1)] + v for k, v in enumerate(EXTRA)]
        if not NIGHT:
            for v in vs:
                shots.append((v[0], shoot(page, s['id'], v[1:])))
        if not EXTRA:
            page.evaluate("() => { __ph.game.clock = 21.5; }")
            for v in vs[:3] + vs[5:6]:
                shots.append((v[0] + ', night', shoot(page, s['id'], v[1:])))
            page.evaluate("() => { __ph.game.clock = 12.5; }")
        im = sheet('%s (%s), %s vertices' % (s['name'], s['id'], s['verts']), shots)
        im.save(D + s['id'] + '.png')
        print(s['id'], 'saved', len(shots), 'views')
        if not NIGHT and not EXTRA:
            # the menu, as the player sees it (HUD and all): Buy, then Modify
            page.evaluate("() => { __ph.cam3.fixed = null; }")
            page.evaluate("""() => { for (const el of document.querySelectorAll('style')) if (el.textContent.includes('#game, .hudbtn')) el.remove(); }""")
            page.evaluate("(id) => { const st = __ph.DEALER.stores.find(s => s.id === id); __ph.save.cash = 5e6; __ph.DEALER.open(st, 'foot'); __ph.DEALER.sel = __ph.SHOP_ORDER.indexOf('huracan'); __ph.DEALER.render(); }", s['id'])
            for _ in range(8):
                page.evaluate("() => __ph.tick(3)")
                page.wait_for_timeout(60)
            page.wait_for_timeout(300)
            page.screenshot(path=D + s['id'] + '_menu.png')
            page.evaluate("() => { __ph.DEALER.setTab('mod'); }")
            for _ in range(4):
                page.evaluate("() => __ph.tick(3)")
            page.wait_for_timeout(200)
            page.screenshot(path=D + s['id'] + '_menu_mod.png')
            page.evaluate("() => __ph.DEALER.close()")
    err = page.evaluate("() => window.__phErr || null")
    print('errors:', err)
    b.close()
