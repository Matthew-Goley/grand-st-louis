"""When a graphics card refuses a shader: the browser is made to refuse chosen ones (as a card's own driver might,
though the test browser accepts them) and the game must cope and say so. The rivers' new ground shader refused: the
plainer ground takes over; the water's shader refused: the game runs without the water's surface; every shader
refused: no 3D, but the reason is written over the picture and on the title screen instead of a silent blue screen.
Screenshots go to tests/out/gfx_*.png. Ends with FAILS: 0 when everything passes."""
import json
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto

fails = []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


def refuse(marker):
    return """(() => { const ss = WebGL2RenderingContext.prototype.shaderSource;
      WebGL2RenderingContext.prototype.shaderSource = function (s, src) { if (%s) src = src.replace('void main()', 'void main() { this is refused; }\\nvoid main2()'); return ss.call(this, s, src); }; })();""" % marker


CASES = [('ground', "src.includes('uPools')"), ('water', "src.includes('in float vBed')"), ('all', "src.includes('void main()')")]
with sync_playwright() as p:
    for name, marker in CASES:
        b = launch(p)
        page = b.new_page(viewport={'width': 960, 'height': 600})
        page.add_init_script(refuse(marker))
        goto(page)
        nogl = page.evaluate("() => { const e = document.getElementById('nogl'); return e && !e.hidden ? e.textContent : null; }")
        page.click('#play')
        page.wait_for_timeout(1000)
        page.evaluate("() => { __ph.INT.exitToStreet(); __ph.tick(20, 33); }")
        page.screenshot(path=OUT + 'gfx_' + name + '.png')
        r = page.evaluate("() => ({ ready: !!__ph.R3.ready, err: __ph.GQ.gfxErr, phErr: window.__phErr ? String(window.__phErr).slice(0, 120) : null, water: !!__ph.R3.prog.water, ground: !!__ph.R3.prog.ground })")
        if name == 'ground':
            check(r['ready'] and r['ground'] and r['water'] and not r['phErr'] and r['err'] and 'ground' in r['err'][0], 'the new ground shader refused: the plainer one takes over, and it is noted', r)
        elif name == 'water':
            check(r['ready'] and not r['water'] and not r['phErr'] and r['err'] and 'water' in r['err'][0], 'the water shader refused: the game runs without the water surface, and it is noted', r)
        else:
            check(not r['ready'] and r['phErr'] and 'Shader' in r['phErr'], 'every shader refused: no 3D, the error kept to show', r)
            check(nogl and 'graphics card' in nogl and 'Shader' in nogl, 'and the title screen says why, with the error', nogl)
        b.close()
print('FAILS:', len(fails))
for f in fails:
    print('  ' + f)
