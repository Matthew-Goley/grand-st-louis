# St. Louis landmarks: reference for low-poly models

Research notes for building game models. Figures marked "Wikipedia" or "CTBUH" were checked against those
sources in Dec 2026; everything else is from general architectural knowledge and should be read as
approximate. "unsure" means it was not confirmed. Colours are eyeballed hex values for a flat-shaded model.

## Downtown coordinate frame

Downtown St. Louis is a street grid that is turned somewhat from true north (Market St climbs northward as it
runs west; it is roughly 10 to 20 degrees off, unsure of the exact angle). Positions below use the **grid frame**:
`x` = metres east (+) or west (-) of Broadway measured along Market, `y` = metres north (+) or south (-) of Market
measured along Broadway. Origin = Broadway & Market (SW corner of the Old Courthouse block).

Approximate grid lines (block pitch about 100 m, street centre to street centre):

| East-west position (x) | Street | | North-south position (y) | Street |
|---|---|---|---|---|
| +200 | Memorial Dr (I-44/I-70 depressed lanes just east) | | +600 | Washington Ave |
| +100 | 4th St | | +500 | St. Charles St |
| 0 | Broadway | | +400 | Locust St |
| -100 | 6th St | | +300 | Olive St |
| -200 | 7th St | | +200 | Pine St |
| -300 | 8th St | | +100 | Chestnut St |
| -400 | 9th St | | 0 | Market St |
| -500 | 10th St | | -100 | Walnut St |
| -600 | 11th St | | -200 | Clark Ave |
| -700 | Tucker Blvd (old 12th) | | -300 | Spruce St |
| -800 / -900 / -1000 | 13th / 14th / 15th | | | |
| -1300 / -1500 | 18th / 20th (Union Station) | | | |

The Gateway Mall is the open strip of parks along Market/Chestnut from the Old Courthouse west to Union Station.

## Summary table

| Name | Height ft | Floors | One-line look |
|---|---|---|---|
| One Metropolitan Square | 593 | 42 | Brown granite and glass tower, chamfered corners, steep pointed pyramid roof |
| One AT&T Center (909 Chestnut) | 588 | 44 | Pinkish granite tower that steps in many times to a stepped pyramid top |
| Eagleton U.S. Courthouse | 557 roof (567 listed) | 29 | Pale stone tiers rising to a small domed cupola |
| One US Bank Plaza | 484 (592 to antenna) | 35 | Dark bronze slab, 230x106 ft, sawtooth chamfered corners, antenna |
| Bank of America Plaza | 384 | 31 | Brown granite and bronze glass office tower on Market (unsure details) |
| Laclede Gas Building | 401 | 31 | Plain International Style rectangular slab |
| Civil Courts Building | 386 | 13 | Limestone tower with Ionic colonnade and stepped pyramid roof, two sphinxes |
| Railway Exchange | 277 | 21 | Full-block cream terra cotta block with deep light courts and cornice |
| Wainwright Building | 135 | 10 | Red brick piers, ornate terracotta frieze, deep flat cornice |
| Millennium Hotel | 289 | 28 | Round concrete tower with revolving restaurant drum (being demolished) |
| Gateway Tower (KMOV) | 261 | 21 | Plain 1960s rectangular office slab on Memorial Dr |
| City Hall | ~100 roof (262 listed) | 4-5 + attic | Red brick and pale stone French chateau, steep roofs, central tower |
| Soldiers Memorial | ~70 (unsure) | 2 | Square limestone temple with open central passage and four corner statues |
| Old Post Office | ~110 (unsure) | 5 | Grey granite Second Empire block, mansard roofs, central dome |
| Old Cathedral | ~110 steeple (unsure) | 1 | Grey limestone Greek temple front with a square steeple |
| Enterprise Center | ~125 (unsure) | arena | Brick and glass oval arena, curved roof |
| The Dome at America's Center | ~200 (unsure) | stadium | Huge low white-roofed stadium with red sandstone-tinted walls |
| Stifel Theatre | ~100 (unsure) | 5-6 | Pale limestone classical-moderne block facing Market |
| Union Station | 230 clock tower | 3-4 | Grey stone Romanesque castle with tall clock tower, huge shed behind |
| Old Courthouse | 192 | 3 | Greek-cross courthouse, porticoes, tall ribbed dome on columned drum |
| Gateway Arch | 630 | - | Stainless steel weighted catenary, 630 ft high and wide |
| Fabulous Fox Theatre | ~80 facade (unsure) | ~6 | Ornate cream terra cotta facade, huge arched window, marquee |
| Continental Life Building | 286 | 22 | Art Deco buff brick tower with setbacks and a stepped crown |
| St. Francis Xavier College Church | ~200 spire (unsure) | - | Grey limestone Gothic church with a tall pointed spire |
| Powell Hall | ~80 (unsure) | ~5 | Cream terra cotta theatre facade with tall arched windows |
| Cathedral Basilica | ~227 dome (unsure) | - | Grey granite Romanesque basilica, green tiled central dome, two towers |
| Chase Park Plaza | 313 | 27-28 | Buff brick Art Deco hotel tower with setbacks over a lower 1922 wing |
| Saint Louis Art Museum | ~90 (unsure) | 2 | Long limestone Beaux-Arts hall, big arched central portal, atop Art Hill |
| McDonnell Planetarium | 72 (Wikipedia) | 1 | White concrete hyperboloid cooling-tower shape |
| Jewel Box | ~50 (unsure) | 1 | Glass and steel greenhouse stepping up in five flat tiers |
| Missouri History Museum | ~60 (unsure) | 2 | Limestone Greek Revival, two wings joined by an open colonnaded loggia |
| Climatron | 70 | - | Aluminium and glass geodesic half-sphere |
| Bevo Mill | ~70 to sail top (unsure) | 2-3 | Stone and half-timber Dutch windmill restaurant |
| Compton Hill Water Tower | 179 | - | Buff brick Romanesque round tower with conical cap |
| Grand Avenue Water Tower | 154 | - | Freestanding white Corinthian column |
| Bissell Street Water Tower | ~195 (unsure) | - | Slender red brick tower with arched lantern and pointed top |
| Anheuser-Busch Brew House | ~100, tower higher (unsure) | ~6 | Red brick Romanesque brewhouse with a corner clock tower |

---

## Downtown skyscrapers

### One Metropolitan Square (211 N Broadway)
- **Height/floors/year/architect:** 593 ft (180.7 m), 42 floors, 1989, HOK (Wikipedia). Tallest in the city.
- **Footprint:** Tower roughly square with chamfered or notched corners (octagon-like); tower about 150 x 150 ft (unsure). Base covers most of its block, about 280 x 300 ft (unsure).
- **Massing:** Seven-storey granite podium that hides about 1,000 parking spaces. Shaft rises straight with recessed corners. Near the top the faces step in a little, then a tall, steep four-sided pyramid roof (about 60 to 80 ft high, unsure) with gabled faces and a pointed finial.
- **Facade:** Baltic Brown granite (dark brown-grey, #5a4a40) in vertical bands alternating with reflective glass (grey-green, #6f8580). Roof reported as copper (dark metal, unsure if patinated; try #4f5d52).
- **Recognise by:** the tallest, pointed pyramid top on the skyline, the "pencil" of downtown.
- **Location:** block bounded by Broadway (E), 6th (W), Pine (S), Olive (N); main front on Broadway. Grid about x -50, y +250.

### One AT&T Center (909 Chestnut St; former One Bell Center)
- **Height/floors/year/architect:** 588 ft (179 m), 44 floors, 1986, HOK. Vacant since 2017.
- **Footprint:** square-ish with corners notched in steps; about 160 x 160 ft (unsure).
- **Massing:** Postmodern. Low base on the Gateway Mall, a straight shaft, then the upper third steps in repeatedly on all four sides (wedding-cake setbacks echoing the 1926 Southwestern Bell building next door), ending in a stepped pyramid crown with a mechanical and antenna cap. Number of setbacks unsure, roughly 5 to 7.
- **Facade:** granite cladding, pinkish to reddish brown (#a8746a, colour unsure) with punched or strip windows in dark glass (#3a4048).
- **Recognise by:** the stepped "ziggurat" top, second tallest in town, next to the 1926 Southwestern Bell tower (399 ft, setback Art Deco).
- **Location:** north side of Chestnut between 9th and 10th, facing the Gateway Mall (south). Grid about x -450, y +150.

### Thomas F. Eagleton U.S. Courthouse (111 S 10th St)
- **Height/floors/year/architect:** 557 ft roof (Wikipedia article; tallest-buildings list says 567), 29 very tall floors, 2000, HOK with EDM. Largest single U.S. courthouse.
- **Footprint:** broad rectangular base; tower roughly rectangular with rounded or bowed ends (unsure). Tower about 200 x 120 ft (unsure).
- **Massing:** "classical tripartite scheme": a wide stone base, a shaft stepping back in several stages, and a crown of a cylindrical drum with a shallow dome (cupola) on top, lit at night.
- **Facade:** pale beige-grey stone and precast (#cfc8b8) with large areas of greenish glass (#8ea3a0) in vertical bays.
- **Recognise by:** the small dome perched on top of a tall stepped tower, south of Market.
- **Location:** 10th & Clark area, faces 10th St (E). Block 10th to 11th; north boundary Walnut or Spruce unsure. Grid about x -550, y -150.

### One US Bank Plaza (505 N 7th St; former Mercantile Tower)
- **Height/floors/year/architect:** 484 ft roof, about 589 to 592 ft to antenna, 35 floors (36 in some sources), 1976, Thompson, Ventulett, Stainback & Associates. Structural Expressionist.
- **Footprint:** rectangle 230 x 106 ft (ratio about 2.2:1), all four corners cut off at 45 degrees, and those diagonal faces are sawtoothed (AISC Engineering Journal).
- **Massing:** a single slab straight up from a plaza, flat roof with a tall lattice antenna.
- **Facade:** dark bronze-brown (#3b302a) with dark bronze glass. The steel wind-bracing truss (diagonals, columns and beams) is expressed on the exterior, giving large diagonal lines on the faces (how prominent it is from outside: unsure).
- **Recognise by:** the long dark slab with sawtooth corners and antenna.
- **Location:** 7th & Washington, part of the Mercantile Center blocks between 6th and 8th north of St. Charles. Grid about x -220, y +550 (unsure within a block).

### Bank of America Plaza (800 Market St; former Boatmen's Plaza)
- **Height/floors/year/architect:** 384 ft (117 m), 31 floors, 1981 to 1982, architect unsure (Fruin-Colnon builder).
- **Footprint:** rectangle, about 200 x 140 ft (unsure); corner treatment unsure.
- **Massing:** low lobby base then a plain shaft to a flat roof with a mechanical penthouse; possibly a sloped or chamfered top (unsure).
- **Facade:** reddish brown granite (#7a4a3c, unsure) with horizontal bands of bronze glass (#4a3a30).
- **Recognise by:** dark mid-height box on the Market St edge of the Gateway Mall near Kiener Plaza.
- **Location:** 8th & Market (side of Market unsure, likely north, facing the mall). Grid about x -350, y +50.

### Laclede Gas Building (720 Olive St)
- **Height/floors/year/architect:** 401 ft (122 m), 31 floors, 1967 to 1969, Emery Roth & Sons. International Style.
- **Footprint:** plain rectangle about 2:1, roughly 180 x 90 ft (unsure).
- **Massing:** one slab, no setbacks, flat roof with a mechanical penthouse.
- **Facade:** vertical light-coloured piers (aluminium or precast, #c8c8c4, unsure) with dark glass between (#2e3338); continuous vertical strips.
- **Recognise by:** the plain 1960s box, the tallest building of its decade.
- **Location:** north side of Olive between 7th and 8th. Grid about x -250, y +330.

### Civil Courts Building (10 N Tucker Blvd)
- **Height/floors/year/architect:** 386 ft (118 m), 13 floors (very tall ones), 1928 to 1930, Klipstein & Rathmann.
- **Footprint:** square-ish base about 220 x 200 ft (unsure); upper tower square.
- **Massing:** a broad base block of about 8 floors; a square tower over it ringed by a peristyle of 32 Ionic columns (each 42 ft tall, 5.5 ft diameter, Indiana limestone), on all four sides; above that a stepped pyramid roof modelled on the Mausoleum of Halicarnassus, cast aluminium; on top two 12 ft sphinx-griffin figures with fleurs-de-lis on their chests.
- **Facade:** Indiana limestone, light buff-grey (#d6cebb); punched windows in the base; roof pale metallic grey (#a9a9a2), sometimes shown with gold accents (unsure).
- **Recognise by:** the Greek temple on top of an office tower, stepped pyramid and beasts.
- **Location:** block Tucker (W), 11th (E), Market (S), Chestnut (N); main front faces Market toward City Hall and the Memorial Plaza. Grid about x -650, y +50.

### Railway Exchange Building (600 Locust St)
- **Height/floors/year/architect:** 277 ft (84 m), 21 floors, 1913 to 1914, Mauran, Russell & Crowell. Chicago School.
- **Footprint:** fills a whole block, about 270 x 300 ft (unsure). Above the base the plan is an E or comb shape with deep light courts (opening direction unsure, likely north).
- **Massing:** a few-storey solid base (it housed Famous-Barr), then the wings rise straight to a flat roof; no setbacks.
- **Facade:** cream-white glazed terra cotta and brick (#e3dac8), regular grid of punched windows, a heavy projecting cornice and decorative top band.
- **Recognise by:** huge pale block filling its square, deep notches in the upper floors.
- **Location:** block 6th (E), 7th (W), Olive (S), Locust (N). Grid about x -150, y +350.

### Wainwright Building (709 Chestnut St)
- **Height/floors/year/architect:** about 135 ft (41 m), 10 floors, 1890 to 1892, Adler & Sullivan.
- **Footprint:** lot 127.5 x 114 ft; U-shaped plan around a light court open to the north (about 20% of the lot).
- **Massing:** two-storey base, seven-storey shaft, one-storey frieze, flat roof slab that projects as a deep cornice.
- **Facade:** red granite plinth, brown sandstone first and second floors, red brick piers (#8b3a2b) with red terracotta spandrels (#9b4a35) recessed behind them. Middle piers about 2.5 ft wide every 8 ft; corner piers about 7 ft wide. Top floor is a lush terracotta frieze with small round windows.
- **Recognise by:** strong vertical red piers, ornate top band, flat projecting slab roof.
- **Location:** NW corner of 7th & Chestnut. Grid about x -230, y +120.

### Millennium Hotel (200 S 4th St; former Stouffer's Riverfront Towers)
- **Status:** closed since 2014; demolition began 2025 and Tower II was demolished in 2026, so Tower I may be gone or going.
- **Height/floors/year/architect:** Tower I 289 ft, 28 floors, 1968; Tower II 11 floors, 1974; Tiernan Design, William B. Tabler Architects.
- **Footprint:** Tower I circular, about 100 to 120 ft diameter (unsure); Tower II a rectangle to the south.
- **Massing:** low podium; round shaft straight up; top floor a revolving restaurant ("Top of the Riverfront") in a drum that reads as a band at the top.
- **Facade:** white-beige concrete (#d8d2c4) with regular radial piers and dark punched windows (#30343a); top drum glazed all round.
- **Recognise by:** the round tower near the Arch.
- **Location:** 4th St (W) to Memorial Dr (E), south of Walnut. Grid about x +150, y -170.

### Gateway Tower (1 S Memorial Dr; KMOV Gateway Tower)
- **Height/floors/year/architect:** 261 ft (80 m), 21 floors, 1967 (some say 1968), architect unsure.
- **Footprint:** rectangle about 2.5:1, roughly 170 x 70 ft (unsure); long sides face the Arch.
- **Massing:** plain slab on a low base, flat roof with a penthouse; KMOV broadcast equipment on top (unsure).
- **Facade:** pale precast or stone piers (#d2cdc2) with dark glass strips (#2f3436) (unsure).
- **Recognise by:** the plain mid-rise slab beside the Old Courthouse facing the Arch grounds.
- **Location:** west side of Memorial Dr at Market (block between Market and Walnut east of 4th, unsure). Grid about x +170, y -50.

## Downtown civic

### St. Louis City Hall (1200 Market St)
- **Height/floors/year/architect:** Wikipedia lists 262 ft, which seems to be a measurement error or the full tower; the main roof is about 100 ft and the central tower about 140 ft (unsure). 4 to 5 floors plus attic. 1891 to 1898 (some say 1904), Eckel & Mann. Modelled on the Paris Hotel de Ville.
- **Footprint:** wide rectangle about 2:1, roughly 380 x 200 ft (unsure), likely an H or courtyard plan.
- **Massing:** central pavilion with a tall steep-roofed tower and lantern; corner pavilions with tall pyramidal or mansard roofs; steep slate roofs between, lots of dormers.
- **Facade:** orange-red brick (#b5643f) with pale granite and limestone trim, quoins and window surrounds (#d7cfc0); roofs dark slate (#3d4248).
- **Recognise by:** French chateau look, red brick with white trim, central tower.
- **Location:** block Market (N), Clark (S), Tucker (E), 14th (W); main front on Market facing north to the Civil Courts and Soldiers Memorial. Grid about x -800, y -100.

### Soldiers Memorial (1315 Chestnut St)
- **Height/year/architect:** about 70 ft (unsure), 1936 to 1938, Mauran, Russell & Crowell.
- **Footprint:** square-ish, about 140 x 140 ft (unsure).
- **Massing:** a stone block raised on a terrace, with a tall open loggia through the middle (north-south) and two enclosed museum halls either side; flat or stepped low roof (unsure).
- **Facade:** pale limestone (#ddd6c6), austere Art Deco classicism, tall square piers; large sculpture groups at the four corners (Walker Hancock).
- **Recognise by:** the open passage through the middle, the four sculpted groups.
- **Location:** block Chestnut (S), Pine (N), 13th (E), 14th (W). Faces south across Chestnut to the Court of Honor (a memorial plaza with a cenotaph). Grid about x -850, y +150.

### Old Post Office (815 Olive St)
- **Height/floors/year/architect:** about 110 ft to roof, central dome higher (unsure); 5 floors with mansard; 1872 to 1884; Alfred B. Mullett. Second Empire.
- **Footprint:** full block, rectangle about 1.3:1, roughly 300 x 230 ft (unsure).
- **Massing:** a stone block with projecting corner and centre pavilions; steep mansard roofs on each pavilion; a central dome over the Olive St front.
- **Facade:** grey granite (#b6b3ab), stacked rows of arched and pedimented windows framed by columns on every floor; roofs dark slate or metal (#4a4f55).
- **Recognise by:** heavy grey Second Empire block with mansards and dome.
- **Location:** block Olive (S), Locust (N), 8th (E), 9th (W); main front on Olive. Grid about x -350, y +350.

### Basilica of St. Louis, King of France (Old Cathedral, 209 Walnut St)
- **Height/year/architect:** steeple about 110 to 120 ft (unsure); 1831 to 1834; Joseph Laveille and George Morton. Greek Revival.
- **Footprint:** rectangle about 136 x 84 ft (unsure).
- **Massing:** gabled temple body; front portico with four (unsure, possibly six) Doric columns and pediment; square stone steeple rising from behind the pediment in stages, topped by a small spire and cross.
- **Facade:** grey-buff limestone (#c8bfae), plain walls, tall round-arched side windows.
- **Recognise by:** the small Greek temple church at the foot of the Arch grounds.
- **Location:** on the Gateway Arch grounds edge, Walnut and Memorial Dr, just south-west of the Arch's south leg. Faces east toward the river (unsure). Grid about x +330, y -80.

### Enterprise Center (1401 Clark Ave)
- **Height/year/architect:** about 125 ft (unsure), opened 1994, Ellerbe Becket.
- **Footprint:** rectangle with rounded ends, roughly 560 x 450 ft (unsure).
- **Massing:** a big oval drum with a shallow curved roof; glass entrance pavilions or rotundas at corners, the main one at 14th & Clark.
- **Facade:** red-brown brick and precast (#8c4b3a), big glazed entrance halls (#7d9aa6).
- **Recognise by:** the arena with a glass corner entry and scoreboard signs.
- **Location:** south side of Clark between 14th (E) and 15th (W) (W boundary unsure), just south-west of City Hall. Grid about x -950, y -280.

### The Dome at America's Center (701 Convention Plaza)
- **Height/year/architect:** about 200 ft to the roof crown (unsure), opened 1995, HOK Sport with Kennedy Associates.
- **Footprint:** rectangle with rounded corners, roughly 700 x 550 ft (unsure); the convention centre adjoins to the west.
- **Massing:** low walls then a very shallow white dome or curved roof over the whole field.
- **Facade:** brick, limestone and precast tinted to look like red sandstone (#a35f4a); roof white or light grey (#e4e4e0).
- **Recognise by:** huge low white roof north of downtown.
- **Location:** Broadway (E), Cole St (N), Convention Plaza (S), convention centre to the W. Grid about x -100, y +900.

### Stifel Theatre (1400 Market St; Peabody Opera House, Kiel)
- **Height/year/architect:** about 100 ft (unsure), 5 to 6 storeys, 1932 to 1934, LaBeaume & Klein; renovated 2009 to 2011.
- **Footprint:** rectangle about 1.5:1, roughly 300 x 200 ft (unsure); long side along Market.
- **Massing:** a single tall block with a flat roof and a raised stage house behind.
- **Facade:** pale limestone (#d9d1bf), stripped classical / Art Deco, a row of tall arched or column-framed openings across the centre, carved names and inscriptions above.
- **Recognise by:** the long pale block on Market across from City Hall's west end.
- **Location:** north side of Market at 14th to 15th, facing south. Grid about x -950, y +60.

### St. Louis Union Station (1820 Market St)
- **Height/year/architect:** clock tower 230 ft (70 m), 1892 to 1894, Theodore Link; George Pegram engineered the shed.
- **Footprint:** head house a long rectangle along Market, about 600 x 80 ft (unsure); train shed behind it about 11.5 acres, roughly 700 ft wide x 630 ft deep (unsure).
- **Massing:** head house 3 to 4 storeys of stone with steep red tile roofs, round turrets and gables (inspired by the walled city of Carcassonne); the square clock tower near the east end with a steep pyramidal roof and corner turrets; behind, the long low train shed with five low ridged roof spans (Pegram trusses) now covering a hotel lake and shops.
- **Facade:** Indiana limestone, grey-buff (#bfb39c); roofs terracotta red (#9c4a34); shed roofs grey (#7c7f82).
- **Recognise by:** the stone castle and clock tower on Market, the wide shed behind.
- **Location:** south side of Market between 18th (E) and 20th (W); shed runs south toward Clark and beyond. Grid about x -1400, y -50 (head house), shed centre y about -300.

### Old Courthouse (11 N 4th St)
- **Height/years/architects:** 192 ft to the top of the dome (Wikipedia). Built 1839 to 1862 in stages (Henry Singleton, Robert Mitchell); dome 1861 to 1864 by William Rumbold.
- **Footprint:** Greek cross with four wings, roughly 230 x 230 ft overall (unsure); each wing about 90 ft wide (unsure).
- **Massing:** three-storey wings with low-pitched hipped roofs; the east (river) and west wings end in pedimented porticoes with tall columns (about 6 Doric or Tuscan columns, unsure order and count); the crossing carries a tall drum ringed by columns or pilasters, a ribbed dome (cast and wrought iron under copper) and a small lantern.
- **Facade:** walls stuccoed or painted pale (#d8d2c2); dome dark green-grey (#4e5a52); lantern pale.
- **Recognise by:** the dome framed in the Arch.
- **Location:** block Broadway (W), 4th (E), Market (S), Chestnut (N). Centre about x +50, y +50.

### Gateway Arch (100 Washington Ave)
- **Height/span/year/architect:** 630 ft high, 630 ft span between outer faces of the legs at ground; completed 1965; Eero Saarinen, engineered by Hannskarl Bandel.
- **Shape:** inverted weighted catenary (not a parabola). Each leg is an equilateral triangle in section, 54 ft per side at the base narrowing to 17 ft at the top. One flat face of each triangle faces outward, one point faces inward (toward the other leg, unsure orientation, check a plan).
- **Material:** 0.25 in grade 304 stainless steel skin over carbon steel; concrete-filled to 300 ft. Colour brushed steel (#c6cacd), takes on the sky colour.
- **Foundation:** each leg in 44 ft thick concrete, 60 ft deep.
- **Formula for modelling (NPS):** y = 625.0925 - 68.7672 cosh(0.0100333 x) ft for the centroid line, x between about -299 and +299.
- **Location:** centred on the Old Courthouse's axis, legs north and south, so it is seen square-on from the Courthouse. About 450 m east of Broadway: grid x about +500, y about +50; west bank of the Mississippi.

## Midtown, Central West End, Forest Park

Midtown frame: Grand Blvd runs north-south about 4.2 km west of Broadway. Main east-west streets there: Lindell (S), Olive, Washington, Delmar (N). Positions are metres from Grand & Lindell unless stated.

### Fabulous Fox Theatre (527 N Grand Blvd)
- **Year/architect:** 1929, C. Howard Crane, "Siamese Byzantine".
- **Size:** facade about 6 storeys, about 80 ft high and 140 ft wide (unsure); auditorium block behind, about 250 ft deep (unsure).
- **Massing:** flat-topped front building with a raised centre; plain box auditorium behind.
- **Facade:** cream and buff glazed terra cotta (#e2d3b2) with ornate pinnacles, a huge round-arched window over the entrance, a big lit marquee and a tall vertical FOX sign.
- **Recognise by:** marquee and vertical sign on Grand.
- **Location:** west side of Grand (unsure side) just north of Washington Blvd. About 500 m north of Lindell.

### Continental Life Building (3615 Olive St)
- **Height/floors/year/architect:** 286 ft, 22 floors, 1929 to 1930, William B. Ittner (unsure); now apartments.
- **Footprint:** rectangle, about 100 x 80 ft (unsure).
- **Massing:** Art Deco. Straight shaft to about floor 16, then two or three setbacks, then a stepped crown with a lantern or pyramid cap (unsure).
- **Facade:** buff brick (#c9ad86) with terra cotta trim, strong vertical piers with recessed darker spandrels; lit crown at night.
- **Recognise by:** the tallest building in Midtown, a slim Deco tower.
- **Location:** Olive at Grand, just east of Grand (corner unsure). About 200 m north of Lindell.

### St. Francis Xavier College Church (Grand & Lindell)
- **Year/architect:** 1884 to 1898, spire finished 1914; Thomas Walsh, finished by Henry Switzer. Gothic Revival.
- **Size:** about 200 x 90 ft (unsure); spire about 200 ft (unsure).
- **Massing:** tall nave with a steep gabled roof, lower aisles, and one tower at the front corner on Grand with an octagonal belfry and a tall pointed spire.
- **Facade:** rough grey limestone (#9f9a90), pointed arch windows and a large rose window; roof dark slate.
- **Location:** on the Saint Louis University campus, corner of Grand and Lindell (NE corner, unsure), facing Grand.

### Powell Symphony Hall (718 N Grand Blvd)
- **Year/architect:** 1925 as the St. Louis Theater, Rapp & Rapp; hall since 1968; expanded 2023 to 2025.
- **Size:** facade about 80 ft high and 120 ft wide (unsure); auditorium box behind.
- **Facade:** cream terra cotta (#e5dcc6) French Renaissance style with tall arched windows between pilasters, a decorative cornice and urns (unsure details).
- **Location:** east side of Grand at Delmar (unsure side), about 800 m north of Lindell.

### Cathedral Basilica of Saint Louis (4431 Lindell Blvd)
- **Year/architect:** 1907 to 1914, consecrated 1926; Barnett, Haynes & Barnett. Romanesque and Byzantine Revival.
- **Footprint:** 365 x 204 ft (Wikipedia), Latin cross.
- **Massing:** long nave and transepts with low-pitched roofs; a big central dome on a drum over the crossing, about 227 ft to the top (unsure); two square towers flank the front (south) facade, about 150 ft (unsure); half-domed apse at the north end.
- **Facade:** grey granite (#a9a59d), round arches, an arcaded gallery and a rose window on the front; dome and roofs green glazed tile (#3f6b58).
- **Recognise by:** green dome and two towers on Lindell.
- **Location:** north side of Lindell at Newstead, facing south onto Lindell. About 2.1 km west of Grand, 600 m east of Kingshighway.

### Chase Park Plaza (212 N Kingshighway Blvd)
- **Height/floors/years/architect:** Park Plaza tower 313 ft, 27 to 28 floors, 1929 to 1931; Chase Hotel 1922 (about 10 floors, unsure); Preston J. Bradshaw.
- **Footprint:** tower roughly a cross or H shape (unsure), about 150 x 120 ft; the Chase wing a long block beside it.
- **Massing:** Art Deco tower with setbacks in its upper third, ending in a stepped crown; big rooftop sign (unsure text, usually "CHASE PARK PLAZA").
- **Facade:** buff and tan brick (#c7a47c) with stone trim, vertical piers; Chase wing similar brick with a lower flat roof.
- **Location:** NE corner of Kingshighway & Lindell (unsure), facing Kingshighway and Forest Park to the west.

### Saint Louis Art Museum (1 Fine Arts Dr)
- **Year/architect:** 1904 (built for the World's Fair as the Palace of Fine Arts), Cass Gilbert; East Building 2013 by David Chipperfield.
- **Footprint:** main building a long rectangle about 400 x 200 ft (unsure); low dark East Building attached on the south and east.
- **Massing:** a tall central pavilion inspired by the Baths of Caracalla with a large arched entrance framed by columns (likely six), and lower flat-roofed wings either side; a skylit barrel-vaulted sculpture hall behind the arch.
- **Facade:** pale grey limestone (#d4cfc4) with carved names and statues; East Building dark polished concrete (#4a4a48) with a coffered glass roof.
- **Recognise by:** the arched portal with the equestrian "Apotheosis of St. Louis" statue in front, at the top of Art Hill.
- **Location:** top of Art Hill in the middle-west of Forest Park, facing north down Art Hill to the Grand Basin.

### James S. McDonnell Planetarium (Saint Louis Science Center)
- **Height/year/architect:** 72 ft (Wikipedia; some sources say about 90 ft, unsure), 1963, Gyo Obata of HOK.
- **Shape:** hyperboloid of one sheet like a cooling tower, wider at the base, pinched waist near the top, then flaring a little; the base is about 160 ft across (unsure, Wikipedia quotes 160 ft for the star chamber).
- **Material:** thin white concrete shell (#ecebe6), 3 to 3.5 in thick, on twelve perimeter columns.
- **Location:** south-east corner of Forest Park just north of I-64, about 500 m west of Kingshighway; a footbridge crosses I-64 to the main Science Center to the south.

### Jewel Box
- **Size/year/architect:** about 144 x 55 ft, about 50 ft high (unsure); 1936; William C. E. Becker. Art Deco greenhouse.
- **Massing:** vertical glass walls that step up in five flat-roofed tiers (like a stepped pyramid seen from the side), each step with a clerestory; limestone entrance vestibule at one end.
- **Materials:** clear glass (#b9d3d6) in a thin dark frame (#3a3e40), rock-faced stone foundation.
- **Location:** Forest Park at Wells & McKinley Drives, in the southern middle of the park, about 1.3 km west of Kingshighway.

### Missouri History Museum (Jefferson Memorial Building)
- **Year/architect:** 1913, Isaac S. Taylor; south addition (Emerson Center) 2000 by HOK.
- **Footprint:** wide rectangle about 260 x 100 ft (unsure).
- **Massing:** two pavilion wings joined by a central open loggia (colonnade) with a Thomas Jefferson statue inside; flat roofs with parapets.
- **Facade:** pale limestone (#ddd5c3), Greek Revival, columns across the loggia front.
- **Location:** north edge of Forest Park at Lindell and DeBaliviere, facing north toward DeBaliviere; about 3.5 km west of Kingshighway along Lindell.

## South and north city

### Climatron (Missouri Botanical Garden, 4344 Shaw Blvd)
- **Size/year/architect:** 175 ft diameter, 70 ft high per the garden (Wikipedia gives 42 m x 21 m); 1960; Murphy and Mackey with T. C. Howard (geodesic design).
- **Shape:** an unpartitioned half-sphere geodesic dome (actually a little less than a hemisphere), aluminium tube and rod frame with 2,425 glass panes since 1990.
- **Colour:** silvery frame (#b8bcbf), glass blue-grey (#9fb7bd); reflecting pools in front.
- **Location:** inside the garden, which lies south of Shaw Blvd and east of Kingshighway (Tower Grove Ave on its east); the dome is in the northern middle of the garden.

### Bevo Mill (4749 Gravois Ave)
- **Year/architect:** 1916 to 1917, Klipstein & Rathmann, for August A. Busch Sr.
- **Size:** about 120 x 80 ft (unsure); windmill tower about 50 ft with sails about 60 ft across, top of sail about 70 ft (unsure).
- **Massing:** a two-storey restaurant with steep gables and a big Dutch windmill tower rising from one corner, octagonal and tapering with a cap and four sails.
- **Materials:** rough fieldstone lower walls (#8e8170), half-timber (white plaster #e7e1d2, dark timbers #3a2b22) above, roofs dark.
- **Location:** triangle at Gravois and Morganford, about 2.5 km south of Tower Grove Park.

### Compton Hill Water Tower (Reservoir Park)
- **Height/year/architect:** 179 ft, 1898, Harvey Ellis. French Romanesque. Disguises a 130 ft standpipe.
- **Massing:** square base with arched entrances, rising into a round (or octagonal, unsure) shaft with small windows, an arcaded observation gallery near the top, a conical or pyramidal cap.
- **Materials:** buff brick, limestone and terra cotta (#c9b18c), cap dark (#4a4644).
- **Location:** Compton Hill Reservoir Park, just south of I-44 and east of Grand Blvd at Russell (unsure exact streets), about 4.5 km south-west of the Old Courthouse.

### Grand Avenue Water Tower
- **Height/year/architect:** 154 ft, 1871, George I. Barnett.
- **Shape:** a freestanding Corinthian column of brick, stone and cast iron: square base, fluted round shaft (about 15 to 20 ft diameter, unsure), a big Corinthian capital and a small railed cap.
- **Colour:** painted white (#f2f0ea).
- **Location:** in the middle of a traffic circle at E Grand Blvd and 20th St, College Hill, north city (about 5 km north of downtown near the river).

### Bissell Street Water Tower (Red Tower)
- **Height/year/architect:** about 195 to 206 ft (unsure), 1885 to 1886, William S. Eames.
- **Shape:** a slender tapering shaft on a stone base, Romanesque and Moorish details, a gallery of arches near the top and a pointed metal cap with finial.
- **Colour:** red brick (#9a4130), cap dark (#4a3d36).
- **Location:** Bissell St and Blair Ave, north city, about 500 m north-west of the Grand Avenue tower.

### Anheuser-Busch Brew House (721 Pestalozzi St)
- **Year/architect:** 1891 to 1892, E. Jungenfeld & Co. (unsure). Romanesque Revival.
- **Size:** about 6 storeys, about 100 ft (unsure); footprint about 200 x 150 ft (unsure).
- **Massing:** a big brick block with arched windows and corbelled parapets; a square clock tower at the corner (about 150 ft, unsure) with a steep roof and lantern.
- **Materials:** red brick (#8f3e2c) with stone trim; roofs dark slate or copper.
- **Location:** corner of Pestalozzi and 9th St in Soulard, in the brewery complex east of I-55, about 3.5 km south of the Old Courthouse.

## The civic buildings: hospitals, schools, police stations (08w_civic.js)

From general knowledge only (not checked against sources); read every figure as approximate. In the game each
stands on its own lot facing a street near its real spot (CIVIC.DEF, placed by CIVIC.place), so their places are
only roughly right, and footprints are squeezed to fit the city's 410 by 750 blocks.

### Barnes-Jewish Hospital (Kingshighway at Barnes-Jewish Hospital Plaza)
- **Massing:** a campus of towers east of Kingshighway across from Forest Park. Recognisable pieces: the 1914 Barnes Hospital administration building (now Rand-Johnson) with its limestone front and green copper dome on a drum; Queeny Tower (1965, about 19 floors, unsure) with a continuous white concrete balcony slab round every floor; newer glass towers to the south (the 2021 tower is about 16 floors, unsure) with rooftop helipads.
- **Colours:** limestone #ded6c4, copper #5c967e, tan brick podiums #c9b89c, blue-green glass #68929e.

### St. Louis Children's Hospital (Kingshighway and Children's Place)
- **Massing:** a white tower of about 12 floors (unsure) whose front is striped with tall coloured panels; a glass atrium and a skybridge across to the Barnes-Jewish side. Helipad on top.

### SSM Health Saint Louis University Hospital (Grand at Chouteau, opened 2020)
- **Massing:** a long bed tower (about 8 to 10 floors, unsure) with a bowed blue-glass front and white horizontal bands, on a stone podium; emergency entrance to one side.

### SSM Health St. Mary's Hospital (Clayton Rd, Richmond Heights)
- **Massing:** 1920s Catholic hospital in buff brick, H-shaped wings, a taller centre with a crucifix tower; a chapel. Colours buff #cdb48a, stone trim #e2d8c4.

### Mercy Hospital South (Kennerly Rd, south county; the former St. Anthony's)
- **Massing:** a red-brick bed tower with window bands and a newer curved glass entrance pavilion (unsure of details).

### Soldan International Studies High School (918 N Union Blvd)
- **Year/architect:** 1909, William B. Ittner. Collegiate Gothic / Tudor.
- **Massing:** long three-storey brick front with end pavilions, a central entrance tower with a Tudor arch, crenellations and corner piers; cream terra cotta trim on dark red brick.

### Central Visual and Performing Arts High School (3125 S Kingshighway)
- **Year:** built 1937 as Southwest High School (unsure of architect). Art Deco / Collegiate.
- **Massing:** long tan-brick front with vertical piers, a stepped central tower over the entrance, an auditorium behind.

### Roosevelt High School (3230 Hartford St, by Tower Grove Park)
- **Year/architect:** 1925, William B. Ittner. Tudor / Jacobethan.
- **Massing:** red brick and limestone, a tall central tower with octagonal corner turrets and a clock, shaped gables on the end pavilions.

### Vashon High School (3035 Cass Ave)
- **Year:** rebuilt 2002 (unsure). Modern red brick with a round glass entrance hall, wings either side and a field house. School colours green and gold.

### McKinley Classical Leadership Academy (2156 Russell Blvd)
- **Year/architect:** 1904, William B. Ittner (unsure of style details). Classical Revival in red brick: stone-faced central pavilion with pilasters and pediment, cupola on the roof (unsure).

### DuBourg Hall, Saint Louis University (221 N Grand Blvd)
- **Year:** 1888. Gothic Revival in grey limestone: central tower with a steep pyramid roof and pinnacles, wings under steep slate roofs with dormers. SLU blue #003da5.

### Brookings Hall, Washington University (Danforth Campus, facing Forest Park from the west)
- **Year/architect:** 1902, Cope & Stewardson. Collegiate Gothic in red granite with limestone trim: a gate tower with a great Tudor arch right through it, octagonal turrets at its corners, wings with slate roofs and oriels. WashU red #a51417.

### St. Louis Metropolitan Police Department (SLMPD)
- **Headquarters:** 1915 Olive St downtown (moved there in 2016, unsure). Modelled as a mid-century six-storey office block in pale precast panels with ribbon windows, a glass lobby under a canopy and three flags.
- **Patrol divisions:** North (Union Blvd), Central (N Jefferson Ave) and South (Sublette Ave area) stations (addresses unsure). Modelled as a 1990s tan-brick station with a glass corner lobby (North), a 1970s board-marked concrete station (Central) and a 1910s red-brick district station with green globe lamps at its door (South; the green lamp is the old St. Louis police station sign).

### St. Louis County Police
- **Headquarters:** Clayton (unsure of address). Modelled in limestone and glass with a curved glass hall.
- **North County Precinct:** modelled as a low red-brick station with a glass entrance gable and a pole sign.

## Sources

- Wikipedia articles: One Metropolitan Square; One AT&T Center; Thomas F. Eagleton U.S. Courthouse; One US Bank Plaza; Bank of America Plaza (St. Louis); Laclede Gas Building; Civil Courts Building; Railway Exchange Building; Wainwright Building; Millennium Hotel St. Louis; Old Courthouse (St. Louis); Union Station (St. Louis); St. Louis City Hall; Gateway Arch; Cathedral Basilica of Saint Louis; Climatron; James S. McDonnell Planetarium; Jewel Box; Saint Louis Art Museum; Fox Theatre; Stifel Theatre; Powell Symphony Hall; St. Francis Xavier College Church; Chase Park Plaza; Missouri History Museum; Compton Hill, Grand Avenue and Bissell Street water towers; Bevo Mill; Anheuser-Busch Brewery; Enterprise Center; The Dome at America's Center; List of tallest buildings in St. Louis.
- One Metropolitan Square developer site (Baltic Brown granite, seven-storey parking base).
- AISC Engineering Journal article on the Mercantile Tower bracing (230 x 106 ft plan, sawtooth chamfered corners).
- CTBUH Skyscraper Center and commercial listings for KMOV Gateway Tower (21 floors, 1967).
