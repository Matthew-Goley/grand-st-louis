# Grand St Louis

A 3D open-world driving game set in a miniature St. Louis, from a house in St. Charles across the Missouri to the downtown towers and the Arch. It has curving streets, real interstates (I-70, I-64, I-270, I-44) with on and off ramps and overpasses, river bridges, the airport, Forest Park, traffic and pedestrians, police that take time to respond and snowball as a chase grows (with officers on foot), police chases with a five-star wanted level, jobs, stunt jumps, a tune shop and cartoon lock-on weapons. It is drawn in 3D with WebGL 2, with a chase camera behind your car and an overhead view a key press away. The whole game is one HTML file with no libraries, including its own small 3D engine.

## Play

Open `index.html` in an up-to-date Chrome, Edge, Firefox or Safari (it needs WebGL 2). Progress saves in the browser. The graphics quality lowers itself automatically if frames run slow.

Play offers three modes: Story, Online (the city with friends, in a lobby you make or join with a five-letter code) and Sandbox. Online needs a free Firebase project of your own: follow [ONLINE_SETUP.md](ONLINE_SETUP.md), which takes about fifteen minutes.

Keyboard: W A S D drive or walk, Space handbrake, Shift boost, E get in or out, J shoot the red dot, K and L switch target, Q switch weapon, M map, R radio, H horn, V camera view, P pause. Drag the mouse to look around. The game is played with keyboard and mouse only. I opens your garage, B the gun store; Settings on the title screen or pause menu sets sound, volume, camera and graphics. Number key 1 is your fists. Cheats, typed during play: g u n for the Golden Gun, t a n k for a tank. Fly the Cessna through the rings in the sky for cash.

## Edit

The code lives in `src/`, split by system. Do not edit `index.html` by hand. Change the files in `src/`, then rebuild:

    python build.py           # rebuild index.html
    python build.py --check   # rebuild, then check for syntax errors and stray dashes

The syntax check uses Node.js if it is installed and skips that step if not. `build.sh` does the same rebuild on macOS and Linux.

## Test

The tests play the game in a headless browser using Playwright. Set it up once:

    pip install playwright
    python -m playwright install chromium

Then run either suite. Each takes a few minutes:

    python tests/deep.py      # menus, traffic, jobs, shop, stunt jumps, arrests, flying
    python tests/combat.py    # wanted stars, weapons, lock-on, crates, roadblocks, zoom
    python tests/online.py    # online play: two players in a lobby, against a stand-in for Firebase

Each check prints PASS or FAIL, and the run ends with `FAILS: 0` when everything passes. Screenshots are saved in `tests/out/`. To use an installed Chrome instead of Playwright's browser, set the `CHROME_PATH` environment variable to its location.

## Work on it with Claude Code

1. Install Claude Code by following https://code.claude.com/docs/en/overview, or use the Code tab in the Claude desktop app.
2. Keep this folder somewhere permanent. Open a terminal in it and save a starting point with git:

       git init
       git add -A
       git commit -m "Grand St Louis starting point"

3. Run `claude` in this folder and describe what you want to add. Claude Code reads `CLAUDE.md`, which explains how the project fits together.
