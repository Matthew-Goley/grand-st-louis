"""Story mode and its first mission, Load Bearing (src/09e_story.js, src/09f_mission1.js): a new Story on its own save,
the street it sets up, pulling bricks (steady, rushed, a cave-in), carrying and loading, Miss Ophelia, Junior climbing
in, the load on the drive (slower, bricks lost on hard corners), Pembrook and Chief Pruett both ways (comply and the
growing ticket, run and the village line), Cal's yard and the pay, the list, the fire and the hook, RED BRICK and the
summary, free roam after. Also: pausing holds a mission still, a failure goes back to the last checkpoint, a reload
picks the mission up at its checkpoint, Main menu goes back to the title, and Sandbox is the city untouched.
Screenshots in tests/out/story/."""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

SHOTS = OUT + 'story' + os.sep
os.makedirs(SHOTS, exist_ok=True)
fails = []
JS_ERRORS = []


def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + ('  ' + str(info) if info else ''))
    if not ok:
        fails.append(name)


def main():
    with sync_playwright() as p:
        b = launch(p)
        page = b.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda e: JS_ERRORS.append(str(e)))
        ev = page.evaluate

        def tick(n=1, ms=16.7):
            ev('([n, ms]) => __ph.tick(n, ms)', [n, ms])

        def key(k, n=2):
            page.keyboard.press(k)
            tick(n)

        def shot(name):
            tick(2)
            page.screenshot(path=SHOTS + name + '.png')

        def step():
            return ev('() => __ph.M1.S && __ph.M1.S.step')

        def talk_through(until=None, limit=400):
            # moves the subtitles on (each line ends at once) until the step changes, or until() says so
            s0 = step()
            for _ in range(limit):
                if until and ev(until):
                    return True
                if not until and step() != s0:
                    return True
                ev('() => { const L = __ph.STORY.line; if (L) L.t = L.dur; }')
                tick(3, 50)
            return False

        def start_story(fresh):
            goto(page, quick='story')
            if fresh:
                ev("() => localStorage.removeItem('port-halcyon-save-v1-story')")
            page.click('#play')
            tick(10)

        # ---------------------------------------------------------------- a new Story
        start_story(True)
        r = ev('''() => { const S = __ph.STORY, M = __ph.M1, P = M.P; return { mode: __ph.game.mode, ready: S.ready, step: M.S && M.S.step, clock: __ph.game.clock,
          cash: __ph.save.cash, garage: __ph.save.garage.map(g => g.t), inside: __ph.INT.on, cp: __ph.save.story.cp,
          shell: P && P.H.proto, oph: P && P.O.proto, list: P && P.L.proto, town: P && P.town.r, signs: P && P.signs ? P.signs.length : 0, cast: S.cast.length, err: window.__phErr || null } }''')
        print(json.dumps(r))
        check('story starts the first mission', r['mode'] == 'story' and r['ready'] and r['step'] == 'pull', r)
        check('it is two in the morning', 1.9 < r['clock'] < 2.3, r['clock'])
        check('a new Story: $60 and the flatbed', r['cash'] == 60 and r['garage'] == ['flatbed'], r)
        check('not in the apartment', not r['inside'])
        check('the street: a shell, a house across, the list house', r['shell'] and r['oph'] and r['list'], r)
        check('Pembrook is on the way, with no village line or limit signs (no jurisdiction)', r['town'] and r['town'] > 300 and r['signs'] == 0, r)
        apt = ev('() => { const d = __ph.DOORS.list.find(q => /One Cardinal/.test(q.label)); return d ? d.ok() : null; }')
        check('the apartment tower is not yours', apt is False, apt)
        shot('01_cold_open')

        # ---------------------------------------------------------------- pulling bricks
        key('KeyE')
        check('E at the wall starts prying', ev('() => __ph.M1.S.pry'))
        shot('02_prying')
        # three steady pulls: a clean brick
        for _ in range(3):
            ev('() => { __ph.M1.S.beat = 0.72; }')
            key('Space', 1)
        h = ev('() => __ph.M1.S.hand')
        check('three steady pulls pop a clean brick', h and h['clean'] == 1 and h['cracked'] == 0, h)
        # a rushed pull cracks the next one, and strains the wall
        ev('() => { __ph.M1.S.beat = 0.1; }')
        key('Space', 1)
        r = ev('() => ({ crack: __ph.M1.S.crack, stress: __ph.M1.S.stress })')
        check('a rushed pull cracks the brick and strains the wall', r['crack'] and r['stress'] > 0.15, r)
        for _ in range(2):
            ev('() => { __ph.M1.S.beat = 0.72; }')
            key('Space', 1)
        h = ev('() => __ph.M1.S.hand')
        check('a rushed brick comes out cracked', h['cracked'] == 1, h)
        # late presses do nothing
        ev('() => { __ph.M1.S.beat = 0.95; }')
        key('Space', 1)
        check('a late pull does nothing', ev('() => __ph.M1.S.pulls') == 0)
        # the rest of the stack, steady
        for _ in range(30):
            if ev('() => __ph.M1.S.carry'):
                break
            ev('() => { __ph.M1.S.beat = 0.72; }')
            key('Space', 1)
        r = ev('() => ({ carry: __ph.M1.S.carry, hand: __ph.M1.S.hand, load: __ph.player.load, obj: __ph.STORY.obj && __ph.STORY.obj.text })')
        check('a full stack: carry it out', r['carry'] and r['hand']['clean'] + r['hand']['cracked'] == 8 and r['load'] == 1, r)
        # pausing holds the mission still
        key('Escape')
        s0 = ev('() => ({ t: __ph.M1.S.t, line: __ph.STORY.line && __ph.STORY.line.t, clock: __ph.game.clock })')
        tick(120, 50)
        s1 = ev('() => ({ t: __ph.M1.S.t, line: __ph.STORY.line && __ph.STORY.line.t, clock: __ph.game.clock, state: __ph.game.state })')
        check('paused, the mission and its talk stand still', s1['state'] == 'paused' and s0['t'] == s1['t'] and s0['line'] == s1['line'] and s0['clock'] == s1['clock'], [s0, s1])
        key('Escape')
        check('and it carries on after', ev('() => __ph.game.state') == 'play')
        # walking with the stack, out the door to the tail of the truck
        ev('() => { const t = __ph.M1.tail(); __ph.player.x = t.x; __ph.player.y = t.y; }')
        tick(4)
        shot('03_carrying')
        key('KeyE')
        r = ev('() => ({ step: __ph.M1.S.step, st: __ph.M1.S.stacks.length, cp: __ph.save.story.cp, cl: __ph.save.story.cl, cr: __ph.save.story.cr, cine: __ph.STORY.cineOn })')
        check('the first stack on the truck turns on her porch light', r['st'] == 1 and r['step'] == 'oph' and r['cine'], r)
        check('the stack is saved', r['cl'] == 7 and r['cr'] == 1 and r['cp'] == 0, r)

        # ---------------------------------------------------------------- Miss Ophelia
        tick(40, 50)
        shot('04_ophelia_porch')
        talk_through(until='() => __ph.M1.S.k >= 1 && __ph.M1.S.cut', limit=300)
        tick(30, 50)
        shot('05_ophelia_plate')
        ok = talk_through(until="() => __ph.M1.S.step === 'pull' && !__ph.STORY.cineOn", limit=600)
        tick(60, 50)  # (the fade back)
        r = ev('() => ({ met: __ph.M1.S.met, plate: __ph.M1.S.plate, op: __ph.save.story.op })')
        check('Miss Ophelia hands over the plate and the work goes on', ok and r['met'] and r['plate'] and r['op'] == 1, r)

        # ---------------------------------------------------------------- a cave-in: rushing too much
        ev('() => { const st = __ph.M1.zoneStand(__ph.M1.S.zone); __ph.player.x = st.x; __ph.player.y = st.y; }')
        tick(2)
        key('KeyE')
        z0 = ev('() => __ph.M1.S.zone')
        for _ in range(12):
            if not ev('() => __ph.M1.S.pry'):
                break
            ev('() => { __ph.M1.S.beat = 0.05; }')
            key('Space', 1)
        r = ev('([z]) => ({ caved: __ph.M1.S.zones[z].caved, left: __ph.M1.S.zones[z].left, down: __ph.player.down, hp: __ph.player.hp, carry: __ph.M1.S.carry, hand: __ph.M1.S.hand })', [z0])
        check('rushing over and over brings the wall down', r['caved'] == 1 and r['left'] == 0, r)
        check('and knocks you back', r['down'] > 0 and r['hp'] < 100, r)
        tick(20, 50)
        shot('06_cave_in')
        tick(40, 50)
        # load what was saved from it, then pull a full last stack
        if ev('() => __ph.M1.S.carry'):
            ev('() => { const t = __ph.M1.tail(); __ph.player.x = t.x; __ph.player.y = t.y; }')
            tick(2)
            key('KeyE')
        for guard in range(4):
            if ev("() => __ph.M1.S.step") != 'pull':
                break
            ev('() => { const st = __ph.M1.zoneStand(__ph.M1.S.zone); __ph.player.x = st.x; __ph.player.y = st.y; __ph.player.down = 0; }')
            tick(2)
            key('KeyE')
            for _ in range(40):
                if ev('() => __ph.M1.S.carry'):
                    break
                ev('() => { __ph.M1.S.beat = 0.72; }')
                key('Space', 1)
            ev('() => { const t = __ph.M1.tail(); __ph.player.x = t.x; __ph.player.y = t.y; }')
            tick(2)
            key('KeyE')
        r = ev('() => ({ step: __ph.M1.S.step, st: __ph.M1.S.stacks.length, cl: __ph.M1.S.cl, cr: __ph.M1.S.cr })')
        check('three stacks on: Junior comes down', r['step'] == 'load' and r['st'] == 3, r)

        # ---------------------------------------------------------------- Junior climbs in; the haul
        tick(200, 50)
        ev('() => { const c = __ph.M1.S.truck; __ph.player.x = c.x + Math.sin(c.a) * 22; __ph.player.y = c.y - Math.cos(c.a) * 22; }')
        tick(2)
        key('KeyE', 4)
        tick(10)
        r = ev('() => ({ step: __ph.M1.S.step, car: __ph.player.car && __ph.player.car.type, cp: __ph.save.story.cp, load: __ph.M1.S.truck.load, nav: __ph.NAV.on, jun: __ph.M1.jun.hide })')
        check('in the truck with Junior: the haul starts, saved', r['step'] == 'haul' and r['car'] == 'flatbed' and r['cp'] == 1 and r['jun'], r)
        check('the load weighs the truck down', r['load'] and r['load'] > 0.3, r['load'])
        check('the way to Cal is on the map', r['nav'])
        shot('07_haul')
        # a corner too hard: a brick off the back
        n0 = ev('() => __ph.M1.onTruck()')
        ev('() => { const S = __ph.M1.S; S.lat = 420; S.lossT = 0; __ph.M1.loss(0.016); }')
        n1 = ev('() => __ph.M1.onTruck()')
        check('a hard corner throws a brick off', n1 == n0 - 1 and ev('() => __ph.M1.S.lost') == 1, [n0, n1])
        # the radio: Project Keel
        ok = talk_through(until="() => __ph.STORY.line && /Comeback Season/.test(__ph.STORY.line.text)", limit=300)
        check('the radio plays the Project Keel ad', ok)

        # ---------------------------------------------------------------- a reload picks the mission up at its checkpoint
        start_story(False)
        r = ev('() => ({ step: __ph.M1.S && __ph.M1.S.step, car: __ph.player.car && __ph.player.car.type, st: __ph.M1.S.stacks.length, on: __ph.M1.onTruck() })')
        check('after a reload the haul picks up in the truck', r['step'] == 'haul' and r['car'] == 'flatbed' and r['st'] == 3 and r['on'] > 0, r)

        # ---------------------------------------------------------------- Pembrook: comply
        def to_town():
            ev('''() => { const P = __ph.M1.P, c = __ph.M1.S.truck, a = Math.atan2(P.town.y - P.townIn.y, P.town.x - P.townIn.x);
              c.x = P.townIn.x + Math.cos(a) * 60; c.y = P.townIn.y + Math.sin(a) * 60; c.a = P.townIn.a; c.vx = c.vy = 0; c.w = 0; __ph.player.x = c.x; __ph.player.y = c.y; }''')
            tick(6)
        to_town()
        r = ev('() => ({ step: __ph.M1.S.step, hold: __ph.STORY.holdPolice, card: __ph.STORY.card && __ph.STORY.card.title })')
        check('into Pembrook', r['step'] == 'pullover' and r['hold'] and r['card'] == 'PEMBROOK VILLAGE', r)
        tick(60, 50)
        r = ev('() => ({ pru: !!__ph.M1.S.pruett, siren: __ph.M1.S.pruett && __ph.M1.S.pruett.siren, obj: __ph.STORY.obj && __ph.STORY.obj.text })')
        check('Chief Pruett lights you up: pull over', r['pru'] and r['siren'] and r['obj'] == 'Pull over', r)
        shot('08_pruett_lights')
        tick(30, 50)
        r = ev('() => __ph.M1.S.step')
        check('stopped: he walks up', r == 'stop', r)
        talk_through(until="() => __ph.M1.S.step === 'choice'", limit=400)
        shot('09_choice')
        check('the choice comes up', step() == 'choice')
        key('Digit1')
        tick(20, 50)
        shot('10_ticket')
        talk_through(until="() => __ph.M1.S.step === 'drive2'", limit=600)
        r = ev('() => ({ step: __ph.M1.S.step, fine: __ph.M1.S.fine, cp: __ph.save.story.cp, lines: __ph.M1.S.ticket.length, heat: __ph.game.heat })')
        check('comply: a seven-line ticket for $190, on to Cal', r['step'] == 'drive2' and r['fine'] == 190 and r['lines'] == 7 and r['cp'] == 2 and r['heat'] < 1, r)

        # ---------------------------------------------------------------- Pembrook again: run
        ev('() => { __ph.save.story.cp = 1; __ph.M1.begin(1); }')
        tick(4)
        to_town()
        tick(60, 50)
        tick(30, 50)
        talk_through(until="() => __ph.M1.S.step === 'choice'", limit=400)
        key('Digit2')
        tick(4)
        r = ev('() => ({ step: __ph.M1.S.step, heat: __ph.game.heat, lvl: __ph.heatLevel(), ai: __ph.M1.S.pruett && __ph.M1.S.pruett.ai && __ph.M1.S.pruett.ai.constructor.name, ran: __ph.M1.S.ran })')
        check('run: one star, and Pruett gives chase', r['step'] == 'run' and r['lvl'] == 1 and r['ai'] == 'PoliceAI' and r['ran'] == 1, r)
        tick(40, 50)
        police = ev('() => __ph.game.cars.filter(c => c.ai instanceof __ph.PoliceAI).length')
        check('only Pruett chases you (no one else is sent)', police == 1, police)
        r = ev('() => ({ obj: __ph.STORY.obj && __ph.STORY.obj.text, sub: __ph.STORY.obj && __ph.STORY.obj.sub })')
        check('the objective is to lose the police', r['obj'] == 'Lose the police' and 'line' not in (r['sub'] or ''), r)
        # crossing where the old village line was ends nothing: he is still on you
        ev('''() => { const P = __ph.M1.P, c = __ph.M1.S.truck, p = __ph.M1.S.pruett; c.x = P.townOut.x + Math.cos(P.townOut.a) * 120; c.y = P.townOut.y + Math.sin(P.townOut.a) * 120; c.vx = c.vy = 0; __ph.player.x = c.x; __ph.player.y = c.y;
          p.x = c.x - Math.cos(P.townOut.a) * 150; p.y = c.y - Math.sin(P.townOut.a) * 150; p.a = P.townOut.a; p.vx = p.vy = 0; }''')
        tick(6)
        r = ev('() => ({ step: __ph.M1.S.step, lvl: __ph.heatLevel(), state: __ph.POL.state })')
        check('past where the village line was he keeps after you', r['step'] == 'run' and r['lvl'] == 1, r)
        # lose him: far out of his sight along the way to Cal's, then out of his circle for the escape time
        hop = '''() => { const P = __ph.M1.P, c = __ph.M1.S.truck, R = P.route, p = __ph.M1.S.pruett; let best = null, bd = 0;
          for (let i = 0; i < R.pts.length; i++) { const d = Math.hypot(R.pts[i][0] - c.x, R.pts[i][1] - c.y), dp = Math.hypot(R.pts[i][0] - p.x, R.pts[i][1] - p.y); if (d > 1000 && d < 2600 && dp > 1200 && (!best || d < bd)) { best = R.pts[i]; bd = d; } }
          if (best) { c.x = best[0]; c.y = best[1]; } c.vx = c.vy = 0; __ph.player.x = c.x; __ph.player.y = c.y; return !!best; }'''
        ev(hop)
        tick(60, 50)
        r = ev('() => __ph.POL.state')
        check('out of his sight he loses you and searches', r == 'search', r)
        hops = [ev(hop)]  # (and out of the circle he searches)
        for _ in range(30):
            tick(20, 50)
            if ev('() => __ph.M1.S.step') != 'run': break
            # (should he drive back into sight of the truck, get away again: this is about the escape ending the run)
            if ev('() => __ph.POL.state') == 'pursuit': tick(60, 50); hops.append(ev(hop))
        print('   hops', hops, ev('() => ({ state: __ph.POL.state, esc: __ph.POL.escapeT })'))
        r = ev('() => ({ step: __ph.M1.S.step, heat: __ph.game.heat, cp: __ph.save.story.cp, ran: __ph.save.story.ran, ai: __ph.M1.S.pruett && __ph.M1.S.pruett.ai && __ph.M1.S.pruett.ai.constructor.name })')
        check('lost him: the chase ends and on to Cal', r['step'] == 'drive2' and r['heat'] == 0 and r['cp'] == 2 and r['ran'] == 1 and r['ai'] != 'PoliceAI', r)
        shot('11_lost_pruett')

        # ---------------------------------------------------------------- Cal's yard
        ev('''() => { const P = __ph.M1.P, c = __ph.M1.S.truck; c.x = P.cal.x - Math.cos(P.cal.a) * 20; c.y = P.cal.y - Math.sin(P.cal.a) * 20; c.a = P.cal.a; c.vx = c.vy = 0; __ph.player.x = c.x; __ph.player.y = c.y; }''')
        tick(6)
        check("stopping in Cal's yard", step() == 'cal', step())
        cash0 = ev('() => __ph.save.cash')
        talk_through(until='() => __ph.M1.S.k >= 1', limit=200)
        tick(40, 50)
        shot('12_cal_cash')
        talk_through(until='() => __ph.M1.S.k >= 3', limit=300)
        tick(30, 50)
        shot('13_the_list')
        talk_through(until="() => __ph.M1.S.step === 'home'", limit=400)
        r = ev('() => ({ step: __ph.M1.S.step, cash: __ph.save.cash, paid: __ph.M1.S.paid, pay: __ph.M1.S.pay, cp: __ph.save.story.cp, empty: __ph.M1.S.empty })')
        check('Cal pays (less nothing: you ran) and the pallets are empty', r['step'] == 'home' and r['paid'] > 0 and r['cash'] == cash0 + r['paid'] and r['cp'] == 3 and r['empty'], r)
        pay = r['pay']
        check('the pay is the bricks at $18 clean and $6 cracked', pay['gross'] == pay['cl'] * 18 + pay['cr'] * 6, pay)

        # ---------------------------------------------------------------- the glow, the fire, the hook
        ev('''() => { const P = __ph.M1.P, c = __ph.M1.S.truck; const a = Math.atan2(P.fire.y - P.home.y, P.fire.x - P.home.x);
          const n = __ph.nearestEdge(P.fire.x - Math.cos(a) * 2200, P.fire.y - Math.sin(a) * 2200, 800, e => e.kind !== 'carriage' && e.kind !== 'ramp');
          const t = __ph.edgeSample(n.e, n.s, [0,0,0,0,0]); c.x = t[0]; c.y = t[1]; c.a = Math.atan2(t[3], t[2]); c.vx = c.vy = 0; __ph.player.x = c.x; __ph.player.y = c.y; }''')
        tick(6)
        check('close to home: the glow over the north side', step() == 'glow' and ev('() => __ph.M1.S.fire') == 1, step())
        tick(30, 50)
        shot('14_glow')
        talk_through(until="() => __ph.M1.S.step === 'fire'", limit=300)
        check('drive to Kennerly', step() == 'fire')
        ev('''() => { const P = __ph.M1.P, c = __ph.M1.S.truck; c.x = P.kerb.x; c.y = P.kerb.y; c.a = P.kerb.a; c.vx = c.vy = 0; __ph.player.x = c.x; __ph.player.y = c.y; }''')
        tick(6)
        check('on her street: the hook', step() == 'hook', step())

        def wait_for(cond, seconds):
            for _ in range(int(seconds * 10)):
                if ev(cond):
                    return True
                tick(2, 50)
            return False
        wait_for('() => __ph.M1.S.t > 2.5', 6)
        shot('15_hook_street')
        wait_for('() => __ph.M1.S.k >= 1 && __ph.M1.S.t > 6.5', 8)
        shot('16_hook_ophelia')
        wait_for('() => __ph.M1.S.k >= 2 && __ph.M1.S.t > 10.5', 8)
        shot('16b_hook_truck')
        check('hard cut to black: RED BRICK', wait_for("() => __ph.M1.S.step === 'red'", 10), step())
        wait_for('() => __ph.M1.S.t > 3', 6)
        shot('17_red_brick')
        check('the summary', wait_for("() => __ph.M1.S.step === 'done'", 10), step())
        tick(30, 50)
        shot('18_summary')
        key('Space', 4)
        tick(10)
        r = ev('''() => ({ m: !!__ph.STORY.m, done: __ph.save.story.done1, garage: __ph.save.garage.map(g => g.t), car: __ph.game.startCar && __ph.game.startCar.type,
          home: Math.hypot(__ph.player.x - __ph.world.places.spawn.x, __ph.player.y - __ph.world.places.spawn.y), clock: __ph.game.clock })''')
        check('mission complete: free roam at home, the truck in your garage', not r['m'] and r['done'] == 1 and r['garage'][0] == 'flatbed' and r['car'] == 'flatbed' and r['home'] < 40, r)
        check('morning', 8 < r['clock'] < 11, r)
        shot('19_free_roam')
        # Go home in free roam goes to Renny's place
        ev('() => { __ph.player.x += 600; }')
        tick(2)
        ev('() => __ph.goHome()')
        tick(80, 50)
        d = ev('() => Math.hypot(__ph.player.x - __ph.world.places.spawn.x, __ph.player.y - __ph.world.places.spawn.y)')
        check("Go home takes you to Renny's place", d < 40 and not ev('() => __ph.INT.on'), d)

        # ---------------------------------------------------------------- a failure goes back to the last checkpoint
        ev('() => { __ph.save.story = { m: 1, cp: 1, st: 3, cl: 20, cr: 4, op: 1 }; __ph.persist(); __ph.STORY.m = __ph.M1; __ph.M1.begin(1); }')
        tick(4)
        ev('() => { __ph.M1.S.lost = 3; __ph.M1.shareOut(); __ph.knockOut(); }')
        tick(160, 50)
        r = ev('() => ({ step: __ph.M1.S.step, lost: __ph.M1.S.lost, car: __ph.player.car && __ph.player.car.type, fade: !!__ph.game.fade, cash: __ph.save.cash })')
        check('knocked out: back to the checkpoint, the bricks back', r['step'] == 'haul' and r['lost'] == 0 and r['car'] == 'flatbed' and not r['fade'], r)
        ev('() => { __ph.explode(__ph.M1.S.truck); }')
        tick(200, 50)
        r = ev('() => ({ step: __ph.M1.S.step, dead: __ph.M1.S.truck.dead })')
        check('the truck wrecked: back to the checkpoint with a new one', r['step'] == 'haul' and not r['dead'], r)

        # ---------------------------------------------------------------- Main menu: back to the title
        key('Escape')
        page.click('#menub')
        armed = ev("() => document.getElementById('menub').textContent")
        check('in a mission Main menu asks again', 'checkpoint' in armed, armed)
        with page.expect_navigation(timeout=120000):
            page.click('#menub')
        page.wait_for_function('window.__phReady === true', timeout=180000)
        r = ev("() => ({ state: __ph.game.state, title: document.getElementById('title').classList.contains('on') })")
        check('Main menu: the title screen again', r['state'] == 'title' and r['title'], r)

        # ---------------------------------------------------------------- Sandbox: the city untouched
        goto(page)
        page.click('#play')
        tick(10)
        r = ev('''() => ({ mode: __ph.game.mode, inside: __ph.INT.on, story: __ph.STORY.on, P: !!__ph.M1.P, cast: __ph.STORY.cast.length,
          cars: __ph.game.cars.filter(c => c.type === 'flatbed').length, cash: __ph.save.cash })''')
        check('Sandbox: the apartment, no story anywhere', r['mode'] == 'sandbox' and r['inside'] and not r['story'] and not r['P'] and r['cast'] == 0 and r['cars'] == 0, r)
        b.close()
    print('JS ERRORS:', JS_ERRORS[:5])
    print('FAILS:', len(fails), fails)
    sys.exit(1 if fails or JS_ERRORS else 0)


if __name__ == '__main__':
    main()
