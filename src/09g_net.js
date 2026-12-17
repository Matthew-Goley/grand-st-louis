// ---------- Online play (1 of 2): Firebase, lobbies, and the packets between players ----------
// There is no Firebase library in the page: the game talks to Firebase's own web addresses with fetch (its REST API)
// and listens with EventSource (Firebase streams every change under a path as server-sent events), so the game stays
// one self-contained file. Your project's settings are in ONLINE (01c_online.js); ONLINE_SETUP.md sets it all up.
//  - Signing in (FB.signIn) is anonymous: Firebase Auth gives this browser tab a user id (uid) and a token without an
//    account, renewed before it runs out (FB.keep). The database's rules (database.rules.json) let each uid write only
//    its own places, and only the host write the lobby itself and its world.
//  - A lobby lives at lobbies/<CODE> (five letters and digits, no 0, O, 1 or I):
//      i      who hosts it (host), whether it is waiting or playing (state 'wait' | 'play'), the game's online version (v),
//             how many may join (max), when it was made and last seen (made, t), and the players under pl/<uid>:
//             { n: name, s: slot (their colour, 0 to 7), j: when they joined }
//      p/<uid>  each player's packet, written about ten times a second: themselves, what they own, what they did
//               (SYNC.packP in 09h_sync.js)
//      w      the host's world, written about seven times a second: the traffic, the parked cars, the people, the trains,
//             the clock (SYNC.packW)
//    Everyone listens to i and p; everyone but the host listens to w (NET.watch).
//  - The host runs the city; everyone else draws the host's copy of it (see 09h_sync.js for who owns what).
// The lobby screens are in 00_head.html (#online, #lobby, #netload); their buttons are wired at the end of this file.
const NET_V = 1; // the online protocol's version: players on a different version of the game cannot share a lobby
const FB = { c: null, uid: '', tok: '', rt: '', exp: 0, streams: [] };
// the project's settings (window.__phNet stands in for them in the tests: a local Firebase emulator or tests/net_mock.py)
FB.cfg = () => {
  const o = window.__phNet || ONLINE;
  if (!o || !o.apiKey || !o.databaseURL) return null;
  const trim = s => String(s).trim().replace(/\/+$/, '');
  return {
    key: String(o.apiKey).trim(), db: trim(o.databaseURL), ns: o.ns || '',
    auth: trim(o.authURL || 'https://identitytoolkit.googleapis.com'), tok: trim(o.tokenURL || 'https://securetoken.googleapis.com'),
    max: clamp(Math.round(o.maxPlayers || ONLINE.maxPlayers || 4), 2, 8),
  };
};
FB.ready = () => !!FB.cfg();
// one request: the answer's JSON, or an Error with the reason Firebase gave
FB.req = async (url, opt, ms) => {
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = ac ? setTimeout(() => ac.abort(), ms || 12000) : 0;
  try {
    const r = await fetch(url, Object.assign(ac ? { signal: ac.signal } : {}, opt || {}));
    const txt = await r.text();
    let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
    if (!r.ok) { const m = j && j.error ? (j.error.message || j.error) : 'HTTP ' + r.status; const er = new Error(String(m)); er.status = r.status; throw er; }
    return j;
  } catch (e) {
    if (e && e.name === 'AbortError') { const er = new Error('Firebase did not answer'); er.status = 0; throw er; }
    throw e;
  } finally { if (tm) clearTimeout(tm); }
};
// signing in: the tab keeps its uid across a reload (sessionStorage), and a new tab is a new player. fresh: a new uid
// whatever (a duplicated tab carries the first one's, and the same player cannot be in a lobby twice)
FB.signIn = async fresh => {
  const C = FB.c = FB.cfg();
  if (!C) throw new Error('Online play is not set up');
  if (fresh) { FB.tok = ''; try { sessionStorage.removeItem(SAVE_KEY + '-net'); } catch (e) { /* storage unavailable */ } }
  if (FB.tok && Date.now() < FB.exp - 120000) return;
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem(SAVE_KEY + '-net') || 'null'); } catch (e) { saved = null; }
  if (saved && saved.rt && saved.db === C.db) { try { await FB.refresh(saved.rt); return; } catch (e) { /* sign up again */ } }
  const j = await FB.req(C.auth + '/v1/accounts:signUp?key=' + encodeURIComponent(C.key), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) });
  FB.setTok(j.idToken, j.refreshToken, j.expiresIn, j.localId);
};
FB.refresh = async rt => {
  const C = FB.c;
  const j = await FB.req(C.tok + '/v1/token?key=' + encodeURIComponent(C.key), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt) });
  FB.setTok(j.id_token, j.refresh_token, j.expires_in, j.user_id);
};
FB.setTok = (tok, rt, exp, uid) => {
  FB.tok = tok; FB.rt = rt; FB.exp = Date.now() + (+exp || 3600) * 1000; FB.uid = uid;
  try { sessionStorage.setItem(SAVE_KEY + '-net', JSON.stringify({ rt, db: FB.c.db })); } catch (e) { /* storage unavailable */ }
};
// the token lasts an hour: renewed five minutes before, and the streams opened again with the new one
FB.keep = () => {
  if (!FB.tok || FB.renewing || Date.now() < FB.exp - 300000) return;
  FB.renewing = true;
  FB.refresh(FB.rt).then(() => { for (const h of FB.streams) h.open(); }, e => console.warn('online: could not renew the sign-in', e)).finally(() => { FB.renewing = false; });
};
FB.url = (path, q) => FB.c.db + '/' + path + '.json?auth=' + encodeURIComponent(FB.tok) + (FB.c.ns ? '&ns=' + encodeURIComponent(FB.c.ns) : '') + (q || '');
FB.get = path => FB.req(FB.url(path));
// (print=silent: Firebase answers with nothing, which saves the bytes of sending the data back)
FB.put = (path, v) => FB.req(FB.url(path, '&print=silent'), { method: 'PUT', body: JSON.stringify(v) });
FB.patch = (path, v) => FB.req(FB.url(path, '&print=silent'), { method: 'PATCH', body: JSON.stringify(v) });
FB.del = path => FB.req(FB.url(path, '&print=silent'), { method: 'DELETE' });
const SERVER_TIME = { '.sv': 'timestamp' };
// listening to a path: cb(kind, path, data) for every change ('put' replaces what is at path, 'patch' merges into it),
// and cb('cancel') when Firebase refuses it (the rules, or the lobby gone). EventSource reconnects by itself after a
// dropped connection; Firebase then sends the whole path again as one 'put' at '/'.
FB.listen = (path, cb) => {
  const h = { path, cb, es: null, dead: false };
  h.open = () => {
    if (h.dead) return;
    if (h.es) h.es.close();
    const es = h.es = new EventSource(FB.url(path));
    const on = (kind, e) => { if (h.es !== es) return; let d = null; try { d = JSON.parse(e.data); } catch (x) { return; } if (d && typeof d.path === 'string') h.cb(kind, d.path, d.data); };
    es.addEventListener('put', e => on('put', e));
    es.addEventListener('patch', e => on('patch', e));
    es.addEventListener('cancel', () => { if (h.es === es) h.cb('cancel'); });
    es.addEventListener('auth_revoked', () => { if (h.es !== es) return; es.close(); FB.refresh(FB.rt).then(() => h.open(), () => h.cb('cancel')); });
    es.onerror = () => { if (h.es === es && es.readyState === 2 && !h.dead) setTimeout(() => { if (h.es === es) h.open(); }, 1500); };
  };
  h.close = () => { h.dead = true; if (h.es) h.es.close(); h.es = null; FB.streams = FB.streams.filter(x => x !== h); };
  FB.streams.push(h); h.open();
  return h;
};
// a 'put' or 'patch' applied to a copy of what is at a stream's path (root), giving the new copy
FB.apply = (root, kind, path, data) => {
  const keys = path.split('/').filter(Boolean);
  const merge = (o, d) => { o = o && typeof o === 'object' ? o : {}; for (const k in d) { if (d[k] === null) delete o[k]; else o[k] = d[k]; } return o; };
  if (!keys.length) return kind === 'patch' ? merge(root, data) : data;
  if (!root || typeof root !== 'object') root = {};
  let o = root;
  for (let i = 0; i < keys.length - 1; i++) { if (!o[keys[i]] || typeof o[keys[i]] !== 'object') o[keys[i]] = {}; o = o[keys[i]]; }
  const k = keys[keys.length - 1];
  if (kind === 'patch') o[k] = merge(o[k], data);
  else if (data === null) delete o[k];
  else o[k] = data;
  return root;
};

// ---------- the lobby ----------
// NET.on: in an online game (it has started). NET.host: this tab hosts it. NET.info: the lobby's i as last heard.
const NET = {
  sid: Math.floor(Math.random() * 1e9), // (this page load: in every packet, so the others know a player who reloaded is new)
  on: false, host: false, code: '', uid: '', slot: 0, name: '', info: null, phase: '', streams: [],
  sendT: 0, worldT: 0, beatT: 0, failT: 0, sent: 0, got: 0, bytes: 0, busyP: false, busyW: false, lastOk: 0, synced: false, syncT: 0,
  peers: new Map(), // uid -> { uid, off, seen, ev (the last event number handled) }
  firstSeen: new Map(), // uid -> when this tab first saw them in the lobby's list
};
const NET_CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
NET.lobby = () => 'lobbies/' + NET.code;
NET.newCode = () => { let s = ''; for (let k = 0; k < 5; k++) s += NET_CODE_CH[Math.floor(Math.random() * NET_CODE_CH.length)]; return s; };
NET.cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
NET.players = () => { const pl = (NET.info && NET.info.pl) || {}; return Object.keys(pl).map(uid => Object.assign({ uid }, pl[uid])).sort((a, b) => (a.s || 0) - (b.s || 0)); };
NET.isHost = uid => !!NET.info && NET.info.host === uid;
NET.now = () => performance.now();
// the slot (colour) to take: the lowest that nobody else in the lobby has
NET.freeSlot = pl => { const used = new Set(Object.keys(pl || {}).filter(u => u !== NET.uid).map(u => pl[u].s)); let s = 0; while (used.has(s)) s++; return s; };
NET.myName = () => { const n = String($('oname') ? $('oname').value : '').replace(/[^\w .'-]/g, '').trim().slice(0, 16); return n || 'Player'; };

// making a lobby: a code nobody is using, then the lobby with you as its host and only player
NET.create = async () => {
  NET.name = NET.myName(); NET.saveName();
  netLoad('Signing in');
  await FB.signIn(); NET.uid = FB.uid;
  netLoad('Making a lobby');
  let code = '';
  for (let k = 0; k < 8 && !code; k++) { const c = NET.newCode(), m = await FB.get('lobbies/' + c + '/i/host'); if (!m) code = c; }
  if (!code) throw new Error('Could not find a free lobby code. Try again');
  NET.code = code; NET.host = true; NET.slot = 0;
  await FB.put(NET.lobby(), { i: { host: NET.uid, state: 'wait', v: NET_V, max: FB.c.max, made: SERVER_TIME, t: SERVER_TIME, pl: { [NET.uid]: { n: NET.name, s: 0, j: SERVER_TIME } } } });
  NET.watch();
};
// joining by code: it must exist, be on this version and have room; then you are in its player list
NET.join = async raw => {
  const code = NET.cleanCode(raw);
  if (code.length !== 5) throw new Error('A lobby code has five letters and numbers');
  NET.name = NET.myName(); NET.saveName();
  netLoad('Signing in');
  await FB.signIn(); NET.uid = FB.uid;
  netLoad('Finding lobby ' + code);
  const I = await FB.get('lobbies/' + code + '/i');
  if (!I || !I.host) throw new Error('There is no lobby with the code ' + code);
  if (I.v !== NET_V) throw new Error('That lobby is on a different version of the game. Both of you need the same version');
  const pl = I.pl || {}, others = Object.keys(pl).filter(u => u !== FB.uid);
  if (others.length >= (I.max || 4)) throw new Error('That lobby is full');
  if (I.host === FB.uid) throw new Error('You are already the host of that lobby in another window');
  // (this tab's uid is in the lobby already: a duplicated tab, or a reload just now. Join as a new player; the old one,
  // gone quiet, is dropped by the host)
  if (pl[FB.uid]) { await FB.signIn(true); if (Object.keys(pl).length >= (I.max || 4)) throw new Error('That lobby is full'); }
  NET.uid = FB.uid;
  NET.code = code; NET.host = false; NET.slot = NET.freeSlot(pl);
  netLoad('Joining ' + code);
  await FB.put(NET.lobby() + '/i/pl/' + NET.uid, { n: NET.name, s: NET.slot, j: SERVER_TIME });
  NET.watch();
};
// listening to the lobby: its i, everyone's packets, and (not the host) the host's world
NET.watch = () => {
  NET.unwatch();
  NET.phase = 'lobby'; NET.lastOk = NET.watchT = NET.now(); NET.peers.clear();
  NET.streams.push(FB.listen(NET.lobby() + '/i', (k, p, d) => NET.onInfo(k, p, d)));
  NET.streams.push(FB.listen(NET.lobby() + '/p', (k, p, d) => NET.onP(k, p, d)));
  if (!NET.host) NET.streams.push(FB.listen(NET.lobby() + '/w', (k, p, d) => NET.onW(k, p, d)));
  showLobby();
};
NET.unwatch = () => { for (const h of NET.streams) h.close(); NET.streams = []; };
NET.onInfo = (kind, path, data) => {
  if (kind === 'cancel') { NET.fail('The lobby is gone'); return; }
  NET.info = FB.apply(NET.info, kind, path, data);
  const I = NET.info;
  if (!I || !I.host) { if (NET.phase) NET.fail(NET.host ? 'The lobby closed' : 'The host closed the lobby'); return; }
  const pl = I.pl || {};
  // (removed from the list: the host dropped you, or you left in another window)
  if (NET.phase && !pl[NET.uid] && NET.phase !== 'joining') { NET.fail('You are no longer in the lobby'); return; }
  // two players who joined at the same moment took the same slot: the later one moves to a free one
  const me = pl[NET.uid];
  if (me && !NET.on) for (const u in pl) if (u !== NET.uid && pl[u].s === me.s && ((pl[u].j || 0) < (me.j || 0) || ((pl[u].j || 0) === (me.j || 0) && u < NET.uid))) { NET.slot = NET.freeSlot(pl); FB.put(NET.lobby() + '/i/pl/' + NET.uid + '/s', NET.slot).catch(() => {}); break; }
  if (me) NET.slot = me.s || 0;
  // joins and leaves, said once the game is on
  const names = new Map(Object.keys(pl).map(u => [u, pl[u].n]));
  if (NET.on && NET.known) {
    for (const [u, n] of names) if (!NET.known.has(u)) toast(n + ' joined', 3);
    for (const [u, n] of NET.known) if (!names.has(u)) { toast(n + ' left', 3); SYNC.dropPeer(u); }
  }
  if (NET.known) for (const u of NET.known.keys()) if (!names.has(u)) NET.firstSeen.delete(u); // (back later: timed afresh)
  NET.known = names;
  if (I.state === 'play' && !NET.on) NET.begin();
  if (!NET.on) renderLobby();
};
// a packet from someone: a whole set at '/' (when the stream opens), or one player's at '/<uid>'
NET.onP = (kind, path, data) => {
  if (kind === 'cancel') return;
  const keys = path.split('/').filter(Boolean);
  if (!keys.length) { if (data && typeof data === 'object') for (const u in data) NET.packet(u, data[u], 'p'); return; }
  if (keys.length === 1 && kind === 'put') NET.packet(keys[0], data, 'p');
};
NET.onW = (kind, path, data) => {
  if (kind === 'cancel' || path !== '/' || kind !== 'put' || !data) return;
  NET.packet(NET.info ? NET.info.host : '', data, 'w');
};
NET.packet = (uid, pk, ch) => {
  if (!uid || uid === NET.uid || !pk || typeof pk !== 'object') return;
  let P = NET.peers.get(uid);
  if (!P || (pk.s && P.sid && P.sid !== pk.s)) { P = { uid, sid: pk.s, off: null, seen: 0, ev: 0, lastT: -1, lastW: -1 }; NET.peers.set(uid, P); }
  if (pk.s) P.sid = pk.s;
  const now = NET.now();
  P.seen = now; NET.got++;
  // the sender's clock against ours: the packet that arrived soonest after it was sent sets it (and it drifts down
  // slowly, so a clock that runs a little slower than ours is followed)
  if (typeof pk.t === 'number') { const d = pk.t - now; if (P.off === null || d > P.off) P.off = d; }
  if (ch === 'w') { if (pk.t <= P.lastW) return; P.lastW = pk.t; }
  else { if (pk.t <= P.lastT) return; P.lastT = pk.t; }
  if (NET.on) SYNC.take(uid, P, pk, ch);
};
// the host starts the game for everyone
NET.start = () => {
  if (!NET.host || NET.on) return;
  FB.patch(NET.lobby() + '/i', { state: 'play', t: SERVER_TIME }).catch(e => lobbyMsg('Could not start: ' + e.message));
};
// the game begins (Start for everyone in the lobby, or at once for someone joining a game that is on)
NET.begin = () => {
  if (NET.on) return;
  NET.on = true; NET.phase = 'play'; NET.synced = NET.host; NET.syncT = 0;
  hideOnline();
  startGame('online');
  if (!NET.host) netLoad('Getting the city from the host', true);
  toast('Online: lobby ' + NET.code + '. Hold Tab to see who is here', 5);
};
// leaving: the host closes the lobby for everyone; anyone else takes themselves off its list. Then the page reloads
// to the title (as Main menu does), so nothing from the online game is left behind.
NET.leave = async quiet => {
  const was = NET.code, host = NET.host, uid = NET.uid;
  NET.phase = ''; NET.on = false; NET.unwatch();
  if (was && FB.tok) {
    try { if (host) await FB.del('lobbies/' + was); else { await FB.del('lobbies/' + was + '/i/pl/' + uid); await FB.del('lobbies/' + was + '/p/' + uid); } } catch (e) { /* the lobby is gone anyway */ }
  }
  NET.code = '';
  if (!quiet) location.reload();
};
// something went wrong for good: say why, and back to the title
NET.fail = why => {
  if (NET.phase === 'failed') return;
  const playing = NET.on;
  NET.phase = 'failed'; NET.unwatch();
  if (playing) {
    try { persist(); } catch (e) { /* storage unavailable */ }
    netLoad(why + '. Back to the title in a moment', false, true);
    NET.on = false;
    setTimeout(() => location.reload(), 3500);
  } else { NET.code = ''; showOnline(); onlineMsg(why); }
};
// (closing the tab: a best effort to take yourself off the lobby straight away; else the others notice the silence)
addEventListener('pagehide', () => {
  if (!NET.code || !FB.tok) return;
  const opt = { method: 'DELETE', keepalive: true };
  try {
    if (NET.host) fetch(FB.url('lobbies/' + NET.code), opt);
    else { fetch(FB.url('lobbies/' + NET.code + '/i/pl/' + NET.uid), opt); fetch(FB.url('lobbies/' + NET.code + '/p/' + NET.uid), opt); }
  } catch (e) { /* closing anyway */ }
});
// every frame: sending (packets while playing, a heartbeat in the lobby), noticing who has gone quiet, renewing the sign-in
const NET_P_MS = 100, NET_W_MS = 150, NET_QUIET = 12000;
NET.tick = dt => {
  if (!NET.code || NET.phase === 'failed' || !NET.phase) return;
  const now = NET.now();
  FB.keep();
  if (NET.on) {
    if (now - NET.sendT >= NET_P_MS && !NET.busyP) { NET.sendT = now; NET.send('p/' + NET.uid, SYNC.packP(), 'busyP'); }
    if (NET.host && now - NET.worldT >= NET_W_MS && !NET.busyW) { NET.worldT = now; NET.send('w', SYNC.packW(), 'busyW'); }
    // (not synced yet: the first world from the host takes the loading screen away)
    if (!NET.synced) { NET.syncT += dt; if (NET.syncT > 20) NET.fail('The host is not sending the city'); }
  } else if (now - NET.beatT > 2000 && !NET.busyP) { NET.beatT = now; NET.send('p/' + NET.uid, { t: Math.round(now), s: NET.sid, n: NET.name }, 'busyP'); }
  // the host keeps the lobby's time fresh (so a lobby left behind is known to be stale) and drops players gone quiet
  if (NET.host && now - (NET.hostBeat || 0) > 60000) { NET.hostBeat = now; FB.put(NET.lobby() + '/i/t', SERVER_TIME).catch(() => {}); }
  if (now - (NET.checkT || 0) > 1000) {
    NET.checkT = now;
    const pl = (NET.info && NET.info.pl) || {};
    for (const u in pl) {
      if (u === NET.uid) continue;
      // (someone who has sent nothing yet is timed from when they first showed up in the list, not from when we did)
      const first = NET.firstSeen.get(u) || (NET.firstSeen.set(u, now), now);
      const P = NET.peers.get(u), quiet = now - (P ? P.seen : Math.max(first, NET.watchT));
      if (quiet < NET_QUIET) continue;
      if (NET.host) { FB.del(NET.lobby() + '/i/pl/' + u).catch(() => {}); FB.del(NET.lobby() + '/p/' + u).catch(() => {}); NET.peers.delete(u); }
      else if (NET.info && u === NET.info.host && now - NET.lastOk < 4000) NET.fail('Lost the host');
    }
  }
  // our own writes failing for a long while: the connection is gone
  if (now - NET.lastOk > 20000) NET.fail('Lost the connection to Firebase');
};
NET.send = (path, val, flag) => {
  NET[flag] = true;
  const s = JSON.stringify(val); NET.bytes += s.length; NET.sent++;
  FB.req(FB.url(NET.lobby() + '/' + path, '&print=silent'), { method: 'PUT', body: s }, 8000)
    .then(() => { NET.lastOk = NET.now(); }, e => { if (e.status === 401 || e.status === 403) FB.keep(); })
    .finally(() => { NET[flag] = false; });
};
NET.saveName = () => { try { localStorage.setItem(SAVE_KEY + '-name', NET.name); } catch (e) { /* storage unavailable */ } };

// ---------- the online screens (00_head.html): the Online panel, the lobby, and the loading overlay ----------
function showOnline() {
  $('title').classList.add('online'); $('modes').hidden = true; $('lobby').hidden = true; $('online').hidden = false;
  const ok = FB.ready();
  $('onoff').hidden = ok; $('onform').hidden = !ok;
  netLoadHide();
  if (ok) {
    try { $('oname').value = localStorage.getItem(SAVE_KEY + '-name') || ''; } catch (e) { /* storage unavailable */ }
    if (!$('oname').value) $('oname').value = 'Player ' + (10 + Math.floor(Math.random() * 90));
    try { (sessionStorage.getItem(SAVE_KEY + '-code') ? $('ocode') : $('ocreate')).focus({ preventScroll: true }); } catch (e) { /* optional */ }
  } else try { $('oback').focus({ preventScroll: true }); } catch (e) { /* optional */ }
}
function hideOnline() {
  $('title').classList.remove('online'); $('online').hidden = true; $('lobby').hidden = true;
}
function onlineMsg(t) { const m = $('omsg'); if (m) { m.textContent = t || ''; m.hidden = !t; } }
function lobbyMsg(t) { $('lmsg').textContent = t || ''; }
function showLobby() {
  netLoadHide(); $('online').hidden = true; $('lobby').hidden = false; $('modes').hidden = true; $('title').classList.add('online');
  try { sessionStorage.setItem(SAVE_KEY + '-code', NET.code); } catch (e) { /* storage unavailable */ }
  renderLobby();
}
const SLOT_COLS = ['#ff6a1f', '#2f9bff', '#3fd17a', '#ffd23f', '#c86bff', '#ff4f7a', '#36e0d8', '#f2f2ee'];
function renderLobby() {
  if ($('lobby').hidden) return;
  $('lcode').textContent = NET.code;
  const L = $('lplayers'), P = NET.players(), max = (NET.info && NET.info.max) || 4;
  L.textContent = '';
  for (const p of P) {
    const li = document.createElement('li'), dot = document.createElement('span'), nm = document.createElement('span');
    dot.className = 'ldot'; dot.style.background = SLOT_COLS[(p.s || 0) % SLOT_COLS.length];
    nm.textContent = p.n + (p.uid === NET.uid ? ' (you)' : '');
    li.append(dot, nm);
    if (NET.isHost(p.uid)) { const h = document.createElement('em'); h.textContent = 'Host'; li.append(h); }
    L.append(li);
  }
  for (let k = P.length; k < max; k++) { const li = document.createElement('li'); li.className = 'lempty'; li.textContent = 'Waiting for a player'; L.append(li); }
  $('lstart').hidden = !NET.host;
  $('lstart').disabled = !NET.host;
  if (!NET.info) { lobbyMsg('Joining the lobby'); return; }
  lobbyMsg(NET.host ? (P.length < 2 ? 'Send the code to your friends. You can start on your own too.' : 'Start when everyone is in.') : 'Waiting for the host to start the game.');
}
// the loading overlay over everything: what is happening, a turning ring, and Cancel (or nothing, when it is final)
function netLoad(text, playing, final) {
  const L = $('netload'); L.hidden = false; L.classList.toggle('play', !!playing);
  $('nltxt').textContent = text;
  $('nlcancel').hidden = !!final;
}
function netLoadHide() { $('netload').hidden = true; }
// the Online card, and the buttons on its screens
function openOnline() {
  if (game.state !== 'title' || !game.ready || menuOpen) return;
  modes.open = false; showOnline(); onlineMsg('');
}
function closeOnline() {
  if (NET.code) { NET.leave(true); NET.phase = ''; }
  hideOnline(); onlineMsg('');
  modes.open = true; $('title').classList.add('modes'); $('modes').hidden = false; modeSelect(1, true);
}
const netTry = fn => async () => {
  onlineMsg('');
  try { await fn(); }
  catch (e) { console.warn('online:', e); NET.code = ''; NET.phase = ''; NET.unwatch(); showOnline(); onlineMsg(netWhy(e)); }
};
// Firebase's reasons in plain words
function netWhy(e) {
  const m = String((e && e.message) || e);
  if (/ADMIN_ONLY_OPERATION|OPERATION_NOT_ALLOWED/.test(m)) return 'Anonymous sign-in is not turned on in your Firebase project (ONLINE_SETUP.md, step 3).';
  if (/API key not valid|API_KEY_INVALID/.test(m)) return 'The apiKey in 01c_online.js is not right (ONLINE_SETUP.md, step 5).';
  if (/Permission denied/i.test(m) || (e && e.status === 401)) return 'Firebase said no. Check that the database rules are published (ONLINE_SETUP.md, step 6).';
  if (/Failed to fetch|NetworkError|did not answer|Load failed/i.test(m)) return 'Could not reach Firebase. Check your internet and the databaseURL in 01c_online.js.';
  return m;
}
// (wired from 10_main.js's page wiring, once $ exists)
function netWire() {
  $('oback').addEventListener('click', closeOnline);
  $('ocreate').addEventListener('click', netTry(NET.create));
  $('ojoin').addEventListener('click', netTry(() => NET.join($('ocode').value)));
  $('ocode').addEventListener('input', () => { const v = NET.cleanCode($('ocode').value); if ($('ocode').value !== v) $('ocode').value = v; });
  $('ocode').addEventListener('keydown', e => { if (e.code === 'Enter') { e.preventDefault(); $('ojoin').click(); } });
  $('oname').addEventListener('keydown', e => { if (e.code === 'Enter') { e.preventDefault(); $('ocreate').click(); } });
  $('lstart').addEventListener('click', () => NET.start());
  $('lleave').addEventListener('click', () => { NET.leave(true); NET.phase = ''; showOnline(); onlineMsg(''); });
  $('lcopy').addEventListener('click', () => { try { navigator.clipboard.writeText(NET.code).then(() => lobbyMsg('Copied ' + NET.code), () => lobbyMsg('Your code is ' + NET.code)); } catch (e) { lobbyMsg('Your code is ' + NET.code); } });
  $('nlcancel').addEventListener('click', () => { if (NET.on) NET.leave(); else { NET.leave(true); NET.phase = ''; showOnline(); onlineMsg(''); } });
}
