'use strict';
// ---------- constants ----------
const TAU = Math.PI * 2;
// MAP tiles across: the St. Louis map is 1152 x 1152 tiles of 32 units (36864 units, about 3.7 km at 10 units a metre)
const T = 32, MAP = 1152, WORLD = MAP * T, STEP = 1 / 120, G_TIRE = 260, SEED = 4417;
const WATER = 0, SAND = 1, GRASS = 2, ROAD = 3, WALK = 4, PAVE = 5, SOLID = 6, PARK = 7, MEDIAN = 8;
const SURF = [
  { grip: 0.5, drag: 2, loose: true },      // water
  { grip: 0.58, drag: 0.75, loose: true },  // sand
  { grip: 0.62, drag: 0.45, loose: true },  // grass
  { grip: 1, drag: 0, loose: false },       // road
  { grip: 0.96, drag: 0.04, loose: false }, // sidewalk
  { grip: 0.95, drag: 0.03, loose: false }, // paved lot
  { grip: 0.95, drag: 0.03, loose: false }, // solid (never driven)
  { grip: 0.62, drag: 0.45, loose: true },  // park grass
  { grip: 1, drag: 0, loose: false },       // highway lane beside the barrier
];
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], DIR_A = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

// ---------- math ----------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const angNorm = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnToward = (a, target, step) => a + clamp(angNorm(target - a), -step, step);
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rr = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
// money text, remembered for the last few amounts (formatting numbers every frame is slow)
const moneyMemo = new Map();
const money = n => { n = Math.round(n); let s = moneyMemo.get(n); if (!s) { if (moneyMemo.size > 64) moneyMemo.clear(); s = '$' + n.toLocaleString('en-US'); moneyMemo.set(n, s); } return s; };
const hex2rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgbStr = (r, g, b) => 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- canvas ----------
// The city is drawn in 3D on the WebGL canvas (#gl, 08_gl.js); this 2D canvas sits on top for the HUD.
// ctx is a let because the ground baker (08c_ground.js) points it at other canvases while it draws.
const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');

// ---------- input ----------
const keys = Object.create(null);
const pressed = new Set();
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']);
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'BUTTON' && e.code !== 'Escape' && e.code !== 'KeyP') return;
  if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return; // (typing a name or a lobby code)
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed.add(e.code);
  keys[e.code] = true;
}, { passive: false });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const ctl = { up: 0, down: 0, steer: 0, mx: 0, my: 0, hand: false, boost: false, horn: false, fire: false };
function readControls() {
  const L = (keys.KeyA || keys.ArrowLeft) ? 1 : 0, R = (keys.KeyD || keys.ArrowRight) ? 1 : 0;
  const U = (keys.KeyW || keys.ArrowUp) ? 1 : 0, D = (keys.KeyS || keys.ArrowDown) ? 1 : 0;
  ctl.up = U; ctl.down = D; ctl.steer = R - L; ctl.mx = R - L; ctl.my = D - U;
  // (a tap of Space shorter than a frame still counts, through pressed: so a quick hop is never lost)
  ctl.hand = !!keys.Space || pressed.has('Space'); ctl.boost = !!(keys.ShiftLeft || keys.ShiftRight); ctl.horn = !!keys.KeyH;
  // a tap shorter than a frame still fires once
  ctl.fire = !!keys.KeyJ || pressed.has('KeyJ') || (typeof MOUSE !== 'undefined' && MOUSE.firing());
  STORY.controls(); // (Story: the controls held in a cutscene, or while prying bricks; 09e_story.js)
}

// ---------- save ----------
const SAVE_KEY = 'port-halcyon-save-v1';
// GUN_SLOTS is how many guns WEAPONS lists (06b_combat.js); save.ammo has one count per gun and
// save.guns has one bit per gun the player owns
// Fists are slot 0; saves from before they were added (no `fists` field) are moved up one slot when loaded.
const GUN_SLOTS = 11;
// the map's version: raise it when a change to the map should show the tips again (a save from another version
// clears its old stunt jumps, which are gone now, and its tips)
const MAP_V = 18;
// save.garage is your cars: model t, paint c and condition h (0 to 1). homeCar is the one on the driveway.
const GARAGE_START = () => [{ t: 'rally', c: '#ff6a1f', h: 1 }];
// badges: the badges earned (their places in BADGES.LIST, 09d_badges.js); stats: running counts some badges need
// a new game's progress (also what Reset progress puts back)
// story: how far Story has got (its numbers only: the mission, its checkpoint and what it carries, 09e_story.js)
const SAVE_NEW = () => ({ cash: 300, eng: 0, tire: 0, armor: 0, jobs: 0, jumps: [], tips: 0, best: 0, ammo: new Array(GUN_SLOTS).fill(0), guns: 3, fists: 1, rings: 0, mapV: MAP_V, garage: GARAGE_START(), homeCar: 0, badges: [], stats: {}, story: {} });
const save = Object.assign({ sound: 1 }, SAVE_NEW());
// each mode keeps its own progress (the mode picker, 10_main.js): Sandbox (the game as it always was) under
// SAVE_KEY, so old saves carry over, Story under SAVE_KEY + '-story'. saveSlot is the one being played, and what
// persist writes
let saveSlot = '';
function applySave(d) {
  if (!d || typeof d !== 'object') return;
  for (const k of Object.keys(save)) {
    if (!(k in d) || k === 'garage') continue;
    if (Array.isArray(save[k])) { if (Array.isArray(d[k])) save[k] = d[k].filter(v => typeof v === 'number' && isFinite(v)).slice(0, 64); }
    else if (typeof d[k] === 'number' && isFinite(d[k])) save[k] = d[k];
  }
  save.eng = clamp(save.eng | 0, 0, 3); save.tire = clamp(save.tire | 0, 0, 3); save.armor = clamp(save.armor | 0, 0, 3);
  save.cash = Math.max(0, Math.round(save.cash));
  // the garage: only cars of known models with a proper paint colour (checked against CAR_TYPES later, at load)
  if (Array.isArray(d.garage)) {
    const g = d.garage.filter(r => r && typeof r.t === 'string' && /^[a-z][a-z0-9]*$/.test(r.t) && typeof r.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.c)).slice(0, GARAGE_MAX)
      .map(r => ({ t: r.t, c: r.c, h: clamp(typeof r.h === 'number' && isFinite(r.h) ? r.h : 1, 0.05, 1) }));
    save.garage = g.length ? g : GARAGE_START();
  }
  save.homeCar = clamp(save.homeCar | 0, 0, save.garage.length - 1);
  if (d.stats && typeof d.stats === 'object') for (const [k, v] of Object.entries(d.stats)) if (/^[a-z]+$/.test(k) && typeof v === 'number' && isFinite(v)) save.stats[k] = v;
  if (d.story && typeof d.story === 'object') { save.story = {}; for (const [k, v] of Object.entries(d.story)) if (/^[a-z][a-z0-9]*$/i.test(k) && typeof v === 'number' && isFinite(v)) save.story[k] = v; }
  if (!d.fists) { save.guns = save.guns << 1; save.ammo = [0].concat(save.ammo); save.fists = 1; }
  save.ammo = Array.from({ length: GUN_SLOTS }, (_, i) => clamp(Math.floor(save.ammo[i] || 0), 0, 9999)); save.guns = (save.guns | 3) & ((1 << GUN_SLOTS) - 1);
  // a save from an older map (the island): its stunt jumps are gone, and the tips are worth showing again
  if (d.mapV !== MAP_V) { save.jumps = []; save.tips = 0; save.mapV = MAP_V; }
}
function loadSave(hot) {
  if (hot && hot.save) { applySave(hot.save); return; }
  try { applySave(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) { /* storage unavailable */ }
}
function persist() { try { localStorage.setItem(SAVE_KEY + saveSlot, JSON.stringify(save)); } catch (e) { /* storage unavailable */ } }
// switch to a mode's own progress (slot '' Sandbox, '-story' Story): what is in memory now is replaced by that
// slot's saved progress, or a new game's; the sound setting stays. Returns whether the slot had a save at all
function loadSlot(slot) {
  saveSlot = slot;
  const sound = save.sound; Object.assign(save, SAVE_NEW(), { sound });
  let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY + slot)); } catch (e) { /* storage unavailable */ }
  applySave(d);
  return !!d;
}

// ---------- loading: start-up runs in steps, handing the browser a moment between them (so the tab never
// freezes and the loading screen can draw), each step moving the bar on the loading screen (#loading) ----------
// (each stage's words say what comes next: the stage names are the steps just finished)
const LOAD_STAGES = {
  start: [0.02, 'Pouring the rivers'], land: [0.08, 'Laying the interstates'], hwProfile: [0.14, 'Bridging the main roads'],
  mainRoads: [0.2, 'Building the interchanges'], hwRamps: [0.26, 'Digging the cuts and tunnels'], highways: [0.3, 'Planning the neighbourhoods'],
  planStreets: [0.38, 'Laying out the streets'], districts: [0.46, 'Tidying the street ends'], streetTrim: [0.55, 'Joining up the roads'],
  graph: [0.62, 'Putting up the landmarks'], landmarks: [0.66, 'Putting up buildings'], buildings: [0.7, 'Planting trees'],
  buildingsTrees: [0.74, 'Building walls and bridges'], walls: [0.8, 'Raising columns and banks'], supports: [0.84, 'Mapping the city'],
  grids: [0.88, 'Building the city in 3D'], city3d: [0.92, 'Building the city in 3D'], ground: [0.97, 'Painting the streets'], ready: [1, 'Ready'],
};
function loadStep(stage) {
  const st = LOAD_STAGES[stage], bar = document.getElementById('loadbar'), txt = document.getElementById('loadtxt');
  if (st && bar) bar.style.width = (st[0] * 100).toFixed(1) + '%';
  if (st && txt) txt.textContent = st[1];
  return new Promise(r => setTimeout(r, 16));
}
