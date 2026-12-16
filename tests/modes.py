"""The mode picker and the two modes. Play opens two cards side by side over the title (Story and Sandbox), each with
its picture from the game and its name along the bottom; the arrow keys and the mouse move between them, Esc goes
back. Story plays the progress saved as always; Sandbox plays a save of its own with everything unlocked (every gun
with its ammo kept full, the best upgrades, $10 million, a garage of exotics with the Chiron in the bay), and never
touches Story's progress. Screenshots go to tests/out/modes_*.png. Ends with FAILS: 0 when everything passes."""
import json

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

fails, errors = [], []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


STORY_SAVE = {'cash': 4321, 'mapV': 18, 'garage': [{'t': 'rally', 'c': '#ff6a1f', 'h': 1}, {'t': 'muscle', 'c': '#202226', 'h': 1}], 'homeCar': 0, 'guns': 3, 'fists': 1}

with sync_playwright() as p:
    browser = launch(p)
    for run in ('picker', 'sandbox'):
        page = browser.new_page(viewport={'width': 1280, 'height': 760})
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.add_init_script("if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('port-halcyon-save-v1', %s); sessionStorage.setItem('seeded', '1'); }" % json.dumps(json.dumps(STORY_SAVE)))
        goto(page, quick=False)
        page.wait_for_timeout(1500)
        ev = page.evaluate
        if run == 'picker':
            check(ev("() => document.getElementById('modes').hidden"), 'the picker is hidden until Play')
            page.click('#play')
            page.wait_for_timeout(700)
            r = ev("""() => { const M = document.getElementById('modes'), a = document.getElementById('mstory').getBoundingClientRect(), b = document.getElementById('msandbox').getBoundingClientRect();
              const img = id => { const i = document.getElementById(id); return i.complete && i.naturalWidth > 0 ? [i.naturalWidth, i.naturalHeight] : null; };
              const lab = id => { const c = document.getElementById(id), l = c.querySelector('.m-label'), lr = l.getBoundingClientRect(), ir = c.querySelector('.m-img').getBoundingClientRect(); return { text: l.textContent, below: lr.top >= ir.bottom - 1 }; };
              return { open: !M.hidden, state: __ph.game.state, side: Math.abs(a.top - b.top) < 30 && a.right < b.left, a: [a.left, a.top, a.width], b: [b.left, b.top, b.width],
                imgS: img('mimgs'), imgB: img('mimgb'), labS: lab('mstory'), labB: lab('msandbox'), menuGone: getComputedStyle(document.querySelector('.t-main')).display === 'none',
                sel: document.getElementById('mstory').classList.contains('sel') }; }""")
            check(r['open'] and r['state'] == 'title' and r['menuGone'], 'Play opens the mode picker over the title, in place of its menu', r)
            check(r['side'], 'the two cards stand side by side', r)
            check(r['imgS'] and r['imgB'] and r['imgS'][0] >= 400, 'each card shows its picture from the game', r)
            check(r['labS']['text'] == 'Story' and r['labB']['text'] == 'Sandbox' and r['labS']['below'] and r['labB']['below'], 'Story and Sandbox are written along the bottom, under the pictures', r)
            check(r['sel'], 'Story is chosen first', r)
            page.screenshot(path=OUT + 'modes_picker.png')
            page.keyboard.press('ArrowRight')
            page.wait_for_timeout(300)
            check(ev("() => document.getElementById('msandbox').classList.contains('sel') && !document.getElementById('mstory').classList.contains('sel')"), 'the right arrow moves to Sandbox')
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
            page.keyboard.press('Enter')
            page.wait_for_timeout(900)
            r = ev("() => ({ state: __ph.game.state, mode: __ph.game.mode, cash: __ph.save.cash, guns: __ph.save.guns, home: __ph.save.garage[__ph.save.homeCar].t, n: __ph.save.garage.length })")
            check(r['state'] == 'play' and r['mode'] == 'story', 'Enter on Story starts Story', r)
            check(4321 <= r['cash'] < 4900 and r['n'] == 2 and r['guns'] == 3, 'Story plays the progress saved as always', r)
        else:
            page.click('#play')
            page.wait_for_timeout(500)
            page.click('#msandbox')
            page.wait_for_timeout(900)
            r = ev("""() => { const S = __ph.save, W = __ph.WEAPONS, own = W.map((w, i) => !!((S.guns >> i) & 1));
              const car = __ph.game.cars.find(c => c.garage === S.homeCar), bay = __ph.world.places.startCar;
              return { state: __ph.game.state, mode: __ph.game.mode, cash: S.cash, own, cheat: W.map(w => !!w.cheat), full: W.every((w, i) => !w.max || S.ammo[i] === w.max), up: [S.eng, S.tire, S.armor],
                garage: S.garage.map(g => g.t), home: S.garage[S.homeCar].t, parked: car ? [car.type, Math.round(Math.hypot(car.x - bay.x, car.y - bay.y))] : null }; }""")
            check(r['state'] == 'play' and r['mode'] == 'sandbox', 'a click on Sandbox starts Sandbox', r)
            check(r['cash'] >= 10000000, 'Sandbox has $10 million', r['cash'])
            check(all(o or c for o, c in zip(r['own'], r['cheat'])) and r['full'], 'every gun but the cheat is owned, with its ammo full', r)
            check(r['up'] == [3, 3, 3], 'the upgrades are at their best', r['up'])
            check('chiron' in r['garage'] and r['home'] == 'chiron' and r['parked'] and r['parked'][0] == 'chiron' and r['parked'][1] < 40, 'a garage of exotics, the Chiron waiting in the bay', r)
            # (the ammo is kept full)
            r = ev("""() => { const W = __ph.WEAPONS, i = W.findIndex(w => w.name === 'SMG'), S = __ph.save; S.ammo[i] = 3; __ph.tick(80, 33); return { i, ammo: S.ammo[i], max: W[i].max }; }""")
            check(r['ammo'] == r['max'], 'a used gun is filled up again', r)
            # (its own save; Story's, seeded at the start of this page, untouched)
            r = ev("""() => { __ph.save.cash = 12345678; __ph.persist(); const st = JSON.parse(localStorage.getItem('port-halcyon-save-v1')), sb = JSON.parse(localStorage.getItem('port-halcyon-save-v1-sandbox'));
              return { story: st && st.cash, sandbox: sb && sb.cash, sbGarage: sb && sb.garage.length }; }""")
            check(r['sandbox'] == 12345678 and r['story'] == STORY_SAVE['cash'], 'Sandbox saves under its own key and leaves Story\'s progress alone', r)
            # (Reset progress in Sandbox: a new sandbox, everything unlocked again)
            r = ev("""() => { __ph.pauseGame(); const b = document.getElementById('reset'); b.click(); b.click(); const S = __ph.save; __ph.resumeGame();
              return { cash: S.cash, up: [S.eng, S.tire, S.armor], home: S.garage[S.homeCar].t, story: JSON.parse(localStorage.getItem('port-halcyon-save-v1')).cash }; }""")
            check(r['cash'] >= 10000000 and r['up'] == [3, 3, 3] and r['home'] == 'chiron' and r['story'] == STORY_SAVE['cash'], 'Reset progress in Sandbox starts a new sandbox, still unlocked, and leaves Story alone', r)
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
