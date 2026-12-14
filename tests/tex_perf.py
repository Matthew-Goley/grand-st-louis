"""Frame times with Building textures at each level, downtown and on a south city street (real graphics card).
    python tests/tex_perf.py"""
from playwright.sync_api import sync_playwright
from common import launch, goto

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    page = b.new_page(viewport={'width': 1600, 'height': 900})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 11; __ph.SETTINGS.bld = 3; __ph.GQ.level = 3; }")
    spots = ev("""() => { const out = {}; for (const a of ['downtown', 'southcity']) { const L = __ph.world.buildings.filter(b => b.area === a);
        const b = L[Math.floor(L.length / 2)]; out[a] = [b.x, b.y]; } return out; }""")
    for name, (x, y) in spots.items():
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); }", [x + 150, y + 150])
        ev("([x, y]) => { __ph.cam3.fixed = { eye: [x + 260, 40, y + 260], tgt: [x, 40, y], fov: 70, fog: 6000 }; }", [x, y])
        for lv in [0, 1, 2, 3, 4]:
            ev("(l) => { __ph.SETTINGS.tex = l; }", lv)
            ev("() => __ph.tick(10)")
            ms = ev("""() => { const g = document.getElementById('gl').getContext('webgl2'), px = new Uint8Array(4);
                g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const t = performance.now();
                for (let k = 0; k < 40; k++) { __ph.tick(1); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }
                return (performance.now() - t) / 40; }""")
            print('%-10s level %d: %.1f ms a frame' % (name, lv, ms))
    b.close()
