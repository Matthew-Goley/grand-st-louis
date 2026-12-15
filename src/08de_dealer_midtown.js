// ---------- car store: Automotive Row Motorcars, Locust Street, Midtown ----------
// On the real Automotive Row, where St. Louis sold its cars in the 1920s: a two-storey brick and terra cotta
// showroom with tall arched windows, its service bay to one side, pink neon.
DEALER.DEF.midtown = {
  name: 'Automotive Row Motorcars', neon: 'MOTORCARS', tag: 'MIDTOWN', col: '#ff3fa4', at: [0.765, 0.382], main: false, reach: 1400,
  w: 240, d: 150, lot: 80, H: 70, wall: '#9c4a35', roof: '#4a4744',
  bay: { x: 74, w: 66, d: 128, h: 36 }, door: { x: -6 }, turn: { x: -62, z: -6, r: 32, y: 1.5 }, cam: [12, 24, 58], fov: 48,
  pylon: [-104, 146], posts: [[-104, 146, 4, 80]], feature: 'chiron',
  walls: null,
  slots: [[-80, 110, Math.PI / 2, 'sports'], [-40, 110, Math.PI / 2, 'classic'], [0, 110, Math.PI / 2, 'muscle']],
  room: [1.0, 0.94, 0.86, 0.4], lights: [[-62, 52, -6, 140, [1.1, 1.0, 0.9]], [74, 30, 0, 130, [1.0, 1.0, 1.0]]],
};
DEALER.DEF.midtown.shell = DEALER.basicShell(DEALER.DEF.midtown);
DEALER.DEF.midtown.inside = DEALER.basicInside(DEALER.DEF.midtown);
