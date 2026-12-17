"""The mode picker and the modes. Play opens three cards side by side over the title (Story, Online and Sandbox), each
with its picture from the game and its name along the bottom; the arrow keys and the mouse move between them, the card
you are on never grows, its black border turns white sweeping across it and a glint keeps running round it, Esc goes
back. (Online play itself is tried by tests/online.py.) Sandbox is the game as it always was, on the progress saved as always (the apartment, the jobs, $300 for a new
game); Story plays a save of its own (Renny's: $60 and a flatbed, its first mission from the start) and never touches
Sandbox's progress, nor Sandbox Story's. tests/story.py tries Story's mission itself. Screenshots go to
tests/out/modes_*.png. Ends with FAILS: 0 when everything passes."""
import json

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

fails, errors = [], []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


STORY_SEED = {'cash': 77, 'mapV': 18, 'garage': [{'t': 'flatbed', 'c': '#6f8291', 'h': 1}], 'homeCar': 0, 'guns': 3, 'fists': 1, 'tips': 99, 'story': {'m': 1, 'cp': 0}}
SANDBOX_SAVE = {'cash': 4321, 'mapV': 18, 'garage': [{'t': 'rally', 'c': '#ff6a1f', 'h': 1}, {'t': 'muscle', 'c': '#202226', 'h': 1}], 'homeCar': 0, 'guns': 3, 'fists': 1}

with sync_playwright() as p:
    browser = launch(p)
    for run in ('picker', 'sandbox'):
        page = browser.new_page(viewport={'width': 1280, 'height': 760})
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.add_init_script("if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('port-halcyon-save-v1', %s); localStorage.setItem('port-halcyon-save-v1-story', %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(json.dumps(SANDBOX_SAVE)), json.dumps(json.dumps(STORY_SEED))))
        goto(page, quick=False)
        page.wait_for_timeout(1500)
        ev = page.evaluate
        if run == 'picker':
            check(ev("() => document.getElementById('modes').hidden"), 'the picker is hidden until Play')
            # (Play by its key: a click would leave the mouse over the middle card, which then picks itself out)
            page.mouse.move(4, 4)
            page.keyboard.press('Enter')
            page.wait_for_timeout(700)
            r = ev("""() => { const M = document.getElementById('modes'), a = document.getElementById('mstory').getBoundingClientRect(), b = document.getElementById('msandbox').getBoundingClientRect(), o = document.getElementById('monline').getBoundingClientRect();
              const img = id => { const i = document.getElementById(id); return i.complete && i.naturalWidth > 0 ? [i.naturalWidth, i.naturalHeight] : null; };
              const lab = id => { const c = document.getElementById(id), l = c.querySelector('.m-label'), lr = l.getBoundingClientRect(), ir = c.querySelector('.m-img').getBoundingClientRect(); return { text: l.textContent, below: lr.top >= ir.bottom - 1 }; };
              return { open: !M.hidden, state: __ph.game.state, side: Math.abs(a.top - b.top) < 30 && Math.abs(o.top - a.top) < 30 && a.right < o.left && o.right < b.left, a: [a.left, a.top, a.width], o: [o.left, o.width], b: [b.left, b.top, b.width],
                imgS: img('mimgs'), imgO: img('mimgo'), imgB: img('mimgb'), labS: lab('mstory'), labO: lab('monline'), labB: lab('msandbox'), menuGone: getComputedStyle(document.querySelector('.t-main')).display === 'none',
                sel: document.getElementById('mstory').classList.contains('sel') }; }""")
            check(r['open'] and r['state'] == 'title' and r['menuGone'], 'Play opens the mode picker over the title, in place of its menu', r)
            check(r['side'], 'the three cards stand side by side, Online in the middle', r)
            check(r['imgS'] and r['imgO'] and r['imgB'] and r['imgS'][0] >= 400, 'each card shows its picture from the game', r)
            check(r['labS']['text'] == 'Story' and r['labO']['text'] == 'Online' and r['labB']['text'] == 'Sandbox' and r['labS']['below'] and r['labB']['below'], 'Story, Online and Sandbox are written along the bottom, under the pictures', r)
            check(r['sel'], 'Story is chosen first', r)
            page.screenshot(path=OUT + 'modes_picker.png')
            # (the card you are on never grows; its border turns white across it, then a glint runs round it)
            border = """id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after');
              return { w: r.width, h: r.height, mp: parseFloat(a.getPropertyValue('--mp')), ma: parseFloat(a.getPropertyValue('--ma')), mg: parseFloat(a.getPropertyValue('--mg')), tf: getComputedStyle(e).transform }; }"""
            s0 = ev(border, 'monline')
            # (the sweep watched from inside the page, every frame for a second and a half)
            ev("""() => { const e = document.getElementById('monline'), out = window.__sweep = []; const t0 = performance.now();
              const look = () => { out.push(parseFloat(getComputedStyle(e, '::after').getPropertyValue('--mp'))); if (performance.now() - t0 < 1500) requestAnimationFrame(look); };
              requestAnimationFrame(look); }""")
            page.keyboard.press('ArrowRight')
            page.wait_for_timeout(1700)
            sweep = ev("() => window.__sweep")
            s2 = ev(border, 'monline')
            page.wait_for_timeout(400)
            s3 = ev(border, 'monline')
            s1 = {'mp': next((v for v in sweep if -15 < v < 116), None)}
            check(ev("() => document.getElementById('monline').classList.contains('sel') && !document.getElementById('mstory').classList.contains('sel')"), 'the right arrow moves to Online')
            check(abs(s2['w'] - s0['w']) < 0.5 and abs(s2['h'] - s0['h']) < 0.5 and s2['tf'] == 'none', 'the card you are on does not grow', [s0, s2])
            check(s0['mp'] < 0 and s1['mp'] is not None and s2['mp'] > 100, 'its border turns white, sweeping across the card', [s0['mp'], s1['mp'], s2['mp'], len(sweep)])
            check(s0['ma'] < 0.05 and s2['ma'] > 0.9 and abs(s3['mg'] - s2['mg']) > 20, 'then a glint keeps running round the border', [s2, s3])
            page.screenshot(path=OUT + 'modes_online_sel.png')
            page.keyboard.press('ArrowRight')
            page.wait_for_timeout(300)
            check(ev("() => document.getElementById('msandbox').classList.contains('sel') && !document.getElementById('monline').classList.contains('sel')"), 'and on to Sandbox')
            page.screenshot(path=OUT + 'modes_sandbox_sel.png')
            page.keyboard.press('ArrowLeft')
            page.hover('#msandbox')
            check(ev("() => document.getElementById('msandbox').classList.contains('sel')"), 'pointing at a card picks it out')
            page.keyboard.press('Escape')
            page.wait_for_timeout(300)
            r = ev("() => ({ hidden: document.getElementById('modes').hidden, menu: getComputedStyle(document.querySelector('.t-main')).display !== 'none', state: __ph.game.state })")
            check(r['hidden'] and r['menu'] and r['state'] == 'title', 'Esc goes back to the title menu', r)
            page.click('#play')
            page.wait_for_timeout(400)
            page.keyboard.press('ArrowLeft')
            page.keyboard.press('ArrowLeft')
            page.keyboard.press('Enter')
            page.wait_for_timeout(900)
            r = ev("""() => ({ state: __ph.game.state, mode: __ph.game.mode, cash: __ph.save.cash, home: __ph.save.garage[__ph.save.homeCar].t, n: __ph.save.garage.length,
              step: __ph.M1.S && __ph.M1.S.step, inside: __ph.INT.on, markers: __ph.game.markers.length })""")
            check(r['state'] == 'play' and r['mode'] == 'story', 'Enter on Story starts Story', r)
            check(r['cash'] == 77 and r['home'] == 'flatbed' and r['n'] == 1, "Story plays its own save (Renny's)", r)
            check(r['step'] == 'pull' and not r['inside'] and r['markers'] == 0, 'Story opens on its first mission, not in the apartment, with no jobs', r)
            r = ev("""() => { __ph.save.cash = 555; __ph.persist(); const sb = JSON.parse(localStorage.getItem('port-halcyon-save-v1')), st = JSON.parse(localStorage.getItem('port-halcyon-save-v1-story'));
              return { sandbox: sb && sb.cash, story: st && st.cash }; }""")
            check(r['story'] == 555 and r['sandbox'] == SANDBOX_SAVE['cash'], "Story saves under its own key and leaves Sandbox's progress alone", r)
            page.screenshot(path=OUT + 'modes_story_play.png')
        else:
            page.click('#play')
            page.wait_for_timeout(500)
            page.click('#msandbox')
            page.wait_for_timeout(900)
            r = ev("""() => { const S = __ph.save, car = __ph.game.cars.find(c => c.garage === S.homeCar), bay = __ph.world.places.startCar;
              return { state: __ph.game.state, mode: __ph.game.mode, cash: S.cash, guns: S.guns, up: [S.eng, S.tire, S.armor], garage: S.garage.map(g => g.t), inside: __ph.INT.on,
                markers: __ph.game.markers.length, story: __ph.STORY.on, parked: car ? [car.type, Math.round(Math.hypot(car.x - bay.x, car.y - bay.y))] : null }; }""")
            check(r['state'] == 'play' and r['mode'] == 'sandbox', 'a click on Sandbox starts Sandbox', r)
            check(SANDBOX_SAVE['cash'] <= r['cash'] < SANDBOX_SAVE['cash'] + 600 and r['garage'] == ['rally', 'muscle'] and r['guns'] == 3 and r['up'] == [0, 0, 0], 'Sandbox plays the progress saved as always, nothing unlocked (a badge may pay on arrival)', r)
            check(r['inside'] and r['markers'] > 0 and not r['story'], 'Sandbox starts in your apartment, with the jobs', r)
            check(r['parked'] and r['parked'][0] == 'rally' and r['parked'][1] < 40, 'your car waits in the bay', r)
            # (its progress under the old key; Story's, seeded at the start of this page, untouched)
            r = ev("""() => { __ph.save.cash = 12345; __ph.persist(); const sb = JSON.parse(localStorage.getItem('port-halcyon-save-v1')), st = JSON.parse(localStorage.getItem('port-halcyon-save-v1-story'));
              return { sandbox: sb && sb.cash, story: st && st.cash }; }""")
            check(r['sandbox'] == 12345 and r['story'] == STORY_SEED['cash'], "Sandbox saves under the old key and leaves Story's progress alone", r)
            # (Reset progress in Sandbox: a new game, $300)
            r = ev("""() => { __ph.pauseGame(); const b = document.getElementById('reset'); b.click(); b.click(); const S = __ph.save; __ph.resumeGame();
              return { cash: S.cash, up: [S.eng, S.tire, S.armor], garage: S.garage.map(g => g.t), story: JSON.parse(localStorage.getItem('port-halcyon-save-v1-story')).cash }; }""")
            check(r['cash'] == 300 and r['up'] == [0, 0, 0] and r['garage'] == ['rally'] and r['story'] == STORY_SEED['cash'], 'Reset progress in Sandbox starts a new game at $300, and leaves Story alone', r)
            page.screenshot(path=OUT + 'modes_sandbox_play.png')
        err = ev("() => window.__phErr ? String(window.__phErr) : null")
        if err:
            errors.append('__phErr: ' + err)
        page.close()
    browser.close()

print('JS ERRORS', errors[:5])
print('FAILS:', len(fails))
for f in fails:
    print('  ' + f)
