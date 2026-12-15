// ---------- car store: River City Speed, St. Charles ----------
// A tuner's garage out by the interstate: a corrugated steel shed with roll-up doors, one of them open onto the
// workshop, a small showroom with its turntable, orange neon.
DEALER.DEF.stcharles = {
  name: 'River City Speed', neon: 'RIVER CITY SPEED', tag: 'ST. CHARLES', col: '#ff8a1f', at: [0.17, 0.205], main: true, reach: 1800,
  w: 230, d: 140, lot: 86, H: 56, wall: '#8f969b', roof: '#5f6266',
  bay: { x: 66, w: 68, d: 120, h: 36 }, door: { x: -20 }, turn: { x: -60, z: -6, r: 30, y: 1.5 }, cam: [6, 22, 54], fov: 50,
  pylon: [-100, 140], posts: [[-100, 140, 4, 80]], feature: 'gt3rs',
  walls: null,
  slots: [[-80, 106, Math.PI / 2, 'rally'], [-40, 106, Math.PI / 2, 'muscle']],
  room: [1.05, 0.96, 0.85, 0.4], lights: [[-60, 44, -6, 130, [1.1, 0.95, 0.8]], [66, 30, 0, 130, [1.0, 1.0, 1.0]]],
};
DEALER.DEF.stcharles.shell = DEALER.basicShell(DEALER.DEF.stcharles);
DEALER.DEF.stcharles.inside = DEALER.basicInside(DEALER.DEF.stcharles);
