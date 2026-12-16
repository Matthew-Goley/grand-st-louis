"""Shared setup for the browser tests: where the game is, where screenshots go, how to start the browser."""
import os
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'index.html').as_uri()
OUT_DIR = ROOT / 'tests' / 'out'
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT = str(OUT_DIR) + os.sep


def launch(p, args=()):
    """Start a headless browser. Uses Playwright's Chromium unless CHROME_PATH points at an installed Chrome."""
    options = {'headless': True, 'args': list(args)}
    chrome = os.environ.get('CHROME_PATH')
    if chrome:
        options['executable_path'] = chrome
    return p.chromium.launch(**options)


def goto(page, quick=True):
    """Open the game and wait until it has finished loading (the loading screen sets window.__phReady once the
    city is built), so a test never starts on a half-built world."""
    # (Play goes straight into Sandbox, the game as it was before the mode picker, or into Story with
    # quick='story'; tests/modes.py opens the picker itself. Set by an init script, so it holds through a
    # page.reload() too; on one page the last goto's choice wins)
    flag = 'window.__phQuickPlay = %s;' % ("'story'" if quick == 'story' else 'true')
    if quick:
        page.add_init_script(flag)
    page.goto(URL)
    page.wait_for_function('window.__phReady === true', timeout=180000)
    if quick:
        page.evaluate(flag)
