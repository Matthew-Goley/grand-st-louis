# Brief: modelling real St. Louis buildings for Grand St Louis

You are one of five modellers, each owning ONE file of real St. Louis landmark buildings in the game at
`C:\Users\Matthew\Documents\_Dev_ALL\_gsl`. The game is plain JavaScript with its own WebGL 2 engine (no libraries).
Read `CLAUDE.md` there first (How the code is organized, and the rules), then this brief, then
`src/08e_stl_kit.js` (the modelling kit: read every function, it is short) and the research notes
`tools/stl_landmarks.md` (heights, massing, setbacks, crowns, cladding colours, window patterns; treat "unsure" items
with your own knowledge of the real building).

The owner's bar: **extremely high quality, recognisable at a glance as the real building, nothing that looks
generated or "vibecoded"**. Be a harsh critic of your own work and keep refining until each building would satisfy
someone from St. Louis. This is a stylised low-poly game (flat-shaded boxes and prisms, painted window patterns,
golden sunset light), so quality means: true silhouette and massing, correct proportions, the distinctive features
present and correct (crowns, setbacks, colonnades, domes, bracing, towers), believable materials and colours,
crisp clean geometry, no gaps, no floating parts, nothing poking through anything else.

## Your file and what you may touch

- Edit ONLY your own file in `src/` (named in your task). Never edit any other file: not the kit, not the shader,
  not `02b_city.js`, not other modellers' files, not tests. If you truly need a kit change, write a helper inside
  your own file instead, and mention it in your report.
- In your file: the `STL_DEF.<type>` entries (already there) and one model function per building:
  `STL.<type> = K => { ... };`
- You may change your own `STL_DEF` entries' `w`, `d`, `H`, `wall`, `roof`, `set`, and nudge `at` by a little (at
  most 0.002 of the map). Do not remove `tower`, `zone`, `exact`, `minFit`, `reach`.
- **No other top-level names.** Everything in `src/` shares one scope; a top-level `const`/`function` name that
  another file also uses breaks the whole game. Put helpers inside your model functions, or as properties of a
  single object named after your file (e.g. `const STL_T1 = {}` for 08f, `STL_T2` 08g, `STL_CV` 08h, `STL_MT` 08i,
  `STL_SO` 08j) and only that one name at top level.
- No em dashes or en dashes anywhere (the build fails on them). Comments in plain English, explaining for a
  high-school Python coder what each part of the building is (match the comment style of `08b_models.js`).

## How a model works

`STL.type = K => { ... }` draws the building at the origin: x across its front, y up, z toward the street it
faces (its front is +z). Its footprint is `K.hw` by `K.hd` either side of the middle and its main roof height is
`K.H`. **Draw everything relative to K.hw, K.hd and K.H, never with fixed absolute sizes for the main masses**:
the placement may shrink a footprint to fit a city block (`K.b.fit` < 1), and for non-towers it also scales `K.H`.
(Small details like a column radius can be absolute but should scale with the building where it matters.) Stay
inside the footprint except for small projections (cornices, steps, canopies up to about 15 units); the
footprint is also what you collide with, and other buildings stand right next to it.

Scale: about 1.5 units per real foot (a 593 ft tower is about 890 units). Floors on the facade patterns are 20
units (30 for `FACADE.classic`). Cars are about 45 units long and people about 18 tall, so street-level details
(doors, ground-floor arcades, lobby glass, steps) should be sized for people, not scaled down with the floors.

Colours: `K.col` and `K.roof` come from your STL_DEF; pass others as '#rrggbb' or [r,g,b]. Materials (mat):
0 plain lit, 3 glass (dark, reflective), 2 glows at night, 16 glows always a little.

Facades: `K.ring`/`K.prism`/`K.wall` take a facade id (`FACADE.curtain`, `piers`, `ribbon`, `punched`,
`classic`, `grid`, `office`, `plain`). Windows stop 1 unit below a wall's top, so a parapet or crown band should be
its own wall with `FACADE.plain`. Use the pattern that matches the real building; for distinctive real facades
(e.g. the strong vertical piers of a granite tower) add geometry on top (`K.ribs`, `K.band`, `K.box`) rather than
relying on the paint alone. For `FACADE.curtain` the wall colour IS the glass colour (dark blue-green, bronze,
grey...).

Faces are culled from behind (only the front of each triangle is drawn), so use the kit's functions, which wind
faces correctly, and check every view for missing faces. Avoid two surfaces in the same plane (they flicker):
offset by at least 0.5. Use `K.cap` to close every top. Keep a building's vertex count sensible (under about
40,000 vertices each; a vertex is 4 per quad); prefer a few well-chosen details over thousands of tiny boxes.

The model function must set the highest point: the kit tracks it in `K.top` automatically.

## Checking your work (do this repeatedly)

From the project folder:

    python build.py --check                      # must end "Syntax check passed."
    python tests/lm_photo.py <type> [<type> ...]  # photographs, on the real graphics card

`lm_photo.py` writes a contact sheet per building to `tests/out/lm/<type>.png` (four corner views, one from the
street looking up at the front, one close up of the top). Look at every sheet with your image reading tool after
every meaningful change. Compare against what the real building looks like (the research notes and your own
knowledge). Ask yourself: would a St. Louisan recognise it instantly? Are the proportions right (height to width,
base to shaft, crown size)? Is the colour right in this warm sunset light? Does any face vanish, flicker, float or
cut through? Is the street level convincing next to a person? Fix, re-photograph, repeat. A building is done only
when you would be proud to show it. Expect several rounds per building.

`python tests/lm_photo.py --sky` also photographs the downtown skyline from across the river and two other sides
(`sky_east.png`, `sky_south.png`, `sky_west.png`), useful for checking a tower against its neighbours.

Do not run the long test suites (deep.py, combat.py, hw_*.py); the lead runs those. Other modellers are working
at the same time on other files, so a build may briefly fail because of their file: if `build.py --check` fails
in a file that is not yours, wait a minute and retry, do not touch it.

## Report

When every building in your list is done, reply with: each building, what you modelled (in a line or two), its
final footprint and height, anything you could not get right, and any kit helper you wished for. Keep it under 400
words.
