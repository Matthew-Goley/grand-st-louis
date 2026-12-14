# Brief: designing the ordinary buildings of St. Louis for Grand St Louis

You are one of seven modellers. Each of you owns ONE file of building designs for two areas of the St. Louis region
in the game at `C:\Users\Matthew\Documents\_Dev_ALL\_gsl` (plain JavaScript, its own WebGL 2 engine, no libraries).
Every ordinary (non-landmark) building across the river from St. Charles is now a copy of a hand-made design for the
area it stands in; your designs will be copied thousands of times across your areas, so they decide what most of
the map looks like. The owner's words: every part of St. Louis has slightly different building styles; make at least
12 different, completely custom buildings for each area, higher quality and more detailed than before, similar to
the landmark buildings; each area must feel distinct.

Read first, in this order:
1. `CLAUDE.md` (How the code is organized; the rules: no em or en dashes anywhere, plain comments for a high-school
   Python coder).
2. `tools/area_styles.md`: the research on your areas (what they look like, materials and colours, at least 12
   building types each with sizes, the lot pattern). Model from it and from your own knowledge of the real places.
3. `src/08e_stl_kit.js`: the modelling kit (every function; it is short). `tools/stl_brief.md` explains how the
   landmark modellers used it; the same rules about faces, flicker and checking apply.
4. `src/08k_bld_kit.js`: how a design is declared (`bldDesign`), the areas' lot rules (`BLD_AREA`) and how copies
   are drawn. Read the comment at its top carefully.
5. Look at a few landmark models for the level of care expected: `src/08g_stl_towers2.js` (the Wainwright Building)
   and `src/08j_stl_south.js` (the Brew House, Bevo Mill).

## What to make, per area

- At least 12 `role: 'main'` designs, each a distinct building type from the research (not variations of one
  box): different plans, storeys, roofs, porches, materials. Give the commonest types a higher `weight`.
- City areas (downtown, south city, hill, north city, midtown, metro east, strips): 2 or more `role: 'corner'`
  designs (corner stores, taverns, corner commercial buildings with an angled corner door).
- 1 or 2 `role: 'big'` designs where the area has them (a brick church, a school, a firehouse...).
- If the area's rules have `garage` set, 2 or 3 `role: 'garage'` designs (alley garages for the city, detached
  garages and sheds for the suburbs). A garage is drawn facing its alley or driveway (+z).

## Sizes, scale and the lot rules (these matter most for how the map reads)

- Scale: 2.6 units to a foot for houses and low buildings: a storey is about 26 units, a door about 20 tall and 9
  wide, a person 18 tall, a car 45 long. Towers of 8 storeys and more use 20-unit floors like the landmarks.
- A design's `w` (frontage) must fit its area's lot: at most the area's largest `lot` minus its smallest `gap`, and
  usefully a spread of widths across your designs so narrow and wide lots both find a design. `d` (depth) must not
  exceed the area's `deep` (the blocks on this map are shallower than the real ones: south and north city rows at
  most about 110 deep, the Hill 100, midtown 120). Heights as real.
- You may tune your two areas' entries in `BLD_AREA` (lot, gap, set, deep, yard, palette and so on) to match the
  research, BUT `BLD_AREA` lives in `src/08k_bld_kit.js`, which you must not edit: instead put an override at the
  top of your own file, e.g. `Object.assign(BLD_AREA.southcity, { gap: [4, 10] });` or replace the palette. Keep
  `deep` within the limits above. Spacing is what makes each area distinct (downtown wall to wall, south city a
  gangway apart on narrow lots, Wildwood far apart in the woods): get it right and check it with --street.
- Everything a design draws stays inside its footprint (a stoop, porch steps or a cornice may stand out up to 12
  in front, +z). Its front (+z) faces the street.

## Colours

Paint the parts that vary between copies with the tags `'wall'`, `'trim'` and `'roof'` (and shades like
`'wall:0.85'`, `'trim:1.1'`); every copy gets its own wall, trim and roof colour from the area's palette (or the
design's own `palette`, for a design whose colours are specific, such as white-painted frame houses). Use fixed
colours for what should not vary: glass ('#1e2a36' or mat 3 for glass), doors, stone foundations, chimneys, porch
floors. A wall with windows: `K.ring(outline, y0, y1, 'wall', FACADE.punched)` and the like; give each storey or
band its own wall where the pattern changes, and a plain (`FACADE.plain`) wall for parapets and gables.

## Quality and detail

Model each design as carefully as a landmark, so it reads as that real building type from the street at car height
and from the air: stoops and steps, porches with columns and railings, bay windows, cornices and parapets with real
profiles, window hoods and sills on the front, dormers, chimneys, gutters, roof shapes (gable, hip, mansard, flat
behind a parapet), shopfronts with glass and awnings, fire escapes, rooftop units, back porches and stairs on city
flats, garage doors. Avoid two surfaces in the same plane (they flicker): offset by at least 0.5; and never put a
flat cap exactly at the height of another top (that was the mistake in the test design this replaced).

## Budgets (copies are drawn by the thousand)

- Detailed model: houses, flats and small buildings at most about 3,000 vertices; big buildings and towers at
  most about 8,000. The photo sheet prints the count. Use facade window patterns for rows of windows and geometry
  for the frames, sills and doors of the front.
- Write a `low` model for every design (at most about 150 vertices): the same massing and roof shape and colours
  in a few boxes, so it looks right from a block away. Without one a plain box is used, which is not good enough
  for pitched or stepped roofs.

## Your file

- Edit ONLY your own file in `src/`. It holds `bldDesign(...)` calls, optional `Object.assign(BLD_AREA.<your
  area>, {...})` overrides, and at most ONE top-level helper object named in your task. No other top-level names.
- Name your designs with your area's prefix (`dt_`, `cl_`, `sc_`, `hl_`, `nc_`, `mt_`, `ir_`, `nco_`, `sco_`,
  `wc_`, `ww_`, `me_`, `in_`, `st_`), e.g. `sc_two_family_flat`.

## Checking (do it after every meaningful change)

    python build.py --check                       # must end "Syntax check passed."
    python tests/bld_photo.py <area>              # every design alone, and the area's line-up
    python tests/bld_photo.py <design ids...>     # only these
    python tests/bld_photo.py --street <area>     # real streets of the area as laid out on the map

Sheets go to `tests/out/bld/`. Look at every one with your image reading tool. Judge as a harsh critic: does each
design read as its real type? Are proportions, roof pitch, storey height and door size right next to a person? Do
the colours look right in the warm sunset light? Any missing faces, flicker or parts poking through? Does the
--street view feel like that real neighbourhood (spacing, setbacks, how the row reads, greenery)? Expect several
rounds per design. Other modellers work at the same time: if a build fails in a file that is not yours, wait a
minute and retry, never touch it. Do not run the long test suites.

## Report

When done: per area, the designs (id, type, size, vertex count) in a compact list, the lot rule overrides you made
and why, what you could not get right. Under 500 words.
