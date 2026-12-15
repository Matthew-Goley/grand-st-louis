// ---------- car store: Manchester Auto Gallery, Manchester Road, West County ----------
// The county's car strip: a modern glass box of a showroom under a deep white canopy, a drive-through service lane
// beside it, cyan neon.
DEALER.DEF.westco = {
  name: 'Manchester Auto Gallery', neon: 'AUTO GALLERY', tag: 'WEST COUNTY', col: '#2fe6ff', at: [0.42, 0.6166], main: true, reach: 1800,
  w: 260, d: 150, lot: 86, H: 62, wall: '#e8e8e4', roof: '#9aa0a4',
  bay: { x: 82, w: 70, d: 130, h: 38 }, door: { x: -10 }, turn: { x: -60, z: -4, r: 34, y: 1.5 }, cam: [16, 24, 58], fov: 48,
  pylon: [-118, 152], posts: [[-118, 152, 4, 90]], feature: 'svj',
  walls: null,
  slots: [[-100, 112, Math.PI / 2, 'luxury'], [-60, 112, Math.PI / 2, 'sports'], [-20, 112, Math.PI / 2, 'suv']],
  room: [0.95, 0.98, 1.05, 0.4], lights: [[-60, 50, -4, 150, [1.0, 1.04, 1.1]], [82, 32, 0, 130, [1.0, 1.0, 1.05]]],
};
DEALER.DEF.westco.shell = DEALER.basicShell(DEALER.DEF.westco);
DEALER.DEF.westco.inside = DEALER.basicInside(DEALER.DEF.westco);
