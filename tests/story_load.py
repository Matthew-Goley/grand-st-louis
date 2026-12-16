"""Story's flatbed under its load (src/09f_mission1.js): drives it loaded on Lambert's middle runway up to a few set
speeds, then turns at full lock, and prints the sideways pull it reaches (its speed times its turn, what M1.loss
watches) and how many bricks flew off. M1.LOSS_G was set from these numbers: run it again after changing the
truck, its load factor (c.load in 04_physics.js) or the threshold. Not a test: it prints, it does not check."""
import json
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
with sync_playwright() as p:
    b = launch(p); page = b.new_page(viewport={'width': 800, 'height': 500})
    goto(page, quick='story')
    page.evaluate("() => { localStorage.setItem('port-halcyon-save-v1-story', JSON.stringify({ cash: 60, mapV: 18, garage: [{t:'flatbed', c:'#6f8291', h:1}], homeCar: 0, guns: 3, fists: 1, tips: 99, story: { m: 1, cp: 1, st: 3, cl: 22, cr: 2, op: 1 } })); }")
    page.click('#play'); page.evaluate('__ph.tick(10)')
    out = page.evaluate('''() => {
      const M1 = __ph.M1, S = M1.S, c = S.truck, L = __ph.LAM_RUNWAY || null;
      // onto Lambert's middle runway, open paving
      const T = __ph.TELEPORTS.find(t => t[0] === 'Lambert runways')[1]();
      const res = [];
      for (const tgt of [90, 130, 170, 210, 260]) {
        c.x = T.x; c.y = T.y; c.a = T.a; c.vx = c.vy = 0; c.w = 0; __ph.player.x = c.x; __ph.player.y = c.y; S.lost = 0; M1.shareOut();
        let mx = 0, sp = 0, k = 0;
        for (; k < 1500 && c.u < tgt; k++) { __ph.keys.KeyW = true; __ph.tick(1, 16.7); }
        const v0 = c.u, k0 = k; S.lossT = 0;
        for (let j = 0; j < 180; j++) { __ph.keys.KeyW = c.u < tgt; __ph.keys.KeyD = true; __ph.tick(1, 16.7); const lat = Math.abs(c.u * c.w); if (j > 20 && lat > mx) { mx = lat; sp = c.u; } }
        __ph.keys.KeyW = false; __ph.keys.KeyD = false;
        res.push({ tgt, v0: Math.round(v0), mph: Math.round(v0 * 0.2237), secs: +(k0 / 60).toFixed(1), maxLat: Math.round(mx), atU: Math.round(sp), lost: S.lost });
      }
      return res;
    }''')
    print(json.dumps(out, indent=1))
    b.close()
