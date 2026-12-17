"""Check every car's model for parts that would show where they should not: builds each car's mesh and reports
the kit's own warnings (an exhaust whose tube does not end inside the tail), the smallest gap over each axle between
the tyre's top and the body's edge above it (below 0 the tyre shows through the fender), and whether any vertex
lies below the ground.

    python tests/exo_check.py
"""
from playwright.sync_api import sync_playwright

from common import launch, goto

with sync_playwright() as p:
    b = launch(p)
    page = b.new_page()
    warns = []
    page.on('console', lambda m: warns.append(m.text) if m.type == 'warning' and m.text.startswith('car ') else None)
    goto(page)
    res = page.evaluate("""() => {
      const out = [];
      for (const t of Object.keys(__ph.CAR_DEF)) {
        const D = __ph.CAR_DEF[t], mb = __ph.buildCarMesh(t, true), f = mb.f, n = mb.n;
        let ymin = 1e9, zmax = 0;
        for (let i = 0; i < n; i++) { const y = f[i * 11 + 1], z = Math.abs(f[i * 11 + 2]); ymin = Math.min(ymin, y); zmax = Math.max(zmax, z); }
        out.push([t, n, Math.round(ymin * 100) / 100, Math.round(zmax * 100) / 100, __ph.CAR_TYPES[t].wid / 2, mb.archGap]);
      }
      return out; }""")
    bad = 0
    for t, n, ymin, zmax, hw, gap in res:
        flag = []
        if ymin < -0.05: flag.append('below the ground %.2f' % ymin)
        if min(gap) < 0.05: flag.append('TYRE THROUGH THE FENDER (gap %s)' % gap); bad += 1
        print('%-10s %5d verts  lowest %.2f  widest %.2f (half width %.2f)  arch gaps %s %s' % (t, n, ymin, zmax, hw, gap, ' '.join(flag)))
    print('CARS WITH A TYRE THROUGH THE BODY:', bad)
    print('WARNINGS:', len(warns))
    for w in warns:
        print('  ' + w)
    b.close()
