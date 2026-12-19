// ---------- the police: every number that tunes them ----------
// Data only: the police's logic is in 06p_police.js (the wanted states, seeing you, dispatch, the chase, PITs,
// box-ins, spikes, the helicopters and their sniper, respray, surrender) and 06q_police_ui.js (the radio, the
// music, the radar, the debug overlay). Tables indexed by stars have six entries, 0 to 5.
// Distances are in map units (about 10 to a metre), times in seconds, speeds in units a second.
const POLICE = {
  // ---- the wanted states (06p_police.js, policeFrame) ----
  reportExpire: 60,                       // a call nobody follows up (REPORTED) is closed after this long
  scent: 2.0,                             // out of sight this long, they still know where you are; then SEARCH
  searchR: [0, 450, 600, 750, 950, 1150], // the search circle's radius
  escapeTime: [0, 8, 12, 18, 25, 32],     // out of the circle (or hidden) this long and they give up
  idleDrain: 0.12,                        // the meter's drain a second at no stars

  // ---- crimes: min is the stars a crime a cop sees sets at least, esc what it adds to the meter ----
  // (always: the police know at once, nobody need see it; quiet: no callout under the stars)
  crimes: {
    hitrun: { label: 'Hit and run', min: 1, esc: 0.10 },
    carjack: { label: 'Carjacking', min: 1, esc: 0.10 },
    copcar: { label: 'Stealing a police car', min: 2, esc: 0.30 },
    rampolice: { label: 'Ramming the police', min: 1, esc: 0.25 },
    wreck: { label: 'Vehicle destroyed', min: 1, esc: 0.15 },
    copwreck: { label: 'Police car destroyed', min: 3, esc: 0.60 },
    shots: { label: 'Shots fired', min: 1, esc: 0.10 },
    assault: { label: 'Assault', min: 1, esc: 0.10 },
    shootcop: { label: 'Shooting at police', min: 2, esc: 0.35 },
    copdown: { label: 'Officer down', min: 2, esc: 0.50 },
    heli: { label: 'Helicopter shot down', min: 4, esc: 1.00, always: true },
    holdup: { label: 'Armed robbery', min: 1, esc: 0.10 },
    reckless: { label: 'Reckless driving', min: 0, esc: 0.03, quiet: true, wanted: true }, // (only once wanted, and only if a cop sees it)
  },
  throttle: { shots: 1.5, shootcop: 0.6, rampolice: 2 }, // the least time between two of these
  rampImpact: 50, recklessImpact: 150,                   // how hard a knock counts as ramming a cop, or reckless
  callout: 2.6, calloutHold: 1.6,                         // the crime's name under the stars: how long, and how long before a lesser one replaces it

  // ---- witnesses phoning it in (05c_people.js, pedWitness) ----
  witness: { range: 450, minD: 70, brave: 0.3, cooldown: 8, skip: 0.15, callT: 2.5 },
  // another call while they already want you (a spree): this much more on the meter, so it climbs toward the next star
  reportEsc: 0.25,

  // ---- patrols: police cars driving in ordinary traffic, by what is built round you (06p_police.js, polPatrol) ----
  // (they see crimes like any unit, and the nearest answers a call at once, before any car is sent from further off)
  patrol: {
    // across the river by the buildings' area (world.areaAt), in St. Charles by its street style (world.styleAt)
    area: { downtown: 6, clayton: 4, midtown: 4, southcity: 3, northcity: 3, hill: 2, innerring: 2, strip: 2, metroeast: 2, industrial: 2 },
    by: { downtown: 5, midrise: 4, commercial: 3, oldtown: 3, campus: 2, town: 2, industrial: 2, suburb: 1, park: 1 }, other: 1,
    look: 500,         // where the spot itself is built up by nothing (a park, a stadium), the busiest spot this far round counts
    reach: 700,        // counted within viewR() + this
    respondR: 3000,    // a patrol car this near where they are making for answers the call
  },

  // ---- seeing you (unitSees) ----
  see: {
    car: { cone: 110, range: 520, near: 90 },
    foot: { cone: 140, range: 380, near: 60 },
    station: { cone: 140, range: 300, near: 60 },
    parked: { near: 90 },               // a parked patrol car only notices what happens right beside it
    heli: { spot: 125, range: 700 },    // the spotlight within spot of you, the helicopter within range
    every: 0.2,                         // each unit looks again this often (staggered)
    coverNear: 200,                     // under cover, a unit sees you only from the same cover and this close
    hideSpeed: 15,                      // hidden: in cover or an alley and slower than this
    hiddenK: 0.5,                       // in SEARCH, hidden: every unit's range times this
    disguiseK: 0.6,                     // in a switched vehicle: every unit's range times this
    closeLook: 150, closeLookT: 1,      // ...unless one is this close with a clear view this long
    noise: 600,                         // a shot you fire within this of a unit tells them where you are
    armedT: 8,                          // you count as armed this long after a shot or hitting a cop
    deckOver: 120,                      // a deck this far over you or less is cover
  },

  // ---- dispatch (managePolice) ----
  dispatch: {
    first: [0, 8, 7, 6, 5, 4], firstVar: [0.85, 1.15],  // the first unit's delay
    every: [0, 16, 11, 8, 5, 3.6], chaseK: 0.45,         // backup: every / (1 + chaseK x units chasing)
    cap: [0, 2, 4, 8, 13, 18],                             // most units chasing at once
    foot: [0, 1, 2, 3, 3, 4],                              // officers on foot walking in
    footEvery: 7, footR: [380, 620], footNear: 520,        // a walk-in: how often, how far from the target, nearest on screen
    wreckHold: [10, 4],                                    // a wrecked patrol car holds backup this long (1-2 stars, 3 and up)
    retry: 1, freshFirst: 9, freshNext: 6,
    ring: [600, 750],                                      // spawn ring round the target: min, and past the view
    // the mix of vehicles by stars (the rest are patrol cars)
    interceptor: [0, 0, 0, 0.40, 0.50, 0.45], swat: [0, 0, 0, 0, 0.25, 0.25], riot: [0, 0, 0, 0, 0, 0.20],
    dropPatrol: 2, dropSwat: 4,                            // officers out of a stopped car
    dropGentle: { player: 70, car: 60, d: 220 }, dropHard: { player: 40, car: 45, d: 300 },
    wakeR: 480,                                            // a patrol car in traffic this near that sees you joins in
  },
  flow: { every: 0.35, move: 32 },                         // the flow field: at most this often, only if its point moved this far

  // ---- driving (PoliceAI) ----
  speed: { seenBase: 0.85, seenPerStar: 0.03, unseenBase: 0.7, unseenPerStar: 0.06, catchup: 1.25, catchupD: 600, searchK: 0.6, reportK: 0.8 },
  search: { repick: 12, arrive: 70, maxNodes: 5000 },
  leave: { far: 700, despawn: 520, giveUp: 40, footSpeed: 60 },
  lead: { maxT: 0.75, perD: 420, close: 320 },
  gentle: { foot: [220, 70, 1.4], car: [200, 110, 1.6] },   // 1-3 stars: pull up short of you on foot, or of your car
  ram: { foot: [190, 45, 1.2], stopped: [130, 70, 52, 2.2], hit: [150, 90] },

  // ---- shooting ----
  shoot: {
    car: { stars: 3, range: 430, rate: [0.55, 1.05], perStar: 0.2, inacc: 0.05, inaccD: 3200, inaccV: 2600, leadV: 1500, dmgFoot: 7, dmgCar: 4.5 },
    foot: { stars: 2, range: 380, minD: 34, rate: [0.7, 1.4], perStar: 0.15, inacc: 0.08, inaccD: 2600, inaccV: 2400, dmgFoot: 6, dmgCar: 3.5, pullHold: 220 },
    armedBelow: 3,                          // under this many stars nobody shoots at you unless you are armed
  },
  swat: { hits: 3, dmg: 1.4, rate: 0.75, shirt: '#2a2d33', pants: '#1b1d22', cap: '#121316' },

  // ---- PIT manoeuvre (2 stars and up) ----
  pit: { stars: 2, minSpeed: 150, dv: 70, lon: [-0.6, 0], lat: [0.6, 1.6], tel: 0.5, run: 1.2, contact: 16,
    yaw: 2.2, speedRef: 400, yawK: [0.5, 1.3], push: 70, cool: 6, gcool: 3, slow: 0.35, slowT: 0.4, slowEvery: 20, shake: 9 },
  // ---- boxing you in (3 stars and up) ----
  box: { stars: 3, playerSpeed: 150, slots: 3, front: 60, gap: 8, reach: 420, fill: 18, still: 40, holdT: 1.5 },

  // ---- traffic pulling over for a siren ----
  yield: { r: 260, k: 0.4, t: 3, shift: 14, cone: 0.5 },

  // ---- roadblocks and spike strips ----
  roadblock: { stars: 3, every: [0, 0, 0, 13, 10, 7], retry: 1.5, hold: 25, minSpeed: 200, spikeChance: 0.5, spikeAhead: [80, 120], spikeDepth: 10, riot5: 0.5 },
  flat: { grip: 0.6, vmax: 0.7, wobble: 0.9, sparks: 100 },

  // ---- helicopters ----
  heli: { stars: 4, first: [10, 16], second: 15, secondStars: 5, hp: 300, cool: 50, leaveStars: 3,
    snipe: { stars: 4, every: [4, 6], tel: 1.5, lag: 3, dmgFoot: 18, dmgCar: 8, carDmg: 60, missV: 900, missMax: 0.6 },
    orbitR: 320, orbitW: 0.35, sweepW: 0.9, sweepR: 180 },

  // ---- respray and surrender ----
  respray: { cost: 200, stars: 3 },
  surrender: { stars: 2, cuffT: 2, fine: 0.05, fineMax: 500, stopped: 30 },
  bust: { fine: 0.1, fineMax: 1000 },
  arrest: { pullT: 1.2, pullStars: 3, carReach: 56, footReach: 40, rate: 1.5, decay: 0.35 },

  // ---- feedback ----
  radio: { gap: 4, life: 6, lines: 2 },
  music: { vol: 0.045, search: 380, open: 2400 },
  siren: { slow: 0.4, fast: 3.2, fastStars: 3 },
};
