"""Builds index.html from the files in src/, in the order the game needs them.

Usage:
    python build.py           rebuild index.html
    python build.py --check   rebuild, then check the game script for syntax errors
                              (needs Node.js) and the page text for em and en dashes
"""
import pathlib
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent
ORDER = [
    '00_head.html',   # page, styles, menus and help; opens the script and its wrapper function
    '01_core.js',     # constants, math helpers, keyboard input, saving
    '01a_logo.js',    # the title logo as a WebP string (made from gsl.png by tools/make_logo.py)
    '01b_cards.js',   # the mode picker's two pictures, taken from the game (CARD_URI; made by tools/make_cards.py)
    '01c_online.js',  # online play: your Firebase project's apiKey and databaseURL (ONLINE_SETUP.md)
    '02_world.js',    # St. Louis geography, road graph helpers, districts
    '02b_city.js',    # the map generator: roads, buildings, trees, places
    '02c_river.js',        # the rivers below the land: the beds, the banks, the water's surface (RIVER, bedAt)
    '03_sprites.js',  # car layouts and ground patterns
    '04_physics.js',  # car physics and collisions
    '04p_police_cfg.js',   # POLICE: every police tuning number
    '05_actors.js',   # pedestrians, the player on foot, traffic and police drivers, helicopter
    '05b_anim.js',    # people's skeleton, animation clips and posing (animate)
    '05c_people.js',  # people reacting to you: hold-ups, fights, crowds, chats, witnesses
    '06_systems.js',  # jobs, wanted level, police dispatch, explosions, spawning, messages
    '06b_combat.js',  # crimes, weapons, lock-on targeting, crates, roadblocks
    '06c_fx.js',           # explosions and impacts: fxBoom, fxImpact
    '06d_fighter.js',      # the F/A-18: flight model, weapons, rearming, its sounds and cameras
    '06e_gunship.js',      # the AC-130J gunship: flight, the orbit autopilot, the gunner's sensor, weapons, sounds (GS)
    '06f_c4.js',           # C4: thrown charges that stick, and X to set them off (C4)
    '06p_police.js',       # the police: wanted state, sight, crimes, dispatch, PoliceAI, PIT, box-in, spikes, helicopters
    '06q_police_ui.js',    # the police's radio, sounds, music, radar and map overlays, the F8 debug view
    '07_audio.js',    # sound effects and car radio, all generated in code
    '07b_engine.js',  # the engines' sound: firing pulses through exhaust pipes, an AudioWorklet
    '08a_surf.js',    # building materials painted by the shader (GLSL_SURF): brick, stone, concrete, roofs, weathering
    '08_gl.js',       # 3D engine core: WebGL context, matrices, shaders, mesh building
    '08b_models.js',  # 3D models: cars, people, helicopter, and the static city in chunks
    '08bx_exotics.js',     # the exotic cars sold at the car stores: real stats, prices (CAR_SHOP), blocky models
    '08by_svj.js', '08by_huracan.js', '08by_revuelto.js', '08by_urus.js', '08by_chiron.js', '08by_mclaren.js', '08by_sf90.js', '08by_p918.js', '08by_turbos.js', '08by_gt3rs.js', '08by_rs5.js',         # the exotics' hand-made models, one file each (exoModel)
    '08bz_br_blanchette.js',  # the Blanchette Memorial Bridge: I-70's twin truss bridges over the Missouri (BRIDGE.blanchette, and the steel kit the other bridges use)
    '08bz_br_boone.js',       # the Daniel Boone Bridge: I-64's truss and girder bridges over the Missouri (BRIDGE.boone)
    '08bz_br_poplar.js',      # the Poplar Street Bridge: I-64 and I-55's double-deck box girder bridge over the Mississippi (BRIDGE.poplar)
    '08bz_br_musial.js',      # the Stan Musial Veterans Memorial Bridge: I-70's cable-stayed bridge over the Mississippi (BRIDGE.musial)
    '08bz_br_chainrocks.js',  # the new Chain of Rocks Bridge: I-270's twin girder bridges over the Mississippi (BRIDGE.chainrocks)
    '08e_stl_kit.js',      # the kit the real St. Louis buildings are modelled with (STL, FACADE, stlKit)
    '08f_stl_towers.js',   # downtown's tallest towers
    '08g_stl_towers2.js',  # more downtown and Central West End towers
    '08h_stl_civic.js',    # downtown's civic buildings, halls and churches
    '08i_stl_midtown.js',  # Midtown, the Central West End and Forest Park
    '08j_stl_south.js',    # south and north city
    '08w_civic.js',        # hospitals, schools and police stations (CIVIC), and the signs they carry
    '08x_gas.js',          # gas stations, every one its own design (parody brands)
    '08y_transit.js',      # buses and bus stops, the police stations at work, and where all of these are placed
    '08dc_own.js',         # buildings with insides drawn by their own code (OWN), neon lettering (NEON), doors (DOORS)
    '08dd_dealers.js',     # the car stores: placing them, driving in, the Buy and Modify menu (DEALER)
    '08de_dealer_midtown.js',    # car store: Automotive Row Motorcars, Midtown
    '08de_dealer_westco.js',     # car store: Manchester Auto Gallery, West County
    '08de_dealer_stcharles.js',  # car store: River City Speed, St. Charles
    '08df_apartment.js',   # your apartment at One Cardinal Way: the tower, its rooms and things, interior view (APT, INT)
    '08k_bld_kit.js',      # the city's ordinary buildings: designs, areas and lot rules, drawn as copies (BLD, BLD_AREA)
    '08t_fighter.js',      # the F/A-18C Hornet fighter: airframe, stores, afterburner flame and cockpit
    '08ta_ac130.js',       # the AC-130J Ghostrider gunship's model: airframe, guns, sensors, stores (STL_AC130)
    '08l_bld_core.js',     # downtown and the Clayton business district
    '08m_bld_south.js',    # south city and the Hill
    '08n_bld_north.js',    # north city and Midtown / the Central West End
    '08o_bld_inner.js',    # the inner-ring suburbs and north county
    '08p_bld_county.js',   # south county and west county
    '08q_bld_edge.js',     # Wildwood and the far west, and the Metro East
    '08r_bld_work.js',     # industrial land and the commercial strips
    '08s_lambert.js',      # Lambert airport: its layout, ground paint, lights, map and buildings (LAM)
    '08z_fill.js',         # the downtown fill: Mill Creek Valley's railway and trains, the drainage channel, small parks (FILL)
    '08zp_forest.js',      # Forest Park: its drives, lakes, paths, golf courses, woods, museums, zoo and the rest (FP)
    '08zq_chute.js',       # the parachute: CHUTE, chuteGravity, chuteMove, the canopy (drawChute)
    '08zn_nuke.js',        # the F/A-18's secret fifth weapon, the nuke: its blast, fireball, mushroom cloud and shockwave (NUKE)
    '08zo_ruin.js',        # what a nuke leaves behind: the crater, rubble, collisions, fires, dead zone (RUIN)
    '08zr_scatter.js',     # filling the open grass: fillGrass (woods, groves, brush, rocks), bush and rock models
    '08c_ground.js',  # the 2D map art baked into ground and rooftop textures
    '08d_render.js',  # camera, lighting, drawing every frame, world overlays
    '08y_people.js',  # people: the figure, its shader, drawing everyone
    '08u_fighter_render.js',  # drawing the F/A-18, its stores, afterburner, weapons in flight and the cockpit
    '08ua_gunship_render.js', # drawing the AC-130J, its stores and its rounds, shells and missiles in flight
    '08v_tank.js',            # the cheat tank: the M1A2 Abrams model, its turret, gun and track animation (STL_M1)
    '09_hud.js',      # HUD, city map, touch controls
    '09b_fighter_hud.js',     # the F/A-18's head-up display and its chase-view cards
    '09ba_gunship_hud.js',    # the AC-130J gunner's sensor screen and its cards
    '09c_nav.js',             # navigation: routes set on the city map, blue arrows on the road (NAV)
    '09d_badges.js',          # badges: thirty-odd things to do, each paying a reward once, and the Badges page (BADGES)
    '09e_story.js',           # Story mode's machinery: subtitles, objectives, cutscenes, checkpoints, the cast, the flatbed (STORY)
    '09f_mission1.js',        # Story's first mission, Load Bearing: the street, the gutted house, the bricks, Pembrook, Cal's yard (M1)
    '09g_net.js',     # online play 1: Firebase (no library: its REST API and streams), lobbies, packets, the online screens
    '09h_sync.js',    # online play 2: sharing the city: who owns what, mirrors, taking things over, events
    '10_main.js',     # game state, camera, main loop, test hooks, start-up
    '99_tail.html',   # closes the wrapper function and the page
]


def build():
    html = b''.join((ROOT / 'src' / name).read_bytes() for name in ORDER)
    (ROOT / 'index.html').write_bytes(html)
    print(f'Built index.html ({len(html) // 1024} KB from {len(ORDER)} files)')
    return html.decode('utf-8')


def check(html):
    ok = True
    dashes = [n for n, line in enumerate(html.splitlines(), 1) if '\u2014' in line or '\u2013' in line]
    if dashes:
        print('Em or en dashes found on lines:', dashes[:20])
        ok = False
    else:
        print('No em or en dashes.')
    node = shutil.which('node')
    if not node:
        print('Skipped the syntax check: Node.js is not installed.')
        return ok
    start = html.index('<script>') + len('<script>')
    end = html.rindex('</script>')
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(html[start:end])
        path = pathlib.Path(f.name)
    result = subprocess.run([node, '--check', str(path)], capture_output=True, text=True)
    path.unlink(missing_ok=True)
    if result.returncode == 0:
        print('Syntax check passed.')
    else:
        print(result.stderr.strip())
        ok = False
    return ok


if __name__ == '__main__':
    page = build()
    if '--check' in sys.argv[1:] and not check(page):
        sys.exit(1)
