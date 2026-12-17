"""Fingerprint every car's mesh (vertex and index counts and two sums over its raw numbers) into a JSON file, to
compare before and after a change to the car kit: run it before, change the kit, run it again, and diff the two.

    python tests/car_fp.py before.json
"""
import json, sys
from playwright.sync_api import sync_playwright
from common import launch, goto
with sync_playwright() as p:
    b = launch(p); page = b.new_page()
    goto(page)
    r = page.evaluate("() => Object.fromEntries(Object.keys(__ph.CAR_DEF).map(t => [t, __ph.carFingerprint(t)]))")
    json.dump(r, open(sys.argv[1], 'w'), indent=0)
    print(len(r), 'cars fingerprinted')
    b.close()
